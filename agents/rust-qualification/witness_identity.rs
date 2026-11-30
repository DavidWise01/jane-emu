// Linux process-instance evidence; no reclamation or authentication authority.
use std::{fs,io::{self,Read},path::Path};
#[derive(Debug,PartialEq,Eq)]
struct Identity{boot:String,pid:u32,start:u64,token:String}
fn bad()->io::Error{io::Error::new(io::ErrorKind::InvalidData,"identity evidence invalid")}
fn hex(s:&str,n:usize)->bool{s.len()==n&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn start(stat:&str,pid:u32)->Option<u64>{let (left,right)=stat.rsplit_once(") ")?;let (p,_)=left.split_once(" (")?;if p.parse::<u32>().ok()?!=pid{return None}right.split_whitespace().nth(19)?.parse().ok()}
fn boot()->io::Result<String>{let s=fs::read_to_string("/proc/sys/kernel/random/boot_id")?.trim().to_owned();if s.len()!=36||!s.bytes().all(|b|b.is_ascii_hexdigit()||b==b'-'){return Err(bad())}Ok(s)}
fn observe(pid:u32)->io::Result<u64>{start(&fs::read_to_string(format!("/proc/{pid}/stat"))?,pid).ok_or_else(bad)}
impl Identity{
 fn encode(&self)->String{format!("JANE-CUSTODY-ID:v1\nboot={}\npid={}\nstart={}\ntoken={}\n",self.boot,self.pid,self.start,self.token)}
 fn parse(s:&str)->Option<Self>{let mut l=s.lines();if l.next()? != "JANE-CUSTODY-ID:v1"{return None}let boot=l.next()?.strip_prefix("boot=")?.to_owned();let pid=l.next()?.strip_prefix("pid=")?.parse::<u32>().ok()?;let start=l.next()?.strip_prefix("start=")?.parse::<u64>().ok()?;let token=l.next()?.strip_prefix("token=")?.to_owned();if pid==0||!hex(&token,64)||l.next().is_some(){return None}let v=Self{boot,pid,start,token};if v.encode()!=s{return None}Some(v)}
}
fn capture()->io::Result<Identity>{let pid=std::process::id();let mut b=[0;32];fs::File::open("/dev/urandom")?.read_exact(&mut b)?;let token=b.iter().map(|x|format!("{x:02x}")).collect();Ok(Identity{boot:boot()?,pid,start:observe(pid)?,token})}
fn inspect(v:&Identity,expected:&str)->&'static str{if !hex(expected,64)||v.token!=expected{return "TOKEN_MISMATCH"}let Ok(b)=boot()else{return "UNOBSERVED"};if b!=v.boot{return "BOOT_MISMATCH"}match observe(v.pid){Ok(t)if t==v.start=>"INSTANCE_MATCH",Ok(_)=>"START_MISMATCH",Err(e)if e.kind()==io::ErrorKind::NotFound=>"PID_NOT_OBSERVED",Err(_)=>"UNOBSERVED"}}
fn run()->io::Result<()>{let a:Vec<_>=std::env::args().collect();match a.as_slice(){[_,cmd]if cmd=="capture"=>{print!("{}",capture()?.encode());Ok(())},[_,cmd,path,token]if cmd=="inspect"=>{let p=Path::new(path);let m=fs::symlink_metadata(p)?;if !m.is_file()||m.len()>512{return Err(bad())}let mut s=String::new();fs::File::open(p)?.take(513).read_to_string(&mut s)?;if s.len()>512{return Err(bad())}let v=Identity::parse(&s).ok_or_else(bad)?;let c=inspect(&v,token);println!("classification={c}\nauthority=NONE");Ok(())},_=>Err(bad())}}
fn main(){if let Err(e)=run(){eprintln!("HOLD: {e}");std::process::exit(1)}}
#[test]fn stat_parser(){let s=format!("42 (name ) with spaces) S {} 987",vec!["0";18].join(" "));assert_eq!(start(&s,42),Some(987));assert_eq!(start(&s,43),None)}
#[test]fn roundtrip(){let v=Identity{boot:"test".into(),pid:42,start:123,token:"a".repeat(64)};assert_eq!(Identity::parse(&v.encode()),Some(v));assert!(Identity::parse("pid=42\n").is_none())}
