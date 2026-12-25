/* 모든 소리의 원재료를 파형 배열로 합성한다. DOM/AudioContext 의존 없음(워커에서 실행).
   make(이름, sr) → 변주 배열, 변주 = 채널(Float32Array) 배열. 루프용 파형은 이음매가 없도록 원형으로 쓴다. */
const TAU = Math.PI * 2;
let S = 1;
const seed = (n) => { S = (n * 2654435761) >>> 0 || 1; R(); R(); };
const R = () => { S ^= S << 13; S >>>= 0; S ^= S >>> 17; S ^= S << 5; S >>>= 0; return S / 4294967296; };
const rr = (a, b) => a + (b - a) * R();
const lr = (a, b) => a * Math.pow(b / a, R());
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 99991 + 1; };

/* ---------- 필터 ---------- */
function coef(type, f, q, sr) {
  const w = TAU * Math.min(f, sr * .47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al];
  return [b[0] / a0, b[1] / a0, b[2] / a0, -2 * c / a0, (1 - al) / a0];
}
/* loop=true 면 꼬리 부분으로 상태를 미리 데워 이음매를 없앤다 */
function filt(x, type, f, q, sr, loop) {
  const [b0, b1, b2, a1, a2] = coef(type, f, q, sr), N = x.length; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  if (loop) for (let i = Math.max(0, N - (sr >> 1)); i < N; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; }
  for (let i = 0; i < N; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
/* 중심 주파수가 움직이는 밴드패스(TPT SVF) */
function sweep(x, fq, q, sr, loop) {
  const y = new Float32Array(x.length), k = 1 / q; let a = 0, b = 0, g = 0, h = 0; const N = x.length;
  for (let j = loop ? -(sr >> 2) : 0; j < N; j++) { const i = j < 0 ? j + N : j; if ((i & 31) === 0 || !h) { g = Math.tan(Math.PI * Math.min(fq(i / sr), sr * .45) / sr); h = 1 / (1 + g * (g + k)); } const v3 = x[i] - b, v1 = h * a + g * h * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; y[i] = v1 * k; }
  return y;
}
const white = (N) => { const x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = R() * 2 - 1; return x; };
function add(out, x, g = 1, at = 0) { const N = out.length; for (let i = 0; i < x.length; i++) { const j = i + at; if (j < N) out[j] += x[i] * g; } return out; }
function rmsNorm(chs, r, pk = .95) { let e = 0, p = 0, n = 0; for (const x of chs) for (let i = 0; i < x.length; i++) { e += x[i] * x[i]; const a = Math.abs(x[i]); if (a > p) p = a; n++; } let g = r / Math.sqrt(e / n + 1e-20); if (p * g > pk) g = pk / p; for (const x of chs) for (let i = 0; i < x.length; i++) x[i] *= g; return chs; }
const pkNorm = (chs, pk = .9) => rmsNorm(chs, 1e9, pk);
function edges(x, sr, a = .001, b = .02) { const A = a * sr | 0, B = b * sr | 0, N = x.length; for (let i = 0; i < A; i++) x[i] *= i / A; for (let i = 0; i < B; i++) x[N - 1 - i] *= i / B; return x; }
/* 매끄러운 주기 난수 곡선(루프 이음매 없음) */
function drift(dur, pts) { const v = Array.from({ length: pts }, R); return (t) => { const u = ((t / dur) % 1) * pts, i = u | 0, f = u - i, s = f * f * (3 - 2 * f); return v[i % pts] * (1 - s) + v[(i + 1) % pts] * s; }; }

/* ---------- 발음체 ---------- */
/* 공명 모드 뱅크: modes=[주파수, 감쇠시간(s), 세기] */
function modal(exc, modes, sr, loop, out) {
  const N = exc.length;
  for (const [f, tau, g] of modes) {
    if (f > sr * .45) continue; const r = Math.exp(-1 / (tau * sr)), w = TAU * f / sr, a1 = 2 * r * Math.cos(w), a2 = -r * r, k = g * Math.sin(w); let y1 = 0, y2 = 0;
    if (loop) for (let i = Math.max(0, N - Math.ceil(tau * sr * 8)); i < N; i++) { const y = exc[i] * k + a1 * y1 + a2 * y2; y2 = y1; y1 = y; }
    for (let i = 0; i < N; i++) { const y = exc[i] * k + a1 * y1 + a2 * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}
/* 접촉 펄스: 길수록 둔탁 */
function hit(out, at, len, amp, grit = .5) { const N = out.length, n = Math.max(2, len | 0); for (let i = 0; i < n; i++) { const w = Math.sin(Math.PI * i / n); out[(at + i) % N] += amp * w * (1 - grit + grit * (R() * 2 - 1) * 1.6); } }
/* 잡음 입자: 빠른 어택, 지수 감쇠, 1차 하이패스로 밝기 조절 */
function spit(out, at, tau, amp, sr, bright = 1, loop = true) { const N = out.length, n = tau * sr * 6 | 0; let p = 0, l = 0; for (let i = 0; i < n; i++) { const j = at + i; if (!loop && j >= N) break; const w = R() * 2 - 1; l += (w - l) * (.15 + .8 * bright); const v = l - p * bright; p = l; out[j % N] += v * amp * Math.exp(-i / (tau * sr)) * Math.min(1, i / 6); } }
/* 기포: 감쇠는 van den Doel 모델, 떠오르며 음높이가 오른다 */
function bubble(out, at, f, amp, sr, rise = .15, loop = true, slow = 1) { const N = out.length, d = (.043 * f + .0014 * Math.pow(f, 1.5)) / slow, n = Math.min(sr * .25, 6 / d * sr) | 0; let ph = 0; const s = rise * d; for (let i = 0; i < n; i++) { const j = at + i; if (!loop && j >= N) break; const t = i / sr; ph += TAU * f * (1 + s * t) / sr; out[j % N] += Math.sin(ph) * amp * Math.exp(-d * t) * Math.min(1, i / 24); } }
const heavy = () => .12 + .3 * R() + 1.1 * Math.pow(R(), 7);
/* 빗방울이 공명체를 때리는 루프 */
function rainOn(sr, { dur, rate, modes, sets = 3, contact, grit = .5, tick = 0, bright = .8, tail = null }) {
  const N = dur * sr | 0, out = new Float32Array(N), gust = drift(dur, 7);
  for (let s = 0; s < sets; s++) {
    const exc = new Float32Array(N), n = rate * dur / sets;
    for (let k = 0; k < n; k++) { const at = R() * N | 0, a = heavy() * (.55 + .7 * gust(at / sr)); hit(exc, at, rr(...contact) * .001 * sr, a, grit); if (tick) spit(out, at, rr(.0008, .003), a * tick, sr, bright); }
    modal(exc, modes.map(([f, t, g]) => [f * rr(.9, 1.1), t * rr(.75, 1.25), g * rr(.3, 1.3)]), sr, true, out);
  }
  tail?.(out, N); return out;
}
const METAL = [[232, .045, .4], [418, .042, .65], [655, .038, .8], [1040, .032, .95], [1610, .026, 1], [2380, .02, .95], [3510, .014, .85], [5200, .009, .6]];
const ROOF = [[340, .035, .6], [720, .035, .9], [1180, .03, 1], [1890, .026, .9], [2870, .02, .8], [4150, .014, .6], [6100, .009, .4]];

/* 마찰 삐걱임: 스틱슬립 펄스열의 간격이 미끄러지며 금속 모드를 울린다 */
function creak(sr) {
  const T = rr(.55, 1.9), N = (T + .35) * sr | 0, exc = new Float32Array(N), base = lr(38, 120), k1 = rr(.6, 1.9), k2 = rr(.5, 1.7), sh = rr(.25, .75), stall = drift(T, 9); let t = .01;
  while (t < T) { const u = t / T, f = base * (u < sh ? 1 + (k1 - 1) * u / sh : k1 + (k2 - k1) * (u - sh) / (1 - sh)), env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), .7) * (.25 + .95 * stall(t)); if (stall(t) > .22) hit(exc, t * sr | 0, rr(.06, .3) * .001 * sr, env * rr(.6, 1.1), .35); t += 1 / f * rr(.93, 1.07) + (R() < .02 ? rr(.02, .06) : 0); }
  const b = lr(.75, 1.35), y = modal(exc, [[395, .03, .7], [742, .035, 1], [1105, .028, 1.1], [1730, .022, .9], [2520, .016, .8], [3680, .01, .5]].map(([f, d, g]) => [f * b * rr(.94, 1.06), d * rr(.7, 1.6), g * rr(.4, 1.3)]), sr, false, new Float32Array(N));
  return pkNorm([edges(filt(y, 'hp', 220, .7, sr), sr, .004, .05)]);
}
/* 셔터/간판 덜컹임 */
function rattle(sr, big) {
  const N = 1.5 * sr | 0, exc = new Float32Array(N), out = new Float32Array(N), n = big ? 3 + R() * 4 | 0 : 7 + R() * 10 | 0; let t = .01, a = 1;
  for (let i = 0; i < n && t < 1; i++) { hit(exc, t * sr | 0, rr(.08, .5) * .001 * sr, a * rr(.4, 1), .4); for (let k = 0; k < 5; k++) hit(exc, (t + rr(.002, .03)) * sr | 0, .08 * .001 * sr, a * rr(.05, .4), .6); spit(out, t * sr | 0, .004, a * .12, sr, .6, false); t += big ? rr(.09, .28) : rr(.035, .12); a *= rr(.7, 1.02); }
  modal(exc, [[92, .08, big ? .8 : .3], [164, .06, big ? .8 : .45], ...METAL.map(([f, d, g]) => [f, d * 1.7, g * .7])].map(([f, d, g]) => [f * rr(.92, 1.08), d, g * rr(.5, 1.3)]), sr, false, out);
  return pkNorm([edges(out, sr, .001, .1)]);
}
/* 천둥: 저역 잡음 띠마다 겹친 버스트 포락선을 곱한다 */
function thunder(sr) {
  const T = 12, N = T * sr, nb = 16 + R() * 8 | 0, bursts = Array.from({ length: nb }, (_, i) => ({ t: i < 3 ? rr(0, .5) : Math.pow(R(), 1.5) * 6.2, a: i < 3 ? rr(.6, 1) : rr(.2, .9), up: rr(.03, .22), dn: rr(.35, 1.8), p: rr(-.7, .7) })), L = new Float32Array(N), Rr = new Float32Array(N);
  const step = 64, M = Math.ceil(N / step) + 1;
  for (const [type, f, q, g, dec, wob] of [['lp', 75, .7, 5.5, 1.15, 5], ['bp', 135, .8, 3.2, .85, 9], ['bp', 290, .7, 1.5, .5, 17], ['bp', 720, .6, .5, .22, 31]]) for (const [ch, side] of [[L, -1], [Rr, 1]]) {
    const x = filt(filt(white(N), type, f, q, sr), 'lp', f * 2.5, .7, sr), e = new Float32Array(M), wb = drift(T, T * wob | 0);
    for (const b of bursts) for (let i = b.t * sr / step | 0; i < M; i++) { const u = i * step / sr - b.t; if (u < 0) continue; const v = b.a * (1 + side * b.p * .6) * Math.min(1, u / b.up) * Math.exp(-u / (b.dn * dec)); if (v < 1e-4 && u > 1) break; e[i] += v; }
    for (let i = 0; i < N; i++) { const j = i / step | 0, fr = i / step - j; ch[i] += x[i] * g * (e[j] * (1 - fr) + e[j + 1] * fr) * (.35 + 1.1 * wb(i / sr)) * Math.min(1, (T - i / sr) / 2.5); }
  }
  for (const c of [L, Rr]) edges(filt(c, 'hp', 26, .7, sr), sr, .02, .5);
  return pkNorm([L, Rr]);
}
/* ---------- 발소리 ---------- */
function foot(sr, kind) {
  const T = { puddle: .95, indoor: .75, asphalt: .55, paver: .55, dirt: .5 }[kind], N = T * sr | 0, o = new Float32Array(N), toe = rr(.085, .13), at = (t) => t * sr | 0;
  const thud = (t, f, a, tau) => { let ph = 0; const n = tau * 6 * sr | 0, s = at(t); for (let i = 0; i < n && s + i < N; i++) { const u = i / sr; ph += TAU * f * (1 + .7 * Math.exp(-u / .012)) / sr; o[s + i] += Math.sin(ph) * a * Math.exp(-u / tau) * Math.min(1, i / 40); } };
  const wash = (t, f0, f1, q, a, up, dn) => { const n = Math.min(N - at(t), (up + dn * 5) * sr | 0), y = sweep(white(n), (u) => f0 * Math.pow(f1 / f0, Math.min(1, u / (up + dn * 2))), q, sr); for (let i = 0; i < n; i++) { const u = i / sr; y[i] *= a * (u < up ? u / up : Math.exp(-(u - up) / dn)); } add(o, y, 1, at(t)); };
  const drops = (t, span, n, f0, f1, a) => { for (let i = 0; i < n; i++) { const u = Math.pow(R(), 1.6) * span; bubble(o, at(t + u), lr(f0, f1), a * rr(.2, 1) * (1 - u / span * .7), sr, .2, false); if (R() < .6) spit(o, at(t + u), rr(.001, .004), a * rr(.2, .9), sr, .9, false); } };
  if (kind === 'asphalt') { thud(0, rr(72, 92), .4, .026); wash(0, 900, 2600, .7, .75, .004, .022); wash(.012, 3800, 2400, .6, .5, .006, .035); thud(toe, rr(95, 120), .22, .02); wash(toe, 1700, 4600, .7, .62, .012, .04); wash(toe + .07, 5200, 3000, .8, .16, .03, .05); drops(.03, .28, 16, 1100, 4200, .16); }
  else if (kind === 'paver') {
    thud(0, rr(105, 135), .3, .02); spit(o, 0, .003, .8, sr, .5, false); wash(0, 1500, 2300, .8, .55, .002, .016); wash(.01, 3600, 2600, .6, .3, .005, .03); spit(o, at(toe), .003, .3, sr, .4, false); wash(toe, 1900, 3800, .8, .42, .008, .03); drops(.03, .2, 9, 1300, 4400, .13);
    if (R() < .4) { const e = new Float32Array(N); hit(e, at(toe * .6), .0009 * sr, .36, .3); hit(e, at(toe * .6 + rr(.05, .09)), .0009 * sr, .16, .3); modal(e, [[310, .014, 1], [560, .012, .9], [1240, .008, .6]], sr, false, o); wash(toe, 700, 1500, 1.4, .5, .02, .05); }   // 들뜬 블록
  } else if (kind === 'puddle') { thud(0, rr(62, 80), .5, .035); wash(0, 500, 1500, .6, 1, .006, .05); wash(.008, 1600, 4800, .5, 1, .02, .1); wash(toe, 800, 3600, .6, .7, .03, .12); wash(.16, 4500, 2600, .7, .3, .05, .16); drops(.02, .75, 90, 420, 3600, .34); }
  else if (kind === 'indoor') {
    thud(0, rr(82, 104), .34, .03); wash(0, 700, 420, .7, .55, .003, .02); wash(toe, 1300, 2600, .7, .24, .02, .05); for (let i = 0; i < 46; i++) spit(o, at(.004 + Math.pow(R(), 1.3) * .3), rr(.0006, .0022), rr(.04, .34), sr, rr(.4, 1), false);
    const e = new Float32Array(N), n = R() < .6 ? 3 + R() * 8 | 0 : 0; for (let i = 0; i < n; i++) hit(e, at(rr(.01, .3)), rr(.05, .15) * .001 * sr, rr(.1, .7), .2); if (n) modal(e, [1, 1.31, 1.72, 2.2].map((k) => [2650 * k * rr(.85, 1.2), rr(.008, .04), rr(.2, .7)]), sr, false, o);
  } else { thud(0, rr(65, 82), .4, .034); wash(0, 420, 900, .7, .9, .008, .04); wash(toe, 700, 1900, 1.1, .5, .03, .06); drops(.05, .25, 10, 350, 1500, .2); }
  const y = filt(o, 'hp', 45, .7, sr); return pkNorm([edges(y, sr, .0005, .06)]);
}
/* ---------- 임펄스 응답 ---------- */
function ir(sr, { T, gap, taps, tapDecay, lp0, lp1, tailAmp, onset, len }) {
  const N = len * sr | 0;
  return pkNorm([-1, 1].map((side) => {
    const o = new Float32Array(N); let l = 0, l2 = 0;
    for (let i = 0; i < N; i++) { const t = i / sr, fc = lp1 + (lp0 - lp1) * Math.exp(-t / (T * .25)), a = 1 - Math.exp(-TAU * fc / sr); l += ((R() * 2 - 1) - l) * a; l2 += (l - l2) * a; o[i] = l2 * tailAmp * Math.pow(10, -3 * t / T) * Math.min(1, t / onset); }
    for (let k = 1; k <= taps; k++) { const t = gap * k * rr(.96, 1.05) + (k % 2 ? side : -side) * gap * .12, g = Math.pow(tapDecay, k - 1) * ((k % 2) === (side > 0 ? 1 : 0) ? 1 : .55), n = (.0012 + .0007 * k) * sr | 0; for (let i = 0; i < n * 4; i++) { const j = (t * sr | 0) + i; if (j < N) o[j] += (R() * 2 - 1) * g * Math.exp(-i / n) * .5; } }
    return edges(filt(filt(o, 'lp', lp0, .6, sr), 'hp', 60, .7, sr), sr, 0, .05);
  }));
}
/* 전기 험: 주파수를 0.25Hz 배수로 두면 4초 루프가 정확히 맞는다 */
function hum(sr, parts, fn) { const N = 4 * sr, o = new Float32Array(N); for (const [f, a] of parts) { const p = R() * TAU; for (let i = 0; i < N; i++) o[i] += a * Math.sin(TAU * f * i / sr + p); } fn?.(o, N); return o; }
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const MAKE = {
  /* 넓은 소나기: 먼 층(낮은 쏴아)과 가까운 층(밝은 쉬이), 좌우 비상관 */
  far: (sr) => { const N = 7.3 * sr | 0, m = white(N), g = drift(7.3, 9), c = many(2, () => { const x = white(N); for (let i = 0; i < N; i++) x[i] = (x[i] + m[i] * .35) * (.85 + .3 * g(i / sr)); filt(x, 'hp', 260, .6, sr, true); filt(x, 'lp', 1300, .5, sr, true); return filt(x, 'lp', 4600, .5, sr, true); }); return [rmsNorm(c, .1)]; },
  near: (sr) => { const N = 9.1 * sr | 0, c = many(2, () => { const x = white(N); for (let i = 0; i < N; i++) x[i] *= .22; for (let k = 0; k < 9.1 * 1700; k++) spit(x, R() * N | 0, rr(.0005, .0022), heavy() * .9, sr, rr(.3, 1)); filt(x, 'hp', 1100, .6, sr, true); return filt(x, 'lp', 6200, .5, sr, true); }); return [rmsNorm(c, .1)]; },
  /* 발밑 낱방울: 방울마다 좌우 위치(음량·시간차)를 굽는다 */
  drops: (sr) => { const T = 11.7, N = T * sr | 0, L = new Float32Array(N), Q = new Float32Array(N); for (let k = 0; k < T * 95; k++) { const t = R() * N | 0, p = rr(-1, 1), a = heavy() * lr(.25, 1), d = (p * .0006 * sr) | 0, s = S, tau = rr(.001, .0045), br = rr(.1, .6), f = lr(700, 4200), bub = R() < .4; for (const [o, g, dt] of [[L, Math.sqrt((1 - p) / 2), Math.max(0, d)], [Q, Math.sqrt((1 + p) / 2), Math.max(0, -d)]]) { S = s; spit(o, t + dt, tau, a * g, sr, br); if (bub) bubble(o, t + dt + (.004 * sr | 0), f, a * g * .55, sr, .15); } }
    for (let k = 0; k < T * 1.6; k++) { const e = new Float32Array(sr * .06 | 0); hit(e, 0, .0016 * sr, 1, .3); const y = modal(e, [[rr(260, 420), .009, 1], [rr(700, 1100), .006, .6]], sr, false, new Float32Array(e.length)), at = R() * N | 0, g = rr(.05, .2), p = R(); for (let i = 0; i < y.length; i++) { L[(at + i) % N] += y[i] * g * (1 - p * .6); Q[(at + i) % N] += y[i] * g * (.4 + p * .6); } } // 우비 두건·카메라 몸체
    return [rmsNorm([L, Q].map((c) => filt(c, 'lp', 7000, .5, sr, true)), .06)]; },
  shutter: (sr) => many(2, () => rmsNorm([rainOn(sr, { dur: 5.3, rate: 62, modes: METAL, contact: [.04, .26], tick: .12 })], .09)),
  metalRoof: (sr) => many(2, () => rmsNorm([rainOn(sr, { dur: 5.9, rate: 120, modes: ROOF, contact: [.03, .16], tick: .25, bright: 1 })], .1)),
  carRoof: (sr) => many(2, () => rmsNorm([rainOn(sr, { dur: 6.1, rate: 48, modes: [[118, .032, .7], [182, .036, 1.1], [276, .032, 1.2], [425, .025, 1.1], [660, .016, .8], [1120, .009, .55]], contact: [.35, 1.5], grit: .3, tick: .09, bright: .5 })], .1)),
  awning: (sr) => many(2, () => rmsNorm([filt(rainOn(sr, { dur: 5.7, rate: 85, modes: [[118, .015, .55], [205, .014, 1], [330, .011, 1.1], [560, .008, 1], [890, .005, .7]], contact: [.4, 1.7], grit: .65, tick: .26, bright: .25 }), 'lp', 2400, .6, sr, true)], .1)),
  cloth: (sr) => { const T = 7.9, N = T * sr | 0, o = rainOn(sr, { dur: T, rate: 40, modes: [[150, .009, 1], [290, .008, 1]], contact: [1.5, 4], grit: .7, tick: .05, bright: .1 }), w = filt(filt(white(N), 'bp', 420, .5, sr, true), 'lp', 1500, .6, sr, true), fl = drift(T, 58), sl = drift(T, 9); for (let i = 0; i < N; i++) { const t = i / sr, a = fl(t); o[i] = o[i] * .5 + w[i] * a * a * a * sl(t) * 1.6; } return [rmsNorm([o], .08)]; },
  glass: (sr) => many(2, () => rmsNorm([rainOn(sr, { dur: 6.7, rate: 42, modes: [[610, .008, .5], [1480, .009, .9], [2350, .008, 1], [3720, .006, .9], [5900, .004, .6]], contact: [.03, .09], grit: .3, tick: .4, bright: .9, tail: (o, N) => { for (let k = 0; k < 60; k++) bubble(o, R() * N | 0, lr(1400, 3800), .06, sr, .1); } })], .07)),
  puddle: (sr) => many(2, () => { const T = 6.3, N = T * sr | 0, o = new Float32Array(N); for (let k = 0; k < T * 34; k++) { const at = R() * N | 0, a = heavy(), f = lr(520, 3400); spit(o, at, rr(.001, .003), a * .35, sr, .8); bubble(o, at + rr(.004, .018) * sr | 0, f, a * Math.pow(900 / f, .3), sr, rr(.12, .42), true, 1.35); } return rmsNorm([o], .07); }),
  /* 처마 낙숫물: 줄기 몇 개가 제각기 규칙적으로, 조금씩 흔들리며 떨어진다 */
  drip: (sr) => many(3, () => { const T = 12.3, N = T * sr | 0, o = new Float32Array(N), e = new Float32Array(N), n = 3 + R() * 2 | 0; for (let s = 0; s < n; s++) { const c = Math.round(T / rr(.42, 1.35)), p = T / c, f = lr(620, 1900), a = rr(.45, 1), wet = R(); for (let k = 0; k < c; k++) { const at = ((k + .13 * (R() - .5) + s * .37) * p * sr + N | 0) % N, v = a * rr(.65, 1.1); hit(e, at, rr(.06, .3) * .001 * sr, v, .4); spit(o, at, rr(.002, .005), v * .5, sr, .7); if (R() < .35 + .6 * wet) bubble(o, at + rr(.006, .012) * sr | 0, f * rr(.86, 1.18), v * .8, sr, .3, true, 1.6); for (let q = 0; q < 4; q++) spit(o, at + rr(.01, .07) * sr | 0, .0012, v * rr(.04, .16), sr, 1); } } modal(e, [[410, .007, .8], [980, .005, .7], [2100, .003, .5]], sr, true, o); return pkNorm([o], .9); }),
  /* 배수구: 굵은 기포 떼 + 움직이는 공명 + 텅 빈 관 울림 */
  gutter: (sr) => many(2, () => { const T = 8.3, N = T * sr | 0, o = new Float32Array(N), fl = drift(T, 26), gl = drift(T, 17); for (let k = 0; k < T * 230; k++) { const at = R() * N | 0, f = lr(170, 2100); bubble(o, at, f, heavy() * Math.pow(420 / f, .12) * 1.2 * (.2 + 1.3 * fl(at / sr)), sr, rr(.05, .3), true, 1.5); }
    const w = white(N), a = sweep(w, (t) => 330 + 520 * gl(t), 2.2, sr, true), b = sweep(w, (t) => 1100 + 1500 * fl(t), 1.6, sr, true);
    for (let i = 0; i < N; i++) o[i] += a[i] * (.5 + .9 * fl(i / sr)) * .9 + b[i] * .75; modal(o.slice(), [[146, .02, .006], [227, .016, .008], [410, .012, .008]], sr, true, o); return rmsNorm([o], .1); }),
  wind: (sr) => { const T = 10.7, N = T * sr | 0, g = drift(T, 14); return [rmsNorm(many(2, () => { const x = filt(filt(white(N), 'lp', 170, .6, sr, true), 'hp', 45, .7, sr, true), y = filt(white(N), 'bp', 460, .5, sr, true); for (let i = 0; i < N; i++) x[i] = (x[i] + y[i] * .16) * (.5 + g(i / sr)); return x; }), .1)]; },
  /* 숲비: 잎에 부딪히는 잔 알갱이와 가지에서 모여 떨어지는 굵은 방울 */
  leaves: (sr) => { const T = 9.7, N = T * sr | 0, g = drift(T, 8), c = many(2, () => { const x = white(N); for (let i = 0; i < N; i++) x[i] *= .10; for (let k = 0; k < T * 900; k++) { const at = R() * N | 0; spit(x, at, rr(.0012, .005), heavy() * (.5 + g(at / sr)), sr, rr(.15, .6)); } for (let k = 0; k < T * 26; k++) { const at = R() * N | 0, a = rr(.4, 1.3); hit(x, at, rr(.6, 2) * .001 * sr, a, .7); spit(x, at, rr(.004, .010), a * .8, sr, .25); } filt(x, 'hp', 240, .6, sr, true); return filt(x, 'lp', 4200, .5, sr, true); }); return [rmsNorm(c, .1)]; },
  /* 갈대·억새: 바람 결에 따라 밝기와 세기가 함께 움직이는 마른 스침 */
  reeds: (sr) => { const T = 12.1, N = T * sr | 0, g = drift(T, 9); return [rmsNorm(many(2, () => { const f = drift(T, 90), x = sweep(white(N), (t) => 1700 + 2600 * g(t), .55, sr, true); for (let i = 0; i < N; i++) { const t = i / sr, a = g(t); x[i] *= (.12 + a * a) * (.55 + .9 * f(t)); } for (let k = 0; k < T * 60; k++) { const at = R() * N | 0; spit(x, at, rr(.001, .004), rr(.1, .5) * g(at / sr), sr, .8); } return filt(x, 'lp', 6500, .5, sr, true); }), .1)]; },
  /* 흐르는 물: 낮은 웅웅거림 위에 기포 떼 */
  river: (sr) => { const T = 10.3, N = T * sr | 0; return [rmsNorm(many(2, () => { const fl = drift(T, 40), gl = drift(T, 23), w = white(N), o = filt(filt(w.slice(), 'lp', 700, .5, sr, true), 'hp', 90, .6, sr, true), b = sweep(w, (t) => 900 + 1400 * gl(t), 1.1, sr, true); for (let i = 0; i < N; i++) o[i] = o[i] * .8 + b[i] * .30 * (.4 + fl(i / sr)); for (let k = 0; k < T * 260; k++) { const at = R() * N | 0, f = lr(260, 1900); bubble(o, at, f, heavy() * .55 * (.2 + fl(at / sr)), sr, rr(.05, .3), true, 1.4); } return o; }), .1)]; },
  hiss: (sr) => [rmsNorm([white(6.1 * sr | 0)], .25)],
  creak: (sr) => many(8, () => creak(sr)), rattle: (sr) => many(5, () => rattle(sr, false)), bang: (sr) => many(4, () => rattle(sr, true)),
  humLamp: (sr) => [rmsNorm([hum(sr, [[60, .15], ...many(16, (k) => [120 * (k + 1), rr(.4, 1) / Math.pow(k + 1, 1.05)])], (o, N) => { const w = filt(white(N), 'bp', 2600, .6, sr, true); for (let i = 0; i < N; i++) o[i] += w[i] * Math.pow(Math.abs(Math.sin(TAU * 60 * i / sr)), 10) * .9; })], .1)],
  humSign: (sr) => [rmsNorm([hum(sr, [[60, .3], [180, .3], ...many(30, (k) => [120 * (k + 1), rr(.3, 1) / Math.pow(k + 1, .75)])], (o, N) => { const w = filt(white(N), 'hp', 2800, .7, sr, true), d = drift(4, 90); for (let i = 0; i < N; i++) { const v = d(i / sr); o[i] += w[i] * Math.pow(Math.abs(Math.sin(TAU * 60 * i / sr)), 14) * 3 * v * v; } })], .1)],
  vending: (sr) => [rmsNorm([hum(sr, [[29.25, .25], [58.5, 1], [117, .75], [120, .5], [175.5, .4], [234, .32], [292.5, .16], [351, .18], [468, .08]], (o, N) => { const w = filt(white(N), 'bp', 520, .5, sr, true); for (let i = 0; i < N; i++) { const p = i / sr; o[i] += w[i] * (.9 + .5 * Math.sin(TAU * 58.5 * p)); } const e = new Float32Array(N); for (let k = 0; k < 117; k++) if (R() < .7) hit(e, (k / 29.25 * sr + 20) | 0, .0006 * sr, rr(.2, 1), .3); modal(e, [[840, .008, .5], [1520, .006, .4]], sr, true, o); })], .1)],
  zap: (sr) => many(6, () => { const T = rr(.07, .32), N = T * sr | 0, o = new Float32Array(N); for (let t = 0; t < T; t += 1 / 120) if (R() < .75) for (let q = 0; q < 3; q++) spit(o, (t + rr(0, .003)) * sr | 0, rr(.0004, .003), rr(.2, 1) * (1 - t / T * .6), sr, .5, false); filt(o, 'hp', 900, .7, sr); return pkNorm([edges(o, sr, .0003, .01)]); }),
  thunder: (sr) => many(3, () => thunder(sr)),
  ...Object.fromEntries(['asphalt', 'paver', 'puddle', 'indoor', 'dirt'].map((k) => ['step_' + k, (sr) => many(6, () => foot(sr, k))])),
  rustle: (sr) => many(5, () => { const T = rr(.24, .4), N = T * sr | 0, f = rr(1200, 2000), y = sweep(white(N), (t) => f * (1 + .9 * Math.sin(Math.PI * t / T)), .9, sr), d = drift(T, 14); for (let i = 0; i < N; i++) { const u = i / N; y[i] *= Math.sin(Math.PI * u) ** 1.5 * (.3 + d(i / sr)); } return pkNorm([y]); }),
  irStreet: (sr) => [ir(sr, { T: 2.1, len: 2.3, gap: .0365, taps: 9, tapDecay: .66, lp0: 5200, lp1: 900, tailAmp: .42, onset: .07 })],
  irAlley: (sr) => [ir(sr, { T: .95, len: 1.1, gap: .0077, taps: 22, tapDecay: .85, lp0: 2700, lp1: 550, tailAmp: .4, onset: .02 })],
  irIndoor: (sr) => [ir(sr, { T: .72, len: .85, gap: .0113, taps: 10, tapDecay: .74, lp0: 4300, lp1: 1200, tailAmp: .7, onset: .012 })],
};
export const NAMES = ['irStreet', 'irAlley', 'irIndoor', 'far', 'near', 'drops', ...Object.keys(MAKE).filter((k) => k.startsWith('step_')), 'rustle', 'wind', 'hiss', 'leaves', 'reeds', 'river', 'gutter', 'shutter', 'puddle', 'drip', 'carRoof', 'metalRoof', 'awning', 'glass', 'cloth', 'humLamp', 'humSign', 'vending', 'zap', 'creak', 'rattle', 'bang', 'thunder'];
/* 젖은 표면의 '공기감': 미분 성분을 섞어 고역을 세우고 원래 음량으로 되돌린다 */
const AIR = { shutter: 9, metalRoof: 9, glass: 6, gutter: 10, drip: 7, puddle: 4, awning: 3, cloth: 3, carRoof: 2, creak: 3, rattle: 6, bang: 4 };
function air(chs, k) { let e = 0, n = 0; for (const x of chs) { let p = x[x.length - 1]; for (let i = 0; i < x.length; i++) { const v = x[i]; e += v * v; n++; x[i] = v + k * (v - p); p = v; } } return rmsNorm(chs, Math.sqrt(e / n)); }
/* 드물게 튀는 큰 방울이 리미터를 치지 않게 파고율을 눌러 준다 */
const TAME = new Set(['drops', 'near', 'shutter', 'metalRoof', 'carRoof', 'awning', 'cloth', 'glass', 'puddle', 'gutter']);
function tame(chs, k = 6.5) { let e = 0, n = 0; for (const x of chs) for (let i = 0; i < x.length; i++) { e += x[i] * x[i]; n++; } const r = Math.sqrt(e / n), c = r * k; for (const x of chs) for (let i = 0; i < x.length; i++) x[i] = c * Math.tanh(x[i] / c); return rmsNorm(chs, r); }
export function make(name, sr) { seed(hash(name)); const v = MAKE[name](sr); if (AIR[name]) for (const c of v) air(c, AIR[name]); if (TAME.has(name)) for (const c of v) tame(c); return v; }
