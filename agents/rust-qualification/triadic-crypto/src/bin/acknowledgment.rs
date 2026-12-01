// Acknowledgment authority: authenticate one observed checkpoint transition.
// Read-only ledger inspection. External checkpoint persistence is a separate operation.
mod handoff{include!("handoff.rs");pub(super) fn heads(d:&Path)->Option<Vec<[u8;32]>>{if !unlocked(d){return None}let a=scan(d)?;if a!=scan(d)?||!unlocked(d){return None}Some(a)}}
use ed25519_dalek::{Signature,Signer,SigningKey,VerifyingKey};
use std::{fs,io::{Read,Write},path::Path};
fn hex<const N:usize>(s:&str)->Option<[u8;N]>{if s.len()!=2*N||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}let mut b=[0;N];for i in 0..N{b[i]=u8::from_str_radix(&s[2*i..2*i+2],16).ok()?}Some(b)}
fn encode(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn read<const N:usize>(p:&str)->Option<[u8;N]>{let m=fs::symlink_metadata(p).ok()?;if !m.is_file()||m.len()!=N as u64{return None}let mut f=fs::File::open(p).ok()?;let mut b=[0;N];f.read_exact(&mut b).ok()?;let mut extra=[0];if f.read(&mut extra).ok()?!=0{return None}Some(b)}
fn key(s:&str)->Option<VerifyingKey>{let k=VerifyingKey::from_bytes(&hex(s)?).ok()?;if k.is_weak(){None}else{Some(k)}}
fn message(domain:[u8;32],e:u64,old:[u8;32],next:[u8;32],keys:&[VerifyingKey;4])->Vec<u8>{let mut m=b"JANE-ANCHOR-ACK:v1\0".to_vec();m.extend(domain);m.extend(e.to_be_bytes());m.extend(old);m.extend((e+1).to_be_bytes());m.extend(next);for k in keys{m.extend(k.to_bytes())}m}
fn run(a:&[String])->Option<()>{
 let [_,cmd,d,domain,e,old,next,j,t,p,ack,material]=a else{return None};let e=e.parse::<u64>().ok()?;if e>=1024{return None}let domain=hex(domain)?;let old=hex(old)?;let next=hex(next)?;let keys=[key(j)?,key(t)?,key(p)?,key(ack)?];for i in 0..4{for j in 0..i{if keys[i]==keys[j]{return None}}}
 let heads=handoff::heads(Path::new(d))?;if heads.len()!=e as usize+2||heads[e as usize]!=old||heads[e as usize+1]!=next{return None}
 let m=message(domain,e,old,next,&keys);
 match cmd.as_str(){"sign"=>{let k=SigningKey::from_bytes(&read::<32>(material)?);if k.verifying_key()!=keys[3]{return None}std::io::stdout().lock().write_all(&k.sign(&m).to_bytes()).ok()?},"verify"=>{let sig=Signature::from_bytes(&read::<64>(material)?);keys[3].verify_strict(&m,&sig).ok()?;println!("ACK_SIGNATURE_VALID\nprior_epoch={e}\nnext_epoch={}\nnext_head={}\nEXTERNAL_PERSISTENCE=UNVERIFIED\nMUTATION_AUTHORITY=NONE",e+1,encode(&next))},_=>return None}Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: acknowledgment mismatch");std::process::exit(1)}}
