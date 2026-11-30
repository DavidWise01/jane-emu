// Cooperative custody in a trusted local directory. Never replace an existing archive.
use std::{fs::{self,File,OpenOptions},io::{self,Read,Write,Seek,SeekFrom},path::{Path}};
mod recovery{include!("reawakening.rs");pub(super) fn extend<R:Read,I:Read,W:Write>(r:R,n:u16,h:&str,mut input:I,out:&mut W)->Option<()> {let mut s=State::recover(r,n,anchor(h)?)?;loop{let mut row=[0;18];if input.read(&mut row[..1]).ok()?==0{break}input.read_exact(&mut row[1..]).ok()?;s.append(row,out)?}s.finish(out)}}
mod verifier{include!("incremental.rs");pub(super) fn check<R:Read>(r:R)->bool{verify(r).is_some()}}
fn fail(s:&str)->io::Error{io::Error::new(io::ErrorKind::InvalidData,s)}
fn custody(prefix:&Path,count:u16,head:&str,dir:&Path,mut input:impl Read)->io::Result<()> {
 if count>1024{return Err(fail("count"))}let lock=dir.join("writer.lock");let stage=dir.join("successor.stage");let target=dir.join("successor.jcv4");
 let mut owner=OpenOptions::new().write(true).create_new(true).open(&lock)?;
 writeln!(owner,"pid={}",std::process::id())?;owner.sync_all()?;
 // Leave lock and stage on any failure, including ambiguous publication.
 let result=(||{if target.exists(){return Err(fail("target exists"))}
 let mut source=File::open(prefix)?;let mut old=Vec::new();Read::by_ref(&mut source).take(57385).read_to_end(&mut old)?;if old.len()!=40+56*usize::from(count){return Err(fail("prefix length"))}
 let mut pending=OpenOptions::new().read(true).write(true).create_new(true).open(&stage)?;
 pending.write_all(&old)?;
 recovery::extend(old.as_slice(),count,head,&mut input,&mut pending).ok_or_else(||fail("recovery or operation"))?;
 pending.sync_all()?;pending.seek(SeekFrom::Start(0))?;if !verifier::check(&mut pending){return Err(fail("staged verification"))}
 // Same-directory hard link is atomic no-replace on supporting filesystems.
 fs::hard_link(&stage,&target)?;File::open(dir)?.sync_all()?;fs::remove_file(&stage)?;File::open(dir)?.sync_all()?;Ok(())})();
 if result.is_ok(){drop(owner);fs::remove_file(&lock)?;File::open(dir)?.sync_all()?}result
}
fn main(){let args:Vec<_>=std::env::args().collect();let result=if args.len()==5{args[2].parse::<u16>().map_err(|_|fail("count")).and_then(|n|custody(Path::new(&args[1]),n,&args[3],Path::new(&args[4]),io::stdin().lock()))}else{Err(fail("usage: custody PREFIX COUNT HEAD DIRECTORY"))};match result{Ok(())=>println!("PUBLISHED"),Err(e)=>{eprintln!("HOLD: {e}");std::process::exit(1)}}}
