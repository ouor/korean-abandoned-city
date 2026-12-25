import { facade } from '../core/facade.js';
import { NAMES, make } from './synth.js';
import { inTown } from '../region/region.js';
/* 절차 합성 음향. 파형은 워커가 만들고(synth.js), 여기서는 배치·감쇠·차폐·잔향만 맡는다.
   신호 흐름: 빗소리 층 ─ 지붕 저역통과 ─┐
             점음원(HRTF 12) ─ 차폐 LP ──┼─ 합 ─ 페이드 ─ 음소거 ─ 컴프 ─ 리미터 ─ 소프트클립
             삐걱임·발소리·천둥 ─────────┘      └ 잔향 3종(거리/골목/실내) 전송 */
const SLOTS = 16, ACTIVE = 12, SCAN = 34;
/* gain, ref(기준 거리), roll(감쇠), max(같은 종류 동시 수), wind(돌풍에 따른 세기 변화) */
const TYPES = {
  shutter: { g: 1.3, ref: 1.7, roll: 1.35, max: 4 }, metalRoof: { g: 1.25, ref: 1.8, roll: 1.3, max: 3 }, carRoof: { g: 0.9, ref: 1.7, roll: 1.3, max: 3 },
  awning: { g: 1.1, ref: 1.6, roll: 1.35, max: 3 }, cloth: { g: 1.1, ref: 1.6, roll: 1.3, max: 2, wind: .8 }, glass: { g: 1.5, ref: 1.4, roll: 1.5, max: 2 },
  puddle: { g: 1.5, ref: 1.3, roll: 1.5, max: 3 }, drip: { g: 1.0, ref: 1.4, roll: 1.4, max: 4, dry: 1 }, gutter: { g: 0.75, ref: 1.7, roll: 1.35, max: 2 },
};
const ALIAS = { tarp: 'awning', roof: 'metalRoof', car: 'carRoof', drain: 'gutter', banner: 'cloth', window: 'glass', eave: 'drip' };
const HUMS = { streetlamp: ['humLamp', .24, 1.8], karaoke: ['humSign', .42, 1.5], exit: ['humLamp', .1, 1], vending: ['vending', .75, 1.3] };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const pick = (a) => a[Math.random() * a.length | 0];

