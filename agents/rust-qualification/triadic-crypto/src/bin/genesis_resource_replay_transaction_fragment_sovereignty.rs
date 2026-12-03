// Read-only triadic authentication of a terminal fragment custody checkpoint.
mod prior {include!("genesis_resource_replay_transaction_fragment.rs");pub(super) fn verify(a:&[String])->Option<()>{custody(a)}}
use ed25519_dalek::{Signature,VerifyingKey};use sha2::{Digest,Sha256};use std::{fs::{self,File},io::Read,path::Path};
const BODY:usize=219;const SIZE:usize=411;
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn dec(s:&str)->Option<[u8;32]>{if s.len()!=64||!s.bytes().all(|c|c.is_ascii_digit()||(b'a'..=b'f').contains(&c)){return None}let mut b=[0;32];for i in 0..32{b[i]=u8::from_str_radix(&s[2*i..2*i+2],16).ok()?}Some(b)}
fn read(p:&Path,max:usize)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
fn run(a:&[String])->Option<()>{
let [_,checkpoint,pin,dir,count,head,intent,txpin,j,t,p,reg,obj,wit,kind,source]=a else{return None};
let n:usize=count.parse().ok()?;if n==0||n>1024||count!=&n.to_string(){return None}
let cp=Path::new(checkpoint);let m=read(cp,SIZE)?;if m.len()!=SIZE||&m[..8]!=b"JANEFS01"||hash(&m)!=dec(pin)?{return None}
let tx=read(Path::new(intent),434)?;if tx.len()!=434||hash(&tx)!=dec(txpin)?{return None}
let row=read(&Path::new(dir).join(format!("{n:04}.frag")),155)?;if row.len()!=155||hash(&row)!=dec(head)?||&row[..8]!=b"JANEFR01"||row[42..74]!=hash(&tx){return None}
let mut body=b"JANEFS01".to_vec();body.extend((n as u16).to_be_bytes());body.extend(hash(&tx));body.extend(&row[74..106]);body.push(row[106]);body.extend(&row[107..123]);body.extend(hash(&row));let mut keys=Vec::new();for s in [j,t,p]{let raw=dec(s)?;let k=VerifyingKey::from_bytes(&raw).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k);body.extend(raw);}if body.len()!=BODY||m[..BODY]!=body{return None}
for(i,k)in keys.iter().enumerate(){let mut msg=b"JANE-FRAGMENT-SOVEREIGNTY:v1\0".to_vec();msg.push(i as u8);msg.extend(&body);k.verify_strict(&msg,&Signature::from_slice(&m[BODY+64*i..BODY+64*(i+1)]).ok()?).ok()?;}
let args=vec!["fragment".into(),"inspect".into(),dir.clone(),count.clone(),head.clone(),intent.clone(),txpin.clone(),j.clone(),t.clone(),p.clone(),reg.clone(),obj.clone(),wit.clone(),kind.clone(),source.clone()];prior::verify(&args)?;
if read(cp,SIZE)?!=m||read(Path::new(intent),434)?!=tx||read(&Path::new(dir).join(format!("{n:04}.frag")),155)?!=row{return None}
println!("classification=SIGNED_FRAGMENT_CUSTODY_MATCH\nrecords={n}\ncheckpoint_sha256={}\nchain_head={}\nINDEPENDENT_OBSERVATION=UNVERIFIED\nAUTHORITY=NONE",hex(&hash(&m)),head);Some(())}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: signed fragment checkpoint refused");std::process::exit(1)}}
