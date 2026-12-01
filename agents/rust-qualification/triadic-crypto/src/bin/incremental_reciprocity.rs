// Pinned incremental reciprocal checkpoint. No historical file mutation.
mod reference{include!("multi_epoch.rs");
pub(super) fn bytes(s:&str)->Option<Vec<u8>>{decode(s)}
pub(super) fn signature(b:&[u8],i:usize,old:[u8;32],prior:[u8;32],d:[u8;32],k:&[VerifyingKey])->Option<[u8;32]>{ack(b,i,old,prior,d,k)}}
use sha2::{Digest,Sha256};use ed25519_dalek::VerifyingKey;
use std::{collections::BTreeSet,fs::File,io::{Read,Write}};
const LIMIT:usize=1024;const HEADER:usize=234;
fn hash(b:&[u8])->[u8;32]{Sha256::digest(b).into()}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
fn decode(s:&str)->Option<[u8;32]>{reference::bytes(s)?.try_into().ok()}
fn read(p:&str,max:usize)->Option<Vec<u8>>{let mut b=Vec::new();File::open(p).ok()?.take(max as u64+1).read_to_end(&mut b).ok()?;if b.len()>max{return None}Some(b)}
struct State{n:usize,domain:[u8;32],keys:Vec<VerifyingKey>,local:[u8;32],custody:[u8;32],nonces:BTreeSet<[u8;32]>}
impl State{
fn parse(b:&[u8])->Option<Self>{if b.len()<HEADER||&b[..8]!=b"JANEIC01"{return None}let n=u16::from_be_bytes(b[8..10].try_into().ok()?)as usize;if n>LIMIT||b.len()!=HEADER+32*n{return None}let domain=b[10..42].try_into().ok()?;let mut keys=Vec::new();for x in b[42..170].chunks_exact(32){let k=VerifyingKey::from_bytes(&x.try_into().ok()?).ok()?;if k.is_weak()||keys.contains(&k){return None}keys.push(k)}// two 32-byte heads follow the identities
let local=b[170..202].try_into().ok()?;let custody=b[202..234].try_into().ok()?;let mut nonces=BTreeSet::new();for x in b[234..].chunks_exact(32){if !nonces.insert(x.try_into().ok()?){return None}}let s=Self{n,domain,keys,local,custody,nonces};if s.nonces.len()!=n||s.encode()!=b||n==0&&(local!=[0;32]||custody!=[0;32]){return None}Some(s)}
fn encode(&self)->Vec<u8>{let mut b=b"JANEIC01".to_vec();b.extend((self.n as u16).to_be_bytes());b.extend(self.domain);for k in &self.keys{b.extend(k.to_bytes())}b.extend(self.local);b.extend(self.custody);for n in &self.nonces{b.extend(n)}b}
fn extend(&mut self,l:&[u8],a:&[u8])->Option<()> {if self.n>=LIMIT{return None}let i=self.n+1;let s=std::str::from_utf8(l).ok()?;let q:Vec<_>=s.lines().collect();if q.len()!=5{return None}let nonce=q[2].strip_prefix("nonce=")?;let ch=q[3].strip_prefix("challenge=")?;let nonce_bytes=decode(nonce)?;decode(ch)?;if self.nonces.contains(&nonce_bytes)||s!=format!("JANE-EXCLUSIVE-CONSUMED:v1\nepoch={i}\nnonce={nonce}\nchallenge={ch}\nprevious={}\n",hex(&self.local)){return None}let next=hash(l);if reference::signature(a,i,self.local,self.custody,self.domain,&self.keys)?!=next{return None}self.nonces.insert(nonce_bytes);self.n=i;self.local=next;self.custody=hash(a);Some(())}
}
fn output(b:&[u8])->Option<()>{std::io::stdout().lock().write_all(b).ok()}
fn run(a:&[String])->Option<()> {match a{
[_,cmd,d,j,t,p,k]if cmd=="genesis"=>{let mut keys=Vec::new();for x in [j,t,p,k]{let key=VerifyingKey::from_bytes(&decode(x)?).ok()?;if key.is_weak()||keys.contains(&key){return None}keys.push(key)}let s=State{n:0,domain:decode(d)?,keys,local:[0;32],custody:[0;32],nonces:BTreeSet::new()};output(&s.encode())},
[_,cmd,p,pin,l,c]if cmd=="extend"=>{let b=read(p,HEADER+32*LIMIT)?;if hash(&b)!=decode(pin)?{return None}let mut s=State::parse(&b)?;s.extend(&read(l,512)?,&read(c,168)?)?;output(&s.encode())},_=>None}}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: invalid checkpoint or successor");std::process::exit(1)}}
