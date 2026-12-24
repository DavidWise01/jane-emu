# build jane/index.html (v4.0 see·act·react): inline core.js and sar.js into sar.html; check the inlined copies byte for byte
core=open('core.js',encoding='utf-8').read(); sar=open('sar.js',encoding='utf-8').read(); page=open('sar.html',encoding='utf-8').read()
for m in ('/*CORE*/','/*SAR*/'): assert page.count(m)==1, m
assert '</script' not in core and '</script' not in sar
out=page.replace('/*CORE*/',core).replace('/*SAR*/',sar)
for tag,body in (('<script id="core">',core),('<script id="sar">',sar)): i=out.index(tag)+len(tag); j=out.index('</script>',i); assert out[i:j]==body
open('../index.html','w',encoding='utf-8').write(out); print('built ../index.html',len(out),'bytes')
