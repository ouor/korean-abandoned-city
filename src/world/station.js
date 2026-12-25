import { atlases, C } from './station_atlas.js';
import { kit } from './props_kit.js';
import { seeded } from './buildings_parts.js';
import { trackMath, track, stones, weeds, lineside, YARD, BR, CR } from './station_track.js';
import { depot, platform, plaza } from './station_depot.js';
import { yard, lever } from './station_yard.js';
import { bridge, crossing, tunnel } from './station_bridge.js';
import { clamp, lerp, ss, vn, woodBox } from './station_util.js';
/* 자갈 마당과 노반의 높이. 화면 쪽(자갈 알갱이, 걷는 판)도 같은 식을 쓴다 */
const beds = (R, T) => {
  const yardY = (x, z) => { const p = T.at(z), l = x - p.x, o = T.outer(z), n = .05 * (vn(x * .9, z * .9) - .5), e = ss(0, 1.6, l - o), w = ss(-1.5, -3.2, l), far = R.height(x, z) - .1; return lerp(lerp(p.y - .055 + n - .05 * vn(x * .23, z * .23), Math.min(far, p.y - .2), e), p.y - .55, w); };
  const bedY = (x, z, l, y) => { if (z < YARD[1] && z > YARD[0]) return yardY(x, z); const a = Math.abs(l); return y - (a < 1.45 ? .05 : a < 1.95 ? lerp(.045, .16, (a - 1.45) / .5) : a < 2.55 ? lerp(.16, .34, (a - 1.95) / .6) : Math.max(.34, y - R.height(x, z))); };
  return { yardY, bedY };
};
const railDeck = (R, T) => { const { yardY } = beds(R, T); return { own: 'rail', x: 450, z: 515, w: 210, d: 1970, kind: 'dirt', y: (lx, lz) => { const x = 450 + lx, z = 515 + lz; if (z > BR[0] && z < BR[1]) return -99; const p = T.at(z), l = (x - p.x) / Math.max(.6, Math.abs(p.nx)); if (T.yardIn(z)) return l > -1.7 && l < T.outer(z) + 1 ? yardY(x, z) + .03 : -99; return Math.abs(l) < 2.6 ? p.y - .02 - .3 * clamp((Math.abs(l) - 1.45) / 1.1) : -99; } }; };
export function mountStones(ctx) { const R = ctx.region, T = trackMath(R); if (!R.decks.some(d => d.own === 'rail')) R.deck(railDeck(R, T)); stones({ ctx, T, R, rng: ctx.rng, ...beds(R, T) }); }
/* 문 닫은 단선 철도와 해원역 */
export async function build(ctx) {
  await atlases(ctx); const { b, region: R, rng } = ctx, T = trackMath(R), made = new Map(), kits = new Map(); let sd = 1;
  // 병합 칸 경계가 역 한가운데(z=0)를 가르지 않게 민다
  const shift = (q) => { const f = q._b; q._b = (m, x, z) => f.call(q, m, x, z + 110); return q; };
  // 나뭇결 방향을 맞추고, 도장 철판의 녹은 누르스름한 얼룩이 화면을 덮지 않을 만큼만
  const tune = (q) => { const raw = q.raw, box = q.box, wr = ctx.rng(4711); q.box = function (m, x, y, z, w, h, d, o = {}) { return m === 'wood' && !o.uv ? woodBox(q, x, y, z, w, h, d, { seed: wr(), ...o }) : box.call(q, m, x, y, z, w, h, d, o); }; q.raw = (m, P, N, U, I, o = {}, C) => raw.call(q, m, P, N, U, I, m === 'metal' ? { ...o, wear: (o.wear ?? .5) * .70 } : m === 'paint' ? { ...o, wear: (o.wear ?? .5) * .68 } : m === 'paintIn' ? { ...o, wear: (o.wear ?? .5) * .85 } : o, C); return q; };
  const B = (n, range, cell) => { if (!made.has(n)) made.set(n, tune(seeded(shift(ctx.builder(n, { range, cell })), 500 + sd++ * 31))); return made.get(n); }, K = (q) => { if (!kits.has(q)) kits.set(q, kit(q)); return kits.get(q); };
  const { yardY, bedY } = beds(R, T);
  const S = { ctx, T, R, rng, C, K, B, PY: 1.70, BAL: 0x4a4339, yardY, bedY, deck: (o) => R.deck(o), b: seeded(b, 499), far: B('far', 1300, 300), mid: B('mid', 300, 300), near: B('near', 70, 300), bld: B('bld', 900, 300) }; S.lever = (...a) => lever(S, ...a);
  // 철길 전체를 걸을 수 있는 하나의 판으로(구내는 넓은 자갈 마당)
  R.deck(railDeck(R, T));
  const step = (n, f) => { try { f(); } catch (e) { console.error('[station:' + n + ']', e); } };
  step('depot', () => depot(S)); step('platform', () => platform(S)); step('plaza', () => plaza(S)); step('track', () => track(S)); step('yard', () => yard(S)); step('bridge', () => bridge(S, BR)); step('crossing', () => crossing(S, CR)); step('tunnel', () => tunnel(S, -352)); step('lineside', () => lineside(S)); step('weeds', () => weeds(S)); step('stones', () => ctx.mount('station_stones', {}));
  let t = 0; const by = {}; for (const [n, q] of [...made, ['b', S.b]]) { t += q.tris.n; by[n] = q.tris.n | 0; } console.log('[t] station tris', t | 0, JSON.stringify(by));
}
