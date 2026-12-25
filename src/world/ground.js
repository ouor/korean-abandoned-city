import * as THREE from 'three';
import { COMMON, G } from '../core/glsl.js';
import { SURF } from '../core/materials.js';
/* 젖은 노면: 아스팔트·보도블록·골목 콘크리트를 한 셰이더로. 평면 반사 + GGX 확률 표본으로 거칠기별로 번지는 반사를 만든다. */
export async function build({ b, layout: L, mats, scene, rng, ctx, loadFonts, ...rest }) {
  const R = L.ROAD_HALF, W = L.WALK_END, C = L.CROSS_HALF, CW = L.CROSS_WALK_END, H = L.CURB_H, A = L.ALLEYS;
  const P = [], N = [], K = [], I = [], X0 = -140, X1 = 140, Z0 = -126, Z1 = 140;
  const r = rng(77);
  // 격자 패치. kind 0 아스팔트 1 보도블록 2 콘크리트 골목
  const patch = (x0, x1, z0, z1, y, kind, st, bump = 0) => { const nx = Math.max(1, Math.ceil((x1 - x0) / st)), nz = Math.max(1, Math.ceil((z1 - z0) / st)), k = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, e = Math.min(i, nx - i, j, nz - j) ? 1 : 0; const w = bump * e * (Math.sin(x * 2.1 + z * .7) * Math.sin(z * 1.3 - x) * .6 + (r() - .5) * .8); P.push(x, y + w, z); N.push(0, 1, 0); K.push(kind); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = k + j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } };
  patch(-R, R, Z0, Z1, 0, 0, 40); patch(X0, -R, -C, C, 0, 0, 40); patch(R, X1, -C, C, 0, 0, 40);
  for (const s of [-1, 1]) for (const [a, c] of [[Z0, -C], [C, Z1]]) { const xa = s < 0 ? -W - .5 : R, xb = s < 0 ? -R : W + .5; patch(xa, xb, a, c, H, 1, .45, .006); }
  // 교차 도로 보도 + 건물 밑 바탕(콘크리트)
  for (const s of [-1, 1]) for (const zz of [[-CW - .4, -C], [C, CW + .4]]) { const xa = s < 0 ? X0 : W + .5, xb = s < 0 ? -W - .5 : X1; if (s < 0 && zz[0] < -C) { patch(X0, A.lane.x0, zz[0], zz[1], H, 1, .6, .005); patch(A.lane.x0, A.lane.x1, zz[0], zz[1], .03, 2, 1); patch(A.lane.x1, xb, zz[0], zz[1], H, 1, .6, .005); } else patch(xa, xb, zz[0], zz[1], H, 1, .6, .005); }
  patch(A.lane.x0, A.lane.x1, Z0, -CW - .4, .03, 2, 2); patch(A.lane.x1, -W - .5, A.west.z0, A.west.z1, .05, 2, 2);
  patch(A.lane.x1, -W - .5, Z0, A.west.z0, H, 2, 30); patch(A.lane.x1, -W - .5, A.west.z1, -CW - .4, H, 2, 30); patch(X0, A.lane.x0, Z0, -CW - .4, H, 2, 60);
  patch(W + .5, X1, Z0, -CW - .4, H, 2, 60); patch(W + .5, X1, CW + .4, Z1, H, 2, 60); patch(X0, -W - .5, CW + .4, Z1, H, 2, 60);
  patch(X0, X1, Z0, Z1, -.03, 2, 200); for (const [x, z, w2, d2] of [[-W - .5, -36.1, .04, 2.6], [-20.9, -CW - .4, 3, .04]]) b.box('concrete', x, .05, z, w2, .185, d2, { gi: false, wear: .9 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals();

  // 연석: 1m 화강석/콘크리트 경계석, 어긋남과 결손
  const curb = (x0, z0, x1, z1) => { const Ln = Math.hypot(x1 - x0, z1 - z0), n = Math.round(Ln), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n; const low = r.chance(.03) ? -.05 : 0; b.box('concrete', x0 + (x1 - x0) * t, .068 + low + r.range(-.012, .008), z0 + (z1 - z0) * t, Ln / n - .012, .17, .16, { ry: ry + r.range(-.012, .012), rz: r.range(-.012, .012), rx: r.range(-.03, .03), color: r.pick([0xffffff, 0xe4e2dc, 0xd2d2cc]), wear: r.range(.5, 1), gi: false }); } };
  for (const s of [-1, 1]) { curb(s * (R + .07), -C - .1, s * (R + .07), -114); curb(s * (R + .07), C + .1, s * (R + .07), 60); curb(s * R, s * 0 - C - .07, s < 0 ? -19.4 : 64, -C - .07); curb(s * R, C + .07, s * 64, C + .07); } curb(-22.4, -C - .07, -64, -C - .07);
  // 들뜬 보도블록 (빠져나와 기울어진 낱장)
  for (let i = 0; i < 260; i++) { const s = r.chance(.5) ? -1 : 1, x = s * r.range(R + .3, W - .15), z = r.chance(.75) ? r.range(-85, -6) : r.range(6, 42); if (Math.sin(z * .9 + s) * Math.sin(z * .37 + 2) < .15) continue; b.box('concrete', x, H + r.range(-.018, .012), z, .2, .06, .1, { ry: r.chance(.8) ? r.range(-.15, .15) : r.range(0, 3), rx: r.range(-.16, .16), rz: r.range(-.12, .12), color: r.pick([0xa86a58, 0xb8b4a8, 0x9c988e, 0xa0604e]), wear: .8, gi: false }); }

  // 노면 글씨 마스크
  await loadFonts('천천히30', ['Nanum Gothic', '800 Nanum Gothic', 'Black Han Sans']); const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const c2 = cv.getContext('2d'); c2.fillStyle = '#000'; c2.fillRect(0, 0, 512, 1024); c2.fillStyle = '#fff'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; const chars = ['천', '천', '히']; c2.save(); chars.forEach((ch, i) => { c2.save(); c2.translate(256, 1024 - (i + .5) * 341 * 1.0); c2.scale(1.25, .98); c2.font = '800 330px "Nanum Gothic"'; c2.fillText(ch, 0, 0); c2.restore(); }); c2.restore();
  const tTxt = new THREE.CanvasTexture(cv); tTxt.anisotropy = 16; const T = mats.tex;
  const U = { ...G, tPlanar: { value: null }, uPlanarOn: { value: 0 }, uVP: { value: new THREE.Matrix4() }, tTxt: { value: tTxt }, uTaps: { value: 4 }, a0: { value: T.asphalt.a }, b0: { value: T.asphalt.b }, a1: { value: T.paver.a }, b1: { value: T.paver.b }, a2: { value: T.concrete.a }, b2: { value: T.concrete.b }, aD: { value: T.dirt.a } };
  const drains = L.DRAINS.map(d => `vec2(${d[0].toFixed(2)},${d[1].toFixed(2)})`).join(',');
  const m = new THREE.ShaderMaterial({ name: 'ground', glslVersion: THREE.GLSL3, uniforms: U, vertexShader: 'in float kind; out vec3 vP,vN; flat out float vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vK=kind; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler3D; in vec3 vP,vN; flat in float vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
${SURF}
uniform sampler2D tPlanar,tTxt,a0,b0,a1,b1,a2,b2,aD; uniform float uPlanarOn; uniform mat4 uVP; uniform int uTaps;
const vec2 DR[${L.DRAINS.length}]=vec2[${L.DRAINS.length}](${drains});
float box2(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h; return max(d.x,d.y); }
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// 빗방울 동심원 파문: 격자마다 하나씩 주기적으로 퍼지는 고리의 기울기
vec2 ripples(vec2 p,float t,float k){ vec2 n=vec2(0); for(int l=0;l<5;l++){ float s=l<2?.34:(l<4?.21:.55); vec2 q=p/s+vec2(float(l)*3.71,float(l)*7.13); vec2 id=floor(q),f=fract(q)-.5; float h=hs(id+float(l)*17.); float T=t*(1.15+.5*h)+h*9.; float cyc=floor(T),ph=T-cyc; vec2 o=(vec2(hs(id+cyc*1.7),hs(id.yx+cyc*2.3))-.5)*.44; vec2 d=f-o; float r=length(d)+1e-4; float R=ph*.42; float w=.055; float e=(r-R)/w; float amp=pow(1.-ph,1.6)*smoothstep(0.,.06,ph)*smoothstep(.5,.42,r); float wave=sin(e*3.4)*exp(-e*e*1.1); n+=d/r*wave*amp; } return n*k; }
float paint(vec2 p,float mask,float n,float cr){ return mask*smoothstep(.36,.54,n)*(1.-cr*.9); }
void main(){
 vec3 P=vP; vec2 p=P.xz; vec3 V=normalize(uCam-P); float D=length(uCam-P); float jit=ign(gl_FragCoord.xy); vec3 Ng=vec3(0,1,0);
 vec4 nA=texture(tNoise,p*.037),nB=texture(tNoise,p*.11+.2),nC=texture(tNoise,p*.39),nD=texture(tNoise,p*.013+.6);
 vec3 alb; float rough,h; vec3 tn; vec4 A,B; float ax=abs(p.x),az=abs(p.y); bool inX=az<${C.toFixed(2)}; 
 if(vK<.5){ vec2 u=p/2.4; A=texture(a0,u);B=texture(b0,u); alb=A.rgb*A.rgb; alb*=.72+.62*nB.r; vec4 A2=texture(a0,u*.43+.37); alb*=.75+.5*A2.g*A2.g*8.; 
   // 굴착 복구 자국: 다른 색 아스팔트와 이음매
   float pt=min(min(box2(p,vec2(-1.9,-20.),vec2(1.05,4.6)),box2(p,vec2(1.7,-37.),vec2(.7,8.5))),min(box2(p,vec2(-2.4,18.),vec2(.8,5.)),box2(p,vec2(1.3,-66.),vec2(1.5,3.)))); float ptw=pt+(nC.r-.5)*.07; alb=mix(alb,alb*vec3(.60,.61,.63)+.004,smoothstep(.02,-.02,ptw)); float seam=smoothstep(.045,.01,abs(ptw)); alb=mix(alb,vec3(.012),seam*.8);
   // 큰 거북등 균열
   vec2 q=p*.9+vec2(nC.r,nC.g)*.35; float ck=texture(tNoise,p*.105+vec2(nB.g,nB.r)*.05).b*smoothstep(.42,.62,nA.g); alb=mix(alb,vec3(.014,.014,.012),ck*.85); 
   // 차선 (한국 규격: 노란 중앙선, 노란 주정차 금지선, 흰 횡단보도·정지선)
   float w=nB.r*.40+nC.g*.34+B.w*-.25+A.a*.55-.02; float wt=0.,ye=0.; float dl=.055;
   if(!inX||ax>${W.toFixed(2)}){ bool mn=ax<${R.toFixed(2)}&&!inX; vec2 r2=mn?p:p.yx; float hw=mn?${R.toFixed(2)}:${C.toFixed(2)}; float al=abs(r2.y); float off=mn?0.:.0;
     float cw0=mn?6.4:7.0; float cw=step(cw0,al)*step(al,cw0+3.6); wt=max(wt,cw*step(.5,fract((r2.x+.25)*1.0))*step(abs(r2.x),hw-.35)); 
     float sl=cw0+5.0; float side=sign(r2.y)*r2.x*(mn?1.:-1.); wt=max(wt,step(sl,al)*step(al,sl+.42)*step(.12,side)*step(side,hw-.3));
     if(al>sl){ ye=max(ye,step(abs(abs(r2.x)-.12),dl)); } if(al>cw0+4.2) ye=max(ye,step(abs(abs(r2.x)-(hw-.32)),dl));
     if(mn&&side>0.&&al>28.&&al<33.){ vec2 q2=vec2(abs(abs(r2.x)-1.75),abs(al-30.5)); float rh=q2.x/.75+q2.y/2.5; wt=max(wt,step(.74,rh)*step(rh,1.)); }
     if(mn&&side>.3&&al>17.5&&al<24.5){ vec2 t2=vec2((side-.45)/2.7,(al-17.5)/7.); if(t2.x>0.&&t2.x<1.) wt=max(wt,step(.5,texture(tTxt,vec2(t2.x,1.-t2.y)).r)); } }
   float pw=smoothstep(.31,.47,w); float ghost=.25; vec3 wc=vec3(.50,.50,.47)*(.6+.5*nC.r),yc=vec3(.36,.235,.05)*(.6+.55*nC.r); alb=mix(alb,wc,wt*(pw*.9+ghost*(1.-pw)*.6)); alb=mix(alb,yc,ye*(pw*.92+ghost*(1.-pw)*.6)); 
   rough=B.z*.95; tn=decN(B,1.); h=A.a; tn.xy*=mix(1.,.6,max(wt,ye)*pw); }
 else if(vK<1.5){ bool side=ax>${R.toFixed(2)}&&!inX&&ax<${(W + .6).toFixed(2)}; vec2 u=(side?p.yx:p)/1.6; A=texture(a1,u);B=texture(b1,u); alb=A.rgb*A.rgb*(.75+.55*nB.r); rough=B.z; tn=decN(B,1.1); h=A.a;
   // 노란 점자블록
   float az2=abs(p.y); float tac=0.; if(side){ tac=step(${(R + .22).toFixed(2)},ax)*step(ax,${(R + .82).toFixed(2)})*step(6.6,az2)*step(az2,9.9); tac=max(tac,step(8.0,az2)*step(az2,8.6)*step(${(R + .22).toFixed(2)},ax)*step(ax,${W.toFixed(2)})); }
   if(tac>.5){ vec2 g=fract(p/.3); float e=min(min(g.x,1.-g.x),min(g.y,1.-g.y)); vec2 dt=fract(p/.05)-.5; float dome=smoothstep(.34,.22,length(dt)); alb=vec3(.40,.27,.05)*(.45+.75*nC.r)*mix(.35,1.,smoothstep(.01,.03,e))*(.85+.3*dome); tn=normalize(vec3(-dt*dome*(1.-dome)*6.,1.)); rough=.72; }
   alb*=mix(1.,.62,smoothstep(.45,.75,nD.r)); }
 else { vec2 u=p/3.2; A=texture(a2,u);B=texture(b2,u); alb=A.rgb*A.rgb*(.5+.5*nB.r); rough=B.z; tn=decN(B,1.); h=A.a; float ck=texture(tNoise,p*.12).b; alb*=1.-.7*ck; }
 // 진흙·때: 연석 옆, 건물 밑동
 bool road=vK<.5; float er=road?(inX&&ax>${R.toFixed(2)}?${C.toFixed(2)}-az:(inX?9.:${R.toFixed(2)}-ax)):9.; float eb=(!road&&!inX)?${W.toFixed(2)}-ax:9.; float mud=max(smoothstep(.55,.0,er)*.85,smoothstep(.5,0.,eb)*.6)+.25*float(vK>1.5); mud=smoothstep(.35,.75,mud*(.45+1.1*nC.r)+.25*nB.g-.1); vec4 dA=texture(aD,p*.6); alb=mix(alb,dA.rgb*dA.rgb*.9,mud*.8); tn=mix(tn,normalize(vec3((nC.rg-.5)*.9,1.)),mud*.7); rough=mix(rough,.9,mud);
 float ms=smoothstep(.60,.74,nB.g*.55+nC.r*.25+(road?.0:.13)+.16*smoothstep(.8,0.,min(er,eb))+(1.-h)*.12); float mf=texture(tNoise,p*2.7).a; vec3 mo=sqrt(mix(vec3(.022,.034,.008),vec3(.090,.115,.030),sat(mf*1.5-.25))*(.7+.5*nC.g)); ms*=road?smoothstep(1.,.2,er):1.; alb=mix(alb,mo*mo*1.2,ms*.75);
 // 젖음과 웅덩이
 float ex=rainExposure(P,Ng); ex=max(ex,smoothstep(62.,66.,ax)); float hgt=nA.r*.58+nB.g*.27+nC.r*.10+h*.05; float lip=road?.13*smoothstep(1.5,.15,er):(vK>1.5?.05:-.07); float lv=hgt+lip; float pud=smoothstep(.42,.46,lv)*smoothstep(.25,.7,ex); float film=smoothstep(.31,.45,lv)*ex;
 float wet=max(ex,.25*nB.r); alb*=mix(1.,.36,wet*(1.-.35*float(vK>.5))); alb=mix(alb,alb*vec3(.55,.56,.52)+vec3(.0025,.003,.0028),pud*.8);
 float rw=mix(rough,road?.25:.36,wet); rw=mix(rw,.12,film*.85); rw=mix(rw,.72,ms*.6*(1.-pud)); rw=mix(rw,.028,pud); vec3 N3=vec3(tn.x,0.,-tn.y); if(vK<1.5&&vK>.5&&!inX) N3=vec3(-tn.y,0.,tn.x); 
 float bump=mix(1.,.30,film)*(1.-pud)*mix(1.,.35,smoothstep(3.,22.,D)); vec2 nn=N3.xz*bump*.50;
 // 파문 + 바람 잔물결 + 배수구로 흐르는 물
 float rk=smoothstep(30.,4.,D)*ex; vec2 rp=vec2(0); if(rk>.01) rp=ripples(p,uTime,.30)*rk; vec2 wv=(vec2(texture(tNoise,p*.9+uTime*.05).r,texture(tNoise,p*.9-uTime*.043+.4).g)-.5)*.045; nn+=(rp+wv)*max(pud,film*.35);
 float fl=0.; if(road&&er<.5){ float bd=1e3,sg=0.; bool alX=inX&&ax>${R.toFixed(2)}; for(int i=0;i<${L.DRAINS.length};i++){ vec2 dv=DR[i]-p; float cr=alX?abs(dv.y):abs(dv.x); float al=alX?dv.x:dv.y; if(cr<.8&&abs(al)<bd){ bd=abs(al); sg=sign(al);} } if(bd<16.){ float s=(alX?p.x:p.y)*sg, c=er; float edge=smoothstep(.44,.18,c+.10*(nC.r-.5)); float f1=textureLod(tNoise,vec2(s*.55-uTime*.62,c*2.4),0.).r,f2=textureLod(tNoise,vec2(s*1.3-uTime*1.15+.3,c*4.6),0.).g; vec2 fn=vec2(f1-.5,f2-.5)*.75; nn=mix(nn,(alX?fn.xy:fn.yx),edge*.85*ex); rw=mix(rw,.06,edge*ex); pud=max(pud,edge*.9*ex); alb=mix(alb,vec3(.055,.05,.04),edge*.6*ex); fl=edge*ex*smoothstep(.60,.78,f1*.5+f2*.5); } }
 vec3 N=normalize(vec3(nn.x,1.,nn.y)); vec3 Nr=N; vec3 F0=vec3(mix(.04,.026,wet)); float nv=sat(dot(N,V))+1e-3;
 // 반사: 평면 반사 버퍼를 GGX 미세면으로 표본
 vec3 sp=vec3(0); float wsum=0.; float a=rw*rw; vec3 eF=envBRDF(F0,rw,nv); float gT=skyVis(P,vec3(0,1,0),Ng);
 if(uPlanarOn>.5){ int n=pud>.97?1:uTaps; for(int i=0;i<n;i++){ vec2 xi=fract(vec2(ign(gl_FragCoord.xy+float(i)*17.13),ign(gl_FragCoord.yx*1.37+float(i)*41.7+9.))); float th2=a*a*xi.x/(1.0001-xi.x*.93); float ct=1./sqrt(1.+th2),st=sqrt(max(0.,1.-ct*ct)); float ph=6.2832*xi.y; vec3 T1=normalize(cross(N,vec3(0,0,1))),T2=cross(N,T1); vec3 H=normalize(N*ct+(T1*cos(ph)+T2*sin(ph))*st); vec3 r=reflect(-V,H); r.y=max(abs(r.y),.012); 
   float dd=9.; vec3 q=P+r*dd; q.y=-q.y; vec4 c=uVP*vec4(q,1.); vec2 uv=c.xy/c.w*vec2(.5,-.5)+.5; vec3 L; vec2 eg=smoothstep(vec2(0.),vec2(.04),uv)*smoothstep(vec2(1.),vec2(.96),uv); float k=c.w>0.?eg.x*eg.y:0.; vec3 fb=envSpec(P,Ng,r,rw*.6); L=k>0.?mix(fb,textureLod(tPlanar,clamp(uv,.002,.998),rw*2.2).rgb,k):fb; float lm=max(max(L.r,L.g),L.b); L*=1./(1.+lm*.045); sp+=L; wsum+=1.; } sp/=wsum; sp/=max(1.-max(max(sp.r,sp.g),sp.b)*.045,.2); }
 else sp=envSpec(P,Ng,reflect(-V,N),rw);
 vec3 spc=sp*eF; vec4 lp; vec3 E=giE(P,Ng,lp); vec3 El=lp.x*uLCol[0]+lp.y*uLCol[1]+lp.z*uLCol[2]+lp.w*uLCol[3]; vec3 dif=(E+El)/PI,dd=vec3(0),ds=vec3(0); lampDirect(P,N,V,max(rw,.09),F0,jit,dd,ds); dif+=dd; 
 vec3 col=dif*alb+spc+min(ds,vec3(12.))+fl*(E/PI)*.10; col=applyFog(col,P); o0=vec4(col,1.); o1=vec4(N*.5+.5,1.-.85*max(pud,wet*sat(eF.x*2.))); }` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'ground'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2; scene.add(mesh); rest.G.ground = { mesh, U };
}
