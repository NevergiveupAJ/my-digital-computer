'use strict';
/* core.js — small helpers every other file uses: building elements, icons,
   pop-up boxes, menus, messages, and "press and hold = right-click". */

const OS = { version: '2.0.0', apps: new Map(), started: Date.now(), bus: new EventTarget() };
const $ = (sel, root = document) => root.querySelector(sel);

/* h('div', {class:'x', onclick:fn}, child, child) builds a page element. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;            // only ever given our own fixed markup
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(9)) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const emit = (name, detail) => OS.bus.dispatchEvent(new CustomEvent(name, { detail }));
const on = (name, fn, win) => {
  OS.bus.addEventListener(name, fn);
  if (win) win.cleanup.push(() => OS.bus.removeEventListener(name, fn));
};
const isTouch = () => matchMedia('(pointer:coarse)').matches;
const isNarrow = () => innerWidth < 700;
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const fmtTime = d => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDate = d => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* ---------- line icons (used on buttons) ---------- */
const GLYPHS = {
  back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7', up: 'M12 19V6M6 11l6-6 6 6', down: 'M6 9l6 6 6-6', plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18', min: 'M6 12h12', max: 'M6 6h12v12H6z', restore: 'M9 9V5h10v10h-4M5 9h10v10H5z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M5 13l4 4L19 7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', edit: 'M4 20l1-4L16 5l3 3L8 19z', copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
  cut: 'M8 8l11 11M8 16L19 5M6 4a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM6 15a2.5 2.5 0 100 5 2.5 2.5 0 000-5z', paste: 'M8 5H5v16h14V5h-3M8 3h8v4H8z',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', folder: 'M3 6h6l2 2h10v11H3z', file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  importf: 'M12 4v11M7 10l5 5 5-5M4 20h16', exportf: 'M12 15V4M7 9l5-5 5 5M4 20h16', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', stop: 'M6 6h12v12H6z',
  next: 'M6 5l9 7-9 7zM18 5v14', prev: 'M18 5l-9 7 9 7zM6 5v14', shuffle: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3',
  repeat: 'M5 11V8h14l-3-3M19 13v3H5l3 3', wifi: 'M3 9a13 13 0 0118 0M6 12.500a9 9 0 0112 0M9 16a4.500 4.500 0 016 0M12 19.500h.01', nowifi: 'M3 9a13 13 0 0118 0M9 16a4.500 4.500 0 016 0M12 19.500h.01M4 3l16 18',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', power: 'M12 3v9M6.500 7a8 8 0 1011 0', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0', refresh: 'M20 11a8 8 0 10-2 6M20 5v6h-6',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', star: 'M12 4l2.500 5.200 5.500.700-4 3.900 1 5.600-5-2.700-5 2.700 1-5.600-4-3.900 5.500-.700z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  ext: 'M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9', views: 'M4 5h10v10H4zM17 8h3v11H8v-2', zin: 'M12 6v12M6 12h12', zout: 'M6 12h12', rotate: 'M5 12a7 7 0 107-7H8M11 2L8 5l3 3', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01',
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3', send: 'M4 12l16-8-6 16-3-7z', speaker: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M5.600 18.400l2.200-2.200M16.200 7.800l2.200-2.200',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', clip: 'M20 11l-8 8a5 5 0 01-7-7l8-8a3.500 3.500 0 015 5l-8 8a2 2 0 01-3-3l7-7', undo: 'M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-3', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v8', battery: 'M3 8h15v8H3zM21 11v2', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z'
};
function glyph(name, size = 18) {
  const s = document.createElement('span');
  s.className = 'g';
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GLYPHS[name] || GLYPHS.file}"/></svg>`;
  return s;
}

