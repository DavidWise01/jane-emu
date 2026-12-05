//! Offline structural verification. The caller supplies SHA-256 and a trusted checkpoint.
pub const TOTAL: u64 = 14_265_810;
pub const CAPACITY: u64 = 1024;
pub type Digest = [u8; 32];
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Checkpoint { pub next: u64, pub head: Digest }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Error { Order, Size, Ancestry, Commitment }
pub fn verify(c: Checkpoint, start: u64, parent: Digest, rows: &[Digest], claimed: Digest,
    sha256: impl FnOnce(&[u8]) -> Digest) -> Result<Checkpoint, Error> {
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
    if sha256(&bytes) != claimed { return Err(Error::Commitment); }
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
        let n=verify(c,0,c.head,&rows,h, |_|h).unwrap();
        assert_eq!(n.next,1024);
        assert_eq!(verify(n,0,n.head,&rows,h, |_|h),Err(Error::Order));
        assert_eq!(verify(c,0,h,&rows,h, |_|h),Err(Error::Ancestry));
        assert_eq!(verify(c,0,c.head,&rows[..1],h, |_|h),Err(Error::Size));
        assert_eq!(verify(c,0,c.head,&rows,h, |_|[3;32]),Err(Error::Commitment));
        let tail=Checkpoint{next:TOTAL-466,head:h};
        assert_eq!(verify(tail,tail.next,h,&rows[..466],h, |_|h).unwrap().next,TOTAL);
    }
}
