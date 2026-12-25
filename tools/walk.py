"""실제 플레이 경로 테스트: 시작 버튼 → W로 걷기 → 위치·fps·발걸음·오류 확인"""
import sys, time, pathlib
from playwright.sync_api import sync_playwright
angle=sys.argv[1] if len(sys.argv)>1 else 'd3d11'; out=pathlib.Path('shots/walk'); out.mkdir(parents=True,exist_ok=True); T=time.time(); err=[]
with sync_playwright() as p:
    import tempfile
    b=p.chromium.launch_persistent_context(tempfile.gettempdir()+'/kac-walk-'+angle,channel='chromium',headless=True,viewport={'width':1600,'height':900},args=['--use-angle='+angle,'--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(); pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};"); pg.on('console',lambda m: err.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None); pg.on('pageerror',lambda e:err.append('PE '+str(e)[:300])); pg.on('crash',lambda *_:err.append('CRASH'))
    pg.goto(f'http://localhost:{sys.argv[2] if len(sys.argv)>2 else 5199}/'); pg.wait_for_selector('#go:not([hidden])',timeout=40000); print('load %.1f'%(time.time()-T),flush=True); pg.screenshot(path=str(out/'title.jpg'),type='jpeg',quality=88)
    pg.evaluate("window.__steps=[];"); pg.click('#go'); pg.wait_for_timeout(300); pg.evaluate("(()=>{const o=__app.player.onStep;__app.player.onStep=s=>{__steps.push(s.surface);o?.(s)}})()")
    pg.keyboard.down('KeyW')
    for i in range(3): pg.wait_for_timeout(2600); pg.screenshot(path=str(out/f'w{i}.jpg'),type='jpeg',quality=88); print(pg.evaluate("JSON.stringify({p:__app.player.pos.toArray().map(v=>+v.toFixed(2)),fps:+__app.fps.toFixed(0),steps:__steps.length,kinds:[...new Set(__steps)],au:document.querySelector('#start').className,calls:__app.info().calls})"),flush=True)
    print('errors',err); b.close()
