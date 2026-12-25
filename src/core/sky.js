import * as THREE from 'three';
import { COMMON, G } from './glsl.js';
import { REGION as R } from './layout.js';
export function makeSky(scene) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...G }, side: THREE.BackSide, depthWrite: false, vertexShader: 'out vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }', fragmentShader: `precision highp float; precision highp sampler3D; in vec3 d; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${COMMON} void main(){ vec3 q=normalize(d); vec3 c=skyFull(q); c=mix(fogCol(q),c,smoothstep(.0,.30,q.y)); o0=vec4(c,1.); o1=vec4(.5,.5,.5,0.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = 5; scene.add(s); return s;
}
/* 위에서 내려다본 높이맵: 어디에 비가 닿는지(처마 밑·실내는 마른다), 물튀김 높이 */
export function bakeRainOcc(renderer, scene, meshes, layout) {
  const W = 2048, H = 2560, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: `out float h; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; vec2 u=(w.xz-vec2(${R.x0}.,${R.z0}.))/vec2(${R.x1 - R.x0}.,${R.z1 - R.z0}.); gl_Position=vec4(u*2.-1.,1.-(w.y+2.)/45.*2.,1.); }`, fragmentShader: 'in float h; out vec4 o; void main(){ o=vec4(h,0,0,1); }' });
  const s = new THREE.Scene(); for (const q of meshes) { const c = new THREE.Mesh(q.geometry, m); c.frustumCulled = false; s.add(c); }
  // 지면
  const g = new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0, 512, 640); g.rotateX(-Math.PI / 2); g.translate((R.x0 + R.x1) / 2, 0, (R.z0 + R.z1) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, layout.groundHeight(p.getX(i), p.getZ(i))); const gm = new THREE.Mesh(g, m); gm.frustumCulled = false; s.add(gm);
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); g.dispose(); G.tRainOcc.value = rt.texture;
  // CPU 사본(드립·스플래시용)은 필요 없음: 셰이더에서 조회
}
export function bakeEnv(renderer, scene, p) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cc = new THREE.CubeCamera(.2, 900, rt); cc.position.set(...p); G.uPlaneY.value = 0; const cam = G.uCam.value.clone(), li = G.uLI.value.clone(); G.uCam.value.set(...p); G.uLI.value.set(0, 0, 0, 0); cc.updateMatrixWorld(); cc.update(renderer, scene); G.uCam.value.copy(cam); G.uLI.value.copy(li); G.tEnv.value = rt.texture; G.uEnvOn.value = 1;
}
