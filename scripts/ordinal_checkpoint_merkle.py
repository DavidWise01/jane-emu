"""Synthetic checkpoint Merkle qualification; not independent custody."""
import hashlib, struct
def H(b): return hashlib.sha256(b).digest()
T,N,C=14265810,13932,16384
def main():
    p=bytes(32); rows=[]
    for s in range(0,T,1024):
        c=min(1024,T-s)
        p=H(b'JANE-ORDINAL-BATCH-V1\0'+p+struct.pack('>QQ',s,c)+bytes([1])*(32*c))
        rows.append(struct.pack('>Q',s+c)+p)
    if H(b''.join(rows)).hex()!='a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f':
        raise RuntimeError('inventory mismatch')
    leaf=lambda i,r:H(b'JANE-CHECKPOINT-V1\0'+struct.pack('>Q',i)+r)
    pad=lambda i:H(b'JANE-CHECKPOINT-PAD-V1\0'+struct.pack('>Q',i))
    node=lambda a,b:H(b'JANE-CHECKPOINT-NODE-V1\0'+a+b)
    levels=[[leaf(i,r) for i,r in enumerate(rows)]+[pad(i) for i in range(N,C)]]
    while len(levels[-1])>1:
        a=levels[-1]; levels.append([node(a[i],a[i+1]) for i in range(0,len(a),2)])
    root=levels[-1][0]
    if root.hex()!='10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b': raise RuntimeError('root mismatch')
    def verify(i,r,proof):
        if not 0<=i<N or len(r)!=40 or len(proof)!=14 or any(len(x)!=32 for x in proof): return False
        d=leaf(i,r)
        for s in proof:
            d=node(s,d) if i&1 else node(d,s); i//=2
        return d==root
    count=0
    for i,r in enumerate(rows):
        proof=[a[(i>>j)^1] for j,a in enumerate(levels[:-1])]
        if not verify(i,r,proof): raise RuntimeError(('proof',i))
        count+=len(proof)
    proof=[a[1] for a in levels[:-1]]
    if not verify(0,rows[0],proof): raise RuntimeError('control')
    altered=proof.copy(); altered[0]=bytes(32)
    if any([verify(N,rows[0],proof),verify(0,rows[0],proof[:-1]),verify(1,rows[0],proof),verify(0,bytes(40),proof),verify(0,rows[0],altered)]): raise RuntimeError('adversarial acceptance')
    if count!=195048: raise RuntimeError('coverage')
    print(root.hex(),sum(map(len,levels)),count,C-N,5)
if __name__=='__main__': main()
