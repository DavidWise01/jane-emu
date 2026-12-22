# t_reflex_page (v3.6): the REFLEX panel on the real page, on the world test cartridge (make_world.py --alive --intro --walker).
# Jane explores with RUN until her map reaches the level; then TRAIN REFLEX, then PLAY REFLEX drives the REAL console from power-on.
# Truth (read only here, never by Jane or the net): RAM $08 = inside the level.
# Known-bad: PLAY with an UNTRAINED net (same panel, same code path) must NOT get in.
# usage: python3 t_reflex_page.py /abs/path/jane/index.html
import sys, os, subprocess, tempfile, json
from playwright.sync_api import sync_playwright
page_path = sys.argv[1]
rom = os.path.join(tempfile.gettempdir(), 'jane_reflex_page.nes')
subprocess.check_call(['python3', os.path.join(os.path.dirname(__file__), 'make_world.py'), rom, '--alive', '--intro', '--walker'], stdout=subprocess.DEVNULL)
res = []
def chk(n, c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1672, 'height': 945}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + page_path + '?explorer'); pg.set_input_files('.romin >> nth=0', rom)
    pg.wait_for_function('window.__jane.nes', timeout=20000); pg.click('#run')
    pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav', timeout=10000)
    try:
        pg.wait_for_function('__jane.nes.ram[8]===1', timeout=180000); got = True
    except Exception: got = False
    chk('Jane explored into the level on the page (no reward, no reflex yet)', got)
    pg.wait_for_timeout(3000)
    # known-bad first: an untrained net through the very same PLAY path
    pg.evaluate("(()=>{ const s=new __jane.NES(__jane.romBytes().slice()); const rb=new __jane.Robustify(__jane.NAV.nav,{sim:s}); __jane.RFX.rb=rb; document.getElementById('rfxPlay').disabled=false; })()")
    pg.click('#rfxPlay'); pg.wait_for_function('!__jane.RFX.mode', timeout=120000)
    bad = pg.evaluate("({said:__jane.RFX.why, inLevel:__jane.nes.ram[8]})")
    chk(f"known-bad: an UNTRAINED net through the same PLAY button does not get in ({bad['said']})", not bad['inLevel'])
    for tries in range(12):   # 'not yet' (no known route from power-on to her newest doorway) means: let her explore 10 s more
        pg.click('#rfxTrain'); pg.wait_for_timeout(300)
        if pg.evaluate("__jane.RFX.mode==='train'"): break
        print('    not yet:', pg.evaluate('__jane.RFX.why')); pg.wait_for_timeout(10000)
    t0 = pg.evaluate('performance.now()')
    pg.wait_for_function('!__jane.RFX.mode', timeout=400000)
    tr = pg.evaluate("({goal:__jane.RFX.rb.goal, sk:__jane.NAV.nav.startKeyNow(), doors:[...__jane.NAV.nav.map.values()].filter(c=>c.door).map(c=>c.sig+'@'+c.born), said:__jane.RFX.why, log:__jane.RFX.rb.log, ms:performance.now()-%f})" % t0)
    print('   ', json.dumps(tr))
    chk(f"TRAIN REFLEX finished in the page in {tr['ms']/1000:.0f} s", len(tr['log']) >= 5)
    wins = 0
    for k in range(3):
        pg.click('#rfxPlay'); pg.wait_for_function('!__jane.RFX.mode', timeout=120000)
        r = pg.evaluate("({said:__jane.RFX.why, inLevel:__jane.nes.ram[8], steps:__jane.RFX.steps})"); print('   ', json.dumps(r))
        wins += 1 if r['inLevel'] else 0
    chk(f'PLAY REFLEX drove the REAL console from power-on into the level {wins}/3 times', wins >= 2)
    n = pg.evaluate("document.getElementById('n13jane').textContent")
    chk(f'Jane speaks the ±13 code in the panel: {n[:70]}', n.startswith('JANE') and any(c.isdigit() for c in n))
    pg.fill('#n13in', 'jane'); pg.click('#n13go'); o1 = pg.evaluate("document.getElementById('n13out').textContent")
    pg.fill('#n13in', '10 1 -13 5'); pg.click('#n13go'); o2 = pg.evaluate("document.getElementById('n13out').textContent")
    chk(f'the ±13 box both ways: "{o1}" / "{o2}"', '10 1 -13 5' in o1 and o2.endswith('jane'))
    pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'reflex_page.png'), full_page=False)
    chk('no page errors', not errs); [print('   ', e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res) - sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
