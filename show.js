/* Інтерактивний урок на весь екран: вчителька показує його в демонстрації екрана.
   Слайди лежать у базі (units.slides). Види: scale, talk, sort, mark, say, guess, gaps, ask, end */
window.lessonShow = ({ V, A, P, act, esc, bobik, ic, tpl, render, canSpeak, ui }) => {
const sl = () => tpl(ui().u).slides, sh = () => ui().sh, cur = () => sh().st[sh().i] ||= {};
const bold = (t, f = x => x) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b class="hot">$1</b>').replace(/\{(.+?)\}/g, (_, x) => f(x));
const mood = ['laugh', 'smile', 'wow', 'love', 'sleep', 'flop', 'cry', 'grr'];

const SL = {
  scale: (x, c) => `<div class="g4 scale">${(x.poses || mood).map((p, i) => `<button class="cardy ${c.on === i ? 'on' : ''}" ${act('sOn', { i })}>${bobik(p)}<span class="num">${i + 1}</span></button>`).join('')}</div>`,
  talk: (x, c) => `<div class="talk">${x.items.map((t, i) => `<button class="patch ${c.on === i ? 'on' : ''}" style="--c:${['var(--rose)', 'var(--beige)', 'var(--mauve)'][i % 3]}" ${act('sOn', { i })}>${bobik(x.poses?.[i] || 'think')}<span>${bold(t)}</span></button>`).join('')}</div>`,
  sort: (x, c) => { const n = x.items.filter((s, i) => s.a.includes(c[i])).length; return `<div class="labs">${x.labels.map((l, i) => `<button class="lab l${i} ${c.pick === l ? 'on' : ''}" data-lab="${esc(l)}" ${act('sPick', { l })}>${esc(l)}</button>`).join('')}<span class="cnt">${n} / ${x.items.length}</span></div>
    <div class="g2">${x.items.map((s, i) => { const v = c[i], ok = s.a.includes(v); return `<button class="line ${v ? ok ? 'y' : 'n' : ''}" data-drop="${i}" ${act('sDrop', { i })}><span>${bold(s.t)}</span>${v ? `<em class="lab l${x.labels.indexOf(v)}">${esc(v)}</em>` : '<em class="slot"></em>'}</button>`; }).join('')}</div>`; },
  mark: (x, c) => `<div class="col">${x.items.map((s, i) => { let n = 0; const good = x.items[i].match(/\{(.+?)\}/)[1]; return `<p class="line mk">${s.replace(/[{}]/g, '').split(/(\*\*.+?\*\*)/).map(p => p.startsWith('**') ? `<b class="hot">${esc(p.slice(2, -2))}</b>` : p.split(/(\s+)/).map(w => { if (!w.trim()) return w; const k = i + '-' + n++, at = w === good; return `<button class="wd ${c[k] ? at ? 'y' : 'n' : ''}" ${act('sMark', { k })}>${esc(w)}</button>`; }).join('')).join('')}</p>`; }).join('')}</div>`,
  say: x => `<div class="talk">${x.items.map((w, i) => `<div class="patch" style="--c:${['var(--rose)', 'var(--beige)', 'var(--mauve)'][i % 3]}"><b class="huge">${esc(w.w)}</b>${[['UK', w.uk, 'en-GB'], ['US', w.us, 'en-US']].map(([n, t, l]) => `<div class="pr"><b>${n}</b><span class="ipa">${esc(t)}</span>${canSpeak ? `<button class="ib" ${act('say', { t: w.w, l })} aria-label="${n}: ${esc(w.w)}">${ic('snd')}</button>` : ''}</div>`).join('')}</div>`).join('')}</div>`,
  guess: (x, c) => `<div class="g4">${x.items.map((g, i) => `<button class="cardy gs ${c[i] ? 'on' : ''}" ${act('sTog', { i })}>${g.c.map(t => `<span>${esc(t).replace('~', c[i] ? `<b class="hot">${esc(g.a)}</b>` : '<u></u>')}</span>`).join('')}</button>`).join('')}</div>`,
  gaps: (x, c) => `<div class="col">${x.items.map((g, i) => { const [a, b] = g.t.split('____'); return `<button class="line big2 ${c[i] ? 'y' : ''}" ${act('sTog', { i })}><span>${esc(a)}${c[i] ? `<b class="hot">${esc(g.a)}</b>` : '<u></u>'}${esc(b)}</span></button>`; }).join('')}</div>`,
  ask: (x, c) => c.on >= 0 ? `<button class="patch one" style="--c:var(--mauve)" ${act('sOn', { i: c.on })}>${bobik('ask')}<span>${esc(x.items[c.on])}</span></button>` : `<div class="g3">${x.items.map((q, i) => `<button class="cardy qc ${c['d' + i] ? 'seen' : ''}" ${act('sOn', { i })}><span class="num">${i + 1}</span><span>${esc(q)}</span></button>`).join('')}</div>`,
  end: x => `<div class="fin">${bobik('love')}<p>${esc(x.text)}</p></div>`
};
const canReveal = x => ['sort', 'mark', 'guess', 'gaps'].includes(x.k);
V.show = () => {
  const l = sl(), { i } = sh(), x = l[i], c = cur();
  return `<div class="stage"><header><div><h1>${esc(x.h)}</h1>${x.p ? `<p>${esc(x.p)}</p>` : ''}</div></header><main class="k-${x.k}">${SL[x.k](x, c)}</main>
  <footer><button class="ib" ${act('sGo', { d: -1 })} ${i ? '' : 'disabled'} aria-label="Попередній слайд">${ic('back')}</button><div class="dots">${l.map((s, n) => `<button class="${n === i ? 'on' : ''}" ${act('sTo', { n })} aria-label="Слайд ${n + 1}: ${esc(s.h)}"></button>`).join('')}</div><button class="ib" ${act('sGo', { d: 1 })} ${i < l.length - 1 ? '' : 'disabled'} aria-label="Наступний слайд">${ic('next')}</button>
  <span class="gr"></span>${canReveal(x) ? `<button class="btn lt" ${act('sKey')}>key</button>` : ''}<button class="ib" ${act('sNew')} aria-label="Почати слайд спочатку">${ic('undo')}</button><button class="ib ${sh().pen ? 'on' : ''}" ${act('sPen')} aria-pressed="${!!sh().pen}" aria-label="Олівець">${ic('pen')}</button><button class="ib" ${act('sFull')} aria-label="На весь екран">${ic('full')}</button><button class="ib" ${act('sExit')} aria-label="Закрити урок">${ic('x')}</button></footer></div>`;
};
P.full = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5';

/* олівець: окремий шар, щоб малюнок не зникав від перемальовування */
const pad = document.body.appendChild(document.createElement('canvas')); pad.id = 'pad'; pad.hidden = true;
// Якщо слайд не вміщається, трохи зменшуємо шрифт саме на ньому
const fit = () => { const m = document.querySelector('.stage main'); if (!m || innerWidth <= 760) return; m.style.fontSize = ''; const b = parseFloat(getComputedStyle(m).fontSize); for (let k = 1; k > .5 && (m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1); k -= .03) m.style.fontSize = b * k + 'px'; };
const penSync = () => { fit(); const on = ui().page === 'show' && sh().pen; pad.hidden = ui().page !== 'show'; pad.style.pointerEvents = on ? 'auto' : 'none'; };
const wipe = () => { const r = devicePixelRatio || 1; pad.width = innerWidth * r; pad.height = innerHeight * r; const g = pad.getContext('2d'); g.scale(r, r); g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#a8434f'; };
pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); const g = pad.getContext('2d'); g.beginPath(); g.moveTo(e.clientX, e.clientY); pad.onpointermove = m => { g.lineTo(m.clientX, m.clientY); g.stroke(); }; };
pad.onpointerup = pad.onpointercancel = () => { pad.onpointermove = null; };
addEventListener('resize', () => { if (ui().page === 'show') { wipe(); fit(); } });

