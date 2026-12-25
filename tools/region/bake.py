"""해원 광역 지형 굽기. 도시계획(plan) → 침식 지형 + 하천·제방·댐·도로 절성토 → public/region/{height.bin,cover.png,cover2.png,region.json}, docs/plan.png
실행: python tools/region/bake.py      좌표: x 동(+), z 남(+), y 위. 4096m 정사각, 2m 격자."""
import json, math, pathlib, numpy as np, torch, torch.nn.functional as F
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import PchipInterpolator
dev='cuda' if torch.cuda.is_available() else 'cpu'; N=2048; S=2.0; O=-2048.0
ROOT=pathlib.Path(__file__).resolve().parents[2]; OUT=ROOT/'public/region'; torch.manual_seed(7)
ax=torch.arange(N,device=dev)*S+O; Z,X=torch.meshgrid(ax,ax,indexing='ij')   # [z,x]
ss=lambda a,b,t:(lambda q:q*q*(3-2*q))(((t-a)/(b-a)).clamp(0,1))
# ───────── 계획 ─────────
W_RIVER=-3.6; W_LAKE=22.0; EXP_Y=7.0
RIVER=[(-2048,430),(-1400,345),(-900,262),(-500,268),(-150,287),(150,290),(450,268),(800,330),(1120,520),(1350,760),(1680,980),(2048,1080)]
TRIB=[(-900,-1050,60),(-840,-850,32),(-790,-740,21),(-720,-560,12),(-660,-400,8.5),(-590,-270,5.5),(-500,-130,2.6),(-440,20,-.8),(-405,130,-2.6),(-385,235,-4.4)]
# 이름: (종류, 반폭, [(x,z,y)...])   종류 old2 옛 국도 · exp 고속도로 · ramp · local 읍내/군도 · farm 콘크리트 농로 · dirt 흙길 · levee 제방길 · trail 산길 · rail 철도
ROADS={
 'main_s':('old2',4.2,[(0,140,0),(0,180,.35),(0,226,3.2),(0,290,3.4),(0,352,3.2),(1,415,-.5),(5,520,-.55),(4,640,-.5),(0,752,-1.0),(-8,840,-.3),(-34,950,1.8),(-92,1080,8),(-150,1200,16),(-190,1330,26)]),
 'main_n':('old2',3.8,[(0,-126,0),(-6,-180,2.6),(-30,-255,8.6),(-70,-335,16.5),(-96,-425,26),(-64,-515,36),(10,-578,45),(72,-650,54),(58,-740,63),(-6,-812,71),(-30,-900,78)]),
 'cross_w':('local',3.4,[(-140,0,0),(-250,-10,.7),(-345,-66,4),(-425,-165,10.5),(-492,-262,18),(-552,-338,25),(-548,-430,26),(-566,-540,26),(-622,-650,26),(-700,-748,27),(-742,-800,29)]),
 'cross_e':('local',3.4,[(140,0,0),(230,0,.3),(306,0,.6)]),
 'ic':('local',3.8,[(5,600,-.5),(-90,601,-.2),(-250,600,0),(-345,606,.3),(-378,632,.6),(-380,668,.8),(-380,752,-.2),(-380,822,.4)]),
 'exp':('exp',11.6,[(-2048,930,40),(-1500,842,16),(-1150,797,EXP_Y),(-600,757,EXP_Y),(0,748,EXP_Y),(600,752,EXP_Y),(1100,735,EXP_Y),(1600,690,EXP_Y),(2048,630,EXP_Y)]),
 'r_wb_on':('ramp',3.2,[(-383,700,.7),(-398,716,1.4),(-450,731,3.6),(-540,739,6.2),(-640,745,7)]),
 'r_wb_off':('ramp',3.2,[(-377,700,.7),(-362,714,1.4),(-310,728,3.6),(-220,734,6.2),(-120,735.5,7)]),
 'r_eb_on':('ramp',3.2,[(-380,822,.4),(-362,826,.9),(-310,802,3.4),(-220,771,6.2),(-120,763,7)]),
 'r_eb_off':('ramp',3.2,[(-380,822,.4),(-398,826,.9),(-450,806,3.4),(-540,780,6.2),(-640,773.5,7)]),
 'levee_n':('levee',2.4,None),'levee_s':('levee',2.4,None),
 'village':('farm',2.4,[(8,480,-.5),(150,481,-.45),(290,482,.1),(357,482,3.75),(372,482,3.75),(440,488,.1),(500,500,-.3),(570,540,.6),(610,590,2.2),(632,640,3.0)]),
 'trail':('trail',1.1,[(12,-580,45.2),(50,-566,51),(92,-590,60),(128,-572,70),(158,-590,79),(186,-560,87),(196,-528,91)]),
 'rail':('rail',2.6,[(368,1500,14),(372,1200,6),(374,1000,1),(372,752,-.6),(368,600,1.8),(364,482,3.9),(362,420,4.6),(361,345,4.8),(360,205,4.6),(360,120,2.2),(360,60,1.2),(360,-60,1.2),(372,-160,1.6),(412,-262,3),(474,-352,5),(540,-470,7)]),
}
BRIDGES=[('main_s',(226,352)),('rail',(205,345))]                     # z 구간: 지형 절성토에서 제외
UNDER={'main_s':(733,764),'ic':(738,768),'rail':(733,768)}             # 고속도로 아래 통로암거
def spline(P,step=3.0,uni=False):
    P=np.array(P,float); xz=P[:,:2]; t=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(xz,axis=0),axis=1)**.5)]); Q=np.vstack([2*xz[0]-xz[1],xz,2*xz[-1]-xz[-2]]); T=np.concatenate([[t[0]-(t[1]-t[0])],t,[t[-1]+(t[-1]-t[-2])]]); out=[];par=[]
    for i in range(1,len(Q)-2):
        u=np.linspace(T[i],T[i+1],60,endpoint=False)[:,None]; g=lambda a,b,A,B:(b-u)/(b-a)*A+(u-a)/(b-a)*B
        A1=g(T[i-1],T[i],Q[i-1],Q[i]);A2=g(T[i],T[i+1],Q[i],Q[i+1]);A3=g(T[i+1],T[i+2],Q[i+1],Q[i+2]); h=lambda a,b,A,B:(b-u)/(b-a)*A+(u-a)/(b-a)*B
        B1=h(T[i-1],T[i+1],A1,A2);B2=h(T[i],T[i+2],A2,A3); out.append(h(T[i],T[i+1],B1,B2)); par+=list(i-1+np.arange(60)/60)
    p=np.vstack(out+[xz[-1:]]); par.append(len(xz)-1.); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); n=max(2,int(round(L[-1]/step))+1); s=np.linspace(0,L[-1],n); q=np.stack([np.interp(s,L,p[:,0]),np.interp(s,L,p[:,1])],1)
    if P.shape[1]>2: kn=np.interp(np.arange(len(xz)),par,L); y=PchipInterpolator(kn,P[:,2])(s); q=np.column_stack([q,y])
    return q
