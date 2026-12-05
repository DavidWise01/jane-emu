"""Synthetic full/terminal fixtures; not a contiguous archive replay."""
import hashlib
def main():
    parent = bytes(32)
    total = 0
    for start, count, expected in [
        (0, 1024, "199fa736fbcfaad9eec926d2f682d1e4d30522c65a37ef6287960f5a792c5d2b"),
        (14265344, 466, "34acf1c601fda4d4d922478386fa63015d58b07050491cc40182988f40d6f5cb"),
    ]:
        original = b"JANE-ORDINAL-BATCH-V1\0" + parent + start.to_bytes(8,"big") + count.to_bytes(8,"big") + bytes([1])*(32*count)
        ref = hashlib.sha256(original).digest()
        if ref.hex() != expected:
            raise RuntimeError("reference mismatch")
        work = bytearray(original)
        for offset in range(len(work)):
            for bit in range(8):
                work[offset] ^= 1 << bit
                try:
                    if hashlib.sha256(work).digest() == ref:
                        raise RuntimeError((start, offset, bit))
                    total += 1
                finally:
                    work[offset] ^= 1 << bit
        if work != original:
            raise RuntimeError("original changed")
        parent = ref
        print(start, count, len(original), ref.hex())
    if total != 382560:
        raise RuntimeError("coverage mismatch")
    print(total, "digest mismatches; originals preserved")
if __name__ == "__main__":
    main()
