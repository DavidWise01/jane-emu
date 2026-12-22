# t_think_default (v3.15): the plain page, ▶ RUN only, from power-on. No explorer, no help, no reward.
# Truth (read only here): RAM $10 = 2 on the map, $08 = inside the level. Her decisions must reach Patricia's archive.
# Known-bad: before RUN, the archive holds no MIND event.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; rom=os.path.join(tempfile.gettempdir(),'jane_think_default.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    a0=pg.evaluate("(window.__jane.PAT&&__jane.PAT.archive||[]).filter(e=>String(e.kind).startsWith('mind')).length")
    chk(f'known-bad: before RUN the archive has {a0} MIND events', a0==0)
    pg.click('#run'); pg.evaluate("window.__t={map:-1,lvl:-1}; setInterval(()=>{ const n=__jane.nes; if(__t.map<0&&n.ram[0x10]===2) __t.map=n.frames; if(__t.lvl<0&&n.ram[8]) __t.lvl=n.frames; },100)")
    pg.wait_for_timeout(90000)
    r=pg.evaluate("({think:__jane.THINK.on, nav:__jane.NAV.on, her:!!(__jane.THINK.m&&__jane.THINK.m.her), t:__t, arch:(__jane.PAT.archive||[]).filter(e=>String(e.kind).startsWith('mind')).map(e=>e.t+' ['+e.kind+'] '+e.text).reverse()})")
    for line in r['arch'][:10]: print('    '+line[:170])
    chk(f"▶ RUN started THINK (not the explorer): think {r['think']}, explorer {r['nav']}", r['think'] and not r['nav'])
    kinds=set(l.split('[')[1].split(']')[0] for l in r['arch'])
    chk(f"her decisions are in Patricia's archive: {len(r['arch'])} events, kinds {sorted(kinds)}", len(r['arch'])>=3 and 'mind-door' in kinds and 'mind-goal' in kinds)
    chk(f"from power-on on her own: on the map at frame {r['t']['map']}, found herself {r['her']}, in the level at frame {r['t']['lvl']}", r['t']['map']>=0 and r['her'] and r['t']['lvl']>=0)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
