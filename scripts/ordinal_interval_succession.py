import hashlib, struct, time
H=lambda b:hashlib.sha256(b).digest()
R=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
I=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
INDEX=bytes.fromhex('78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f')
def main():
 t=time.perf_counter();p=bytes(32);data=b''
 for i in range(2):
  b=b'JANE-SHARD-RECEIPT-V1\0'+R+I+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(b);data+=b+p
 if len(data)!=364 or H(data)!=F:raise RuntimeError('registry')
 def header(s,e):return b'JANE-REGISTRY-INTERVAL-V1\0'+F+struct.pack('>QQ',s,e)
 index=b''.join(H(header(s,e)+data[s:e]) for s in range(365) for e in range(s,365))
 if H(index)!=INDEX or len(index)!=2137440:raise RuntimeError(('inventory',H(index).hex()))
 head=bytes(32); records=[]; cursor=0
 for s in range(2):
  tested=controls=0
  for e in range(s,365):
   h=header(s,e);w=bytearray(data[s:e]);ref=index[cursor*32:(cursor+1)*32];cursor+=1
   if H(h+w)!=ref:raise RuntimeError(('control',s,e))
   controls+=1
   for j in range(e-s):
    for bit in range(8):
     w[j]^=1<<bit
     try:
      if H(h+w)==ref:raise RuntimeError(('unexpected match',s,e,j,bit))
      tested+=1
     finally:w[j]^=1<<bit
   if w!=data[s:e]:raise RuntimeError('preservation')
  if (tested,controls)!=(4*(364-s)*(365-s),365-s):raise RuntimeError('coverage')
  body=b'JANE-INTERVAL-COVERAGE-V1\0'+F+INDEX+head+struct.pack('>QQQ',s,controls,tested)
  head=H(body);records.append(body+head);print(s,tested,controls,head.hex(),flush=True)
 if H(data)!=F or H(index)!=INDEX:raise RuntimeError('conservation')
 print('registry',len(b''.join(records)),H(b''.join(records)).hex(),'seconds',time.perf_counter()-t)
if __name__=='__main__':main()
