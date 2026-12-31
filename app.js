{
const KEY = 'student-space-4', DAY = 864e5;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = s => String(s).toLowerCase().replace(/[’`]/g, "'").replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();
const uid = () => crypto.randomUUID();
const dayNo = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const plural = (n, a, b, c) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const ago = t => { const d = dayNo(Date.now()) - dayNo(t); return d <= 0 ? 'сьогодні' : d === 1 ? 'вчора' : plural(d, 'день', 'дні', 'днів') + ' тому'; };

let offNote = 0, back = null, S, ui = { page: 'gate', draft: {} };
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return d; } catch {} return seed(); };
const live = Sync.on;
// Вигляд цього пристрою: з текстурою тканини чи гладкий
const flat = () => !document.documentElement.classList.contains('tex');
try { document.documentElement.classList.toggle('tex', localStorage.getItem('space-flat') === '0'); } catch {}
const misty = () => document.documentElement.classList.contains('misty');
const paint = on => { document.documentElement.classList.toggle('misty', on); $('meta[name=theme-color]')?.setAttribute('content', on ? '#f4f1ea' : '#f7f0e9'); };
try { paint(localStorage.getItem('space-tone') !== 'rosy'); } catch { paint(true); }
const looks = () => `<section class="plain row sp wrap"><b>${ui.me ? 'my colours' : 'Кольори'}</b><div class="seg"><button ${act('tone', { v: 'rosy' })} aria-pressed="${!misty()}">${ui.me ? 'rosy' : 'рожеві'}</button><button ${act('tone', { v: 'misty' })} aria-pressed="${misty()}">${ui.me ? 'misty blue' : 'туманно-сині'}</button></div></section><section class="plain row sp wrap"><b>${ui.me ? 'my look' : 'Вигляд'}</b><div class="seg"><button ${act('flat', { v: 1 })} aria-pressed="${flat()}">${ui.me ? 'smooth' : 'без текстури'}</button><button ${act('flat', { v: 0 })} aria-pressed="${!flat()}">${ui.me ? 'fabric' : 'з текстурою'}</button></div></section>`;
const save = () => { if (live) { if (ui.preview || !S) return; Sync.keep(S); Sync.push(() => S).then(ok => { if (!ok && !offNote) { offNote = 1; toast('Немає зв’язку. Збережу, щойно він з’явиться'); } if (ok) offNote = 0; }); return; } try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

/* ---------- дані ---------- */
const stu = id => S.students.find(s => s.id === id);
const tpl = id => S.templates.find(t => t.id === id);
const ovOf = (s, u) => s.ov[u] ||= { w: {}, add: [], kinds: null };
// Те, що бачить конкретний учень: заготовка + лише його зміни
function unitFor(s, id) {
  const t = tpl(id), o = s.ov[id] || { w: {}, add: [] };
  const words = t.words.filter(w => o.w[w.id] !== 0).map(w => o.w[w.id] ? { ...w, ...o.w[w.id], mine: 1 } : w).concat(o.add.map(w => ({ ...w, mine: 1 })));
  const all = kindsOf(t).filter(k => k !== 'yg' || grown(s, t)), kinds = o.kinds ? all.filter(k => o.kinds.includes(k === 'sort' ? 'choose' : k)) : all; return { ...t, words: kinds.some(k => !isQ(k)) ? words : [], kinds };
}
// Вправи юніта: на словах (KINDS) і власні завдання уроку з вибором відповіді (q:id)
const isQ = k => k === 'web' || k.startsWith('q:');
// Готовий урок учительки цілою сторінкою: slides = [{ k: 'web', file, n }]
const webOf = t => t?.slides?.[0]?.k === 'web' && t.slides[0].file ? t.slides[0] : null;
const qst = (t, n) => (t?.tasks || []).filter(q => (q.st || 1) === n).map(q => 'q:' + q.id);
const kindsOf = t => [...(webOf(t) ? ['web'] : []), 'sort', 'choose', ...qst(t, 1), 'cards', 'type', ...qst(t, 2), 'build', 'back', ...qst(t, 3), 'own', 'yg'];
// YouGlish — самостійна робота, тож від B1 (рівень може бути написаний кирилицею)
const grown = (s, t) => /^\s*[BCВС]/i.test(s?.level || t.level || '');
const YG = ' · YouGlish', ownDone = (s, u) => S.subs.some(x => x.sid === s.id && x.uid === u && !x.word?.includes(' · '));
// Три етапи роботи зі словом: 1 впізнати, 2 дістати з пам'яті, 3 використати самому
const STAGE = { web: 0, sort: 1, choose: 1, cards: 2, type: 2, build: 2, back: 2, own: 3, yg: 3 };
const stageOf = (t, k) => k in STAGE ? STAGE[k] : t?.tasks?.find(q => 'q:' + q.id === k)?.st || 1;
const STG = [null, ['exposure & recognition', 'meet it and notice how it works'], ['active recall', 'pull it out of your memory'], ['production', 'make it yours']];
const gone = (s, w) => { const t = tries(s, w.id).filter(l => l.ok).map(l => STAGE[l.kind]); return [t.includes(1), t.includes(2), S.subs.some(x => x.sid === s.id && (x.word === w.en || x.word?.startsWith(w.en + ' · ')) && !x.word.endsWith(YG))]; };
// Що з уроку має учень: інтерактивну частину, слова чи обидва
const has = (s, u) => { const on = s.units.includes(u), k = on ? unitFor(s, u).kinds : []; return { on, les: k.some(isQ), words: k.some(x => !isQ(x)) }; };
// назви вправ англійською і для учня, і для вчительки
const kindOf = (u, k) => { const q = kind0(u, k); return { ...q, name: q.en, task: q.et }; };
const kind0 = (u, k) => KINDS[k] || (k === 'game' ? { name: 'гра', en: 'game', et: '' } : k === 'web' ? { name: 'інтерактивний урок', task: 'Весь урок із фото й аудіо', en: 'interactive lesson', et: 'the whole lesson, step by step' } : k === 'hard' || k === 'mix' ? k === 'mix' ? { name: 'щоденний мікс', en: 'let’s refresh', et: 'a little bit of everything' } : { name: 'складні слова', en: 'tricky words', et: 'one more try' } : (t => t ? { name: t.name, task: t.task, en: t.en || t.name, et: t.et || t.task } : { name: 'вправа', task: '', en: 'practice', et: '' })(tpl(u)?.tasks?.find(q => 'q:' + q.id === k)));
// Уроки однієї книги разом, у порядку заготовок
// Особистий урок: book = '@' + id учня. Його немає в заготовках, він лише на сторінці цього учня
const own1 = t => (t.book || '')[0] === '@';
const byBook = ids => { const m = new Map(); S.templates.filter(t => !ids || ids.includes(t.id)).forEach(t => { const b = own1(t) ? '' : t.book || ''; m.set(b, [...(m.get(b) || []), t]); }); return [...m]; };
const wordsOf = s => s.units.flatMap(u => unitFor(s, u).words.map(w => ({ ...w, uid: u })));
const tries = (s, w) => S.log.filter(l => l.sid === s.id && l.wid === w);
const state = (s, w) => { const t = tries(s, w); if (!t.length) return 'new'; if (!t.at(-1).ok) return 'hard'; return t.length > 1 && t.at(-2).ok ? 'known' : 'learning'; };
const hard = s => wordsOf(s).filter(w => state(s, w.id) === 'hard');
const runsOf = s => S.runs.filter(r => r.sid === s.id).sort((a, b) => b.ts - a.ts);
// цілий урок зараховано, коли пройдено майже всі кроки
const full = r => r.kind !== 'web' || r.ok >= r.total - 1;
const doneToday = (s, u, k) => S.runs.some(r => full(r) && r.sid === s.id && r.uid === u && r.kind === k && dayNo(r.ts) === dayNo(Date.now()));
const everDone = (s, u, k) => S.runs.some(r => full(r) && r.sid === s.id && r.uid === u && r.kind === k);
function streak(s) {
  const days = new Set(S.runs.filter(r => r.sid === s.id).map(r => dayNo(r.ts))); let d = dayNo(Date.now()), n = 0;
  if (!days.has(d)) d--; while (days.has(d)) { n++; d--; } return n;
}
const daily = s => { const l = DAILY[s.group] || DAILY.adult; return l[dayNo(Date.now()) % l.length]; };

/* ---------- дрібні частини ---------- */
// Пози Бобіка на аркуші 5 × 3, один аркуш на кожен колір светра
const POSE = Object.fromEntries('hi smile laugh love wow oops ask think hmm puzzled cry flop sleep tea grr'.split(' ').map((n, i) => [n, i]));
// Образ зберігається коротким кодом, наприклад 1.1.0.1.0 (порядок у SLOTS)
const NAKED = '0.0.0.0.0.0';
const look = c => /^\d+(\.\d+){5}$/.test(c || '') ? c : NAKED;
const worn = c => look(c).split('.').map((n, i) => WEAR[SLOTS[i]][n - 1]).filter(Boolean);
const pics = l => l.map(n => `url(img/wear/${n}.webp)`).join();
// Бобік в образі: шари однакового розміру, перший лежить зверху
const dressed = (c, cls = '', st = '') => {
  const g = Object.fromEntries(look(c).split('.').map((n, i) => [SLOTS[i], WEAR[SLOTS[i]][n - 1]?.[0]])), low = g.hat === 'goggles' ? '-goggles' : '';
  const l = [g.extra && g.extra + low, g.neck, g.eyes && g.eyes + (low || (g.hat === 'beanie' ? '-beanie' : '')), 'h-' + (g.hat || 'none'), g.bag, 'b-' + (g.top || 'knit')].filter(Boolean);
  return `<i class="dressed ${cls}" aria-hidden="true" style="background-image:${pics(l)};${st}"></i>`;
};
// На головній: без речей, у кремовій шапці чи кепці він нахиляє голову, в інших образах стоїть рівно; троянда є завжди
const TILT = { '0.0.0.0.0': 'tilt', '2.0.0.0.0': 'tiltcream', '3.0.0.0.0': 'tiltcap' };
const hello = c => { const n = look(c).split('.'); n[4] = 1; const t = TILT[[n[0], n[1], n[2], n[3], n[5]].join('.')]; return t ? `<i class="rose" aria-hidden="true" style="background-image:${pics([t])}"></i>` : dressed(n.join('.'), 'wave'); };
// Емоції у вправах: завжди в чорному гольфі
const bobik = (p, cls = '', st = '') => { const i = POSE[p]; return `<i class="bobik ${cls}" aria-hidden="true" style="background-image:${pics(['marks', 'base'])};background-position:${i % 5 * 25}% ${(i / 5 | 0) * 50}%;${st}"></i>`; };
const hearts = s => S.log.filter(l => l.sid === s.id && l.ok).length * HEART + S.runs.filter(r => r.sid === s.id && r.kind === 'game').reduce((n, r) => n + Math.min(r.ok, 15) * 2, 0);
const P = {
  home: 'M4 11l8-7 8 7v8a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 19zM10 20v-5h4v5', book: 'M12 6.5C9.5 4.7 6.500 4.500 3.500 5v13.500c3-.5 6-.3 8.500 1.500 2.500-1.800 5.500-2 8.500-1.500V5c-3-.5-6-.3-8.500 1.500zM12 6.500V20',
  chart: 'M5 20v-7M12 20V5M19 20v-10', heart: 'M12 20C5 15 3 11.500 3.500 8.500 4.200 5 9 4 12 8c3-4 7.800-3 8.500.5C21 11.500 19 15 12 20z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
  x: 'M6 6l12 12M18 6L6 18', ok: 'M5 12.500l4.500 4.500L19 7.500', snd: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11', pen: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z', plus: 'M12 5v14M5 12h14',
  people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500c2.300.6 3.500 2.500 3.500 5.500', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', hat: 'M4 15.500c0-6 3-10 8-10s8 4 8 10M3.500 15.500h17v4h-17z', top: 'M8 4L3 7l2 4.500 2-1V20h10v-9.500l2 1L21 7l-5-3c-1 2.500-7 2.500-8 0z', specs: 'M2.500 13a4 4 0 108 0 4 4 0 10-8 0M13.500 13a4 4 0 108 0 4 4 0 10-8 0M10.500 12.500c1-1 2-1 3 0', bag: 'M5 9h14l1 11H4zM8.500 9V7.500a3.500 3.500 0 017 0V9', spark: 'M10 6c.6 4.500 2 6 6.500 6.500C12 13 10.600 14.500 10 19c-.6-4.500-2-6-6.500-6.500C8 12 9.400 10.500 10 6zM18 3c.3 2 1 2.700 3 3-2 .3-2.700 1-3 3-.3-2-1-2.700-3-3 2-.3 2.700-1 3-3z', mix: 'M3 7h4l9 10h5M3 17h4l2.500-2.800M13 9.800L16 7h5M18.500 4.500L21 7l-2.500 2.500M18.500 14.500L21 17l-2.500 2.500', undo: 'M8 5L4 9l4 4M4 9h9a6 6 0 010 12H9',
  cal: 'M5 5.500h14a1.500 1.500 0 011.500 1.500v11.500A1.500 1.500 0 0119 20H5a1.500 1.500 0 01-1.500-1.500V7A1.500 1.500 0 015 5.500zM3.500 10h17M8 3v4M16 3v4', bin: 'M4.500 6.500h15M9 6.500V4h6v2.500M6.500 6.500l.7 13.500h9.600l.7-13.500M10.200 10.500v5.500M13.800 10.500v5.500', info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 7.800v.01', dots: 'M5.500 12v.01M12 12v.01M18.500 12v.01',
  food: 'M7 3v18M4 3v5a3 3 0 006 0V3M17 21v-7c-2.500 0-3-2-3-5s1-6 3-6z', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400', link: 'M9.500 14.500l5-5M8 11l-2.500 2.500a3.900 3.900 0 005.500 5.500L13.500 16.500M10.500 7.500L13 5a3.900 3.900 0 015.500 5.500L16 13', talk: 'M4 5h16v11h-8l-5 4v-4H4zM8.500 9h7M8.500 12h4',
  again: 'M4.500 10A8 8 0 0119 8l1 1M20 4.500V9h-4.500M19.500 14A8 8 0 015 16l-1-1M4 19.500V15h4.500', game: 'M7.500 7h9a5 5 0 015 5l.5 4.500a2 2 0 01-3.600 1.300L16.500 15h-9l-1.900 2.800A2 2 0 012 16.500L2.500 12a5 5 0 015-5zM8 9.500v3M6.500 11h3M15 10v.01M17.500 12v.01', user: 'M12 11.500a4 4 0 100-8 4 4 0 000 8zM4.500 20.500c0-4 3-6 7.500-6s7.500 2 7.500 6', folder: 'M3 18.500V6.500A1.500 1.500 0 014.500 5H9l2 2.500h7A1.500 1.500 0 0119.500 9v2M3 18.500L6 11h16l-3 7.500z',
  mark: 'M6.500 4h11v16L12 16l-5.500 4z', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', good: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8.500 12.200l2.500 2.500 4.500-5', flame: 'M12 21c-4 0-6.500-2.700-6.500-6.200C5.500 11 9 9.500 9.500 4c4 2 5 5 4.700 7.500 1-.3 1.600-1.200 1.800-2.300 1.600 1.600 2.500 3.500 2.500 5.600C18.500 18.300 16 21 12 21z', grad: 'M2.500 9.500L12 5l9.500 4.500L12 14zM6.500 11.500V16c2 2.500 9 2.500 11 0v-4.500M21.500 9.500V15', cards: 'M7 4.500h10l2.500 4h-15zM4.500 12h15M5.500 15.500h13M7 19h10', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 8.500h7M8.500 12h4'
};
const ic = (n, st) => `<svg class="i ${st ? 'st' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const act = (a, v = {}) => `data-a="${a}" ` + Object.entries(v).map(([k, x]) => `data-${k}="${esc(x)}"`).join(' ');
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const say = t => canSpeak ? `<button class="ib" ${act('say', { t })} aria-label="Послухати ${esc(t)}">${ic('snd')}</button>` : '';
// Англійське пояснення перше; переклад лише за прапорцем
const flag = (id, uk) => uk ? `<button class="uaf" ${act('ua', { id })} aria-expanded="${ui.ua === id}" aria-label="${ui.ua === id ? 'Hide' : 'Show'} the Ukrainian translation"></button>${ui.ua === id ? `<span class="uat" lang="uk">${esc(uk)}</span>` : ''}` : '';
const cue = t => t.split(' ').map(w => w.length < 3 ? w : w[0] + ' _'.repeat(w.replace(/[^a-z’']/gi, '').length - 1)).join('   ');
const dv = (id, v = '') => esc(ui.draft[id] ?? v);
const head = (t, back, right = '') => `<div class="row"><button class="ib" ${act('go', back)} aria-label="Назад">${ic('back')}</button><div class="gr">${t}</div>${right}</div>`;
let tt; const toast = t => { $('#live').innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(tt); tt = setTimeout(() => $('#live').innerHTML = '', 2600); };

/* ---------- учень ---------- */
const HELLO = [
  ['hi', 'Як добре, що ти тут! Почнемо з малого?'], ['hey hey', 'Сьогодні вистачить і десяти хвилин.'], ['look who is here', 'Слова вже чекають на тебе.'],
  ['welcome back', 'Бери чай, далі я підкажу.'], ['hello, sunshine', 'Покажеш, що пам’ятаєш?'], ['knock knock', 'Це я, твоя щоденна англійська.'], ['oh, it is you', 'Найкраща частина мого дня.']
];
const pl = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
const when = t => new Date(t).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }).toLowerCase();
const notesOf = s => [...(s.ov._notes || []), ...s.saved.filter(x => x.note)].sort((x, y) => y.ts - x.ts);
const savedWords = s => s.saved.filter(x => !x.note);
const V = {};
const field = (id, l, t, x = '') => `<label>${l}<input id="${id}" type="${t}" required ${x} ${t === 'password' ? '' : `value="${dv(id)}"`}></label>`;
V.wait = () => `<div style="min-height:80dvh;display:grid;place-content:center;justify-items:center;gap:10px">${bobik('think', 'bob', '--s:190px')}<p class="mut">${ui.why ? esc(ui.why) : 'Відкриваю твій простір'}</p>${ui.why ? `<button class="btn s" ${act('retry')}>Спробувати ще раз</button>` : ''}</div>`;
V.code = () => `<div style="padding-top:36px"><h1>your little<br>English world.</h1></div>
  ${hello('')}
  <form class="patch stack" style="--c:var(--rose)" data-f="code"><h2>привіт! який твій код?</h2><input id="code" required aria-label="Код учня" placeholder="ABCDE-FGHJK" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-size:22px;letter-spacing:.08em;text-align:center" value="${dv('code')}">${ui.why ? `<p role="alert"><b>${esc(ui.why)}</b></p>` : ''}<button class="btn full" ${ui.busy ? 'disabled' : ''}>Увійти</button><p class="sm">Код дає вчителька. Вводити його треба лише раз на кожному пристрої.</p></form>
  <button class="btn lt s" style="justify-self:center" ${act('go', { page: 'sign' })}>Я вчителька</button>`;
V.sign = () => head('<h1>кабінет</h1>', { page: 'code' }) + `<form class="patch stack" style="--c:var(--beige)" data-f="sign">${field('email', 'Пошта', 'email', 'autocomplete="username"')}${field('pass', 'Пароль', 'password', 'minlength="8" autocomplete="current-password"')}${ui.why ? `<p role="alert"><b>${esc(ui.why)}</b></p>` : ''}<button class="btn full" value="in" ${ui.busy ? 'disabled' : ''}>Увійти</button><button class="btn lt full" value="up" ${ui.busy ? 'disabled' : ''}>Створити кабінет</button><p class="sm">Кабінет один: його отримує перший акаунт.</p></form>`;
V.gate = () => `
  <div style="padding-top:36px"><h1>your little<br>English world.</h1><p class="mut" style="margin-top:10px;max-width:26ch">Обери, чиїми очима подивитися. Усі учні тут вигадані.</p></div>
  <div class="gate">${S.students.map((s, i) => `<button class="patch" style="--c:${['var(--rose)', 'var(--beige)', 'var(--mauve)'][i % 3]}" ${act('login', { s: s.id })}>${dressed(s.foku, 'bust')}<span><b class="big" style="font-size:27px">${esc(s.name)}</b><br><span class="sm">${s.foku ? 'учень, ' + esc(s.level) : 'перший вхід'}</span></span></button>`).join('')}</div>
  <button class="btn full" ${act('go', { page: 'tHome' })}>Я вчителька ${ic('next')}</button>
  <button class="btn lt s" style="justify-self:center" ${act('reset')}>Скинути приклад до початку</button>`;

V.pick = s => {
  const c = look(ui.look ?? s.foku), n = c.split('.'), h = hearts(s), tab = TABS.find(t => t[0] === (ui.wtab || 'hats')), lock = worn(c).filter(w => w[3] > h), last = ui.tried && [KNIT, ...worn(c)].find(w => w[0] === ui.tried);
  const tile = (slot, w, i) => { const on = +n[SLOTS.indexOf(slot)] === i + 1, off = w[3] > h; return `<button class="tile ${off ? 'lock' : ''}" ${act('wear', { slot, n: i + 1 })} aria-pressed="${on}" aria-label="${w[1]}, ${w[2]}${off ? `, відкриється за ${w[3]} сердечок` : ''}"><img src="img/wear/t-${w[0]}.webp" alt="" class="${slot === 'hat' ? 'on' : ''}">${on ? `<em>${ic('ok')}</em>` : off ? `<em class="need">${ic('heart')}${w[3]}</em>` : ''}</button>`; };
  const all = tab[1].flatMap(k => WEAR[k].map((w, i) => tile(k, w, i)));
  if (tab[0] === 'tops') all.unshift(tile('top', KNIT, -1));
  const list = all, pages = Math.ceil(list.length / 8), pg = Math.min(ui.wpage || 0, pages - 1);
  return `<div class="row">${s.foku ? `<button class="ib" ${act('go', { page: 'home' })} aria-label="Назад">${ic('back')}</button>` : ''}<span class="gr"></span><span class="pill">${ic('heart')} ${h}</span></div>
  <div class="closet"><section class="stage"><h1>dress up<br>your Bobik.</h1>
    <div class="show">${dressed(c, '', 'width:min(310px,72vw)')}<div class="tools"><button ${act('undress')} aria-label="Зняти все">${ic('undo')}</button><button ${act('shuffle')} aria-label="Випадковий образ">${ic('mix')}</button></div></div>
    <p class="cap" aria-live="polite">${last ? `<b>${last[1]}</b><i></i>${last[2]}` : 'pick something and learn its name'}</p>
    <button class="btn dark full" ${act('dress')} ${lock.length ? 'disabled' : ''}>${lock.length ? `${lock[0][3] - h} more ♡ for the ${lock[0][1]}` : `save look ${ic('heart')}`}</button></section>
  <section class="stack"><div class="wtabs">${TABS.map(t => `<button ${act('wtab', { t: t[0] })} aria-pressed="${t === tab}">${ic(t[2])}${t[0]}</button>`).join('')}</div>
    <div class="tiles">${list.slice(pg * 8, pg * 8 + 8).join('')}</div>
    ${pages > 1 ? `<div class="pager"><button ${act('wpage', { p: pg - 1 })} ${pg ? '' : 'disabled'} aria-label="Попередні речі">${ic('back')}</button><span aria-label="Сторінка ${pg + 1} з ${pages}">${[...Array(pages)].map((_, i) => `<u class="${i === pg ? 'on' : ''}"></u>`).join('')}</span><button ${act('wpage', { p: pg + 1 })} ${pg < pages - 1 ? '' : 'disabled'} aria-label="Наступні речі">${ic('next')}</button></div>` : ''}
    <p class="mut sm">You get ${HEART} ♡ for every correct answer. They never run out, they open new things. You can try everything on.</p>
  </section></div><section class="stack"><h2>outfit sets.</h2><div class="sets">${SETS.map(x => `<button ${act('set', { c: x[1] })} aria-pressed="${x[1] === c}">${dressed(x[1])}<span>${x[0]}</span>${x[1] === c ? `<em>${ic('ok')}</em>` : ''}</button>`).join('')}</div></section>`;
};

const webBest = (s, u) => { const r = runsOf(s).find(r => r.uid === u && r.kind === 'web'); return r ? `${r.ok} of ${r.total} steps done` : ''; };
const stepList = (s, uId, ks) => ks.map(k => { const d = doneToday(s, uId, k), q = kindOf(uId, k); return `<button class="step ${d ? 'done' : ''}" ${act('run', { u: uId, k })}><span class="ico">${ic(d ? 'ok' : { sort: 'people', cards: 'cards', choose: 'good', type: 'pen', build: 'mix', own: 'heart', web: 'spark', yg: 'say' }[k] || ['book', 'book', 'again', 'talk'][stageOf(tpl(uId), k)])}</span><span class="gr"><b>${esc(q.en)}</b><span class="mut sm">${d ? 'done today' : k === 'web' && webBest(s, uId) ? webBest(s, uId) : esc(q.et)}</span></span>${ic('next')}</button>`; }).join('');
const steps = (s, uId, u) => { const t = tpl(uId); return (u.kinds.includes('web') ? stepList(s, uId, ['web']) : '') + [1, 2, 3].map(n => { const l = u.kinds.filter(k => stageOf(t, k) === n); if (!l.length) return ''; const d = l.filter(k => k === 'own' ? ownDone(s, uId) : everDone(s, uId, k)).length; return `<details class="stg s${n}" open><summary><span class="num">${n}</span><span class="gr"><b>${STG[n][0]}</b><span class="sm">${STG[n][1]}</span></span><span class="chip">${d} / ${l.length}</span></summary><div class="stack">${stepList(s, uId, l)}</div></details>`; }).join(''); };
const doneN = (s, u) => u.kinds.filter(k => k === 'own' ? ownDone(s, u.id) : everDone(s, u.id, k)).length;
const plan = (c, i, t, x, ac) => `<button class="patch pl" style="--c:var(--${c})" ${ac}>${ic(i)}<span class="gr"><b>${t}</b><span class="sm">${x}</span></span>${ic('next')}</button>`;
V.home = s => {
  const w = daily(s), n = streak(s), uId = s.units.at(-1), u = uId && unitFor(s, uId), hd = hard(s), saved = s.saved.some(x => x.en === w[0]), W = WOD[w[0]] || [];
  const left = u ? u.kinds.filter(k => !(k === 'own' ? ownDone(s, uId) : everDone(s, uId, k))).length : 0, notes = S.subs.filter(x => x.sid === s.id && x.status !== 'new' && !x.seen), nt = notesOf(s).find(x => x.k);
  const all = wordsOf(s), wk = new Set(S.log.filter(l => l.sid === s.id && Date.now() - l.ts < 7 * DAY).map(l => l.wid)), pr = all.filter(x => wk.has(x.id)).length;
  const h = HELLO[dayNo(Date.now()) % HELLO.length];
  return `<section class="patch hello" style="--c:var(--rose)"><div class="tx"><h1>${h[0]}, ${esc(s.name)}!</h1><p>${h[1]}</p></div><button class="bk" ${act('go', { page: 'pick' })} aria-label="Dress up your Bobik">${hello(s.foku)}</button><button class="ib ex0" ${act('go', { page: 'gate' })} aria-label="${ui.preview ? 'Назад у кабінет' : 'Sign out'}">${ic('out')}</button></section>
  ${notes.map(x => `<section class="patch stack" style="--c:var(--mauve)"><p class="cap0">your teacher said</p><p>“${esc(x.text)}”</p><p><b>${esc(x.note || (x.status === 'ok' ? 'Зараховано!' : 'Спробуй переписати це речення.'))}</b></p><button class="btn lt s" ${act('seen', { id: x.id })}>got it</button></section>`).join('')}
  <section class="patch wod" style="--c:var(--beige)"><div class="row sp"><p class="mut sm">word of the day</p><button class="bare ${saved ? 'on' : ''}" ${act('saveWord')} ${saved ? 'disabled' : ''} aria-label="${saved ? 'In my words' : 'Save to my words'}">${ic('mark')}</button></div><p class="big">${esc(w[0])}</p><p>${esc(W[1] || w[1])}</p><p class="mut"><i>“${esc(w[2])}”</i></p><div class="row sp"><span>${say(w[0])}</span><button class="link" ${act('go', { page: 'wod' })}>learn this word →</button></div></section>
  <section class="stack"><h2>today's little plan</h2>
    ${u ? plan('pink', 'again', "let's refresh", u.words.length ? pl(u.words.length, 'word') + ' from your last lesson' : 'a few questions from your last lesson', act('go', { page: 'practice' })) + plan('rose', 'book', 'your homework', `${esc(u.title)} · ${left ? pl(left, 'activity').replace('activitys', 'activities') + ' left' : 'all done!'}`, act('go', { page: 'unit', u: uId })) + (hd.length ? plan('mauve', 'game', 'a little challenge', pl(hd.length, 'tricky word') + ' to beat', act('runHard')) : u.kinds.includes('own') ? plan('mauve', 'game', 'a little challenge', 'write three sentences about you', act('run', { u: uId, k: 'own' })) : '') : `<div class="patch row" style="--c:var(--beige)">${bobik('tea', '', '--s:84px')}<p class="gr">Nothing here yet. Your words will appear after our lesson.</p></div>`}
    ${nt ? plan('sage', 'note', 'notes from our lesson', when(nt.ts), act('learn', { t: 'notes' })) : ''}</section>
  ${all.length ? `<section class="stack"><div class="row sp"><h2>${n ? "you're doing great." : "let's start small."}</h2><span class="mut sm">${pl(n, 'day')} ✦</span></div><div class="bar"><i style="width:${pr / all.length * 100}%"></i></div><p class="mut sm">${pr} of ${all.length} words practised this week</p></section>` : ''}`;
};
// Слово дня з короткою перевіркою
V.wod = s => { const w = daily(s), W = WOD[w[0]] || [], l = DAILY[s.group] || DAILY.adult, i = l.indexOf(w), o = [w, l[(i + 3) % l.length], l[(i + 6) % l.length]].sort((x, y) => x[0].length - y[0].length || x[0].localeCompare(y[0])), v = ui.wq, saved = s.saved.some(x => x.en === w[0]);
  return head('', { page: 'home' }) + `<section class="patch stack" style="--c:var(--pink)"><p class="cap0">word of the day</p><div class="row"><h1>${esc(w[0])}</h1>${say(w[0])}</div>${W[0] ? `<p class="mut ipa">${W[0]}</p>` : ''}<span class="chip" style="justify-self:start">informal</span><p><i>${esc(W[1] || w[1])}</i></p><div class="inn"><p>“${esc(w[2])}”</p><p class="fl">${flag('wod', w[1] + '. ' + w[3])}</p></div>
  <h3>quick check:</h3><p>What does “${esc(w[0])}” mean?</p><div class="opts">${o.map(x => `<button class="opt ${v !== undefined && x === w ? 'y' : v === x[0] ? 'n' : ''}" ${act('wq', { v: x[0] })} ${v !== undefined ? 'disabled' : ''}>${esc((WOD[x[0]] || [])[1] || x[1])}</button>`).join('')}</div>${v !== undefined ? `<p role="status"><b>${v === w[0] ? 'yes! exactly.' : 'almost! now you know.'}</b></p>` : ''}
  <button class="btn lt full" ${act('saveWord')} ${saved ? 'disabled' : ''}>${saved ? 'in my words' : 'save to my words'} ${ic('heart')}</button></section>`; };
// Щоденна практика: мікс зі слів, завдань уроку й помилок
/* ---------- ігри зі словами ---------- */
const GAMES = { pairs: { en: 'perfect match', et: 'find the pairs as fast as you can', uk: 'знайди пари', i: 'cards' }, sprint: { en: '60-second sprint', et: 'does the meaning fit? yes or no', uk: 'спринт', i: 'clock' }, banana: { en: 'banana!', et: 'which phrase turned into a banana?', uk: 'банан', i: 'spark' } };
const gWords = (s, all) => { const uniq = l => [...new Map(l.map(w => [w.en, w])).values()].filter(w => w.def || w.uk), one = uniq(s.units.length ? unitFor(s, s.units.at(-1)).words : []), every = uniq(wordsOf(s)); return all || one.length < 6 ? every : one; };
const mean = w => w.def || w.uk, best = k => { try { return +localStorage.getItem('game-' + k) || 0; } catch { return 0; } };
const gamesBox = s => { if (gWords(s, 1).length < 6) return ''; const n = gWords(s, 1).length, m = s.units.length ? unitFor(s, s.units.at(-1)).words.length : 0; return `<section class="stack"><div class="row sp wrap"><h2>let's play.</h2>${m >= 6 && n > m ? `<div class="ck">${[[0, 'this lesson'], [1, 'all my words']].map(x => `<button ${act('gall', { v: x[0] })} aria-pressed="${+!!ui.gall === x[0]}">${x[1]}</button>`).join('')}</div>` : ''}</div><div class="gms">${Object.entries(GAMES).map(([k, g], i) => `<button class="patch gm" style="--c:${TINT[i]}" ${act('game', { g: k })}>${ic(g.i)}<b>${g.en}</b><span class="sm">${g.et}</span>${best(k) ? `<span class="chip">best: ${k === 'pairs' ? best(k) + 's' : best(k)}</span>` : ''}</button>`).join('')}</div></section>`; };
let gt = null;
function gameNew(s, k) {
  clearInterval(gt); const pool = shuffle(gWords(s, ui.gall)), g = { k, pool, ok: 0, bad: 0, t0: Date.now(), i: 0 };
  if (k === 'pairs') { g.set = pool.slice(0, 6); g.L = shuffle(g.set.map(w => w.id)); g.R = shuffle(g.set.map(w => w.id)); g.done = []; g.n = 6; }
  if (k === 'banana') { g.set = pool.filter(w => w.ex?.toLowerCase().includes(w.en.toLowerCase())).slice(0, 8); g.n = g.set.length; gameBanana(g); }
  if (k === 'sprint') { g.end = Date.now() + 6e4; gameSprint(g); }
  ui.gm = g; ui.page = 'game';
  gt = setInterval(() => { const e = $('#gclock'); if (ui.page !== 'game' || ui.gm !== g || g.over) return clearInterval(gt); const t = k === 'sprint' ? Math.ceil((g.end - Date.now()) / 1000) : Math.floor((Date.now() - g.t0) / 1000); if (k === 'sprint' && t <= 0) { gameOver(stu(ui.me)); return done('end'); } if (e) e.textContent = t + 's'; }, 250);
}
const gameBanana = g => { const w = g.set[g.i]; if (w) { g.opts = shuffle([w, ...g.pool.filter(x => x !== w).slice(0, 12).sort(() => Math.random() - .5).slice(0, 3)]); g.ans = ''; } };
const gameSprint = g => { const w = g.pool[g.i++ % g.pool.length], o = g.pool.filter(x => x !== w && mean(x) !== mean(w)); g.w = w; g.yes = Math.random() < .5; g.m = mean(g.yes ? w : o[Math.random() * o.length | 0]); };
function gameOver(s) {
  const g = ui.gm; g.over = 1; g.sec = Math.round((Date.now() - g.t0) / 1000); const v = g.k === 'pairs' ? g.sec : g.ok, b = best(g.k); g.rec = g.ok && (g.k === 'pairs' ? !b || v < b : v > b); if (g.rec) try { localStorage.setItem('game-' + g.k, v); } catch {}
  S.runs.push({ id: uid(), sid: s.id, uid: s.units.at(-1), kind: 'game', g: g.k, ts: Date.now(), ok: g.ok, total: g.k === 'sprint' ? g.ok + g.bad : g.n });
}
V.game = () => { const g = ui.gm, G = GAMES[g.k];
  if (g.over) return `<section class="ctr0">${bobik(g.ok ? 'wow' : 'tea', 'pop', '--s:160px')}<h1>${g.rec ? 'new record!' : 'well played!'}</h1><p class="mut">${g.k === 'pairs' ? `all pairs in ${g.sec} seconds, ${pl(g.bad, 'miss').replace('misss', 'misses')}` : g.k === 'sprint' ? `${g.ok} right, ${g.bad} wrong in one minute` : `${g.ok} of ${g.n} bananas solved`}</p><span class="pill">+${Math.min(g.ok, 15) * 2} ♡</span></section><div class="stack"><button class="btn full" ${act('game', { g: g.k })}>play again</button><button class="btn lt full" ${act('go', { page: 'practice' })}>back to practice</button></div>`;
  const top = `<div class="row"><button class="ib" ${act('go', { page: 'practice' })} aria-label="Close the game">${ic('x')}</button><p class="cap0 gr">${G.en}</p><span class="pill">${ic('clock')} <span id="gclock">${g.k === 'sprint' ? '60s' : '0s'}</span></span></div>`;
  if (g.k === 'pairs') { const w = i => g.set.find(x => x.id === i), b = (i, side) => `<button class="pr ${g.done.includes(i) ? 'gone' : ''} ${g.sel === side + i ? 'on' : ''} ${g.miss?.includes(side + i) ? 'no' : ''}" ${act('gpair', { i, side })} ${g.done.includes(i) ? 'disabled' : ''}>${esc(side === 'l' ? w(i).en : mean(w(i)))}</button>`; return top + `<div class="prs"><div>${g.L.map(i => b(i, 'l')).join('')}</div><div>${g.R.map(i => b(i, 'r')).join('')}</div></div>`; }
  if (g.k === 'sprint') return top + `<div class="patch ctr spr ${g.fb || ''}" style="--c:var(--rose)"><p class="big">${esc(g.w.en)}</p><p>=</p><p class="q0">${esc(g.m)}</p></div><div class="row"><button class="opt tno" style="justify-content:center" ${act('gyes', { v: 0 })}>no</button><button class="opt tyes" style="justify-content:center" ${act('gyes', { v: 1 })}>yes</button></div><p class="mut" style="text-align:center">✦ ${g.ok}</p>`;
  const w = g.set[g.i], re = new RegExp(w.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), at = w.ex.search(re);
  return top + `<div class="bar"><i style="width:${g.i / g.n * 100}%"></i></div><div class="patch qb"><p class="big q">${esc(w.ex.slice(0, at))}<span class="ban">${g.ans ? esc(w.ex.substr(at, w.en.length)) : '🍌 BANANA'}</span>${esc(w.ex.slice(at + w.en.length))}</p></div><div class="opts">${g.opts.map((o, i) => `<button class="opt ${g.ans && o === w ? 'y' : g.ans === o.en ? 'n' : ''}" ${g.ans ? 'disabled' : ''} ${act('gban', { i })}>${esc(o.en)}</button>`).join('')}</div>${g.ans ? `<p class="mut">${esc(mean(w))}</p><button class="btn full" id="nextBtn" ${act('gnext')}>next →</button>` : ''}`; };
V.practice = s => { const uId = s.units.at(-1), u = uId && unitFor(s, uId), m = u && mixOf(s, uId); if (!u) return `<h1>let's refresh.</h1><section class="patch row" style="--c:var(--beige)">${bobik('tea', '', '--s:96px')}<p class="gr">Nothing here yet. Your practice will appear after our lesson.</p></section>`;
  const c = k => m.filter(x => x.k === k).length, h = m.filter(x => x.was).length;
  return `<p class="cap0">your daily practice</p><div><h1>let's refresh.</h1><p class="mut" style="margin-top:8px">A little something from our last lesson.</p></div>
  <section class="patch ctr" style="--c:var(--rose)">${ic('cards')}<h2>${esc(u.title)}</h2><p class="mut">${u.words.length ? pl(u.words.length, 'word') : esc(u.uk)}</p>${m.length ? `<p class="mut">~ ${Math.max(2, Math.round(m.length * .5))} minutes</p>` : ''}</section>
  ${m.length ? `<section class="stack"><h3>what's inside?</h3><ul class="tick">${[[c('cards'), 'flashcard'], [c('own'), 'sentence about you'], [c('choose'), 'meaning to match'], [c('type') + c('fill'), 'phrase to recall'], [c('build'), 'sentence to build'], [c('back'), 'sentence to translate'], [c('quiz'), 'question from the lesson'], [h, 'mistake to revisit']].filter(x => x[0]).map(([n, t]) => `<li>${ic('ok')}${n} ${n === 1 ? t : ({ 'meaning to match': 'meanings to match', 'phrase to recall': 'phrases to recall', 'sentence about you': 'sentences about you', 'sentence to build': 'sentences to build', 'sentence to translate': 'sentences to translate', 'question from the lesson': 'questions from the lesson', 'mistake to revisit': 'mistakes to revisit' }[t] || t + 's')}</li>`).join('')}</ul>
  <button class="btn full" ${act('mix', { u: uId })}>let's go →</button><p class="mut sm" style="text-align:center">little steps still count ♡</p></section>` : ''}
  ${gamesBox(s, uId)}
  <section class="stack">${steps(s, uId, u)}</section>`; };

const wordRow = (s, w) => { const st = w.daily ? 'saved' : state(s, w.id), g = gone(s, w); return `<div class="wcard"><div class="gr"><b>${esc(w.en)}</b><p>${esc(w.def || (WOD[w.en] || [])[1] || w.uk)}</p>${w.ex ? `<p class="mut sm"><i>${esc(w.ex)}</i></p>` : ''}${w.def || WOD[w.en] ? `<p class="fl">${flag(w.id, w.uk)}</p>` : ''}<span class="row" style="gap:14px"><span class="dot ${st}">${{ hard: 'needs practice', learning: 'learning', known: 'mastered', saved: 'saved from word of the day', new: 'new' }[st]}</span>${w.daily ? '' : `<span class="way" role="img" aria-label="recognised: ${g[0] ? 'yes' : 'not yet'}, recalled: ${g[1] ? 'yes' : 'not yet'}, used: ${g[2] ? 'yes' : 'not yet'}">${g.map((x, i) => `<i class="${x ? 'w' + (i + 1) : ''}"></i>`).join('')}</span>`}</span></div>${say(w.en)}</div>`; };
V.unit = s => { const u = unitFor(s, ui.u), n = doneN(s, u); return head('', { page: 'learn' }) + `<section class="patch stack" style="--c:var(--rose)"><h1>${esc(u.title)}</h1><p class="mut">${esc(u.uk)} · ${esc(u.level)}</p>${meter(n, u.kinds.length, `${n} of ${pl(u.kinds.length, 'activity').replace('activitys', 'activities')}`)}</section><section class="stack">${steps(s, ui.u, u)}</section>${u.words.length ? `<section class="stack"><h3>words</h3>${u.words.map(w => wordRow(s, w)).join('')}</section>` : ''}`; };
const meter = (n, of, t) => `<div class="mtr"><div class="row sp sm"><span>${t}</span><span>${of ? Math.round(n / of * 100) : 0}%</span></div><div class="bar w"><i style="width:${of ? n / of * 100 : 0}%"></i></div></div>`;

const TINT = ['var(--rose)', 'var(--beige)', 'var(--mauve)', 'var(--cocoa)'];
V.learn = s => { const t = ui.ltab || 'lessons', seg = `<div class="seg pill3">${[['lessons', 'my lessons'], ['words', 'vocabulary'], ['notes', 'notes']].map(x => `<button ${act('learn', { t: x[0] })} aria-pressed="${t === x[0]}">${x[1]}</button>`).join('')}</div>`; return seg + V['l' + t](s); };
V.llessons = s => { let i = 0; return `<div><h1>your little library.</h1><p class="mut" style="margin-top:6px">everything we've learned together.</p></div>${byBook(s.units).map(([b, l]) => `<section class="stack">${b ? `<p class="mut sm">${esc(b)}</p>` : ''}${l.map(t => { const x = unitFor(s, t.id); return `<button class="patch lib" style="--c:${TINT[i++ % 4]}" ${act('go', { page: 'unit', u: t.id })}><span class="row">${ic('folder')}<span class="gr"><b>${esc(t.title)}</b><span class="sm">${esc(t.uk)}</span></span>${ic('next')}</span>${meter(doneN(s, x), x.kinds.length, x.words.length ? pl(x.words.length, 'word') : pl(x.kinds.length, 'task'))}</button>`; }).join('')}</section>`).join('') || `<section class="patch row" style="--c:var(--beige)">${bobik('sleep', '', '--s:96px')}<p class="gr">Your lessons will live here.</p></section>`}`; };
V.lwords = s => { const q = norm(ui.draft.find || ''), f = ui.filter || 'all', all = wordsOf(s).concat(savedWords(s)), c = k => all.filter(w => k === 'all' || (k === 'daily' ? w.daily : !w.daily && state(s, w.id) === k)).length;
  return `<h1>my words.</h1><input id="find" type="search" placeholder="search a word..." aria-label="Search a word" value="${dv('find')}">
  <div class="ck">${[['all', 'all'], ['hard', 'needs practice'], ['learning', 'learning'], ['known', 'mastered'], ['daily', 'saved']].map(x => `<button ${act('filter', { f: x[0] })} aria-pressed="${f === x[0]}">${x[1]} · ${c(x[0])}</button>`).join('')}</div>
  <section class="stack" id="list">${wordList(s, all, q, f)}</section>`; };
const wordList = (s, all, q, f) => all.filter(w => (!q || norm(w.en + ' ' + w.uk + ' ' + (w.def || '')).includes(q)) && (f === 'all' || (f === 'daily' ? w.daily : !w.daily && state(s, w.id) === f))).map(w => wordRow(s, w)).join('') || '<p class="mut">nothing here yet.</p>';
const NOTE = { word: ['new word', 'rose', 'Слово'], grammar: ['grammar', 'beige', 'Граматика'], said: ['your teacher said', 'mauve', 'Порада'] };
const noteCard = (x, del = '', cap = '', more = '') => `<div class="patch nt" style="--c:var(--${x.k ? NOTE[x.k][1] : 'sage'})"><div class="row sp"><p class="cap0">${cap ? esc(cap) : x.k ? NOTE[x.k][0] : 'my own note'}</p>${del}</div>${x.t ? `<b class="t">${esc(x.t)}</b>` : ''}${x.x ? x.x.split('\n').map(r => `<p class="${x.k === 'word' && !/[а-яіїєґ]/i.test(r) && /^[“"«']|[.!?]$/.test(r.trim()) ? 'exm' : ''}">${esc(r)}</p>`).join('') : ''}${more}</div>`;
V.lnotes = s => { const l = notesOf(s), days = [...new Set(l.map(x => when(x.ts)))]; return `<h1>notes from our lesson.</h1>${days.map(d => `<section class="stack"><p class="mut">${d}</p>${l.filter(x => when(x.ts) === d).map(x => noteCard(x, x.note ? `<button class="bare" ${act('dropNote', { id: x.id })} aria-label="Delete note">${ic('x')}</button>` : '')).join('')}</section>`).join('') || '<p class="mut">Notes will appear here after our lessons.</p>'}
  ${ui.adding ? `<form class="plain stack" data-f="note"><textarea id="n-own" required aria-label="My own note" placeholder="write anything you want to remember...">${dv('n-own')}</textarea><div class="row"><button class="btn s gr">save</button><button type="button" class="btn lt s gr" ${act('adding', { v: '' })}>cancel</button></div></form>` : `<button class="btn lt full" ${act('adding', { v: 1 })}>+ add my own note</button>`}`; };

V.space = s => {
  const all = wordsOf(s), kn = all.filter(w => state(s, w.id) === 'known').length, t = dayNo(Date.now()), dow = (new Date().getDay() + 6) % 7, mine = S.log.filter(l => l.sid === s.id), n = streak(s);
  const per = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d, i) => [d, mine.filter(l => dayNo(l.ts) === t - dow + i).length, i === dow]), mx = Math.max(8, ...per.map(p => p[1])), tot = per.reduce((x, p) => x + p[1], 0);
  const les = s.units.filter(u => { const x = unitFor(s, u); return x.kinds.length && doneN(s, x) === x.kinds.length; }).length, last = {}; mine.forEach(l => { (last[l.wid] ||= []).push(l.ok); }); const fixed = Object.values(last).filter(l => l.includes(false) && l.at(-1)).length;
  const tile = (c, i, v, x) => `<div class="patch tl" style="--c:var(--${c})">${ic(i)}<b>${v}</b><span>${x}</span></div>`, ach = (i, x, on) => `<div class="patch ach ${on ? '' : 'no'}" style="--c:var(--rose)">${ic(i)}<span class="sm">${x}</span></div>`;
  return `<div><h1>little wins.</h1><p class="mut" style="margin-top:6px">every bit of progress matters.</p></div>
  <section class="tls">${tile('rose', 'book', all.length + savedWords(s).length, 'words collected')}${tile('sage', 'good', kn, 'words mastered')}${tile('beige', 'grad', les, 'lessons completed')}${tile('mauve', 'spark', fixed, 'mistakes improved')}</section>
  <section class="stack rule"><div class="row sp"><h3>this week</h3><span class="mut sm">${pl(tot, 'answer')}</span></div><div class="wk">${per.map(p => `<span>${p[0]}</span><div class="bar ${p[2] ? 'now' : ''}" title="${pl(p[1], 'answer')}"><i style="width:${p[1] / mx * 100}%"></i></div>`).join('')}</div></section>
  <section class="stack rule"><h3>your little achievements</h3><div class="achs">${ach('flame', n >= 3 ? n + '-day streak' : '3-day streak', n >= 3)}${ach('cards', '50 words', all.length + savedWords(s).length >= 50)}${ach('pen', 'first sentence', S.subs.some(x => x.sid === s.id))}</div></section>
  <button class="patch row dress" style="--c:var(--beige)" ${act('go', { page: 'pick' })}><span class="ava">${dressed(s.foku)}</span><span class="gr"><b>dress up your Bobik</b><span class="mut sm">${hearts(s)} ♡ collected</span></span>${ic('next')}</button>
  ${looks()}<button class="btn lt full" ${act('go', { page: 'gate' })} aria-label="${ui.preview ? 'Назад у кабінет' : 'Вийти'}">${ic('out')} ${ui.preview ? 'назад у кабінет' : 'sign out'}</button>`;
};
function makeItem(s, u, w, k, pool) {
  if (w.q) { const st = stageOf(tpl(u), k), o = { kind: k, uid: u, q: w.q, a: w.a }; if (st === 3) return { ...o, k: 'own', w: { id: w.id, en: w.a, pr: w.q, def: pool.find(x => x.en === w.a)?.def } }; if (st === 2) return { ...o, k: 'fill', w: { id: w.id, en: w.a, uk: '' } }; return { ...o, k: 'quiz', opts: shuffle(w.opts), w: { id: w.id, en: w.q, uk: w.a } }; }
  const has = w.ex && w.ex.toLowerCase().includes(w.en.toLowerCase());
  if (k === 'back' && !(w.ex && w.exu)) k = 'type';
  if (k === 'build' && (!w.ex || w.ex.split(' ').length < 3)) k = 'type';
  const it = { k, uid: u, w };
  if (k === 'choose') { const f = w.def && new Set(pool.map(x => x.def).filter(Boolean)).size > 3 ? 'def' : 'uk'; it.a = w[f]; it.opts = shuffle([w[f], ...shuffle([...new Set(pool.map(x => x[f]))].filter(x => x && x !== w[f])).slice(0, 3)]); }
  if (k === 'type') { it.gap = has; it.q = has ? w.ex.replace(new RegExp(w.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '____') : w.def || w.uk; }
  if (k === 'build') it.toks = shuffle(w.ex.split(' '));
  return it;
}
// Мікс на щодень: картки, вибір, пропуски, одне речення, питання уроку й до двох помилок
function mixOf(s, u) {
  const x = unitFor(s, u), pool = wordsOf(s).concat(tpl(u).words), seed = dayNo(Date.now()), rot = l => l.map((w, i) => [(i * 7 + seed * 3) % 31, i, w]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(p => p[2]);
  // кожне слово отримує вправу свого етапу: ще не впізнає — впізнати, впізнає — згадати, згадує — використати
  const hd = hard(s).slice(0, 2), ws = rot(x.words).filter(w => !hd.some(h => h.id === w.id)), g = w => gone(s, w), can = k => x.kinds.includes(k);
  const meet = can('choose') ? ws.filter(w => !g(w)[0]).slice(0, 5) : [], back = ws.filter(w => g(w)[0] && !g(w)[1]).slice(0, 5), rk = ['type', 'cards', 'back', 'build'].filter(can);
  if (back.length < 3) back.push(...meet.slice(0, 3 - back.length)); if (back.length < 3) back.push(...ws.filter(w => g(w)[1]).slice(0, 5 - back.length));
  const use = can('own') ? ws.filter(w => g(w)[1] && !g(w)[2]).slice(0, 1) : [];
  const qs = rot((tpl(u).tasks || []).filter(t => x.kinds.includes('q:' + t.id) && (t.st || 1) < 3).flatMap(t => t.items.map(i => ({ ...i, kd: 'q:' + t.id })))).slice(0, ws.length ? 2 : 8);
  return [...meet.map(w => makeItem(s, u, w, 'choose', pool)), ...qs.map(i => makeItem(s, u, i, i.kd, pool)), ...(rk.length ? back.map((w, i) => makeItem(s, u, w, rk[i % rk.length], pool)) : []), ...hd.map((w, i) => ({ ...makeItem(s, w.uid, w, i ? 'type' : 'choose', pool), was: 1 })), ...use.map(w => makeItem(s, u, w, 'own', pool))];
}
const openRun = (u, k, q) => { Object.assign(ui, { page: 'run', run: { id: uid(), uid: u, k, i: 0, n: q.length, ok: 0, st: 'ask', built: [], t0: Date.now(), q } }); ui.draft.ans = ''; };
const lastOk = (s, w, k) => tries(s, w.id).filter(l => l.kind === k).at(-1)?.ok;
// картки: колода пам'ятає, що вже вивчено; переклад: по п'ять речень, спершу ті, що ще не вдавалися
function pickWords(s, k, words, all) {
  const l = shuffle(words), left = l.filter(w => !lastOk(s, w, k));
  if (k === 'own') return l.slice(0, 3);
  if (k === 'cards') return all || !left.length ? l : left;
  if (k === 'back') return [...left, ...l.filter(w => !left.includes(w))].filter(w => w.ex && w.exu).slice(0, 5);
  return k === 'yg' ? [...l.filter(w => state(s, w.id) === 'hard'), ...l.filter(w => state(s, w.id) !== 'hard')] : l;
}
function startRun(s, u, k, words, all) {
  const ks = k === 'hard' ? ['choose', 'type'] : [k], pool = wordsOf(s).concat(tpl(u).words), list = pickWords(s, k, words, all);
  if (!list.length) return toast('no words here yet');
  if (k === 'yg') return openRun(u, k, [{ k: 'yg', uid: u, w: { id: 'yg', en: '' }, list, sel: [] }]);
  openRun(u, k, list.map((w, i) => makeItem(s, w.uid || u, w, ks[i % ks.length], pool))); if (k === 'cards') ui.run.deck = words.length;
}
const rightOf = it => ['quiz', 'choose'].includes(it.k) ? it.a : it.k === 'fill' ? it.a.split('|')[0] : ['build', 'back'].includes(it.k) ? it.w.ex : it.w.en;
// Сердечка злітають від місця дотику; шар поза екраном, тому перемальовування їх не обриває
let tapAt = null; addEventListener('pointerdown', e => { tapAt = [e.clientX, e.clientY, Date.now()]; }, true);
function fly() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const [x, y] = tapAt && Date.now() - tapAt[2] < 1500 ? tapAt : [innerWidth / 2, innerHeight * .55], d = document.createElement('div'); d.className = 'fly'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = [...Array(7)].map((_, i) => `<svg viewBox="0 0 24 24" style="left:${x}px;top:${y}px;--x:${(i - 3) * 24 + Math.random() * 16 - 8}px;--y:${-110 - Math.random() * 90}px;--r:${Math.random() * 50 - 25}deg;--z:${.7 + Math.random() * .7};animation-delay:${i % 3 * 60}ms"><path d="${P.heart}"/></svg>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 1500);
}
function answer(s, ans, ok) {
  const r = ui.run, it = r.q[r.i], w = it.w;
  r.st = ok ? 'ok' : 'bad'; r.ans = ans; if (ok) fly();
  if (it.again) { if (!ok && r.k === 'cards') r.q.push(it); return; }
  if (ok) r.ok++; else r.q.push({ ...it, again: 1, toks: it.toks && shuffle(it.toks), opts: it.opts && shuffle(it.opts) });
  S.log.push({ id: uid(), run: r.id, sid: s.id, uid: it.uid, kind: it.kind || it.k, wid: w.id, en: w.en, q: it.k === 'choose' || it.k === 'quiz' ? w.en : it.k === 'type' || it.k === 'fill' ? it.q : ['build', 'back'].includes(it.k) ? w.exu || w.uk : w.uk, ans, right: rightOf(it), ok, ts: Date.now() });
}
function finish(s) {
  const r = ui.run; S.runs.push({ id: r.id, sid: s.id, uid: r.uid, kind: r.k, ts: Date.now(), ok: r.ok, total: r.n, ...(r.k === 'sort' ? { no: r.no || [], hm: r.hm || [] } : {}) }); r.t1 = Date.now(); ui.page = 'result';
}
// «речення \n СЛОВО \n речення з ____»: перефразувати зі словом; [українська] виділяється
const fillQ = q => { const l = q.split('\n'), f = t => esc(t).replace(/\[(.+?)\]/g, '<mark lang="uk">$1</mark>'); return l.length === 3 ? `<span class="par">${f(l[0])}</span><span class="key">${esc(l[1])}</span>${f(l[2])}` : f(q); };
const gapOf = w => w.ex.replace(new RegExp(w.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '____');
V.run = s => {
  const r = ui.run, it = r.q[r.i], w = it.w, asked = r.st === 'ask', dis = asked ? '' : 'disabled';
  const uf = x => flag(w.id + r.i, x), task = kindOf(it.uid, it.kind || it.k).et, n = Math.min(r.i + 1, r.q.length);
  const top = `<div class="row"><button class="ib" ${act('quit')} aria-label="Close">${ic('x')}</button><p class="cap0 gr">question ${n} of ${r.q.length}</p><span class="mut">✦ ${r.ok}/${r.n}</span></div><div class="bar"><i style="width:${r.i / r.q.length * 100}%"></i></div><h3>${esc(task)}${it.again ? ' · one more try' : ''}</h3>`, AB = i => `<em>${'ABCD'[i]}.</em>`;
  let b = '';
  if (it.k === 'sort') b = `<div class="patch qb"><p class="big q">${esc(w.en)}</p>${w.ex ? `<p><i>“${esc(w.ex)}”</i></p>` : ''}${say(w.en)}</div>${asked ? `<div class="opts tri">${[['yes', 'I know it'], ['hm', 'not sure'], ['no', 'no idea']].map(x => `<button class="opt t${x[0]}" ${act('tri', { v: x[0] })}>${x[1]}</button>`).join('')}</div>` : `<div class="inn"><p>${esc(w.def || w.uk)}</p>${w.def ? `<p class="fl">${uf(w.uk)}</p>` : ''}</div><button class="btn full" id="nextBtn" ${act('next')}>next →</button>`}`;
  const deck = it.k === 'cards' && r.k === 'cards', left = new Set(r.q.slice(r.i).map(x => x.w.id)).size, gapEx = w.ex && w.ex.toLowerCase().includes(w.en.toLowerCase()) ? gapOf(w) : '';
  if (it.k === 'cards') b = `<button class="flip ${r.open ? 'open' : r.fl ? 'shut' : ''}" ${act('flip')} aria-label="${esc(r.open ? w.en : (w.def || w.uk) + '. ' + gapEx)}, tap to flip"><span class="in3"><span class="patch side"><span class="q0">${esc(w.def || w.uk)}</span>${gapEx ? `<span class="ctx">${esc(gapEx)}</span>` : `<span class="cue">${esc(cue(w.en))}</span>`}<span class="mut sm">say it, then tap to check</span></span><span class="patch side rev"><span class="big">${esc(w.en)}</span><span><i>${esc(w.ex || '')}</i></span></span></span></button>${w.def ? `<p class="fl" style="text-align:center">${uf(w.uk)}</p>` : ''}
    ${r.open ? `<div class="row"><button class="btn lt gr" ${act('card', { ok: 0 })}>still learning ↻</button><button class="btn gr" ${act('card', { ok: 1 })}>I know it ✓</button></div><div class="row" style="justify-content:center">${say(w.en)}</div>` : ''}${deck ? `<p class="mut sm" style="text-align:center">${left} left in this round</p>` : ''}`;
  if (it.k === 'back') { const m = w.ex.toLowerCase().indexOf(w.en.toLowerCase()), hit = r.st === 'cmp' && norm(r.ans).includes(norm(w.en)); b = `<div class="patch qb"><p class="big q" lang="uk"><mark>${esc(w.exu)}</mark></p></div>` + (r.st === 'cmp' ? `<div class="plain stack"><div><p class="cap0">your sentence</p><p>${esc(r.ans)}</p></div><div><p class="cap0">one natural way</p><p>${m < 0 ? esc(w.ex) : `${esc(w.ex.slice(0, m))}<mark>${esc(w.ex.substr(m, w.en.length))}</mark>${esc(w.ex.slice(m + w.en.length))}`}</p></div></div><p class="mut">${hit ? 'You used the phrase! Compare the rest: does your sentence say the same?' : 'Look at the highlighted phrase. What is different from yours?'}</p><div class="row"><button class="btn lt gr" ${act('back', { ok: 0 })}>try it again</button>${hit ? `<button class="btn gr" ${act('back', { ok: 1 })}>mine works too</button>` : ''}</div>` : `<form class="stack" data-f="back"><textarea id="ans" lang="en" rows="2" autocapitalize="sentences" spellcheck="false" aria-label="Your English sentence" placeholder="your English sentence..." ${dis}>${asked ? dv('ans') : esc(r.ans)}</textarea>${asked ? '<button class="btn full">compare</button>' : ''}</form>`); }
  if (it.k === 'yg') { const sel = it.list.filter(x => it.sel.includes(x.id)); b = `<p class="mut">Pick one or two phrases you are not sure about, listen to real people and write down what they say.</p><div class="ck">${it.list.map(x => `<button ${act('ygSel', { i: x.id })} aria-pressed="${it.sel.includes(x.id)}">${esc(x.en)}</button>`).join('')}</div>${sel.length ? `<form class="stack" data-f="yg">${sel.map(x => `<div class="plain stack"><div class="row sp wrap"><b>${esc(x.en)}</b><a class="yg" href="https://youglish.com/pronounce/${encodeURIComponent(x.en.replace(/[.,!?…]/g, '').trim())}/english" target="_blank" rel="noopener noreferrer">listen on YouGlish ↗</a></div>${[1, 2].map(n => `<input id="yg${n}-${x.id}" lang="en" maxlength="400" aria-label="${esc(x.en)}, example ${n}" placeholder="example ${n}${n === 1 ? ': what did the speaker say?' : ''}" value="${dv(`yg${n}-${x.id}`)}">`).join('')}</div>`).join('')}<button class="btn full">send to my teacher</button></form>` : ''}`; }
  if (it.k === 'choose') b = `<div class="patch qb row"><div class="gr"><p class="big q">${esc(w.en)}</p>${w.ex ? `<p class="sm"><i>“${esc(w.ex)}”</i></p>` : ''}</div>${say(w.en)}</div><div class="opts">${it.opts.map((o, i) => `<button class="opt ${!asked && o === it.a ? 'y' : !asked && o === r.ans ? 'n' : ''}" ${dis} ${act('opt', { i })}>${AB(i)}<span class="gr">${esc(o)}</span>${!asked && o === rightOf(it) ? ic('good') : ''}</button>`).join('')}</div>`;
  if (it.k === 'quiz') b = `<div class="patch qb"><p class="big q">${esc(asked ? it.q : it.q.replace('____', it.a))}</p></div><div class="opts">${it.opts.map((o, i) => `<button class="opt ${!asked && o === it.a ? 'y' : !asked && o === r.ans ? 'n' : ''}" ${dis} ${act('opt', { i })}>${AB(i)}<span class="gr">${esc(o)}</span>${!asked && o === rightOf(it) ? ic('good') : ''}</button>`).join('')}</div>`;
  if (it.k === 'type' || it.k === 'fill') b = `<div class="patch qb"><p class="big q">${it.k === 'fill' ? fillQ(it.q) : esc(it.q)}</p>${it.gap ? `<p class="mut">${esc(w.def || w.uk)}</p>` : ''}${it.k === 'type' && w.def ? `<p class="fl">${uf(w.uk)}</p>` : ''}</div><form class="stack" data-f="type"><input id="ans" autocomplete="off" autocapitalize="none" spellcheck="false" lang="en" aria-label="Your answer" placeholder="your answer" value="${dv('ans')}" ${dis}>${asked ? '<button class="btn full">check answer</button>' : ''}</form>`;
  if (it.k === 'build') b = `${w.def ? `<p>use: <b>${esc(w.en)}</b> <span class="mut">— ${esc(w.def)}</span></p><p class="fl">${uf(w.exu)}</p>` : `<p class="mut" style="font-size:18px">${esc(w.exu || w.uk)}</p>`}<div class="toks line">${r.built.map((t, i) => `<button class="tok" ${dis} ${act('unput', { i })}>${esc(it.toks[t])}</button>`).join('')}</div><p class="mut sm">Tap the words in the correct order.</p><div class="toks out">${it.toks.map((t, i) => r.built.includes(i) ? '' : `<button class="tok" ${act('put', { i })}>${esc(t)}</button>`).join('')}</div>${asked ? `<button class="btn full" ${act('checkBuild')} ${r.built.length < it.toks.length ? 'disabled' : ''}>check answer</button>` : ''}`;
  if (it.k === 'own') b = `<div class="patch qb">${w.pr ? `<p class="big q">${esc(w.pr)}</p><p>try to use: <b>${esc(w.en.split('|')[0])}</b></p>` : `<p class="big q">${esc(w.en)}</p><p class="mut">${esc(w.def || w.uk)}</p><p><i>“${esc(w.ex || '')}”</i></p>`}</div><form class="stack" data-f="own"><textarea id="ans" lang="en" aria-label="Your sentence" placeholder="${w.pr ? 'write your answer...' : 'write a sentence about you...'}">${dv('ans')}</textarea><button class="btn full">send to my teacher</button></form>`;
  if (!asked && !['cards', 'sort'].includes(it.k) && r.st !== 'cmp') b += `<div class="fb ${r.st === 'bad' ? 'n' : ''}" role="status">${bobik(r.st === 'ok' ? ['smile', 'wow', 'laugh'][r.i % 3] : ['ask', 'oops'][r.i % 2], r.st === 'ok' ? 'jump' : 'nope')}<div><b>${r.st === 'ok' ? ['yes!', 'lovely!', 'exactly!'][r.i % 3] : 'almost! it is:'}</b>${r.st === 'bad' ? `<p>${esc(rightOf(it))}</p>` : ''}</div></div><button class="btn full" id="nextBtn" ${act('next')}>next →</button>`;
  if (it.k === 'yg') return `<div class="row"><button class="ib" ${act('quit')} aria-label="Close">${ic('x')}</button><h3 class="gr">${esc(task)}</h3></div>${b}`;
  if (deck && r.deck) { const kn = r.deck - left; return `<div class="row"><button class="ib" ${act('quit')} aria-label="Close">${ic('x')}</button><p class="gr">known: ${kn} / ${r.deck}</p><button class="btn lt s" ${act('deck')}>reset deck</button></div><div class="bar"><i style="width:${kn / r.deck * 100}%"></i></div><h3>${esc(task)}</h3>${b}`; }
  return top + b;
};
V.result = s => {
  const r = ui.run, own = r.q.every(x => x.k === 'own' || x.k === 'yg'), L = S.log.filter(l => l.run === r.id), miss = L.filter(l => !l.ok), good = L.filter(l => l.ok), sec = Math.round(((r.t1 || Date.now()) - r.t0) / 1000), tm = sec < 60 ? sec + 's' : Math.round(sec / 60) + 'm', uniq = l => [...new Set(l.map(x => x.en))];
  if (r.k === 'sort') { const no = r.no || [], hm = r.hm || []; return `<section class="ctr0">${bobik('hi', 'pop', '--s:150px')}<h1>all sorted!</h1><p class="mut">now we know where to start.</p></section><section class="tls three"><div class="patch ctr" style="--c:var(--g1)"><b>${r.ok}</b><span class="sm">I know it</span></div><div class="patch ctr" style="--c:var(--g2)"><b>${hm.length}</b><span class="sm">not sure</span></div><div class="patch ctr" style="--c:var(--g3)"><b>${no.length}</b><span class="sm">no idea</span></div></section>${no.length + hm.length ? `<section class="stack"><h3>let's work on:</h3><ul class="tick">${[...no, ...hm].map(x => `<li>${ic('again')}${esc(x)}</li>`).join('')}</ul></section>` : ''}<div class="stack">${unitFor(s, r.uid).kinds.includes('choose') ? `<button class="btn full" ${act('run', { u: r.uid, k: 'choose' })}>next: match the meaning</button>` : ''}<button class="btn lt full" ${act('go', { page: 'home' })}>back to my space</button></div>`; }
  if (own) return `<section class="ctr0">${bobik('love', 'pop', '--s:170px')}<h1>sent with love!</h1><p class="mut">Your teacher will read it and write back to you here.</p></section><button class="btn full" ${act('go', { page: 'home' })}>back to my space</button>`;
  return `<section class="ctr0">${bobik(miss.length ? 'laugh' : 'wow', 'pop', '--s:150px')}<h1>${miss.length ? 'look at you go!' : 'not a single mistake!'}</h1><p class="mut">another little step forward.</p></section>
  <section class="patch ctr" style="--c:var(--rose)"><b class="huge0">${r.ok} / ${r.n}</b><p>${Math.round(r.ok / r.n * 100)}% correct${r.ok ? ` · +${r.ok * HEART} ♡` : ''}</p></section>
  <section class="tls three"><div class="patch ctr" style="--c:var(--sage)">${ic('good')}<b>${r.ok}</b><span class="sm">correct</span></div><div class="patch ctr" style="--c:var(--pink)">${ic('again')}<b>${miss.length}</b><span class="sm">to revisit</span></div><div class="patch ctr" style="--c:var(--beige)">${ic('clock')}<b>${tm}</b><span class="sm">time</span></div></section>
  ${good.length ? `<section class="stack"><h3>you did well with:</h3><ul class="tick">${uniq(good).map(x => x.split('|')[0]).slice(0, 4).map(x => `<li>${ic('ok')}${esc(x)}</li>`).join('')}</ul></section>` : ''}
  ${miss.length ? `<section class="stack"><h3>let's revisit:</h3><ul class="tick">${miss.map(m => `<li>${ic('again')}<span>${esc(m.en.split('|')[0])}${(x => x ? ` <span class="mut">— ${esc(x)}</span>` : '')(m.right === m.en || m.right === m.en.split('|')[0] ? (x => x?.def || x?.uk)(wordsOf(s).find(w => w.id === m.wid || w.en === m.right)) : m.right)}</span></li>`).join('')}</ul></section>` : ''}
  <div class="stack">${miss.length ? `<button class="btn full" ${act('redo')}>review little mistakes</button>` : ''}<button class="btn ${miss.length ? 'lt' : ''} full" ${act('go', { page: 'home' })}>back to my space</button></div>`;
};

/* ---------- вчителька ---------- */
const stat = s => { const rs = runsOf(s), week = S.log.filter(l => l.sid === s.id && Date.now() - l.ts < 7 * DAY); return { last: rs[0], bad: week.filter(l => !l.ok).length, tasks: s.units.reduce((n, u) => n + unitFor(s, u).kinds.length, 0), done: s.units.reduce((n, u) => n + unitFor(s, u).kinds.filter(k => k === 'own' ? ownDone(s, u) : everDone(s, u, k)).length, 0) }; };
// Ім'я з підписом, який бачить лише вчителька
const tagged = s => esc(s.name) + (s.label ? ` <span class="lbl">${esc(s.label)}</span>` : '');
const stuCard = (s, i) => { const t = stat(s), q = t.last ? dayNo(Date.now()) - dayNo(t.last.ts) : 99; return `<button class="patch stu" style="--c:${['var(--rose)', 'var(--beige)', 'var(--mauve)', 'var(--cocoa)'][i % 4]}" ${act('go', { page: 'tStu', s: s.id, tab: 'res' })}>${bobik(q > 4 ? 'sleep' : q > 1 ? 'tea' : 'smile')}<span class="gr"><b class="big" style="font-size:25px">${esc(s.name)}</b><br>${s.label ? `<span class="lbl">${esc(s.label)}</span><br>` : ''}<span class="sm">${s.seen ? 'заходи: ' + ago(s.seen) + ', ' : ''}${t.last ? 'вправи: ' + ago(t.last.ts) : 'вправ ще не було'}</span><span class="row wrap" style="gap:6px;margin-top:6px"><span class="chip">${t.done} з ${t.tasks} вправ</span>${t.bad ? `<span class="chip hot">${plural(t.bad, 'помилка', 'помилки', 'помилок')}</span>` : ''}</span></span>${ic('next')}</button>`; };
const subCard = x => `<form class="plain stack" data-f="sub" data-id="${x.id}"><p class="mut sm">${tagged(stu(x.sid))}, слово ${esc(x.word)}, ${ago(x.ts)}</p><p style="font-size:19px;font-weight:540;white-space:pre-line">${esc(x.text)}</p><input id="note-${x.id}" aria-label="Коментар для учня" placeholder="Коментар для учня" value="${dv('note-' + x.id)}"><div class="row"><button class="btn s gr" value="ok">Зарахувати</button><button class="btn lt s gr" value="fix">Повернути</button></div></form>`;
V.tHome = () => {
  const subs = S.subs.filter(x => x.status === 'new'), act7 = S.students.filter(s => runsOf(s)[0] && dayNo(runsOf(s)[0].ts) === dayNo(Date.now())).length;
  const top = {}; S.log.filter(l => !l.ok && Date.now() - l.ts < 7 * DAY).forEach(l => { (top[l.en] ||= []).push(l); });
  const list = Object.entries(top).sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  return `<div class="row sp"><div><h1>домашка</h1><p class="mut">Сьогодні займалися: ${act7} з ${S.students.length}</p></div>${bobik('hi', '', '--s:116px')}</div>
  <div class="cols split"><section class="stack">${S.students.map(stuCard).join('') || `<div class="fb">${bobik('laugh')}<div><b>Кабінет готовий</b><p>Почни із заготовок, а потім додай першого учня.</p></div></div>`}</section>
  <div class="stack" style="gap:22px"><section class="stack"><h2>на перевірку</h2>${subs.map(subCard).join('') || '<p class="mut">Усе перевірено.</p>'}</section>
  <section class="plain"><h3>Найчастіші помилки за тиждень</h3>${list.map(([w, l]) => `<div class="word"><b class="gr">${esc(w)}</b><span class="mut sm">${[...new Set(l.map(x => x.sid))].map(stu).filter(Boolean).map(tagged).join(', ')}</span><span class="chip hot">${l.length}</span></div>`).join('') || '<p class="mut">Помилок не було.</p>'}</section></div></div>`;
};
// Значок уроку за темою назви
const lesIcon = t => (([[/home|house|room/i, 'home'], [/food|eat|cook|drink/i, 'food'], [/day|morning|routine|weather/i, 'sun'], [/ok\?|feel|mood|love/i, 'heart'], [/link/i, 'link'], [/personal|people|friend|famil/i, 'user'], [/narrat|story|tense/i, 'pen'], [/learn|school|study/i, 'grad'], [/vocab|adject|word/i, 'spark'], [/revis|review/i, 'again'], [/extra|strong/i, 'flame'], [/talk|speak/i, 'talk']].find(x => x[0].test(t.title)) || [])[1] || 'book');
V.tStu = () => {
  const s = stu(ui.s), t = stat(s), res = ui.tab === 'res', acc = ui.tab === 'acc';
  const top = head(`<div class="row nm"><h1>${esc(s.name)}</h1><button class="bare" ${act('ren', { v: ui.ren ? '' : 1 })} aria-expanded="${!!ui.ren}" aria-label="Змінити ім’я та підпис">${ic('pen')}</button></div>${s.label ? `<p class="lbl">${esc(s.label)}</p>` : ''}`, { page: ui.from || 'tHome' }, `<button class="btn lt s" ${act('login', { s: s.id })}>Очима учня</button>`) + (ui.ren ? `<form class="plain stack nform" data-f="ren"><div class="cols two" style="gap:12px"><label>Ім’я (бачить учень)<input id="r-name" required maxlength="60" value="${dv('r-name', s.name)}"></label><label>Підпис для мене (учень не бачить)<input id="r-label" maxlength="80" placeholder="Наприклад, 8 клас, вівторок" value="${dv('r-label', s.label)}"></label><label>Рівень<input id="r-level" maxlength="12" value="${dv('r-level', s.level)}"></label></div><div class="row"><button class="btn s">Зберегти</button><button type="button" class="btn lt s" ${act('ren', { v: '' })}>Скасувати</button></div></form>` : '') + `<div class="utabs"><button ${act('tab', { t: 'res' })} aria-pressed="${res}">результати</button><button ${act('tab', { t: 'mat' })} aria-pressed="${ui.tab === 'mat'}">матеріал</button><button ${act('tab', { t: 'notes' })} aria-pressed="${ui.tab === 'notes'}">нотатки</button>${live ? `<button ${act('tab', { t: 'acc' })} aria-pressed="${acc}">доступ</button>` : ''}</div>`;
  if (acc) { const cd = s.code ? s.code.slice(0, 5) + '-' + s.code.slice(5) : '', link = location.origin + location.pathname; return top + `<section class="patch stack" style="--c:var(--beige)"><h2>код для входу</h2><p class="big" style="font-size:clamp(30px,9vw,44px);letter-spacing:.06em">${cd || 'створюю…'}</p><p>Надішли учневі посилання й код. Код замінює пароль, тож не викладай його у спільний чат.</p><p class="sm" style="overflow-wrap:anywhere">${esc(link)}</p><div class="row wrap"><button class="btn s" ${act('copy', { t: `${link}\nТвій код: ${cd}` })} ${cd ? '' : 'disabled'}>Скопіювати запрошення</button><button class="btn lt s" ${act('newCode')}>${ui.sure === 'code' ? 'Так, старий перестане діяти' : 'Новий код'}</button></div></section>
    <section class="plain stack"><h3>Видалити учня</h3><p>Зникнуть також усі його результати й речення. Повернути їх не вийде.</p><button class="btn lt s" style="justify-self:start" ${act('delStu')}>${ui.sure === 'del' ? `Так, видалити: ${esc(s.name)}` : 'Видалити'}</button></section>`; }
  if (ui.tab === 'notes') { const nk = ui.nk || 'word', l = notesOf(s), F0 = { word: ['Слово або фраза', 'Наприклад, actually', 'Пояснення і приклад', 'Значення, переклад або речення…'], grammar: ['Тема', 'Наприклад, agree with / agree on', 'Правило або приклади', 'Кожен приклад з нового рядка…'], said: ['Заголовок (не обов’язково)', 'Наприклад, на завтра', 'Порада', 'Що варто спробувати учневі…'] }[nk];
    return top + `<form class="plain stack nform" data-f="tnote"><div><h2>${ui.ne ? 'Змінити нотатку' : 'Нотатка з уроку'}</h2><p class="mut">Запиши те, що варто повторити після уроку.</p></div><div class="sw">${Object.entries(NOTE).map(([k, v]) => `<button type="button" ${act('nk', { k })} aria-pressed="${k === nk}">${v[2]}</button>`).join('')}</div><label>${F0[0]}<input id="tn-t" placeholder="${F0[1]}" value="${dv('tn-t')}"></label><label>${F0[2]}<textarea id="tn-x" rows="4" placeholder="${F0[3]}">${dv('tn-x')}</textarea></label><div class="row sp wrap"><span class="mut sm">Бачить: ${esc(s.name)}</span><div class="row">${ui.ne ? `<button type="button" class="btn lt s" ${act('editNote', { id: '' })}>Скасувати</button>` : ''}<button class="btn sq">${ui.ne ? 'Зберегти' : 'Додати нотатку'}</button></div></div></form>
    <section class="stack"><div class="row sp"><h2>Нотатки</h2><span class="mut">${plural(l.length, 'запис', 'записи', 'записів')}</span></div>${l.map(x => noteCard(x, x.note ? '' : `<button class="bare" ${act('noteMenu', { id: x.id })} aria-expanded="${ui.nm === x.id}" aria-label="Дії з нотаткою">${ic('dots')}</button>`, `${x.k ? NOTE[x.k][2] : 'Нотатка учня'} · ${ago(x.ts)}`, ui.nm === x.id ? `<div class="row wrap" style="margin-top:12px"><button class="btn lt s" ${act('editNote', { id: x.id })}>${ic('pen')} Змінити</button><button class="btn lt s" ${act('dropTNote', { id: x.id })}>${ic('bin')} Видалити</button></div>` : '')).join('') || '<p class="mut">Нотаток ще немає. Учень побачить їх у learn → notes.</p>'}</section>`; }
  if (res) { const wk = new Set(runsOf(s).filter(r => Date.now() - r.ts < 7 * DAY && s.units.includes(r.uid) && unitFor(s, r.uid).kinds.includes(r.kind)).map(r => r.uid + r.kind)).size, n = streak(s), rs = runsOf(s), up = t => t[0].toUpperCase() + t.slice(1), sh = ui.all ? rs : rs.slice(0, 10);
    return top + `<section class="stack"><p class="cap0">за останні 7 днів</p><div class="patch four" style="--c:var(--beige)"><p><b>${wk}/${t.tasks}</b>вправ</p><p><b>${t.bad}</b>${plural(t.bad, 'помилка', 'помилки', 'помилок').replace(/^\d+ /, '')}</p><p><b>${hard(s).length}</b>${plural(hard(s).length, 'складне слово', 'складні слова', 'складних слів').replace(/^\d+ /, '')}</p><p><b>${plural(n, 'день', 'дні', 'днів')}</b>серія</p></div></section>
    <section class="stack"><div class="row sp"><h2>Вправи</h2><span class="mut">${rs.length} виконано</span></div>${sh.map((r, i) => { const L = S.log.filter(l => l.run === r.id), bad = L.filter(l => !l.ok); return `<details class="ex" ${i === 0 ? 'open' : ''}><summary><span class="num">${String(i + 1).padStart(2, '0')}</span><span class="gr"><b>${esc(up(r.kind === 'game' ? 'game: ' + (GAMES[r.g]?.en || '') : kindOf(r.uid, r.kind).name))}</b><span class="mut sm">${esc(tpl(r.uid)?.title)} · ${ago(r.ts)}</span></span><span class="chip ${r.kind === 'own' || r.ok === r.total || r.kind === 'sort' || r.kind === 'game' || (r.kind === 'web' && full(r)) ? 'ok' : 'hot'}">${r.kind === 'own' ? 'речення' : r.kind === 'yg' ? 'приклади' : r.ok + ' / ' + r.total}</span><svg class="i chev" viewBox="0 0 24 24"><path d="${P.next}"/></svg></summary><div class="stack">${bad.map(l => `<div class="er"><p class="mut sm">Завдання ${L.indexOf(l) + 1}</p><p>${esc(l.q.replace(/\n/g, ' → '))}</p><p><s>${esc(l.ans || 'порожньо')}</s></p><p class="r"><span class="gr">${esc(l.right)}</span><i>${ic('ok')}</i></p></div>`).join('') + (r.kind === 'back' ? L.filter(l => l.ok && norm(l.ans) !== norm(l.right)).map(l => `<div class="er"><p class="mut sm">Свій варіант, зарахував учень</p><p>${esc(l.ans)}</p><p class="mut">Зразок: ${esc(l.right)}</p></div>`).join('') : '') || `<p class="mut">${r.kind === 'sort' ? `${r.no?.length ? `Не знає: ${esc(r.no.join(', '))}. ` : ''}${r.hm?.length ? `Сумнівається: ${esc(r.hm.join(', '))}.` : ''}` || 'Каже, що знає всі слова.' : r.kind === 'game' ? 'Гра зі словами. Помилки тут не записуються.' : r.kind === 'web' ? `Пройдено кроків: ${r.ok} з ${r.total}.` : r.kind === 'yg' ? 'Приклади нижче, у «Реченнях».' : r.kind === 'own' ? 'Речення нижче.' : 'Усе правильно з першого разу.'}</p>`}</div></details>`; }).join('') || '<p class="mut">Вправ ще не було.</p>'}${rs.length > sh.length ? `<button class="btn lt full" ${act('allRuns')}>Показати всі ${rs.length}</button>` : ''}</section>
    <section class="stack"><h2>Речення</h2>${S.subs.filter(x => x.sid === s.id).reverse().map(x => x.status === 'new' ? subCard(x) : `<div class="plain"><div class="row sp"><b style="white-space:pre-line">${esc(x.text)}</b><span class="chip ${x.status === 'ok' ? 'ok' : 'hot'}">${x.status === 'ok' ? 'зараховано' : 'доопрацювати'}</span></div><p class="mut">${esc(x.note)}</p></div>`).join('') || '<p class="mut">Речень ще не було.</p>'}</section>`; }
  const free = S.templates.filter(x => !s.units.includes(x.id) && (!own1(x) || x.book === '@' + s.id)), cur = s.units.at(-1);
  const acts = t => `<div class="acts"><button class="btn s" ${act('go', { page: 'les', u: t.id, to: s.id, s: s.id, via: 'stu' })}>${ic('cal')} Що дати</button><button class="btn lt s" ${act('go', { page: 'edit', u: t.id, s: s.id })}>${ic('pen')} Редагувати</button><button class="btn lt s ${t.id === cur ? 'is' : ''}" ${act('current', { u: t.id })} ${t.id === cur ? 'disabled' : ''}>${ic('home')} ${t.id === cur ? 'На головній' : 'На головну'}</button><button class="btn lt s" ${act('unassign', { u: t.id })}>${ic('bin')} Прибрати</button></div>`;
  const facts = t => { const u = unitFor(s, t.id), h = has(s, t.id); return [h.words ? ['book', plural(u.words.length, 'слово', 'слова', 'слів')] : ['book', 'лише вправи'], ['good', `${doneN(s, u)} з ${plural(u.kinds.length, 'вправи', 'вправ', 'вправ')}`]]; }, mine = t => { const n = unitFor(s, t.id).words.filter(w => w.mine).length; return n ? `<span class="chip mine">${plural(n, 'зміна', 'зміни', 'змін')} лише в цього учня ${ic('info')}</span>` : ''; };
  const main = cur && tpl(cur), rest = s.units.filter(u => u !== cur);
  return top + (main ? `<section class="stack"><div class="patch big1" style="--c:var(--rose)"><span class="tl0">${ic(lesIcon(main))}</span><div class="gr"><h2>${esc(main.title)}</h2>${facts(main).map(f => `<p>${ic(f[0])}${f[1]}</p>`).join('')}</div>${mine(main)}</div>${acts(main)}</section>` : '<p class="mut">Ще нічого не додано.</p>')
    + (rest.length ? `<section class="stack"><h2>Інші уроки</h2>${byBook(rest).map(([b, l]) => `${b ? `<p class="mut sm">${esc(b)}</p>` : ''}${l.map(t => `<details class="ex"><summary><span class="ti">${ic(lesIcon(t))}</span><span class="gr"><b>${esc(t.title)}</b><span class="mut sm">${facts(t).map(f => f[1]).join(' · ')}</span></span><svg class="i chev" viewBox="0 0 24 24"><path d="${P.next}"/></svg></summary><div class="stack">${mine(t)}${acts(t)}</div></details>`).join('')}`).join('')}</section>` : '')
    + (free.length ? `<section class="stack"><h2>Додати із заготовок</h2>${byBook(free.map(x => x.id)).map(([b, l]) => `${b ? `<div class="row sp"><p class="mut">${esc(b)}</p><button class="btn lt s" ${act('assignAll', { b })}>Додати всі</button></div>` : ''}<div class="cols two" style="gap:12px">${l.map(x => `<div class="plain row fr"><span class="ti">${ic(lesIcon(x))}</span><div class="gr"><b>${esc(x.title)}</b><p class="mut sm">${esc(x.level)} · ${plural(x.words.length, 'слово', 'слова', 'слів')}</p></div><button class="btn s" ${act('go', { page: 'les', u: x.id, to: s.id, s: s.id, via: 'stu' })}>Вибрати</button></div>`).join('')}</div>`).join('')}</section>` : '');
};
// Один редактор: з учнем міняє лише його версію, без учня міняє саму заготовку
V.edit = () => {
  const s = ui.s && stu(ui.s), t = tpl(ui.u), o = s && (s.ov[ui.u] || { w: {}, add: [] }), kinds = s ? unitFor(s, ui.u).kinds : null;
  const rows = s ? t.words.map(w => ({ ...w, ...(o.w[w.id] || {}), off: o.w[w.id] === 0, mine: !!o.w[w.id] })).concat(o.add.map(w => ({ ...w, own: 1, mine: 1 }))) : t.words;
  const form = w => `<form class="plain stack" data-f="word" data-id="${w.id || ''}"><div class="cols two" style="gap:12px"><label>Слово<input id="w-en" lang="en" required value="${dv('w-en', w.en)}"></label><label>Переклад<input id="w-uk" required value="${dv('w-uk', w.uk)}"></label><label>Приклад<input id="w-ex" lang="en" value="${dv('w-ex', w.ex)}"></label><label>Переклад прикладу<input id="w-exu" value="${dv('w-exu', w.exu)}"></label><label>Пояснення англійською<input id="w-def" lang="en" value="${dv('w-def', w.def)}"></label><label>Запитання, щоб використати слово<input id="w-pr" lang="en" value="${dv('w-pr', w.pr)}"></label></div><p class="mut sm">Щоб працювала вправа «впиши слово», приклад має містити це слово.</p><div class="row"><button class="btn s">Зберегти</button><button type="button" class="btn lt s" ${act('editWord', { id: '' })}>Скасувати</button></div></form>`;
  return head(`<h1>${esc(t.title)}</h1>`, s ? { page: 'tStu', s: s.id, tab: 'mat' } : { page: 'les', u: t.id }) + `<section class="fb" style="background:${s ? 'var(--mauve)' : 'var(--beige)'}">${bobik(s ? 'smile' : 'oops')}<div><b>${s ? `Особиста версія: ${esc(s.name)}` : 'Це сама заготовка'}</b><p>${s ? 'Заготовка й інші учні не зміняться.' : 'Зміни побачать усі, хто має цей урок. Особисті правки учнів збережуться.'}</p></div></section>
  ${s ? `<section class="stack"><h3>Комбінація вправ</h3><div class="ck">${kindsOf(t).filter(k => k !== 'sort').map(k => `<button ${act('kind', { k })} aria-pressed="${kinds.includes(k)}">${esc(kindOf(t.id, k).name)}</button>`).join('')}</div></section>` : ''}
  <section class="stack"><div class="row sp"><h3>Слова</h3><button class="btn s" ${act('editWord', { id: 'new' })}>${ic('plus')} Додати слово</button></div>${ui.word === 'new' ? form({}) : ''}
  <div class="stack">${rows.map(w => ui.word === w.id ? form(w) : `<div class="plain row ${w.off ? 'off' : ''}"><div class="gr"><b>${esc(w.en)}</b> <span class="mut">${esc(w.uk)}</span> ${w.def ? `<span class="sm">· ${esc(w.def)}</span>` : ''} ${w.off ? '<span class="chip">приховано</span>' : w.own ? '<span class="chip mine">додано</span>' : w.mine ? '<span class="chip mine">змінено</span>' : ''}<p class="sm">${esc(w.ex || '')}</p></div>${s && !w.own && (w.off || w.mine) ? `<button class="ib" ${act('resetWord', { id: w.id })} aria-label="Повернути як у заготовці: ${esc(w.en)}">${ic('undo')}</button>` : ''}${w.off ? '' : `<button class="ib" ${act('editWord', { id: w.id })} aria-label="Редагувати ${esc(w.en)}">${ic('pen')}</button><button class="ib" ${act('dropWord', { id: w.id })} aria-label="Прибрати ${esc(w.en)}">${ic('x')}</button>`}</div>`).join('') || '<p class="mut">Додай перше слово.</p>'}</div></section>`;
};
// Книга → розділ → уроки; у полі book: «Книга · Розділ 2»
const shelf = () => { const m = new Map(); byBook(S.templates.filter(t => !own1(t)).map(t => t.id)).forEach(([b, l]) => { const [k, ...r] = b.split(' · '), n = k || 'Окремі уроки'; m.set(n, [...(m.get(n) || []), [r.join(' · '), l]]); }); return [...m]; };
const isOpen = k => (ui.open || []).includes(k);
const fold = (k, body, cls, inner) => `<button class="fold ${cls}" ${act('fold', { k })} aria-expanded="${isOpen(k)}">${body}<svg class="i chev" viewBox="0 0 24 24"><path d="${P.next}"/></svg></button>${isOpen(k) ? `<div class="stack in">${inner()}</div>` : ''}`;
const lesRow = (t, i) => { const who = S.students.filter(s => s.units.includes(t.id)); return `<button class="step" ${act('go', { page: 'les', u: t.id, s: '', via: '' })}><span class="num">${i + 1}</span><span class="gr"><b>${esc(t.title)}</b><span class="mut sm">${esc(t.uk)}${who.length ? '. Мають: ' + who.map(tagged).join(', ') : ''}</span></span>${ic('next')}</button>`; };
V.tMat = () => `<div class="row sp"><h1>заготовки</h1>${bobik('tea', '', '--s:116px')}</div>
  ${shelf().map(([b, us], i) => { const n = us.reduce((x, [, l]) => x + l.length, 0); return `<section class="stack">${fold(b, `<span class="gr"><b class="big" style="font-size:28px">${esc(b)}</b><br><span class="sm">${plural(n, 'урок', 'уроки', 'уроків')}</span></span>`, `patch row" style="--c:${['var(--rose)', 'var(--beige)', 'var(--mauve)', 'var(--cocoa)'][i % 4]}`, () => us.map(([r, l]) => r ? fold(b + ' · ' + r, `<span class="gr"><b>${esc(r)}</b><span class="mut sm">${plural(l.length, 'урок', 'уроки', 'уроків')}</span></span>`, 'step sec', () => l.map(lesRow).join('')) : l.map(lesRow).join('')).join(''))}</section>`; }).join('')}
  ${live && !S.templates.length ? `<button class="btn s" style="justify-self:start" ${act('samples')}>Додати три приклади юнітів</button>` : ''}
  <form class="plain stack" data-f="tpl"><h3>Новий урок</h3><div class="cols two" style="gap:12px"><label>Книга<input id="t-book" value="${dv('t-book')}"></label><label>Розділ<input id="t-sec" value="${dv('t-sec')}"></label><label>Назва англійською<input id="t-en" required value="${dv('t-en')}"></label><label>Назва українською<input id="t-uk" value="${dv('t-uk')}"></label></div><button class="btn s" style="justify-self:start">Створити</button></form>`;
// Урок: інтерактивна частина і слова окремо, кожне можна дати учневі
const picked = (s, t) => { const k = t.id + (s?.id || ''); if (ui.pk?.k !== k) { const o = s?.ov[t.id]; ui.pk = { k, ids: t.words.filter(w => !(s && has(s, t.id).words && o?.w[w.id] === 0)).map(w => w.id) }; } return ui.pk.ids; };
V.les = () => {
  const t = tpl(ui.u), only = own1(t) && stu(t.book.slice(1)), s = only || stu(ui.to) || (S.students.length === 1 ? S.students[0] : null), h = s ? has(s, t.id) : {}, ids = picked(s, t), q = t.tasks || [], nm = s && esc(s.name);
  if (s) ui.to = s.id;
  return head(`<h1>${esc(t.title)}</h1>`, ui.via === 'stu' && s ? { page: 'tStu', s: s.id, tab: 'mat' } : { page: 'tMat' }) + `<p class="mut">${[own1(t) ? 'Особистий урок' : t.book, t.uk, t.level].filter(Boolean).map(esc).join(' · ')}</p>
  ${only ? '' : `<section class="stack"><h3>З ким працюємо?</h3>${S.students.length ? `<div class="ck">${S.students.map(x => `<button ${act('to', { s: x.id })} aria-pressed="${x === s}">${tagged(x)}</button>`).join('')}</div>` : '<p class="mut">Спершу додай учня у вкладці «учні».</p>'}</section>`}
  <section class="patch row wrap lesgo" style="--c:var(--mauve)">${bobik('hi')}<div class="gr"><h2>інтерактивний урок</h2><p>${webOf(t) ? (s ? `Відповіді збережуться окремо для: <b>${nm}</b>` : 'Обери учня вгорі, щоб відповіді збереглися окремо для нього') : t.slides?.length ? `${plural(t.slides.length, 'слайд', 'слайди', 'слайдів')} на весь екран: поширюєш екран і проводиш урок` : 'Ще не готовий. Напиши Claude в чаті, щоб зробити його з фрейму.'}</p></div>${webOf(t) ? `<div class="row wrap"><button class="btn" ${act('web', { u: t.id, w: s?.id || 'demo' })}>${webHas(t.id, s?.id || 'demo') ? 'Продовжити урок' : 'Почати урок'}</button>${webHas(t.id, s?.id || 'demo') ? `<button class="btn lt" ${act('webNew', { u: t.id, w: s?.id || 'demo' })}>Почати спочатку</button>` : ''}</div>` : t.slides?.length ? `<button class="btn" ${act('show', { u: t.id })}>Почати урок</button>` : ''}</section>
  <section class="patch stack" style="--c:var(--rose)"><div class="row sp wrap"><h2>вправи</h2>${h.les ? `<span class="chip ok">має ${nm}</span>` : ''}</div>
    ${q.map(x => `<details><summary><svg class="i chev" viewBox="0 0 24 24"><path d="${P.next}"/></svg><span class="gr"><b>${esc(x.en || x.name)}</b><br><span class="mut sm">${esc(x.et || x.task)}</span></span><span class="chip">${x.items.length}</span></summary><div>${x.items.map(y => `<div class="err"><span>${esc(y.q.replace(/\n/g, ' → '))}</span><span class="r">${esc(y.a.split('|').join(' / '))}</span></div>`).join('')}</div></details>`).join('') || (webOf(t) ? '' : '<p>Окремих вправ тут немає.</p>')}${webOf(t) ? '<p>Учень пройде цей самий інтерактивний урок сам, зі своїми відповідями.</p>' : ''}
    ${(q.length || webOf(t)) && s ? h.les ? `<button class="btn lt s" ${act('take', { p: 'les' })}>${webOf(t) ? 'Забрати урок' : 'Забрати вправи'}</button>` : `<button class="btn full" ${act('give', { p: 'les' })}>${webOf(t) ? 'Дати урок' : 'Дати вправи'}: ${nm}</button>` : ''}</section>
  <section class="patch stack" style="--c:var(--beige)"><div class="row sp wrap"><h2>слова уроку</h2>${h.words ? `<span class="chip ok">має ${nm}</span>` : ''}</div>
    <div class="row sp wrap"><p>Вибрано ${ids.length} з ${t.words.length}</p><div class="row"><button class="btn lt s" ${act('pickAll')}>${ids.length === t.words.length ? 'Зняти всі' : 'Вибрати всі'}</button><button class="btn lt s" ${act('go', { page: 'edit', u: t.id, s: '' })}>Редагувати</button></div></div>
    <div class="wl">${t.words.map(w => `<button ${act('pickW', { id: w.id })} aria-pressed="${ids.includes(w.id)}"><i>${ids.includes(w.id) ? ic('ok') : ''}</i><span><b>${esc(w.en)}</b> <span class="mut">${esc(w.uk)}</span></span></button>`).join('') || '<p>Слів ще немає.</p>'}</div>
    ${s && t.words.length ? `<button class="btn full" ${act('give', { p: 'words' })} ${ids.length ? '' : 'disabled'}>${h.words ? 'Оновити слова' : 'Дати слова'}: ${nm}, ${ids.length}</button>${h.words ? `<button class="btn lt s" ${act('take', { p: 'words' })}>Забрати слова</button>` : ''}` : ''}</section>`;
};
V.tStus = () => `<h1>учні</h1><div class="cols split"><section class="stack">${S.students.map(stuCard).join('')}</section>
  <form class="plain stack" data-f="stu"><h3>Новий учень</h3><label>Ім’я<input id="n-name" required value="${dv('n-name')}"></label><label>Слова дня<select id="n-group"><option value="teen" ${ui.draft['n-group'] === 'teen' ? 'selected' : ''}>підліткові</option><option value="adult" ${ui.draft['n-group'] === 'adult' ? 'selected' : ''}>дорослі</option></select></label><label>Рівень<input id="n-level" placeholder="A1" value="${dv('n-level')}"></label><button class="btn">Додати учня</button></form></div>${looks()}`;

/* ---------- показ ---------- */
const NAV = {
  s: [['home', 'home', 'home'], ['learn', 'learn', 'book'], ['practice', 'practice', 'game'], ['space', 'my space', 'user']],
  t: [['tHome', 'домашка', 'home', 'var(--rose)'], ['tStus', 'учні', 'people', 'var(--beige)'], ['tMat', 'заготовки', 'book', 'var(--mauve)'], ['gate', 'вийти', 'out', 'var(--cocoa)']]
};
const isT = p => /^t[A-Z]|^edit|^les|^show/.test(p);
function render(top) {
  const s = ui.me && stu(ui.me), t = isT(ui.page), bare = ['game', 'show', 'gate', 'run', 'result', 'wait', 'code', 'sign'].includes(ui.page) || (ui.page === 'pick' && !s.foku);
  const r = $('#root'); r.className = ui.page === 'show' ? 'showing' : 'app' + (ui.page === 'tStu' ? ' mid' : t || ui.page === 'pick' ? ' wide' : '') + (bare ? ' nonav' : '') + (top ? ' enter' : ''); r.innerHTML = V[ui.page](s);
  penSync();
  $('#nav').innerHTML = bare ? '' : `<nav aria-label="Розділи">${NAV[t ? 't' : 's'].map(n => `<button class="tab" style="--c:${n[3]}" ${act('go', { page: n[0] })} ${ui.page === n[0] || ({ unit: 'learn', wod: 'home', pick: 'space', tStu: 'tStus', edit: 'tMat', les: 'tMat' })[ui.page] === n[0] ? 'aria-current="page"' : ''}>${ic(n[2])}<span>${n[1]}</span></button>`).join('')}</nav>${!t && ui.preview && ui.page !== 'home' ? `<button class="prev" ${act('go', { page: 'gate' })}>${ic('back')} назад у кабінет</button>` : ''}`;
  if (top) scrollTo(0, 0);
}
const A = {
  tone: d => { paint(d.v === 'misty'); try { localStorage.setItem('space-tone', d.v); } catch {} return 'keep'; },
  flat: d => { document.documentElement.classList.toggle('tex', d.v === '0'); try { localStorage.setItem('space-flat', d.v); } catch {} return 'keep'; },
  login: d => { if (live) { back = { S: JSON.stringify(S), s: d.s }; ui.preview = 1; toast('Перегляд: відповіді не збережуться'); } ui.me = d.s; ui.look = undefined; ui.tried = ''; ui.page = stu(d.s).foku ? 'home' : 'pick'; },
  retry: () => { ui.why = ''; boot(); },
  copy: d => { navigator.clipboard?.writeText(d.t).then(() => toast('Скопійовано'), () => toast('Не вдалося скопіювати')); return 'no'; },
  newCode: () => { if (ui.sure !== 'code') { ui.sure = 'code'; return 'keep'; } ui.sure = ''; const s = stu(ui.s); Sync.resetCode(s.id).then(c => { s.code = c; toast('Код оновлено'); render(); }, () => toast('Не вдалося, перевір інтернет')); return 'keep'; },
  delStu: () => { if (ui.sure !== 'del') { ui.sure = 'del'; return 'keep'; } ui.sure = ''; const id = ui.s; S.students = S.students.filter(s => s.id !== id); for (const k of ['log', 'runs', 'subs']) S[k] = S[k].filter(x => x.sid !== id); ui.page = 'tStus'; toast('Учня видалено'); },
  samples: () => { S.templates.push(...TEMPLATES.map(t => { const id = uid(); return { ...t, id, words: t.words.map(w => ({ ...w, id: uid() })) }; })); return 'keep'; },
  go: d => { ui.why = ''; ui.sure = '';
    if (live && d.page === 'gate') { if (ui.preview) { S = JSON.parse(back.S); ui = { page: 'tStu', s: back.s, tab: 'res', draft: {} }; return; }
      if (Sync.waiting(S)) { toast('Ще не все збережено. Зачекай на інтернет'); Sync.push(() => S); return 'no'; }
      if (ui.sure2 !== ui.page) { ui.sure2 = ui.page; toast('Натисни ще раз, щоб вийти'); return 'no'; }
      Sync.leave().then(() => { S = null; ui = { page: 'code', draft: {} }; render(1); }); return 'no'; }
    ui.sure2 = ''; if (d.page === 'tStu' && ['tHome', 'tStus'].includes(ui.page)) ui.from = ui.page; for (const k of ['s', 'u', 'tab', 'to', 'via']) if (k in d) ui[k] = d[k]; ui.page = d.page; ui.word = null; ui.look = undefined; ui.tried = ''; ui.wq = undefined; ui.ua = ''; ui.ne = ui.nm = ui.ren = ''; ui.all = 0; ui.adding = ''; ui.draft = {}; },
  tab: d => { ui.tab = d.t; ui.sure = ''; ui.ne = ui.nm = ''; },
  wtab: d => { ui.wtab = d.t; ui.wpage = 0; return 'keep'; }, wpage: d => { ui.wpage = +d.p; return 'keep'; },
  wear: d => { const n = look(ui.look ?? stu(ui.me).foku).split('.'), i = SLOTS.indexOf(d.slot), on = d.n !== '0' && n[i] === d.n; n[i] = on ? 0 : d.n; ui.look = n.join('.'); ui.tried = on ? '' : (WEAR[d.slot][d.n - 1] || KNIT)[0]; return 'keep'; },
  set: d => { ui.look = d.c; ui.tried = ''; return 'keep'; }, undress: () => { ui.look = NAKED; ui.tried = ''; return 'keep'; },
  shuffle: () => { const h = hearts(stu(ui.me)); ui.look = SLOTS.map(k => { const ok = WEAR[k].flatMap((w, i) => w[3] <= h ? [i + 1] : []); return Math.random() < (k === 'hat' ? .9 : .5) && ok.length ? ok[Math.random() * ok.length | 0] : 0; }).join('.'); ui.tried = ''; return 'keep'; },
  dress: () => { const s = stu(ui.me); s.foku = look(ui.look ?? s.foku); ui.look = undefined; ui.page = 'home'; toast('look saved'); },
  reset: () => { S = seed(); ui = { page: 'gate', draft: {} }; toast('Приклад скинуто'); },
  say: d => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(d.t); u.lang = d.l || 'en-GB'; u.rate = .85; speechSynthesis.speak(u); } catch {} return 'no'; },
  saveWord: () => { const s = stu(ui.me), w = daily(s); s.saved.push({ id: 'd-' + w[0], en: w[0], uk: w[1], ex: w[2], daily: 1 }); toast('saved to my words'); return 'keep'; },
  seen: d => { S.subs.find(x => x.id === d.id).seen = 1; return 'keep'; },
  filter: d => { ui.filter = d.f; return 'keep'; },
  run: d => { if (d.k === 'web') return A.web({ u: d.u, w: ui.preview ? 'preview' : ui.me }); const s = stu(ui.me); startRun(s, d.u, d.k, d.k.startsWith('q:') ? tpl(d.u).tasks.find(q => 'q:' + q.id === d.k).items : unitFor(s, d.u).words); },
  mix: d => { const q = mixOf(stu(ui.me), d.u); if (q.length) openRun(d.u, 'mix', q); },
  redo: () => { const r = ui.run, q = r.q.filter((x, i) => i < r.n && S.log.some(l => l.run === r.id && !l.ok && l.wid === x.w.id)); openRun(r.uid, 'mix', q.map(x => ({ ...x, was: 1, toks: x.toks && shuffle(x.toks), opts: x.opts && shuffle(x.opts) }))); },
  learn: d => { ui.page = 'learn'; ui.ltab = d.t; }, wq: d => { ui.wq = d.v; return 'keep'; },
  adding: d => { ui.adding = d.v; return 'keep'; }, dropNote: d => { const s = stu(ui.me); s.saved = s.saved.filter(x => x.id !== d.id); return 'keep'; },
  noteMenu: d => { ui.nm = ui.nm === d.id ? '' : d.id; return 'keep'; }, allRuns: () => { ui.all = 1; return 'keep'; },
  editNote: d => { const x = stu(ui.s).ov._notes?.find(x => x.id === d.id); ui.ne = d.id; ui.nm = ''; if (x) ui.nk = x.k; ui.draft['tn-t'] = x?.t || ''; ui.draft['tn-x'] = x?.x || ''; if (x) scrollTo(0, 0); return 'keep'; },
  dropTNote: d => { const s = stu(ui.s); if (ui.ne === d.id) A.editNote({ id: '' }); s.ov._notes = s.ov._notes.filter(x => x.id !== d.id); return 'keep'; }, nk: d => { ui.nk = d.k; return 'keep'; },
  runHard: () => { const s = stu(ui.me), h = hard(s); if (h.length) startRun(s, h[0].uid, 'hard', h); },
  quit: () => { ui.page = 'home'; }, flip: () => { ui.run.open = !ui.run.open; ui.run.fl = 1; return 'keep'; },
  deck: (d, s) => { startRun(s, ui.run.uid, 'cards', unitFor(s, ui.run.uid).words, 1); },
  back: (d, s) => { answer(s, ui.run.ans, d.ok === '1'); A.next(d, s); },
  ygSel: d => { const q = ui.run.q[0]; if (q.sel.includes(d.i)) q.sel = q.sel.filter(x => x !== d.i); else if (q.sel.length > 1) { toast('two phrases are enough for today'); return 'no'; } else q.sel.push(d.i); return 'keep'; },
  card: (d, s) => { answer(s, d.ok === '1' ? ui.run.q[ui.run.i].w.en : 'ще не знаю', d.ok === '1'); A.next(d, s); },
  tri: d => { const r = ui.run, w = r.q[r.i].w; if (d.v === 'yes') { r.ok++; return A.next({}, stu(ui.me)); } (r[d.v] ||= []).push(w.en); r.st = 'tri'; return 'keep'; },
  opt: (d, s) => { const it = ui.run.q[ui.run.i], o = it.opts[d.i]; answer(s, o, o === rightOf(it)); return 'keep'; },
  put: d => { ui.run.built.push(+d.i); return 'keep'; }, unput: d => { ui.run.built.splice(+d.i, 1); return 'keep'; },
  checkBuild: (d, s) => { const r = ui.run, it = r.q[r.i], a = r.built.map(i => it.toks[i]).join(' '); answer(s, a, norm(a) === norm(it.w.ex)); return 'keep'; },
  next: (d, s) => { const r = ui.run; r.i++; r.st = 'ask'; r.open = false; ui.ua = ''; r.fl = 0; r.built = []; ui.draft.ans = ''; if (r.i >= r.q.length) finish(s); },
  web: d => { openWeb(tpl(d.u), d.w); return 'no'; },
  webNew: d => { try { localStorage.removeItem(webKey(d.u, d.w)); } catch {} openWeb(tpl(d.u), d.w); return 'no'; },
  ren: d => { ui.ren = d.v; for (const k of ['r-name', 'r-label', 'r-level']) delete ui.draft[k]; return 'keep'; },
  gall: d => { ui.gall = +d.v; return 'keep'; }, game: d => { gameNew(stu(ui.me), d.g); },
  gpair: d => { const g = ui.gm, id = d.side + d.i; g.miss = null; if (!g.sel || g.sel[0] === d.side) { g.sel = g.sel === id ? '' : id; return 'keep'; } if (g.sel.slice(1) === d.i) { g.done.push(d.i); g.ok++; fly(); if (g.done.length === g.n) { gameOver(stu(ui.me)); return; } } else { g.bad++; g.miss = [g.sel, id]; } g.sel = ''; return 'keep'; },
  gyes: d => { const g = ui.gm; if (Date.now() >= g.end) return 'no'; const ok = !!+d.v === g.yes; ok ? g.ok++ : g.bad++; g.fb = ok ? 'fy' : 'fn'; gameSprint(g); return 'keep'; },
  gban: d => { const g = ui.gm, o = g.opts[d.i]; g.ans = o.en; if (o === g.set[g.i]) { g.ok++; fly(); } else g.bad++; return 'keep'; },
  gnext: () => { const g = ui.gm; g.i++; if (g.i >= g.n) { gameOver(stu(ui.me)); return; } gameBanana(g); return 'keep'; },
  ua: d => { ui.ua = ui.ua === d.id ? '' : d.id; return 'keep'; },
  fold: d => { ui.open = isOpen(d.k) ? ui.open.filter(x => x !== d.k) : [...(ui.open || []), d.k]; return 'keep'; },
  to: d => { ui.to = d.s; return 'keep'; },
  pickW: d => { const p = ui.pk; p.ids = p.ids.includes(d.id) ? p.ids.filter(x => x !== d.id) : [...p.ids, d.id]; return 'keep'; },
  pickAll: () => { const l = tpl(ui.u).words.map(w => w.id); ui.pk.ids = ui.pk.ids.length === l.length ? [] : l; return 'keep'; },
  give: d => { const s = stu(ui.to), t = tpl(ui.u), h = has(s, t.id), now = h.on ? unitFor(s, t.id).kinds : [], o = ovOf(s, t.id), mine = k => isQ(k) === (d.p === 'les');
    if (d.p === 'words') t.words.forEach(w => { if (!ui.pk.ids.includes(w.id)) o.w[w.id] = 0; else if (o.w[w.id] === 0) delete o.w[w.id]; });
    if (!h[d.p]) o.kinds = kindsOf(t).filter(k => mine(k) || now.includes(k));
    if (!h.on) s.units.push(t.id); toast(d.p === 'les' ? `Вправи вже в учня: ${s.name}` : `Слова вже в учня: ${s.name}`); return 'keep'; },
  take: d => { const s = stu(ui.to), t = tpl(ui.u), left = unitFor(s, t.id).kinds.filter(k => isQ(k) !== (d.p === 'les')); ovOf(s, t.id).kinds = left.length ? left : null; if (!left.length) s.units = s.units.filter(x => x !== t.id); toast('Прибрано. Результати збережено'); return 'keep'; },
  assignAll: d => { const s = stu(ui.s), l = S.templates.filter(t => t.book === d.b && !s.units.includes(t.id)).map(t => t.id); l.forEach(u => { if (s.ov[u]) s.ov[u].kinds = null; }); s.units.push(...l.slice(1), l[0]); toast('Уроки додано. На головній перший, інші нижче'); return 'keep'; },
  current: d => { const s = stu(ui.s); s.units = [...s.units.filter(u => u !== d.u), d.u]; toast('Тепер цей урок на головній'); return 'keep'; },
  unassign: d => { const s = stu(ui.s); s.units = s.units.filter(u => u !== d.u); toast('Прибрано. Результати й правки збережено'); return 'keep'; },
  kind: d => { const s = stu(ui.s), o = ovOf(s, ui.u), k = unitFor(s, ui.u).kinds; if (k.includes(d.k) && k.length === 1) { toast('Залиш хоча б одну вправу'); return 'no'; } o.kinds = kindsOf(tpl(ui.u)).filter(x => x === d.k ? !k.includes(x) : k.includes(x)); return 'keep'; },
  editWord: d => { ui.word = d.id || null; for (const k of ['w-en', 'w-uk', 'w-ex', 'w-exu', 'w-def', 'w-pr']) delete ui.draft[k]; return 'keep'; },
  resetWord: d => { delete ovOf(stu(ui.s), ui.u).w[d.id]; return 'keep'; },
  dropWord: d => { if (ui.s) { const o = ovOf(stu(ui.s), ui.u), n = o.add.length; o.add = o.add.filter(w => w.id !== d.id); if (n === o.add.length) o.w[d.id] = 0; } else { const t = tpl(ui.u); t.words = t.words.filter(w => w.id !== d.id); toast('Слово прибрано із заготовки'); } return 'keep'; }
};
const val = id => ($('#' + id)?.value || '').trim();
const enter = async (fn, bad) => { ui.busy = 1; ui.why = ''; render(); try { const w = await fn(); ui.busy = 0; if (w) { ui.why = w; render(); } else await boot(); } catch (e) { ui.busy = 0; ui.why = bad(e); render(); } };
const F = {
  ren: () => { const s = stu(ui.s), n = val('r-name'); if (!n) return 'no'; s.name = n; s.label = val('r-label'); s.level = val('r-level') || s.level; A.ren({ v: '' }); toast('Збережено'); return 'keep'; },
  note: () => { const x = val('n-own'); if (!x) return 'no'; stu(ui.me).saved.push({ id: 'n-' + uid(), note: 1, x, ts: Date.now() }); ui.draft['n-own'] = ''; ui.adding = ''; toast('note saved'); return 'keep'; },
  tnote: () => { const t = val('tn-t'), x = val('tn-x'); if (!t && !x) return 'no'; const N = stu(ui.s).ov._notes ||= [], o = ui.ne && N.find(n => n.id === ui.ne); if (o) Object.assign(o, { k: ui.nk || 'word', t, x }); else N.push({ id: uid(), k: ui.nk || 'word', t, x, ts: Date.now() }); ui.ne = ''; ui.draft['tn-t'] = ui.draft['tn-x'] = ''; toast('Нотатка вже в учня'); return 'keep'; },
  code: () => { const c = val('code'); ui.draft.code = c; enter(async () => await Sync.code(c) ? '' : 'Такого коду немає. Перевір літери.', e => e.status === 429 ? 'Забагато спроб. Зачекай трохи.' : 'Не вдалося увійти. Перевір інтернет.'); return 'no'; },
  sign: (f, s, b) => { const m = val('email'), p = $('#pass').value, up = b?.value === 'up'; ui.draft.email = m; enter(async () => { if (!up) { await Sync.signIn(m, p); return ''; } return (await Sync.signUp(m, p)).session ? '' : 'Лист надіслано. Підтверди пошту й натисни «Увійти».'; }, e => /invalid.*cred/i.test(e.message) ? 'Пошта або пароль не підходять.' : /not confirmed/i.test(e.message) ? 'Спершу підтверди пошту в листі.' : /already/i.test(e.message) ? 'Такий акаунт уже є. Натисни «Увійти».' : 'Не вдалося: ' + e.message); return 'no'; },
  type: (f, s) => { const it = ui.run.q[ui.run.i], a = val('ans'); if (!a) return 'no'; ui.draft.ans = a; answer(s, a, (it.k === 'fill' ? it.a.split('|') : [it.w.en]).some(x => norm(a) === norm(x))); return 'keep'; },
  back: (f, s) => { const r = ui.run, w = r.q[r.i].w, a = val('ans'), full = x => norm(x).replace(/n't\b/g, ' not').replace(/\bcan not\b/g, 'cannot').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/\b(it|he|she|that|there)'s\b/g, '$1 is'); if (!a) return 'no'; if (full(a) === full(w.ex)) answer(s, a, true); else { r.st = 'cmp'; r.ans = a; } return 'keep'; },
  yg: (f, s) => { const r = ui.run, q = r.q[0], got = q.list.filter(x => q.sel.includes(x.id)).map(x => [x, [1, 2].map(n => val(`yg${n}-${x.id}`)).filter(Boolean)]).filter(x => x[1].length); if (!got.length) { toast('write at least one example'); return 'no'; } got.forEach(([x, t]) => { S.subs.push({ id: uid(), sid: s.id, uid: r.uid, word: x.en + YG, text: t.join('\n'), ts: Date.now(), status: 'new', note: '' }); [1, 2].forEach(n => { ui.draft[`yg${n}-${x.id}`] = ''; }); }); r.ok = 1; finish(s); },
  own: (f, s) => { const r = ui.run, w = r.q[r.i].w, a = val('ans'); if (!a) return 'no'; S.subs.push({ id: uid(), sid: s.id, uid: r.uid, word: w.pr ? w.en.split('|')[0] + ' · ' + w.pr : w.en, text: a, ts: Date.now(), status: 'new', note: '' }); r.ok++; A.next({}, s); },
  sub: (f, s, b) => { const x = S.subs.find(x => x.id === f.dataset.id); x.note = val('note-' + x.id); x.status = b?.value || 'ok'; toast('Учень побачить відповідь на головній'); return 'keep'; },
  word: f => {
    const w = { en: val('w-en'), uk: val('w-uk'), ex: val('w-ex'), exu: val('w-exu'), def: val('w-def'), pr: val('w-pr') }, id = f.dataset.id; if (!w.en || !w.uk) return 'no';
    if (ui.s) { const o = ovOf(stu(ui.s), ui.u), a = o.add.find(x => x.id === id); if (!id) o.add.push({ id: uid(), ...w }); else if (a) Object.assign(a, w); else o.w[id] = w; }
    else { const t = tpl(ui.u); if (!id) t.words.push({ id: uid(), ...w }); else Object.assign(t.words.find(x => x.id === id), w); }
    A.editWord({}); toast('Збережено'); return 'keep';
  },
  tpl: () => { const t = { id: uid(), title: val('t-en'), uk: val('t-uk'), level: 'A1', words: [], tasks: [], book: [val('t-book'), val('t-sec')].filter(Boolean).join(' · ') }; if (!t.title) return 'no'; S.templates.push(t); A.go({ page: 'edit', u: t.id, s: '' }); },
  stu: () => { const s = { id: uid(), name: val('n-name'), group: val('n-group'), level: val('n-level') || 'A1', foku: null, units: [], saved: [], ov: {} }; if (!s.name) return 'no'; S.students.push(s); A.go({ page: 'tStu', s: s.id, tab: 'mat' }); ui.from = 'tStus'; toast('Учня додано. Обери матеріал'); }
};
const done = r => { save(); if (r !== 'no') { render(r !== 'keep'); if (ui.page === 'run') ($('#nextBtn') || (ui.run.st === 'ask' && $('input#ans')))?.focus?.({ preventScroll: true }); } };
/* готовий урок на весь екран поверх додатка; відповіді кожного учня лежать окремо */
const webKey = (u, w) => `lesson:${u}:${w}`, webGet = (u, w) => { try { return localStorage.getItem(webKey(u, w)); } catch { return null; } };
function webHas(u, w) { return !!webGet(u, w); }
const webDone = v => { try { return Object.keys(JSON.parse(v).done || {}).length; } catch { return 0; } };
let web = null;
async function openWeb(t, w) {
  if (web) return; const box = document.createElement('div'); box.className = 'webl'; box.innerHTML = `<p class="mut">${ui.me ? 'opening your lesson...' : 'Відкриваю урок…'}</p><div class="wb"><button class="ib" data-w="full" aria-label="На весь екран">${ic('full')}</button><button class="ib" data-w="x" aria-label="${ui.me ? 'Close the lesson' : 'Закрити урок'}">${ic('x')}</button></div>`;
  web = { box, t, w, me: ui.me, was: webDone(webGet(t.id, w)), last: null }; document.body.append(box); document.body.style.overflow = 'hidden';
  box.addEventListener('click', e => { const b = e.target.closest('[data-w]')?.dataset.w; if (b === 'x') closeWeb(); if (b === 'full') document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.().catch(() => {}); });
  if (!ui.me) box.requestFullscreen?.().catch(() => {});
  try {
    const html = await Sync.lesson(webOf(t).file); if (web?.box !== box) return;
    const f = document.createElement('iframe'); f.title = t.title; f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals'); f.allow = 'autoplay; clipboard-write; fullscreen';
    f.srcdoc = html.replace('"/*STATE*/"', () => JSON.stringify(webGet(t.id, w) || '').replace(/</g, '\\u003c')); web.f = f; box.querySelector('p').replaceWith(f);
  } catch { if (web?.box === box) { closeWeb(); toast(ui.me ? 'The lesson did not open. Check the internet.' : 'Урок не відкрився. Перевір інтернет.'); } }
}
function closeWeb() {
  const x = web; if (!x) return; web = null; if (document.fullscreenElement) document.exitFullscreen(); x.box.remove(); document.body.style.overflow = '';
  const n = webDone(x.last); if (x.me && S && stu(x.me) && n > x.was) { S.runs.push({ id: uid(), sid: x.me, uid: x.t.id, kind: 'web', ts: Date.now(), ok: n, total: webOf(x.t).n || n }); save(); }
  render();
}
addEventListener('message', e => { if (!web?.f || e.source !== web.f.contentWindow || !e.data?.lesson || typeof e.data.state !== 'string' || e.data.state.length > 2e5) return; web.last = e.data.state; try { localStorage.setItem(webKey(web.t.id, web.w), web.last); } catch {} });
addEventListener('keydown', e => { if (web && e.key === 'Escape' && !document.fullscreenElement) closeWeb(); });
const penSync = window.lessonShow({ V, A, P, act, esc, bobik, ic, tpl, render, canSpeak, ui: () => ui });
addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) done(A[b.dataset.a](b.dataset, ui.me && stu(ui.me))); });
addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (F[f.dataset.f]) done(F[f.dataset.f](f, ui.me && stu(ui.me), e.submitter)); });
addEventListener('input', e => { if (!e.target.id) return; ui.draft[e.target.id] = e.target.value; if (e.target.id === 'find') { const s = stu(ui.me); $('#list').innerHTML = wordList(s, wordsOf(s).concat(s.saved), norm(e.target.value), ui.filter || 'all'); } });

// Живий режим: вхід, свіжі дані, повторне надсилання
async function boot() {
  const pg = ui.page, dr = ui.draft; if (pg !== 'sign' && pg !== 'code') { ui.page = 'wait'; render(); }
  try {
    const o = await Sync.open(); if (!o.role) { ui = { page: pg === 'sign' ? 'sign' : 'code', draft: dr, why: o.why || '' }; return render(1); }
    S = o.S; ui = o.role === 'teacher' ? { page: 'tHome', draft: {} } : { page: S.students[0].foku ? 'home' : 'pick', me: S.students[0].id, draft: {} };
    if (o.off) toast('Немає зв’язку. Показую збережене');
  } catch (e) { ui.page = 'wait'; ui.why = 'Не вдалося під’єднатися. Перевір інтернет.'; }
  render(1);
}
let fresh = 0;
async function refresh() {
  if (!S || ui.preview || Date.now() - fresh < 15000) return; fresh = Date.now();
  try { const n = await Sync.refresh(() => S); if (!n || ui.preview) return; const calm = !Object.values(ui.draft).some(Boolean) && !ui.word && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !['run', 'pick', 'result', 'show', 'game'].includes(ui.page);
    S = n; if (ui.s && !stu(ui.s) && ui.page === 'tStu') ui.page = 'tHome'; if (calm) render(); } catch (e) { if (e.gone) { await Sync.leave(); S = null; ui = { page: 'code', draft: {}, why: 'Код більше не діє. Попроси в учительки новий.' }; render(1); } }
}
if (live) { addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); addEventListener('online', refresh); setInterval(() => { if (!document.hidden) refresh(); }, 60000); }
const start = d => { if (live) return boot(); S = load(); if (d && d.ui && V[d.ui.page]) ui = d.ui; try { render(); } catch { ui = { page: 'gate', draft: {} }; render(); } };
window.claude?.hot?.snapshot?.(() => ({ ui }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
