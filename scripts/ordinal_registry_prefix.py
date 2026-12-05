"""Synthetic registry prefix qualification, with frozen two-receipt highwater."""
import hashlib, struct
D=b'JANE-SHARD-RECEIPT-V1\0'
ROOT=bytes.fromhex('10517c8a1d50756a6b803bccbbb70ca3a40535628ec504e6e630600e58e03c4b')
INV=bytes.fromhex('a7e43b4b8a52442a2a15a4733f56bceb6843290f4b03388873da5057bef3892f')
HEAD='fe99695eb6ad264ced0588e2cef9fab18431e0817816743f2cfacaddb2702cf8'
FROZEN='e15a111ad6d9e0572e46a0b8d10c05c14ca5807d163dacffd2a0caebc8688b70'
H=lambda b:hashlib.sha256(b).digest()
def build():
    p=bytes(32); data=b''
    for i in range(2):
        body=D+ROOT+INV+p+struct.pack('>QQQQ',i,i*64,(i+1)*64,229376)
        p=H(body); data+=body+p
    if len(data)!=364 or p.hex()!=HEAD or H(data).hex()!=FROZEN: raise RuntimeError('frozen reference mismatch')
    return data
def classify(data):
    if len(data)%182: return 'fragment'
    if len(data)<364: return 'rollback'
    if len(data)!=364 or H(data).hex()!=FROZEN: return 'mismatch'
    return 'accept'
def main():
    data=build(); counts={k:0 for k in ('fragment','rollback','mismatch','accept')}
    for n in range(len(data)+1):
        result=classify(data[:n]); expected='accept' if n==364 else 'rollback' if n in (0,182) else 'fragment'
        if result!=expected: raise RuntimeError((n,result,expected))
        counts[result]+=1
    if H(data).hex()!=FROZEN: raise RuntimeError('original changed')
    print(counts, FROZEN)
if __name__=='__main__':main()
