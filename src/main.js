import * as THREE from 'three';
import { makeWarmup } from './core/warmup.js';
import '@fontsource/black-han-sans'; import '@fontsource/do-hyeon'; import '@fontsource/jua'; import '@fontsource/nanum-gothic/400.css'; import '@fontsource/nanum-gothic/800.css'; import '@fontsource/nanum-myeongjo'; import '@fontsource/nanum-myeongjo/800.css'; import '@fontsource/east-sea-dokdo'; import '@fontsource/gugi'; import '@fontsource/nanum-pen-script';
import * as layout from './core/layout.js';
import { Builder } from './core/builder.js';
import { makeTextures } from './core/textures.js';
import { Materials } from './core/materials.js';
import { GI } from './core/gi.js';
import { G } from './core/glsl.js';
import { Post } from './core/post.js';
import { Rain } from './fx/rain.js';
import { makeSky, bakeRainOcc, bakeEnv } from './core/sky.js';
import { Player } from './player.js';
import { makePuddle } from './core/puddle.js';
import { Lights } from './fx/lights.js';
import { loadRegion, SPOTS } from './region/region.js';
import { World } from './region/world.js';
import { makeMap } from './region/map.js';
import { Stream } from './stream/stream.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const MODS = Q.get('only') ? Q.get('only').split(',') : ['ground', 'buildings', 'signs', 'interiors', 'props', 'vehicles', 'vegetation', 'town_edge', 'station', 'river', 'farmland', 'village', 'expressway', 'reservoir', 'forest'];
const TOWN_MODS = ['ground', 'buildings', 'signs', 'interiors', 'props', 'vehicles', 'vegetation'], EDGE = 'town_edge'; // 읍내는 시작 전에 화면 스레드가, 나머지는 별도 스레드가 만든다
const canvas = $('#c'), shot = Q.has('shot');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: shot });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.autoClear = true;
const progress = (p, t) => { if (shot) console.log('[t]', p.toFixed(2), renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 7937).slice(0, 60)); $('#bar i').style.width = (p * 100).toFixed(0) + '%'; if (t) $('#msg').textContent = t; };
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; const camera = new THREE.PerspectiveCamera(74, 1, .09, 4200);
const wait = () => new Promise(r => setTimeout(r, 0));

