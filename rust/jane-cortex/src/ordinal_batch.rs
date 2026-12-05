//! Offline structural verification. Native SHA-256 uses the host sha256sum utility.
pub const TOTAL: u64 = 14_265_810;
pub const CAPACITY: u64 = 1024;
pub type Digest = [u8; 32];
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Checkpoint { pub next: u64, pub head: Digest }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Error { Order, Size, Ancestry, Commitment, HashUnavailable }
fn verify(c: Checkpoint, start: u64, parent: Digest, rows: &[Digest], claimed: Digest,
    sha256: impl FnOnce(&[u8]) -> Result<Digest, Error>) -> Result<Checkpoint, Error> {
    if start != c.next || start >= TOTAL || start % CAPACITY != 0 { return Err(Error::Order); }
    if parent != c.head { return Err(Error::Ancestry); }
    let count = CAPACITY.min(TOTAL-start);
    if rows.len() as u64 != count { return Err(Error::Size); }
    let mut bytes = Vec::with_capacity(64 + rows.len()*32);
    bytes.extend_from_slice(b"JANE-ORDINAL-BATCH-V1\0");
    bytes.extend_from_slice(&parent);
    bytes.extend_from_slice(&start.to_be_bytes());
    bytes.extend_from_slice(&count.to_be_bytes());
    for row in rows { bytes.extend_from_slice(row); }
    if sha256(&bytes)? != claimed { return Err(Error::Commitment); }
    Ok(Checkpoint { next: start+count, head: claimed })
}
#[cfg(test)]
mod tests {
    use super::*;
    // Stub only: exercises structural gates, not cryptographic security.
    #[test] fn gates() {
        let c=Checkpoint{next:0,head:[0;32]};
        let rows=vec![[1;32];1024];
        let h=[2;32];
        let n=verify(c,0,c.head,&rows,h, |_|Ok(h)).unwrap();
        assert_eq!(n.next,1024);
        assert_eq!(verify(n,0,n.head,&rows,h, |_|Ok(h)),Err(Error::Order));
        assert_eq!(verify(c,0,h,&rows,h, |_|Ok(h)),Err(Error::Ancestry));
        assert_eq!(verify(c,0,c.head,&rows[..1],h, |_|Ok(h)),Err(Error::Size));
        assert_eq!(verify(c,0,c.head,&rows,h, |_|Ok([3;32])),Err(Error::Commitment));
        let tail=Checkpoint{next:TOTAL-466,head:h};
        assert_eq!(verify(tail,tail.next,h,&rows[..466],h, |_|Ok(h)).unwrap().next,TOTAL);
    }
}

#[cfg(not(target_arch="wasm32"))]
pub fn verify_native(c: Checkpoint, start: u64, parent: Digest, rows: &[Digest], claimed: Digest)
    -> Result<Checkpoint, Error> {
    verify(c,start,parent,rows,claimed,native_sha256)
}

#[cfg(not(target_arch="wasm32"))]
fn native_sha256(bytes: &[u8]) -> Result<Digest, Error> {
    use std::{io::Write, process::{Command, Stdio}};
    let mut child=Command::new("sha256sum").stdin(Stdio::piped()).stdout(Stdio::piped())
        .stderr(Stdio::null()).spawn().map_err(|_|Error::HashUnavailable)?;
    let written=child.stdin.take().ok_or(Error::HashUnavailable)
        .and_then(|mut input|input.write_all(bytes).map_err(|_|Error::HashUnavailable));
    if written.is_err() { let _=child.kill(); let _=child.wait(); return Err(Error::HashUnavailable); }
    let out=child.wait_with_output().map_err(|_|Error::HashUnavailable)?;
    if !out.status.success() || out.stdout.len()!=68 || &out.stdout[64..]!=b"  -\n" {
        return Err(Error::HashUnavailable);
    }
    let mut digest=[0;32];
    for (i, pair) in out.stdout[..64].chunks_exact(2).enumerate() {
        let s=std::str::from_utf8(pair).map_err(|_|Error::HashUnavailable)?;
        digest[i]=u8::from_str_radix(s,16).map_err(|_|Error::HashUnavailable)?;
    }
    Ok(digest)
}
#[cfg(all(test,not(target_arch="wasm32")))]
mod native_tests {
    use super::*;
    #[test] fn independent_vector_and_mutation() {
        let c=Checkpoint{next:0,head:[0;32]};
        let mut rows=vec![[1;32];1024];
        let expected="199fa736fbcfaad9eec926d2f682d1e4d30522c65a37ef6287960f5a792c5d2b";
        let mut h=[0;32];
        for i in 0..32 { h[i]=u8::from_str_radix(&expected[i*2..i*2+2],16).unwrap(); }
        assert_eq!(verify_native(c,0,c.head,&rows,h).unwrap().next,1024);
        rows[0][0]^=1;
        assert_eq!(verify_native(c,0,c.head,&rows,h),Err(Error::Commitment));
    }
}
