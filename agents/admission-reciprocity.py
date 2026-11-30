import hashlib,json,math,sys
from decimal import Decimal
D="JANE-EMU:PUBLICATION-CRYSTAL:v1"
def canon(v): return json.dumps(v,separators=(",",":"),ensure_ascii=False,allow_nan=False)
def h(v): return hashlib.sha256(canon(v).encode()).hexdigest()
def num(s):
 assert isinstance(s,str)
 if s in ("NaN","+Infinity","-Infinity","-0"): return float(s)
 x=float(s);assert math.isfinite(x)
 if x==0: t="0"
 elif 1e-6<=abs(x)<1e21: t=format(Decimal(repr(x)),"f");t=t.rstrip("0").rstrip(".") if "." in t else t
 else:
  a,b=repr(x).lower().split("e");a=a.removesuffix(".0");n=int(b);t=a+"e"+("+" if n>=0 else "")+str(n)
 assert s==t
 return x
def verify(p):
 assert set(p)=={"domain","artifact","capacity","records","links","head","manifest"}
 assert p["domain"]==D and p["capacity"]==1024
 artifact=p["artifact"];assert len(artifact)==64 and all(c in "0123456789abcdef" for c in artifact)
 rows=p["records"];assert isinstance(rows,list) and len(rows)<=1024 and len(rows)==len(p["links"])
 q=[];n=1;ack=reject=0;active=False
 def fields():return [len(q),n-1,ack,reject,int(active)]+[v for pair in q+[[-1,-1]]*(32-len(q)) for v in pair]
 head=h([D,"genesis",artifact,1024])
 for i,r in enumerate(rows):
  assert len(r)==10 and canon(r[:3])==canon([i+1,i,fields()])
  op,a,b,c=r[3:7];a,b=num(a),num(b);assert type(c)==bool and type(op)==int
  result=0
  if op==0:
   assert b==0 and not c
   if not math.isfinite(a) or a<0 or not a.is_integer() or a>9007199254740991 or len(q)==32:reject+=1
   else:q.append([n,int(a)]);n+=1;result=1
  elif op==1:
   if not active and c and math.isfinite(a) and a>=30 and math.isfinite(b) and 0<=b<=24 and q:active=True;result=q[0][0]
  elif op==2:
   assert b==0
   if active and q[0][0]==a:
    active=False
    if c:q.pop(0);ack+=1;result=1
  else:raise ValueError("operation")
  assert canon(r[7:9])==canon([result,fields()]) and r[9] in ("DIRECT","RECONCILED")
  head=h([D,"record",head,r]);assert p["links"][i]==head
 assert p["head"]==head and p["manifest"]==h([D,"manifest",artifact,1024,len(rows),head])
if __name__=="__main__":
 try:
  data=sys.stdin.buffer.read(2097153);assert len(data)<=2097152;verify(json.loads(data));print("PASS")
 except Exception:print("REJECT");sys.exit(1)
