import { rng } from '../core/layout.js'; import { planted } from './tree_kit.js';
import { buildTrees, placeTrees, packVariants, CH } from './forest_trees.js'; import { leafAtlas } from './forest_art.js'; import { signAtlas } from './forest_sign.js'; import { trail, lookout } from './forest_trail.js'; import { pass } from './forest_pass.js';
/* 광역의 나무와 산길 시설. 나무 체계는 forest_trees, 생성은 forest_gen, 텍스처는 forest_art */
/* 나무가 설 자리의 규칙. 화면 쪽도 덤불을 놓을 때 같은 규칙을 쓴다 */
function site(R, planted) {
  const r = rng(515), extra = [];
  const clear = (x, z, m) => !R.roadsAt(x, z, m).length && !R.plots.some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) && !(x > -330 && x < 300 && z > -112 && z < 215);
  const add = (x, z, kind, s, k, m = 2) => { if (clear(x, z, m)) extra.push({ x, z, kind, s, k }); };
  add(608, 560, 'zel', 1, 0, 0);
  // 강가 버드나무: 둔치에 두셋씩
  let s = 0; for (let i = 1; i < R.river.length; i++) { const a = R.river[i - 1], b = R.river[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; s += L; if (s < 34 || a[0] < -1300 || a[0] > 1300) continue; s = 0; if (!r.chance(.62) || Math.abs(a[0]) < 34 || Math.abs(a[0] - 360) < 26) continue; const sd = r.chance(.5) ? 1 : -1, n = r.int(1, 3); for (let k = 0; k < n; k++) { const o = sd * r.range(34, 50), t = r.range(-14, 14), x = a[0] - dz / L * o + dx / L * t, z = a[1] + dx / L * o + dz / L * t; if (R.height(x, z) > R.water.river + .25) add(x, z, 'will', r.range(.55, 1.15), 0); } }
  // 옛 국도변 미루나무, 들 가장자리 외톨이
  for (let z = 382; z < 700; z += 15.5) if (r.chance(.6)) add((z < 470 ? 13 : -9) + r.range(-.6, .6), z, 'pop', r.range(.7, 1.1), 0, .8); for (const [x, z, k, q] of [[-742, -372, 'pine', .8], [-505, -352, 'pine', .75], [-600, -315, 'will', .9], [-575, -285, 'will', .8], [-14, 366, 'will', 1], [352, 392, 'pop', .9], [380, 640, 'aca', .8], [-410, 610, 'aca', .9], [700, 480, 'will', .9], [-698, 480, 'pop', 1.05], [-700, 493, 'pop', .9]]) add(x, z, k, q, 0, .6);
  // 읍내 둘레·역·마을의 마당 나무(다른 모듈이 심어 둔 자리)
  for (const q of planted) extra.push({ x: q.x, y: q.y, z: q.z, kind: q.kind, H: q.H, yaw: q.yaw, k: 0 });
  const vil = R.roads.village.p.filter(p => p[0] > 500), byVil = (x, z, d) => vil.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d);
  const E = [196, 92.6, -523]; // 전망대 눈: 남쪽 부채꼴의 시야선 위로 솟는 나무를 뺀다
  // 고속도로·연결로·철도 흙둑 비탈은 나무를 베어 둔다(8m 칸 지도)
  const open = new Uint8Array(512 * 512), mark = (x, z, q) => { for (let j = Math.floor((z - q + 2048) / 8); j <= (z + q + 2048) / 8; j++) for (let i = Math.floor((x - q + 2048) / 8); i <= (x + q + 2048) / 8; i++) if (i >= 0 && j >= 0 && i < 512 && j < 512 && Math.hypot(i * 8 - 2044 - x, j * 8 - 2044 - z) < q) open[j * 512 + i] = 1; }; for (const [k, v] of Object.entries(R.roads)) { const q = { exp: 56, ramp: 30, rail: 14 }[v.kind] ?? (/main_s|ic/.test(k) ? 15 : 0); if (q) v.p.forEach((p, i) => i % 2 || mark(p[0], p[1], q)); }
  const block = (x, z) => open[Math.floor((z + 2048) / 8) * 512 + Math.floor((x + 2048) / 8)] === 1 || x > 480 && x < 680 && z > 470 && z < 690 && byVil(x, z, 34) || x > -330 && x < 300 && z > -112 && z < 215;
  const maxTop = (x, z) => { const dx = x - E[0], dz = z - E[2], d = Math.hypot(dx, dz); return d < 420 && dz > -4 && Math.abs(dx) < dz * 2.6 + 14 ? E[1] - 1.2 - d * .075 : 1e9; };
  return { r, extra, block, maxTop, blockUnder: (x, z, s) => block(x, z) || Math.hypot(x - 197, z + 526) < 13 || R.roadsAt(x, z, .35 + s * .6).length > 0 };
}
/* 화면 쪽 설치: 재질과 임포스터를 만들고 미리 계산한 자리에 나무를 세운다 */
export function mountForest(ctx, d) { const { blockUnder } = site(ctx.region, []); ctx.forest = window.__forest = buildTrees(ctx, { ...d, blockUnder }); }
export async function build(ctx) {
  const R = ctx.region, { r, extra, block, maxTop } = site(R, planted), variants = packVariants(), leafT = leafAtlas();
  const rocks = [], { b, builder, mats } = ctx, far = builder('far', { range: 900, cell: 240 }), mid = builder('mid', { range: 320, cell: 160 }), near = builder('near', { range: 90, cell: 80 });
  await signAtlas(ctx); mats.add('forestBark', { set: 'concrete', tint: 0x7a6858, streak: .6, moss: .9, porosity: .8, bump: 1.8, noGI: true });
  trail(ctx, mid, near, rocks); lookout(ctx, far, mid, near); pass(ctx, far, mid, near, rocks);
  const trees = placeTrees(R, variants, { extra, block, maxTop });
  /* 길 위에 떨어진 잎 */
  mats.atlas('forestLeaf', leafT.image, { rough: .5, fade: 0, streak: 0, alphaTest: .4, double: true, foliage: true, porosity: .5 }); const leaf = (x, y, z, L, a, lift = 0) => { const c = Math.cos(a) * L / 2, q = Math.sin(a) * L / 2, k = r.int(0, 15), u = .75 + (k % 4) / 16, v = (3 - (k >> 2)) / 16, e = .004, t = r.range(.3, .8); near.raw('forestLeaf', [x - c + q, y, z - q - c, x + c + q, y + lift, z + q - c, x + c - q, y + .012 + lift, z + q + c, x - c - q, y + .006, z - q + c], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [u + e, v + e, u + .0625 - e, v + e, u + .0625 - e, v + .0625 - e, u + e, v + .0625 - e], [0, 2, 1, 0, 3, 2], { gi: false, wear: .5, seed: .4 }, [t, t, t, t, t, t, t, t, t, t, t, t]); };
  const mn = R.roads.main_n; for (let i = 0; i < 5200; i++) { const s = r.range(230, mn.len - 4), p = R.along('main_n', s), cl = .5 + .5 * Math.sin(s * .21) * Math.sin(s * .057 + 1); if (!r.chance(.25 + .75 * cl)) continue; const o = r.pick([-1, 1]) * (3.75 - Math.abs(r() + r() - 1) * (r.chance(.25) ? 3.7 : 1.1)), hw = 3.8; leaf(p.x + p.nx * o, p.y + .02 + .018 * (hw - Math.abs(o)) + .004, p.z + p.nz * o, r.range(.06, .15), r() * 6.28, r.range(0, .025)); }
  for (let i = 0; i < 900; i++) { const p = R.along('trail', r.range(1, 228)), o = r.range(-1.1, 1.1), x = p.x + p.nx * o, z = p.z + p.nz * o; leaf(x, R.height(x, z) + .006, z, r.range(.06, .13), r() * 6.28, r.range(0, .03)); }
  /* 산길 가 굵은 줄기만 부딪힌다 */
  let n = 0; const tp = R.roads.trail.p; for (let j = Math.floor(-600 / CH); j <= Math.floor(-520 / CH); j++) for (let i = 0; i <= Math.floor(200 / CH); i++) { const c = trees[i + '|' + j]; if (c) for (let k = 0; k < c.n && n < 230; k++) { const x = c.A[k * 4], z = c.A[k * 4 + 2], s = c.A[k * 4 + 3]; if (tp.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 49)) { b.collider(x - .17 * s, c.A[k * 4 + 1] - .3, z - .17 * s, x + .17 * s, c.A[k * 4 + 1] + 3, z + .17 * s); n++; } } }
  ctx.mount('forest', { variants, leaf: leafT, rocks, trees });
}
