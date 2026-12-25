// 건물 부품: 벽(개구부 분할)·창·셔터·유리문·실외기·배관·데칼. 모든 함수는 "면 좌표계"(x 0..W, y 위, z=0 벽면, +z 바깥)에서 동작한다.
import * as THREE from 'three';
import { rng } from '../core/layout.js';
export const PI = Math.PI;
export const DARK = 0x4a4640;

/* 시드를 자동으로 채워 주는 빌더 껍데기 (Math.random 방지) */
export function seeded(b, seed) { const r = rng(seed), B = Object.create(b); B.raw = (m, P, N, U, I, o = {}, C = null) => { B.tris.n += I.length / 3; if (o.seed === undefined) o = { ...o, seed: r() }; b.raw.call(b, m, P, N, U, I, o, C); }; B.tris = { n: 0 }; return B; }

/* ---------- 아틀라스 ---------- */
const DN = ['rust0', 'rust1', 'rust2', 'mold', 'crack0', 'crack1', 'crack2', 'crack3', 'stain0', 'stain1', 'patch0', 'patch1', 'soot', 'lime', 'glue', 'anchor'];
const PN = { acFront: [0, 0, 640, 440], acSide: [640, 0, 240, 440], acBig: [900, 0, 440, 640], meterE: [1340, 0, 300, 420], gas: [1660, 0, 300, 300], breaker: [0, 460, 380, 480], mail: [400, 460, 480, 480], vent: [900, 660, 300, 300], panelA: [0, 960, 1000, 300], panelB: [0, 1280, 1000, 300], fuse: [1220, 660, 380, 480], doorS: [1040, 1160, 420, 860], doorG: [1480, 1160, 420, 860], frp: [0, 1600, 1000, 420], tele: [1620, 660, 380, 300] };
const uvD = (n) => { const i = DN.indexOf(n), x = i % 4, y = Math.floor(i / 4), e = .004; return [x / 4 + e, 1 - (y + 1) / 4 + e, (x + 1) / 4 - e, 1 - y / 4 - e]; };
export const uvP = (n) => { const [x, y, w, h] = PN[n]; return [(x + 2) / 2048, 1 - (y + h - 2) / 2048, (x + w - 2) / 2048, 1 - (y + 2) / 2048]; };

