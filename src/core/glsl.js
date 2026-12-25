import * as THREE from 'three';
import { REGION, LIGHTS } from './layout.js';
// 모든 재질이 공유하는 전역 유니폼
const V4 = () => new THREE.Vector4();
export const G = {
  uTime: { value: 0 }, uFrame: { value: 0 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(.3, .5, -1).normalize() }, uCam: { value: new THREE.Vector3() }, uSky: { value: 1 }, uWind: { value: 0 },
  tNoise: { value: null }, tSH0: { value: null }, tSH1: { value: null }, tSH2: { value: null }, tVox: { value: null }, tRainOcc: { value: null }, tEnv: { value: null }, uEnvOn: { value: 0 }, uGiOn: { value: 1 },
  uLPos: { value: LIGHTS.map(l => new THREE.Vector4(...l.pos, l.range)) }, uLCol: { value: LIGHTS.map(l => new THREE.Vector3(...l.color).multiplyScalar(l.power)) }, uLI: { value: new THREE.Vector4(1, 1, 1, 1) },
  uPlanar: { value: 0 }, uPlaneY: { value: 0 }, uRO: { value: new THREE.Vector4(REGION.x0, REGION.z0, REGION.x1 - REGION.x0, REGION.z1 - REGION.z0) }, uFogD: { value: .0066 },
};
export const PROBE = { nx: 128, ny: 12, nz: 160, cols: 4, dy: 2 };
export const VOX = .25;
const R = REGION, f = (x) => Number(x).toFixed(4);
export const COMMON = /* glsl */`
#define PI 3.14159265
uniform float uTime,uFlash,uSky,uGiOn,uEnvOn,uFogD,uFrame; uniform vec3 uCam,uFlashDir; uniform sampler2D tNoise,tSH0,tSH1,tSH2,tRainOcc; uniform samplerCube tEnv; uniform highp sampler3D tVox;
uniform vec4 uRO; uniform float uPlaneY; uniform vec4 uLPos[4]; uniform vec3 uLCol[4]; uniform vec4 uLI;
const vec3 RMIN=vec3(${f(R.x0)},${f(R.y0)},${f(R.z0)}), RMAX=vec3(${f(R.x1)},${f(R.y1)},${f(R.z1)});
const vec3 LUMA=vec3(.2126,.7152,.0722);
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))); }
// ---- 하늘: 낮게 깔린 먹구름. CIE 흐린 하늘 분포 + 구름 디테일
vec3 skyBase(vec3 d){ float s=max(d.y,0.); float L=mix(.40,1.08,pow(s,.72)); vec3 c=mix(vec3(.80,.90,.985),vec3(.80,.895,1.),s); return c*L*uSky; }
vec3 skyFull(vec3 d){
  vec3 b=skyBase(d); if(d.y<=0.) return b;
  vec2 p=d.xz/(d.y+.16); vec2 w=vec2(uTime*.0032,uTime*.0011);
  float n1=texture(tNoise,p*.055+w).r, n2=texture(tNoise,p*.13+w*2.1+.3).g, n3=texture(tNoise,p*.31+w*3.+n1*.12).r; float n=n1*.55+n2*.30+n3*.15;
  float dark=smoothstep(.38,.66,n), wisp=smoothstep(.45,.75,n3*.6+n2*.4); float hz=smoothstep(.02,.32,d.y);
  vec3 c=b*mix(1.,mix(1.24,.50,dark)*(1.+.14*wisp),hz);
  float fl=pow(max(dot(d,uFlashDir),0.),3.); c+=vec3(.75,.86,1.)*uFlash*(1.2+7.*fl)*mix(.6,1.5,1.-dark); return c; }
// ---- 안개: 높이 감쇠 + 하늘 지평선색
vec3 fogCol(vec3 d){ return skyBase(vec3(d.x,.10+max(d.y,0.)*.35,d.z))*.92+vec3(.75,.86,1.)*uFlash*(.8+2.2*pow(max(dot(d,uFlashDir),0.),3.)); }
float fogT(vec3 c,vec3 p){ vec3 v=p-c; float D=length(v), H=34.; float dh=v.y/H; float k=abs(dh)<1e-3?1.:(1.-exp(-dh))/dh; float od=uFogD*exp(-max(c.y,0.)/H)*D*k; od*=1.+.5*smoothstep(20.,110.,D); return exp(-od); }

// ---- 비 노출도 (상공 높이맵: 읍내는 고정, 바깥은 카메라를 따라다닌다). 맵 밖은 완전히 열린 하늘로 본다
float rainHit(vec2 xz){ vec2 u=(xz-uRO.xy)/uRO.zw; if(any(lessThan(u,vec2(.002)))||any(greaterThan(u,vec2(.998)))) return -50.; return textureLod(tRainOcc,u,0.).r; }
float inR(vec3 P){ return smoothstep(0.,6.,min(min(P.x-RMIN.x,RMAX.x-P.x),min(P.z-RMIN.z,RMAX.z-P.z))); }
// 광역의 하늘 가시율: 높이맵 지평선 + 머리 위 덮임(처마·숲지붕·다리 밑)
float openO(vec3 P,vec3 N){ vec2 b=P.xz+N.xz*.35; float o=0.,j=ign(floor(P.xz*48.))*1.047; for(int i=0;i<6;i++){ float a=float(i)*1.0472+j,r=(i&1)==0?1.1:4.2; float h=rainHit(b+vec2(cos(a),sin(a))*r)-P.y-.12; o+=sat(h/(r*1.15)); } float c=step(P.y+.7,rainHit(b)); return sat(1.-o*.135)*mix(1.,.55,c); }
// ---- 프로브 GI (YCoCg L1 SH, 아틀라스)
const vec3 PN=vec3(${f(PROBE.nx)},${f(PROBE.ny)},${f(PROBE.nz)});
vec2 pAtl(vec2 xz,float y){ return (xz+vec2(mod(y,${f(PROBE.cols)})*PN.x,floor(y/${f(PROBE.cols)})*PN.z))/vec2(${f(PROBE.nx * PROBE.cols)},${f(PROBE.nz * Math.ceil(PROBE.ny / PROBE.cols))}); }
void probe(vec3 P,out vec4 s0,out vec4 s1,out vec4 s2){ vec3 g=(P-RMIN)/(RMAX-RMIN)*PN; g=clamp(g,vec3(.5),PN-.5); float y=g.y-.5,y0=floor(y),fy=y-y0; float y1=min(y0+1.,PN.y-1.); vec2 a=pAtl(g.xz,y0),b=pAtl(g.xz,y1);
  s0=mix(texture(tSH0,a),texture(tSH0,b),fy); s1=mix(texture(tSH1,a),texture(tSH1,b),fy); s2=mix(texture(tSH2,a),texture(tSH2,b),fy); float w=max(s1.z,1e-3); s0/=w; s1/=w; s2/=w; }
vec3 ycc(float Y,vec2 c){ float t=Y-c.y; return max(vec3(t+c.x,Y+c.y,t-c.x),0.); }
// 조사도 E. lamp = 인공광 4개의 간접 조사도
vec3 giE(vec3 P,vec3 N,out vec4 lamp){ vec3 q=P+N*.62; vec4 a,b,c; probe(q,a,b,c); float edge=inR(P); float Y=max(a.x+dot(a.yzw,N),a.x*.12);
  vec3 out0=PI*skyBase(vec3(0,.6,0))*(vec3(.46+.40*N.y)+vec3(.062,.052,.036)*(1.-N.y)); if(edge<1.) out0*=openO(P,N); vec3 E=mix(out0,ycc(Y,b.xy*(Y/max(a.x,1e-3))),edge*uGiOn); lamp=max(c,0.)*uLI*edge; float fl=1.+max(dot(N,uFlashDir),0.)*2.; return E*1.5*(1.+uFlash*3.2*fl); }
float skyVis(vec3 P,vec3 R,vec3 N){ float ed=inR(P); if(ed<=0.) return .285*mix(1.,.55,step(P.y+.7,rainHit(P.xz+N.xz*.35))); vec4 a,b,c; probe(P+N*.5,a,b,c); float Y=a.x+dot(a.yzw,R)*1.1; return max(Y,.02); }
// ---- 복셀 그림자 광선
float voxShadow(vec3 a,vec3 b,float j){ vec3 d=b-a; float L=length(d); d/=L; float st=.22, t=.35+j*st; for(int i=0;i<90;i++){ if(t>L-.7) break; vec3 u=(a+d*t-RMIN)/(RMAX-RMIN); if(texture(tVox,u).a>.5) return 0.; t+=st; } return 1.; }
float rainExposure(vec3 P,vec3 N){ vec3 q=P+N*.22; float e=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.22; e+=smoothstep(-.35,-.05,q.y-rainHit(q.xz+o)); } return e*.25; }
// 지붕 밑의 공기는 하늘빛을 덜 산란한다 → 실내가 뿌옇지 않게
float fogLit(vec3 p){ float d=distance(p,uCam); if(d>45.) return 1.; float a=smoothstep(.5,1.2,rainHit(p.xz)-p.y),b=smoothstep(.5,1.2,rainHit(uCam.xz)-abs(uCam.y)); return 1.-.45*a-.47*b; }
vec3 applyFog(vec3 col,vec3 p){ float T=fogT(uCam,p); return col*T+fogCol(normalize(p-uCam))*(1.-T)*fogLit(p); }
float D_GGX(float a,float nh){ float a2=a*a,d=(nh*a2-nh)*nh+1.; return a2/(PI*d*d+1e-6); }
float V_Sm(float a,float nv,float nl){ float a2=a*a; return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5); }
vec3 envBRDF(vec3 f0,float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 ab=vec2(-1.04,1.04)*a+q.zw; return f0*ab.x+ab.y; }
// 직접광 4개
void lampDirect(vec3 P,vec3 N,vec3 V,float rough,vec3 f0,float jit,inout vec3 dif,inout vec3 spc){ for(int i=0;i<4;i++){ vec3 l=uLPos[i].xyz-P; float d2=dot(l,l),rg=uLPos[i].w; if(d2>rg*rg||uLI[i]<.002) continue; float d=sqrt(d2); l/=d; float nl=dot(N,l); if(nl<=0.) continue; float at=pow(sat(1.-pow(d/rg,4.)),2.)/(d2+.15); if(i==0) at*=smoothstep(-.15,.45,l.y); if(i==2) at*=.35+.65*sat(1.-abs(l.y)); float sh=voxShadow(P+N*.12,uLPos[i].xyz,jit); if(sh<=0.) continue; vec3 E=uLCol[i]*uLI[i]*at*nl; dif+=E/PI; vec3 h=normalize(l+V); float a=max(rough*rough,.02); spc+=E*D_GGX(a,sat(dot(N,h)))*V_Sm(a,sat(dot(N,V))+1e-3,nl)*(f0+(1.-f0)*pow(1.-sat(dot(V,h)),5.)); } }
`;
export function shared(extra = {}) { return { ...G, ...extra }; }
