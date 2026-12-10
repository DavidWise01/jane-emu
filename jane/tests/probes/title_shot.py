# title screen -> REAL fight, nobody at the keys, worker mode, remembered room. Truth (test-only): ring floor visible AND $4B0 == 0.
import sys, json, time
from playwright.sync_api import sync_playwright
page, rom, state = sys.argv[1:4]
S=open(state).read(); RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
LOAD=f"(()=>{{ const s=JSON.parse({json.dumps(S)}); for(const k of ['ram','vram','pal','oam','prgRam']) s[k]=Uint8Array.from(s[k]); __jane.nes.load(s); }})()"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.click('#run'); pg.evaluate(LOAD)
    pg.wait_for_function("__jane.jane&&__jane.jane.goals&&__jane.jane.goals.theirs.length>0",timeout=180000,polling=1000); pg.wait_for_timeout(20000); pg.evaluate('__jane.saveRoom()')
    pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.evaluate("__jane.setDriver('jane')"); pg.click('#run')
    t=time.time(); got=None
    while time.time()-t<150:
        if pg.evaluate(f"{RING}&&__jane.nes.ram[0x4b0]===0"): got=time.time()-t; break
        pg.wait_for_timeout(250)
    pg.locator('canvas').first.screenshot(path='/tmp/title_end.png'); sl=pg.evaluate("__jane.PAT.startLog||[]"); st=pg.evaluate("__jane.PAT.starts||0")
    print(json.dumps({'page':page.split('/')[-1],'real_fight_s':got and round(got),'presses':st,'reasons':sorted(set(e.get('why','?') for e in sl)),'frames':pg.evaluate('__jane.nes.frames'),'errors':errs[:2]}))
