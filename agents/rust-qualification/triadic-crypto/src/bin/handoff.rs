// Read-only handoff classification. External checkpoint is a trusted input, not a local assertion.
use sha2::{Digest,Sha256};
use std::{fs,io::Read,path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn valid(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn scan(d:&Path)->Option<Vec<[u8;32]>>{let mut heads=vec![[0;32]];let mut seen=std::collections::HashSet::new();let mut gap=false;
 for i in 1..=1024{let p=d.join(format!("{i:04}.consumed"));match fs::symlink_metadata(&p){Err(e)if e.kind()==std::io::ErrorKind::NotFound=>{gap=true},Ok(m)if m.is_file()&&!gap&&m.len()<=512=>{let mut b=String::new();fs::File::open(p).ok()?.take(513).read_to_string(&mut b).ok()?;if b.len()>512{return None}let l:Vec<_>=b.lines().collect();if l.len()!=5{return None}let n=l[2].strip_prefix("nonce=")?;let c=l[3].strip_prefix("challenge=")?;if !valid(n)||!valid(c)||!seen.insert(n.to_owned()){return None}if b!=format!("JANE-CONSUMED:v1\nepoch={i}\nnonce={n}\nchallenge={c}\nprevious={}\n",hex(heads.last()?)){return None}heads.push(hash(b.as_bytes()))},_=>return None}}Some(heads)}
fn unlocked(d:&Path)->bool{matches!(fs::symlink_metadata(d.join("freshness.lock")),Err(e)if e.kind()==std::io::ErrorKind::NotFound)}
fn inspect(d:&Path,e:usize,h:&str)->Option<String>{if !valid(h)||e>1024||!d.is_dir(){return None}if !unlocked(d){return Some("classification=HOLD_LOCK_PRESENT".into())}let a=scan(d)?;let b=scan(d)?;if a!=b||!unlocked(d){return Some("classification=HOLD_CHANGED".into())}let n=a.len()-1;let current=hex(a.last()?);
 let class=if e>n{"HOLD_LOCAL_ROLLBACK"}else if hex(&a[e])!=h{"HOLD_EXTERNAL_DIVERGENCE"}else if e==n{"ACKNOWLEDGED"}else if n==e+1{"HANDOFF_PENDING"}else{"HOLD_MULTIPLE_UNACKNOWLEDGED"};
 Ok::<_,()>(format!("classification={class}\nlocal_epoch={n}\nlocal_head={current}\nexternal_epoch={e}\nexternal_head={h}")).ok()}
fn main(){let a:Vec<_>=std::env::args().collect();let result=if let [_,d,e,h]=a.as_slice(){e.parse::<usize>().ok().and_then(|n|inspect(Path::new(d),n,h))}else{None};match result{Some(s)=>println!("{s}\nauthority=NONE"),None=>{eprintln!("HOLD: malformed ledger or checkpoint");std::process::exit(1)}}}
