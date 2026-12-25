import { facade } from '../core/facade.js';
/* 식생: 잡초 · 담쟁이 · 젖은 낙엽 · 진흙 · 말라 죽은 가로수와 화분. 잎 텍스처는 아틀라스 1장(8x4칸, 칸당 512px)에 직접 그린다. */
const CW = 512, COLS = 8, ROWS = 4, MAT = 'vegLeaf', BARK = 'vegBark';
const T = { green: 0, arch: 1, dry: 2, mixed: 3, fox: 4, foxDry: 5, mug: 6, horse: 7, rosette: 8, clover: 9, stalk: 10, hops: 11, sprout: 12, twigA: 13, twigB: 14, strand: 15, ivy0: 16, ivy1: 17, ivy2: 18, ivy3: 19, ivyS0: 20, ivyS1: 21, twigBits: 22, fall0: 24, fall1: 25, litter0: 26, litter1: 27, litter2: 28 };
const cellUV = (i, sub, n = 1) => { const c = i % COLS, r = Math.floor(i / COLS), e = 2 / CW, s = sub === undefined ? 0 : sub % n, t = sub === undefined ? 0 : Math.floor(sub / n) % n, k = sub === undefined ? 1 : 1 / n; const u0 = (c + s * k + e) / COLS, u1 = (c + (s + 1) * k - e) / COLS, v1 = 1 - (r + t * k + e) / ROWS, v0 = 1 - (r + (t + 1) * k - e) / ROWS; return [u0, v0, u1, v1]; };
const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;

