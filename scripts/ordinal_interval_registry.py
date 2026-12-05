import hashlib,struct,tempfile,os
from pathlib import Path
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
HEAD=bytes.fromhex('3464d184ac18d8ba13ed4ff61f11228569d99ce9a9b248851126e3c0a1bedb52')
FROZEN='8e2b55971983798f3eb228cd024ff535ba77f0b3487e4f95f72f0c49354d7fc1'
def receipt(s,p):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));return b+H(b)
def verify(d,n,head):
 if not 0<=n<=365 or len(d)!=178*n:raise ValueError('length')
 p=bytes(32)
 for s in range(n):
  r=d[s*178:(s+1)*178]
  if r!=receipt(s,p):raise ValueError('record')
  p=r[-32:]
 if p!=head:raise ValueError('checkpoint')
def main():
 a=receipt(0,bytes(32));b=receipt(1,a[-32:]);d=a+b
 verify(d,2,HEAD)
 if H(d).hex()!=FROZEN:raise RuntimeError('frozen')
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'registry.bin'
  for mode,r,n in [('xb',a,1),('ab',b,2)]:
   with path.open(mode) as f:f.write(r);f.flush();os.fsync(f.fileno())
   verify(path.read_bytes(),n,r[-32:])
  bad=[b'',a,a+a,b+a,a+receipt(2,a[-32:]),d[:-1],d+b]
  for k in (0,26,58,90,122,130,138,146,177):
   w=bytearray(d);w[k]^=1;bad.append(bytes(w))
  for w in bad:
   try:verify(w,2,HEAD)
   except ValueError:continue
   raise RuntimeError('unexpected acceptance')
  assert path.read_bytes()==d
 print(len(d),H(d).hex(),len(bad),'refusals')
if __name__=='__main__':main()
