// Explicit eight-word register bank; original circular schedule remains unchanged.
const K:[u32;64]=[
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];

// Logical position j is stored at (H+j)&7; H is a compile-time constant.
#[inline(always)]
fn round<const H:usize>(v:&mut [u32;8],k:u32,w:u32){
 let [a,b,c,d,e,f,g,h]=[v[(H+0)&7],v[(H+1)&7],v[(H+2)&7],v[(H+3)&7],v[(H+4)&7],v[(H+5)&7],v[(H+6)&7],v[(H+7)&7]];
 let t1=h.wrapping_add(e.rotate_right(6)^e.rotate_right(11)^e.rotate_right(25)).wrapping_add((e&f)^(!e&g)).wrapping_add(k).wrapping_add(w);
 let t2=(a.rotate_right(2)^a.rotate_right(13)^a.rotate_right(22)).wrapping_add((a&b)^(a&c)^(b&c));
 v[(H+7)&7]=t1.wrapping_add(t2);
 v[(H+3)&7]=d.wrapping_add(t1);
}
fn compress(h:&mut [u32;8],block:&[u8;64]){
 let mut w=[0u32;16];for i in 0..16{w[i]=u32::from_be_bytes(block[i*4..i*4+4].try_into().unwrap())}
 let mut v=*h;
 step::<0>(&mut v,&mut w);
 step::<1>(&mut v,&mut w);
 step::<2>(&mut v,&mut w);
 step::<3>(&mut v,&mut w);
 step::<4>(&mut v,&mut w);
 step::<5>(&mut v,&mut w);
 step::<6>(&mut v,&mut w);
 step::<7>(&mut v,&mut w);
 step::<8>(&mut v,&mut w);
 step::<9>(&mut v,&mut w);
 step::<10>(&mut v,&mut w);
 step::<11>(&mut v,&mut w);
 step::<12>(&mut v,&mut w);
 step::<13>(&mut v,&mut w);
 step::<14>(&mut v,&mut w);
 step::<15>(&mut v,&mut w);
 step::<16>(&mut v,&mut w);
 step::<17>(&mut v,&mut w);
 step::<18>(&mut v,&mut w);
 step::<19>(&mut v,&mut w);
 step::<20>(&mut v,&mut w);
 step::<21>(&mut v,&mut w);
 step::<22>(&mut v,&mut w);
 step::<23>(&mut v,&mut w);
 step::<24>(&mut v,&mut w);
 step::<25>(&mut v,&mut w);
 step::<26>(&mut v,&mut w);
 step::<27>(&mut v,&mut w);
 step::<28>(&mut v,&mut w);
 step::<29>(&mut v,&mut w);
 step::<30>(&mut v,&mut w);
 step::<31>(&mut v,&mut w);
 step::<32>(&mut v,&mut w);
 step::<33>(&mut v,&mut w);
 step::<34>(&mut v,&mut w);
 step::<35>(&mut v,&mut w);
 step::<36>(&mut v,&mut w);
 step::<37>(&mut v,&mut w);
 step::<38>(&mut v,&mut w);
 step::<39>(&mut v,&mut w);
 step::<40>(&mut v,&mut w);
 step::<41>(&mut v,&mut w);
 step::<42>(&mut v,&mut w);
 step::<43>(&mut v,&mut w);
 step::<44>(&mut v,&mut w);
 step::<45>(&mut v,&mut w);
 step::<46>(&mut v,&mut w);
 step::<47>(&mut v,&mut w);
 step::<48>(&mut v,&mut w);
 step::<49>(&mut v,&mut w);
 step::<50>(&mut v,&mut w);
 step::<51>(&mut v,&mut w);
 step::<52>(&mut v,&mut w);
 step::<53>(&mut v,&mut w);
 step::<54>(&mut v,&mut w);
 step::<55>(&mut v,&mut w);
 step::<56>(&mut v,&mut w);
 step::<57>(&mut v,&mut w);
 step::<58>(&mut v,&mut w);
 step::<59>(&mut v,&mut w);
 step::<60>(&mut v,&mut w);
 step::<61>(&mut v,&mut w);
 step::<62>(&mut v,&mut w);
 step::<63>(&mut v,&mut w);
 for (x,y) in h.iter_mut().zip(v){*x=x.wrapping_add(y)}
}
#[inline(always)]
fn schedule<const I:usize>(w:&mut [u32;16])->u32 {
 if I>=16{let x=w[(I+1)&15];let y=w[(I+14)&15];let s0=x.rotate_right(7)^x.rotate_right(18)^(x>>3);let s1=y.rotate_right(17)^y.rotate_right(19)^(y>>10);w[I&15]=w[I&15].wrapping_add(s0).wrapping_add(w[(I+9)&15]).wrapping_add(s1)}
 w[I&15]
}
#[inline(always)]
fn step<const I:usize>(v:&mut [u32;8],w:&mut [u32;16]){
 let word=schedule::<I>(w);
 match I&7 {0=>round::<0>(v,K[I],word),1=>round::<7>(v,K[I],word),2=>round::<6>(v,K[I],word),3=>round::<5>(v,K[I],word),4=>round::<4>(v,K[I],word),5=>round::<3>(v,K[I],word),6=>round::<2>(v,K[I],word),7=>round::<1>(v,K[I],word),_=>unreachable!()}
}
struct Stream{h:[u32;8],buf:[u8;64],used:usize,bytes:u64}
impl Stream{
 fn new()->Self{Self{h:[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],buf:[0;64],used:0,bytes:0}}
 fn update(&mut self,mut input:&[u8]){
 self.bytes=self.bytes.checked_add(u64::try_from(input.len()).expect("length")).filter(|n|*n<=u64::MAX/8).expect("message too long");
 if self.used>0{let n=(64-self.used).min(input.len());self.buf[self.used..self.used+n].copy_from_slice(&input[..n]);self.used+=n;input=&input[n..];if self.used==64{compress(&mut self.h,&self.buf);self.used=0}else{return}}
 while input.len()>=64{let block:&[u8;64]=input[..64].try_into().unwrap();compress(&mut self.h,block);input=&input[64..]}
 self.buf[..input.len()].copy_from_slice(input);self.used=input.len();
 }
 fn finish(mut self)->[u8;32]{let bits=self.bytes*8;self.buf[self.used]=0x80;self.buf[self.used+1..].fill(0);if self.used>=56{compress(&mut self.h,&self.buf);self.buf.fill(0)}self.buf[56..].copy_from_slice(&bits.to_be_bytes());compress(&mut self.h,&self.buf);let mut out=[0;32];for (chunk,v) in out.chunks_exact_mut(4).zip(self.h){chunk.copy_from_slice(&v.to_be_bytes())}out}
}
fn hex(d:[u8;32])->String{use std::fmt::Write;let mut s=String::with_capacity(64);for b in d{write!(&mut s,"{b:02x}").unwrap()}s}
fn sha256(input:&[u8])->String{let mut s=Stream::new();s.update(input);hex(s.finish())}
const D:&str="JANE-EMU:GUEST-WITNESS:v1";
const S:&str="page-local guest observations; shared ancestry; no independent witness or cross-session continuity claim";
fn anchor(name:&str)->&'static str{
 let raw=include_str!("../anchors-v1.json");
 let key=format!("\"{name}\": \"");
 let (_,tail)=raw.split_once(&key).expect("anchor missing");
 let value=tail.split_once('"').unwrap().0;
 assert!(value.len()==64 && value.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)));value
}
fn hash(s:String)->String{sha256(s.as_bytes())}
fn manifest(n:usize,h:&str)->String{hash(format!(r#"["{D}","manifest","{S}",128,{n},"{h}"]"#))}
fn check(){
 let mut h=hash(format!(r#"["{D}","genesis","{S}",128]"#));assert_eq!(h,anchor("genesis"));
 assert_eq!(manifest(0,&h),anchor("empty"));
 for (i,owner) in ["JANE","TOPH"].into_iter().enumerate(){
 let learners=["JANE","TOPH","PATRICIA"].into_iter().map(|id|{let role=if id==owner{"playing"}else{"observing"};format!(r#"["{id}","{role}",1,2,3]"#)}).collect::<Vec<_>>().join(",");
 let seq=i+1;let frame=30+i;
 h=hash(format!(r#"["{D}","record","{h}",[{seq},"local shared emulator",0,{frame},"{owner}",[{learners}]]]"#));
 assert_eq!(h,anchor(if i==0{"first"}else{"head"}));
 }
 assert_eq!(manifest(2,&h),anchor("manifest"));
}
fn main(){check();println!("5/5 frozen anchors PASS");}
#[test]fn empty(){assert_eq!(sha256(b""),"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")}
#[test]fn abc(){assert_eq!(sha256(b"abc"),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")}
#[test]fn multi_block(){assert_eq!(sha256(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),"248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1")}
#[test]fn million(){assert_eq!({let mut s=Stream::new();for _ in 0..1000{s.update(&[b'a';1000]);}hex(s.finish())},"cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0")}
#[test]fn frozen(){check()}

#[test]fn partitions(){let data=[0xabu8;257];for len in [0,1,55,56,57,63,64,65,119,120,127,128,129,257]{let expected=sha256(&data[..len]);for step in [1,2,7,31,55,56,63,64,65,127,256]{let mut s=Stream::new();for chunk in data[..len].chunks(step){s.update(chunk);s.update(&[])}assert_eq!(hex(s.finish()),expected,"len={len}, step={step}")}}}
#[test]fn state_bound(){assert!(std::mem::size_of::<Stream>()<=128)}

#[cfg(test)] mod baseline {include!("specialized.rs");pub fn test_digest(data:&[u8])->String{sha256(data)}}
#[test]fn cross_schedule(){let mut data=[0u8;1024];for (i,b) in data.iter_mut().enumerate(){*b=(i as u32*73+19) as u8;}for len in [0,1,55,56,57,63,64,65,119,120,127,128,129,255,256,257,511,512,513,1024]{assert_eq!(sha256(&data[..len]),baseline::test_digest(&data[..len]),"length {len}")}}
#[test]fn schedule_bound(){assert_eq!(std::mem::size_of::<[u32;16]>(),64)}

#[test]fn round_parity(){let mut v=[0x12345678,0xabcdef01,0x76543210,0xfedcba98,1,2,3,4];let mut head=0usize;for i in 0..256usize{let [a,b,c,d,e,f,g,h]=std::array::from_fn(|j|v[(head+j)&7]);let w=(i as u32).wrapping_mul(0x9e3779b9);let t1=h.wrapping_add(e.rotate_right(6)^e.rotate_right(11)^e.rotate_right(25)).wrapping_add((e&f)^(!e&g)).wrapping_add(K[i&63]).wrapping_add(w);let t2=(a.rotate_right(2)^a.rotate_right(13)^a.rotate_right(22)).wrapping_add((a&b)^(a&c)^(b&c));let expected=[t1.wrapping_add(t2),a,b,c,d.wrapping_add(t1),e,f,g];match head {0=>round::<0>(&mut v,K[i&63],w),1=>round::<1>(&mut v,K[i&63],w),2=>round::<2>(&mut v,K[i&63],w),3=>round::<3>(&mut v,K[i&63],w),4=>round::<4>(&mut v,K[i&63],w),5=>round::<5>(&mut v,K[i&63],w),6=>round::<6>(&mut v,K[i&63],w),7=>round::<7>(&mut v,K[i&63],w),_=>unreachable!()};head=(head+7)&7;assert_eq!(std::array::from_fn::<_,8,_>(|j|v[(head+j)&7]),expected,"round {i}");}}
#[test]fn explicit_array_envelope(){assert_eq!(std::mem::size_of::<[u32;8]>(),32);assert_eq!(std::mem::size_of::<[u32;16]>(),64);assert!(std::mem::size_of::<Stream>()+96<=224);}

#[test]fn expanded_schedule_parity(){for seed in 0..32u32{let mut w=std::array::from_fn(|i|seed.wrapping_mul(0x9e3779b9).wrapping_add(i as u32*73));let mut full=[0u32;64];full[..16].copy_from_slice(&w);for i in 16..64{let x=full[i-15];let y=full[i-2];full[i]=full[i-16].wrapping_add(x.rotate_right(7)^x.rotate_right(18)^(x>>3)).wrapping_add(full[i-7]).wrapping_add(y.rotate_right(17)^y.rotate_right(19)^(y>>10));}let actual=[schedule::<0>(&mut w),schedule::<1>(&mut w),schedule::<2>(&mut w),schedule::<3>(&mut w),schedule::<4>(&mut w),schedule::<5>(&mut w),schedule::<6>(&mut w),schedule::<7>(&mut w),schedule::<8>(&mut w),schedule::<9>(&mut w),schedule::<10>(&mut w),schedule::<11>(&mut w),schedule::<12>(&mut w),schedule::<13>(&mut w),schedule::<14>(&mut w),schedule::<15>(&mut w),schedule::<16>(&mut w),schedule::<17>(&mut w),schedule::<18>(&mut w),schedule::<19>(&mut w),schedule::<20>(&mut w),schedule::<21>(&mut w),schedule::<22>(&mut w),schedule::<23>(&mut w),schedule::<24>(&mut w),schedule::<25>(&mut w),schedule::<26>(&mut w),schedule::<27>(&mut w),schedule::<28>(&mut w),schedule::<29>(&mut w),schedule::<30>(&mut w),schedule::<31>(&mut w),schedule::<32>(&mut w),schedule::<33>(&mut w),schedule::<34>(&mut w),schedule::<35>(&mut w),schedule::<36>(&mut w),schedule::<37>(&mut w),schedule::<38>(&mut w),schedule::<39>(&mut w),schedule::<40>(&mut w),schedule::<41>(&mut w),schedule::<42>(&mut w),schedule::<43>(&mut w),schedule::<44>(&mut w),schedule::<45>(&mut w),schedule::<46>(&mut w),schedule::<47>(&mut w),schedule::<48>(&mut w),schedule::<49>(&mut w),schedule::<50>(&mut w),schedule::<51>(&mut w),schedule::<52>(&mut w),schedule::<53>(&mut w),schedule::<54>(&mut w),schedule::<55>(&mut w),schedule::<56>(&mut w),schedule::<57>(&mut w),schedule::<58>(&mut w),schedule::<59>(&mut w),schedule::<60>(&mut w),schedule::<61>(&mut w),schedule::<62>(&mut w),schedule::<63>(&mut w)];assert_eq!(actual,full);}}
