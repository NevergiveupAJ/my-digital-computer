'use strict';
/* app-tools.js — Calculator, Calendar, Task Manager, System Information, App Manager. */

OS.app({
  id: 'calculator', name: 'Calculator', desc: 'Do sums', w: 340, h: 520,
  run(win) {
    let ex = '', done = false; const sm = h('small', {}), big = h('b', {}, '0');
    const draw = () => { big.textContent = ex || '0'; big.style.fontSize = ex.length > 22 ? '20px' : ex.length > 13 ? '26px' : ''; };
    const press = k => {
      if (k === 'C') { ex = ''; sm.textContent = ''; } else if (k === '⌫') ex = done ? '' : ex.slice(0, -1);
      else if (k === '=') { if (!ex) return; try { const v = String(calculate(ex)).replace('-', '−'); KV.set('calcHist', [{ ex, v }, ...KV.get('calcHist', [])].slice(0, 30)); sm.textContent = ex + ' ='; ex = v; done = true; draw(); return; } catch (e) { sm.textContent = e.message; return; } }
      else if (k === '±') ex = ex ? (/^−\((.*)\)$/.test(ex) ? ex.slice(2, -1) : /^−?[\d.]+$/.test(ex) ? (ex[0] === '−' ? ex.slice(1) : '−' + ex) : `−(${ex})`) : '−';
      else { if (done && /[\d.(√]/.test(k)) ex = ''; if (/^[+×÷^]$/.test(k) && !ex) return; if (/^[+×÷^−]$/.test(k) && /[+×÷^−]$/.test(ex)) ex = ex.slice(0, -1); if (k === '.' && /\.\d*$/.test(ex)) return; ex += k === '√' ? '√(' : k; }
      done = false; draw();
    };
    const keys = ['C', '(', ')', '⌫', '√', '^', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='];
    win.body.classList.add('flush');
    win.body.append(h('div', { class: 'calc' }, h('div', { class: 'show' }, sm, big), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: e => { const H = KV.get('calcHist', []); OS.menuAt(e.currentTarget, H.length ? [...H.slice(0, 12).map(x => ({ label: `${x.ex} = ${x.v}`, run: () => { ex = x.v; done = true; draw(); } })), '-', { label: 'Clear history', icon: 'trash', run: () => KV.set('calcHist', []) }] : [{ label: 'No history yet', disabled: true, run() {} }]); } }, 'History'), h('button', { class: 'btn', onclick: () => OS.copyText(ex.replace(/−/g, '-') || '0') }, 'Copy')),
      h('div', { class: 'keys' }, keys.map(k => h('button', { class: k === '=' ? 'eq' : /[\d.]/.test(k) ? '' : 'f', onclick: () => press(k), 'aria-label': { '⌫': 'Delete', '±': 'Plus or minus', '√': 'Square root' }[k] }, k)))));
    win.key = e => { const k = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Delete: 'C' }[e.key] || e.key; if (keys.includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) { press(k); return true; } };
  }
});

