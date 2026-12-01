// Resident bounded session, initialized once from a pinned checkpoint.
// Framing: u16 BE local length, local bytes, 168-byte ack. Response: status byte,
// u32 BE checkpoint length, canonical checkpoint. Invalid complete frames are nonmutating.
mod engine{include!("incremental_reciprocity.rs");
pub(super) fn serve(p:&str,pin:&str)->Option<()>{
 let b=read(p,HEADER+32*LIMIT)?;if hash(&b)!=decode(pin)?{return None}let mut state=State::parse(&b)?;
 let mut input=std::io::stdin().lock();let mut out=std::io::stdout().lock();
 fn reply(w:&mut impl Write,status:u8,b:&[u8])->Option<()>{w.write_all(&[status]).ok()?;w.write_all(&(b.len()as u32).to_be_bytes()).ok()?;w.write_all(b).ok()?;w.flush().ok()}
 reply(&mut out,0,&state.encode())?;
 // Bound all attempts, including rejected ones, to avoid unbounded sessions.
 for _ in 0..2048{let mut len=[0;2];if input.read(&mut len[..1]).ok()?==0{return Some(())}input.read_exact(&mut len[1..]).ok()?;let n=u16::from_be_bytes(len)as usize;if n==0||n>512{return None}let mut local=[0;512];let mut ack=[0;168];input.read_exact(&mut local[..n]).ok()?;input.read_exact(&mut ack).ok()?;
 let status=if state.extend(&local[..n],&ack).is_some(){1}else{2};reply(&mut out,status,&state.encode())?;
 }
 Some(())
}}
fn main(){let args:Vec<_>=std::env::args().collect();if let [_,p,h]=args.as_slice(){if engine::serve(p,h).is_some(){return}}eprintln!("HOLD: invalid resident checkpoint or framing");std::process::exit(1)}
