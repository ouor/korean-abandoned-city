/* 품질 검사(개발용). ?audit 로 열었을 때만 불러온다. 부품 하나 = Builder.raw() 호출 한 번.
   부품마다 만든 코드 줄을 기록해 두고, 완성된 장면에서 떠 있거나 묻히거나 속이 빈 것을 찾는다. 실행은 tools/quality.py */
import { groundHeight as townH } from './layout.js';
import { inTown } from '../region/region.js';
const TOL = .045, CELL = 3, TOWN = /^(ground|buildings|signs|interiors|props|vehicles|vegetation)\b/;
const MOVABLE = /^(rubber|plastic|fabric|carpaint|chrome|bag|glass)$/; // 일부러 땅에 묻을 일이 없는 재질
export const parts = [];
export function install(Builder) {
  Error.stackTraceLimit = 14; const seen = new Map();
  Builder.audit = (B, b, v0, n, i0, ni) => {
    const st = new Error().stack; let src = seen.get(st);
    if (src === undefined) { const L = st.split('\n').filter(l => !/at \S*\.?raw\b/.test(l)).map(l => l.match(/src\/(\w+)\/(\w+\.js)[^:]*:(\d+)/)).filter(Boolean).filter(m => !/^(audit|builder|props_kit)\.js$/.test(m[2])); src = L.length ? L.slice(0, 3).map(m => `${m[1]}/${m[2]}:${m[3]}`).join(' < ') : '?'; seen.set(st, src); }
    parts.push({ name: B.name, mat: b.key, b, v0, n, i0, ni, src });
  };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], cl = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
