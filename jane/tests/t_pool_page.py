# t_pool_page (v3.0): the memory pool on the real page, across visits, in one browser profile (IndexedDB persists).
# Visit 1: power-on, RUN for SECS seconds, stop (saves). Visit 2: reload, RUN: the pool must load and pass its check, with as many places.
# Known-bad: visit 3 after every remembered press in the pool is pointed at a wrong place: the pool must be REFUSED.
# usage: python3 make_world.py /tmp/jane_world.nes --alive --intro; python3 t_pool_page.py [secs=30]
import sys, os, json, time, tempfile, threading, http.server, functools
from playwright.sync_api import sync_playwright
SECS = int(sys.argv[1]) if len(sys.argv) > 1 else 30
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/index.html?explorer'
res = []
def chk(n, c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ') + n)
def visit(ctx, secs):
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url); pg.set_input_files('.romin >> nth=0', '/tmp/jane_world.nes'); pg.wait_for_function('window.__jane.nes')
    pg.click('#run'); pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav', timeout=20000); pg.wait_for_timeout(300)
    start = pg.evaluate('({msg:__jane.POOL.msg, map:__jane.NAV.nav.map.size, fromPool:__jane.NAV.nav.fromPool||null})')
    t0 = time.time(); entered = None
    while time.time() - t0 < secs:
        pg.wait_for_timeout(1000)
        if entered is None and pg.evaluate('__jane.nes.ram[8]'): entered = round(time.time() - t0, 1)
    pg.evaluate('__jane.navStop()'); pg.wait_for_function("/saved/.test(__jane.POOL.msg)||/failed/.test(__jane.POOL.msg)", timeout=20000)
    end = pg.evaluate('({msg:__jane.POOL.msg, map:__jane.NAV.nav.map.size})'); pg.close()
    return dict(start=start, end=end, entered_s=entered, errors=errs[:2])
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp())
    v1 = visit(ctx, SECS); print('    visit 1', json.dumps(v1))
    v2 = visit(ctx, SECS); print('    visit 2', json.dumps(v2))
    chk(f"visit 1 saved its pool ({v1['end']['msg']})", 'saved' in v1['end']['msg'])
    chk(f"visit 2 loaded it and the check passed ({v2['start']['msg']})", 'remembered' in v2['start']['msg'] and v2['start']['fromPool'])
    chk(f"visit 2 started with the pool's places: {v2['start']['map']} (visit 1 ended with {v1['end']['map']})", v2['start']['map'] >= min(1500, v1['end']['map']) * 0.9)
    pg = ctx.new_page(); pg.goto(url); pg.set_input_files('.romin >> nth=0', '/tmp/jane_world.nes'); pg.wait_for_function('window.__jane.nes')
    pg.evaluate("""(async()=>{ const db=await __jane.poolDB(), key=await __jane.poolKey(__jane.NAV.eye);   // v3.4: the default eye is now the memory eye
      const p=await new Promise(ok=>{ const r=db.transaction('pools').objectStore('pools').get(key); r.onsuccess=()=>ok(r.result); });
      const sigs=p.cells.map(c=>c.sig); for(const c of p.cells) c.out=c.out.map(([a,to])=>[a,sigs[(sigs.indexOf(to)+7)%sigs.length]]);
      await new Promise(ok=>{ const t=db.transaction('pools','readwrite'); t.objectStore('pools').put(p,key); t.oncomplete=ok; }); })()""")
    pg.close(); v3 = visit(ctx, 3); print('    visit 3', json.dumps(v3))
    chk(f"known-bad: a tampered pool is refused ({v3['start']['msg']})", 'REFUSED' in v3['start']['msg'])
    chk('no page errors in any visit', not (v1['errors'] or v2['errors'] or v3['errors']))
    ctx.close()
print(f'  {sum(res)} LIT / {len(res) - sum(res)} DEAD'); srv.shutdown(); sys.exit(0 if all(res) else 1)
