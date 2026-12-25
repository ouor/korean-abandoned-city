// 옥상: 난간벽·방수 바닥·옥탑방·물탱크·안테나·간판 골조·교회 첨탑
import * as THREE from 'three';
import { PI, box5, decal, windowUnit, uvP, acUnit, wall } from './buildings_parts.js';
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
/* 원통형 물탱크: kind yellow|blue|sus */
export function tank(b, r, x, y, z, R, h, kind) {
  const c = { yellow: 0xc79a2a, blue: 0x2f6391, sus: 0xb9bfc0 }[kind], m = 'plastic', wear = r.range(.4, .8), P = [[.01, 0], [R * .97, 0], [R, .05]]; const k = kind === 'sus' ? 5 : 3; for (let i = 0; i < k; i++) { const a = h * (i + .3) / k; P.push([R, a], [R * 1.03, a + .04], [R * 1.03, a + .09], [R, a + .13]); } P.push([R, h * .97], [R * .9, h * 1.05], [R * .35, h * 1.16], [R * .33, h * 1.2], [R * .3, h * 1.24], [.005, h * 1.25]);
  b.push({ x, y, z, ry: r() * 6 }); b.geo(m, lathe(P, 20), { color: c, wear }); b.cyl('steel', [R * .9, .12, 0], [R * 1.25, .12, 0], .025, .025, 6, { gi: false }); b.pop();
}
export function stand(b, x, y, z, w, d, h) { for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box('rust', x + a * w / 2, y + h / 2, z + c * d / 2, .06, h, .06, {}); for (const q of [-1, 1]) { b.box('rust', x, y + h, z + q * d / 2, w + .1, .08, .06); b.box('rust', x + q * w / 2, y + h, z, .06, .08, d + .1); b.cyl('rust', [x - w / 2, y, z + q * d / 2], [x + w / 2, y + h, z + q * d / 2], .018, .018, 5, { gi: false }); } b.box('rust', x, y + h + .05, z, w + .08, .03, d + .08); }
export function dish(b, r, x, y, z, R, yaw, base) {
  const n = 8, P = []; for (let i = 0; i <= n; i++) { const q = i / n; P.push([Math.max(.004, R * q), R * .28 * q * q]); } for (let i = n; i >= 0; i--) { const q = i / n; P.push([Math.max(.004, R * q), R * .28 * q * q - .015]); } P.reverse();
  b.cyl('rust', [x, base ?? y - .9, z], [x, y, z], .025, .025, 6, { gi: false }); b.push({ x, y, z, ry: yaw, rx: .85 }); b.geo('metal', lathe(P, 20), { color: r.pick([0xc9c8c0, 0x9c9d98, 0xb4b0a4]), wear: r.range(.5, .95), gi: false }); b.cyl('steel', [0, .02, -R * .9], [0, R * .95, 0], .012, .012, 5, { gi: false }); b.cyl('plastic', [0, R * .88, 0], [0, R * 1.02, 0], .03, .03, 7, { gi: false, color: 0xaaa79a }); b.pop();
}
export function yagi(b, r, x, y, z, down = .3) { const h = r.range(1.8, 3), t = r.range(-.12, .12); b.push({ x, y, z, rz: t, ry: r() * 6 }); b.cyl('rust', [0, -down, 0], [0, h, 0], .02, .016, 6, { gi: false }); b.cyl('steel', [-.7, h - .1, 0], [.7, h - .1, 0], .01, .01, 5, { gi: false }); for (let i = 0; i < 8; i++) { if (r.chance(.15)) continue; const q = -.65 + i * .18; b.cyl('steel', [q, h - .1, -.38 + i * .02], [q, h - .1, .38 - i * .02], .006, .006, 4, { gi: false }); } b.pop(); }
/* 녹슨 옥상 간판 골조 */
export function signFrame(b, r, x0, x1, y, z, h) {
  const w = x1 - x0, n = Math.round(w / 1.3), lean = r.range(-.03, .03); b.push({ x: 0, y, z, rx: lean });
  for (let i = 0; i <= n; i++) { const x = x0 + w * i / n; b.box('rust', x, h / 2, 0, .06, h, .06, {}); b.cyl('rust', [x, h * .85, 0], [x, 0, -1.3], .025, .025, 5, { gi: false }); } for (const q of [.12, .45, .78, 1]) b.box('rust', (x0 + x1) / 2, h * q, 0, w + .1, .05, .05); for (let i = 0; i < n; i += 2) b.cyl('rust', [x0 + w * i / n, h * .12, .02], [x0 + w * (i + 1) / n, h, .02], .015, .015, 5, { gi: false });
  const m = Math.ceil(w / 1.1); for (let i = 0; i < m; i++) if (r.chance(.42)) { const a = x0 + w * (i + .5) / m; b.plane('bld_parts', a, h * .56, .035, w / m - .02, h * .84, { uv: ((u) => [u[0] + (u[2] - u[0]) * i / m, u[1], u[0] + (u[2] - u[0]) * (i + 1) / m, u[3]])(uvP('panelA')), wear: .95, rz: r.range(-.02, .02) }); b.plane('metal', a, h * .56, .03, w / m - .02, h * .84, { ry: PI, color: 0x77776f, wear: 1 }); }
  b.pop();
}
/* 상가교회 철골 첨탑과 꺼진 네온 십자가 */
export function steeple(b, r, x, y, z) {
  const H = 5.2, w0 = .95, w1 = .34, lv = 7, at = (k) => w0 + (w1 - w0) * k, L = { wear: .85, color: 0xb9bab2 }; b.push({ x, y, z, rz: .012 });
  b.box('concrete', 0, .1, 0, 2.3, .2, 2.3); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cyl('metal', [a * w0, .1, c * w0], [a * w1, H, c * w1], .045, .035, 6, L);
  for (let i = 0; i <= lv; i++) { const k = i / lv, q = at(k), yy = .1 + (H - .1) * k; for (const s of [-1, 1]) { b.cyl('metal', [-q, yy, s * q], [q, yy, s * q], .024, .024, 5, L); b.cyl('metal', [s * q, yy, -q], [s * q, yy, q], .024, .024, 5, L); } if (i < lv) { const q2 = at((i + 1) / lv), y2 = .1 + (H - .1) * (i + 1) / lv, f = i % 2 ? 1 : -1; for (const s of [-1, 1]) { b.cyl('metal', [-q * f, yy, s * q], [q2 * f, y2, s * q2], .017, .017, 5, L); b.cyl('metal', [s * q, yy, -q * f], [s * q2, y2, q2 * f], .017, .017, 5, L); } } }
  // 뾰족 지붕(함석)
  const a = w1 + .14, T = H + 1.5; b.box('metal', 0, H + .03, 0, a * 2, .07, a * 2, { color: 0x8b9490, wear: .9 }); for (const [p, q] of [[[-a, a], [a, a]], [[a, a], [a, -a]], [[a, -a], [-a, -a]], [[-a, -a], [-a, a]]]) b.quad('metal', [p[0], H + .06, p[1]], [q[0], H + .06, q[1]], [q[0] * .06, T, q[1] * .06], [p[0] * .06, T, p[1] * .06], { color: 0x7c8a86, wear: .9 });
  b.cyl('rust', [0, T - .2, 0], [0, T + .5, 0], .04, .04, 7); const cy = T + 1.45, hh = 1.05, hw = .62; b.box('metal', 0, cy, 0, .17, hh * 2, .13, { color: 0xc9c6bb, wear: .35 }); b.box('metal', 0, cy + .3, 0, hw * 2, .17, .13, { color: 0xc9c6bb, wear: .35 });
  for (const s of [-1, 1]) { const o = { color: 0x9c2a26, wear: .3, gi: false }, zz = s * .1; for (const e of [-.035, .035]) { b.cyl('plastic', [e, cy - hh + .05, zz], [e, cy + hh - .05, zz], .014, .014, 6, o); if (!(s === 1 && e > 0)) b.cyl('plastic', [-hw + .05, cy + .3 + e, zz], [hw - .05, cy + .3 + e, zz], .014, .014, 6, o); else b.cyl('plastic', [-hw + .05, cy + .3 + e, zz], [.12, cy + .3 + e, zz], .014, .014, 6, o); } for (let i = 0; i < 4; i++) b.box('plastic', 0, cy - .8 + i * .5, s * .085, .1, .02, .05, { color: 0x222222, gi: false }); }
  for (const [p, q] of [[-2.6, 1], [2.6, 1], [0, -3]]) b.cyl('cable', [0, H * .9, 0], [p, 0, q], .007, .007, 4, { gi: false }); b.cable('cable', [.3, H, .3], [1.2, .1, 1.4], .3, .012, 10); b.pop();
}
/* 옥탑방 */
export function penthouse(b, r, x0, x1, z0, z1, y, h, mat, lot) {
  const w = x1 - x0, d = z1 - z0, seed = r(), M = () => mat, wn = (W, n) => { const o = []; for (let i = 0; i < n; i++) { const c = W * (i + .5) / n, q = Math.min(1.3, W / n - .5) / 2; o.push({ x0: c - q, x1: c + q, y0: 1.0, y1: 2.0, d: .1 }); } return o; };
  const side = (px, pz, ry, W, holes) => { b.push({ x: px, y, z: pz, ry }); wall(b, W, 0, h, holes, M, { seed }); for (const k of holes) if (k.door) b.plane('bld_parts', (k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, -.08, k.x1 - k.x0, k.y1 - k.y0, { uv: uvP('doorG'), wear: .8 }); else windowUnit(b, r, k, { fr: ['alu', 0xffffff, .5], z: -.08, seed: r(), lod: true }); decal(b, 'stain0', W * .5, h - 1, 2, 2); b.pop(); };
  side(x0, z1, 0, w, [{ x0: .3, x1: 1.15, y0: .05, y1: 2.0, d: .1, door: 1 }, ...(w > 3 ? [{ x0: 1.6, x1: Math.min(w - .3, 3.0), y0: 1.0, y1: 2.0, d: .1 }] : [])]); side(x1, z1, PI / 2, d, wn(d, 1)); side(x0, z0, -PI / 2, d, wn(d, 1)); side(x1, z0, PI, w, []);
  b.box('concrete', (x0 + x1) / 2, y + h + .08, (z0 + z1) / 2, w + .5, .16, d + .5, { wear: .9 }); b.box('roofGreen', (x0 + x1) / 2, y + h + .18, (z0 + z1) / 2, w + .4, .04, d + .4, { wear: .8 }); b.drip([x0 - .2, y + h, z1 + .25], [x1 + .2, y + h, z1 + .25], .6);
}
/* 옥상 전체. o:{W,d,H,ph(난간벽 높이),mat,lod,church,seed,simple} */
export function roof(b, r, o) {
  const { W, d, H, ph, mat } = o, t = .16; b.plane(r.chance(.75) ? 'roofGreen' : 'concrete', W / 2, H + .03, -d / 2, W, d, { rx: -PI / 2, wear: r.range(.5, 1) });
  box5(b, t, W - t, H, H + ph, -t, -d + t, { wall: [mat[0] === 'paint' ? 'paint' : 'concrete', 0xb8b5aa, .8] }); b.quad('concrete', [W - t, H, -t], [t, H, -t], [t, H + ph, -t], [W - t, H + ph, -t], { wear: .8 }); b.quad('concrete', [t, H, -d + t], [W - t, H, -d + t], [W - t, H + ph, -d + t], [t, H + ph, -d + t], { wear: .8 });
  const cm = r.pick([['concrete', 0xffffff], ['concrete', 0xc9c5b8], ['metal', 0x77716a], ['metal', 0xa7a9a4]]), co = { color: cm[1], wear: .85 }, ov = r.range(.04, .1), cy = H + ph + .035; b.box(cm[0], W / 2, cy, -t / 2 + ov / 2, W, .08, t + ov * 2, co); b.box(cm[0], W / 2, cy, -d + t / 2, W, .08, t + .1, co); for (const x of [t / 2, W - t / 2]) b.box(cm[0], x, cy, -d / 2, t + .08, .08, d - t, co);
  b.drip([0, cy - .04, ov + t * .1 + .02], [W, cy - .04, ov + .03], .5);
  if (o.simple) return; const y = H + .03; let front = W * r.range(.2, .8);
  if (o.church) { steeple(b, r, W * .5, y, -1.5); }
  const pw = Math.min(W - 2, r.range(3, 5)), px = r.chance(.5) ? .6 : W - .6 - pw, pz = r.range(-4.5, -3.2) - (o.church ? 1.6 : 0), ph2 = r.range(2.35, 2.7), pd = r.range(3, 4.2); penthouse(b, r, px, px + pw, pz - pd, pz, y, ph2, r.pick([mat, ['paint', 0xa9b0a6, .8], ['brick', 0xffffff, .6], ['concrete', 0xffffff, .8]]));
  const kinds = ['yellow', 'yellow', 'blue', 'sus'], n = o.lod ? 1 : r.int(1, 2); { const R = r.range(.65, .85); tank(b, r, px + pw * .5, y + ph2 + .2, pz - pd * .5, R, r.range(1.3, 1.8), r.pick(kinds)); }
  if (n > 1 && !o.church) { const x = px < W / 2 ? W - 1.6 : 1.6, h = r.range(.9, 1.7), z = -r.range(1.7, 2.6); stand(b, x, y, z, 1.4, 1.4, h); tank(b, r, x, y + h + .06, z, .68, r.range(1.1, 1.5), r.pick(kinds)); }
  const nd = o.lod ? 1 : r.int(1, 3); for (let i = 0; i < nd; i++) dish(b, r, r.range(.6, W - .6), H + ph + r.range(.45, .9), -r.range(.25, .5), r.range(.3, .5), r.range(2, 4), H + .02); if (r.chance(.6)) yagi(b, r, px + .3, y + ph2 + .2, pz - .3); if (r.chance(.4)) yagi(b, r, r.range(1, W - 1), H + ph, -.3, ph);
  if (!o.church && r.chance(o.lod ? .45 : .34)) { const a = r.range(.5, 1.5); signFrame(b, r, a, W - r.range(.5, 1.5), H + .02, -.55, r.range(2.2, 3.1) + ph * .3); }
  else if (r.chance(.6)) { const hh = .55, c = { wear: .9, color: r.pick([0xa9aaa2, 0x54705f, 0xb7a06a]), gi: false }; for (const q of [.06, hh]) b.cyl('metal', [.1, cy + q, -t / 2], [W - .1, cy + q, -t / 2], .022, .022, 6, c); const m = Math.round(W / 1.2); for (let i = 0; i <= m; i++) b.cyl('metal', [.1 + (W - .2) * i / m, cy, -t / 2], [.1 + (W - .2) * i / m, cy + hh, -t / 2], .018, .018, 5, c); }
  if (!o.lod) { const z = pz + .9; for (const x of [1, W - 1]) b.cyl('rust', [x, y, z], [x, y + 1.9, z], .025, .025, 6, { gi: false }); for (const q of [0, .25]) b.cable('cable', [1, y + 1.85, z + q], [W - 1, y + 1.85, z + q], .12, .005, 8); for (const x of [1, W - 1]) b.cyl('rust', [x, y + 1.85, z - .05], [x, y + 1.85, z + .3], .014, .014, 5, { gi: false }); for (let i = 0; i < r.int(1, 3); i++) { const x = r.range(1.5, W - 1.5); b.plane('fabric', x, y + 1.38, z,  r.range(.5, 1.1), .8, { color: r.pick([0x8f8a80, 0x6a7788, 0xa06a5c]), wear: .9, rz: r.range(-.1, .1), gi: false }); }
    for (let i = 0; i < 2; i++) acUnit(b, r, r.range(1.5, W - 1.5), y, -r.range(1.2, 2.6), { ground: true, noDecal: true, top: y + .3 }); }
}
