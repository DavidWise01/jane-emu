use std::io::{self,Read};
use std::collections::VecDeque;
mod sha{include!("schedule.rs");pub fn digest(b:&[u8])->[u8;32]{let mut s=Stream::new();s.update(b);s.finish()}}
fn hash(parts:&[&[u8]])->[u8;32]{let b=parts.concat();sha::digest(&b)}
fn verify<R:Read>(mut r:R)->Option<()>{
 let mut header=[0u8;40];r.read_exact(&mut header).ok()?;if &header[..4]!=b"JCV4"{return None}if u32::from_be_bytes(header[4..8].try_into().ok()?)!=1024{return None}
 let mut head=hash(&[b"JCV4:G",&header]);let(mut q,mut next,mut active)=(VecDeque::<u32>::new(),1u32,false);
 let mut n=0usize;loop{let mut row=[0u8;56];r.read_exact(&mut row[..2]).ok()?;let seq=u16::from_be_bytes(row[..2].try_into().ok()?) as usize;if seq==0{let mut trailer=[0u8;36];r.read_exact(&mut trailer[2..]).ok()?;if u16::from_be_bytes(trailer[2..4].try_into().ok()?) as usize!=n||trailer[4..]!=hash(&[b"JCV4:M",&header,&trailer[..4],&head]){return None}let mut extra=[0u8;1];if r.read(&mut extra).ok()?!=0{return None}return Some(())}if n==1024||seq!=n+1{return None}r.read_exact(&mut row[2..]).ok()?;if row[3]>1{return None}let c=row[3]==1;let a=f64::from_bits(u64::from_be_bytes(row[4..12].try_into().ok()?));let b=f64::from_bits(u64::from_be_bytes(row[12..20].try_into().ok()?));let mut result=0;
 match row[2]{0=>{if b!=0.0||c{return None}if a.is_finite()&&a>=0.0&&a.fract()==0.0&&a<=9007199254740991.0&&q.len()<32{q.push_back(next);next+=1;result=1}},1=>{if !active&&c&&a.is_finite()&&a>=30.0&&b.is_finite()&&(0.0..=24.0).contains(&b)&&!q.is_empty(){active=true;result=*q.front()?}},2=>{if b!=0.0{return None}if active&&*q.front()? as f64==a{active=false;if c{q.pop_front();result=1}}},_=>return None}
 if result!=u32::from_be_bytes(row[20..24].try_into().ok()?){return None}head=hash(&[b"JCV4:R",&head,&row[..24]]);if head!=row[24..]{return None}n+=1;}
}
fn main(){let ok=verify(io::stdin().lock()).is_some();println!("{}",if ok{"PASS"}else{"REJECT"});if !ok{std::process::exit(1)}}
