// Versioned chronological nonce tree; root is NOT the legacy checkpoint SHA-256.
// Restore JANEMR01 only against an externally supplied Merkle state commitment.
mod engine {include!("incremental_reciprocity.rs");
use super::Tree;
pub(super) fn serve(p:&str,pin:&str)->Option<()> {
 let b=read(p,8+HEADER+64*LIMIT)?;let expected=decode(pin)?;let (mut s,mut tree,mut ordered)=if b.starts_with(b"JANEIC01"){if hash(&b)!=expected{return None}let s=State::parse(&b)?;if s.n!=0{return None}(s,Tree::new(),Vec::new())}else{if b.len()<8+HEADER||&b[..8]!=b"JANEMR01"{return None}let n=u16::from_be_bytes(b[16..18].try_into().ok()?)as usize;if n>LIMIT||b.len()!=8+HEADER+64*n{return None}let end=8+HEADER+32*n;let s=State::parse(&b[8..end])?;let mut tree=Tree::new();let mut ordered=Vec::<[u8;32]>::with_capacity(n);let mut unique=BTreeSet::new();for (i,c) in b[end..].chunks_exact(32).enumerate(){let nonce:[u8;32]=c.try_into().ok()?;if !unique.insert(nonce){return None}tree.insert(i,&nonce);ordered.push(nonce)}if unique!=s.nonces||tree.commit(s.n,&s.domain,&s.keys,&s.local,&s.custody)!=expected{return None}(s,tree,ordered)};
 let mut input=std::io::stdin().lock();let mut out=std::io::stdout().lock();
 fn receipt(w:&mut impl Write,status:u8,s:&State,t:&Tree)->Option<()> {w.write_all(&[status]).ok()?;w.write_all(&(s.n as u16).to_be_bytes()).ok()?;w.write_all(&s.local).ok()?;w.write_all(&s.custody).ok()?;w.write_all(&t.commit(s.n,&s.domain,&s.keys,&s.local,&s.custody)).ok()?;Some(())}
 receipt(&mut out,0,&s,&tree)?;out.flush().ok()?;
 for _ in 0..2048{let mut op=[0];if input.read(&mut op).ok()?==0{return Some(())}match op[0]{
 1=>{let mut len=[0;2];input.read_exact(&mut len).ok()?;let n=u16::from_be_bytes(len)as usize;if n==0||n>512{return None}let mut l=[0;512];let mut a=[0;168];input.read_exact(&mut l[..n]).ok()?;input.read_exact(&mut a).ok()?;
 let nonce=std::str::from_utf8(&l[..n]).ok().and_then(|v|v.lines().nth(2)).and_then(|v|v.strip_prefix("nonce=")).and_then(decode);
 let status=if let Some(nonce)=nonce{if s.extend(&l[..n],&a).is_some(){tree.insert(s.n-1,&nonce);ordered.push(nonce);1}else{2}}else{2};receipt(&mut out,status,&s,&tree)?;},
 2=>{receipt(&mut out,3,&s,&tree)?;let b=s.encode();out.write_all(&(b.len()as u32).to_be_bytes()).ok()?;out.write_all(&b).ok()?;},
 3=>{let mut b=[0;2];input.read_exact(&mut b).ok()?;let index=u16::from_be_bytes(b)as usize;if index>=s.n{receipt(&mut out,2,&s,&tree)?;}else{receipt(&mut out,4,&s,&tree)?;out.write_all(&b).ok()?;for h in tree.proof(index){out.write_all(&h).ok()?;}}},
 4=>{receipt(&mut out,5,&s,&tree)?;let mut b=b"JANEMR01".to_vec();b.extend(s.encode());for n in &ordered{b.extend(n)}out.write_all(&(b.len()as u32).to_be_bytes()).ok()?;out.write_all(&b).ok()?;},
 _=>return None}out.flush().ok()?}
 if input.read(&mut [0]).ok()?!=0{return None}Some(())
}}
use sha2::{Digest,Sha256};use ed25519_dalek::VerifyingKey;
const CAP:usize=1024;
fn digest(parts:&[&[u8]])->[u8;32]{let mut h=Sha256::new();for p in parts{h.update(p)}h.finalize().into()}
fn node(a:&[u8;32],b:&[u8;32])->[u8;32]{digest(&[b"JANE-TREE:N:v1\0",a,b])}
struct Tree{nodes:Box<[[u8;32]]>}
impl Tree{
fn new()->Self{let mut nodes=vec![[0;32];2*CAP].into_boxed_slice();let empty=digest(&[b"JANE-TREE:E:v1\0"]);for i in CAP..2*CAP{nodes[i]=empty}for i in (1..CAP).rev(){nodes[i]=node(&nodes[i*2],&nodes[i*2+1])}Self{nodes}}
fn insert(&mut self,index:usize,nonce:&[u8;32]){let mut i=CAP+index;self.nodes[i]=digest(&[b"JANE-TREE:L:v1\0",&(index as u16).to_be_bytes(),nonce]);while i>1{i/=2;self.nodes[i]=node(&self.nodes[2*i],&self.nodes[2*i+1]);}}
fn proof(&self,index:usize)->Vec<[u8;32]>{let mut i=CAP+index;let mut p=Vec::with_capacity(10);while i>1{p.push(self.nodes[i^1]);i/=2}p}
fn commit(&self,n:usize,d:&[u8;32],keys:&[VerifyingKey],l:&[u8;32],c:&[u8;32])->[u8;32]{let mut h=Sha256::new();h.update(b"JANE-TREE:C:v1\0");h.update((n as u16).to_be_bytes());h.update(d);for k in keys{h.update(k.to_bytes())}h.update(l);h.update(c);h.update(self.nodes[1]);h.finalize().into()}
}
fn main(){let a:Vec<_>=std::env::args().collect();if let [_,p,h]=a.as_slice(){if engine::serve(p,h).is_some(){return}}eprintln!("HOLD: Merkle reawakening protocol");std::process::exit(1)}