def near(poly,chunk=48):   # 폴리라인까지 거리 d, 부호 있는 좌우 s, 선형보간 y, 호길이 l
    P=torch.tensor(np.asarray(poly),dtype=torch.float32,device=dev); a=P[:-1];b=P[1:]; D=torch.full((N,N),1e9,device=dev);Y=torch.zeros_like(D);Sg=torch.zeros_like(D);Ls=torch.zeros_like(D); seg=(b[:,:2]-a[:,:2]); ln=seg.norm(dim=1); cum=torch.cat([torch.zeros(1,device=dev),ln.cumsum(0)])
    for i in range(len(a)):
        ex,ez=seg[i]; px=X-a[i,0];pz=Z-a[i,1]; t=((px*ex+pz*ez)/(ln[i]**2+1e-6)).clamp(0,1); dx=px-t*ex;dz=pz-t*ez; d=(dx*dx+dz*dz).sqrt(); m=d<D; D=torch.where(m,d,D); y=(a[i,2]+(b[i,2]-a[i,2])*t) if P.shape[1]>2 else d*0; Y=torch.where(m,y,Y); Sg=torch.where(m,torch.sign(ex*pz-ez*px),Sg); Ls=torch.where(m,cum[i]+t*ln[i],Ls)
    return D,Sg,Y,Ls
def noise(freq,seed,octv=1,ridge=False):
    r=torch.zeros((N,N),device=dev);amp=1.;tot=0.
    for o in range(octv):
        n=max(2,int(4096/freq*2**o)+2); g=torch.Generator(device='cpu').manual_seed(seed*101+o); t=torch.rand((1,1,n+3,n+3),generator=g).to(dev); v=F.interpolate(t,size=(int((n+3)*N/(4096/freq*2**o)),)*2,mode='bicubic',align_corners=False)[0,0,:N,:N]; v=v*2-1; v=(1-v.abs()*1.6).clamp(-1,1) if ridge else v; r+=v*amp;tot+=amp;amp*=.5
    return r/tot
# ───────── 거시 지형: 골짜기 바닥까지의 거리로 산세를 세운다 ─────────
def cap(pts):   # (x,z,r[,y]) 반경이 변하는 폴리라인 SDF, 바닥고
    D=torch.full((N,N),1e9,device=dev);Y=torch.zeros_like(D)
    for a,b in zip(pts[:-1],pts[1:]):
        ex,ez=b[0]-a[0],b[1]-a[1]; t=(((X-a[0])*ex+(Z-a[1])*ez)/(ex*ex+ez*ez)).clamp(0,1); d=((X-a[0]-t*ex)**2+(Z-a[1]-t*ez)**2).sqrt()-(a[2]+(b[2]-a[2])*t); m=d<D; D=torch.where(m,d,D); 
        if len(a)>3: Y=torch.where(m,a[3]+(b[3]-a[3])*t,Y)
    return D,Y
