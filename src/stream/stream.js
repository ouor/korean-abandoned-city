import * as THREE from 'three';
import { MOUNTS } from '../world/mounts.js';
import { planted } from '../world/tree_kit.js';
import { openDeck } from './deck.js';
/* 별도 스레드(worker.js)가 만든 지역을 받아 화면에 조금씩 설치한다.
   pump(ms) 를 프레임마다 부르면 그 시간만큼만 일한다. until(이름) 은 그 지역까지 설치가 끝날 때 풀린다. */
const fontList = () => { const L = []; for (const s of document.styleSheets) { let R; try { R = s.cssRules; } catch { continue; } for (const q of R) if (q instanceof CSSFontFaceRule) { const g = (k) => q.style.getPropertyValue(k), at = s.href ?? document.baseURI; L.push({ family: g('font-family').replace(/["']/g, ''), weight: g('font-weight') || '400', style: g('font-style') || 'normal', range: g('unicode-range'), src: g('src').replace(/url\(["']?([^"')]+)["']?\)/g, (_, u) => `url("${new URL(u, at)}")`) }); } } return L; };
export class Stream {
  constructor(ctx, names, local) {
    this.ctx = ctx; this.names = names; this.left = new Set(names); this.inbox = []; this.job = null; this.wait = []; this.tex = new Map(); this.log = []; this.t0 = performance.now(); this.live = null; this.local = local; this.over = false;
    const fail = (why, n) => { if (this.over) return; this.over = true; console.warn('별도 스레드에서 만들지 못해 화면 스레드에서 만듭니다:', n ?? '', why); this.w?.terminate(); this.inbox.push({ local: 1 }); this.kick(); };
    try { this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.w.onerror = (e) => fail(e.message); this.w.onmessage = ({ data: m }) => { if (this.over) return; if (m.fail) return fail(m.why, m.fail); if (m.end) { this.over = true; this.w.terminate(); return; } m.at = Math.round(performance.now() - this.t0); this.inbox.push(m); this.kick(); }; this.w.postMessage({ names, base: new URL(import.meta.env.BASE_URL + 'region/', document.baseURI).href, fonts: fontList() }); } catch (e) { fail(e); }
  }
  get done() { return !this.left.size; }
  kick() { this.arrived?.(); }
  until(n) { return new Promise((ok) => { const f = () => n ? !this.left.has(n) : this.done; if (f()) ok(); else this.wait.push([f, ok]); }); }
  finish(n) { this.left.delete(n); this.wait = this.wait.filter(([f, ok]) => !f() || ok()); }
  /* 시작 전에 필요한 지역까지 한 번에 설치한다 */
  async drain(n) { while (n ? this.left.has(n) : !this.done) { if (!this.job && !this.inbox.length) await new Promise(ok => { this.arrived = ok; }); this.arrived = null; await this.pump(40); await new Promise(r => setTimeout(r)); } }
  pump(ms) { const end = performance.now() + ms; do { if (this.busy) return this.busy; if (!this.job) { const m = this.inbox.shift(); if (!m) return; if (m.local) { this.busy = this.fallback().finally(() => { this.busy = null; }); return this.busy; } this.job = this.install(m); } const s = this.job.next(); if (s.done) this.job = null; else if (s.value) return; /* 잠깐 미룬다 */ } while (performance.now() < end); }
  async fallback() { for (const n of [...this.left]) { const B = await this.local(n), { ctx } = this; ctx.region.clearUnder(B); for (const b of B) { this.place(b.build(ctx.mats, ctx.scene)); this.solid(b.colliders); ctx.drips.push(...b.drips); ctx.emitters.push(...b.emitters); } this.finish(n); this.live?.sound(); } }
  place(L) { if (this.live) this.live.meshes(L); else this.meshes?.push(...L); }
  solid(L) { this.ctx.colliders.push(...L); this.live?.boxes(L); }
  open(v) {
    if (v?.$tex) { let t = this.tex.get(v.$tex); if (!t) { t = new THREE.Texture(v.bmp); Object.assign(t, v.p); t.flipY = false; t.needsUpdate = true; this.tex.set(v.$tex, t); this.fresh.push(t); } return t; }
    if (ArrayBuffer.isView(v)) return v; if (Array.isArray(v)) return typeof v[0] === 'number' ? v : v.map(q => this.open(q)); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = this.open(v[k]); return o; } return v;
  }
  *install(m) {
    const { ctx } = this, { mats, scene, region, renderer } = ctx, V = (a, i) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]), t0 = performance.now(); let work = 0, t = t0, worst = 0; const lap = () => { const n = performance.now(); work += n - t; worst = Math.max(worst, n - t); }, back = () => { t = performance.now(); };
    this.fresh = []; for (const k in m.defs) { const d = this.open(m.defs[k]); mats.defs[k] ??= d; } const mounts = m.mounts.map(([n, d]) => [n, this.open(d)]); lap(); yield; back(); for (const q of this.fresh) { renderer.initTexture(q); lap(); yield; back(); }
    region.patchCover(m.cover, renderer); lap(); yield; back();
    for (const d of m.decks) region.deck(openDeck(d)); { const L = [], a = m.boxes; for (let i = 0; i < a.length; i += 6) L.push(new THREE.Box3(V(a, i), V(a, i + 3))); this.solid(L); } planted.push(...m.planted);
    for (let i = 0; i < m.drips.length; i += 7) ctx.drips.push({ a: V(m.drips, i), b: V(m.drips, i + 3), rate: m.drips[i + 6], cut: 1 }); for (const e of m.emitters) ctx.emitters.push({ ...e, pos: V(e.pos, 0) }); (this.falls ??= []).push(m.fall); this.live?.drips(); lap(); yield; back();
    for (const [n, d] of mounts) { while (this.live?.hold()) { yield 1; back(); } const c = ctx.colliders.length; MOUNTS[n](ctx, d); if (ctx.colliders.length > c) this.live?.boxes(ctx.colliders.slice(c)); this.live?.mounted(); lap(); yield; back(); }
    for (const q of m.meshes) {
      const g = new THREE.BufferGeometry(), A = (n, a, s, u) => g.setAttribute(n, new THREE.BufferAttribute(a, s, u)); A('position', q.pos, 3); A('normal', q.nrm, 4, true); A('uv', q.uv, 2); A('color', q.col, 4, true); A('aux', q.aux, 4, false); g.setIndex(new THREE.BufferAttribute(q.idx, 1)); g.userData.gi = q.gi; g.boundingBox = new THREE.Box3(V(q.lo, 0), V(q.hi, 0)); g.boundingSphere = new THREE.Sphere(V(q.c, 0), q.r);
      while (this.live?.hold(q.key)) { yield 1; back(); } const mat = mats.get(q.key), o = new THREE.Mesh(g, mat); o.name = q.name; o.matrixAutoUpdate = false; o.userData.key = q.key; if (q.range) o.userData.range = q.range; if (mat.transparent) o.renderOrder = 10; o.updateMatrixWorld(); if (this.live) o.visible = false; scene.add(o); this.place([o]); lap(); yield; back();
    }
    this.log.push({ n: m.n, ms: m.ms, at: m.at, ready: Math.round(performance.now() - this.t0), work: Math.round(work), worst: Math.round(worst), meshes: m.meshes.length }); if (new URLSearchParams(location.search).has('shot')) console.log('[t] stream', JSON.stringify(this.log[this.log.length - 1])); this.finish(m.n); this.live?.sound();
  }
}
