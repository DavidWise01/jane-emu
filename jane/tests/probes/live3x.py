import sys, json, time
from playwright.sync_api import sync_playwright
page, rom, secs, safe = sys.argv[1], sys.argv[2], float(sys.argv[3]), (sys.argv[4] if len(sys.argv)>4 else '')
RING="[20,60,128,200,236].every(x=>__jane.realF[205*256+x]===0x11)"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()')
    if safe: pg.evaluate(f"localStorage.setItem('jane-safe',{json.dumps(safe)})")
    pg.reload(); pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.evaluate('CE.on=false; setSpeed(3)')
    try: pg.click('#run',timeout=2000)
    except: pass
    t=time.time(); got=None; fps=[]; f0=None
    while time.time()-t<secs:
        r=pg.evaluate(f"{RING}&&__jane.nes.ram[0x4b0]===0")
        if r and got is None: got=time.time()-t; f0=pg.evaluate('__jane.nes.frames'); t0=time.time()
        pg.wait_for_timeout(1000)
    P=pg.evaluate("({log:__jane.PAT.startLog,planLog:__jane.PAT.planLog||[],split:__jane.PAT.split||0,every:__jane.jane&&__jane.jane.every,miss:__jane.PAT.miss||0,fore:__jane.PAT.fore||0,late:__jane.PAT.lateRate,widen:__jane.PAT.widen,doorMain:__jane.PAT.doorMain||0,eng2:__jane.PAT.engine2,f:__jane.nes.frames,joe:__jane.nes.ram[0x398]})")
    L=sorted(P['planLog']); med=L[len(L)//2] if L else None; p90=L[int(len(L)*.9)] if L else None
    fps_fight = (P['f']-f0)/(time.time()-t0) if f0 else None
    print(json.dumps({'safe':safe,'real_fight_s':got and round(got),'first_start_f':P['log'][0]['f'] if P['log'] else None,'starts':[(e['f'],e['why'],e['ringTestOnly']) for e in P['log']],'plan_med':med,'plan_p90':p90,'plans':len(L),'split':P['split'],'every':P['every'],'miss':P['miss'],'fore':P['fore'],'late':P['late'],'widen':P['widen'],'doorMain':P['doorMain'],'eng2':P['eng2'],'fps_after_fight':fps_fight and round(fps_fight,1),'errors':errs[:3]}))
