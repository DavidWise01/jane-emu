# live old-vs-new: the real page, worker on WASM, Jane driving a live fight for 75 s of wall time. Truth (test-only): Joe health $398.
import sys, json, time
from playwright.sync_api import sync_playwright
page, rom, state = sys.argv[1:4]
S=open(state).read()
LOAD=f"(()=>{{ const s=JSON.parse({json.dumps(S)}); for(const k of ['ram','vram','pal','oam','prgRam']) s[k]=Uint8Array.from(s[k]); __jane.nes.load(s); }})()"
G=open('/tmp/goals.json').read()
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.wait_for_function("__jane.PAT.engine",timeout=20000)
    pg.evaluate(f"(()=>{{ const g=JSON.parse({json.dumps(G)}); __jane.jane.goals=g.goals; __jane.jane.span=g.span; }})()")   # same goals for both, no discovery noise
    pg.evaluate("__jane.ROTA.on=false; __jane.setMode('worker'); __jane.setDriver('jane')"); pg.click('#run'); pg.evaluate(LOAD)
    t=time.time(); prev=None; dmg=0; zero=0; kd=0; frames0=pg.evaluate('__jane.nes.frames')
    while time.time()-t<75:
        j=pg.evaluate('__jane.nes.ram[0x398]')
        if prev is not None and j<prev and prev-j<60: dmg+=prev-j
        zero=zero+1 if j==0 else 0
        if zero==4: kd+=1
        prev=j; pg.wait_for_timeout(250)
    L=sorted(pg.evaluate('__jane.PAT.planLog||[]'))
    print(json.dumps({'page':page.split('/')[-1],'engine':pg.evaluate('__jane.PAT.engine'),'moves':pg.evaluate('__jane.jane.P.length'),'game_s':round((pg.evaluate('__jane.nes.frames')-frames0)/60),'damage_to_joe':dmg,'knockdowns':kd,'plan_ms_median':L[len(L)//2] if L else None,'plans':len(L),'errors':errs[:2],'foreseen':pg.evaluate('__jane.PAT.fore||0'),'missed':pg.evaluate('__jane.PAT.miss||0'),'every':pg.evaluate('__jane.jane.every')}))
