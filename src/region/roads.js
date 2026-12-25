import * as THREE from 'three';
import { COMMON, G } from '../core/glsl.js';
import { SURF } from '../core/materials.js';
/* 광역 도로면. 종류: 0 옛 국도 1 고속도로 2 연결로 3 군도 4 콘크리트 농로 5 흙길 6 제방길 */
const KID = { old2: 0, exp: 1, ramp: 2, local: 3, farm: 4, dirt: 5, levee: 6 }, LIFT = { old2: .02, exp: .03, ramp: .012, local: .015, farm: .006, dirt: 0, levee: .003 };
export function buildRoads(scene, region, mats) {
  const cells = new Map(), T = mats.tex; const put = (x, z) => { const k = Math.floor(x / 160) + '|' + Math.floor(z / 160); let c = cells.get(k); if (!c) cells.set(k, c = { P: [], N: [], S: [], R: [], I: [] }); return c; };
  const strip = (pts, hw, kind, s0 = 0) => {
    const K = KID[kind], crown = K === 1 ? 0 : .018, nx = K <= 3 ? 8 : 4, lat = [-hw - .35, ...Array.from({ length: nx + 1 }, (_, i) => -hw + 2 * hw * i / nx), hw + .35]; let s = s0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(pts.length - 1, i + 2)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; const nrm = (p, q) => { const x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }, na = nrm(pa, b), nb = nrm(a, pb), c = put(a[0], a[1]), o = c.P.length / 3, m = lat.length;
      for (const [p, n, l] of [[a, na, s], [b, nb, s + L]]) lat.forEach((v, j) => { const edge = j === 0 || j === m - 1, e = Math.min(Math.abs(v), hw); c.P.push(p[0] + n[0] * v, p[2] + LIFT[kind] + (edge ? -.55 : crown * (hw - e)), p[1] + n[1] * v); c.N.push(n[0] * .02 * Math.sign(v), 1, n[1] * .02 * Math.sign(v)); c.S.push(v, l); c.R.push(K, hw); });
      for (let j = 0; j < m - 1; j++) c.I.push(o + j, o + j + 1, o + m + j, o + j + 1, o + m + j + 1, o + m + j); s += L; }
  };
  for (const [name, r] of Object.entries(region.roads)) if (KID[r.kind] !== undefined) strip(r.p, r.hw, r.kind);
  for (const f of region.farm) { const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), n = Math.ceil(L / 12), pts = []; const flush = () => { if (pts.length > 1) strip(pts.splice(0), 1.5, f.kind); pts.length = 0; }; for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4), x = f.a[0] + (f.b[0] - f.a[0]) * t, z = f.a[1] + (f.b[1] - f.a[1]) * t; if (region.roadsAt(x, z, .3).some(q => q.name !== 'farm') || Math.abs(region.height(x, z) - f.y) > .5) { flush(); continue; } pts.push([x, z, f.y]); } flush(); }
  const U = { ...G, tPlanar: { value: null }, uPlanarOn: { value: 0 }, uVP: { value: new THREE.Matrix4() }, uTaps: { value: 3 }, a0: { value: T.asphalt.a }, b0: { value: T.asphalt.b }, a2: { value: T.concrete.a }, b2: { value: T.concrete.b }, aD: { value: T.dirt.a } };
  const mat = new THREE.ShaderMaterial({ name: 'roads', glslVersion: THREE.GLSL3, uniforms: U, vertexShader: 'in vec2 aS; in vec2 aR; out vec3 vP; out vec2 vS; flat out vec2 vR; void main(){ vP=position; vS=aS; vR=aR; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide, fragmentShader: /* glsl */`
precision highp float; precision highp sampler3D; in vec3 vP; in vec2 vS; flat in vec2 vR; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
${SURF}
uniform sampler2D tPlanar,a0,b0,a2,b2,aD; uniform float uPlanar,uPlanarOn; uniform mat4 uVP; uniform int uTaps;
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 ripples(vec2 p,float t,float k){ vec2 n=vec2(0); for(int l=0;l<4;l++){ float s=l<2?.34:.22; vec2 q=p/s+vec2(float(l)*3.71,float(l)*7.13); vec2 id=floor(q),f=fract(q)-.5; float h=hs(id+float(l)*17.); float T=t*(1.15+.5*h)+h*9.; float cyc=floor(T),ph=T-cyc; vec2 o=(vec2(hs(id+cyc*1.7),hs(id.yx+cyc*2.3))-.5)*.44; vec2 d=f-o; float r=length(d)+1e-4; float e=(r-ph*.42)/.055; n+=d/r*sin(e*3.4)*exp(-e*e*1.1)*pow(1.-ph,1.6)*smoothstep(0.,.06,ph)*smoothstep(.5,.42,r); } return n*k; }
float ln(float x,float c,float w){ float a=fwidth(x)*.7+.004; return smoothstep(w+a,w-a,abs(x-c)); }
void main(){ if(uPlanar>.5&&vP.y<uPlaneY+.05) discard; vec3 P=vP,V=normalize(uCam-P); float D=length(uCam-P); vec3 Ng=normalize(cross(dFdx(P),dFdy(P))); if(Ng.y<0.) Ng=-Ng; vec2 p=P.xz; int k=int(vR.x+.5); float s=vS.x,l=vS.y,hw=vR.y,as=abs(s); float ed=hw-as;
 vec4 nA=texture(tNoise,p*.037),nB=texture(tNoise,p*.11+.2),nC=texture(tNoise,p*.39),nD=texture(tNoise,p*.013+.6); vec4 dA=texture(aD,p*.6); vec3 soil=dA.rgb*dA.rgb; vec3 alb; float rough,h; vec3 tn; vec2 lp2=vec2(s,l);
 bool asph=k<=3; float age=k==1?.35:(k==2?.5:1.);
 if(asph){ vec2 u=lp2/2.4; vec4 A=texture(a0,u),B=texture(b0,u); alb=A.rgb*A.rgb*(.72+.62*nB.r)*(k==1?.95:1.1); vec4 A2=texture(a0,u*.43+.37); alb*=.75+.5*A2.g*A2.g*8.; rough=B.z*.95; tn=decN(B,1.); h=A.a;
  float ck=texture(tNoise,p*.105+vec2(nB.g,nB.r)*.05).b*smoothstep(.62-.22*age,.80-.20*age,nA.g); alb=mix(alb,vec3(.014,.014,.012),ck*.85);
  // 바퀴 자국(조금 더 매끈하고 어둡다)과 땜질
  float lane=k==1?3.6:3.3,o=k==1?as-2.5:as-.1; float wp=abs(abs(fract(o/lane)-.5)*lane-.85); alb*=1.-.16*smoothstep(.45,.1,wp)*step(0.,o); if(k==0){ vec2 c=vec2(floor(l/23.),step(0.,s)); float r=hs(c); vec2 q=vec2(as-1.8,mod(l,23.)-8.); float bx=max(abs(q.x)-1.2,abs(q.y)-2.-3.*r)+(nC.r-.5)*.08; if(r>.62){ alb=mix(alb,alb*vec3(.60,.61,.63),smoothstep(.02,-.02,bx)); alb=mix(alb,vec3(.012),smoothstep(.05,.01,abs(bx))*.8);} }
  // 차선
  float w=nB.r*.40+nC.g*.34+A.a*.55-.27+(1.-age)*.22; float pw=smoothstep(.31,.47,w); float wt=0.,ye=0.;
  if(k==1){ ye=ln(as,2.25,.075); wt=max(ln(as,9.7,.10),ln(as,6.0,.075)*step(fract(l/20.),.5)); } else if(k==2){ ye=ln(s,-hw+.55,.06); wt=ln(s,hw-.55,.06); } else if(k==0){ ye=max(ln(s,.13,.055),ln(s,-.13,.055)); wt=ln(as,hw-.75,.065); } else ye=ln(s,0.,.06)*step(fract(l/6.),.5);
  vec3 wc=vec3(.50,.50,.47)*(.6+.5*nC.r),yc=vec3(.36,.235,.05)*(.6+.55*nC.r); alb=mix(alb,wc,wt*(pw*.9+.15*(1.-pw))); alb=mix(alb,yc,ye*(pw*.92+.15*(1.-pw))); }
 else if(k==5){ vec4 B=texture(b2,p/1.7); alb=soil*(.9+.7*nB.r)+vec3(.02,.018,.013)*nC.r; rough=.9; tn=decN(B,1.4); h=dA.a; }
 else { vec2 u=lp2/3.2; vec4 A=texture(a2,u),B=texture(b2,u); alb=A.rgb*A.rgb*(.42+.45*nB.r); rough=B.z; tn=decN(B,1.); h=A.a; float j=ln(mod(l,k==6?6.:5.),2.5,.012); alb*=1.-.8*j; float ck=texture(tNoise,p*.12).b; alb*=1.-.7*ck; }
 // 가운데 풀, 가장자리 흙과 이끼: 다니는 차가 없어 양쪽에서 좁아진다
 float rut=1.-smoothstep(.25,.55,abs(as-.72)); float mid=k>=4?smoothstep(.42,.12,as)*(k==5?1.:.55):0.; float over=smoothstep(k==1?.7:1.25,.0,ed+(nC.r-.5)*1.3+(nB.g-.5)*1.6); over=max(over,mid*smoothstep(.3,.5,nC.g)); vec3 gr=mix(vec3(.030,.036,.013),vec3(.15,.12,.062),nC.g*.7+nB.r*.4)*(.6+.7*nC.r); alb=mix(alb,mix(soil*.9,gr,smoothstep(.3,.55,nC.r+.15*nB.g)),over); rough=mix(rough,.93,over); tn=mix(tn,normalize(vec3((nC.rg-.5)*1.4,1.)),over);
 float ms=smoothstep(.60,.74,nB.g*.55+nC.r*.25+(1.-h)*.12+.10*smoothstep(1.5,0.,ed)+(k>=4?.05:0.))*(1.-.6*rut*step(4.,float(k))); alb=mix(alb,vec3(.040,.052,.013)*(.7+.6*nC.g),ms*.6);
 float ex=rainExposure(P,Ng); float sl=1.-Ng.y; float lip=k>=4?.07*rut-.03:.11*smoothstep(1.6,.3,ed); float lv=nA.r*.58+nB.g*.27+nC.r*.10+h*.05+lip-(k==1?.035:0.); float flat_=1.-smoothstep(.0006,.0035,sl); float pud=smoothstep(.42,.46,lv)*smoothstep(.25,.7,ex)*flat_*(1.-over); float film=smoothstep(.31,.45,lv)*ex;
 alb*=mix(1.,.38,ex*(k>=4?.75:1.)); alb=mix(alb,alb*vec3(.55,.56,.52)+vec3(.003,.003,.0025)+(k==5?vec3(.012,.010,.006):vec3(0.)),pud*.8);
 float rw=mix(rough,asph?.26:.42,ex*(1.-over)); rw=mix(rw,.13,film*.85*(1.-over)); rw=mix(rw,.72,ms*.6*(1.-pud)); rw=mix(rw,.03,pud);
 vec2 nn=vec2(tn.x,-tn.y)*mix(1.,.3,film)*(1.-pud)*mix(1.,.3,smoothstep(3.,24.,D))*.55; float rk=smoothstep(26.,4.,D)*ex; if(rk>.01) nn+=ripples(p,uTime,.28)*rk*max(pud,film*.35); nn+=(vec2(texture(tNoise,p*.9+uTime*.05).r,texture(tNoise,p*.9-uTime*.043+.4).g)-.5)*.04*pud;
 vec3 N=normalize(Ng+vec3(nn.x,0.,nn.y)); vec3 F0=vec3(mix(.04,.026,ex)); float nv=sat(dot(N,V))+1e-3; float a=rw*rw; vec3 eF=envBRDF(F0,rw,nv); vec3 sp;
 float pk=uPlanarOn*smoothstep(.45,.15,abs(P.y-uPlaneY));
 { sp=vec3(0); int n=pk>.01?(pud>.97?1:uTaps):1; for(int i=0;i<n;i++){ vec2 xi=fract(vec2(ign(gl_FragCoord.xy+float(i)*17.13),ign(gl_FragCoord.yx*1.37+float(i)*41.7+9.))); float th2=a*a*xi.x/(1.0001-xi.x*.93); float ct=1./sqrt(1.+th2),st=sqrt(max(0.,1.-ct*ct)); float ph=6.2832*xi.y; vec3 T1=normalize(cross(N,vec3(0,0,1))),T2=cross(N,T1); vec3 H=normalize(N*ct+(T1*cos(ph)+T2*sin(ph))*st); vec3 r=reflect(-V,H); r.y=max(abs(r.y),.012); vec3 L=envSpec(P,Ng,r,rw*.6); if(pk>.01){ vec3 q=P+r*14.; q.y=2.*uPlaneY-q.y; vec4 c=uVP*vec4(q,1.); vec2 uv=c.xy/c.w*vec2(.5,-.5)+.5; vec2 eg=smoothstep(vec2(0.),vec2(.04),uv)*smoothstep(vec2(1.),vec2(.96),uv); float kk=c.w>0.?eg.x*eg.y*pk:0.; L=mix(L,textureLod(tPlanar,clamp(uv,.002,.998),rw*2.2).rgb,kk); } float lm=max(max(L.r,L.g),L.b); sp+=L/(1.+lm*.045); } sp/=float(n); sp/=max(1.-max(max(sp.r,sp.g),sp.b)*.045,.2); }
 vec4 lp; vec3 E=giE(P,Ng,lp),dd=vec3(0),ds=vec3(0); vec3 El=lp.x*uLCol[0]+lp.y*uLCol[1]+lp.z*uLCol[2]+lp.w*uLCol[3]; lampDirect(P,N,V,max(rw,.09),F0,ign(gl_FragCoord.xy),dd,ds); vec3 col=((E+El)/PI+dd)*alb+sp*eF+min(ds,vec3(12.)); col=applyFog(col,P); o0=vec4(col,1.); o1=vec4(N*.5+.5,1.-.85*max(pud,ex*sat(eF.x*2.))); }` });
  const out = []; for (const c of cells.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(c.S, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(c.R, 2)); g.setIndex(c.I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.name = 'roads'; m.matrixAutoUpdate = false; m.renderOrder = 2; m.layers.enable(1); m.userData.range = 1500; scene.add(m); out.push(m); }
  return { meshes: out, U };
}
