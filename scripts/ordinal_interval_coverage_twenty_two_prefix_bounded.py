import hashlib,struct,time,sys,json,os,tempfile
from pathlib import Path
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
p=bytes(32);data=b''
for s in range(22):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);data+=b+p
TIP=H(data)
if TIP.hex()!='4dcb24636056065e2b4a2ee209d78e4eff73cbb687f890126c4be0d8fcfdbbc1' or H(data[:3738]).hex()!='44ede7b9c2ae636b3b500c6738c03a31b2f6884918b3edd8536ae45d3a1bad49':raise RuntimeError('ancestry')
inventory=b''.join(H(data[:k]) for k in range(3917))
for shard in map(int,sys.argv[1:]):
 if not 0<=shard<22:raise ValueError('range')
 lo=0 if shard==0 else shard*178+1;hi=(shard+1)*178
 counts=[0,0,0];t=time.monotonic()
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'registry.bin'
  with path.open('xb') as f:f.write(data);f.flush();os.fsync(f.fileno())
  for k in range(lo,hi+1):
   w=bytearray(data[:k]);ref=inventory[32*k:32*(k+1)]
   if H(w)!=ref or (ref==TIP)!=(k==3916):raise RuntimeError(('control',k))
   group=2 if k==3916 else 1 if k%178==0 else 0
   for j in range(k):
    for bit in range(8):
     w[j]^=1<<bit
     if H(w)==ref:raise RuntimeError(('mutation',k,j,bit))
     w[j]^=1<<bit
   counts[group]+=8*k
   if w!=data[:k]:raise RuntimeError(('restore',k))
  if path.read_bytes()!=data:raise RuntimeError('preservation')
 if sum(counts)!=8*sum(range(lo,hi+1)):raise RuntimeError('coverage')
 print(json.dumps(dict(shard=shard,lo=lo,hi=hi,counts=counts,controls=hi-lo+1,range_digest=H(inventory[32*lo:32*(hi+1)]).hex(),registry=TIP.hex(),inventory=H(inventory).hex(),seconds=time.monotonic()-t)),flush=True)
