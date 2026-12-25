/* 먼 지역을 별도 스레드에서 만든다. 화면 스레드가 읍내를 짓는 동안 나란히 돈다.
   모듈 하나가 끝날 때마다 재질 정의, 병합된 정점 배열, 충돌체, 걷는 판, 피복 변화, 화면 설치 자료(ctx.mount)를 넘긴다. */
import * as THREE from 'three';
import * as layout from '../core/layout.js';
import { Builder } from '../core/builder.js';
import { Materials } from '../core/materials.js';
import { G } from '../core/glsl.js';
import { loadRegion } from '../region/region.js';
import { planted } from '../world/tree_kit.js';
import { dripPoints } from '../fx/drips.js';
import { packDeck } from './deck.js';
const mods = import.meta.glob('../world/*.js');
// 모듈은 그림을 document.createElement('canvas') 로 만든다. 이 스레드에는 문서가 없으므로 같은 일을 하는 캔버스를 준다
self.document ??= { createElement: () => new OffscreenCanvas(1, 1) }; self.window ??= self;
const TEXP = ['colorSpace', 'anisotropy', 'wrapS', 'wrapT', 'minFilter', 'magFilter', 'generateMipmaps', 'premultiplyAlpha'], texId = new Map(), move = new Set();
const isTyped = (v) => ArrayBuffer.isView(v);
/* 텍스처는 그림으로, 정점 배열은 복사 없이 넘어가게 바꾼다 */
async function pack(v) {
  if (v?.isTexture) { let id = texId.get(v); if (id) return { $tex: id }; texId.set(v, id = texId.size + 1); const bmp = await createImageBitmap(v.image, { imageOrientation: v.flipY ? 'flipY' : 'none', premultiplyAlpha: v.premultiplyAlpha ? 'premultiply' : 'none', colorSpaceConversion: 'none' }); move.add(bmp); return { $tex: id, bmp, p: Object.fromEntries(TEXP.map(k => [k, v[k]])) }; }
  if (v instanceof ImageBitmap) return v;
  if (isTyped(v)) { if (v.byteLength === v.buffer.byteLength) move.add(v.buffer); return v; }
  if (Array.isArray(v)) { if (typeof v[0] === 'number') return v; const o = []; for (const q of v) o.push(await pack(q)); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = await pack(v[k]); return o; }
  return v;
}
function meshOf(name, range, b) {
  const pos = b.pos.view(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3, v = pos[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2); let r = 0; for (let i = 0; i < pos.length; i += 3) r = Math.max(r, (pos[i] - c[0]) ** 2 + (pos[i + 1] - c[1]) ** 2 + (pos[i + 2] - c[2]) ** 2);
  return { name: name + ':' + b.key, key: b.key, range, pos, nrm: b.nrm.view(), uv: b.uv.view(), col: b.col.view(), aux: b.aux.view(), idx: b.nv < 65536 ? Uint16Array.from(b.idx.view()) : b.idx.view(), gi: b.gi.view(), lo, hi, c, r: Math.sqrt(r) };
}
self.onmessage = async ({ data: { names, base, fonts } }) => {
  let n = names[0]; try {
    for (const f of fonts) self.fonts.add(new FontFace(f.family, f.src, { weight: f.weight, style: f.style, unicodeRange: f.range || 'U+0-10FFFF' }));
    const region = await loadRegion(base), mats = new Materials({ noise: null }), N = region.N, known = { ...mats.defs }, Z = new Uint8Array(N * N), r = layout.rng(5);
    const shot = () => region.coverCanvas().getImageData(0, 0, N, N).data; let sent = shot().slice(), mounts = null, deckN = 0, plantN = 0;
    const loadFonts = async (text, fams = ['Black Han Sans', 'Do Hyeon', 'Jua', 'Nanum Gothic', '800 Nanum Gothic', 'Nanum Myeongjo', '800 Nanum Myeongjo', 'East Sea Dokdo', 'Gugi', 'Nanum Pen Script']) => { await Promise.all(fams.map(f => self.fonts.load(`${f.startsWith('800 ') ? '800 ' : ''}32px "${f.replace('800 ', '')}"`, text).catch(() => 0))); };
    const ctx = { THREE, Builder, builders: [], mats, layout, G, rng: layout.rng, loadFonts, region, mount: (name, d) => mounts.push([name, d]) };
    for (n of names) {
      const t0 = performance.now(), b = new Builder(n), all = [b]; mounts = []; move.clear();
      await (await mods[`../world/${n}.js`]()).build({ ...ctx, b, builder: (sub, o) => { const q = new Builder(n + ':' + sub, o); all.push(q); return q; } }); const t1 = performance.now();
      region.covered(all, Z); const im = shot(), I = [], Rr = [], Gg = []; for (let q = 0; q < N * N; q++) { const v = Z[q] ? 0 : im[q * 4], w = Math.min(im[q * 4 + 1], region.C1[q * 4 + 1]); if (v !== sent[q * 4] || w !== sent[q * 4 + 1]) { I.push(q); Rr.push(v); Gg.push(w); sent[q * 4] = v; sent[q * 4 + 1] = w; } }
      for (const q of all) for (const k of q.buckets.values()) if (!mats.defs[k.key]) throw new Error(`${n}: 등록하지 않은 재질 ${k.key}. 쓰는 모듈이 직접 등록해야 한다`);
      const defs = {}; for (const k in mats.defs) if (mats.defs[k] !== known[k]) { defs[k] = mats.defs[k]; known[k] = mats.defs[k]; }
      const F = (L, f) => Float32Array.from(L.flatMap(f)), sum = (k) => all.flatMap(q => q[k]), drips = sum('drips');
      const msg = { n, defs, cover: { i: Uint32Array.from(I), r: Uint8Array.from(Rr), g: Uint8Array.from(Gg) }, decks: region.decks.slice(deckN).filter(d => !d.own).map(packDeck), boxes: F(sum('colliders'), q => [...q.min, ...q.max]),
        drips: F(drips, d => [...d.a, ...d.b, d.rate]), fall: dripPoints(drips, region, r), emitters: sum('emitters').map(e => ({ type: e.type, gain: e.gain, pos: [...e.pos] })), planted: planted.slice(plantN), mounts, meshes: all.flatMap(q => [...q.buckets.values()].map(k => meshOf(q.name, q.range, k))) };
      deckN = region.decks.length; plantN = planted.length; const out = await pack(msg); out.ms = [Math.round(t1 - t0), Math.round(performance.now() - t1)]; self.postMessage(out, [...move]);
    }
    self.postMessage({ end: 1 });
  } catch (e) { self.postMessage({ fail: n, why: String(e?.stack ?? e) }); }
};
