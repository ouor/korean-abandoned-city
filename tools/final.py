"""빌드본 실플레이 점검: 1080p 지점별 fps, 소리 출력 크기, 번개/천둥, 오류. python tools/final.py <angle> <port>"""
import sys,tempfile,time
from playwright.sync_api import sync_playwright
ang,port=sys.argv[1],sys.argv[2]; err=[]
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(tempfile.gettempdir()+'/kac-walk-'+ang,channel='chromium',headless=True,viewport={'width':1920,'height':1080},args=['--use-angle='+ang,'--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(); pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};"); pg.on('console',lambda m: err.append(m.text[:200]) if m.type=='error' else None); pg.on('pageerror',lambda e:err.append('PE '+str(e)[:200])); t=time.time()
    pg.on('response',lambda r: r.status>=400 and err.append(r.url))
    pg.add_init_script("(()=>{const C=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode){const n=this.context.createAnalyser();n.fftSize=8192;window.__an=n;C.call(this,n)}return C.call(this,d,...a)}})()")
    pg.goto(f'http://localhost:{port}/'); pg.wait_for_selector('#go:not([hidden])',timeout=26000); print('load %.1f'%(time.time()-t),flush=True); pg.evaluate('__app.all'); pg.click('#go'); pg.wait_for_timeout(1200)
    for n,x,z,y in [('street',1.1,31,0),('cross',0,8,0),('lane',-21,-20,0),('alley',-13,-36.1,1.57),('shop',-12,-20,0)]:
        pg.evaluate(f"(()=>{{const q=__app.player;q.pos.set({x},0,{z});q.yaw={y}}})()"); pg.wait_for_timeout(2300)
        print(n,pg.evaluate("(()=>{let r=null;if(window.__an){const f=new Float32Array(8192);__an.getFloatTimeDomainData(f);let s=0,m=0;for(const v of f){s+=v*v;m=Math.max(m,Math.abs(v))}r=[Math.sqrt(s/8192).toFixed(4),m.toFixed(3)]}return JSON.stringify({fps:Math.round(__app.fps),rms_peak:r,surf:__app.player.surface(),pos:__app.player.pos.toArray().map(v=>+v.toFixed(1))})})()"),flush=True)
    pg.evaluate("__app.lights.strike(1)"); print('errors',err); b.close()
