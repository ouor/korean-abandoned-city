"""품질 검사가 가리킨 자리를 바깥쪽 눈높이에서 찍는다.
python tools/quality_shots.py <종류> <출력 폴더> [나눔 번호/나눔 수]   예) python tools/quality_shots.py "뜬 가장자리" shots/edge 0/3"""
import sys,os,json
from playwright.sync_api import sync_playwright
kind,out=sys.argv[1:3]; k,n=map(int,(sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')); os.makedirs(out,exist_ok=True)
L=[(i,q) for i,q in enumerate(q for q in json.load(open('shots/quality.json',encoding='utf8'))['issues'] if q['kind']==kind) if i%n==k]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chromium',headless=True,args=['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':960,'height':600}); g.set_default_timeout(100000)
    g.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()}")  # 사용자의 마우스를 가두지 않는다
    g.goto('http://localhost:5199/?shot=1'); g.wait_for_function('window.__ready||window.__fail',polling=200)
    for i,q in L:
        c=g.evaluate('''([[x,y,z],o])=>{const R=__app.region,l=Math.hypot(...o)||1,a=o[0]/l,b=o[1]/l;const ex=x+a*3.2-b*1.2,ez=z+b*3.2+a*1.2,ey=Math.max(R.height(ex,ez),y-2.2)+1.5;return [ex,ey,ez,Math.atan2(ex-x,ez-z)*180/Math.PI,Math.atan2(y-ey,Math.hypot(x-ex,z-ez))*180/Math.PI]}''',[q['at'],q.get('out') or [0,1]])
        g.evaluate('c=>__view(...c,8,62)',c); g.screenshot(path=f'{out}/{i:03}.jpg',type='jpeg',quality=85)
    b.close()