function ptTri(p, a, b, c) { // 점-삼각형 거리 제곱
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); const D = (q) => { const e = sub(p, q); return dot(e, e); }; if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return dot(bp, bp); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return D([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return dot(cp, cp); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return D([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return D([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]); }
  const k = 1 / (va + vb + vc), v = vb * k, w = vc * k; return D([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
function segSeg(p, q, r, s) { const d1 = sub(q, p), d2 = sub(s, r), w = sub(p, r), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, w); if (a < 1e-12 || e < 1e-12) return 1e9; const c = dot(d1, w), b = dot(d1, d2), den = a * e - b * b; let u = den > 1e-12 ? cl((b * f - c * e) / den) : 0, t = (b * u + f) / e; if (t < 0) { t = 0; u = cl(-c / a); } else if (t > 1) { t = 1; u = cl((b - c) / a); } const v = [w[0] + d1[0] * u - d2[0] * t, w[1] + d1[1] * u - d2[1] * t, w[2] + d1[2] * u - d2[2] * t]; return dot(v, v); }
function segTri(p, q, a, b, c) { const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), k = dot(e1, h); if (Math.abs(k) < 1e-12) return false; const s = sub(p, a), u = dot(s, h) / k; if (u < 0 || u > 1) return false; const g = cross(s, e1), v = dot(d, g) / k; if (v < 0 || u + v > 1) return false; const t = dot(e2, g) / k; return t >= 0 && t <= 1; }
function touch(A, B, t2) { for (const p of A) if (ptTri(p, ...B) < t2) return true; for (const p of B) if (ptTri(p, ...A) < t2) return true; for (let i = 0; i < 3; i++) { const p = A[i], q = A[(i + 1) % 3]; if (segTri(p, q, ...B)) return true; if (segTri(B[i], B[(i + 1) % 3], ...A)) return true; for (let j = 0; j < 3; j++) if (segSeg(p, q, B[j], B[(j + 1) % 3]) < t2) return true; } return false; }

/* Builder 를 거치지 않은 바닥(도로면, 마을 마당)도 받침으로 넣는다 */
function grounds(scene) { for (const o of scene.children) { const g = o.geometry; if (!o.isMesh || o.isInstancedMesh || g.isInstancedBufferGeometry || o.userData.key || !g.index || !/^(roads|ground|village|station)/.test(o.name) || /_np$/.test(o.name)) continue; const a = g.attributes.position; parts.push({ name: o.name, mat: '바닥', src: '바닥', ground: 1, b: { pos: { a: a.array }, idx: { a: g.index.array } }, v0: 0, n: a.count, i0: 0, ni: g.index.count }); } }
export function run(R, scene) {
  const T0 = performance.now(), ms = {}; let tl = T0; const lap = (k) => { const t = performance.now(); ms[k] = Math.round(t - tl); tl = t; }; if (scene) grounds(scene); const N = parts.length, base = (x, z) => inTown(x, z) ? townH(x, z) : R.height(x, z);
  const roadY = (x, z, y) => { let h = -1e9; if (!inTown(x, z)) for (const r of R.roadsAt(x, z)) if (r.kind !== 'rail' && r.y < y + .6 && r.y > h) h = r.y; return h; };
  const P = (p, i) => { const a = p.b.pos.a, k = i * 3; return [a[k], a[k + 1], a[k + 2]]; }, tri = (p, t) => { const I = p.b.idx.a, k = p.i0 + t * 3; return [P(p, I[k]), P(p, I[k + 1]), P(p, I[k + 2])]; };
  const root = new Int32Array(N + 1).map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) root[Math.min(a, b)] = Math.max(a, b); }, G = N; // N = 땅
  const grid = new Map(), put = (cx, cz, i, t) => { const k = (cx + 5000) * 10000 + cz + 5000; let c = grid.get(k); if (!c) grid.set(k, c = new Map()); if (t < 0) c.set(i, null); else { let L = c.get(i); if (!L) c.set(i, L = []); L.push(t); } };
  const out = [], add = (kind, p, at, o = {}) => out.push({ kind, builder: p.name, mat: p.mat, src: p.src, at: at.map(v => +v.toFixed(2)), ...o });
  // 1. 부품 상자, 땅 접촉, 격자
  for (let i = 0; i < N; i++) { const p = parts[i], lo = p.lo = [1e9, 1e9, 1e9], hi = p.hi = [-1e9, -1e9, -1e9]; let gr = !!p.ground, bad = false; p.nt = p.ni / 3; const onG = (v) => { const h = base(v[0], v[2]); if (v[1] <= h + .06) return true; const r = roadY(v[0], v[2], v[1]); return Math.abs(v[1] - r) < .1; };
    for (let k = 0; k < p.n; k++) { const v = P(p, p.v0 + k); if (!(v[0] + v[1] + v[2] < 1e9)) { bad = true; break; } for (let a = 0; a < 3; a++) { if (v[a] < lo[a]) lo[a] = v[a]; if (v[a] > hi[a]) hi[a] = v[a]; } if (!gr) gr = onG(v); }
    if (bad) { p.skip = 1; add('깨진 좌표', p, [0, 0, 0]); continue; } if (!gr && hi[0] - lo[0] + hi[2] - lo[2] > .8) for (let t = 0; t < p.nt && !gr; t++) { const [a, b, c] = tri(p, t); for (const [q, r] of [[a, b], [b, c], [c, a]]) { gr = onG([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, (q[2] + r[2]) / 2]); if (gr) break; } } if (gr) join(i, G);
    const c0 = Math.floor((lo[0] - TOL) / CELL), c1 = Math.floor((hi[0] + TOL) / CELL), d0 = Math.floor((lo[2] - TOL) / CELL), d1 = Math.floor((hi[2] + TOL) / CELL); if ((c1 - c0 + 1) * (d1 - d0 + 1) <= 4 && p.nt < 120) { for (let x = c0; x <= c1; x++) for (let z = d0; z <= d1; z++) put(x, z, i, -1); }
    else for (let t = 0; t < p.nt; t++) { const q = tri(p, t), f = (a, g) => Math.floor((g(q[0][a], q[1][a], q[2][a]) + (g === Math.min ? -TOL : TOL)) / CELL); for (let x = f(0, Math.min); x <= f(0, Math.max); x++) for (let z = f(2, Math.min); z <= f(2, Math.max); z++) put(x, z, i, t); } }
  lap('격자');
  // 2. 서로 닿은 부품 잇기. 이미 이어진 쌍은 건너뛴다
  const inBox = (p, L, lo, hi) => { const r = [], f = (t) => { const q = tri(p, t); for (let a = 0; a < 3; a++) if (Math.min(q[0][a], q[1][a], q[2][a]) > hi[a] || Math.max(q[0][a], q[1][a], q[2][a]) < lo[a]) return; r.push(q); }; if (L) L.forEach(f); else for (let t = 0; t < p.nt; t++) f(t); return r; }; const t2 = TOL * TOL;
  for (const c of grid.values()) { const L = [...c.entries()].sort((a, b) => parts[a[0]].lo[0] - parts[b[0]].lo[0]); for (let x = 0; x < L.length; x++) { const [i, Li] = L[x], p = parts[i]; for (let y = x + 1; y < L.length; y++) { const [j, Lj] = L[y], q = parts[j]; if (q.lo[0] > p.hi[0] + TOL) break; if (q.lo[1] > p.hi[1] + TOL || p.lo[1] > q.hi[1] + TOL || q.lo[2] > p.hi[2] + TOL || p.lo[2] > q.hi[2] + TOL || find(i) === find(j)) continue;
      const lo = [0, 1, 2].map(a => Math.max(p.lo[a], q.lo[a]) - TOL), hi = [0, 1, 2].map(a => Math.min(p.hi[a], q.hi[a]) + TOL), A = inBox(p, Li, lo, hi); if (!A.length) continue; const B = inBox(q, Lj, lo, hi); out: for (const a of A) for (const b of B) if (touch(a, b, t2)) { join(i, j); break out; } } } }
  lap('접촉');
  // 3. 떠 있는 덩어리
  const comp = new Map(); for (let i = 0; i < N; i++) { if (parts[i].skip) continue; const r = find(i); if (r === find(G)) continue; (comp.get(r) ?? comp.set(r, []).get(r)).push(parts[i]); }
  for (const L of comp.values()) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of L) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p.lo[a]); hi[a] = Math.max(hi[a], p.hi[a]); } const sz = hi.map((v, a) => v - lo[a]), big = Math.max(...sz); if (big < .06) continue; const c = lo.map((v, a) => (v + hi[a]) / 2), wl = R.waterAt(c[0], c[2]); if (wl !== null && lo[1] < wl - .02) continue; /* 밑동이 물에 잠겨 보이지 않는다 */ const m = L.reduce((a, p) => p.hi.reduce((s, v, k) => s + v - p.lo[k], 0) > a.hi.reduce((s, v, k) => s + v - a.lo[k], 0) ? p : a); add('떠 있음', m, c, { size: sz.map(v => +v.toFixed(2)), gap: +(lo[1] - Math.max(base(c[0], c[2]), roadY(c[0], c[2], lo[1]))).toFixed(2), n: L.length }); }
  lap('뜸');
  // 4. 읍내 교차로(원점)에 쌓인 바깥 모듈 부품
  for (const p of parts) if (!p.skip && !p.ground && !TOWN.test(p.name) && p.lo[0] > -4 && p.hi[0] < 4 && p.lo[2] > -4 && p.hi[2] < 4) add('원점에 쌓임', p, p.lo.map((v, a) => (v + p.hi[a]) / 2));
  // 5. 묻힘: 땅에 묻을 일이 없는 재질이 5cm 넘게 내려가고 윗부분은 보이는 것
  for (const p of parts) { if (p.skip || !MOVABLE.test(p.mat) || p.hi[1] - p.lo[1] < .12) continue; let d = 0, at = null, up = false; for (let k = 0; k < p.n; k++) { const v = P(p, p.v0 + k), h = Math.max(base(v[0], v[2]), roadY(v[0], v[2], v[1])); if (h - v[1] > d) { d = h - v[1]; at = v; } if (v[1] > h + .03) up = true; } if (up && d > .05 && d < 1.5) add('묻힘', p, at, { depth: +d.toFixed(2) }); }
  lap('묻힘');
  // 6. 속 빈 부품: 한쪽 면만 있는 재질인데 열린 테두리가 어디에도 막히지 않은 것
  const near = (v, rad, self) => { const c = grid.get((Math.floor(v[0] / CELL) + 5000) * 10000 + Math.floor(v[2] / CELL) + 5000); if (!c) return false; for (const [j, L] of c) { const q = parts[j]; if (q === self) continue; if (v[0] < q.lo[0] - rad || v[0] > q.hi[0] + rad || v[1] < q.lo[1] - rad || v[1] > q.hi[1] + rad || v[2] < q.lo[2] - rad || v[2] > q.hi[2] + rad) continue; if (L) { for (const t of L) if (ptTri(v, ...tri(q, t)) < rad * rad) return true; } else for (let t = 0; t < q.nt; t++) if (ptTri(v, ...tri(q, t)) < rad * rad) return true; } return false; };
  for (const p of parts) { if (p.skip || p.ground || p.double || p.nt < 6 || p.nt > 4000 || Math.max(...p.hi.map((v, a) => v - p.lo[a])) < .2) continue; const id = new Map(), at = [], key = (v) => { const k = v.map(q => Math.round(q * 2000)).join(); let i = id.get(k); if (i === undefined) { i = at.length; at.push(v); id.set(k, i); } return i; }; const E = new Map(); let S = [0, 0, 0], ar = 0;
    for (let t = 0; t < p.nt; t++) { const q = tri(p, t), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), l = Math.sqrt(dot(n, n)); if (l < 1e-9) continue; ar += l; S = S.map((v, a) => v + n[a]); const k = q.map(key); for (let e = 0; e < 3; e++) { const a = k[e], b = k[(e + 1) % 3]; if (a === b) continue; const r = b * 1e6 + a; if (E.has(r)) E.delete(r); else E.set(a * 1e6 + b, [a, b]); } }
    if (!E.size || Math.hypot(...S) > ar * .45) continue; const nx = new Map(); for (const [a, b] of E.values()) nx.set(a, b); while (nx.size) { const [s] = nx.keys(); const loop = []; let a = s; while (nx.has(a)) { loop.push(a); const b = nx.get(a); nx.delete(a); a = b; } if (loop.length < 4 || a !== s) continue; const V = loop.map(i => at[i]), c = V.reduce((m, v) => m.map((q, k) => q + v[k] / V.length), [0, 0, 0]), rad = V.reduce((m, v) => m + Math.hypot(...sub(v, c)), 0) / V.length; if (rad < .09 || rad > 3) continue; if (c[1] < Math.max(base(c[0], c[2]), roadY(c[0], c[2], c[1]), R.waterAt(c[0], c[2]) ?? -1e9) + .06 || near(c, rad * .6, p)) continue; const hug = V.filter(v => near(v, .035, p)).length / V.length; if (hug > .5) continue; add('속 빔', p, c, { r: +rad.toFixed(2) }); break; } }
  lap('속 빔');
  // 7. 풀이 뚫고 나오는 판: 지형 바로 위에 깔린 넓은 윗면
  for (const p of parts) { if (p.skip || p.ground || /cable|glass/.test(p.mat) || (p.hi[0] - p.lo[0]) * (p.hi[2] - p.lo[2]) < 2) continue; let n = 0, w = null; for (let t = 0; t < p.nt; t++) { const [a, b, c] = tri(p, t), m = cross(sub(b, a), sub(c, a)), l = Math.sqrt(dot(m, m)); if (l < .5 || m[1] / l < .85) continue; const K = Math.min(24, Math.ceil(Math.sqrt(l))); for (let i = 0; i < K; i++) for (let j = 0; j < K - i; j++) { const u = (i + .33) / K, v = (j + .33) / K, x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v; if (inTown(x, z)) continue; const h = y - R.height(x, z); if (h > .01 && h < .45 && R.cover(x, z).grass > .15) { n++; w ??= [x, y, z]; } } } if (n > 2) add('풀이 뚫음', p, w, { spots: n }); }
  lap('풀');
  // 8. 도로: 만나는 곳의 높이 차, 아무 데도 닿지 않는 끝
  const rd = (n, kind) => ({ name: 'roads', mat: kind, src: 'region/' + n }), half = R.N * R.D.cell / 2 - 30;
  for (const [n, r] of Object.entries(R.roads)) { if (r.kind === 'rail' || r.kind === 'trail') continue; const step = new Map(); for (let s = 0; s <= r.len; s += 2) { const p = R.along(n, s); const by = new Map(); for (const k of R.roadsAt(p.x, p.z, .2)) if (!(Math.abs(by.get(k.name)?.side) <= Math.abs(k.side))) by.set(k.name, k); /* 이웃 마디까지 함께 오므로 가장 가까운 것만 */ for (const k of by.values()) { if (k.name === n || k.kind === 'rail' || k.kind === 'trail') continue; const d = Math.abs(k.y - p.y); if (d > .02 && d < 1.5 && !(step.get(k.name)?.d > d)) step.set(k.name, { d, p }); } } for (const [k, v] of step) if (n < k || !R.roads[k]) add('도로 턱', rd(n + ' × ' + k, r.kind), [v.p.x, v.p.y, v.p.z], { step: +v.d.toFixed(2) });
    for (const s of [0, r.len]) { const p = R.along(n, s); if (Math.max(Math.abs(p.x), Math.abs(p.z)) > half || inTown(p.x, p.z, 3)) continue; const q = R.roadsAt(p.x, p.z, 1).filter(k => k.name !== n && Math.abs(k.y - p.y) < 1); if (!q.length) add('도로 끊김', rd(n, r.kind), [p.x, p.y, p.z]); } }
  return { ms: Math.round(performance.now() - T0), lap: ms, parts: N, issues: out };
}
export const mark = (mats) => { for (const p of parts) { const d = mats.defs[p.mat]; p.double = !!(d?.double || d?.transparent); } };

