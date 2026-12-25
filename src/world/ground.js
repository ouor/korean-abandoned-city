import * as THREE from 'three';
export async function build({ b, layout: L }) { b.box('asphalt', 0, -.05, -30, 7.2, .1, 170, { gi: false }); b.box('asphalt', 0, -.052, 0, 130, .1, 6.8, { gi: false }); for (const s of [-1, 1]) for (const [a, c] of [[-116, -3.4], [3.4, 52]]) b.box('paver', s * 35.6, .07, (a + c) / 2, 64, .14, c - a, { gi: false }); }
