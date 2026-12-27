'use strict';
/* app-files.js — File Explorer, the Open/Save pickers, and what happens when you open a file. */

const nodeIcon = n => {
  if (n.id === FS.trash) return appIcon('trash');
  if (n.kind === 'dir') return appIcon('folder');
  const k = kindOf(n), e = extOf(n.name), s = h('span', { class: 'ai' });
  if (k === 'image' && n.size < 6e6) { s.innerHTML = fileIcon('#3f7fe8', 'IMG'); lazyThumb(s, n); return s; }
  const [c, l] = { html: ['#e2602c', 'HTML'], code: [e === 'css' ? '#2a6fd6' : '#b28a00', e.toUpperCase()], image: ['#3f7fe8', 'IMG'], audio: ['#d9641f', 'AUDIO'], video: ['#c4275a', 'VIDEO'], zip: ['#7a5cc4', 'ZIP'], pdf: ['#c0342b', 'PDF'], text: ['#5b7089', (e || 'txt').slice(0, 4).toUpperCase()] }[k] || ['#5b7089', (e || '?').slice(0, 4).toUpperCase()];
  s.innerHTML = fileIcon(c, esc(l)); return s;
};
const thumbs = new Map();
function lazyThumb(el, n) {
  const key = n.id + n.modified, put = u => { el.replaceChildren(h('img', { src: u, alt: '' })); };
  if (thumbs.has(key)) return put(thumbs.get(key));
  FS.readBlob(n.id).then(async b => { const u = URL.createObjectURL(b); thumbs.set(key, u); put(u); if (thumbs.size > 150) { const [k, old] = thumbs.entries().next().value; URL.revokeObjectURL(old); thumbs.delete(k); } }).catch(() => {});
}

OS.recent = id => KV.set('recent', [id, ...KV.get('recent', []).filter(x => x !== id)].slice(0, 12));

