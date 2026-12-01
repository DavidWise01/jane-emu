// Bounded verification of framed genesis crash evidence. No independent authenticity claim.
use sha2::{Digest,Sha256};
use serde_json::Value;
use std::{fs::{self,File},io::{Read,ErrorKind},path::Path};
const DOMAIN:&[u8]=b"JANE-GENESIS-CRASH-SEAL:v1\0";
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn text<'a>(v:&'a Value,k:&str)->Option<&'a str>{v.get(k)?.as_str()}
fn verify(p:&Path,pin:&str)->Option<(usize,String)>{
 if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}
 let mut f=File::open(p).ok()?;let mut head=[0u8;32];let mut seq=0usize;let mut terminal=None;let mut points=Vec::new();
 for role in ["registry","finality"]{let _=role;}points.push("registry:locked".to_owned());points.push("finality:locked".to_owned());
 for role in ["registry","finality"]{for name in ["genesis.v1","namespace.v1"]{for phase in ["partial","synced","linked","cleaned"]{points.push(format!("{role}:{name}:{phase}"))}}}points.push("finality:released".into());points.push("registry:released".into());
 let mut pending:Option<Value>=None;
 loop{let mut len=[0u8;4];match f.read(&mut len[..1]){Ok(0)=>break,Ok(1)=>{},_=>return None}f.read_exact(&mut len[1..]).ok()?;let n=u32::from_be_bytes(len)as usize;if n==0||n>32768||seq>=43||terminal.is_some(){return None}let mut prior=[0;32];f.read_exact(&mut prior).ok()?;if prior!=head{return None}let mut b=vec![0;n];f.read_exact(&mut b).ok()?;let mut claimed=[0;32];f.read_exact(&mut claimed).ok()?;let mut h=Sha256::new();h.update(DOMAIN);h.update(head);h.update(&b);let next:[u8;32]=h.finalize().into();if next!=claimed{return None}head=next;seq+=1;
 let v:Value=serde_json::from_slice(&b).ok()?;if v.as_object()?.len()!=3||v.get("seq")?.as_u64()?!=seq as u64{return None}let kind=text(&v,"kind")?;let d=v.get("data")?;if kind=="END"&&text(d,"result")==Some("FAIL"){terminal=Some("DECLARED_FAIL".to_owned());continue}
 if seq==1{if kind!="BEGIN"{return None}for k in ["initializer","inspector","crash","pin"]{let s=text(d,k)?;if s.len()!=64||!s.bytes().all(|x|x.is_ascii_digit()||(b'a'..=b'f').contains(&x)){return None}}}
 else if (2..=41).contains(&seq){let i=(seq-2)/2;let point=&points[i];if text(d,"point")?!=point{return None}if seq%2==0{if kind!="CRASH"||text(d,"signal")?!="SIGABRT"||!d.get("status")?.is_null(){return None}pending=Some(d.get("inventory")?.clone())}else{if kind!="INSPECT"||d.get("status")?.as_i64()?!=0||pending.take()?!=*d.get("inventory")?{return None}let expected=if point.ends_with(":locked"){"HOLD_LOCK_ONLY"}else if point.ends_with(":partial"){"HOLD_PARTIAL_STAGE"}else if point.ends_with(":synced"){"HOLD_VERIFIED_STAGE"}else if point.ends_with(":linked"){"HOLD_PUBLISHED_STAGE_RETAINED"}else if point=="registry:released"{"GENESIS_MATCH"}else if point=="finality:released"||point=="finality:namespace.v1:cleaned"{"HOLD_COMPLETE_LOCK_RETAINED"}else if point=="finality:genesis.v1:cleaned"{"HOLD_MISSING_DESCRIPTOR"}else{"HOLD_ONE_SIDED_GENESIS"};if text(d,"expected")?!=expected||!text(d,"observed")?.starts_with(&format!("classification={expected}\n")){return None}}}
 else if seq==42{if kind!="CONTROL"||d.get("status")?.as_i64()?!=0||d.get("inspection")?.as_i64()?!=0||!text(d,"observed")?.starts_with("classification=GENESIS_MATCH\n"){return None}}
 else if seq==43{if kind!="END"||text(d,"result")?!="PASS"{return None}terminal=Some("DECLARED_PASS".into())}else{return None}
 }
 if seq==0||hex(&head)!=pin{return None}Some((seq,terminal.unwrap_or("HOLD_INCOMPLETE".into())))}
fn main(){let a:Vec<String>=std::env::args().collect();if let [_,p,pin]=a.as_slice(){if let Some((n,s))=verify(Path::new(p),pin){println!("events={n}\nclassification={s}\nAUTHENTICITY=UNVERIFIED\nAUTHORITY=NONE");if s=="DECLARED_PASS"{return}}}eprintln!("HOLD: seal incomplete, failed or invalid");std::process::exit(1)}
