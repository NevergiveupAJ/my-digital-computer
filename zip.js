'use strict';
/* zip.js — makes and opens .zip files, and handles full backups. */
const Zip = {
  crc(u8) {
    if (!this.t) { this.t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; this.t[i] = c >>> 0; } }
    let c = ~0; for (let i = 0; i < u8.length; i++) c = this.t[(c ^ u8[i]) & 255] ^ (c >>> 8); return ~c >>> 0;
  },
  /* files: [{path, data: string|ArrayBuffer|Uint8Array}] */
  make(files) {
    const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
    const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    for (const f of files) {
      const name = enc.encode(f.path), u8 = typeof f.data === 'string' ? enc.encode(f.data) : new Uint8Array(f.data), crc = this.crc(u8);
      const head = (sig, extra) => {
        const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w2 = v => { b.setUint16(o, v, true); o += 2; }, w4 = v => { b.setUint32(o, v, true); o += 4; };
        w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(time); w2(date); w4(crc); w4(u8.length); w4(u8.length); w2(name.length); w2(0);
        if (extra) { w2(0); w2(0); w2(0); w4(0); w4(at); } return b.buffer;
      };
      dir.push(head(0x02014b50, true), name); parts.push(head(0x04034b50), name, u8); at += 30 + name.length + u8.length;
    }
    const size = dir.reduce((n, p) => n + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
  },
  async read(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), out = [];
    let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This is not a working ZIP file.');
    let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), total = 0;
    while (n--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('This ZIP file is damaged.');
      const flags = v.getUint16(p + 8, true), how = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const path = dec.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/'); p += 46 + nl + xl + cl;
      if (path.endsWith('/')) { out.push({ path, dir: true }); continue; }
      if (flags & 1) throw new Error('This ZIP file has a password, which is not supported.');
      const s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true); let data = u8.slice(s, s + cs);
      if (how === 8) {
        if (!window.DecompressionStream) throw new Error('Your browser is too old to open this ZIP. Update iOS and try again.');
        data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      } else if (how !== 0) throw new Error('This ZIP uses a kind of compression that is not supported.');
      if (this.crc(data) !== crc) throw new Error('“' + path + '” in this ZIP is damaged.');
      total += data.length; if (total > 1.5e9) throw new Error('This ZIP is too big to open.');
      out.push({ path, data: data.buffer });
    }
    return out;
  },
  async folder(id) {
    const files = [], walk = async (n, pre) => { for (const c of FS.children(n)) { if (c.kind === 'dir') await walk(c.id, pre + c.name + '/'); else files.push({ path: pre + c.name, data: await (await FS.readBlob(c.id)).arrayBuffer() }); } };
    const n = FS.get(id); if (n.kind === 'file') files.push({ path: n.name, data: await (await FS.readBlob(id)).arrayBuffer() }); else await walk(id, id === FS.root ? '' : n.name + '/');
    return files;
  },
  async extract(buf, parent, folderName) {
    const items = (await this.read(buf)).filter(f => !/(^|\/)(__MACOSX|\.DS_Store)/.test(f.path));
    const top = await FS.mkdir(parent, FS.uniqueName(parent, folderName)); const dirs = new Map([['', top.id]]);
    const clean = s => s.replace(/[:*?"<>|]/g, '_');
    const dirFor = async parts => { let key = '', at = top.id; for (const p of parts) { if (!p || p === '.' || p === '..') continue; key += '/' + p.toLowerCase(); if (!dirs.has(key)) dirs.set(key, (FS.find(at, clean(p)) || await FS.mkdir(at, clean(p))).id); at = dirs.get(key); } return at; };
    let count = 0;
    for (const f of items) { const parts = f.path.split('/'); if (f.dir) { await dirFor(parts); continue; } const name = parts.pop(); await FS.write(await dirFor(parts), clean(name), f.data); count++; }
    return { top, count };
  }
};

const Backup = {
  async make() {
    const files = [], nodes = await DB.all('nodes');
    /* AI keys are secret, so they are never put in a backup. */
    const kv = [...KV.map].filter(([k]) => !/:ai-key/.test(k)).map(([k, v], i) => { if (!(v instanceof ArrayBuffer)) return [k, v]; files.push({ path: 'kv/' + i, data: v }); return [k, { $file: 'kv/' + i }]; });
    files.push({ path: 'backup.json', data: JSON.stringify({ app: 'MY DIGITAL COMPUTER', format: 1, version: OS.version, made: new Date().toISOString(), nodes: nodes.map(n => n[1]), text: [], kv }) });
    const text = [];
    for (const [k, d] of await DB.all('data')) { files.push({ path: 'data/' + k.replace(':', '_'), data: d }); if (typeof d === 'string') text.push(k); }
    files.push({ path: 'text.json', data: JSON.stringify(text) });
    await KV.gset('lastBackup', Date.now());
    return Zip.make(files);
  },
  async check(buf) {
    const files = await Zip.read(buf), man = files.find(f => f.path === 'backup.json');
    if (!man) throw new Error('This ZIP is not a backup made by MY DIGITAL COMPUTER.');
    const info = JSON.parse(new TextDecoder().decode(man.data)); if (info.format !== 1 || !Array.isArray(info.nodes)) throw new Error('This backup cannot be read by this version.');
    return { files, info };
  },
  /* Everything is read and checked first. The drive is only changed at the very end, in one step. */
  async restore({ files, info }) {
    const dec = new TextDecoder(), t = files.find(f => f.path === 'text.json'), text = new Set(JSON.parse(dec.decode(t.data)));
    const byName = new Map(files.map(f => [f.path, f.data])), ops = [['clear', 'nodes'], ['clear', 'data'], ['clear', 'kv']];
    for (const n of info.nodes) {
      ops.push(['put', 'nodes', n.id, n]);
      if (n.kind === 'file') { const d = byName.get('data/' + n.id); if (!d) throw new Error(`The backup is missing “${n.name}”. Nothing was changed.`); ops.push(['put', 'data', n.id, text.has(n.id) ? dec.decode(d) : d]); }
    }
    for (const [k, v] of info.kv) ops.push(['put', 'kv', k, v && v.$file ? byName.get(v.$file) : v]);
    for (const [k, v] of KV.map) if (/:ai-key/.test(k)) ops.push(['put', 'kv', k, v]);
    await DB.batch(ops);
  }
};
