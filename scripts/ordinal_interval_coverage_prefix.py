import hashlib,struct
H=lambda b:hashlib.sha256(b).digest()
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
I=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
R=bytes.fromhex('8e2b55971983798f3eb228cd024ff535ba77f0b3487e4f95f72f0c49354d7fc1')
def main():
 p=bytes(32);d=b''
 for s in range(2):
  b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+I+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));p=H(b);d+=b+p
 if len(d)!=356 or H(d)!=R:raise RuntimeError('registry')
 def header(n):return b'JANE-INTERVAL-COVERAGE-PREFIX-V1\0'+R+struct.pack('>Q',n)
 index=b''.join(H(header(n)+d[:n]) for n in range(357)); counts=[0,0,0];controls=0
 for n in range(357):
  h=header(n);w=bytearray(d[:n]);ref=index[32*n:32*(n+1)]
  if H(h+w)!=ref:raise RuntimeError(('control',n))
  controls+=1;category=2 if n==356 else 1 if n%178==0 else 0
  for j in range(n):
   for bit in range(8):
    w[j]^=1<<bit
    if H(h+w)==ref:raise RuntimeError(('mutation',n,j,bit))
    counts[category]+=1;w[j]^=1<<bit
  if w!=d[:n]:raise RuntimeError('preservation')
 if sum(counts)!=508368 or controls!=357 or H(d)!=R:raise RuntimeError('coverage')
 print(counts,controls,len(index),H(index).hex())
if __name__=='__main__':main()
