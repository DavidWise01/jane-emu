"""Compare original acquisition and replay envelopes without substituting either."""
import hashlib,json,pathlib,subprocess,zipfile
ROOT=pathlib.Path("evidence/envelope-parity")
def require(ok,msg):
    if not ok: raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def acquire(aid,size,digest,dest):
    require(0<size<=33554432,"envelope size limit")
    with dest.open("xb") as out:
        subprocess.run(["gh","api",f"repos/DavidWise01/jane-emu/actions/artifacts/{aid}/zip"],stdout=out,check=True,timeout=120)
    require(dest.stat().st_size==size,"envelope size")
    with dest.open("rb") as f: require(hashlib.file_digest(f,"sha256").hexdigest()==digest,"envelope digest")
def entry(z,name,cap):
    info=z.getinfo(name)
    require(0<info.file_size<=cap,"entry bounds "+name)
    with z.open(info) as f:b=f.read(cap+1)
    require(len(b)==info.file_size,"entry size "+name)
    return b
def main():
    a=json.loads(pathlib.Path("agents/evidence/triadic-acquisition-47203519700.json").read_bytes())
    r=json.loads(pathlib.Path("agents/evidence/triadic-replay-47208103515.json").read_bytes())
    source=json.loads(pathlib.Path("agents/evidence/triadic-hosted-47197297677.json").read_bytes())
    require(a["manifest_hex"]==r["manifest_hex"] and a["manifest_sha256"]==r["manifest_sha256"],"manifest receipt")
    m=bytes.fromhex(a["manifest_hex"]);require(len(m)==1133 and m[:8]==b"JANEFV01" and sha(m)==a["manifest_sha256"],"manifest bytes")
    ROOT.mkdir(parents=True,exist_ok=False)
    ap,rp=ROOT/"acquisition.zip",ROOT/"replay.zip"
    acquire(a["acquisition_artifact"],a["reported_acquisition_zip_bytes"],a["reported_acquisition_zip_sha256"],ap)
    rr=r["replay_artifacts"];require(len(rr)==1,"replay artifact count")
    acquire(rr[0]["id"],rr[0]["size"],rr[0]["reported_digest"].removeprefix("sha256:"),rp)
    rows=[];differences=[]
    with zipfile.ZipFile(ap) as za,zipfile.ZipFile(rp) as zr:
        for z in (za,zr):
            names=z.namelist();require(len(names)<=100 and len(names)==len(set(names)),"unique bounded envelope entries")
        expected={"acquisition.json"}|{f"shard-{i}.zip" for i in range(25)}|{f"inventories/triadic-shard-{i}.json" for i in range(25)}
        require(set(za.namelist())==expected|{"reconciliation.log"} and set(zr.namelist())==expected|{"pinned-replay.log"},"unexpected envelope inventory")
        for i,row in enumerate(sorted(source["rows"],key=lambda x:x["shard"])):
            require(row["shard"]==i,"source order")
            name=f"shard-{i}.zip";x=entry(za,name,16777216);y=entry(zr,name,16777216)
            require(x==y and len(x)==row["zip_bytes"] and "sha256:"+sha(x)==row["reported_zip_sha256"],"original ZIP parity")
            name=f"inventories/triadic-shard-{i}.json";u=entry(za,name,8388608);v=entry(zr,name,8388608)
            record=m[8+45*i:8+45*(i+1)]
            require(record[0]==i and int.from_bytes(record[1:3],"big")==1215 and int.from_bytes(record[3:5],"big")==row["expected_refusals"] and int.from_bytes(record[5:13],"big")==len(u) and record[13:]==hashlib.sha256(u).digest() and u==v,"inventory parity")
            import io
            with zipfile.ZipFile(io.BytesIO(x)) as inner:
                target=f"fragment-custody/triadic-shard-{i}.json"
                require(inner.namelist().count(target)==1 and entry(inner,target,8388608)==u,"nested original inventory")
            rows.append({"shard":i,"zip_sha256":sha(x),"inventory_sha256":sha(u)})
        require(entry(za,"acquisition.json",1048576)==entry(zr,"acquisition.json",1048576),"acquisition report parity")
        for name in sorted(expected):
            x,y=za.getinfo(name),zr.getinfo(name)
            if (x.date_time,x.compress_type,x.compress_size,x.external_attr,x.extra,x.comment)!=(y.date_time,y.compress_type,y.compress_size,y.external_attr,y.extra,y.comment):differences.append(name)
        for z,name,classification in [(za,"reconciliation.log","UNPINNED_MANIFEST_OBSERVED"),(zr,"pinned-replay.log","PINNED_SHARD_MANIFEST_MATCH")]:
            lines=entry(z,name,1048576).decode().splitlines()
            require("classification="+classification in lines and "manifest_hex="+m.hex() in lines and "manifest_sha256="+sha(m) in lines,"native log parity")
    report={"classification":"ENVELOPE_CONTENT_PARITY","original_zip_matches":len(rows),"inventory_matches":len(rows),"manifest_sha256":sha(m),"manifest_bytes":len(m),"archive_metadata_differences":differences,"distinct_log_entries":["reconciliation.log","pinned-replay.log"],"rows":rows,"independent_custody":"UNVERIFIED","authority":"HOLD"}
    (ROOT/"parity.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report))
if __name__=="__main__":main()
