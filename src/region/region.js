import * as THREE from 'three';
import { G } from '../core/glsl.js';
import { groundHeight as townHeight } from '../core/layout.js';
/* 광역 데이터: 구운 지형 높이, 도로망, 물, 필지. 모든 야외 모듈은 이 객체(ctx.region)만 보고 배치한다. */
export const TOWN = { x0: -140, x1: 140, z0: -126, z1: 140 };
export const inTown = (x, z, m = 0) => x > TOWN.x0 - m && x < TOWN.x1 + m && z > TOWN.z0 - m && z < TOWN.z1 + m;
/* 지도에서 바로 이동할 수 있는 지점: x,z,yaw(도, 0=북/-z, 90=서) y(선택: 발밑 높이 힌트) */
export const SPOTS = [
  { id: 'town', name: '구도심', desc: '옛 국도변 장터에서 자란 중심가', x: 1.1, z: 31, yaw: 2 },
  { id: 'station', name: '해원역', desc: '노선 이설 뒤 문 닫은 단선 철도역', x: 309, z: 3, yaw: -88 },
  { id: 'bridge', name: '해원교와 둔치', desc: '읍내와 들을 잇는 옛 국도 다리', x: 2.4, z: 212, yaw: 176 },
  { id: 'paddy', name: '서들', desc: '1970년대 경지정리한 논, 지금은 묵논', x: -128, z: 462, yaw: 128 },
  { id: 'village', name: '동산마을', desc: '동산 기슭에 기댄 농촌 마을', x: 560, z: 531, yaw: -140 },
  { id: 'express', name: '고속도로', desc: '들을 가로지른 왕복 4차로 고속도로', x: -60, z: 753, yaw: 88, y: 7 },
  { id: 'toll', name: '해원 나들목', desc: '폐쇄된 요금소와 연결로', x: -352, z: 604, yaw: 158 },
  { id: 'lake', name: '해원저수지', desc: '골짜기를 막은 농업용 저수지', x: -632, z: -367, yaw: 38, y: 25 },
  { id: 'forest', name: '고개 숲길', desc: '옛 고갯길에서 전망대로 오르는 산길', x: 30, z: -571, yaw: -70 },
  { id: 'lookout', name: '팔각정 전망대', desc: '분지 전체가 내려다보이는 능선 끝', x: 203.4, z: -514.2, yaw: 168, y: 92.3 },
];
const lerp = (a, b, t) => a + (b - a) * t;
export async function loadRegion() {
  const base = import.meta.env.BASE_URL + 'region/'; const img = async (n) => { const b = await (await fetch(base + n)).blob(); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const [D, hb, c1, c2] = await Promise.all([fetch(base + 'region.json').then(r => r.json()), fetch(base + 'height.bin').then(r => r.arrayBuffer()), img('cover.png'), img('cover2.png')]);
  const N = D.res, u = new Uint16Array(hb), H = new Float32Array(N * N), k = (D.hi - D.lo) / 65535; for (let i = 0; i < u.length; i++) H[i] = u[i] * k + D.lo;
  const th = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); th.needsUpdate = true; const tx = (b) => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const cv = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true }); const rd = (b) => { cv.drawImage(b, 0, 0); return cv.getImageData(0, 0, N, N).data; }; const C1 = rd(c1), C2 = rd(c2);
  return new Region(D, H, { height: th, c1: tx(c1), c2: tx(c2) }, C1, C2);
}
export class Region {
  constructor(D, H, tex, C1, C2) { this.D = D; this.H = H; this.tex = tex; this.C1 = C1; this.C2 = C2; this.N = D.res; this.water = D.water; this.roads = D.roads; this.plots = D.plots; this.farm = D.farm; this.pads = D.pads; this.dam = D.dam; this.stream = D.stream; this.river = D.river; this.decks = []; this.hash = new Map(); this._index(); }
  /* 지형 높이(도로·다리 제외). 읍내 바탕판 안에서는 -0.6 이므로 ground()를 쓸 것 */
  height(x, z) { const N = this.N, fx = Math.min(N - 1.001, Math.max(0, (x - this.D.origin) / this.D.cell)), fz = Math.min(N - 1.001, Math.max(0, (z - this.D.origin) / this.D.cell)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, H = this.H, q = j * N + i; return lerp(lerp(H[q], H[q + 1], a), lerp(H[q + N], H[q + N + 1], a), b); }
  normal(x, z, e = 2) { const n = new THREE.Vector3(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)); return n.normalize(); }
  /* 피복: grass 풀 밀도, forest 숲 밀도, wet 습지, kind(.15 잡풀 .4 억새 .65 갈대 .9 마른풀), open 하늘 열림, bare 맨땅 — 모두 0..1 */
  cover(x, z) { const N = this.N, i = Math.min(N - 1, Math.max(0, Math.round((x - this.D.origin) / this.D.cell))), j = Math.min(N - 1, Math.max(0, Math.round((z - this.D.origin) / this.D.cell))), q = (j * N + i) * 4, a = this.C1, b = this.C2; return { grass: a[q] / 255, forest: a[q + 1] / 255, wet: a[q + 2] / 255, kind: b[q] / 255, open: b[q + 1] / 255, bare: b[q + 2] / 255 }; }
  _index() { const add = (e, a, b, hw) => { const c = 16; for (let i = Math.floor((Math.min(a[0], b[0]) - hw) / c); i <= Math.floor((Math.max(a[0], b[0]) + hw) / c); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - hw) / c); j <= Math.floor((Math.max(a[1], b[1]) + hw) / c); j++) { const k = i * 4096 + j; let L = this.hash.get(k); if (!L) this.hash.set(k, L = []); L.push({ e, a, b, hw }); } };
    for (const [name, r] of Object.entries(this.roads)) { let s = 0; r.s = r.p.map((p, i) => i ? (s += Math.hypot(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1])) : 0); r.len = s; for (let i = 1; i < r.p.length; i++) add({ name, kind: r.kind, i }, r.p[i - 1], r.p[i], r.hw); }
    for (const f of this.farm) add({ name: 'farm', kind: f.kind }, [...f.a, f.y], [...f.b, f.y], 1.5); }
  /* 점 주변의 도로면들: [{name,kind,y,side(중심선에서의 부호 거리),hw}] */
  roadsAt(x, z, pad = 0) { const L = this.hash.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)), out = []; if (!L) return out; for (const q of L) { const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l2 = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - q.a[0]) * ex + (z - q.a[1]) * ez) / l2)), dx = x - q.a[0] - t * ex, dz = z - q.a[1] - t * ez, d = Math.hypot(dx, dz); if (d < q.hw + pad) out.push({ ...q.e, y: lerp(q.a[2], q.b[2], t), side: Math.sign(ex * dz - ez * dx) * d, hw: q.hw }); } return out; }
  /* 도로 위 거리 s(m)의 위치·방향. {x,z,y,ry(진행방향 -z 기준 회전),tx,tz} */
  along(name, s) { const r = this.roads[name], S = r.s; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = r.p[i - 1], b = r.p[i], t = Math.min(1, Math.max(0, (s - S[i - 1]) / (S[i] - S[i - 1] || 1))), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), y: lerp(a[2], b[2], t), tx, tz, nx: -tz, nz: tx, ry: Math.atan2(-tx, -tz) }; }
  /* 걸을 수 있는 판 추가: 중심 x,z 크기 w(로컬x) d(로컬z) 회전 ry, 높이 y 또는 y(localX,localZ) */
  deck(o) { this.decks.push({ c: Math.cos(o.ry || 0), s: Math.sin(o.ry || 0), ...o }); }
  /* 발밑 높이. y = 현재 발 높이(다리 위/아래 구분). y 생략 시 가장 높은 면 */
  ground(x, z, y = 1e9) {
    let best = inTown(x, z) ? townHeight(x, z) : this.height(x, z), kind = null; const top = y + .75; if (!inTown(x, z)) for (const r of this.roadsAt(x, z)) if (r.kind !== 'rail' && r.y < top && r.y > best - .02 - (y > 1e8 ? 0 : .4)) { if (r.y > best || !kind) { best = Math.max(best, r.y); kind = r.kind; } }
    for (const d of this.decks) { const dx = x - d.x, dz = z - d.z, lx = dx * d.c - dz * d.s, lz = dx * d.s + dz * d.c; if (Math.abs(lx) > d.w / 2 || Math.abs(lz) > d.d / 2) continue; const h = typeof d.y === 'function' ? d.y(lx, lz) : d.y; if (h < top && h > best) { best = h; kind = d.kind || 'deck'; } } this.lastKind = kind; return best;
  }
  waterAt(x, z) { const h = this.height(x, z); if (h < this.water.river && Math.abs(z) > 150) return this.water.river; if (x > -880 && x < -590 && z > -800 && z < -360 && h < this.water.lake) return this.water.lake; return null; }
  riverDist(x, z) { let m = 1e9; for (let i = 1; i < this.river.length; i++) { const a = this.river[i - 1], b = this.river[i], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - a[0] - t * ex, z - a[1] - t * ez)); } return m; }
  /* 평면 반사에 쓸 수평면: 가장 의미 있는 물/노면 */
  plane(x, y, z) { if (inTown(x, z, 6)) return 0; if (x > -900 && x < -540 && z > -820 && z < -350 && y > 21) return this.water.lake; const rs = this.roadsAt(x, z), foot = y - 1.62; let r = null; for (const q of rs) if (Math.abs(q.y - foot) < 1.2 && (!r || q.hw > r.hw)) r = q; if (this.riverDist(x, z) < 82) return this.water.river; if (r && r.hw > 3) return r.y; return this.height(x, z); }
}
