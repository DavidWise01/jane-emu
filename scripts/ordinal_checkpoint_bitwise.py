import hashlib, struct, time
TOTAL=14265810
EXPECTED='a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f'
def main():
 t=time.perf_counter(); parent=bytes(32); records=[]
 for start in range(0,TOTAL,1024):
  count=min(1024,TOTAL-start)
  parent=hashlib.sha256(b'JANE-ORDINAL-BATCH-V1\0'+parent+struct.pack('>QQ',start,count)+bytes([1])*32*count).digest()
  records.append(struct.pack('>Q',start+count)+parent)
 inventory=b''.join(records)
 if len(inventory)!=557280 or hashlib.sha256(inventory).hexdigest()!=EXPECTED: raise RuntimeError('inventory mismatch')
 index=tuple(hashlib.sha256(b'JANE-CHECKPOINT-V1\0'+struct.pack('>Q',i)+r).digest() for i,r in enumerate(records))
 counts=[0,0]
 for i,r in enumerate(records):
  prefix=b'JANE-CHECKPOINT-V1\0'+struct.pack('>Q',i)
  work=bytearray(r)
  if hashlib.sha256(prefix+work).digest()!=index[i]: raise RuntimeError(('control',i))
  for offset in range(40):
   for bit in range(8):
    work[offset]^=1<<bit
    try:
     if hashlib.sha256(prefix+work).digest()==index[i]: raise RuntimeError(('unexpected match',i,offset,bit))
     counts[int(offset>=8)]+=1
    finally: work[offset]^=1<<bit
  if work!=r: raise RuntimeError(('original changed',i))
 if counts!=[891648,3566592] or b''.join(records)!=inventory: raise RuntimeError('coverage or preservation')
 print(counts, sum(counts), len(records), hashlib.sha256(b''.join(index)).hexdigest(), time.perf_counter()-t)
if __name__=='__main__': main()
