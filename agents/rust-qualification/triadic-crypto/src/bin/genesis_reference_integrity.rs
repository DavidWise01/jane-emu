// Read-only reference audit. No repair, deletion or execution.
mod history {include!("genesis_conservation_admission.rs");
pub(super) fn refs(d:&Path,n:usize,pin:&str,roster:&[String])->Option<(Vec<[u8;32]>,std::collections::BTreeMap<[u8;32],usize>)>{
 let mut keys=Vec::new();for s in roster{let k=VerifyingKey::from_bytes(&decode(s)?).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k)}if keys.len()!=3{return None}
 let state=scan(d,&keys,false)?;if state.0!=decode(pin)?||state.1!=n{return None}
 let mut head=[0;32];let mut rows=Vec::new();let mut refs=std::collections::BTreeMap::new();for i in 1..=n{let b=read(&d.join(format!("{i:04}.qc")),SIZE)?;let(h,_,_)=verify(&b,i,head,&keys)?;head=h;rows.push(h);for j in 0..6{let k:[u8;32]=b[134+j*32..166+j*32].try_into().ok()?;*refs.entry(k).or_insert(0)+=1}}
 if head!=state.0{return None}Some((rows,refs))}
pub(super) fn decode_digest(s:&str)->Option<[u8;32]>{decode(s)}
}
use sha2::{Digest,Sha256};use std::{collections::BTreeMap,fs::{self,File},io::Read,path::Path,os::unix::fs::PermissionsExt};
type Objects=BTreeMap<[u8;32],([u8;32],u64,u32)>;
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn objects(d:&Path)->Option<Objects>{if !fs::symlink_metadata(d).ok()?.file_type().is_dir(){return None}let mut m=Objects::new();let mut total=0u64;for e in fs::read_dir(d).ok()?{let e=e.ok()?;if m.len()>=256||!e.file_type().ok()?.is_file(){return None}let name=e.file_name().into_string().ok()?;let id=history::decode_digest(name.strip_suffix(".bin")?)?;let mut f=File::open(e.path()).ok()?;let md=f.metadata().ok()?;if md.len()>67108864{return None}let mut h=Sha256::new();let mut buf=[0;8192];let mut n=0u64;loop{let len=f.read(&mut buf).ok()?;if len==0{break}n=n.checked_add(len as u64)?;if n>67108864{return None}h.update(&buf[..len])}if n!=md.len(){return None}total=total.checked_add(n)?;if total>1073741824{return None}m.insert(id,(h.finalize().into(),n,md.permissions().mode()&0o777));}Some(m)}
fn run(a:&[String])->Option<bool>{let [_,reg,store,count,pin,t,p,j]=a else{return None};let n:usize=count.parse().ok()?;if n>1024||count!=&n.to_string(){return None}let reg=Path::new(reg);let store=Path::new(store);if fs::canonicalize(reg).ok()?==fs::canonicalize(store).ok()?{return None}let keys=[t.clone(),p.clone(),j.clone()];let hist=history::refs(reg,n,pin,&keys)?;let obs=objects(store)?;if history::refs(reg,n,pin,&keys)?!=hist||objects(store)?!=obs{println!("classification=HOLD_CHANGED\nAUTHORITY=NONE");return Some(false)}
let mut missing=0;let mut corrupt=0;let mut unreferenced=0;let mut referenced=0;let mut bad_mode=0;
for(id,uses)in &hist.1{if !obs.contains_key(id){missing+=1;println!("MISSING {} references={uses}",hex(id))}}
for(id,(actual,size,mode))in &obs{let uses=hist.1.get(id).copied().unwrap_or(0);if uses==0{unreferenced+=1}else{referenced+=1}if actual!=id{corrupt+=1;println!("CORRUPTED {} actual={}",hex(id),hex(actual))}if *mode!=0o500{bad_mode+=1;println!("MODE_MISMATCH {} mode={mode:o}",hex(id))}println!("{} {} references={uses} bytes={size}",if uses==0{"UNREFERENCED"}else{"REFERENCED"},hex(id))}
let valid=missing==0&&corrupt==0&&bad_mode==0;println!("records={n}\nreference_slots={}\nreferenced={referenced}\nunreferenced={unreferenced}\nmissing={missing}\ncorrupted={corrupt}\nmode_mismatch={bad_mode}\nclassification={}\nAUTHORITY=NONE",n*6,if valid{"REFERENCE_INTEGRITY_MATCH"}else{"HOLD_REFERENCE_INTEGRITY"});Some(valid)}
fn main(){if run(&std::env::args().collect::<Vec<_>>())!=Some(true){eprintln!("HOLD: reference audit invalid, interrupted or divergent");std::process::exit(1)}}
