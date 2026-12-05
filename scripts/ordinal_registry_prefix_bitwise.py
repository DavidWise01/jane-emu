import hashlib,struct,time
H=lambda b:hashlib.sha256(b).digest()
FROZEN='e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70'
def main():
 t=time.perf_counter();p=bytes(32);d=b''
 root=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b');inv=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
 for i in range(2):
  b=b'JANE-SHARD-RECEIPT-V1\0'+root+inv+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(b);d+=b+p
 if len(d)!=364 or H(d).hex()!=FROZEN:raise RuntimeError('frozen mismatch')
 def classify(x):
  if len(x)%182:return 'fragment'
  if len(x)<364:return 'rollback'
  return 'accept' if len(x)==364 and H(x).hex()==FROZEN else 'mismatch'
 counts=dict(fragment=0,rollback=0,mismatch=0);controls=0
 for n in range(365):
  w=bytearray(d[:n]);expected='accept' if n==364 else 'rollback' if n in (0,182) else 'fragment'
  if classify(w)!=expected:raise RuntimeError(('control',n))
  controls+=1
  for offset in range(n):
   for bit in range(8):
    w[offset]^=1<<bit
    try:
     result=classify(w)
     if result!=('mismatch' if n==364 else expected):raise RuntimeError((n,offset,bit,result))
     counts[result]+=1
    finally:w[offset]^=1<<bit
  if w!=d[:n]:raise RuntimeError(('preservation',n))
 if counts!=dict(fragment=527072,rollback=1456,mismatch=2912) or H(d).hex()!=FROZEN:raise RuntimeError('coverage')
 print(counts,sum(counts.values()),controls,H(d).hex(),time.perf_counter()-t)
if __name__=='__main__':main()
