// Separate acknowledgment storage. Cooperative trusted filesystem, externally pinned history.
mod ack{include!("acknowledgment.rs");
pub(super) fn decode(s:&str)->Option<[u8;32]>{hex(s)}
pub(super) fn keys(s:[&str;4])->Option<[VerifyingKey;4]>{let k=[key(s[0])?,key(s[1])?,key(s[2])?,key(s[3])?];for i in 0..4{for j in 0..i{if k[i]==k[j]{return None}}}Some(k)}
pub(super) fn check(d:[u8;32],e:u64,old:[u8;32],next:[u8;32],k:&[VerifyingKey;4],s:[u8;64])->bool{k[3].verify_strict(&message(d,e,old,next,k),&Signature::from_bytes(&s)).is_ok()}
pub(super) fn local(d:&Path)->Option<Vec<[u8;32]>>{handoff::heads(d)}
pub(super) fn signature(p:&str)->Option<[u8;64]>{read(p)}}
use ed25519_dalek::VerifyingKey;
use sha2::{Digest,Sha256};
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
const SIZE:usize=168; // epoch 8, predecessor 32, successor 32, previous receipt 32, signature 64
fn scan(dir:&Path,d:[u8;32],keys:&[VerifyingKey;4])->Option<(u64,[u8;32],[u8;32])>{let(mut n,mut head,mut prev)=(0u64,[0;32],[0;32]);let mut gap=false;
 for i in 1..=1024u64{let p=dir.join(format!("{i:04}.ack"));match fs::symlink_metadata(&p){Err(e)if e.kind()==std::io::ErrorKind::NotFound=>gap=true,Ok(m)if m.is_file()&&!gap&&m.len()==SIZE as u64=>{let mut b=[0;SIZE];let mut f=File::open(p).ok()?;f.read_exact(&mut b).ok()?;if f.read(&mut [0]).ok()?!=0{return None}let next=b[40..72].try_into().ok()?;if b[..8]!=i.to_be_bytes()||b[8..40]!=head||b[72..104]!=prev||!ack::check(d,i-1,head,next,keys,b[104..].try_into().ok()?){return None}n=i;head=next;prev=hash(&b)},_=>return None}}
 Some((n,head,prev))}
fn run(a:&[String])->Option<()>{
 let [_,local,external,domain,j,t,p,k,epoch,pin,sig]=a else{return None};let d=ack::decode(domain)?;let keys=ack::keys([j,t,p,k])?;let e=epoch.parse::<u64>().ok()?;if e>=1024{return None}let pin=ack::decode(pin)?;let signature=ack::signature(sig)?;
 let dir=Path::new(external);let lock=dir.join("ack.lock");let owner=OpenOptions::new().write(true).create_new(true).open(&lock).ok()?;owner.sync_all().ok()?;File::open(dir).ok()?.sync_all().ok()?;
 let result=(||{let(n,old,prev)=scan(dir,d,&keys)?;if n!=e||prev!=pin{return Some(None)}let heads=ack::local(Path::new(local))?;if heads.len()!=n as usize+2||heads[n as usize]!=old{return Some(None)}let next=heads[n as usize+1];if !ack::check(d,n,old,next,&keys,signature){return Some(None)}
 let mut b=Vec::with_capacity(SIZE);b.extend((n+1).to_be_bytes());b.extend(old);b.extend(next);b.extend(prev);b.extend(signature);let stage=dir.join("ack.stage");let mut f=OpenOptions::new().write(true).create_new(true).open(&stage).ok()?;f.write_all(&b).ok()?;f.sync_all().ok()?;fs::hard_link(&stage,dir.join(format!("{:04}.ack",n+1))).ok()?;File::open(dir).ok()?.sync_all().ok()?;fs::remove_file(stage).ok()?;File::open(dir).ok()?.sync_all().ok()?;Some(Some((n+1,next,hash(&b))))})();
 let value=result?;drop(owner);fs::remove_file(lock).ok()?;File::open(dir).ok()?.sync_all().ok()?;let(n,head,pin)=value?;println!("ACK_PERSISTED\nepoch={n}\nconsumption_head={}\ncustody_head={}\nINDEPENDENT_CUSTODY=UNVERIFIED",hex(&head),hex(&pin));Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: external custody mismatch");std::process::exit(1)}}
