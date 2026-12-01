import json, sys, statistics
with open(sys.argv[1]) as f:
    data=json.load(f)
assert data["schema"]=="JANE-CHECKPOINT-ECONOMY:v1"
rows=data["samples"]
assert len(rows)==60
summary=[]
for n in [1,32,256,512,1024]:
    group=[r for r in rows if r["epoch"]==n]
    assert len(group)==12 and sorted(r["sample"] for r in group)==list(range(12))
    assert all(r["checkpoint_bytes"]==234+32*(n-1) and r["successor_bytes"]==234+32*n for r in group)
    fields=["pin_hash_ns","decode_ns","lookup_probe_ns","extend_ns","encode_ns","full_replay_ns"]
    assert all(type(r[k]) is int and r[k]>=0 for r in group for k in fields)
    costs=[sum(r[k] for k in ["pin_hash_ns","decode_ns","extend_ns","encode_ns"]) for r in group]
    med=statistics.median(costs)
    full=statistics.median(r["full_replay_ns"] for r in group)
    summary.append({"epoch":n,"samples":12,"incremental_median_ns":med,"full_median_ns":full,"full_over_incremental":full/med if med else None,"component_medians_ns":{k:statistics.median(r[k] for r in group) for k in fields},"checkpoint_bytes":group[0]["successor_bytes"]})
print(json.dumps({"results":summary,"allocator_peak_measured":False,"filesystem_io_included":False,"json_parse_included":False},indent=2))