/* ---------- app icons: original drawings, one shared style ---------- */
const tile = (a, b, art) => { const g = 'g' + a.slice(1) + b.slice(1); return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="3" y="3" width="42" height="42" rx="11" fill="url(#${g})"/>${art}</svg>`; };
const line = (d, w = 3, c = '#fff') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ICONS = {
  start: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="5" width="25" height="25" rx="7" fill="#39b7ff"/><rect x="18" y="18" width="25" height="25" rx="7" fill="#ff8a5c"/><path d="M18 25a7 7 0 017-7h5v5a7 7 0 01-7 7h-5z" fill="#fff"/></svg>',
  files: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 12a4 4 0 014-4h10l5 5h17a4 4 0 014 4v6H4z" fill="#e39a1f"/><rect x="4" y="17" width="40" height="24" rx="4" fill="#ffc94d"/><rect x="15" y="31" width="18" height="10" rx="2" fill="#2f8fe0"/></svg>',
  folder: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 12a4 4 0 014-4h10l5 5h17a4 4 0 014 4v6H4z" fill="#e39a1f"/><rect x="4" y="17" width="40" height="24" rx="4" fill="#ffc94d"/></svg>',
  notepad: tile('#6bc5f2', '#2b7fc4', '<rect x="13" y="11" width="22" height="27" rx="3" fill="#fff"/>' + line('M17 19h14M17 25h14M17 31h8', 2, '#2b7fc4')),
  calculator: tile('#5d6b82', '#2f3a4e', '<rect x="12" y="11" width="24" height="8" rx="2" fill="#bfe8d4"/><g fill="#fff"><circle cx="15" cy="26" r="2.500"/><circle cx="24" cy="26" r="2.500"/><circle cx="15" cy="34" r="2.500"/><circle cx="24" cy="34" r="2.500"/></g><rect x="30" y="23" width="6" height="14" rx="3" fill="#ff8a5c"/>'),
  calendar: tile('#ff8d73', '#d9483b', '<rect x="11" y="13" width="26" height="24" rx="3" fill="#fff"/><path d="M11 16a3 3 0 013-3h20a3 3 0 013 3v4H11z" fill="#8f2219"/><rect x="26" y="26" width="7" height="7" rx="1.500" fill="#d9483b"/>'),
  tasks: tile('#2fc3a7', '#0f7c72', line('M10 26h6l4-10 7 18 4-8h7')),
  image: tile('#8bd3ff', '#3f7fe8', '<circle cx="32" cy="17" r="4" fill="#fff3b0"/><path d="M8 37l10-13 8 9 5-6 9 10z" fill="#fff"/>'),
  video: tile('#ff7d9c', '#c4275a', '<rect x="10" y="14" width="28" height="20" rx="4" fill="#fff"/><path d="M21 19l8 5-8 5z" fill="#c4275a"/>'),
  music: tile('#ffb35c', '#e4601f', line('M19 33V15l15-3v18') + '<circle cx="15.500" cy="33" r="4" fill="#fff"/><circle cx="30.500" cy="30" r="4" fill="#fff"/>'),
  settings: tile('#9aa8bd', '#56647b', line('M11 17h26M11 31h26', 3) + '<circle cx="19" cy="17" r="4.500" fill="#fff"/><circle cx="30" cy="31" r="4.500" fill="#fff"/>'),
  terminal: tile('#2c3646', '#0d131d', line('M13 17l7 7-7 7', 3, '#7ff0b5') + line('M24 32h11')),
  sysinfo: tile('#6ab0ff', '#2a57c9', '<rect x="10" y="12" width="28" height="19" rx="3" fill="#fff"/><path d="M19 36h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' + line('M24 21v5M24 17h.01', 2.6, '#2a57c9')),
  appman: tile('#a7d95b', '#4f9a2c', '<g fill="#fff"><rect x="12" y="12" width="10" height="10" rx="3"/><rect x="12" y="26" width="10" height="10" rx="3"/><rect x="26" y="26" width="10" height="10" rx="3"/></g>' + line('M31 12v10M26 17h10')),
  browser: tile('#46d0d9', '#1467b8', '<circle cx="24" cy="24" r="12" fill="none" stroke="#fff" stroke-width="2.600"/>' + line('M12 24h24M24 12c6 6 6 18 0 24M24 12c-6 6-6 18 0 24', 2.2)),
  code: tile('#4b86f7', '#2440a8', line('M18 16l-8 8 8 8M30 16l8 8-8 8M27 13l-6 22', 3)),
  ai: tile('#ff9466', '#b32d6b', line('M24 24c-3-5-6-7-9-7a7 7 0 000 14c3 0 6-2 9-7s6-7 9-7a7 7 0 010 14c-3 0-6-2-9-7z', 3.200)),
  trash: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 14h28l-3 27a3 3 0 01-3 3H16a3 3 0 01-3-3z" fill="#dbe6f2"/><path d="M19 21l1 16M29 21l-1 16M24 21v16" stroke="#8399b3" stroke-width="2.500" stroke-linecap="round"/><rect x="7" y="9" width="34" height="6" rx="3" fill="#a9bdd4"/><rect x="18" y="4" width="12" height="7" rx="3" fill="#a9bdd4"/></svg>',
  file: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 7a3 3 0 013-3h15l11 11v26a3 3 0 01-3 3H13a3 3 0 01-3-3z" fill="#f4f8fc"/><path d="M28 4l11 11H31a3 3 0 01-3-3z" fill="#b9cadd"/></svg>'
};
const fileIcon = (color, label) => ICONS.file.replace('</svg>', `<rect x="10" y="25" width="29" height="12" fill="${color}"/><text x="24.500" y="34.300" font-size="9" font-weight="700" font-family="system-ui" text-anchor="middle" fill="#fff">${label}</text></svg>`);
const appIcon = (id) => { const s = document.createElement('span'); s.className = 'ai'; s.innerHTML = ICONS[id] || ICONS.file; return s; };
const emojiIcon = (e, color) => h('span', { class: 'ai emo', style: `background:${/^#[0-9a-f]{6}$/i.test(color || '') ? color : '#31435e'}` }, e);

/* ---------- smart quotes: iPhone keyboards turn " into “ which breaks code ---------- */
function straighten(ta) {
  const fixed = ta.value.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/\u00a0/g, ' ');
  if (fixed !== ta.value) { const s = ta.selectionStart; ta.value = fixed; ta.setSelectionRange(s, s); }
}

/* ---------- messages (toasts) and the notification list ---------- */
OS.notes = [];
OS.toast = (text, opts = {}) => {
  const t = h('div', { class: 'toast ' + (opts.kind || ''), role: 'status', onclick: () => { t.remove(); opts.action && opts.action(); } },
    opts.icon ? appIcon(opts.icon) : null, h('div', {}, opts.title ? h('b', {}, opts.title) : null, h('span', {}, text)));
  $('#toasts').append(t); while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove();
  setTimeout(() => t.classList.add('bye'), opts.ms || 3200);
  setTimeout(() => t.remove(), (opts.ms || 3200) + 300);
};
OS.notify = (title, text, opts = {}) => {
  OS.notes.unshift({ id: uid(), title, text, icon: opts.icon || 'sysinfo', at: Date.now() });
  OS.notes.length = Math.min(OS.notes.length, 40);
  if (window.KV) KV.set('notes', OS.notes);
  emit('notes');
  if (!(window.KV && KV.get('dnd', false))) OS.toast(text, { title, icon: opts.icon || 'sysinfo', action: opts.action, ms: 4500 });
};

/* ---------- pop-up boxes ---------- */
OS.dialog = ({ title, text, body, input, buttons = [{ label: 'OK', value: true, primary: true }], wide }) => new Promise(done => {
  const prev = document.activeElement;
  const field = input ? h('input', { class: 'field', type: input.type || 'text', value: input.value || '', placeholder: input.placeholder || '', 'aria-label': title, inputmode: input.inputmode, autocomplete: 'off', autocapitalize: input.caps || 'off', spellcheck: 'false' }) : null;
  const finish = v => { shade.remove(); document.removeEventListener('keydown', key, true); try { prev && prev.focus({ preventScroll: true }); } catch {} done(v); };
  const press = b => finish(field && b.primary ? field.value : b.value);
  const key = e => {
    if (shade !== $('#layer').lastElementChild) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); }
    if (e.key === 'Enter' && field && document.activeElement === field) { e.preventDefault(); e.stopPropagation(); press(buttons.find(b => b.primary)); }
  };
  const box = h('div', { class: 'dialog' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('h2', {}, title), text ? h('p', {}, text) : null, typeof body === 'function' ? body(finish) : body, field,
    buttons.length ? h('div', { class: 'row end' }, buttons.map(b => h('button', { class: 'btn ' + (b.primary ? 'pri ' : '') + (b.danger ? 'danger' : ''), onclick: () => press(b) }, b.label))) : null);
  const shade = h('div', { class: 'shade', onpointerdown: e => { if (e.target === shade) finish(null); } }, box);
  $('#layer').append(shade);
  document.addEventListener('keydown', key, true);
  if (field) { field.focus(); const dot = field.value.lastIndexOf('.'); field.setSelectionRange && field.type === 'text' && field.setSelectionRange(0, dot > 0 ? dot : field.value.length); }
  else (box.querySelector('.pri') || box.querySelector('button') || box).focus?.();
});
const CANCEL = { label: 'Cancel', value: null };
OS.alert = (title, text) => OS.dialog({ title, text });
OS.confirm = (title, text, label = 'OK', danger = false) => OS.dialog({ title, text, buttons: [CANCEL, { label, value: true, primary: !danger, danger }] });
OS.prompt = (title, input = {}, label = 'OK', text) => OS.dialog({ title, text, input, buttons: [CANCEL, { label, primary: true }] });

