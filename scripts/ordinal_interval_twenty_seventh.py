import hashlib,struct,tempfile,os,time,json
from pathlib import Path
H=lambda b:hashlib.sha256(b).digest()
R=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
I=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
INDEX=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
OLD=bytes.fromhex('c5e799e51c7f28c796ca4fc7602f000c8c301737d136cbcd0020d69c5252867d')
def receipt(s,p):
 b=b'JANE-INTERVAL-COVERAGE-V1\0'+F+INDEX+p+struct.pack('>QQQ',s,365-s,4*(364-s)*(365-s));return b+H(b)
def main():
 p=bytes(32);data=b''
 for i in range(2):
  b=b'JANE-SHARD-RECEIPT-V1\0'+R+I+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(b);data+=b+p
 if len(data)!=364 or H(data)!=F:raise RuntimeError('registry')
 def header(s,e):return b'JANE-REGISTRY-INTERVAL-V1\0'+F+struct.pack('>QQ',s,e)
 index=b''.join(H(header(s,e)+data[s:e]) for s in range(365) for e in range(s,365))
 if len(index)!=2137440 or H(index)!=INDEX:raise RuntimeError('inventory')
 p=bytes(32);old=b''
 for s in range(26):
  r=receipt(s,p);old+=r;p=r[-32:]
 if len(old)!=4628 or H(old)!=OLD:raise RuntimeError('ancestry')
 s=26;cursor=sum(365-i for i in range(s));tested=controls=0;start=time.monotonic()
 for e in range(s,365):
  h=header(s,e);w=bytearray(data[s:e]);ref=index[cursor*32:(cursor+1)*32];cursor+=1
  if H(h+w)!=ref:raise RuntimeError(('control',e))
  controls+=1
  for j in range(e-s):
   for bit in range(8):
    w[j]^=1<<bit
    if H(h+w)==ref:raise RuntimeError(('mutation',e,j,bit))
    tested+=1;w[j]^=1<<bit
  if w!=data[s:e]:raise RuntimeError('preservation')
 if (tested,controls)!=(458328,339) or H(data)!=F or H(index)!=INDEX:raise RuntimeError('coverage')
 new=receipt(s,p);expected=old+new
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'registry.bin'
  with path.open('xb') as f:f.write(old);f.flush();os.fsync(f.fileno())
  if path.read_bytes()!=old:raise RuntimeError('old readback')
  with path.open('ab') as f:f.write(new);f.flush();os.fsync(f.fileno())
  if path.read_bytes()!=expected or expected[:len(old)]!=old:raise RuntimeError('append readback')
 print(json.dumps(dict(mutations=tested,controls=controls,bytes=len(expected),receipt=new[-32:].hex(),registry=H(expected).hex(),seconds=time.monotonic()-start)))
if __name__=='__main__':main()
