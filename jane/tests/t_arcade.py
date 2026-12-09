import sys, json
from playwright.sync_api import sync_playwright
page_path, rom = sys.argv[1], sys.argv[2]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/arcade_empty.png')
    chk('empty state matches the mockup: load prompt shown, observers listed', pg.is_visible('#empty') and pg.inner_text('.obs').count('FRAMEBUFFER')==3)
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000); pg.click('#run')
    ring="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
    pg.wait_for_timeout(4000)
    for i in range(30):
        if pg.evaluate(ring): break
        pg.keyboard.down('Enter'); pg.wait_for_timeout(120); pg.keyboard.up('Enter'); pg.wait_for_timeout(2500)
    chk('START from the keyboard reaches the ring', pg.evaluate(ring)); pg.wait_for_timeout(15000)
    chk('sound synthesis is switched on after RUN (hearing it needs a person)', pg.evaluate('__jane.nes.apu.synth'))
    pg.click('.card.patricia'); pg.wait_for_function("document.getElementById('st2').textContent.startsWith('Patricia found')",timeout=180000); print('   ',pg.inner_text('#st2'))
    S=pg.evaluate('JSON.stringify(__jane.nes.save(),(k,v)=>v instanceof Uint8Array?Array.from(v):v)')
    out={}
    for m in ['worker','wait']:
        pg.evaluate(f"(()=>{{ const s=JSON.parse({json.dumps(S)}); for(const k of ['ram','vram','pal','oam','prgRam']) s[k]=Uint8Array.from(s[k]); __jane.nes.load(s); __jane.setMode('{m}'); __jane.setDriver('jane'); }})()")
        f0=pg.evaluate('__jane.nes.frames'); h0=pg.evaluate('__jane.nes.ram[0x398]'); c0=pg.evaluate('__jane.nes.ram[0x3b1]'); pg.wait_for_timeout(45000)
        f1=pg.evaluate('__jane.nes.frames'); out[m]=dict(frames=f1-f0, fps=round((f1-f0)/45), joeLost=h0-pg.evaluate('__jane.nes.ram[0x398]'), landed=pg.evaluate('__jane.nes.ram[0x3b1]')-c0, agree=pg.evaluate('__jane.jane.cubit?__jane.jane.cubit.agreement():0'))
        print('   ',m,out[m])
        if m=='worker': pg.screenshot(path='/tmp/arcade_play.png')
    chk(f"back-room mode keeps real time ({out['worker']['fps']} fps)", out['worker']['fps']>=50)
    chk('back-room Jane lands punches', out['worker']['landed']>0 or out['worker']['joeLost']>0)
    chk('paused-thinking Jane lands punches', out['wait']['landed']>0 or out['wait']['joeLost']>0)
    pg.click('nav button[data-v=agents]'); pg.wait_for_timeout(800); pg.screenshot(path='/tmp/arcade_agents.png', full_page=True)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
