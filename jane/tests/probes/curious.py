import sys, json, time
from playwright.sync_api import sync_playwright
page, rom, cur = sys.argv[1], sys.argv[2], sys.argv[3]=='on'
RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes')
    pg.evaluate(f"CE.on=false; EXPLORE.on={'true' if cur else 'false'};")
    try: pg.click('#run',timeout=2000)
    except: pass
    t=time.time(); got=None; dmg=0; prev=None
    while time.time()-t<120:
        r=pg.evaluate(f"[{RING}&&__jane.nes.ram[0x4b0]===0, __jane.nes.ram[0x398]]")
        if r[0] and got is None: got=time.time()-t
        if got is not None:
            j=r[1]
            if prev is not None and j<prev and prev-j<60: dmg+=prev-j
            prev=j
        pg.wait_for_timeout(250)
    print(json.dumps({'curiosity':cur,'real_fight_s':got and round(got),'dmg':dmg,'screens':pg.evaluate('__jane.PAT.screens||0'),'curious_overrules':pg.evaluate('__jane.PAT.curious||0'),'plans':len(pg.evaluate('__jane.PAT.planLog||[]')),'eye_n':pg.evaluate('CE.n'),'errors':errs[:3]}))
