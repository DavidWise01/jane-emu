// JCV4 recovery: read an anchored prefix, emit only a suffix to a separate sink.
use std::io::{self,Read,Write};
mod sha{include!("schedule.rs");pub fn digest(parts:&[&[u8]])->[u8;32]{let mut s=Stream::new();for p in parts{s.update(p)}s.finish()}}
fn hash(parts:&[&[u8]])->[u8;32]{sha::digest(parts)}
struct State{header:[u8;40],head:[u8;32],n:u16,q:[u32;32],start:usize,len:usize,next:u32,active:bool}
impl State{
 fn step(&mut self,op:u8,a:f64,b:f64,c:u8)->Option<u32>{if c>1{return None}let mut result=0;match op{
 0=>{if b!=0.0||c!=0{return None}if a.is_finite()&&a>=0.0&&a.fract()==0.0&&a<=9007199254740991.0&&self.len<32{self.q[(self.start+self.len)&31]=self.next;self.next+=1;self.len+=1;result=1}},
 1=>{if !self.active&&c==1&&a.is_finite()&&a>=30.0&&b.is_finite()&&(0.0..=24.0).contains(&b)&&self.len>0{self.active=true;result=self.q[self.start]}},
 2=>{if b!=0.0{return None}if self.active&&self.len>0&&self.q[self.start] as f64==a{self.active=false;if c==1{self.start=(self.start+1)&31;self.len-=1;result=1}}},_=>return None}Some(result)}
 fn result(&mut self,row:&[u8;56])->Option<u32>{self.step(row[2],f64::from_bits(u64::from_be_bytes(row[4..12].try_into().ok()?)),f64::from_bits(u64::from_be_bytes(row[12..20].try_into().ok()?)),row[3])}
 fn recover<R:Read>(mut r:R,n:u16,anchor:[u8;32])->Option<Self>{if n>1024{return None}let mut header=[0;40];r.read_exact(&mut header).ok()?;if &header[..4]!=b"JCV4"||header[4..8]!=1024u32.to_be_bytes(){return None}let mut s=Self{header,head:hash(&[b"JCV4:G",&header]),n:0,q:[0;32],start:0,len:0,next:1,active:false};
 for i in 1..=n{let mut row=[0;56];r.read_exact(&mut row).ok()?;if u16::from_be_bytes(row[..2].try_into().ok()?)!=i||s.result(&row)?!=u32::from_be_bytes(row[20..24].try_into().ok()?){return None}let h=hash(&[b"JCV4:R",&s.head,&row[..24]]);if h!=row[24..]{return None}s.head=h;s.n=i}
 let mut extra=[0;1];if r.read(&mut extra).ok()?!=0||s.head!=anchor{return None}Some(s)}
 fn append<W:Write>(&mut self,input:[u8;18],out:&mut W)->Option<()>{if self.n==1024{return None}let mut row=[0;56];row[..2].copy_from_slice(&(self.n+1).to_be_bytes());row[2..20].copy_from_slice(&input);let result=self.result(&row)?;row[20..24].copy_from_slice(&result.to_be_bytes());let h=hash(&[b"JCV4:R",&self.head,&row[..24]]);row[24..].copy_from_slice(&h);out.write_all(&row).ok()?;self.n+=1;self.head=h;Some(())}
 fn finish<W:Write>(&self,out:&mut W)->Option<()>{let mut t=[0;36];t[2..4].copy_from_slice(&self.n.to_be_bytes());let h=hash(&[b"JCV4:M",&self.header,&t[..4],&self.head]);t[4..].copy_from_slice(&h);out.write_all(&t).ok()?;out.flush().ok()}
}
fn anchor(s:&str)->Option<[u8;32]>{if s.len()!=64||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}let mut a=[0;32];for i in 0..32{a[i]=u8::from_str_radix(&s[2*i..2*i+2],16).ok()?}Some(a)}
fn run()->Option<()>{let mut args=std::env::args().skip(1);let path=args.next()?;let n=args.next()?.parse().ok()?;let h=anchor(&args.next()?)?;if args.next().is_some(){return None}let mut s=State::recover(std::fs::File::open(path).ok()?,n,h)?;let mut input=io::stdin().lock();let mut out=io::stdout().lock();loop{let mut row=[0;18];match input.read(&mut row[..1]).ok()?{0=>break,1=>{},_=>return None}input.read_exact(&mut row[1..]).ok()?;s.append(row,&mut out)?}s.finish(&mut out)}
fn main(){if run().is_none(){eprintln!("HOLD: invalid prefix, operation or sink");std::process::exit(1)}}
