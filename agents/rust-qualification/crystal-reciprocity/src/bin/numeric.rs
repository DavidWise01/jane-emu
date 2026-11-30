// Raw binary64 inputs; NaN payloads deliberately collapse to canonical NaN.
use std::io::{self,BufRead};
fn main(){for line in io::stdin().lock().lines(){let line=line.unwrap();let x=f64::from_bits(u64::from_str_radix(&line,16).unwrap());let mut b=ryu_js::Buffer::new();let s=if x.is_nan(){"NaN"}else if x==f64::INFINITY{"+Infinity"}else if x==f64::NEG_INFINITY{"-Infinity"}else if x==0.0&&x.is_sign_negative(){"-0"}else{b.format(x)};println!("{s}");}}
