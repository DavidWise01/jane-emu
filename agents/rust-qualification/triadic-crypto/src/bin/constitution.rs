// Constitutional verification binds signatures and semantics to the same read-once buffers.
mod crypto { include!("../main.rs"); pub(super) fn check(anchor:[u8;32],keys:[&str;3],receipts:&[Vec<u8>;3],sigs:&[Vec<u8>;3])->Option<()> {let keys=[key(keys[0])?,key(keys[1])?,key(keys[2])?];if keys[0]==keys[1]||keys[0]==keys[2]||keys[1]==keys[2]{return None}let mut prev=[0;32];for i in 0..3{let sig=Signature::from_slice(&sigs[i]).ok()?;let mut m=msg(i as u8,anchor,prev,&receipts[i]);keys[i].verify_strict(&m,&sig).ok()?;m.extend(sig.to_bytes());prev=hash(&m)}Some(())} pub(super) fn load(p:&str,n:u64)->Option<Vec<u8>>{read(p,n)} pub(super) fn anchor(s:&str)->Option<[u8;32]>{hex(s)} }
mod recovery{include!("../../../reawakening.rs");pub(super) fn check(p:&[u8],n:u16,h:&str)->bool{anchor(h).and_then(|a|State::recover(p,n,a)).is_some()}}
mod verifier{include!("../../../incremental.rs");pub(super) fn check(p:&[u8])->bool{verify(p).is_some()}}
mod identity{include!("../../../witness_identity.rs");pub(super) fn instance(s:&str)->Option<(String,u32,u64)>{let v=Identity::parse(s)?;if v.boot.len()!=36||!v.boot.bytes().enumerate().all(|(i,b)|if [8,13,18,23].contains(&i){b==b'-'}else{b.is_ascii_digit()||(b'a'..=b'f').contains(&b)}){return None}Some((v.boot,v.pid,v.start))}}
use sha2::{Digest,Sha256};
fn h(b:&[u8])->String{format!("{:x}",Sha256::digest(b))}
fn semantics(p:&[u8],n:u16,head:&str,a:&[u8],r:&[Vec<u8>;3])->Option<()>{
 if n>1024||!recovery::check(p,n,head)||!a.starts_with(p)||!verifier::check(a){return None}
 let tails=[format!("count={n}\nhead={head}\narchive_sha256={}\n",h(a)),format!("intent_sha256={}\narchive_sha256={}\n",h(&r[0]),h(a)),format!("observed_sha256={}\nclassification=DISTINCT_DECLARED_INSTANCES\nauthority=NONE\n",h(&r[1]))];
 let tags=["JANE-TRIAD:INTENT:v1\n","JANE-INDEPENDENCE:OBSERVED:v1\n","JANE-INDEPENDENCE:RECONCILED:v1\n"];let mut ids=Vec::new();for i in 0..3{let s=std::str::from_utf8(&r[i]).ok()?.strip_prefix(tags[i])?.strip_suffix(&tails[i])?;let id=identity::instance(s)?;if ids.contains(&id){return None}ids.push(id)}Some(())
}
fn run(args:&[String])->Option<()>{
 let [_,p,n,head,a,j,t,k,jr,js,tr,ts,pr,ps]=args else{return None};let n=n.parse::<u16>().ok()?;let anchor=crypto::anchor(head)?;let prefix=crypto::load(p,57384)?;let archive=crypto::load(a,57420)?;let receipts=[crypto::load(jr,1024)?,crypto::load(tr,1024)?,crypto::load(pr,1024)?];let sigs=[crypto::load(js,64)?,crypto::load(ts,64)?,crypto::load(ps,64)?];
 crypto::check(anchor,[j,t,k],&receipts,&sigs)?;semantics(&prefix,n,head,&archive,&receipts)?;Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: constitutional mismatch");std::process::exit(1)}println!("CONSTITUTION_VALID\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE")}
