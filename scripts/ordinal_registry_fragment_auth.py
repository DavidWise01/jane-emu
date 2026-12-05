import hashlib, struct, time
H=lambda b:hashlib.sha256(b).digest()
ROOT=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
INV=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
FROZEN='e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70'
def main():
 t=time.perf_counter();p=bytes(32);data=b''
 for i in range(2):
  body=b'JANE-SHARD-RECEIPT-V1\0'+ROOT+INV+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(body);data+=body+p
 if len(data)!=364 or H(data).hex()!=FROZEN:raise RuntimeError(('frozen mismatch',len(data),H(data).hex(),p.hex()))
 def digest(x):return H(b'JANE-REGISTRY-PREFIX-V1\0'+bytes.fromhex(FROZEN)+struct.pack('>Q',len(x))+x)
 index=tuple(digest(data[:n]) for n in range(365)); tested=0;controls=0;authorized=0
 for n in range(365):
  w=bytearray(data[:n]);
  if digest(w)!=index[n]:raise RuntimeError(('control',n))
  controls+=1;authorized+=int(n==364)
  for offset in range(n):
   for bit in range(8):
    w[offset]^=1<<bit
    try:
     if digest(w)==index[n]:raise RuntimeError(('unexpected authentication',n,offset,bit))
     tested+=1
    finally:w[offset]^=1<<bit
  if w!=data[:n]:raise RuntimeError(('preservation',n))
 if (tested,controls,authorized)!=(531440,365,1) or H(data).hex()!=FROZEN:raise RuntimeError('coverage')
 print(tested,controls,authorized,len(b''.join(index)),H(b''.join(index)).hex(),time.perf_counter()-t)
if __name__=='__main__':main()