warp=noise(500,3,3)*70; dP,_=cap([(-2048,400,120),(-1250,390,190),(-700,430,330),(-200,430,470),(300,430,520),(800,500,430),(1300,760,300),(2048,1000,230)]); dT,_=cap([(-210,10,150),(330,-20,190)])
dV,yV=cap([(-430,60,95,0),(-520,-170,52,4),(-650,-380,82,10),(-725,-560,125,13),(-820,-790,40,24),(-900,-1100,12,70)]); dN,yN=cap([(0,-110,50,0),(-40,-260,40,8),(-96,-425,20,26),(-20,-560,10,44)])
d0=torch.minimum(torch.minimum(dP,dT),torch.minimum(dV,dN*1.0)); 
def blur(a,sig):   # 넓은 가우시안(축소 격자)
    k=max(1,int(sig/S/3)); q=F.avg_pool2d(a[None,None],k,ceil_mode=True); g=torch.exp(-(torch.arange(-9,10,device=dev)**2)/(2*(sig/S/k)**2)); g/=g.sum(); q=F.conv2d(F.pad(q,(9,)*4,mode='replicate'),g[None,None,None]); q=F.conv2d(q,g[None,None,:,None]); return F.interpolate(q,size=(N,N),mode='bicubic',align_corners=False)[0,0]
d0s=blur(d0.clamp(min=-40),70); dm=torch.where(d0<0,d0,torch.lerp(d0,d0s.clamp(min=0),ss(10,150,d0))); d=(dm+warp*ss(20,260,d0)).clamp(min=0)
rid=noise(820,11,3,True); rid2=noise(330,5,2,True); gen=noise(300,21,5)
H=300*(1-torch.exp(-(d/560)**1.45))*(.62+.55*rid)+38*ss(20,160,d)*(.5+.6*rid2)+4*ss(5,90,d)*gen; H=H*(1+.35*ss(700,1600,-Z)*ss(300,900,d))
def crest(H,pts,sl,rnd=14): D,_,Y,_=near(spline(pts,12)); c=Y-((D*D+rnd*rnd).sqrt()-rnd)*sl; k=10.; return torch.logaddexp(H/k,c/k)*k
H=crest(H,[(130,-960,150),(120,-820,118),(150,-690,100),(190,-590,94),(197,-528,91),(205,-490,78)],.50); H=crest(H,[(-250,-900,190),(-270,-640,120),(-300,-430,62),(-290,-300,30)],.42); H=crest(H,[(560,-900,170),(520,-620,110),(500,-450,56),(490,-372,34)],.45)
# ───────── 침식: 하천력 법칙 dh = -K·A^.5·S (다중 흐름 유역면적) + 사면 확산 ─────────
def erode(H,pk,it,K,Dif,Smax):
    L=S*pk; h=F.avg_pool2d(H[None,None],pk)[0,0]; h=h+torch.rand_like(h)*.6; m=(F.avg_pool2d(d0[None,None],pk)[0,0]>4).float(); A=torch.ones_like(h); nb=[(a,b,math.hypot(a,b)*L) for a in(-1,0,1) for b in(-1,0,1) if a or b]; n=h.shape[0]
    edge=torch.zeros_like(h); edge[2:-2,2:-2]=1; m=m*edge; at_=lambda q,a,b:torch.roll(q,(a,b),(0,1))
    for k in range(it):
        s_=torch.stack([((h-at_(h,a,b))/l).clamp(min=0) for a,b,l in nb]); w=s_**1.6; W_=w.sum(0)+1e-9; mx=s_.max(0)[0]
        for _ in range(4): A=1+sum(at_(A*w[i]/W_,-a,-b) for i,(a,b,l) in enumerate(nb))
        low=torch.stack([at_(h,a,b) for a,b,l in nb]).min(0)[0]; e=torch.minimum(K*(A*L*L/1e3).sqrt()*mx,(h-low).clamp(min=0)*.45); lapl=(at_(h,0,1)+at_(h,0,-1)+at_(h,1,0)+at_(h,-1,0)-4*h)
        h=h+m*(-e+Dif*lapl); h=torch.maximum(h,low+.01*0+torch.where(h<low,.02,-1e9)); 
        tal=sum(torch.sign(at_(h,a,b)-h)*((at_(h,a,b)-h).abs()-Smax*l).clamp(min=0) for a,b,l in nb)*.10; h=h+m*tal
    up=lambda a:F.interpolate(a[None,None],size=(N,N),mode='bicubic',align_corners=False)[0,0]; return up(h),up((A*L*L).log10())
import hashlib; CK=ROOT/'shots'/('erode_'+hashlib.md5(H[::16,::16].cpu().numpy().round(1).tobytes()+b'v5').hexdigest()[:10]+'.pt')
if CK.exists(): H,area=torch.load(CK,map_location=dev)
else:
    H,_=erode(H,8,170,.30,.03,.80); H,area=erode(H,4,90,.15,.035,.85); CK.parent.mkdir(exist_ok=True); torch.save((H,area),CK)
