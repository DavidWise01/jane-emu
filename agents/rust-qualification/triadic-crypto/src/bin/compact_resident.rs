// Compact resident protocol: explicit export, bounded commands, pinned initialization.
// Receipt: status u8, epoch u16 BE, local head 32, custody head 32, checkpoint SHA-256 32.
// Export adds u32 BE length and canonical checkpoint bytes. No durability or authority.
mod engine{include!("incremental_reciprocity.rs");
pub(super) fn serve(p:&str,pin:&str)->Option<()>{
 let b=read(p,HEADER+32*LIMIT)?;if hash(&b)!=decode(pin)?{return None}let mut state=State::parse(&b)?;let mut commitment=hash(&b);
 let mut input=std::io::stdin().lock();let mut out=std::io::stdout().lock();
 fn reply(w:&mut impl Write,status:u8,s:&State,h:&[u8;32],export:bool)->Option<()>{
 w.write_all(&[status]).ok()?;w.write_all(&(s.n as u16).to_be_bytes()).ok()?;w.write_all(&s.local).ok()?;w.write_all(&s.custody).ok()?;w.write_all(h).ok()?;
 if export{let b=s.encode();w.write_all(&(b.len()as u32).to_be_bytes()).ok()?;w.write_all(&b).ok()?}w.flush().ok()}
 reply(&mut out,0,&state,&commitment,false)?;
 for _ in 0..2048{let mut op=[0];if input.read(&mut op).ok()?==0{return Some(())}match op[0]{
 1=>{let mut len=[0;2];input.read_exact(&mut len).ok()?;let n=u16::from_be_bytes(len)as usize;if n==0||n>512{return None}let mut l=[0;512];let mut a=[0;168];input.read_exact(&mut l[..n]).ok()?;input.read_exact(&mut a).ok()?;let status=if state.extend(&l[..n],&a).is_some(){commitment=hash(&state.encode());1}else{2};reply(&mut out,status,&state,&commitment,false)?},
 2=>reply(&mut out,3,&state,&commitment,true)?,
 _=>return None}}
 // Do not silently accept additional commands after the attempt boundary.
 if input.read(&mut [0]).ok()?!=0{return None}Some(())
}}
fn main(){let a:Vec<_>=std::env::args().collect();if let [_,p,h]=a.as_slice(){if engine::serve(p,h).is_some(){return}}eprintln!("HOLD: compact resident protocol");std::process::exit(1)}