/* ---------- menus ---------- */
OS.closeMenu = () => { const m = $('#layer .menu'); if (m) m.remove(); };
OS.menu = (x, y, items) => {
  OS.closeMenu();
  const m = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map(it => it === '-' ? h('hr') :
    h('button', { role: 'menuitem', class: it.danger ? 'danger' : '', disabled: it.disabled, onclick: () => { m.remove(); it.run(); } },
      it.on ? glyph('check', 16) : it.icon ? glyph(it.icon, 16) : h('span', { class: 'g' }), h('span', {}, it.label), it.key ? h('kbd', {}, it.key) : null)));
  $('#layer').append(m);
  const s = $('#screen').getBoundingClientRect(), r = m.getBoundingClientRect();
  m.style.left = clamp(x - s.left, 6, s.width - r.width - 6) + 'px';
  m.style.top = clamp(y - s.top, 6 , Math.max(6, s.height - r.height - 6)) + 'px';
};
OS.menuAt = (el, items) => { const r = el.getBoundingClientRect(); OS.menu(r.left, r.bottom + 4, items); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.menu')) OS.closeMenu(); }, true);

/* ---------- press and hold = right-click (iPhone Safari has no right-click) ---------- */
{
  let timer = 0, sx = 0, sy = 0, eat = false, native = 0;
  const typing = t => t.closest('input,textarea,select,[data-native]');
  document.addEventListener('pointerdown', e => {
    eat = false; clearTimeout(timer);
    if (e.pointerType === 'mouse' || !e.isPrimary || typing(e.target)) return;
    sx = e.clientX; sy = e.clientY;
    const target = e.target;
    timer = setTimeout(() => {
      if (Date.now() - native < 700) return;
      eat = true;
      target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: sx, clientY: sy }));
    }, 480);
  }, true);
  document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(timer); }, true);
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(ev, () => clearTimeout(timer), true);
  document.addEventListener('click', e => { if (eat) { eat = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  document.addEventListener('contextmenu', e => {
    if (e.isTrusted) native = Date.now();
    if (!typing(e.target)) e.preventDefault();
  }, true);
}

/* ---------- getting files in and out of the iPhone ---------- */
OS.pickFiles = (accept, multiple = true) => new Promise(done => {
  const i = h('input', { type: 'file', accept: accept || '', multiple, style: 'display:none' });
  i.addEventListener('change', () => { done([...i.files]); i.remove(); });
  i.addEventListener('cancel', () => { done([]); i.remove(); });
  document.body.append(i); i.click();
});
/* A fresh tap is needed for the iPhone share sheet, so we show a Save button. */
OS.saveOut = async (blob, name) => {
  const go = async () => {
    const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    if (isTouch() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  await OS.dialog({
    title: 'Your file is ready', text: `${name} (${fmtSize(blob.size)}). Tap Save, then choose “Save to Files”.`,
    body: finish => h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: () => finish(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { go(); finish(true); } }, 'Save')), buttons: []
  });
};
OS.copyText = async t => { try { await navigator.clipboard.writeText(t); OS.toast('Copied'); } catch { OS.toast('Your browser did not allow copying. Select the text and copy it by hand.', { kind: 'bad' }); } };
OS.openWeb = url => { const a = h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }); document.body.append(a); a.click(); a.remove(); };

