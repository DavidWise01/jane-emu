// Qualification-only fault injection; never deploy this binary as a writer.
fn crash(point:&str){if std::env::var("JANE_CRASH_POINT").ok().as_deref()==Some(point){eprintln!("INJECTED:{point}");std::process::abort()}}
// Exclusive namespace custodian. Same cooperative local lock as admission, then custody lock.
mod admission {include!("exclusive.rs");pub(super) fn namespaces(l:&str,x:&str,d:&str,k:[&str;4])->bool{namespace(l,x,d,k[0],k[1],k[2],k[3])}}
mod retained{include!("external_custody.rs");
pub(super) fn keys(k:[&str;4])->Option<[VerifyingKey;4]>{ack::keys(k)}
pub(super) fn decode(s:&str)->Option<[u8;32]>{ack::decode(s)}
pub(super) fn sig(p:&str)->Option<[u8;64]>{ack::signature(p)}
pub(super) fn check(d:[u8;32],n:u64,old:[u8;32],next:[u8;32],k:&[VerifyingKey;4],s:[u8;64])->bool{ack::check(d,n,old,next,k,s)}
pub(super) fn scan_all(p:&Path,d:[u8;32],k:&[VerifyingKey;4])->Option<(u64,[u8;32],[u8;32])>{scan(p,d,k)}}
use sha2::{Digest,Sha256};
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn local(dir:&Path)->Option<Vec<[u8;32]>>{let mut heads=vec![[0;32]];let mut seen=std::collections::HashSet::new();let mut gap=false;for i in 1..=1024{let p=dir.join(format!("{i:04}.admitted"));match fs::symlink_metadata(&p){Err(e)if e.kind()==std::io::ErrorKind::NotFound=>gap=true,Ok(m)if m.is_file()&&!gap&&m.len()<=512=>{let mut b=String::new();File::open(p).ok()?.take(513).read_to_string(&mut b).ok()?;if b.len()>512{return None}let l:Vec<_>=b.lines().collect();if l.len()!=5{return None}let nonce=l[2].strip_prefix("nonce=")?;let ch=l[3].strip_prefix("challenge=")?;retained::decode(nonce)?;retained::decode(ch)?;if !seen.insert(nonce.to_owned())||b!=format!("JANE-EXCLUSIVE-CONSUMED:v1\nepoch={i}\nnonce={nonce}\nchallenge={ch}\nprevious={}\n",hex(heads.last()?)){return None}heads.push(hash(b.as_bytes()))},_=>return None}}Some(heads)}
fn run(a:&[String])->Option<()>{
 let [_,l,x,d,j,t,p,k,e,pin,sig]=a else{return None};let epoch=e.parse::<u64>().ok()?;if epoch>=1024{return None}let domain=retained::decode(d)?;let keys=retained::keys([j,t,p,k])?;let pin=retained::decode(pin)?;let signature=retained::sig(sig)?;
 if !admission::namespaces(l,x,d,[j,t,p,k]){return None}
 let ldir=Path::new(l);let xdir=Path::new(x);let ll=ldir.join("exclusive.lock");let xl=xdir.join("ack.lock");
 let lf=OpenOptions::new().write(true).create_new(true).open(&ll).ok()?;lf.sync_all().ok()?;File::open(ldir).ok()?.sync_all().ok()?;
 crash("local-lock");
 // Check namespace again before taking custody ownership.
 if !admission::namespaces(l,x,d,[j,t,p,k]){return None}
 let xf=OpenOptions::new().write(true).create_new(true).open(&xl).ok()?;xf.sync_all().ok()?;File::open(xdir).ok()?.sync_all().ok()?;
 crash("custody-lock");let result=(||{let(n,old,prev)=retained::scan_all(xdir,domain,&keys)?;if n!=epoch||prev!=pin{return Some(None)}let heads=local(ldir)?;if heads.len()!=n as usize+2||heads[n as usize]!=old{return Some(None)}let next=heads[n as usize+1];if !retained::check(domain,n,old,next,&keys,signature){return Some(None)}
 let mut b=Vec::with_capacity(168);b.extend((n+1).to_be_bytes());b.extend(old);b.extend(next);b.extend(prev);b.extend(signature);let stage=xdir.join("ack.stage");let mut f=OpenOptions::new().write(true).create_new(true).open(&stage).ok()?;crash("stage-created");f.write_all(&b).ok()?;crash("stage-written");f.sync_all().ok()?;crash("stage-synced");fs::hard_link(&stage,xdir.join(format!("{:04}.ack",n+1))).ok()?;crash("linked");File::open(xdir).ok()?.sync_all().ok()?;crash("published-synced");fs::remove_file(stage).ok()?;File::open(xdir).ok()?.sync_all().ok()?;crash("stage-removed");Some(Some((n+1,hash(&b))))})();
 let out=result?;drop(xf);fs::remove_file(xl).ok()?;File::open(xdir).ok()?.sync_all().ok()?;crash("custody-released");drop(lf);fs::remove_file(ll).ok()?;File::open(ldir).ok()?.sync_all().ok()?;crash("local-released");let(n,h)=out?;println!("EXCLUSIVE_ACK_PERSISTED\nepoch={n}\ncustody_head={}\nINDEPENDENT_CUSTODY=UNVERIFIED",hex(&h));Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: exclusive custody mismatch");std::process::exit(1)}}
