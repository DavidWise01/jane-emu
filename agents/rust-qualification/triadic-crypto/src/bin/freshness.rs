// Freshness v1: a separately pinned challenge binds epoch, archive, and ordered keys.
// Single trusted local ledger; no automatic recovery or external mutation authority.
mod c{include!("constitution.rs");
pub(super) fn qualify(p:&[u8],n:u16,h:&str,a:&[u8],r:&[Vec<u8>;3],s:&[Vec<u8>;3],k:[&str;3],challenge:[u8;32])->Option<()>{crypto::check(challenge,k,r,s)?;semantics(p,n,h,a,r)}
pub(super) fn load(p:&str,n:u64)->Option<Vec<u8>>{crypto::load(p,n)}
pub(super) fn decode(s:&str)->Option<[u8;32]>{crypto::anchor(s)}}
use sha2::{Digest,Sha256};
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|v|format!("{v:02x}")).collect()}
fn run(a:&[String])->Option<()>{
 let [_,ledger,epoch,nonce,p,n,head,archive,j,t,k,jr,js,tr,ts,pr,ps,pin]=a else{return None};
 let e=epoch.parse::<u64>().ok()?;if e==0||e>1024||e.to_string()!=*epoch{return None}
 let n=n.parse::<u16>().ok()?;let prefix=c::load(p,57384)?;let ar=c::load(archive,57420)?;
 let mut m=b"JANE-FRESHNESS:v1\0".to_vec();m.extend(e.to_be_bytes());m.extend(c::decode(nonce)?);m.extend(n.to_be_bytes());m.extend(c::decode(head)?);m.extend(hash(&ar));for key in [j,t,k]{m.extend(c::decode(key)?)}
 let challenge=hash(&m);if challenge!=c::decode(pin)?{return None}
 let r=[c::load(jr,1024)?,c::load(tr,1024)?,c::load(pr,1024)?];let s=[c::load(js,64)?,c::load(ts,64)?,c::load(ps,64)?];
 c::qualify(&prefix,n,head,&ar,&r,&s,[j,t,k],challenge)?;
 let d=Path::new(ledger);let lock=d.join("freshness.lock");let f=OpenOptions::new().create_new(true).write(true).open(&lock).ok()?;f.sync_all().ok()?;File::open(d).ok()?.sync_all().ok()?;
 // Inspect contiguous canonical receipts; reject gaps, duplicate nonce, malformed history.
 let result=(||{let mut seen=std::collections::HashSet::new();let mut previous=[0u8;32];let mut count=0u64;
 for i in 1..=1024u64{let path=d.join(format!("{i:04}.consumed"));match fs::symlink_metadata(&path){Err(x)if x.kind()==std::io::ErrorKind::NotFound=>{},Ok(meta)if meta.is_file()=>{if i!=count+1{return None}let mut b=String::new();File::open(path).ok()?.take(512).read_to_string(&mut b).ok()?;let fields:Vec<_>=b.lines().collect();if fields.len()!=5||fields[0]!="JANE-CONSUMED:v1"||fields[1]!=format!("epoch={i}")||fields[4]!=format!("previous={}",hex(&previous)){return None}let v=fields[2].strip_prefix("nonce=")?;c::decode(v)?;c::decode(fields[3].strip_prefix("challenge=")?)?;if !seen.insert(v.to_owned()){return None}previous=hash(b.as_bytes());count=i},_=>return None}}
 if e!=count+1||seen.contains(nonce){return Some(false)}
 let body=format!("JANE-CONSUMED:v1\nepoch={e}\nnonce={nonce}\nchallenge={pin}\nprevious={}\n",hex(&previous));let mut out=OpenOptions::new().create_new(true).write(true).open(d.join(format!("{e:04}.consumed"))).ok()?;out.write_all(body.as_bytes()).ok()?;out.sync_all().ok()?;File::open(d).ok()?.sync_all().ok()?;Some(true)})();
 // On ambiguous I/O failure retain lock. Ordinary stale challenge releases it.
 let accepted=result?;drop(f);fs::remove_file(lock).ok()?;File::open(d).ok()?.sync_all().ok()?;if !accepted{return None}Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: freshness or custody mismatch");std::process::exit(1)}println!("CONSUMED\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE")}
