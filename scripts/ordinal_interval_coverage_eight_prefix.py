import hashlib,struct,time
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
R=bytes.fromhex('de318f8b10a064a77a3d07347a6a273fcac5e7cf93b6907eea4dcc35db6d8a28')
p=bytes(32);d=b''
for s in range(8):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);d+=b+p
if len(d)!=1424 or H(d)!=R:raise RuntimeError('registry')
def header(n):return b'JANE-INTERVAL-COVERAGE-PREFIX-V1\0'+R+struct.pack('>Q',n)
index=b''.join(H(header(n)+d[:n]) for n in range(1425));counts=[0,0,0];controls=0;t=time.perf_counter()
for n in range(1425):
 h=header(n);w=bytearray(d[:n]);ref=index[32*n:32*(n+1)]
 if H(h+w)!=ref:raise RuntimeError(('control',n))
 controls+=1;c=2 if n==1424 else 1 if n%178==0 else 0
 for j in range(n):
  for bit in range(8):
   w[j]^=1<<bit
   if H(h+w)==ref:raise RuntimeError(('mutation',n,j,bit))
   counts[c]+=1;w[j]^=1<<bit
 if w!=d[:n]:raise RuntimeError('preservation')
if counts!=[8065536,39872,11392] or controls!=1425 or H(d)!=R:raise RuntimeError(('coverage',counts))
print(counts,controls,len(index),H(index).hex(),time.perf_counter()-t)
