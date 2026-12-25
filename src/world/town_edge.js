/* 외곽 시가지: 구도심 필지 바깥의 상가·주거지·단지·시설과 이면도로.
   구성: 1) 길(STREETS)을 먼저 점유 지도에 올리고 2) 큰 시설 자리를 잡고 3) 길 양쪽을 따라 빈자리에 건물을 채운 뒤 4) 전신주·담장·잡초를 두른다. */
import { seeded } from './buildings_parts.js';
import { atlases, C } from './town_edge_atlas.js';
import { parts, HP, PI } from './town_edge_parts.js';
import { big } from './town_edge_big.js';
import { inTown, TOWN } from '../region/region.js';
import { roadCells, roadMeshes } from '../region/roads.js';
import { parked } from './vehicles.js';
import { vineArt } from './vine.js';
/* 이면도로 [x0,z0,x1,z1,폭,재질,구역]. 구역: b 구도심 뒷블록, o 바깥 주거지, n 산자락, f 앞길 없음(건물 안 붙임) */
const STREETS = [
  [-66, -118, -66, 146, 5, 'asphalt', 'b'], [66, -118, 66, 146, 5, 'asphalt', 'b'], [-104, -118, -104, 146, 4, 'concrete', 'b'], [104, -118, 104, 146, 4, 'concrete', 'b'], [-40, 52, -40, 146, 3.4, 'concrete', 'b'], [40, 52, 40, 146, 3.4, 'concrete', 'b'],
  [-146, -116, -146, 206, 5, 'asphalt', 'o'], [146, -116, 146, 206, 5, 'asphalt', 'o'], [-190, -112, -190, 146, 4, 'concrete', 'o'], [196, -112, 196, 206, 4, 'concrete', 'o'], [250, -112, 250, 206, 4, 'concrete', 'o'], [-240, -112, -240, 40, 3.6, 'concrete', 'o'],
  [-300, -116, 300, -116, 5, 'asphalt', 'o'], [24, -62, 300, -62, 4, 'concrete', 'o'], [-300, -62, -40, -62, 4, 'concrete', 'o'], [-200, 50, 300, 50, 4.5, 'asphalt', 'o'], [-200, 96, 300, 96, 4, 'concrete', 'o'], [-330, 146, 300, 146, 5, 'asphalt', 'o'], [66, 182, 300, 182, 3.6, 'concrete', 'o'], [-160, 182, -70, 182, 3.6, 'concrete', 'o'],
  [-120, -152, 132, -152, 3.6, 'concrete', 'n'], [-130, -186, 112, -186, 3.4, 'concrete', 'n'], [-112, -220, 84, -220, 3.2, 'concrete', 'n'], [62, -116, 62, -220, 3.4, 'concrete', 'n'], [-76, -116, -76, -220, 3.4, 'concrete', 'n'], [112, -116, 112, -186, 3.4, 'concrete', 'n'],
];
/* 점유 지도: 회전 사각형 겹침 검사 */
class Occ {
  constructor() { this.L = []; }
  rect(x, z, w, d, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry); return { x, z, w: w / 2, d: d / 2, ux: c, uz: -s, vx: s, vz: c, R: Math.hypot(w, d) / 2 }; }
  add(...a) { const q = this.rect(...a); this.L.push(q); return q; }
  sep(a, b) { const dx = b.x - a.x, dz = b.z - a.z; for (const [x, z] of [[a.ux, a.uz], [a.vx, a.vz], [b.ux, b.uz], [b.vx, b.vz]]) { const e = (q) => q.w * Math.abs(q.ux * x + q.uz * z) + q.d * Math.abs(q.vx * x + q.vz * z); if (Math.abs(dx * x + dz * z) >= e(a) + e(b) - .02) return true; } return false; }
  hit(...a) { const q = this.rect(...a); return this.L.some(b => Math.hypot(b.x - q.x, b.z - q.z) < b.R + q.R && !this.sep(q, b)); }
  pt(x, z, m = 0) { return this.L.some(b => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.ux + dz * b.uz) < b.w + m && Math.abs(dx * b.vx + dz * b.vz) < b.d + m; }); }
}
export async function build(ctx) {
  const { layout: L, region: R, rng, builder } = ctx; await atlases(ctx); vineArt(ctx.mats); const g0 = rng(60606);
  const F = seeded(builder('far', { range: 1400, cell: 320 }), 11), M = seeded(builder('mid', { range: 75, cell: 100 }), 12), N = seeded(builder('near', { range: 36, cell: 60 }), 13);
  // 재질 수가 곧 드로콜: 작은 소품은 비슷한 재질로 모은다
  const alias = { cable: ['metal', 0x1c1c1c], paint: ['metal'], brick: ['concrete', 0x9a5a48] }; for (const b of [M, N]) { const f = b.raw; b.raw = (m, P, Q, U, I, o = {}, c) => { const a = alias[m]; f(a ? a[0] : m, P, Q, U, I, a?.[1] ? { ...o, color: a[1], wear: m === 'cable' ? 0 : o.wear } : m === 'paint' ? { ...o, wear: Math.min(.12, o.wear ?? .1) } : o, c); }; }
  const S = { F, M, N, push(t) { F.push(t); M.push(t); N.push(t); }, pop() { F.pop(); M.pop(); N.pop(); } }, A = parts(S), B = big(S, A), O = new Occ();
  const H = (x, z) => R.height(x, z), smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const outD = (x, z) => Math.max(TOWN.x0 - x, x - TOWN.x1, TOWN.z0 - z, z - TOWN.z1); // 바탕판 바깥 거리(안쪽 음수)
  const gy = (x, z) => { const o = outD(x, z); return o < 0 ? .14 : o < 5 ? .14 + (H(x, z) - .14) * smooth(o / 5) : H(x, z); };
  const road = (x, z, m) => (inTown(x, z) ? Math.abs(x) < 6.7 + m || Math.abs(z) < 6.2 + m : R.roadsAt(x, z, m).length > 0);
  /* ── 점유: 기존 필지, 뒷골목 빌라, 도로 ── */
  for (const l of L.LOTS) { const c = Math.cos(l.ry), s = Math.sin(l.ry), x = l.w / 2, z = -l.d / 2; O.add(l.x + x * c + z * s, l.z - x * s + z * c, l.w, l.d + .6, l.ry); }
  O.add(-29, -53, 21, 98); O.add(14, -56, 16, 6); O.add(0, 7, 12.4, 266); O.add(0, 0, 280, 11.6); O.add(226, 0, 174, 9.4);
  const clear = []; // 풀 지도에서 지울 사각형
  for (const [x0, z0, x1, z1, w] of STREETS) { const v = x0 === x1, a = Math.abs(v ? z1 - z0 : x1 - x0); O.add((x0 + x1) / 2, (z0 + z1) / 2, v ? w + .5 : a, v ? a : w + .5); clear.push([(x0 + x1) / 2, (z0 + z1) / 2, v ? w + 1 : a, v ? a : w + 1, 0]); }
  /* ── 길 포장 ── */
  /* 길·마당·주차장 바닥은 광역 도로 셰이더(물웅덩이·갈라짐·가장자리 풀)를 그대로 빌려 쓴다 */
  S.gy = gy; const paths = {}; let np = 0; const paveY = (x, z) => gy(x, z) + (outD(x, z) < 0 ? .012 : .06), KD = { lot: 'ramp', asphalt: 'local', concrete: 'farm', dirt: 'dirt' };
  const pave = (x0, z0, x1, z1, w, mat, o = {}) => {
    const v = x0 === x1, len = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / len, tz = (z1 - z0) / len, n = Math.max(1, Math.ceil(len / 4)); let p = []; const flush = () => { if (p.length > 1) paths['p' + np++] = { kind: KD[mat], hw: w / 2, p }; p = []; }, yAt = (x, z) => o.y ?? Math.max(paveY(x, z), paveY(x - tz * w * .4, z + tx * w * .4) - .02, paveY(x + tz * w * .4, z - tx * w * .4) - .02);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!o.free && road(x, z, -.1)) { flush(); continue; } p.push([x, z, yAt(x, z)]); } flush();
    if (o.free) return; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; R.deck({ x: cx, z: cz, w: v ? w : len, d: v ? len : w, y: (lx, lz) => (road(cx + lx, cz + lz, 0) ? -99 : v ? yAt(cx, cz + lz) : yAt(cx + lx, cz)), kind: 'deck' }); };
  for (const [x0, z0, x1, z1, w, mat] of STREETS) pave(x0, z0, x1, z1, w, mat);
  // 하수구 뚜껑과 갓길 배수 홈
  for (const [x0, z0, x1, z1, w, mat] of STREETS) { const len = Math.hypot(x1 - x0, z1 - z0), v = x0 === x1; for (let s = 9; s < len; s += g0.range(14, 30)) { const k = s / len, off = g0.range(-.8, .8) * 1.1, x = x0 + (x1 - x0) * k + (v ? off : 0), z = z0 + (z1 - z0) * k + (v ? 0 : off), nq = Math.max(1, Math.ceil(len / 4)), iq = Math.min(nq - 1, Math.floor(k * nq)), cy = (i) => { const X = x0 + (x1 - x0) * i / nq, Z = z0 + (z1 - z0) * i / nq, e = w * .4; return Math.max(paveY(X, Z), paveY(X - (v ? e : 0), Z - (v ? 0 : e)) - .02, paveY(X + (v ? e : 0), Z + (v ? 0 : e)) - .02); }, ry = cy(iq) + (cy(iq + 1) - cy(iq)) * (k * nq - iq); /* 포장면이 실제로 놓인 높이 */ if (!road(x, z, .6) && Math.abs(H(x + 1, z) - H(x - 1, z)) < .1) N.plane('te_atlas', x, ry + (mat === 'asphalt' ? .015 : .006) + .018 * (w / 2 - Math.max(0, Math.abs(off) - .36)) + .003, z, .72, .72, { rx: -HP, uv: C.manhole, wear: .5, gi: false }); } }
  /* ── 연석: ground.js 가 끝낸 곳부터 바탕판 끝까지 + 바탕판 테두리 ── */
  const curb = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)), v = x0 === x1; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; F.box('concrete', x, .06 + g0.range(-.012, .008), z, v ? .16 : 1.985, .18, v ? 1.985 : .16, { ry: g0.range(-.008, .008), color: g0.pick([0xffffff, 0xe4e2dc, 0xd2d2cc]), wear: g0.range(.5, 1), gi: false, skip: 'b' }); } };
  for (const s of [-1, 1]) { curb(s * 3.67, 60, s * 3.67, 139); curb(s * 3.67, -114, s * 3.67, -125); for (const t of [-1, 1]) curb(s * 64, t * 3.47, s * 139, t * 3.47); }
  for (const s of [-1, 1]) for (const [a, b] of [[-126, -3.6], [3.6, 140]]) F.box('concrete', s * 140, -.25, (a + b) / 2, .24, .78, b - a, { wear: .95, gi: false }); for (const z of [-126, 140]) for (const s of [-1, 1]) F.box('concrete', s * 71.9, -.25, z, 136.4, .78, .24, { wear: .95, gi: false });
  /* ── 큰 시설 ── */
  const at = (x, z, ry, y, fn) => { S.south = -ry; S.push({ x, y, z, ry }); fn(); S.pop(); }, res = (x, z, w, d, grassOff = 0) => { O.add(x, z, w, d); if (grassOff) clear.push([x, z, w, d, 0]); };
  // 한빛아파트: 두 동은 남향, 한 동은 길을 등지고 세로로
  res(-259, 95, 124, 97); { const w = 57, y = .02; at(-254, 83, PI, y, () => B.slab(rng(1), w, 5, '101')); at(-254, 119, PI, y, () => B.slab(rng(2), w, 5, '102')); at(-306.5, 93, HP, y, () => B.slab(rng(3), 50, 5, '103'));
    const lot = (x, z, a, b, n) => { pave(x - a / 2, z, x + a / 2, z, b, 'lot'); for (let i = 0; i <= n; i++) F.plane('paint', x - a / 2 + 1 + i * 2.5, gy(x, z) + .083, z + b / 2 - 2.4, .1, 4.6, { rx: -HP, color: 0xc9c7bd, wear: 1, gi: false }); clear.push([x, z, a, b, 0]); }; lot(-250, 71, 64, 12, 24); lot(-250, 109, 60, 11, 22); pave(-208, 48, -208, 143, 5, 'asphalt'); clear.push([-208, 95, 6, 94, 0]);
    at(-262, 56.5, .04, gy(-262, 56), () => B.playground(rng(4))); clear.push([-262, 56.5, 18, 14, 0]); const g = rng(5); at(-203.6, 58, -HP, .02, () => { A.house(g, 3.4, 2.8, { base: .15, flat: 1 }); }); // 경비실
    for (const [x, z] of [[-233, 57], [-226, 54], [-284, 57], [-291, 52], [-222, 62], [-283, 140], [-240, 139], [-228, 105]]) A.tree(rng(x * -7 | 0), x, gy(x, z), z, 7.5); for (const [a, b] of [[-319, -211], [-205, -200]]) { S.push({ x: a, y: .0, z: 48 }); A.fence(g, b - a, 1.3, 'block', { col: 1 }); S.pop(); } }
  // 초등학교: 교사는 북쪽, 운동장은 남쪽
  res(-236, 180, 132, 60); clear.push([-236, 186, 126, 46, 0]); { const g = rng(21); at(-238, 164, 0, H(-238, 164), () => B.school(rng(22), 66)); pave(-298, 188, -174, 188, 40, 'dirt'); at(-222, 171.5, 0, 0, () => B.podium()); at(-291, 189, HP, .0, () => B.goal(rng(23))); at(-181, 189, -HP, .0, () => B.goal(rng(24))); for (let i = 0; i < 3; i++) F.cyl('metal', [-228 - i * 1.6, 0, 172], [-228 - i * 1.6, 8 - (i === 1 ? -1 : 0), 172], .06, .04, 7, { color: 0xb4b6b4, wear: .8, gi: false });
    S.push({ x: -302, y: 0, z: 150.5 }); A.fence(g, 118, 1.5, 'block'); S.pop(); S.push({ x: -170, y: 0, z: 152, ry: -HP }); A.fence(g, 56, 1.5, 'paint'); S.pop(); for (let i = 0; i < 13; i++) { const x = -300 + i * 9.6 + g.range(-1.5, 1.5); A.tree(g, x, -.15, 206 + g.range(-1, 1), g.range(6, 9)); } for (const x of [-285, -279, -196, -190, -184]) A.tree(g, x, 0, 160, g.range(6, 8.5)); }
  // 미완공 아파트
  res(223, -88, 44, 44); clear.push([223, -88, 40, 34, 0]); at(223, -89, 0, .05, () => B.skeleton(rng(31), 6, 2, 5.2, 12)); { const g = rng(32); at(201, -66.2, 0, 0, () => { S.push({ x: 0 }); B.hoarding(g, 44); S.pop(); }); at(201, -110, -HP, 0, () => B.hoarding(g, 44)); F.plane('te_atlas', 214, 2.15, -66.11, 8, 1.0, { uv: C.hold, wear: .7, gi: false, rz: .02 }); for (let i = 0; i < 5; i++) at(205 + i * 7.5, -73 - (i % 2) * 2, g() * 6, .05, () => A.junk(g, 0, 0, 0)); }
  // 정미소와 주유소
  res(-39, 180, 44, 48); clear.push([-34, 178, 40, 30, 0]); at(-16, 178, HP, -.1, () => B.mill(rng(41), 20, 26)); pave(-15, 178, -4, 178, 14, 'concrete'); res(28, 176, 40, 34); clear.push([26, 176, 36, 30, 0]); at(14, 176, -HP, .02, () => B.gas(rng(42))); pave(3.5, 176, 14, 176, 24, 'lot');
  // 목욕탕과 굴뚝
  { const g = rng(51); if (!O.hit(-77.2, 34, 16, 17)) { res(-78, 34, 19, 17); at(-69, 34, HP, .14, () => { A.shop(g, 13, 12, 3); S.push({ x: 1, z: -15 }); B.chimney(g, 23); S.pop(); }); } }
  // 산자락 교회
  { const x = 40, z = -192; res(x, z - 9, 17, 22); clear.push([x, z - 9, 15, 20, 0]); at(x, z, 0, H(x, z) + .4, () => B.church(rng(61))); }
  O.add(348, 0, 90, 150); O.add(-385, 0, 40, 500); // 역 부지, 서쪽 끝
  /* ── 길가 채우기 ── */
  const count = { shop: 0, villa: 0, house: 0 }, yards = [];
  function put(g, type, x, z, ry, w, d, o = {}) { // x,z: 필지 전면 가운데. 앞쪽 = +z 로컬
    const s = Math.sin(ry), c = Math.cos(ry), cx = x - s * d / 2, cz = z - c * d / 2; if (O.hit(cx, cz, w + .5, d - .1, ry)) return false; for (const [a, b] of [[-w / 2, 0], [w / 2, 0], [-w / 2, -d], [w / 2, -d], [0, -d / 2]]) { const X = x + a * c + b * s, Z = z - a * s + b * c; if (inTown(X, Z) ? Math.abs(X) < 6 || Math.abs(Z) < 5.6 : R.roadsAt(X, Z, .4).length) return false; if (Z > 150 && H(X, Z) > .5) return false; if (X > 303) return false; }
    O.add(cx, cz, w + .3, d + .3, ry); clear.push([cx, cz, w, d, ry]); let y = -9; for (const a of [-w / 2, 0, w / 2]) y = Math.max(y, gy(x + a * c, z - a * s)); const yb = gy(x - s * d, z - c * d); y = Math.max(y + .02, Math.min(y + .5, yb - .3)); S.south = -ry; count[type]++;
    S.push({ x, y, z, ry }); if (type === 'shop') A.shop(g, w, d, o.fl, { base: .1 }); else if (type === 'villa') { S.push({ z: -1.4 }); A.villa(g, w - .8, d - 1.6, o.fl); S.pop(); if (g.chance(.5)) A.lpg(g, -w / 2 + .5, 0, -.6); }
    else { const yd = o.yard, gw = g.pick([2.2, 2.4, 2.8]), gx = -w / 2 + .3 + g.range(0, w - gw - .8), h = g.range(1.5, 2.0), k = g.pick(['block', 'block', 'paint', 'brick']); S.push({ z: -yd }); A.house(g, w - 1.7, d - yd - .5, { flat: g.chance(.28) }); S.pop(); S.push({ x: -w / 2 }); A.fence(g, gx + w / 2, h, k); S.pop(); S.push({ x: gx }); A.gate(g, gw, h); S.pop(); S.push({ x: gx + gw }); A.fence(g, w / 2 - gx - gw, h, k); S.pop(); S.push({ x: w / 2, z: 0, ry: HP }); A.fence(g, d - .4, h, 'block'); S.pop(); if (g.chance(.6)) { S.push({ x: -w / 2, z: -d + .4, ry: -HP }); A.fence(g, d - .4, h, 'block'); S.pop(); }
      if (inTown(x, z)) { const p = (a) => [x + a * c - s * yd / 2, z - a * s - c * yd / 2]; pave(...p(-w / 2 + .3), ...p(w / 2 - .3), yd - .5, 'dirt', { free: 1, y: .16 }); } if (g.chance(.34)) A.tree(g, ...(a => [a, A.gnd(a, -yd * .55)])(g.pick([-1, 1]) * (w / 2 - 1.6)), -yd * .55, g.range(4, 6.5)); { const a = g.range(-w / 2 + 1, w / 2 - 1), e = -yd * g.range(.3, .75); A.junk(g, a, A.gnd(a, e) + .01, e); } for (let i = 0; i < 5; i++) { const a = g.range(-w / 2 + .4, w / 2 - .4), e = -g.range(.3, yd - .3); A.weed(g, a, A.gnd(a, e), e, g.range(.3, 1)); } }
    S.pop(); return true; }
  let seed = 9000;
  /* 길을 따라가며 양쪽 채우기. line(s) → {x,z,tx,tz}; half 는 중심선에서 건물선까지 */
  function row(line, s0, s1, half, pick, o = {}) { for (const side of o.sides ?? [-1, 1]) { let s = s0; while (s < s1 - 5) { const g = rng(seed++), q = line(s), t = pick(q.x, q.z, g, side); if (!t) { s += 4; continue; } if (g.chance(o.gap ?? .08)) { s += g.range(4, 13); continue; } const w = t.w, m = line(Math.min(s1, s + w / 2)), nx = -m.tz * side, nz = m.tx * side, back = half + (t.set ?? 0); if (put(g, t.t, m.x + nx * back, m.z + nz * back, Math.atan2(-nx, -nz), w, t.d, t)) s += w + g.range(.1, t.t === 'shop' ? .4 : 1.2); else s += 1.6; } } }
  const straight = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / l, tz = (z1 - z0) / l; return [(s) => ({ x: x0 + tx * s, z: z0 + tz * s, tx, tz }), l]; };
  const shop = (g, fl, d) => ({ t: 'shop', w: g.range(7, 11.5), d: d ?? g.range(9.5, 12.5), fl }), villa = (g) => ({ t: 'villa', w: g.range(10.5, 15), d: g.range(11, 12.5), fl: g.pick([3, 3, 4]) }), house = (g) => { const yard = g.range(3, 4.6); return { t: 'house', w: g.range(9.5, 13), d: yard + g.range(6.3, 7.6), yard }; };
  { const [f, l] = straight(0, 48, 0, 138.5); row(f, 0, l, 6.2, (x, z, g) => shop(g, z < 78 ? g.pick([3, 3, 2]) : z < 108 ? g.pick([2, 3, 2]) : g.pick([2, 1, 2])), { gap: .04 }); }
  { const [f, l] = straight(0, -108, 0, -125.8); row(f, 0, l, 6.2, (x, z, g) => shop(g, g.pick([2, 3])), { gap: 0 }); }
  for (const s of [-1, 1]) { const [f, l] = straight(s * 61.4, 0, s * 139.8, 0); row(f, 0, l, 5.8, (x, z, g) => shop(g, Math.abs(x) < 100 ? g.pick([3, 2, 3]) : g.pick([2, 2, 1])), { gap: .05 }); }
  { const [f, l] = straight(140, 0, 302, 0); row(f, 0, l, 5.2, (x, z, g) => (g.chance(.85) ? shop(g, g.pick(x < 200 ? [2, 2, 1] : [1, 2, 1])) : house(g)), { gap: .07 }); }
  { const f = (s) => R.along('main_s', s); row(f, 1, 48, 6, (x, z, g) => shop(g, g.pick([1, 2, 1]))); row((s) => R.along('cross_w', s), 1, 200, 5, (x, z, g) => (x > -190 ? shop(g, g.pick([1, 2, 1])) : g.chance(.35) ? villa(g) : house(g)), { gap: .2 }); row((s) => R.along('main_n', s), 1, 150, 5.4, (x, z, g) => (z > -150 && g.chance(.5) ? shop(g, 2) : g.chance(.45) ? villa(g) : house(g)), { gap: .18 }); }
  for (const [x0, z0, x1, z1, w, , zone] of STREETS) { const [f, l] = straight(x0, z0, x1, z1); row(f, 1, l - 1, w / 2 + .35, (x, z, g) => { const k = g(); if (zone === 'n') return k < .2 ? villa(g) : house(g); if (inTown(x, z)) return k < .2 ? villa(g) : k < .72 ? house(g) : shop(g, g.pick([1, 2, 2])); return k < .13 ? villa(g) : k < .93 ? house(g) : shop(g, g.pick([1, 2])); }, { gap: zone === 'b' ? .48 : .8 }); await new Promise(q => setTimeout(q)); }
  /* ── 전신주 ── */
  const poles = (line, len, off, st = 38, s0 = 8) => { let prev = null; const g = rng(seed++); for (let s = s0; s < len; s += st) { const q = line(s), x = q.x - q.tz * off, z = q.z + q.tx * off; if (STREETS.some(([x0, z0, x1, z1, w]) => { const m = w / 2 - .3; return x > Math.min(x0, x1) - m && x < Math.max(x0, x1) + m && z > Math.min(z0, z1) - m && z < Math.max(z0, z1) + m; })) { s += 4 - st; continue; } if (x > 300 || (z > 150 && H(x, z) > 1.2) || O.L.some(b => b.d < 9 && b.w < 9 && Math.hypot(b.x - x, b.z - z) < b.R + .3 && Math.abs((x - b.x) * b.ux + (z - b.z) * b.uz) < b.w + .15 && Math.abs((x - b.x) * b.vx + (z - b.z) * b.vz) < b.d + .15) || (inTown(x, z) ? Math.abs(x) < 3.7 || Math.abs(z) < 3.5 : R.roadsAt(x, z, .1).length)) { prev = null; continue; } const p = A.pole(g, x, gy(x, z), z, Math.atan2(-q.tx, -q.tz)); if (prev) A.span(g, prev, p); prev = p; } };
  { const [f, l] = straight(0, 58, 0, 138); poles(f, l, 4.1, 26, 2); for (const s of [-1, 1]) { const [a, b] = straight(s * 72, 0, s * 139, 0); poles(a, b, 4.2 * s, 30, 2); } { const [a, b] = straight(150, 0, 300, 0); poles(a, b, 4.2, 32, 2); } for (const [n, e] of [['main_n', 175], ['cross_w', 230], ['main_s', 45]]) poles((s) => R.along(n, s), e, n === 'main_n' ? -4.6 : 4.4, 33, 6); }
  for (const [x0, z0, x1, z1, w] of STREETS) { const [f, l] = straight(x0, z0, x1, z1); poles(f, l, w / 2 - .12); }
  /* ── 폐차 ── */
  { const cars = builder('cars', { range: 130, cell: 60 }), g = (x, z) => inTown(x, z) ? 0 : Math.max(R.ground(x, z), H(x, z));
    const list = [ // 종류, x, z, 방향, 색, 바퀴별 바람 빠짐, 깨진 창, 적재함 색, 바닥 높이
      ['kei', 2.7, 84, .04, 0x9ba0a1, [.03, .085, .05, .07], [1, -2]], ['truck', 92, -2.5, HP + .03, 0xb9b6a8, [.05, .10, .06, .03], [-1], 0x5a6a52], ['sedan', -263, 72, .05, 0x2c3e52, [.09, .04, .085, .05], [1, -2], 0, H(-263, 72) + .165],
      ['sedan', 212, 2.4, -HP, 0x7d827e, [.04, .09, .03, .08], [2]], ['kei', -8.8, -147, .4, 0x5f7a8c, [.08, .03, .07, .06], [-1, 2]], ['sedan', 18.4, 176.1, HP + .07, 0x5e1f18, [.09, .05, .095, .07], [-1, 2], 0, .12]];
    await parked(ctx, cars, list.map(([kind, x, z, ry, color, dr, broken, bed, y], i) => { const c = Math.cos(ry), s = Math.sin(ry), q = (a, d) => g(x + a * c + d * s, z - a * s + d * c), f = (q(-.7, -1.3) + q(.7, -1.3)) / 2, k = (q(-.7, 1.2) + q(.7, 1.2)) / 2, l = (q(-.7, -1.3) + q(-.7, 1.2)) / 2, m = (q(.7, -1.3) + q(.7, 1.2)) / 2;
      return { kind, M: { x, y: y ?? (f + k) / 2, z, ry, rx: y === undefined ? Math.atan2(f - k, 2.5) : 0, rz: y === undefined ? Math.atan2(m - l, 1.4) : 0 }, dr, bed: bed || undefined, moss: 300 + i, S: { color, wear: 1, seed: [.71, .13, .85, .37, .37, .85][i], broken, glassWear: 1 } }; })); }
  /* ── 길가 잡초와 잡동사니, 빈터 ── */
  const g = rng(777); for (const [x0, z0, x1, z1, w] of STREETS) { const len = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / len, tz = (z1 - z0) / len; for (let s = 0; s < len; s += 3.6) for (const e of [-1, 1]) { if (g.chance(.45 + .4 * Math.sin(s * .21 + e))) continue; const o = e * (w / 2 + g.range(-.15, .3)), x = x0 + tx * s - tz * o, z = z0 + tz * s + tx * o; if (road(x, z, .3)) continue; A.weed(g, x, gy(x, z) + .02, z, g.chance(.2) ? g.range(.5, 1.0) : g.range(.14, .42)); } for (let s = 6; s < len; s += g.range(20, 44)) { const e = g.pick([-1, 1]), o = e * (w / 2 - .45), x = x0 + tx * s - tz * o, z = z0 + tz * s + tx * o; if (!road(x, z, .8)) A.junk(g, x, gy(x, z) + .03, z); } }
  for (const s of [-1, 1]) for (let z = 50; z < 139; z += .8) if (g.chance(.5)) A.weed(g, s * (g.chance(.5) ? 6.05 : 3.85), .13, z, g.range(.12, .5)); for (const s of [-1, 1]) for (const t of [-1, 1]) for (let x = 64; x < 139; x += .8) if (g.chance(.5)) A.weed(g, s * x, .13, t * (g.chance(.5) ? 5.7 : 3.65), g.range(.12, .5));
  // 바탕판 위 빈터: 흙이 드러나고 잡초가 우거진다
  let lots = 0; for (let i = 0; i < 900; i++) { const w = g.range(5, 12), d = g.range(5, 12), x = g.range(-138, 138), z = g.range(-124, 138); if (Math.abs(x) < 24 && Math.abs(z) < 112 && z < 50 || O.hit(x, z, w, d)) continue; O.add(x, z, w, d); lots++; pave(x - w / 2, z, x + w / 2, z, d, 'dirt', { free: 1, y: .15 }); for (let k = 0; k < w * d * .25; k++) A.weed(g, x + g.range(-w, w) / 2, .14, z + g.range(-d, d) / 2, g.chance(.35) ? g.range(.6, 1.4) : g.range(.2, .5)); if (g.chance(.4)) A.tree(g, x, .14, z, g.range(4, 7)); if (g.chance(.6)) A.junk(g, x + 1, .15, z + 1); }
  // 텃밭 이랑
  for (let i = 0; i < 400 && yards.length < 22; i++) { const x = g.range(-300, 296), z = g.range(-110, 208), w = g.range(9, 14), d = g.range(8, 13); if (inTown(x, z, 4) || Math.abs(H(x, z)) > .4 || road(x, z, 8) || O.hit(x, z, w + 1, d + 1)) continue; O.add(x, z, w, d); yards.push(1); clear.push([x, z, w, d, 0]); const y = H(x, z), n = Math.floor(d / 1.1); for (let k = 0; k < n; k++) { const zz = z - d / 2 + (k + .5) * 1.1; F.quad('concrete', [x - w / 2, y - .02, zz + .52], [x + w / 2, y - .02, zz + .52], [x + w / 2, y + .2, zz], [x - w / 2, y + .2, zz], { wear: .6, color: 0x7d6c50, gi: false }); F.quad('concrete', [x + w / 2, y - .02, zz - .52], [x - w / 2, y - .02, zz - .52], [x - w / 2, y + .2, zz], [x + w / 2, y + .2, zz], { wear: .6, color: 0x7d6c50, gi: false }); for (const s of [-1, 1]) F.raw('concrete', [x + s * w / 2, y - .02, zz + .52 * s, x + s * w / 2, y - .02, zz - .52 * s, x + s * w / 2, y + .2, zz], [s, 0, 0, s, 0, 0, s, 0, 0], [0, 0, 1, 0, .5, .3], [0, 1, 2], { wear: .6, color: 0x7d6c50, gi: false }); for (let e = 0; e < w * 1.2; e++) if (g.chance(.6)) A.weed(g, x + g.range(-w, w) / 2, y + .15, zz + g.range(-.1, .1), g.range(.25, .7)); } for (let k = 0; k < 6; k++) M.cyl('metal', [x - w / 2 + k * w / 5, y, z - d / 2], [x - w / 2 + k * w / 5, y + 1.4, z - d / 2], .02, .02, 4, { color: 0x7a5a45, wear: 1, gi: false, caps: false }); }
  mask(R, clear); ctx.mount('town_paving', roadCells({ roads: paths, farm: [], roadsAt: () => [], height: H }));
  console.log('[t] town_edge', JSON.stringify({ ...count, lots, gardens: yards.length, trisF: F.tris.n | 0, trisM: M.tris.n | 0, trisN: N.tris.n | 0 }));
}
/* 건물·포장 자리에서 풀과 숲 피복을 지운다(실행 중 메모리의 지도만. 파일은 그대로). 지형 색도 맨흙으로 바뀐다 */
function mask(R, rects) {
  const n = R.N, k = 1 / R.D.cell, cv = new OffscreenCanvas(n, n), q = cv.getContext('2d'); q.drawImage(R.tex.c1.image, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = '#0000ff';
  for (const [x, z, w, d, ry] of rects) { q.save(); q.translate((x - R.D.origin) * k + .5, (z - R.D.origin) * k + .5); q.rotate(-ry); q.fillRect(-w / 2 * k, -d / 2 * k, w * k, d * k); q.restore(); const c = Math.cos(ry), s = Math.sin(ry); for (let a = -w / 2; a <= w / 2; a += 1) for (let b = -d / 2; b <= d / 2; b += 1) { const i = Math.round((x + a * c + b * s - R.D.origin) * k), j = Math.round((z - a * s + b * c - R.D.origin) * k), e = (j * n + i) * 4; R.C1[e] = 0; R.C1[e + 1] = 0; } }
  R.tex.c1.image = cv; R.tex.c1.needsUpdate = true;
}
export function mountPaving(ctx, cells) { const rd = roadMeshes(ctx.scene, ctx.mats, cells); ctx.cullers.push((p, far) => { for (const m of rd.meshes) { const q = m.geometry.boundingSphere; m.visible = q.center.distanceTo(p) - q.radius < Math.min(420 + Math.max(0, p.y) * 12, far); } }); }
