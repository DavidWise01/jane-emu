// Read-only reciprocal ledger qualification. No publication or reclamation.
mod custody{include!("external_custody.rs");
pub(super) fn keys(s:[&str;4])->Option<[VerifyingKey;4]>{ack::keys(s)}
pub(super) fn decode(s:&str)->Option<[u8;32]>{ack::decode(s)}
pub(super) fn local(d:&Path)->Option<Vec<[u8;32]>>{ack::local(d)}
pub(super) fn records(dir:&Path,d:[u8;32],k:&[VerifyingKey;4])->Option<Vec<([u8;32],[u8;32])>>{
 if !matches!(fs::symlink_metadata(dir.join("ack.lock")),Err(e) if e.kind()==std::io::ErrorKind::NotFound)||!matches!(fs::symlink_metadata(dir.join("ack.stage")),Err(e) if e.kind()==std::io::ErrorKind::NotFound){return None}
 let (n,head,pin)=scan(dir,d,k)?;let mut rows=vec![([0;32],[0;32])];let mut old=[0;32];let mut prev=[0;32];
 for i in 1..=n{let p=dir.join(format!("{i:04}.ack"));let m=fs::symlink_metadata(&p).ok()?;if !m.is_file()||m.len()!=SIZE as u64{return None}let mut f=File::open(p).ok()?;let mut b=[0;SIZE];f.read_exact(&mut b).ok()?;if f.read(&mut [0]).ok()?!=0{return None}let next=b[40..72].try_into().ok()?;if b[..8]!=i.to_be_bytes()||b[8..40]!=old||b[72..104]!=prev||!ack::check(d,i-1,old,next,k,b[104..].try_into().ok()?){return None}prev=hash(&b);old=next;rows.push((next,prev))}
 if old!=head||prev!=pin{return None}Some(rows)}
}
use std::path::Path;
fn run(a:&[String])->Option<String>{let [_,l,x,d,j,t,p,k,e,pin]=a else{return None};let e=e.parse::<usize>().ok()?;if e>1024{return None}let d=custody::decode(d)?;let pin=custody::decode(pin)?;let keys=custody::keys([j,t,p,k])?;let l=Path::new(l);let x=Path::new(x);if !l.is_dir()||!x.is_dir()||l.canonicalize().ok()?==x.canonicalize().ok()?{return None}
 let local=custody::local(l)?;let external=custody::records(x,d,&keys)?;if local!=custody::local(l)?||external!=custody::records(x,d,&keys)?{return Some("HOLD_CHANGED".into())}
 let n=local.len()-1;let m=external.len()-1;
 let class=if m!=e||external[m].1!=pin{"HOLD_CUSTODY_CHECKPOINT"}else if m>n{"HOLD_LOCAL_ROLLBACK"}else if external.iter().enumerate().any(|(i,(h,_))|local[i]!=*h){"HOLD_TRANSITION_DIVERGENCE"}else if n==m{"RECIPROCAL"}else if n==m+1{"ONE_PENDING"}else{"HOLD_MULTIPLE_PENDING"};
 Some(format!("{class}\nlocal_epoch={n}\ncustody_epoch={m}\ncompared_epochs={}",n.min(m)))}
fn main(){match run(&std::env::args().collect::<Vec<_>>()){Some(s)=>println!("classification={s}\nauthority=NONE\nINDEPENDENT_CUSTODY=UNVERIFIED"),None=>{eprintln!("HOLD: invalid or unstable evidence");std::process::exit(1)}}}
