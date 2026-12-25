"""스크린샷 도구. 예:
 python tools/shot.py --only ground,buildings --out shots/a "street:0,1.65,20,0,4" "up:0,1.65,-10,60,25"
 카메라 = 이름:x,y,z,yaw,pitch[,fov]   yaw 0 = -z 방향, 90 = -x(서쪽), -90 = +x(동쪽), 180 = +z. pitch + = 위
 --js "코드" 는 준비 직후 실행. 결과: <out>/<이름>.jpg"""
import sys, argparse, pathlib, functools, tempfile, time
print=functools.partial(print,flush=True); T0=time.time()
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser(); ap.add_argument('cams',nargs='+'); ap.add_argument('--only',default=''); ap.add_argument('--out',default='shots'); ap.add_argument('--w',type=int,default=1280); ap.add_argument('--h',type=int,default=720); ap.add_argument('--js',default=''); ap.add_argument('--jsfile',default=''); ap.add_argument('--n',type=int,default=40); ap.add_argument('--port',default='5199'); ap.add_argument('--angle',default='vulkan'); ap.add_argument('--timeout',type=int,default=60); a=ap.parse_args()
out=pathlib.Path(a.out); out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    prof=pathlib.Path(tempfile.gettempdir())/('kac-prof-'+a.angle+'-'+pathlib.Path(a.out).name)  # 셰이더 디스크 캐시 유지
    b=p.chromium.launch_persistent_context(str(prof),channel='chromium',headless=True,viewport={'width':a.w,'height':a.h},args=['--use-angle='+a.angle,'--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false'])
    pg=b.new_page(); pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};"); seen=set()
    def log(m):
        t=m.text[:1500]
        if t.startswith('[t]'): print('%.1f'%(time.time()-T0),t); return
        if m.type in('error','warning') and t not in seen: seen.add(t); print('['+m.type+']',t)
    bad=[]
    pg.on('response',lambda r: bad.append(r.url) if r.status>=500 else None); pg.on('crash',lambda *_: bad.append('CRASH'))
    pg.on('console',log); pg.on('pageerror',lambda e:print('[pageerror]',str(e)[:1500]))
    pg.goto(f'http://localhost:{a.port}/?shot=1'+(f'&only={a.only}' if a.only else ''))
    end=time.time()+a.timeout
    while not pg.evaluate('!!window.__ready'):   # 로드 실패는 즉시 보고하고 끝낸다
        if bad: print('LOAD FAIL',bad); sys.exit(1)
        if time.time()>end: print('TIMEOUT'); sys.exit(1)
        pg.wait_for_timeout(150)
    print('ready %.1fs'%(time.time()-T0))
    f=pg.evaluate('window.__fail||""')
    if f: print('BOOT FAIL',f); sys.exit(1)
    if a.jsfile: a.js=open(a.jsfile,encoding='utf8').read()
    if a.js: print('js:',pg.evaluate(a.js))
    for c in a.cams:
        n,v=c.split(':'); v=[float(x) for x in v.split(',')]; fov=v[5] if len(v)>5 else 74
        i=pg.evaluate(f'__view({v[0]},{v[1]},{v[2]},{v[3]},{v[4]},{a.n},{fov})'); pg.screenshot(path=str(out/f'{n}.jpg'),type='jpeg',quality=90); print(n,i)
    b.close()