export class AudioWorld {
  constructor(ctx, ac) {
    this.world = ctx; this.live = !ac;
    this.ac = ac = ac || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    if (this.live) { ac.resume?.(); document.addEventListener('visibilitychange', this._vis = () => document.hidden ? ac.suspend() : ac.resume()); }
    this.buf = {}; this.muted = false; this.pos = [0, 1.6, 0]; this.env = { indoor: 0, alley: 0, lane: 0, cover: 0, street: 1 };
    this.wind = .4; this.tCtl = 0; this.tScan = 0; this.nextCreak = 2.5; this.nextRattle = 4; this.liPrev = [1, 1, 1, 1]; this.zapAt = [0, 0, 0, 0]; this.occ = 0; this.rain = .8;
    this._graph(); this._places();
    this.ready = this._load();
  }
  /* ---------- 노드 구성 ---------- */
  _gain(v, ...to) { const g = this.ac.createGain(); g.gain.value = v; for (const n of to) g.connect(n); return g; }
  _bq(type, f, q, ...to) { const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; for (const n of to) b.connect(n); return b; }
  _pan(ref, roll, ...to) { const p = this.ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 200; for (const n of to) p.connect(n); return p; }
  _place(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
  _comp(th, knee, ratio, at, rel, to) { const c = this.ac.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = at; c.release.value = rel; c.connect(to); return c; }
  _graph() {
    const ac = this.ac, clip = ac.createWaveShaper(), n = 4097, cv = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .25 * Math.tanh((a - .7) / .25)); } clip.curve = cv; clip.connect(ac.destination);
    const lim = this._comp(-7, 3, 20, .002, .12, clip), trim = this._gain(.66, lim), comp = this._comp(-18, 14, 2.4, .012, .28, trim);
    this.mute = this._gain(1, comp); this.master = this._gain(0, this.mute); this.mix = this._bq('highpass', 28, .7, this.master);
    // 잔향: 보내는 쪽을 섞어서 꼬리가 자연스럽게 남는다
    const wet = this._gain(1, this.mix); this.conv = ['irStreet', 'irAlley', 'irIndoor'].map((name) => { const c = ac.createConvolver(); c.connect(wet); return { name, c, send: this._gain(0, c) }; }); this.rev = this._gain(1, ...this.conv.map((c) => c.send));
    // 빗소리 층 (넓은 경로 + 골목용 모노 경로)
    this.roof = this._bq('lowpass', 18000, .5, this.mix, this._gain(.1, this.rev)); this.wide = this._gain(1, this.roof); this.narrow = this._gain(0, this.roof); this.narrow.channelCount = 1; this.narrow.channelCountMode = 'explicit';
    this.gFar = this._gain(0, this.wide, this.narrow); this.gNear = this._gain(0, this.wide, this.narrow); this.gDrops = this._gain(0, this.roof); this.gWind = this._gain(0, this.wide);
    // 광역: 숲비·갈대밭은 둘러싸고, 물소리는 가장 가까운 물길 쪽에서 들린다
    this.gLeaves = this._gain(0, this.roof); this.gReeds = this._gain(0, this.roof); this.waterPan = this._pan(9, 1.15, this.mix, this._gain(.12, this.rev)); this.waterPan.panningModel = 'equalpower'; this.gWater = this._gain(0, this.waterPan); this.field = { out: 0, forest: 0, reeds: 0 };
    // 실내에서 트인 전면으로 들어오는 빗소리
    this.doorPan = this._pan(2.5, .8, this.mix); this.door = this._gain(0, this.doorPan);
    this.points = this._gain(.8, this.mix, this._gain(.28, this.rev)); this.fx = this._gain(1, this.mix, this._gain(.7, this.rev));
    this.steps = this._gain(.6, this.mix); this.stepSend = this._gain(.25, this.rev); this.steps.connect(this.stepSend);
    this.skyDirect = this._gain(1, this.mix, this._gain(.5, this.rev));
    this.slots = Array.from({ length: SLOTS }, () => { const pan = this._pan(1.5, 1.3, this.points), g = this._gain(0, pan), lp = this._bq('lowpass', 18000, .5, g); return { pan, g, lp, src: null, e: null, freeAt: 0, vis: 1 }; });
    this.events = Array.from({ length: 5 }, () => { const pan = this._pan(2.2, 1.15, this.fx), g = this._gain(0, pan), lp = this._bq('lowpass', 9000, .5, g); return { pan, g, lp, busy: 0 }; });
    // 전선 휘파람: 가장 가까운 전신주 꼭대기에서
    this.wirePan = this._pan(5, 1, this.points); this.wire = [0, 1].map(() => { const g = this._gain(0, this.wirePan); return { g, f: this._bq('bandpass', 500, 28, g) }; });
    this.hums = this.world.layout.LIGHTS.map((L, i) => { const h = HUMS[L.name]; if (!h) return null; const pan = this._pan(h[2], 1.5, this.points), lp = this._bq('lowpass', 9000, .5, pan), g = this._gain(0, lp), z = this._gain(1, lp); this._place(pan, ...L.pos); return { i, L, name: h[0], base: h[1], pan, lp, g, z, last: -1, zone: this.zone(L.pos[0], L.pos[1], L.pos[2]) }; }).filter(Boolean);
  }
  /* ---------- 공간 판정 ---------- */
  _roomList() {
    return this.rooms ??= this.world.layout.LOTS.filter((l) => l.tag.startsWith('open')).map((l) => { const h = facade(l).hollow, c = Math.cos(l.ry), s = Math.sin(l.ry), mx = (h.x0 + h.x1) / 2; return { id: 'room' + l.id, l, h, c, s, door: [l.x + c * mx + s * .2, 1.5, l.z - s * mx + c * .2] }; });
  }
  zone(x, y, z) {
    if (y < 3.4) for (const r of this._roomList()) { const dx = x - r.l.x, dz = z - r.l.z, lx = r.c * dx - r.s * dz, lz = r.s * dx + r.c * dz; if (lx > r.h.x0 - .2 && lx < r.h.x1 + .2 && lz < -.15 && lz > r.h.z0 - .7) { this._depth = -lz; this._room = r; return r.id; } }
    const { west: w, east: e, lane: n } = this.world.layout.ALLEYS;
    if (z > w.z0 && z < w.z1 && x > w.x0 && x < w.x1) return 'west'; if (z > e.z0 && z < e.z1 && x > e.x0 && x < e.x1) return 'east'; if (x > n.x0 && x < n.x1 && z > n.z0 && z < n.z1) return 'lane'; return 'street';
  }
  _places() {
    const W = this.world, { DRAINS, LOTS, POLES, groundHeight: gh } = W.layout, S = [], signs = [], shut = [];
    const put = (type, x, y, z, gain = 1) => { type = ALIAS[type] ?? type; if (TYPES[type]) S.push({ type, x, y, z, gain, zone: this.zone(x, y, z), slot: null }); };
    for (const e of W.emitters || []) { const p = e.pos, o = { x: p.x, y: p.y, z: p.z, gain: e.gain ?? 1 }; if (e.type === 'sign') { signs.push(o); continue; } if (e.type === 'shutter') shut.push(o); if (e.type === 'cloth') signs.push({ ...o, cloth: 1 }); put(e.type, p.x, p.y, p.z, (e.gain ?? 1) * (e.type === 'gutter' ? .5 : 1)); } // 홈통은 빗물받이보다 작게
    const has = (t) => S.some((s) => s.type === t);
    // 세계 모듈이 등록하지 않은 종류는 필지 규격에서 유추한다
    const needShut = !shut.length, needSign = !signs.some((s) => !s.cloth);
    if (needShut || needSign) for (const l of LOTS) { const f = facade(l), c = Math.cos(l.ry), s = Math.sin(l.ry), at = (x, y, z) => ({ x: l.x + c * x + s * z, y: y + .14, z: l.z - s * x + c * z, gain: 1 }); if (needShut) for (const sh of f.shops) if (/shutter/.test(sh.type)) { const p = at((sh.x0 + sh.x1) / 2, 1.3, .05); shut.push(p); put('shutter', p.x, p.y, p.z); } if (needSign) signs.push(at(f.proj.x, f.proj.y0 + .6, .7)); }
    for (const [x, z] of DRAINS) put('gutter', x, .02, z);
    if (!has('puddle')) for (let z = 30, k = 0; z > -98; z -= 6.5, k++) put('puddle', (k % 2 ? 1 : -1) * (2.1 + (k * .37) % 1), .02, z + (k * 1.7) % 2);
    if (!has('drip')) { const seen = new Set(); for (const d of W.drips || []) { const n = Math.max(1, Math.round(Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z) / 5)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = d.a.x + (d.b.x - d.a.x) * t, z = d.a.z + (d.b.z - d.a.z) * t, k = Math.round(x / 2.5) + '|' + Math.round(z / 2.5); if (seen.has(k)) continue; seen.add(k); put('drip', x, gh(x, z), z, .8 + .4 * Math.min(1, d.rate ?? 1)); } } if (!seen.size) for (const l of LOTS) if (l.detail > 1) { const c = Math.cos(l.ry), s = Math.sin(l.ry); put('drip', l.x + c * l.w * .3 + s * .35, .14, l.z - s * l.w * .3 + c * .35); } }
    for (const o of this.sources ?? []) if (o.slot) { const q = S.find((s) => s.type === o.type && s.x === o.x && s.y === o.y && s.z === o.z); if (q) S[S.indexOf(q)] = o; } this.sources = S; this.signs = signs; this.shutters = shut; this.poles = POLES; this.canopies = S.filter((s) => (s.type === 'metalRoof' || s.type === 'awning') && s.y > 1.9);
    // 시야를 막는 큰 덩어리만 차폐에 쓴다
    this.walls = (W.colliders || []).filter((b) => b.max.y - b.min.y > 3 && Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 3).map((b) => [b.min.x + .45, b.min.z + .45, b.max.x - .45, b.max.z - .45]).filter((b) => b[2] > b[0] && b[3] > b[1]);
  }
  /* 먼 지역이 나중에 만들어지면 소리 자리를 다시 모은다 */
  refresh() { this._places(); }
  _blocked(x, z) {
    const px = this.pos[0], pz = this.pos[2], dx = x - px, dz = z - pz;
    for (const b of this.walls) { let a = 0, c = 1; if (dx) { const u = (b[0] - px) / dx, v = (b[2] - px) / dx; a = Math.max(a, Math.min(u, v)); c = Math.min(c, Math.max(u, v)); } else if (px < b[0] || px > b[2]) continue; if (dz) { const u = (b[1] - pz) / dz, v = (b[3] - pz) / dz; a = Math.max(a, Math.min(u, v)); c = Math.min(c, Math.max(u, v)); } else if (pz < b[1] || pz > b[3]) continue; if (a < c) return true; }
    return false;
  }
  /* 0(막힘)~1(트임) */
  _open(zone, x, z) { let v = 1; if (zone !== this.here) { if (zone.startsWith('room') || this.env.indoor > .3) v = .42; else v = .66; } if (v > .5 && this._blocked(x, z)) v *= .5; return v; }
  /* ---------- 파형 적재 ---------- */
  _take(name, variants) {
    const ac = this.ac; this.buf[name] = variants.map((ch) => { const b = ac.createBuffer(ch.length, ch[0].length, ac.sampleRate); ch.forEach((d, i) => b.copyToChannel(d, i)); return b; });
    const cv = this.conv.find((c) => c.name === name); if (cv) cv.c.buffer = this.buf[name][0];
    if (name === 'far') { this._loop('far', this.gFar); const t = ac.currentTime; this.master.gain.setValueAtTime(0, t); this.master.gain.linearRampToValueAtTime(1, t + 2); }
    if (name === 'near') { this._loop('near', this.gNear); this._loop('near', this.door, .93); }
    if (name === 'leaves') this._loop(name, this.gLeaves); if (name === 'reeds') this._loop(name, this.gReeds); if (name === 'river') this._loop(name, this.gWater);
    if (name === 'drops') this._loop('drops', this.gDrops); if (name === 'wind') this._loop('wind', this.gWind);
    if (name === 'hiss') this.wire.forEach((w, i) => this._loop('hiss', w.f, 1 - i * .13));
    for (const h of this.hums) if (h.name === name) this._loop(name, h.g);
  }
  /* 녹음(public/audio, tools/sounds.py 가 구움)이 있으면 그것을 쓰고, 없거나 못 읽은 것만 합성한다 */
  async _samples() {
    const base = import.meta.env.BASE_URL + 'audio/', got = new Set(); let man; try { const r = await fetch(base + 'manifest.json'); if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) return got; man = await r.json(); } catch { return got; }
    await Promise.all(Object.entries(man).map(async ([name, files]) => { try { const v = await Promise.all(files.map(async (f) => { const r = await fetch(base + f); if (!r.ok) throw 0; const b = await this.ac.decodeAudioData(await r.arrayBuffer()); return Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)); })); if (!v.length) return; this._take(name, v); got.add(name); } catch (e) { console.warn('녹음을 읽지 못해 합성음으로 대신합니다:', name); } }));
    return got;
  }
  async _load() {
    const got = this.sampled = await this._samples(), names = [...new Set([...NAMES, ...got])].filter((n) => !got.has(n)); if (!names.length) return;
    const sr = this.ac.sampleRate;
    const local = async (names) => { for (const n of names) { this._take(n, make(n, sr)); if (this.live) await new Promise((r) => setTimeout(r, 30)); } };
    return new Promise((res) => {
      const left = new Set(names); let w; const fail = () => { w?.terminate(); const rest = [...left]; left.clear(); local(rest).then(res); };
      try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = (e) => { e.preventDefault?.(); if (left.size) fail(); }; w.onmessage = (e) => { if (!left.delete(e.data.name)) return; this._take(e.data.name, e.data.v); if (!left.size) { w.terminate(); res(); } }; w.postMessage({ sr, names }); } catch { fail(); }
    });
  }
  _loop(name, to, rate = 1) { const s = this.ac.createBufferSource(), b = pick(this.buf[name]); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(this.ac.currentTime, Math.random() * b.duration); return s; }
  _shot(name, to, rate = 1, when = 0) { const v = this.buf[name]; if (!v) return null; let i = Math.random() * v.length | 0; if (i === v.last) i = (i + 1) % v.length; v.last = i; const s = this.ac.createBufferSource(); s.buffer = v[i]; s.playbackRate.value = rate; s.connect(to); s.start(when || this.ac.currentTime); return s; }
  _to(param, v, tau) { param.setTargetAtTime(v, this.ac.currentTime, tau); }
  /* ---------- 매 프레임 ---------- */
  update(dt, camera, player) {
    const m = camera.matrixWorld.elements, L = this.ac.listener, P = this.pos; P[0] = m[12]; P[1] = m[13]; P[2] = m[14];
    if (L.positionX) { L.positionX.value = P[0]; L.positionY.value = P[1]; L.positionZ.value = P[2]; L.forwardX.value = -m[8]; L.forwardY.value = -m[9]; L.forwardZ.value = -m[10]; L.upX.value = m[4]; L.upY.value = m[5]; L.upZ.value = m[6]; } else { L.setPosition(...P); L.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]); }
    this._electric(); this.tCtl -= dt; this.tScan -= dt;
    if (this.tCtl <= 0) { this.tCtl = .05; this._space(); this._occlude(); this._windEvents(.05); } else if (this.tScan <= 0) { this.tScan = .2; this._scan(); }
  }
  /* 조명 깜빡임 → 험의 세기, 급변 순간에 지직 */
  _electric() {
    const li = this.world.G?.uLI?.value, t = this.ac.currentTime; if (!li) return;
    for (const h of this.hums) {
      const v = h.i === 0 ? li.x : h.i === 1 ? li.y : h.i === 2 ? li.z : li.w, d = v - this.liPrev[h.i]; this.liPrev[h.i] = v;
      const far = Math.hypot(h.L.pos[0] - this.pos[0], h.L.pos[2] - this.pos[2]) > 30, tgt = far ? 0 : h.base * (h.L.name === 'vending' ? .9 + .1 * v : Math.min(1.1, .04 + .96 * v)) * (h.vis ?? 1);
      if (Math.abs(tgt - h.last) > .02 || (tgt === 0 && h.last !== 0)) { h.last = tgt; h.g.gain.setTargetAtTime(tgt, t, .012); }
      if (!far && h.i < 2 && Math.abs(d) > .22 && t > this.zapAt[h.i] && Math.random() < (h.i ? .45 : .9)) { this.zapAt[h.i] = t + .07 + Math.random() * (h.i ? .35 : .1); h.z.gain.setValueAtTime((h.i ? .55 : .6) * (.35 + .65 * Math.random()) * (h.vis ?? 1), t); this._shot('zap', h.z, .8 + Math.random() * .5); }
    }
  }
  _space() {
    const [x, y, z] = this.pos, E = this.env, A = this.world.layout.ALLEYS, t = this.ac.currentTime;
    this.here = this.zone(x, y, z); const room = this.here.startsWith('room'), dep = this._depth;
    const ind = room ? ss(0, 2.6, dep) : 0;
    const al = this.here === 'west' ? ss(A.west.x1, A.west.x1 - 2.5, x) : this.here === 'east' ? ss(A.east.x0, A.east.x0 + 2.5, x) : 0;
    const la = this.here === 'lane' ? ss(A.lane.z1, A.lane.z1 - 4, z) * .75 : 0;
    let cov = 0; for (const c of this.canopies) { if (c.y > y + .2 && c.y < y + 2.4) { const d = Math.hypot(c.x - x, c.z - z); if (d < 1.7) cov = Math.max(cov, 1 - ss(.9, 1.7, d)); } }
    const k = .16; E.indoor += (ind - E.indoor) * k; E.alley += (al - E.alley) * k; E.lane += (la - E.lane) * k; E.cover += (cov - E.cover) * k; const nar = Math.max(E.alley, E.lane), I = E.indoor; E.street = (1 - I) * (1 - nar);
    const w = this.world.G?.uWind?.value ?? .4; this.gust = Math.max(0, w - this.wind); this.wind += (clamp(w) - this.wind) * .08; const wd = this.wind; this.rain = .72 + .42 * wd;
    const r = this.rain; this._to(this.gFar.gain, r * .4 * (1 - .25 * nar), .12); this._to(this.gNear.gain, r * r * .62 * (1 - .5 * nar) * (1 - .8 * I) * (1 - .25 * E.cover), .12); this._to(this.gDrops.gain, 1.35 * r * (1 - .35 * nar) * (1 - I) ** 2 * (1 - .92 * E.cover) * (1 - .6 * this.field.forest), .1); this._field(x, y, z, I, wd, r, t);
    this._to(this.gWind.gain, (.09 + .8 * wd * wd) * (1 - .45 * I) * (1 + .3 * nar), .25);
    this._to(this.roof.frequency, 18000 * Math.pow(480 / 18000, I) * Math.pow(.2, nar * (1 - I)) * Math.pow(.62, E.cover), .1); this._to(this.wide.gain, (1 - nar * .8) * (1 - .42 * I), .12); this._to(this.narrow.gain, nar * .85 * (1 - I), .12);
    if (room) this._place(this.doorPan, ...this._room.door); this._to(this.door.gain, room ? ss(.6, 3, dep) * r * .34 : 0, .15);
    this._to(this.conv[0].send.gain, .95 * E.street * (1 - .82 * this.field.out), .15); this._to(this.conv[1].send.gain, 1.15 * nar * (1 - I), .15); this._to(this.conv[2].send.gain, 1.1 * I, .15); this._to(this.stepSend.gain, .22 + .5 * I + .3 * nar, .2);
    // 전선: 바람이 세질수록 음이 올라가고 커진다
    if (this.tPole === undefined || t > this.tPole) { this.tPole = t + 1; let b = 1e9, p = null; for (const q of this.poles) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < b) { b = d; p = q; } } if (p && p !== this.pole) { this.pole = p; this._place(this.wirePan, p[0], 8.2, p[1]); } }
    const ph = t * .9, wv = ss(.3, .95, wd) * (1 - .8 * I); this.wire.forEach((q, i) => { this._to(q.f.frequency, (i ? 610 : 395) * (.75 + .75 * wd) * (1 + .03 * Math.sin(ph * (1 + i * .7)) + .02 * Math.sin(ph * 3.1 + i)), .2); this._to(q.g.gain, wv * (i ? .55 : .9) * (.6 + .4 * Math.sin(ph * .43 + i * 2)), .3); });
  }
  /* 읍내 밖: 피복 지도와 물길에서 들판의 소리를 정한다 */
  _field(x, y, z, I, wd, r, t) {
    const R = this.world.region, F = this.field; if (!R) return; const c = inTown(x, z) ? null : R.cover(x, z), k = .08, reedy = c ? c.grass * (c.kind > .27 ? 1 : .35) : 0;
    F.out += ((c ? 1 : 0) - F.out) * k; F.forest += ((c ? ss(.3, .7, c.forest) : 0) - F.forest) * k; F.reeds += (reedy - F.reeds) * k; const o = (1 - I) * (1 - .6 * this.env.alley);
    this._to(this.gLeaves.gain, F.forest * r * .8 * o, .3); this._to(this.gReeds.gain, F.reeds * (.10 + 1.0 * wd * wd) * o, .25);
    if (t > (this.tWater ?? 0)) { this.tWater = t + .5; let b = 1e9, q = null, g = 0; const near = (L, gain, yf) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], e = L[i], ex = e[0] - a[0], ez = e[1] - a[1], u = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)), px = a[0] + u * ex, pz = a[1] + u * ez, d = Math.hypot(px - x, pz - z) / gain; if (d < b) { b = d; q = [px, yf(a), pz]; g = gain; } } }; near(R.river, 1, () => R.water.river); near(R.stream, .4, (p) => p[2]); this.waterG = q && b < 160 ? .75 * g : 0; if (q) this._place(this.waterPan, ...q); }
    this._to(this.gWater.gain, (this.waterG ?? 0) * (1 - .7 * I), .5);
  }
  /* 한 번에 몇 개씩만 차폐를 갱신 */
  _occlude() {
    for (let n = 0; n < 5; n++) { const i = this.occ++ % (SLOTS + this.hums.length); if (i < SLOTS) { const s = this.slots[i]; if (s.e) this._tone(s, .18); } else { const h = this.hums[i - SLOTS], v = this._open(h.zone, h.L.pos[0], h.L.pos[2]); if (v !== h.vis) { h.vis = v; h.last = -1; this._to(h.lp.frequency, 500 + 9500 * v * v, .15); } } }
  }
  _tone(s, tau) { const e = s.e, T = TYPES[e.type], v = this._open(e.zone, e.x, e.z), d = Math.hypot(e.x - this.pos[0], e.z - this.pos[2]), fade = 1 - ss(SCAN * .65, SCAN, d); this._to(s.lp.frequency, (450 + 17000 * v * v * v) / (1 + d * .035), tau); this._to(s.g.gain, T.g * e.gain * (.3 + .7 * v) * fade * (T.dry ? 1 : this.rain) * (T.wind ? 1 - T.wind + T.wind * 2 * this.wind : 1), tau); }
  /* 가까운 순으로 12개를 고르고 나머지는 페이드아웃 */
  _scan() {
    const [x, y, z] = this.pos, t = this.ac.currentTime, C = this._cand ??= []; C.length = 0;
    for (const e of this.sources) { const dx = e.x - x, dz = e.z - z; if (dx > SCAN || dx < -SCAN || dz > SCAN || dz < -SCAN || !this.buf[e.type]) continue; const dy = e.y - y, d = dx * dx + dy * dy * .6 + dz * dz; if (d > SCAN * SCAN) continue; e.s = d / e.gain * (e.slot ? .62 : 1) * (e.zone === this.here ? 1 : 1.8); C.push(e); }
    C.sort((a, b) => a.s - b.s); const cnt = {}; let n = 0; for (const e of C) { cnt[e.type] = (cnt[e.type] || 0) + 1; e.want = n < ACTIVE && cnt[e.type] <= TYPES[e.type].max; if (e.want) n++; }
    for (const s of this.slots) if (s.e && (!s.e.want || !C.includes(s.e))) { this._to(s.g.gain, 0, .14); s.src.stop(t + .9); s.freeAt = t + .95; s.e.slot = null; s.e = null; }
    let start = 0; for (const e of C) if (e.want && !e.slot && start < 4) { const s = this.slots.find((q) => !q.e && q.freeAt <= t); if (!s) break; start++; const T = TYPES[e.type]; s.e = e; e.slot = s; s.pan.refDistance = T.ref; s.pan.rolloffFactor = T.roll; this._place(s.pan, e.x, e.y, e.z); s.g.gain.setValueAtTime(0, t); s.src = this._loop(e.type, s.lp, .92 + Math.random() * .17); this._tone(s, .22); }
    for (const e of C) e.want = false;
  }
  /* 돌풍이 불 때 가까운 간판·셔터를 흔든다 */
  _event(name, o, gain, rate, lp = 9000) {
    const t = this.ac.currentTime, s = this.events.find((q) => q.busy <= t); if (!s || !this.buf[name]) return; const v = this._open(this.zone(o.x, o.y, o.z), o.x, o.z);
    this._place(s.pan, o.x, o.y, o.z); s.g.gain.setValueAtTime(gain * o.gain * (.35 + .65 * v), t); s.lp.frequency.setValueAtTime(lp * v * v, t); const src = this._shot(name, s.lp, rate); s.busy = t + src.buffer.duration / rate + .05;
  }
  _near(list, r) { const [x, , z] = this.pos, c = []; for (const o of list) if (Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) c.push(o); return c.length ? pick(c) : null; }
  _windEvents(dt) {
    const w = this.wind, push = .25 + 2.2 * w * w + 6 * this.gust; this.nextCreak -= dt * push; this.nextRattle -= dt * push;
    if (this.nextCreak < 0) { this.nextCreak = 1.6 + Math.random() * 5; const o = this._near(this.signs, 20); if (o && !o.cloth) { o.pitch ??= .72 + Math.random() * .6; this._event('creak', o, .3 + .45 * w, o.pitch * (.94 + Math.random() * .12)); if (Math.random() < .3 * w + .1) this._event('bang', o, .28 + .3 * w, .9 + Math.random() * .35, 6000); } }
    if (this.nextRattle < 0) { this.nextRattle = 3 + Math.random() * 8; const o = this._near(this.shutters, 18); if (o) this._event(Math.random() < .7 ? 'rattle' : 'bang', o, .25 + .5 * w, .82 + Math.random() * .3, 7000); }
  }
  /* ---------- 단발음 ---------- */
  step({ surface = 'asphalt', speed = 1.4, foot = 0 } = {}) {
    const ac = this.ac, t = ac.currentTime, name = this.buf['step_' + surface] ? 'step_' + surface : surface === 'wood' ? 'step_indoor' : 'step_asphalt', e = clamp(speed / 1.5, .45, 2), g = ac.createGain(), p = ac.createStereoPanner(), f = ac.createBiquadFilter();
    if (!this.buf[name]) return;
    f.type = 'lowpass'; f.frequency.value = (5200 + 5200 * Math.min(1.3, e)) * (foot ? .86 : 1); g.gain.value = { puddle: .95, indoor: .7, paver: .62, dirt: .55 }[surface] ?? .66; g.gain.value *= (.55 + .42 * e) * (.82 + Math.random() * .3) * (foot ? .92 : 1); p.pan.value = (foot ? 1 : -1) * (.12 + Math.random() * .08);
    f.connect(g); g.connect(p); p.connect(this.steps); const s = this._shot(name, f, (foot ? 1.05 : .97) * (.93 + Math.random() * .13) * (.95 + .05 * e)); s.onended = () => p.disconnect();
    // 옷 스치는 소리
    if (this.buf.rustle) { const q = ac.createGain(); q.gain.value = .045 * (.6 + .6 * Math.random()) * e; q.connect(this.steps); const r = this._shot('rustle', q, .85 + Math.random() * .35, t + .06 + Math.random() * .08); r.onended = () => q.disconnect(); }
  }
  thunder(delay = 2, power = 1, dir = null) {
    if (!this.buf.thunder) return; const ac = this.ac, at = ac.currentTime + Math.max(0, delay), I = this.env.indoor, far = clamp(1.15 - delay * .12, .45, 1);
    const f = this._bq('lowpass', (220 + 900 * power * far) * (1 - .45 * I), .5), p = this._pan(40, 1, this.skyDirect), g = this._gain(.55 * power * far, p), w = this._gain(.4 * power * far, this.skyDirect); f.connect(g); f.connect(w);
    const d = dir || { x: 0, y: .4, z: -1 }; this._place(p, this.pos[0] + d.x * 40, this.pos[1] + d.y * 40, this.pos[2] + d.z * 40);
    const s = this._shot('thunder', f, .82 + Math.random() * .3, at); s.onended = () => { p.disconnect(); w.disconnect(); };
  }
  toggleMute() { this.muted = !this.muted; this._to(this.mute.gain, this.muted ? 0 : 1, .06); return this.muted; }
  dispose() { if (this._vis) document.removeEventListener('visibilitychange', this._vis); if (this.live) this.ac.close(); }
}
