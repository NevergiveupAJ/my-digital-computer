'use strict';
/* app-media.js — Image Viewer, Video Player and Music Player. They play files you import. */
const mediaList = k => [...FS.nodes.values()].filter(n => n.kind === 'file' && kindOf(n) === k && !FS.inside(n.id, FS.trash)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
const clock = s => Number.isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';

OS.app({
  id: 'image', name: 'Image Viewer', desc: 'Look at your pictures', w: 720, h: 560, single: true,
  run(win, args) {
    let list = [], i = 0, url, z = 1, x = 0, y = 0, rot = 0; const img = h('img', { alt: '' }), stage = h('div', { class: 'stage' });
    const put = () => { img.style.transform = `translate(${x}px,${y}px) scale(${z}) rotate(${rot}deg)`; };
    const zoom = f => { z = clamp(z * f, 1, 8); if (z === 1) x = y = 0; put(); };
    const show = async n => {
      list = mediaList('image'); if (!list.length) { stage.replaceChildren(h('div', { class: 'empty', style: 'color:#cdd9e6' }, 'No pictures yet.', h('br'), h('button', { class: 'btn', onclick: add }, glyph('importf'), 'Import from Photos'))); win.setTitle('Image Viewer'); return; }
      i = ((n % list.length) + list.length) % list.length; const f = list[i]; const b = await FS.readBlob(f.id); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); z = 1; x = y = rot = 0; put(); img.onerror = () => OS.toast('This picture could not be shown.', { kind: 'bad' }); img.src = url; img.alt = f.name; stage.replaceChildren(img); win.setTitle(`${f.name} (${i + 1} of ${list.length})`);
    };
    const add = async () => { if (await OS.importInto(FS.sys('Pictures'), await OS.pickFiles('image/*'))) { list = mediaList('image'); const newest = list.reduce((a, b) => b.created > a.created ? b : a); show(list.indexOf(newest)); } };
    const pts = new Map(); let pinch = 0;
    stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); stage.setPointerCapture(e.pointerId); stage.sx = e.clientX; });
    stage.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 2) { pts.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; } else if (z > 1) { x += e.clientX - p[0]; y += e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); put(); } });
    const up = e => { if (pts.size === 1 && z === 1 && e.type === 'pointerup' && !pinch) { const d = e.clientX - stage.sx; if (Math.abs(d) > 60) show(i + (d < 0 ? 1 : -1)); } pts.delete(e.pointerId); if (!pts.size) pinch = 0; }; stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : .87); }, { passive: false }); stage.addEventListener('dblclick', () => zoom(z > 1 ? .01 : 2.5));
    const T = (g, l, f) => h('button', { class: 'tool', title: l, 'aria-label': l, onclick: f }, glyph(g)), need = f => () => list[i] && f(list[i]);
    win.body.classList.add('flush'); win.body.append(stage, h('div', { class: 'bar', style: 'justify-content:center' }, T('back', 'Previous', () => show(i - 1)), T('zout', 'Zoom out', () => zoom(.7)), T('zin', 'Zoom in', () => zoom(1.4)), T('rotate', 'Rotate', () => { rot = (rot + 90) % 360; put(); }), T('image', 'Set as wallpaper', need(n => OS.wallFromFile(n.id))), T('importf', 'Import pictures', add), T('more', 'More', need(n => OS.menu(innerWidth, innerHeight, OS.nodeMenu(n.id)))), T('fwd', 'Next', () => show(i + 1))));
    win.args = a => { if (a.file) { list = mediaList('image'); show(list.findIndex(n => n.id === a.file)); } }; win.cleanup.push(() => url && URL.revokeObjectURL(url));
    on('fs', () => { if (list[i] && !mediaList('image').some(n => n.id === list[i].id)) show(i); }, win);
    list = mediaList('image'); show(args.file ? list.findIndex(n => n.id === args.file) : 0);
  }
});

