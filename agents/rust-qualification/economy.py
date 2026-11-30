import csv, hashlib, os, pathlib, random, statistics, subprocess
cores="streaming ring register rotation specialized schedule".split()
sizes=[0,32,55,56,64,128,1024,4096,65536,1048576]
out=pathlib.Path("evidence");out.mkdir(exist_ok=True)
def run(core,*args):
 return subprocess.check_output([str(pathlib.Path("bin",core).resolve()),*map(str,args)],text=True).strip()
for size in sizes:
 expected=hashlib.sha256(bytes((i*73+19)&255 for i in range(size))).hexdigest()
 for core in cores:
  assert run(core,"digest",size)==expected,(core,size)
(out/"parity.txt").write_text("60/60 independent hashlib comparisons PASS\n")
rows=[]
rng=random.Random(64)
for size in sizes:
 reps=max(16,min(20000,4194304//max(1,size)))
 for trial in range(7):
  order=cores.copy();rng.shuffle(order)
  for core in order:
   n,count,ns=map(int,run(core,"bench",size,reps).split(","))
   assert (n,count)==(size,reps) and ns>0
   rows.append(dict(core=core,size=size,trial=trial,reps=count,elapsed_ns=ns,ns_per_digest=ns/count,bytes_per_second=size*count*1e9/ns,executable_bytes=os.path.getsize(pathlib.Path("bin",core))))
with (out/"raw.csv").open("w") as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
with (out/"summary.csv").open("w") as f:
 w=csv.writer(f);w.writerow(["core","size","median_ns_per_digest","median_bytes_per_second","executable_bytes"])
 for core in cores:
  for size in sizes:
   group=[x for x in rows if x["core"]==core and x["size"]==size]
   w.writerow([core,size,statistics.median(x["ns_per_digest"] for x in group),statistics.median(x["bytes_per_second"] for x in group),group[0]["executable_bytes"]])
