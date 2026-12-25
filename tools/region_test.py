"""광역 점검. python tools/region_test.py walk [port]  : 실제 플레이어 이동 코드로 도로를 따라 끝까지 걸을 수 있는지(렌더 없이 빠르게)
            python tools/region_test.py fps <angle> [port] : 이동 지점별 1080p 프레임 속도, 소리 크기, 오류"""
import sys,tempfile,time,json
from playwright.sync_api import sync_playwright
mode=sys.argv[1]; ang=sys.argv[2] if mode=='fps' else 'vulkan'; port=(sys.argv[3:] if mode=='fps' else sys.argv[2:]) or ['5199']; err=[]
WALK='''()=>{const P=__app.player,R=__app.region,out={};const act=P.active;Object.defineProperty(P,'active',{value:true,writable:true,configurable:true});
const line=(n,a,b,k=6)=>{const o=[],L=R.roads[n].len;a=a<0?L+a+1:a;b=b<0?L+b+1:b;const m=Math.ceil(Math.abs(b-a)/k);for(let i=0;i<=m;i++){const p=R.along(n,a+(b-a)*i/m);o.push([p.x,p.z])}return o};
const near=(n,x,z)=>{let b=1e9,s=0;for(let q=0;q<R.roads[n].len;q+=2){const p=R.along(n,q),d=Math.hypot(p.x-x,p.z-z);if(d<b){b=d;s=q}}return s};
const go=(name,pts,y0)=>{const p=P.pos;p.set(pts[0][0],0,pts[0][1]);P.y=R.ground(pts[0][0],pts[0][1],y0??1e9);P.vel.set(0,0,0);let t=0,maxY=P.y;for(let i=1;i<pts.length;i++){const[x,z]=pts[i];let lt=0,best=1e9,since=0,side=0;while(1){const d=Math.hypot(x-p.x,z-p.z);if(d<1.8)break;if(d<best-.3){best=d;since=0;side=0}else since+=1/30;if(since>1.2&&!side)side=1;const ph=Math.floor(since/2.2)%2;P.keys=since>1.2?{KeyW:since%1.1<.45,[ph?'KeyA':'KeyD']:true}:{KeyW:true,ShiftLeft:true};P.yaw=Math.atan2(-(x-p.x),-(z-p.z));P.update(1/30);t+=1/30;lt+=1/30;maxY=Math.max(maxY,P.y);if(lt>40){P.keys={};out[name]={ok:0,at:[+p.x.toFixed(1),+P.y.toFixed(1),+p.z.toFixed(1)],to:[+x.toFixed(1),+z.toFixed(1)],leg:i+'/'+pts.length};return}}}P.keys={};out[name]={ok:1,sec:Math.round(t),y:+P.y.toFixed(1),maxY:+maxY.toFixed(1)}};
/* 버려진 차가 많은 길: 차로별로 실제 이동 코드로 걸어 닿을 수 있는 자리를 이어 간다(길이 하나라도 있으면 통과) */
const lanes=(name,pts,off,y0)=>{const p=P.pos;let cur=[];const st=()=>({x:p.x,z:p.z,y:P.y}),set=(s)=>{p.set(s.x,0,s.z);P.y=s.y;P.vel.set(0,0,0)};for(const o of off){const x=pts[0][0],z=pts[0][1]+o;cur.push({x,z,y:R.ground(x,z,y0)})}let mn=9;for(let i=1;i<pts.length;i++){const nx=[];for(const o of off){const x=pts[i][0],z=pts[i][1]+o;for(const s of [...cur].sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z))){set(s);let ok=0;for(let t=0;t<150;t++){if(Math.hypot(x-p.x,z-p.z)<.8){ok=1;break}P.keys={KeyW:true,ShiftLeft:true};P.yaw=Math.atan2(-(x-p.x),-(z-p.z));P.update(1/30)}if(ok&&P.y>5){nx.push(st());break}}}P.keys={};if(!nx.length){out[name]={ok:0,at:cur.map(s=>[Math.round(s.x),+s.z.toFixed(1)]),leg:i+'/'+pts.length};return}mn=Math.min(mn,nx.length);cur=nx}out[name]={ok:1,'가장 좁은 곳의 열린 차로':mn+'/'+off.length}};
ROUTES;return JSON.stringify(out)}'''
ROUTES="""const S=(n,a,b)=>line(n,near(n,...a),near(n,...b));
go('읍내→해원교→들→고속도로 밑→남쪽',[[1.5,31],[1.5,100],...S('main_s',[0,142],[0,860])]);
go('들→나들목',S('ic',[5,600],[-378,632]));
go('나들목→요금소 옆 틈→통로→남쪽',[...S('ic',[-378,632],[-379,655]),[-373.4,662],[-373.4,668.5],[-373.4,675],...S('ic',[-380,684],[-380,820])]);
for(const r of ['r_wb_on','r_wb_off','r_eb_on','r_eb_off'])go(r+' 걸어서 본선',line(r,R.roads[r].p[0][2]<3?0:-1,R.roads[r].p[0][2]<3?-1:0));
/* 동쪽 끝 x=1080은 공사 차단막이라 그 앞까지 */ lanes('고속도로 서→동',S('exp',[-900,750],[1066,735]).filter((_,i)=>i%2==0),[-9.5,-7,-5,-2.6,2.6,5,7,9.5],9);
go('들→마을',line('village',0,-1));
go('읍내→역',[[60,0],...line('cross_e',0,-1)]);
go('역→철교 건너 들',S('rail',[360,70],[360,470]));
go('읍내→저수지 둑',[[-60,0],...S('cross_w',[-140,0],[-552,-338])]);
go('둑길',R.dam.line.slice(2,-10).map(p=>[p[0],p[1]]));
go('저수지 호반길',S('cross_w',[-552,-338],[-742,-800]));
go('읍내→고갯길',[[0,-90],...S('main_n',[0,-128],[12,-575])]);
go('산길→전망대',line('trail',0,-4));
go('북쪽 제방',line('levee_n',40,-40,10));
go('남쪽 제방',line('levee_s',40,-40,10));"""
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(tempfile.gettempdir()+'/kac-region-'+mode+ang,channel='chromium',headless=True,viewport={'width':1920,'height':1080} if mode=='fps' else {'width':320,'height':180},args=['--use-angle='+ang,'--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(); pg.set_default_timeout(90000); pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};"); pg.on('console',lambda m: err.append(m.text[:200]) if m.type=='error' or '합성음' in m.text else None); pg.on('pageerror',lambda e:err.append('PE '+str(e)[:200])); t=time.time()
    pg.add_init_script("(()=>{const C=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode){const n=this.context.createAnalyser();n.fftSize=16384;window.__an=n;C.call(this,n)}return C.call(this,d,...a)}})()")
    pg.goto(f'http://localhost:{port[0]}/'); pg.wait_for_selector('#go:not([hidden])'); print('load %.1f'%(time.time()-t),flush=True); pg.evaluate('__app.all')
    if mode=='walk':
        for k,v in json.loads(pg.evaluate(WALK.replace('ROUTES;',ROUTES))).items(): print('OK ' if v['ok'] else '막힘',k,{a:c for a,c in v.items() if a!='ok'})
    else:
        pg.click('#go'); pg.wait_for_timeout(2500)
        for s in pg.evaluate("[...document.querySelectorAll('#map button')].map(b=>b.textContent)"):
            i=pg.evaluate("n=>[...document.querySelectorAll('#map button')].find(b=>b.textContent===n).click()",s); pg.wait_for_timeout(3300)
            print(s,pg.evaluate("(()=>{const f=new Float32Array(16384);let r=0,m=0;if(window.__an){__an.getFloatTimeDomainData(f);for(const v of f){r+=v*v;m=Math.max(m,Math.abs(v))}}return JSON.stringify({fps:Math.round(__app.fps),rms:Math.sqrt(r/16384).toFixed(3),peak:m.toFixed(2),surf:__app.player.surface(),y:+__app.player.y.toFixed(1)})})()"),flush=True)
    print('errors',err[:8]); b.close()
