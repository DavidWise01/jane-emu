# drive the real page in Chromium: load the ROM through the file picker, play into the ring as "you", discover, let Jane plan, check she lands punches.
import sys, time
from playwright.sync_api import sync_playwright
page_path, rom = sys.argv[1], sys.argv[2]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1400,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.set_input_files('#rom',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    chk('ROM loads through the file picker: mapper 9', pg.evaluate('__jane.nes.cart.mapper')==9)
    pg.click('#m-you'); pg.wait_for_timeout(5000)
    ring="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
    for i in range(30):
        if pg.evaluate(ring): break
        pg.keyboard.down('Enter'); pg.wait_for_timeout(120); pg.keyboard.up('Enter'); pg.wait_for_timeout(2500)
    chk('pressing Enter (START) on the keyboard reaches the ring', pg.evaluate(ring))
    pg.wait_for_timeout(12000)  # the referee's intro
    fps=pg.evaluate("(()=>{const f=__jane.nes.frames; return new Promise(r=>setTimeout(()=>r(__jane.nes.frames-f),2000));})()")/2
    chk(f'real-time speed while you drive: {fps:.0f} frames/s', fps>50)
    pg.click('#discover'); pg.wait_for_function("document.getElementById('status').textContent.startsWith('discovered')",timeout=120000)
    print('   ',pg.inner_text('#status'))
    g=pg.evaluate('__jane.jane.goals'); chk('discovery names Joe’s health ($398) as "theirs" or the hit counter ($3b1) as "gain"', 0x398 in g['theirs'] or 0x3b1 in g['gain'])
    h0=pg.evaluate('__jane.nes.ram[0x398]'); c0=pg.evaluate('__jane.nes.ram[0x3b1]')
    pg.click('#m-plan'); pg.wait_for_timeout(60000)
    h1=pg.evaluate('__jane.nes.ram[0x398]'); c1=pg.evaluate('__jane.nes.ram[0x3b1]'); agree=pg.inner_text('#agree'); think=pg.inner_text('#think')
    print(f'    60 s of Jane planning: Joe health {h0} -> {h1}, punches landed {c0} -> {c1}, cubit copies {agree}, imagined frames {think}')
    chk('Jane lands punches in the real page', c1>c0 or h1<h0)
    pg.screenshot(path='/tmp/page_jane.png')
    pg.click('[data-t=cubit]'); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/page_cubit.png')
    pg.click('#m-cubit'); f0=pg.evaluate('__jane.nes.frames'); pg.wait_for_timeout(3000); f1=pg.evaluate('__jane.nes.frames')
    chk(f'cubit mode runs in real time ({(f1-f0)/3:.0f} frames/s)', (f1-f0)/3>50)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
