import hashlib,struct,time
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
R=bytes.fromhex('0c914c4c7a554228d286926f32e32d4c25e76bb796dff90067df98ce9cbd6ced')
p=bytes(32);d=b''
for s in range(7):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);d+=b+p
if len(d)!=1246 or H(d)!=R:raise RuntimeError(('registry',len(d),H(d).hex()))
def header(n):return b'JANE-INTERVAL-COVERAGE-PREFIX-V1\0'+R+struct.pack('>Q',n)
index=b''.join(H(header(n)+d[:n]) for n in range(1247));counts=[0,0,0];controls=0;t=time.perf_counter()
for n in range(1247):
 h=header(n);w=bytearray(d[:n]);ref=index[32*n:32*(n+1)]
 if H(h+w)!=ref:raise RuntimeError(('control',n))
 controls+=1;c=2 if n==1246 else 1 if n%178==0 else 0
 for j in range(n):
  for bit in range(8):
   w[j]^=1<<bit
   if H(h+w)==ref:raise RuntimeError(('mutation',n,j,bit))
   counts[c]+=1;w[j]^=1<<bit
 if w!=d[:n]:raise RuntimeError('preservation')
if sum(counts)!=6215048 or controls!=1247 or H(d)!=R:raise RuntimeError(('coverage',counts))
print(counts,controls,len(index),H(index).hex(),time.perf_counter()-t)
