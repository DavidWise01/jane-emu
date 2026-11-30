// Read-only reconciliation. Trusted local directory; no reclamation authority.
use std::{fs::{self,File},io::{self,Read},path::Path};
mod verifier{include!("incremental.rs");pub(super) fn check<R:Read>(r:R)->bool{verify(r).is_some()}}
mod recovery{include!("reawakening.rs");pub(super) fn check<R:Read>(r:R,n:u16,h:&str)->bool{anchor(h).and_then(|a|State::recover(r,n,a)).is_some()}}
fn read(p:&Path,limit:u64)->io::Result<Option<Vec<u8>>>{match fs::symlink_metadata(p){Ok(m)=>{if !m.is_file()||m.len()>limit{return Err(io::Error::new(io::ErrorKind::InvalidData,"type or size"))}let mut b=Vec::new();File::open(p)?.take(limit+1).read_to_end(&mut b)?;if b.len() as u64>limit{return Err(io::Error::new(io::ErrorKind::InvalidData,"size"))}Ok(Some(b))},Err(e)if e.kind()==io::ErrorKind::NotFound=>Ok(None),Err(e)=>Err(e)}}
fn inspect(dir:&Path,prefix:&[u8])->io::Result<String>{
 let lock=read(&dir.join("writer.lock"),128)?;
 let stage=read(&dir.join("successor.stage"),57420)?;
 let target=read(&dir.join("successor.jcv4"),57420)?;
 let valid=|b:&Vec<u8>|b.starts_with(prefix)&&verifier::check(b.as_slice());
 let sv=stage.as_ref().map(valid);let tv=target.as_ref().map(valid);
 let owner=match &lock{None=>"ABSENT",Some(b)=>{let pid=std::str::from_utf8(b).ok().and_then(|s|s.strip_prefix("pid=")).and_then(|s|s.strip_suffix('\n')).and_then(|s|s.parse::<u32>().ok()).filter(|p|*p>0);match pid{None=>"MALFORMED",Some(p)=>{#[cfg(target_os="linux")]{if Path::new(&format!("/proc/{p}")).exists(){"PID_PRESENT"}else{"PID_NOT_OBSERVED"}}#[cfg(not(target_os="linux"))]{let _=p;"UNKNOWN"}}}}};
 let class=match (lock.is_some(),sv,tv){(false,None,None)=>"EMPTY",(true,None,None)=>"LOCK_ONLY",(true,Some(false),None)=>"INCOMPLETE_STAGE",(true,Some(true),None)=>"VERIFIED_STAGE",(false,None,Some(true))=>"PUBLISHED_PRESENT",(true,None,Some(true))=>"POST_PUBLICATION_LOCK",(true,Some(true),Some(true)) if stage==target=>"MATCHING_STAGE_AND_TARGET",(_,_,Some(false))=>"INVALID_TARGET",(false,Some(_),_)=>"UNOWNED_STAGE",_=>"AMBIGUOUS"};
 // A second observation detects some concurrent changes, not an atomic snapshot.
 if lock!=read(&dir.join("writer.lock"),128)?||stage!=read(&dir.join("successor.stage"),57420)?||target!=read(&dir.join("successor.jcv4"),57420)?{return Ok("classification=CHANGED_DURING_INSPECTION\nauthority=NONE".into())}
 Ok(format!("classification={class}\nowner={owner}\nstage_valid={sv:?}\ntarget_valid={tv:?}\nauthority=NONE"))
}
fn run()->io::Result<String>{let a:Vec<_>=std::env::args().collect();let bad=||io::Error::new(io::ErrorKind::InvalidData,"invalid arguments or anchor");if a.len()!=5{return Err(bad())}let n=a[2].parse::<u16>().map_err(|_|bad())?;if n>1024{return Err(bad())}let p=read(Path::new(&a[1]),57384)?.ok_or_else(bad)?;if !recovery::check(p.as_slice(),n,&a[3]){return Err(bad())}inspect(Path::new(&a[4]),&p)}
fn main(){match run(){Ok(s)=>println!("{s}"),Err(e)=>{eprintln!("HOLD: {e}");std::process::exit(1)}}}
