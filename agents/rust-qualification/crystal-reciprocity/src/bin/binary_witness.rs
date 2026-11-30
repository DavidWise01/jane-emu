use serde_json::{Value,json};
use std::{io::{self,Read},collections::VecDeque};
mod sha {include!("../../../schedule.rs");pub fn digest(b:&[u8])->String{sha256(b)}}
const D:&str="JANE-EMU:PUBLICATION-CRYSTAL:v2";
fn hash(v:Value)->String{sha::digest(serde_json::to_string(&v).unwrap().as_bytes())}
fn fields(q:&VecDeque<(u64,u64)>,next:u64,acked:u64,rejected:u64,active:bool)->Value{
 let mut a=vec![json!(q.len()),json!(next-1),json!(acked),json!(rejected),json!(active as u8)];
 for i in 0..32{if let Some((s,f))=q.get(i){a.push(json!(s));a.push(json!(f));}else{a.push(json!(-1));a.push(json!(-1));}}Value::Array(a)
}
fn bits(v:&Value)->Option<u64>{let s=v.as_str()?;if s.len()!=16||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}u64::from_str_radix(s,16).ok()}
fn classify(u:u64)->&'static str{let e=(u>>52)&2047;let f=u&((1u64<<52)-1);match(e,f,u>>63){(2047,0,0)=>"positive-infinity",(2047,0,_)=>"negative-infinity",(2047,_,_)=>"nan",(0,0,0)=>"positive-zero",(0,0,_)=>"negative-zero",(0,_,_)=>"subnormal",_=>"normal"}}
fn verify(p:&Value)->Option<()>{
 if p.as_object()?.len()!=7||p["domain"]!=D||p["capacity"]!=1024{return None}
 let artifact=p["artifact"].as_str()?;if artifact.len()!=64||!artifact.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return None}
 let rows=p["records"].as_array()?;let links=p["links"].as_array()?;if rows.len()>1024||rows.len()!=links.len(){return None}
 let(mut q,mut next,mut acked,mut rejected,mut active)=(VecDeque::new(),1u64,0u64,0u64,false);
 let mut head=hash(json!([D,"genesis",artifact,1024]));
 for(i,r)in rows.iter().enumerate(){let a=r.as_array()?;if a.len()!=11||a[0]!=json!(i+1)||a[1]!=json!(i)||a[2]!=fields(&q,next,acked,rejected,active){return None}
 let xb=bits(&a[4])?;let yb=bits(&a[5])?;let x=f64::from_bits(xb);let y=f64::from_bits(yb);let c=a[6].as_bool()?;let mut result=0u64;
 match a[3].as_u64()?{0=>{if y!=0.0||c{return None}if !x.is_finite()||x<0.0||x.fract()!=0.0||x>9007199254740991.0||q.len()==32{rejected+=1}else{q.push_back((next,x as u64));next+=1;result=1}},
 1=>{if !active&&c&&x.is_finite()&&x>=30.0&&y.is_finite()&&(0.0..=24.0).contains(&y)&&!q.is_empty(){active=true;result=q.front()?.0}},
 2=>{if y!=0.0{return None}if active&&q.front()?.0 as f64==x{active=false;if c{q.pop_front();acked+=1;result=1}}},_=>return None}
 if a[7]!=json!(result)||a[8]!=fields(&q,next,acked,rejected,active)||a[9]!=classify(xb)||a[10]!=classify(yb){return None}
 head=hash(json!([D,"record",head,r]));if links[i]!=head{return None}
 }
 if p["head"]!=head||p["manifest"]!=hash(json!([D,"manifest",artifact,1024,rows.len(),head])){return None}Some(())
}
fn main(){let mut s=String::new();io::stdin().take(2_097_153).read_to_string(&mut s).unwrap();if s.len()>2_097_152{std::process::exit(1)}let ok=serde_json::from_str::<Value>(&s).ok().and_then(|p|verify(&p)).is_some();println!("{}",if ok{"PASS"}else{"REJECT"});if !ok{std::process::exit(1)}}
