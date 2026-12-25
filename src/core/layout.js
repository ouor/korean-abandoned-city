// 단위: 미터. +y 위. 중심 도로는 z축(플레이어는 -z 방향을 바라보고 시작), 교차로는 원점.
export const ROAD_HALF = 3.6;        // 중심 도로 반폭 (편도 1차선)
export const WALK_END = 6.2;         // 건물 전면선 (보도 3.6 ~ 6.2)
export const CROSS_HALF = 3.4;       // 교차 도로 반폭 (x축 방향)
export const CROSS_WALK_END = 5.8;
export const CURB_H = 0.14;          // 보도 높이
export const FLOOR_H = 3.3;
export const DEPTH = 13;             // 건물 깊이
export const LANE_X0 = -22.4, LANE_X1 = -19.4; // 서쪽 뒷골목(z축 방향)
export const REGION = { x0: -64, x1: 64, y0: -1, y1: 23, z0: -112, z1: 48 };

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  f(); f();
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (a) => a[Math.min(a.length - 1, Math.floor(f() * a.length))];
  f.chance = (p) => f() < p;
  return f;
}

/* 건물 필지. 로컬 좌표계: 원점 = 도로에서 마주 봤을 때 전면 좌하단(보도 높이 y=CURB_H),
   +x = 마주 본 사람의 오른쪽, +z = 도로 쪽(바깥), 건물 몸통은 z<0.
   origin/ry 로 월드 변환. w=전면폭, d=깊이. */
const lots = [];
let id = 0;
function lot(face, a, b, front, o = {}) {
  // face: 건물 전면이 바라보는 월드 방향
  const w = Math.abs(b - a), lo = Math.min(a, b), hi = Math.max(a, b);
  const F = { '+x': { ry: Math.PI / 2, p: [front, hi] }, '-x': { ry: -Math.PI / 2, p: [front, lo] }, '+z': { ry: 0, p: [lo, front] }, '-z': { ry: Math.PI, p: [hi, front] } }[face];
  const L = { id: id++, face, w, d: o.d ?? DEPTH, x: F.p[0], z: F.p[1], ry: F.ry, floors: o.floors ?? 4, detail: o.detail ?? 2, seed: 100 + id * 17, corner: o.corner ?? null, tag: o.tag ?? '', main: o.main ?? true };
  lots.push(L); return L;
}
function row(face, front, start, dir, list) {
  let z = start;
  for (const e of list) { if (e.gap) { z += dir * e.gap; continue; } const n = z + dir * e.w; lot(face, z, n, front, e); z = n; }
}
const C = CROSS_WALK_END;
// 서쪽(x<0) 북쪽 줄: 전면 +x. z=-5.8 부터 -z 로. 교차로 쪽 측면도 노출된다(corner).
row('+x', -WALK_END, -C, -1, [
  { w: 11, floors: 4, corner: 'left', tag: 'corner-pharmacy' },
  { w: 9, floors: 3, tag: 'open-exit' },        // 열린 폐점포 + 비상구 유도등
  { w: 9, floors: 5, tag: '' },
  { gap: 2.6 },                                  // 골목 z=-34.8 ~ -37.4
  { w: 12, floors: 4, tag: 'open' },
  { w: 9, floors: 3 }, { w: 10, floors: 5, tag: 'church' }, { w: 11, floors: 4 }, { w: 9, floors: 3, detail: 1 }, { w: 12, floors: 4, detail: 1 }, { w: 9, floors: 3, detail: 1 },
]);
row('-x', WALK_END, -C, -1, [
  { w: 10, floors: 5, corner: 'right', tag: 'corner' },
  { w: 9, floors: 4, tag: 'open' }, { w: 11, floors: 3, tag: '' }, { w: 9, floors: 4, tag: 'karaoke' }, // 지직거리는 노래방 간판
  { w: 10, floors: 5, tag: 'open' },
  { gap: 2.4 },
  { w: 10, floors: 3 }, { w: 12, floors: 4 }, { w: 9, floors: 5, detail: 1 }, { w: 10, floors: 3, detail: 1 }, { w: 9, floors: 4, detail: 1 },
]);
row('+x', -WALK_END, C, 1, [{ w: 10, floors: 3, corner: 'right', tag: 'corner' }, { w: 9, floors: 4, tag: 'open' }, { w: 11, floors: 5 }, { w: 9, floors: 3, detail: 1 }]);
row('-x', WALK_END, C, 1, [{ w: 11, floors: 4, corner: 'left', tag: 'corner' }, { w: 10, floors: 3, tag: '' }, { w: 9, floors: 4 }, { w: 11, floors: 5, detail: 1 }]);
// 교차 도로변 (모퉁이 건물 뒤쪽부터)
row('+z', -C, LANE_X0, -1, [{ w: 9, floors: 3 }, { w: 10, floors: 4 }, { w: 9, floors: 3, detail: 1 }, { w: 12, floors: 4, detail: 1 }].map(o => ({ ...o, main: false })));
row('-z', C, LANE_X0 + 3, -1, [{ w: 11, floors: 4 }, { w: 9, floors: 3 }, { w: 10, floors: 5, detail: 1 }, { w: 12, floors: 3, detail: 1 }].map(o => ({ ...o, main: false })));
row('+z', -C, WALK_END + DEPTH, 1, [{ w: 10, floors: 3 }, { w: 9, floors: 4 }, { w: 11, floors: 3, detail: 1 }, { w: 12, floors: 4, detail: 1 }].map(o => ({ ...o, main: false })));
row('-z', C, WALK_END + DEPTH, 1, [{ w: 9, floors: 4 }, { w: 11, floors: 3 }, { w: 10, floors: 4, detail: 1 }, { w: 12, floors: 5, detail: 1 }].map(o => ({ ...o, main: false })));
export const LOTS = lots;

