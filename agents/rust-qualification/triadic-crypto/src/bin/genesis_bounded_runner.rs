// Linux bounded execution of trusted, allowlisted binaries. Not a security sandbox.
use std::{fs::{self,File,OpenOptions},io::{Read,Write},path::Path,process::{Command,Stdio,ExitStatus},os::unix::process::{CommandExt,ExitStatusExt},time::{Duration,Instant},thread};
const LIMIT:usize=65536;
#[repr(C)]struct Rlimit{cur:u64,max:u64}
unsafe extern "C"{fn setrlimit(resource:i32,lim:*const Rlimit)->i32;fn kill(pid:i32,sig:i32)->i32;}
pub(crate) struct Outcome{pub status:ExitStatus,pub stdout:Vec<u8>,pub stderr:Vec<u8>}
fn cap(p:&Path)->Option<Vec<u8>>{let mut b=Vec::new();File::open(p).ok()?.take((LIMIT+1)as u64).read_to_end(&mut b).ok()?;if b.len()>LIMIT{return None}Some(b)}
fn receipt(dir:&Path,s:&str)->Option<()> {let mut f=OpenOptions::new().create_new(true).write(true).open(dir.join("termination.txt")).ok()?;f.write_all(s.as_bytes()).ok()?;f.sync_all().ok()}
pub(crate) fn execute(exe:&Path,args:&[String],dir:&Path,ms:u64)->Option<Outcome>{
 if ms==0||ms>30000{return None}fs::create_dir(dir).ok()?;let op=dir.join("stdout");let ep=dir.join("stderr");let o=OpenOptions::new().create_new(true).write(true).open(&op).ok()?;let e=OpenOptions::new().create_new(true).write(true).open(&ep).ok()?;
 let mut cmd=Command::new(exe);cmd.args(args).stdin(Stdio::null()).stdout(Stdio::from(o)).stderr(Stdio::from(e)).env_clear().env("LANG","C").process_group(0);
 // Linux x86_64/aarch64 resource constants: CPU, FSIZE, CORE, NOFILE, AS.
 unsafe{cmd.pre_exec(||{for(resource,value)in [(0,10u64),(1,LIMIT as u64),(4,0),(7,64),(9,536870912)]{let l=Rlimit{cur:value,max:value};if setrlimit(resource,&l)!=0{return Err(std::io::Error::last_os_error())}}Ok(())});}
 let mut child=match cmd.spawn(){Ok(c)=>c,Err(_)=>{receipt(dir,"SPAWN_REFUSED\n")?;return None}};let pid=child.id()as i32;let start=Instant::now();
 let (status,reason)=loop{let poll=child.try_wait();match poll{Ok(Some(s))=>break(Some(s),"EXIT"),Err(_)=>break(None,"WAIT_ERROR"),Ok(None)=>{}}if start.elapsed()>=Duration::from_millis(ms){break(None,"TIMEOUT")}if fs::metadata(&op).ok().map(|m|m.len()>=LIMIT as u64).unwrap_or(true)||fs::metadata(&ep).ok().map(|m|m.len()>=LIMIT as u64).unwrap_or(true){break(None,"OUTPUT_LIMIT")}thread::sleep(Duration::from_millis(5))};
 // Stop remaining members of the cooperative process group before capturing outputs.
 unsafe{kill(-pid,9);}let status=match status{Some(s)=>s,None=>{let _=child.kill();let _=child.wait();receipt(dir,&format!("{reason}\n"))?;return None}};
 let stdout=cap(&op)?;let stderr=cap(&ep)?;if stdout.len()>=LIMIT||stderr.len()>=LIMIT{receipt(dir,"OUTPUT_LIMIT\n")?;return None}if let Some(sig)=status.signal(){receipt(dir,&format!("SIGNAL={sig}\n"))?;return None}receipt(dir,&format!("EXIT_CODE={}\n",status.code()?))?;Some(Outcome{status,stdout,stderr})
}
fn main(){let a:Vec<String>=std::env::args().collect();let result=(||{let [_,exe,dir,ms,args@..]=a.as_slice()else{return None};let exe=fs::canonicalize(exe).ok()?;let out=execute(&exe,args,Path::new(dir),ms.parse().ok()?)?;println!("EXIT_CODE={}\nSTDOUT_BYTES={}\nSTDERR_BYTES={}\nAUTHORITY=NONE",out.status.code()?,out.stdout.len(),out.stderr.len());Some(())})();if result.is_none(){eprintln!("HOLD: bounded execution refused");std::process::exit(1)}}
