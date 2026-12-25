// 건물 셸: 필지 44개의 외벽·창·셔터·계단실·설비·옥상 + 뒷골목 빌라/담장
import { rng } from '../core/layout.js';
import { facade } from '../core/facade.js';
import * as K from './buildings_parts.js';
import { roof, tank, dish } from './buildings_roof.js';
import { lane } from './buildings_lane.js';
const { PI, wall, windowUnit, grille, decal } = K, FH = 3.3;

/* 건물 하나의 외관 결정값 */
function look(F, r) {
  const base = [F.mat, F.color, r.range(.45, .9)], isP = F.mat === 'paint' || F.mat === 'concrete';
  const L = { base, fr: r.pick(K.FRAMES), style: r.pick([0, 0, 1, 1, 2]), uw: r.range(1.5, 2.0), winSeed: r(), seed: r(), belt: r.pick(['none', 'thin', 'thin', 'fat']), pil: r.chance(.4), sill: r.pick(['granite', 'concrete', 'concrete']), rot: F.mat === 'tile' && r.chance(.35), surround: r.chance(.3) };
  if (L.rot) base[3] = 1; L.ground = r.chance(.6) ? r.pick([['granite', 0xffffff, .5], ['granite', 0xb8a79c, .5], ['tile', 0x7a5c4c, .5], ['tile', 0xb7b4a8, .6], ['concrete', 0xffffff, .7]]) : base; if (F.lot.tag.startsWith('open') && !isP) L.ground = base;
  L.trim = r.pick([['concrete', 0xffffff, .8], ['paint', 0xd8d3c4, .8], ['granite', 0xe6dfd6, .5], ['paint', 0x8a7f74, .8]]); L.odd = isP && r.chance(.45) ? [r.int(1, F.lot.floors - 1), ['paint', r.pick([0xc7a38e, 0xa3b3b8, 0xd6cda6, 0x9fae98, 0xc3bdb2]), r.range(.5, .9)]] : null;
  L.span = r.chance(.3) ? r.pick([['tile', 0x8f7464, .6], ['tile', 0xb9b6aa, .6], ['paint', 0x9c9486, .8]]) : null; L.sideMat = F.mat === 'brick' ? ['brick', 0xffffff, .7] : r.pick([['paint', F.mat === 'paint' ? F.color : 0xbdb8a9, .9], ['concrete', 0xffffff, .8], ['paint', 0xb9b7ab, .9]]); return L;
}
/* 도로에 면한 외벽 한 면. S:{W,floors,H,ph,shops,stair,windows,bands,proj} */
function face(b, r, S, L, lod, voids, main) {
  const { W, H, ph } = S, holes = []; for (const w of S.windows) holes.push({ ...w, d: .15, win: 1 });
  for (const s of S.shops) s.type === 'open' ? holes.push({ x0: s.x0, x1: s.x1, y0: 0, y1: 3.0, d: 0 }) : holes.push({ x0: s.x0, x1: s.x1, y0: 0, y1: s.y1, d: .2 }); const sh = 2.35; if (S.stair) holes.push({ x0: S.stair.x0, x1: S.stair.x1, y0: 0, y1: sh, d: .2 });
  const matAt = (x, y) => { if (y < 3.3) return L.ground; const f = Math.floor(y / FH); if (L.odd && L.odd[0] === f && y < H) return L.odd[1]; if (L.span && y < H && y - f * FH < .95) return L.span; return L.base; };
  wall(b, W, 0, H + ph, holes, matAt, { seed: L.seed, ys: [FH, H, ...Array.from({ length: S.floors }, (_, i) => i * FH + .95), ...Array.from({ length: S.floors }, (_, i) => i * FH)] });
  // 창
  for (const w of S.windows) {
    const lodw = lod; windowUnit(b, r, w, { fr: L.fr, style: L.style, uw: L.uw, seed: L.winSeed, lod: lodw }); const cx = (w.x0 + w.x1) / 2, ww = w.x1 - w.x0;
    b.box(L.sill, cx, w.y0 - .035, .0, ww + .16, .07, .16, { wear: .8, skip: 'k' }); if (!lod) b.drip([w.x0, w.y0 - .07, .08], [w.x1, w.y0 - .07, .08], .4); if (L.surround) { b.box(L.trim[0], cx, w.y1 + .06, .025, ww + .24, .12, .05, { color: L.trim[1], wear: L.trim[2], skip: 'k' }); for (const x of [w.x0 - .06, w.x1 + .06]) b.box(L.trim[0], x, (w.y0 + w.y1) / 2, .025, .12, w.y1 - w.y0, .05, { color: L.trim[1], wear: L.trim[2], skip: 'ktb' }); }
    if (w.grille) grille(b, r, w.x0, w.x1, w.y0, w.y1); if (!lod) for (let i = 0; i < Math.max(1, ww / 2.6); i++) decal(b, r.pick(['stain0', 'stain1', 'rust2', 'lime']), r.range(w.x0, w.x1), w.y0 - .55, r.range(.7, 1.6), .95);
  }
  // 층간 띠
  if (L.belt !== 'none') for (let f = 1; f <= S.floors; f++) { const h = L.belt === 'fat' ? .2 : .1, p = L.belt === 'fat' ? .1 : .06; b.box(L.trim[0], W / 2, f * FH - .02, p / 2, W, h, p, { color: L.trim[1], wear: L.trim[2], skip: 'k', seed: L.seed }); if (!lod) b.drip([.1, f * FH - .02 - h / 2, p], [W - .1, f * FH - .02 - h / 2, p], .3); }
  if (L.pil) for (const x of [.16, W - .16]) b.box(L.trim[0], x, (H + ph + FH) / 2, .045, .3, H + ph - FH, .09, { color: L.trim[1], wear: L.trim[2], skip: 'kb', seed: L.seed });
  // 1층
  for (const s of S.shops) { if (s.type === 'open') continue; const D = s.type === 'glass' ? (lod ? K.junkRoom(b, r, s.x0, s.x1, 2.7, 3, .3) || (b.plane('glass', (s.x0 + s.x1) / 2, 1.3, -.1, s.x1 - s.x0, 2.6, { wear: .9 }), K.frame(b, L.fr[0], s.x0, s.x1, 0, 2.62, -.08, .06, .08, { color: L.fr[1] }), 3.2) : K.glassShop(b, r, s, L)) : s.type === 'boarded' ? K.boardedShop(b, r, s) : K.shutterShop(b, r, s, { lod }); if (D) voids.push([s.x0, s.x1, D]); if (s.type.includes('shutter') && !lod) b.sound('shutter', (s.x0 + s.x1) / 2, 1.5, 0); }
  if (S.stair) { const D = K.stairwell(b, r, S.stair, { fr: L.fr, open: r.chance(.55), lod }, sh); voids.push([S.stair.x0, S.stair.x1, D]); const c = (S.stair.x0 + S.stair.x1) / 2; if (r.chance(.6)) { b.box('concrete', c, 2.52, .32, 1.6, .1, .64, { wear: .9, skip: 'k', rx: .02 }); b.drip([c - .8, 2.46, .64], [c + .8, 2.46, .64], 1.4); decal(b, 'rust2', c, 2.0, .6, .8, { z: .008 }); } else { b.box('bld_parts', c, 2.6, .4, 1.6, .02, .85, { uv: K.uvP('frp'), rx: .28, wear: .9 }); for (const q of [-.72, .72]) b.cyl('rust', [c + q, 2.35, .01], [c + q, 2.52, .74], .012, .012, 5, { gi: false }); b.drip([c - .8, 2.47, .82], [c + .8, 2.47, .82], 1.6); } }
  // 균열·얼룩
  if (!lod) { const area = W * H; for (let i = 0; i < area / 16; i++) { const y = r.range(1, H + ph - .6); decal(b, r.pick(['crack0', 'crack1', 'crack2', 'crack3', 'mold', 'stain0', 'stain1', 'patch0', 'patch1', 'lime', 'anchor']), r.range(.9, W - .9), y, r.range(.7, 2), r.range(.7, 2), { flip: r.chance(.5), clipTo: 1, z: .004 + i * .0002, skipHoles: 1 }); } for (let i = 0; i < W / 1.6; i++) decal(b, r.pick(['stain0', 'stain1', 'mold']), r.range(.8, W - .8), H + ph - .95, r.range(1, 2.2), 1.9); for (const x of [.5, W - .5]) decal(b, 'mold', x, .55, 1, 1, { z: .006 }); }
}
/* 데칼이 개구부에 걸치면 창 앞에 떠 보이므로 걸러낸다 */
function clipDecals(b, holes) { const p = b.plane; b.plane = function (m, cx, cy, cz, w, h, o = {}) { if (m === 'bld_decal' && o.skipHoles && holes.some(q => cx + w / 2 > q.x0 && cx - w / 2 < q.x1 && cy + h / 2 > q.y0 && cy - h / 2 < q.y1)) return; return p.call(this, m, cx, cy, cz, w, h, o); }; return () => { delete b.plane; }; }

