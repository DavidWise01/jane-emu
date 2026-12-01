// Detached signatures over role-separated, anchor-bound receipts. Keys provisioned externally.
use ed25519_dalek::{Signature,Signer,SigningKey,VerifyingKey};
use sha2::{Digest,Sha256};
use std::{fs,io::{Read,Write},path::Path};
fn read(p:&str,max:u64)->Option<Vec<u8>>{let m=fs::symlink_metadata(p).ok()?;if !m.is_file()||m.len()>max{return None}let mut b=Vec::new();fs::File::open(p).ok()?.take(max+1).read_to_end(&mut b).ok()?;if b.len() as u64>max{return None}Some(b)}
fn hex<const N:usize>(s:&str)->Option<[u8;N]>{if s.len()!=N*2||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}let mut a=[0;N];for i in 0..N{a[i]=u8::from_str_radix(&s[i*2..i*2+2],16).ok()?}Some(a)}
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn msg(role:u8,anchor:[u8;32],prev:[u8;32],receipt:&[u8])->Vec<u8>{let mut m=b"JANE-TRIAD-ED25519:v1\0".to_vec();m.push(role);m.extend(anchor);m.extend(prev);m.extend(hash(receipt));m}
fn role(s:&str)->Option<u8>{match s{"jane"=>Some(0),"toph"=>Some(1),"patricia"=>Some(2),_=>None}}
fn key(s:&str)->Option<VerifyingKey>{let k=VerifyingKey::from_bytes(&hex::<32>(s)?).ok()?;if k.is_weak(){return None}Some(k)}
fn run(a:&[String])->Option<()>{
 match a {
 [_,cmd,r,anchor,prev,receipt,seed] if cmd=="sign"=>{let r=role(r)?;let a=hex::<32>(anchor)?;let p=hex::<32>(prev)?;if r==0&&p!=[0;32]{return None}let b=read(receipt,1024)?;let seed:[u8;32]=read(seed,32)?.try_into().ok()?;let k=SigningKey::from_bytes(&seed);let sig=k.sign(&msg(r,a,p,&b));std::io::stdout().lock().write_all(&sig.to_bytes()).ok()?;Some(())},
 [_,cmd,anchor,j,t,p,jr,js,tr,ts,pr,ps] if cmd=="verify"=>{let a=hex::<32>(anchor)?;let keys=[key(j)?,key(t)?,key(p)?];if keys[0]==keys[1]||keys[1]==keys[2]||keys[0]==keys[2]{return None}let mut prev=[0;32];for (i,(rp,sp)) in [(jr,js),(tr,ts),(pr,ps)].iter().enumerate(){let receipt=read(rp,1024)?;let sig=Signature::from_slice(&read(sp,64)?).ok()?;let m=msg(i as u8,a,prev,&receipt);keys[i].verify_strict(&m,&sig).ok()?;let mut link=m;link.extend(sig.to_bytes());prev=hash(&link)}println!("SIGNED_CHAIN_VALID\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE");Some(())},_=>None}
}
fn main(){let a:Vec<_>=std::env::args().collect();if run(&a).is_none(){eprintln!("HOLD: invalid signature, key or receipt");std::process::exit(1)}}
