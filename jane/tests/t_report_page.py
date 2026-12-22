# t_report_page (v3.16): the REPORT on the plain page (RUN = THINK). Positive control: a cart whose camera follows her (--scroll).
# Known-bad: the plain cart, whose camera write is always 0, must report "the camera never moved".
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
def run(flags):
    rom=os.path.join(tempfile.gettempdir(),'jane_rep'+''.join(flags)+'.nes')
    subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker']+flags,stdout=subprocess.DEVNULL)
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('file://'+page_path); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
        pg.click('#run'); pg.wait_for_timeout(75000); pg.click('#repGo'); t=pg.inner_text('#repOut'); b.close(); return t,errs
t1,e1=run(['--scroll']); print('   --scroll cart:\n    '+t1.replace('\n','\n    ')[:1500])
t0,e0=run([]); print('   plain cart:\n    '+t0.replace('\n','\n    ')[:700])
chk('positive control (--scroll: the camera follows her): REPORT says the camera MOVES with her', 'the camera MOVES with her' in t1)
chk('known-bad (plain cart: camera write always 0): REPORT says the camera never moved', 'the camera never moved' in t0)
chk('the REPORT carries every section (SELF, SEEING, SCROLL, HANDS, VERDICT, LAST)', all(k in t1 for k in ['SELF','SEEING','SCROLL','HANDS','VERDICT','LAST']))
chk('no page errors', not e0 and not e1); [print('   ',e) for e in (e0+e1)[:4]]
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
