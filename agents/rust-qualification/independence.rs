// Distinct invocation boundaries, externally pinned inputs, no mutation authority.
use std::{fs,io::{self,Read},path::Path};
mod digest{include!("schedule.rs");pub(super) fn hash(b:&[u8])->String{sha256(b)}}
mod verifier{include!("incremental.rs");pub(super) fn check<R:Read>(r:R)->bool{verify(r).is_some()}}
mod recovery{include!("reawakening.rs");pub(super) fn check<R:Read>(r:R,n:u16,h:&str)->bool{anchor(h).and_then(|a|State::recover(r,n,a)).is_some()}}
mod identity{include!("witness_identity.rs");pub(super) fn declaration()->io::Result<String>{Ok(capture()?.encode())}pub(super) fn instance(s:&str)->Option<(String,u32,u64)>{let v=Identity::parse(s)?;Some((v.boot,v.pid,v.start))}}
fn read(p:&str,n:u64)->Option<Vec<u8>>{let m=fs::symlink_metadata(p).ok()?;if !m.is_file()||m.len()>n{return None}let mut b=Vec::new();fs::File::open(p).ok()?.take(n+1).read_to_end(&mut b).ok()?;if b.len() as u64>n{return None}Some(b)}
fn pin(b:&[u8],h:&str)->bool{digest::hash(b)==h}
fn base(prefix:&str,count:&str,head:&str,target:&str,intent:&str,ipin:&str)->Option<(Vec<u8>,Vec<u8>,(String,u32,u64))>{
 let n=count.parse::<u16>().ok()?;if n>1024{return None}let p=read(prefix,57384)?;if !recovery::check(p.as_slice(),n,head){return None}
 let a=read(target,57420)?;if !a.starts_with(&p)||!verifier::check(a.as_slice()){return None}
 let i=read(intent,1024)?;if !pin(&i,ipin){return None}
 let t=std::str::from_utf8(&i).ok()?.strip_prefix("JANE-TRIAD:INTENT:v1\n")?;
 let tail=format!("count={n}\nhead={head}\narchive_sha256={}\n",digest::hash(&a));
 let id=identity::instance(t.strip_suffix(&tail)?)?;Some((a,i,id))
}
fn run(a:&[String])->Option<String>{
 match a {
 [_,cmd,p,n,h,t,i,ip] if cmd=="observe"=>{let (archive,_,j)=base(p,n,h,t,i,ip)?;let declaration=identity::declaration().ok()?;if identity::instance(&declaration)?==j{return None}
 Some(format!("JANE-INDEPENDENCE:OBSERVED:v1\n{declaration}intent_sha256={ip}\narchive_sha256={}\n",digest::hash(&archive)))},
 [_,cmd,p,n,h,t,i,ip,o,op] if cmd=="reconcile"=>{let (archive,_,j)=base(p,n,h,t,i,ip)?;let b=read(o,1024)?;if !pin(&b,op){return None}let s=std::str::from_utf8(&b).ok()?.strip_prefix("JANE-INDEPENDENCE:OBSERVED:v1\n")?;let tail=format!("intent_sha256={ip}\narchive_sha256={}\n",digest::hash(&archive));let k=identity::instance(s.strip_suffix(&tail)?)?;let declaration=identity::declaration().ok()?;let me=identity::instance(&declaration)?;if j==k||j==me||k==me{return None}
 Some(format!("JANE-INDEPENDENCE:RECONCILED:v1\n{declaration}observed_sha256={op}\nclassification=DISTINCT_DECLARED_INSTANCES\nauthority=NONE\n"))},_=>None}
}
fn main(){let a:Vec<_>=std::env::args().collect();match run(&a){Some(s)=>print!("{s}"),None=>{eprintln!("HOLD: invalid input or witness binding");std::process::exit(1)}}}
