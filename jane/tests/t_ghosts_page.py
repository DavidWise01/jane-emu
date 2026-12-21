# t_ghosts_page (v2.8): wall-clock seconds until Jane is inside the level on the world-map test cartridge, with or without ghosts.
# usage: python3 make_world.py /tmp/jane_world.nes; python3 t_ghosts_page.py ghost|noghost [cap_seconds]
import sys, json, time
from playwright.sync_api import sync_playwright
ghost=sys.argv[1]=='ghost'; cap=int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((sys.argv[3] if len(sys.argv)>3 else 'file://'+__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','index.html')))); pg.set_input_files('.romin >> nth=0','/tmp/jane_world.nes'); pg.wait_for_function('window.__jane.nes')
    pg.evaluate(f'__jane.NAV.noGhost={str(not ghost).lower()}'); pg.click('#run'); t0=time.time(); took=None
    while time.time()-t0<cap:
        pg.wait_for_timeout(1000)
        if pg.evaluate('__jane.nes.ram[8]'): took=round(time.time()-t0,1); break
    r=pg.evaluate("({ghosts:(__jane.NAV.ghosts||[]).filter(w=>!w.dead).length, kept:__jane.NAV.nav.ghostKept||0, refused:__jane.NAV.nav.ghostRefused||0, stale:__jane.NAV.nav.ghostStale||0, gframes:__jane.NAV.nav.ghostFrames||0, map:__jane.NAV.nav.map.size, frames:__jane.nes.frames, land:__jane.NAV.land, miss:__jane.NAV.miss})")
    print(json.dumps({'mode':'ghosts' if ghost else 'no ghosts','entered_after_s':took,**r,'errors':errs[:2]})); b.close()
