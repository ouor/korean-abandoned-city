import * as THREE from 'three';
import { G } from '../core/glsl.js';
import { REGION as RG } from '../core/layout.js';
import { Terrain } from './terrain.js'; import { buildRoads } from './roads.js'; import { buildWater } from './water.js'; import { buildGrass } from './grass.js'; import { TOWN, inTown } from './region.js';
/* 광역 실행기: 지형 스트리밍, 거리 컬링, 움직이는 비 차폐맵, 안개, 반사 평면 선택 */
const RANGE = { interiors: 90, props: 190, vehicles: 420, vegetation: 170, signs: 520, buildings: 1600, ground: 500 }, W = 128, H = 160;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class World {
  constructor(ctx, meshes) {
    this.ctx = ctx; const { scene, region, mats, renderer } = ctx; this.R = region; this.r = renderer; this.scene = scene; this.meshes = meshes; this.terrain = new Terrain(scene, region, mats); this.roads = buildRoads(scene, region, mats); this.water = buildWater(scene, region); this.grass = buildGrass(scene, region); G.reflect = [this.roads.U, this.water.U];
    this.rate([...meshes, ...this.roads.meshes]);
    renderer.getContext().getExtension('OES_texture_float_linear'); this.occ = new THREE.WebGLRenderTarget(2048, 2560, { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.townOcc = G.tRainOcc.value; this.townRO = new THREE.Vector4(RG.x0, RG.z0, RG.x1 - RG.x0, RG.z1 - RG.z0); G.uRO.value.copy(this.townRO);
    this.occM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'out float h; void main(){ vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\n w=instanceMatrix*w;\n#endif\n w=modelMatrix*w; h=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'in float h; out vec4 o; void main(){ o=vec4(h,0,0,1); }' });
    this.occC = new THREE.OrthographicCamera(W / 2, -W / 2, H / 2, -H / 2, 1, 700); this.occC.up.set(0, 0, 1); this.occC.layers.set(1); this.c = null; this.last = new THREE.Vector3(1e9, 0, 0); this.fog = -1; this.t = 0;
  }
  rate(list) { for (const m of list) { m.userData.range ??= RANGE[m.name.split(':')[0]] ?? 500; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); } }
  /* 플레이 중에 만들어진 물체를 더한다. 다음 갱신 때 거리 판정과 비 차폐를 다시 한다 */
  add(list) { this.rate(list); this.meshes.push(...list); this.dirty = true; }
  bakeOcc(x, z) { const c = this.occC, y = Math.max(60, this.R.height(x, z) + 120); c.position.set(x, y, z); c.lookAt(x, y - 1, z); c.updateMatrixWorld(); c.updateProjectionMatrix(); const r = this.r, s = this.scene, rt = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; s.overrideMaterial = this.occM; r.setRenderTarget(this.occ); r.setClearColor(0, 1); r.render(s, c); s.overrideMaterial = null; r.setRenderTarget(rt); r.autoClear = ac; G.tRainOcc.value = this.occ.texture; G.uRO.value.set(x - W / 2, z - H / 2, W, H); this.c = [x, z]; }
  cull(p, far) { for (const m of this.meshes) { const s = m.geometry.boundingSphere, d = Math.hypot(s.center.x - p.x, s.center.y - p.y, s.center.z - p.z) - s.radius; m.visible = d < Math.min(m.userData.range, far); } for (const m of this.roads.meshes) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(p) - s.radius < Math.min(1500, far); } for (const f of this.ctx.cullers) f(p, far); }
  /* now=true: 순간이동·촬영 직후 모든 스트리밍을 즉시 맞춘다 */
  update(dt, cam, now = false) {
    const p = cam.position, R = this.R, dx = Math.max(TOWN.x0 - p.x, 0, p.x - TOWN.x1), dz = Math.max(TOWN.z0 - p.z, 0, p.z - TOWN.z1), out = Math.hypot(dx, dz), cv = R.cover(p.x, p.z), jump = this.last.distanceTo(p) > 40; now ||= jump;
    const tf = .0066 + (.00135 + .0016 * cv.forest - .0066) * ss(0, 150, out); this.fog = this.fog < 0 || now ? tf : this.fog + (tf - this.fog) * Math.min(1, dt * .8); G.uFogD.value = this.fog; const far = Math.min(3200, 5.0 / (this.fog * 1.5) * Math.exp(Math.min(3, Math.max(0, p.y - 4) / 34)));
    const inR = p.x > RG.x0 && p.x < RG.x1 && p.z > RG.z0 && p.z < RG.z1; this.gi = p.x > RG.x0 - 90 && p.x < RG.x1 + 90 && p.z > RG.z0 - 90 && p.z < RG.z1 + 90;
    this.miss = this.terrain.update(p, far, now ? 1e3 : 2);
    if (now || this.dirty || this.last.distanceTo(p) > 5) { this.cull(p, far); this.last.copy(p); if (this.dirty && this.c) this.c[0] = 1e9; this.dirty = false; }
    if (inR) { if (this.c) { G.tRainOcc.value = this.townOcc; G.uRO.value.copy(this.townRO); this.c = null; } } else if (now || !this.c || Math.hypot(this.c[0] - p.x, this.c[1] - p.z) > 16) this.bakeOcc(p.x, p.z);
    const y = R.plane(p.x, p.y, p.z); this.py = now || this.py === undefined || Math.abs(y - this.py) > .8 ? y : this.py + (y - this.py) * Math.min(1, dt * 12); G.uPlaneY.value = this.py; const gd = !inTown(p.x, p.z, -110); for (const g of this.grass) g.visible = gd;
  }
}
