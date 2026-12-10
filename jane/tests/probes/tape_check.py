import sys, json
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes')
    r=pg.evaluate("""(()=>{ playTape(); running=false; const n=()=>__jane.nes; for(let i=0;i<17429;i++) oneFrame();
      let x=2166136261; for(const v of n().ram){ x^=v; x=Math.imul(x,16777619);} return {f:TP.f,hash:(x>>>0).toString(16),joe:n().ram[0x398],driver}; })()""")
    pg.screenshot(path='/tmp/tape_end.png'); print(json.dumps({**r,'errors':errs[:3]}))