/* 전면 설비: 홈통·가스관·실외기·통신선·어닝 */
function frontGear(b, r, F, S, L, lod) {
  const { W, H, ph } = S, right = !F || F.proj.x < W / 2, gx = right ? W - .13 : .13, dx = right ? .10 : W - .10;
  const pc = r.pick([0x8f9290, 0xc3bda9, 0x5d6b62]); K.pipe(b, r, [[dx, H + .1], [dx, 1.2], [dx, .12]], .045, r.chance(.5) ? 'plastic' : 'steel', pc, { wear: .8 }); b.box('steel', dx, H + .05, .09, .2, .22, .18, { wear: .9 }); b.cyl('plastic', [dx, .14, .075], [dx + (right ? .06 : -.06), .03, .2], .045, .045, 8, { color: pc, gi: false }); b.sound('gutter', dx, .3, .2, .4);
  const gc = r.pick([0xc9a23a, 0xc9a23a, 0xb9b7a6]); const top = (S.floors - 1) * FH + .45; K.pipe(b, r, [[gx, .3], [gx, top], [gx + (right ? -1 : 1) * r.range(.7, 1.6), top]], .02, 'metal', gc, { off: .06 }); for (let f = 1; f < S.floors - 1; f++) if (r.chance(.6)) { const y = f * FH + .45; K.pipe(b, r, [[gx, y], [gx + (right ? -1 : 1) * r.range(.6, 2.2), y]], .016, 'metal', gc, { off: .055 }); }
  if (lod) { for (let f = 1; f < S.floors; f++) if (r.chance(.6)) K.acUnit(b, r, r.range(1.2, W - 1.6), f * FH + .14); return; }
  for (let f = 1; f < S.floors; f++) { const ws = S.windows.filter(w => w.floor === f), used = []; for (let i = 0; i < W / 3; i++) if (r.chance(.62) && ws.length) { const x = r.range(1.15, W - 1.75), y = f * FH + r.range(.12, .3); if (used.some(u => Math.abs(u - x) < 1.25)) continue; used.push(x); K.acUnit(b, r, x, y, .07, { top: f * FH + 1.0 }); } }
  if (r.chance(.85)) K.cableRun(b, r, .3, W - .3, 3.84, r.int(3, 6)); if (S.floors > 2 && r.chance(.6)) K.cableRun(b, r, W * .3, W - .2, 2 * FH + .55, 3); K.cableRun(b, r, .2, W - .2, H + ph * .4, 2);
  { const x = right ? W - .27 : .27; if (r.chance(.6)) b.tube('cable', [[x, 3.8, .04], [x + .02, 5, .03], [x - .02, H * .7, .035], [x, H + .3, .03]], .02, 5, { gi: false }); }
  if (S.stair) { const x = (S.stair.x0 < W / 2 ? S.stair.x1 + .15 : S.stair.x0 - .15); K.cabinet(b, r, 'meterE', x, 1.75, .2, .3, .12); if (r.chance(.5)) K.cabinet(b, r, 'fuse', x, 1.32, .22, .3, .1); b.tube('cable', [[x, 1.9, .06], [x, 2.7, .04], [x + .05, 3.8, .03]], .012, 5, { gi: false }); }
  for (const s of S.shops) { if (r.chance(s.type === 'open' ? .5 : .42)) K.awning(b, r, s.x0 + r.range(0, .1), s.x1 - r.range(0, .1), 2.70, r.range(.8, 1.15), r.range(.38, .55)); }
}
/* 측면/후면: 화장실 창·배관·실외기·방범창·균열 */
function flank(b, r, S, L, o = {}) {
  const { W, H, ph } = S, M = o.mat || L.sideMat, holes = [], lod = o.lod;
  if (!o.blank) for (let f = 0; f < S.floors; f++) { let x = r.range(.9, 1.8); while (x < W - 1.2) { const big = r.chance(.35), w = big ? r.range(1.2, 1.8) : r.range(.5, .75), y = f * FH + (f ? 0 : .25), y0 = big ? y + 1.0 : y + 1.55, y1 = big ? y + 2.25 : y + 2.15; if (x + w < W - .6 && r.chance(.72) && !(o.keep && f === 0 && x < o.keep[1] && x + w > o.keep[0])) holes.push({ x0: x, x1: x + w, y0, y1, d: .13, floor: f, big, grille: f < 2 && r.chance(.75), broken: r.chance(.18), open: r.chance(.12) }); x += w + r.range(.9, 2.4); } }
  const doors = (o.doors || []).map(x => ({ x0: x, x1: x + .92, y0: .02, y1: 2.06, d: .14, door: 1 })); for (const q of doors) for (let i = holes.length; i--;) if (holes[i].floor === 0 && holes[i].x1 > q.x0 - .2 && holes[i].x0 < q.x1 + .2) holes.splice(i, 1);
  wall(b, W, 0, H + ph, [...holes, ...doors, ...(o.voids || [])], (x, y) => (o.low && y < o.low[0] ? o.low[1] : M), { seed: L.seed * .7, ys: o.low ? [o.low[0]] : [] });
  for (const w of holes) { windowUnit(b, r, w, { fr: r.chance(.7) ? L.fr : r.pick(K.FRAMES), style: 0, uw: 1.6, z: -.10, seed: L.winSeed, lod }); b.box('concrete', (w.x0 + w.x1) / 2, w.y0 - .03, .02, w.x1 - w.x0 + .12, .06, .1, { wear: .9, skip: 'k' }); if (w.grille) grille(b, r, w.x0, w.x1, w.y0, w.y1); if (!lod) decal(b, r.pick(['stain0', 'rust1', 'rust2']), (w.x0 + w.x1) / 2, w.y0 - .7, Math.max(.7, w.x1 - w.x0), 1.35); }
  for (const q of doors) { b.plane('bld_parts', (q.x0 + q.x1) / 2, 1.04, -.12, .92, 2.04, { uv: K.uvP(r.pick(['doorS', 'doorG'])), wear: .9 }); b.box('concrete', (q.x0 + q.x1) / 2, .02, .1, 1.1, .12, .4, { wear: .9 }); b.box('bld_parts', (q.x0 + q.x1) / 2, 2.3, .3, 1.3, .02, .6, { uv: K.uvP('frp'), rx: .3, wear: 1 }); b.drip([q.x0 - .2, 2.2, .58], [q.x1 + .2, 2.2, .58], 1.4); }
  if (lod) return; const free = (x, y0, y1, m = .15) => !holes.concat(doors).some(q => x > q.x0 - m && x < q.x1 + m && y1 > q.y0 - .1 && y0 < q.y1 + .1);
  if (S.floors > 1 && !o.blank) for (let f = 1; f <= S.floors - 1; f++) b.box('concrete', W / 2, f * FH - .03, .015, W, .16, .03, { wear: .9, skip: 'k', gi: false });
  const spots = []; for (let i = 0; i < 40; i++) { const x = r.range(.3, W - .3); if (free(x, 0, H, .12) && !(o.keep && x > o.keep[0] && x < o.keep[1]) && spots.every(s => Math.abs(s - x) > .45)) spots.push(x); }
  const sp = () => spots.pop(); let x; if ((x = sp()) !== undefined) K.pipe(b, r, [[x, H + .1], [x, .1]], .055, 'plastic', r.pick([0x8c8f8c, 0xb7b2a0]), { wear: .9 }), decal(b, 'mold', x, 1.0, 1, 1.6), b.sound('gutter', x, .3, .2, .5); if ((x = sp()) !== undefined) K.pipe(b, r, [[x, H - .4], [x, .1]], .04, 'plastic', 0x8a8678, { wear: .9 }); if ((x = sp()) !== undefined) { K.pipe(b, r, [[x, .2], [x, H - 1]], .02, 'metal', 0xc9a23a, { off: .06 }); for (let f = 0; f < S.floors; f++) { const y = f * FH + 1.35; if (free(x + .35, y - .3, y + .4, .2) && x + .5 < W) { K.gasMeter(b, r, x + .35, y); K.pipe(b, r, [[x, y + .24], [x + .28, y + .24]], .014, 'metal', 0xc9a23a, { off: .1 }); } } }
  if ((x = sp()) !== undefined && !o.noDuct) K.duct(b, r, x, 2.5, H + ph + .5, r.range(.24, .36));
  for (let f = 0; f < S.floors; f++) { const us = []; for (let i = 0; i < W / 3.6; i++) { const xx = r.range(.9, W - 1.4), y = f * FH + (f ? .1 : 2.35); if (free(xx, y - .3, y + .6, .5) && us.every(u => Math.abs(u - xx) > 1.3) && us.push(xx)) K.acUnit(b, r, xx, y, .06, { top: y + 1.0 }); } }
  for (let i = 0; i < 2; i++) { const xx = r.range(.6, W - .6), y = r.range(2.2, H - 1); if (free(xx, y - .2, y + .2, .2)) { b.box('bld_parts', xx, y, .07, .32, .32, .14, { uv: K.uvP('vent'), wear: .9, gi: false }); decal(b, 'soot', xx, y + .45, .8, .9); } }
  K.cableRun(b, r, .3, W - .3, 2.75 + r.range(0, .3), 4); if (r.chance(.6)) { const xx = r.range(1, W - 1); if (free(xx, 1.2, 2, .3) && !(o.keep && xx > o.keep[0] - .3 && xx < o.keep[1] + .3)) K.cabinet(b, r, r.pick(['breaker', 'tele']), xx, 1.55, .42, .5, .18); }
  const un = clipDecals(b, holes); for (let i = 0; i < W * H / 9; i++) decal(b, r.pick(['crack0', 'crack1', 'crack2', 'crack3', 'mold', 'mold', 'stain0', 'stain1', 'patch0', 'patch1', 'lime', 'rust1']), r.range(1, W - 1), r.range(.9, H), r.range(.8, 2.2), r.range(.8, 2.2), { flip: r.chance(.5), skipHoles: 1, z: .004 + i * .0002 }); un(); for (let i = 0; i < W / 1.4; i++) { decal(b, r.pick(['stain0', 'stain1', 'mold']), r.range(.9, W - .9), H + ph - 1, r.range(1.2, 2.2), 2); }
}
/* 모퉁이 건물 측면: 전면과 같은 어휘(창띠·셔터·간판 틀) */
function cornerSide(b, r, F, L, W, voids, left) { // 치수는 전면 모서리에서 잰 거리(signs.js 의 모퉁이 간판과 같은 기준)
  const mx = (p, q) => left ? [W - q, W - p] : [p, q];
  const w = [], sh = [], n = 3; for (let f = 1; f < F.lot.floors; f++) { const y = f * FH; if (F.layoutKind === 0) w.push([f, .7, W * .62], [f, W * .7, W - .7]); else for (let i = 0; i < n; i++) { const s = (W - 1.4 - (n - 1) * .7) / n, a = .7 + i * (s + .7); w.push([f, a, a + s]); } }
  const windows = w.map(([f, x0, x1]) => ({ floor: f, x0, x1, y0: f * FH + .95, y1: f * FH + 2.4, open: r.chance(.12), broken: r.chance(.22), grille: f === 1 && r.chance(.25) })); for (const [p, q] of [mx(.5, 5.4), mx(5.9, 9.5)]) sh.push({ x0: p, x1: q, y0: 0, y1: 2.62, type: r.pick(['shutter', 'shutter', 'halfshutter', 'glass']) });
  const S = { W, floors: F.lot.floors, H: F.H, ph: F.parapet, windows, shops: sh, stair: null, bands: [] }; const un = clipDecals(b, [...windows, ...sh]); face(b, r, S, L, false, voids, false); un(); 
  const dc = mx(10.4, 11.4); b.plane('bld_parts', (dc[0] + dc[1]) / 2, 1.03, .012, .9, 2.04, { uv: K.uvP('doorS'), wear: .95 }); K.frame(b, 'metal', dc[0], dc[1], 0, 2.1, .02, .05, .05, { color: 0x77796f, wear: .9 }); frontGear(b, r, { proj: { x: W } }, S, L, false); return S;
}
/* 후면 철제 비상계단 (지그재그) */
function fireStair(b, r, x0, floors, dir) {
  const w = .82, L = 3.3, c = { color: r.pick([0x5d6a60, 0x6f6a5f, 0x7a4a3a]), wear: .95 }; const R = (p, q, s = .018) => b.cyl('metal', p, q, s, s, 5, { ...c, gi: false }); b.push({ x: x0 }); const z0 = .06, z1 = z0 + w;
  for (let f = 0; f < floors - 1; f++) { const up = (f % 2 ? -1 : 1) * dir, a = up > 0 ? 0 : L, y = f * FH; for (const z of [z0, z1]) b.quad('metal', [a, y - .1, z], [a + up * L, y + FH - .1, z], [a + up * L, y + FH + .1, z], [a, y + .1, z], c), b.quad('metal', [a + up * L, y - .1 + FH, z], [a, y - .1, z], [a, y + .1, z], [a + up * L, y + FH + .1, z], c); for (let i = 0; i < 15; i++) b.box('metal', a + up * L * (i + .5) / 15, y + FH * (i + .6) / 15, (z0 + z1) / 2, .24, .02, w, { ...c, gi: i % 2 === 0 }); const lx = a + up * (L + .45); b.box('metal', lx, y + FH, (z0 + z1) / 2, .95, .06, w, c); for (const z of [z0 + .02, z1 - .02]) { if (z > .3 || true) { R([a, y + .95, z], [a + up * L, y + FH + .95, z], .02); R([a, y + .5, z], [a + up * L, y + FH + .5, z], .012); } for (let i = 0; i <= 4; i++) R([a + up * L * i / 4, y + FH * i / 4, z], [a + up * L * i / 4, y + FH * i / 4 + .95, z], .014); } const ex = a + up * (L + .9); for (const q of [.5, .95]) { R([a + up * L, y + FH + q, z1 - .02], [ex, y + FH + q, z1 - .02]); R([ex, y + FH + q, z0], [ex, y + FH + q, z1]); } R([ex, y + FH, z1 - .02], [ex, y + FH + .95, z1 - .02]); R([ex, f ? y - FH * 0 : 0, z1 - .05], [ex, y + FH, z1 - .05], .03); if (f === 0) b.collider(0, 0, 0, L, 2.4, z1); b.sound('metalRoof', lx, y + FH, .5, .6); }
  b.pop();
}
/* 열린 점포의 비워진 볼륨 둘레 마감 (안쪽 면). 비상구 유도등이 있는 필지는 뒤쪽 복도를 더 판다 */
function hollowShell(b, r, F, W, d, voids) {
  const h = F.hollow, e = .012, x0 = h.x0 - e, x1 = h.x1 + e, y1 = h.y1 + e, zb = h.z0 - e, wm = ['paintIn', 0xb9b3a4, .85]; const ex = F.lot.tag === 'open-exit';
  b.quad('paintIn', [x0, -e, 0], [x0, -e, zb], [x0, y1, zb], [x0, y1, 0], { color: wm[1], wear: .85 }); b.quad('paintIn', [x1, -e, zb], [x1, -e, 0], [x1, y1, 0], [x1, y1, zb], { color: wm[1], wear: .85 }); b.quad('concrete', [x0, -e, 0], [x1, -e, 0], [x1, -e, zb], [x0, -e, zb], { wear: .9 }); b.quad('concrete', [x0, y1, zb], [x1, y1, zb], [x1, y1, 0], [x0, y1, 0], { wear: .9 });
  const q = [2.0, 3.6]; b.push({ x: x0, z: zb }); wall(b, x1 - x0, -e, y1, ex ? [{ x0: q[0] - x0, x1: q[1] - x0, y0: 0, y1: 2.9, d: 0 }] : [], () => wm); b.pop();
  if (ex) { K.box5(b, q[0], q[1], 0, 2.9, zb, -11.4, { wall: ['paintIn', 0xa9b0a4, .85], floor: ['floorIn', 0xb0aca0, .8], ceil: ['ceilIn', 0xffffff, .9], back: ['paintIn', 0xa9b0a4, .9] }); b.plane('bld_parts', 2.8, 1.03, -11.38, .92, 2.04, { uv: K.uvP('doorG'), wear: .7 }); b.collider(q[0] - .3, 0, -11.5, q[1] + .3, 3, -11.3); }
  b.collider(0, 0, -d, h.x0, F.H, 0); b.collider(h.x1, 0, -d, W, F.H, 0); if (ex) { b.collider(h.x0, 0, -d, q[0], 3, h.z0); b.collider(q[1], 0, -d, h.x1, 3, h.z0); } else b.collider(h.x0, 0, -d, h.x1, 3, h.z0);
  voids.push(ex ? [h.x0, h.x1, 9, q, 11.4] : [h.x0, h.x1, 9]);
}
function fillBody(b, F, W, d, voids) { // 몸통 채우기: 1층의 빈 방들은 남긴다
  const col = F.mat === 'brick' ? 0x6a4a40 : 0x77746a; b.fill(.25, 3.05, -d + .25, W - .25, F.H, -.4, col); const V = [...voids].sort((a, c) => a[0] - c[0]); let x = .25;
  for (const v of V) { if (v[0] - x > .1) b.fill(x, 0, -d + .25, v[0], 3.05, -.25, col); if (v[3]) { b.fill(v[0], 0, -d + .25, v[3][0], 3.05, -v[2] - .1, col); b.fill(v[3][1], 0, -d + .25, v[1], 3.05, -v[2] - .1, col); b.fill(v[3][0], 0, -d + .25, v[3][1], 3.05, -v[4] - .1, col); } else b.fill(v[0], 0, -d + .25, v[1], 3.05, -v[2] - .1, col); x = v[1]; } if (W - .25 - x > .1) b.fill(x, 0, -d + .25, W - .25, 3.05, -.25, col);
}
/* 필지별 측면/후면 노출: a=alley(골목) b=blank(이웃에 가림) c=corner */
const EXPO = { 0: { rear: 1 }, 1: { rear: 1 }, 2: { rear: 1, right: 'a' }, 3: { rear: 1, left: 'a' }, 4: { rear: 1, stair: 1 }, 5: { rear: 1 }, 6: { rear: 1, stair: 1 }, 7: { rear: 1 }, 8: { rear: 1, right: 'l' }, 9: { right: 'l' }, 14: { left: 'a', rear: 1 }, 15: { right: 'a', rear: 1 }, 19: { left: 'l' }, 23: { left: 'l' }, 27: { right: 'l' }, 28: { right: 'a' }, 31: { left: 'l' }, 35: { right: 'l' }, 39: { right: 'l' }, 43: { left: 'l' } };