/* The month grid is shared by the Calendar app and the clock pop-up. */
const Cal = {
  events: () => KV.get('events', []),
  month(y, m, pick, onpick) {
    const first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), has = new Set(this.events().map(e => e.date)), now = ymd(new Date());
    return h('div', { class: 'month' }, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => h('small', {}, d)), Array.from({ length: 42 }, (_, i) => { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), k = ymd(d); return h('button', { class: `day${d.getMonth() !== m ? ' off' : ''}${k === now ? ' now' : ''}${k === pick ? ' pick' : ''}`, 'aria-label': d.toDateString() + (has.has(k) ? ', has events' : ''), onclick: () => onpick(k) }, d.getDate(), has.has(k) ? h('i') : null); }));
  },
  async edit(date, ev) {
    const t = h('input', { class: 'field', placeholder: 'What is happening?', value: ev?.title || '', 'aria-label': 'Title' }), d = h('input', { class: 'field', type: 'date', value: ev?.date || date, 'aria-label': 'Date' }), c = h('input', { class: 'field', type: 'time', value: ev?.time || '', 'aria-label': 'Time' });
    const r = await OS.dialog({ title: ev ? 'Edit event' : 'New event', body: h('div', { class: 'stack' }, t, d, h('div', {}, c, h('p', { class: 'small', style: 'margin-top:6px' }, 'Time is optional. You get a reminder at that time only while this computer is open on your screen.'))), buttons: [ev ? { label: 'Delete', value: 'del', danger: true } : CANCEL, { label: 'Save', value: 'ok', primary: true }] });
    if (r === 'del') await KV.set('events', this.events().filter(e => e.id !== ev.id)); if (r === 'ok') { if (!t.value.trim() || !d.value) return OS.toast('An event needs a title and a date.'); await KV.set('events', [...this.events().filter(e => e.id !== ev?.id), { id: ev?.id || uid(), title: t.value.trim(), date: d.value, time: c.value }]); } emit('events');
  },
  remind() { const now = new Date(), k = ymd(now), t = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'); let hit = false; const ev = this.events().map(e => e.date === k && e.time && e.time <= t && !e.told ? (hit = true, OS.notify('Reminder', `${e.title} (${e.time})`, { icon: 'calendar' }), { ...e, told: true }) : e); if (hit) KV.set('events', ev); }
};
OS.app({
  id: 'calendar', name: 'Calendar', desc: 'Dates, events and reminders', w: 520, h: 620, single: true,
  run(win, args) {
    let pick = args.date || ymd(new Date()), [y, m] = pick.split('-').map(Number); m--;
    const draw = () => { const ev = Cal.events().filter(e => e.date === pick).sort((a, b) => (a.time || '').localeCompare(b.time || '')), go = d => { const n = new Date(y, m + d, 1); y = n.getFullYear(); m = n.getMonth(); draw(); }; const T = (g, l, f) => h('button', { class: 'tool', 'aria-label': l, onclick: f }, glyph(g));
      win.body.replaceChildren(h('div', { class: 'bar' }, T('back', 'Previous month', () => go(-1)), h('b', { class: 'grow', style: 'text-align:center' }, new Date(y, m, 1).toLocaleDateString([], { month: 'long', year: 'numeric' })), T('fwd', 'Next month', () => go(1)), h('button', { class: 'tool', onclick: () => { pick = ymd(new Date()); [y, m] = pick.split('-').map(Number); m--; draw(); } }, 'Today')),
        h('div', { class: 'pad' }, Cal.month(y, m, pick, k => { pick = k; const p = k.split('-').map(Number); y = p[0]; m = p[1] - 1; draw(); })),
        h('div', { class: 'pad stack', style: 'padding-top:0' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, new Date(pick + 'T12:00').toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })), h('button', { class: 'btn pri', onclick: () => Cal.edit(pick) }, glyph('plus'), 'Event')), ev.length ? ev.map(e => h('button', { class: 'li', onclick: () => Cal.edit(pick, e) }, appIcon('calendar'), h('div', {}, h('b', {}, e.title), h('small', {}, e.time ? fmtTime(e.date + 'T' + e.time) : 'All day')))) : h('p', { class: 'dim' }, 'Nothing planned for this day.'))); };
    win.args = a => { if (a.date) { pick = a.date; [y, m] = pick.split('-').map(Number); m--; draw(); } }; on('events', draw, win); draw();
  }
});

OS.fps = 0; { let n = 0, t = performance.now(); const f = now => { n++; if (now - t >= 1000) { OS.fps = Math.round(n * 1000 / (now - t)); n = 0; t = now; } if (OS.wins.some(w => w.app.id === 'tasks')) requestAnimationFrame(f); }; OS.countFps = () => { n = 0; t = performance.now(); requestAnimationFrame(f); }; }
const storageInfo = async () => { let q = 0, u = 0; try { const e = await navigator.storage.estimate(); q = e.quota; u = e.usage; } catch {} return { quota: q, usage: u }; };
OS.app({
  id: 'tasks', name: 'Task Manager', desc: 'See and stop running apps', w: 520, h: 520, single: true,
  run(win) {
    const rows = h('tbody'), fps = h('div', { class: 'big' }), files = h('div', { class: 'big' }), up = h('div', { class: 'big' });
    const draw = () => { rows.replaceChildren(...OS.wins.map(w => h('tr', {}, h('td', {}, w.label.textContent), h('td', {}, w.minimized ? 'Minimized' : 'Running'), h('td', {}, clock((Date.now() - w.opened) / 1000)), h('td', { style: 'padding:3px' }, h('button', { class: 'btn', onclick: () => w.kill() }, 'End'))))); fps.textContent = OS.fps ? OS.fps + ' fps' : '…'; files.textContent = fmtSize(FS.used()); up.textContent = clock((Date.now() - OS.started) / 1000); };
    win.body.append(h('div', { class: 'pad stack' }, h('div', { class: 'two' }, h('div', {}, fps, h('span', { class: 'dim small' }, 'Screen smoothness')), h('div', {}, files, h('span', { class: 'dim small' }, 'Your files')), h('div', {}, up, h('span', { class: 'dim small' }, 'Time on'))), h('table', {}, h('thead', {}, h('tr', {}, ['App', 'Status', 'Open for', ''].map(t => h('th', {}, t)))), rows), h('p', { class: 'dim small' }, 'End closes an app at once without saving. Browsers do not reveal processor or memory use on iPhone, so those numbers are not shown.')));
    win.every(1000, draw); on('wins', () => queueMicrotask(draw), win); OS.countFps(); draw();
  }
});

