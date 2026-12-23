/* DarkHead — sinte nuevo: motor propio en WebAssembly (303, FM de dos operadores, MS-20, SH-101, Juno, Solina…). GENERADO por src-sinte/build.js.
 * DHS.node(ctx) → AudioWorkletNode con on(t, nota, vel, idx), off(t, idx), stop(t), patch(valores) · DHS.render({sr, frames, v, events}) → [L, R] */
(function (G) {
  'use strict';
  const W = '__WASM__', PN = __PN__, PRESETS = __PRESETS__; const DHS = G.DHS = { PN, PRESETS, P: {} }; PN.forEach((k, i) => { DHS.P[k] = i; });
  DHS.byId = id => PRESETS.find(p => p.id === id) || null; DHS.of = u => PRESETS.filter(p => p.u === u);
  const bytes = () => { const s = atob(W), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  // valores de una pista: el preset con los tres mandos (filtro, ataque, caída)
  DHS.vals = (id, sn) => { const p = DHS.byId(id) || PRESETS[0], v = p.v.slice(); sn = sn || {}; const k = (n, m) => { if (m && m !== 1) v[DHS.P[n]] *= m; }; k('cutm', sn.cut); k('aa', sn.atk); k('ar', sn.rel); return v; };
  let MOD = null, MODP = null; DHS.ready = () => MODP || (MODP = WebAssembly.compile(bytes()).then(m => (MOD = m)).catch(e => { MODP = null; throw e; }));
  const PROC = `class DHSProc extends AudioWorkletProcessor{constructor(o){super();const p=o.processorOptions;this.x=new WebAssembly.Instance(new WebAssembly.Module(p.bytes),{}).exports;this.x.init(sampleRate);if(p.v)p.v.forEach((v,i)=>this.x.set(i,v));this.q=[];this.port.onmessage=e=>{const d=e.data;if(d.v)d.v.forEach((v,i)=>this.x.set(i,v));if(d.ev){for(const x of d.ev)this.q.push(x);this.q.sort((a,b)=>a.t-b.t||(a.on?1:0)-(b.on?1:0));}if(d.stop!=null){this.q=this.q.filter(x=>x.t<d.stop);this.q.push({t:d.stop,k:1});}};}
process(I,O){const o=O[0],n=o[0].length,x=this.x;let p=0;while(p<n){let nx=n;while(this.q.length){const f=Math.round((this.q[0].t-currentTime)*sampleRate);if(f<=p){const e=this.q.shift();if(e.k)x.allOff(0);else if(e.on)x.on(e.n,e.v,e.i);else x.off(e.i);continue;}nx=Math.min(n,f);break;}nx=Math.min(nx,p+128);const k=nx-p;x.process(k);const b=x.memory.buffer;o[0].set(new Float32Array(b,x.bufL(),k),p);if(o[1])o[1].set(new Float32Array(b,x.bufR(),k),p);p=nx;}return true;}}registerProcessor('dh-sinte',DHSProc);`;
  const LOADED = new WeakMap();
  DHS.node = async (ctx, v) => {
    let p = LOADED.get(ctx); if (!p) { p = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([PROC], { type: 'application/javascript' }))).catch(() => ctx.audioWorklet.addModule('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(PROC))))); LOADED.set(ctx, p); p.catch(() => LOADED.delete(ctx)); } await p;
    const n = new AudioWorkletNode(ctx, 'dh-sinte', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { bytes: bytes().buffer, v } });
    n.on = (t, note, vel, idx) => n.port.postMessage({ ev: [{ t, on: 1, n: note, v: vel, i: idx }] }); n.off = (t, idx) => n.port.postMessage({ ev: [{ t, i: idx }] }); n.stop = t => n.port.postMessage({ stop: t || 0 }); n.patch = vals => n.port.postMessage({ v: vals }); return n;
  };
  DHS.render = o => {   // síncrono, después de ready(); events: [{t, on, n, v, i}] en segundos
    if (!MOD) throw new Error('El sinte nuevo no está listo'); const x = new WebAssembly.Instance(MOD, {}).exports; x.init(o.sr); o.v.forEach((v, i) => x.set(i, v)); const N = o.frames, L = new Float32Array(N), R = new Float32Array(N), q = o.events.slice().sort((a, b) => a.t - b.t || (a.on ? 1 : 0) - (b.on ? 1 : 0)); let p = 0, j = 0;
    while (p < N) { while (j < q.length && Math.round(q[j].t * o.sr) <= p) { const e = q[j++]; if (e.on) x.on(e.n, e.v, e.i); else x.off(e.i); } const nx = Math.min(N, p + 128, j < q.length ? Math.round(q[j].t * o.sr) : N), k = nx - p; x.process(k); const b = x.memory.buffer; L.set(new Float32Array(b, x.bufL(), k), p); R.set(new Float32Array(b, x.bufR(), k), p); p = nx; }
    return [L, R];
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DHS;
})(typeof window !== 'undefined' ? window : globalThis);
