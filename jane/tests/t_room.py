import sys, time
from playwright.sync_api import sync_playwright
page_path, rom = sys.argv[1], sys.argv[2]; res=[]
REAL="(()=>{ const n=__jane.nes, s=n.save(), ring=()=>[20,60,128,200,236].every(x=>n.frame[205*256+x]===0x11); const p=n.pads[0], syn=n.apu.synth; n.apu.synth=false; let ok=0; for(let i=0;i<130;i++){ n.pads[0]=i<10?8:0; n.runFrame(); if(i>=100&&ring()) ok++; } n.pads[0]=p; n.load(s); n.apu.synth=syn; return ok>=25; })()"   # TEST-ONLY truth: press START behind a rewind; a demo quits to the title, a real fight keeps the ring
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1672,'height':945}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000); pg.click('#run')
    ring="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"; pg.wait_for_timeout(4000)
    for i in range(30):
        if pg.evaluate(ring): break
        pg.keyboard.down('Enter'); pg.wait_for_timeout(120); pg.keyboard.up('Enter'); pg.wait_for_timeout(2500)
    pg.wait_for_timeout(15000); pg.click('.card.patricia'); pg.wait_for_function("document.getElementById('st2').textContent.startsWith('Patricia found')",timeout=180000)
    pg.click('.card.jane'); t0=time.time(); ring_seen_in_2=False; hits=[]
    joe=[]
    while time.time()-t0<170:
        joe.append(pg.evaluate('__jane.nes.ram[0x398]'))
        n=pg.evaluate('__jane.ROTA.stints.length')
        if n==1 and pg.evaluate(ring): ring_seen_in_2=True
        if n>=2: break
        pg.wait_for_timeout(1000)
    st=pg.evaluate('__jane.ROTA.stints.map(s=>({who:s.who,score:+s.score.toFixed(2),wins:s.wins,downs:s.downs,starts:s.starts}))')
    for s in st: print('   ',s)
    print('    ground truth, Joe health sampled each second (Jane never sees it):',joe[::5])
    print('    events:',pg.evaluate('JSON.stringify(__jane.PAT.events.slice(0,6))'))
    chk('two stints ran', len(st)>=2)
    truth=sum(1 for i in range(1,len(joe)) if joe[i]==0 and joe[i-1]>0)
    chk(f"7.4 Patricia's knockdowns, read from the numbers alone, match the real ones ({sum(s['downs'] for s in st)} vs {truth})", abs(sum(s['downs'] for s in st)-truth)<=1 and (truth==0 or sum(s['downs'] for s in st)>=1))
    print('    true knockdowns seen in the 1 s samples:',truth)
    if len(st)>=2 and st[0]['downs']!=st[1]['downs']: chk('7.4 the minute with more knockdowns outscores the other', (st[0]['downs']>st[1]['downs'])==(st[0]['score']>st[1]['score']))
    else: print('    7.4 score-vs-knockdown: both minutes had the same knockdowns this run, nothing to compare (not counted)')
    print('    note: the 1 s ground-truth samples can miss a short knockdown');chk(f"7.4 few false knockdowns: logged {sum(s['downs'] for s in st)}, true {truth} (allowing 2 extra)", sum(s['downs'] for s in st)<=truth+2)
    sl=pg.evaluate('__jane.PAT.startLog'); chk(f'fix 5: no START press by the eye landed while the ring was on screen ({len(sl)} presses logged)', not any(e['ringTestOnly'] for e in sl))
    chk('7.3 the fighting resumed: the ring was back on screen during Toph’s minute', ring_seen_in_2)
    pg.evaluate('__jane.saveRoom()'); goals=pg.evaluate('Object.values(__jane.jane.goals).flat().length'); seen=pg.evaluate('__jane.jane.cubit.seen')
    pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    msg=pg.inner_text('#st2'); print('   ',msg)
    chk(f'7.2 reload, same cartridge: Patricia remembers {goals} goals and Toph {seen} lessons', 'welcome back' in msg and pg.evaluate('Object.values(__jane.jane.goals).flat().length')==goals and pg.evaluate('__jane.jane.cubit.seen')==seen)
    # 7.3: power-on title screen, remembered room, nobody touches the keyboard: Jane must press START herself and reach the ring
    pg.evaluate("__jane.setDriver('jane')"); pg.click('#run'); t1=time.time(); got=False; run=0
    while time.time()-t1<200:   # a REAL fight: ring floor 8 samples in a row (the attract demo shows it in 1-3 s bursts)
        f,rr=pg.evaluate(f"[__jane.nes.frames,{ring}]"); run=(run if run else f) if rr else 0
        if run and f-run>=480 and pg.evaluate(REAL): got=True; break
        pg.wait_for_timeout(250)
    taps=pg.evaluate('(__jane.ROTA.stints.concat(__jane.ROTA.cur?[__jane.ROTA.cur]:[])).reduce((a,s)=>a+(s.starts||0),0)')
    chk(f'7.3 from the title screen, with no one at the keyboard, Jane reached a REAL fight (ring 480 game frames, and it survives START) unaided in {time.time()-t1:.0f} s (START-rule taps: {taps}; A also leaves the title)', got)
    pg.click('#gear'); pg.click('#forget'); pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    chk('7.2 KNOWN-BAD: after "forget", the room starts empty', 'welcome back' not in pg.inner_text('#st2') and pg.evaluate('__jane.jane.goals')==None)
    chk('no page errors', not errs); [print('   ',e) for e in errs[:5]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
