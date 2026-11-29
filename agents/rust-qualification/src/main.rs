use sha2::{Digest,Sha256};
use serde_json::{json,Value};
const D:&str="JANE-EMU:GUEST-WITNESS:v1";
const S:&str="page-local guest observations; shared ancestry; no independent witness or cross-session continuity claim";
fn hash(v:Value)->String {format!("{:x}",Sha256::digest(serde_json::to_vec(&v).expect("encode")))}
fn main(){
 let a:Value=serde_json::from_str(include_str!("../../anchors-v1.json")).expect("anchors");
 let mut h=hash(json!([D,"genesis",S,128]));
 assert_eq!(h,a["genesis"].as_str().unwrap());
 assert_eq!(hash(json!([D,"manifest",S,128,0,h])),a["empty"].as_str().unwrap());
 for (i,owner) in ["JANE","TOPH"].iter().enumerate(){
 let learners:Vec<Value>=["JANE","TOPH","PATRICIA"].iter().map(|id|json!([id,if id==owner{"playing"}else{"observing"},1,2,3])).collect();
 h=hash(json!([D,"record",h,[i+1,"local shared emulator",0,30+i,owner,learners]]));
 assert_eq!(h,a[if i==0{"first"}else{"head"}].as_str().unwrap());
 }
 assert_eq!(hash(json!([D,"manifest",S,128,2,h])),a["manifest"].as_str().unwrap());
 println!("5/5 frozen digest anchors PASS");
}
#[test] fn frozen_anchors(){main();}
