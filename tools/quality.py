"""품질 검사. 완성된 장면의 부품을 모두 살펴 떠 있음, 묻힘, 속 빔, 원점에 쌓임, 풀이 뚫음, 도로 턱·끊김을 좌표와 코드 줄로 알려 준다.
python tools/quality.py            검사하고 기준보다 늘어난 것이 있으면 실패(종료 코드 1). 전체 목록은 shots/quality.txt
python tools/quality.py --update   지금 상태를 새 기준으로 저장(문제를 고친 뒤, 또는 늘어난 것이 의도한 것일 때)
python tools/quality.py --shots 24 문제 지점과 주요 소품을 근접 촬영해 shots/quality_*.jpg 로 모은다(모양은 눈으로 판단)
python tools/quality.py --hook     커밋 전 자동 실행용. 장면과 무관한 커밋이면 바로 통과
기준(tools/quality_baseline.json)은 '종류|파일'별 개수다. 이미 있는 문제는 통과시키되 하나라도 늘면 막는다."""
import sys,os,json,time,socket,urllib.request,subprocess,tempfile,collections,shutil
sys.stdout.reconfigure(encoding='utf8'); ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); BASE='tools/quality_baseline.json'; A=sys.argv[1:]
if '--hook' in A:
    f=subprocess.run(['git','-c','core.quotepath=off','diff','--cached','--name-only'],capture_output=True,text=True,encoding='utf8').stdout.split('\n')
    if not any(x.startswith(('src/','public/region/','tools/quality','index.html','package')) for x in f): sys.exit(0)
    print('커밋 전 품질 검사 중 (1분 안팎)...',flush=True)
from playwright.sync_api import sync_playwright
class Kept:  # 이미 떠 있던 서버는 끄지 않는다
    def kill(self): pass
