/* DarkHead — instrumentos de muestras: guitarras y bajos libres (sonidos/inst, CC0) y pista «Pads» (trozos de tus audios en 16 pads).
 * DH.inst.index() · DH.inst.load(id, notas) · new DH.Sampler(ctx, salida) · new DH.PadKit(ctx, salida) */
(function (G) {
  'use strict';
  const DH = G.DH, I = DH.inst = { list: [], base: '', err: '' }, bufs = new Map(); let P = null;
  I.index = () => P || (P = (async () => { let last; for (const u of DH.EMBED_URLS) try { const base = new URL(u, location.href).href + 'inst/', r = await fetch(base + 'indice.json'); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); I.list = j.inst; I.base = base; return I.list; } catch (e) { last = e; } P = null; I.err = String(last && last.message || last); throw last; })());
  I.byId = id => I.list.find(q => q.id === id) || null; I.of = u => I.list.filter(q => q.u === u);
  const near = (q, p) => { let b = q.notes[0]; for (const n of q.notes) if (Math.abs(n - p) < Math.abs(b - p)) b = n; return b; };
  let dctx = null; const dec = ab => { dctx = dctx || new (G.OfflineAudioContext || G.webkitOfflineAudioContext)(1, 1, 48000); return dctx.decodeAudioData(ab); };
  // archivos de sonido: tres intentos y, en la web, copia en el dispositivo para no depender de la conexión. Como mucho 6 a la vez
  let act = 0; const wait = [], turn = () => act < 6 ? (act++, Promise.resolve()) : new Promise(r => wait.push(r)), next = () => { const r = wait.shift(); if (r) r(); else act--; };
  DH.fetchKeep = async (url, ok) => {
    const web = /github\.io$/.test(location.hostname) && G.caches; let c = null, last; if (web) try { c = await caches.open('dh-sonidos-1'); const m = await c.match(url); if (m) return m; } catch (e) { c = null; }
    for (let k = 0; k < 3; k++) { try { const r = await fetch(url, k ? { cache: 'reload' } : undefined); if (!r.ok) throw new Error('HTTP ' + r.status); if (c) try { await c.put(url, r.clone()); } catch (e) {} return r; } catch (e) { last = e; if (/HTTP 40[34]/.test(e.message)) break; await new Promise(r => setTimeout(r, 400 * (k + 1) * (k + 1))); } } throw last;
  };
  const grab = async url => { await turn(); try { let e; for (let k = 0; k < 2; k++) try { return await dec(await (await DH.fetchKeep(url)).arrayBuffer()); } catch (x) { e = x; if (G.caches && /github\.io$/.test(location.hostname)) try { await (await caches.open('dh-sonidos-1')).delete(url); } catch (y) {} } throw e; } finally { next(); } };
  const get = (q, n, l) => { const k = q.id + '/' + n + l; let b = bufs.get(k); if (!b) { b = grab(I.base + k + '.ogg').then(x => { bufs.set(k, x); return x; }); bufs.set(k, b); b.catch(() => bufs.delete(k)); } return b; };
  // carga las notas que hacen falta (sin lista: todo el instrumento)
  I.load = async (id, notes, prog) => { await I.index(); const q = I.byId(id); if (!q) throw new Error('No existe el instrumento ' + id); const ns = notes ? [...new Set(notes.map(p => near(q, p)))] : q.notes, L = []; for (const n of ns) for (const l of q.lay) L.push([n, l]); let d = 0, bad = 0, err; await Promise.all(L.map(async ([n, l]) => { try { await get(q, n, l); } catch (e) { bad++; err = e; } d++; if (prog) prog(d / L.length); })); if (bad) { console.warn('[DarkHead] instrumento', id, bad + ' de ' + L.length + ' muestras sin cargar', err); if (bad > L.length / 2) throw err; } return q; };
  I.pending = id => { for (const [k, b] of bufs) if (k.startsWith(id + '/') && b.then) return true; return false; };
  // la muestra ya cargada más cercana: si falta la suya, suena esa en vez de nada
  const have = (q, p, l) => { let b = null, bn = 0, bl = l; for (const n of q.notes) for (const y of q.lay) { const x = bufs.get(q.id + '/' + n + y); if (x && !x.then && (!b || Math.abs(n - p) < Math.abs(bn - p) || (n === bn && y === l))) { b = x; bn = n; bl = y; } } return b ? [b, bn, bl] : null; };
  DH.Sampler = class {   // toca notas con la muestra más cercana; mono: cada nota corta la anterior
    constructor(ctx, out) { this.ctx = ctx; this.f = ctx.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 20000; this.f.Q.value = 0.5; this.g = ctx.createGain(); this.f.connect(this.g); this.g.connect(out); this.v = []; this.maxVoices = 16; this.id = ''; this.miss = 0; }
    set(id, sn, mono) { this.id = id; this.mono = !!mono; sn = sn || {}; this.atk = sn.atk || 1; this.rel = sn.rel || 1; const c = sn.cut || 1; this.f.frequency.value = c >= 1 ? Math.min(20000, 9000 * c * c + 11000 * (c > 1 ? 1 : 1)) : Math.max(300, 9000 * Math.pow(c, 1.8)); I.load(id).catch(e => console.warn('[DarkHead] instrumento', id, e)); }
    noteOn(p, vel, time, dur, mt) {
      const q = I.byId(this.id); if (!q) { this.miss++; return; } let n = near(q, p), l = q.lay.length > 1 && vel < 0.62 ? 'p' : 'f', b = bufs.get(q.id + '/' + n + l); if (!b || b.then) { this.miss++; get(q, n, l).catch(() => {}); const h = have(q, p, l); if (!h || Math.abs(h[1] - p) > 14) return; [b, n, l] = h; }
      const c = this.ctx, t = Math.max(time, c.currentTime), s = c.createBufferSource(), g = c.createGain(), pk = (l === 'p' ? 0.55 + 0.7 * vel : 0.35 + 0.65 * vel), a = 0.0015 * this.atk * (this.atk > 1 ? this.atk * 4 : 1); s.buffer = b; s.playbackRate.value = Math.pow(2, (p - n - (q.c[n + l] || 0) / 100) / 12);
      if (this.mono) for (const x of this.v) if (x.t < t && x.end > t) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.006); x.end = t; try { x.s.stop(t + 0.05); } catch (e) {} }
      const rel = (this.mono ? 0.05 : 0.14) * this.rel, end = t + Math.max(0.03, dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setValueAtTime(pk, Math.max(t + a, end)); g.gain.setTargetAtTime(0, Math.max(t + a, end), rel / 3); if (mt) {   // mano apoyada en el puente: se apagan enseguida los agudos y luego el resto; la nota muerta (x) es casi solo el golpe
        const y = c.createBiquadFilter(), hz = 440 * Math.pow(2, (p - 69) / 12), top = Math.min(9000, Math.max(1400, hz * 14)), low = Math.max(240, hz * (mt > 1 ? 2 : 3.2)); y.type = 'lowpass'; y.Q.value = 0.6; y.frequency.setValueAtTime(top, t); y.frequency.setTargetAtTime(low, t + 0.004, mt > 1 ? 0.012 : 0.03);
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk * (mt > 1 ? 1.1 : 1.35), t + a); g.gain.setTargetAtTime(0, t + a + 0.002, mt > 1 ? 0.022 : 0.085); g.gain.setTargetAtTime(0, Math.max(t + a + 0.003, end), 0.02); s.connect(y); y.connect(g);
      } else s.connect(g); g.connect(this.f); s.start(t); s.stop(end + rel * 2 + 0.05);
      const V = { s, g, t, end, p }; this.v.push(V); s.onended = () => { const i = this.v.indexOf(V); if (i >= 0) this.v.splice(i, 1); try { g.disconnect(); } catch (e) {} }; if (this.v.length > this.maxVoices && !c.startRendering) { const o = this.v[0]; try { o.g.gain.setTargetAtTime(0, t, 0.01); o.s.stop(t + 0.06); } catch (e) {} }
      return V;
    }
    allOff(time) { const t = Math.max(time || 0, this.ctx.currentTime); for (const x of this.v) { try { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.02); x.s.stop(t + 0.15); } catch (e) {} } }
    off(p, time) { const t = Math.max(time || 0, this.ctx.currentTime); for (const x of this.v) if (x.p === p && x.end > t) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.05 * this.rel); x.end = t; try { x.s.stop(t + 0.4); } catch (e) {} } }
  };
  /* ---- Pads: 16 trozos de audio. pad = {a: id de audio, n: nombre, s, e: segundos, v: dB, p: semitonos, pan, g: 1 = suena mientras dura la nota, c: grupo de corte, r: 1 = al revés} ---- */
  const cut = new Map();
  I.padBuffer = (pad, audio) => {   // trozo ya recortado (y al revés), con 3 ms de fundido en los bordes
    const A = audio[pad.a]; if (!A) return null; const k = [pad.a, pad.s, pad.e, pad.r || 0].join('|'); let b = cut.get(k); if (b) return b; const i0 = Math.max(0, Math.round(pad.s * A.sr)), i1 = Math.min(A.ch[0].length, Math.round(pad.e * A.sr)), n = Math.max(32, i1 - i0), f = Math.min(n >> 2, Math.round(A.sr * 0.003));
    b = new AudioBuffer({ numberOfChannels: A.ch.length, length: n, sampleRate: A.sr }); A.ch.forEach((x, c) => { const y = b.getChannelData(c); y.set(x.subarray(i0, i0 + n)); if (pad.r) y.reverse(); for (let i = 0; i < f; i++) { if (i0 > 0 || pad.r) y[i] *= i / f; y[n - 1 - i] *= i / f; } }); if (cut.size > 200) cut.clear(); cut.set(k, b); return b;
  };
  DH.PadKit = class {
    constructor(ctx, out) { this.ctx = ctx; this.out = out; this.pads = []; this.audio = {}; this.v = []; }
    set(pads, audio) { this.pads = pads || []; this.audio = audio; }
    hit(note, vel, time, dur) {
      const i = note - 36, q = this.pads[i]; if (!q) return; const b = I.padBuffer(q, this.audio); if (!b) return; const c = this.ctx, t = Math.max(time, c.currentTime), s = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null, r = Math.pow(2, (q.p || 0) / 12), len = b.duration / r;
      for (const x of this.v) if (x.end > t && x.t < t && (x.i === i || (q.c && x.c === q.c))) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.004); x.end = t; try { x.s.stop(t + 0.03); } catch (e) {} }
      s.buffer = b; s.playbackRate.value = r; const lv = Math.pow(10, (q.v || 0) / 20) * (0.25 + 0.75 * vel); g.gain.setValueAtTime(lv, t); s.connect(g); if (pan) { pan.pan.value = q.pan || 0; g.connect(pan); pan.connect(this.out); } else g.connect(this.out);
      const end = q.g ? Math.min(t + Math.max(0.03, dur || 0.25), t + len) : t + len; s.start(t); if (q.g && end < t + len) { g.gain.setValueAtTime(lv, end); g.gain.setTargetAtTime(0, end, 0.02); s.stop(end + 0.15); }
      const V = { s, g, t, end, i, c: q.c, note }; this.v.push(V); s.onended = () => { const k = this.v.indexOf(V); if (k >= 0) this.v.splice(k, 1); try { (pan || g).disconnect(); } catch (e) {} }; return V;
    }
    off(note, time) { const q = this.pads[note - 36]; if (q && q.g) for (const x of this.v) if (x.note === note) { const t = Math.max(time || 0, this.ctx.currentTime); x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.01); x.end = t; try { x.s.stop(t + 0.08); } catch (e) {} } }
    allOff(time) { const t = Math.max(time || 0, this.ctx.currentTime); for (const x of this.v) { try { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.01); x.s.stop(t + 0.1); } catch (e) {} } }
  };
  /* ---- dónde cortar un audio: en los ataques o en partes iguales. Devuelve los segundos de inicio de cada trozo ---- */
  I.slices = (A, a, b, mode, max) => {   // mode: número de partes iguales o 'golpes'
    if (typeof mode === 'number') return Array.from({ length: mode }, (_, i) => a + (b - a) * i / mode);
    const x = A.ch[0], y = A.ch[1] || x, H = 256, i0 = Math.round(a * A.sr), n = Math.floor((Math.round(b * A.sr) - i0) / H), e = new Float32Array(n), hf = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0, h = 0, p = 0; for (let j = 0; j < H; j++) { const v = (x[i0 + k * H + j] || 0) + (y[i0 + k * H + j] || 0); s += v * v; h += (v - p) * (v - p); p = v; } e[k] = Math.log10(1e-6 + s / H); hf[k] = Math.log10(1e-7 + h / H); }
    const o = new Float32Array(n); for (let k = 3; k < n; k++) o[k] = Math.max(0, e[k] - Math.min(e[k - 1], e[k - 2], e[k - 3])) + 0.8 * Math.max(0, hf[k] - Math.min(hf[k - 1], hf[k - 2], hf[k - 3])); const srt = Float32Array.from(o).sort(), th = Math.max(0.25, srt[Math.floor(n * 0.9)] * 0.8), gap = Math.round(0.06 * A.sr / H), pk = [];
    for (let k = 1; k < n - 1; k++) if (o[k] > th && o[k] >= o[k - 1] && o[k] > o[k + 1]) { const l = pk[pk.length - 1]; if (l && k - l[0] < gap) { if (o[k] > l[1]) { l[0] = k; l[1] = o[k]; } } else pk.push([k, o[k]]); }
    let P2 = pk.slice().sort((p, q) => q[1] - p[1]).slice(0, (max || 16) - 1).map(p => a + Math.max(0, (p[0] - 1) * H / A.sr)).sort((p, q) => p - q).filter(t => t - a > 0.05); return [a].concat(P2);
  };
})(typeof window !== 'undefined' ? window : globalThis);
