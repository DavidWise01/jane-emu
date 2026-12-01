// Qualification-only fault injection; never deploy this binary as a writer.
fn crash(point:&str){if std::env::var("JANE_CRASH_POINT").ok().as_deref()==Some(point){eprintln!("INJECTED:{point}");std::process::abort()}}
// Exclusive v1: isolated admission namespace, strict versioned local records.
// Single trusted local ledger; no automatic recovery or external mutation authority.
mod c{include!("constitution.rs");
pub(super) fn qualify(p:&[u8],n:u16,h:&str,a:&[u8],r:&[Vec<u8>;3],s:&[Vec<u8>;3],k:[&str;3],challenge:[u8;32])->Option<()>{crypto::check(challenge,k,r,s)?;semantics(p,n,h,a,r)}
pub(super) fn load(p:&str,n:u64)->Option<Vec<u8>>{crypto::load(p,n)}
pub(super) fn decode(s:&str)->Option<[u8;32]>{crypto::anchor(s)}}
mod external{include!("external_custody.rs");pub(super) fn check(dir:&str,domain:&str,keys:[&str;4],epoch:u64,pin:&str,head:[u8;32])->bool{let check=||{let d=Path::new(dir);for name in ["ack.lock","ack.stage"]{if !matches!(fs::symlink_metadata(d.join(name)),Err(e) if e.kind()==std::io::ErrorKind::NotFound){return None}}let a=scan(d,ack::decode(domain)?,&ack::keys(keys)?)?;if a!=(epoch,head,ack::decode(pin)?){return None}Some(())};check().is_some()&&check().is_some()}}
use sha2::{Digest,Sha256};
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path};
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|v|format!("{v:02x}")).collect()}
// Both namespaces are provisioned out of band with identical, pinned protocol descriptors.
fn namespace(l:&str,x:&str,d:&str,j:&str,t:&str,p:&str,k:&str)->bool{let check=||{let l=Path::new(l);let x=Path::new(x);if l.canonicalize().ok()?==x.canonicalize().ok()?{return None}let expected=format!("JANE-EXCLUSIVE-NAMESPACE:v1\ndomain={d}\njane={j}\ntoph={t}\npatricia={p}\nack={k}\n");for dir in [l,x]{let file=dir.join("namespace.v1");if c::load(file.to_str()?,512)?!=expected.as_bytes(){return None}for entry in fs::read_dir(dir).ok()?{let e=entry.ok()?;let name=e.file_name().into_string().ok()?;if name=="namespace.v1"{continue}if dir==l&&name=="exclusive.lock"{continue}let suffix=if dir==l{".admitted"}else{".ack"};let idx=name.strip_suffix(suffix)?.parse::<u64>().ok()?;if !(1..=1024).contains(&idx)||name!=format!("{idx:04}{suffix}")||!e.file_type().ok()?.is_file(){return None}}}Some(())};check().is_some()}
fn run(a:&[String])->Option<()>{
 let [_,ledger,epoch,nonce,p,n,head,archive,j,t,k,jr,js,tr,ts,pr,ps,pin,prior_epoch,prior_head,custody,domain,ack_key,custody_pin]=a else{return None};
 let e=epoch.parse::<u64>().ok()?;if e==0||e>1024||e.to_string()!=*epoch{return None}
 let pe=prior_epoch.parse::<u64>().ok()?;let ph=c::decode(prior_head)?;if pe>=1024||e!=pe+1||pe.to_string()!=*prior_epoch{return None}
 let n=n.parse::<u16>().ok()?;let prefix=c::load(p,57384)?;let ar=c::load(archive,57420)?;
 let mut m=b"JANE-EXCLUSIVE:v1\0".to_vec();m.extend(c::decode(domain)?);m.extend(c::decode(ack_key)?);m.extend(c::decode(custody_pin)?);m.extend(pe.to_be_bytes());m.extend(ph);m.extend(e.to_be_bytes());m.extend(c::decode(nonce)?);m.extend(n.to_be_bytes());m.extend(c::decode(head)?);m.extend(hash(&ar));for key in [j,t,k]{m.extend(c::decode(key)?)}
 let challenge=hash(&m);if challenge!=c::decode(pin)?{return None}
 let r=[c::load(jr,1024)?,c::load(tr,1024)?,c::load(pr,1024)?];let s=[c::load(js,64)?,c::load(ts,64)?,c::load(ps,64)?];
 c::qualify(&prefix,n,head,&ar,&r,&s,[j,t,k],challenge)?;
 if !namespace(ledger,custody,domain,j,t,k,ack_key){return None}
 let d=Path::new(ledger);let lock=d.join("exclusive.lock");let f=OpenOptions::new().create_new(true).write(true).open(&lock).ok()?;f.sync_all().ok()?;File::open(d).ok()?.sync_all().ok()?;crash("admission-lock");
 // Inspect contiguous canonical receipts; reject gaps, duplicate nonce, malformed history.
 let result=(||{let mut seen=std::collections::HashSet::new();let mut previous=[0u8;32];let mut count=0u64;
 for i in 1..=1024u64{let path=d.join(format!("{i:04}.admitted"));match fs::symlink_metadata(&path){Err(x)if x.kind()==std::io::ErrorKind::NotFound=>{},Ok(meta)if meta.is_file()=>{if i!=count+1{return None}if meta.len()>512{return None}let mut b=String::new();File::open(path).ok()?.take(513).read_to_string(&mut b).ok()?;if b.len()>512{return None}let fields:Vec<_>=b.lines().collect();if fields.len()!=5||fields[0]!="JANE-EXCLUSIVE-CONSUMED:v1"||fields[1]!=format!("epoch={i}")||fields[4]!=format!("previous={}",hex(&previous)){return None}let v=fields[2].strip_prefix("nonce=")?;c::decode(v)?;let ch=fields[3].strip_prefix("challenge=")?;c::decode(ch)?;if b!=format!("JANE-EXCLUSIVE-CONSUMED:v1\nepoch={i}\nnonce={v}\nchallenge={ch}\nprevious={}\n",hex(&previous)){return None}if !seen.insert(v.to_owned()){return None}previous=hash(b.as_bytes());count=i},_=>return None}}
 if count!=pe||previous!=ph||e!=count+1||seen.contains(nonce)||!namespace(ledger,custody,domain,j,t,k,ack_key){return Some(None)}
 // Local lock prevents cooperative concurrent consumption. Recheck custody under that lock.
 if !external::check(custody,domain,[j,t,k,ack_key],pe,custody_pin,ph){return Some(None)}
 let body=format!("JANE-EXCLUSIVE-CONSUMED:v1\nepoch={e}\nnonce={nonce}\nchallenge={pin}\nprevious={}\n",hex(&previous));let mut out=OpenOptions::new().create_new(true).write(true).open(d.join(format!("{e:04}.admitted"))).ok()?;crash("admission-created");out.write_all(body.as_bytes()).ok()?;crash("admission-written");out.sync_all().ok()?;File::open(d).ok()?.sync_all().ok()?;crash("admission-synced");Some(Some(hash(body.as_bytes())))})();
 // On ambiguous I/O failure retain lock. Ordinary stale challenge releases it.
 let accepted=result?;drop(f);fs::remove_file(lock).ok()?;File::open(d).ok()?.sync_all().ok()?;crash("admission-released");let next=accepted?;println!("epoch={e}\nhead={}",hex(&next));Some(())
}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: exclusive admission or custody mismatch");std::process::exit(1)}println!("EXCLUSIVE_CONSUMED\nINDEPENDENT_CONTROL=UNVERIFIED\nAUTHORITY=NONE")}
