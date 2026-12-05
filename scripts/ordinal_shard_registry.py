"""Offline synthetic shard registry fixture; no independent custody or execution attestation."""
import hashlib, struct, tempfile, os
from pathlib import Path
D=b'JANE-SHARD-RECEIPT-V1\0'; ROOT=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b'); INV=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f'); HEAD=bytes.fromhex('fe99695eb6ad264ced0588e2cef9fab18431e0817816743f2cfacaddb2702cf8')
H=lambda b:hashlib.sha256(b).digest()
def receipt(i,parent):
 s=i*64;e=min(s+64,13932)
 b=D+ROOT+INV+parent+struct.pack('>QQQQ',i,s,e,(e-s)*3584)
 return b+H(b)
def verify(data,expected_count,expected_head):
 if not 0<=expected_count<=218 or len(data)!=182*expected_count: raise ValueError('length')
 p=bytes(32)
 for i in range(expected_count):
  r=data[i*182:(i+1)*182]
  if r!=receipt(i,p):raise ValueError('record')
  p=r[-32:]
 if p!=expected_head:raise ValueError('checkpoint')
 return p
def main():
 a=receipt(0,bytes(32));b=receipt(1,a[-32:]);data=a+b
 verify(data,2,HEAD)
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'registry.bin'
  with path.open('xb') as f:f.write(a);f.flush();os.fsync(f.fileno())
  verify(path.read_bytes(),1,a[-32:])
  with path.open('ab') as f:f.write(b);f.flush();os.fsync(f.fileno())
  read=path.read_bytes();verify(read,2,HEAD)
  bad=[a,a+a,b+a,data[:-1],data+b,bytes([data[0]^1])+data[1:],a+receipt(2,a[-32:]),data[:150]+bytes([data[150]^1])+data[151:]]
  for x in bad:
   try:verify(x,2,HEAD)
   except ValueError:continue
   raise RuntimeError('unexpected acceptance')
  assert path.read_bytes()==data
 print(len(data),H(data).hex(),len(bad),'refusals')
if __name__=='__main__':main()
