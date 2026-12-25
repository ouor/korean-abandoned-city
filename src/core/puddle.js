import * as THREE from 'three';
import { ROAD_HALF, CROSS_HALF, groundHeight } from './layout.js';
/* 노면 셰이더의 웅덩이 식을 CPU에서 재현(발소리 재질 판정용) */
export function makePuddle(renderer, mats) {
  const N = 512, scn = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false }), m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: mats.tex.noise } }, vertexShader: 'out vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'in vec2 u; uniform sampler2D t; out vec4 o; void main(){o=textureLod(t,u,0.);}' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; scn.add(q);
  renderer.setRenderTarget(rt); renderer.render(scn, new THREE.Camera()); const D = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, D); renderer.setRenderTarget(null); rt.dispose(); m.dispose();
  const s = (u, v, c) => { const x = ((u % 1) + 1) % 1 * N | 0, y = ((v % 1) + 1) % 1 * N | 0; return D[(y * N + x) * 4 + c] / 255; };
  const level = (x, z) => { const road = groundHeight(x, z) === 0, h = s(x * .037, z * .037, 0) * .58 + s(x * .11 + .2, z * .11 + .2, 1) * .27 + s(x * .39, z * .39, 0) * .10 + .025; const ax = Math.abs(x), az = Math.abs(z), er = road ? (az < CROSS_HALF ? (ax > ROAD_HALF ? CROSS_HALF - az : 9) : ROAD_HALF - ax) : 9, e = Math.min(1, Math.max(0, (1.5 - er) / 1.35)); return h + (road ? .13 * e * e * (3 - 2 * e) : -.07); };
  const f = (x, z) => level(x, z) > .455 ? 1 : 0; f.level = level; return f;
}
