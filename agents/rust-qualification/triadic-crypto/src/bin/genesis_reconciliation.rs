// Read-only genesis interruption classification. No cleanup or recovery authority.
mod genesis {include!("namespace_genesis.rs");}
use std::{collections::BTreeMap,fs::{self,File},io::Read,path::Path};
type Snapshot=BTreeMap<String,Vec<u8>>;
fn read(p:&Path,max:usize)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.file_type().is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
fn capture(d:&Path)->Option<Snapshot>{let mut m=Snapshot::new();for e in fs::read_dir(d).ok()?{let e=e.ok()?;if m.len()>=5{return None}let name=e.file_name().into_string().ok()?;let max=match name.as_str(){"genesis.lock"=>64,"genesis.v1"|"genesis.v1.stage"=>456,"namespace.v1"|"namespace.v1.stage"=>512,_=>return None};m.insert(name,read(&e.path(),max)?);}Some(m)}
fn classify(l:&Snapshot,x:&Snapshot,b:&[u8],ld:&[u8],xd:&[u8],pin:&str)->&'static str{
 if l.is_empty()&&x.is_empty(){return "UNINITIALIZED"}
 for(m,d)in [(l,ld),(x,xd)]{if m.get("genesis.lock").is_some_and(|v|v.as_slice()!=pin.as_bytes()){return "HOLD_LOCK_MISMATCH"}if m.get("genesis.v1").is_some_and(|v|v.as_slice()!=b){return "HOLD_GENESIS_DIVERGENCE"}if m.get("namespace.v1").is_some_and(|v|v.as_slice()!=d){return "HOLD_DESCRIPTOR_DIVERGENCE"}}
 for(m,d)in [(l,ld),(x,xd)]{for(name,expected)in [("genesis.v1",b),("namespace.v1",d)]{if let Some(stage)=m.get(&format!("{name}.stage")){if !m.contains_key("genesis.lock"){return "HOLD_UNOWNED_STAGE"}if stage.as_slice()!=expected{return if expected.starts_with(stage){"HOLD_PARTIAL_STAGE"}else{"HOLD_INVALID_STAGE"}}}}}
 for(m,_)in [(l,ld),(x,xd)]{for name in ["genesis.v1","namespace.v1"]{if m.contains_key(&format!("{name}.stage")){return if m.contains_key(name){"HOLD_PUBLISHED_STAGE_RETAINED"}else{"HOLD_VERIFIED_STAGE"}}}}
 let lg=l.contains_key("genesis.v1");let xg=x.contains_key("genesis.v1");let ln=l.contains_key("namespace.v1");let xn=x.contains_key("namespace.v1");let locks=l.contains_key("genesis.lock")||x.contains_key("genesis.lock");
 if (ln&&!lg)||(xn&&!xg){return "HOLD_DESCRIPTOR_WITHOUT_GENESIS"}
 if lg&&xg&&ln&&xn{return if locks{"HOLD_COMPLETE_LOCK_RETAINED"}else{"GENESIS_MATCH"}}
 if !lg&&!xg&&!ln&&!xn{return "HOLD_LOCK_ONLY"}
 if lg!=xg{return "HOLD_ONE_SIDED_GENESIS"}
 "HOLD_MISSING_DESCRIPTOR"
}
fn run(a:&[String])->Option<()> {let [_,l,x,source,pin]=a else{return None};let l=Path::new(l);let x=Path::new(x);if fs::canonicalize(l).ok()?==fs::canonicalize(x).ok()?{return None}let b=read(Path::new(source),456)?;let(ns,_,keys)=genesis::qualify(&b,pin)?;let ld=genesis::descriptor(ns,&keys,"registry",pin);let xd=genesis::descriptor(ns,&keys,"finality",pin);let lm=capture(l)?;let xm=capture(x)?;let c=classify(&lm,&xm,&b,&ld,&xd,pin);let c=if lm!=capture(l)?||xm!=capture(x)?||b!=read(Path::new(source),456)?{"HOLD_CHANGED"}else{c};println!("classification={c}\nINDEPENDENT_CONTROL=UNVERIFIED\nOWNER_LIVENESS=UNVERIFIED\nAUTHORITY=NONE");Some(())}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: invalid genesis reference or initialization inventory");std::process::exit(1)}}
