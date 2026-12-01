// Cooperative custody in a trusted local directory. Never replace an existing archive.
use std::{fs::{self,File,OpenOptions},io::{self,Read,Write,Seek,SeekFrom},path::{Path}};
mod recovery{include!("reawakening.rs");pub(super) fn extend<R:Read,I:Read,W:Write>(r:R,n:u16,h:&str,mut input:I,out:&mut W)->Option<()> {let mut s=State::recover(r,n,anchor(h)?)?;loop{let mut row=[0;18];if input.read(&mut row[..1]).ok()?==0{break}input.read_exact(&mut row[1..]).ok()?;s.append(row,out)?}s.finish(out)}}
mod verifier{include!("incremental.rs");pub(super) fn check<R:Read>(r:R)->bool{verify(r).is_some()}}
mod identity{include!("witness_identity.rs");pub(super) fn declaration()->io::Result<String>{Ok(capture()?.encode())}}
mod digest{include!("schedule.rs");pub(super) fn hash(b:&[u8])->String{sha256(b)}}
fn fail(s:&str)->io::Error{io::Error::new(io::ErrorKind::InvalidData,s)}
fn bounded(p:&Path,n:u64)->io::Result<Vec<u8>>{let mut b=Vec::new();File::open(p)?.take(n+1).read_to_end(&mut b)?;if b.len() as u64>n{return Err(fail("size"))}Ok(b)}
fn emit(p:&Path,s:&str,dir:&Path)->io::Result<()>{let mut f=OpenOptions::new().write(true).create_new(true).open(p)?;f.write_all(s.as_bytes())?;f.sync_all()?;File::open(dir)?.sync_all()}
fn custody(prefix:&Path,count:u16,head:&str,dir:&Path,mut input:impl Read)->io::Result<()> {
 if count>1024{return Err(fail("count"))}let lock=dir.join("writer.lock");let stage=dir.join("successor.stage");let target=dir.join("successor.jcv4");
 let witness=dir.join("intent.receipt");let observed=dir.join("observed.receipt");let reconciled=dir.join("reconciled.receipt");let declaration=format!("{}count={}\nhead={}\n",identity::declaration()?,count,head);if head.len()!=64||!head.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return Err(fail("anchor"))}
 let mut owner=OpenOptions::new().write(true).create_new(true).open(&lock)?;
 owner.write_all(declaration.as_bytes())?;owner.sync_all()?;File::open(dir)?.sync_all()?;
 // Leave lock and stage on any failure, including ambiguous publication.
 let result=(||{if target.exists()||witness.exists()||observed.exists()||reconciled.exists(){return Err(fail("target exists"))}
 let mut source=File::open(prefix)?;let mut old=Vec::new();Read::by_ref(&mut source).take(57385).read_to_end(&mut old)?;if old.len()!=40+56*usize::from(count){return Err(fail("prefix length"))}
 let mut pending=OpenOptions::new().read(true).write(true).create_new(true).open(&stage)?;
 pending.write_all(&old)?;
 recovery::extend(old.as_slice(),count,head,&mut input,&mut pending).ok_or_else(||fail("recovery or operation"))?;
 pending.sync_all()?;pending.seek(SeekFrom::Start(0))?;if !verifier::check(&mut pending){return Err(fail("staged verification"))}
 // Same-directory hard link is atomic no-replace on supporting filesystems.
 pending.seek(SeekFrom::Start(0))?;let mut sealed=Vec::new();Read::by_ref(&mut pending).take(57421).read_to_end(&mut sealed)?;if sealed.len()>57420{return Err(fail("size"))}let receipt=format!("JANE-TRIAD:INTENT:v1\n{}archive_sha256={}\n",declaration,digest::hash(&sealed));let mut w=OpenOptions::new().write(true).create_new(true).open(&witness)?;w.write_all(receipt.as_bytes())?;w.sync_all()?;File::open(dir)?.sync_all()?;
 fs::hard_link(&stage,&target)?;File::open(dir)?.sync_all()?;let actual=bounded(&target,57420)?;if actual!=sealed||!verifier::check(actual.as_slice()){return Err(fail("publication mismatch"))}let obs=format!("JANE-TRIAD:OBSERVED:v1\nintent_sha256={}\narchive_sha256={}\n",digest::hash(receipt.as_bytes()),digest::hash(&actual));emit(&observed,&obs,dir)?;fs::remove_file(&stage)?;File::open(dir)?.sync_all()?;if bounded(&witness,1024)?!=receipt.as_bytes()||bounded(&observed,1024)?!=obs.as_bytes()||bounded(&target,57420)?!=actual{return Err(fail("reconciliation mismatch"))}let rec=format!("JANE-TRIAD:RECONCILED:v1\nobserved_sha256={}\nclassification=TARGET_VERIFIED\n",digest::hash(obs.as_bytes()));emit(&reconciled,&rec,dir)?;Ok(())})();
 if result.is_ok(){drop(owner);fs::remove_file(&lock)?;File::open(dir)?.sync_all()?}result
}
fn main(){let args:Vec<_>=std::env::args().collect();let result=if args.len()==5{args[2].parse::<u16>().map_err(|_|fail("count")).and_then(|n|custody(Path::new(&args[1]),n,&args[3],Path::new(&args[4]),io::stdin().lock()))}else{Err(fail("usage: triadic PREFIX COUNT HEAD DIRECTORY"))};match result{Ok(())=>println!("PUBLISHED"),Err(e)=>{eprintln!("HOLD: {e}");std::process::exit(1)}}}
