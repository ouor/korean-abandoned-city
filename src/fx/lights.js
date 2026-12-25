import { G } from '../core/glsl.js';
/* 살아 있는 조명의 깜빡임과 번개 */
export class Lights {
  constructor() { this.lamp = { v: 1, on: true, t: 2 }; this.sign = { v: 1, t: 0 }; this.next = 14; this.strokes = []; this.flash = 0; this.onThunder = null; this.auto = !new URLSearchParams(location.search).has('shot'); }
  strike(power = 1) { const a = Math.random() * 1.6 - .8 - Math.PI / 2; G.uFlashDir.value.set(Math.cos(a), .38, Math.sin(a)).normalize(); const n = 2 + Math.floor(Math.random() * 3); let t = 0; for (let i = 0; i < n; i++) { this.strokes.push({ t, p: power * (.45 + .55 * Math.random()) }); t += .05 + Math.random() * .16; } this.onThunder?.(1.6 + Math.random() * 3.5, power, G.uFlashDir.value.clone()); }
  update(dt, t) {
    const L = this.lamp; L.t -= dt; if (L.t < 0) { L.on = !L.on; const long = Math.random(); L.t = L.on ? (long < .45 ? 2.5 + Math.random() * 6 : .05 + Math.random() * .25) : (long < .12 ? .8 + Math.random() * 1.2 : .03 + Math.random() * .12); } L.v += ((L.on ? 1 : .03) - L.v) * Math.min(1, dt * (L.on ? 26 : 40));
    const S = this.sign; S.t -= dt; if (S.t < 0) { S.t = .03 + Math.random() * .11; const q = Math.sin(t * .7) * .5 + .5; S.v = Math.random() < .25 + .35 * q ? .12 + Math.random() * .3 : .75 + Math.random() * .3; }
    G.uLI.value.set(L.v * (.94 + .06 * Math.sin(t * 120)), S.v, .9 + .1 * Math.sin(t * 37) * Math.sin(t * 5.3), .92 + .08 * Math.sin(t * 90));
    if (this.auto) { this.next -= dt; if (this.next < 0) { this.next = 16 + Math.random() * 26; this.strike(.5 + Math.random() * .7); } } else if (this.hold) G.uLI.value.set(...this.hold);
    let f = 0; for (const s of this.strokes) { s.t -= dt; if (s.t < 0) { f += s.p * Math.exp(s.t * 11); } } this.strokes = this.strokes.filter(s => s.t > -.7); G.uFlash.value = f; G.uWind.value = .35 + .3 * Math.sin(t * .23) + .25 * Math.sin(t * .61 + 1);
  }
}
