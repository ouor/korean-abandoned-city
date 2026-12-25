import * as THREE from 'three';
import { COMMON, G } from '../core/glsl.js';
import { rng } from '../core/layout.js';
/* 카메라를 따라다니는 풀밭. 피복 지도에서 밀도·종류를 정점 셰이더가 직접 읽으므로 CPU 비용이 없다.
   칸: 0~2 잡풀 3~4 억새 5~6 갈대 7 마른 잡초대 */
function atlas() {
  const W = 256, H = 512, cv = document.createElement('canvas'); cv.width = W * 8; cv.height = H; const g = cv.getContext('2d'), r = rng(909); g.lineCap = 'round';
  const blade = (x, y, a, L, w, bend, col) => { const n = 9; let px = x, py = y; for (let i = 0; i < n; i++) { const t = i / n, nx = px + Math.sin(a) * L / n, ny = py - Math.cos(a) * L / n; g.strokeStyle = col; g.lineWidth = Math.max(.9, w * (1 - t * .85)); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; a += bend / n * (1 + t); } return [px, py, a]; };
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`; for (let c = 0; c < 8; c++) { g.save(); g.beginPath(); g.rect(c * W, 0, W, H); g.clip(); g.translate(c * W, 0);
    const dry = [.35, .6, .15, .75, .9, .7, .92, 1][c], tall = c >= 3; const n = [90, 80, 100, 62, 56, 60, 52, 50][c];
    for (let i = 0; i < n; i++) { const d = r.chance(dry), x = 128 + (r() + r() - 1) * (tall ? 74 : 104), k = .55 + .5 * i / n, col = d ? hsl(r.range(36, 46), r.range(26, 40), r.range(40, 60) * k) : hsl(r.range(52, 82), r.range(18, 30), r.range(24, 38) * k); blade(x, H + 4, (x - 128) / (tall ? 420 : 210) + r.range(-.12, .12), r.range(.35, tall ? .78 : .92) * H, tall ? r.range(3, 6) : r.range(3, 6.5), (x - 128) / 90 * r.range(.2, tall ? .9 : 1.3) + r.range(-.3, .3), col); }
    if (c === 3 || c === 4) for (let i = 0; i < 9; i++) { const x = 128 + r.range(-46, 46), [px, py, a] = blade(x, H, (x - 128) / 300 + r.range(-.05, .05), r.range(.62, .74) * H, 3, r.range(-.12, .2), hsl(42, 30, 46)); for (let k = 0; k < 34; k++) { const t = k / 34; blade(px + Math.sin(a) * t * 26, py - Math.cos(a) * t * 26, a + r.range(-.5, .75), r.range(40, 92) * (1 - t * .4), 1.6, r.range(.2, 1.1), `hsla(${r.range(34, 44)},${r.range(12, 22)}%,${r.range(46, 66)}%,.8)`); } }
    if (c === 5 || c === 6) for (let i = 0; i < 8; i++) { const x = 128 + r.range(-54, 54), [px, py, a] = blade(x, H, (x - 128) / 340, r.range(.60, .78) * H, 3.4, r.range(-.1, .18), hsl(40, 28, 40)); for (let k = 0; k < 40; k++) { const t = k / 40; blade(px + Math.sin(a) * t * 70, py - Math.cos(a) * t * 70, a + (k % 2 ? 1 : -1) * r.range(.25, .7), r.range(12, 38) * Math.sin(Math.PI * (.15 + .8 * t)), 3.2, .8, hsl(r.range(24, 34), r.range(18, 28), r.range(26, 44))); } }
    if (c === 7) for (let i = 0; i < 8; i++) { const x = 128 + r.range(-70, 70); let [px, py, a] = blade(x, H, r.range(-.15, .15), r.range(.4, .6) * H, 4, r.range(-.2, .2), hsl(28, 26, 26)); for (let k = 0; k < 16; k++) { const y = py + r() * 150, q = blade(px + r.range(-6, 6), y, r.range(-1, 1), r.range(30, 90), 2.2, r.range(-.5, .5), hsl(30, 22, r.range(24, 40))); g.fillStyle = hsl(r.range(26, 40), 26, r.range(24, 42)); g.beginPath(); g.ellipse(q[0], q[1], r.range(3, 9), r.range(3, 6), r() * 3, 0, 7); g.fill(); } }
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(96,84,52,.012)'; g.fillRect(0, 0, W, H); g.restore(); }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = THREE.ClampToEdgeWrapping; return t;
}
export function buildGrass(scene, R) {
  const tex = atlas(), out = [], r = rng(31), size = R.D.size.toFixed(1), org = R.D.origin.toFixed(1);
  // [반경, 개수, 폭, 높이배율, 앞쪽 사라짐]
  for (const [i, [rad, n, wd, hm, near]] of [[15, 30000, .60, 1, 0], [58, 62000, 1.2, 1.05, 11.5], [250, 90000, 3.6, 1.0, 48]].entries()) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, .5, 0, 1, .5, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]); const a = new Float32Array(n * 4); for (let k = 0; k < a.length; k++) a[k] = r(); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ name: 'grass', glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...G, tH: { value: R.tex.height }, tC1: { value: R.tex.c1 }, tC2: { value: R.tex.c2 }, tG: { value: tex } }, vertexShader: /* glsl */`
precision highp float; precision highp sampler2D; in vec4 s; uniform sampler2D tH,tC1,tC2; uniform vec3 uCam; uniform float uTime,uWind; out vec2 vUv; out vec3 vP; out vec4 vT; flat out vec3 vB;
float hgt(vec2 p){ vec2 f=(p-(${org}))/${R.D.cell.toFixed(1)}; ivec2 i=ivec2(floor(f)); f-=vec2(i); return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y); }
void main(){ const float Rr=${rad.toFixed(1)}; vec2 p=mod(s.xy*2.*Rr-uCam.xz,2.*Rr)-Rr+uCam.xz; vec2 dv=p-uCam.xz; float d=length(dv); vec2 cu=(p-(${org}))/${size}+${(.5 / R.N).toFixed(7)}; vec3 c1=textureLod(tC1,cu,0.).rgb,c2=textureLod(tC2,cu,0.).rgb; float den=c1.r; float h1=fract(s.z*57.31+s.x*13.7),h2=fract(s.w*91.7+s.y*7.3);
 float keep=step(h1*.92+.05,den)*smoothstep(Rr,Rr*.82,d)${near ? `*smoothstep(${near.toFixed(1)},${(near * 1.35).toFixed(1)},d+h2*${(near * .2).toFixed(1)})` : ''}; float k=c2.r+(h2-.5)*.12; float cell=k<.27?floor(s.z*3.):(k<.52?(h2<.2?floor(s.z*3.):3.+floor(s.z*2.)):(k<.78?(h2<.15?1.:5.+floor(s.z*2.)):(h2<.45?7.:(h2<.7?1.:3.+floor(s.z*2.)))));
 float H=(cell<2.5?.52:(cell<4.5?1.55:(cell<6.5?2.05:.95)))*(.55+.75*s.w)*(.45+.75*den)*${hm.toFixed(2)}; float W=${wd.toFixed(2)}*(.7+.6*s.z)*(cell<2.5?.8:1.); if(keep<.5||d>Rr){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float an=s.z*6.2832; vec2 ax=${i === 2 ? 'normalize(vec2(-dv.y,dv.x)+vec2(cos(an),sin(an))*d*.35)' : 'vec2(cos(an),sin(an))'}; float y=hgt(p); vec3 q=vec3(p.x,y-.04,p.y); float t=position.y; float sw=sin(uTime*1.7+p.x*.35+p.y*.27+s.w*2.)*.5+sin(uTime*.6+p.x*.06)*.8; vec2 wd=vec2(.9,.4)*(.05+.20*uWind)*(.6+sw)*H*t*t; vec2 lean=(vec2(s.w,s.z)-.5)*.5*H*t; q.xz+=ax*position.x*W*.5+wd+lean; q.y+=t*H*(1.-.12*uWind*max(sw,0.)); 
 vP=q; vUv=vec2((cell+.03+.94*(position.x*.5+.5))/8.,t*.985+.005); vT=vec4(t,h1,den,H); vB=vec3(s.w,h2,c2.g); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`, fragmentShader: /* glsl */`
precision highp float; precision highp sampler3D; in vec2 vUv; in vec3 vP; in vec4 vT; flat in vec3 vB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
uniform sampler2D tG; uniform float uPlanar;
void main(){ if(uPlanar>.5&&vP.y<uPlaneY) discard; vec4 c=texture(tG,vUv); float D=distance(vP,uCam); if(c.a<mix(.42,.22,smoothstep(8.,80.,D))+.12*(ign(gl_FragCoord.xy)-.5)) discard; vec3 alb=c.rgb/max(c.a,.02); alb=min(alb,vec3(1.)); alb*=alb; vec4 nB=texture(tNoise,vP.xz*.021+.2); alb*=mix(vec3(.66,.68,.58),vec3(1.0,.90,.74),sat(nB.g*1.5-.25))*(.65+.6*vB.x)*.80; float ao=mix(.22,1.,smoothstep(0.,.75,vT.x)); ao=mix(ao,1.,smoothstep(60.,220.,D)*.35); vec3 E=PI*skyBase(vec3(0,.6,0))*.80*1.5*(1.+uFlash*3.2)*mix(vB.z,1.,.3); vec3 V=normalize(uCam-vP); float spk=pow(1.-abs(V.y),3.)*.035*vT.x; vec3 col=E/PI*alb*ao*.92+skyBase(vec3(0,.4,0))*spk*ao; for(int i=0;i<4;i++){ vec3 l=uLPos[i].xyz-vP; float d2=dot(l,l); if(d2<uLPos[i].w*uLPos[i].w) col+=alb*uLCol[i]*uLI[i]*.2/(d2+.3); } o0=vec4(applyFog(col,vP),1.); o1=vec4(.5,1.,.5,.25); }` });
    const q = new THREE.Mesh(g, m); q.name = i === 1 ? 'grass' : 'grass_np'; q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 1; scene.add(q); out.push(q);
  }
  return out;
}
