# 7.4 / fix 2: a knockdown we KNOW happened (Joe's health poked to 30 in a live fight, test-only) must be logged by Patricia from the numbers alone.
# KNOWN-BAD: the same knockdown with Joe's byte removed from her goals must NOT be logged on that byte.
# fix 3: "wait" mode, power-on title screen, remembered room, nobody at the keys: the eye must press START and reach the ring.
# usage: python t_ko.py /abs/path/index.html /path/to/your/cartridge.nes /tmp/po_live.json
import sys, json, time
from playwright.sync_api import sync_playwright
page_path, rom, state = sys.argv[1], sys.argv[2], sys.argv[3]; res=[]
def chk(n,c): res.append(bool(c)); print(('  LIT  ' if c else '  DEAD ')+n)
REAL="__jane.nes.ram[0x4b0]===0"   # TEST-ONLY truth: $4B0 is 0 on every frame of a real fight and never 0 on a ring frame of the attract demo (measured over 4 timelines, ~15k frames)
S=open(state).read(); RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
LOAD=f"(()=>{{ const s=JSON.parse({json.dumps(S)}); for(const k of ['ram','vram','pal','oam','prgRam']) s[k]=Uint8Array.from(s[k]); __jane.nes.load(s); }})()"
def real_ring(pg, secs):   # a REAL fight: the ring floor visible AND $4B0 = 0 (test-only truth; the floor is often hidden behind the fighters, so no run length is required)
    t=time.time()
    while time.time()-t<secs:
        if pg.evaluate(f"{RING}&&{REAL}"): return time.time()-t
        pg.wait_for_timeout(250)
    return None
def fight(pg, drop920):
    pg.evaluate(LOAD); pg.evaluate("__jane.PAT.events.length=0")
    if drop920: pg.evaluate("__jane.jane.goals.theirs=__jane.jane.goals.theirs.filter(b=>b!==0x398)")
    pg.evaluate("__jane.nes.ram[0x398]=30; __jane.setMode('worker'); __jane.setDriver('jane')")
    joe=[]; t=time.time()
    while time.time()-t<(120 if not drop920 else 40):
        joe.append(pg.evaluate("__jane.nes.ram[0x398]")); pg.wait_for_timeout(250)
    held=max((sum(1 for _ in g) for k,g in __import__('itertools').groupby(joe) if k==0),default=0)
    ev=pg.evaluate("__jane.PAT.events.filter(e=>e.kind==='knockdown').map(e=>e.byte)"); ko=pg.evaluate("__jane.PAT.events.filter(e=>e.kind==='knockdown'&&!e.same).length"); print('    distinct knockdowns counted:',ko)
    return held, ev
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1672,'height':945}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page_path); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000); pg.click('#run')
    pg.evaluate(LOAD); pg.wait_for_function("__jane.jane&&__jane.jane.goals&&__jane.jane.goals.theirs.length>0",timeout=400000,polling=1000)   # she discovers on her own
    has=pg.evaluate("__jane.jane.goals.theirs.includes(0x398)"); print('    Joe health byte among "theirs":',has, ' theirs:',pg.evaluate("__jane.jane.goals.theirs.length"))
    goals=pg.evaluate("JSON.stringify(__jane.jane.goals)")
    held,ev=fight(pg,False); print(f'    truth: Joe at 0 for {held*0.25:.2f} s · knockdowns logged on bytes {ev}')
    if held<4: print('  SKIP fix 2: no knockdown happened in 120 s, so there was nothing to log (a playing result, not a logging one)')
    else: chk(f'fix 2: a knockdown we know happened (Joe 0 for {held*0.25:.1f} s) is logged on his health byte by Patricia, from the numbers alone', 0x398 in ev)
    pg.evaluate(f"__jane.jane.goals=JSON.parse({json.dumps(goals)})")
    held2,ev2=fight(pg,True); print(f"    known-bad run: Joe at 0 for {held2*0.25:.2f} s · knockdowns logged on bytes {ev2} · starts {pg.evaluate('(__jane.PAT.startLog||[]).slice(-6)')}")
    chk('fix 2 KNOWN-BAD: with his byte removed from her goals, the same knockdown is not logged on it', held2>=4 and 0x398 not in ev2)
    fm,bar=pg.evaluate("[__jane.PAT.fightMin,__jane.PAT.bar]"); print(f'    learned in the two fights: quietest fight window {fm:.3f}, bar {bar:.3f}')
    chk(f'fix 4: the learned bar ({bar:.3f}) sits below every real-fight window measured independently (quietest 0.104, across punching / idle / fresh game)', bar<0.104 and fm<1)
    pg.evaluate(f"__jane.jane.goals=JSON.parse({json.dumps(goals)})"); pg.evaluate('__jane.saveRoom()')
    # fix 3: wait mode, title screen
    pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes',timeout=20000)
    pg.evaluate("__jane.setMode('wait'); __jane.setDriver('jane'); __jane.jane.P.forEach(m=>m.pat=[0])")   # only 'wait' left: START from the eye is the only way off the title
    pg.click('#run'); t1=time.time(); got=real_ring(pg,200) is not None
    gfps=pg.evaluate("__jane.nes.frames")/max(1,time.time()-t1)
    sl=pg.evaluate("__jane.PAT.startLog"); print('    wait mode START log:',sl[:6], ' sync:',pg.inner_text('#sync'), ' eye windows [area, their-numbers-moved]:',pg.evaluate('__jane.PAT.areas.slice(0,12)'), ' bar:',pg.evaluate('__jane.PAT.bar'))
    print(f'    wait mode speed: {gfps:.0f} game frames per second; START reasons:', sorted(set(e['why'] for e in sl)))
    chk(f'fix 3: wait mode, title screen, nobody at the keys: reached a REAL fight (ring visible and $4B0 says real) in {time.time()-t1:.0f} s with {len(sl)} logged START presses', got and len(sl)>=1)
    print('    flat-rule presses with the ring on screen (measured harmless: START does not pause a fight):',sum(1 for e in sl if e['ringTestOnly'] and e['why']!='eye'))
    chk('fix 5: no START press by the eye landed while the ring was on screen (wait mode)', not any(e['ringTestOnly'] and e['why']=='eye' for e in sl))
    chk('no page errors', not errs); [print('   ',e) for e in errs[:3]]
    b.close()
print(f'  {sum(res)} LIT / {len(res)-sum(res)} DEAD'); sys.exit(0 if all(res) else 1)
