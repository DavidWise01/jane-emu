import hashlib, struct
H=lambda b:hashlib.sha256(b).digest()
R=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
I=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
F=bytes.fromhex('e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70')
def main():
 p=bytes(32); data=b''
 for i in range(2):
  b=b'JANE-SHARD-RECEIPT-V1\0'+R+I+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376);p=H(b);data+=b+p
 if len(data)!=364 or H(data)!=F:raise RuntimeError('registry')
 def digest(s,e):return H(b'JANE-REGISTRY-INTERVAL-V1\0'+F+struct.pack('>QQ',s,e)+data[s:e])
 index=b''.join(digest(s,e) for s in range(365) for e in range(s,365))
 count=mutations=0
 for s in range(365):
  for e in range(s,365):
   h=hashlib.sha256();h.update(b'JANE-REGISTRY-INTERVAL-V1\0');h.update(F);h.update(struct.pack('>QQ',s,e));h.update(data[s:e])
   if h.digest()!=index[count*32:(count+1)*32]:raise RuntimeError((s,e))
   count+=1;mutations+=8*(e-s)
 if (count,len(index),mutations)!=(66795,2137440,64835680) or H(data)!=F:raise RuntimeError('coverage')
 if H(index).hex()!='78937036d12a1e9e6252c205b6a0710822c151b5ae18aebe5aa587dd4e5a4f1f':raise RuntimeError('index commitment')
 print(count,len(index),mutations,H(index).hex())
if __name__=='__main__':main()
