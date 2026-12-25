"""플레이어 충돌체로 도달 가능 구역 확인: 시작점에서 격자 채우기(반경 .27)"""
import tempfile
from playwright.sync_api import sync_playwright
JS='''()=>{const p=__app.player,B=p.boxes.filter(b=>b.max.y>.47),S=.15,R=.27,X0=-60,Z0=-108,W=800,H=1020;
const blk=new Uint8Array(W*H);for(const b of B){for(let i=Math.max(0,Math.floor((b.min.x-R-X0)/S));i<=Math.min(W-1,Math.ceil((b.max.x+R-X0)/S));i++)for(let j=Math.max(0,Math.floor((b.min.z-R-Z0)/S));j<=Math.min(H-1,Math.ceil((b.max.z+R-Z0)/S));j++){const x=X0+i*S,z=Z0+j*S,dx=x-Math.max(b.min.x,Math.min(x,b.max.x)),dz=z-Math.max(b.min.z,Math.min(z,b.max.z));if(dx*dx+dz*dz<R*R)blk[j*W+i]=1}}
const id=(x,z)=>Math.round((z-Z0)/S)*W+Math.round((x-X0)/S),seen=new Uint8Array(W*H),q=[id(1.1,31)];seen[q[0]]=1;while(q.length){const k=q.pop(),i=k%W;for(const n of [i>0?k-1:-1,i<W-1?k+1:-1,k-W,k+W])if(n>=0&&n<W*H&&!seen[n]&&!blk[n]){seen[n]=1;q.push(n)}}
const T={west_alley:[-13,-36.1],lane_n:[-21,-20],lane_mid:[-21,-50],lane_s:[-21,-90],east_alley:[14,-56],walkW:[-5,-20],walkE:[5,-45],crossW:[-40,0],crossE:[40,0],south:[0,-95]};
const near=([x,z])=>{for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++)if(seen[id(x+a*S,z+b*S)])return 1;return 0};const o={boxes:B.length};for(const k in T)o[k]=near(T[k]);
o.indoor={};const I={};for(let k=0;k<W*H;k++)if(seen[k]){const x=X0+(k%W)*S,z=Z0+(k/W|0)*S;if(__app.ctx.indoor?.({x,y:.2,z})){const c=(x<0?'W':'E')+Math.round(z/10)*10;I[c]=(I[c]||0)+1}}o.indoor=I;return JSON.stringify(o)}'''
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(tempfile.gettempdir()+'/kac-walk-vulkan',channel='chromium',headless=True,viewport={'width':640,'height':360},args=['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist'])
    pg=b.new_page(); pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()};"); pg.goto('http://localhost:5199/'); pg.wait_for_selector('#go:not([hidden])',timeout=26000); pg.evaluate('__app.all'); print(pg.evaluate(JS)); b.close()
