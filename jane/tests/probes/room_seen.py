import sys, json, time
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.evaluate("CE.on=false")
    try: pg.click('#run',timeout=2000)
    except: pass
    t=time.time(); got=None
    while time.time()-t<90:
        if got is None and pg.evaluate(f"{RING}&&__jane.nes.ram[0x4b0]===0"): got=round(time.time()-t)
        pg.wait_for_timeout(500)
    pw=pg.evaluate("__jane.PAT.startLog.length"); s1=pg.evaluate("__jane.PAT.screens||0"); pg.evaluate("__jane.saveRoom()")
    pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.wait_for_timeout(1500)
    s2=pg.evaluate("[__jane.PAT.screens||0, SEEN.size]")
    print(json.dumps({'eye_off_real_fight_s':got,'starts':pw,'screens_before':s1,'after_reload':s2,'errors':errs[:3]}))
