# t_reason_page (v3.7): the REASON13 block on the real page, world test cartridge. RUN until she is in the level (truth RAM $08, read
# only here), then REASON and ASK. Known-bad: before RUN there is no map, and REASON must say so, not invent rooms.
import sys, os, subprocess, tempfile
from playwright.sync_api import sync_playwright
page_path=sys.argv[1]; rom=os.path.join(tempfile.gettempdir(),'jane_reason_page.nes')
subprocess.check_call(['python3',os.path.join(os.path.dirname(__file__),'make_world.py'),rom,'--alive','--intro','--walker'],stdout=subprocess.DEVNULL)
res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path+'?explorer'); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    print('step0',flush=True); pg.click('#rsGo'); print('step1',flush=True); o0=pg.inner_text('#rsOut'); chk(f'known-bad: REASON before she has a map says so ("{o0[:40]}")','run her first' in o0)
    pg.click('#run'); pg.wait_for_function('__jane.NAV.on&&__jane.NAV.nav',timeout=10000)
    pg.wait_for_timeout(90000); inlvl=pg.evaluate('__jane.nes.ram[8]'); print('    after 90 s: in the level =',inlvl,'(truth, not used by her) · status:',pg.inner_text('#st2')[:80])
    print('step2',flush=True); pg.click('#rsGo'); print('step3',flush=True); o=pg.evaluate("document.getElementById('rsOut').textContent"); print('   '+o.replace('\n','\n   '))
    wit=pg.evaluate("__jane.RS.wit.map(w=>[w[0].slice(0,10),w[1].slice(0,10),w[2]])"); now=pg.evaluate("Reason13.roomOf(__jane.NAV.nav.look(__jane.nes)).slice(0,10)")
    print('    witnessed on the real console:',wit,'· she is now in',now)
    into=[w for w in wit if w[1]==now]
    chk(f"v3.7.1: the way into the map room (this cartridge needs START for it) was witnessed and credited to a press: {into}", len(into)>=1 and all(w[2] for w in into))
    chk('REASON lists her rooms and her conclusions in the ±13 code', 'JANE:' in o and '⇢' in o and ' = ' in o)
    ok=pg.evaluate("(()=>{ const R=__jane.RS.r; const C=R.conclude(R.letter(Reason13.roomOf(__jane.NAV.nav.startKeyNow()))); return C.every(c=>N13.dec(c.code)===c.text); })()")
    chk('every conclusion on the page decodes back to its words', ok)
    lit=pg.evaluate("(()=>{ const d=document.getElementById('rsSheet').getContext('2d').getImageData(0,0,208,208).data; let n=0; for(let i=0;i<d.length;i+=4) if(d[i]>200||d[i+2]>200) n++; return n; })()")
    chk(f'the sheet shows her facts as lit cells ({lit} bright pixels)', lit>=49)
    rec=[l for l in o.splitlines() if l.startswith('#')]; print('    recommendations:',rec)
    ok=pg.evaluate("__jane.RS.k.every(r=>N13.dec(r.code)===r.text)")
    chk(f"v3.8: she recommends ({len(rec)}), each with its code, and every code decodes back", len(rec)>=1 and ok and 'RECOMMEND' in o)
    sp=pg.inner_text('#n13jane'); chk(f"her spoken line is now her top recommendation: {sp[:70]}", pg.evaluate("__jane.RS.k[0].code") in sp)
    pg.click('#rsDo'); pg.wait_for_timeout(500); d=pg.evaluate("({kind:__jane.RS.k[0].kind, mode:__jane.RFX.mode, out:document.getElementById('rsOut').textContent.slice(0,400), why:__jane.RFX.why})"); print('    DO #1:',d)
    chk('▶ DO #1 either acts (REFLEX starts training or says not yet) or says plainly who has to act', (d['kind']=='REFLEX' and (d['mode']=='train' or 'not yet' in d['why'])) or (d['kind']!='REFLEX' and 'telling YOU' in d['out']))
    pg.evaluate("__jane.RFX.mode=null; __jane.NAV.on=true")
    pg.fill('#rsAsk','ab'); pg.click('#rsAskGo'); a1=pg.inner_text('#rsOut')
    pg.fill('#rsAsk','2 1'); pg.click('#rsAskGo'); a2=pg.inner_text('#rsOut'); print('   '+a1.replace('\n',' | ')); print('   '+a2.replace('\n',' | '))
    chk('ASK in letters and in code both answer with an address', 'address (1,2)' in a1 and 'address (2,1)' in a2 and 'JANE:' in a2)
    pg.fill('#rsAsk','az'); pg.click('#rsAskGo'); a3=pg.inner_text('#rsOut'); chk(f'asked about a room she has never seen, she says so: {a3.splitlines()[-1]}', 'not seen room z' in a3)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:4]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
