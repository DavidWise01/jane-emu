// Immutable registry editions, full historical replay before publication.
mod registry {include!("sovereign_anchor.rs");
pub(super) fn qualify(b:&[u8],ns:[u8;32],keys:&[VerifyingKey],head:[u8;32])->Option<Vec<[u8;32]>>{verify(b,ns,keys,head)}}
mod history {include!("anchored_delta.rs");pub(super) fn replay(d:&Path,g:&str,n:usize,t:&str)->Option<Vec<u8>>{delta::full(d,g,n,t)}}
mod finality {include!("anchor_finality.rs");pub(super) fn check(l:&Path,x:&Path,ns:[u8;32],keys:&[VerifyingKey],n:usize,r:[u8;32],p:[u8;32])->Option<()> {let lm=capture(l,true)?;let xm=capture(x,false)?;if xm.contains_key("finality.stage"){return None}let h=local(&lm,ns,keys)?;let f=external(&xm,ns,keys,&h)?;if h.len()!=n+1||f.len()!=n+1||h[n].0!=r||f[n]!=p{return None}Some(())}}
use ed25519_dalek::VerifyingKey;use sha2::{Digest,Sha256};use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn decode(s:&str)->Option<[u8;32]>{if s.len()!=64||!s.bytes().all(|x|x.is_ascii_digit()||(b'a'..=b'f').contains(&x)){return None}let mut b=[0;32];for i in 0..32{b[i]=u8::from_str_radix(&s[2*i..2*i+2],16).ok()?}Some(b)}
fn read(p:&Path,max:usize)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
fn sync(d:&Path)->Option<()>{File::open(d).ok()?.sync_all().ok()}
fn run(a:&[String])->Option<()> {
 let [_,dir,external,hist,ns,j,t,p,w,genesis,count,pin,final_pin,proposal]=a else{return None};let n:usize=count.parse().ok()?;if n>=9||count!=&n.to_string(){return None}let ns=decode(ns)?;let old=decode(pin)?;decode(genesis)?;let mut keys=Vec::new();for s in [j,t,p]{let k=VerifyingKey::from_bytes(&decode(s)?).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k)}
 let mut all=keys.clone();let witness=VerifyingKey::from_bytes(&decode(w)?).ok()?;if witness.is_weak()||all.contains(&witness){return None}all.push(witness);let fp=decode(final_pin)?;let d=Path::new(dir);let x=Path::new(external);if fs::canonicalize(d).ok()?==fs::canonicalize(x).ok()?{return None}let row=read(Path::new(proposal),290)?;if row.len()!=290{return None}
 let lock=d.join("anchor.lock");let mut f=OpenOptions::new().create_new(true).write(true).open(&lock).ok()?;writeln!(f,"count={n}\nhead={pin}").ok()?;f.sync_all().ok()?;sync(d)?;
 let xl=x.join("finality.lock");let mut xf=OpenOptions::new().create_new(true).write(true).open(&xl).ok()?;writeln!(xf,"count={n}\nhead={final_pin}").ok()?;xf.sync_all().ok()?;sync(x)?;finality::check(d,x,ns,&all,n,old,fp)?;
 for e in fs::read_dir(d).ok()?{let e=e.ok()?;if !e.file_type().ok()?.is_file(){return None}let name=e.file_name().into_string().ok()?;if name=="anchor.lock"{continue}let i:usize=name.strip_suffix(".registry")?.parse().ok()?;if i==0||i>n||name!=format!("{i:02}.registry"){return None}}
 let mut prior=Vec::new();for i in 1..=n{let b=read(&d.join(format!("{i:02}.registry")),2610)?;if b.len()!=290*i||!b.starts_with(&prior){return None}let h=hash(&b[b.len()-290..]);registry::qualify(&b,ns,&keys,h)?;prior=b}
 if (if n==0{[0;32]}else{hash(&prior[prior.len()-290..])})!=old{return None}
 let mut next=prior.clone();next.extend(&row);let head=hash(&row);let roots=registry::qualify(&next,ns,&keys,head)?;if roots.len()!=n+1||hex(&roots[0])!=*genesis{return None}
 // Replay each declared anchor against the historical source, not merely the newest root.
 for (i,root) in roots.iter().enumerate(){let b=history::replay(Path::new(hist),genesis,i*128,&hex(root))?;if b.get(18..50)?!=ns||b.get(50..82)?!=keys[0].to_bytes()||b.get(82..114)?!=keys[1].to_bytes()||b.get(114..146)?!=keys[2].to_bytes(){return None}}
 let stage=d.join("anchor.stage");let target=d.join(format!("{:02}.registry",n+1));let mut f=OpenOptions::new().create_new(true).write(true).open(&stage).ok()?;f.write_all(&next).ok()?;f.sync_all().ok()?;drop(f);if read(&stage,2610)?!=next{return None}if n>0&&read(&d.join(format!("{n:02}.registry")),2610)?!=prior{return None}finality::check(d,x,ns,&all,n,old,fp)?;fs::hard_link(&stage,&target).ok()?;sync(d)?;if read(&target,2610)?!=next{return None}fs::remove_file(&stage).ok()?;sync(d)?;fs::remove_file(&xl).ok()?;sync(x)?;fs::remove_file(&lock).ok()?;sync(d)?;println!("anchors={}\nepoch={}\nhead={}\nPUBLISHED\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE",n+1,n*128,hex(&head));Some(())}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: gated anchor issuance refused; retain interruption evidence");std::process::exit(1)}}
