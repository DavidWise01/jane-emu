# First visit, no remembered room: load the cartridge, press RUN, nobody at the keys. PASS if a REAL fight starts within 60 s.
# Truth (test-only, never read by Jane): ring floor visible AND $4B0 == 0. Known-bad: the v1.9 page took 142 s here (its eye waited out the title demo).
import sys, json, time
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes')
    if pg.evaluate("!__jane.running"): 
        try: pg.click('#run',timeout=2000)
        except: pass
    t=time.time(); got=None; last=''
    while time.time()-t<float(sys.argv[3] if len(sys.argv)>3 else 120):
        s=pg.evaluate(f"({{ring:{RING}&&__jane.nes.ram[0x4b0]===0,said:__jane.PAT.said,drv:__jane.driver,goals:!!(__jane.jane&&__jane.jane.goals),area:__jane.PAT.area,bar:__jane.PAT.bar,lf:__jane.PAT.lastFight,f:__jane.nes.frames,starts:__jane.PAT.starts||0}})")
        line=json.dumps(s)
        if s['said']!=last: print(round(time.time()-t),line); last=s['said']
        if s['ring'] and got is None: got=time.time()-t; print('REAL FIGHT at',round(got)); break
        pg.wait_for_timeout(1000)
    pg.screenshot(path='/tmp/fresh.png')
    print(json.dumps({"real_fight_s":got and round(got),"log":pg.evaluate("__jane.PAT.startLog"),"doors":pg.evaluate("__jane.PAT.doorLog"),"engine":pg.evaluate("__jane.PAT.engine"),'errors':errs[:3]}))

import sys as _s
_s.exit(0 if got is not None and got<60 else 1)
