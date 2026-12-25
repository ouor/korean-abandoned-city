/* D3D11(ANGLE)은 출력이 두 장인 셰이더를 링크할 때가 아니라 처음 그릴 때 컴파일한다.
   그대로 두면 시작 버튼이 뜬 뒤나 새 장소에 들어설 때 화면이 멈추므로, 재질마다 물체 하나를 미리 그려 둔다. */
export function makeWarmup(renderer, scene, camera, target) {
  const near = [], far = [], seen = new Set();
  scene.updateMatrixWorld(); const all = []; scene.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.layers.test(camera.layers)) all.push(o); });
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  for (const pass of [near, far]) for (const o of all) { if (seen.has(o.material) || (pass === near && !shown(o))) continue; if (o.isInstancedMesh && !o.count) continue; seen.add(o.material); pass.push(o); }
  const one = (o) => { const v = o.visible, f = o.frustumCulled, a = renderer.autoClear, kids = o.children; o.visible = true; o.frustumCulled = false; o.children = []; renderer.autoClear = false; renderer.setRenderTarget(target); renderer.render(o, camera); renderer.setRenderTarget(null); renderer.autoClear = a; o.visible = v; o.frustumCulled = f; o.children = kids; };
  const gl = renderer.getContext(), px = new Uint8Array(4), flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // 진행 막대가 실제 진척을 따라가게 한다
  return { near, far, one, flush, isNew: (o) => !seen.has(o.material) && !!seen.add(o.material) };
}
