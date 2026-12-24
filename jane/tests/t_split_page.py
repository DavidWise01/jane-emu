# t_split_page (v3.26): the page shows FIGURE / GROUND while she thinks, and her memory outlives a reload.
# Scroll cart, RUN 40 s, then: the canvas has magenta (her) and grey (ground); STOP keeps memory; reload + RUN says "remembered N".
# Known-bad: after "forget", a reload + RUN says "no memory yet".
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page=sys.argv[1]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
rom=os.path.join(tempfile.gettempdir(),'jane_split_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker','--scroll'],stdout=subprocess.DEVNULL)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1672,'height':945}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    def load():
        pg.goto('file://'+page); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    load()
    # v3.27: the user's failure, reproduced: fill this origin's localStorage to the quota with junk first (other pages on his site had)
    filled=pg.evaluate("""(()=>{ let n=0; for(let sz=256*1024; sz>=8; sz=sz>>1){ const blk='x'.repeat(sz); try{ for(;;n++) localStorage.setItem('junk'+n,blk); }catch(e){} } return n; })()""")
    print(f'    localStorage filled with {filled} blocks of junk (256 KB down to 8 bytes) until it refused')
    pg.click('#run'); pg.wait_for_timeout(40000)
    px=pg.evaluate("""(()=>{const d=document.getElementById('fgC').getContext('2d').getImageData(0,0,256,240).data; let mag=0,grey=0; for(let i=0;i<d.length;i+=4){ if(d[i]===255&&d[i+1]===79&&d[i+2]===216) mag++; else if(d[i]===d[i+1]&&d[i+1]===d[i+2]&&d[i]>0) grey++; } return [mag,grey];})()""")
    chk(f'FIGURE/GROUND drawn: {px[0]} magenta px (Jane), {px[1]} grey px (ground)', px[0]>=64 and px[1]>=20000)
    print('    '+pg.inner_text('#fgS'))
    net=pg.evaluate("(()=>{const d=document.getElementById('netC').getContext('2d').getImageData(0,0,300,150).data; let t=0,r=0; for(let i=0;i<d.length;i+=4){ if(d[i]===62&&d[i+1]===232) t++; if(d[i]===255&&d[i+1]===90) r++; } return [t,r,window.__jane.THINK.m.net.n];})()")
    chk(f'the 3-3-3 net is drawn (teal {net[0]} px, red {net[1]} px) and has trained on {net[2]} moves', net[0]+net[1]>200 and net[2]>=20)
    pg.click('#run'); pg.wait_for_timeout(1500); n1=pg.evaluate('window.__jane.THINK.m.xmem.size'); kept=pg.inner_text('#memS'); print('    '+kept)
    chk(f'with localStorage full, keeping still works: "{kept}"', kept.startswith('kept ') and 'could not' not in kept)
    bad=pg.evaluate("""(()=>{ try{ localStorage.setItem('jane-xmem-test', JSON.stringify(window.__jane.THINK.m.memDump())); localStorage.removeItem('jane-xmem-test'); return 'stored'; }catch(e){ return e.name; } })()""")
    chk(f'known-bad: the v3.26 way (localStorage) fails on the same full store: {bad}', bad!='stored')
    load(); pg.click('#run'); pg.wait_for_timeout(1500); t=pg.inner_text('#memS'); print('    after reload: '+t)
    chk(f'her memory outlived a reload ({n1} experiences kept)', 'remembered' in t and n1>0)
    pg.click('#run'); pg.wait_for_timeout(300); pg.click('#memForget'); pg.wait_for_timeout(800); load(); pg.click('#run'); pg.wait_for_timeout(1500); t2=pg.inner_text('#memS')
    chk(f'known-bad: after "forget", a reload starts blank: "{t2}"', 'no memory yet' in t2)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
