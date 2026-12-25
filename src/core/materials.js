import * as THREE from 'three';
import { COMMON, G } from './glsl.js';
import { SETS } from './textures.js';
/* 우버 재질. 모든 정적 지오메트리는 이 재질들을 키로 참조한다.
   파라미터: set(텍스처 세트) set2(벗겨진 아래층) peel rust streak moss porosity metal rough(배율) bump beads
             map(캔버스 아틀라스; 이때 UV는 0~1) alphaTest transparent double window glass foliage fade emissive(배율) */
export const DEFS = {
  asphalt: { set: 'asphalt', porosity: .6 }, paver: { set: 'paver', moss: .7, porosity: .7 }, 
  concrete: { set: 'concrete', streak: 1, moss: .5, porosity: .8 },
  concreteDark: { set: 'concrete', tint: 0x9a9a92, streak: 1, moss: .8, porosity: .8 },
  paint: { set: 'stucco', set2: 'concrete', peel: 1, streak: 1, moss: .45, porosity: .7 },          // 수성페인트 외벽 (color로 색)
  paintIn: { set: 'stucco', set2: 'concrete', peel: .8, streak: .25, moss: .15, porosity: .5 },      // 실내 벽
  brick: { set: 'brick', streak: .7, moss: .5, porosity: .7 },
  tile: { set: 'tile', set2: 'concrete', peel: .25, streak: 1, moss: .3, porosity: .15 },            // 외장 타일
  granite: { set: 'granite', streak: .7, moss: .2, porosity: .35 },
  shutter: { set: 'shutter', set2: 'rust', rust: 1, streak: .7, metalA: .55, porosity: .1 },         // 셔터: V축이 슬랫 방향
  metal: { set: 'metal', set2: 'rust', rust: 1, streak: .35, porosity: .05, metalA: .0 },              // 도장 철제 (color로 페인트색)
  alu: { set: 'metal', set2: 'rust', rust: .12, streak: .5, porosity: .05, metalA: .75, tint: 0xb9bbbb }, // 알루미늄 새시
  steel: { set: 'metal', set2: 'rust', rust: .55, streak: .6, metalA: .8, tint: 0x9b9d9e, porosity: .05 },  // 아연도금/스테인리스
  rust: { set: 'rust', streak: .4, porosity: .6 },
  wood: { set: 'wood', streak: .4, moss: .3, porosity: .8 },
  fabric: { set: 'fabric', streak: .8, moss: .35, porosity: .8, double: true },                         // 천막/어닝/현수막 바탕
  plastic: { set: 'metal', streak: .5, porosity: 0, beads: .6, rough: .8, bump: .3 },
  rubber: { set: 'metal', tint: 0x1c1c1b, streak: .3, porosity: .1, rough: 1.5 },
  bag: { set: 'fabric', tint: 0xffffff, porosity: 0, rough: .28, beads: .8, bump: .2 },                 // 쓰레기봉투 비닐
  carpaint: { set: 'metal', set2: 'rust', rust: .35, streak: .9, porosity: 0, rough: .36, beads: 1, bump: .25, dust: .62, coat: 1 },
  chrome: { set: 'metal', metalA: 1, rough: .4, beads: .5, tint: 0xc8c8c8 },
  cable: { set: 'metal', tint: 0x131313, rough: 1.1, porosity: 0, bump: 0 },
  dirt: { set: 'dirt', moss: .6, porosity: .8 },
  mossy: { set: 'moss', porosity: .5 },
  roofGreen: { set: 'stucco', set2: 'concrete', tint: 0x3f6b52, peel: .8, streak: 0, moss: .6, porosity: .3 }, // 옥상 녹색 우레탄 방수
  floorIn: { set: 'floor', streak: 0, moss: .1, porosity: .4 },
  ceilIn: { set: 'ceiling', streak: 0, porosity: .6 },
  paperIn: { set: 'fabric', porosity: .5, bump: .2, double: true },
  window: { set: 'metal', window: true, porosity: 0, bump: .15 },                                       // 불투명 처리 창(내부 매핑). uv=건물 전면 좌표(m), 층고 3.3
  glass: { set: 'metal', glass: true, transparent: true, porosity: 0, bump: .1, double: true },         // 1층 진짜 투명 유리
  emitter: { set: 'metal', emissive: 1, porosity: 0 },                                                  // opts.emit 조명과 연동되는 발광면
};
const num = (x) => (+x).toFixed(4);
const VS = /* glsl */`
in vec4 color; in vec4 aux; out vec3 vP,vN,vC; out vec2 vUv; flat out vec4 vX;
#ifdef SWAY
uniform float uTime,uWind;
#endif
void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal);
#ifdef SWAY
 float a=aux.w/255.; float ph=w.x*1.3+w.z*1.7+aux.y*.05; w.xz+=a*vec2(sin(uTime*2.1+ph),cos(uTime*1.7+ph*1.3))*(.018+.05*uWind); w.y-=a*.02*abs(sin(uTime*7.+ph*9.))*step(.6,fract(ph*3.7+uTime*.6));
#endif
 vP=w.xyz; vUv=uv; vC=color.rgb*color.rgb; vX=vec4(aux.x/255.,aux.y/255.,aux.z,aux.w/255.); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const SURF = /* glsl */`
