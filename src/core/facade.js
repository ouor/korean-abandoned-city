import { LOTS, FLOOR_H, rng } from './layout.js';
/* 건물 전면의 결정적(deterministic) 규격. buildings / signs / interiors 가 똑같이 참조한다.
   모두 필지 로컬 좌표(m): x 0..w, y 0=보도면, z=0 전면벽, +z 도로 쪽. */
const STYLES = [
  { mat: 'paint', colors: [0xcfc6ae, 0xb9b7ab, 0xc9b79a, 0xa9b0a6, 0xd2cdbf, 0xb7a08a, 0x9fa9ab] },
  { mat: 'tile', colors: [0xd8d2c4, 0xb99b80, 0xc4c6c2, 0x9d7f6a, 0xe0dccf] },
  { mat: 'brick', colors: [0xffffff, 0xe6d8cc] },
  { mat: 'granite', colors: [0xffffff, 0xd8cfc6] },
  { mat: 'concrete', colors: [0xffffff, 0xe6e4da] },
];
const cache = new Map();
export function facade(lot) {
  if (cache.has(lot.id)) return cache.get(lot.id);
  const r = rng(lot.seed * 31 + 7), w = lot.w, st = STYLES[[0, 1, 0, 2, 1, 0, 3, 1, 4, 0][(lot.id * 7 + 3) % 10]], color = r.pick(st.colors);
  const stairLeft = r.chance(.5), stairW = 1.35, m = .35;                       // 계단실 출입구
  const stair = { x0: stairLeft ? m : w - m - stairW, x1: stairLeft ? m + stairW : w - m };
  const a = stairLeft ? stair.x1 + .3 : m, b = stairLeft ? w - m : stair.x0 - .3, open = lot.tag.startsWith('open');
  const n = open ? 1 : (b - a > 7.2 ? 2 : (b - a > 5.6 && r.chance(.5) ? 2 : 1)), shops = [];
  for (let i = 0; i < n; i++) { const s = (b - a - (n - 1) * .3) / n, x0 = a + i * (s + .3); shops.push({ x0, x1: x0 + s, y0: 0, y1: 2.62, type: open ? 'open' : r.pick(['shutter', 'shutter', 'shutter', 'halfshutter', 'glass', 'boarded']), sign: { x0: x0 - .1, x1: x0 + s + .1, y0: 2.72, y1: 3.62, z: .28 } }); }
  const windows = [], bands = [], layoutKind = r.int(0, 2);
  for (let f = 1; f < lot.floors; f++) {
    const y = f * FLOOR_H, ws = []; if (layoutKind === 0) ws.push([m + .25, w - m - .25]); else { const k = layoutKind === 1 ? 2 : Math.max(2, Math.round(w / 2.9)), g = .55, s = (w - 2 * m - .3 - (k - 1) * g) / k; for (let i = 0; i < k; i++) ws.push([m + .15 + i * (s + g), m + .15 + i * (s + g) + s]); }
    for (const [x0, x1] of ws) windows.push({ floor: f, x0, x1, y0: y + .95, y1: y + 2.4, open: r.chance(.12), broken: r.chance(.2), grille: f === 1 && r.chance(.35) });
    if (r.chance(f === 1 ? .8 : .6)) { const full = r.chance(.6), x0 = full ? m : r.range(m, w * .3), x1 = full ? w - m : r.range(w * .65, w - m); bands.push({ floor: f, x0, x1, y0: y + 2.5, y1: y + 3.2, z: .22 }); } // 층별 가로형 간판
  }
  const projSide = stairLeft ? 0 : 1; // 돌출간판이 달리는 쪽(0=왼쪽 끝, 1=오른쪽 끝). 벽에서 z .12~1.05
  const proj = { x: projSide ? w - .28 : .28, z0: .12, z1: 1.02, y0: 3.75, y1: Math.max(5.2, lot.floors * FLOOR_H - .5) };
  const F = { lot, H: lot.floors * FLOOR_H, parapet: r.range(.7, 1.15), mat: st.mat, color, stair, shops, windows, bands, proj, layoutKind, hollow: { x0: open ? shops[0].x0 : 0, x1: open ? shops[0].x1 : 0, y0: 0, y1: 3.0, z0: -9, z1: 0 } };
  cache.set(lot.id, F); return F;
}
export const FACADES = () => LOTS.map(facade);
