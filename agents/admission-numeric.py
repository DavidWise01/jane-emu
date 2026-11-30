import sys,struct,math
from decimal import Decimal
def encode(x):
 if math.isnan(x):return "NaN"
 if math.isinf(x):return "+Infinity" if x>0 else "-Infinity"
 if x==0:return "-0" if math.copysign(1,x)<0 else "0"
 if 1e-6<=abs(x)<1e21:
  t=format(Decimal(repr(x)),"f")
  return t.rstrip("0").rstrip(".") if "." in t else t
 a,b=repr(x).lower().split("e");n=int(b)
 return a.removesuffix(".0")+"e"+("+" if n>=0 else "")+str(n)
for line in sys.stdin:
 print(encode(struct.unpack(">d",bytes.fromhex(line.strip()))[0]))
