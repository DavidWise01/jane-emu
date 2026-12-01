// Authenticated exact artifact transcript. Signature authenticates a supplied identity, not physical execution.
mod recon {include!("genesis_reconciliation.rs");
pub(super) fn replay(l:&Snapshot,x:&Snapshot,b:&[u8],pin:&str)->Option<&'static str>{let(ns,_,keys)=genesis::qualify(b,pin)?;let ld=genesis::descriptor(ns,&keys,"registry",pin);let xd=genesis::descriptor(ns,&keys,"finality",pin);Some(classify(l,x,b,&ld,&xd,pin))}
}
use ed25519_dalek::{Signature,VerifyingKey};
use std::collections::BTreeMap;
fn decode(s:&str,max:usize)->Option<Vec<u8>>{if s.len()%2!=0||s.len()/2>max||!s.bytes().all(|v|v.is_ascii_digit()||(b'a'..=b'f').contains(&v)){return None}(0..s.len()).step_by(2).map(|i|u8::from_str_radix(&s[i..i+2],16).ok()).collect()}
fn inventory(v:&Value)->Option<Vec<BTreeMap<String,Vec<u8>>>>{let a=v.as_array()?;if a.len()!=2{return None}let mut result=Vec::new();for lane in a{let rows=lane.as_array()?;if rows.len()>5{return None}let mut m=BTreeMap::new();for row in rows{let row=row.as_array()?;if row.len()!=2{return None}let name=row[0].as_str()?;let max=match name{"genesis.lock"=>64,"genesis.v1"|"genesis.v1.stage"=>456,"namespace.v1"|"namespace.v1.stage"=>512,_=>return None};if m.insert(name.to_owned(),decode(row[1].as_str()?,max)?).is_some(){return None}}result.push(m)}Some(result)}
fn replay(v:&Value,g:&[u8],pin:&str,expected:&str)->Option<()> {let m=inventory(v)?;if recon::replay(&m[0],&m[1],g,pin)?!=expected{return None}Some(())}

