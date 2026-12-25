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
/* 만나는 길의 순위. 숫자가 작은 길이 노면을 맡고 큰 길이 높이를 맞춘다 */
const PRI = { exp: 0, old2: 1, local: 2, farm: 4, levee: 5, ramp: 3, dirt: 7 };
export const rank = (e) => (PRI[e.kind] ?? 9) + (e.name === 'farm' ? 1.5 + e.f * .001 : (e.name.length * 7 + e.name.charCodeAt(e.name.length - 1)) * .0005);
/* 길 me(높이 y) 위의 점에서 다른 길과의 관계. jn 다른 길 안쪽 깊이(밖이면 음수), hi·q 는 위 순위 길 */
const LOW = new Set(['farm', 'dirt', 'local']); // 들길끼리는 높이 차가 커도 경사로로 이어진다
export const meet = (L, y, me) => { let jn = -30, hi = -30, q = null; for (const r of L) { if (r.kind === 'rail' || r.kind === 'trail' || (r.name === me.name && r.f === me.f) || Math.abs(r.y - y) > (LOW.has(r.kind) && LOW.has(me.kind) ? 1.7 : .9)) continue; const v = r.over > 0 ? Math.min(-r.over, r.hw - Math.abs(r.side)) : r.hw - Math.abs(r.side); if (v > jn) jn = v; if (rank(r) < rank(me) && v > hi) { hi = v; q = r; } } return { jn, hi, q }; };
export const snapW = (hi) => { const w = Math.min(1, Math.max(0, (hi + 4) / 4)); return w * w * (3 - 2 * w); };
export async function loadRegion(base = import.meta.env.BASE_URL + 'region/') {
  const img = async (n) => { const b = await (await fetch(base + n)).blob(); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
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
  /* 바닥판·포장이 덮은 칸을 Z 에 표시한다. 별도 스레드에서도 돈다 */
  covered(builders, Z = new Uint8Array(this.N * this.N)) {
    const N = this.N, S = this.D.cell, O = this.D.origin, M = .85;
    for (const B of builders) for (const b of B.buckets.values()) { if (/cable|glass|weed|veg|leaf|decal|puddle|water/.test(b.key)) continue; const P = b.pos.a, I = b.idx.a, Q = b.nrm.a; for (let i = 0; i < b.idx.n; i += 3) { const a = I[i], e = I[i + 1], f = I[i + 2]; if (Q[a * 4 + 1] < 106 || Q[e * 4 + 1] < 106) continue; const x0 = P[a * 3], y0 = P[a * 3 + 1], z0 = P[a * 3 + 2], x1 = P[e * 3], z1 = P[e * 3 + 2], x2 = P[f * 3], z2 = P[f * 3 + 2], ar = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (Math.abs(ar) < .5) continue;
      if (inTown(x0, z0, -4) || y0 - this.height(x0, z0) > 3) continue; const sg = Math.sign(ar), E = [[x0, z0, x1, z1], [x1, z1, x2, z2], [x2, z2, x0, z0]].map(([p, q, r, s]) => { const l = Math.hypot(r - p, s - q) || 1; return [p, q, (r - p) / l * sg, (s - q) / l * sg]; }), y1 = P[e * 3 + 1], y2 = P[f * 3 + 1];
      for (let j = Math.ceil((Math.min(z0, z1, z2) - M - O) / S); j <= (Math.max(z0, z1, z2) + M - O) / S; j++) for (let k = Math.ceil((Math.min(x0, x1, x2) - M - O) / S); k <= (Math.max(x0, x1, x2) + M - O) / S; k++) { const x = k * S + O, z = j * S + O; let ok = true; for (const [p, q, u, v] of E) if (u * (z - q) - v * (x - p) < -M) { ok = false; break; } if (!ok || k < 0 || j < 0 || k >= N || j >= N) continue; const w1 = ((x - x0) * (z2 - z0) - (x2 - x0) * (z - z0)) / ar, w2 = ((x1 - x0) * (z - z0) - (x - x0) * (z1 - z0)) / ar, h = y0 + (y1 - y0) * w1 + (y2 - y0) * w2 - this.H[j * N + k]; if (h > -.05 && h < .6) Z[j * N + k] = 1; } } }
    return Z;
  }
  /* 피복 지도의 그림을 그릴 수 있는 캔버스로 바꾸어 돌려준다 */
  coverCanvas() { const N = this.N, t = this.tex.c1; let c = t.image; if (!c.getContext) { c = new OffscreenCanvas(N, N); c.getContext('2d', { willReadFrequently: true }).drawImage(t.image, 0, 0); t.image = c; } return c.getContext('2d', { willReadFrequently: true }); }
  /* 바닥판·포장이 덮은 자리의 풀을 지운다. 배치가 끝난 뒤, 메시로 바꾸기 전에 한 번 부른다. 판을 새로 놓아도 따로 할 일이 없다 */
  clearUnder(builders) {
    const N = this.N, g = this.coverCanvas(), im = g.getImageData(0, 0, N, N), C = im.data, Z = this.covered(builders); for (let q = 0; q < Z.length; q++) if (Z[q]) C[q * 4] = 0;
    g.putImageData(im, 0, 0); this.tex.c1.needsUpdate = true; this.C1 = C;
  }
  /* 별도 스레드가 바꾼 피복(칸 번호, 풀, 숲)을 합친다. 이미 올라간 텍스처는 바뀐 네모만 다시 올린다 */
  patchCover(d, renderer) {
    const N = this.N, C = this.C1, n = d.i.length; if (!n) return; let x0 = N, x1 = 0, z0 = N, z1 = 0; for (let k = 0; k < n; k++) { const q = d.i[k], x = q % N, z = q / N | 0; C[q * 4] = Math.min(C[q * 4], d.r[k]); C[q * 4 + 1] = Math.min(C[q * 4 + 1], d.g[k]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const w = x1 - x0 + 1, h = z1 - z0 + 1, D = new Uint8ClampedArray(w * h * 4); for (let z = 0; z < h; z++) D.set(C.subarray(((z + z0) * N + x0) * 4, ((z + z0) * N + x1 + 1) * 4), z * w * 4);
    const t = this.tex.c1; if (!renderer || !renderer.properties.get(t).__webglTexture || renderer.properties.get(t).__version !== t.version) { this.coverCanvas().putImageData(new ImageData(D, w, h), x0, z0); t.needsUpdate = true; return; }
    const src = new THREE.DataTexture(new Uint8Array(D.buffer), w, h); src.needsUpdate = true; renderer.copyTextureToTexture(src, t, null, new THREE.Vector2(x0, z0)); src.dispose();
  }
  normal(x, z, e = 2) { const n = new THREE.Vector3(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)); return n.normalize(); }
  /* 피복: grass 풀 밀도, forest 숲 밀도, wet 습지, kind(.15 잡풀 .4 억새 .65 갈대 .9 마른풀), open 하늘 열림, bare 맨땅 — 모두 0..1 */
  cover(x, z) { const N = this.N, i = Math.min(N - 1, Math.max(0, Math.round((x - this.D.origin) / this.D.cell))), j = Math.min(N - 1, Math.max(0, Math.round((z - this.D.origin) / this.D.cell))), q = (j * N + i) * 4, a = this.C1, b = this.C2; return { grass: a[q] / 255, forest: a[q + 1] / 255, wet: a[q + 2] / 255, kind: b[q] / 255, open: b[q + 1] / 255, bare: b[q + 2] / 255 }; }
  _index() { const add = (e, a, b, hw) => { const c = 16; hw += 7; for (let i = Math.floor((Math.min(a[0], b[0]) - hw) / c); i <= Math.floor((Math.max(a[0], b[0]) + hw) / c); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - hw) / c); j <= Math.floor((Math.max(a[1], b[1]) + hw) / c); j++) { const k = i * 4096 + j; let L = this.hash.get(k); if (!L) this.hash.set(k, L = []); L.push({ e, a, b, hw: hw - 7 }); } };
    for (const [name, r] of Object.entries(this.roads)) { let s = 0; r.s = r.p.map((p, i) => i ? (s += Math.hypot(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1])) : 0); r.len = s; for (let i = 1; i < r.p.length; i++) add({ name, kind: r.kind, i, end: (i === 1) + 2 * (i === r.p.length - 1) }, r.p[i - 1], r.p[i], r.hw); }
    this.farm.forEach((f, n) => { const P = f.p ?? [[...f.a, f.y], [...f.b, f.y]]; for (let i = 1; i < P.length; i++) add({ name: 'farm', kind: f.kind, f: n, end: (i === 1) + 2 * (i === P.length - 1) }, P[i - 1], P[i], 1.5); }); }
  /* 점 주변의 도로면들: [{name,kind,y,side(중심선에서의 부호 거리),hw,over(길 끝을 지나친 거리)}] */
  roadsAt(x, z, pad = 0) { const L = this.hash.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)), out = []; if (!L) return out; for (const q of L) { const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l2 = ex * ex + ez * ez || 1, T = ((x - q.a[0]) * ex + (z - q.a[1]) * ez) / l2, t = Math.min(1, Math.max(0, T)), dx = x - q.a[0] - t * ex, dz = z - q.a[1] - t * ez, d = Math.hypot(dx, dz); if (d < q.hw + pad) out.push({ ...q.e, over: T < 0 && q.e.end & 1 ? -T * Math.sqrt(l2) : T > 1 && q.e.end & 2 ? (T - 1) * Math.sqrt(l2) : 0, y: lerp(q.a[2], q.b[2], t), side: Math.sign(ex * dz - ez * dx) * d, hw: q.hw }); } return out; }
  /* 발밑의 도로면. 만나는 자리에서는 그려지는 면(roads.js)과 같게 높이를 맞춘다 */
  roadsOn(x, z) { const L = this.roadsAt(x, z, 7), on = L.filter(r => Math.abs(r.side) < r.hw); if (L.length < 2) return on; if (!on.length) for (const r of L) { // 둥글린 모퉁이
      const m = meet(L, r.y, r), d = Math.abs(r.side) - r.hw; if (m.q && !r.over && d < 5 && m.hi > -5 && Math.hypot(5 - d, 5 + m.hi) > 5) return [{ ...r, y: r.y + (m.q.y - r.y) * snapW(m.hi) }]; }
    return on.map(r => { const m = meet(L, r.y, r); return m.q ? { ...r, y: r.y + (m.q.y - r.y) * snapW(m.hi) } : r; }); }
  /* 도로 위 거리 s(m)의 위치·방향. {x,z,y,ry(진행방향 -z 기준 회전),tx,tz} */
  along(name, s) { const r = this.roads[name], S = r.s; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = r.p[i - 1], b = r.p[i], t = Math.min(1, Math.max(0, (s - S[i - 1]) / (S[i] - S[i - 1] || 1))), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), y: lerp(a[2], b[2], t), tx, tz, nx: -tz, nz: tx, ry: Math.atan2(-tx, -tz) }; }
  /* 걸을 수 있는 판 추가: 중심 x,z 크기 w(로컬x) d(로컬z) 회전 ry, 높이 y 또는 y(localX,localZ) */
  deck(o) { this.decks.push({ c: Math.cos(o.ry || 0), s: Math.sin(o.ry || 0), ...o }); }
  /* 발밑 높이. y = 현재 발 높이(다리 위/아래 구분). y 생략 시 가장 높은 면 */
  ground(x, z, y = 1e9) {
    let best = inTown(x, z) ? townHeight(x, z) : this.height(x, z), kind = null; const top = y + .75; if (!inTown(x, z)) for (const r of this.roadsOn(x, z)) if (r.kind !== 'rail' && r.y < top && r.y > best - .02 - (y > 1e8 ? 0 : .4)) { if (r.y > best || !kind) { best = Math.max(best, r.y); kind = r.kind; } }
    for (const d of this.decks) { const dx = x - d.x, dz = z - d.z, lx = dx * d.c - dz * d.s, lz = dx * d.s + dz * d.c; if (Math.abs(lx) > d.w / 2 || Math.abs(lz) > d.d / 2) continue; const h = typeof d.y === 'function' ? d.y(lx, lz) : d.y; if (h < top && h > best) { best = h; kind = d.kind || 'deck'; } } this.lastKind = kind; return best;
  }
  waterAt(x, z) { const h = this.height(x, z); if (h < this.water.river && Math.abs(z) > 150) return this.water.river; if (x > -880 && x < -590 && z > -800 && z < -360 && h < this.water.lake) return this.water.lake; return null; }
  riverDist(x, z) { let m = 1e9; for (let i = 1; i < this.river.length; i++) { const a = this.river[i - 1], b = this.river[i], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - a[0] - t * ex, z - a[1] - t * ez)); } return m; }
  /* 평면 반사에 쓸 수평면: 가장 의미 있는 물/노면 */
  plane(x, y, z) { if (inTown(x, z, 6)) return 0; if (x > -900 && x < -540 && z > -820 && z < -350 && y > 21) return this.water.lake; const rs = this.roadsAt(x, z), foot = y - 1.62; let r = null; for (const q of rs) if (Math.abs(q.y - foot) < 1.2 && (!r || q.hw > r.hw)) r = q; if (this.riverDist(x, z) < 82) return this.water.river; if (r && r.hw > 3) return r.y; return this.height(x, z); }
}
