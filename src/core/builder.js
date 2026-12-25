import * as THREE from 'three';
/* 정적 지오메트리 빌더. 재질키 × 공간청크별로 병합한다. 좌표는 미터, UV는 기본적으로 미터 단위.
   opts 공통: color(sRGB hex, 틴트) · wear(0~1 노후도) · seed(0~1) · emit(조명번호 0~3) · emitPow(0~1)
             · gi(false면 GI 복셀에서 제외) · uv:[u0,v0,u1,v1] · uvScale · rx,ry,rz */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);
class Grow {
  constructor(T, n) { this.T = T; this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  view() { return this.a.slice(0, this.n); }
}
class Bucket {
  constructor(key) { this.key = key; this.pos = new Grow(Float32Array, 3072); this.nrm = new Grow(Int8Array, 4096); this.uv = new Grow(Float32Array, 2048); this.col = new Grow(Uint8Array, 4096); this.aux = new Grow(Uint8Array, 4096); this.idx = new Grow(Uint32Array, 4096); this.gi = new Grow(Uint8Array, 2048); this.nv = 0; }
}

export class Builder {
  /* o.range: 이 거리(m)보다 멀면 그리지 않는다. o.cell: 병합 청크 크기 */
  constructor(name = '', o = {}) { this.name = name; this.range = o.range; this.cell = o.cell ?? 40; this.stack = [new THREE.Matrix4()]; this.nm = [new THREE.Matrix3()]; this.buckets = new Map(); this.colliders = []; this.drips = []; this.fills = []; this.emitters = []; this.cast = true; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(t = {}) {
    let M; if (t.isMatrix4) M = t; else { _e.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ'); _q.setFromEuler(_e); const s = t.s ?? 1; M = _m.compose(_v.set(t.x || 0, t.y || 0, t.z || 0), _q, s.isVector3 ? s : _s.set(s, s, s)); }
    const r = this.m.clone().multiply(M); this.stack.push(r); this.nm.push(new THREE.Matrix3().getNormalMatrix(r)); return this;
  }
  pop() { this.stack.pop(); this.nm.pop(); return this; }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  _b(mat, wx, wz) { const k = mat + '|' + Math.floor(wx / this.cell) + '|' + Math.floor(wz / this.cell); let b = this.buckets.get(k); if (!b) { b = new Bucket(mat); this.buckets.set(k, b); } return b; }
  /* 저수준: 정점 배열 추가. P,N: [x,y,z]*n, UV:[u,v]*n, I: 인덱스 */
  raw(mat, P, N, UV, I, o = {}, C = null) {
    const M = this.m, NM = this.nm[this.nm.length - 1], n = P.length / 3; if (!n) return;
    _v.set(P[0], P[1], P[2]).applyMatrix4(M); const b = this._b(mat, _v.x, _v.z);
    b.pos.need(n * 3); b.nrm.need(n * 4); b.uv.need(n * 2); b.col.need(n * 4); b.aux.need(n * 4); b.gi.need(n); b.idx.need(I.length);
    _c.set(o.color ?? 0xffffff); const cr = _c.r, cg = _c.g, cb = _c.b;
    const a0 = Math.round((o.wear ?? 0.5) * 255), a1 = Math.round((o.seed ?? Math.random()) * 255), a2 = o.emit === undefined ? 0 : o.emit + 1, a3 = Math.round((o.emitPow ?? 1) * 255), g = o.gi === false ? 0 : 1, us = o.uvScale ?? 1;
    const base = b.nv; if (Builder.audit) Builder.audit(this, b, base, n, b.idx.n, I.length); // 품질 검사(core/audit.js)
    for (let i = 0; i < n; i++) {
      _v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(M); b.pos.a[b.pos.n++] = _v.x; b.pos.a[b.pos.n++] = _v.y; b.pos.a[b.pos.n++] = _v.z;
      _n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(NM).normalize(); b.nrm.a[b.nrm.n++] = _n.x * 127; b.nrm.a[b.nrm.n++] = _n.y * 127; b.nrm.a[b.nrm.n++] = _n.z * 127; b.nrm.n++;
      b.uv.a[b.uv.n++] = UV[i * 2] * us; b.uv.a[b.uv.n++] = UV[i * 2 + 1] * us;
      // 정점색은 sqrt 인코딩(셰이더에서 제곱)
      const r = C ? C[i * 3] : 1, gg = C ? C[i * 3 + 1] : 1, bb = C ? C[i * 3 + 2] : 1;
      b.col.a[b.col.n++] = Math.sqrt(Math.min(1, cr * r)) * 255; b.col.a[b.col.n++] = Math.sqrt(Math.min(1, cg * gg)) * 255; b.col.a[b.col.n++] = Math.sqrt(Math.min(1, cb * bb)) * 255; b.col.a[b.col.n++] = 255;
      b.aux.a[b.aux.n++] = a0; b.aux.a[b.aux.n++] = a1; b.aux.a[b.aux.n++] = a2; b.aux.a[b.aux.n++] = a3; b.gi.a[b.gi.n++] = g;
    }
    for (let i = 0; i < I.length; i++) b.idx.a[b.idx.n++] = I[i] + base;
    b.nv += n;
  }
  /* 중심(cx,cy,cz) 크기(w,h,d) 박스. o.skip: 생략할 면 문자열 (r l t b f k) = +x -x +y -y +z(front) -z(back) */
  box(mat, cx, cy, cz, w, h, d, o = {}) {
    const rot = o.rx || o.ry || o.rz; if (rot) { this.push({ x: cx, y: cy, z: cz, rx: o.rx, ry: o.ry, rz: o.rz }); cx = cy = cz = 0; }
    const X = w / 2, Y = h / 2, Z = d / 2, P = [], N = [], U = [], I = [], sk = o.skip || '';
    const F = (n, a, b, c, e, uw, uh, uo, vo) => { const k = P.length / 3; for (const p of [a, b, c, e]) P.push(cx + p[0], cy + p[1], cz + p[2]); for (let i = 0; i < 4; i++) N.push(...n); if (o.uv) U.push(o.uv[0], o.uv[1], o.uv[2], o.uv[1], o.uv[2], o.uv[3], o.uv[0], o.uv[3]); else U.push(uo, vo, uo + uw, vo, uo + uw, vo + uh, uo, vo + uh); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    if (!sk.includes('f')) F([0, 0, 1], [-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z], w, h, cx - X, cy - Y);
    if (!sk.includes('k')) F([0, 0, -1], [X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], w, h, cx - X, cy - Y);
    if (!sk.includes('r')) F([1, 0, 0], [X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z], d, h, cz - Z, cy - Y);
    if (!sk.includes('l')) F([-1, 0, 0], [-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], d, h, cz - Z, cy - Y);
    if (!sk.includes('t')) F([0, 1, 0], [-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z], w, d, cx - X, cz - Z);
    if (!sk.includes('b')) F([0, -1, 0], [-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], w, d, cx - X, cz - Z);
    this.raw(mat, P, N, U, I, o); if (rot) this.pop();
  }
  /* 앞면(+z)을 보는 사각형. 중심 기준. o.double 이면 뒷면도 */
  plane(mat, cx, cy, cz, w, h, o = {}) {
    this.push({ x: cx, y: cy, z: cz, rx: o.rx, ry: o.ry, rz: o.rz }); const X = w / 2, Y = h / 2, uv = o.uv || [cx - X, cy - Y, cx + X, cy + Y];
    const U = [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]];
    this.raw(mat, [-X, -Y, 0, X, -Y, 0, X, Y, 0, -X, Y, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], U, [0, 1, 2, 0, 2, 3], o);
    if (o.double) this.raw(mat, [-X, -Y, -.002, X, -Y, -.002, X, Y, -.002, -X, Y, -.002], [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], U, [0, 2, 1, 0, 3, 2], o); this.pop();
  }
  /* 임의 사각형 p0..p3 반시계 (각 [x,y,z]) */
  quad(mat, p0, p1, p2, p3, o = {}) {
    const a = new THREE.Vector3(...p1).sub(_v.set(...p0)), b = new THREE.Vector3(...p3).sub(_v.set(...p0)); const n = a.clone().cross(b).normalize(), w = a.length(), h = b.length(), uv = o.uv || [0, 0, w, h];
    this.raw(mat, [...p0, ...p1, ...p2, ...p3], [n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], [0, 1, 2, 0, 2, 3], o);
  }
  /* 두 점 사이 원통(원뿔대) */
  cyl(mat, p0, p1, r0, r1 = r0, seg = 10, o = {}) {
    const A = new THREE.Vector3(...p0), B = new THREE.Vector3(...p1), ax = B.clone().sub(A), L = ax.length(); if (L < 1e-5) return; ax.divideScalar(L);
    const t = Math.abs(ax.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = t.clone().cross(ax).normalize(), v = ax.clone().cross(u), P = [], N = [], U = [], I = [], cir = Math.max(.05, 2 * Math.PI * Math.max(r0, r1));
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = u.x * c + v.x * s, ny = u.y * c + v.y * s, nz = u.z * c + v.z * s; for (const [Q, r, k] of [[A, r0, 0], [B, r1, L]]) { P.push(Q.x + nx * r, Q.y + ny * r, Q.z + nz * r); N.push(nx, ny, nz); U.push(i / seg * cir, k); } }
    for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    if (o.caps !== false) for (const [Q, r, s] of [[A, r0, -1], [B, r1, 1]]) { if (r < .004) continue; const k = P.length / 3; P.push(Q.x, Q.y, Q.z); N.push(ax.x * s, ax.y * s, ax.z * s); U.push(0, 0); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r; P.push(Q.x + u.x * c + v.x * d, Q.y + u.y * c + v.y * d, Q.z + u.z * c + v.z * d); N.push(ax.x * s, ax.y * s, ax.z * s); U.push(c, d); if (i < seg) s > 0 ? I.push(k, k + 1 + i, k + 2 + i) : I.push(k, k + 2 + i, k + 1 + i); } }
    this.raw(mat, P, N, U, I, o);
  }
  /* 점 목록을 따라가는 튜브 */
  tube(mat, pts, r, seg = 6, o = {}) {
    const n = pts.length, P = [], N = [], U = [], I = [], V = pts.map(p => p.isVector3 ? p : new THREE.Vector3(...p)); let len = 0; const u = new THREE.Vector3(), v = new THREE.Vector3(), t = new THREE.Vector3(); let prev = null;
    for (let i = 0; i < n; i++) {
      t.copy(V[Math.min(n - 1, i + 1)]).sub(V[Math.max(0, i - 1)]).normalize(); if (!prev) { u.set(0, 1, 0); if (Math.abs(t.y) > .9) u.set(1, 0, 0); u.cross(t).normalize(); } else { u.copy(prev).addScaledVector(t, -prev.dot(t)).normalize(); } prev = u.clone(); v.copy(t).cross(u); if (i) len += V[i].distanceTo(V[i - 1]);
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = u.x * c + v.x * s, y = u.y * c + v.y * s, z = u.z * c + v.z * s; P.push(V[i].x + x * r, V[i].y + y * r, V[i].z + z * r); N.push(x, y, z); U.push(j / seg * 6.28 * r, len); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const k = i * (seg + 1) + j, l = k + seg + 1; I.push(k, k + 1, l + 1, k, l + 1, l); }
    if (o.caps) for (const [e, s] of [[0, -1], [n - 1, 1]]) { const k = P.length / 3, q = V[e]; t.copy(V[e ? n - 1 : 1]).sub(V[e ? n - 2 : 0]).normalize().multiplyScalar(s); P.push(q.x, q.y, q.z); N.push(t.x, t.y, t.z); U.push(0, 0); for (let j = 0; j <= seg; j++) { const m = (e * (seg + 1) + j) * 3; P.push(P[m], P[m + 1], P[m + 2]); N.push(t.x, t.y, t.z); U.push(Math.cos(j / seg * 6.283) * r, Math.sin(j / seg * 6.283) * r); if (j < seg) s > 0 ? I.push(k, k + 1 + j, k + 2 + j) : I.push(k, k + 2 + j, k + 1 + j); } }
    this.raw(mat, P, N, U, I, o);
  }
  /* 처진 전선. sag=가운데 처짐(m). o.drip=true 이면 물방울 */
  cable(mat, p0, p1, sag = .5, r = .012, n = 14, o = {}) {
    const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - sag * 4 * t * (1 - t), p0[2] + (p1[2] - p0[2]) * t]); }
    this.tube(mat, pts, r, 4, { gi: false, ...o }); if (o.drip) this.drip(pts[Math.floor(n * .3)], pts[Math.floor(n * .7)]);
  }
  /* 임의 BufferGeometry 추가 (uv 없으면 0). 정점 color 속성 지원 */
  geo(mat, g, o = {}) {
    if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, uv = g.attributes.uv ? g.attributes.uv.array : new Float32Array(n * 2), I = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i);
    this.raw(mat, g.attributes.position.array, g.attributes.normal.array, uv, I, o, g.attributes.color ? g.attributes.color.array : null);
  }
  /* 로컬 박스 → 월드 AABB 충돌체 */
  collider(x0, y0, z0, x1, y1, z1) { const B = new THREE.Box3(); for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) B.expandByPoint(this.world(x, y, z)); this.colliders.push(B); }
  /* 비어 있지 않은(들어갈 수 없는) 건물 몸통을 GI 복셀에 꽉 채운다 */
  fill(x0, y0, z0, x1, y1, z1, color = 0x777770) { const B = new THREE.Box3(); for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) B.expandByPoint(this.world(x, y, z)); this.fills.push({ box: B, color }); }
  /* 물방울이 떨어지는 모서리 선분 */
  drip(p0, p1, rate = 1) { this.drips.push({ a: this.world(...(p0.toArray?.() ?? p0)), b: this.world(...(p1.toArray?.() ?? p1)), rate }); }
  /* 사운드 이미터: type = shutter|sign|carRoof|awning|gutter|puddle|metalRoof ... */
  sound(type, x, y, z, gain = 1) { this.emitters.push({ type, pos: this.world(x, y, z), gain }); }
  build(mats, scene) {
    const out = [];
    for (const b of this.buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.pos.view(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nrm.view(), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(b.uv.view(), 2)); g.setAttribute('color', new THREE.BufferAttribute(b.col.view(), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(b.aux.view(), 4, false));
      g.setIndex(new THREE.BufferAttribute(b.nv < 65536 ? new Uint16Array(b.idx.view()) : b.idx.view(), 1)); g.userData.gi = b.gi.view(); g.computeBoundingSphere(); g.computeBoundingBox();
      const mat = mats.get(b.key), mesh = new THREE.Mesh(g, mat); mesh.name = this.name + ':' + b.key; mesh.matrixAutoUpdate = false; mesh.userData.key = b.key; if (this.range) mesh.userData.range = this.range; if (mat.transparent) mesh.renderOrder = 10; mesh.updateMatrixWorld(); scene.add(mesh); out.push(mesh);
    }
    this.buckets.clear(); this.meshes = out; return out;
  }
}
