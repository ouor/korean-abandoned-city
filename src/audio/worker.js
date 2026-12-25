import { make, NAMES } from './synth.js';
/* 합성은 몇백 ms 걸리므로 렌더 루프를 막지 않게 워커에서 만든다 */
onmessage = (e) => { for (const name of e.data.names ?? NAMES) { const v = make(name, e.data.sr); postMessage({ name, v }, [...new Set(v.flat().map((c) => c.buffer))]); } };
