// Read-only multi-branch fragment conflict verification.
mod prior {include!("genesis_resource_replay_transaction_fragment_succession.rs");
pub(super) fn branches(a:&[String],left:&[u8],right:&[u8])->Option<(usize,[u8;32])>{
let [la,na,ha,lb,nb,hb,common,registry,rn,rh,intent,txpin,j,t,p,reg,obj,wit,kind,source]=a else{return None};
let n:usize=na.parse().ok()?;let m:usize=nb.parse().ok()?;let k:usize=common.parse().ok()?;let rc:usize=rn.parse().ok()?;if n==0||m==0||n>CAP||m>CAP||k>=n.min(m)||rc>CAP{return None}
let pa=std::fs::canonicalize(la).ok()?;let pb=std::fs::canonicalize(lb).ok()?;if pa.starts_with(&pb)||pb.starts_with(&pa){return None}
let args=vec!["prefix".into(),intent.clone(),txpin.clone(),j.clone(),t.clone(),p.clone(),reg.clone(),obj.clone(),wit.clone(),kind.clone(),source.clone()];let(tx,e,raw,role)=prior::observation(&args)?;let mut keys=Vec::new();for s in [j,t,p]{let key=VerifyingKey::from_bytes(&dec(s)?).ok()?;if key.is_weak()||keys.contains(&key){return None}keys.push(key)}
let ca=Context{ledger:&pa,tx:hash(&tx),intended:&e,role,keys:&keys,count:n};let cb=Context{ledger:&pb,tx:hash(&tx),intended:&e,role,keys:&keys,count:m};
let h1=prior::history(&pa,ca.tx,&e,role)?;let h2=prior::history(&pb,cb.tx,&e,role)?;if h1.0!=dec(ha)?||h2.0!=dec(hb)?||h1.1!=n||h2.1!=m||h1.0==h2.0{return None}
let mut common_head=[0;32];for i in 1..=k{let x=read(&pa.join(format!("{i:04}.frag")),155)?;let y=read(&pb.join(format!("{i:04}.frag")),155)?;if x!=y{return None}common_head=hash(&x);}
if read(&pa.join(format!("{:04}.frag",k+1)),155)?==read(&pb.join(format!("{:04}.frag",k+1)),155)?{return None}
if left.len()!=ROW||right.len()!=ROW||left[8..42]!=right[8..42]{return None}let seq=u16::from_be_bytes(left[8..10].try_into().ok()?)as usize;if seq==0||seq>CAP||rc!=seq-1{return None}let parent:[u8;32]=left[10..42].try_into().ok()?;
let ra=scan(Path::new(registry),&ca,false)?;let rb=scan(Path::new(registry),&cb,false)?;if ra!=rb||ra.0!=dec(rh)?||ra.1!=rc||ra.0!=parent||ra.2>k{return None}
if validate(left,seq,parent,ra.2,&ca)?!=n||validate(right,seq,parent,ra.2,&cb)?!=m{return None}
if prior::history(&pa,ca.tx,&e,role)?!=h1||prior::history(&pb,cb.tx,&e,role)?!=h2||scan(Path::new(registry),&ca,false)?!=ra||scan(Path::new(registry),&cb,false)?!=rb||prior::observation(&args)?!=(tx,e.clone(),raw,role){return None}Some((k,common_head))
}}
use sha2::{Digest,Sha256};use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
const SIZE:usize=1332;
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn read(p:&Path,max:usize)->Option<Vec<u8>>{if !fs::symlink_metadata(p).ok()?.is_file(){return None}let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
fn run(a:&[String])->Option<()> {let [_,mode,receipt,left,right,rest@..]=a else{return None};if rest.len()!=20{return None}let l=read(Path::new(left),645)?;let r=read(Path::new(right),645)?;let(k,h)=prior::branches(rest,&l,&r)?;let mut pair=[l.clone(),r.clone()];pair.sort_by_key(|b|hash(b));let mut b=b"JANEFM01".to_vec();b.extend((k as u16).to_be_bytes());b.extend(h);b.extend(&pair[0]);b.extend(&pair[1]);if b.len()!=SIZE{return None}let p=Path::new(receipt);if read(Path::new(left),645)?!=l||read(Path::new(right),645)?!=r{return None}
if mode=="retain"{let dir=p.parent()?;let d=fs::canonicalize(dir).ok()?;for i in [0,3,7,15,16,17]{let q=fs::canonicalize(&rest[i]).ok()?;if d.starts_with(&q)||q.starts_with(&d){return None}}let expected=format!("{}.fmq",hex(&hash(&b)));if p.file_name()?.to_str()?!=expected{return None}let stage=dir.join(format!("{}.stage",hex(&hash(&b))));let mut f=OpenOptions::new().create_new(true).write(true).open(&stage).ok()?;f.write_all(&b).ok()?;f.sync_all().ok()?;drop(f);if read(&stage,SIZE)?!=b||prior::branches(rest,&l,&r)?!=(k,h){return None}fs::hard_link(&stage,p).ok()?;File::open(dir).ok()?.sync_all().ok()?;fs::remove_file(stage).ok()?;File::open(dir).ok()?.sync_all().ok()?;}else if mode!="inspect"{return None}if read(p,SIZE)?!=b{return None}println!("classification=SIGNED_DIVERGENT_FRAGMENT_HISTORIES\ncommon_records={k}\ncommon_head={}\nreceipt_sha256={}\nINDEPENDENT_CUSTODY=UNVERIFIED\nAUTHORITY=HOLD",hex(&h),hex(&hash(&b)));Some(())}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: multi-branch evidence refused");std::process::exit(1)}}