use sha2::{Digest,Sha256};
use serde_json::Value;
use std::{fs::{self,File},io::{Read,ErrorKind},path::Path};
const DOMAIN:&[u8]=b"JANE-GENESIS-CRASH-AUTH:v1\0";
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn text<'a>(v:&'a Value,k:&str)->Option<&'a str>{v.get(k)?.as_str()}
fn verify(p:&Path,pin:&str,revision:&str,hashes:&[String])->Option<(usize,String)>{
 if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}
 let mut f=File::open(p).ok()?;let mut head=[0u8;32];let mut seq=0usize;let mut terminal=None;let mut points=Vec::new();
 for role in ["registry","finality"]{let _=role;}points.push("registry:locked".to_owned());points.push("finality:locked".to_owned());
 for role in ["registry","finality"]{for name in ["genesis.v1","namespace.v1"]{for phase in ["partial","synced","linked","cleaned"]{points.push(format!("{role}:{name}:{phase}"))}}}points.push("finality:released".into());points.push("registry:released".into());
 let mut pending:Option<Value>=None;let mut genesis=Vec::new();let mut gp=String::new();
 loop{let mut len=[0u8;4];match f.read(&mut len[..1]){Ok(0)=>break,Ok(1)=>{},_=>return None}f.read_exact(&mut len[1..]).ok()?;let n=u32::from_be_bytes(len)as usize;if n==0||n>32768||seq>=43||terminal.is_some(){return None}let mut prior=[0;32];f.read_exact(&mut prior).ok()?;if prior!=head{return None}let mut b=vec![0;n];f.read_exact(&mut b).ok()?;let mut claimed=[0;32];f.read_exact(&mut claimed).ok()?;let mut h=Sha256::new();h.update(DOMAIN);h.update(head);h.update(&b);let next:[u8;32]=h.finalize().into();if next!=claimed{return None}head=next;seq+=1;
 let v:Value=serde_json::from_slice(&b).ok()?;if v.as_object()?.len()!=3||v.get("seq")?.as_u64()?!=seq as u64{return None}let kind=text(&v,"kind")?;let d=v.get("data")?;if kind=="END"&&text(d,"result")==Some("FAIL"){terminal=Some("DECLARED_FAIL".to_owned());continue}
 if seq==1{if kind!="BEGIN"||text(d,"revision")?!=revision{return None}for(i,k)in ["initializer","inspector","crash"].iter().enumerate(){if text(d,k)?!=hashes[i]{return None}}genesis=decode(text(d,"genesis")?,456)?;gp=text(d,"pin")?.to_owned();recon::replay(&BTreeMap::new(),&BTreeMap::new(),&genesis,&gp)?;for k in ["initializer","inspector","crash","pin"]{let s=text(d,k)?;if s.len()!=64||!s.bytes().all(|x|x.is_ascii_digit()||(b'a'..=b'f').contains(&x)){return None}}}
 else if (2..=41).contains(&seq){let i=(seq-2)/2;let point=&points[i];if text(d,"point")?!=point{return None}if seq%2==0{if kind!="CRASH"||text(d,"signal")?!="SIGABRT"||!d.get("status")?.is_null(){return None}pending=Some(d.get("inventory")?.clone())}else{if kind!="INSPECT"||d.get("status")?.as_i64()?!=0||pending.take()?!=*d.get("inventory")?{return None}let expected=if point.ends_with(":locked"){"HOLD_LOCK_ONLY"}else if point.ends_with(":partial"){"HOLD_PARTIAL_STAGE"}else if point.ends_with(":synced"){"HOLD_VERIFIED_STAGE"}else if point.ends_with(":linked"){"HOLD_PUBLISHED_STAGE_RETAINED"}else if point=="registry:released"{"GENESIS_MATCH"}else if point=="finality:released"||point=="finality:namespace.v1:cleaned"{"HOLD_COMPLETE_LOCK_RETAINED"}else if point=="finality:genesis.v1:cleaned"{"HOLD_MISSING_DESCRIPTOR"}else{"HOLD_ONE_SIDED_GENESIS"};replay(d.get("inventory")?,&genesis,&gp,expected)?;if text(d,"expected")?!=expected||!text(d,"observed")?.starts_with(&format!("classification={expected}\n")){return None}}}
 else if seq==42{replay(d.get("inventory")?,&genesis,&gp,"GENESIS_MATCH")?;if kind!="CONTROL"||d.get("status")?.as_i64()?!=0||d.get("inspection")?.as_i64()?!=0||!text(d,"observed")?.starts_with("classification=GENESIS_MATCH\n"){return None}}
 else if seq==43{if kind!="END"||text(d,"result")?!="PASS"{return None}terminal=Some("DECLARED_PASS".into())}else{return None}
 }
 if seq==0||hex(&head)!=pin{return None}Some((seq,terminal.unwrap_or("HOLD_INCOMPLETE".into())))}
fn main(){let a:Vec<String>=std::env::args().collect();let result=(||{let [_,p,pin,key,sig,revision,init,inspector,crash]=a.as_slice()else{return None};let k=VerifyingKey::from_bytes(&decode(key,32)?.try_into().ok()?).ok()?;if k.is_weak(){return None}let head=decode(pin,32)?;if head.len()!=32{return None}let mut msg=b"JANE-GENESIS-EXECUTION:v1\0".to_vec();msg.extend(head);k.verify_strict(&msg,&Signature::from_slice(&decode(sig,64)?).ok()?).ok()?;let(n,status)=verify(Path::new(p),pin,revision,&[init.clone(),inspector.clone(),crash.clone()])?;if status!="DECLARED_PASS"{return None}println!("events={n}\nSIGNATURE_VALID\nARTIFACT_RECONCILIATION_MATCH\nEXECUTION_PROVENANCE=ATTESTED_NOT_INDEPENDENTLY_OBSERVED\nAUTHORITY=NONE");Some(())})();if result.is_none(){eprintln!("HOLD: authenticated evidence refused");std::process::exit(1)}}
