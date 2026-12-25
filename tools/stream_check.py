"""지연 로딩 점검. 별도 스레드에서 만든 세계가 화면 스레드에서 한 번에 만든 세계(?single)와 같은지 비교한다.
python tools/stream_check.py [port]   메시 형상, 충돌체, 걷는 판의 높이, 소리 자리, 낙숫물, 피복 지도, 나무"""
import sys,json,tempfile,threading
from playwright.sync_api import sync_playwright
port=(sys.argv[1:] or ['5199'])[0]; out={}
JS='''()=>{const {scene,ctx,region:R}=__app;for(let i=-4;i<4;i++)for(let j=-4;j<4;j++)ctx.forest.get(i,j);const h=(a,q=1)=>{let x=2166136261;for(let i=0;i<a.length;i++){x=Math.imul(x^Math.round(a[i]*q),16777619)}return x>>>0},M={};
const add=(k,v)=>{let n=k,i=1;while(n in M)n=k+'#'+i++;M[n]=v};
scene.traverse(o=>{const g=o.geometry;if(!g||!o.name||/_np$/.test(o.name))return;if(o.name==='forest'){const a=g.attributes.iA.array,c=g.boundingSphere.center;add('forest@'+Math.round(c.x)+','+Math.round(c.z),[a.length,h(a,100)]);return}if(/terrain|grass/.test(o.name)||o.parent?.name==='terrain'||!g.attributes.position)return;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;
const A=g.attributes;add(o.name+'@'+[b.min.x,b.min.y,b.min.z,b.max.x,b.max.z].map(v=>v.toFixed(2)),['position','normal','uv','color'].map(k=>A[k]&&k!=='instance'?h(A[k].array,k==='uv'||k==='position'?1000:1):0).concat(g.index?h(g.index.array):0))});
const D=[];for(const d of R.decks){const s=[];if(d.own)continue;let bad=0;for(let i=0;i<9;i++)for(let j=0;j<9;j++){const x=(i/8-.5)*d.w*.96,z=(j/8-.5)*d.d*.96;s.push(+(typeof d.y==='function'?d.y(x,z):d.y).toFixed(3))}D.push([d.x.toFixed(2)+','+d.z.toFixed(2)+','+d.w.toFixed(2)+','+d.d.toFixed(2),s])}
return JSON.stringify({M,D,box:ctx.colliders.map(b=>[...b.min,...b.max].map(v=>+v.toFixed(3))).sort((p,q)=>p[0]-q[0]||p[2]-q[2]||p[1]-q[1]||p[3]-q[3]||p[5]-q[5]||p[4]-q[4]),snd:ctx.emitters.map(e=>e.type+[...e.pos].map(v=>v.toFixed(1))).sort(),drip:ctx.drips.map(d=>[...d.a,...d.b].map(v=>v.toFixed(2)).join()).sort(),C1:(()=>{const o=[];for(let i=0;i<R.C1.length;i+=4)o.push(R.C1[i]<<8|R.C1[i+1]);const u=new Uint8Array(o.length*2);o.forEach((v,i)=>{u[i*2]=v>>8;u[i*2+1]=v&255});let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})(),log:__app.stream?.log})}'''
def run(k,q):
    with sync_playwright() as p:
        b=p.chromium.launch_persistent_context(tempfile.mkdtemp(),channel='chromium',headless=True,viewport={'width':320,'height':180},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.pages[0]; g.set_default_timeout(150000); g.add_init_script("Element.prototype.requestPointerLock=function(){return Promise.resolve()}"); e=[]
        g.on('console',lambda m:e.append(m.text[:300]) if m.type in('error','warning') and not any(k in m.text for k in ('GL Driver','WebGLProgram','Permissions-Policy','Canvas2D')) else None); g.on('pageerror',lambda x:e.append('PE '+str(x)[:300]))
        try: g.goto(f'http://localhost:{port}/?shot=1{q}'); g.wait_for_function('window.__ready',polling=200); out[k]=json.loads(g.evaluate(JS)) if not g.evaluate('window.__fail') else {}
        except Exception as x: e.append(str(x)[:300])
        out[k+'e']=e; b.close()
T=[threading.Thread(target=run,args=a) for a in (('one','&audit'),('split',''))]; [t.start() for t in T]; [t.join() for t in T]
print('오류',out['onee'][:6],out['splite'][:6]); a,b=out.get('one'),out.get('split')
if not a or not b: sys.exit('불러오지 못했습니다')
if not b['log']: print('별도 스레드가 쓰이지 않았습니다')
for l in b['log'] or []: print(l)
bad=0 if b['log'] and len(b['log'])==8 else 1
A,B=a['M'],b['M']; miss=[k for k in A if k not in B]; extra=[k for k in B if k not in A]; diff=[k for k in A if k in B and A[k]!=B[k]]; print('메시',len(A),len(B),'빠짐',len(miss),miss[:5],'더함',len(extra),extra[:5],'다름',len(diff),[(k,A[k],B[k]) for k in diff[:4]]); bad+=len(miss)+len(extra)+len(diff)
w=max(max(abs(x-y) for x,y in zip(p,q)) for p,q in zip(a['box'],b['box'])) if len(a['box'])==len(b['box']) else 9; print('충돌체',len(a['box']),len(b['box']),'가장 큰 차 %.3fm'%w); bad+=w>.01
for k,n in (('snd','소리 자리'),('drip','낙숫물')): d=set(a[k])^set(b[k]); print(n,len(a[k]),len(b[k]),'다름',len(d),list(d)[:3]); bad+=len(d)
DA,DB=[{k:v for k,v in x['D']} for x in (a,b)]; w=0; hole=0; tot=0
for k,v in DA.items():
    if k not in DB: print('판 없음',k); bad+=1; continue
    for p,q in zip(v,DB[k]):
        tot+=1
        if (p<-50)!=(q<-50): hole+=1
        elif p>-50: w=max(w,abs(p-q))
print('걷는 판',len(DA),len(DB),'가장 큰 높이 차 %.3fm'%w,'가장자리 판정이 다른 점 %d/%d'%(hole,tot)); bad+=w>.12 or hole>tot*.01
import base64; ca,cb=base64.b64decode(a['C1']),base64.b64decode(b['C1']); d=[i for i in range(0,len(ca)) if abs(ca[i]-cb[i])>2]; print('피복이 다른 칸: 풀',sum(i%2==0 for i in d),'숲',sum(i%2 for i in d),'/',len(ca)//2)
print('통과' if not bad else '실패'); sys.exit(bool(bad))
