# build jane/index.html: inline core.js and jane.js into page.html and check the inlined copies byte for byte
import json, hashlib, sys
core = open('core.js', encoding='utf-8').read(); jane = open('jane.js', encoding='utf-8').read(); page = open('page.html', encoding='utf-8').read(); nav = open('nav.js', encoding='utf-8').read()
checks = json.load(open('checks.json', encoding='utf-8')) if len(sys.argv) < 2 else json.load(open(sys.argv[1], encoding='utf-8'))
wnes = open('wnes.js', encoding='utf-8').read()+'\n'+open('wasm_adapter.js', encoding='utf-8').read()+'\nconst WASM_B64="'+__import__('base64').b64encode(open('nes.wasm','rb').read()).decode()+'";\n'
for marker in ('/*CORE*/', '/*JANE*/', '/*CHECKS*/', '/*WNES*/', '/*NAV*/'):
    assert page.count(marker) == 1, marker
out = page.replace('/*CORE*/', core).replace('/*JANE*/', jane).replace('/*CHECKS*/', json.dumps(checks, ensure_ascii=False)).replace('/*WNES*/', wnes).replace('/*NAV*/', nav)
assert '</script' not in core and '</script' not in jane and '</script' not in wnes and '</script' not in nav, 'a script body would close its own tag'
i = out.index('<script id="core">') + len('<script id="core">'); j = out.index('</script>', i); assert out[i:j] == core
i = out.index('<script id="jane">') + len('<script id="jane">'); j = out.index('</script>', i); assert out[i:j] == jane
i = out.index('<script id="nav">') + len('<script id="nav">'); j = out.index('</script>', i); assert out[i:j] == nav
print('wasm', len(open('nes.wasm','rb').read()), 'bytes, sha', hashlib.sha256(open('nes.wasm','rb').read()).hexdigest()[:12])
open('../v3/index.html', 'w', encoding='utf-8').write(out)   # v4.0: the main page is now see·act·react (build_sar.py); v3 lives at jane/v3/
print('built index.html', len(out), 'bytes · core', hashlib.sha256(core.encode()).hexdigest()[:12], '· jane', hashlib.sha256(jane.encode()).hexdigest()[:12], '· nav', hashlib.sha256(nav.encode()).hexdigest()[:12])