OS.app({
  id: 'sysinfo', name: 'System Information', desc: 'About this computer', w: 560, h: 580, single: true,
  async run(win) {
    const draw = async () => { const s = await storageInfo(), pers = await navigator.storage?.persisted?.().catch(() => false), sw = await navigator.serviceWorker?.getRegistration?.().catch(() => null), ua = navigator.userAgent, dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android device' : /Windows/.test(ua) ? 'Windows computer' : /Mac/.test(ua) ? 'Mac or iPad' : 'Other device';
      const br = /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Other'; const dirs = [...FS.nodes.values()];
      const T = (t, r) => [h('h3', {}, t), h('table', {}, r.map(x => h('tr', {}, h('th', { style: 'width:44%' }, x[0]), h('td', {}, x[1]))))];
      win.body.replaceChildren(h('div', { class: 'set' }, h('div', { class: 'row' }, h('span', { style: 'font-size:0' }, (i => (i.style.fontSize = '54px', i))(appIcon('start'))), h('div', {}, h('div', { class: 'big' }, 'My Digital Computer'), h('span', { class: 'dim' }, 'Version ' + OS.version))),
        T('This virtual computer', [['User', Users.me().name], ['Files', dirs.filter(n => n.kind === 'file').length + ' files, ' + (dirs.filter(n => n.kind === 'dir').length - 2) + ' folders'], ['Your files use', fmtSize(FS.used())], ['Apps', OS.apps.size + ' built in, ' + KV.get('installed', []).length + ' installed by you'], ['Storage type', DB.mem ? 'Temporary: files vanish when you close this page' : 'IndexedDB database in your browser']]),
        s.quota ? h('div', {}, h('div', { class: 'meter' }, h('i', { style: `width:${Math.max(1, s.usage / s.quota * 100)}%` })), h('p', { class: 'dim small', style: 'margin-top:6px' }, `${fmtSize(s.usage)} used of about ${fmtSize(s.quota)} your browser allows`)) : null,
        T('Protection', [['Kept safe from clean-up', pers ? 'Yes' : 'Not promised by the browser. Make backups.'], ['Works offline', sw?.active ? 'Yes' : 'Not yet'], ['Installed on Home Screen', matchMedia('(display-mode:standalone)').matches || navigator.standalone ? 'Yes' : 'No']]),
        T('The real device underneath', [['Device', dev], ['Browser', br], ['Screen', `${screen.width} × ${screen.height}, ${devicePixelRatio}× sharpness`], ['Processor threads', navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' (reported by browser)' : 'Hidden by browser'], ['Language', navigator.language], ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['Internet', navigator.onLine ? 'Online' : 'Offline']]),
        h('p', { class: 'dim small' }, 'A browser is not allowed to see your iPhone’s own files, apps or system shell, so nothing here comes from them.'))); };
    on('fs', draw, win); await draw();
  }
});