H=H+1.6*noise(26,91,3)*ss(20,90,d0); flow=((area-3.7)/1.3).clamp(0,1.5); print('H',H.min().item(),H.max().item())
# ───────── 골짜기 바닥·평야 ─────────
base=(-1.0-.0006*X+.5*noise(420,31,2)*ss(150,400,Z)); base=base*ss(140,330,Z)
q_=[torch.exp(-(v.clamp(min=-30)+30)/22) for v in(torch.minimum(dP,dT),dV,dN)]; floor=(q_[0]*base+q_[1]*(yV+1.0)+q_[2]*yN)/(sum(q_)+1e-12); wf=ss(0,70,d0); 
def smin(a,b,k): return -torch.logaddexp(-a/k,-b/k)*k
H=floor*(1-wf)+torch.maximum(H,floor-1-d0.clamp(min=0)*.75)*wf
H=crest(H,[(690,560,20),(740,610,44),(800,640,36),(850,690,16)],.36,30)
# 하천
riv=spline(RIVER,8); dR,sR,_,lR=near(riv); fade=ss(-1000,-800,X)*(1-ss(960,1120,X)); off=10*torch.sin(lR*.011)+5*torch.sin(lR*.029+1); u=dR*sR-off
bed=-3.4-3.2*(1-(u/27).clamp(-1,1)**2); bench=-1.9+.5*noise(60,41,3)
prof=torch.where(u.abs()<27,bed,torch.where(dR<54,bench*ss(27,34,u.abs())+(-3.4)*(1-ss(27,34,u.abs())),bench+(2.6-bench)*((dR-54)/8).clamp(0,1)))
lev=2.6-(dR-64.6).clamp(min=0)/2.0; H2=torch.where(dR<64.6,prof,torch.maximum(H,lev)); H2nl=torch.where(dR<27,torch.minimum(H,bed),torch.minimum(H,-3.4+(dR-27)*.16+.02*(dR-27)**1.5)); H=H2*fade+H2nl*(1-fade)
# 지류
tr=spline(TRIB,6); dS,_,yS,_=near(tr); inlake=yS>7.9; H=torch.where((dS<40)&(~inlake|(yS>21.5)),torch.minimum(H,yS+(dS-2.6).clamp(min=0)/1.25),H)
# 저수지와 댐(제체 상류 1:2.6, 하류 1:2.2, 마루 6m)
dam=[(-552,-338,25),(-640,-372,25),(-752,-398,25),(-800,-404,25)]; dD,sD,_,_=near(spline(dam,6)); lk,_=cap([(-668,-425,58),(-735,-560,122),(-800,-735,34)]); lkn=lk+9*noise(120,51,3)
H=torch.where(lkn<0,torch.minimum(H,20.5-(-lkn).clamp(0,60)*.17),H); cut=20.5+lkn.clamp(min=0)*.35+lkn.clamp(min=0)**1.6*.06+torch.where(sD>0,0*dD,dD*.9); H=torch.where(lkn>=0,torch.minimum(H,cut),H);
DAMS=1.0; crestY=25-(dD-3).clamp(min=0)/torch.where(sD*DAMS>0,2.6,2.2)
inA=(X>-812)&(X<-540); H=torch.where(dD<60,torch.maximum(H,crestY),H)
m=(lkn>=0)&(X>-1000)&~(inA&(sD<=0)&(dD<60)); H=torch.where(m,torch.maximum(H,22.25+.10*lkn.clamp(max=9)-.55*(lkn-9).clamp(min=0)),H)   # 호안: 물가는 늘 수면보다 높고, 바깥은 비탈로 산자락에 묻힌다
H=crest(H,[(-30,-900,80),(70,-760,82),(110,-660,80),(150,-615,84),(186,-566,89),(198,-520,91.5)],.42,22); H=crest(H,[(12,-585,46),(50,-570,52),(92,-590,61),(128,-576,70),(158,-590,79)],.40,16)
# ───────── 도로·철도 절성토 ─────────
def offset_line(poly,o): p=np.asarray(poly)[:,:2]; t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; return p+np.stack([-t[:,1],t[:,0]],1)*o
RS={}
for k,(kind,hw,pts) in ROADS.items():
    if pts is None: q=offset_line(riv,-64.6 if k=='levee_n' else 64.6); q=q[(q[:,0]>-800)&(q[:,0]<940)]; q=spline(q[::4],3); q=np.column_stack([q,np.full(len(q),2.62)])
    else: q=spline(pts,3)
    RS[k]=dict(kind=kind,hw=hw,p=q)
# 연결로 끝을 본선 안으로 이어 붙인다(끝난 자리에서 뚝 끊기지 않게)
_e=RS['exp']['p']; ez=lambda x:float(np.interp(x,_e[:,0],_e[:,1]))
for k,x in(('r_wb_on',-380.9),('r_wb_off',-379.6)): ROADS[k][2].insert(0,(x,681,.7))   # 갈라지는 자리가 비지 않게 본길 안에서 시작한다
for k,d in(('r_wb_on',-1),('r_wb_off',1),('r_eb_on',1),('r_eb_off',-1)):
    kind,hw,pts=ROADS[k]; x0=pts[-1][0]; s_=1 if pts[-1][1]>ez(x0) else -1; RS[k]['p']=spline(pts+[(x0+d*35,ez(x0+d*35)+s_*11.2,EXP_Y),(x0+d*75,ez(x0+d*75)+s_*7.0,EXP_Y)],3)