def server():
    try:  # 이 프로젝트의 개발 서버가 떠 있으면 그대로 쓴다. 디스크의 코드와 같은 것을 주는지 확인한다
        got=urllib.request.urlopen('http://localhost:5199/src/core/audit.js?raw',timeout=3).read().decode('utf8')
        if '품질 검사(개발용)' in got: return Kept(),5199
    except Exception: pass
    port=5199
    p=subprocess.Popen([shutil.which('node'),'node_modules/vite/bin/vite.js','--port',str(port)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(100):
        try: socket.create_connection(('localhost',port),.3).close(); return p,port
        except OSError: time.sleep(.1)
    p.kill(); raise SystemExit('개발 서버를 띄우지 못했습니다')
def page(pw,size=(960,640)):
    b=pw.chromium.launch(channel='chromium',headless=True,args=['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':size[0],'height':size[1]}); g.set_default_timeout(120000); g.errs=[]
    g.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()}"); g.on('pageerror',lambda e:g.errs.append(str(e)[:300])); return b,g
key=lambda i:i['kind']+'|'+i['src'].split(' < ')[0].rsplit(':',1)[0]
def report(R):
    G=collections.defaultdict(list)
    for i in R['issues']: G[i['kind'],i['src'].split(' < ')[0]].append(i)
    L=['품질 검사: 부품 %d개, 문제 %d건'%(R['parts'],len(R['issues']))]+['  %s %d'%k for k in collections.Counter(i['kind'] for i in R['issues']).most_common()]+['']
    for (k,s),v in sorted(G.items(),key=lambda q:(q[0][0],-len(q[1]))):
        L.append('[%s] src/%s  %d건'%(k,s,len(v)))
        for i in sorted(v,key=lambda i:-max(i.get('size',[0])))[:6]: L.append('    (%.1f, %.1f, %.1f) %s %s  %s'%(*i['at'],i['mat'],' '.join('%s=%s'%(a,i[a]) for a in ('size','gap','depth','r','step','spots') if a in i),' < '.join(i['src'].split(' < ')[1:])))
    os.makedirs('shots',exist_ok=True); open('shots/quality.txt','w',encoding='utf8').write('\n'.join(L)); json.dump(R,open('shots/quality.json','w',encoding='utf8'),ensure_ascii=False); return L
def check():
    t=time.time(); sv,port=server(); 
    try:
        with sync_playwright() as pw:
            b,g=page(pw); g.goto(f'http://localhost:{port}/?shot=1&audit'); g.wait_for_function('window.__ready'); t1=time.time()
            if g.errs or not g.evaluate('!!window.__app?.audit'): print('장면을 만들다 오류:',g.errs or g.evaluate('window.__fail')); return 1
            R=g.evaluate('()=>__app.audit.run(__app.region,__app.scene)'); T=g.evaluate('()=>__app.audit.selftest(__app.Builder,__app.region)'); b.close()
    finally: sv.kill()
    L=report(R); print('\n'.join(L[:9])); print('시간: 장면 %.0f초, 검사 %.0f초 %s'%(t1-t,R['ms']/1000,R['lap'] if '-v' in A else ''))
    bad=[x for x in T if not x['ok']]; print('검사기 점검: %d개 중 %d개 정상'%(len(T),len(T)-len(bad)))
    for x in bad: print('  이상:',x)
    if bad: return 1
    now=collections.Counter(map(key,R['issues']))
    if '--update' in A or not os.path.exists(BASE): json.dump(dict(sorted(now.items())),open(BASE,'w',encoding='utf8',newline='\n'),ensure_ascii=False,indent=1); print('기준 저장:',BASE); return 0
    old=json.load(open(BASE,encoding='utf8')); up={k:(old.get(k,0),n) for k,n in now.items() if n>old.get(k,0)}; dn=sum(max(0,n-now.get(k,0)) for k,n in old.items())
    if dn: print('기준보다 %d건 줄었습니다. python tools/quality.py --update 로 기준을 낮추세요'%dn)
    if not up: print('통과: 새로 생긴 문제가 없습니다'); return 0
    print('실패: 늘어난 문제가 있습니다. 자세한 위치는 shots/quality.txt')
    for k,(a,n) in sorted(up.items()): print('  %s  %d → %d'%(k,a,n))
    print('의도한 것이면 --update 로 기준을 바꾸고 이유를 커밋 메시지에 적으세요'); return 1
# 모양을 눈으로 봐야 하는 곳: 이름 → [바라볼 점 x,y,z, 거리]
SPOTS={'주유기':[17.4,1.1,180.5,3],'역 사무실 의자':[336.5,1.3,-8.1,2.2],'경운기':[-128.8,.1,477.5,4.5],'요금소 차단기':[-383.9,2,657.5,5],'요금소 울타리':[-374.5,1.6,668.5,4],'나들목 갈림':[-380,.6,700,9],'고속도로 합류':[-110,7,736,9],'고속도로 드럼':[-32.4,7.4,753.3,3],'제방길 만남':[1,2.7,227,9],'읍내 교차로':[0,7,0,7],'버드나무':[-14,3,366,13]}
def shots(n):
    from PIL import Image,ImageDraw,ImageFont
    if not os.path.exists('shots/quality.json'): print('먼저 python tools/quality.py 를 돌리세요'); return 1
    I=json.load(open('shots/quality.json',encoding='utf8'))['issues']; G=collections.defaultdict(list)
    for i in I:
        if i['kind'] in('떠 있음','속 빔','묻힘'): G[i['src'].split(' < ')[0]].append(i)
    pick=sorted(((max(v,key=lambda i:max(i.get('size',[0]))),len(v)) for v in G.values()),key=lambda q:-q[1])[:n]
    J=[('소품',k,v) for k,v in SPOTS.items() if v]+[('문제','%s %s (%d건)'%(i['kind'],i['src'].split(' < ')[0].split('/')[1],c),[*i['at'],max(1.6,1.5*max(i.get('size',[.5])))]) for i,c in pick]
    font=ImageFont.truetype('malgun.ttf',20); sv,port=server(); out=collections.defaultdict(list)
    try:
        with sync_playwright() as pw:
            b,g=page(pw,(640,440)); g.goto(f'http://localhost:{port}/?shot=1'); g.wait_for_function('window.__ready')
            for grp,name,(x,y,z,d) in J:
                for a in (.7,3.6):
                    g.evaluate('''([x,y,z,d,a])=>{const R=__app.region,cx=x+Math.sin(a)*d*.9,cz=z+Math.cos(a)*d*.9,cy=Math.max(y+d*.35,Math.min(R.ground(cx,cz,y+1),y+d)+.4);return __view(cx,cy,cz,Math.atan2(cx-x,cz-z)*180/Math.PI,Math.atan2(y-cy,Math.hypot(cx-x,cz-z))*180/Math.PI,10,55)}''',[x,y,z,d,a])
                    f=tempfile.mktemp('.jpg'); g.screenshot(path=f,type='jpeg',quality=85); im=Image.open(f).convert('RGB'); im.load(); os.remove(f); ImageDraw.Draw(im).text((8,6),'%s  (%.0f, %.0f, %.0f)'%(name,x,y,z),font=font,fill='white',stroke_width=3,stroke_fill='black'); out[grp].append(im)
            b.close()
    finally: sv.kill()
    for grp,L in out.items():
        W=Image.new('RGB',(640*4,440*((len(L)+3)//4)))
        for i,im in enumerate(L): W.paste(im,(i%4*640,i//4*440))
        p='shots/quality_%s.jpg'%grp; W.save(p,quality=85); print(p,len(L)//2,'곳')
    return 0
sys.exit(shots(int((A[A.index('--shots')+1:]+['24'])[0])) if '--shots' in A else check())
