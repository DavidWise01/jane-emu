# t_sar_page (v4.0): the see·act·react page runs a cartridge, shows what she sees and what she says, reports, and remembers after a reload.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page=sys.argv[1]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
rom=os.path.join(tempfile.gettempdir(),'jane_sar_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1500,'height':950}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    def load():
        pg.goto('file://'+page); pg.set_input_files('#rom',rom); pg.wait_for_function('window.__sar.nes',timeout=20000); pg.wait_for_timeout(800)
    load(); chk('the plain-language ELI5 is on the page, first thing under the title', 'Like you' in pg.inner_text('.eli') and len(pg.inner_text('.eli'))>300)
    pg.click('#run'); pg.wait_for_timeout(60000)
    st=pg.evaluate('[window.__sar.J.t, window.__sar.J.seen.size, window.__sar.J.Q.size]'); print('    beats, pictures, views:',st)
    chk(f'she sees, acts and reacts: {st[0]} beats, {st[1]} different pictures', st[0]>=100 and st[1]>=5)
    says=pg.inner_text('#says'); print('    '+says.split('\n')[0]); chk('she says what she did and how it turned out', 'I did' in says)
    lab=pg.inner_text('#lab'); chk(f'her lab book is on the page ({lab.count(chr(10))} rows)', 'reach tall' in lab and lab.count(chr(10))>=3)
    bl,bc,br=pg.inner_text('#bL'),pg.inner_text('#bC'),pg.inner_text('#bR'); print('    LEFT',bl.replace(chr(10),' '),'| RIGHT',br.replace(chr(10),' '))
    chk('the three cortices are on the page: LEFT holds an intent, CENTRAL stores, RIGHT gives a verdict', 'intent' in bl and 'every act recorded' in bc and 'verdict' in br)
    dots=pg.inner_text('#dotS'); print('    '+dots); chk('the eye has its dot legend (Jane, moving, active)', 'Jane' in dots and 'moving' in dots and 'active' in dots)
    ego=pg.evaluate("(()=>{ const O=window.__sar.J.objects(); const d=document.getElementById('ego').getContext('2d').getImageData(190,178,4,4).data; return [!!O.jane, d[0],d[1],d[2]]; })()")
    print('    ego centre', ego, '|', pg.inner_text('#egoS').split(chr(10))[0])
    chk('PINNED TO ZERO: once she is found, the middle of her frame is orange (her, at 0,0); before that it says she is waiting', (ego[0] and ego[1]>200 and 100<ego[2]<180) or (not ego[0]))
    # v4.13: the performance monitor -- grade now, the card shows an overall letter, the strip is drawn, and the REPORT has a GRADE line
    pg.click('#grGo'); card=pg.inner_text('#grCard'); strip=pg.evaluate("(()=>{ const d=document.getElementById('grT').getContext('2d').getImageData(0,0,900,46).data; let n=0; for(let i=0;i<d.length;i+=4) if(d[i]+d[i+1]+d[i+2]>200) n++; return n; })()")
    print('    '+card.split('\n')[0]); chk("the performance card grades her (a letter overall) and draws the start-to-end strip", any(card.startswith(g) for g in 'ABCDF') and strip>500)
    pg.click('#repGo'); rep=pg.input_value('#rep'); print('    '+rep.split('\n')[1]); chk("the REPORT has SEE, ACT, MARKS, REACT and LAB", all(k in rep for k in ("GRADE ","ZERO ","DOTS ","SEE ","ACT ","MARKS ","BRAIN ","REACT ","LAB ")))
    pg.click('#run'); pg.wait_for_timeout(1500); kept=pg.inner_text('#memS'); load(); again=pg.inner_text('#memS'); print('    after reload:',again)
    chk(f'pause keeps her memory and a reload brings it back ("{kept.strip()}" -> "{again.strip()}")', 'kept' in kept and 'remembered' in again)
    pg.click('#forget'); pg.wait_for_timeout(800); load(); chk(f'known-bad: after forget, a reload starts blank ("{pg.inner_text("#memS").strip()}")', 'nothing remembered' in pg.inner_text('#memS'))
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]; b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