OS.app({
  id: 'video', name: 'Video Player', desc: 'Watch your videos', w: 760, h: 540, single: true,
  run(win, args) {
    let cur, url; const v = h('video', { controls: true, playsinline: true, preload: 'metadata' }), stage = h('div', { class: 'stage', style: 'touch-action:auto', 'data-native': '' }), sel = h('select', { class: 'field', style: 'min-height:36px;width:auto', 'aria-label': 'Speed', onchange: () => v.playbackRate = +sel.value }, [.5, 1, 1.25, 1.5, 2].map(s => h('option', { value: s, selected: s === 1 }, s + '×')));
    const shut = () => { v.pause(); if (url) { URL.revokeObjectURL(url); url = null; } };
    const open = async id => { shut(); cur = FS.get(id); url = URL.createObjectURL(await FS.readBlob(id)); v.src = url; v.playbackRate = +sel.value; stage.replaceChildren(v); win.setTitle(cur.name); v.play().catch(() => {}); };
    const home = () => { const l = mediaList('video'); shut(); cur = null; win.setTitle('Video Player'); stage.replaceChildren(l.length ? h('div', { class: 'tree', style: 'width:min(460px,92%);max-height:92%' }, l.map(n => h('button', { class: 'li', onclick: () => open(n.id) }, nodeIcon(n), h('div', {}, h('b', {}, n.name), h('small', {}, fmtSize(n.size)))))) : h('div', { class: 'empty', style: 'color:#cdd9e6' }, 'No videos yet.', h('br'), h('button', { class: 'btn', onclick: add }, glyph('importf'), 'Import a video'))); };
    const add = async () => { if (await OS.importInto(FS.sys('Videos'), await OS.pickFiles('video/*'))) home(); };
    v.onerror = () => { if (cur) OS.toast('Your browser cannot play this kind of video. MP4 works best.', { kind: 'bad', ms: 5000 }); };
    const loop = h('button', { class: 'tool', onclick: () => { v.loop = !v.loop; loop.classList.toggle('on', v.loop); } }, glyph('repeat'), 'Loop');
    win.body.classList.add('flush'); win.body.append(h('div', { class: 'bar' }, h('button', { class: 'tool', onclick: home }, glyph('list'), 'Videos'), h('button', { class: 'tool', onclick: add }, glyph('importf'), 'Import'), loop, document.pictureInPictureEnabled ? h('button', { class: 'tool', onclick: () => cur ? v.requestPictureInPicture().catch(e => OS.toast(e.message)) : OS.toast('Open a video first.') }, 'Small window') : null, sel), stage);
    win.args = a => a.file && open(a.file); win.cleanup.push(shut); args.file ? open(args.file) : home();
  }
});

