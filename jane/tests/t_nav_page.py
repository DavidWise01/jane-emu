# t_nav_page (v2.1): the ◈ NAVIGATE button on the real page, on the maze test cartridge (tests/make_maze.py).
# Checks: NAV runs on the WASM core, the real console reaches most of the maze, every step lands as the map predicted,
# a human takeover in the middle hands back cleanly (she finds herself again, no missed steps), and no page errors.
# usage: python3 t_nav_page.py /abs/path/jane/index.html [seconds=60]
import sys, os, subprocess, tempfile, json
from playwright.sync_api import sync_playwright
page_path = sys.argv[1]; secs = int(sys.argv[2]) if len(sys.argv) > 2 else 60
rom = os.path.join(tempfile.gettempdir(), 'jane_maze.nes')
subprocess.check_call(['python3', os.path.join(os.path.dirname(__file__), 'make_maze.py'), rom], stdout=subprocess.DEVNULL)
res = []
def chk(n, c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1672, 'height': 945}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + page_path); pg.set_input_files('.romin >> nth=0', rom)
    pg.wait_for_function('window.__jane.nes', timeout=20000); pg.click('#run'); pg.wait_for_timeout(500)
    pg.evaluate("window.__pos=new Set(); setInterval(()=>{ const n=__jane.nes; __pos.add(n.ram[0]+','+n.ram[1]); },20)")
    pg.click('#navBtn'); pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav', timeout=10000)
    chk('NAV starts from the button, imagining on the ' + pg.evaluate('__jane.NAV.core') + ' core', pg.evaluate('__jane.NAV.core') == 'WASM')
    half = secs // 2
    pg.wait_for_timeout(half * 1000)
    before = pg.evaluate('({land:__jane.NAV.land, miss:__jane.NAV.miss})')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(1200); pg.keyboard.up('ArrowRight')   # you take the pad
    pg.wait_for_timeout(4000)
    resumed = pg.evaluate('__jane.NAV.land') > before['land'] or pg.evaluate("__jane.NAV.phase==='imagine'")
    pg.wait_for_timeout((secs - half) * 1000)
    r = pg.evaluate("({places:__pos.size, land:__jane.NAV.land, miss:__jane.NAV.miss, map:__jane.NAV.nav.map.size, walked:__jane.NAV.nav.walked.size, gate:__jane.nes.ram[8], status:document.getElementById('st2').textContent})")
    print('   ', json.dumps(r))
    chk(f"the real console stood on {r['places']} of 87 reachable places in {secs} s", r['places'] >= 60)
    chk(f"every step landed where the map said ({r['land']}/{r['land'] + r['miss']})", r['miss'] == 0 and r['land'] > 0)
    chk('after you hand the pad back she carries on', resumed)
    chk('the status line shows the map', '◈' in r['status'] and 'map' in r['status'])
    pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'nav_page.png'))
    chk('no page errors', not errs); [print('   ', e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res) - sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
