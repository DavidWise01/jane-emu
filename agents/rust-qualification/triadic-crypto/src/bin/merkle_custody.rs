// Single-successor append-only publication, cooperating writers only.
mod tree {include!("merkle_reawakening.rs");
pub(super) mod custody {
use super::Tree;
mod base {include!("incremental_reciprocity.rs");
pub(super) fn advance(b:&[u8],pin:&str,l:&[u8],a:&[u8])->Option<Vec<u8>>{let(mut s,mut t,mut order)=restore(b,pin)?;let nonce=decode(std::str::from_utf8(l).ok()?.lines().nth(2)?.strip_prefix("nonce=")?)?;s.extend(l,a)?;t.insert(s.n-1,&nonce);order.push(nonce);let mut out=b"JANEMR01".to_vec();out.extend(s.encode());for v in order{out.extend(v)}Some(out)}
fn restore(b:&[u8],pin:&str)->Option<(State,super::Tree,Vec<[u8;32]>)>{if b.len()<242||&b[..8]!=b"JANEMR01"{return None}let n=u16::from_be_bytes(b[16..18].try_into().ok()?)as usize;if n>LIMIT||b.len()!=242+64*n{return None}let end=242+32*n;let s=State::parse(&b[8..end])?;let mut t=super::Tree::new();let mut order=Vec::new();let mut unique=BTreeSet::new();for(i,v)in b[end..].chunks_exact(32).enumerate(){let nonce:[u8;32]=v.try_into().ok()?;if !unique.insert(nonce){return None}t.insert(i,&nonce);order.push(nonce)}if unique!=s.nonces||t.commit(n,&s.domain,&s.keys,&s.local,&s.custody)!=decode(pin)?{return None}Some((s,t,order))}
pub(super) fn commitment(b:&[u8])->Option<String>{if b.len()<242||&b[..8]!=b"JANEMR01"{return None}let n=u16::from_be_bytes(b[16..18].try_into().ok()?)as usize;if n>LIMIT||b.len()!=242+64*n{return None}let end=242+32*n;let s=State::parse(&b[8..end])?;let mut t=super::Tree::new();let mut unique=BTreeSet::new();for(i,v)in b[end..].chunks_exact(32).enumerate(){let nonce:[u8;32]=v.try_into().ok()?;if !unique.insert(nonce){return None}t.insert(i,&nonce)}if unique!=s.nonces{return None}Some(hex(&t.commit(n,&s.domain,&s.keys,&s.local,&s.custody)))}
}
pub(crate) fn advance(b:&[u8],p:&str,l:&[u8],a:&[u8])->Option<Vec<u8>>{base::advance(b,p,l,a)}
pub(crate) fn commitment(b:&[u8])->Option<String>{base::commitment(b)}
}}
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn read(p:&Path,max:usize)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
fn sync(d:&Path)->Option<()>{File::open(d).ok()?.sync_all().ok()}
fn run(a:&[String])->Option<()> {let [_,dir,epoch,pin,receipt,ack]=a else{return None};let n:usize=epoch.parse().ok()?;if n>=1024||epoch!=&n.to_string(){return None}let d=Path::new(dir);let l=read(Path::new(receipt),512)?;let c=read(Path::new(ack),168)?;let lock=d.join("merkle.lock");let mut f=OpenOptions::new().create_new(true).write(true).open(&lock).ok()?;writeln!(f,"epoch={n}\npin={pin}").ok()?;f.sync_all().ok()?;sync(d)?;
 // Refuse any incomplete or unfamiliar inventory. A rejected transaction retains the lock.
 for e in fs::read_dir(d).ok()?{let e=e.ok()?;let name=e.file_name().into_string().ok()?;if !e.file_type().ok()?.is_file(){return None}if name=="merkle.lock"{continue}let i:usize=name.strip_suffix(".mr")?.parse().ok()?;if i>n||name!=format!("{i:04}.mr"){return None}}
 for i in 0..=n{if !fs::symlink_metadata(d.join(format!("{i:04}.mr"))).ok()?.file_type().is_file(){return None}}
 let previous=d.join(format!("{n:04}.mr"));let b=read(&previous,65778)?;if b.get(16..18)?!=(n as u16).to_be_bytes(){return None}let next=tree::custody::advance(&b,pin,&l,&c)?;let h=tree::custody::commitment(&next)?;let stage=d.join("merkle.stage");let target=d.join(format!("{:04}.mr",n+1));let mut f=OpenOptions::new().create_new(true).write(true).open(&stage).ok()?;f.write_all(&next).ok()?;f.sync_all().ok()?;drop(f);if read(&stage,65778)?!=next||read(&previous,65778)?!=b{return None}fs::hard_link(&stage,&target).ok()?;sync(d)?;if read(&target,65778)?!=next{return None}fs::remove_file(&stage).ok()?;sync(d)?;fs::remove_file(&lock).ok()?;sync(d)?;println!("epoch={}\ncommitment={h}\nPUBLISHED\nAUTHORITY=NONE",n+1);Some(())}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: publication refused or interrupted; retained artifacts require inspection");std::process::exit(1)}}
