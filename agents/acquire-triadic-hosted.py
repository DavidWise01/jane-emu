"""Acquire original hosted archives; never substitute regenerated evidence."""
import hashlib,json,os,pathlib,re,subprocess,zipfile
ROOT=pathlib.Path("evidence/acquired")
RECEIPT=pathlib.Path("agents/evidence/triadic-hosted-47197297677.json")
def require(ok,why):
    if not ok: raise ValueError(why)
def main():
    m=json.loads(RECEIPT.read_bytes())
    require(m["run_id"]==47197297677 and m["revision"]=="28775da184b039bd573cea0e7a4ead930e9da0b3","source identity")
    rows=m["rows"]
    require(len(rows)==25 and sorted(x["shard"] for x in rows)==list(range(25)),"shard coverage")
    require(len({x["artifact_id"] for x in rows})==25 and len({x["job_id"] for x in rows})==25,"duplicate identity")
    ROOT.mkdir(parents=True,exist_ok=False)
    inv=ROOT/"inventories";inv.mkdir()
    report=[]
    for row in sorted(rows,key=lambda x:x["shard"]):
        i=row["shard"]; aid=row["artifact_id"]; size=row["zip_bytes"]; digest=row["reported_zip_sha256"]
        require(type(aid) is int and aid>0 and row["conclusion"]=="success" and 0<size<=16777216 and re.fullmatch(r"sha256:[a-f0-9]{64}",digest),"metadata")
        dest=ROOT/f"shard-{i}.zip"
        # gh follows the GitHub artifact redirect using the workflow token.
        with dest.open("xb") as out:
            subprocess.run(["gh","api",f"repos/DavidWise01/jane-emu/actions/artifacts/{aid}/zip"],stdout=out,check=True,timeout=120)
        require(dest.stat().st_size==size,"ZIP size")
        actual=hashlib.file_digest(dest.open("rb"),"sha256").hexdigest()
        require("sha256:"+actual==digest,"ZIP digest")
        with zipfile.ZipFile(dest) as z:
            entries=z.infolist()
            require(len(entries)<=20000,"ZIP entry count")
            names=[x.filename for x in entries]
            require(len(names)==len(set(names)),"duplicate ZIP entry")
            wanted=f"fragment-custody/triadic-shard-{i}.json"
            matches=[x for x in entries if x.filename==wanted]
            require(len(matches)==1 and 0<matches[0].file_size<=8388608,"inventory entry")
            with z.open(matches[0]) as f: b=f.read(8388609)
            require(len(b)==matches[0].file_size,"inventory length")
            with (inv/f"triadic-shard-{i}.json").open("xb") as f:f.write(b)
        report.append({"shard":i,"artifact_id":aid,"zip_bytes":size,"zip_sha256":actual,"inventory_sha256":hashlib.sha256(b).hexdigest()})
        print(f"shard {i}: original ZIP digest MATCH",flush=True)
    (ROOT/"acquisition.json").write_text(json.dumps(report,indent=2)+"\n")
if __name__=="__main__":main()
