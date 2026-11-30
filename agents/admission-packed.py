import sys,struct,hashlib,math
def h(*parts):return hashlib.sha256(b"".join(parts)).digest()
def verify(f):
 header=f.read(40);assert len(header)==40 and header[:4]==b"JCV3"
 n=struct.unpack(">I",header[4:8])[0];assert n<=1024
 head=h(b"JCV3:G",header);q=[];next_id=1;active=False
 for i in range(1,n+1):
  row=f.read(56);assert len(row)==56
  seq,op,c,a,b,result=struct.unpack(">HBBddI",row[:24]);assert seq==i and c in (0,1)
  expected=0
  if op==0:
   assert b==0 and not c
   if math.isfinite(a) and 0<=a<=9007199254740991 and a.is_integer() and len(q)<32:q.append(next_id);next_id+=1;expected=1
  elif op==1:
   if not active and c and math.isfinite(a) and a>=30 and math.isfinite(b) and 0<=b<=24 and q:active=True;expected=q[0]
  elif op==2:
   assert b==0
   if active and q[0]==a:
    active=False
    if c:q.pop(0);expected=1
  else:raise ValueError("operation")
  assert result==expected
  head=h(b"JCV3:R",head,row[:24]);assert row[24:]==head
 assert f.read(32)==h(b"JCV3:M",header,head) and not f.read(1)
if __name__=="__main__":
 try:verify(sys.stdin.buffer);print("PASS")
 except Exception:print("REJECT");sys.exit(1)