# 만나는 길의 높이를 맞춘다: 아래 순위의 길이 위 순위의 노면으로 서서히 이어진다
PRI=['exp','main_s','main_n','cross_w','cross_e','ic','village','levee_n','levee_s','r_wb_on','r_wb_off','r_eb_on','r_eb_off']
def pdist(P,x,z):
    a=P[:-1];b=P[1:];e=b[:,:2]-a[:,:2];t=np.clip(((x-a[:,0])*e[:,0]+(z-a[:,1])*e[:,1])/((e**2).sum(1)+1e-9),0,1);d=np.hypot(x-a[:,0]-t*e[:,0],z-a[:,1]-t*e[:,1]);i=int(d.argmin());return float(d[i]),float(a[i,2]+(b[i,2]-a[i,2])*t[i])
sm01=lambda t:(lambda q:q*q*(3-2*q))(min(1.,max(0.,t)))
def meet(x,z,y,names,lim,grade=.07,fade=0):  # fade: 높이 차가 lim 에 가까우면 서서히 놓아준다(나란히 오르는 연결로가 갑자기 튀지 않게)
    best=None
    for h in names:
        d,yh=pdist(RS[h]['p'],x,z); d-=RS[h]['hw']
        if abs(yh-y)<lim and d<45 and (best is None or d<best[0]): best=(d,yh)
    return y if best is None else y+(best[1]-y)*(1-sm01((best[0]-.5)/max(9.,abs(best[1]-y)/grade*1.5)))*(sm01((lim-abs(best[1]-y))/fade) if fade else 1)
JN=[]
for i,k in enumerate(PRI[1:],1):
    q=RS[k]['p']
    for n in range(len(q)): q[n,2]=meet(q[n,0],q[n,1],q[n,2],PRI[:i],2.0,fade=1.3)
    for h in PRI[:i]:
        if min((abs(a[1]-c[2])+max(0,a[0]-RS[h]['hw'])*9) for c in q for a in[pdist(RS[h]['p'],c[0],c[1])])<.3: JN.append((k,h))
print('만나는 길',JN)
order=['levee_n','levee_s','main_s','main_n','cross_w','cross_e','village','ic','trail','rail','exp','r_wb_on','r_wb_off','r_eb_on','r_eb_off']
roadD=torch.full((N,N),1e9,device=dev); railD=roadD.clone(); trailD=roadD.clone(); levD=roadD.clone(); cornM=torch.zeros_like(H,dtype=torch.bool)
for k in order:
    r=RS[k]; q=r['p']; D,_,Y,_=near(q); keep=torch.ones_like(D,dtype=torch.bool)
    for b,(a,c) in BRIDGES:
        if b==k: keep&=~((Z>a+3)&(Z<c-3))
    if k in UNDER: a,c=UNDER[k]; keep&=~((Z>a-6)&(Z<c+6)); 
    if k=='rail': keep&=~(Z<-354)               # 터널 위는 산을 그대로 둔다
    if k=='exp': keep&=~((X>1210)&(X<1470))     # 하천 고가교
    hw=r['hw']; e=(D-hw-(.9 if r['kind']!='trail' else .3)).clamp(min=0); cut,fil=(1/1.0,1/1.6) if r['kind']!='trail' else (1.2,1.1); g=torch.minimum(torch.maximum(H,Y-.10-e*fil),Y-.10+(e if r['kind'] in('trail','rail') else (e-.6*(1-(e/8).clamp(max=1))).clamp(min=0))*cut); g=torch.where(D<(hw+.2 if r['kind']=='rail' else hw-1.2),Y-.40 if r['kind'] not in('trail',) else torch.where(D<hw+.2,Y-.05,g),torch.where(D<hw+.2,Y-.13 if r['kind']!='trail' else Y-.05,g)); 
    lim={'trail':10,'exp':90,'main_n':50,'cross_w':50,'main_s':60}.get(k,26); H=torch.where(keep&(D<lim),g,H)
    if r['kind']=='rail': railD=torch.minimum(railD,torch.where(keep,D-hw,1e9))
    elif r['kind']=='trail': trailD=torch.minimum(trailD,D)
    elif r['kind']=='levee': levD=torch.minimum(levD,D-hw)
    else: roadD=torch.minimum(roadD,torch.where(keep,D-hw,1e9))
# 모퉁이: 두 길 사이를 둥글게 메운다. 반지름은 roads.js 와 같다
JR=5.
for k,h in JN:
    D1,_,Y1,_=near(RS[k]['p']); D2,_,Y2,_=near(RS[h]['p']); d1=D1-RS[k]['hw'];d2=D2-RS[h]['hw']; u=JR-((JR-d1).clamp(min=0)**2+(JR-d2).clamp(min=0)**2).sqrt(); cornM|=(u<.3)&(torch.minimum(d1,d2)<JR)&(torch.maximum(d1,d2)<JR)&((Y1-Y2).abs()<.7); m=(torch.minimum(d1,d2)>0)&(u<4)&(torch.maximum(d1,d2)<9)&((Y1-Y2).abs()<.7); Y=(Y1*d2+Y2*d1)/(d1+d2+1e-6); e=(u-.9).clamp(min=0); H=torch.where(m,torch.minimum(torch.maximum(H,Y-.10-e/1.6),Y-.10+e),H)
