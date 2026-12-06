import hashlib, struct, time, tempfile, os
from pathlib import Path
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
INDEX=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
OLD=bytes.fromhex('de318f8b10a064a77a3d07347a6a273fcac5e7cf93b6907eea4dcc35db6d8a28')
TIP=bytes.fromhex('8fda08ec5ff94b2745664eb38daab0f2b6ea6efc5fa08a538cb3a3cc41ee99d7')
def main():
 p=bytes(32); data=b''
 for s in range(9):
  b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+INDEX+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);data+=b+p
 if len(data)!=1602 or H(data[:1424])!=OLD or H(data)!=TIP:raise RuntimeError('ancestry')
 inventory=b''.join(H(data[:k]) for k in range(1603))
 if len(inventory)!=51296:raise RuntimeError('inventory')
 counts=[0,0,0]; controls=0; start=time.monotonic()
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'registry.bin'
  with path.open('xb') as f:f.write(data);f.flush();os.fsync(f.fileno())
  for k in range(1603):
   w=bytearray(data[:k]);ref=inventory[32*k:32*(k+1)]
   if H(w)!=ref or (ref==TIP)!=(k==1602):raise RuntimeError(('control',k))
   controls+=1; group=2 if k==1602 else 1 if k%178==0 else 0
   for j in range(k):
    for bit in range(8):
     w[j]^=1<<bit
     if H(w)==ref:raise RuntimeError(('mutation',k,j,bit))
     w[j]^=1<<bit;counts[group]+=1
   if w!=data[:k]:raise RuntimeError(('restore',k))
  if path.read_bytes()!=data or H(data)!=TIP:raise RuntimeError('preservation')
 if sum(counts)!=10272024 or controls!=1603:raise RuntimeError('coverage')
 print(counts,controls,len(inventory),H(inventory).hex(),time.monotonic()-start)
if __name__=='__main__':main()