OS.installApp = async id => {
  const n = FS.get(id); if (!n) return; const cols = ['#31435e', '#1b78d0', '#c4275a', '#0f7c72', '#e4601f', '#7a3fb8']; let color = cols[1];
  const name = h('input', { class: 'field', value: (n.name.toLowerCase() === 'index.html' ? FS.get(n.parent).name : n.name.replace(/\.html?$/i, '')).slice(0, 24), 'aria-label': 'App name' }), em = h('input', { class: 'field', value: '🚀', 'aria-label': 'Icon emoji', maxlength: 8 }), pick = h('div', { class: 'pickrow', style: 'justify-content:flex-start' }), draw = () => pick.replaceChildren(...cols.map(c => h('button', { class: c === color ? 'on' : '', style: `background:${c}`, 'aria-label': 'Color ' + c, onclick: () => { color = c; draw(); } }))); draw();
  if (!await OS.dialog({ title: 'Install as app', text: 'It will appear in Start and on your desktop.', body: h('div', { class: 'stack' }, h('label', {}, 'Name', name), h('label', {}, 'Icon (type any emoji)', em), pick), buttons: [CANCEL, { label: 'Install', value: true, primary: true }] })) return;
  const app = { id: 'my-' + uid(), name: name.value.trim() || 'My app', emoji: [...new (Intl.Segmenter || class { segment(s) { return [...s].map(segment => ({ segment })); } })().segment(em.value.trim() || '🚀')][0].segment, color, file: id }; await KV.set('installed', [...KV.get('installed', []), app]); await KV.set('desk', [...OS.desk(), app.id]); emit('apps'); OS.notify('App installed', `${app.name} is ready in Start and on your desktop.`, { icon: 'appman', action: () => OS.launch(app.id) });
};
OS.allApps = () => [...[...OS.apps.values()].map(a => ({ id: a.id, name: a.name, desc: a.desc, icon: () => appIcon(a.id) })), ...KV.get('installed', []).map(a => ({ id: a.id, name: a.name, desc: 'Made by you', mine: true, file: a.file, icon: () => emojiIcon(a.emoji, a.color) }))].sort((a, b) => a.name.localeCompare(b.name));
OS.desk = () => KV.get('desk', ['files', 'browser', 'code', 'ai', 'terminal', 'notepad', 'settings']);
OS.pinned = () => KV.get('pins', ['files', 'browser', 'code', 'ai']);
OS.flip = async (key, cur, id) => { await KV.set(key, cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]); emit('apps'); };
OS.appMenu = id => { const a = OS.allApps().find(x => x.id === id); return [{ label: 'Open', icon: 'play', run: () => OS.launch(id) }, { label: OS.desk().includes(id) ? 'Remove from desktop' : 'Add to desktop', icon: 'home', run: () => OS.flip('desk', OS.desk(), id) }, { label: OS.pinned().includes(id) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', run: () => OS.flip('pins', OS.pinned(), id) }, a?.mine && { label: 'Edit code', icon: 'edit', run: () => OS.launch('code', { file: a.file }) }, a?.mine && '-', a?.mine && { label: 'Uninstall', icon: 'trash', danger: true, run: () => OS.uninstall(id) }]; };
OS.uninstall = async id => { const a = KV.get('installed', []).find(x => x.id === id); if (!await OS.confirm(`Uninstall ${a.name}?`, 'The app is removed from Start. Its code stays in your files.', 'Uninstall', true)) return; await KV.set('installed', KV.get('installed', []).filter(x => x.id !== id)); await KV.set('desk', OS.desk().filter(x => x !== id)); await KV.set('pins', OS.pinned().filter(x => x !== id)); emit('apps'); };
OS.app({
  id: 'appman', name: 'App Manager', desc: 'Install, pin and remove apps', w: 560, h: 560, single: true,
  run(win) {
    const draw = () => { const row = a => h('div', { class: 'fi' }, a.icon(), h('button', { class: 'nm', onclick: () => OS.launch(a.id) }, h('b', {}, a.name), h('small', {}, a.desc)), h('button', { class: 'tool', 'aria-label': 'Options for ' + a.name, onclick: e => OS.menuAt(e.currentTarget, OS.appMenu(a.id)) }, glyph('more'))), all = OS.allApps(), mine = all.filter(a => a.mine);
      win.body.replaceChildren(h('div', { class: 'set' }, h('div', { class: 'row' }, h('h3', { class: 'grow' }, 'Your apps'), h('button', { class: 'btn pri', onclick: async () => { const id = await OS.pickNode('Choose a web page (HTML) to install', ['html']); if (id) OS.installApp(id); } }, glyph('plus'), 'Install app')), mine.length ? mine.map(row) : h('p', { class: 'dim' }, 'Make something in Code Studio, then install it here as a real app with its own icon.'), h('h3', {}, 'Built-in apps'), all.filter(a => !a.mine).map(row))); };
    on('apps', draw, win); draw();
  }
});