OS.app({
  id: 'music', name: 'Music Player', desc: 'Play your songs', w: 420, h: 600, single: true,
  run(win, args) {
    const au = new Audio();
    /* iPhones only allow sound that starts exactly when you tap, so a silent clip is played first to unlock the player */
    const unlock = () => { if (au.src) return; au.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='; au.play().catch(() => {}); };
    let list = mediaList('audio'), cur = null, url = null, shuffle = KV.get('mShuffle', false), rep = KV.get('mRepeat', 'all');
    const disc = h('div', { class: 'disc' }), name = h('b', { style: 'text-align:center;padding:4px 14px;overflow-wrap:anywhere' }, 'Nothing playing'), seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Position' }), t0 = h('span', {}, '0:00'), t1 = h('span', {}, '0:00'), rows = h('div', { class: 'list' });
    const T = (g, l, f, c) => h('button', { class: 'tool ' + (c || ''), title: l, 'aria-label': l, onclick: f }, glyph(g, 20)); const pp = T('play', 'Play', () => toggle(), 'big');
    const play = async id => { const n = FS.get(id); if (!n) return; unlock(); cur = id; const b = await FS.readBlob(id); if (cur !== id) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); au.src = url; name.textContent = n.name.replace(/\.[^.]+$/, ''); draw(); try { await au.play(); } catch (e) { if (e.name === 'NotSupportedError') OS.toast('Your browser cannot play this kind of file. MP3 works best.', { kind: 'bad' }); }
      if (navigator.mediaSession && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: name.textContent, artist: 'My Digital Computer' }); for (const [a, f] of [['previoustrack', () => step(-1)], ['nexttrack', () => step(1)]]) navigator.mediaSession.setActionHandler(a, f); } };
    const toggle = () => { if (!cur) return list.length ? play(list[0].id) : add(); au.paused ? au.play().catch(() => {}) : au.pause(); };
    const step = d => { if (!list.length) return; let i = list.findIndex(n => n.id === cur); i = shuffle && list.length > 1 ? (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length : (i + d + list.length) % list.length; play(list[i].id); };
    const add = async () => { await OS.importInto(FS.sys('Music'), await OS.pickFiles('audio/*,.mp3,.m4a,.wav,.aac')); };
    const draw = () => { list = mediaList('audio'); rows.replaceChildren(...list.map(n => h('div', { class: 'fi' + (n.id === cur ? ' on' : ''), 'data-id': n.id }, nodeIcon(n), h('button', { class: 'nm', onclick: () => play(n.id) }, h('b', {}, n.name), h('small', {}, fmtSize(n.size))), T('more', 'Options for ' + n.name, e => OS.menuAt(e.currentTarget, OS.nodeMenu(n.id)))))); if (!list.length) rows.append(h('div', { class: 'empty' }, 'No songs yet. Import audio files from the Files app. (Apple Music songs are locked by Apple and cannot be imported.)')); };
    const sync = () => { pp.replaceChildren(glyph(au.paused ? 'play' : 'pause', 20)); disc.classList.toggle('spin', !au.paused); };
    au.onplay = au.onpause = sync; au.ontimeupdate = () => { t0.textContent = clock(au.currentTime); t1.textContent = clock(au.duration); if (!seek.hold) seek.value = au.duration ? au.currentTime / au.duration * 1000 : 0; };
    au.onended = () => { if (!url || au.src !== url) return; if (rep === 'one') { au.currentTime = 0; au.play(); } else if (rep === 'all' || shuffle || list.findIndex(n => n.id === cur) < list.length - 1) step(1); };
    seek.oninput = () => { seek.hold = true; }; seek.onchange = () => { if (au.duration) au.currentTime = seek.value / 1000 * au.duration; seek.hold = false; };
    const sh = T('shuffle', 'Shuffle', () => { shuffle = !shuffle; KV.set('mShuffle', shuffle); sh.classList.toggle('on', shuffle); }, shuffle ? 'on' : ''), rp = h('button', { class: 'tool', onclick: () => { rep = { all: 'one', one: 'off', off: 'all' }[rep]; KV.set('mRepeat', rep); drawRep(); } }), drawRep = () => { rp.replaceChildren(glyph('repeat', 20), { all: 'All', one: 'One', off: 'Off' }[rep]); rp.classList.toggle('on', rep !== 'off'); rp.title = 'Repeat: ' + rep; }; drawRep();
    /* iPhones only let the side buttons change volume, so the slider is hidden there */
    au.volume = .5; const canVol = au.volume === .5; au.volume = KV.get('mVol', 1); const vol = canVol ? h('div', { class: 'seek', style: 'padding-top:0' }, glyph('speaker'), h('input', { type: 'range', min: 0, max: 100, value: au.volume * 100, 'aria-label': 'Volume', oninput: e => { au.volume = e.target.value / 100; KV.set('mVol', au.volume); } })) : null;
    win.body.classList.add('flush'); win.body.append(disc, name, h('div', { class: 'seek' }, t0, seek, t1), h('div', { class: 'ctl' }, sh, T('prev', 'Previous', () => au.currentTime > 4 ? au.currentTime = 0 : step(-1)), pp, T('next', 'Next', () => step(1)), rp), vol, h('div', { class: 'bar', style: 'border-top:1px solid var(--line)' }, h('button', { class: 'tool', onclick: add }, glyph('importf'), 'Import songs')), rows);
    win.args = a => a.file && play(a.file); win.audio = au; win.cleanup.push(() => { au.pause(); au.removeAttribute('src'); if (url) URL.revokeObjectURL(url); }); on('fs', draw, win); draw(); if (args.file) play(args.file);
  }
});
/* A short original tune, made with maths, so the Music Player has something to play. */
function sampleTune() {
  const rate = 22050, beat = .24, notes = [57, 64, 69, 72, 71, 69, 64, 60, 53, 60, 65, 69, 67, 65, 60, 57, 55, 62, 67, 71, 74, 71, 67, 62, 57, 64, 69, 76, 72, 69, 64, 57], N = Math.floor(rate * (notes.length * beat + 1)), f = new Float32Array(N);
  notes.forEach((m, k) => { const hz = 440 * 2 ** ((m - 69) / 12), s = Math.floor(k * beat * rate); for (let i = 0; i < rate && s + i < N; i++) { const t = i / rate; f[s + i] += (Math.sin(6.2832 * hz * t) + .35 * Math.sin(12.566 * hz * t)) * Math.exp(-4 * t) * Math.min(1, t * 200) * .3; } });
  const b = new DataView(new ArrayBuffer(44 + N * 2)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + N * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, N * 2, true);
  for (let i = 0; i < N; i++) b.setInt16(44 + i * 2, clamp(f[i], -1, 1) * 32000, true); return b.buffer;
}
