import { mk, text, weather, spray, F as FT } from './signs_draw.js';
import { kit } from './props_kit.js';
/* 주유기. 원점 = 받침 윗면 가운데, 앞뒤(±z) 양쪽에서 쓴다. 폭 .92, 두께 .50, 높이 1.78 */
const U = {}, S = 1024, HP = Math.PI / 2, G = [['휘발유', '#b8322a', 0x9a3a30], ['경유', '#2c6a43', 0x3c6a4c], ['등유', '#2b4f86', 0x3a5480]];
export async function pumpAtlas({ mats, loadFonts, rng }) {
  await loadFonts('휘발유경등금액원리터단가정량품질보증주유중엔진정지화기엄금0123456789,.-'); const cv = mk(S, S), g = cv.getContext('2d'), r = rng(4242);
  const cell = (n, x, y, w, h, fn) => { const c = mk(w, h), q = c.getContext('2d'); fn(q, w, h); g.drawImage(c, x, y); U[n] = [(x + 2) / S, 1 - (y + h - 2) / S, (x + w - 2) / S, 1 - (y + 2) / S]; };
  for (let k = 0; k < 2; k++) cell('disp' + k, 0, k * 250, 560, 246, (q, w, h) => {
    q.fillStyle = '#c9c6ba'; q.fillRect(0, 0, w, h); q.fillStyle = '#23262a'; q.fillRect(14, 14, w - 28, h - 28);
    [['금액', '원'], ['주유량', '리터'], ['단가', '원']].forEach(([a, u], i) => { const y = 24 + i * 68; q.fillStyle = '#e4e0d2'; text(q, a, FT.ng, 24, y + 14, 92, 32, { fill: '#d8d4c6' }); q.fillStyle = k ? '#3a4038' : '#7d8a6c'; q.fillRect(130, y, 320, 58); q.fillStyle = 'rgba(0,0,0,.35)'; q.fillRect(130, y, 320, 6); // 꺼진 액정에 남은 칸 자국
      for (let d = 0; d < 6; d++) { q.strokeStyle = k ? 'rgba(10,14,10,.35)' : 'rgba(30,38,24,.4)'; q.lineWidth = 4; const x = 150 + d * 50; q.strokeRect(x, y + 9, 24, 20); q.strokeRect(x, y + 29, 24, 20); } text(q, u, FT.ng, 462, y + 16, 74, 30, { fill: '#d8d4c6' }); });
    if (k) { q.strokeStyle = 'rgba(225,230,228,.75)'; for (let i = 0; i < 13; i++) { const a = r() * 6.28; q.lineWidth = r.range(.8, 2.4); q.beginPath(); q.moveTo(330, 96); q.lineTo(330 + Math.cos(a) * 60, 96 + Math.sin(a) * 40); q.lineTo(330 + Math.cos(a + r.range(-.3, .3)) * r.range(90, 260), 96 + Math.sin(a) * r.range(60, 150)); q.stroke(); } }
    weather(q, w, h, r, .7); });
  G.forEach(([n, c], i) => cell('g' + i, 564, i * 100, 200, 96, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); text(q, n, FT.bh, 16, 16, w - 32, h - 32, { fill: '#ece8da' }); weather(q, w, h, r, .75); }));
  cell('warn', 564, 304, 200, 196, (q, w, h) => { q.fillStyle = '#d9d3bd'; q.fillRect(0, 0, w, h); q.fillStyle = '#a92d22'; q.fillRect(0, 0, w, 66); text(q, '화기엄금', FT.bh, 12, 10, w - 24, 46, { fill: '#eee8d8' }); text(q, '주유중 엔진정지', FT.ng, 12, 84, w - 24, 40, { fill: '#2a2a28' }); text(q, '정량 품질보증', FT.ng, 12, 138, w - 24, 36, { fill: '#2c5a8a' }); weather(q, w, h, r, .85); });
  // 기름 얼룩: 가장자리는 점점이 흩어지게(알파 컷이라 반투명을 못 쓴다)
  for (let k = 0; k < 2; k++) cell('oil' + k, k * 512, 508, 508, 508, (q, w, h) => { const B = Array.from({ length: 9 }, (_, i) => [r.range(.3, .7) * w, r.range(.3, .7) * h, r.range(.07, i < 3 ? .24 : .14) * w]); for (let i = 0; i < 15000; i++) { const b = B[i % 9], a = r() * 6.28, d = Math.pow(r(), .62) * b[2] * 1.35; q.fillStyle = `rgb(${r.pick(['38,35,31', '46,42,37', '31,29,27', '54,49,42'])})`; q.beginPath(); q.arc(b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, r.range(.8, 1 + 5 * (1 - d / b[2] / 1.35)), 0, 7); q.fill(); } });
  mats.atlas('te_pump', cv, { alphaTest: .5, rough: .5, fade: .7, streak: .7, bump: .1, porosity: .2 });
}
export const oil = (b, r, x, y, z, s, k = 0) => b.plane('te_pump', x, y, z, s, s, { rx: -HP, rz: r() * 6.28, uv: U['oil' + k], gi: false, wear: .2 });
/* 노즐: 원점 = 꽂는 구멍, 관이 -y·-z 로 들어가 있고 손잡이는 앞(+z)·아래로 */
function nozzle(b, c) {
  const P = { color: c, wear: .75, gi: false }, A = { color: 0xa8a9a5, wear: .8, gi: false };
  b.tube('chrome', [[0, -.03, -.075], [0, .03, -.045], [0, .055, 0], [0, .05, .05]], .0115, 8, { gi: false, caps: true });
  b.cyl('metal', [0, .055, .02], [0, .03, .13], .025, .021, 10, A); b.cyl('metal', [0, .028, .125], [0, -.09, .165], .02, .018, 10, A); b.cyl('rubber', [0, .062, .005], [0, .045, .07], .032, .031, 12, P); // 몸통, 손잡이, 색 덮개
  b.tube('metal', [[0, .03, .07], [0, -.05, .075], [0, -.10, .11], [0, -.088, .165]], .006, 6, A); b.box('steel', 0, -.025, .108, .012, .10, .006, { rx: -.35, gi: false }); // 방아쇠 울, 방아쇠
}
export function pump(b, r, o = {}) {
  const K = kit(b), W = .92, D = .50, body = { color: o.color ?? 0xb9b4a4, wear: .9, seed: r() }, dark = { color: 0x2b2b29, wear: .8, gi: false }, trim = { color: o.trim ?? 0xa3463a, wear: .85, gi: false };
  b.box('metal', 0, .05, 0, W + .04, .10, D + .04, dark); b.box('metal', 0, .48, 0, W, .76, D, body); b.box('metal', 0, 1.04, 0, W, .36, D - .16, dark); b.box('metal', 0, 1.49, 0, W, .54, D, body); b.box('metal', 0, 1.77, 0, W + .05, .05, D + .05, trim);
  for (const s of [-1, 1]) b.box('metal', s * (W / 2 - .02), 1.04, 0, .04, .38, D, body); b.box('metal', 0, .845, 0, W + .01, .03, D + .012, trim);
  for (const f of [0, 1]) { b.push({ ry: f * Math.PI }); const z = D / 2;
    b.box('metal', 0, .46, z + .006, W - .1, .62, .012, { ...body, gi: false }); b.box('steel', W / 2 - .12, .5, z + .018, .02, .09, .014, { gi: false }); for (let i = 0; i < 5; i++) b.box('metal', -.18, .24 + i * .026, z + .013, .3, .008, .006, dark); // 점검문, 자물쇠, 통풍구
    if (r.chance(.7)) b.plane('te_pump', .12, .56, z + .0145, .2, .196, { uv: U.warn, gi: false, wear: .7, rz: r.range(-.03, .03) });
    b.box('metal', 0, 1.535, z + .008, W - .06, .40, .016, dark); b.plane('te_pump', 0, 1.535, z + .018, W - .1, .36, { uv: U['disp' + (r.chance(.45) ? 1 : 0)], gi: false, wear: .7 });
    for (let i = 0; i < 3; i++) { const x = (i - 1) * .29, c = G[i][2], gone = o.lost === f * 3 + i;
      b.plane('te_pump', x, 1.275, z + .003, .20, .085, { uv: U['g' + i], gi: false, wear: .6 });
      b.box('plastic', x, 1.05, .125 + .045, .085, .22, .08, { color: 0x3a3936, wear: .8, gi: false, skip: 'k' }); b.box('plastic', x, 1.17, .125 + .055, .1, .02, .11, { color: c, wear: .8, gi: false }); // 노즐집
      const top = [x + .105, 1.25, z - .03], N0 = [x, 1.045, z + .135];
      b.cyl('steel', [x + .105, 1.235, z - .03], [x + .105, 1.19, z - .005], .017, .017, 8, { gi: false }); // 호스가 나오는 이음쇠
      const sw = r.range(-.02, .02), low = r.range(.30, .42);
      if (!gone) { b.push({ x, y: 1.128, z: .215 + .035 }); nozzle(b, c); b.pop(); const e = [x, 1.128 - .09, .25 + .165];
        hose(b, [[x + .105, 1.20, z - .008], [x + .112, 1.10, z + .045], [x + .115 + sw, .75, z + .085], [x + .10 + sw, low + .05, z + .10], [x + .055 + sw, low, z + .115], [x + .012 + sw, low + .06, z + .13], [x - .004, .75, z + .155], [e[0], e[1] - .08, e[2] + .018], e]); }
      else { const gy = -(o.drop ?? .18); hose(b, [[x + .105, 1.20, z - .008], [x + .112, 1.0, z + .05], [x + .12, .45, z + .10], [x + .13, .08, z + .15], [x + .15, .03, z + .28], [x + .16, .03, z + .40], [x + .17, gy + .03, z + .56], [x + .05, gy + .02, z + .85], [x - .25, gy + .02, z + .95], [x - .42, gy + .02, z + .75]]); b.push({ x: x - .42, y: gy + .022, z: z + .75, ry: 2.7, rz: HP }); b.push({ y: .09, z: -.165 }); nozzle(b, c); b.pop(); b.pop(); } } // 바닥에 떨어진 노즐
    b.pop(); }
}
const hose = (b, p) => { const q = []; const c = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 4; k++) q.push([0, 1, 2].map(j => c((p[i - 1] || p[i])[j], p[i][j], p[i + 1][j], (p[i + 2] || p[i + 1])[j], k / 4))); q.push(p[p.length - 1]); b.tube('rubber', q, .0125, 7, { color: 0x4a4844, wear: .8, gi: false, caps: true }); };
/* ㄷ자 보호대 */
export const guard = (b, x, y, z, w, ry = 0) => { b.push({ x, y, z, ry }); const c = { color: 0xb8963a, wear: .95, gi: false }; b.tube('metal', [[-w / 2, 0, 0], [-w / 2, .62, 0], [-w / 2 + .05, .72, 0], [-w / 2 + .15, .76, 0], [w / 2 - .15, .76, 0], [w / 2 - .05, .72, 0], [w / 2, .62, 0], [w / 2, 0, 0]], .038, 9, c); b.cyl('metal', [-w / 2, .4, 0], [w / 2, .4, 0], .026, .026, 8, c); for (const s of [-1, 1]) b.cyl('steel', [s * w / 2, 0, 0], [s * w / 2, .014, 0], .085, .085, 10, { gi: false }); b.pop(); };
