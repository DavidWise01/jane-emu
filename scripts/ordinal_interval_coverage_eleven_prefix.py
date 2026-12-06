import hashlib,struct,time,tempfile,os
from pathlib import Path
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
p=bytes(32);data=b''
for s in range(11):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);data+=b+p
assert H(data).hex()=='5a4857dd0f0a6fac29b9e1a5e4fbcaa4bb621798f73e40ea82e968374fcb6fa1','historical tip mismatch'
assert H(data[:1780]).hex()=='fae5aec9eacb6f28471e17b0e4bdd670e2e7e4d192bc7685070b427fe30e0731','predecessor mismatch'
inventory=b''.join(H(data[:k]) for k in range(1959)); counts=[0,0,0]; controls=0; t=time.monotonic()
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'registry.bin'
 with path.open('xb') as f:f.write(data);f.flush();os.fsync(f.fileno())
 for k in range(1959):
  w=bytearray(data[:k]); ref=inventory[32*k:32*(k+1)]
  assert H(w)==ref and (ref==H(data))==(k==1958)
  controls+=1; group=2 if k==1958 else 1 if k%178==0 else 0
  for j in range(k):
   for bit in range(8):
    w[j]^=1<<bit
    if H(w)==ref:raise RuntimeError((k,j,bit))
    w[j]^=1<<bit;counts[group]+=1
  assert w==data[:k]
 assert path.read_bytes()==data
assert sum(counts)==15342888 and controls==1959 and len(inventory)==62688
print(counts,controls,len(inventory),H(inventory).hex(),time.monotonic()-t,flush=True)
