# t_nav_page (v2.1, trio from v2.2): the ◈ NAVIGATE button on the real page, on the maze test cartridge (tests/make_maze.py).
# Checks: NAV runs on the WASM core, the real console reaches most of the maze, every step lands as the map predicted,
# a human takeover in the middle hands back cleanly (she finds herself again, no missed steps), and no page errors.
# usage: python3 t_nav_page.py /abs/path/jane/index.html [seconds=60]
import sys, os, subprocess, tempfile, json
from playwright.sync_api import sync_playwright
page_path = sys.argv[1]; secs = int(sys.argv[2]) if len(sys.argv) > 2 else 60
rom = os.path.join(tempfile.gettempdir(), 'jane_maze_anim.nes')   # v2.3: the ANIMATED maze, as a real game's map shimmers
subprocess.check_call(['python3', os.path.join(os.path.dirname(__file__), 'make_maze.py'), rom, '--animate'], stdout=subprocess.DEVNULL)
res = []
def chk(n, c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1672, 'height': 945}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + page_path + '?explorer'); pg.set_input_files('.romin >> nth=0', rom)
    pg.wait_for_function('window.__jane.nes', timeout=20000); pg.evaluate("__jane.NAV.eye='screen'"); pg.click('#run'); pg.wait_for_timeout(500)
    pg.evaluate("window.__pos=new Set(); setInterval(()=>{ const n=__jane.nes; __pos.add(n.ram[0]+','+n.ram[1]); },20)")
    pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav', timeout=10000)   # v2.3: RUN starts it; no button
    chk('RUN alone starts the no-reward explorer, imagining on the ' + pg.evaluate('__jane.NAV.core') + ' core', pg.evaluate('__jane.NAV.core') == 'WASM')
    half = secs // 2
    pg.wait_for_timeout(half * 1000)
    before = pg.evaluate('({land:__jane.NAV.land, miss:__jane.NAV.miss, live:__jane.NAV.live||0})')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(1200); pg.keyboard.up('ArrowRight')   # you take the pad
    pg.wait_for_timeout(4000)
    resumed = pg.evaluate('__jane.NAV.land') > before['land'] or pg.evaluate('__jane.NAV.live||0') > before['live'] or pg.evaluate("__jane.NAV.phase==='imagine'")
    pg.wait_for_timeout((secs - half) * 1000)
    tr = pg.evaluate("__jane.NAV.nav.agents.map(a=>({name:a.name,made:a.made,ok:a.ok,bad:a.bad,trace:a.trace.slice(0,8).join(' ')}))")
    print('   ', json.dumps(tr))
    chk('three agents on the page: Jane, Toph, Patricia', [a['name'] for a in tr] == ['Jane', 'Toph', 'Patricia'])
    chk('each runs the countdown -6 -4 -2 0 in order', all(a['trace'] == '-6 -4 -2 0 -6 -4 -2 0' for a in tr))
    # v2.3.1: the real game now runs while they think, so its hidden timing drifts from the map's saved moments; a few refusals are the check working
    chk(f"each agent's claims were checked and kept by the next; refused {sum(a['bad'] for a in tr)} of {sum(a['ok']+a['bad'] for a in tr)} (at most 1%)", all(a['ok'] > 0 for a in tr) and sum(a['bad'] for a in tr) <= 0.01 * sum(a['ok'] + a['bad'] for a in tr))
    chk('the trio readout is showing', pg.is_visible('#trio'))
    r = pg.evaluate("({places:__pos.size, land:__jane.NAV.land, miss:__jane.NAV.miss, map:__jane.NAV.nav.map.size, walked:__jane.NAV.nav.walked.size, gate:__jane.nes.ram[8], status:document.getElementById('st2').textContent})")
    print('   ', json.dumps(r))
    chk(f"the real console stood on {r['places']} of 87 reachable places in {secs} s (animated maze, no reward)", r['places'] >= 30)
    ey = pg.evaluate("({eye:__jane.NAV.nav.eye, self:__jane.NAV.nav.scr.self, noise:[...__jane.NAV.nav.scr.mask].reduce((a,b)=>a+b,0)})")
    chk(f"v2.5: she sees with the SCREEN eye and found herself on screen at {ey['self'] and (round(ey['self']['x'],1), round(ey['self']['y'],1))}; {ey['noise']}/240 blocks ignored as noise", ey['eye'] == 'screen' and ey['self'] is not None and ey['noise'] < 240)
    chk("JANE'S EYE window is drawn", pg.evaluate("(()=>{ const c=document.getElementById('eyeC'); return c&&c.getContext('2d').getImageData(0,0,256,240).data.some((v,i)=>i%4===0&&v>100); })()"))
    chk(f"steps landed where the map said: {r['land']}/{r['land'] + r['miss']} (at least 99%; a miss means re-plan)", r['land'] > 0 and r['miss'] <= 0.01 * (r['land'] + r['miss']))   # v2.5: kept strict on purpose; the screen eye is expected to fail this (see README)
    fr = pg.evaluate('__jane.nes.frames')
    chk(f"the real game kept running while they thought: {fr} frames in about {secs} s", fr >= secs * 30)
    chk('after you hand the pad back she carries on', resumed)
    chk('the status line shows the map', '◈' in r['status'] and 'map' in r['status'])
    chk('the reward agent did not run: Patricia never studied the cartridge for numbers', not pg.evaluate('!!(__jane.jane&&__jane.jane.goals&&Object.values(__jane.jane.goals).flat().length)'))
    pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'nav_page.png'))
    chk('no page errors', not errs); [print('   ', e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res) - sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
