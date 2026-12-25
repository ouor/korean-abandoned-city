/* 나무·덩굴 공용. plant: 다른 모듈이 심은 나무를 숲 체계(forest.js, 마지막에 만든다)에 넘겨 거리별 모습까지 함께 쓰게 한다. H 는 실제 높이(m) */
export const planted = [];
export function plant(b, x, y, z, kind, H, r) { const p = b.world(x, y, z); planted.push({ x: p.x, y: p.y, z: p.z, kind, H, yaw: r(), pick: r() }); }
/* 끝으로 갈수록 가늘어지는 한 줄기. 마디가 이어져 있고 양 끝이 막혀 있다 */
export function taper(b, mat, pts, rs, seg, o = {}) {
  const n = pts.length, P = [], N = [], U = [], I = []; let u = null, len = 0;
  const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], nr = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cr = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  for (let i = 0; i < n; i++) { const T = nr(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!u) u = nr(cr(Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0], T)); const k = u[0] * T[0] + u[1] * T[1] + u[2] * T[2]; u = nr([u[0] - T[0] * k, u[1] - T[1] * k, u[2] - T[2] * k]); const w = cr(T, u); if (i) len += Math.hypot(...sub(pts[i], pts[i - 1]));
    for (let j = 0; j <= seg; j++) { const a = j / seg * 6.28319, c = Math.cos(a), s = Math.sin(a), v = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s]; P.push(pts[i][0] + v[0] * rs[i], pts[i][1] + v[1] * rs[i], pts[i][2] + v[2] * rs[i]); N.push(...v); U.push(j / seg * 6.28 * rs[0], len); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const k = i * (seg + 1) + j, l = k + seg + 1; I.push(k, k + 1, l + 1, k, l + 1, l); }
  for (const [i, s] of [[0, -1], [n - 1, 1]]) { const k = P.length / 3, T = nr(sub(pts[i ? n - 1 : 1], pts[i ? n - 2 : 0])), m = i * (seg + 1); P.push(...pts[i]); N.push(T[0] * s, T[1] * s, T[2] * s); U.push(0, len); for (let j = 0; j < seg; j++) s > 0 ? I.push(k, m + j, m + j + 1) : I.push(k, m + j + 1, m + j); }
  b.raw(mat, P, N, U, I, o);
}
