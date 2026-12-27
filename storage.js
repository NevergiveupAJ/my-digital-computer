'use strict';
/* storage.js — the hard drive. Everything is kept in IndexedDB, a real
   database inside your browser. FS = files and folders. KV = small settings. */

const DB = {
  db: null, mem: null,
  async open() {
    try {
      this.db = await new Promise((ok, no) => {
        const r = indexedDB.open('my-digital-computer', 1);
        r.onupgradeneeded = () => { for (const s of ['nodes', 'data', 'kv']) r.result.createObjectStore(s); };
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
        r.onblocked = () => no(new Error('blocked'));
        setTimeout(() => no(new Error('The storage did not answer')), 8000);
      });
      this.db.onversionchange = () => this.db.close();
    } catch (e) { console.warn('IndexedDB unavailable', e); this.mem = { nodes: new Map(), data: new Map(), kv: new Map() }; }
  },
  get(store, key) {
    if (this.mem) return Promise.resolve(this.mem[store].get(key));
    return new Promise((ok, no) => { const r = this.db.transaction(store).objectStore(store).get(key); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  },
  all(store) {
    if (this.mem) return Promise.resolve([...this.mem[store]]);
    return new Promise((ok, no) => {
      const s = this.db.transaction(store).objectStore(store), k = s.getAllKeys(), v = s.getAll();
      v.transaction.oncomplete = () => ok(k.result.map((key, i) => [key, v.result[i]])); v.transaction.onerror = () => no(v.transaction.error);
    });
  },
  /* ops: [['put',store,key,value], ['del',store,key], ['clear',store]] — all succeed or none do */
  batch(ops) {
    if (!ops.length) return Promise.resolve();
    if (this.mem) { for (const [o, s, k, v] of ops) o === 'put' ? this.mem[s].set(k, v) : o === 'del' ? this.mem[s].delete(k) : this.mem[s].clear(); return Promise.resolve(); }
    return new Promise((ok, no) => {
      const t = this.db.transaction([...new Set(ops.map(o => o[1]))], 'readwrite');
      t.oncomplete = () => { DB.chan && DB.chan.postMessage(1); ok(); };
      const fail = () => no(t.error?.name === 'QuotaExceededError' ? new Error('Storage is full. Delete some files or empty the Recycle Bin.') : t.error || new Error('Could not save'));
      t.onabort = fail; t.onerror = e => e.preventDefault && 0;
      try { for (const [o, s, k, v] of ops) { const st = t.objectStore(s); o === 'put' ? st.put(v, k) : o === 'del' ? st.delete(k) : st.clear(); } } catch (e) { t.abort(); no(e); }
    });
  }
};
try { DB.chan = new BroadcastChannel('my-digital-computer'); } catch {}

const KV = {
  user: '', map: new Map(),
  async init() { this.map = new Map(await DB.all('kv')); },
  get(k, d) { const v = this.map.get('u:' + this.user + ':' + k); return v === undefined ? d : v; },
  set(k, v) { const key = 'u:' + this.user + ':' + k; this.map.set(key, v); return DB.batch([['put', 'kv', key, v]]); },
  gget(k, d) { const v = this.map.get('g:' + k); return v === undefined ? d : v; },
  gset(k, v) { this.map.set('g:' + k, v); return DB.batch([['put', 'kv', 'g:' + k, v]]); }
};
window.KV = KV;

const MIME = { txt: 'text/plain', md: 'text/markdown', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', csv: 'text/csv', xml: 'text/xml', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac', zip: 'application/zip', pdf: 'application/pdf' };
const extOf = n => (n.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
const mimeOf = n => MIME[extOf(n)] || 'application/octet-stream';
function kindOf(node) {
  if (node.kind === 'dir') return 'dir';
  const e = extOf(node.name), m = node.mime || mimeOf(node.name);
  if (e === 'html' || e === 'htm') return 'html';
  if (e === 'css' || e === 'js') return 'code';
  if (m.startsWith('image/')) return 'image'; if (m.startsWith('audio/')) return 'audio'; if (m.startsWith('video/')) return 'video';
  if (e === 'zip') return 'zip'; if (e === 'pdf') return 'pdf';
  if (m.startsWith('text/') || m === 'application/json' || ['txt', 'md', 'log', 'ini', 'yml', 'yaml', 'ts', 'py', 'gd', 'lua', ''].includes(e)) return 'text';
  return 'other';
}

const FS = {
  nodes: new Map(), user: '',
  get root() { return this.user + ':root'; }, get trash() { return this.user + ':trash'; },
  async init(user) {
    this.user = user;
    this.nodes = new Map((await DB.all('nodes')).filter(([, n]) => n.user === user));
    if (!this.nodes.has(this.root)) {
      const now = Date.now(), ops = [];
      const mk = (id, parent, name) => { const n = { id, user, parent, name, kind: 'dir', size: 0, created: now, modified: now, system: true }; this.nodes.set(id, n); ops.push(['put', 'nodes', id, n]); };
      mk(this.root, null, 'C:'); mk(this.trash, null, 'Recycle Bin');
      for (const f of ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos', 'Projects']) mk(user + ':' + f, this.root, f);
      await DB.batch(ops);
      return true; // brand new drive
    }
    return false;
  },
  sys(name) { return this.user + ':' + name; },
  get(id) { return this.nodes.get(id); },
  children(id) { return [...this.nodes.values()].filter(n => n.parent === id).sort((a, b) => (a.kind !== b.kind ? (a.kind === 'dir' ? -1 : 1) : a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))); },
  find(parent, name) { const l = name.toLowerCase(); for (const n of this.nodes.values()) if (n.parent === parent && n.name.toLowerCase() === l) return n; return null; },
  path(id) { const out = []; let n = this.get(id); while (n) { out.unshift(n.name); n = this.get(n.parent); } return out.length === 1 ? out[0] + (id === this.root ? '\\' : '') : out.join('\\'); },
  inside(id, folder) { let n = this.get(id); while (n) { if (n.id === folder) return true; n = this.get(n.parent); } return false; },
  resolve(path, cwd = this.root) {
    let p = path.trim().replace(/\//g, '\\'), at = cwd;
    if (/^c:/i.test(p)) { at = this.root; p = p.slice(2); } else if (p[0] === '\\') at = this.root;
    if (p[0] === '~') { at = this.root; p = p.slice(1); }
    for (const part of p.split('\\')) {
      if (!part || part === '.') continue;
      if (part === '..') { at = this.get(at).parent || at; continue; }
      const n = this.find(at, part); if (!n) return null; at = n.id;
    }
    return this.get(at);
  },
  check(name) {
    name = String(name || '').trim();
    if (!name || name === '.' || name === '..') throw new Error('Please type a name.');
    if (/[\\/:*?"<>|]/.test(name)) throw new Error('Names cannot use any of these: \\ / : * ? " < > |');
    if (name.length > 120) throw new Error('That name is too long.');
    return name;
  },
  uniqueName(parent, name, skip) {
    const taken = x => { const n = this.find(parent, x); return n && n.id !== skip; };
    if (!taken(name)) return name;
    const dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    let i = 2; while (taken(`${base} (${i})${ext}`)) i++; return `${base} (${i})${ext}`;
  },
  async save(ops, changed) { await DB.batch(ops); emit('fs', changed); },
  async mkdir(parent, name) {
    name = this.check(name); if (this.find(parent, name)) throw new Error(`“${name}” already exists here.`);
    const now = Date.now(), n = { id: uid(), user: this.user, parent, name, kind: 'dir', size: 0, created: now, modified: now };
    await DB.batch([['put', 'nodes', n.id, n]]); this.nodes.set(n.id, n); emit('fs'); return n;
  },
  async bytes(data) { return typeof data === 'string' || data instanceof ArrayBuffer ? data : await data.arrayBuffer(); },
  /* Creates the file, or replaces its contents if it already exists. */
  async write(parent, name, data, mime) {
    name = this.check(name); const old = this.find(parent, name);
    if (old && old.kind === 'dir') throw new Error(`A folder called “${name}” already exists here.`);
    if (old) return this.update(old.id, data, mime);
    const d = await this.bytes(data), now = Date.now();
    const n = { id: uid(), user: this.user, parent, name, kind: 'file', mime: mime || mimeOf(name), size: typeof d === 'string' ? new Blob([d]).size : d.byteLength, created: now, modified: now };
    await DB.batch([['put', 'nodes', n.id, n], ['put', 'data', n.id, d]]); this.nodes.set(n.id, n); emit('fs'); return n;
  },
  async update(id, data, mime) {
    const o = this.get(id); if (!o) throw new Error('That file no longer exists.');
    const d = await this.bytes(data), n = { ...o, modified: Date.now(), size: typeof d === 'string' ? new Blob([d]).size : d.byteLength, mime: mime || o.mime };
    await DB.batch([['put', 'nodes', id, n], ['put', 'data', id, d]]); this.nodes.set(id, n); emit('fs'); return n;
  },
  async readText(id) { const d = await DB.get('data', id); return d === undefined ? '' : typeof d === 'string' ? d : new TextDecoder().decode(d); },
  async readBlob(id) { const n = this.get(id), d = await DB.get('data', id); return new Blob([d === undefined ? '' : d], { type: n?.mime || '' }); },
  async rename(id, name) {
    name = this.check(name); const n = this.get(id);
    if (n.system) throw new Error('This is a built-in folder and keeps its name.');
    const clash = this.find(n.parent, name); if (clash && clash.id !== id) throw new Error(`“${name}” already exists here.`);
    const m = { ...n, name, modified: Date.now() }; if (n.kind === 'file' && extOf(name) !== extOf(n.name)) m.mime = mimeOf(name);
    await DB.batch([['put', 'nodes', id, m]]); this.nodes.set(id, m); emit('fs'); return m;
  },
  async move(ids, parent) {
    const ops = [];
    for (const id of ids) {
      const n = this.get(id); if (!n || n.parent === parent) continue;
      if (n.system) throw new Error(`“${n.name}” is a built-in folder and cannot be moved.`);
      if (this.inside(parent, id)) throw new Error('A folder cannot be moved inside itself.');
      const m = { ...n, parent, name: this.uniqueName(parent, n.name) };
      if (parent === this.trash) { m.from = n.parent; m.trashed = Date.now(); } else { delete m.from; delete m.trashed; }
      this.nodes.set(id, m); ops.push(['put', 'nodes', id, m]);
    }
    await this.save(ops);
  },
  tree(id) { const out = [this.get(id)]; for (let i = 0; i < out.length; i++) for (const n of this.nodes.values()) if (n.parent === out[i].id) out.push(n); return out; },
  async copy(ids, parent) {
    const made = [];
    for (const id of ids) {
      if (this.inside(parent, id)) throw new Error('A folder cannot be copied inside itself.');
      const map = new Map(), ops = [], now = Date.now();
      for (const n of this.tree(id)) {
        const nid = uid(); map.set(n.id, nid);
        const c = { ...n, id: nid, system: undefined, from: undefined, created: now, modified: now, parent: n.id === id ? parent : map.get(n.parent), name: n.id === id ? this.uniqueName(parent, n.name) : n.name };
        ops.push(['put', 'nodes', nid, c]); if (n.kind === 'file') ops.push(['put', 'data', nid, (await DB.get('data', n.id)) ?? '']);
        if (n.id === id) made.push(nid);
      }
      await DB.batch(ops); for (const o of ops) if (o[1] === 'nodes') this.nodes.set(o[2], o[3]);
    }
    emit('fs'); return made;
  },
  recycle(ids) { return this.move(ids, this.trash); },
  async restore(ids) { for (const id of ids) { const n = this.get(id); await this.move([id], this.get(n.from) && !this.inside(n.from, this.trash) ? n.from : this.sys('Documents')); } },
  async destroy(ids) {
    const ops = [];
    for (const id of ids) for (const n of this.tree(id)) { if (n.system) throw new Error(`“${n.name}” is a built-in folder and cannot be deleted.`); ops.push(['del', 'nodes', n.id], ['del', 'data', n.id]); }
    await DB.batch(ops); for (const o of ops) if (o[1] === 'nodes') this.nodes.delete(o[2]); emit('fs');
  },
  /* Looks at names, and inside text files. */
  async search(q, folder = this.root, deep = true) {
    q = q.trim().toLowerCase(); if (!q) return [];
    const all = this.tree(folder).filter(n => n.id !== folder && !this.inside(n.id, folder === this.trash ? '' : this.trash));
    const hits = all.filter(n => n.name.toLowerCase().includes(q));
    if (deep) for (const n of all) if (!hits.includes(n) && n.size < 300000 && ['text', 'html', 'code'].includes(kindOf(n)) && (await this.readText(n.id)).toLowerCase().includes(q)) hits.push(n);
    return hits;
  },
  used() { let t = 0; for (const n of this.nodes.values()) t += n.size || 0; return t; }
};
if (DB.chan) DB.chan.onmessage = async () => { if (!FS.user) return; await KV.init(); FS.nodes = new Map((await DB.all('nodes')).filter(([, n]) => n.user === FS.user)); emit('fs'); };

/* ---------- user profiles ---------- */
const Users = {
  list() { return KV.gget('profiles', []); },
  me() { return this.list().find(u => u.id === FS.user) || { id: '', name: 'Guest', avatar: '🙂', color: '#2f7fd6' }; },
  async hash(pin, salt) {
    const t = salt + '|' + pin;
    if (crypto.subtle) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
    let x = 5381; for (const c of t) x = (x * 33 ^ c.charCodeAt(0)) >>> 0; return 'x' + x;
  },
  async add(name, avatar, color) { const u = { id: uid(), name: name.trim().slice(0, 30) || 'User', avatar, color }; await KV.gset('profiles', [...this.list(), u]); return u; },
  async change(id, patch) { await KV.gset('profiles', this.list().map(u => u.id === id ? { ...u, ...patch } : u)); emit('user'); },
  async setPin(id, pin) { await this.change(id, { pin: pin ? await this.hash(pin, id) : undefined }); },
  async remove(id) {
    const ops = [];
    for (const [k, n] of await DB.all('nodes')) if (n.user === id) ops.push(['del', 'nodes', k], ['del', 'data', k]);
    for (const k of [...KV.map.keys()]) if (k.startsWith('u:' + id + ':')) { ops.push(['del', 'kv', k]); KV.map.delete(k); }
    await DB.batch(ops); await KV.gset('profiles', this.list().filter(u => u.id !== id)); emit('user');
  }
};
