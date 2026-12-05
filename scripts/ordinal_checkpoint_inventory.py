"""Synthetic checkpoint inventory. Trusted reference is frozen, not independent custody."""
import hashlib, struct
TOTAL=14_265_810
CAP=1024
EXPECTED="a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f"
HEAD="6490928bee68093155d2dbdfa797bd60b04168418d6f015f67d49c2e959e527f"
def build():
    parent=bytes(32)
    for start in range(0,TOTAL,CAP):
        count=min(CAP,TOTAL-start)
        parent=hashlib.sha256(b"JANE-ORDINAL-BATCH-V1\0"+parent+struct.pack(">QQ",start,count)+bytes([1])*(32*count)).digest()
        yield struct.pack(">Q",start+count)+parent
def restore(inventory,index):
    if len(inventory)!=557280 or hashlib.sha256(inventory).hexdigest()!=EXPECTED:
        raise ValueError("inventory mismatch")
    if not 0<=index<13932:
        raise ValueError("index")
    return struct.unpack_from(">Q32s",inventory,index*40)
def main():
    data=b"".join(build())
    if hashlib.sha256(data).hexdigest()!=EXPECTED or data[-32:].hex()!=HEAD:
        raise RuntimeError("frozen reference mismatch")
    for i,row in enumerate(build()):
        if data[i*40:(i+1)*40]!=row:
            raise RuntimeError(("replay mismatch",i))
    print(len(data),EXPECTED,HEAD)
if __name__=="__main__":
    main()
