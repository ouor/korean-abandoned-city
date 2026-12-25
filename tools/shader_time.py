"""첫 방문(셰이더 캐시 없음)의 로딩 시간과 프로그램별 컴파일 시간. python tools/shader_time.py [angle] [port]"""
import sys,tempfile,time,json,shutil
from playwright.sync_api import sync_playwright
ang=sys.argv[1] if len(sys.argv)>1 else 'd3d11'; port=sys.argv[2] if len(sys.argv)>2 else '5199'; d=tempfile.mkdtemp(prefix='kac-cold-')
HOOK='''Element.prototype.requestPointerLock=function(){return Promise.resolve()};window.__pt=[];(()=>{const G=WebGL2RenderingContext.prototype,L=G.linkProgram,S=G.shaderSource,A=G.attachShader,src=new Map(),nm=new Map();G.shaderSource=function(s,t){src.set(s,t);return S.call(this,s,t)};G.attachShader=function(p,s){const m=/SHADER_NAME (\\S+)/.exec(src.get(s)||'');if(m)nm.set(p,m[1]);else{const t=src.get(s)||'',i=t.lastIndexOf('void main');if(/gl_FragColor|out vec4|out highp|pc_frag/.test(t))nm.set(p,'? '+t.slice(i-60,i+150).replace(/\s+/g,' '))}return A.call(this,p,s)};G.linkProgram=function(p){const t=performance.now();L.call(this,p);if(!window.__par)this.getProgramParameter(p,this.LINK_STATUS);__pt.push([nm.get(p)||'?',performance.now()-t])}})()'''
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(d,channel='chromium',headless=True,viewport={'width':1280,'height':720},args=['--use-angle='+ang,'--enable-gpu','--ignore-gpu-blocklist'])
    pg=b.new_page(); pg.set_default_timeout(100000); pg.add_init_script(('window.__par=1;' if 'par' in sys.argv else '')+HOOK); t=time.time(); pg.goto(f'http://localhost:{port}/'); pg.wait_for_selector('#go:not([hidden])'); print(ang,'첫 로딩 %.1f초'%(time.time()-t)); r=json.loads(pg.evaluate("JSON.stringify(__pt)")); print('프로그램',len(r),'합계 %.1f초'%(sum(x[1] for x in r)/1000)); [print('%7.0fms %s'%(x[1],x[0])) for x in sorted(r,key=lambda x:-x[1])[:22]]; b.close()
shutil.rmtree(d,ignore_errors=True)
