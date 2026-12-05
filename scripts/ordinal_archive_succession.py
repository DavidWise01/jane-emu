"""Synthetic archive succession; no production mutation receipts are claimed."""
import hashlib

TOTAL = 14_265_810
CAPACITY = 1024
EXPECTED = "6490928bee68093155d2dbdfa797bd60b04168418d6f015f67d49c2e959e527f"

def main():
    parent = bytes(32)
    batches = processed = 0
    for start in range(0, TOTAL, CAPACITY):
        count = min(CAPACITY, TOTAL-start)
        payload = bytes([1]) * (32*count)
        header = b"JANE-ORDINAL-BATCH-V1\0" + parent + start.to_bytes(8,"big") + count.to_bytes(8,"big")
        direct = hashlib.sha256(header+payload).digest()
        incremental = hashlib.sha256()
        incremental.update(header)
        incremental.update(payload)
        if direct != incremental.digest():
            raise RuntimeError(("path disagreement",start))
        parent = direct
        batches += 1
        processed += len(header)+len(payload)
    if (batches,processed,parent.hex()) != (13932,457481160,EXPECTED):
        raise RuntimeError("terminal commitment mismatch")
    print(batches,processed,parent.hex())

if __name__ == "__main__":
    main()