D,_,_,_=near(RS['rail']['p']); H=torch.where((Z<=-353)&(Z>-440)&(D<46),torch.minimum(H,13.5+(-353-Z).clamp(min=0)*.95+(D-7).clamp(min=0)*.8),H)   # 터널 갱구 위 비탈
# 고속도로 아래 통로: 도로면을 지형에서 비운다(암거 벽은 구조물로)
for k in UNDER:
    a,c=UNDER[k]; D,_,Y,_=near(RS[k]['p']); H=torch.where((Z>a-16)&(Z<c+10)&(D<RS[k]['hw']+2.4),torch.minimum(H,Y-.4),H)
# 정지 부지: (x0,x1,z0,z1,y,비탈)
PADS=dict(station=(306,392,-70,64,.60),toll=(-404,-356,632,676,.70),damyard=(-545,-515,-372,-344,25),lookout=(188,204,-538,-520,91.0),pass_=(-52,-12,-905,-868,77.4),resid_w=(-330,-140,-112,215,None),resid_e=(140,300,-112,215,None))
for k,(x0,x1,z0,z1,y) in PADS.items():
    if y is None: continue
    q=torch.maximum(torch.maximum(x0-X,X-x1),torch.maximum(z0-Z,Z-z1)); e=q.clamp(min=0); m=(q<(45 if k=='damyard' else 18))&(railD>.8); H=torch.where(m,torch.minimum(torch.maximum(H,y-.03-e/1.6),y-.03+e/1.0),H)
# 읍내 바탕판(ground.js가 직접 그림)
q=torch.maximum(X.abs()-139,torch.maximum(-125-Z,Z-139)); H=torch.where(q<0,torch.full_like(H,-.6),torch.where(q<14,H*ss(0,14,q)+(.08)*(1-ss(0,14,q)),H)); town=q
for k in('main_s','main_n','cross_w','cross_e'): D,_,Y,_=near(RS[k]['p']); m=(town>=0)&(town<16)&(D<RS[k]['hw']+.2); H=torch.where(m,Y-.4,H)
# ───────── 경지정리: 100×40m 필지 + 농로 ─────────
rng=np.random.default_rng(5); plots=[]; farm=[]; hc=H.cpu().numpy(); rdc=roadD.cpu().numpy(); at=lambda A,x,z:float(A[int(round((z-O)/S)),int(round((x-O)/S))])
def block(x0,x1,z0,z1,pw,pd,name):
    nx=max(1,round((x1-x0)/pw)); nz=max(1,round((z1-z0)/pd)); gx=(x1-x0)/nx; gz=(z1-z0)/nz
    for i in range(nx+1): farm.append((x0+i*gx,z0,x0+i*gx,z1,'farm' if i%2==0 else 'dirt'))
    for j in range(0,nz+1,2): farm.append((x0,z0+j*gz,x1,z0+j*gz,'farm' if j%4==0 else 'dirt'))
    for i in range(nx):
        for j in range(nz):
            a=[x0+i*gx+2.4,x0+(i+1)*gx-2.4,z0+j*gz+(2.2 if j%2==0 else .5),z0+(j+1)*gz-(2.2 if j%2 else .5)]; cx=(a[0]+a[1])/2;cz=(a[2]+a[3])/2
            if min(at(rdc,x,z) for x in np.linspace(a[0],a[1],9) for z in np.linspace(a[2],a[3],5))<2.5: continue
            plots.append(dict(x0=a[0],x1=a[1],z0=a[2],z1=a[3],y=round(-1.35-.0006*cx+(cz-560)*.0004,2),type=str(rng.choice(['reed','silver','flood','weed','reed','weed','silver'])),block=name))
block(-690,-16,378,586,112,41.6,'서들'); block(22,342,378,464,107,43,'동들'); block(22,342,500,716,107,43.2,'동들'); block(-300,-24,622,706,92,42,'IC앞'); block(396,560,520,700,82,45,'마을앞'); block(-560,-420,622,706,70,42,'IC서'); block(40,340,800,960,100,40,'남들'); block(-250,-60,850,930,95,40,'남들')
block(-1010,-700,404,582,103,44,'윗들'); block(396,690,378,468,98,45,'강변들')
for p in plots:
    if p['block']=='마을앞': p['type']=str(rng.choice(['field','house','field','weed','house']))
    if p['block']=='동들' and p['z0']>640 and rng.random()<.5: p['type']='field'
plotT=torch.zeros((N,N),device=dev); T_ID=dict(reed=1,silver=2,flood=3,weed=4,field=5,house=6)
for p in plots:
    m=(X>p['x0'])&(X<p['x1'])&(Z>p['z0'])&(Z<p['z1']); H=torch.where(m,torch.full_like(H,p['y']),H); plotT=torch.where(m,torch.full_like(H,T_ID[p['type']]),plotT)
