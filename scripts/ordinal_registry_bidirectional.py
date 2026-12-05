"""Synthetic registry fragment authentication; never grants restoration authority."""
import hashlib, struct, time
H=lambda b:hashlib.sha256(b).digest()
ROOT=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
INV=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
FROZEN=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
def main():
 t=time.perf_counter();p=bytes(32);data=b''
 for i in range(2):
  b=b'JANE-SHARD-RECEIPT-V1\0'+ROOT+INV+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(b);data+=b+p
 if len(data)!=364 or H(data)!=FROZEN:raise RuntimeError('registry mismatch')
 old=b''.join(H(b'JANE-REGISTRY-PREFIX-V1\0'+FROZEN+struct.pack('>Q',n)+data[:n]) for n in range(365))
 if H(old).hex()!='1198906f4ba14018c7731641c7468584cab3d5924ec41fbc55283dae9dfd0de7':raise RuntimeError('prefix ancestry mismatch')
 def header(o,s,n):return b'JANE-REGISTRY-BIDIRECTIONAL-V1\0'+FROZEN+struct.pack('>BQQ',o,s,n)
 entries=[];counts=[0,0];controls=orientation=offset=0
 for o in range(2):
  for n in range(365):
   s=0 if o==0 else 364-n;w=bytearray(data[s:s+n]);h=header(o,s,n);ref=H(h+w);entries.append(ref)
   if H(h+bytes(w))!=ref:raise RuntimeError(('control',o,n))
   controls+=1
   if H(header(1-o,s,n)+w)==ref:raise RuntimeError(('orientation',o,n))
   orientation+=1
   if H(header(o,s+1,n)+w)==ref:raise RuntimeError(('offset',o,n))
   offset+=1
   for j in range(n):
    for bit in range(8):
     w[j]^=1<<bit
     try:
      if H(h+w)==ref:raise RuntimeError(('mutation',o,n,j,bit))
      counts[o]+=1
     finally:w[j]^=1<<bit
   if w!=data[s:s+n]:raise RuntimeError('fragment changed')
 if counts!=[531440,531440] or controls!=730 or orientation!=730 or offset!=730 or H(data)!=FROZEN:raise RuntimeError('coverage')
 print(counts,controls,orientation,offset,len(b''.join(entries)),H(b''.join(entries)).hex(),time.perf_counter()-t)
if __name__=='__main__':main()
