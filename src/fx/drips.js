/* 처마·전선의 선분을 물방울이 떨어지는 점으로 나눈다. A: x,y,z,위상  B: 닿는 높이, 주기. 별도 스레드에서도 돈다 */
export function dripPoints(drips, region, r) {
  const A = [], B = []; for (const d of drips) { const n = Math.max(1, Math.round(d.a.distanceTo(d.b) * 2.6 * d.rate)); for (let i = 0; i < n; i++) { const t = (i + r()) / n, x = d.a.x + (d.b.x - d.a.x) * t, y = d.a.y + (d.b.y - d.a.y) * t, z = d.a.z + (d.b.z - d.a.z) * t; A.push(x, y, z, r()); B.push(region.ground(x, z, y), .7 + 2.6 * r() * r()); } }
  const max = 60000; return { A: Float32Array.from(A.slice(0, max * 4)), B: Float32Array.from(B.slice(0, max * 2)) };
}
