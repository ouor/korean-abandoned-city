"""지연 로딩 시간. 첫 방문처럼 빈 캐시로 열어 시작 단추까지의 시간과, 단추를 바로 누른 뒤의 끊김을 잰다.
python tools/stream_time.py [port] [single] [far] [again] [wait]   single: 한 번에 만드는 방식과 비교, far: 시작하자마자 지도에서 먼 곳으로 간다,
   again: 캐시를 남긴다(두 번째부터 다시 온 사람과 같다), wait: 단추가 뜬 뒤 8초 있다 누른다"""
import sys,time,tempfile,shutil,json
from playwright.sync_api import sync_playwright
a=sys.argv[1:]; port=next((x for x in a if x.isdigit()),'5199'); d=tempfile.gettempdir()+'/kac-st-again' if 'again' in a else tempfile.mkdtemp(prefix='kac-st-'); err=[]
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(d,channel='chromium',headless=True,viewport={'width':1280,'height':720},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info']); g=b.pages[0]; g.set_default_timeout(120000)
    g.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};window.__f=[];(()=>{let l=0;const f=()=>{const n=performance.now();if(l)__f.push([Math.round(n),Math.round(n-l)]);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})()")
    g.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' or '스레드' in m.text else None); g.on('pageerror',lambda e:err.append('PE '+str(e)[:200])); t=time.time()
    g.goto(f'http://localhost:{port}/'+('?single' if 'single' in a else '')); g.wait_for_selector('#go:not([hidden])'); print('시작 단추까지 %.1f초'%(time.time()-t)); t0=g.evaluate('performance.now()'); left=g.evaluate("[...(__app.stream?.left??[])]"); print('그때 남은 지역',left)
    if 'wait' in a: g.wait_for_timeout(8000)
    if 'far' not in a: g.evaluate("(()=>{const P=__app.player,t0=performance.now();window.__mv=setInterval(()=>{const t=(performance.now()-t0)/1000;P.keys={[t%4<2?'KeyW':'KeyS']:true};P.look(Math.sin(t*2)*.02,0)},30)})()")
    g.evaluate("document.querySelector('#go').click()")
    if 'far' not in a:
        g.wait_for_timeout(8000); t2=g.evaluate('performance.now()'); M=[f[1] for f in g.evaluate('__f') if t0+250<f[0]<t2]; print('움직이는 8초: 프레임',len(M),'50ms 넘음',sum(x>50 for x in M),'가장 긴 것',sorted(M)[-4:],'남은 지역',g.evaluate('[...(__app.stream?.left??[])].length')); g.evaluate('clearInterval(__mv);__app.player.keys={}')
    if 'far' in a: g.wait_for_timeout(300); t1=time.time(); g.evaluate("__app.map.go('lookout')"); g.wait_for_function("document.querySelector('#fade').className===''&&__app.player.pos.x>150"); print('전망대로 이동 %.1f초'%(time.time()-t1))
    g.evaluate('__app.all'); print('모두 설치 %.1f초 뒤'%((g.evaluate('performance.now()')-t0)/1000)); g.wait_for_timeout(4000)
    F=[f for f in g.evaluate('__f') if f[0]>t0+250]; ms=sorted(f[1] for f in F); print('프레임',len(F),'50ms 넘음',sum(x>50 for x in ms),'100ms 넘음',sum(x>100 for x in ms),'가장 긴 것',ms[-5:]); print('끊긴 때(초, ms)',[(round((x-t0)/1000,1),y) for x,y in F if y>50][:12])
    for l in g.evaluate('__app.stream?.log??[]'): print(' ',l)
    print('메모리',g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),'MB 오류',err[:5]); b.close()
if 'again' not in a: shutil.rmtree(d,ignore_errors=True)
