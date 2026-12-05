"""Reproduce the first two synthetic coverage receipts; no production authority."""
import hashlib,struct,json
H=lambda b:hashlib.sha256(b).digest()
N=13932; ROOT='10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b'
INV='a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f'
def run():
 p=bytes(32);rows=[]
 for s in range(0,14265810,1024):
  c=min(1024,14265810-s);p=H(b'JANE-ORDINAL-BATCH-V1\0'+p+struct.pack('>QQ',s,c)+bytes([1])*32*c);rows.append(struct.pack('>Q',s+c)+p)
 inventory=b''.join(rows)
 if H(inventory).hex()!=INV:raise RuntimeError('inventory')
 node=lambda a,b:H(b'JANE-CHECKPOINT-NODE-V1\0'+a+b)
 levels=[[H(b'JANE-CHECKPOINT-V1\0'+struct.pack('>Q',i)+r) for i,r in enumerate(rows)]+[H(b'JANE-CHECKPOINT-PAD-V1\0'+struct.pack('>Q',i)) for i in range(N,16384)]]
 while len(levels[-1])>1:
  a=levels[-1];levels.append([node(a[i],a[i+1]) for i in range(0,len(a),2)])
 root=levels[-1][0]
 if root.hex()!=ROOT:raise RuntimeError('root')
 head=bytes(32);receipts=[]
 for shard in range(2):
  start=shard*64;end=min(start+64,N);tested=0
  for i in range(start,end):
   proof=[a[(i>>j)^1] for j,a in enumerate(levels[:-1])];prefix=[levels[0][i]]
   def step(d,s,j):return node(s,d) if (i>>j)&1 else node(d,s)
   for j,s in enumerate(proof):prefix.append(step(prefix[-1],s,j))
   if prefix[-1]!=root:raise RuntimeError(('control',i))
   for j,s in enumerate(proof):
    for bit in range(256):
     w=bytearray(s);w[bit//8]^=1<<(bit%8);d=step(prefix[j],bytes(w),j)
     for k in range(j+1,14):d=step(d,proof[k],k)
     if d==root:raise RuntimeError(('unexpected match',i,j,bit))
     tested+=1
  if tested!=(end-start)*3584 or b''.join(rows)!=inventory:raise RuntimeError('coverage')
  body=b'JANE-SHARD-RECEIPT-V1\0'+root+bytes.fromhex(INV)+head+struct.pack('>QQQQ',shard,start,end,tested)
  new=H(body);receipts.append(dict(shard=shard,start=start,end_exclusive=end,refusals=tested,parent=head.hex(),head=new.hex()));head=new
 if head.hex()!='fe99695eb6ad264ced0588e2cef9fab18431e0817816743f2cfacaddb2702cf8':raise RuntimeError('receipt head')
 return receipts
if __name__=='__main__':print(json.dumps(run(),indent=2))
