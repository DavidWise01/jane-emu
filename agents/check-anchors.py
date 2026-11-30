import hashlib,json,pathlib
D='JANE-EMU:GUEST-WITNESS:v1'
S='page-local guest observations; shared ancestry; no independent witness or cross-session continuity claim'
def h(x): return hashlib.sha256(json.dumps(x,separators=(',',':')).encode()).hexdigest()
g=h([D,'genesis',S,128]); a={'genesis':g,'empty':h([D,'manifest',S,128,0,g])}; p=g
for i,o in enumerate(['JANE','TOPH']):
 p=h([D,'record',p,[i+1,'local shared emulator',0,30+i,o,[[id,'playing' if id==o else 'observing',1,2,3] for id in ['JANE','TOPH','PATRICIA']]]])
 a[['first','head'][i]]=p
a['manifest']=h([D,'manifest',S,128,2,p])
assert a==json.loads(pathlib.Path(__file__).with_name('anchors-v1.json').read_text())
print('5/5 frozen anchors PASS')