export const ALLEYS = {
  west: { z0: -37.4, z1: -34.8, x0: LANE_X0, x1: -WALK_END },  // 중심도로 → 뒷골목
  east: { z0: -57.2, z1: -54.8, x0: WALK_END, x1: 21 },         // 막다른 골목
  lane: { x0: LANE_X0, x1: LANE_X1, z0: -100, z1: -C },         // 뒷골목(교차로 도로와 연결)
};

// 살아 있는 조명 4개. color는 선형 RGB, power는 최대 세기. 상태값은 매 프레임 갱신.
export const LIGHTS = [
  { name: 'streetlamp', pos: [-2.35, 6.55, -27.0], color: [1.0, 0.56, 0.22], power: 46, range: 26 },  // 깜빡이는 나트륨 가로등
  { name: 'karaoke', pos: [5.0, 4.55, -39.5], color: [1.0, 0.13, 0.32], power: 17, range: 18 },       // 지직거리는 노래방 돌출간판
  { name: 'exit', pos: [-15.6, 2.55, -19.6], color: [0.10, 1.0, 0.42], power: 3.6, range: 13 },         // 비상구 유도등(열린 점포 안쪽)
  { name: 'vending', pos: [-9.6, 1.35, -35.45], color: [0.62, 0.84, 1.0], power: 4.2, range: 11 },      // 골목 자판기
];

// 배수구(빗물받이): 연석 바로 옆 도로면
export const DRAINS = [[-3.35, -12], [3.35, -20], [-3.35, -33], [3.35, -47], [-3.35, -58], [3.35, -72], [-3.35, 14], [3.35, 22], [-14, -3.15], [15, 3.15]];

// 전신주 위치 [x, z]
export const POLES = [[-4.0, -8.2], [-4.0, -31.5], [-4.0, -53], [-4.0, -76], [-4.0, -100], [4.0, 9], [-4.0, 14], [-4.0, 34], [4.0, -20.5], [4.0, -64], [-24.5, -4.3], [-46, -4.3], [25, 4.3], [47, 4.3], [-22.0, -30], [-22.0, -55], [-22.0, -78]];

export function groundHeight(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax < ROAD_HALF || az < CROSS_HALF) return 0;
  if (x > ALLEYS.lane.x0 && x < ALLEYS.lane.x1 && z < -C) return 0.03;
  if (x < -WALK_END && x > LANE_X0 && z < -34.8 && z > -37.4) return 0.05;
  return CURB_H;
}
