// Independent semantic replay of captured crash evidence, not proof of execution.
mod envelope {include!("crash_seal.rs");pub(super) fn decode(s:&str)->Option<Vec<u8>>{hex(s)}pub(super) fn inspect(p:&str)->Option<(usize,String,String)>{verify(p)}}
use serde_json::Value;
use sha2::{Digest,Sha256};
use std::{fs::File,io::{BufRead,BufReader,Read}};
const CASES:[(&str,&str,bool,bool,bool,bool);15]=[
("admission-lock","HOLD_LOCK_ONLY",true,false,false,false),
("admission-created","HOLD_INVALID_LOCAL",true,true,false,false),
("admission-written","HOLD_PENDING_WITH_LOCK",true,true,false,false),
("admission-synced","HOLD_PENDING_WITH_LOCK",true,true,false,false),
("admission-released","ONE_PENDING",false,true,false,false),
("local-lock","HOLD_PENDING_WITH_LOCK",true,true,false,false),
("custody-lock","HOLD_PENDING_WITH_LOCK",true,true,true,false),
("stage-created","HOLD_PARTIAL_STAGE",true,true,true,true),
("stage-written","HOLD_VERIFIED_STAGE",true,true,true,true),
("stage-synced","HOLD_VERIFIED_STAGE",true,true,true,true),
("linked","HOLD_PUBLISHED_STAGE_RETAINED",true,true,true,true),
("published-synced","HOLD_PUBLISHED_STAGE_RETAINED",true,true,true,true),
("stage-removed","HOLD_PUBLISHED_LOCK_RETAINED",true,true,true,false),
("custody-released","HOLD_PUBLISHED_LOCK_RETAINED",true,true,false,false),
("local-released","HOLD_EXTERNAL_ACK_PENDING",false,true,false,false)];
fn digest(b:&[u8])->String{Sha256::digest(b).iter().map(|x|format!("{x:02x}")).collect()}
fn artifact(v:&Value,name:&str)->Option<Vec<u8>>{v.as_array()?.iter().find(|x|x["name"]==name).and_then(|x|envelope::decode(x["bytes"].as_str()?))}
fn qualify(p:&str,rev:&str,expected:[&str;3],pin:&str)->Option<String>{
 let(n,h,c)=envelope::inspect(p)?;if n!=32||c!="DECLARED_PASS"||h!=pin{return None}
 let mut reader=BufReader::new(File::open(p).ok()?);let mut rows=Vec::new();let mut prior=vec![0;32];
 for i in 1..=32{let mut line=String::new();if reader.by_ref().take(4194560).read_line(&mut line).ok()?==0||!line.ends_with('\n'){return None}let v:Value=serde_json::from_str(&line).ok()?;let b=envelope::decode(v["payload"].as_str()?)?;if envelope::decode(v["previous"].as_str()?)?!=prior{return None}let mut sha=Sha256::new();sha.update(b"JANE-CRASH-SEAL:v1\0");sha.update(&prior);sha.update(&b);prior=sha.finalize().to_vec();if envelope::decode(v["head"].as_str()?)?!=prior{return None}let r:Value=serde_json::from_slice(&b).ok()?;if r["seq"].as_u64()!=Some(i){return None}rows.push(r)}
 let mut extra=[0];if reader.read(&mut extra).ok()?!=0||prior!=envelope::decode(pin)?{return None}
 let begin=&rows[0];if begin["kind"]!="BEGIN"||begin["data"]["revision"]!=rev{return None}let ex=begin["data"]["executables"].as_array()?;if ex.len()!=3{return None}for (i,name) in ["crash_admission","crash_custodian","interruption"].iter().enumerate(){if ex[i]["name"]!=*name||ex[i]["sha256"]!=expected[i]||envelope::decode(expected[i])?.len()!=32{return None}}
 for (i,(point,class,ll,ad,xl,stage)) in CASES.iter().copied().enumerate(){let a=&rows[1+2*i];let b=&rows[2+2*i];let x=&a["data"];let y=&b["data"];if a["kind"]!="CRASH"||b["kind"]!="INSPECT"||x["point"]!=point||y["point"]!=point||x["expected"]!=class||!x["status"].is_null()||x["signal"]!="SIGABRT"||!x["stderr"].as_str()?.lines().any(|s|s==format!("INJECTED:{point}"))||y["status"].as_i64()!=Some(0)||!y["signal"].is_null()||!y["stdout"].as_str()?.lines().any(|s|s==format!("classification={class}"))||!y["stdout"].as_str()?.lines().any(|s|s=="authority=NONE")||x["artifacts"]!=y["artifacts"]{return None}
 let dirs=x["artifacts"].as_array()?;if dirs.len()!=2{return None}for (j,allowed) in [&["namespace.v1","exclusive.lock","0001.admitted"][..],&["namespace.v1","ack.lock","ack.stage","0001.ack"][..]].iter().enumerate(){let mut seen=std::collections::HashSet::new();for f in dirs[j].as_array()?{let name=f["name"].as_str()?;if !allowed.contains(&name)||!seen.insert(name){return None}envelope::decode(f["bytes"].as_str()?)?;}}
 let desc=artifact(&dirs[0],"namespace.v1")?;if desc!=artifact(&dirs[1],"namespace.v1")?||!desc.starts_with(b"JANE-EXCLUSIVE-NAMESPACE:v1\n"){return None}
 if artifact(&dirs[0],"exclusive.lock").is_some()!=ll||artifact(&dirs[0],"0001.admitted").is_some()!=ad||artifact(&dirs[1],"ack.lock").is_some()!=xl||artifact(&dirs[1],"ack.stage").is_some()!=stage||artifact(&dirs[1],"0001.ack").is_some()!=(i>=10){return None}
 if ad{let receipt=artifact(&dirs[0],"0001.admitted")?;if i==1{if !receipt.is_empty(){return None}}else if !receipt.starts_with(b"JANE-EXCLUSIVE-CONSUMED:v1\nepoch=1\n"){return None}}
 if stage{let s=artifact(&dirs[1],"ack.stage")?;if i==7{if !s.is_empty(){return None}}else if s.len()!=168{return None}if i>=10&&s!=artifact(&dirs[1],"0001.ack")?{return None}}
 if i>=10{let r=artifact(&dirs[1],"0001.ack")?;if r.len()!=168||r[40..72]!=envelope::decode(&digest(&artifact(&dirs[0],"0001.admitted")?))?{return None}}
 }
 if rows[31]["kind"]!="END"||rows[31]["data"]["status"]!="PASS"||rows[31]["data"]["cases"].as_u64()!=Some(15){return None}Some(h)
}
fn main(){let a:Vec<_>=std::env::args().collect();if let [_,p,r,j,t,i,h]=a.as_slice(){if let Some(h)=qualify(p,r,[j,t,i],h){println!("SEMANTIC_EVIDENCE_MATCH\nhead={h}\nEXTERNAL_CUSTODY=UNVERIFIED\nEXECUTION_AUTHENTICITY=UNVERIFIED");return}}eprintln!("HOLD: evidence semantics or pinned identity mismatch");std::process::exit(1)}
