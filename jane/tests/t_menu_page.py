# t_menu_page (v3.17): the menu cart (title with a SELECT cursor, like SMB3's 1P/2P) on the plain page, RUN, then REPORT.
# v3.17.1: the cursor check is x 76..92 AND y 100/124 (was x only: it failed once when she stood at x 88 on the MAP, a test bug).
# Must: she does not report herself on the title cursor, she gets past the title (her journal shows a door), the REPORT carries the PAIRS line.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
rom=os.path.join(tempfile.gettempdir(),'jane_menu_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker','--menu'],stdout=subprocess.DEVNULL)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    pg.click('#run'); pg.wait_for_timeout(75000); stage=pg.evaluate('window.__jane.nes.ram[0x10]'); pg.click('#repGo'); t=pg.inner_text('#repOut'); b.close()
print('    '+t.replace('\n','\n    ')[:1800])
chk(f'she got past the title on the page (game stage {stage}, 2 = map)', stage==2)
chk('her report says she found herself, and not at the cursor (x 80..88)', 'found herself (sprite at' in t and not any(f'sprite at {x},{y}' in t for x in range(76,93) for y in (100,124)))
chk('the REPORT carries the PAIRS line, the scene sense and second thoughts', 'second thoughts: agree' in t and 'PAIRS' in t and 'scene sense: ' in t and 'scenes she told apart' in t)
chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
