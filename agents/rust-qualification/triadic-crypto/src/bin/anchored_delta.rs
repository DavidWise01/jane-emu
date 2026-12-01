// Anchored delta reawakening: read-only historical restore, not an inventory-wide audit.
mod delta {include!("merkle_delta.rs");
pub(super) fn restore(d:&Path,k:usize,anchor:&str,n:usize,target:&str)->Option<Vec<u8>>{
 if k>n||n>CAP||k%STEP!=0||n-k>=STEP||k!=n/STEP*STEP{return None}pin(anchor)?;pin(target)?;
 let mut b=if k==0{read(&d.join("0000.mr"),242)?}else{let a=read(&d.join(format!("{k:04}.md")),MAX)?;if a.len()<80||&a[..8]!=b"JANEMD01"||u16::from_be_bytes(a[8..10].try_into().ok()?)as usize!=k||hex(&a[48..80])!=anchor{return None}let l=u16::from_be_bytes(a[10..12].try_into().ok()?)as usize;let s=u32::from_be_bytes(a[12..16].try_into().ok()?)as usize;if l==0||l>512||s!=242+64*k||a.len()!=248+l+s{return None}a[248+l..].to_vec()};
 if b.len()!=242+64*k||b.get(16..18)?!=(k as u16).to_be_bytes()||previous::root(&b)?!=anchor{return None}
 let mut h=anchor.to_owned();for i in k+1..=n{let a=read(&d.join(format!("{i:04}.md")),760)?;let(next,p)=apply(i,&b,&h,&a)?;b=next;h=p}if h!=target{return None}Some(b)}
pub(super) fn full(d:&Path,g:&str,n:usize,target:&str)->Option<Vec<u8>>{if n>CAP{return None}pin(g)?;pin(target)?;let mut b=read(&d.join("0000.mr"),242)?;if b.len()!=242||previous::root(&b)?!=g{return None}let mut h=g.to_owned();for i in 1..=n{let a=read(&d.join(format!("{i:04}.md")),MAX)?;let(next,p)=apply(i,&b,&h,&a)?;b=next;h=p}if h!=target{return None}Some(b)}
}
use std::{path::Path,io::Write};
fn run(a:&[String])->Option<()> {let b=match a{[_,mode,d,k,anchor,n,target]if mode=="anchor"=>delta::restore(Path::new(d),k.parse().ok()?,anchor,n.parse().ok()?,target)?,[_,mode,d,g,n,target]if mode=="full"=>delta::full(Path::new(d),g,n.parse().ok()?,target)?,_=>return None};std::io::stdout().lock().write_all(&b).ok()}
fn main(){if run(&std::env::args().collect::<Vec<_>>()).is_none(){eprintln!("HOLD: anchored restoration refused");std::process::exit(1)}}
