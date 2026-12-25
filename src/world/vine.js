import { rng } from '../core/layout.js';
import { taper } from './tree_kit.js';
/* 덩굴. 받치는 면을 S(u, v) 로 받는다: u 가로, v 땅에서부터 면을 따라 잰 길이 → { p, n } 또는 받칠 것이 없으면 null.
   줄기는 S 위로만 뻗고 잎은 줄기 마디에서 나오므로 받침이 없는 곳에는 생기지 않는다. */
const CW = 256, NX = 4, NY = 2;
export function vineArt(mats) {
  if (mats.defs.vine_leaf) return; const cv = document.createElement('canvas'); cv.width = CW * NX; cv.height = CW * NY; const g = cv.getContext('2d'), r = rng(911); g.lineCap = g.lineJoin = 'round'; const hsl = (h, s, l) => `hsl(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%)`;
  /* 세 갈래로 얕게 갈라진 잎. (x,y) 잎자루 끝, a 잎끝 방향(0 위) */
  const leaf = (x, y, a, L, c) => { const S = [[0, .02], [.30, -.10], [.52, .14], [.60, .42], [.40, .50], [.34, .66], [.16, .84], [0, 1.02]]; g.save(); g.translate(x, y); g.rotate(a); g.scale(r.range(.78, 1), 1); g.beginPath(); g.moveTo(0, 0); for (const [u, v] of S) g.lineTo(u * L, -v * L); for (const [u, v] of [...S].reverse()) g.lineTo(-u * L * .96, -v * L); g.closePath(); g.fillStyle = hsl(...c); g.fill(); g.lineWidth = 1.6; g.strokeStyle = hsl(c[0] + 8, c[1] * .7, c[2] * 1.45); g.beginPath(); for (const [u, v] of [[0, .92], [.46, .36], [-.46, .36], [.24, .7], [-.24, .7]]) { g.moveTo(0, -.05 * L); g.lineTo(u * L, -v * L); } g.stroke(); if (r.chance(.35)) { g.fillStyle = 'rgba(58,36,18,.55)'; g.beginPath(); g.arc(r.range(-.2, .2) * L, -r.range(.3, .8) * L, r.range(.05, .13) * L, 0, 6.3); g.fill(); } g.restore(); };
  /* 묶음마다 물든 정도가 다르다: 대부분 어두운 녹색, 둘은 누렇게, 하나는 붉게 */
  const col = (i) => { const q = r(), k = i === 5 ? 2 : i === 2 || i === 6 ? 1 : 0; return k === 2 && q < .7 ? [r.range(10, 24), r.range(32, 42), r.range(18, 26)] : k && q < .6 || q > .94 ? [r.range(46, 62), r.range(28, 38), r.range(23, 31)] : [r.range(78, 104), r.range(22, 32), r.range(15, 24)]; };
  for (let i = 0; i < NX * NY; i++) { const ox = (i % NX) * CW, oy = (i / NX | 0) * CW; g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, CW - 4, CW - 4); g.clip(); let x = ox + CW / 2, y = oy + CW - 2, a = 0; const n = i % NX === 3 ? 3 : r.int(5, 7), P = [[x, y]]; for (let k = 0; k < n; k++) { a += r.range(-.35, .35) - a * .3; x += Math.sin(a) * 150 / n; y -= Math.cos(a) * 150 / n; P.push([x, y]); } g.strokeStyle = hsl(26, 26, 20); g.lineWidth = 4; g.beginPath(); P.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
    for (let k = 1; k <= n; k++) { const s = k === n ? 0 : k % 2 ? 1 : -1, t = s * r.range(.9, 1.5) + r.range(-.2, .2), d = s ? r.range(10, 20) : 2, px = P[k][0] + Math.sin(t) * d, py = P[k][1] - Math.cos(t) * d; g.lineWidth = 2; g.strokeStyle = hsl(18, 34, 28); g.beginPath(); g.moveTo(...P[k]); g.lineTo(px, py); g.stroke(); leaf(px, py, t, r.range(50, 70) * (n < 4 ? 1.25 : 1), col(i)); } g.restore(); }
  mats.atlas('vine_leaf', cv, { alphaTest: .42, foliage: true, sway: 1, double: true, rough: 1.6, fade: 0, streak: 0, bump: 0, porosity: .6 });
}
const nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/* starts: [{u, v, a, life}] a=0 위, ±1.57 옆. o.pull 돌아가려는 각(±), o.dens 마디마다 잎이 날 확률, o.size 잎 묶음 크기 */
export function vine(b, r, S, starts, o = {}) {
  const tone = r() ** 2 * .75, st = o.step ?? .12, Q = starts.map(s => ({ gen: 0, r: .009, ...s })), P = [], N = [], U = [], I = [], C = []; let nodes = 0; const max = o.max ?? 260;
  const card = (p, d, n, s) => { const w = nrm(crs(d, n)), m = nrm(crs(w, d)), f = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1, N1 = nrm([m[0] * f, m[1] * f + .45, m[2] * f]), k = P.length / 3, c = r.chance(tone) ? r.pick([2, 5, 6]) : r.pick([0, 1, 3, 4, 7]), u0 = (c % NX) / NX + .003, u1 = u0 + 1 / NX - .006, v0 = 1 - (Math.floor(c / NX) + 1) / NY + .006, v1 = v0 + 1 / NY - .012, t = r.range(.62, 1), sw = r.chance(.5); for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(...mad(mad(mad(p, w, x * s / 2), d, y * s), [0, -1, 0], y * s * .08)); N.push(...N1); U.push((x > 0) !== sw ? u1 : u0, y ? v1 : v0); const q = t * (y ? 1 : .72); C.push(q, q, q * .96); } /* 감는 방향을 법선과 맞춘다. 어긋나면 뒤집힌 잎이 하늘빛으로 하얗게 뜬다 */ f > 0 ? I.push(k, k + 1, k + 2, k, k + 2, k + 3) : I.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  while (Q.length && nodes < max) {
    const t = Q.shift(), pts = []; let { u, v, a } = t, last = null; const pull = t.a > .7 ? o.pull ?? 0 : t.a < -.7 ? -(o.pull ?? 0) : r.pick([-1, 1]) * (o.pull ?? 0), life = t.life ?? r.int(12, 26);
    for (let k = 0; k < life && nodes < max; k++) {
      const q = S(u, v); if (!q) break; nodes++; const h = mad(q.p, q.n, t.r + .004); pts.push(h);
      if (k && v > (o.bare ?? .1)) { const T = nrm([h[0] - last[0], h[1] - last[1], h[2] - last[2]]), B = crs(q.n, T); for (let e = 0; e < 2; e++) if (r.chance((o.dens ?? .8) * (e ? .55 : 1))) { const sd = (k + e) % 2 ? 1 : -1, d = nrm(mad(mad(mad(mad([0, 0, 0], B, sd * r.range(.5, 1)), T, r.range(0, .7)), q.n, r.range(.12, .62)), [0, -1, 0], r.range(.1, .8))); card(h, d, q.n, (o.size ?? .24) * r.range(.7, 1.3) * (1 - .35 * k / life)); } }
      if (k > 2 && t.gen < 3 && r.chance(o.fork ?? .16)) Q.push({ u, v, a: a + r.pick([-1, 1]) * r.range(.5, 1.2), gen: t.gen + 1, r: Math.max(.004, t.r * .7), life: Math.round(life * r.range(.4, .85)) });
      last = h; a += r.range(-.38, .38) + (pull - a) * .10; let ok = 0; for (const da of [0, .7, -.7, 1.4, -1.4]) { const nu = u + Math.sin(a + da) * st, nv = v + Math.cos(a + da) * st; if (S(nu, nv)) { u = nu; v = nv; a += da; ok = 1; break; } } if (!ok) break;
    }
    if (pts.length > 1) taper(b, 'wood', pts, pts.map((_, i) => t.r * (1 - .7 * i / pts.length)), 3, { color: 0x4a3a2a, gi: false, wear: .8 });
  }
  if (P.length) b.raw('vine_leaf', P, N, U, I, { gi: false, wear: .3, emitPow: .12, color: 0xffffff }, C);
}
/* 접힌 면(한 단면을 따라 꺾이는 면). prof(u) → [[옆 거리, 높이, 바깥쪽 법선 옆성분, 위성분], …] 꺾이는 점들, at(u, d, h) → 자리 */
export function folded(prof, at, u0, u1) {
  return (u, v) => { if (u < u0 || u > u1 || v < 0) return null; const L = prof(u); for (let i = 1; i < L.length; i++) { const a = L[i - 1], c = L[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (v <= l) { const t = l ? v / l : 0, q = at(u, a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t), z = at(u, a[0] + (c[0] - a[0]) * t + c[2], a[1] + (c[1] - a[1]) * t + c[3]); return { p: q, n: nrm([z[0] - q[0], z[1] - q[1], z[2] - q[2]]) }; } v -= l; } return null; };
}
/* 가드레일: 지주 밑에서 나와 지주를 감고 오른 뒤 이미 놓인 보를 따라 뻗고 앞으로 넘어 늘어진다. run 보의 점들 {x,y,z,nx,nz}, post [x, 땅높이, z] */
export function vineRail(b, r, run, dir, post) {
  const K = [0]; let j = 0, best = 1e9; run.forEach((q, i) => { if (i) K.push(K[i - 1] + Math.hypot(q.x - run[i - 1].x, q.y - run[i - 1].y, q.z - run[i - 1].z)); const d = Math.hypot(q.x - post[0], q.z - post[2]); if (d < best) { best = d; j = i; } }); const L = K[K.length - 1]; if (L < 1.5 || best > .6) return;
  const at = (u, d, h) => { let i = 1; while (i < K.length - 1 && K[i] < u) i++; const a = run[i - 1], c = run[i], t = Math.min(1, Math.max(0, (u - K[i - 1]) / (K[i] - K[i - 1] || 1))), m = (k) => a[k] + (c[k] - a[k]) * t; return [m('x') + m('nx') * dir * d, m('y') + h, m('z') + m('nz') * dir * d]; };
  const pr = [[-.012, -.156, 0, 0], [-.012, .165, -1, 0], [.088, .165, 0, 1], [.088, -.14, 1, 0]], S = folded(() => pr, at, .02, L - .02), top = at(K[j], -.012, -.12), pts = [], n = 9;
  for (let i = 0; i <= n; i++) { const t = i / n, w = t * 7 + r(), e = i === n ? 0 : .066, y = post[1] - .06 + (top[1] - post[1] + .06) * t; pts.push([post[0] + (top[0] - post[0]) * t ** 6 + Math.cos(w) * e, y, post[2] + (top[2] - post[2]) * t ** 6 + Math.sin(w) * e]); }
  taper(b, 'wood', pts, pts.map((_, i) => .013 - .005 * i / n), 3, { color: 0x4a3a2a, gi: false, wear: .8 });
  const s = []; for (let i = r.int(3, 6); i--;) s.push({ u: Math.min(L - .03, Math.max(.03, K[j] + r.range(-.05, .05))), v: r.range(.02, .2), a: (i % 2 && K[j] < L - .4 || K[j] < .4 ? 1 : -1) * r.range(.9, 1.5), life: r.int(10, 38) }); vine(b, r, S, s, { pull: 1.42, dens: .85, size: .25, bare: 0, max: 210, fork: .2 });
}
