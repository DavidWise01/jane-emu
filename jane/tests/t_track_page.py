# t_track_page (v3.9.1): the TRACK · 1/3 px panel on the real page, world test cartridge. Truth (read only here): RAM $02,$03 = her x,y.
# Known-bad: before she has found herself (no RUN yet), the grid stays empty and nothing is claimed.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; rom=os.path.join(tempfile.gettempdir(),'jane_track_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    chk('known-bad: before RUN the grid is empty and no frames are claimed', pg.evaluate('__jane.TRK.t.seen')==0 and pg.evaluate('__jane.TRK.reach.probes')==0)
    pg.click('#run'); pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav',timeout=10000)
    pg.evaluate("window.__err=[]; setInterval(()=>{ const L=__jane.TRK.last, n=__jane.nes; if(L&&n.ram[0x10]===2) __err.push([L[0]-n.ram[2],L[1]-n.ram[3]]); },50)")
    pg.wait_for_timeout(75000)
    r=pg.evaluate("({seen:__jane.TRK.t.seen, frames:__jane.TRK.t.frames, R:__jane.TRK.t.visited(__jane.TRK.room,'R'), G:__jane.TRK.t.visited(__jane.TRK.room,'G'), B:__jane.TRK.t.visited(__jane.TRK.room,'B'), err:__err, txt:document.getElementById('trkT').textContent})")
    print('   '+r['txt'].replace('\n','\n   '))
    e=r['err']; mx=sorted(x for x,_ in e)[len(e)//2] if e else 0; my=sorted(y for _,y in e)[len(e)//2] if e else 0
    ok=sum(1 for x,y in e if abs(x-mx)<=2 and abs(y-my)<=2)
    chk(f"on the page her marks match the truth within 2 px on {ok}/{len(e)} samples while on the map (offset {mx},{my})", len(e)>50 and ok>=.95*len(e))
    chk(f"her own-sprite tracker still fills (v3.9.1 layers): R {r['R']} · G {r['G']} · B {r['B']} px", r['R']>20 and r['G']>0 and r['B']>0)
    px=pg.evaluate("(()=>{ const d=document.getElementById('trk').getContext('2d').getImageData(0,0,768,240).data; let R=0,G=0,B=0; for(let i=0;i<d.length;i+=4){ if(d[i]>100&&d[i+1]<60&&d[i+2]<60) R++; if(d[i+1]>100&&d[i]<60&&d[i+2]<60) G++; if(d[i+2]>100&&d[i]<60&&d[i+1]<60) B++; } return {R,G,B}; })()")
    chk(f"the 768x240 canvas really draws separate R, G and B stripes: {px}", px['R']>20 and px['G']>0 and px['B']>0)
    rr=pg.evaluate("({p:__jane.TRK.reach.probes, M:__jane.TRK.reach.count(__jane.TRK.reach.M), txt:document.getElementById('trkT').textContent})"); print('   REACH:',rr['txt'].splitlines()[0])
    chk(f"v3.10 REACH on the page: {rr['p']} probes, {rr['M']} px she can change", rr['p']>=5 and rr['M']>20)
    under=pg.evaluate("(()=>{ const d=document.getElementById('trk').getContext('2d').getImageData(0,0,768,240).data; let n=0; for(let i=0;i<d.length;i+=4) if(d[i]+d[i+1]+d[i+2]>30) n++; return n; })()")
    chk(f"the grid is not blank: the dimmed game underneath lights {under} of 184320 canvas pixels", under>20000)
    pg.locator('#trk').screenshot(path='/tmp/trk.png')
    chk('no page errors', not errs); [print('   ',x) for x in errs[:4]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
