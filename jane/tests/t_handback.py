# t_handback (v2.0+2): does Jane use a plan made before a human took the pad?
# usage: python3 t_handback.py /abs/path/jane/index.html [takeovers=8]   -> LIT if 0 stale plans used and the window holds
# known-bad: the v2.0+1 page (git show 1614c5c:jane/index.html) uses 8 of 8 stale plans, each ~180 frames late.
# Real page in Chromium, toy cartridge, goals set directly. A probe wraps oneFrame and askPlan (page code untouched)
# and records, for every foreseen plan Jane adopts, whether the console is on the frame the plan was made for.
import sys, json, os, tempfile

def toy_rom(path):
    """A 24 KB test cartridge written for this test (not a commercial game). NMI reads pad 1:
    A held lowers $20 ("theirs"), B held raises $21 ("gain"); $30 counts frames."""
    org=0xC000; reset=[0x78,0xD8,0xA2,0xFF,0x9A,0xA9,0x80,0x8D,0x00,0x20,0x4C,0x0A,0xC0]; nmi_at=0xC010
    nmi=[0x48,0x8A,0x48,0xA9,0x01,0x8D,0x16,0x40,0xA9,0x00,0x8D,0x16,0x40,0xA2,0x08,0xAD,0x16,0x40,0x4A,0x26,0x10,0xCA,0xD0,0xF7,
         0xA5,0x10,0x10,0x02,0xC6,0x20,0xA5,0x10,0x29,0x40,0xF0,0x02,0xE6,0x21,0xE6,0x30,0x68,0xAA,0x68,0x40]
    prg=bytearray([0xEA]*0x4000); prg[0:len(reset)]=bytes(reset); prg[nmi_at-org:nmi_at-org+len(nmi)]=bytes(nmi); prg[0xC0F0-org]=0x40
    prg[0x3FFA:0x4000]=bytes([nmi_at&255,nmi_at>>8,0x00,0xC0,0xF0,0xC0])
    open(path,'wb').write(bytes([0x4E,0x45,0x53,0x1A,1,1,0,0])+bytes(8)+prg+bytes(0x2000))
from playwright.sync_api import sync_playwright
page_path = sys.argv[1]; takeovers = int(sys.argv[2]) if len(sys.argv)>2 else 8
rom = os.path.join(tempfile.gettempdir(), 'jane_toy_handback.nes'); toy_rom(rom)
PROBE = """(()=>{ const want={}; const ap=askPlan;
  askPlan=function(o){ if(o.forT!=null) want[o.forT]=nes.frames+(o.forT-jane.t); return ap(o); };
  const of=oneFrame; window.__H={ok:0,stale:0,gaps:[]};
  oneFrame=function(){ const f0=PAT.fore||0, nx=PAT.next, fr=nes.frames; of(); if((PAT.fore||0)>f0&&nx){ const w=want[nx.forT];
      if(w===fr) __H.ok++; else { __H.stale++; __H.gaps.push(fr-w); } } };
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1400, 'height': 860}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + page_path); pg.set_input_files('.romin >> nth=0', rom)
    pg.wait_for_function('window.__jane.nes', timeout=20000); pg.click('#run'); pg.wait_for_function('__jane.NAV.on', timeout=20000); pg.evaluate('__jane.navStop()')   # v3.0: starting now waits for the memory pool, so wait for it before switching her off   # v2.3: RUN starts the explorer; this test is about reward-Jane's planner
    pg.evaluate("__jane.jane.goals={gain:[0x21],theirs:[0x20],mine:[]}; __jane.setMode('worker'); __jane.setDriver('jane');")
    pg.evaluate(PROBE)
    pg.wait_for_timeout(8000)
    for i in range(takeovers):
        pg.wait_for_function('waiting===true', timeout=10000)   # a plan is in flight
        pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(700); pg.keyboard.up('ArrowLeft')
        pg.wait_for_timeout(4200)                                # the 3 s human window, then Jane again
    pg.wait_for_timeout(3000)
    r = pg.evaluate("({H:__H, fore:PAT.fore||0, miss:PAT.miss||0, stale:PAT.stale||0, handback:PAT.handback||0, frames:nes.frames, workers:!!(worker&&worker.alive), every:jane.every, widen:PAT.widen||0, lateRate:PAT.lateRate||0, late:(PAT.late||[]).join("")})")
    r['errors'] = errs[:3]; b.close()
print(json.dumps(r))
ok = r['H']['stale']==0 and r['H']['ok']>0 and r['every']<=32 and not r['errors']
print(('  LIT  ' if ok else '  DEAD ')+f"{takeovers} takeovers: {r['H']['ok']} plans on their frame, {r['H']['stale']} stale plans used, window {r['every']}")
sys.exit(0 if ok else 1)