export async function makeAtlases(ctx) {
  await ctx.loadFonts('전기위험가스계량기우편함통신단자함분전반비상구고압주의관계자외출입금지');
  const r = rng(991), cv = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return [c, c.getContext('2d')]; };
  { // 데칼
    const [c, g] = cv(2048), S = 512;
    const cell = (i, f) => { g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S); g.beginPath(); g.rect(3, 3, S - 6, S - 6); g.clip(); f(); g.restore(); };
    const blob = (x, y, R, col, a, sq = 1) => { g.save(); g.translate(x, y); g.scale(1, sq); const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.6, `rgba(${col},${a * .55})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore(); };
    const drip = (x, y, L, w, col, a) => { const q = g.createLinearGradient(0, y, 0, y + L); q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(.05, `rgba(${col},${a})`); q.addColorStop(.5, `rgba(${col},${a * .55})`); q.addColorStop(1, `rgba(${col},0)`); g.strokeStyle = q; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); let px = x; for (let k = 1; k <= 8; k++) { px += r.range(-1.6, 1.6); g.lineTo(px, y + L * k / 8); } g.stroke(); };
    for (let i = 0; i < 3; i++) cell(i, () => { const n = [46, 26, 14][i], cx = 256, sp = [200, 110, 40][i]; for (let k = 0; k < n; k++) { const x = cx + (r() + r() - 1) * sp; drip(x, r.range(10, 40), r.range(130, 455), r.range(2, 16), r.pick(['96,48,20', '120,62,24', '70,38,20']), r.range(.12, .42)); } for (let k = 0; k < 10; k++) blob(cx + (r() - .5) * sp * 1.6, 28, r.range(8, 26), '92,44,18', .5); });
    cell(3, () => { for (let k = 0; k < 420; k++) { const a = r() * 6.28, d = Math.pow(r(), .7) * 205; blob(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r.range(5, 32), r.pick(['26,30,22', '34,36,28', '20,24,20']), r.range(.08, .28)); } });
    for (let i = 4; i < 8; i++) cell(i, () => { const line = (x, y, a, L, w, dep) => { g.lineWidth = w; let px = x, py = y; for (let k = 0; k < L; k++) { a += r.range(-.5, .5); if (r.chance(.1)) a += r.range(-.8, .8); const nx = px + Math.cos(a) * 11, ny = py + Math.sin(a) * 11; if (nx < 14 || nx > 498 || ny < 14 || ny > 498) break; g.strokeStyle = 'rgba(18,16,13,.92)'; g.lineWidth = Math.max(.8, w * r.range(.6, 1.3)); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = 'rgba(205,200,185,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + 2.5, py + 2); g.lineTo(nx + 2.5, ny + 2); g.stroke(); px = nx; py = ny; if (dep < 3 && r.chance(.09)) line(px, py, a + r.pick([-1, 1]) * r.range(.6, 1.3), L * .5, w * .6, dep + 1); } }; const st = [[30, 60, .7], [256, 16, 1.57], [16, 256, .05], [480, 40, 2.3]][i - 4]; line(st[0], st[1], st[2], 60, 4, 0); if (i === 5) line(262, 200, 2.4, 30, 2.4, 1); });
    for (let i = 8; i < 10; i++) cell(i, () => { for (let k = 0; k < 60; k++) drip(r.range(40, 470), r.range(8, 50), r.range(180, 440), r.range(6, 34), '30,31,26', r.range(.07, .24)); });
    for (let i = 10; i < 12; i++) cell(i, () => { const pt = []; const n = 18; for (let k = 0; k < n; k++) { const a = k / n * 6.28, R = r.range(150, 225); pt.push([256 + Math.cos(a) * R * 1.05, 256 + Math.sin(a) * R * (i === 10 ? 1 : .6)]); } g.beginPath(); pt.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.save(); g.clip(); g.fillStyle = i === 10 ? '#8b887d' : '#77746a'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 160; k++) { g.save(); g.translate(r() * 512, r() * 512); g.rotate(r.range(-.4, .4)); g.fillStyle = `rgba(${r.chance(.5) ? '170,166,150' : '58,56,50'},${r.range(.05, .2)})`; g.fillRect(0, 0, r.range(30, 150), r.range(2, 12)); g.restore(); } g.restore(); });
    cell(12, () => { for (let k = 0; k < 90; k++) blob(256 + (r() - .5) * 150, 480 - Math.pow(r(), 1.3) * 440, r.range(24, 80), '14,12,10', r.range(.06, .17), 1.3); });
    cell(13, () => { for (let k = 0; k < 60; k++) { drip(r.range(60, 450), r.range(20, 220), r.range(60, 240), r.range(2, 12), '215,212,200', r.range(.08, .3)); } });
    cell(14, () => { for (let k = 0; k < 9; k++) { const x = r.range(20, 330), y = r.range(20, 330), w = r.range(70, 150), h = w * 1.4; g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(r.range(-.1, .1)); g.strokeStyle = 'rgba(200,190,160,.4)'; g.lineWidth = r.range(6, 12); g.setLineDash([r.range(20, 60), r.range(4, 20)]); g.strokeRect(-w / 2, -h / 2, w, h); if (r.chance(.6)) { g.fillStyle = 'rgba(220,214,196,.75)'; for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (r.chance(.7)) { g.beginPath(); g.moveTo(a * w / 2, d * h / 2); g.lineTo(a * w / 2 - a * r.range(12, 50), d * h / 2 + 2); g.lineTo(a * w / 2, d * h / 2 - d * r.range(12, 60)); g.fill(); } } g.restore(); } });
    cell(15, () => { for (let k = 0; k < 6; k++) { const x = 60 + k * 78, y = r.range(40, 90); g.fillStyle = '#14110e'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); drip(x, y, r.range(120, 380), 6, '104,52,22', .6); blob(x, y, 20, '104,52,22', .5); } });
    ctx.mats.atlas('bld_decal', c, { rough: .85, fade: 0, streak: 0, porosity: .5, transparent: true, decal: true, bump: 0 });
  }
  { // 부품
    const [c, g] = cv(2048); g.fillStyle = '#8b897f'; g.fillRect(0, 0, 2048, 2048);
    const part = (n, f) => { const [x, y, w, h] = PN[n]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(w, h); g.restore(); };
    const grime = (w, h, k = 1) => { for (let i = 0; i < 26 * k; i++) { const x = r() * w, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(60,50,36,.0)'); q.addColorStop(r.range(.1, .5), `rgba(58,48,34,${r.range(.05, .22)})`); q.addColorStop(1, 'rgba(50,42,30,0)'); g.fillStyle = q; g.fillRect(x, 0, r.range(3, 26), h); } for (let i = 0; i < 22 * k; i++) { const x = r.chance(.5) ? r() * w : r.pick([4, w - 4]), y = r.chance(.5) ? r.pick([4, h - 4]) : r() * h, R = r.range(3, 20), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(96,46,18,.85)'); q.addColorStop(.5, 'rgba(112,58,24,.5)'); q.addColorStop(1, 'rgba(110,60,26,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } };
    const fan = (cx, cy, R) => { g.fillStyle = '#1b1b19'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.fillStyle = '#3a3a37'; for (let k = 0; k < 3; k++) { g.save(); g.translate(cx, cy); g.rotate(k * 2.094 + r()); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R * .75, -R * .5, R * .9, R * .1); g.quadraticCurveTo(R * .5, R * .25, 0, 0); g.fill(); g.restore(); } g.fillStyle = '#4a4a46'; g.beginPath(); g.arc(cx, cy, R * .17, 0, 7); g.fill(); g.strokeStyle = 'rgba(176,172,158,.95)'; g.lineWidth = 2.2; for (let q = R * .2; q < R; q += R * .085) { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.stroke(); } g.lineWidth = 4; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(k * .785) * R, cy + Math.sin(k * .785) * R); g.stroke(); } g.lineWidth = 7; g.strokeStyle = '#a7a394'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); };
    part('acFront', (w, h) => { g.fillStyle = '#c9c4b2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8d8877'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); fan(250, 220, 190); g.fillStyle = '#b5b09f'; g.fillRect(478, 20, 3, h - 40); g.fillStyle = '#ded9c8'; g.fillRect(505, 60, 100, 34); g.fillStyle = '#6d6a60'; for (let k = 0; k < 4; k++) g.fillRect(515, 130 + k * 12, 80 - k * 12, 3); grime(w, h, 1.2); });
    part('acSide', (w, h) => { g.fillStyle = '#c2bdab'; g.fillRect(0, 0, w, h); g.fillStyle = '#4c4a43'; for (let y = 40; y < h - 60; y += 15) g.fillRect(28, y, w - 56, 6); grime(w, h); });
    part('acBig', (w, h) => { g.fillStyle = '#c4c0b0'; g.fillRect(0, 0, w, h); fan(w / 2, 165, 145); fan(w / 2, 475, 145); grime(w, h, 1.5); });
    part('meterE', (w, h) => { g.fillStyle = '#b9b9b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#20211f'; g.fillRect(40, 40, w - 80, 170); g.fillStyle = '#c8cabf'; g.beginPath(); g.arc(w / 2, 125, 70, 0, 7); g.fill(); g.fillStyle = '#26272a'; g.fillRect(w / 2 - 48, 100, 96, 26); g.fillStyle = '#a33'; g.fillRect(w / 2 - 40, 150, 80, 4); g.strokeStyle = '#7d7d74'; g.lineWidth = 4; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#8a8a80'; g.fillRect(60, 260, w - 120, 90); grime(w, h); });
    part('gas', (w, h) => { g.fillStyle = '#9ea3a0'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d8cc'; g.fillRect(50, 50, 200, 90); g.fillStyle = '#17181a'; g.fillRect(70, 66, 160, 40); g.fillStyle = '#c33'; g.fillRect(186, 66, 44, 40); g.fillStyle = '#d6d6c8'; g.font = '700 26px "Nanum Gothic"'; g.fillText('0 4 1 7', 80, 96); g.fillStyle = '#333'; g.font = '20px "Nanum Gothic"'; g.fillText('가스계량기', 92, 132); grime(w, h); });
    const box = (n, col, title, sub) => part(n, (w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 5; g.strokeRect(16, 16, w - 32, h - 32); g.fillStyle = '#2b2b28'; g.fillRect(w - 60, h / 2 - 34, 18, 68); g.fillStyle = '#c7a21c'; g.beginPath(); g.moveTo(w / 2, 90); g.lineTo(w / 2 + 60, 190); g.lineTo(w / 2 - 60, 190); g.fill(); g.fillStyle = '#1a1a18'; g.beginPath(); g.moveTo(w / 2 + 8, 112); g.lineTo(w / 2 - 14, 154); g.lineTo(w / 2, 154); g.lineTo(w / 2 - 8, 182); g.lineTo(w / 2 + 16, 142); g.lineTo(w / 2 + 2, 142); g.fill(); g.textAlign = 'center'; g.font = '800 44px "Nanum Gothic"'; g.fillStyle = 'rgba(40,36,30,.85)'; g.fillText(title, w / 2, 260); g.font = '800 26px "Nanum Gothic"'; g.fillStyle = 'rgba(150,40,30,.8)'; g.fillText(sub, w / 2, 305); g.textAlign = 'left'; grime(w, h, 1.3); });
    box('breaker', '#a9aca2', '분전반', '전기위험'); box('fuse', '#8d958e', '전기', '고압주의');
    part('tele', (w, h) => { g.fillStyle = '#b8b4a4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = 'rgba(40,50,70,.8)'; g.font = '800 38px "Nanum Gothic"'; g.fillText('통신단자함', 95, 120); grime(w, h); });
    part('mail', (w, h) => { g.fillStyle = '#7e807b'; g.fillRect(0, 0, w, h); let n = 201; for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const x = 12 + i * 232, y = 12 + j * 116; g.fillStyle = r.pick(['#a3a59f', '#94968f', '#b0b1aa']); g.fillRect(x, y, 222, 106); g.fillStyle = '#1d1d1b'; g.fillRect(x + 30, y + 16, 162, 20); if (r.chance(.5)) { g.fillStyle = r.pick(['#d6cfb9', '#c9b98f', '#cfd2cc']); g.save(); g.translate(x + 70, y + 10); g.rotate(r.range(-.2, .2)); g.fillRect(0, 0, 90, 34); g.restore(); } g.fillStyle = '#e8e4d6'; g.fillRect(x + 82, y + 58, 58, 28); g.fillStyle = '#222'; g.font = '700 22px "Nanum Gothic"'; g.fillText(String((4 - j + 1) * 100 + i + 1), x + 90, y + 80); n++; } grime(w, h, 1.4); });
    part('vent', (w, h) => { g.fillStyle = '#a8a599'; g.fillRect(0, 0, w, h); fan(150, 150, 125); grime(w, h, 1.5); });
    for (const [n, col, c2] of [['panelA', '#b7b2a0', '#8d3a30'], ['panelB', '#8c9aa0', '#3c5b7c']]) part(n, (w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = c2; g.globalAlpha = .45; g.fillRect(0, h * .72, w, h * .28); for (let k = 0; k < 9; k++) { g.globalAlpha = r.range(.1, .3); g.fillStyle = r.pick(['#fff8e0', '#403a30']); g.fillRect(90 + k * 92, 60 + r.range(-8, 8), r.range(40, 76), r.range(60, 120)); } g.globalAlpha = 1; for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(40,38,34,.95)'; g.beginPath(); const x = r() * w, y = r.pick([0, h]); g.moveTo(x, y); g.lineTo(x + r.range(40, 150), y); g.lineTo(x + r.range(20, 80), y + (y ? -1 : 1) * r.range(40, 160)); g.fill(); } grime(w, h, 2.4); });
    for (const [n, col] of [['doorS', '#8b9087'], ['doorG', '#4e6f66']]) part(n, (w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 12); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 5; g.strokeRect(60, 70, w - 120, 300); g.strokeRect(60, 440, w - 120, 340); g.fillStyle = '#b9b5a5'; g.beginPath(); g.arc(w - 48, 440, 17, 0, 7); g.fill(); g.fillStyle = '#2a2824'; g.beginPath(); g.arc(w - 48, 490, 8, 0, 7); g.fill(); grime(w, h, 2.2); const q = g.createLinearGradient(0, h - 200, 0, h); q.addColorStop(0, 'rgba(90,46,20,0)'); q.addColorStop(1, 'rgba(84,42,18,.85)'); g.fillStyle = q; g.fillRect(0, h - 200, w, 200); });
    part('frp', (w, h) => { for (let x = 0; x < w; x++) { const k = .5 + .5 * Math.sin(x / 25 * 6.28); g.fillStyle = `rgb(${110 + 50 * k | 0},${124 + 50 * k | 0},${106 + 46 * k | 0})`; g.fillRect(x, 0, 1, h); } grime(w, h, 3); });
    ctx.mats.atlas('bld_parts', c, { rough: .58, fade: .7, streak: .8, porosity: .15, bump: .3 });
  }
}
export function decal(b, n, x, y, w, h, o = {}) { b.plane('bld_decal', x, y, o.z ?? .007, w, h, { uv: o.flip ? ((u) => [u[2], u[1], u[0], u[3]])(uvD(n)) : uvD(n), gi: false, wear: .5, ...o }); }

/* ---------- 벽 ---------- */
/* 개구부를 피해 격자로 쪼갠 벽. holes:{x0,x1,y0,y1,d(깊이),mat?} matAt(x,y)->[mat,color,wear] */
export function wall(b, W, y0, y1, holes, matAt, o = {}) {
  const X = [0, W], Y = [y0, y1]; for (const h of holes) { X.push(h.x0, h.x1); Y.push(h.y0, h.y1); } for (const v of o.ys || []) Y.push(v); for (const v of o.xs || []) X.push(v);
  const uq = (a, lo, hi) => [...new Set(a.map(v => Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000))].sort((p, q) => p - q); const xs = uq(X, 0, W), ys = uq(Y, y0, y1), G = new Map();
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1)) continue;
    const m = matAt(cx, cy), k = m.join('|'); let g = G.get(k); if (!g) G.set(k, g = { m, P: [], N: [], U: [], I: [] }); const n = g.P.length / 3, a = xs[i], c = xs[i + 1], d = ys[j], e = ys[j + 1];
    g.P.push(a, d, 0, c, d, 0, c, e, 0, a, e, 0); for (let q = 0; q < 4; q++) g.N.push(0, 0, 1); g.U.push(...(m[3] ? [d, a, d, c, e, c, e, a] : [a, d, c, d, c, e, a, e])); g.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  for (const g of G.values()) b.raw(g.m[0], g.P, g.N, g.U, g.I, { color: g.m[1], wear: g.m[2], seed: o.seed });
  for (const h of holes) if (h.d) { const m = h.mat || matAt((h.x0 + h.x1) / 2, Math.min(y1 - .01, h.y1 + .05)); box5(b, h.x0, h.x1, h.y0, h.y1, 0, -h.d, { wall: m, floor: h.sill || m, ceil: m }, { seed: o.seed }); }
}
/* 안쪽을 향한 상자(앞면 없음). M:{wall,floor,ceil,back}=[mat,color,wear] */
export function box5(b, x0, x1, y0, y1, zf, zb, M, o = {}) {
  const q = (m, ...p) => m && b.quad(m[0], ...p, { color: m[1], wear: m[2], ...o }), W = x1 - x0, D = zf - zb, H = y1 - y0; const q2 = (m, uv, ...p) => m && b.quad(m[0], ...p, { color: m[1], wear: m[2], uv, ...o });
  if (M.wall) { q2(M.wall, [0, y0, D, y1], [x0, y0, zf], [x0, y0, zb], [x0, y1, zb], [x0, y1, zf]); q2(M.wall, [0, y0, D, y1], [x1, y0, zb], [x1, y0, zf], [x1, y1, zf], [x1, y1, zb]); }
  q(M.ceil, [x0, y1, zb], [x1, y1, zb], [x1, y1, zf], [x0, y1, zf]); q(M.floor, [x0, y0, zf], [x1, y0, zf], [x1, y0, zb], [x0, y0, zb]);
  if (M.back) q2(M.back, [x0, y0, x1, y1], [x0, y0, zb], [x1, y0, zb], [x1, y1, zb], [x0, y1, zb]);
}
/* 사각 테두리(액자) 창틀 */
export function frame(b, m, x0, x1, y0, y1, z, t, dep, o = {}, tb = t) {
  const cx = (x0 + x1) / 2, w = x1 - x0, h = y1 - y0; b.box(m, cx, y1 - t / 2, z, w, t, dep, { ...o, skip: 'k' }); b.box(m, cx, y0 + tb / 2, z, w, tb, dep, { ...o, skip: 'kb' });
  b.box(m, x0 + t / 2, (y0 + y1 + tb - t) / 2, z, t, h - t - tb, dep, { ...o, skip: 'ktb' }); b.box(m, x1 - t / 2, (y0 + y1 + tb - t) / 2, z, t, h - t - tb, dep, { ...o, skip: 'ktb' });
}
/* 깨진 유리: 테두리에 남은 파편 */
export function shards(b, r, mat, x0, x1, y0, y1, z, o = {}) {
  const w = x1 - x0, h = y1 - y0, cx = x0 + w * r.range(.35, .65), cy = y0 + h * r.range(.4, .7), A = []; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) A.push(Math.atan2(y - cy, x - cx)); for (let i = 0; i < 15; i++) A.push((i + r() * .9) / 15 * 2 * PI - PI); A.sort((p, q) => p - q);
  const P = [], N = [], U = [], I = [], big = r.range(.55, .95); for (const a of A) { const c = Math.cos(a), s = Math.sin(a), k = Math.min(c > 0 ? (x1 - cx) / c : c < 0 ? (x0 - cx) / c : 1e9, s > 0 ? (y1 - cy) / s : s < 0 ? (y0 - cy) / s : 1e9), j = k * Math.min(.985, big * (r.chance(.35) ? r.range(.35, .7) : r.range(.85, 1.1))); for (const q of [k, j]) { const x = cx + c * q, y = cy + s * q; P.push(x, y, z); N.push(0, 0, 1); U.push(x, y); } }
  const n = A.length; for (let i = 0; i < n; i++) { const a = i * 2, c = ((i + 1) % n) * 2; I.push(a, c, c + 1, a, c + 1, a + 1); } b.raw(mat, P, N, U, I, { gi: false, ...o });
}

/* ---------- 창 ---------- */
export const FRAMES = [['alu', 0xffffff, .45], ['metal', 0x4a4038, .4], ['metal', 0xc9c7bc, .45], ['alu', 0x9a8d7c, .5], ['metal', 0x5b6c62, .55]];
/* w:{x0,x1,y0,y1,broken,open,grille}  c:{fr:[mat,color,wear], style, z(유리면), seed(방), lod, uw(한 짝문 폭)} */
export function windowUnit(b, r, w, c) {
  const [fm, fc, fw] = c.fr, fo = { color: fc, wear: fw, gi: false, seed: .3 }, { x0, x1, y0, y1 } = w, W = x1 - x0, H = y1 - y0, z = c.z ?? -.13, sd = () => (Math.floor(c.seed * 64) + r.range(.1, .9)) / 64;
  if (c.lod) { b.plane('window', (x0 + x1) / 2, (y0 + y1) / 2, z, W, H, { seed: sd(), wear: .75 }); frame(b, fm, x0, x1, y0, y1, z + .03, .05, .06, fo); const n = Math.max(2, Math.round(W / .9)); for (let i = 1; i < n; i++) b.box(fm, x0 + W * i / n, (y0 + y1) / 2, z + .03, .055, H, .05, { ...fo, skip: 'ktb' }); if (c.style === 1) b.box(fm, (x0 + x1) / 2, y1 - .42, z + .03, W, .05, .055, { ...fo, skip: 'klr' }); return; }
  frame(b, fm, x0, x1, y0, y1, z + .02, .045, .11, fo, .055);
  const n = Math.max(1, Math.round(W / (c.uw ?? 1.75))), uW = (W - .09) / n, tr = c.style === 1 ? .40 : 0, lo = c.style === 2 ? .38 : 0, bad = w.broken ? r.int(0, n - 1) : -1, bad2 = w.broken && r.chance(.45) ? r.int(0, n - 1) : -1, op = w.open ? r.int(0, n - 1) : -1;
  if (tr) b.box(fm, (x0 + x1) / 2, y1 - .045 - tr, z + .02, W - .09, .05, .1, { ...fo, skip: 'klr' }); if (lo) b.box(fm, (x0 + x1) / 2, y0 + .055 + lo, z + .02, W - .09, .05, .1, { ...fo, skip: 'klr' });
  for (let u = 0; u < n; u++) {
    const a = x0 + .045 + u * uW, e = a + uW, sy0 = y0 + .055 + (lo ? lo + .025 : 0), sy1 = y1 - .045 - (tr ? tr + .025 : 0), isBad = u === bad || u === bad2, isOpen = u === op;
    if (u) b.box(fm, a, (y0 + y1) / 2, z + .025, .07, H - .1, .115, { ...fo, skip: 'ktb' });
    if (tr) { b.plane('window', (a + e) / 2, y1 - .045 - tr / 2, z, uW, tr - .04, { seed: sd(), wear: .85, ry: r.range(-.01, .01) }); b.box(fm, (a + e) / 2, y1 - .045 - tr / 2, z + .02, .035, tr, .05, { ...fo, skip: 'ktb' }); }
    if (lo) b.plane(r.chance(.12) ? 'wood' : 'window', (a + e) / 2, y0 + .055 + lo / 2, z, uW, lo - .04, { seed: sd(), wear: .9 });
    const cov = isBad || isOpen ? 1 : r(); if (cov < .05) { b.box('wood', (a + e) / 2, (sy0 + sy1) / 2, z + .03, uW - .05, sy1 - sy0 - .03, .02, { rz: r.range(-.02, .02), wear: .7, color: 0xb8a68c }); if (r.chance(.6)) b.box('wood', (a + e) / 2, sy0 + (sy1 - sy0) * r.range(.3, .7), z + .055, uW + .06, .09, .025, { rz: r.range(-.06, .06), wear: .8, gi: false }); continue; }
    if (cov < .10) { b.plane('fabric', (a + e) / 2, (sy0 + sy1) / 2, z + .03, uW - .03, sy1 - sy0 - .02, { color: r.pick([0x9fb0b8, 0xb9bdb6, 0x5d7f9a]), wear: .7 }); for (const k of [.25, .5, .75]) b.box('plastic', (a + e) / 2, sy0 + (sy1 - sy0) * k, z + .034, uW - .02, .03, .004, { color: 0x6f6a58, gi: false, rz: r.range(-.03, .03) }); continue; }
    if (isBad || isOpen) box5(b, a, e, sy0, sy1, z - .07, z - 1.5, { wall: ['paintIn', 0xb6afa0, .8], floor: ['concrete', 0x8a8880, .8], ceil: ['ceilIn', 0xb0aca0, .8], back: ['paintIn', 0x8f8a7e, .8] }, { gi: false });
    if (isBad && r.chance(.5)) b.plane('fabric', a + uW * .3, (sy0 + sy1) / 2 + .1, z - .2, uW * .5, sy1 - sy0 - .15, { color: r.pick([0x8a7c62, 0x6c7a78, 0x9a8f86]), wear: .8, gi: false, ry: .2 });
    const k = uW > .85 ? 2 : 1, sw = uW / k + (k > 1 ? .02 : 0), bs = isBad ? r.int(0, k - 1) : -1;
    for (let s = 0; s < k; s++) {
      let sx = a + s * (uW - sw); if (isOpen && s === 0) sx += (uW - sw) * r.range(.35, .95); const zz = z + (s % 2 ? -.028 : .006); frame(b, fm, sx, sx + sw, sy0, sy1, zz + .014, .04, .026, fo, .055);
      const px0 = sx + .035, px1 = sx + sw - .035, py0 = sy0 + .05, py1 = sy1 - .035;
      if (s === bs) shards(b, r, 'window', px0, px1, py0, py1, zz, { seed: sd(), wear: .8 }); else b.plane('window', (px0 + px1) / 2, (py0 + py1) / 2, zz, px1 - px0, py1 - py0, { seed: sd(), wear: r.range(.55, 1), ry: r.range(-.012, .012), rx: r.range(-.01, .01) });
    }
  }
}
/* 방범창 (세로 철봉) */
export function grille(b, r, x0, x1, y0, y1, o = {}) {
  const mat = o.mat ?? r.pick(['steel', 'metal', 'rust']), co = { color: mat === 'metal' ? r.pick([0xd8d6cc, 0x3c5a4c, 0x2e2e2c]) : 0xffffff, wear: r.range(.5, .9), gi: false, seed: r() }, z = .085, n = Math.max(3, Math.round((x1 - x0) / .115)), a = x0 - .05, e = x1 + .05, lo = y0 - .06, hi = y1 + .05;
  for (const y of [lo + .04, (lo + hi) / 2, hi - .04]) b.box(mat, (a + e) / 2, y, z, e - a, .03, .012, co); for (const x of [a, e]) for (const y of [lo + .04, hi - .04]) b.box(mat, x, y, z / 2, .02, .03, z, co);
  for (let i = 0; i <= n; i++) { const x = a + (e - a) * i / n; if (r.chance(.03)) continue; const bend = r.chance(.05) ? r.range(-.06, .06) : 0; b.cyl(mat, [x, lo, z + .012], [x + bend, hi, z + .012 + Math.abs(bend)], .0075, .0075, 5, { ...co, caps: false }); }
}

/* ---------- 셔터 ---------- */
export const SHC = [0xb4b8b4, 0x8b9da6, 0x93a698, 0xbfb69c, 0x74878f, 0xa3a39c, 0x9c7f6e, 0x7d8d7c];
/* 찌그러진 슬랫 면 */
export function shutterCurtain(b, r, x0, x1, y0, y1, z, o = {}) {
  const w = x1 - x0, h = y1 - y0, nx = o.lod ? 4 : Math.max(6, Math.ceil(w / .2)), ny = o.lod ? 3 : Math.max(4, Math.ceil(h / .2)), D = [], sk = o.skew || 0, bow = r.range(-.012, .02); const nd = o.lod ? 0 : r.int(0, 3); for (let i = 0; i < nd; i++) D.push([x0 + w * r(), y0 + h * r.range(0, .6), r.range(.12, .5), r.range(.03, .11) * (r.chance(.85) ? -1 : 1)]);
  const f = (x, y) => { let q = bow * Math.sin(PI * (x - x0) / w); for (const [a, c, s, k] of D) q += k * Math.exp(-((x - a) ** 2 + ((y - c) * 1.6) ** 2) / (s * s)); return q * Math.min(1, (x - x0) / .12, (x1 - x) / .12); };
  const P = [], N = [], U = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + w * i / nx, yb = y0 + sk * ((x - x0) / w - .5), y = yb + (y1 - yb) * j / ny, e = .03; P.push(x, y, z + f(x, y)); const n = new THREE.Vector3(-(f(x + e, y) - f(x - e, y)) / (2 * e), -(f(x, y + e) - f(x, y - e)) / (2 * e), 1).normalize(); N.push(n.x, n.y, n.z); U.push(x, y); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); } b.raw('shutter', P, N, U, I, { color: o.color, wear: o.wear, seed: o.seed });
  const yb = y0; b.box('metal', (x0 + x1) / 2, yb + .035, z + .005, w - .02, .075, .05, { color: o.color, wear: Math.min(1, o.wear + .2), rz: Math.atan2(sk, w) }); if (!o.lod) { for (const k of [.32, .68]) b.box('steel', x0 + w * k, yb + .10 + sk * (k - .5), z + .035, .11, .035, .03, { wear: .8, gi: false }); if (r.chance(.6)) { b.box('steel', x0 + w * .5, yb + .05, z + .05, .05, .06, .022, { gi: false, wear: .6, color: 0xb59a50 }); } }
}
/* 셔터 점포 한 칸. 반환값: 방 깊이(m) */
export function shutterShop(b, r, s, c) {
  const { x0, x1, y1 } = s, w = x1 - x0, n = Math.max(1, Math.round(w / 3.1)), col = r.pick(SHC), wear = r.chance(.14) ? r.range(.52, .68) : r.range(.12, .42), z = -.10, half = s.type === 'halfshutter', bx = y1 - .34;
  const st = c.lod ? 0 : 1, up = r.int(0, n - 1);
  for (let i = 0; i < n; i++) {
    const a = x0 + w * i / n, e = x0 + w * (i + 1) / n, cl = r.chance(.15) ? r.pick(SHC) : col, o = { color: cl, wear: Math.min(1, wear + r.range(-.1, .12)), lod: c.lod, seed: r() }; let yb = .0, sk = 0; if (half && i === up) { yb = r.range(.55, 1.35); sk = r.range(-.16, .16); } else if (r.chance(.15)) { yb = r.range(.03, .09); sk = r.range(-.05, .05); }
    shutterCurtain(b, r, a + .05, e - .05, yb, bx + .02, z, { ...o, skew: sk });
    for (const [x, q] of [[a, i ? .07 : .06], ...(i === n - 1 ? [[e, .06]] : [])]) b.box('metal', Math.min(x1 - .03, Math.max(x0 + .03, x)), bx / 2, z + .03, q, bx, .09, { color: 0x9d9e98, wear: .75, skip: 'tb', gi: false });
  }
  b.box('metal', (x0 + x1) / 2, bx + .17, z + .07, w, .34, .30, { color: col, wear: Math.min(1, wear + .1), skip: 'k', rz: r.range(-.004, .004) }); if (st) { b.box('metal', (x0 + x1) / 2, bx + .012, z + .222, w, .02, .012, { color: col, wear: 1, gi: false }); decal(b, r.pick(['rust0', 'rust1']), x0 + w * r.range(.2, .8), bx - .55, r.range(.8, 1.6), 1.3, { z: z + .035 }); b.drip([x0, bx, z + .22], [x1, bx, z + .22], .5); }
  b.box('concrete', (x0 + x1) / 2, -.01, -.08, w, .05, .2, { wear: .8, gi: false });
  if (half) { junkRoom(b, r, x0, x1, 2.6, 3.2, 1); return 3.2; } return 0;
}
/* 폐점포 안쪽(들어갈 수 없는 얕은 방) */
export function junkRoom(b, r, x0, x1, h, D, k = 1) {
  const wc = r.pick([0xc2baa6, 0xaab4ae, 0xc9c4b8, 0xb59f88]); box5(b, x0, x1, 0, h, -.2, -D, { wall: ['paintIn', wc, .85], floor: ['floorIn', r.pick([0xffffff, 0xb9a98e, 0x9fb0a6]), .8], ceil: ['ceilIn', 0xffffff, .9], back: ['paintIn', wc, .9] });
  const w = x1 - x0, n = Math.round(w * 1.1 * k); for (let i = 0; i < n; i++) { const x = x0 + .4 + (w - .8) * r(), z = -r.range(.9, D - .35), t = r(); if (t < .3) { const s = r.range(.28, .55); b.box('paperIn', x, s * .35, z, s, s * .7, s * .8, { color: 0xa3835a, ry: r() * 3, wear: .8 }); if (r.chance(.4)) b.box('paperIn', x + .04, s * .7 + .13, z, s * .8, .26, s * .7, { color: 0x94744c, ry: r() * 3, wear: .8 }); } else if (t < .5) chair(b, r, x, z, r.chance(.5)); else if (t < .72) shelf(b, r, x, -D + .28); else if (t < .85) { b.box('wood', x, .73, z, 1.1, .035, .6, { ry: r.range(-.4, .4), wear: .8, color: 0xc8b8a0 }); for (const [a, c] of [[-.48, -.24], [.48, -.24], [-.48, .24], [.48, .24]]) b.cyl('steel', [x + a, 0, z + c], [x + a, .72, z + c], .014, .014, 5, { gi: false, wear: .7 }); } else b.box('wood', x, 1.0, -D + .15, .9, 2.0, .04, { rx: -.09, rz: r.range(-.05, .05), wear: .8 }); }
  for (let i = 0; i < w * 5 * k; i++) b.plane('paperIn', x0 + .1 + (w - .2) * r(), .008 + i * .0004, -r.range(.25, D - .1), .21, .297, { rx: -PI / 2, rz: r() * 6, color: r.pick([0xd8d3c2, 0xc6bda4, 0xb3ab98]), gi: false, wear: .6 });
  if (r.chance(.6)) b.box('ceilIn', x0 + w * r.range(.25, .75), h - .34, -D * .5, .6, .015, 1.2, { rx: .5, rz: .3, gi: false }); for (let i = 0; i < 2; i++) { const x = x0 + w * r(), z = -r.range(.6, D - .3); b.cable('cable', [x, h, z], [x + .15, h - r.range(.4, .9), z + .1], .05, .006, 5); }
}
export function chair(b, r, x, z, over) { b.push({ x, y: over ? .225 : 0, z, ry: r() * 6, rx: over ? 1.62 : 0 }); const c = r.pick([0x7a2e28, 0x2f4a66, 0x3a3a38, 0x9a8a68]); b.box('fabric', 0, .45, 0, .42, .06, .42, { color: c, wear: .7 }); b.box('fabric', 0, .78, -.2, .40, .34, .04, { color: c, wear: .7, rx: -.12 }); for (const [a, e] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) b.cyl('steel', [a, 0, e], [a * .95, e < 0 ? .92 : .44, e], .012, .012, 5, { gi: false, wear: .8, caps: false }); b.pop(); }
export function shelf(b, r, x, z) { const c = r.pick([0xb8b6aa, 0x8f9a94]); for (const y of [.12, .55, .98, 1.41]) { b.box('metal', x, y, z, 1.1, .025, .36, { color: c, wear: .85, rz: r.chance(.2) ? r.range(-.12, .12) : 0 }); for (let i = 0; i < 3; i++) if (r.chance(.45)) b.box(r.pick(['paperIn', 'plastic']), x + r.range(-.45, .45), y + .1, z, r.range(.1, .24), r.range(.12, .22), .18, { color: r.pick([0x9a7a50, 0x7d3a30, 0x3b5a78, 0xb7b29c]), gi: false, ry: r.range(-.5, .5) }); } for (const a of [-.54, .54]) b.box('metal', x + a, .85, z, .03, 1.7, .34, { color: c, wear: .9 }); }
/* 알루미늄 유리문 점포 */
export function glassShop(b, r, s, c) {
  const { x0, x1, y1 } = s, w = x1 - x0, z = -.10, [fm, fc, fw] = c.fr, fo = { color: fc, wear: fw * .8, gi: false, seed: .4 }, n = Math.max(2, Math.round(w / 1.05)), uw = w / n, door = r.int(0, n - 2), tr = 2.08;
  b.box(fm, (x0 + x1) / 2, y1 - .03, z, w, .06, .1, fo); b.box(fm, (x0 + x1) / 2, tr, z, w, .06, .09, fo); b.box(fm, (x0 + x1) / 2, .03, z, w, .08, .1, fo); const sd = r();
  for (let i = 0; i <= n; i++) b.box(fm, Math.min(x1 - .025, Math.max(x0 + .025, x0 + i * uw)), y1 / 2, z, .055, y1, .09, { ...fo, skip: 'tb' });
  const pane = (a, e, lo, hi, brk) => brk ? shards(b, r, 'glass', a, e, lo, hi, z, { wear: .9, seed: sd }) : b.plane('glass', (a + e) / 2, (lo + hi) / 2, z, e - a, hi - lo, { wear: r.range(.15, .65), seed: r(), ry: r.range(-.004, .004) });
  for (let i = 0; i < n; i++) {
    const a = x0 + i * uw, e = a + uw, d = i === door || i === door + 1; pane(a + .02, e - .02, tr + .02, y1 - .05, r.chance(.12));
    if (d) { frame(b, fm, a + .03, e - .03, .07, tr - .03, z + .012, .075, .04, fo, .13); if (i === door) { for (const q of [-1, 1]) { const x = e + q * .10; b.cyl('steel', [x, .75, z + .075], [x, 1.45, z + .075], .013, .013, 7, { gi: false, wear: .6 }); for (const y of [.8, 1.4]) b.cyl('steel', [x, y, z + .02], [x, y, z + .075], .009, .009, 5, { gi: false }); } if (r.chance(.6)) b.tube('cable', [[e - .1, 1.0, z + .06], [e - .1, 1.08, z + .1], [e + .1, 1.09, z + .1], [e + .1, 1.0, z + .06], [e, .9, z + .1], [e - .1, 1.0, z + .06]], .011, 5, { gi: false }); } pane(a + .1, e - .1, .2, tr - .1, r.chance(.12)); }
    else { b.box(fm, (a + e) / 2, .62, z, uw, .05, .07, fo); b.plane(r.chance(.3) ? 'wood' : fm, (a + e) / 2, .34, z, uw - .04, .54, { color: fc, wear: .8 }); pane(a + .02, e - .02, .65, tr - .02, r.chance(.2)); }
  }
  for (let i = 0; i < w * 1.5; i++) b.plane('paperIn', x0 + .2 + (w - .4) * r(), r.range(.9, 1.8), z - .012, .21, .3, { rz: r.range(-.12, .12), color: r.pick([0xd9d3bf, 0xc7b98f, 0xcfcabb]), gi: false, wear: .7, ry: r.chance(.5) ? PI : 0 });
  junkRoom(b, r, x0, x1, 2.7, 3.6, 1); return 3.6;
}
export function boardedShop(b, r, s) {
  const { x0, x1, y1 } = s, w = x1 - x0; const n = Math.round(w / 1.2); for (let i = 0; i < n; i++) { const a = x0 + w * i / n, gap = r.range(.004, .03), h = y1 - r.range(.02, .2); const ply = r.chance(.75); b.box(ply ? 'paperIn' : 'wood', a + w / n / 2, h / 2 + .01, -.09 + r.range(0, .015), w / n - gap, h, .015, { color: ply ? r.pick([0x9c8460, 0x8a7656, 0xa48f6c, 0x7f7463]) : 0xffffff, wear: r.range(.5, 1), rz: r.range(-.008, .008) }); if (ply) for (let k = 0; k < 2; k++) decal(b, r.pick(['stain0', 'stain1', 'mold', 'rust2']), a + w / n * r.range(.4, .6), r.pick([.8, h - 1]), w / n * .95, 1.6, { z: -.068 }); for (let k = 0; k < 6; k++) b.box('rust', a + (k % 2 ? .06 : w / n - .08), .2 + Math.floor(k / 2) * 1.0, -.07, .015, .015, .01, { gi: false }); }
  for (const y of [.75, 1.75]) b.box('wood', (x0 + x1) / 2, y, -.055, w - .1, .09, .035, { rz: r.range(-.01, .01), wear: .9, color: 0x9a8a70 }); if (r.chance(.8)) b.box('wood', x0 + w * .5, 1.3, -.03, Math.min(3.2, w * .8), .11, .03, { rz: r.range(.25, .5), wear: .9 });
  decal(b, 'glue', x0 + w * .3, 1.35, 1.4, 1.4, { z: -.06, color: 0x8f887a }); decal(b, 'stain0', x0 + w * .7, 1.5, 2, 2, { z: -.06 }); b.plane('concrete', (x0 + x1) / 2, y1 / 2, -.15, w, y1, { color: 0x222222 }); return 0;
}

/* ---------- 계단실 ---------- */
export function stairwell(b, r, st, c, h = 2.35) {
  const { x0, x1 } = st, w = x1 - x0, D = 4.4, base = r.pick([0xdfe4d8, 0xe6dcc4, 0xd0dadc]), low = r.pick([0x5f7a6b, 0x6d6a60, 0x7b5a48, 0x5a6d7c]), open = c.open;
  box5(b, x0, x1, 0, 1.15, -.18, -D, { wall: ['paintIn', low, .85], floor: ['floorIn', 0xe0dccf, .7] }); box5(b, x0, x1, 1.15, 3.2, -.18, -D, { wall: ['paintIn', base, .8], back: ['paintIn', base, .9] }); b.quad('paintIn', [x0, 3.9, -D], [x1, 3.9, -D], [x1, h, -.18], [x0, h, -.18], { color: base, wear: .9 });
  for (let i = 0; i < 12; i++) { const y = (i + 1) * .172, z = -1.0 - i * .28; b.box('concrete', (x0 + x1) / 2, y / 2, z - .14, w, y, .28, { skip: 'klrb', color: 0xffffff, wear: .5 }); b.box('steel', (x0 + x1) / 2, y - .008, z + .004, w - .04, .02, .035, { gi: false, wear: .7, color: 0xc9b070 }); }
  b.tube('steel', [[x1 - .07, .95, -.9], [x1 - .07, 2.9, -4.1]], .02, 6, { wear: .7, gi: false }); for (const t of [.04, .5, .96]) b.box('steel', x1 - .035, .95 + 1.95 * t, -.9 - 3.2 * t, .08, .025, .025, { wear: .8, gi: false });
  b.box('steel', x0 + .06, 1.42, -.55, .1, .58, .54, { wear: .8, skip: 'l' }); b.plane('bld_parts', x0 + .112, 1.42, -.55, .52, .56, { ry: PI / 2, uv: uvP('mail'), wear: .7, gi: false });
  if (!c.lod) for (let i = 0; i < 9; i++) b.plane('paperIn', x0 + .1 + (w - .2) * r(), .009 + i * .001, -r.range(.1, .95), .2, .27, { rx: -PI / 2, rz: r() * 6, color: r.pick([0xd8d3c2, 0xc89f6a, 0xb5b9bd]), gi: false });
  const [fm, fc, fw] = c.fr, fo = { color: fc, wear: fw, gi: false, seed: .7 }; frame(b, fm, x0, x1, 0, h, -.12, .05, .09, fo, .03); b.box('granite', (x0 + x1) / 2, .02, .02, w + .1, .07, .42, { wear: .6 });
  if (h > 2.2) b.box(fm, (x0 + x1) / 2, 2.02, -.12, w, .05, .07, fo), b.plane('glass', (x0 + x1) / 2, (2.02 + h) / 2, -.12, w - .1, h - 2.1, { wear: .9 });
  const leaf = (a, dir, ang) => { b.push({ x: a, z: -.12, ry: ang * dir }); const lw = w / 2 - .05, X = dir > 0 ? [0, lw] : [-lw, 0]; frame(b, fm, X[0], X[1], .04, 1.99, 0, .065, .035, fo, .12); b.plane('glass', (X[0] + X[1]) / 2, 1.05, 0, lw - .1, 1.8, { wear: .8 }); b.box('steel', dir > 0 ? lw - .1 : -lw + .1, 1.05, .04, .025, .5, .025, { gi: false }); b.pop(); };
  leaf(x0 + .05, 1, open ? r.range(1.2, 1.5) : 0); leaf(x1 - .05, -1, open ? (r.chance(.5) ? 0 : 1.3) : 0); return D + .1;
}

/* ---------- 설비 ---------- */
export function acUnit(b, r, x, y, z = .06, o = {}) {
  const w = .8, h = .55, d = .29, cz = z + d / 2, t = r.range(-.03, .03), wear = r.range(.5, .95); b.push({ x, y, z: 0, rz: t });
  b.box('bld_parts', 0, h / 2 + .03, cz, w, h, d, { uv: uvP('acSide'), wear, skip: 'fk' }); b.plane('bld_parts', 0, h / 2 + .03, cz + d / 2, w, h, { uv: uvP('acFront'), wear }); b.box('metal', 0, h + .035, cz, w + .015, .02, d + .02, { color: 0xb8b3a2, wear, gi: false });
  b.cyl('metal', [-.09, h / 2 + .03, cz + d / 2 - .005], [-.09, h / 2 + .03, cz + d / 2 + .02], .245, .235, 18, { color: 0xb3ae9d, wear, gi: false, caps: false });
  if (o.ground !== true) for (const q of [-.28, .28]) { b.box('rust', q, .012, (z + d + .05) / 2, .035, .035, z + d + .05, { gi: false }); b.box('rust', q, -.13, .02, .035, .32, .035, { gi: false }); b.cyl('rust', [q, -.27, .03], [q, 0, z + d - .02], .012, .012, 5, { gi: false }); }
  b.pop();
  const sx = x + w / 2 + .02, px = x + .52, top = o.top ?? y + 1.1; b.tube('rubber', [[sx - .03, y + .16, cz], [sx + .05, y + .15, cz], [px, y + .3, .05], [px, top - .12, .035], [px, top, .02], [px, top, -.05]], .026, 6, { color: r.pick([0xffffff, 0xf4efd8]), gi: false }); b.tube('plastic', [[sx - .03, y + .1, cz], [sx + .02, y - .05, .05], [sx, Math.max(.20, y - .5), .02], [sx + r.range(-.05, .05), Math.max(.17, y - 1.0), .025]], .011, 5, { gi: false, color: 0xb9b6a8 });
  if (!o.noDecal) decal(b, r.pick(['rust0', 'rust1', 'anchor']), x, y - .62, .9, 1.25, {}); b.drip([x - .35, y, z + d], [x + .35, y, z + d], .6);
}
/* 벽을 따라가는 배관. pts 는 [x,y] 목록, off=벽에서 거리 */
export function pipe(b, r, pts, rad, mat, color, o = {}) {
  const off = o.off ?? rad + .03, P = []; for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (i && i < pts.length - 1) { const a = pts[i - 1], c = pts[i + 1], k = Math.min(.09, rad * 2.2), u = norm(a, p), v = norm(c, p); P.push([p[0] + u[0] * k, p[1] + u[1] * k, off], [p[0] + (u[0] + v[0]) * k * .3, p[1] + (u[1] + v[1]) * k * .3, off], [p[0] + v[0] * k, p[1] + v[1] * k, off]); } else P.push([p[0], p[1], off]); }
  b.tube(mat, P, rad, rad > .035 ? 9 : 6, { color, wear: o.wear ?? .6, gi: false }); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.floor(L / 1.5); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, vert = Math.abs(c[1] - a[1]) > Math.abs(c[0] - a[0]); b.box('steel', x, y, off * .55, vert ? rad * 2.6 : .025, vert ? .025 : rad * 2.6, off * 1.1 + rad, { gi: false, wear: .8 }); } }
}
const norm = (a, p) => { const x = a[0] - p[0], y = a[1] - p[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
export function gasMeter(b, r, x, y) { b.box('bld_parts', x, y, .1, .24, .22, .15, { uv: uvP('gas'), wear: .7, gi: false }); b.cyl('metal', [x - .07, y + .11, .1], [x - .07, y + .24, .1], .014, .014, 6, { color: 0xb99a35, gi: false }); b.cyl('metal', [x + .07, y + .11, .1], [x + .07, y + .24, .1], .014, .014, 6, { color: 0xb99a35, gi: false }); }
export function cabinet(b, r, kind, x, y, w, h, d = .16) { b.box('metal', x, y, d / 2, w, h, d, { color: 0x9b9d94, wear: .8, skip: 'fk', gi: false }); b.plane('bld_parts', x, y, d + .001, w, h, { uv: uvP(kind), wear: r.range(.5, .9), gi: false }); b.box('metal', x, y + h / 2 + .01, d / 2 + .02, w + .05, .015, d + .05, { color: 0x8b8d85, wear: .8, gi: false }); decal(b, 'rust2', x, y - h / 2 - .45, .5, .9); }
/* 통신선 뭉치 */
export function cableRun(b, r, x0, x1, y, n = 5) { for (let i = 0; i < n; i++) { const pts = []; let yy = y + r.range(-.05, .05); const k = Math.ceil((x1 - x0) / .9), z = .03 + i * .008; for (let j = 0; j <= k; j++) { pts.push([x0 + (x1 - x0) * j / k, yy + (j % 2 ? -r.range(.02, .11) : 0), z]); } b.tube('cable', pts, r.range(.005, .013), 4, { gi: false }); } if (r.chance(.8)) { const cx = x0 + (x1 - x0) * r.range(.3, .7); for (let q = 0; q < 2; q++) { const pts = [], R = r.range(.14, .2); for (let j = 0; j <= 26; j++) { const a = j / 26 * 6.28 * 2; pts.push([cx + Math.cos(a) * R * r.range(.9, 1.08), y - R + Math.sin(a) * R * r.range(.9, 1.1), .06 + .02 * q]); } b.tube('cable', pts, .008, 4, { gi: false }); } } }
export function duct(b, r, x, y0, y1, w = .32) { const o = { wear: r.range(.3, .55), color: 0x9fa4a4 }; b.box('metal', x, y0, .3, w + .12, w + .1, .6, o); const n = Math.ceil((y1 - y0) / 1.2); for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, e = y0 + (y1 - y0) * (i + 1) / n; b.box('metal', x + r.range(-.008, .008), (a + e) / 2, w / 2 + .05, w, e - a - .01, w, o); b.box('metal', x, a + .01, w / 2 + .05, w + .05, .025, w + .05, { ...o, wear: .9, gi: false }); } b.box('metal', x, y1 + .18, w / 2 + .12, w * 1.35, .36, w * 1.5, { ...o, rx: .12 }); decal(b, 'soot', x, y0 - .1, 1.2, 1.2, { flip: true }); }
/* 천막 어닝 (찢어짐) */
export function awning(b, r, x0, x1, y, dep, drop) {
  const w = x1 - x0, n = Math.max(6, Math.round(w / .32)), ca = r.pick([0x7a2f2a, 0x2f5a48, 0x33506e, 0xb08a3a, 0x6b6257]), cb = 0xc4bfae, m = 5, sag = r.range(.03, .09), tilt = r.range(-.10, .10), torn = r.range(.04, .2), wear = r.range(.7, 1);
  for (const x of [x0, x1, ...(w > 3 ? [(x0 + x1) / 2] : [])]) { b.cyl('rust', [x, y - .02, .02], [x, y - drop + tilt * ((x - x0) / w - .5), dep], .014, .014, 6, { gi: false }); b.cyl('rust', [x, y - .75, .02], [x, y - drop + .01, dep * .92], .011, .011, 6, { gi: false }); }
  b.cyl('rust', [x0, y - drop - tilt / 2, dep], [x1, y - drop + tilt / 2, dep], .017, .017, 7, { gi: false });
  const pt = (i, j) => { const u = i / n, v = j / m; return [x0 + w * u, y - drop * v - sag * Math.sin(PI * v) * (1 + .6 * Math.sin(i * 1.9)) + tilt * (u - .5) * v, .03 + dep * v]; };
  for (let i = 0; i < n; i++) { const lim = r.chance(torn) ? r.int(1, m - 1) : m, hole = r.chance(.07) ? r.int(1, m - 1) : -1; const col = (Math.floor(i / 2) % 2) ? cb : ca; for (let j = 0; j < lim; j++) if (j !== hole) { const a = pt(i, j), c = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1); if (j === lim - 1 && lim < m) { d[1] -= r.range(.02, .2); e[1] -= r.range(.02, .15); d[0] -= r.range(0, .15); } b.quad('fabric', e, d, c, a, { color: col, wear, seed: .3 }); } if (lim === m) { const a = pt(i, m), c = pt(i + 1, m), L = r.chance(.2) ? r.range(.03, .08) : r.range(.17, .24), q = r.range(-.03, .03); b.quad('fabric', [a[0], a[1] - L, a[2] + q], [c[0], c[1] - L + r.range(-.02, .02), c[2] + q], c, a, { color: col, wear, seed: .3 }); } }
  b.drip([x0, y - drop - .2, dep], [x1, y - drop - .2, dep], 2); b.sound('awning', (x0 + x1) / 2, y - drop, dep);
}
