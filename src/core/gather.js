// 세계 모듈 로더. 각 모듈은 `export async function build(ctx)` 를 내보낸다.
// 일부 모듈이 깨져도 나머지는 계속 뜬다(개발 편의).
const mods = import.meta.glob('../world/*.js'); import { MOUNTS } from '../world/mounts.js';
export async function gather(names, ctx, onStep) { ctx.mount ??= (n, d) => MOUNTS[n](ctx, d);
  let i = 0; for (const n of names) { const t0 = performance.now();  const f = mods[`../world/${n}.js`]; if (f) { try { const m = await f(); const b = new ctx.Builder(n), extra = []; const builder = (sub, o) => { const q = new ctx.Builder(n + ':' + sub, o); extra.push(q); return q; }; await m.build({ ...ctx, b, builder }); ctx.builders.push(b, ...extra); } catch (e) { console.error(`[${n}]`, e); } } else console.warn('module missing:', n); if (location.search.includes('shot')) console.log('[t]', n, (performance.now() - t0 | 0) + 'ms'); onStep?.(++i / names.length); await new Promise(r => setTimeout(r)); }
}
