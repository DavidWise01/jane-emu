"""Offline fixture qualification; not a production receipt verifier."""
import hashlib

def main():
    original = (b"JANE-ORDINAL-BATCH-V1\0" + bytes(32) + bytes(8)
                + (1024).to_bytes(8, "big") + bytes([1])*32768)
    reference = hashlib.sha256(original).digest()
    assert reference.hex() == "199fa736fbcfaad9eec926d2f682d1e4d30522c65a37ef6287960f5a792c5d2b"
    work = bytearray(original)
    count = 0
    for offset in range(len(work)):
        for bit in range(8):
            work[offset] ^= 1 << bit
            try:
                if hashlib.sha256(work).digest() == reference:
                    raise RuntimeError(f"Unexpected match: offset={offset}, bit={bit}")
                count += 1
            finally:
                work[offset] ^= 1 << bit
    assert work == original and count == 262704
    print(f"{count} single-bit commitment mismatches; original preserved")

if __name__ == "__main__":
    main()
