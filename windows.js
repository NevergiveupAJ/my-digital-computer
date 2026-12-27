'use strict';
/* windows.js — opens, moves, resizes, snaps, minimizes and closes windows. */

OS.wins = [];           // every open window, back to front
OS.app = def => { OS.apps.set(def.id, { w: 720, h: 500, ...def }); ICONS[def.id] = ICONS[def.icon || def.id]; };

const WM = {
  area() { return $('#windows').getBoundingClientRect(); },
  active() { return [...OS.wins].reverse().find(w => !w.minimized) || null; },
  order() { OS.wins.forEach((w, i) => { w.el.style.zIndex = i + 1; w.el.classList.toggle('active', w === this.active()); }); emit('wins'); },
  make(app, title, icon) {
    const a = this.area(), narrow = isNarrow(), n = OS.wins.length % 5;
    const W = Math.min(app.w, a.width - (narrow ? 12 : 40)), H = Math.min(app.h, a.height - (narrow ? 60 : 30));
    const win = { app, minimized: false, cleanup: [], opened: Date.now(), beforeClose: null, snap: '' };
    win.body = h('div', { class: 'wbody' });
    win.label = h('span', { class: 'wtitle' }, title);
    win.icon = icon || appIcon(app.id);
    const btn = (g, label, fn, cls) => h('button', { class: 'wb ' + (cls || ''), 'aria-label': label, title: label, onclick: e => { e.stopPropagation(); fn(); } }, glyph(g, 16));
    win.bar = h('header', { class: 'wbar' }, win.icon.cloneNode(true), win.label,
      btn('min', 'Minimize', () => win.min()), win.maxBtn = btn('max', 'Maximize', () => win.max()), btn('close', 'Close', () => win.close(), 'x'));
    win.el = h('section', { class: 'win', role: 'dialog', 'aria-label': title, tabindex: '-1' }, win.bar, win.body,
      ['e', 's', 'se', 'sw'].map(d => h('i', { class: 'rs ' + d, 'data-d': d })));
    win.el.style.cssText = `width:${W}px;height:${H}px;left:${clamp((a.width - W) / 2 + (narrow ? 0 : n * 26 - 40), 0, a.width - W)}px;top:${clamp((a.height - H) / 2 * .6 + n * (narrow ? 16 : 24), 0, Math.max(0, a.height - H))}px`;

    win.setTitle = t => { win.label.textContent = t; win.el.setAttribute('aria-label', t); emit('wins'); };
    win.focus = () => { const was = win.minimized; win.minimized = false; win.el.classList.remove('hidden'); OS.wins = OS.wins.filter(w => w !== win); OS.wins.push(win); this.order(); if (was && win.onShow) win.onShow(); };
    win.min = () => { win.minimized = true; win.el.classList.add('hidden'); document.activeElement?.blur?.(); this.order(); };
    win.max = v => { this.snap(win, (v ?? win.snap !== 'max') ? 'max' : ''); };
    win.kill = () => { for (const f of win.cleanup) try { f(); } catch (e) { console.error(e); } win.el.remove(); OS.wins = OS.wins.filter(w => w !== win); this.order(); };
    win.close = async () => { if (win.closing) return false; win.closing = true; try { if (win.beforeClose && !(await win.beforeClose())) return false; win.kill(); return true; } finally { win.closing = false; } };
    win.every = (ms, fn) => { const t = setInterval(() => { if (!win.minimized) fn(); }, ms); win.cleanup.push(() => clearInterval(t)); };

    win.el.addEventListener('pointerdown', () => { if (this.active() !== win) win.focus(); }, true);
    this.dragging(win); this.resizing(win);
    win.bar.addEventListener('dblclick', e => { if (!e.target.closest('.wb')) win.max(); });
    win.bar.addEventListener('contextmenu', e => { e.stopPropagation(); OS.menu(e.clientX, e.clientY, this.menu(win)); });
    $('#windows').append(win.el); OS.wins.push(win); this.order();
    if (app.max && narrow || (narrow && KV.get('phoneMax', false))) this.snap(win, 'max');
    return win;
  },
  menu(win) {
    const tall = this.area().height > this.area().width;
    return [
      { label: win.snap ? 'Restore' : 'Maximize', icon: win.snap ? 'restore' : 'max', run: () => this.snap(win, win.snap ? '' : 'max') },
      { label: 'Minimize', icon: 'min', run: win.min },
      ...(tall ? [['top', 'Snap to top half'], ['bottom', 'Snap to bottom half']] : [['left', 'Snap to left half'], ['right', 'Snap to right half']]).map(([k, label]) => ({ label, icon: 'views', run: () => { win.focus(); this.snap(win, k); } })),
      '-', { label: 'Close', icon: 'close', danger: true, run: win.close }];
  },
  snap(win, how) {
    win.snap = how; win.el.classList.remove('max', 'top', 'bottom', 'left', 'right'); if (how) win.el.classList.add(how);
    win.maxBtn.replaceChildren(glyph(how ? 'restore' : 'max', 16)); win.maxBtn.setAttribute('aria-label', how ? 'Restore' : 'Maximize'); win.maxBtn.title = how ? 'Restore' : 'Maximize';
    emit('wins');
  },
  dragging(win) {
    let start = null; const ghost = h('div', { id: 'ghost' });
    win.bar.addEventListener('pointerdown', e => {
      if (e.target.closest('.wb') || e.button) return;
      const a = this.area(), r = win.el.getBoundingClientRect(); start = { x: e.clientX, y: e.clientY, l: r.left - a.left, t: r.top - a.top, a, moved: false, z: '' };
      win.bar.setPointerCapture(e.pointerId);
    });
    win.bar.addEventListener('pointermove', e => {
      if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.moved) {
        if (Math.hypot(dx, dy) < 6) return; start.moved = true; document.body.classList.add('dragging');
        if (win.snap) { this.snap(win, ''); const w = win.el.offsetWidth; start.l = clamp(start.x - start.a.left - w / 2, 0, start.a.width - w); }
      }
      const s = win.el.style, a = start.a; s.left = clamp(start.l + dx, 60 - win.el.offsetWidth, a.width - 60) + 'px'; s.top = clamp(start.t + dy, 0, a.height - 40) + 'px';
      const px = e.clientX - a.left, py = e.clientY - a.top, tall = a.height > a.width;
      start.z = py < 8 ? 'max' : !tall && px < 10 ? 'left' : !tall && px > a.width - 10 ? 'right' : '';
      if (start.z) { ghost.className = start.z; $('#windows').append(ghost); } else ghost.remove();
    });
    const end = () => { if (!start) return; ghost.remove(); document.body.classList.remove('dragging'); if (start.moved && start.z) this.snap(win, start.z); start = null; };
    win.bar.addEventListener('pointerup', end); win.bar.addEventListener('pointercancel', end);
  },
  resizing(win) {
    for (const r of win.el.querySelectorAll('.rs')) {
      let s = null;
      r.addEventListener('pointerdown', e => { const b = win.el; s = { x: e.clientX, y: e.clientY, w: b.offsetWidth, h: b.offsetHeight, l: b.offsetLeft }; r.setPointerCapture(e.pointerId); document.body.classList.add('dragging'); e.preventDefault(); });
      r.addEventListener('pointermove', e => {
        if (!s) return; const d = r.dataset.d, a = this.area(), st = win.el.style;
        if (d.includes('e')) st.width = clamp(s.w + e.clientX - s.x, 260, a.width - s.l) + 'px';
        if (d.includes('w')) { const w = clamp(s.w - (e.clientX - s.x), 260, s.w + s.l); st.width = w + 'px'; st.left = s.l + s.w - w + 'px'; }
        if (d.includes('s')) st.height = clamp(s.h + e.clientY - s.y, 180, a.height - win.el.offsetTop) + 'px';
      });
      const end = () => { s = null; document.body.classList.remove('dragging'); }; r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end);
    }
  },
  /* keep every window reachable after the phone is turned sideways */
  fit() {
    const a = this.area(); if (!a.width || document.body.classList.contains('kb')) return;
    for (const w of OS.wins) { const s = w.el.style, W = Math.min(parseFloat(s.width), a.width), H = Math.min(parseFloat(s.height), a.height); s.width = W + 'px'; s.height = H + 'px'; s.left = clamp(parseFloat(s.left), 0, a.width - W) + 'px'; s.top = clamp(parseFloat(s.top), 0, a.height - H) + 'px'; if (a.height > a.width && ['left', 'right'].includes(w.snap)) this.snap(w, w.snap === 'left' ? 'top' : 'bottom'); else if (a.width >= a.height && ['top', 'bottom'].includes(w.snap)) this.snap(w, w.snap === 'top' ? 'left' : 'right'); }
  }
};

OS.launch = (id, args = {}) => {
  emit('closeflyouts');
  const app = OS.apps.get(id);
  if (!app) { const x = KV.get('installed', []).find(a => a.id === id); if (x) return OS.runNode(x.file, x); OS.toast('That app is not installed.'); return null; }
  if (app.single) { const w = OS.wins.find(w => w.app.id === id); if (w) { w.focus(); if (w.args) w.args(args); return w; } }
  const win = WM.make(app, app.name);
  try { const r = app.run(win, args); if (r && r.catch) r.catch(e => { console.error(e); OS.toast(e.message, { title: app.name, kind: 'bad' }); }); }
  catch (e) { console.error(e); win.kill(); OS.toast(e.message, { title: app.name + ' could not open', kind: 'bad' }); return null; }
  return win;
};