vec3 decN(vec4 b,float s){ vec2 n=(b.xy*2.-1.)*s; return vec3(n,sqrt(max(1.-dot(n,n),.05))); }
mat3 tbn(vec3 N,vec3 p,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 e=cross(b,N),f=cross(N,a); vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*m,B*m,N); }
vec3 envSpec(vec3 P,vec3 N,vec3 R,float rough){ vec3 r=R; vec3 C=vec3(0.,4.,-30.); vec3 lo=vec3(-6.4,-.5,-90.),hi=vec3(6.4,16.,30.); if(all(greaterThan(P,lo))&&all(lessThan(P,hi))){ vec3 t=max((hi-P)/r,(lo-P)/r); float k=min(min(t.x,t.y),t.z); r=P+r*k-C; }
 float eR=inR(P); vec3 op=skyBase(R)*mix(.30,1.,smoothstep(-.02-rough*.3,.16+rough*.3,R.y)); vec3 e=uEnvOn>.5&&eR>0.?mix(op,textureLod(tEnv,r*vec3(-1.,1.,1.),rough*5.5).rgb,eR):op; return e*sat(skyVis(P,R,N)*3.5)*(1.+uFlash*3.5); }
vec4 beads(vec2 uv,float t){ vec4 r=vec4(0); for(int k=0;k<2;k++){ float s=k==0?70.:150.; vec2 g=uv*s,i=floor(g),f=fract(g)-.5; vec2 h=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5453); vec2 o=f-(h-.5)*.5; float rad=.12+.26*h.x; float d=length(o); float m=smoothstep(rad,rad*.6,d)*step(.35,h.y); r.xy+=o/rad*m; r.z=max(r.z,m);} return r; }
`;
/* 재질마다 다른 숫자는 유니폼으로 넘긴다. #define에 박으면 기능이 같은 재질도 프로그램이 따로 생겨 첫 로딩이 길어진다. */
const NUMS = ['METAL', 'ROUGH', 'BUMP', 'SIZE', 'STREAK', 'POROS', 'MOSS', 'SIZE2', 'PEEL', 'RUST', 'ATEST', 'FADE', 'EMISSIVE', 'BEADS', 'DUST'];
const FS = /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler3D;
in vec3 vP,vN,vC; in vec2 vUv; flat in vec4 vX; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
${SURF}
uniform sampler2D tA,tB,tA2,tB2,tMA,tMB,tMap; uniform vec3 uTint; uniform float uPlanar;
uniform float ${NUMS.map(k => 'n_' + k).join(',')};
#ifdef WINDOW
vec3 room(vec3 P,vec3 N,vec3 V,vec2 uv,out float sheet){
  vec3 T=normalize(cross(vec3(0,1,0),N)); vec3 rd=-V; vec3 d=vec3(dot(rd,T),rd.y,-dot(rd,N)); vec2 sz=vec2(4.2,3.3); vec2 c=floor(uv/sz); vec2 f=uv-c*sz; vec4 h=vec4(fract(sin(dot(c+floor(vX.y*64.),vec2(12.99,78.23)))*43758.5),0,0,0); h.y=fract(h.x*17.3); h.z=fract(h.x*91.7); h.w=fract(h.x*233.1);
  float dep=3.+3.*h.y; vec3 o=vec3(f,0.); vec3 t=vec3(d.x>0.?(sz.x-o.x)/d.x:-o.x/min(d.x,-1e-4), d.y>0.?(2.75-o.y)/d.y:-o.y/min(d.y,-1e-4), dep/max(d.z,1e-4)); float k=min(min(t.x,t.y),t.z); k=max(k,0.); vec3 q=o+d*k; vec3 wall=mix(vec3(.36,.34,.29),vec3(.30,.33,.33),h.z); vec3 col=wall; float n=texture(tNoise,q.xy*.21+q.z*.17+h.x).r;
  if(k==t.y) col=d.y>0.?vec3(.42,.41,.38)*step(.02,fract(q.x*1.66))*step(.02,fract(q.z*1.66)):vec3(.13,.11,.09); else if(k==t.z&&h.w>.5&&abs(q.x-2.1)<.5&&q.y<2.) col*=.12;
  float junk=smoothstep(.02,.0,abs(q.y-.75-floor(n*4.)*.12)-.35)*step(.45,n)*step(.5,q.z/dep); col*=(.55+.7*n)*(1.-.55*junk); float light=exp(-q.z*.62)*(.55+.45*q.y/2.7)*.55;
  col*=light; sheet=0.;
  // 커튼/블라인드/신문지/시트
  float kind=h.w; float cov=0.; vec3 cc=vec3(0); if(kind<.22){ float fold=.75+.25*sin(f.x*34.+3.*sin(f.x*5.)); cov=step(f.x,1.+1.6*h.y)+step(sz.x-.5-.8*h.z,f.x); cc=mix(vec3(.42,.38,.31),vec3(.24,.29,.30),step(.5,h.z))*fold; } else if(kind<.45){ float y=fract(f.y*18.); float drop=.9+1.4*h.y; cov=step(drop+.25*(f.x/sz.x)*step(.6,h.z),f.y); cc=vec3(.46,.45,.41)*mix(.45,1.,smoothstep(.0,.35,y)); } else if(kind<.56){ vec2 g=f/vec2(.55,.39); float e=min(min(fract(g.x),1.-fract(g.x)),min(fract(g.y),1.-fract(g.y))); float mi=step(.2,fract(sin(dot(floor(g)+c*7.,vec2(41.3,17.9)))*4378.5)); cov=mi; cc=vec3(.44,.40,.31)*(.72+.28*step(.35,fract(f.y*42.)))*mix(.6,1.,smoothstep(0.,.05,e)); }
  cov=sat(cov); sheet=cov; return mix(col,cc*.42*(.7+.6*n),cov); }
#endif
void main(){
  if(uPlanar>.5&&vP.y<uPlaneY+.03) discard;
  vec3 Ng=normalize(vN); vec3 V=normalize(uCam-vP);
#ifdef DOUBLE
  if(!gl_FrontFacing) Ng=-Ng;
#endif
  float wear=vX.x, seed=vX.y; float jit=ign(gl_FragCoord.xy);
  bool wallish=abs(Ng.y)<.7; vec3 T=wallish?normalize(cross(vec3(0,1,0),Ng)):vec3(1,0,0); float wu=wallish?dot(vP,T):vP.x; float wv=wallish?vP.y:vP.z; vec2 W=vec2(wu,wv);
  vec4 nz=texture(tNoise,W*.11+seed*.37), nz2=texture(tNoise,W*.031+.41);
  vec3 alb; float rough,metal=METAL,alpha=1.; vec3 N=Ng; float aoW=1.;
#ifdef MAP
  vec4 mp=texture(tMap,vUv); alpha=mp.a; 
 #ifdef ATEST
  if(alpha<ATEST) discard; alpha=1.;
 #endif
  alb=mp.rgb*vC*uTint; rough=ROUGH; float mk=nz.r;
  vec4 B=texture(tB,W/SIZE); 
 #if BUMPON
  mat3 M=tbn(Ng,vP,W); N=normalize(M*decN(B,BUMP));
 #endif
#else
  vec2 uv=vUv/SIZE+vec2(seed*7.31,0.)*SEEDOFF; vec4 A=texture(tA,uv),B=texture(tB,uv); alb=A.rgb*A.rgb*vC*uTint; rough=B.z*ROUGH; float mk=B.w; mat3 M=tbn(Ng,vP,uv); vec3 tn=decN(B,BUMP);
  // 타일 반복 제거용 저주파 변조
  alb*=.80+.40*nz2.r; 
 #ifdef HAS2
  vec2 uv2=vUv/SIZE2+seed; vec4 A2=texture(tA2,uv2),B2=texture(tB2,uv2);
  #ifdef PEEL
  { float d=mk*.55+nz.r*.35+nz2.g*.25; float base=exp(-max(vP.y-.15,0.)*.9)*.10; float th=mix(1.05,.62,wear*PEEL)-base; float pm=smoothstep(th,th+.012,d); float edge=smoothstep(th-.03,th,d)-pm; alb=mix(alb*(1.+.10*edge),A2.rgb*A2.rgb*.92,pm); rough=mix(rough,B2.z,pm); tn=normalize(mix(tn,decN(B2,1.),pm)); tn.xy+=edge*.35*vec2(dFdx(d),dFdy(d))/max(fwidth(d),1e-4)*.5; metal*=1.-pm; }
  #endif
  #ifdef RUST
  { float d=mk*.40+nz.g*.42+nz2.r*.25+(1.-smoothstep(0.,.9,vP.y))*.07; float th=mix(1.02,.40,wear*RUST); float pm=smoothstep(th,th+.035,d); float halo=smoothstep(th-.13,th,d)*(1.-pm); vec3 rc=A2.rgb*A2.rgb*1.15; alb=mix(alb,alb*vec3(.72,.46,.28),halo*.8); alb=mix(alb,rc,pm); rough=mix(rough,.92,pm); tn=normalize(mix(tn,decN(B2,1.3)+vec3(tn.xy*.5,0.),pm)); metal*=1.-pm;
    if(wallish){ float dr=texture(tNoise,vec2(wu*1.9,wv*.05)).g*.6+texture(tNoise,vec2(wu*5.1,wv*.11+.3)).r*.4; alb=mix(alb,alb*vec3(.62,.34,.17),smoothstep(.54,.72,dr)*wear*RUST*.75*(1.-pm)); } }
  #endif
 #endif
  N=normalize(M*tn);
#endif
#ifdef FADE
  { float f=wear*FADE; float l=dot(alb,LUMA); vec3 bl=mix(vec3(l),alb,1.-.38*f)*mix(1.,.86,f)+vec3(.055,.058,.052)*f; float bot=nz.g; alb=mix(bl,bl*(.55+.6*bot),.7*f); }
#endif
  // 빗물 얼룩 · 때 · 곰팡이
  float ex=rainExposure(vP,Ng); float gy=max(vP.y-.12,0.);
  if(wallish){ float s1=texture(tNoise,vec2(wu*.83+seed,wv*.035)).r, s2=texture(tNoise,vec2(wu*2.7,wv*.06+.7)).g, s3=texture(tNoise,vec2(wu*.21,wv*.05+.2)).r; float br=texture(tNoise,vec2(wu*.17+.1,wv*.13)).g; float st=smoothstep(.44,.80,s1*.40+s2*.45+s3*.25)*smoothstep(.36,.66,br); float fine=smoothstep(.5,.75,texture(tNoise,vec2(wu*6.3,wv*.09+seed)).r)*smoothstep(.40,.62,s3); float k=STREAK*(.35+.65*wear); alb*=mix(vec3(1.),vec3(.40,.40,.37),st*k*.9); alb*=1.-.30*fine*k; 
    alb=mix(alb,alb*vec3(.44,.47,.36),STREAK*smoothstep(.34,.92,nz.g*.8+nz2.r*.25+.25*exp(-gy*.7)-.1)*wear*.8); alb*=mix(1.,.52,exp(-gy*2.4)*(.5+.7*nz.r)*step(.01,STREAK)); }
#ifdef DUST
  { float up=smoothstep(.1,.9,Ng.y); vec3 du=vec3(.17,.155,.125)*(.7+.6*nz.r); float a=sat((.16+.62*up)*(.5+.9*nz.g)+.65*exp(-gy*2.6))*DUST; float dr=texture(tNoise,vec2(wu*3.,wv*.12)).r; a*=wallish?mix(1.,.35,smoothstep(.5,.62,dr)):1.; alb=mix(alb,du,a*.72); rough=mix(rough,.75,a*.65); }
#endif
  float mossK=0.;
#if MOSSON
  { float up=smoothstep(.45,.95,Ng.y); float q=nz.g*.6+nz2.r*.4+up*.13+.22*exp(-gy*1.6)+.05*ex; mossK=smoothstep(.70,.80,q)*MOSS*mix(.75,1.,wear); vec4 mA=texture(tMA,W*.9); alb=mix(alb,mA.rgb*mA.rgb*1.1,mossK); rough=mix(rough,.97,mossK); }
#endif
  // 젖음
  float film=0.;
  { float up=smoothstep(.3,.9,Ng.y); float run=wallish?smoothstep(.42,.62,texture(tNoise,vec2(wu*1.7,wv*.05-uTime*.02)).r):1.; float wet=ex*mix(.45+.55*run,1.,up); wet=max(wet,.5*exp(-gy*3.)); alb*=mix(1.,mix(1.,.50,POROS),wet); rough=mix(rough,mix(rough*.62,.24,run*.6+.4*up),wet*(1.-mossK*.85)); film=wet*(1.-mossK);
 #ifdef BEADS
   vec4 bd=beads(W+seed,uTime)*ex; N=normalize(N+(T*bd.x+(wallish?vec3(0,1,0):vec3(0,0,1))*bd.y)*.30*BEADS); rough=mix(rough,.08,bd.z*.8*BEADS);
 #endif
  }
#ifdef SOIL
  rough=mix(rough,.92,.85); film*=.2;   // 흙은 물을 먹어 어두워질 뿐 번들거리지 않는다
#endif
  rough=clamp(rough,.045,1.); alb=max(alb,vec3(.004));
  vec3 F0=mix(vec3(mix(.04,.025,film)),alb,metal); vec3 emi=vec3(0);
#ifdef EMISSIVE
  int ei=int(vX.z+.5)-1; if(ei>=0){ vec3 lc=uLCol[ei]/max(max(uLCol[ei].r,uLCol[ei].g),uLCol[ei].b); 
 #ifdef MAP
    emi=mp.rgb*vC*uLI[ei]*vX.w*EMISSIVE*2.6;
 #else
    emi=mix(lc,vec3(1),.12)*uLI[ei]*vX.w*EMISSIVE*22.;
 #endif
    aoW=0.; }
#endif
  vec4 lp; vec3 E; 
#ifdef WINDOW
  { float sheet; vec2 wob=vec2(texture(tNoise,W*.23+seed).r,texture(tNoise,W*.23+seed).g)-.5; N=normalize(Ng+T*wob.x*.035+vec3(0,wob.y*.035,0)+T*(seed-.5)*.02); vec3 rm=room(vP,Ng,V,vUv,sheet); float dirt=sat(.16+.6*smoothstep(.4,.75,nz.g*.6+nz.r*.4)*wear); E=giE(vP,Ng,lp); vec3 dcol=vec3(.24,.23,.20)*E/PI; vec3 R=reflect(-V,N); float nv=sat(dot(N,V)); float fr=.055+.945*pow(1.-nv,5.); fr*=1.-.5*dirt; float rr=mix(.05,.35,dirt*.6); vec3 sp=envSpec(vP,Ng,R,rr)*fr; vec3 ds=vec3(0),dd=vec3(0); lampDirect(vP,Ng,V,max(rr,.12),vec3(.05),jit,dd,ds); vec3 col=rm*(E/PI)*1.1*(1.-fr)*(1.-dirt*.6)+dcol*dirt*.5+sp+ds+dd*dirt*.2; o0=vec4(applyFog(col,vP),1.); o1=vec4(Ng*.5+.5,.55); return; }
#endif
#ifdef GLASS
  { E=giE(vP,Ng,lp); float dirt=sat((.05+.42*smoothstep(.45,.8,nz.g*.55+nz.r*.45))*(.4+wear)); vec4 bd=beads(W*.55+seed,uTime)*ex; N=normalize(Ng+(T*bd.x+vec3(0,bd.y,0))*.25); vec3 R=reflect(-V,N); float nv=sat(dot(N,V)); float fr=.06+.94*pow(1.-nv,5.); vec3 sp=envSpec(vP,Ng,R,.06+.3*dirt)*fr; vec3 ds=vec3(0),dd=vec3(0); lampDirect(vP,Ng,V,.15,vec3(.05),jit,dd,ds); float a=sat(fr+dirt*(1.-fr)); vec3 col=sp+ds+vec3(.25,.24,.21)*vC*(E/PI+dd)*dirt; float Tt=fogT(uCam,vP); col=col*Tt+fogCol(-V)*a*(1.-Tt)*fogLit(vP); o0=vec4(col,a); o1=vec4(0); return; }
#endif
  E=giE(vP,normalize(mix(Ng,N,.6)),lp); vec3 El=lp.x*uLCol[0]+lp.y*uLCol[1]+lp.z*uLCol[2]+lp.w*uLCol[3];
#ifdef FOLIAGE
  { vec4 l2; vec3 Eb=giE(vP,-Ng,l2); E=E*.65+Eb*.45*vec3(.9,1.05,.6); }
#endif
  vec3 dif=(E+El)/PI, spc=vec3(0); vec3 dd=vec3(0); float nv=sat(dot(N,V))+1e-3; lampDirect(vP,N,V,rough,F0,jit,dd,spc); dif+=dd;
  vec3 R=reflect(-V,N); R.y=wallish?R.y:max(R.y,.02); R=normalize(mix(R,N,pow(rough,4.))); vec3 es=envSpec(vP,Ng,R,rough); spc+=es*envBRDF(F0,rough,nv);
#ifdef SOIL
  spc*=.40;
#endif
#ifdef COAT
  { vec3 Nc=normalize(mix(N,Ng,.5)); vec3 Rc=reflect(-V,Nc); float f=.04+.96*pow(1.-sat(dot(Nc,V)),5.); spc=spc*(1.-f)+envSpec(vP,Ng,Rc,mix(.10,.55,sat(rough-.2)))*f; }
#endif
  vec3 col=dif*alb*(1.-metal)+spc+emi; col=applyFog(col,vP);
#ifdef TRANSP
  o0=vec4(col*alpha,alpha); o1=vec4(0.);
#else
  o0=vec4(col,1.); o1=vec4(N*.5+.5,aoW);
#endif
}`;
export class Materials {
  constructor(tex) { this.tex = tex; this.cache = new Map(); this.defs = { ...DEFS }; G.tNoise.value = tex.noise; }
  /* 새 재질 등록. p.map 에 CanvasTexture 를 주면 아틀라스 재질(UV 0~1) */
  add(key, p) { this.defs[key] = p; return key; }
  /* 캔버스 → 아틀라스 재질. 예: mats.atlas('signs', canvas, {emissive:1}) */
  atlas(key, canvas, p = {}) {
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false;
    return this.add(key, { set: 'metal', map: t, fade: 1, streak: .8, rough: .55, porosity: .2, bump: .15, ...p });
  }
  avg(key) { const p = this.defs[key] || {}; const base = { concrete: .27, stucco: .7, brick: .2, tile: .6, granite: .33, shutter: .42, metal: .65, rust: .12, wood: .2, fabric: .6, dirt: .1, moss: .06, floor: .3, ceiling: .5 }[p.set] ?? .4; const c = new THREE.Color(p.tint ?? 0xffffff); if (p.window) return [.06, .06, .06]; if (p.map) return [.38, .36, .34]; return [c.r * base, c.g * base, c.b * base]; }
  noGI(key) { const p = this.defs[key] || {}; return !!(p.transparent || p.foliage || p.glass || p.noGI || key === 'cable'); }
  get(key) {
    if (this.cache.has(key)) return this.cache.get(key); const p = this.defs[key]; if (!p) { console.warn('unknown material', key); return this.get('concrete'); }
    const T = this.tex, s = T[p.set ?? 'metal'], s2 = p.set2 ? T[p.set2] : null; const d = { METAL: num(p.metalA ?? 0), ROUGH: num(p.map ? (p.rough ?? .55) : (p.rough ?? 1)), BUMP: num(p.bump ?? 1), BUMPON: (p.bump ?? 1) > 0 ? 1 : 0, SIZE: num(s.size), SEEDOFF: '1.', STREAK: num(p.streak ?? 0), POROS: num(p.porosity ?? .5), MOSS: num(p.moss ?? 0), MOSSON: p.moss ? 1 : 0 };
    if (s2) { d.HAS2 = 1; d.SIZE2 = num(s2.size); } if (p.peel) d.PEEL = num(p.peel); if (p.rust) d.RUST = num(p.rust); if (p.map) d.MAP = 1; if (p.alphaTest) d.ATEST = num(p.alphaTest); if (p.fade) d.FADE = num(p.fade); if (p.double) d.DOUBLE = 1; if (p.window) d.WINDOW = 1; if (p.glass) d.GLASS = 1; if (p.foliage) d.FOLIAGE = 1; if (p.sway) d.SWAY = 1; if (p.emissive) d.EMISSIVE = num(p.emissive); if (p.beads) d.BEADS = num(p.beads); if (p.dust) d.DUST = num(p.dust); if (p.coat) d.COAT = 1; if (p.soil) d.SOIL = 1; if (p.transparent) d.TRANSP = 1;
    const nu = {}; for (const k of NUMS) { nu['n_' + k] = { value: k in d ? parseFloat(d[k]) : 0 }; if (k in d) d[k] = 'n_' + k; }
    const m = new THREE.ShaderMaterial({ name: key, glslVersion: THREE.GLSL3, defines: d, vertexShader: VS, fragmentShader: FS, side: p.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!p.transparent, depthWrite: !p.transparent, polygonOffset: !!p.decal, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: { ...G, ...nu, tA: { value: s.a }, tB: { value: s.b }, tA2: { value: s2?.a ?? null }, tB2: { value: s2?.b ?? null }, tMA: { value: T.moss.a }, tMB: { value: T.moss.b }, tMap: { value: p.map ?? null }, uTint: { value: new THREE.Color(p.tint ?? 0xffffff) } } });
    if (p.transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
    this.cache.set(key, m); return m;
  }
}
