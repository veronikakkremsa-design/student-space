// Зв'язок з базою. Застосунок працює з об'єктом S, а тут S порівнюється з тим, що вже є в базі,
// і надсилається лише різниця. Без інтернету зміни чекають на пристрої.
const Sync = (() => {
  const cache = {};
  const C = window.SPACE || {}, on = !!(C.url && C.key && window.supabase);
  const sb = on ? window.supabase.createClient(C.url, C.key, { auth: { storageKey: 'space-auth', detectSessionInUrl: true } }) : null;
  let base = null, role = null, me = null, key = '', busy = null, again = false;
  const js = JSON.stringify, iso = t => new Date(t).toISOString();
  const ok = r => { if (r.error) throw r.error; return r.data; };

  // S -> рядки бази
  const rows = S => role === 'teacher' ? {
    units: S.templates.map((u, i) => ({ id: u.id, title: u.title, uk: u.uk, level: u.level, words: u.words, pos: i, book: u.book, tasks: u.tasks, slides: u.slides })),
    students: S.students.map(s => ({ id: s.id, name: s.name, grp: s.group, level: s.level, units: s.units, ov: s.ov })),
    labels: S.students.map(s => ({ id: s.id, label: s.label || '' })),
    review: S.subs.map(x => ({ id: x.id, status: x.status, note: x.note }))
  } : {
    events: S.log.map(l => ({ id: l.id, student: me, kind: 'log', data: l, ts: iso(l.ts) })).concat(S.runs.map(r => ({ id: r.id, student: me, kind: 'run', data: r, ts: iso(r.ts) }))),
    subs: S.subs.map(x => ({ id: x.id, student: me, unit: x.uid || null, word: x.word, body: x.text, ts: iso(x.ts) })),
    seen: S.subs.map(x => ({ id: x.id, seen: !!x.seen })),
    me: S.students.map(s => ({ id: s.id, foku: s.foku, saved: s.saved }))
  };
  // події та речення не змінюються, тож для них досить id
  const print = (t, r) => t === 'events' || t === 'subs' ? 1 : js(r);
  const index = S => Object.fromEntries(Object.entries(rows(S)).map(([t, l]) => [t, Object.fromEntries(l.map(r => [r.id, print(t, r)]))]));
  function diff(S) {
    const d = [], now = rows(S);
    for (const t in now) {
      const b = base[t] ||= {}, ch = now[t].filter(r => b[r.id] !== print(t, r) && !(t === 'labels' && !r.label && !(r.id in b)));
      for (const r of ch) d.push({ t, r, fresh: !(r.id in b) });
      if (t === 'units' || t === 'students') { const ids = new Set(now[t].map(r => r.id)); for (const id in b) if (!ids.has(id)) d.push({ t, del: id }); }
    }
    return d;
  }
  const keep = S => { try { localStorage.setItem(key, js({ S, base })); } catch {} };

  async function push(getS) {
    if (!on || !role) return true;
    if (busy) { again = true; return busy; }
    busy = (async () => {
      do {
        again = false;
        const d = diff(getS()), ev = d.filter(x => x.t === 'events');
        for (let i = 0; i < ev.length; i += 200) { const p = ev.slice(i, i + 200); ok(await sb.from('events').upsert(p.map(x => x.r), { onConflict: 'id', ignoreDuplicates: true })); p.forEach(x => base.events[x.r.id] = 1); }
        for (const x of d) {
          if (x.t === 'events') continue;
          if (x.del) { ok(await sb.from(x.t).delete().eq('id', x.del)); delete base[x.t][x.del]; continue; }
          const { id, ...f } = x.r;
          if (x.t === 'units' || x.t === 'students') {
            if (x.fresh) { const got = ok(await sb.from(x.t).upsert(x.r, { onConflict: 'id' }).select()); if (x.t === 'students') { const s = getS().students.find(s => s.id === id); if (s) s.code = got[0].code; } }
            else ok(await sb.from(x.t).update(f).eq('id', id));
          } else if (x.t === 'labels') ok(await sb.from('labels').upsert(x.r, { onConflict: 'id' }));
          else if (x.t === 'review') ok(await sb.from('subs').update(f).eq('id', id));
          else if (x.t === 'subs') ok(await sb.from('subs').upsert(x.r, { onConflict: 'id', ignoreDuplicates: true }));
          else if (x.t === 'seen') { if (f.seen) ok(await sb.rpc('seen_sub', { i: id })); }
          else if (x.t === 'me') ok(await sb.rpc('set_me', { f: f.foku, sv: f.saved }));
          base[x.t][id] = print(x.t, x.r);
        }
        keep(getS());
      } while (again);
      return true;
    })().catch(e => { console.warn('sync', e.message || e); return false; }).finally(() => { busy = null; });
    return busy;
  }

  async function pull() {
    const evs = []; for (let i = 0; i < 20; i++) { const p = ok(await sb.from('events').select('id,student,kind,data').order('ts', { ascending: false }).order('id').range(i * 1000, i * 1000 + 999)); evs.push(...p); if (p.length < 1000) break; }
    // підписи бачить лише вчителька: в учня на цю таблицю немає прав
    const lb = role === 'teacher' ? Object.fromEntries(ok(await sb.from('labels').select('id,label')).map(r => [r.id, r.label])) : {};
    const [u, s, x] = (await Promise.all([sb.from('units').select('*').order('pos'), sb.from('students').select('*').order('created_at'), sb.from('subs').select('*').order('ts').limit(1000)])).map(ok);
    evs.reverse();
    // дані подій пише пристрій учня, тож власника беремо з бази, а числа й типи перевіряємо
    const K = ['cards', 'choose', 'type', 'build', 'own', 'hard', 'mix', 'web', 'sort', 'game', 'back', 'yg'], good = evs.filter(e => K.includes(e.data.kind) || /^q:[\w-]+$/.test(e.data.kind)).map(e => ({ kind: e.kind, data: { ...e.data, id: e.id, sid: e.student, ts: +e.data.ts || 0, ok: e.kind === 'run' ? +e.data.ok || 0 : !!e.data.ok, total: +e.data.total || 0 } }));
    const S = {
      v: 1, templates: u.map(({ id, title, uk, level, words, book, tasks, slides }) => ({ id, title, uk, level, words, book: book || '', tasks: tasks || [], slides: slides || [] })),
      students: s.map(r => ({ id: r.id, name: r.name, label: lb[r.id] || '', group: r.grp, level: r.level, foku: r.foku, units: r.units, ov: r.ov, saved: r.saved, code: r.code, seen: r.seen && +new Date(r.seen) })),
      log: good.filter(e => e.kind === 'log').map(e => e.data), runs: good.filter(e => e.kind === 'run').map(e => e.data),
      subs: x.map(r => ({ id: r.id, sid: r.student, uid: r.unit, word: r.word, text: r.body, ts: +new Date(r.ts), status: r.status, note: r.note, seen: r.seen }))
    };
    // учень бачить лише призначені юніти, навіть якщо якийсь щойно видалено
    const have = new Set(S.templates.map(t => t.id)); S.students.forEach(s => s.units = s.units.filter(i => have.has(i)));
    if (role === 'student' && !S.students.length) throw Object.assign(new Error('no student'), { gone: 1 });
    return S;
  }
  // Свіжий стан із бази. Спершу надсилаємо те, що чекає.
  async function refresh(getS) {
    if (!(await push(getS))) return null;
    const S = await pull(); if (diff(getS()).length) return null;
    base = index(S); keep(S); return S;
  }
  // Хто увійшов: { role, S } або { role: null }
  async function open() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) { role = null; return { role }; }
    key = 'space-' + session.user.id;
    let c = null; try { c = JSON.parse(localStorage.getItem(key)); } catch {}
    role = session.user.is_anonymous ? 'student' : 'teacher';
    try {
      if (role === 'teacher') { if (!ok(await sb.rpc('claim_teacher'))) { await leave(); return { role: null, why: 'Цей акаунт не має кабінету вчительки.' }; } }
      else { me = ok(await sb.rpc('my_student')); if (!me) { await leave(); return { role: null, why: 'Код більше не діє. Попроси в учительки новий.' }; } sb.rpc('touch_me').then(() => {}); }
      if (c) { base = c.base; await push(() => c.S); if (diff(c.S).length) return { role, S: c.S, off: 1 }; }
      const S = await pull(); base = index(S); keep(S); return { role, S };
    } catch (e) {
      if (e.gone) { await leave(); return { role: null, why: 'Код більше не діє. Попроси в учительки новий.' }; }
      if (c) { base = c.base; me ||= c.S.students[0]?.id; return { role, S: c.S, off: 1 }; }
      throw e;
    }
  }
  async function code(c) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) ok(await sb.auth.signInAnonymously());
    return ok(await sb.rpc('claim_code', { c }));
  }
  async function leave() { try { if (key) localStorage.removeItem(key); } catch {} role = me = base = null; await sb.auth.signOut({ scope: 'local' }); }
  return {
    on, open, push, refresh, code, leave, keep: S => base && keep(S), waiting: S => !!base && diff(S).length > 0,
    signIn: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })),
    signUp: async (email, password) => ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })),
    lesson: async f => { if (cache[f]) return cache[f]; return cache[f] = await ok(await sb.storage.from('lessons').download(f)).text(); },
    resetCode: async s => ok(await sb.rpc('reset_code', { s }))
  };
})();