/* ───────── 아틀라스 ───────── */
// 잎 윤곽: [끝에서 잰 각도(도), 반지름] 제어점. 좌우 대칭에 잡음을 얹는다
const SHAPES = {
  ivy: [[0, 1.06], [9, .84], [24, .66], [33, .66], [44, .88], [54, .74], [80, .62], [120, .66], [155, .60], [172, .40], [180, .16]],
  plane: [[0, 1.06], [8, .78], [22, .50], [38, .74], [46, .98], [55, .72], [70, .46], [86, .66], [96, .80], [106, .60], [135, .48], [165, .45], [180, .22]],
  ginkgo: [[0, .60], [7, .9], [40, .98], [60, .94], [70, .5], [100, .15], [180, .07]],
  oval: [[0, 1], [12, .80], [35, .56], [80, .40], [130, .42], [180, .5]],
  round: [[0, .85], [50, .8], [120, .75], [180, .4]],
};
function leaf(g, r, shape, cx, cy, R, rot, h, s, l, o = {}) {
  const K = SHAPES[shape], pts = [], N = 72, j1 = r.range(0, 9), rad = (a) => { for (let i = 1; i < K.length; i++) if (a <= K[i][0]) { const t = (a - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), q = t * .7 + .3 * t * t * (3 - 2 * t); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * q; } return K[K.length - 1][1]; };
  for (let i = 0; i < N; i++) { const a = i / N * 360 - 180, ser = shape === 'ivy' || shape === 'plane' ? 1 + .055 * (i % 3 - 1) : 1 + .02 * (i % 2); const q = rad(Math.abs(a)) * R * ser * (1 + .06 * Math.sin(a * .05 + j1) + .03 * Math.sin(a * .13 + j1 * 2)); pts.push([Math.sin(a * Math.PI / 180) * q, -Math.cos(a * Math.PI / 180) * q]); }
  g.save(); g.translate(cx, cy); g.rotate(rot); const sx = o.sx ?? 1; g.scale(sx, 1);
  if (o.stem !== 0) { g.strokeStyle = hsl(h - 12, s * .8, l * .62); g.lineWidth = Math.max(1.6, R * .035); g.beginPath(); g.moveTo(0, R * .1); g.quadraticCurveTo(R * .08, R * .5, R * r.range(-.2, .2), R * (o.stem ?? .85)); g.stroke(); }
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
  if (o.shadow) { g.shadowColor = 'rgba(10,9,4,.75)'; g.shadowBlur = R * .16; g.shadowOffsetY = R * .07; } g.fillStyle = hsl(h, s, l); g.fill(); g.shadowColor = 'transparent';
  g.save(); g.clip(); const gr = g.createRadialGradient(0, R * .1, R * .1, 0, 0, R); gr.addColorStop(0, hsl(h + 4, s, l * 1.16, .8)); gr.addColorStop(.65, hsl(h, s, l, 0)); gr.addColorStop(1, hsl(h - 22, s * 1.05, l * .55, .85)); g.fillStyle = gr; g.fillRect(-R, -R, 2 * R, 2 * R);
  g.fillStyle = hsl(h, s, l * .55, .28); g.fillRect(0, -R, R, 2 * R);                                       // 접힌 한쪽 면
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = R * Math.sqrt(r()), q = R * r.range(.02, .13); g.fillStyle = r.chance(.6) ? hsl(h - 25, s * .8, l * .42, .4) : hsl(h + 6, s * .7, l * 1.35, .22); g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, q, q * .7, a, 0, 7); g.fill(); }
  g.strokeStyle = hsl(h + 6, s * .6, Math.min(80, l * 1.55), .5); g.lineWidth = Math.max(1, R * .022);
  const vs = shape === 'ginkgo' ? [-58, -44, -30, -17, -6, 6, 17, 30, 44, 58] : shape === 'oval' ? [0] : [0, 48, -48, 100, -100]; for (const a of vs) { g.beginPath(); g.moveTo(0, R * .15); g.lineTo(Math.sin(a * Math.PI / 180) * R, -Math.cos(a * Math.PI / 180) * R); g.stroke(); }
  if (shape === 'oval') for (let i = -4; i < 5; i++) for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, i * R * .17); g.lineTo(q * R * .5, i * R * .17 - R * .22); g.stroke(); }
  g.restore(); g.restore();
}
function blade(g, r, x, y, ang, len, w, bend, h, s, l) {
  // ang: 수직 기준 기울기(rad), bend: 끝이 처지는 정도
  const N = 12, L = [], R = []; let px = x, py = y, a = ang; for (let i = 0; i <= N; i++) { const t = i / N, ww = w * (t < .15 ? .7 + 2 * t : 1) * Math.pow(1 - t, .62) + .5; L.push([px - Math.cos(a) * ww, py - Math.sin(a) * ww]); R.push([px + Math.cos(a) * ww, py + Math.sin(a) * ww]); px += Math.sin(a) * len / N; py -= Math.cos(a) * len / N; a += bend * (.4 + 1.4 * t) / N; }
  const gr = g.createLinearGradient(x, y, px, py); gr.addColorStop(0, hsl(h - 12, s * .7, l * .5)); gr.addColorStop(.35, hsl(h, s, l)); gr.addColorStop(.75, hsl(h - 3, s, l * 1.12)); gr.addColorStop(1, hsl(h - 16, s * .85, l * 1.2)); g.fillStyle = gr;
  g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); for (let i = N; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fill();
  if (w > 2.4) { g.strokeStyle = hsl(h + 4, s * .7, l * 1.45, .55); g.lineWidth = 1; g.beginPath(); for (let i = 0; i < N; i++) { const mx = (L[i][0] + R[i][0]) / 2, my = (L[i][1] + R[i][1]) / 2; i ? g.lineTo(mx, my) : g.moveTo(mx, my); } g.stroke(); }
  return [px, py, a];
}
const grassHue = (r, dry) => r.chance(dry) ? [r.range(38, 48), r.range(24, 36), r.range(38, 54)] : [r.range(62, 88), r.range(24, 38), r.range(27, 42)];
function paint(cv, rng) {
  const g = cv.getContext('2d'), r = rng(4711);
  const cell = (i, bg, fn) => { g.save(); g.beginPath(); g.rect((i % COLS) * CW, Math.floor(i / COLS) * CW, CW, CW); g.clip(); g.translate((i % COLS) * CW, Math.floor(i / COLS) * CW); fn(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = bg; g.fillRect(0, 0, CW, CW); g.restore(); };  // 배경 저알파: 밉맵 색번짐 방지
  const GB = 'rgba(92,94,52,.17)', DB = 'rgba(120,100,66,.17)', IB = 'rgba(70,78,42,.17)', FB = 'rgba(92,66,38,.17)';
  const tuft = (n, dry, lo, hi, wd, bend, sp = 150) => { for (let i = 0; i < n; i++) { const [h, s, l] = grassHue(r, dry), x = 256 + (r() + r() - 1) * sp, side = (x - 256) / sp + r.range(-.4, .4); blade(g, r, x, 514, side * .38, r.range(lo, hi), r.range(wd * .6, wd), side * bend + r.range(-.3, .3), h, s, l * (.62 + .5 * i / n)); } };
  cell(T.green, GB, () => tuft(74, .16, 170, 470, 5.5, 1.0));
  cell(T.arch, GB, () => tuft(58, .3, 300, 520, 6, 1.9, 90));
  cell(T.dry, DB, () => tuft(66, .93, 180, 490, 4.6, 1.3));
  cell(T.mixed, GB, () => tuft(95, .42, 90, 330, 6, 1.5, 215));
  const fox = (dry) => { tuft(34, dry, 130, 330, 6, 1.3, 120); for (let i = 0; i < 8; i++) { const [h, s, l] = grassHue(r, dry), sd = r.range(-1, 1); let [x, y, a] = blade(g, r, 256 + sd * 80, 514, sd * .22, r.range(260, 400), 2.8, sd * .5, h - 8, s, l * 1.1); for (let k = 0; k < 26; k++) { const t = k / 26, w = 11 * Math.sin(Math.PI * (.12 + .86 * t)); for (let q = 0; q < 7; q++) { g.strokeStyle = hsl(dry > .5 ? r.range(36, 44) : r.range(48, 66), r.range(22, 34), r.range(38, 62)); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); const aa = a + r.range(-1.25, 1.25); g.lineTo(x + Math.sin(aa) * w * 1.25, y - Math.cos(aa) * w * 1.25); g.stroke(); } x += Math.sin(a) * 3.6; y -= Math.cos(a) * 3.6; a += sd * .05; } } };
  cell(T.fox, GB, () => fox(.25)); cell(T.foxDry, DB, () => fox(.95));
  // 쑥: 깃꼴로 갈라진 잎이 어긋나게
  const pinna = (x, y, a, L, h, s, l) => { for (let k = 1; k <= 5; k++) for (const q of [-1, 1]) { const t = k / 5.5, w = L * .42 * (1 - t * .5); blade(g, r, x + Math.sin(a) * L * t, y - Math.cos(a) * L * t, a + q * .85, w, L * .055 + 1.4, -q * .4, h, s, l * r.range(.85, 1.15)); } blade(g, r, x, y, a, L * 1.15, L * .05 + 1.5, 0, h, s, l); };
  cell(T.mug, GB, () => { for (let i = 0; i < 6; i++) { let x = 256 + r.range(-130, 130), y = 514, a = (x - 256) / 420, H = r.range(290, 470), n = 13; for (let k = 0; k < n; k++) { const nx = x + Math.sin(a) * H / n, ny = y - Math.cos(a) * H / n; g.strokeStyle = hsl(28, 22, 26); g.lineWidth = 6 * (1 - k / n) + 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; const q = k % 2 ? 1 : -1, h = r.range(68, 88), L = 78 * (1 - .5 * k / n); pinna(x, y, a + q * r.range(.8, 1.3), L, k < 4 ? 42 : h, 20, k < 4 ? 32 : r.range(32, 48)); a += r.range(-.06, .06); } } });
  cell(T.horse, GB, () => { for (let i = 0; i < 4; i++) { let x = 120 + i * 90 + r.range(-20, 20), y = 514, a = r.range(-.1, .1), H = r.range(400, 490), n = 26; for (let k = 0; k < n; k++) { const nx = x + Math.sin(a) * H / n, ny = y - Math.cos(a) * H / n, t = k / n; g.strokeStyle = hsl(50, 20, 33); g.lineWidth = 6 * (1 - t) + 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; for (const q of [-1, 1]) { const dead = t < .35; blade(g, r, x, y, a + q * r.range(.7, 1.2) * (dead ? 1.6 : 1), r.range(46, 84) * (1 - t * .45), 4.6, q * (dead ? 1.6 : .7), dead ? 38 : r.range(66, 86), 26, dead ? 34 : r.range(30, 44)); } if (t > .78) for (let q = 0; q < 5; q++) { const aa = a + r.range(-1.2, 1.2), L = r.range(12, 34); g.strokeStyle = hsl(48, 20, 42); g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(aa) * L, y - Math.cos(aa) * L); g.stroke(); g.fillStyle = hsl(46, 20, 66); g.beginPath(); g.arc(x + Math.sin(aa) * L, y - Math.cos(aa) * L, 4, 0, 7); g.fill(); } } } });
  cell(T.rosette, GB, () => { for (let i = 0; i < 34; i++) { const a = r.range(-1.45, 1.45), L = r.range(90, 250), [h, s, l] = grassHue(r, .22); blade(g, r, 256 + r.range(-24, 24), 512, a * .8, L, r.range(9, 17), a * .9, h, s, l * r.range(.7, 1.05)); } });
  cell(T.clover, GB, () => { for (let i = 0; i < 150; i++) { const x = r.range(20, 492), y = 512 - r() * r() * 190 - 6; const [h, s, l] = grassHue(r, .14); g.strokeStyle = hsl(h, s, l * .6); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-10, 10), 514); g.stroke(); const R = r.range(8, 17); for (let k = 0; k < 3; k++) leaf(g, r, 'round', x + Math.cos(k * 2.1 + i) * R * .8, y + Math.sin(k * 2.1 + i) * R * .6, R * .8, k * 2.1 + i + 1.57, h, s, l * r.range(.7, 1.1), { stem: 0 }); } });
  cell(T.stalk, DB, () => { const br = (x, y, a, L, w) => { if (L < 16) return; const n = 4; for (let k = 0; k < n; k++) { const nx = x + Math.sin(a) * L / n, ny = y - Math.cos(a) * L / n; g.strokeStyle = hsl(r.range(28, 38), r.range(14, 24), r.range(24, 42)); g.lineWidth = Math.max(2, w); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += r.range(-.12, .12); if (r.chance(.55)) br(x, y, a + r.pick([-1, 1]) * r.range(.4, .9), L * .48, w * .6); if (w < 3.4 && r.chance(.4)) blade(g, r, x, y, a + r.range(1.4, 3), r.range(20, 46), 6, 1, 32, 26, r.range(28, 42)); } }; for (let i = 0; i < 6; i++) br(256 + r.range(-90, 90), 514, r.range(-.28, .28), r.range(320, 470), 6.5); });
  cell(T.hops, GB, () => { for (let i = 0; i < 90; i++) { const x = 256 + (r() + r() - 1) * 230, y = 505 - r() * 300 * (1 - Math.abs(x - 256) / 330), d = r.chance(.2); leaf(g, r, 'plane', x, y, r.range(26, 50), r.range(-1.3, 1.3) + 3.14 * r(), d ? 40 : r.range(66, 88), 28, (d ? 36 : r.range(24, 42)) * (.6 + .4 * i / 90), { shadow: 1, stem: .6 }); } });
  cell(T.sprout, GB, () => { for (let i = 0; i < 46; i++) { const [h, s, l] = grassHue(r, .3), x = r.range(30, 482), a = r.range(-.7, .7); blade(g, r, x, 514, a, r.range(50, 190), r.range(4, 8), a * 1.2, h, s, l); } });
  const twig = (n, leaves) => { const br = (x, y, a, L, w, d) => { for (let k = 0; k < 6; k++) { const nx = x + Math.sin(a) * L / 6, ny = y - Math.cos(a) * L / 6; g.strokeStyle = hsl(30, 14, r.range(18, 30)); g.lineWidth = Math.max(2.2, w * (1 - k * .1)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += r.range(-.18, .18); if (d && r.chance(.62)) br(x, y, a + (k % 2 ? 1 : -1) * r.range(.45, .95), L * .45, w * .55, d - 1); if (r.chance(leaves)) leaf(g, r, leaves > .1 ? 'ginkgo' : 'plane', x, y + 14, r.range(18, 28), 3.14 + r.range(-.7, .7), r.range(38, 48), 48, r.range(36, 48)); } }; for (let i = 0; i < n; i++) br(256, 514, r.range(-.5, .5), r.range(380, 480), 7, 2); };
  cell(T.twigA, 'rgba(60,50,40,.17)', () => twig(2, .03)); cell(T.twigB, 'rgba(60,50,40,.17)', () => twig(2, .13));
  // 담쟁이: 가을 끝물(짙은 녹·황록·적갈)
  const ivyCol = () => { const q = r(); return q < .80 ? [r.range(74, 100), r.range(28, 42), r.range(18, 28)] : q < .92 ? [r.range(46, 60), r.range(24, 36), r.range(27, 36)] : [r.range(14, 28), r.range(26, 38), r.range(20, 28)]; };
  cell(T.strand, IB, () => { for (let s = 0; s < 4; s++) { let x = 80 + s * 115, y = 0; const L = r.range(300, 500); g.strokeStyle = hsl(28, 24, 22); g.lineWidth = 4; g.beginPath(); g.moveTo(x, 0); const P = []; while (y < L) { x += r.range(-9, 9); y += 16; g.lineTo(x, y); P.push([x, y]); } g.stroke(); for (const [px, py] of P) { const [h, a, l] = ivyCol(); leaf(g, r, 'ivy', px + r.range(-24, 24), py, r.range(17, 32) * (1 - .4 * py / 512), 3.14 + r.range(-.8, .8), h, a, l, { shadow: 1, stem: 0 }); } } });
  for (let c = 0; c < 4; c++) cell(T.ivy0 + c, IB, () => { for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 178 * Math.sqrt(r()) * r.range(.7, 1.1), [h, s, l] = ivyCol(); leaf(g, r, 'ivy', 256 + Math.cos(a) * d, 256 + Math.sin(a) * d * 1.02, r.range(38, 68), 3.14 + r.range(-.75, .75), c === 3 ? r.range(12, 40) : h, s, l * (.58 + .5 * i / 46), { shadow: 1, stem: 0, sx: r.range(.8, 1) }); } });
  for (let c = 0; c < 2; c++) cell(T.ivyS0 + c, IB, () => { for (let k = 0; k < 4; k++) { const [h, s, l] = ivyCol(); leaf(g, r, 'ivy', 128 + (k % 2) * 256, 128 + (k >> 1) * 256, 112, 3.14 + r.range(-.2, .2), h, s, l * 1.05, { stem: 0 }); } });
  const fallCol = (sh) => sh === 'ginkgo' ? [r.range(38, 47), r.range(48, 66), r.range(32, 46)] : [r.range(18, 34), r.range(28, 46), r.range(17, 33)];
  for (let c = 0; c < 2; c++) cell(T.fall0 + c, FB, () => { for (let k = 0; k < 16; k++) { const sh = ['plane', 'oval', 'ginkgo', 'oval', 'plane', 'ginkgo', 'ivy', 'oval'][(k + c * 3) % 8], [h, s, l] = fallCol(sh); g.save(); g.beginPath(); g.rect((k % 4) * 128 + 1, (k >> 2) * 128 + 1, 126, 126); g.clip(); leaf(g, r, sh, 64 + (k % 4) * 128, 58 + (k >> 2) * 128, 52, r.range(-.3, .3), h, s, l, { stem: 1.1, sx: r.range(.75, 1) }); g.restore(); } });
  for (let c = 0; c < 3; c++) cell(T.litter0 + c, FB, () => { const n = [210, 130, 170][c]; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 215 * Math.pow(r(), .62), sh = r.pick(['plane', 'oval', 'oval', 'ginkgo', 'ginkgo', 'oval']), [h, s, l] = fallCol(sh); leaf(g, r, sh, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r.range(18, 38) * (sh === 'plane' ? 1.2 : 1), r() * 6.28, h, s, l * (.45 + .6 * i / n), { shadow: 1, stem: 1.1, sx: r.range(.55, 1) }); if (r.chance(.1)) { g.strokeStyle = hsl(28, 18, r.range(14, 28)); g.lineWidth = 3; g.beginPath(); const x = 256 + Math.cos(a) * d * .8, y = 256 + Math.sin(a) * d * .8, q = r() * 6.28; g.moveTo(x, y); g.lineTo(x + Math.cos(q) * 60, y + Math.sin(q) * 60); g.stroke(); } } });
  cell(T.twigBits, 'rgba(60,46,32,.17)', () => { for (let k = 0; k < 4; k++) { let x = 30 + (k % 2) * 256, y = 128 + (k >> 1) * 256, a = r.range(-.2, .2); for (let i = 0; i < 9; i++) { const nx = x + Math.cos(a) * 22, ny = y + Math.sin(a) * 22; g.strokeStyle = hsl(28, 18, r.range(18, 30)); g.lineWidth = 9 - i * .6; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (i % 3 === 1) { g.lineWidth = 4; const q = a + r.pick([-1, 1]) * .8; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(q) * 46, ny + Math.sin(q) * 46); g.stroke(); } x = nx; y = ny; a += r.range(-.25, .25); } } });
}

