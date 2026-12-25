import { draw, drawPC, TEXT } from './props_atlas.js';
import { wires } from './props_wires.js';
import { street } from './props_street.js';
import { junk } from './props_junk.js';
/* 거리 소품: 전신주·전선·가로등(props_wires) / 가로시설물(props_street) / 잡동사니(props_junk) */
export async function build(ctx) {
  await ctx.loadFonts(TEXT); ctx.mats.atlas('props_atlas', draw(ctx.rng), { alphaTest: .5, rough: .5, fade: .55, streak: .7, bump: .1, double: true, porosity: .25 });
  ctx.mats.atlas('props_pc', drawPC(ctx.rng), { transparent: true, double: true, foliage: true, rough: .4, fade: 0, streak: 0, bump: 0, porosity: 0 });
  const T = {}, count = () => { let t = 0; for (const k of ctx.b.buckets.values()) t += k.idx.n / 3; return t; }; let p = 0;
  for (const [n, f] of [['wires', wires], ['street', street], ['junk', junk]]) { try { f(ctx); } catch (e) { console.error('[props:' + n + ']', e); } const c = count(); T[n] = c - p; p = c; }
  T.total = p; globalThis.__propTris = T;
}
