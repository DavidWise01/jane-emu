# build jane/index.html: inline core.js and jane.js into page.html and check the inlined copies byte for byte
import json, hashlib, sys
core = open('core.js', encoding='utf-8').read(); jane = open('jane.js', encoding='utf-8').read(); page = open('page.html', encoding='utf-8').read()
checks = json.load(open('checks.json', encoding='utf-8')) if len(sys.argv) < 2 else json.load(open(sys.argv[1], encoding='utf-8'))
for marker in ('/*CORE*/', '/*JANE*/', '/*CHECKS*/'):
    assert page.count(marker) == 1, marker
out = page.replace('/*CORE*/', core).replace('/*JANE*/', jane).replace('/*CHECKS*/', json.dumps(checks, ensure_ascii=False))
assert '</script' not in core and '</script' not in jane, 'a script body would close its own tag'
i = out.index('<script id="core">') + len('<script id="core">'); j = out.index('</script>', i); assert out[i:j] == core
i = out.index('<script id="jane">') + len('<script id="jane">'); j = out.index('</script>', i); assert out[i:j] == jane
open('index.html', 'w', encoding='utf-8').write(out)
print('built index.html', len(out), 'bytes · core', hashlib.sha256(core.encode()).hexdigest()[:12], '· jane', hashlib.sha256(jane.encode()).hexdigest()[:12])