/* 검사기 자체의 점검: 일부러 틀린 물건과 바른 물건을 하나씩 놓고, 틀린 것만 걸리는지 본다 */
export function selftest(Builder, R) {
  parts.length = 0; const X = -160, Z = 640; let gx = X, gz = Z, best = 9; for (let x = -300; x < 300; x += 7) for (let z = 380; z < 700; z += 7) { if (R.roadsAt(x, z, 25).length) continue; const h = R.height(x, z); let d = 0; for (let a = 0; a < 24; a += 3) d = Math.max(d, Math.abs(R.height(x + a, z) - h)); if (d < best) { best = d; gx = x; gz = z; } }
  const T = []; const put = (name, want, f) => { const i = T.length, b = new Builder('selftest' + i), x = gx + i * 3; b.push({ x, y: Math.max(R.height(x, gz), R.height(x + .5, gz)), z: gz }); f(b); T.push({ name, want, b: b.name }); }; const o = {};
  const chair = (b, back) => { b.box('fabric', 0, .46, 0, .46, .08, .46, o); b.cyl('steel', [0, 0, 0], [0, .43, 0], .03, .03, 8, o); b.box('fabric', 0, .8, .25, .42, .42, .06, o); if (back) b.box('steel', 0, .6, .25, .05, .3, .04, o); };
  put('등받이가 떨어진 의자', '떠 있음', b => chair(b, false)); put('제대로 이어진 의자', null, b => chair(b, true)); put('공중의 막대', '떠 있음', b => b.box('metal', 0, 1, 0, 2, .1, .05, o)); put('기둥에 달린 막대', null, b => { b.box('metal', 0, .5, 0, .1, 1.1, .1, o); b.box('metal', .9, 1, 0, 2, .1, .05, o); });
  put('20cm 묻힌 바퀴', '묻힘', b => b.cyl('rubber', [-.1, .12, 0], [.1, .12, 0], .32, .32, 16, o)); put('땅에 놓인 바퀴', null, b => b.cyl('rubber', [-.1, .32, 0], [.1, .32, 0], .32, .32, 16, o)); const drum = (b, cap) => { b.push({ y: .3, rz: 1.57 }); b.cyl('plastic', [0, -.45, 0], [0, .45, 0], .28, .28, 16, { caps: cap }); b.pop(); }; put('밑이 뚫린 드럼', '속 빔', b => drum(b, false)); put('막힌 드럼', null, b => drum(b, true));
  const c = new Builder('farmland:selftest'); c.box('metal', 0, .3, 0, .4, .4, .4, o); T.push({ name: '원점에 남은 부품', want: '원점에 쌓임', b: c.name });
  const I = run(R, null).issues; return T.map(t => { const got = [...new Set(I.filter(i => i.builder === t.b).map(i => i.kind))]; return { name: t.name, want: t.want, got, ok: t.want ? got.includes(t.want) : !got.length }; });
}
