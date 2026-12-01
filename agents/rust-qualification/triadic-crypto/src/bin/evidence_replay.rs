// Replay captured bytes in new isolated directories using the existing native inspector.
// This proves reproducibility of captured evidence, not independent execution provenance.
mod semantic {include!("evidence_authenticity.rs");pub(super) fn check(p:&str,r:&str,k:[&str;3],h:&str)->Option<String>{qualify(p,r,k,h)}pub(super) fn decode(s:&str)->Option<Vec<u8>>{envelope::decode(s)}}
mod inspector {include!("interruption.rs");pub(super) fn replay(a:&[String])->Option<String>{run(a)}}
use serde_json::Value;
use sha2::{Digest,Sha256};
use std::{fs::{self,File,OpenOptions},io::{BufRead,BufReader,Read,Write},path::Path};
fn run(a:&[String])->Option<()>{
 let [_,input,revision,j,t,i,pin,root]=a else{return None};semantic::check(input,revision,[j,t,i],pin)?;
 let root=Path::new(root);fs::create_dir(root).ok()?;let mut reader=BufReader::new(File::open(input).ok()?);let mut prev=vec![0;32];let mut rows=Vec::new();
 for n in 1..=32{let mut line=String::new();if reader.by_ref().take(4194560).read_line(&mut line).ok()?==0||!line.ends_with('\n'){return None}let v:Value=serde_json::from_str(&line).ok()?;let b=semantic::decode(v["payload"].as_str()?)?;if semantic::decode(v["previous"].as_str()?)?!=prev{return None}let mut h=Sha256::new();h.update(b"JANE-CRASH-SEAL:v1\0");h.update(&prev);h.update(&b);prev=h.finalize().to_vec();if semantic::decode(v["head"].as_str()?)?!=prev{return None}let row:Value=serde_json::from_slice(&b).ok()?;if row["seq"].as_u64()!=Some(n){return None}rows.push(row)}
 if reader.read(&mut [0]).ok()?!=0||prev!=semantic::decode(pin)?{return None}
 for i in 0..15{let x=&rows[1+2*i]["data"];let y=&rows[2+2*i]["data"];let base=root.join(format!("{:02}",i+1));fs::create_dir(&base).ok()?;let dirs=[base.join("local"),base.join("custody")];let mut expected=Vec::new();
 for (j,dir) in dirs.iter().enumerate(){fs::create_dir(dir).ok()?;let mut files=Vec::new();for item in x["artifacts"][j].as_array()?{let name=item["name"].as_str()?;let allowed=if j==0{["namespace.v1","exclusive.lock","0001.admitted"].contains(&name)}else{["namespace.v1","ack.lock","ack.stage","0001.ack"].contains(&name)};if !allowed{return None}let b=semantic::decode(item["bytes"].as_str()?)?;if b.len()>512{return None}let mut f=OpenOptions::new().write(true).create_new(true).open(dir.join(name)).ok()?;f.write_all(&b).ok()?;files.push((name.to_owned(),b))}files.sort();expected.push(files)}
 let desc=fs::read_to_string(dirs[0].join("namespace.v1")).ok()?;let fields:Vec<_>=desc.lines().collect();if fields.len()!=6||fields[0]!="JANE-EXCLUSIVE-NAMESPACE:v1"{return None}let mut args=vec!["interruption".into(),dirs[0].to_str()?.into(),dirs[1].to_str()?.into()];for (v,prefix) in fields[1..].iter().zip(["domain=","jane=","toph=","patricia=","ack="]){args.push(v.strip_prefix(prefix)?.into())}args.push("0".into());args.push("0".repeat(64));
 let actual=inspector::replay(&args)?;let full=format!("classification={actual}\nauthority=NONE\nOWNER_LIVENESS=UNVERIFIED\n");if full!=y["stdout"].as_str()?{return None}for (j,dir) in dirs.iter().enumerate(){let mut found=Vec::new();for e in fs::read_dir(dir).ok()?{let e=e.ok()?;if !e.file_type().ok()?.is_file(){return None}found.push((e.file_name().into_string().ok()?,fs::read(e.path()).ok()?))}found.sort();if found!=expected[j]{return None}}
 println!("REPLAY_MATCH {} {}",i+1,x["point"].as_str()?);
 }
 println!("REPLAY_MATCHES=15\nhead={pin}\nEXECUTION_AUTHENTICITY=UNVERIFIED\nAUTHORITY=NONE");Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: replay mismatch or invalid evidence; reconstructed files retained");std::process::exit(1)}}