async function boot() {
  const audit = Q.has('audit') && await import('./core/audit.js'); if (audit) audit.install(Builder);
  const t0 = performance.now(); progress(.04, '표면을 적시는 중'); await wait();
  const regionP = loadRegion(); const tex = makeTextures(renderer), mats = new Materials(tex);  progress(.12, '거리를 짓는 중'); await wait();
  const ctx = { THREE, Builder, builders: [], mats, layout, scene, camera, renderer, G, rng: layout.rng, updates: [], colliders: [], drips: [], emitters: [], cullers: [], loadFonts }; ctx.region = await regionP;
  /* 품질 검사와 ?only, ?single 은 모두 화면 스레드에서 만든다. 결과는 같다 */
  const split = !audit && !Q.has('only') && !Q.has('single'), stream = split ? new Stream(ctx, MODS.filter(n => !TOWN_MODS.includes(n)), async (n) => { const k = ctx.builders.length; await gather0(ctx, [n]); return ctx.builders.slice(k); }) : null;
  ctx.puddleAt = makePuddle(renderer, mats); await gather0(ctx, split ? TOWN_MODS : MODS);
  const rooms = layout.LOTS.filter(l => l.tag?.startsWith('open')); ctx.indoor = (p) => rooms.some(l => { const q = l.face === '+x' ? [l.x - p.x, l.z - p.z] : [p.x - l.x, p.z - l.z]; return q[0] > .15 && q[0] < l.d && q[1] > 0 && q[1] < l.w; });
  { const t = performance.now(); ctx.region.clearUnder(ctx.builders); if (Q.has('shot')) console.log('[t] clearUnder', (performance.now() - t | 0) + 'ms'); }
  const meshes = []; for (const b of ctx.builders) { meshes.push(...b.build(mats, scene)); ctx.colliders.push(...b.colliders); ctx.drips.push(...b.drips); ctx.emitters.push(...b.emitters); }
  if (stream) { stream.meshes = meshes; await stream.drain(EDGE); }
  if (audit && Q.get('audit') !== 'full') { // 품질 검사: 형상만 필요하므로 조명·셰이더 준비를 건너뛴다
    G.tRainOcc.value ??= tex.noise; const world = ctx.world = new World(ctx, meshes); for (const f of ctx.cullers) f(camera.position, 3000); audit.mark(mats); window.__app = { audit, Builder, scene, ctx, world, region: ctx.region }; window.__ready = true; return;
  }
  progress(.55, '빛이 스미는 길을 찾는 중'); await wait();
  const RG = layout.REGION, solid = meshes.filter(m => !mats.noGI(m.userData.key)), near = solid.filter(m => { const b = m.geometry.boundingBox; return b.max.x > RG.x0 && b.min.x < RG.x1 && b.max.z > RG.z0 && b.min.z < RG.z1; }); for (const m of solid) m.layers.enable(1); G.ground?.mesh.layers.enable(1); if (G.ground) G.ground.mesh.userData.range = 700;
  const gi = new GI(renderer); for (const m of near) gi.addMesh(m, mats.avg(m.userData.key)); for (const b of ctx.builders) for (const f of b.fills) gi.fill(f.box, f.color); gi.upload(layout.groundHeight); gi.vox = null; progress(.68); await wait();
  bakeRainOcc(renderer, scene, near, layout);
  const world = ctx.world = new World(ctx, meshes); const sky = makeSky(scene), lights = new Lights(ctx), rain = new Rain(ctx), post = new Post(renderer, scene, camera, ctx), player = new Player(camera, ctx, canvas); rain.attach(post, camera, ctx.drips.filter(d => !d.cut)); if (shot) post.lens.value = +(Q.get('lens') ?? 0);
  for (let i = 0; i < 6; i++) { for (let k = 0; k < 6; k++) gi.update(80, i ? .3 : 1, 40); renderer.getContext().finish?.(); progress(.7 + i * .03, '빛이 스미는 길을 찾는 중'); await wait(); }
  const resize = () => { const w = +Q.get('w') || innerWidth, h = +Q.get('h') || innerHeight; post.resize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  /* 먼 지역의 설치 창구. 형상은 이미 거의 다 와 있지만 셰이더 준비가 길어서, 시작 단추를 먼저 띄우고 그 뒤에 넣는다 */
  let heard = 0, rush = false, warm = null, audio = null, running = false; const eye = { x: 0, z: 0, yaw: 0, pitch: 0, t: 0 };
  if (stream) {
    const falls = () => { for (const f of stream.falls?.splice(0) ?? []) rain.addDrips(f); }, wake = (o) => { if (warm?.isNew(o)) warm.one(o); };
    stream.live = { meshes: (L) => { for (const m of L) { if (!mats.noGI(m.userData.key)) m.layers.enable(1); wake(m); } world.add(L); }, boxes: (L) => player.addBoxes(L), drips: falls,
      mounted: () => { world.dirty = true; if (warm) scene.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && !(o.isInstancedMesh && !o.count) && o.layers.test(camera.layers)) wake(o); }); },
      sound: () => { if (audio && heard !== ctx.emitters.length) { heard = ctx.emitters.length; audio.refresh(); } },
      /* 새 셰이더를 준비하면 화면이 잠깐 멎는다. 플레이 중에는 2.5초 넘게 멈춰 있거나, 그 지역에 다가갔거나, 지도에서 고른 때만 한다 */
      hold: (key) => { if (!warm || !running || rush || key && mats.cache.has(key)) return false; const p = player.pos, n = performance.now(); if (Math.abs(p.x - eye.x) + Math.abs(p.z - eye.z) > .05 || Math.abs(player.yaw - eye.yaw) + Math.abs(player.pitch - eye.pitch) > .02) Object.assign(eye, { x: p.x, z: p.z, yaw: player.yaw, pitch: player.pitch, t: n }); return n - eye.t < 2500 && p.x > -230 && p.x < 226 && p.z > -150 && p.z < 136; } }; falls();
    player.fence = (x, z) => !stream.done && (x < -300 || x > 296 || z < -220 || z > 206);
  }
  progress(.88, '비를 뿌리는 중'); await wait(); renderer.setRenderTarget(post.main); await renderer.compileAsync(scene, camera); await renderer.compileAsync(post.overlay, camera); renderer.setRenderTarget(null); progress(.95); await wait(); camera.position.set(0, 4, -30); world.update(0, camera, true); bakeEnv(renderer, scene, [0, 4, -30]); for (const u of G.reflect) u.uPlanarOn.value = 0;
  const clock = { t: 0, last: performance.now() }; let frames = 0, fpsT = 0, fps = 0;
  const step = (dt) => { clock.t += dt; G.uTime.value = clock.t % 3600; G.uFrame.value++; lights.update(dt, clock.t); if (!shot) player.update(dt); for (const u of ctx.updates) u(dt, clock.t); camera.updateMatrixWorld(); world.update(dt, camera); rain.update(dt, camera); audio?.update(dt, camera, player); if (world.gi) gi.update(gi.sweep < 40 ? 24 : 8, .06, 40); renderer.info.reset(); post.render(dt); };
  const loop = () => { if (stream && !stream.done) stream.pump(rush ? 40 : running ? 3 : 12); const n = performance.now(), dt = Math.min(.05, (n - clock.last) / 1000); clock.last = n; step(dt); frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; } if (!running && warm.far.length && frames % 6 === 5) warm.one(warm.far.shift()); requestAnimationFrame(loop); };
  $('#go').addEventListener('click', async () => { $('#start').classList.add('off'); $('#hud').hidden = false; running = true; player.lock(); if (!audio) { try { const { AudioWorld } = await import('./audio/audio.js'); audio = new AudioWorld(ctx); heard = ctx.emitters.length; lights.onThunder = (d, i, dir) => audio.thunder?.(d, i, dir); player.onStep = (s) => audio.step?.(s); } catch (e) { console.error('audio', e); } } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyH') $('#hud').hidden = !$('#hud').hidden; if (e.code === 'KeyM') audio?.toggleMute?.(); if (/^Digit[123]$/.test(e.code)) { post.setQuality(+e.code[5]); resize(); } });
  setInterval(() => { const d = new Date(); $('#rec').textContent = 'REC'; $('#clock').textContent = d.toLocaleString('sv') + '\nCAM 02'; }, 500);
  warm = makeWarmup(renderer, scene, camera, post.main);
  for (let i = 0; i < warm.near.length; i++) { warm.one(warm.near[i]); if (i % 3 === 2) { warm.flush(); progress(.95 + .045 * i / warm.near.length, '빗물을 입히는 중'); await wait(); } }
  if (stream && (shot || Q.has('all'))) await stream.drain();
  step(0); warm.flush(); progress(1, '준비되었습니다.'); $('#go').hidden = false; $('#bar').style.visibility = 'hidden';
  const map = makeMap({ spots: SPOTS, region: ctx.region, player, ready: (s) => stream && !stream.done && s.id !== 'town' ? (rush = true, stream.until().then(() => { rush = false; })) : null, onGo: (s) => { const p = player; p.pos.set(s.x, 0, s.z); p.y = ctx.region.ground(s.x, s.z, s.y !== undefined ? s.y + .5 : 1e9); p.yaw = p.sy = s.yaw * Math.PI / 180; p.pitch = p.sp = 0; p.vel.set(0, 0, 0); camera.position.set(s.x, p.y + 1.62, s.z); post.cut(); world.update(0, camera, true); player.lock(); } });
  if (audit) audit.mark(mats);
  window.__app = { audit, stream, all: stream ? stream.until() : Promise.resolve(), THREE, world, map, region: ctx.region, scene, camera, renderer, post, gi, G, player, ctx, lights, rain, step, get fps() { return fps; }, loadMs: performance.now() - t0, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, fps, load: window.__app.loadMs }) };
  /* 스크린샷용: 위치/각도 고정 후 n프레임 진행 */
  window.__view = async (x, y, z, yaw, pitch = 0, n = 40, fov) => { if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.position.set(x, y, z); camera.rotation.set(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'); post.cut?.(); world.update(0, camera, true); for (let i = 0; i < n; i++) { step(1 / 60); if (i % 8 === 7) await wait(); } return window.__app.info(); };
  if (shot) { $('#start').style.display = 'none'; window.__ready = true; } else requestAnimationFrame(loop);
}
async function gather0(ctx, names) { const { gather } = await import('./core/gather.js'); await gather(names, ctx, (p) => progress(.12 + p * .4)); }
/* 캔버스에 쓰기 전에 한글 글꼴 조각을 불러온다: await ctx.loadFonts(전체문자열) */
async function loadFonts(text, fams = ['Black Han Sans', 'Do Hyeon', 'Jua', 'Nanum Gothic', '800 Nanum Gothic', 'Nanum Myeongjo', '800 Nanum Myeongjo', 'East Sea Dokdo', 'Gugi', 'Nanum Pen Script']) { await Promise.all(fams.map(f => { const w = f.startsWith('800 ') ? '800 ' : ''; return document.fonts.load(`${w}32px "${f.replace('800 ', '')}"`, text).catch(() => 0); })); }
boot().catch(e => { console.error(e); $('#msg').textContent = '이 브라우저에서 장면을 시작하지 못했습니다. WebGL2를 지원하는 최신 브라우저로 열어 주세요.'; window.__ready = true; window.__fail = String(e); });
