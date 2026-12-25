/* 걷는 판의 높이 함수는 스레드를 넘지 못하므로 평면 계수나 촘촘한 격자로 바꾼다. -99 는 '판 없음' */
const HOLE = -50;
export function packDeck(d) {
  if (typeof d.y !== 'function') return d; const f = d.y, W = d.w, D = d.d, { y, ...o } = d;
  { const n = Math.max(4, Math.ceil(W)), m = Math.max(4, Math.ceil(D)), a = f(0, 0), gx = (f(W / 2, 0) - f(-W / 2, 0)) / W, gz = (f(0, D / 2) - f(0, -D / 2)) / D; let flat = a > HOLE; for (let j = 0; flat && j <= m; j++) for (let i = 0; i <= n; i++) { const x = (i / n - .5) * W, z = (j / m - .5) * D; if (Math.abs(f(x, z) - a - gx * x - gz * z) > .002) { flat = false; break; } } if (flat) return { ...o, plane: [a, gx, gz] }; }
  const st = (v) => Math.max(1, Math.ceil(v / (v > 60 ? .5 : .25))), nx = st(W), nz = st(D), H = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[k++] = f((i / nx - .5) * W, (j / nz - .5) * D);
  return { ...o, grid: { nx, nz, H } };
}
export function openDeck(d) {
  if (d.plane) { const [a, gx, gz] = d.plane; return { ...d, y: (x, z) => a + gx * x + gz * z }; }
  if (d.grid) { const { nx, nz, H } = d.grid, w = nx + 1; return { ...d, y: (x, z) => { const fx = Math.min(nx, Math.max(0, (x / d.w + .5) * nx)), fz = Math.min(nz, Math.max(0, (z / d.d + .5) * nz)), i = Math.min(nx - 1, fx | 0), j = Math.min(nz - 1, fz | 0), a = fx - i, b = fz - j, k = j * w + i, p = H[k], q = H[k + 1], r = H[k + w], s = H[k + w + 1]; if (p > HOLE && q > HOLE && r > HOLE && s > HOLE) return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b; return b < .5 ? (a < .5 ? p : q) : a < .5 ? r : s; } }; }
  return d;
}
