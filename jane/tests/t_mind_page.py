# t_mind_page (v3.12): THINK on the real page, world test cartridge. RUN until her eye knows the screen and she is on the map, then THINK.
# Truth (read only here): RAM $00,$01 her cell, $02,$03 her x,y. Known-bad: THINK before RUN refuses (no eye yet) and moves nothing.
import sys, os, subprocess, tempfile, json
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; rom=os.path.join(tempfile.gettempdir(),'jane_mind_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path+'?explorer')
    pg.click('#thinkGo'); s0=pg.inner_text('#thinkS'); chk(f'known-bad: THINK before a game is loaded refuses ("{s0[:40]}") and is not on', 'load a game first' in s0 and not pg.evaluate('__jane.THINK.on'))
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    pg.click('#run'); pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav',timeout=10000)
    pg.wait_for_function('__jane.nes.ram[0x10]===2&&__jane.NAV.nav.vw.mine',timeout=120000); pg.wait_for_timeout(3000)
    pg.click('#thinkGo'); pg.evaluate("window.__cells=new Set(); setInterval(()=>__cells.add(__jane.nes.ram[0]+','+__jane.nes.ram[1]),100)")
    pg.wait_for_timeout(60000)
    st=pg.evaluate("({d:__jane.THINK.m.decisions,h:__jane.THINK.m.hits,s:__jane.THINK.m.surprises,cells:__cells.size,log:__jane.THINK.m.log.map(e=>({hes:e.hes,ext:e.ext,b:e.b,drop:e.dropped,why:e.why})),nav:__jane.NAV.on,j:document.getElementById('thinkJ').textContent,s0:document.getElementById('thinkS').textContent})")
    print('   ',st['s0']); print('    '+st['j'].replace('\n','\n    ')[:900])
    chk(f"THINK drives the real console: {st['d']} decisions in 60 s, {st['cells']} maze cells visited, the explorer is off ({not st['nav']})", st['d']>=20 and st['cells']>=8 and not st['nav'])
    mv=pg.evaluate("(()=>{ const M=__jane.TRK.motion, z=__jane.THINK.mv0; return (M.moving-z.m)/Math.max(1,M.frames-z.f); })()"); L0=st['log']; npz=sum(1 for e in L0 if e['hes']>2)
    chk(f"v3.12.1 MOVING most of the time on the page: {100*mv:.0f}% of frames while thinking, {npz} pauses in {len(L0)} decisions", mv>=.6 and npz<=.35*max(1,len(L0)))
    chk(f"REFLECT on the page: {st['h']}/{st['d']} predictions came true", st['d']>0 and st['h']>=.9*st['d'])
    L=st['log']; cl=[e['hes'] for e in L if e['ext']]; cr=[e['hes'] for e in L if not e['ext']]
    if not cl: print('    (no close call this run: HESITATE cannot be compared on the page; t_mind.js checks it on a fixed seed)')
    else: chk(f"HESITATE on the page: close calls {len(cl)} averaged {sum(cl)/len(cl)/60:.2f} s, clear {len(cr)} averaged {sum(cr)/max(1,len(cr))/60:.2f} s", len(cr)>=1 and sum(cl)/len(cl)>sum(cr)/len(cr))
    sur=pg.evaluate("__jane.THINK.m.journal.filter(t=>t.includes('surprise'))"); print('    her surprises:',sur[:3])
    chk('she never pressed a button she had just seen change nothing', all(e['b'] not in e['drop'] for e in L))
    gr=pg.evaluate("(()=>{ const m=__jane.THINK.m; const L=m.log; return {n:new Set(L.map(e=>e.grad.map(g=>g[1]+'x'+g[2]).join('|'))).size, ok:L.every(e=>e.grad.every(([b,v,w])=>Number.isInteger(v)&&v>=-13&&v<=13&&w>=1&&w<=13)), px:(()=>{ const d=document.getElementById('gradC').getContext('2d').getImageData(0,0,520,126).data; let k=0; for(let i=0;i<d.length;i+=4) if(d[i]>150||d[i+2]>150) k++; return k; })() }; })()")
    chk(f"v3.13 the gradient of choice on the page: {gr['n']} different gradients, every value on the ±.01-.13 scale, drawn ({gr['px']} lit px)", gr['n']>=5 and gr['ok'] and gr['px']>200)
    try:
        pg.wait_for_function("(()=>{ const m=__jane.THINK.m, P=m.cur; return P&&P.margin>=m.steep&&P.out&&P.out.length>=2; })()",timeout=20000); pg.wait_for_timeout(150)
    except Exception: print('    (no steep two-way moment in 20 s for the picture)')
    pg.locator('#gradC').screenshot(path='/tmp/grad.png')
    gl=pg.evaluate("({log:__jane.THINK.m.goalLog, tried:[...__jane.THINK.m.tried], floor:[...__jane.THINK.m.floorIds], lvl:__jane.nes.ram[8]})"); print('    goals:',gl)
    real=[g for g in gl['log'] if (g['x'],g['y']) in ((22,7),(20,17))]
    chk(f"v3.14 she DECIDES on the page: {len(gl['log'])} goal(s), {len(real)} of them the real landmarks; floor learned {gl['floor']}; in the level now: {bool(gl['lvl'])}", len(gl['log'])>=1 and len(real)==len(gl['log']) and 0 in gl['floor'] and 1 not in gl['floor'])
    pg.locator('#trk').screenshot(path='/tmp/trk_mind.png')
    pg.click('#thinkGo'); chk('STOP THINKING hands the console back to the explorer', not pg.evaluate('__jane.THINK.on') and pg.evaluate('__jane.NAV.on'))
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
