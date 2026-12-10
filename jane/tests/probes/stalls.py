import sys, json, time
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    pg.add_init_script("window.__long=[]; new PerformanceObserver(l=>{ for(const e of l.getEntries()) window.__long.push([Math.round(e.startTime/1000),Math.round(e.duration)]); }).observe({type:'longtask',buffered:true});")
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes'); pg.click('#run')
    t=time.time(); fps=[]
    while time.time()-t<120:
        pg.wait_for_timeout(5000); fps.append(pg.inner_text('#fps'))
    L=pg.evaluate('window.__long'); big=[x for x in L if x[1]>=500]
    print(json.dumps({'fps_every_5s':fps,'stalls_over_0.5s':len(big),'longest_ms':max([x[1] for x in L] or [0]),'stalls[t_s,ms]':big[:10],'autoDiscovers':pg.evaluate('__jane.PAT.autos||0'),'frames':pg.evaluate('__jane.nes.frames')}))