OS.openFile = async (id, how) => {
  const n = FS.get(id); if (!n) return OS.toast('That file no longer exists.');
  if (FS.inside(id, FS.trash) && id !== FS.trash) return OS.toast('Restore this from the Recycle Bin before opening it.');
  if (n.kind === 'dir') return OS.launch('files', { folder: id });
  OS.recent(id); const k = kindOf(n);
  if (how === 'code') return OS.launch('code', { file: id }); if (how === 'text') return OS.launch('notepad', { file: id });
  if (k === 'html') return OS.runNode(id); if (k === 'code') return OS.launch('code', { file: id }); if (k === 'text') return OS.launch('notepad', { file: id });
  if (k === 'image') return OS.launch('image', { file: id }); if (k === 'audio') return OS.launch('music', { file: id }); if (k === 'video') return OS.launch('video', { file: id });
  if (k === 'zip') { if (await OS.confirm('Unpack this ZIP?', `A new folder will be made next to “${n.name}”.`, 'Unpack')) await OS.unzip(id); return; }
  if (await OS.confirm('No app for this file', `This computer cannot show .${extOf(n.name)} files. You can send it to another app on your iPhone.`, 'Export')) OS.saveOut(await FS.readBlob(id), n.name);
};
OS.unzip = async id => {
  const n = FS.get(id), r = await Zip.extract(await (await FS.readBlob(id)).arrayBuffer(), n.parent, n.name.replace(/\.zip$/i, ''));
  OS.toast(`Unpacked ${r.count} file${r.count === 1 ? '' : 's'} into “${r.top.name}”`); OS.launch('files', { folder: r.top.id });
};
OS.importInto = async (folder, files) => {
  files = files || await OS.pickFiles(); let ok = 0;
  for (const f of files) { await FS.write(folder, FS.uniqueName(folder, f.name.replace(/[\\/:*?"<>|]/g, '_')), f, f.type || undefined); ok++; }
  if (ok) OS.toast(`Imported ${ok} file${ok === 1 ? '' : 's'} into ${FS.get(folder).name}`); return ok;
};
OS.exportNode = async id => { const n = FS.get(id); if (n.kind === 'file') return OS.saveOut(await FS.readBlob(id), n.name); const f = await Zip.folder(id); if (!f.length) return OS.toast('This folder is empty.'); OS.saveOut(Zip.make(f), n.name.replace(':', '') + '.zip'); };
OS.newFile = async (folder, preset = 'New file.txt') => { const name = await OS.prompt('New file', { value: FS.uniqueName(folder, preset) }, 'Create', 'The ending decides the type: .txt for notes, .html for a web page, .css, .js'); if (name == null) return null; if (FS.find(folder, name.trim())) { OS.toast('A file with that name already exists.', { kind: 'bad' }); return null; } return FS.write(folder, name, ''); };
OS.newFolder = async folder => { const name = await OS.prompt('New folder', { value: FS.uniqueName(folder, 'New folder'), caps: 'words' }, 'Create'); return name == null ? null : FS.mkdir(folder, name); };
OS.renameNode = async id => { const n = FS.get(id), name = await OS.prompt('Rename', { value: n.name }, 'Rename'); if (name != null && name.trim() !== n.name) await FS.rename(id, name); };
OS.deleteNodes = async ids => {
  const inBin = ids.every(i => FS.inside(i, FS.trash)); const label = ids.length === 1 ? `“${FS.get(ids[0]).name}”` : ids.length + ' items';
  if (inBin) { if (await OS.confirm('Delete forever?', `${label} will be gone for good. This cannot be undone.`, 'Delete forever', true)) await FS.destroy(ids); return; }
  await FS.recycle(ids); OS.toast(`Moved ${label} to the Recycle Bin. Tap to undo.`, { action: () => FS.restore(ids) });
};
OS.details = id => { const n = FS.get(id), all = n.kind === 'dir' ? FS.tree(id).slice(1) : [n]; OS.dialog({ title: n.name, body: h('table', {}, [['Type', n.kind === 'dir' ? 'Folder' : n.mime], ['Location', FS.path(n.parent) || 'This computer'], ['Size', fmtSize(all.reduce((t, x) => t + (x.size || 0), 0))], n.kind === 'dir' ? ['Contains', all.filter(x => x.kind === 'file').length + ' files, ' + all.filter(x => x.kind === 'dir').length + ' folders'] : null, ['Created', fmtDate(n.created) + ', ' + fmtTime(n.created)], ['Changed', fmtDate(n.modified) + ', ' + fmtTime(n.modified)]].filter(Boolean).map(r => h('tr', {}, h('th', {}, r[0]), h('td', {}, r[1])))) }); };

/* A folder tree you can tap, used by "Move to", "Save as" and "Open". */
function folderTree(onpick, start) {
  const box = h('div', { class: 'tree' }); let sel = start || FS.sys('Documents');
  const draw = () => { box.replaceChildren(); const walk = (id, d) => { const n = FS.get(id); if (id === FS.trash) return; box.append(h('button', { class: id === sel ? 'on' : '', style: `padding-left:${8 + d * 18}px`, onclick: () => { sel = id; draw(); onpick(id); } }, appIcon('folder'), n.name)); for (const c of FS.children(id)) if (c.kind === 'dir') walk(c.id, d + 1); }; walk(FS.root, 0); };
  draw(); onpick(sel); return box;
}
OS.pickFolder = (title, label = 'Choose', start) => { let id; return OS.dialog({ title, body: folderTree(x => id = x, start), buttons: [CANCEL, { label, value: 'ok', primary: true }] }).then(r => r ? id : null); };
OS.saveAs = async (name, start) => {
  let id; const field = h('input', { class: 'field', value: name, 'aria-label': 'File name', autocapitalize: 'off' });
  if (!await OS.dialog({ title: 'Save as', body: h('div', { class: 'stack' }, field, folderTree(x => id = x, start)), buttons: [CANCEL, { label: 'Save', value: true, primary: true }] })) return null;
  const nm = FS.check(field.value), old = FS.find(id, nm);
  if (old && !await OS.confirm('Replace file?', `“${nm}” already exists in that folder.`, 'Replace', true)) return null;
  return { parent: id, name: nm };
};
OS.pickNode = (title, kinds) => OS.dialog({ title, buttons: [CANCEL], body: finish => {
  const list = [...FS.nodes.values()].filter(n => n.kind === 'file' && kinds.includes(kindOf(n)) && !FS.inside(n.id, FS.trash)).sort((a, b) => b.modified - a.modified), box = h('div', { class: 'tree' });
  const f = h('input', { class: 'field', placeholder: 'Search files', oninput: () => draw() });
  const draw = () => { const m = list.filter(n => n.name.toLowerCase().includes(f.value.toLowerCase())).slice(0, 80); box.replaceChildren(...m.map(n => h('button', { class: 'li', onclick: () => finish(n.id) }, nodeIcon(n), h('div', {}, h('b', {}, n.name), h('small', {}, FS.path(n.parent)))))); if (!m.length) box.append(h('div', { class: 'empty' }, 'No matching files yet.')); }; draw();
  return h('div', { class: 'stack' }, f, box);
} });

OS.fileClip = null; // {ids, cut}
OS.pasteInto = async folder => { const c = OS.fileClip; if (!c) return; const ids = c.ids.filter(i => FS.get(i)); if (c.cut) { await FS.move(ids, folder); OS.fileClip = null; } else await FS.copy(ids, folder); emit('fs'); };
OS.nodeMenu = (id, extra = []) => {
  const n = FS.get(id), k = kindOf(n);
  if (id === FS.trash) return [{ label: 'Open', icon: 'folder', run: () => OS.launch('files', { folder: id }) }, { label: 'Empty Recycle Bin', icon: 'trash', danger: true, disabled: !FS.children(id).length, run: OS.emptyTrash }];
  if (FS.inside(id, FS.trash)) return [{ label: 'Restore', icon: 'undo', run: () => FS.restore([id]) }, { label: 'Details', icon: 'file', run: () => OS.details(id) }, '-', { label: 'Delete forever', icon: 'trash', danger: true, run: () => OS.deleteNodes([id]) }];
  return [{ label: k === 'html' ? 'Run' : 'Open', icon: k === 'html' ? 'play' : 'folder', run: () => OS.openFile(id) },
    ['html', 'code', 'text'].includes(k) && { label: 'Edit in Code Studio', icon: 'edit', run: () => OS.openFile(id, 'code') }, (k === 'html' || k === 'code') && { label: 'Edit in Notepad', icon: 'edit', run: () => OS.openFile(id, 'text') },
    k === 'html' && { label: 'Install as app', icon: 'plus', run: () => OS.installApp(id) }, k === 'image' && { label: 'Set as wallpaper', icon: 'image', run: () => OS.wallFromFile(id) }, ...extra, '-',
    { label: 'Cut', icon: 'cut', disabled: n.system, run: () => { OS.fileClip = { ids: [id], cut: true }; emit('fs'); } }, { label: 'Copy', icon: 'copy', run: () => { OS.fileClip = { ids: [id] }; OS.toast('Copied. Open a folder and choose Paste.'); emit('fs'); } },
    { label: 'Move to…', icon: 'folder', disabled: n.system, run: async () => { const f = await OS.pickFolder('Move to', 'Move'); if (f) await FS.move([id], f); } },
    { label: 'Rename', icon: 'edit', disabled: n.system, run: () => OS.renameNode(id) }, { label: 'Export to iPhone', icon: 'exportf', run: () => OS.exportNode(id) }, { label: 'Details', icon: 'file', run: () => OS.details(id) }, '-', { label: 'Delete', icon: 'trash', danger: true, disabled: n.system, run: () => OS.deleteNodes([id]) }];
};
OS.emptyTrash = async () => { const c = FS.children(FS.trash); if (c.length && await OS.confirm('Empty Recycle Bin?', `${c.length} item${c.length === 1 ? '' : 's'} will be deleted forever.`, 'Empty', true)) await FS.destroy(c.map(n => n.id)); };
OS.newMenu = folder => [{ label: 'Folder', icon: 'folder', run: () => OS.newFolder(folder) }, { label: 'Text file', icon: 'file', run: () => OS.newFile(folder) }, { label: 'Web page (HTML)', icon: 'globe', run: () => OS.newFile(folder, 'page.html') }, { label: 'Import from iPhone', icon: 'importf', run: () => OS.importInto(folder) }];

OS.app({
  id: 'files', name: 'File Explorer', desc: 'Your folders and files', w: 860, h: 560,
  run(win, args) {
    let at = args.folder || FS.sys('Documents'), hist = [at], hi = 0, sel = new Set(), picking = false, q = '', results = null, seq = 0;
    const view = () => KV.get('exView', 'list'), sort = () => KV.get('exSort', 'name');
    const go = (id, push = true) => { if (!FS.get(id)) return; at = id; sel.clear(); picking = false; q = find.value = ''; results = null; if (push) { hist = hist.slice(0, hi + 1); hist.push(id); hi = hist.length - 1; } draw(); };
    const tool = (g, label, fn, cls) => h('button', { class: 'tool ' + (cls || ''), title: label, 'aria-label': label, onclick: fn }, glyph(g));
    const back = tool('back', 'Back', () => { if (hi) go(hist[--hi], false); }), up = tool('up', 'Up one folder', () => { const p = FS.get(at).parent; if (p) go(p); });
    const crumbs = h('div', { class: 'crumbs' }), find = h('input', { class: 'field', style: 'min-height:36px', placeholder: 'Search this folder', type: 'search', 'aria-label': 'Search this folder', oninput: () => { q = find.value; clearTimeout(find.t); find.t = setTimeout(look, 180); } });
    const look = async () => { const s = ++seq; const r = q.trim() ? await FS.search(q, at) : null; if (s === seq) { results = r; draw(); } };
    const side = h('div', { class: 'side' }), chips = h('div', { class: 'chips' }), acts = h('div', { class: 'bar' }), list = h('div', { class: 'list' }), stat = h('div', { class: 'status' });
    const places = () => [FS.root, ...['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos', 'Projects'].map(FS.sys, FS), FS.trash].map(FS.get, FS).filter(Boolean);
    const draw = () => {
      if (!FS.get(at)) at = FS.root;
      const bin = FS.inside(at, FS.trash); win.setTitle(FS.get(at).name + ' — File Explorer'); back.disabled = !hi; up.disabled = !FS.get(at).parent;
      crumbs.replaceChildren(); let n = FS.get(at); const chain = []; while (n) { chain.unshift(n); n = FS.get(n.parent); } chain.forEach((c, i) => { if (i) crumbs.append(h('span', {}, '›')); crumbs.append(h('button', { onclick: () => go(c.id) }, c.name)); }); crumbs.scrollLeft = 9999;
      side.replaceChildren(...places().map(p => h('button', { class: p.id === at ? 'on' : '', onclick: () => go(p.id) }, nodeIcon(p), p.name))); chips.replaceChildren(...places().map(p => h('button', { class: p.id === at ? 'on' : '', onclick: () => go(p.id) }, p.name)));
      let items = results || FS.children(at); for (const s of [...sel]) if (!items.some(i => i.id === s)) sel.delete(s);
      if (sort() !== 'name') items = [...items].sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : sort() === 'date' ? b.modified - a.modified : b.size - a.size));
      const ids = [...sel];
      acts.replaceChildren(...(picking ? [
        h('span', { class: 'tool' }, `${sel.size} selected`), h('button', { class: 'tool', onclick: () => { sel = new Set(sel.size === items.length ? [] : items.map(i => i.id)); draw(); } }, sel.size === items.length ? 'None' : 'All'),
        ...(bin ? [h('button', { class: 'tool', disabled: !ids.length, onclick: () => FS.restore(ids) }, glyph('undo'), 'Restore')] : [
          h('button', { class: 'tool', disabled: !ids.length, onclick: async () => { const f = await OS.pickFolder('Move to', 'Move', at); if (f) { await FS.move(ids, f); picking = false; draw(); } } }, glyph('folder'), 'Move'), h('button', { class: 'tool', disabled: !ids.length, onclick: () => { OS.fileClip = { ids }; picking = false; OS.toast(ids.length + ' copied. Open a folder and choose Paste.'); draw(); } }, glyph('copy'), 'Copy')]),
        h('button', { class: 'tool', disabled: !ids.length, onclick: () => OS.deleteNodes(ids) }, glyph('trash'), 'Delete'), h('button', { class: 'tool on', onclick: () => { picking = false; sel.clear(); draw(); } }, 'Done')
      ] : bin ? [h('button', { class: 'tool', disabled: !items.length, onclick: OS.emptyTrash }, glyph('trash'), 'Empty Recycle Bin'), h('button', { class: 'tool', disabled: !items.length, onclick: () => { picking = true; draw(); } }, glyph('check'), 'Select')] : [
        h('button', { class: 'tool', onclick: e => OS.menuAt(e.currentTarget, OS.newMenu(at)) }, glyph('plus'), 'New'), h('button', { class: 'tool', onclick: () => OS.importInto(at) }, glyph('importf'), 'Import'),
        OS.fileClip && h('button', { class: 'tool', onclick: () => OS.pasteInto(at) }, glyph('paste'), 'Paste'), h('button', { class: 'tool', disabled: !items.length, onclick: () => { picking = true; draw(); } }, glyph('check'), 'Select'),
        h('span', { class: 'sep' }), tool(view() === 'list' ? 'grid' : 'list', view() === 'list' ? 'Show as grid' : 'Show as list', () => { KV.set('exView', view() === 'list' ? 'grid' : 'list'); draw(); }),
        h('button', { class: 'tool', onclick: e => OS.menuAt(e.currentTarget, [['name', 'Name'], ['date', 'Newest first'], ['size', 'Biggest first']].map(([v, label]) => ({ label, on: sort() === v, run: () => { KV.set('exSort', v); draw(); } }))) }, 'Sort')]).filter(Boolean));
      list.className = 'list ' + view();
      list.replaceChildren(...items.map(i => h('div', { class: 'fi' + (sel.has(i.id) ? ' on' : '') + (OS.fileClip?.cut && OS.fileClip.ids.includes(i.id) ? ' cut' : ''), 'data-id': i.id },
        picking ? h('span', { class: 'g', style: 'width:20px' }, sel.has(i.id) ? glyph('check') : '') : null, nodeIcon(i),
        h('button', { class: 'nm', onclick: () => { if (picking) { sel.has(i.id) ? sel.delete(i.id) : sel.add(i.id); draw(); } else if (i.kind === 'dir') go(i.id); else OS.openFile(i.id); } }, h('b', {}, i.name), h('small', {}, results ? FS.path(i.parent) : i.kind === 'dir' ? (c => c + (c === 1 ? ' item' : ' items'))(FS.children(i.id).length) : fmtSize(i.size) + ' · ' + fmtDate(i.modified))),
        picking ? null : tool('more', 'Options for ' + i.name, e => OS.menuAt(e.currentTarget, OS.nodeMenu(i.id))))));
      if (!items.length) list.append(h('div', { class: 'empty' }, results ? 'Nothing here matches your search.' : bin ? 'The Recycle Bin is empty.' : 'This folder is empty. Tap New to make a file, or Import to bring one in from your iPhone.'));
      stat.replaceChildren(h('span', {}, `${items.length} item${items.length === 1 ? '' : 's'}`), h('span', {}, fmtSize(items.reduce((t, i) => t + (i.size || 0), 0))));
    };
    win.body.classList.add('flush');
    win.body.append(h('div', { class: 'bar' }, back, up, crumbs), chips, h('div', { style: 'padding:6px 8px 0' }, find), acts, h('div', { class: 'ex' }, side, h('div', { class: 'exmain' }, list, stat)));
    list.addEventListener('contextmenu', e => { e.stopPropagation(); const r = e.target.closest('.fi'); if (r) OS.menu(e.clientX, e.clientY, OS.nodeMenu(r.dataset.id)); else if (!FS.inside(at, FS.trash)) OS.menu(e.clientX, e.clientY, [...OS.newMenu(at), OS.fileClip && { label: 'Paste', icon: 'paste', run: () => OS.pasteInto(at) }]); });
    list.addEventListener('dragover', e => e.preventDefault()); list.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.files.length) OS.importInto(at, [...e.dataTransfer.files]); });
    on('fs', () => (q.trim() ? look() : draw()), win); draw();
  }
});