function building(b, r, lot, CURB) {
  const F = facade(lot), L = look(F, r), W = lot.w, d = lot.d, lod = lot.detail === 1, X = EXPO[lot.id] || {}, voids = [], S = { W, floors: lot.floors, H: F.H, ph: F.parapet, shops: F.shops, stair: F.stair, windows: F.windows, bands: F.bands };
  b.push({ x: lot.x, y: CURB, z: lot.z, ry: lot.ry });
  const un = clipDecals(b, [...F.windows, ...F.shops, { ...F.stair, y0: 0, y1: 2.4 }]); face(b, r, S, L, lod, voids, true); un(); frontGear(b, r, F, S, L, lod);
  if (lot.tag.startsWith('open')) hollowShell(b, r, F, W, d, voids); else b.collider(0, 0, -d, W, F.H, 0); fillBody(b, F, W, d, voids);
  const cs = lot.corner && (Math.abs(b.world(0, 0, 0).z) < Math.abs(b.world(W, 0, 0).z) ? 'left' : 'right'); // 교차로 쪽 측면은 좌표로 판정
  const T = { floors: lot.floors, H: F.H, ph: F.parapet };
  const sides = [['right', { x: W, z: 0, ry: PI / 2 }], ['left', { x: 0, z: -d, ry: -PI / 2 }]];
  for (const [n, fr] of sides) { b.push(fr); if (X[n] === 'a' && L.sideMat[0] === 'concrete') L.sideMat = ['paint', r.pick([0xc9c5b6, 0xbfc4bd, 0xcfc3ab]), .9]; if (cs === n) { const v = []; cornerSide(b, r, F, L, d, v, n === 'left'); } else if (X[n] === 'a') flank(b, r, { ...T, W: d }, L, { keep: lot.id === 2 ? [2.3, 4.5] : null, doors: lot.id === 15 ? [7] : [], low: r.chance(.5) ? [1.2, ['concrete', 0xffffff, .9]] : null }); else flank(b, r, { ...T, W: d }, L, { blank: X[n] !== 'l', lod: true }); if (!X[n] && cs !== n) { for (let i = 0; i < 4; i++) decal(b, r.pick(['stain0', 'stain1', 'crack1', 'mold', 'patch0']), r.range(1.2, d - 1.2), F.H - r.range(-.1, 2), 2, 2); } b.pop(); }
  b.push({ x: W, z: -d, ry: PI }); if (X.rear) { flank(b, r, { ...T, W }, L, { doors: [X.stair ? W - 1.6 : r.range(1, W - 2)], low: r.chance(.4) ? [1.0, ['concrete', 0xffffff, .9]] : null, lod, noDuct: X.stair }); if (X.stair) fireStair(b, r, 1.2, lot.floors, 1); } else flank(b, r, { ...T, W }, L, { blank: true, lod: true }); b.pop();
  roof(b, r, { W, d, H: F.H, ph: F.parapet, mat: L.base, lod: lod || !lot.main, church: lot.tag === 'church', seed: L.seed }); b.pop();
}
export async function build(ctx) {
  await K.makeAtlases(ctx); const { layout } = ctx;
  for (const lot of layout.LOTS) { const b = K.seeded(ctx.b, lot.seed * 7 + 3); building(b, rng(lot.seed * 13 + 5), lot, layout.CURB_H); await new Promise(q => setTimeout(q)); }
  const b = K.seeded(ctx.b, 4242); lane(b, rng(777), layout);
}