blockM=torch.zeros_like(H,dtype=torch.bool); farmD=torch.full((N,N),1e9,device=dev); FR=[]
for x0,z0,x1,z1,kd in farm:
    y=round(-1.35-.0006*(x0+x1)/2+((z0+z1)/2-560)*.0004+.62,2); L=math.hypot(x1-x0,z1-z0); dx,dz=(x1-x0)/L,(z1-z0)/L; t=((X-x0)*dx+(Z-z0)*dz).clamp(0,L); D=((X-x0-t*dx)**2+(Z-z0-t*dz)**2).sqrt(); m=(D<2.6)&(plotT==0)&(roadD>1.0)&(railD>1.0)&(dR>74); H=torch.where(m,y-.10-(D-1.5).clamp(min=0)*.35,H); farmD=torch.where(m,torch.minimum(farmD,D),farmD); f=dict(kind=kd,a=[x0,z0],b=[x1,z1],y=y); n=max(2,int(L/3)+1); q=np.array([[x0+dx*s,z0+dz*s,y] for s in np.linspace(0,L,n)]); FR.append(f)
    # 실제로 닿는 자리만 기준으로 삼아, 거기서부터 멀어지며 제 높이로 돌아온다
    st_=L/(n-1); dv=np.zeros(n)
    for i in range(n):
        for h in PRI[1:]:
            d,yh=pdist(RS[h]['p'],q[i,0],q[i,1]); dy=yh-y
            if d-RS[h]['hw']>1.6 or abs(dy)>1.7: continue
            for j in range(n):
                w=dy*(1-sm01((abs(i-j)*st_-.5)/max(9.,abs(dy)/.09*1.5)))
                if abs(w)>abs(dv[j]): dv[j]=w
    q[:,2]+=dv
    if np.abs(q[:,2]-y).max()>.015:
        f['p']=[[round(float(v),2) for v in c] for c in q]; ch=np.abs(q[:,2]-y)>.01; ch=ch|np.roll(ch,1)|np.roll(ch,-1); ix=np.flatnonzero(ch)
        for g_ in np.split(ix,np.flatnonzero(np.diff(ix)>1)+1):
            if len(g_)<2: continue
            D,_,Y,_=near(q[g_]); m=(D<6)&(plotT==0)&(roadD>.9)&(railD>1.0)&(dR>74); H=torch.where(m,torch.maximum(torch.where(D<1.6,-99.,H),Y-.10-(D-1.5).clamp(min=0)*.6),H)
