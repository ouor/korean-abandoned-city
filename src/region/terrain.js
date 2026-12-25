import * as THREE from 'three';
import { COMMON, G } from '../core/glsl.js';
import { SURF } from '../core/materials.js';
/* 사분트리 지형: 노드마다 64×64 격자. 128m(2m) → 256 → 512. 가장자리는 치마로 이음새를 가린다. */
const Q = 64, LEAF = 128, ROOT = 512;
export class Terrain {
  constructor(scene, region, mats) {
    this.R = region; this.scene = scene; this.nodes = new Map(); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.name = 'terrain'; scene.add(this.group); const T = mats.tex;
    const n = Q + 1, I = []; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const base = n * n, ring = []; for (let i = 0; i < Q; i++) ring.push(i); for (let j = 0; j < Q; j++) ring.push(j * n + Q); for (let i = Q; i > 0; i--) ring.push(Q * n + i); for (let j = Q; j > 0; j--) ring.push(j * n); this.ring = ring; const m = ring.length; for (let k = 0; k < m; k++) { const a = ring[k], b = ring[(k + 1) % m], c = base + k, d = base + (k + 1) % m; I.push(a, b, c, b, d, c); } this.index = new THREE.BufferAttribute(new Uint16Array(I), 1);
    this.mat = new THREE.ShaderMaterial({ name: 'terrain', glslVersion: THREE.GLSL3, uniforms: { ...G, tC1: { value: region.tex.c1 }, tC2: { value: region.tex.c2 }, aD: { value: T.dirt.a }, bD: { value: T.dirt.b }, aM: { value: T.moss.a }, aR: { value: T.granite.a }, bR: { value: T.concrete.b } }, vertexShader: 'out vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: /* glsl */`
precision highp float; precision highp sampler3D; in vec3 vP,vN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
${SURF}
uniform sampler2D tC1,tC2,aD,bD,aM,aR,bR; uniform float uPlanar;
void main(){ if(uPlanar>.5&&vP.y<uPlaneY+.02) discard;
 vec3 P=vP,Ng=normalize(vN),V=normalize(uCam-P); float D=length(uCam-P); vec2 p=P.xz; vec2 cu=(p-(${region.D.origin.toFixed(1)}))/${region.D.size.toFixed(1)}+.5/${region.N.toFixed(1)}; 
 vec4 nA=texture(tNoise,p*.0037),nB=texture(tNoise,p*.021+.2),nC=texture(tNoise,p*.13),nD=texture(tNoise,p*.73); vec2 wb=(nC.rg-.5)*2.4/${region.D.size.toFixed(1)}; vec3 c1=texture(tC1,cu+wb).rgb,c2=texture(tC2,cu+wb).rgb; float grass=c1.r,forest=c1.g,wetl=c1.b,kd=c2.r,opn=c2.g,bare=c2.b; float sl=1.-Ng.y;
 bool steep=Ng.y<.72; vec2 u=p; vec4 dA=texture(aD,u*.55),dB=texture(bD,u*.55); vec4 dA2=texture(aD,u*.13+.3); vec3 soil=dA.rgb*dA.rgb*(.6+.8*nB.r)*(.7+.6*dA2.g);
 vec4 mA=texture(aM,u*.8); vec3 moss=mA.rgb*mA.rgb; float fineG=nD.r*.6+nC.g*.4;
 // 풀바닥: 마른 짚빛과 어두운 풀빛이 얼룩진 가을 들
 vec3 dry=mix(vec3(.105,.082,.042),vec3(.21,.172,.095),fineG),grn=mix(vec3(.022,.030,.010),vec3(.070,.082,.027),fineG); float dg=sat(.35+1.3*(nB.g-.5)+.9*(nA.r-.5)+(kd>.8?.35:0.)+(kd>.3&&kd<.55?.25:0.)); vec3 gcol=mix(grn,dry,dg); gcol*=.55+.75*nD.g; 
 gcol*=1.+.5*smoothstep(40.,260.,D)*smoothstep(.4,.8,grass); float gk=sat(grass*1.7+.30+.5*(nC.r-.5)); vec3 alb=mix(soil*vec3(1.05,1.,.92),gcol,smoothstep(.18,.62,gk+.25*(nD.b-.4)));
 // 숲바닥: 갈잎. 멀리서는 숲지붕 색으로 바뀐다
 vec3 lit=mix(vec3(.040,.026,.014),vec3(.115,.070,.034),nD.r*.7+nC.b*.3)*(.6+.7*nD.g); alb=mix(alb,lit,smoothstep(.15,.6,forest)); float can=smoothstep(.2,.6,forest+.35*(nC.r-.5))*smoothstep(90.,330.,D); vec3 cc=mix(vec3(.020,.030,.016),vec3(.066,.055,.030),smoothstep(.40,.62,nA.g*.4+nB.r*.6)); cc*=.45+1.1*nC.g*nC.g*2.; alb=mix(alb,cc,can);
 // 바위와 절개면
 float rk=smoothstep(.26,.42,sl+.10*(nC.r-.5))*(1.-.75*smoothstep(.3,.7,forest)); vec2 ru=abs(Ng.x)>abs(Ng.z)?P.zy:P.xy; vec4 rA=texture(aR,ru*.18),rB=texture(bR,ru*.21); vec3 rock=rA.rgb*rA.rgb*vec3(.50,.45,.38)*(.45+.9*nB.g); rock=mix(rock,soil*1.2,smoothstep(.45,.65,nC.g)); alb=mix(alb,rock,rk);
 vec2 cutN=vec2(0); if(rk>.01){ vec2 tx=abs(Ng.x)>abs(Ng.z)?vec2(0.,1.):vec2(1.,0.); float cx=ru.x; // 가로축
  vec4 gA=texture(tNoise,vec2(cx*.17,P.y*.021)+.1),gA2=texture(tNoise,vec2((cx+.22)*.17,P.y*.021)+.1),gB=texture(tNoise,vec2(cx*.58,P.y*.085)+.4),gB2=texture(tNoise,vec2((cx+.09)*.58,P.y*.085)+.4);
  float sy=P.y+cx*.24+(nB.r-.5)*5.; vec4 sA=texture(tNoise,vec2(cx*.05,sy*.36)); float jt=1.-smoothstep(.0,.045,abs(sA.g-.5)),jv=1.-smoothstep(.0,.03,abs(texture(tNoise,vec2(cx*.33+sy*.05,sy*.07)).b-.5));
  float hard=smoothstep(.50,.60,nC.g*.45+sA.r*.55),rill=smoothstep(.42,.60,gA.r*.65+gB.r*.35);
  vec3 ms1=mix(vec3(.105,.070,.040),vec3(.235,.178,.118),sat(rA.g*.6+gB.g*.7-.2))*(.62+.62*rA.r),hr=mix(vec3(.060,.056,.050),vec3(.205,.190,.165),sat(rA.r*.9+sA.b*.5-.25))*(1.-.62*max(jt,jv*.8));
  vec3 cv=mix(ms1,hr,hard); cv*=mix(1.,.56,rill*(1.-.5*hard)); cv*=.72+.56*nD.r;
  float vg=smoothstep(.50,.60,nB.g*.42+nC.b*.38+nD.g*.20+.10*rill)*(1.-smoothstep(.40,.56,sl)*.7); cv=mix(cv,mix(moss*.9,gcol,.55),vg*.85); alb=mix(alb,cv*1.45,rk);
  float dg1=(gA2.r-gA.r)*7.+(gB2.r-gB.r)*3.5; cutN=tx*dg1*rk*(1.-.6*vg)*smoothstep(260.,60.,D); }
 alb=mix(alb,mix(soil,vec3(.115,.100,.078)*(.6+.7*nD.r),.5),bare*(1.-rk)*.8); float ms=smoothstep(.55,.72,nB.b*.0+nC.g*.6+nD.r*.4)*(.25+.5*forest)*(1.-bare); alb=mix(alb,moss*1.1,ms*.6*(1.-can));
 // 물기: 낮은 곳에 고인 물
 float ex=rainExposure(P,Ng); float lv=nC.r*.35+nB.g*.35+(1.-dA.a)*.10+nD.g*.06; float pud=smoothstep(.60,.64,lv+.34*wetl-.10*sl*8.+.05*bare)*(1.-smoothstep(.02,.07,sl))*ex*(1.-can); float film=smoothstep(.46,.60,lv+.34*wetl)*ex;
 alb*=mix(.92,.50,ex*(1.-.4*can)); alb=mix(alb,vec3(.018,.017,.012),pud*.75); float rough=mix(.92,.55,film*.7); rough=mix(rough,.05,pud); float dryk=max(rk,smoothstep(.10,.24,sl)*.7); rough=mix(rough,.92,dryk*.85); 
 vec3 tn=mix(decN(dB,1.4),vec3((nD.rg-.5)*1.6,1.),.4*smoothstep(.2,.6,gk)); vec2 nn=vec2(tn.x,-tn.y)*(1.-pud)*smoothstep(90.,12.,D)*(1.-.5*film); if(rk>.3){ vec3 rn=decN(rB,1.6); nn=mix(nn,rn.xy*.9,rk); } nn+=cutN; vec2 cn=(vec2(texture(tNoise,p*.13+.006).g,texture(tNoise,p*.13+vec2(0.,.006)).g)-nC.g)*-9.; nn+=cn*can;
 nn+=pud*(vec2(texture(tNoise,p*.9+uTime*.05).r,texture(tNoise,p*.9-uTime*.043+.4).g)-.5)*.05;
 vec3 N=normalize(Ng+vec3(nn.x,0.,nn.y)); float nv=sat(dot(N,V))+1e-3; vec3 F0=vec3(mix(.03,.022,ex)); vec4 lp; vec3 E=giE(P,normalize(mix(Ng,N,.8)),lp)*mix(opn,1.,.25); E*=1.-.55*smoothstep(.2,.7,forest)*(1.-can)-.25*smoothstep(.4,.9,grass)*smoothstep(60.,20.,D); 
 vec3 R=reflect(-V,N); R.y=max(R.y,.03); vec3 sp=envSpec(P,Ng,R,rough)*opn*(1.-.72*dryk); vec3 dd=vec3(0),ds=vec3(0); lampDirect(P,N,V,max(rough,.1),F0,ign(gl_FragCoord.xy),dd,ds); vec3 El=lp.x*uLCol[0]+lp.y*uLCol[1]+lp.z*uLCol[2]+lp.w*uLCol[3];
 vec3 col=((E+El)/PI+dd)*alb+sp*envBRDF(F0,rough,nv)*(1.-.7*can)+ds; col=applyFog(col,P); o0=vec4(col,1.); o1=vec4(N*.5+.5,1.-.8*pud); }` });
  }
  key(s, i, j) { return s + '|' + i + '|' + j; }
  bounds(s, i, j) { const k = this.key(s, i, j); this.bb ??= new Map(); let b = this.bb.get(k); if (!b) { const x = i * s, z = j * s; let lo = 1e9, hi = -1e9; for (let a = 0; a <= 8; a++) for (let c = 0; c <= 8; c++) { const h = this.R.height(x + a * s / 8, z + c * s / 8); lo = Math.min(lo, h); hi = Math.max(hi, h); } b = [lo, hi]; this.bb.set(k, b); } return b; }
  make(s, i, j) {
    const R = this.R, n = Q + 1, st = s / Q, x0 = i * s, z0 = j * s, m = this.ring.length, P = new Float32Array((n * n + m) * 3), Nn = new Int8Array((n * n + m) * 4), H = new Float32Array((n + 2) * (n + 2)); for (let b = 0; b < n + 2; b++) for (let a = 0; a < n + 2; a++) H[b * (n + 2) + a] = R.height(x0 + (a - 1) * st, z0 + (b - 1) * st);
    let lo = 1e9, hi = -1e9; const drop = st > 2 ? .10 * st : 0; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const q = (b + 1) * (n + 2) + a + 1, k = b * n + a, h = H[q]; P[k * 3] = x0 + a * st; P[k * 3 + 1] = h - drop; P[k * 3 + 2] = z0 + b * st; const dx = H[q - 1] - H[q + 1], dz = H[q - n - 2] - H[q + n + 2], l = 127 / Math.hypot(dx, 2 * st, dz); Nn[k * 4] = dx * l; Nn[k * 4 + 1] = 2 * st * l; Nn[k * 4 + 2] = dz * l; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    this.ring.forEach((r, k) => { const o = n * n + k; P[o * 3] = P[r * 3]; P[o * 3 + 1] = P[r * 3 + 1] - st * 2.5; P[o * 3 + 2] = P[r * 3 + 2]; Nn.copyWithin(o * 4, r * 4, r * 4 + 4); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 4, true)); g.setIndex(this.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + s / 2, (lo + hi) / 2, z0 + s / 2), Math.hypot(s * .71, (hi - lo) / 2 + 4));
    const q = new THREE.Mesh(g, this.mat); q.matrixAutoUpdate = false; q.name = 'terrain'; q.renderOrder = 3; q.layers.enable(1); this.group.add(q); return q;
  }
  update(cam, range, budget = 3) {
    const want = [], cx = cam.x, cz = cam.z; const rec = (s, i, j) => { const x = i * s, z = j * s, dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s), [lo, hi] = this.bounds(s, i, j), dy = Math.max(lo - cam.y, 0, cam.y - hi), d = Math.hypot(dx, dz, dy); if (d > range) return; if (s > LEAF && d < s * .85) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) rec(s / 2, i * 2 + a, j * 2 + b); } else want.push([d, s, i, j]); };
    const h = this.R.D.size / 2 / ROOT; for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) rec(ROOT, i, j); want.sort((a, b) => a[0] - b[0]); const vis = new Set(); let miss = false; for (const [, s, i, j] of want) { const k = this.key(s, i, j); let n = this.nodes.get(k); if (!n && budget-- > 0) { n = this.make(s, i, j); this.nodes.set(k, n); } if (n) vis.add(n); else miss = true; }
    if (!miss || !this.last) { for (const n of this.nodes.values()) n.visible = vis.has(n); this.last = 1; } if (this.nodes.size > 420) for (const [k, n] of this.nodes) { if (!n.visible) { this.group.remove(n); n.geometry.dispose(); this.nodes.delete(k); if (this.nodes.size < 320) break; } } return miss;
  }
}
