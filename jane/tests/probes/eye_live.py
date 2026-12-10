import sys, json, time
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes')
    try: pg.click('#run',timeout=2000)
    except: pass
    t=time.time(); got=None; dmg=0; prev=None; zero=0; kd=0; fights=0
    while time.time()-t<120:
        r=pg.evaluate(f"[{RING}&&__jane.nes.ram[0x4b0]===0, __jane.nes.ram[0x398]]")
        if r[0] and got is None: got=time.time()-t
        if got is not None:
            j=r[1]
            if prev is not None and j<prev and prev-j<60: dmg+=prev-j
            prev=j
        pg.wait_for_timeout(250)
    ce=pg.evaluate("({n:CE.n,picks:CE.picks,last:CE.last})") if pg.evaluate("typeof CE!=='undefined'") else None
    pg.screenshot(path='/tmp/eye_live.png')
    print(json.dumps({'real_fight_s':got and round(got),'dmg_seen':dmg,'eye':ce,'starts':[(e['f'],e['why']) for e in pg.evaluate('__jane.PAT.startLog')][:8],'archive':[a['text'] for a in pg.evaluate('__jane.PAT.archive||[]')][:8],'errors':errs[:3]}))