/* Nothing fails silently: unexpected errors become a message. */
addEventListener('unhandledrejection', e => { console.error(e.reason); OS.toast(e.reason?.message || String(e.reason), { title: 'Something went wrong', kind: 'bad', ms: 5000 }); });
addEventListener('error', e => { if (e.message) OS.toast(e.message, { title: 'Something went wrong', kind: 'bad', ms: 5000 }); });

/* ---------- calculator maths (used by Calculator, Terminal and Start search) ---------- */
function calculate(src) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/,/g, '').replace(/π/g, 'pi').replace(/√/g, 'sqrt').toLowerCase();
  const tok = s.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z]+|[-+*/^()%!]|\S/g) || [];
  let i = 0; const bad = () => { throw new Error('That sum is not complete'); };
  const fn = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, abs: Math.abs, round: Math.round };
  const atom = () => {
    const t = tok[i++];
    if (t === undefined) bad();
    if (/^[\d.]/.test(t)) return +t;
    if (t === '(') { const v = add(); if (tok[i++] !== ')') bad(); return v; }
    if (t === 'pi') return Math.PI; if (t === 'e') return Math.E;
    if (fn[t]) return fn[t](atom());
    return bad();
  };
  const post = () => { let v = atom(); while (tok[i] === '%' || tok[i] === '!') { if (tok[i++] === '%') v /= 100; else { if (v < 0 || v > 170 || v % 1) bad(); let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f; } } return v; };
  const pow = () => { const b = post(); if (tok[i] === '^') { i++; return b ** un(); } return b; };
  const un = () => { if (tok[i] === '-') { i++; return -un(); } if (tok[i] === '+') { i++; return un(); } return pow(); };
  const mul = () => { let v = un(); while (tok[i] === '*' || tok[i] === '/' || tok[i] === '(') { const o = tok[i]; if (o !== '(') i++; const r = un(); if (o === '/' && r === 0) throw new Error('Cannot divide by zero'); v = o === '/' ? v / r : v * r; } return v; };
  const add = () => { let v = mul(); while (tok[i] === '+' || tok[i] === '-') { const o = tok[i++]; const r = mul(); v = o === '+' ? v + r : v - r; } return v; };
  const v = add(); if (i < tok.length || !Number.isFinite(v)) bad();
  return +v.toPrecision(12);
}
