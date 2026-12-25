export async function build({ b, layout: L }) {
  const ks = ['concrete', 'paint', 'brick', 'tile', 'granite', 'shutter', 'metal', 'alu', 'steel', 'rust', 'wood', 'fabric', 'plastic', 'carpaint', 'bag', 'dirt', 'mossy', 'roofGreen', 'floorIn', 'ceilIn', 'window', 'glass'];
  ks.forEach((k, i) => { const col = { paint: 0xd8cfae, metal: 0x4a7a6a, carpaint: 0x8a2a22, plastic: 0x2255aa, bag: 0x222222 }[k]; b.box(k, -11 + (i % 11) * 2.2, 1.1 + .14 + Math.floor(i / 11) * 2.3, 10, 2, 2, 1, { color: col, wear: .7 }); });
  for (const p of L.LOTS) { b.push({ x: p.x, y: .14, z: p.z, ry: p.ry }); b.box('paint', p.w / 2, p.floors * 1.65, -p.d / 2, p.w, p.floors * 3.3, p.d, { wear: .5 }); b.fill(0, 0, -p.d, p.w, p.floors * 3.3, 0); b.pop(); }
}