/* ───────── 카드 배치기: 40m 칸별로 모아 raw 한 번에 넣고, 정점별 흔들림(aux.w)을 채운다 ───────── */
class Cards {
  constructor(b) { this.b = b; this.m = new Map(); }
  _c(x, z) { const k = Math.floor(x / 40) + '|' + Math.floor(z / 40); let c = this.m.get(k); if (!c) { c = { P: [], N: [], U: [], C: [], S: [], I: [], x, z }; this.m.set(k, c); } return c; }
  /* 네 점(왼아래, 오른아래, 오른위, 왼위), 법선 아래/위, 색 아래/위, 흔들림 아래/위 */
  quad(p, n0, n1, uv, c0, c1, s0 = 0, s1 = 0, back = false) {
    const c = this._c(p[0][0], p[0][2]);
    for (const sg of back ? [1, -1] : [1]) { const k = c.S.length; for (let i = 0; i < 4; i++) { const q = p[i], n = i < 2 ? n0 : n1, t = i < 2 ? c0 : c1; c.P.push(q[0], q[1], q[2]); c.N.push(n[0] * (sg < 0 && n[1] > .2 ? -1 : sg), n[1] * (n[1] > .2 ? 1 : sg), n[2] * (sg < 0 && n[1] > .2 ? -1 : sg)); c.C.push(t[0], t[1], t[2]); c.S.push(i < 2 ? s0 : s1); } c.U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); sg > 0 ? c.I.push(k, k + 1, k + 2, k, k + 2, k + 3) : c.I.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  }
  flush() { let tris = 0; for (const c of this.m.values()) { const bk = this.b._b(MAT, c.P[0], c.P[2]), n0 = bk.nv; this.b.raw(MAT, c.P, c.N, c.U, c.I, { wear: .5, seed: .37, gi: false, emitPow: 0 }, c.C); for (let i = 0; i < c.S.length; i++) bk.aux.a[(n0 + i) * 4 + 3] = Math.min(255, c.S[i] * 255); tris += c.I.length / 3; } this.m.clear(); return tris; }
}
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export async function build(ctx) {
  const { b, mats, layout: L, rng } = ctx, cv = document.createElement('canvas'); cv.width = COLS * CW; cv.height = ROWS * CW; paint(cv, rng);
  mats.atlas(MAT, cv, { alphaTest: .5, foliage: true, noGI: true, sway: true, rough: 1.6, porosity: .35, fade: 0, streak: 0, bump: 0 });
  mats.add(BARK, { set: 'concrete', tint: 0x7d7062, streak: .6, moss: .9, porosity: .8, bump: 1.6, noGI: true });
  const K = new Cards(b), gh = L.groundHeight;
  // 값 잡음(뭉침 제어)
  const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v; };
  const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1 + 3) * .3 + vn(x * 4.3 + 1, y * 4.3 + 9) * .15;
  const clump = (x, z) => Math.max(0, Math.min(1, (fbm(x * .23 + 11, z * .23 + 5) - .40) / .28));

  /* ── 풀 한 포기 ── */
  const r = rng(90210);
  function tuft(x, y, z, h, type, o = {}) {
    const n = o.n ?? (h > .3 ? 3 : 2), w = h * (o.w ?? 1) * .5, a0 = r() * 3.14, base = r.range(.68, 1), warm = r.range(.88, 1.06), ct = [base * warm, base, base * r.range(.78, .95)], cb = ct.map(q => q * .5), uv = cellUV(type), lx = r.range(-.12, .12) * h + (o.lx ?? 0), lz = r.range(-.12, .12) * h + (o.lz ?? 0), sw = o.sway ?? Math.min(.9, h * .9), sink = o.sink ?? .015;
    for (let k = 0; k < n; k++) {
      const a = a0 + k * Math.PI / n + r.range(-.2, .2), dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx, ww = w * r.range(.85, 1.15), hh = h * r.range(.85, 1.1), ou = r.range(-.16, .16) * h, ox = r.range(-.04, .04), oz = r.range(-.04, .04), f = r.chance(.5) ? uv : [uv[2], uv[1], uv[0], uv[3]], N0 = nrm(nx * .8, .6, nz * .8);
      const X = x + ox, Z = z + oz, tx = lx + nx * ou, tz = lz + nz * ou, P = (s, t) => { const q = t * t; return [X + dx * ww * s + tx * q, y - sink + hh * t, Z + dz * ww * s + tz * q]; };
      if (h > .32) { const vm = f[1] + (f[3] - f[1]) * .45, cm = ct.map((q, i) => q * .8 + cb[i] * .2); K.quad([P(-1, 0), P(1, 0), P(1, .45), P(-1, .45)], N0, N0, [f[0], f[1], f[2], vm], cb, cm, 0, sw * .25, true); K.quad([P(-1, .45), P(1, .45), P(1, 1), P(-1, 1)], N0, N0, [f[0], vm, f[2], f[3]], cm, ct, sw * .25, sw, true); }
      else K.quad([P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)], N0, N0, f, cb, ct, 0, sw, true);
    }
  }
  const species = (x, z, tall) => { const q = vn(x * .31 + 40, z * .31 + 17) + r.range(-.18, .18); if (tall) return q < .22 ? T.horse : q < .42 ? T.mug : q < .55 ? T.fox : q < .68 ? T.arch : q < .8 ? T.foxDry : q < .9 ? T.dry : T.hops; return q < .25 ? T.mixed : q < .4 ? T.green : q < .52 ? T.rosette : q < .64 ? T.clover : q < .78 ? T.dry : q < .9 ? T.sprout : T.fox; };
  // 필지 앞 출입구 위치(풀을 줄이는 구간)
  const doors = []; for (const l of L.LOTS) { const F = facade(l), c = Math.cos(l.ry), s = Math.sin(l.ry); const W = (x) => [l.x + x * c, l.z - x * s]; doors.push([W(F.stair.x0), W(F.stair.x1)]); for (const q of F.shops) if (q.type === 'open') doors.push([W(q.x0), W(q.x1)]); }
  const atDoor = (x, z) => doors.some(([p, q]) => x > Math.min(p[0], q[0]) - .25 && x < Math.max(p[0], q[0]) + .25 && z > Math.min(p[1], q[1]) - .25 && z < Math.max(p[1], q[1]) + .25);
  /* 선분을 따라 자라는 풀. (nx,nz) = 벽/연석에서 멀어지는 방향, sp = 퍼지는 폭 */
  function strip(x0, z0, x1, z1, nx, nz, o = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0), den = o.den ?? 7, n = Math.round(len * den), hm = o.h ?? 1;
    for (let i = 0; i < n; i++) {
      const t = r(), cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t, c = clump(cx * (o.f ?? 1) + (o.off ?? 0), cz); if (r() > .05 + c * 1.05) continue; const d = Math.pow(r(), 2.2) * (o.sp ?? .3) * (.35 + c), x = cx + nx * d, z = cz + nz * d; if (o.door && atDoor(x, z) && !r.chance(.1)) continue;
      const tall = c > .5 && r.chance(.34 * (o.tall ?? 1)), h = (tall ? r.range(.32, .85) : r.range(.07, .26)) * (.55 + .65 * c) * hm; tuft(x, gh(x + nx * .02, z + nz * .02), z, h, species(x, z, tall), { w: tall ? 1.0 : 1.7, lx: nx * h * .16, lz: nz * h * .16 });
    }
  }
  const N = -111, S = 47, CH = L.CROSS_HALF, CE = L.CROSS_WALK_END, RH = L.ROAD_HALF, WE = L.WALK_END;
  for (const sx of [-1, 1]) for (const [a, c] of [[N, -CE], [CE, S]]) {
    strip(sx * (RH - .015), a, sx * (RH - .015), c, -sx, 0, { den: 9, sp: .22, h: .8 });                      // 연석 밑(차도 쪽)
    strip(sx * (RH + .17), a, sx * (RH + .17), c, sx, 0, { den: 5, sp: .15, h: .75, off: 30 });                // 연석과 보도블록 사이
    strip(sx * (WE - .02), a, sx * (WE - .02), c, -sx, 0, { den: 13, sp: .32, door: true, off: 60, tall: 1.2 });      // 건물 밑동
  }
  for (const sz of [-1, 1]) for (const [a, c] of [[-63, -WE], [WE, 63]]) { strip(a, sz * (CH - .015), c, sz * (CH - .015), 0, -sz, { den: 6, sp: .22, h: .85 }); strip(a, sz * (CE - .02), c, sz * (CE - .02), 0, -sz, { den: 9, sp: .3, door: true, off: 25, tall: 1.2 }); }
  { const A = L.ALLEYS, w = A.west, e = A.east, l = A.lane; strip(w.x0, w.z0 + .03, w.x1, w.z0 + .03, 0, 1, { den: 16, sp: .45, f: 1.7, tall: 1.4 }); strip(w.x0 + 3, w.z1 - .03, w.x1, w.z1 - .03, 0, -1, { den: 16, sp: .45, f: 1.7, off: 9, tall: 1.4 }); strip(e.x0, e.z0 + .03, e.x1, e.z0 + .03, 0, 1, { den: 18, sp: .6, f: 1.7, tall: 1.6 }); strip(e.x0, e.z1 - .03, e.x1, e.z1 - .03, 0, -1, { den: 18, sp: .6, f: 1.7, off: 4, tall: 1.6 }); strip(e.x1 - .1, e.z0, e.x1 - .1, e.z1, -1, 0, { den: 40, sp: 1.6, tall: 2, h: 1.2 });
    strip(l.x0 + .04, l.z0, l.x0 + .04, l.z1, 1, 0, { den: 11, sp: .45, tall: 1.6, h: 1.1 }); strip(l.x1 - .04, l.z0, l.x1 - .04, w.z0, -1, 0, { den: 9, sp: .4, tall: 1.3 }); strip(l.x1 - .04, w.z1, l.x1 - .04, l.z1, -1, 0, { den: 9, sp: .4, tall: 1.3 }); }
  // 무릎 높이 덤불: 몇 군데만 빽빽하게
  for (let i = 0; i < 34; i++) { const sx = r.pick([-1, 1]), curb = r.chance(.3), x0 = curb ? sx * (RH + r.pick([-.12, .22])) : sx * (WE - .12), z0 = r.range(-108, 45); if (Math.abs(z0) < 7 || atDoor(x0, z0)) continue; const n = r.int(12, 34), sp = r.range(.25, .6), q = r.range(.55, 1.05), sway = curb ? .5 : 1; for (let k = 0; k < n; k++) { const dz = (r() + r() - 1) * sp * 2.2, dx = Math.pow(r(), 1.6) * sp * (curb ? .3 : .8), x = x0 - sx * dx, z = z0 + dz, f = Math.max(.25, 1 - Math.abs(dz) / (sp * 2.2) - dx * .5); if (atDoor(x, z)) continue; const h = r.range(.45, .95) * q * f * (sway * .5 + .5); tuft(x, gh(x, z), z, h, species(x0, z0, h > .3), { w: 1.05, lx: -sx * h * .12, lz: dz * .12 }); } }
  // 보도블록 틈: 작고 넓게, 뭉치는 곳만
  for (let i = 0; i < 5200; i++) { const sx = r.chance(.5) ? 1 : -1, x = sx * r.range(RH + .25, WE - .15), z = r.range(N, S); if (Math.abs(z) < CE) continue; const c = clump(x * 1.6 + 80, z * 1.4); if (r() > c * c * .9) continue; const zz = Math.round(z / .1) * .1; tuft(x, .14, zz, r.range(.05, .15) * (.6 + c), species(x, z, false), { w: 1.9, n: 2 }); if (c > .85 && r.chance(.1)) tuft(x, .14, zz, r.range(.3, .55), species(x, z, true)); }
  for (let i = 0; i < 1400; i++) { const sz = r.chance(.5) ? 1 : -1, z = sz * r.range(CH + .25, CE - .15), x = r.range(-63, 63); if (Math.abs(x) < WE) continue; const c = clump(x * 1.6 + 80, z * 1.4); if (r() > c * c) continue; tuft(x, .14, z, r.range(.05, .16) * (.6 + c), species(x, z, false), { w: 1.9, n: 2 }); }
  // 갈라진 아스팔트: 구불거리는 균열선을 따라. 가운데는 드물게
  for (let i = 0; i < 46; i++) { let x = r.chance(.75) ? r.pick([-1, 1]) * r.range(1.7, 3.3) : r.range(-1.4, 1.4), z = r.range(-108, 44), a = r.range(1.1, 2.0) * r.pick([-1, 1]); const m = r.int(10, 34), e = Math.abs(x) < 1.5 ? .35 : 1; for (let k = 0; k < m; k++) { a += r.range(-.35, .35); x += Math.cos(a) * .11; z += Math.sin(a) * .11; if (Math.abs(x) > 3.5 || !r.chance(.62 * e)) continue; tuft(x + r.range(-.02, .02), 0, z, r.range(.04, .13) * (r.chance(.08) ? 2.2 : 1), species(x, z, false), { w: 1.7, n: 2 }); } }
  for (let i = 0; i < 22; i++) { let x = r.pick([-1, 1]) * r.range(8, 60), z = r.range(-3, 3), a = r.range(-.5, .5); for (let k = 0; k < 24; k++) { a += r.range(-.35, .35); x += Math.cos(a) * .11; z += Math.sin(a) * .11; if (Math.abs(z) < 3.3 && r.chance(.6)) tuft(x, 0, z, r.range(.05, .15), species(x, z, false), { w: 1.7, n: 2 }); } }
  // 전신주 밑동, 배수구 둘레
  for (const [px, pz] of L.POLES) { const y = gh(px, pz), n = r.int(5, 16), g = px < -20 ? 1.2 : 1; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r.range(.17, .34); tuft(px + Math.cos(a) * d, y, pz + Math.sin(a) * d, r.range(.1, .5) * g, species(px, pz, r.chance(.45)), { lx: Math.cos(a) * .05, lz: Math.sin(a) * .05 }); } }

  /* ── 진흙 더미와 낙엽 ── */
  const mounds = [];
  const mh = (x, z) => { let h = 0; for (const m of mounds) { const dx = (x - m.x) / m.rx, dz = (z - m.z) / m.rz, d = dx * dx + dz * dz; if (d < 1) h = Math.max(h, m.h * (1 - d) * (1 - d) * (.75 + .5 * vn(x * 9, z * 9))); } return h; };
  const mound = (x, z, rx, rz, h) => mounds.push({ x, z, rx, rz, h });
  for (const [dx, dz] of L.DRAINS) { const sx = Math.abs(dx) < 4; const s = sx ? Math.sign(dx) : 0, t = sx ? 0 : Math.sign(dz); for (const e of [-1, 1]) sx ? mound(dx + s * .12, dz + e * r.range(.5, .95), r.range(.22, .34), r.range(.4, .8), r.range(.02, .045)) : mound(dx + e * r.range(.5, .95), dz + t * .12, r.range(.4, .8), r.range(.22, .34), r.range(.02, .045)); }
  for (let i = 0; i < 26; i++) { const s = r.pick([-1, 1]), z = r.range(-106, 44); if (Math.abs(z) < 7 || L.DRAINS.some(d => Math.abs(d[1] - z) < 1.6)) continue; mound(s * (RH - .06), z, r.range(.14, .32), r.range(.5, 1.7), r.range(.015, .04)); }
  for (let i = 0; i < 9; i++) mound(r.range(-18, -8), r.pick([-37.3, -34.9]), r.range(.4, .9), r.range(.2, .4), r.range(.03, .07));
  for (let i = 0; i < 12; i++) mound(r.pick([-22.3, -19.5]), r.range(-98, -10), r.range(.2, .45), r.range(.4, 1.2), r.range(.03, .07));
  for (let i = 0; i < 5; i++) mound(r.range(14, 20.6), r.pick([-57.1, -54.9]), r.range(.4, 1), r.range(.25, .5), r.range(.04, .09));
  for (const m of mounds) {
    const nx = 10, nz = 10, P = [], Q = [], U = [], I = [];
    const hgt = (x, z) => { const dx = (x - m.x) / m.rx, dz = (z - m.z) / m.rz, d = dx * dx + dz * dz; return d < 1 ? mh(x, z) + .002 : -.012; };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { let x = m.x + (i / nx * 2 - 1) * m.rx, z = m.z + (j / nz * 2 - 1) * m.rz; if (Math.abs(m.x) < 3.62) x = Math.max(-3.597, Math.min(3.597, x)); if (Math.abs(m.z) < 3.42) z = Math.max(-3.397, Math.min(3.397, z)); const e = .03, y = gh(m.x, m.z) + hgt(x, z); P.push(x, y, z); const n = nrm(-(hgt(x + e, z) - hgt(x - e, z)) / (2 * e), 1, -(hgt(x, z + e) - hgt(x, z - e)) / (2 * e)); Q.push(...n); U.push(x, z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + nx + 1, k + nx + 2, k, k + nx + 2, k + 1); }
    b.raw('dirt', P, Q, U, I, { gi: false, wear: .7, seed: .2 });
  }
  const lr = rng(5150);
  /* 낱장 낙엽: 잎맥을 따라 살짝 접힌 두 쪽 */
  function fallen(x, z, size, tilt = .12, lift = 0, bend = true) {
    const near = Math.abs(x) < 3.6 || Math.abs(z) < 3.4, y = gh(x, z) + mh(x, z) + lr.range(.003, .008) + lift, a = lr() * 6.28, c = Math.cos(a), s = Math.sin(a), h = size / 2, uv = cellUV(lr.chance(.5) ? T.fall0 : T.fall1, lr.int(0, 15), 4), t = lr.range(.5, 1.05) * (near ? .9 : 1), col = [t * lr.range(.9, 1.05), t * .97, t * .9].map(q => Math.min(1, q)), tx = lr.range(-tilt, tilt), tz = lr.range(-tilt, tilt), cu = bend ? lr.range(.05, .32) * h : 0;
    const P = (u, v) => [x + (u * c - v * s) * h, y + Math.max(0, (u * tx + v * tz) * h + Math.abs(tx) * h + Math.abs(tz) * h) + Math.abs(u) * cu, z + (u * s + v * c) * h], la = lr() * 6.28, lx = Math.cos(la) * .78, lz = Math.sin(la) * .78, n = nrm(lx, .72, lz), um = (uv[0] + uv[2]) / 2;
    if (!bend) { K.quad([P(-1, 1), P(1, 1), P(1, -1), P(-1, -1)], n, n, uv, col, col); return; }
    const k = cu / h, nl = nrm(lx + k * c, .72, lz + k * s), nr = nrm(lx - k * c, .72, lz - k * s); K.quad([P(-1, 1), P(0, 1), P(0, -1), P(-1, -1)], nl, nl, [uv[0], uv[1], um, uv[3]], col, col); K.quad([P(0, 1), P(1, 1), P(1, -1), P(0, -1)], nr, nr, [um, uv[1], uv[2], uv[3]], col, col);
  }
  function litter(x, z, size, lift = .003) { // 여러 장이 눌어붙은 무더기 카드. 지면을 3x3으로 따라간다
    const a = lr() * 6.28, c = Math.cos(a), s = Math.sin(a), h = size / 2, uv = cellUV(lr.pick([T.litter0, T.litter1, T.litter2])), t = lr.range(.5, .85), col = [t, t * .96, t * .9], y0 = gh(x, z), P = (u, v) => { let X = x + (u * c - v * s) * h, Z = z + (u * s + v * c) * h; if (y0 < .02) { if (Math.abs(x) < 3.6 && Math.abs(z) > 6) X = Math.max(-3.592, Math.min(3.592, X)); else if (Math.abs(x) > 7) Z = Math.max(-3.392, Math.min(3.392, Z)); } return [X, y0 + mh(X, Z) + lift + .004, Z]; }, la = lr() * 6.28, up = nrm(Math.cos(la) * .78, .72, Math.sin(la) * .78), n = 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, v0 = j / n * 2 - 1, v1 = (j + 1) / n * 2 - 1, U = (q) => uv[0] + (uv[2] - uv[0]) * (q + 1) / 2, V = (q) => uv[1] + (uv[3] - uv[1]) * (1 - q) / 2; K.quad([P(u0, v1), P(u1, v1), P(u1, v0), P(u0, v0)], up, up, [U(u0), V(v1), U(u1), V(v0)], col, col); }
  }
  for (const m of mounds) { const n = Math.round(6 + m.rx * m.rz * 90); for (let i = 0; i < n; i++) { const a = lr() * 6.28, d = Math.sqrt(lr()) * 1.05, x = m.x + Math.cos(a) * d * m.rx, z = m.z + Math.sin(a) * d * m.rz; if (Math.abs(m.x) < 3.6 && Math.abs(x) > 3.55) continue; if (Math.abs(m.z) < 3.4 && Math.abs(z) > 3.35) continue; fallen(x, z, lr.range(.05, .12), .35, 0, i % 2 === 0); } for (let i = 0; i < 1 + m.rx * m.rz * 6; i++) litter(m.x + lr.range(-.6, .6) * m.rx, m.z + lr.range(-.6, .6) * m.rz, lr.range(.35, .7)); }
  // 연석을 따라 흘러 모인 띠
  for (const sx of [-1, 1]) for (let z = -110; z < 46; z += .16) { if (Math.abs(z) < 3.6) continue; const c = clump(sx * 7 + 3, z * 1.35 + 40), n = Math.floor(c * 5 + lr() * 1.3); if (c > .5 && lr.chance(.32)) litter(sx * (RH - lr.range(.10, .26)), z, lr.range(.3, .62)); for (let i = 0; i < n; i++) fallen(sx * (RH - .04 - Math.pow(lr(), 2.2) * (.25 + .5 * c)), z + lr() * .16, lr.range(.05, .115), .3, 0, lr.chance(.4)); }
  for (const sz of [-1, 1]) for (let x = -62; x < 62; x += .2) { if (Math.abs(x) < 3.8) continue; const c = clump(x * 1.35 + 12, sz * 9), n = Math.floor(c * 4 + lr()); if (c > .5 && lr.chance(.25)) litter(x, sz * (CH - lr.range(.1, .26)), lr.range(.3, .6)); for (let i = 0; i < n; i++) fallen(x + lr() * .2, sz * (CH - .04 - Math.pow(lr(), 2.2) * .5), lr.range(.05, .115), .3, 0, false); }
  // 건물 밑, 골목 담 밑
  for (const sx of [-1, 1]) for (let z = -110; z < 46; z += .3) { if (Math.abs(z) < CE) continue; const c = clump(sx * 15, z * 1.2 + 90); if (c < .25) continue; if (lr.chance(c * .4)) litter(sx * (WE - .2), z, lr.range(.3, .6)); for (let i = 0; i < c * 5; i++) fallen(sx * (WE - .05 - Math.pow(lr(), 2) * .6), z + lr() * .3, lr.range(.05, .12), .3, 0, lr.chance(.4)); }
  const zone = (n, x0, x1, z0, z1, e) => { for (let i = 0; i < n; i++) { const u = Math.pow(lr(), e) * .5, x = x0 + (x1 - x0) * (x1 - x0 < z1 - z0 ? (lr.chance(.5) ? u : 1 - u) : lr()), z = z0 + (z1 - z0) * (x1 - x0 < z1 - z0 ? lr() : (lr.chance(.5) ? u : 1 - u)); if (lr.chance(.1)) litter(x, z, lr.range(.3, .7)); else fallen(x, z, lr.range(.05, .12), .25); } };
  zone(900, -19.3, -6.3, -37.3, -34.9, 2); zone(1100, 6.4, 20.8, -57.1, -54.9, 1.4); zone(2200, -22.3, -19.5, -99, -6, 2);
  // 보도·차도에 흩어진 낱장
  for (let i = 0; i < 9000; i++) { const x = lr.range(-WE, WE), z = lr.range(-110, 46), on = Math.abs(x) < RH - .5, c = clump(x + 5, z + 70); if (lr() > (on ? .10 + .25 * c : .2 + .55 * c)) continue; fallen(x, z, lr.range(.05, .125), .14); }
  for (let i = 0; i < 1500; i++) { const x = lr.pick([-1, 1]) * lr.range(WE, 62), z = lr.range(-CE, CE); if (lr.chance(.45)) fallen(x, z, lr.range(.05, .12), .14); }
  for (let i = 0; i < 260; i++) { const x = lr.range(-WE, WE), z = lr.range(-110, 46), a = lr() * 6.28, s = lr.range(.12, .34), c = Math.cos(a) * s, q = Math.sin(a) * s, y = gh(x, z) + .007, uv = cellUV(T.twigBits, lr.int(0, 3), 2), t = lr.range(.6, 1), col = [t, t, t]; if (Math.abs(Math.abs(x) - RH) < .3) continue; K.quad([[x - c + q, y, z - q - c], [x + c + q, y, z + q - c], [x + c - q, y + .004, z + q + c], [x - c - q, y + .004, z - q + c]].reverse(), [0, 1, 0], [0, 1, 0], uv, col, col); }

  /* ── 담쟁이 ── */
  const v3 = (p) => [p.x, p.y, p.z];
  function ivy(lotId, side, o) {
    const lot = L.LOTS[lotId], F = facade(lot), g = rng(7000 + lotId * 13 + (side === 'f' ? 0 : side === 'l' ? 1 : 2)), W = side === 'f' ? lot.w : lot.d, H = Math.min(F.H + F.parapet, o.top ?? 99); b.push({ x: lot.x, y: L.CURB_H, z: lot.z, ry: lot.ry });
    const loc = side === 'f' ? (u, v, n) => [u, v, n] : side === 'l' ? (u, v, n) => [-n, v, -u] : (u, v, n) => [lot.w + n, v, -u], dir = side === 'f' ? [[1, 0, 0], [0, 0, 1]] : side === 'l' ? [[0, 0, 1], [-1, 0, 0]] : [[0, 0, -1], [1, 0, 0]];
    const wv = (d) => { const q = b.world(d[0], d[1], d[2]).sub(b.world(0, 0, 0)); return [q.x, q.y, q.z]; }, TU = wv(dir[0]), NW = wv(dir[1]); // 벽면 가로(시계 반대 면 유지)·법선
    const rects = side === 'f' ? [...F.bands, ...F.shops.map(s => s.sign)] : [], inR = (q, u, v, e = 0) => u > q.x0 - e && u < q.x1 + e && v > q.y0 - e && v < q.y1 + e;
    const off = (u, v) => { for (const q of rects) if (inR(q, u, v, .03)) return q.z + .035; for (const q of F.windows) if (side === 'f' && inR(q, u, v, .08)) return .10; return .015; };
    const bad = (u, v) => side === 'f' && (F.shops.some(s => u > s.x0 + .12 && u < s.x1 - .12 && v < 2.55) || (u > F.stair.x0 - .02 && u < F.stair.x1 + .02 && v < 2.4));
    const leaves = (u, v, dn) => { const z = off(u, v), k = dn * (1 - .35 * v / H); const n = Math.floor(k * 4 + g()); for (let i = 0; i < n; i++) card(u + g.range(-.2, .2), v + g.range(-.2, .2), z, g.range(.075, .155), cellUV(g.chance(.5) ? T.ivyS0 : T.ivyS1, g.int(0, 3), 2), .55); if (g.chance(k * .62)) card(u + g.range(-.08, .08), v + g.range(-.08, .08), z, g.range(.26, .50), cellUV(T.ivy0 + (vn(u * .5 + lotId, v * .4) > .66 ? 3 : g.int(0, 2))), .22); };
    const card = (u, v, z, s, uv, tl) => { if (v < .02 || (side === 'f' && bad(u, v))) return; const p = b.world(...loc(u, v, z + g.range(.01, .055))), h = s / 2, ro = g.range(-.5, .5), c = Math.cos(ro), q = Math.sin(ro), ti = g.range(.05, tl), sk = g.range(-tl, tl) * .7, t = g.range(.42, 1) * (.75 + .25 * Math.min(1, v / 2)), col = [t, t * g.range(.92, 1), t * .9]; // 아랫변이 벽에서 들린다
      const P = (a, e) => { const x = (a * c - e * q) * h, y = (a * q + e * c) * h, n = (1 - e) * .5 * ti * s + (a * sk + Math.abs(sk)) * h; return [p.x + TU[0] * x + NW[0] * n, p.y + y, p.z + TU[2] * x + NW[2] * n]; }, N1 = nrm(NW[0] - TU[0] * sk, .02 + ti * .35, NW[2] - TU[2] * sk); K.quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], N1, N1, uv, col.map(e => e * .85), col, .10, .02); };
    
    const occ = new Map(), cellK = (u, v) => Math.floor(u / .2) + '|' + Math.floor(v / .2); let nodes = 0; const Qe = [];
    for (const [u, n] of o.start) for (let i = 0; i < n; i++) Qe.push({ u: u + g.range(-.35, .35), v: -.03, a: g.range(-.45, .45), r: g.range(.011, .02), life: g.int(35, 85), gen: 0 });
    while (Qe.length && nodes < o.n) {
      const t = Qe.splice(g.int(0, Math.min(Qe.length - 1, 5)), 1)[0]; const pts = []; let { u, v, a } = t; const st = .13;
      for (let k = 0; k < t.life && nodes < o.n; k++) {
        pts.push(loc(u, v, off(u, v))); a += g.range(-.42, .42) - a * (t.gen ? .035 : .13) + (o.lean ?? 0) * .03; let nu = u + Math.sin(a) * st, nv = v + Math.cos(a) * st; if (nu < .06 || nu > W - .06 || bad(nu, nv)) { a = -a * .8; nu = u + Math.sin(a) * st; nv = v + Math.cos(a) * st; if (nu < .02 || nu > W - .02 || bad(nu, nv)) { a = 0; nu = u; nv = v + st; if (bad(nu, nv)) break; } } if (nv > H - .02 || nv < 0) { a = g.pick([-1.5, 1.5]); nv = v; nu = u + Math.sin(a) * st; if (nu < .02 || nu > W - .02) break; }
        if (nv / H > .35 && fbm(nu * .5 + lotId * 3, nv * .33) < .27 + .25 * nv / H) { if (g.chance(.22)) break; }
        u = nu; v = nv; nodes++; const ck = cellK(u, v), c = (occ.get(ck) || 0) + 1; occ.set(ck, c); if (c > 4 && t.gen > 1) break; if (c <= 3) leaves(u, v, t.gen || k > 6 ? 1 : .5);
        if (g.chance(t.gen > 3 ? .06 : .24)) Qe.push({ u, v, a: a + g.pick([-1, 1]) * g.range(.6, 1.5), r: t.r * .62, life: Math.floor(t.life * g.range(.35, .7)), gen: t.gen + 1 });
      }
      if (pts.length > 2) b.tube(BARK, pts, Math.max(.003, t.r), t.gen < 2 ? 5 : 3, { gi: false, color: 0x9a8672, wear: .4, seed: .3 });
    }
    // 간판·난간 아래로 늘어진 줄기
    if (side === 'f') for (const q of rects) for (let u = q.x0; u < q.x1; u += .22) { const c = occ.get(cellK(u, (q.y0 + q.y1) / 2)) || 0; if (!c || !g.chance(.55)) continue; const h = g.range(.3, .95), w = h * .8, p = b.world(u, q.y0 + .12, q.z + .05), uv = cellUV(T.strand), t = g.range(.5, .95), col = [t, t * .97, t * .9], P = (a, y) => [p.x + TU[0] * a * w / 2 + NW[0] * .03, p.y - y, p.z + TU[2] * a * w / 2 + NW[2] * .03], n = nrm(NW[0], .4, NW[2]); K.quad([P(-1, h), P(1, h), P(1, 0), P(-1, 0)], n, n, uv, col, col, .5, .05, true); }
    b.pop();
  }
  ivy(2, 'r', { start: [[1.2, 3], [5, 4], [9.5, 4]], n: 3000 });              // 서쪽 골목 남벽
  ivy(3, 'l', { start: [[3, 2], [8, 4]], n: 1900, top: 9 });                  // 서쪽 골목 북벽
  ivy(2, 'f', { start: [[8.8, 6]], n: 2000, lean: -1 });                      // 골목 모퉁이에서 전면으로 돌아 나옴
  ivy(12, 'f', { start: [[.15, 4], [10.8, 7]], n: 2700, lean: -1.2 });        // 동쪽 3층 전면
  ivy(5, 'f', { start: [[.2, 6], [9.8, 2]], n: 2300, lean: 1 });              // 교회 건물
  ivy(14, 'l', { start: [[2, 4], [7, 4], [11, 3]], n: 2700 });                // 동쪽 막다른 골목
  ivy(0, 'l', { start: [[9, 4], [12.3, 5]], n: 2100, lean: .6 });             // 교차로에서 보이는 약국 건물 측벽 뒤쪽
  ivy(20, 'f', { start: [[9.8, 6]], n: 1500, lean: -1 });
  // 전신주를 감은 덩굴
  { const [px, pz] = L.POLES[8], g = rng(811), y0 = gh(px, pz), rad = (y) => .185 - y * .006; for (let s = 0; s < 6; s++) { let a = g() * 6.28, y = -.02; const da = g.pick([-1, 1]) * g.range(.05, .13), pts = [], top = g.range(3.2, 6.8); while (y < top) { const q = rad(y) + .008; pts.push([px + Math.cos(a) * q, y0 + y, pz + Math.sin(a) * q]); a += da + g.range(-.12, .12); y += .10;
        for (let i = 0; i < 4; i++) { if (g() < y / top - .35 || (y < .8 && g.chance(.55))) continue; const aa = a + g.range(-.7, .7), yy = y0 + y + g.range(-.1, .1), nx = Math.cos(aa), nz = Math.sin(aa), big = g.chance(.22), sz = big ? g.range(.22, .36) : g.range(.08, .16), h = sz / 2, q2 = rad(y) + g.range(.02, .07), ro = g.range(-.5, .5), c = Math.cos(ro), d = Math.sin(ro), t = g.range(.42, .98), P = (u, v) => { const x = (u * c - v * d) * h, yv = (u * d + v * c) * h, n = q2 + (1 - v) * .16 * sz; return [px + nx * n + nz * x, yy + yv, pz + nz * n - nx * x]; }, n1 = nrm(nx, .5, nz); K.quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], n1, n1, big ? cellUV(T.ivy0 + g.int(0, 2)) : cellUV(g.chance(.5) ? T.ivyS0 : T.ivyS1, g.int(0, 3), 2), [t * .85, t * .82, t * .76], [t, t * .97, t * .9], .10, .02); } }
      b.tube(BARK, pts, g.range(.007, .016), 5, { gi: false, color: 0x9a8672, seed: .3 }); } }

  /* ── 옥상 난간과 간판 위 ── */
  { const g = rng(3131); for (const l of L.LOTS) { const F = facade(l); b.push({ x: l.x, y: L.CURB_H, z: l.z, ry: l.ry }); const n = g.int(0, 9); for (let i = 0; i < n; i++) { const c = g.range(.3, l.w - .3); for (let k = g.int(1, 5); k > 0; k--) { const p = v3(b.world(c + g.range(-.3, .3), F.H + F.parapet, -.07)); tuft(...p, g.range(.12, .5), g.pick([T.dry, T.foxDry, T.mixed, T.arch, T.horse]), { sink: .03 }); } }
      for (const q of [...F.bands, ...F.shops.map(s => s.sign)]) if (g.chance(.4)) { const c = g.range(q.x0 + .2, q.x1 - .2); for (let k = g.int(1, 4); k > 0; k--) { const p = v3(b.world(c + g.range(-.35, .35), q.y1, q.z * g.range(.3, .7))); tuft(...p, g.range(.1, .3), g.pick([T.dry, T.mixed, T.green, T.sprout]), { sink: .02 }); } } b.pop(); } }

  /* ── 버려진 화분: 고무대야·스티로폼 상자·플라스틱 화분 ── */
  { const g = rng(6464), pot = (x, z, kind, tip) => { const y = gh(x, z); b.push({ x, y, z, ry: g() * 6.28, ...(tip ? { rz: 1.45, y: y + .13 } : {}) }); const sd = { gi: false, wear: .8, seed: g() }; let h = .26, R = .15;
      if (kind === 0) { h = .27; R = .30; b.cyl('plastic', [0, -.005, 0], [0, h, 0], .235, R, 20, { ...sd, caps: false, color: 0x7a3428 }); b.cyl('plastic', [0, h, 0], [0, .02, 0], R - .015, .22, 20, { ...sd, caps: false, color: 0x4a2018 }); b.cyl('plastic', [0, h - .02, 0], [0, h + .012, 0], R + .015, R + .015, 20, { ...sd, color: 0x6e2f25 }); h -= .0; }
      else if (kind === 1) { h = .27; b.box('plastic', 0, h / 2, 0, .56, h + .01, .36, { ...sd, color: 0xb9b6a8 }); R = .16; }
      else { h = .24; R = .14; b.cyl('plastic', [0, -.005, 0], [0, h, 0], .10, R, 16, { ...sd, color: g.pick([0x6b3a28, 0x3f4a40, 0x8a8478]) }); b.cyl('plastic', [0, h - .035, 0], [0, h + .006, 0], R + .012, R + .012, 16, { ...sd, color: 0x6b3a28 }); }
      if (kind === 1) b.box('dirt', 0, h + .006, 0, .50, .01, .30, sd); else b.cyl('dirt', [0, h + .005, 0], [0, h + .016, 0], R - .015, R - .03, 16, sd);
      if (!tip) { const p = v3(b.world(0, h, 0)); b.pop(); for (let k = 0; k < 3; k++) tuft(p[0] + g.range(-.1, .1), p[1], p[2] + g.range(-.08, .08), g.range(.25, .75), g.pick([T.stalk, T.stalk, T.dry, T.mug]), { sway: .3 }); for (let k = 0; k < 3; k++) tuft(p[0] + g.range(-.12, .12), p[1], p[2] + g.range(-.1, .1), g.range(.08, .2), T.mixed, { n: 2, w: 1.5 }); } else { const p = v3(b.world(0, h, 0)); b.pop(); for (let k = 0; k < 5; k++) fallen(p[0] + g.range(-.2, .2), p[2] + g.range(-.2, .2), .09, .3); mounds.length = 0; }
    };
    for (const [x, z] of [[-5.85, -16.6], [5.8, -25.4], [-5.8, -47.2], [5.85, -61.5], [5.85, 17.6], [-5.85, 25.4], [-15.4, -37.05], [-21.9, -41], [-21.9, -66]]) { const n = g.int(2, 5); for (let i = 0; i < n; i++) { const al = Math.abs(x) < 7 || x < -20 ? [0, 1] : [1, 0]; pot(x + al[0] * i * .66 + g.range(-.06, .06), z + al[1] * i * .66 + g.range(-.06, .06), g.int(0, 2), g.chance(.16)); } } }

  /* ── 가로수(말라 죽음)와 보호판 ── */
  function tree(x, z, kind, seed) {
    const g = rng(seed), y = gh(x, z), sm = { gi: false, wear: .6, seed: .4 };
    const grow = (p, d, len, rad, dep) => { // 가지 재귀
      const n = Math.max(2, Math.round(len / (dep ? .28 : .4))); let q = [...p], v = [...d]; const r0 = rad; for (let i = 0; i < n; i++) { const wob = dep ? .17 : .05; v = nrm(v[0] + g.range(-wob, wob), v[1] + g.range(-wob, wob) + (kind === 'ginkgo' ? .07 : .04), v[2] + g.range(-wob, wob)); const e = [q[0] + v[0] * len / n, q[1] + v[1] * len / n, q[2] + v[2] * len / n], ra = r0 * (1 - .55 * i / n), rb = r0 * (1 - .55 * (i + 1) / n); b.cyl(BARK, q, e, ra * (i ? 1 : dep ? 1.1 : 1.35), rb, dep > 2 ? 4 : dep ? 6 : 12, { ...sm, caps: false, color: kind === 'plane' ? 0xd6cfb8 : 0x9f9385 }); q = e;
        const br = (m, a, l2, r2) => { for (let k = 0; k < m; k++) { const t = g() * 6.28, ux = Math.cos(t), uz = Math.sin(t), nd = nrm(v[0] * Math.cos(a) + ux * Math.sin(a), v[1] * Math.cos(a) + .1, v[2] * Math.cos(a) + uz * Math.sin(a)); grow(q, nd, l2 * g.range(.7, 1.15), r2, dep + 1); } };
        if (dep === 0) { if (kind === 'ginkgo' && q[1] - y > 2.3) br(2, g.range(.75, 1.15), 1.75 * (1.15 - .6 * i / n), rb * .42); } else if (dep < 3 && len > .3 && rb > .005 && g.chance(kind === 'ginkgo' ? .6 : .5)) br(1, g.range(.5, .95), len * .5, rb * .6); }
      if (dep === 0 && kind === 'plane') { for (let k = 0; k < 5; k++) { const t = k * 1.256 + g.range(-.3, .3), a = g.range(.45, .8), nd = [Math.cos(t) * Math.sin(a), Math.cos(a), Math.sin(t) * Math.sin(a)]; const l1 = g.range(.8, 1.6); let e = [q[0] + nd[0] * l1, q[1] + nd[1] * l1, q[2] + nd[2] * l1]; b.cyl(BARK, q, e, .085, .07, 8, { ...sm, color: 0xd6cfb8 }); b.cyl(BARK, [e[0] - nd[0] * .1, e[1] - nd[1] * .1, e[2] - nd[2] * .1], [e[0] + nd[0] * .1, e[1] + nd[1] * .12, e[2] + nd[2] * .1], .095, .105, 8, { ...sm, color: 0xb8ae98 }); for (let w = 0; w < 7; w++) { const s = g() * 6.28, o = g.range(.2, .7); grow([e[0], e[1] + .05, e[2]], nrm(nd[0] * .4 + Math.cos(s) * o, 1, nd[2] * .4 + Math.sin(s) * o), g.range(.7, 1.9), .013, 2); } } } // 닭발 가지치기한 플라타너스
      else if (dep >= 2 || (kind === 'ginkgo' && dep === 1)) { const h = g.range(.45, .85), a = g() * 3.14, uv = cellUV(g.chance(kind === 'ginkgo' ? .45 : .2) ? T.twigB : T.twigA); for (let k = 0; k < 2; k++) { const s = nrm(Math.cos(a + k * 1.57), 0, Math.sin(a + k * 1.57)), P = (u, t) => [q[0] + s[0] * u * h * .45 + v[0] * h * t, q[1] + v[1] * h * t, q[2] + s[2] * u * h * .45 + v[2] * h * t], N1 = nrm(-s[2], .4, s[0]), c = [.8, .8, .8]; K.quad([P(-1, -.05), P(1, -.05), P(1, 1), P(-1, 1)], N1, N1, uv, c, c, .05, .4, true); } }
    };
    if (kind === 'plane') grow([x, y - .03, z], [.02, 1, .03], 2.7, .15, 0); else grow([x, y - .03, z], [-.04, 1, .02], 6.4, .115, 0);
    b.push({ x, y, z, ry: g.range(-.03, .03), rx: g.range(-.02, .02) }); // 주철 보호판: 두 짝, 방사형 살
    const st = { gi: false, wear: 1, seed: .6 }; for (const s of [-1, 1]) { const y1 = .012 + (s > 0 ? .012 : 0); b.box('rust', s * .27, y1, -.575, .54, .03, .05, st); b.box('rust', s * .27, y1, .575, .54, .03, .05, st); b.box('rust', s * .575, y1, 0, .05, .03, 1.2, st); for (const q of [-1, 1]) b.box('rust', s * .02, y1, q * .40, .03, .03, .32, st); for (let i = 0; i < 9; i++) { if (g.chance(.1)) continue; const zz = -.48 + i * .12, x0 = Math.abs(zz) < .24 ? .25 : .04; b.box('rust', s * (x0 + .56) / 2, y1 - .002, zz, .56 - x0, .024, .062, st); } b.cyl('rust', [s * .0, y1 + .002, .0], [s * .0, y1 + .014, 0], .001, .001, 4, st); }
    b.box('dirt', 0, -.002, 0, 1.12, .012, 1.12, { gi: false }); if (kind === 'ginkgo') for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5; b.cyl('wood', [Math.cos(a) * .48, -.02, Math.sin(a) * .48], [Math.cos(a) * .10, 1.55, Math.sin(a) * .10], .03, .026, 8, { gi: false, wear: .7 }); } if (kind === 'ginkgo') b.cyl('fabric', [0, 1.36, 0], [0, 1.52, 0], .155, .15, 12, { gi: false, color: 0x4f5a3c, caps: false }); b.pop(); // 지주목과 묶은 끈
    for (let i = 0; i < 24; i++) { const a = g() * 6.28, d = g.range(.14, .5); tuft(x + Math.cos(a) * d, y, z + Math.sin(a) * d, g.range(.08, .4), species(x, z, g.chance(.3))); } for (let i = 0; i < 130; i++) { const a = g() * 6.28, d = Math.pow(g(), .7) * 1.7, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (Math.abs(X) > RH + .1 && Math.abs(X) < WE - .1) fallen(X, Z, g.range(.06, .12), .2, Math.abs(X - x) < .6 && Math.abs(Z - z) < .6 ? .035 : 0); }
    b.collider(x - .16, y, z - .16, x + .16, y + 3, z + .16);
  }
  tree(4.35, -31.5, 'ginkgo', 21); tree(-4.35, -44, 'plane', 22); tree(4.35, 15.5, 'plane', 23); tree(-4.35, -66, 'ginkgo', 24);
  K.flush();
}
