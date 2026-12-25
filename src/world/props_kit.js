import * as THREE from 'three';
/* props / vehicles 공용 곡면 도구. 모든 함수는 Builder b 의 현재 변환 안에서 동작한다. */
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* 표 [[x,y],...] 를 단조에 가깝게 부드럽게 보간 */
export function table(T, lin = false) {
  return (x) => { const n = T.length; if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let i = 0; while (x > T[i + 1][0]) i++; const [x0, y0] = T[i], [x1, y1] = T[i + 1], h = x1 - x0, t = (x - x0) / h; if (lin) return lerp(y0, y1, t);
    const s = (y1 - y0) / h, sl = i ? (y0 - T[i - 1][1]) / (x0 - T[i - 1][0]) : s, sr = i < n - 2 ? (T[i + 2][1] - y1) / (T[i + 2][0] - x1) : s; const m0 = sl * s <= 0 ? 0 : 2 * sl * s / (sl + s), m1 = sr * s <= 0 ? 0 : 2 * sr * s / (sr + s);
    const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1; };
}
export function kit(b) {
  /* 매개 곡면 격자. fn(a,b)->[x,y,z], a,b∈0..1 (as/bs 로 직접 표본 지정 가능).
     o.c: 바깥 방향 기준점(법선이 이 점에서 멀어지게 자동 정렬), o.inward: 반대로, o.col(a,b,p)->밝기, o.map:[u0,v0,u1,v1] 아틀라스, o.mirror: x 대칭 복제, o.skip(i,j) */
  function grid(mat, na, nb, fn, o = {}) {
    const as = o.as || Array.from({ length: na + 1 }, (_, i) => i / na), bs = o.bs || Array.from({ length: nb + 1 }, (_, i) => i / nb), A = as.length, B = bs.length, P = new Float32Array(A * B * 3), U = new Float32Array(A * B * 2), I = [], C = o.col ? new Float32Array(A * B * 3) : null;
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const k = i * B + j, p = fn(as[i], bs[j]); P[k * 3] = p[0]; P[k * 3 + 1] = p[1]; P[k * 3 + 2] = p[2]; if (C) { const c = o.col(as[i], bs[j], p); if (c.length) { C[k * 3] = c[0]; C[k * 3 + 1] = c[1]; C[k * 3 + 2] = c[2]; } else C[k * 3] = C[k * 3 + 1] = C[k * 3 + 2] = c; } }
    const d = (p, q) => Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]);
    if (o.map) { const [u0, v0, u1, v1] = o.map; for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const k = i * B + j; U[k * 2] = lerp(u0, u1, as[i]); U[k * 2 + 1] = lerp(v0, v1, bs[j]); } }
    else { const mj = B >> 1, mi = A >> 1; let l = o.uo || 0; const La = [l]; for (let i = 1; i < A; i++) La.push(l += d(i * B + mj, (i - 1) * B + mj) || .001); l = o.vo || 0; const Lb = [l]; for (let j = 1; j < B; j++) Lb.push(l += d(mi * B + j, mi * B + j - 1) || .001); for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const k = i * B + j; U[k * 2] = La[i]; U[k * 2 + 1] = Lb[j]; } }
    for (let i = 0; i < A - 1; i++) for (let j = 0; j < B - 1; j++) { if (o.skip && o.skip(i, j)) continue; const k = i * B + j; I.push(k, k + B, k + B + 1, k, k + B + 1, k + 1); }
    mesh(mat, P, U, I, C, o); return P;
  }
  function normals(P, I) {
    const N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, c = I[t + 1] * 3, e = I[t + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[e] - P[a], vy = P[e + 1] - P[a + 1], vz = P[e + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, c, e]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
  }
  function mesh(mat, P, U, I, C, o = {}) {
    const N = normals(P, I);
    if (o.c) { let s = 0; const c = o.c; for (let i = 0; i < N.length; i += 3) s += N[i] * (P[i] - (c[0] ?? P[i])) + N[i + 1] * (P[i + 1] - (c[1] ?? P[i + 1])) + N[i + 2] * (P[i + 2] - (c[2] ?? P[i + 2])); if ((s < 0) !== !!o.inward) flip(N, I); } else if (o.flip) flip(N, I);
    b.raw(mat, P, N, U, I, o, C);
    if (o.double) { const n2 = N.slice(), i2 = I.slice(); flip(n2, i2); b.raw(mat, P, n2, U, i2, o, C); }
    if (o.mirror) { const p2 = Float32Array.from(P), n2 = N.slice(), i2 = I.slice(); for (let i = 0; i < p2.length; i += 3) { p2[i] *= -1; n2[i] *= -1; } for (let t = 0; t < i2.length; t += 3) { const q = i2[t]; i2[t] = i2[t + 1]; i2[t + 1] = q; } b.raw(mat, p2, n2, U, i2, o, C); if (o.double) { const n3 = n2.slice(), i3 = i2.slice(); flip(n3, i3); b.raw(mat, p2, n3, U, i3, o, C); } }
  }
  function flip(N, I) { for (let i = 0; i < N.length; i++) N[i] = -N[i]; for (let t = 0; t < I.length; t += 3) { const q = I[t]; I[t] = I[t + 1]; I[t + 1] = q; } }
  /* 곡면 위 띠. fn(a,b) 위의 경로 path[[a,b]..] 를 step 간격으로 따라 폭 w, 띄움 off */
  function ribbon(mat, fn, path, w, off, o = {}) {
    const pts = [], e = o.eps ?? .002, c = o.c || [0, 0, 0]; const n = o.n ?? 8; const Q = []; for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < n; k++) Q.push([lerp(path[i][0], path[i + 1][0], k / n), lerp(path[i][1], path[i + 1][1], k / n)]); Q.push(path[path.length - 1]);
    const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
    for (const q of Q) { const p = V(fn(q[0], q[1])), da = V(fn(q[0] + e, q[1])).sub(V(fn(q[0] - e, q[1]))), db = V(fn(q[0], q[1] + e)).sub(V(fn(q[0], q[1] - e))); const nn = da.cross(db).normalize(); if (nn.dot(p.clone().sub(V(c))) < 0) nn.negate(); pts.push([p, nn]); }
    const P = [], U = [], I = []; let L = 0; for (let i = 0; i < pts.length; i++) { const t = pts[Math.min(i + 1, pts.length - 1)][0].clone().sub(pts[Math.max(0, i - 1)][0]).normalize(), s = t.clone().cross(pts[i][1]).normalize(); if (i) L += pts[i][0].distanceTo(pts[i - 1][0]); for (const k of [-1, 0, 1]) { const p = pts[i][0].clone().addScaledVector(s, k * w / 2).addScaledVector(pts[i][1], off * (k === 0 && o.round ? 1 + o.round : 1)); P.push(p.x, p.y, p.z); U.push(L, (k + 1) * w / 2); } }
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 2; j++) { const k = i * 3 + j; I.push(k, k + 3, k + 4, k, k + 4, k + 1); }
    mesh(mat, Float32Array.from(P), Float32Array.from(U), I, null, { gi: false, ...o, c });
  }
  /* 초타원체: e 작을수록 각진 상자. 좌석·봉투·미러 등 */
  function blob(mat, cx, cy, cz, w, h, d, e = .4, o = {}) {
    const f = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p), nu = o.nu ?? 16, nv = o.nv ?? 8; const rot = o.rx || o.ry || o.rz; if (rot) { b.push({ x: cx, y: cy, z: cz, rx: o.rx, ry: o.ry, rz: o.rz }); cx = cy = cz = 0; }
    const e2 = o.e2 ?? e; const D = o.disp; grid(mat, nu, nv, (a, q) => { const t = a * Math.PI * 2, p = (q - .5) * Math.PI, c = f(Math.cos(p), e); let x = c * f(Math.cos(t), e2), y = f(Math.sin(p), e), z = c * f(Math.sin(t), e2); if (D) { const k = D(x, y, z); x *= k; y *= k; z *= k; } return [cx + x * w / 2, cy + y * h / 2, cz + z * d / 2]; }, { ...o, rx: 0, ry: 0, rz: 0, c: [cx, cy, cz] }); if (rot) b.pop();
  }
  /* 회전체: 축 'x'|'y'|'z' 중심 (cx,cy,cz), prof [[r, 축방향위치],...] */
  function lathe(mat, cx, cy, cz, axis, prof, seg = 24, o = {}) {
    const fn = (a, q) => { const i = Math.min(prof.length - 1, Math.round(q * (prof.length - 1))), t = a * Math.PI * 2, [r, h] = prof[i], x = Math.cos(t) * r, y = Math.sin(t) * r; return axis === 'x' ? [cx + h, cy + y, cz + x] : axis === 'y' ? [cx + x, cy + h, cz + y] : [cx + x, cy + y, cz + h]; };
    grid(mat, seg, prof.length - 1, fn, { c: [cx, cy, cz], ...o });
  }
  /* 모서리를 둥글린 상자(재질 uv는 미터) */
  const rbox = (mat, cx, cy, cz, w, h, d, o = {}) => blob(mat, cx, cy, cz, w, h, d, .16, { nu: 20, nv: 10, ...o });
  return { grid, mesh, ribbon, blob, lathe, rbox };
}
/* 결정적 의사 노이즈(구김) */
export function crumple(seed, amp = .25) { const k = [seed * 12.9 % 6.28, seed * 7.7 % 6.28, seed * 3.3 % 6.28]; return (x, y, z) => { let s = 0, a = 1, f = 2.1; for (let i = 0; i < 4; i++) { s += a * Math.sin(x * f + k[0] + i * 1.7 + Math.sin(y * f * 1.3 + k[1])) * Math.sin(z * f * 1.1 + k[2] + Math.sin(x * f * .9)) * Math.cos(y * f * .8 + k[1] + i); a *= .62; f *= 2.05; } return 1 + amp * s; }; }
/* 캔버스 셀 → uv */
export const cellUV = (W, H) => (x, y, w, h, pad = 1) => [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];
