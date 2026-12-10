import sys, json, time
from playwright.sync_api import sync_playwright
page, rom = sys.argv[1:3]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+page); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.set_input_files('.romin >> nth=0',rom); pg.wait_for_function('window.__jane.nes')
    try: pg.click('#run',timeout=2000)
    except: pass
    pg.wait_for_timeout(32000); pg.locator('#tv').screenshot(path='/tmp/phos1.png'); pg.wait_for_timeout(900); pg.locator('#tv').screenshot(path='/tmp/phos2.png')
    pg.screenshot(path='/tmp/phos_page.png'); print(json.dumps({'eye':pg.evaluate("({n:CE.n,top:CE.top,glove:CE.glove,choice:CE.choice})"),'fps':pg.evaluate("document.getElementById('fps').textContent"),'errors':errs[:3]}))