const move = n => { const s = sh(); if (n < 0 || n >= sl().length) return 'no'; s.i = n; wipe(); return 'keep'; };
Object.assign(A, {
  show: d => { ui().u = d.u; ui().sh = { i: 0, st: {}, from: ui().page }; ui().page = 'show'; wipe(); document.documentElement.requestFullscreen?.().catch(() => {}); },
  sGo: d => move(sh().i + +d.d), sTo: d => move(+d.n),
  sOn: d => { const c = cur(), i = +d.i; c['d' + i] = 1; c.on = c.on === i ? -1 : i; return 'keep'; },
  sTog: d => { const c = cur(); c[d.i] = !c[d.i]; return 'keep'; },
  sPick: d => { const c = cur(); c.pick = c.pick === d.l ? '' : d.l; return 'keep'; },
  sDrop: d => { const c = cur(); if (c.pick) { c[d.i] = c.pick; c.pick = ''; } else delete c[d.i]; return 'keep'; },
  sMark: d => { const c = cur(); c[d.k] = !c[d.k]; return 'keep'; },
  sKey: () => { const x = sl()[sh().i], c = cur(); c.pick = '';
    x.items.forEach((s, i) => { if (x.k === 'sort') c[i] = s.a[0]; else if (x.k !== 'mark') c[i] = true; else { const g = s.match(/\{(.+?)\}/)[1]; s.replace(/[{}]/g, '').replace(/\*\*.+?\*\*/g, '').split(/\s+/).filter(Boolean).forEach((w, n) => { c[i + '-' + n] = w === g; }); } }); return 'keep'; },
  sNew: () => { sh().st[sh().i] = {}; wipe(); return 'keep'; },
  sPen: () => { sh().pen = !sh().pen; return 'keep'; },
  sFull: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); return 'no'; },
  sExit: () => { if (document.fullscreenElement) document.exitFullscreen(); ui().page = 'les'; }
});
addEventListener('keydown', e => { if (ui().page !== 'show') return; const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d && move(sh().i + d) !== 'no') { e.preventDefault(); render(); } });

/* перетягування ярлика на речення; простий дотик теж працює: ярлик, потім речення */
addEventListener('pointerdown', e => {
  const b = ui().page === 'show' && e.target.closest('.labs .lab'); if (!b) return;
  const x0 = e.clientX, y0 = e.clientY, l = b.dataset.lab; let g;
  const mv = m => { if (!g && Math.hypot(m.clientX - x0, m.clientY - y0) > 6) { g = document.body.appendChild(b.cloneNode(true)); g.classList.add('ghost'); g.style.fontSize = getComputedStyle(b).fontSize; } if (g) g.style.transform = `translate(${m.clientX}px,${m.clientY}px) translate(-50%,-50%)`; };
  const up = m => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!g) return; g.remove(); addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true));
    const t = m.type === 'pointerup' && document.elementFromPoint(m.clientX, m.clientY)?.closest('[data-drop]'); if (t) { const c = cur(); c[t.dataset.drop] = l; c.pick = ''; render(); } };
  const stop = c => { c.stopPropagation(); c.preventDefault(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
return penSync;
};