# ───────── 토지피복 ─────────
sm=F.avg_pool2d(H[None,None],5,1,2)[0,0]; gx=(torch.roll(sm,-1,1)-torch.roll(sm,1,1))/4;gz=(torch.roll(sm,-1,0)-torch.roll(sm,1,0))/4; slope=(gx*gx+gz*gz).sqrt(); lap=(F.avg_pool2d(H[None,None],31,1,15,count_include_pad=False)[0,0]-H)
nf=noise(90,61,4); hill=ss(.10,.24,F.avg_pool2d(slope[None,None],15,1,7,count_include_pad=False)[0,0]+.10*ss(8,30,H)); forest=hill*ss(-.35,.15,nf+.35)*ss(1.5,8,roadD)*ss(1.0,2.6,trailD)*ss(2,7,railD); inlk=(lkn<8); forest=forest*(1-ss(.85,1.15,slope))*(~((dD<62)&inA))*(dR>78)*(H>W_LAKE+.3 if False else torch.ones_like(H))
for k,(x0,x1,z0,z1,y) in PADS.items(): forest=forest*(torch.maximum(torch.maximum(x0-X,X-x1),torch.maximum(z0-Z,Z-z1))>4)
look=((X-196)**2+(Z+510)**2).sqrt(); forest=forest*ss(16,34,look+ (Z+540).clamp(max=0).abs()*1.5)*(town>6)*(plotT==0)*(farmD>4); forest=torch.where((lkn<4)&(H<W_LAKE+1),0*forest,forest)
grass=torch.full((N,N),.34,device=dev)+.25*noise(40,71,3); kind=torch.full((N,N),.15,device=dev)   # kind: .15 잡풀 .4 억새 .65 갈대 .9 마른풀
bn=(dR<56)&(u.abs()>28); grass=torch.where(bn,.75+.35*noise(35,72,3),grass); kind=torch.where(bn,torch.where(noise(70,73,2)>-.1,.65,.4),kind); lv=(dR>=56)&(dR<76)&(fade>.5); grass=torch.where(lv,.45+.3*noise(30,74,2),grass); kind=torch.where(lv,.4,kind)
for n,(g_,k_) in dict(reed=(.95,.65),silver=(.85,.4),flood=(.30,.65),weed=(.55,.9),field=(.16,.9),house=(.25,.15)).items(): m=plotT==T_ID[n]; grass=torch.where(m,(g_+.35*noise(28,80+T_ID[n],3)),grass); kind=torch.where(m,torch.full_like(kind,k_),kind)
grass=grass*(1-.75*forest)*ss(.0,1.2,roadD)*ss(-.3,1.2,levD)*(~cornM)*ss(-.6,1.4,railD+.8*ss(.2,.6,noise(20,77,2)))*ss(.4,1.3,trailD)*torch.where(farmD<1.3,.12,1.)*(H>W_RIVER+.15)*(~((lkn<0)&(H<W_LAKE+.2)))*(town>0); 
stp=ss(.34,.55,slope)*(1-.6*ss(1.15,1.6,slope))*(1-forest)*(town>6)*(lkn>12)*(dD>70)*(plotT==0)*ss(.4,2.0,roadD)*ss(1.6,3.2,railD)*(H>W_RIVER+.4)*(dR>64); sg=(.42+.80*noise(22,79,3)).clamp(0,.85); grass=torch.maximum(grass,stp*sg); kind=torch.where(stp>.3,torch.where(noise(38,83,3)>.12,.40,torch.where(noise(30,84,2)>.0,.9,.15)),kind)
wet=ss(.0,1.5,lap)*.35+.55*torch.exp(-(H-W_RIVER).clamp(min=0)*.8)*(dR<60)+(plotT==3)*.95+(plotT==1)*.45+(plotT==5)*.25+ss(.15,1.2,flow)*.5*ss(.05,.12,slope); wet=wet.clamp(0,1)
bare=ss(.55,.95,slope)*(.25+.75*ss(-.05,.35,noise(26,78,3)))+(farmD<2.0)*.8+(plotT==5)*.8+((lkn<9)&(lkn>-6)&(H<W_LAKE+1.6))*.8; bare=bare.clamp(0,1)
occ=torch.zeros_like(H); 
for sc in(6,15,40): occ+=((F.avg_pool2d(H[None,None],2*sc+1,1,sc,count_include_pad=False)[0,0]-H)/(sc*1.2)).clamp(0,1)
opn=(1-occ*.55).clamp(.2,1)
# ───────── 내보내기 ─────────
Hn=H.cpu().numpy(); LO,HI=-20.,620.; ((np.clip(Hn,LO,HI)-LO)/(HI-LO)*65535).round().astype('<u2').tofile(OUT/'height.bin')
im=lambda *c:Image.fromarray(np.stack([(q.float().clamp(0,1)*255).round().byte().cpu().numpy() for q in c],-1)); im(grass,forest,wet).save(OUT/'cover.png'); im(kind,opn,bare).save(OUT/'cover2.png')
rd=lambda a:[[round(float(v),2) for v in p] for p in a]
js=dict(size=4096,res=N,cell=S,origin=O,lo=LO,hi=HI,water=dict(river=W_RIVER,lake=W_LAKE),roads={k:dict(kind=r['kind'],hw=r['hw'],p=rd(r['p'])) for k,r in RS.items()},river=rd(riv),stream=rd(tr),dam=dict(line=rd(spline(dam,6)),crest=25),bridges={b:list(z) for b,z in BRIDGES},under={k:list(v) for k,v in UNDER.items()},expBridge=[1210,1470],plots=[{k:(round(v,2) if isinstance(v,float) else v) for k,v in p.items()} for p in plots],farm=FR,pads={k:list(v) for k,v in PADS.items()})
(OUT/'region.json').write_text(json.dumps(js,ensure_ascii=False,separators=(',',':')),encoding='utf8')
for k in RS:
    p=RS[k]['p']; g=np.abs(np.diff(p[:,2]))/np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1); print(f"{k:9s} {len(p)*3:5d}m 최대경사 {g.max()*100:.1f}%")
for n,x,z in [('읍내옆',145,50),('강',0,288),('댐마루',-650,-374),('댐하류',-600,-330),('댐상류',-700,-440),('호수',-735,-560),('전망대',196,-528),('마을',610,590),('역',340,0),('철도터널',474,-370)]: print(n,round(at(Hn,x,z),2))
# 계획도
nx=-gx;nz=-gz; sh=((nx*-.5+nz*-.5+.7)/((nx**2+nz**2+1).sqrt())).clamp(.25,1.15).cpu().numpy(); col=np.zeros((N,N,3),np.float32); col[:]=(212,206,170); f=forest.cpu().numpy()[...,None]; col=col*(1-f)+np.array((112,140,98))*f; pt=plotT.cpu().numpy()
for i,c in {1:(214,196,128),2:(226,214,168),3:(150,176,178),4:(200,184,120),5:(178,146,104),6:(214,216,214)}.items(): col[pt==i]=c
col*=sh[...,None]; hh=Hn; dr=dR.cpu().numpy(); wat=((hh<W_RIVER)&(dr<60))|((lkn.cpu().numpy()<4)&(hh<W_LAKE)&(sD.cpu().numpy()*DAMS>0)); col[wat]=(92,132,160); pass
Image.fromarray(col.clip(0,255).astype(np.uint8)).save(ROOT/'shots/plan_raw.png')
