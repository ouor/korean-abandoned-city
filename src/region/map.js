import planUrl from '../../docs/map.jpg';
/* 이동 지도(Tab). 도시계획도 위의 지점을 누르면 그 자리로 간다. */
export function makeMap({ spots, region, player, onGo, ready }) {
  const el = document.createElement('div'); el.id = 'map'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '이동 지도'); const x0 = -1130, z0 = -1010, w = 2260, h = 2260, pct = (x, z) => [((x - x0) / w * 100).toFixed(2) + '%', ((z - z0) / h * 100).toFixed(2) + '%'];
  el.innerHTML = `<div class="sheet"><img src="${planUrl}" alt="해원 일대 도시계획도">${spots.map((s, i) => { const [l, t] = pct(s.x, s.z); return `<button data-i="${i}" style="left:${l};top:${t}" title="${s.desc}"><b>${s.name}</b></button>`; }).join('')}<i class="me"></i></div><p>갈 곳을 고르세요. Tab이나 Esc로 닫습니다.</p>`;
  document.body.append(el); const me = el.querySelector('.me'), fade = document.createElement('div'); fade.id = 'fade'; document.body.append(fade);
  const show = (v) => { if (v && !player.active) return; el.hidden = !v; if (v) { document.exitPointerLock?.(); player.keys = {}; const [l, t] = pct(player.pos.x, player.pos.z); me.style.left = l; me.style.top = t; me.style.transform = `translate(-50%,-50%) rotate(${-player.yaw}rad)`; } };
  const go = (s) => { show(false); fade.className = 'on'; setTimeout(async () => { const w = ready?.(s); if (w) { fade.textContent = '그곳을 짓는 중입니다'; await w; fade.textContent = ''; } onGo(s); setTimeout(() => { fade.className = ''; }, 260); }, 240); };
  addEventListener('keydown', (e) => { if (e.code === 'Tab') { e.preventDefault(); show(el.hidden); } else if (e.code === 'Escape' && !el.hidden) show(false); }); el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(spots[+b.dataset.i]); }); return { show, go: (id) => go(spots.find(s => s.id === id)) };
}
