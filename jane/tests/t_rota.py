import sys, time
from playwright.sync_api import sync_playwright
page_path, rom = sys.argv[1], sys.argv[2]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000); pg.click('#run')
    ring="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"; pg.wait_for_timeout(4000)
    for i in range(30):
        if pg.evaluate(ring): break
        pg.keyboard.down('Enter'); pg.wait_for_timeout(120); pg.keyboard.up('Enter'); pg.wait_for_timeout(2500)
    chk('reached the ring', pg.evaluate(ring)); pg.wait_for_timeout(15000)
    pg.click('.card.patricia'); pg.wait_for_function("document.getElementById('st2').textContent.startsWith('Patricia found')",timeout=180000)
    pg.click('.card.jane'); seen=[]; truth=[]; t0=time.time(); snap=lambda: (pg.evaluate('__jane.nes.ram[0x398]'),pg.evaluate('__jane.nes.ram[0x3b1]'),pg.evaluate('__jane.nes.frames'))
    start=snap(); last=0
    while time.time()-t0<160:
        n=pg.evaluate('__jane.ROTA.stints.length')
        if n>last: truth.append(snap()); last=n
        if n>=2: break
        pg.wait_for_timeout(500)
    st=pg.evaluate('__jane.ROTA.stints.map(s=>({who:s.who,frames:s.to-s.from,score:+s.score.toFixed(2),moves:s.moves,followed:s.followed,agree:s.agree.length?s.agree.reduce((a,b)=>a+b,0)/s.agree.length:null}))')
    for s in st: print('   ',s)
    marks=[start]+truth
    for i in range(1,len(marks)): print(f'    stint {i} ground truth (Jane never sees it): Joe health {marks[i-1][0]} -> {marks[i][0]}, punches landed +{marks[i][1]-marks[i-1][1]}')
    chk('two stints completed', len(st)>=2)
    chk('stint 1 is Jane, stint 2 is Toph: they swapped', len(st)>=2 and st[0]['who']=='jane' and st[1]['who']=='toph')
    chk('each stint is one minute of play (3600 frames, give or take one decision)', all(abs(s['frames']-3600)<=16 for s in st[:2]))
    chk('Patricia gave advice', pg.evaluate('__jane.PAT.advice!==null'))
    chk('while Toph played, Jane watched and her agreement was recorded', len(st)>=2 and st[1]['agree'] is not None)
    pg.screenshot(path='/tmp/rota_play.png'); pg.click('nav button[data-v=agents]'); pg.wait_for_timeout(600); pg.locator('#stints').screenshot(path='/tmp/rota_table.png')
    chk('no page errors', not errs); [print('   ',e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
