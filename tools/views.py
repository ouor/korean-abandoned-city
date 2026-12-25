"""풍경 점검용 고정 시점을 한 번의 로딩으로 모두 찍는다. python tools/views.py <출력폴더> [이름,이름|all] [port]   숲·저수지·역 모듈만 불러 메모리를 아낀다"""
import sys,os,time,tempfile
from playwright.sync_api import sync_playwright
out=sys.argv[1]; only=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2]!='all' else None; port=sys.argv[3] if len(sys.argv)>3 else '5199'; os.makedirs(out,exist_ok=True)
# 이름: (자바스크립트로 구한 [x, 눈높이 y, z, yaw, pitch], 시야각)
A="const R=__app.region,at=(n,s,o)=>{const p=R.along(n,s);return{x:p.x+p.nx*o,z:p.z+p.nz*o,y:p.y}},look=(x,y,z,a,b,c)=>[x,y,z,Math.atan2(-(a-x),-(c-z))*180/Math.PI,Math.atan2(b-y,Math.hypot(a-x,c-z))*180/Math.PI],g=(x,z)=>R.ground(x,z);"
V={'lookout':("[203.4,93.9,-514.2,168,-6]",70),'paddy':("[-128,g(-128,462)+1.65,462,128,0]",60),'lake':("look(-632,26.7,-367,-640,33,-560)",60),'lake2':("(()=>{const p=at('cross_w',R.roads.cross_w.len-330,0);return look(p.x,p.y+1.62,p.z,-880,45,-620)})()",60),'pines':("look(-632,26.7,-367,-700,40,-560)",22),
'slide':("(()=>{const p=at('main_n',838,1),q=at('main_n',864,-5);return look(p.x,p.y+1.7,p.z,q.x,q.y+1.2,q.z)})()",60),'slide2':("(()=>{const p=at('main_n',847,4.6),q=at('main_n',858,-3);return look(p.x,p.y+1.65,p.z,q.x,q.y+.8,q.z)})()",60),
'tunnel':("look(460,6.7,-330,467,8,-352)",60),'pass':("(()=>{const p=at('main_n',520,1.6),q=at('main_n',575,-8);return look(p.x,p.y+1.65,p.z,q.x,q.y+7,q.z)})()",60),'lakeroad':("(()=>{const p=at('cross_w',R.roads.cross_w.len-420,1),q=at('cross_w',R.roads.cross_w.len-370,9);return look(p.x,p.y+1.65,p.z,q.x,q.y+7,q.z)})()",60)}
with sync_playwright() as p:
    b=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),'kac-prof-views'),channel='chromium',headless=True,viewport={'width':1280,'height':720},args=['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']); pg=b.new_page(); pg.set_default_timeout(90000); err=[]
    pg.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()}"); pg.on('pageerror',lambda e:err.append(str(e)[:300])); pg.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
    t=time.time(); pg.goto(f'http://localhost:{port}/?shot=1&only=forest,reservoir,station'); pg.wait_for_function('window.__ready',polling=200); print('load %.1f'%(time.time()-t),flush=True)
    for k,(e,f) in V.items():
        if only and k not in only: continue
        c=pg.evaluate('()=>{'+A+'return '+e+'}'); i=pg.evaluate('([c,f])=>__view(...c,34,f)',[c,f]); pg.screenshot(path=f'{out}/{k}.jpg',type='jpeg',quality=90); print(k,[round(v,1) for v in c],i['tris'],flush=True)
    print('errors',err[:4],flush=True); b.close()
