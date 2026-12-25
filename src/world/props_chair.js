import { kit } from './props_kit.js';
/* 사무용 회전의자 공용 모델. 원점 = 바닥 가운데, 앞 = +z. 모든 부재는 바닥의 바퀴까지 이어진다.
   o: color 천 색 · frame 뼈대 색 · age 0~1(찢김·처짐) · arms 팔걸이 · h 앉는 면 높이 · lost 빠진 바퀴 번호 */
const PI2 = Math.PI * 2;
export function swivelBase(b, o = {}) {
  const K = kit(b), D = { color: o.frame ?? 0x1f1f1e, wear: .8, gi: false }, h = o.h ?? .43, R = o.R ?? .27;
  K.lathe('plastic', 0, 0, 0, 'y', [[0, .075], [.045, .075], [.048, .125], [.03, .135], [0, .135]], 12, { ...D, c: [0, .105, 0] });
  for (let i = 0; i < 5; i++) { b.push({ ry: i / 5 * PI2 + (o.spin ?? .3) });
    b.box('plastic', 0, .092, R * .52, .036, .026, R * .98, { ...D, rx: .09 }); b.cyl('steel', [0, .085, R], [0, .045, R], .006, .006, 6, { gi: false, wear: .7 });
    if (o.lost !== i) { b.push({ y: .027, z: R, ry: i * 1.9 }); for (const s of [-1, 1]) b.cyl('rubber', [s * .006, 0, -.012], [s * .024, 0, -.012], .027, .027, 12, { color: 0x3a3936, gi: false }); b.box('plastic', 0, .018, -.004, .012, .04, .034, D); b.box('plastic', 0, .031, -.010, .05, .012, .05, D); b.pop(); }
    b.pop(); }
  b.cyl('plastic', [0, .13, 0], [0, h * .72, 0], .026, .024, 10, D); b.cyl('chrome', [0, h * .70, 0], [0, h - .02, 0], .014, .014, 10, { gi: false }); // 덮개 + 가스봉
  b.box('metal', 0, h - .015, -.01, .17, .03, .2, D); b.cyl('steel', [.07, h - .015, .02], [.24, h - .02, .03], .006, .006, 6, { gi: false }); b.box('plastic', .245, h - .02, .03, .04, .016, .026, D); // 받침쇠, 높이 손잡이
}
export function officeChair(b, r, o = {}) {
  const K = kit(b), h = o.h ?? .43, age = o.age ?? .6, D = { color: o.frame ?? 0x1f1f1e, wear: .8, gi: false }, C = { color: o.color ?? 0x4a4038, wear: .55 + age * .4, gi: false }, tilt = -.13 - age * .06;
  swivelBase(b, { ...o, h });
  b.box('plastic', 0, h + .005, .01, .42, .02, .42, D); K.blob('fabric', 0, h + .055, .01, .48, .1, .47, .42, { ...C, disp: age > .5 ? (x, y, z) => 1 - (y > 0 ? .16 * Math.max(0, 1 - x * x - z * z) : 0) : undefined });
  // 등받이: 좌판 밑에서 꺾여 올라오는 납작쇠에 붙는다
  b.tube('metal', [[0, h - .012, -.04], [0, h - .012, -.22], [0, h + .03, -.275], [0, h + .15, -.285], [0, h + .42, -.285 + tilt * .27]], .015, 7, { ...D, caps: true });
  b.push({ y: h + .36, z: -.262, rx: tilt }); b.box('plastic', 0, 0, -.014, .38, .40, .022, D); K.blob('fabric', 0, 0, .022, .43, .45, .085, .42, C); b.pop();
  if (age > .7) { b.push({ x: .06, y: h + .098, z: .1, ry: .5 }); K.blob('fabric', 0, 0, 0, .15, .018, .09, .8, { color: 0xb59a5c, wear: .9, gi: false, nu: 10, nv: 5 }); b.pop(); } // 터져 나온 스펀지
  if (o.arms !== false) for (const s of [-1, 1]) { if (o.arms === s) continue; b.tube('metal', [[s * .10, h - .01, .03], [s * .262, h - .008, .03], [s * .285, h + .03, .025], [s * .285, h + .20, 0]], .011, 6, D); K.blob('plastic', s * .285, h + .212, .01, .062, .034, .27, .4, { ...D, nu: 12, nv: 6 }); }
}
