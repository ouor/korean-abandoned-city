import * as THREE from 'three';
import { COMMON, G, PROBE, VOX } from './glsl.js';
import { REGION as R } from './layout.js';
/* 실시간 전역 조명: 씬 복셀화(0.25m) → GPU 레이마칭으로 프로브 격자(1×2×1m)의 L1 SH 갱신.
   매 프레임 일부 프로브만 갱신하고 이전 결과를 다시 읽어 무한 바운스를 근사한다. */
const SX = (R.x1 - R.x0) / VOX, SY = (R.y1 - R.y0) / VOX, SZ = (R.z1 - R.z0) / VOX, SLAB = SX * SY;
export class GI {
  constructor(renderer) {
    this.r = renderer; this.vox = new Uint16Array(SX * SY * SZ); const W = PROBE.nx * PROBE.cols, H = PROBE.nz * Math.ceil(PROBE.ny / PROBE.cols); this.W = W; this.H = H;
    const mk = () => new THREE.WebGLRenderTarget(W, H, { count: 3, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.trace = mk(); this.main = mk(); this.row = 0; this.sweep = 0; const VS = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }';
    this.mT = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, uniforms: { ...G, uSeed: { value: 0 }, uRays: { value: 48 } }, depthTest: false, depthWrite: false, fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${COMMON}
uniform float uSeed; uniform int uRays;
const vec3 VS=vec3(${SX}.,${SY}.,${SZ}.);
float hh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 skyG(vec3 d){ return d.y>0.?skyBase(d):skyBase(vec3(1,0,0))*.35; }
float march(vec3 o,vec3 d,float mx,out vec3 n,out vec4 v){ vec3 p=(o-RMIN)/${VOX}; vec3 c=floor(p),s=sign(d),iv=1./max(abs(d),1e-5); vec3 t=(s*(c-p)+max(s,0.)*1.+(1.-max(s,0.))*0.)*iv; t=(mix(p-c,c+1.-p,step(0.,d)))*iv; float k=0.; n=vec3(0); mx/=${VOX}; for(int i=0;i<230;i++){ if(any(lessThan(c,vec3(0)))||any(greaterThanEqual(c,VS))) return -1.; v=texelFetch(tVox,ivec3(c),0); if(v.a>.5&&i>0) return k*${VOX}; if(k>mx) return -2.; if(t.x<t.y&&t.x<t.z){k=t.x;t.x+=iv.x;c.x+=s.x;n=vec3(-s.x,0,0);} else if(t.y<t.z){k=t.y;t.y+=iv.y;c.y+=s.y;n=vec3(0,-s.y,0);} else {k=t.z;t.z+=iv.z;c.z+=s.z;n=vec3(0,0,-s.z);} } return -2.; }
void main(){ vec2 fc=floor(gl_FragCoord.xy); float cx=floor(fc.x/PN.x),cz=floor(fc.y/PN.z); vec3 id=vec3(mod(fc.x,PN.x),cx+cz*${PROBE.cols}.,mod(fc.y,PN.z)); vec3 P=RMIN+(id+.5)/PN*(RMAX-RMIN);
 // 지면·벽에 묻힌 프로브는 살짝 밀어내거나 무효 처리
 float valid=1.; vec4 v0=texelFetch(tVox,ivec3((P-RMIN)/${VOX}),0); if(v0.a>.5){ valid=0.; vec3 of[6]=vec3[6](vec3(0,.5,0),vec3(.4,0,0),vec3(-.4,0,0),vec3(0,0,.4),vec3(0,0,-.4),vec3(0,.9,0)); for(int i=0;i<6;i++){ if(texelFetch(tVox,ivec3((P+of[i]-RMIN)/${VOX}),0).a<.5){ P+=of[i]; valid=.6; break; } } }
 if(valid<.1){ o0=o1=o2=vec4(0); return; }
 vec4 y=vec4(0); vec2 co=vec2(0); vec4 L4=vec4(0); float a0=hh(vec3(fc,uSeed))*6.2832,b0=hh(vec3(fc.yx,uSeed+7.)); float n=float(uRays);
 for(int i=0;i<uRays;i++){ float z=1.-2.*fract((float(i)+b0)/n); float ph=a0+float(i)*2.39996; float q=sqrt(max(0.,1.-z*z)); vec3 d=vec3(q*cos(ph),z,q*sin(ph)); vec3 nn; vec4 vx; float t=march(P,d,60.,nn,vx); vec3 L=vec3(0); vec4 l4=vec4(0);
  if(t<0.){ L=skyG(d); if(t<-1.5) L*=d.y>0.?.7:.4; }
  else { vec3 h=P+d*t+nn*.08; vec3 alb=vx.rgb*vx.rgb; vec4 lm; vec3 E=PI*vec3(0); { vec3 qq=h+nn*.55; vec4 a,b,c; probe(qq,a,b,c); float Y=max(a.x+dot(a.yzw,nn),a.x*.1); E=ycc(Y,b.xy*(Y/max(a.x,1e-3))); lm=max(c,0.); } L=alb*E/PI; L=mix(skyBase(vec3(0,.1,1))*.9,L,exp(-t*.0085));
   float al=dot(alb,vec3(.333)); l4=lm*al/PI; for(int k=0;k<4;k++){ vec3 l=uLPos[k].xyz-h; float dd=length(l); if(dd>uLPos[k].w) continue; l/=dd; float nl=dot(nn,l); if(nl<=0.) continue; vec3 n2; vec4 v2; float s=march(h+nn*.2,l,dd-.6,n2,v2); if(s>-1.5) continue; float at=pow(sat(1.-pow(dd/uLPos[k].w,4.)),2.)/(dd*dd+.15); if(k==0) at*=smoothstep(-.15,.45,l.y); l4[k]+=al*at*nl/PI; } }
  vec3 lc=L; float Y=.25*lc.r+.5*lc.g+.25*lc.b; vec2 cc=vec2(.5*lc.r-.5*lc.b,-.25*lc.r+.5*lc.g-.25*lc.b); 
  // 조사도 SH: E(n)=PI*(L0 + (2/3)*L1·n)  (균등 구면 표본)
  y+=vec4(Y,d*Y*2.); co+=cc; l4*=1.; L4+=l4; }
 y*=PI/n; co*=PI/n; L4*=PI/n; o0=y*valid; o1=vec4(co,1.,1.)*valid; o1.w=1.; o2=L4*valid; }` });
    this.mB = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, uniforms: { a: { value: this.trace.textures[0] }, b: { value: this.trace.textures[1] }, c: { value: this.trace.textures[2] }, k: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor,
      fragmentShader: 'precision highp float; uniform sampler2D a,b,c; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); o0=texelFetch(a,p,0); o1=texelFetch(b,p,0); o2=texelFetch(c,p,0); }' });
    this.scn = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scn.add(this.q); this.cam = new THREE.Camera();
    const rnd = this.r; rnd.setRenderTarget(this.main); rnd.setClearColor(0, 0); rnd.clear(); rnd.setRenderTarget(this.trace); rnd.clear(); rnd.setRenderTarget(null);
    G.tSH0.value = this.main.textures[0]; G.tSH1.value = this.main.textures[1]; G.tSH2.value = this.main.textures[2];
  }
  put(x, y, z, c) { const i = Math.floor((x - R.x0) / VOX), j = Math.floor((y - R.y0) / VOX), k = Math.floor((z - R.z0) / VOX); if (i < 0 || j < 0 || k < 0 || i >= SX || j >= SY || k >= SZ) return; this.vox[k * SLAB + j * SX + i] = c; }
  static enc(r, g, b) { const q = (x) => Math.round(Math.sqrt(Math.min(1, Math.max(0, x))) * 15); return (q(r) << 12) | (q(g) << 8) | (q(b) << 4) | 15; }
  addMesh(mesh, avg) {
    const g = mesh.geometry, P = g.attributes.position.array, C = g.attributes.color.array, gi = g.userData.gi, I = g.index.array;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2]; if (gi && !gi[a]) continue; const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
      const nu = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / .2)), nv = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / .2)); if (nu * nv > 4e5) continue; const cr = C[a * 4] / 255, cg = C[a * 4 + 1] / 255, cb = C[a * 4 + 2] / 255, e = GI.enc(avg[0] * cr * cr, avg[1] * cg * cg, avg[2] * cb * cb);
      // 표면 안쪽으로 살짝 밀어 두 겹 경계 문제를 줄인다
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx *= -.04 / L; ny *= -.04 / L; nz *= -.04 / L;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = i / nu, r = j / nv; if (s + r > 1.0001) break; this.put(ax + ux * s + vx * r + nx, ay + uy * s + vy * r + ny, az + uz * s + vz * r + nz, e); }
    }
  }
  fill(box, col) { const c = new THREE.Color(col), e = GI.enc(c.r * .7, c.g * .7, c.b * .7), a = box.min, b = box.max; for (let z = a.z + .12; z < b.z; z += VOX) for (let y = a.y + .12; y < b.y; y += VOX) for (let x = a.x + .12; x < b.x; x += VOX) { const i = Math.floor((x - R.x0) / VOX), j = Math.floor((y - R.y0) / VOX), k = Math.floor((z - R.z0) / VOX); if (i < 0 || j < 0 || k < 0 || i >= SX || j >= SY || k >= SZ) continue; const q = k * SLAB + j * SX + i; if (!this.vox[q]) this.vox[q] = e; } }
  upload(heightAt) {
    const e = GI.enc(.09, .088, .083), e2 = GI.enc(.15, .14, .13); for (let k = 0; k < SZ; k++) for (let i = 0; i < SX; i++) { const h = heightAt(R.x0 + (i + .5) * VOX, R.z0 + (k + .5) * VOX), J = Math.floor((h - .01 - R.y0) / VOX); for (let j = 0; j <= J; j++) this.vox[k * SLAB + j * SX + i] = h > .1 ? e2 : e; }
    const t = new THREE.Data3DTexture(this.vox, SX, SY, SZ); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedShort4444Type; t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 2; t.needsUpdate = true; G.tVox.value = t; this.tex = t;
  }
  /* rows: 이번에 갱신할 행 수, k: 혼합률 */
  update(rows, k, rays = 48) {
    const r = this.r, y = this.row, h = Math.min(rows, this.H - y); this.mT.uniforms.uSeed.value = (this.mT.uniforms.uSeed.value + 1) % 977; this.mT.uniforms.uRays.value = rays; const ac = r.autoClear; r.autoClear = false;
    for (const [m, t] of [[this.mT, this.trace], [this.mB, this.main]]) { t.scissorTest = true; t.scissor.set(0, y, this.W, h); t.viewport.set(0, 0, this.W, this.H); this.q.material = m; if (m === this.mB) { m.blendAlpha = k; } r.setRenderTarget(t); r.render(this.scn, this.cam); }
    r.setRenderTarget(null); r.autoClear = ac; this.row = y + h; if (this.row >= this.H) { this.row = 0; this.sweep++; }
  }
}
