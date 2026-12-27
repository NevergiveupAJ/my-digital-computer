'use strict';
/* runner.js — runs the websites, apps and scripts that YOU make.
   They run inside a sealed box (a sandboxed frame), so a mistake in your
   code cannot read or delete your files. */

const Runner = {
  frames: new Map(),
  /* This code is added to the top of your page: it sends console messages back,
     gives you a safe localStorage, and lets links between your own pages work. */
  shim(key, saved) {
    return `(()=>{const K=${JSON.stringify(key)},send=(t,d)=>parent.postMessage({mdc:K,t,d},'*');
const show=v=>{if(typeof v==='string')return v;if(v instanceof Error)return v.name+': '+v.message;try{return JSON.stringify(v,null,1)??String(v)}catch{return String(v)}};
for(const m of ['log','info','warn','error']){const o=console[m];console[m]=(...a)=>{o.apply(console,a);send('log',{m,s:a.map(show).join(' ')})}}
console.clear=()=>send('clear');
addEventListener('error',e=>{if(e.message)send('log',{m:'error',s:e.message+(e.lineno?' (line '+e.lineno+')':'')})});
addEventListener('unhandledrejection',e=>send('log',{m:'error',s:show(e.reason)}));
const box=(init,save)=>{const m=new Map(Object.entries(init));const api={getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem(k,v){m.set(String(k),String(v));save&&save(m)},removeItem(k){m.delete(String(k));save&&save(m)},clear(){m.clear();save&&save(m)},key:i=>[...m.keys()][i]??null};
return new Proxy(api,{get:(t,k)=>k==='length'?m.size:k in t?t[k]:m.get(k),set:(t,k,v)=>(api.setItem(k,v),true),deleteProperty:(t,k)=>(api.removeItem(k),true),ownKeys:()=>[...m.keys()],getOwnPropertyDescriptor:(t,k)=>m.has(k)?{value:m.get(k),enumerable:true,configurable:true}:undefined})};
try{Object.defineProperty(window,'localStorage',{configurable:true,value:box(${JSON.stringify(saved).replace(/</g, '\\u003c')},m=>send('store',Object.fromEntries(m)))});Object.defineProperty(window,'sessionStorage',{configurable:true,value:box({})})}catch{}
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const u=a.getAttribute('href');if(u[0]==='#'){e.preventDefault();const t=document.getElementById(u.slice(1));if(t)t.scrollIntoView({behavior:'smooth'});return}if(/^[a-z]+:|^\\/\\//i.test(u)){a.target='_blank';return}e.preventDefault();send('nav',u)});
})()`;
  },
  /* Joins your HTML with the CSS, scripts and pictures it points to. */
  async bundle(node, key, saved) {
    const doc = new DOMParser().parseFromString(await FS.readText(node.id), 'text/html'), miss = [];
    const local = u => { u = (u || '').split(/[?#]/)[0]; if (!u || /^([a-z]+:|\/\/|#)/i.test(u)) return null; let p; try { p = decodeURIComponent(u); } catch { p = u; } const n = FS.resolve(p, node.parent); if (!n || n.kind !== 'file') { miss.push(u); return null; } return n; };
    const dataUrl = async n => { const b = await FS.readBlob(n.id); return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); };
    const css = async (text, from) => { let out = '', last = 0; for (const m of text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) { if (/^(data:|https?:|\/\/|#)/i.test(m[2])) continue; const n = FS.resolve(m[2].split(/[?#]/)[0], from); if (!n || n.kind !== 'file') continue; out += text.slice(last, m.index) + 'url("' + await dataUrl(n) + '")'; last = m.index + m[0].length; } return out + text.slice(last); };
    for (const l of doc.querySelectorAll('link[rel~="stylesheet"][href]')) { const n = local(l.getAttribute('href')); if (n) { const s = doc.createElement('style'); s.textContent = (await css(await FS.readText(n.id), n.parent)).replace(/<\/style/gi, '<\\/style'); l.replaceWith(s); } }
    for (const s of doc.querySelectorAll('script[src]')) {
      const n = local(s.getAttribute('src')); if (!n) continue;
      const code = await FS.readText(n.id);
      if (s.hasAttribute('defer') && s.type !== 'module') { s.remove(); const t = doc.createElement('script'); t.textContent = code.replace(/<\/script/gi, '<\\/script'); doc.body.append(t); }
      else { s.removeAttribute('src'); s.removeAttribute('async'); s.textContent = code.replace(/<\/script/gi, '<\\/script'); }
    }
    for (const el of doc.querySelectorAll('img[src],audio[src],video[src],source[src],link[rel~="icon"][href]')) { const at = el.hasAttribute('src') ? 'src' : 'href', n = local(el.getAttribute(at)); if (n) el.setAttribute(at, await dataUrl(n)); }
    const first = doc.createElement('script'); first.textContent = this.shim(key, saved); doc.head.prepend(first);
    return { html: '<!doctype html>' + doc.documentElement.outerHTML, miss };
  },
  /* Shows an HTML file. Returns the frame plus reload() and stop(). */
  view(startNode, { onlog = () => {}, onclear = () => {}, title } = {}) {
    const key = uid(), frame = h('iframe', { class: 'runframe', title: title || startNode.name, sandbox: 'allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-downloads', allow: 'fullscreen; autoplay; gamepad; accelerometer; gyroscope' });
    let node = startNode; const storeKey = 'appdata:' + startNode.parent;
    const load = async () => {
      node = FS.get(node.id); if (!node) return onlog({ m: 'error', s: 'The file was deleted.' });
      const b = await this.bundle(node, key, KV.get(storeKey, {}));
      for (const m of b.miss) onlog({ m: 'warn', s: `This page points to “${m}”, but that file is not in the folder.` });
      frame.srcdoc = b.html;
    };
    const hear = e => {
      if (e.source !== frame.contentWindow || e.data?.mdc !== key) return; const { t, d } = e.data;
      if (t === 'log') onlog({ m: String(d.m), s: String(d.s).slice(0, 4000) }); if (t === 'clear') onclear();
      if (t === 'store' && JSON.stringify(d).length < 2e6) KV.set(storeKey, d);
      if (t === 'nav') { const n = FS.resolve(String(d).split(/[?#]/)[0], node.parent); if (n && kindOf(n) === 'html') { node = n; load(); } else onlog({ m: 'warn', s: `The link to “${d}” does not match a page in this folder.` }); }
    };
    addEventListener('message', hear); load();
    return { frame, reload: () => { node = FS.get(startNode.id) || node; return load(); }, stop: () => { removeEventListener('message', hear); frame.remove(); } };
  },
  /* Runs plain JavaScript (no page) for the Terminal. It can be stopped at any time. */
  script(code, { onlog, ondone }) {
    const key = uid(), worker = `const K=0;const show=v=>{if(typeof v==='string')return v;if(v instanceof Error)return v.name+': '+v.message;try{return JSON.stringify(v)??String(v)}catch{return String(v)}};
const send=(t,d)=>postMessage({t,d});for(const m of ['log','info','warn','error'])console[m]=(...a)=>send('log',{m,s:a.map(show).join(' ')});
let open=0,ended=false;const check=()=>{if(ended&&open<=0)send('done')};
const st=setTimeout,ct=clearTimeout,si=setInterval,ci=clearInterval,live=new Set();
self.setTimeout=(f,ms,...a)=>{open++;const i=st(()=>{live.delete(i);try{f(...a)}finally{open--;check()}},ms);live.add(i);return i};self.clearTimeout=i=>{if(live.delete(i)){ct(i);open--;st(check)}};
self.setInterval=(f,ms,...a)=>{open++;const i=si(f,ms,...a);live.add(i);return i};self.clearInterval=i=>{if(live.delete(i)){ci(i);open--;st(check)}};
if(self.fetch){const of=self.fetch;self.fetch=(...a)=>{open++;return of(...a).finally(()=>st(()=>{open--;check()}))}}
addEventListener('error',e=>{e.preventDefault();send('log',{m:'error',s:e.message});check()});
onmessage=async e=>{try{const v=await (0,eval)('(async()=>{'+e.data+'\\n})()');if(v!==undefined)send('log',{m:'result',s:show(v)})}catch(x){send('log',{m:'error',s:show(x)})}ended=true;st(check,0)};send('ready')`;
    const page = `<!doctype html><script>const K=${JSON.stringify(key)},up=(t,d)=>parent.postMessage({mdc:K,t,d},'*');try{const w=new Worker(URL.createObjectURL(new Blob([${JSON.stringify(worker).replace(/</g, '\\u003c')}],{type:'text/javascript'})));w.onmessage=e=>up(e.data.t,e.data.d);w.onerror=e=>up('log',{m:'error',s:e.message||'The script could not start'});onmessage=e=>{if(e.data&&e.data.run!==undefined)w.postMessage(e.data.run)}}catch(e){up('log',{m:'error',s:String(e)});up('done')}<\/script>`;
    const f = h('iframe', { sandbox: 'allow-scripts', style: 'display:none', title: 'script' }); let over = false;
    const stop = why => { if (over) return; over = true; removeEventListener('message', hear); f.remove(); ondone(why); };
    const hear = e => { if (e.source !== f.contentWindow || e.data?.mdc !== key) return; const { t, d } = e.data; if (t === 'ready') f.contentWindow.postMessage({ run: code }, '*'); if (t === 'log') onlog({ m: String(d.m), s: String(d.s).slice(0, 4000) }); if (t === 'done') stop('done'); };
    addEventListener('message', hear); f.srcdoc = page; document.body.append(f);
    return { stop };
  }
};

/* Opens an HTML file as an app in its own window. */
OS.runNode = (id, app) => {
  const node = FS.get(id);
  if (!node) { OS.toast('The file for this app was deleted. You can remove the app in App Manager.', { kind: 'bad' }); return null; }
  const def = { id: app ? app.id : 'run:' + id, name: app ? app.name : node.name, w: 820, h: 640, max: true, file: id };
  const icon = app ? emojiIcon(app.emoji, app.color) : appIcon('code');
  const win = WM.make(def, def.name, icon), logs = [];
  const v = Runner.view(node, { title: def.name, onlog: l => { logs.push(l); if (l.m === 'error') { err.hidden = false; err.lastChild.textContent = l.s; } } });
  const err = h('div', { class: 'runerr', hidden: true }, h('b', {}, 'Error: '), h('span', {}));
  win.body.classList.add('flush');
  win.body.append(v.frame, err); win.cleanup.push(v.stop);
  win.bar.insertBefore(h('button', { class: 'wb', title: 'Restart app', 'aria-label': 'Restart app', onclick: () => { err.hidden = true; v.reload(); } }, glyph('refresh', 16)), win.label.nextSibling);
  return win;
};
