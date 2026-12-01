// Independent in-memory classifier for the bounded genesis crash fixture family.
// No filesystem reconstruction; no reuse of interruption.rs classifier.
mod semantic {include!("evidence_authenticity.rs");pub(super) fn check(p:&str,r:&str,k:[&str;3],h:&str)->Option<String>{qualify(p,r,k,h)}}
use serde_json::Value;
use sha2::{Digest,Sha256};
use ed25519_dalek::{Signature,VerifyingKey};
use std::{collections::BTreeMap,fs::File,io::{BufRead,BufReader,Read}};
fn decode(s:&str)->Option<Vec<u8>>{if s.len()%2!=0||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}(0..s.len()).step_by(2).map(|i|u8::from_str_radix(&s[i..i+2],16).ok()).collect()}
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn directory(v:&Value,allowed:&[&str])->Option<BTreeMap<String,Vec<u8>>>{let mut m=BTreeMap::new();for f in v.as_array()?{let name=f["name"].as_str()?;if !allowed.contains(&name){return None}let b=decode(f["bytes"].as_str()?)?;if b.len()>512||m.insert(name.to_owned(),b).is_some(){return None}}Some(m)}
fn classify(v:&Value)->Option<String>{
 let dirs=v.as_array()?;if dirs.len()!=2{return None}
 let l=directory(&dirs[0],&["namespace.v1","exclusive.lock","0001.admitted"])?;let x=directory(&dirs[1],&["namespace.v1","ack.lock","ack.stage","0001.ack"])?;
 let desc=l.get("namespace.v1")?;if desc!=x.get("namespace.v1")?{return None}let text=std::str::from_utf8(desc).ok()?;let f:Vec<_>=text.lines().collect();if f.len()!=6||f[0]!="JANE-EXCLUSIVE-NAMESPACE:v1"||!text.ends_with('\n')||text.contains('\r'){return None}
 let domain:[u8;32]=decode(f[1].strip_prefix("domain=")?)?.try_into().ok()?;let mut keys=Vec::new();for (line,prefix) in f[2..].iter().zip(["jane=","toph=","patricia=","ack="]){let b:[u8;32]=decode(line.strip_prefix(prefix)?)?.try_into().ok()?;let k=VerifyingKey::from_bytes(&b).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k)}
 let ll=l.contains_key("exclusive.lock");let xl=x.contains_key("ack.lock");let zero=[0u8;32];let local=l.get("0001.admitted");let mut m=0;let mut head=zero;
 if let Some(b)=local{let valid=(||{let s=std::str::from_utf8(b).ok()?;let q:Vec<_>=s.lines().collect();if q.len()!=5{return None}let nonce=q[2].strip_prefix("nonce=")?;let ch=q[3].strip_prefix("challenge=")?;if decode(nonce)?.len()!=32||decode(ch)?.len()!=32{return None}if s!=format!("JANE-EXCLUSIVE-CONSUMED:v1\nepoch=1\nnonce={nonce}\nchallenge={ch}\nprevious={}\n","0".repeat(64)){return None}Some(())})();if valid.is_none(){return Some("HOLD_INVALID_LOCAL".into())}m=1;head=hash(b)}
 let valid_ack=|b:&[u8]|->bool{if b.len()!=168||b[..8]!=1u64.to_be_bytes()||b[8..40]!=zero||b[40..72]!=head||b[72..104]!=zero{return false}let mut msg=b"JANE-ANCHOR-ACK:v1\0".to_vec();msg.extend(domain);msg.extend(0u64.to_be_bytes());msg.extend(zero);msg.extend(1u64.to_be_bytes());msg.extend(head);for k in &keys{msg.extend(k.to_bytes())}let Ok(sig)=Signature::from_slice(&b[104..])else{return false};keys[3].verify_strict(&msg,&sig).is_ok()};
 let target=x.get("0001.ack");let n=usize::from(target.is_some());if let Some(b)=target{if !valid_ack(b){return Some("HOLD_INVALID_CUSTODY".into())}if m==0{return Some("HOLD_DIVERGENCE".into())}}
 let class=if let Some(b)=x.get("ack.stage"){if b.len()!=168{"HOLD_PARTIAL_STAGE"}else if target==Some(b){"HOLD_PUBLISHED_STAGE_RETAINED"}else if n==0&&m==1&&valid_ack(b){"HOLD_VERIFIED_STAGE"}else{"HOLD_INVALID_STAGE"}}else if xl&&!ll{"HOLD_ORPHAN_CUSTODY_LOCK"}else if ll||xl{if n==1{"HOLD_PUBLISHED_LOCK_RETAINED"}else if m==1{"HOLD_PENDING_WITH_LOCK"}else{"HOLD_LOCK_ONLY"}}else if n==1{"HOLD_EXTERNAL_ACK_PENDING"}else if m==1{"ONE_PENDING"}else{"RECIPROCAL"};
 Some(format!("{class}\nlocal_epoch={m}\ncustody_epoch={n}\npinned_epoch=0"))
}
fn run(a:&[String])->Option<()>{
 let [_,p,r,j,t,i,pin]=a else{return None};semantic::check(p,r,[j,t,i],pin)?;
 let mut reader=BufReader::new(File::open(p).ok()?);let mut prev=vec![0;32];let mut rows=Vec::new();
 for n in 1..=32{let mut line=String::new();if reader.by_ref().take(4194560).read_line(&mut line).ok()?==0||!line.ends_with('\n'){return None}let v:Value=serde_json::from_str(&line).ok()?;let b=decode(v["payload"].as_str()?)?;if decode(v["previous"].as_str()?)?!=prev{return None}let mut h=Sha256::new();h.update(b"JANE-CRASH-SEAL:v1\0");h.update(&prev);h.update(&b);prev=h.finalize().to_vec();if decode(v["head"].as_str()?)?!=prev{return None}let row:Value=serde_json::from_slice(&b).ok()?;if row["seq"].as_u64()!=Some(n){return None}rows.push(row)}
 if reader.read(&mut [0]).ok()?!=0||prev!=decode(pin)?{return None}
 for i in 0..15{let x=&rows[1+2*i]["data"];let y=&rows[2+2*i]["data"];let result=classify(&x["artifacts"])?;let full=format!("classification={result}\nauthority=NONE\nOWNER_LIVENESS=UNVERIFIED\n");if full!=y["stdout"].as_str()?{return None}println!("MEMORY_MATCH {} {}",i+1,x["point"].as_str()?)}
 println!("MEMORY_MATCHES=15\nhead={pin}\nEXECUTION_AUTHENTICITY=UNVERIFIED\nAUTHORITY=NONE");Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: memory replay mismatch");std::process::exit(1)}}
