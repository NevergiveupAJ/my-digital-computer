'use strict';
/* app-notepad.js — a simple text editor that saves to your files. */
OS.app({
  id: 'notepad', name: 'Notepad', desc: 'Write and save text', w: 640, h: 500,
  async run(win, args) {
    let file = args.file ? FS.get(args.file) : null, saved = file ? await FS.readText(file.id) : '';
    const ta = h('textarea', { class: 'paper', placeholder: 'Start typing…', 'aria-label': 'Text' }); ta.value = saved; if (args.text) ta.value = args.text;
    const stat = h('span', {}), state = h('span', {}); const dirty = () => ta.value !== saved;
    const look = () => { ta.style.fontSize = KV.get('npSize', 16) + 'px'; ta.classList.toggle('nowrap', !KV.get('npWrap', true)); };
    const info = () => { const t = ta.value, w = (t.match(/\S+/g) || []).length; stat.textContent = `${w} words, ${t.length} characters`; state.textContent = dirty() ? 'Not saved' : file ? 'Saved' : ''; const title = (dirty() ? '• ' : '') + (file ? file.name : 'Untitled') + ' — Notepad'; if (win.label.textContent !== title) win.setTitle(title); };
    const save = async as => {
      if (!file || as || !FS.get(file.id)) { const t = await OS.saveAs(file ? file.name : 'Note.txt', file?.parent); if (!t) return false; file = await FS.write(t.parent, t.name, ta.value); }
      else file = await FS.update(file.id, ta.value);
      saved = ta.value; OS.recent(file.id); info(); OS.toast('Saved ' + file.name); return true;
    };
    const safe = async () => { if (!dirty()) return true; const r = await OS.dialog({ title: 'Save your changes?', text: `“${file ? file.name : 'Untitled'}” has changes that are not saved.`, buttons: [CANCEL, { label: "Don't save", value: 'no' }, { label: 'Save', value: 'yes', primary: true }] }); return r === 'no' || (r === 'yes' && await save()); };
    const load = async id => { file = id ? FS.get(id) : null; saved = file ? await FS.readText(id) : ''; ta.value = saved; info(); };
    const fi = h('input', { class: 'field', placeholder: 'Find', autocapitalize: 'off' }), re = h('input', { class: 'field', placeholder: 'Replace with', autocapitalize: 'off' });
    const next = () => { if (!fi.value) return; const t = ta.value.toLowerCase(), k = fi.value.toLowerCase(); let i = t.indexOf(k, ta.selectionEnd); if (i < 0) i = t.indexOf(k); if (i < 0) return OS.toast('Not found'); ta.focus(); ta.setSelectionRange(i, i + k.length); };
    const all = () => { if (!fi.value) return; const rx = new RegExp(fi.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), n = (ta.value.match(rx) || []).length; ta.value = ta.value.replace(rx, () => re.value); info(); OS.toast(`Replaced ${n}`); };
    const find = h('div', { class: 'find', hidden: true }, fi, h('button', { class: 'btn', onclick: next }, 'Next'), re, h('button', { class: 'btn', onclick: all }, 'Replace all'));
    const T = (g, l, f) => h('button', { class: 'tool', onclick: f, title: l }, glyph(g), l);
    win.body.classList.add('flush');
    win.body.append(h('div', { class: 'bar' },
      T('save', 'Save', () => save()), T('file', 'New', async () => { if (await safe()) load(null); }), T('folder', 'Open', async () => { const id = await OS.pickNode('Open a file', ['text', 'html', 'code']); if (id && await safe()) load(id); }), T('search', 'Find', () => { find.hidden = !find.hidden; if (!find.hidden) fi.focus(); }),
      h('button', { class: 'tool', 'aria-label': 'More', onclick: e => OS.menuAt(e.currentTarget, [{ label: 'Save as…', icon: 'save', run: () => save(true) }, { label: 'Export to iPhone', icon: 'exportf', run: () => OS.saveOut(new Blob([ta.value], { type: 'text/plain' }), file ? file.name : 'Note.txt') }, { label: 'Copy all text', icon: 'copy', run: () => OS.copyText(ta.value) }, '-', { label: 'Bigger text', icon: 'zin', run: () => { KV.set('npSize', Math.min(40, KV.get('npSize', 16) + 2)); look(); } }, { label: 'Smaller text', icon: 'zout', run: () => { KV.set('npSize', Math.max(12, KV.get('npSize', 16) - 2)); look(); } }, { label: 'Wrap long lines', on: KV.get('npWrap', true), icon: 'list', run: () => { KV.set('npWrap', !KV.get('npWrap', true)); look(); } }]) }, glyph('more'))),
      find, ta, h('div', { class: 'status' }, stat, state));
    ta.addEventListener('input', info); win.save = save; win.beforeClose = safe; look(); info();
  }
});
