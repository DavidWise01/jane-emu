// Build six independent executables from this identical harness.
#[cfg(core="streaming")] mod engine { include!("streaming.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
#[cfg(core="ring")] mod engine { include!("ring.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
#[cfg(core="register")] mod engine { include!("register.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
#[cfg(core="rotation")] mod engine { include!("rotation.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
#[cfg(core="specialized")] mod engine { include!("specialized.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
#[cfg(core="schedule")] mod engine { include!("schedule.rs"); pub fn digest(x:&[u8])->String{sha256(x)} pub fn anchors(){check()} }
use std::{hint::black_box,time::Instant};
fn main(){
 engine::anchors();
 let mut args=std::env::args().skip(1);
 let mode=args.next().expect("mode");
 let size:usize=args.next().expect("size").parse().unwrap();
 let data:Vec<u8>=(0..size).map(|i|(i.wrapping_mul(73).wrapping_add(19)&255) as u8).collect();
 if mode=="digest"{println!("{}",engine::digest(&data));return}
 assert_eq!(mode,"bench");
 let reps:usize=args.next().expect("reps").parse().unwrap();assert!(reps>0);
 for _ in 0..32{black_box(engine::digest(black_box(&data)));}
 let start=Instant::now();
 for _ in 0..reps{black_box(engine::digest(black_box(&data)));}
 let ns=start.elapsed().as_nanos();
 println!("{size},{reps},{ns}");
}
