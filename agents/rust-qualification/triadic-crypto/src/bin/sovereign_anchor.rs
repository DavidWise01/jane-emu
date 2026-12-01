// Sovereign anchor registry: read-only verification of signed, chained declarations.
mod restore {include!("anchored_delta.rs");pub(super) fn run_anchor(d:&Path,k:usize,a:&str,n:usize,t:&str)->Option<Vec<u8>>{delta::restore(d,k,a,n,t)}}
use ed25519_dalek::{Signature,VerifyingKey};use sha2::{Digest,Sha256};use std::{fs::{self,File},io::{Read,Write},path::Path};
const ROW:usize=290;const MAX:usize=9;
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn decode(s:&str)->Option<[u8;32]>{if s.len()!=64||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}let mut b=[0;32];for i in 0..32{b[i]=u8::from_str_radix(&s[2*i..2*i+2],16).ok()?}Some(b)}
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn read(p:&Path)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take((MAX*ROW+1)as u64).read_to_end(&mut b).ok()?;if b.is_empty()||b.len()>MAX*ROW||b.len()%ROW!=0{return None}Some(b)}
// Row: epoch2, namespace32, previous declaration hash32, Merkle commitment32, three signatures64.
fn verify(b:&[u8],namespace:[u8;32],keys:&[VerifyingKey],expected:[u8;32])->Option<Vec<[u8;32]>>{
 if b.is_empty()||b.len()%ROW!=0||b.len()>MAX*ROW||keys.len()!=3{return None}let mut prior=[0;32];let mut roots=Vec::new();for(i,row)in b.chunks_exact(ROW).enumerate(){if row[..2]!=((i*128)as u16).to_be_bytes()||row[2..34]!=namespace||row[34..66]!=prior{return None}let mut message=b"JANE-SOVEREIGN-ANCHOR:v1\0".to_vec();message.extend(&row[..98]);for k in keys{message.extend(k.to_bytes())}for(j,k)in keys.iter().enumerate(){k.verify_strict(&message,&Signature::from_slice(&row[98+j*64..162+j*64]).ok()?).ok()?}roots.push(row[66..98].try_into().ok()?);prior=hash(row)}if prior!=expected{return None}Some(roots)}
fn run(a:&[String])->Option<()>{
 let [_,mode,reg,ns,j,t,p,head,rest@..]=a else{return None};let mut keys=Vec::new();for s in [j,t,p]{let k=VerifyingKey::from_bytes(&decode(s)?).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k)}let namespace=decode(ns)?;let expected=decode(head)?;let registry=read(Path::new(reg))?;let roots=verify(&registry,namespace,&keys,expected)?;
 match(mode.as_str(),rest){("verify",[])=>{println!("anchors={}\nhead={}\nSIGNATURES_VALID\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE",roots.len(),head);Some(())},("restore",[dir,n,target])=>{let n:usize=n.parse().ok()?;if n>1024{return None}let k=n/128*128;if k/128+1!=roots.len(){return None}let b=restore::run_anchor(Path::new(dir),k,&hex(roots[k/128]),n,target)?;if b.get(18..50)?!=namespace||b.get(50..82)?!=keys[0].to_bytes()||b.get(82..114)?!=keys[1].to_bytes()||b.get(114..146)?!=keys[2].to_bytes(){return None}if read(Path::new(reg))?!=registry{return None}std::io::stdout().lock().write_all(&b).ok()},_=>None}}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: sovereign anchor registry refused");std::process::exit(1)}}
