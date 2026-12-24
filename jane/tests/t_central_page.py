# t_central_page (v4.5): the page keeps every act. RUN, then RELOAD WITHOUT PAUSING (the tab just goes away): at most the last 60 acts may
# be lost. Then pause + reload: every act comes back, the record values identical.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page=sys.argv[1]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
rom=os.path.join(tempfile.gettempdir(),'jane_central_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    def load():
        pg.goto('file://'+page); pg.set_input_files('#rom',rom); pg.wait_for_function('window.__sar.nes',timeout=20000); pg.wait_for_timeout(1500)
    load(); pg.click('#run'); pg.wait_for_timeout(25000)
    n1=pg.evaluate('window.__sar.J.central.n'); load(); r1=pg.evaluate('window.__sar.J.central.n'); print('   ',pg.inner_text('#memS'))
    chk(f'tab closed without pausing at {n1} acts: {r1} came back (lost {n1-r1}, allowed 60)', n1-r1<=60 and r1>0)
    pg.click('#run'); pg.wait_for_timeout(15000); pg.click('#run'); pg.wait_for_timeout(1500)
    n2=pg.evaluate('window.__sar.J.central.n'); last=pg.evaluate('window.__sar.J.central.get(window.__sar.J.central.n-1)'); g2=pg.evaluate('window.__sar.J.central.grids.length')
    load(); r2=pg.evaluate('window.__sar.J.central.n'); lastR=pg.evaluate(f'window.__sar.J.central.get({n2-1})'); gr=pg.evaluate('window.__sar.J.central.grids.length')
    chk(f'paused, reloaded: all {n2} acts back ({r2}), all {g2} pictures back ({gr}), the last record identical', r2==n2 and gr==g2 and last==lastR)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]; b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
