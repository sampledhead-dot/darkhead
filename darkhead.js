/* DarkHead (Sampled Head) — app: 4 pistas (batería + 3 con instrumento a elegir: bajo, sinte, teclas o loop, repetibles),
 * escenas y clips, pads, editor, loops (grabar, editar, warp, afinador y detección), generadores, mezclador con efectos y máster,
 * sonidos, proyectos y exportación (MIDI, WAV, pistas para Ableton Live y set de Ableton Move).
 * Versión común de Sampled Head: la cambia scripts/version.py. */
(function () {
  'use strict';
  const VERSION = '27.01.12';
  const $ = id => document.getElementById(id);
  // 4 pistas como el Move: la 1 siempre es la batería; las otras 3, el instrumento que se elija (se pueden repetir)
  const NT = 4, TRS = [0, 1, 2, 3];
  const KINDS = {
    drums: { name: 'Batería', short: 'Bat.', col: '#e0533d' }, bass: { name: 'Bajo', short: 'Bajo', col: '#9b7bff' },
    gtr: { name: 'Guitarra', short: 'Guit.', col: '#7ccf6b' }, pads: { name: 'Pads', short: 'Pads', col: '#e58ac2' },
    synth: { name: 'Sinte', short: 'Sinte', col: '#35c6c6' }, keys: { name: 'Teclas', short: 'Teclas', col: '#e2b93b' }, loop: { name: 'Loop', short: 'Loop', col: '#f0883e' }
  };
  const INST = ['bass', 'gtr', 'synth', 'keys', 'pads', 'loop'], INST0 = ['drums', 'pads'];   // la pista 1: batería o pads
  const HAS_BH = !!(window.BH && BH.PRESETS);
  const bhPresetIdx = name => HAS_BH ? Math.max(0, BH.PRESETS.findIndex(p => p.name === name)) : 0;
  const synthIdx = name => Math.max(0, DH.SYNTH_PRESETS.findIndex(p => p.name === name));
  const LP = DH.loop;
  const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  const LIGHT = MOBILE;
  const AUD = (() => { try { return Object.assign({ lat: 'auto', mst: 'auto', prep: 'auto' }, JSON.parse(localStorage.getItem('dh_audio') || '{}')); } catch (e) { return { lat: 'auto', mst: 'auto', prep: 'auto' }; } })();
  const saveAud = () => { try { localStorage.setItem('dh_audio', JSON.stringify(AUD)); } catch (e) {} };

  /* ============ informe de error ============ */
  const step = t => { try { if (window.SH && SH.report) SH.report.step(t); } catch (e) {} };
  function reportDl(where, err) { if (window.SH && SH.report) SH.report.download(where, err); else alert('Informe no disponible: ' + (err && err.message || where || '')); }
  function reportError(where, e) { console.error('[DarkHead]', where, e); toast('Error en ' + where + ': ' + (e && e.message || e) + ' — se descarga el informe'); reportDl(where, e); }
  if (window.SH && SH.report) SH.report.install({ me: 'darkhead', version: VERSION, auto: true, options: () => ({ estilo: S.style, bpm: S.bpm, tonalidad: S.root, escala: S.scale, pistas: S.tracks.map(t => t.inst).join(','), bateria: S.drums.src, calidad: S.drums.quality, paquete: drums && drums.bd ? (drums.bd.embedded ? 'incluido' : Object.keys(drums.bd.zips).length + ' zips') : 'no', grooves: DH.grooves.list.length, escenas: S.scenes.length, loops: S.loops.length, audio: actx ? actx.sampleRate + ' Hz, ' + actx.state + ', latencia ' + Math.round(((actx.baseLatency || 0) + (actx.outputLatency || 0)) * 1000) + ' ms' : 'sin crear', movil: MOBILE, ajustesAudio: AUD, master: S.master.preset + (mixer ? ' · ' + mixer.liveMode + (mixer.node ? '' : ' (sin worklet: ' + (mixer.err || '?') + ')') : ''), notasPerdidas: T.lost, cortes: actx ? CUT.n + ' sonando (' + Math.round(CUT.ms) + ' ms en total)' + (CUT.ok ? '' : ' · estimados') + ' · ' + cfgName(audCfg()) + ' · bloque real ' + (actx.renderQuantumSize || 128) + ' · nivel ' + (AUD.lvl || 0) + (fzOn() ? ' · preparados ' + FZ.map.size : '') : 'sin crear', bassHead: HAS_BH, bajoReal: HAS_BH && BH.hasBajos() ? 'cargado' : 'no' + (HAS_BH && BH.bajosError ? ' (' + BH.bajosError + ')' : ''), rack: actx ? !!actx._dhRackOk : 'sin crear', niveles: soundInfo(), arreglos: healLog.slice(-12), voz: hasVoz() ? S.voces.length + ' tomas' + (VZ.err ? ': ' + VZ.err : '') : 'no', sonidos: TRS.map(t => sndName(t)).join(' / '), tempos: S.scenes.map(x => x.bpm || 0).join(',') }) });
  else { window.addEventListener('error', e => console.error(e.message)); }

  /* ============ estado ============ */
  const fx0 = o => { const f = Object.assign({}, DH.FX0, o || {}); if (f.rk) { f.rack = DH.rackFrom(f.rk); f.rackName = f.rk; f.rackPos = 'post'; } delete f.rk; f.rack = f.rack ? f.rack.filter(e => e && DH.RK.DEFS[e.t]).map(e => ({ id: e.id || DH.rackItem(e.t).id, t: e.t, on: e.on === 0 ? 0 : 1, p: Object.assign(DH.RK.def(e.t), e.p) })) : null; if (f.mvs) f.mvs = [].concat(f.mvs).slice(0, 2).map(e => e && DH.RK.mv.includes(e.t) ? { id: e.id || DH.MVFX.item(e.t).id, t: e.t, on: e.on === 0 ? 0 : 1, name: e.name || '', p: Object.assign(DH.RK.def(e.t), e.p) } : null); return f; };
  const ck = t => 't' + t;                                   // clave del clip de la pista t en una escena
  const kindOf = t => (S.tracks[t] || {}).inst || 'synth';
  const isLoopT = t => kindOf(t) === 'loop';
  const isDr = t => kindOf(t) === 'drums', isPads = t => kindOf(t) === 'pads', melodic = t => !isDr(t) && !isPads(t) && !isLoopT(t);
  const loopTracks = () => TRS.filter(isLoopT);
  function TRK(t) {   // nombre y color de la pista (con número si el instrumento se repite)
    const k = kindOf(t), K = KINDS[k], same = S.tracks.filter(x => x.inst === k).length, n = same > 1 ? S.tracks.slice(0, t + 1).filter(x => x.inst === k).length : 0;
    return { id: k, kind: k, name: K.name + (n ? ' ' + n : ''), short: K.short + (n ? ' ' + n : ''), col: K.col };
  }
  const styleOf = () => DH.STYLES.find(s => s.id === S.style) || DH.STYLES[0];
  function sndDefault(kind, st) {
    st = st || DH.STYLES[0];
    if (kind === 'bass') return Object.assign({ preset: bhPresetIdx(st.bassPreset), vals: null, cut: 1, atk: 1, rel: 1 }, st.bassLib ? { lib: st.bassLib } : {});
    if (kind === 'gtr') return { lib: 'inst:' + (DH.STYLE_GTR[st.id] || 'gretsch'), cut: 1, atk: 1, rel: 1 };
    if (kind === 'pads') return { pads: [] };
    if (kind === 'synth') return { preset: synthIdx(st.synth ? st.synth[1] : 'Lead Transcendent'), cut: 1, atk: 1, rel: 1 };
    if (kind === 'keys') return { preset: synthIdx(st.keys ? st.keys[1] : 'Cuerdas Omni'), cut: 1, atk: 1, rel: 1 };
    return {};
  }
  // sonidos de fuera de BassHead y del sinte de siempre: «dhs:…» (sinte nuevo) e «inst:…» (guitarras y bajos libres)
  const libOf = tr => { const m = /^(dhs|inst):(.+)$/.exec((tr && tr.snd || {}).lib || (tr && tr.inst === 'gtr' ? 'inst:gretsch' : '')); return m && (m[1] === 'inst' || window.DHS) ? { k: m[1], id: m[2] } : null; };
  const dhsPre = tr => { const L = libOf(tr); return L && L.k === 'dhs' ? DHS.byId(L.id) : null; };
  const libGain = (ctx, L, to) => { const g = ctx.createGain(); g.gain.value = Math.pow(10, ((DH.LIBGAIN || {})[L.k + ':' + L.id] || 0) / 20); g.connect(to); return g; };
  const isMonoT = t => { const tr = S.tracks[t], L = libOf(tr); if (L) return L.k === 'dhs' ? !!((dhsPre(tr) || { v: [] }).v[DHS.P.mono]) : kindOf(t) === 'bass'; return kindOf(t) === 'bass' || !!(DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}).mono; };
  const relOf = t => { const tr = S.tracks[t], L = libOf(tr), k = (tr.snd || {}).rel || 1; if (L) return L.k === 'dhs' ? Math.min(3, ((dhsPre(tr) || { v: [] }).v[DHS.P.ar] || 0.2) * k) : (kindOf(t) === 'bass' ? 0.05 : 0.14) * k; if (kindOf(t) === 'bass') return 0.08; const SP = DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}; return Math.min(3, (SP.ae ? SP.ae[3] : 0.5) * k); };
  const sndName = t => { const tr = S.tracks[t], L = libOf(tr); if (isPads(t)) return (tr.snd.pads || []).filter(Boolean).length + ' pads'; if (tr.inst === 'loop') return 'Loop'; if (tr.inst === 'drums') return 'Batería'; if (L) return L.k === 'dhs' ? (dhsPre(tr) || {}).n || '' : (DH.inst.byId(L.id) || { n: L.id }).n; return kindOf(t) === 'bass' ? (HAS_BH ? (BH.PRESETS[tr.snd.preset || 0] || {}).name : '') : (DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}).name || ''; };
  const presetFor = (kind, name) => (DH.FXPRESETS[kind] || {})[name] || null;
  // compensación de volumen de cada sonido de sinte y bajo (medida con las mismas notas): se suma al aplicar una mezcla
  const trimOf = tr => { const lb = libOf(tr); if (lb) return ((DH.LIBTRIM || {})[lb.k + ':' + tr.inst] || 0) + ((DH.LIBTRIM || {})[lb.k + ':' + lb.id] || 0); const T0 = DH.TRIM && DH.TRIM[tr.inst === 'keys' ? 'synth' : tr.inst], n = tr.inst === 'bass' ? (HAS_BH ? (BH.PRESETS[(tr.snd || {}).preset || 0] || {}).name : '') : (DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}).name; return (T0 && T0[n]) || 0; };
  const pieceSends = (st, fx) => { if (!st.drums || !fx) return; const m = fx.piece || {}; delete fx.piece; DH.PIECES.forEach((p, i) => { const q = st.drums.piece[i]; if (q) { q.rev = (m[p.id] || {}).rev || 0; q.dly = (m[p.id] || {}).dly || 0; } }); };
  function applyMixPreset(st, name) {
    const m = DH.MIXPRESETS[name]; if (!m) return false; st.mix = name;
    st.tracks.forEach((tr, i) => { const rep = st.tracks.slice(0, i).filter(x => x.inst === tr.inst).length, e0 = m.tracks[DH.MIX_KIND[tr.inst]]; if (!e0) return; const e = rep && tr.inst === 'gtr' && m.gtr2 ? Object.assign({}, e0, { fx: m.gtr2, vol: e0.vol + (m.g2v || 0) }) : e0;   // la segunda guitarra puede llevar otro sonido
     
      tr.vol = Math.round(Math.max(-36, Math.min(6, e.vol - rep * 1.5 + trimOf(tr) + ((DH.FXTRIM[tr.inst === 'keys' ? 'synth' : tr.inst] || {})[e.fx] || 0))) * 2) / 2; tr.pan = rep ? (e.pan || 0.3) * (rep % 2 ? -1 : 1) : e.pan; tr.fx = fx0(Object.assign({}, presetFor(tr.inst, e.fx) || {}, { preset: e.fx })); if (tr.inst === 'drums') pieceSends(st, tr.fx); });
    st.sends = Object.assign({}, m.send); st.master.preset = m.master; return true;
  }
  function newTrack(kind, st) { return { inst: kind, vol: -6, pan: 0, mute: false, solo: false, fx: fx0(), snd: sndDefault(kind, st) }; }
  function newState() {
    const st = DH.STYLES[0];
    const s = {
      v: 4, name: 'Sin título', bpm: st.bpm, style: st.id, root: 9, scale: st.scale, prog: null, seed: 1, dens: 0.5, useGrooves: true, sounds: true, useLoopChords: false, loopKey: null,
      scenes: DH.SECTIONS.map(n => ({ name: n, reps: n === 'Intro' || n === 'Final' ? 1 : 2, clips: {} })).concat([{ name: 'Escena 8', reps: 1, clips: {} }]),
      tracks: ['drums', 'bass', 'synth', 'keys'].map(k => newTrack(k, st)),
      sends: { div: 0.75, fb: 0.35, tone: 3000, rev: 'sala', size: 1 },
      master: { preset: 'Post-punk · Clásico años 80', vol: 0, push: 0, ceil: -1 }, mix: '',
      drums: { src: 'bd', kit: {}, room: 0.35, quality: 'normal', piece: DH.PIECES.map(() => ({ vol: 0, pitch: 0, pan: 0, mute: false, rev: 0, dly: 0, lag: 0, lay: 0, layT: 0 })) }, feel: 'maquina',
      loopIn: { dev: '', bars: 2, lat: 0, count: true }, loops: []
    };
    applyMixPreset(s, DH.STYLE_MIX[st.id]); return s;
  }
  let S = newState(), AUDIO = {};
  let sel = { s: 1, t: 0 };
  const loopById = id => S.loops.find(l => l.id === id) || null;
  const clipOf = (s, t) => (S.scenes[s] && S.scenes[s].clips[ck(t)]) || null;
  const clipBeats = c => { if (c && c.loop) { const l = loopById(c.loop); return (l ? l.bars : 2) * 4; } return c && c.steps ? c.steps / 4 : (c && c.bars ? c.bars : 4) * 4; };   // steps: clip de 3, 5, 7… semicorcheas
  // vueltas de la escena en las que suena un clip: «quitar una pista por compases» sin duplicar la escena
  const LAPS = { '': 'Todas', p2: 'Desde la 2.ª', mit: 'Segunda mitad', par: 'Pares', imp: 'Impares', ult: 'Solo la última', nou: 'Todas menos la última', pri: 'Solo la 1.ª' };
  const lapOn = (c, s, rel) => { const m = c && c.laps; if (!m) return true; const n = S.scenes[s].reps || 1, k = Math.floor(rel / sceneBeats(s) + 1e-6) % n; return m === 'p2' ? k > 0 || n === 1 : m === 'mit' ? k >= n / 2 : m === 'par' ? k % 2 === 1 : m === 'imp' ? k % 2 === 0 : m === 'ult' ? k === n - 1 : m === 'nou' ? k < n - 1 || n === 1 : m === 'pri' ? k === 0 : true; };
  const condOn = (n, k) => !n.c || k % n.c[1] === n.c[0] - 1, hasCond = c => !!c && (c.notes || []).some(n => n.c);   // la nota suena en la vuelta A de cada B del clip
  // para exportar: el clip con sus vueltas escritas una detrás de otra, y así las notas con condición quedan donde tocan (hasta 16 compases)
  const flat = c => { if (!hasCond(c) || c.laps) return c; const g = (a, b) => b ? g(b, a % b) : a; let m = 1; for (const n of c.notes) if (n.c) m = m * n.c[1] / g(m, n.c[1]); const L = clipBeats(c); while (m > 1 && m * L > 64) m = m > 4 ? 4 : m / 2 | 0; const o = Object.assign({}, c, { notes: [] }); for (let k = 0; k < m; k++) for (const n of c.notes) if (n.t < L && condOn(n, k)) { const x = Object.assign({}, n, { t: n.t + k * L }); delete x.c; o.notes.push(x); } if (c.steps) o.steps = c.steps * m; else o.bars = c.bars * m; return o; };
  // para exportar: además, el clip se repite hasta lo que dura su movimiento
  const flatM = c => { const x = flat(c); return DH.mov && x && x.mv ? DH.mov.unroll(x, clipBeats(x)) : x; };
  const lapSpans = (c, p) => { if (!c || !c.laps) return undefined; const B = sceneBeats(p.s), o = []; for (let b = 0; b < p.len - 0.01; b += B) { if (!lapOn(c, p.s, b)) continue; const l = o[o.length - 1]; if (l && Math.abs(l[0] + l[1] - b) < 0.01) l[1] += B; else o.push([b, B]); } return o; };
  const offOf = (t, n, abs) => S.feel && S.feel !== 'maquina' && !isLoopT(t) ? DH.feelOff(S.feel, isDr(t), isPads(t) ? { t: n.t, p: 0 } : n, abs, styleOf().back) : 0;
  const sceneBeats = s => { let m = 0; for (const t of TRS) { const c = clipOf(s, t); if (c) m = Math.max(m, clipBeats(c)); } return m ? Math.max(4, Math.ceil(m / 4 - 1e-6) * 4) : 16; };

  /* ============ IndexedDB (sin versión fija: se crean los almacenes que falten) ============ */
  const STORES = ['projects', 'packs', 'clips'];
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('darkhead');
      r.onupgradeneeded = () => STORES.forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); });
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const db = r.result, need = STORES.filter(s => !db.objectStoreNames.contains(s)); if (!need.length) return res(db);
        const v = db.version + 1; db.close(); const r2 = indexedDB.open('darkhead', v);
        r2.onupgradeneeded = () => need.forEach(s => r2.result.createObjectStore(s)); r2.onsuccess = () => res(r2.result); r2.onerror = () => rej(r2.error);
      };
    });
  }
  async function dbOp(store, mode, fn) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(store, mode), st = tx.objectStore(store); const q = fn(st); tx.oncomplete = () => { db.close(); res(q && q.result); }; tx.onerror = () => { db.close(); rej(tx.error); }; tx.onabort = () => { db.close(); rej(tx.error || new Error('IndexedDB cancelado')); }; }); }
  const dbGet = (s, k) => dbOp(s, 'readonly', st => st.get(k)), dbPut = (s, k, v) => dbOp(s, 'readwrite', st => st.put(v, k)), dbDel = (s, k) => dbOp(s, 'readwrite', st => st.delete(k)), dbKeys = s => dbOp(s, 'readonly', st => st.getAllKeys());

  /* ============ audio: un motor por pista ============ */
  let actx = null, mixer = null, drums = null, starting = null; const ENG = [];
  // sonidos ya abiertos: se quedan en memoria aunque se abra otra canción, se cambie de instrumento o se reinicie el audio
  const DRC = new Map(), DRL = new Map(), DRB = new Map();
  /* cómo se pide el audio (26.12.91). h: latencia; q: muestras por bloque (Chrome 152 o posterior; los demás siguen con 128); prep: clips preparados.
   * En el móvil del usuario, con 128 por bloque, 83 cortes en 32 s: el procesador no llegaba. Con bloques de 1024 el mismo sonido cuesta un tercio menos. */
  function audCfg() {
    if (AUD.lat === 'low') return { h: 'interactive', q: 0 }; if (AUD.lat === 'stable') return { h: 'playback', q: MOBILE ? 1024 : 0 };
    if (AUD.cfg) return AUD.cfg; return MOBILE ? { h: 0, q: 1024 } : { h: 'interactive', q: 0 };   // 27.01.12: una latencia en segundos saca el audio del camino rápido de Android (149 ms); se pide la mínima y el margen lo da el bloque
  }
  const cfgName = c => (c.h === 0 ? 'mínima' : typeof c.h === 'number' ? Math.round(c.h * 1000) + ' ms' : c.h === 'playback' ? 'estable' : 'baja') + ' · bloques de ' + (c.q || 128) + (c.prep ? ' · clips preparados' : '');
  function newCtx(c) { const AC = window.AudioContext || window.webkitAudioContext, o = { latencyHint: c.h }; if (c.q) o.renderSizeHint = c.q; try { return new AC(o); } catch (e) { return new AC({ latencyHint: MOBILE ? 'playback' : 'interactive' }); } }
  /* 27.01.12: en la app de Android la canción sale por el sonido nativo (SHNat.bridge, sh-core/sh-pads.js), que no se corta como el del navegador. Todo lo que suena pasa por un solo nodo (actx._out).
   * El puente se abre al darle a play y se cierra al parar: con la música parada, los pads van con el retraso de siempre. No se usa al grabar ni con reloj externo o Link */
  const BRG = { api: null, tm: 0, told: false, get want() { return AUD.nat !== 'pads'; } };
  const brOn = () => !!(BRG.api && BRG.api.on && window.SHNat && SHNat.bridged);
  const heardT = () => brOn() ? BRG.api.heard() : actx.currentTime;   // lo que se está oyendo: para el cursor y para colocar lo que se toca encima
  const outLat = () => brOn() ? Math.max(0, actx.currentTime - BRG.api.heard()) : (actx.outputLatency || 0) + (actx.baseLatency || 0);
  function brOpen() { if (!window.SHNat || !SHNat.native) return; SHNat.setup({ ctx: actx, id: 'darkhead', keep: true }); }
  function brOff() { clearTimeout(BRG.tm); const a = BRG.api; BRG.api = null; if (a && a.on) try { a.stop(); } catch (e) { console.warn('[DarkHead] puente', e); } }
  async function brUp() {
    clearTimeout(BRG.tm); if (!window.SHNat || !SHNat.on || !BRG.want || SY.set.mode || CUT.test || VR || recLoop) return brOff(); if (BRG.api && BRG.api.on) return; const c = actx, out = c._out;
    try { BRG.api = await SHNat.bridge(out, { ms: 120, mute: on => { try { out.disconnect(c.destination); } catch (e) {} if (!on) out.connect(c.destination); } }); } catch (e) { BRG.api = null; console.warn('[DarkHead] puente', e); } if (!BRG.api) return;
    const t0 = performance.now(); while (BRG.api && BRG.api.on && !SHNat.bridged && performance.now() - t0 < 900) await new Promise(r => setTimeout(r, 20)); if (!brOn()) { step('puente nativo: no llega a sonar, sigo con el audio web'); brOff(); }
  }
  /* cortes de audio: los cuenta el navegador (playbackStats, Chrome 146 o posterior); si no puede, se nota porque el reloj del audio se atrasa */
  const CUT = { n: 0, ms: 0, last: 0, t: [], c0: 0, p0: 0, step: 0, at: 0, ok: false };
  function cutsNow() { if (brOn()) { const i = BRG.api.info(); CUT.ok = true; return { n: (i.under || 0) + (i.drops || 0), ms: (i.under || 0) * 20, br: 1 }; } const p = actx && (actx.playbackStats || null); if (p && p.underrunEvents != null) { CUT.ok = true; return { n: p.underrunEvents, ms: p.underrunDuration * 1000 }; } return null; }
  function cutWatch() {
    if (!actx || actx.state !== 'running' || CUT.test) { CUT.p0 = 0; return; } const now = performance.now(), c = cutsNow(); let d = 0;
    if (c && !!c.br !== !!CUT.br) { CUT.br = !!c.br; CUT.last = c.n; return; }
    if (c) { d = c.n - CUT.last; CUT.last = c.n; CUT.ms = c.ms; } else { const a = actx.currentTime * 1000; if (CUT.p0 && now - CUT.p0 < 1500) { const lag = (now - CUT.p0) - (a - CUT.c0); if (lag > 60 && lag < 1000) { d = 1; CUT.ms += lag; } } CUT.p0 = now; CUT.c0 = a; }
    if (!T.playing) { CUT.at = now; CUT.t.length = 0; return; } if (now - CUT.at < 1500 || d <= 0) return; CUT.n += d; CUT.t.push(now); while (CUT.t.length && now - CUT.t[0] > 6000) CUT.t.shift(); if (curView === 'sonidos') audInfo();
    if (CUT.t.length < 3 || now - (CUT.last2 || 0) < 9000) return; CUT.last2 = now; CUT.t.length = 0; ease();
  }
  // el aparato no llega: se le quita trabajo por pasos (y se recuerda para la próxima vez)
  function ease() {
    if (AUD.prep === 'auto' && !FZ.auto) { FZ.auto = true; AUD.easy = 1; saveAud(); step('cortes de audio (' + CUT.n + '): clips preparados'); toast('El móvil no llega a tiempo: preparo los clips para que no se corte'); fzTouched(); return; }
    if (AUD.lvl !== 2 && LIGHT) { AUD.lvl = 2; saveAud(); step('cortes de audio (' + CUT.n + '): menos voces y reverb más corta'); easeMix(); toast('Aligero la mezcla mientras suena. Al exportar va completa'); return; }
    if (!CUT.told) { CUT.told = true; step('cortes de audio (' + CUT.n + '): ya no queda nada que aligerar'); toast('Sigue habiendo cortes. En «Sonidos › Audio del dispositivo», prueba «Buscar el mejor ajuste»'); }
  }
  function easeMix() { if (!mixer) return; const lo = AUD.lvl === 2; mixer.maxRev = lo ? 0.9 : 0; if (drums) drums.maxVoices = LIGHT ? (lo ? 14 : 24) : 48; for (const e of ENG) { if (e && e.synth) e.synth.maxVoices = LIGHT ? (lo ? 5 : 8) : 16; if (e && e.smp) e.smp.maxVoices = LIGHT ? (lo ? 9 : 14) : 28; } applyMix(); }
  // en segundo plano el sonido nativo se para: la canción sigue por el audio web, como siempre
  document.addEventListener('visibilitychange', () => { if (document.hidden && BRG.api) brOff(); });
  setInterval(() => { try { cutWatch(); } catch (e) { console.warn('[DarkHead] cortes', e); } }, 500);
  // cierra el audio y lo abre otra vez con otros ajustes, sin salir de la app
  async function resetAudio() {
    if (starting) await starting.catch(() => {}); if (!actx) return; stopAll(); brOff(); window.__shTap = null; const c = actx, dc = drums && drums.cache; await new Promise(r => setTimeout(r, 120)); for (const t of TRS) killEngine(t); if (hasVoz()) vozOff(); FZ.map.clear(); FZ.bytes = 0; FZ.ver++; actx = null; mixer = null; drums = null; recM = null; CUT.last = 0; CUT.p0 = 0;
    try { await c.close(); } catch (e) {} await ensureAudio(); if (dc && drums) drums.cache = dc; easeMix(); if (curView === 'mezcla') renderMixer();
  }
  /* prueba: toca la escena elegida con varios ajustes y se queda con el de menos latencia que no se corta */
  async function audTest() {
    const s = TRS.some(t => clipOf(sel.s, t)) ? sel.s : S.scenes.findIndex((_, i) => TRS.some(t => clipOf(i, t))); if (s < 0) return toast('Primero genera o abre una canción'); await ensureAudio(); if (!cutsNow()) return toast('Este navegador no cuenta los cortes: hace falta Chrome 146 o posterior');
    const L = MOBILE ? [{ h: 0.04, q: 512 }, { h: 0.12, q: 1024 }, { h: 'playback', q: 1024 }, { h: 0.04, q: 512, prep: 1 }, { h: 0.12, q: 1024, prep: 1 }, { h: 'playback', q: 0 }] : [{ h: 'interactive', q: 0 }, { h: 0.04, q: 512 }, { h: 0.12, q: 1024 }], was = Object.assign({}, AUD), R = []; let stop = false;
    dialog('<h2>Prueba de audio</h2><p class="note" style="margin:0">Vas a oír la misma escena ' + L.length + ' veces, unos 7 segundos cada una. No toques nada más mientras tanto.</p><div id="atL" class="note" style="margin:0;color:var(--ink);line-height:1.6"></div><button id="atNo">Parar</button>'); $('atNo').onclick = () => { stop = true; }; const show = x => { const e = $('atL'); if (e) e.innerHTML = R.map(q => (q.n ? '✕ ' : '✓ ') + esc(cfgName(q.c)) + ': <b>' + (q.n ? q.n + ' cortes (' + Math.round(q.ms) + ' ms)' : 'sin cortes') + '</b> · tarda ' + q.lat + ' ms').join('<br>') + (x ? '<br>' + esc(x) : ''); };
    CUT.test = true; try {
      for (let i = 0; i < L.length && !stop; i++) {
        const c = L[i]; show('Probando ' + (i + 1) + ' de ' + L.length + ': ' + cfgName(c) + '…'); AUD.lat = 'auto'; AUD.cfg = c; AUD.prep = c.prep ? 'on' : 'off'; AUD.lvl = 0; FZ.auto = false; await resetAudio(); if (c.prep) await fzPrep([s], true); await launchScene(s); await new Promise(r => setTimeout(r, 1800)); const a = cutsNow(), t0 = performance.now(); while (performance.now() - t0 < 6000 && !stop && T.playing) await new Promise(r => setTimeout(r, 100)); const b = cutsNow(), o = { c, n: b.n - a.n, ms: b.ms - a.ms, lat: Math.round(((actx.baseLatency || 0) + (actx.outputLatency || 0)) * 1000), q: actx.renderQuantumSize || 128 }; stopAll(); if (stop && performance.now() - t0 < 5000) break; R.push(o); step('prueba de audio: ' + cfgName(c) + ' → ' + o.n + ' cortes, ' + Math.round(o.ms) + ' ms · latencia ' + o.lat + ' ms · bloque real ' + o.q); show();
      } } catch (e) { reportError('prueba de audio', e); } CUT.test = false; Object.assign(AUD, was); if (!('cfg' in was)) delete AUD.cfg; if (!('lvl' in was)) delete AUD.lvl;
    if (!stop && R.length) { const ok = R.filter(q => q.n <= 1).sort((a, b) => (a.c.prep || 0) - (b.c.prep || 0) || a.lat - b.lat), w = ok[0] || R.slice().sort((a, b) => a.ms - b.ms)[0]; AUD.lat = 'auto'; AUD.cfg = { h: w.c.h, q: w.c.q, prep: w.c.prep || 0 }; AUD.prep = 'auto'; AUD.easy = w.c.prep ? 1 : 0; AUD.lvl = ok.length ? 0 : 2; FZ.auto = !!w.c.prep; saveAud(); step('prueba de audio: se queda ' + cfgName(w.c)); show((ok.length ? 'Me quedo con: ' : 'Ninguno va limpio del todo. Me quedo con el que menos se corta y aligero la mezcla: ') + cfgName(w.c)); } else show('Parada: sigue como estaba.');
    await resetAudio(); if ($('atNo')) { $('atNo').textContent = 'Cerrar'; $('atNo').onclick = closeDlg; } if (curView === 'sonidos') fillSounds();
  }
  function syncDrums(d) {
    d.src = S.drums.src; d.room = S.drums.room; d.quality = S.drums.quality; Object.assign(d.kit, S.drums.kit);
    d.piece = S.drums.piece.map(p => Object.assign({}, p)); d.applyMix(); if (d.bd) d.bd.selc = {};
  }
  function bassVals(t) { if (!HAS_BH) return null; const sn = S.tracks[t].snd; if (!sn.vals) { sn.vals = BH.applyPreset(BH.defaults(0), sn.preset || 0); sn.vals[BH.P.mode] = 1; } return sn.vals; }
  // los bajos reales (modelos 4 a 12) necesitan basshead-bajos.js: si no ha cargado, suena el sintetizado más parecido en vez de nada
  const realBass = v => !!v && v[0] >= 4; let bassNo = false;
  const bassSafe = v => { if (!realBass(v) || !HAS_BH || BH.hasBajos()) return v; bassNo = true; const x = v.slice(); x[0] = 0; return x; };
  // notas muertas (x) y palm mute (PM) escritas en la tablatura: con un bajo real, el palm mute suena con la púa corta (o el «Sub apagado») y la nota muerta con las muestras apagadas, cada uno en su banco del mismo motor
  const muteOf = n => n && n.tb && /[xm]/.test(n.tb[2] || '') ? (n.tb[2].includes('x') ? 2 : 1) : 0;
  const bassMutes = v => { const x = bassSafe(v); if (!realBass(x)) return null; const m = x.slice(), d = x.slice(); m[0] = x[0] === 10 || x[0] === 11 ? 11 : x[0] === 9 ? 9 : 6; m[BH.P.decay] = x[BH.P.decay] * (x[0] === m[0] ? 0.1 : 0.4); d[0] = 9; return [m, d]; };
  function applySnd(t) {
    const e = ENG[t], sn = S.tracks[t].snd; if (!e) return;
    const L = libOf(S.tracks[t]); if (e.lg && L) e.lg.gain.value = Math.pow(10, (DH.LIBGAIN[L.k + ':' + L.id] || 0) / 20); if (e.dhs && L) e.dhs.patch(DHS.vals(L.id, sn)); if (e.smp && L) e.smp.set(L.id, sn, isMonoT(t)); if (e.kit) e.kit.set(sn.pads, AUDIO);
    if (e.synth) { e.synth.setPreset(sn.preset || 0); Object.assign(e.synth, { cut: sn.cut || 1, atk: sn.atk || 1, rel: sn.rel || 1 }); }
    if (e.bass) { e.bass.bank(0, bassSafe(bassVals(t))); const m = bassMutes(bassVals(t)); e.mt = !!m; if (m) m.forEach((q, i) => e.bass.bank(1 + i, q)); }
  }
  /* vigilante: si una pista tiene notas y no sale nada, se arregla sola (rehacer el motor o el rack y, si no hay manera, tocar sin él) y queda apuntado en el informe */
  const HEAL = TRS.map(() => ({ n: 0, t0: 0, last: 0, i: 0, o: 0, eng: 0, rack: 0, noBass: false, noRack: false, i1: 0, o1: 0 })), healLog = [];
  function heal(t, what, why) {
    const h = HEAL[t], st = mixer && mixer.strips[t]; if (!h || !st || h.busy) return; const nm = TRK(t).name; h.busy = true; setTimeout(() => { h.busy = false; }, 1500); h.n = 0;
    const say = (m, show) => { healLog.push(nm + ': ' + m + ' · ' + why); step('sonido: ' + nm + ': ' + m + ' · ' + why); console.warn('[DarkHead] sonido', nm, m, why); if (show) toast(show); };
    if (what === 'rack') { h.rack++; const off = h.rack > 1; st.resetRack(off); h.noRack = off; applyMix(); say(off ? 'rack quitado' : 'rack rehecho', off ? nm + ': los efectos del rack fallan en este aparato; suena sin ellos' : ''); }
    else if (kindOf(t) === 'bass' || libOf(S.tracks[t])) { h.eng++; h.noBass = h.eng > 1; say(h.noBass ? 'motor de reserva' : 'motor rehecho', h.noBass ? nm + ': ese sonido no funciona en este aparato o no se ha podido cargar; suena un sinte de reserva' : ''); buildEngine(t).then(applyMix).catch(e => console.warn('[DarkHead] motor', e)); }
    else say('sin sonido', '');
  }
  function watchSound() {   // cada cuarto de segundo mientras suena
    if (!T.playing || !mixer) return; const now = actx.currentTime, solo = S.tracks.some(x => x.solo) || (S.voz && S.voz.solo);
    for (const t of TRS) {
      const h = HEAL[t], st = mixer.strips[t], tr = S.tracks[t]; if (!st || h.n < 1) continue; const [i, o] = st.probe(); h.i = Math.max(h.i, i); h.o = Math.max(h.o, o); h.i1 = Math.max(h.i1, i); h.o1 = Math.max(h.o1, o);
      if (h.n < 6 || now - h.t0 < 2.5) continue; const heard = !tr.mute && (!solo || tr.solo) && tr.vol > -36;
      const L = libOf(tr), busy = (L && L.k === 'inst' && (DH.inst.pending(L.id) || !DH.inst.byId(L.id))) || actx.state !== 'running' || !HEAL.some((q, k) => k !== t && (q.i > 1e-4 || q.n === 0 && q.ok)); if (h.i > 1e-4) h.ok = 1;
      if (h.i < 1e-5 && busy) { h.n = 0; continue; }
      if (h.i < 1e-5 && (kindOf(t) === 'bass' || L)) heal(t, 'motor', 'llegan notas y no sale nada'); else if (h.i > 3e-3 && h.o < 1e-6 && heard && DH.rackOn(tr.fx) && !h.noRack) heal(t, 'rack', 'entra sonido y no sale');
      h.n = 0; h.i = h.o = 0;
    }
  }
  /* pantalla encendida mientras suena (y 45 s más): en Android lo hace el programa; en la web y en el ordenador, el propio navegador, que la suelta al cambiar de pestaña y hay que volver a pedirla */
  const AWK = { on: false, l: null, t: 0, bad: '' };
  async function awake() {
    const p = AUD.awake || 'play', now = Date.now(); if (T.playing || (RF0 && RF0.state.playing)) AWK.t = now; const want = p === 'on' || (p === 'play' && AWK.t && now - AWK.t < 45000), X = window.SHExtra;
    if (X && X.keepScreen) { if (want !== AWK.on) { AWK.on = want; X.keepScreen(!!want); } return; }
    if (!navigator.wakeLock || AWK.busy) return; if (want && !AWK.l && !document.hidden) { AWK.busy = true; try { const l = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { if (AWK.l === l) AWK.l = null; }); AWK.l = l; AWK.on = true; AWK.bad = ''; } catch (e) { AWK.bad = String(e && e.message || e); } AWK.busy = false; } else if (!want && AWK.l) { const l = AWK.l; AWK.l = null; AWK.on = false; l.release().catch(() => {}); }
  }
  setInterval(() => { awake().catch(() => {}); }, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake().catch(() => {}); });
  setInterval(() => { try { watchSound(); } catch (e) { console.warn('[DarkHead] vigilante', e); } }, 250);
  const soundInfo = () => TRS.map(t => (t + 1) + ' ' + kindOf(t) + ': entra ' + HEAL[t].i1.toFixed(4) + ', sale ' + HEAL[t].o1.toFixed(4) + (DH.rackOn(S.tracks[t].fx) ? ' (rack: ' + S.tracks[t].fx.rack.filter(e => e.on).map(e => e.t).join('+') + ')' : '')).join(' · ');
  function killEngine(t) { const e = ENG[t]; if (!e) return; try { if (e.bass) { e.bass.stop(0); e.bass.disconnect(); } if (e.dhs) { e.dhs.stop(0); e.dhs.disconnect(); } if (e.smp) e.smp.allOff(); if (e.kit) e.kit.allOff(); if (e.synth) e.synth.allOff(); if (e.fb) e.fb.allOff(); } catch (x) {} if (e.drums) drums = null; ENG[t] = null; }
  // muestras de bajo real de BassHead (5 MB, dentro de la app): tres intentos y, si no llegan, se sigue probando y el bajo cambia solo cuando están
  let bajosTry = 0, bajosTm = 0;
  async function loadBajos() {
    if (!HAS_BH || BH.hasBajos()) return true;
    if (!BH.BAJOS_B64 && DH.fetchKeep) for (const u of [new URL('basshead/basshead-bajos.js', location.href).href + '?v=2', BH.BAJOS_URL]) { if (BH.BAJOS_B64 || /^file:/.test(u)) continue; try { const m = /BAJOS_B64\s*=\s*'([^']+)'/.exec(await (await DH.fetchKeep(u)).text()); if (!m) throw new Error('archivo incompleto'); BH.BAJOS_B64 = m[1]; } catch (e) { BH.bajosError = String(e && e.message || e); step('bajo real: ' + BH.bajosError); } }
    await BH.bajos().catch(() => {}); if (BH.hasBajos()) { if (bajosTry) step('bajo real: cargado al intento ' + (bajosTry + 1)); return true; }
    step('bajo real: no carga (' + (BH.bajosError || '?') + ')'); clearTimeout(bajosTm); if (bajosTry++ < 8) bajosTm = setTimeout(async () => { if (await loadBajos()) { bassNo = false; for (const t of TRS) if (kindOf(t) === 'bass' && !libOf(S.tracks[t]) && ENG[t] && mixer) await buildEngine(t).then(applyMix).catch(() => {}); toast('Muestras de bajo real cargadas'); } }, 1500 * bajosTry); return false;
  }
  async function buildEngine(t) {
    killEngine(t); const k = kindOf(t), st = mixer.strips[t], e = { kind: k }, L = libOf(S.tracks[t]), sn = S.tracks[t].snd, bad = HEAL[t] && HEAL[t].noBass;
    if (L && !bad && L.k === 'dhs') { try { e.dhs = await DHS.node(actx, DHS.vals(L.id, sn)); e.dhs.onprocessorerror = x => heal(t, 'motor', x && x.message || 'el sinte se ha parado'); e.lg = libGain(actx, L, st.in); e.dhs.connect(e.lg); } catch (err) { console.warn('[DarkHead] sinte nuevo', err); } }
    else if (L && !bad) { e.lg = libGain(actx, L, st.in); e.smp = new DH.Sampler(actx, e.lg); e.smp.maxVoices = LIGHT ? 14 : 28; }
    else if (k === 'pads') e.kit = new DH.PadKit(actx, st.in);
    if (L && !e.dhs && !e.smp) { e.fb = new DH.Synth(actx, st.in); e.fb.setPreset(synthIdx(k === 'bass' ? 'Lead Odyssey' : 'Cuerdas Omni')); toast(TRK(t).name + ': suena un sinte de reserva'); }
    if (L || e.kit) { /* ya está */ }
    else if (k === 'drums') { e.drums = drums = new DH.Drums(actx, st.in, st.pieceSends); drums.cache = DRC; drums.loading = DRL; drums.bad = DRB; drums.maxVoices = LIGHT ? 24 : 48; if (packBd) drums.bd = packBd; syncDrums(drums); }
    else if (k === 'synth' || k === 'keys') { e.synth = new DH.Synth(actx, st.in); e.synth.maxVoices = LIGHT ? 8 : 16; }
    else if (k === 'bass') {
      if (HAS_BH && !(HEAL[t] && HEAL[t].noBass)) { try { await loadBajos(); await BH.ready(); if (!BH.hasBajos()) setTimeout(() => { if (bassNo) toast('Las muestras de bajo real aún no han cargado: suena un bajo sintetizado y lo sigo intentando'); }, 600); e.bass = await BH.node(actx); e.bass.onprocessorerror = x => heal(t, 'motor', x && x.message || 'el motor de bajo se ha parado'); e.bass.tempo(S.bpm, null, T.playing); e.bass.connect(st.in); } catch (err) { console.warn('[DarkHead] BassHead', err); e.bass = null; } }
      if (!e.bass) { e.fb = new DH.Synth(actx, st.in); e.fb.setPreset(synthIdx('Lead Odyssey')); toast('El motor de bajo (BassHead) no ha cargado: suena un sinte de reserva'); }
    }
    ENG[t] = e; applySnd(t);
  }
  const applyMix = () => { if (mixer) mixer.apply(S, bpmNow()); };
  async function ensureAudio() {
    if (starting) return starting;   // antes que nada: con el motor a medio abrir, «actx» ya existe pero las pistas aún no
    if (actx) { if (actx.state === 'suspended') await actx.resume(); return; }
    starting = (async () => {
      const ac = audCfg(); step('crear audio (' + cfgName(ac) + ')');
      actx = newCtx(ac); CUT.last = 0; actx._out = actx.createGain(); actx._out.connect(actx.destination); brOpen();
      mixer = new DH.Mixer(actx, TRS.map(kindOf), { light: LIGHT });
      await mixer.initMaster(AUD.mst); mixer.meterCb = showMasterMeter; mixer.onfail = (st, w, why) => { const t = mixer.strips.indexOf(st); if (t < 0) return; if (w === 'rack') heal(t, 'rack', why); else { healLog.push(TRK(t).name + ': ' + why); step('sonido: ' + TRK(t).name + ': efecto ' + why); } }; if (!actx._dhRackOk) step('rack: no ha cargado');
      for (const t of TRS) await buildEngine(t);
      if (AUD.lvl === 2) easeMix(); applyMix();
      if (actx.state === 'suspended') await actx.resume();
      step('audio listo ' + actx.sampleRate + ' Hz · bloque ' + (actx.renderQuantumSize || 128) + ' · máster ' + mixer.liveMode + (mixer.node ? '' : ' (sin worklet)') + ' · pistas ' + TRS.map(kindOf).join(',')); setupMidi(); audInfo();
    })();
    try { await starting; } catch (e) { reportError('crear audio', e); throw e; } finally { starting = null; }
  }
  // cambiar el instrumento de una pista (la 1 es siempre la batería)
  async function setInst(t, kind) {
    if (kindOf(t) === kind || !(t ? INST : INST0).includes(kind)) return;
    const was = kindOf(t), cls = k => k === 'loop' || k === 'pads' || k === 'drums' ? k : 'mel', toLoop = cls(kind) !== cls(was), fromLoop = false, has = S.scenes.some((_, s) => clipOf(s, t));
    if (has && (toLoop || fromLoop) && !confirm('La pista ' + (t + 1) + ' tiene clips de ' + KINDS[was].name.toLowerCase() + ' que no valen para ' + KINDS[kind].name.toLowerCase() + ': se quitan. ¿Seguir?')) return false;
    if (T.playing) stopAll();
    if (toLoop || fromLoop) S.scenes.forEach(sc => delete sc.clips[ck(t)]);
    const tr = S.tracks[t]; tr.inst = kind; tr.role = ''; tr.roles = {}; tr.keep = false; tr.snd = sndDefault(kind, styleOf()); HEAL[t].eng = 0; HEAL[t].noBass = false;
    const m = DH.MIXPRESETS[S.mix || DH.STYLE_MIX[S.style]], e = m && m.tracks[DH.MIX_KIND[kind]]; tr.fx = e ? fx0(Object.assign({}, presetFor(kind, e.fx) || {}, { preset: e.fx })) : fx0();
    if (mixer) { mixer.strips[t].setKind(kind); await buildEngine(t); applyMix(); }
    if (sel.t === t && !TRS.includes(sel.t)) sel.t = 0;
    renderGrid(); renderPadTop(); fillSounds(); renderMixer(); save(); toast('Pista ' + (t + 1) + ': ' + TRK(t).name);
    return true;
  }
  function instDialog(t) {
    dialog('<h2>Pista ' + (t + 1) + ' · instrumento</h2><div class="bgrp c2">' + (t ? INST : INST0).map(k => '<button data-k="' + k + '"' + (kindOf(t) === k ? ' class="on"' : '') + ' style="box-shadow:inset 0 -3px 0 ' + KINDS[k].col + '">' + KINDS[k].name + '</button>').join('') + '</div><p class="note" style="margin:0">' + (t ? 'Se pueden repetir (por ejemplo, dos pistas de sinte). ' : '') + '«Pads» son trozos de tus audios: salen de «Trocear en pads», en Loops, o de abrir un proyecto de Koala, MPC Sample o SP-404. Como en el Move, la canción tiene 4 pistas.</p>' + (isLoopT(t) || isPads(t) ? '' : '<div class="bgrp c2"><button id="idNew">🎲 En toda la canción</button><button id="idNewS">🎲 Solo en «' + esc(S.scenes[sel.s].name) + '»</button></div>') + '<button id="idClose">Cerrar</button>');
    $('idClose').onclick = closeDlg; if ($('idNew')) { $('idNew').onclick = () => { closeDlg(); regenSay(t, { dice: true }); }; $('idNewS').onclick = () => { closeDlg(); regenSay(t, { dice: true, scenes: [sel.s] }); }; }
    $('dlgIn').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { closeDlg(); await setInst(t, b.dataset.k); });
  }
  // cambiar el sonido de una pista (lib: '' = el de siempre, «dhs:…» o «inst:…»)
  async function setLib(t, lib) {
    const tr = S.tracks[t], a = libOf(tr); if (lib) tr.snd.lib = lib; else delete tr.snd.lib; const b = libOf(tr); HEAL[t].eng = 0; HEAL[t].noBass = false;
    if (mixer) { if ((a && a.k) !== (b && b.k) || !ENG[t] || ENG[t].fb) { if (ENG[t]) for (const k of ['bass', 'dhs']) if (ENG[t][k]) ENG[t][k].stop(0); await buildEngine(t); applyMix(); } else applySnd(t); }
    if (b && b.k === 'inst') loadInst(t).catch(e => toast('No se ha podido cargar ese instrumento: ' + e.message)); save();
  }
  const notesOfT = t => { const s = new Set(); S.scenes.forEach((_, i) => { const c = clipOf(i, t); if (c && c.notes) c.notes.forEach(n => s.add(n.p)); }); return [...s]; };
  async function loadInst(t, all) { const L = libOf(S.tracks[t]); if (!L || L.k !== 'inst') return; const ns = notesOfT(t); await DH.inst.load(L.id, all || !ns.length ? null : ns); }
  let vidx = 0;
  function fire(t, n, time, dur, eng) {
    const e = (eng || ENG)[t]; if (!e) return; if (!eng && n.v > 0.15) { const h = HEAL[t]; if (!h.n) { h.t0 = time; h.i = h.o = 0; } h.n++; }
    if (e.drums) { e.drums.hit(n.p, n.v, time); if (!eng && mixer) { const pi = DH.pieceOfNote(n.p); if (pi >= 0 && !S.drums.piece[pi].mute && !S.tracks[0].mute) mixer.duck(S, n.p, time); } }
    else if (e.dhs) { const id = 100 + (vidx++ % 400); e.dhs.on(time, n.p, n.v, id); e.dhs.off(time + dur * 0.97, id); }
    else if (e.smp) e.smp.noteOn(n.p, n.v, time, dur, muteOf(n));
    else if (e.kit) e.kit.hit(n.p, n.v, time, dur);
    else if (e.bass) { const id = 100 + (vidx++ % 400); e.bass.on(time, e.mt ? muteOf(n) : 0, n.p, n.v, id); e.bass.off(time + dur * 0.97, n.p, id); }
    else if (e.fb) e.fb.noteOn(n.p, n.v, time, dur);
    else if (e.synth) e.synth.noteOn(n.p, n.v, time, dur);
  }

  /* ============ loops: audio listo para sonar ============ */
  const loopCache = new Map();
  function loopBuffer(ctx, lp, bpm) {
    const a = AUDIO[lp.audio]; if (!a) return null;
    const key = [lp.ver || 0, bpm, lp.bars, lp.mode, lp.gain || 0, lp.region ? lp.region.join(',') : ''].join('|'), live = ctx === actx;
    const ck2 = lp.id + '@' + bpm, c = loopCache.get(ck2); if (live && c && c.key === key) return c.buf;
    const y = LP.render(a, lp, bpm), b = ctx.createBuffer(y.ch.length, y.ch[0].length, y.sr); y.ch.forEach((x, i) => b.copyToChannel(x, i));
    if (live) loopCache.set(ck2, { key, buf: b }); return b;
  }

  /* ============ transporte (reloj en un Worker: no se frena cuando la página está ocupada) ============ */
  const T = { playing: false, tm: [{ b: 0, t: 0, bpm: 120 }], sched: 0, play: TRS.map(() => null), q: TRS.map(() => null), song: null, loopSrc: TRS.map(() => []), lost: 0, sw: null, base: 0, wrap: null };
  const LOOK = LIGHT ? 0.3 : 0.16;
  const spb = () => 60 / S.bpm;
  // tempo por escena (sc.bpm; sin él, el de la canción): T.tm es la lista de tramos [{b: negra, t: segundo, bpm}] de lo que suena
  const bpmOf = s => (S.scenes[s] && +S.scenes[s].bpm) || S.bpm, slowBpm = () => Math.min(S.bpm, ...S.scenes.map((_, i) => bpmOf(i)));
  const segOf = (L, k, v) => { let i = L.length - 1; while (i > 0 && L[i][k] > v + 1e-9) i--; return L[i]; };
  const beatOf = t => { const g = segOf(T.tm, 't', t); return g.b + (t - g.t) * g.bpm / 60; }, timeOf = b => { const g = segOf(T.tm, 'b', b); return g.t + (b - g.b) * 60 / g.bpm; };
  const spbAt = b => 60 / segOf(T.tm, 'b', b == null ? (actx ? beatOf(actx.currentTime) : 0) : b).bpm, bpmNow = () => T.playing && actx ? 60 / spbAt() : S.bpm;
  const clockSet = g => { mixer.clock(g.bpm, g.t - g.b * 60 / g.bpm); mixer.apply(S, g.bpm); bassEngines().forEach(b => b.tempo(g.bpm, null, T.playing)); };
  function startTempo(t, b, s) {
    clearTimeout(T.ct); T.ext = ''; if (SY.link && SY.link.on) { const L = SY.link; if (S.scenes[s] && S.scenes[s].bpm) L.setTempo(bpmOf(s)); const sb = Math.ceil(L.beatAt(perfAt(t)) / 4) * 4; SY.lb = sb - b; T.ext = 'link'; T.tm = [{ b, t: ctxAt(L.timeOf(sb)), bpm: L.bpm() }]; if (SY.set.ss && !SY.remote) L.setPlaying(true, L.timeOf(sb - Math.min(0, b))); return; }
    T.tm = [{ b, t, bpm: bpmOf(s) }];
  }
  function tempoAt(at, s) {   // la escena s entra en la negra «at»
    if (T.ext) { if (T.ext === 'link' && s >= 0 && S.scenes.some(x => x.bpm)) { clearTimeout(T.ct); T.ct = setTimeout(() => { if (T.playing && T.ext === 'link') SY.link.setTempo(bpmOf(s)); }, Math.max(0, (timeOf(at) - actx.currentTime) * 1000)); } return; }
    const L = T.tm, v = bpmOf(s); while (L.length > 1 && L[L.length - 1].b >= at - 1e-6) L.pop(); clearTimeout(T.ct); const p = L[L.length - 1]; if (s < 0 || Math.abs(p.bpm - v) < 0.001) return; const g = { b: at, t: p.t + (at - p.b) * 60 / p.bpm, bpm: v }; L.push(g);
    T.ct = setTimeout(() => { if (T.playing && T.tm.includes(g)) { clockSet(g); if (VR) VR.tm = (VR.tm || T.tm).concat().filter(x => !T.tm.includes(x)).concat(T.tm); while (T.tm.length > 1 && T.tm[1].t < actx.currentTime - 2) T.tm.shift(); } }, Math.max(0, (g.t - actx.currentTime) * 1000));
  }
  const songTempo = () => { if (T.song && T.song.end == null) { const n = nextSongScene(T.song.i); if (n >= 0) tempoAt(T.song.next, n); } };
  // lo mismo para exportar: de negras a segundos a lo largo del arreglo
  function tempoMap(A, bpm) { const L = [{ b: 0, t: 0, bpm: bpm || (A.parts.length ? bpmOf(A.parts[0].s) : S.bpm) }]; if (!bpm) for (const p of A.parts) { const g = L[L.length - 1], v = bpmOf(p.s); if (Math.abs(v - g.bpm) > 0.001) L.push({ b: p.start, t: g.t + (p.start - g.b) * 60 / g.bpm, bpm: v }); } return { L, tm: b => { const g = segOf(L, 'b', b); return g.t + (b - g.b) * 60 / g.bpm; }, at: b => 60 / segOf(L, 'b', b).bpm, fixed: L.length === 1 }; }
  const nextBar = b => Math.ceil(b / 4 - 1e-6) * 4;
  const clock = (() => {
    try { const w = new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}'], { type: 'application/javascript' }))); w.onmessage = () => tick(); return { on() { w.postMessage(25); }, off() { w.postMessage(0); } }; }
    catch (e) { let t = 0; return { on() { clearInterval(t); t = setInterval(tick, 25); }, off() { clearInterval(t); } }; }
  })();
  const bassEngines = () => ENG.filter(e => e && e.bass).map(e => e.bass);
  function setBpm(v) {
    v = Math.max(40, Math.min(240, Math.round((+v || 120) * 10) / 10)); if (SY.link && SY.link.on) { SY.link.setTempo(v); if (T.playing) { S.bpm = v; $('bpm').value = v; save(); return; } } const cur = T.playing ? curScene() : -1, own = cur >= 0 && S.scenes[cur].bpm;
    if (actx && T.playing) { const now = actx.currentTime, b = beatOf(now); S.bpm = v; T.tm = [{ b, t: now, bpm: bpmOf(cur) }]; clearTimeout(T.ct); if (T.song) songTempo(); else { const q = T.q.find(x => x && x.s >= 0); if (q && VZ.ps === q.s) tempoAt(q.at, q.s); } } else S.bpm = v;
    $('bpm').value = v; if (mixer) { if (T.playing) clockSet(T.tm[0]); else { mixer.clock(S.bpm, 0); applyMix(); bassEngines().forEach(b => b.tempo(S.bpm, null, false)); } } if (own) toast('Esta escena tiene su propio tempo (' + own + '): el cambio se nota en las demás');
    if (hasVoz() && actx) { vozStop(); clearTimeout(VZ.tm); VZ.tm = setTimeout(() => vozPrep().catch(() => {}), 350); } save(); if (curView === 'loops') renderLoopInfo();
  }
  const curScene = () => { if (T.song) return T.song.i; const p = T.play.find(x => x); return p ? p.s : -1; };
  const instBad = new Map(); let fbTry = 0;   // instrumentos que no han cargado: no se vuelve a esperar por ellos en cada play
  async function prepareAll(scenes) {
    await ensureAudio(); if (!T.playing) for (const t of TRS) if (HEAL[t].noBass || (ENG[t] && ENG[t].fb)) { if (fbTry > 2 && performance.now() - fbTry0 < 60000) break; fbTry++; fbTry0 = performance.now(); HEAL[t].noBass = false; HEAL[t].eng = 0; await buildEngine(t).then(applyMix).catch(() => {}); }
    const list = scenes || S.scenes.map((_, s) => s), notes = new Set(), vp = hasVoz() ? vozPrep(list).catch(() => {}) : null;
    for (const s of list) { const c = clipOf(s, 0); if (c && c.notes) c.notes.forEach(n => notes.add(n.p)); }
    if (drums && drums.src === 'bd' && drums.hasPack() && notes.size) {
      const t0 = performance.now(); let shown = false, bar = $('packBar');
      await drums.prepare([...notes], (d, n) => { if (!shown && performance.now() - t0 > 400) { shown = true; toast('Preparando la batería (solo la primera vez)…'); } if (bar) bar.style.width = (d / n * 100) + '%'; });
      if (bar) bar.style.width = '0';
    }
    for (const t of TRS) { const L = libOf(S.tracks[t]); if (L && L.k === 'inst' && notesOfT(t).length) { const bad = instBad.get(L.id), p = loadInst(t).then(() => { instBad.delete(L.id); }).catch(e => { console.warn('[DarkHead] instrumento', e); if (!bad) toast(TRK(t).name + ': no se han podido cargar las muestras (' + e.message + ')'); instBad.set(L.id, 1); }); if (!bad) await Promise.race([p, new Promise(r => setTimeout(r, 15000))]); } }
    for (const s of list) for (const t of loopTracks()) { const c = clipOf(s, t); const lp = c && c.loop && loopById(c.loop); if (lp) loopBuffer(actx, lp, bpmOf(s)); }
    if (fzOn()) {   // con la música parada: primero la escena que va a sonar; después, en los huecos, el resto. Lo ya calculado no se repite: queda en memoria y guardado en el aparato
      if (!T.playing) { const w = fzPrep(list.slice(0, 1), true).then(() => fzPrep(list, true, 'main')), tk = setTimeout(() => toast('Preparando los clips (solo la primera vez)…'), 700); await Promise.race([w, new Promise(r => setTimeout(r, 12000))]); clearTimeout(tk); } if (!scenes) fzPrep(list.slice(0, 3), false, '', true).catch(() => {}); fzPrep(list, false, '', T.playing && !!scenes).catch(() => {});
    }
    if (vp && VZ.wait) { toast('Preparando la voz…'); await Promise.race([vp, new Promise(r => setTimeout(r, 12000))]); }
  }
  let fbTry0 = 0;
  /* todo listo antes del primer play: en cuanto se abre una canción se van leyendo sus sonidos, y con el primer toque en la pantalla se prepara el motor */
  let warmT = 0; function warmSoon(ms) { clearTimeout(warmT); warmT = setTimeout(() => warm().catch(e => console.warn('[DarkHead] cargar por adelantado', e)), ms || 300); }
  async function warm() {
    if (T.playing) return; const notes = new Set(); S.scenes.forEach((_, s) => { const c = clipOf(s, 0); if (c && c.notes) c.notes.forEach(n => notes.add(n.p)); }); let d = drums;
    if (notes.size && S.drums.src === 'bd' && packBd) { if (!d) { const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 48000); d = new DH.Drums(oc, oc.destination); d.cache = DRC; d.loading = DRL; d.bad = DRB; d.bd = packBd; syncDrums(d); } if (d.hasPack()) await d.prepare([...notes]); }
    for (const t of TRS) { const L = libOf(S.tracks[t]); if (L && L.k === 'inst') await loadInst(t).catch(() => {}); }
    if (actx && fzOn() && !T.playing) fzPrep(S.scenes.map((_, s) => s)).catch(() => {});
  }
  window.addEventListener('pointerup', function first() { window.removeEventListener('pointerup', first); setTimeout(() => { if (!actx && !starting && S.scenes.some(sc => Object.keys(sc.clips).length)) ensureAudio().then(() => warmSoon(50)).catch(() => {}); }, 30); });
  const SWL = 2;   // negras que dura el golpe al revés del final de una escena
  function startClock() { clockSet(T.tm[0]); songTempo(); syncStart(); T.lost = 0; clock.on(); tick(); $('play').classList.add('on'); if (drums) drums.noDecode = true; }
  /* cuándo entra lo que se lanza con la música sonando: al compás siguiente o al acabar la vuelta de lo que suena (WAIT, del aparato). Otro toque a lo que espera: entra ya, al compás */
  let WAIT = false; try { WAIT = localStorage.getItem('dh_wait') === '1'; } catch (e) {}
  function launchAt(t) {   // t: pista (su clip) o null (la escena: manda lo más largo que suena)
    const b = beatOf(actx.currentTime); if (!WAIT) return nextBar(b); let at = 0, len = 0;
    for (const x of t != null && T.play[t] ? [t] : TRS) { const p = T.play[x]; if (!p) continue; const c = clipOf(p.s, x), L = t != null && T.play[t] ? (c ? Math.max(4, nextBar(clipBeats(c))) : 4) : sceneBeats(p.s), e = p.start + Math.max(1, Math.ceil((b - p.start) / L - 1e-6)) * L; if (L > len || (L === len && e < at)) { len = L; at = e; } }
    return len ? at : nextBar(b);
  }
  async function launchScene(s, song) {
    await ensureAudio();
    if (!T.playing) {
      await prepareAll(song ? null : [s]); await brUp();
      startTempo(actx.currentTime + (LIGHT ? 0.15 : 0.08), 0, s); T.sched = 0; T.playing = true;
      for (const t of TRS) { T.play[t] = clipOf(s, t) ? { s, start: 0 } : null; T.q[t] = null; }
      T.song = song ? { i: s, next: sceneBeats(s) * (S.scenes[s].reps || 1) } : null;
      VZ.play = hasVoz() ? { s, start: 0 } : null; VZ.q = null; startClock(); bassEngines().forEach(b => b.tempo(bpmOf(s), 0, true));
    } else {
      prepareAll([s]).catch(() => {});
      const again = WAIT && !T.song && T.q.some(q => q && q.s === s), at = again ? nextBar(beatOf(actx.currentTime)) : launchAt(null); tempoAt(beatOf(actx.currentTime) + 0.01, -1);
      for (const t of TRS) T.q[t] = { s: clipOf(s, t) ? s : -1, at }; if (hasVoz()) VZ.q = { s, at }; VZ.ps = s; tempoAt(at, s);
      T.song = song ? { i: s, next: at + sceneBeats(s) * (S.scenes[s].reps || 1) } : null; songTempo();
    }
    renderGrid();
  }
  async function launchClip(s, t) {
    await ensureAudio(); if (!clipOf(s, t)) return;
    if (!T.playing) { await prepareAll([s]); await brUp(); startTempo(actx.currentTime + (LIGHT ? 0.15 : 0.08), 0, s); T.sched = 0; T.playing = true; T.play = TRS.map(() => null); T.q = TRS.map(() => null); T.play[t] = { s, start: 0 }; T.song = null; startClock(); }
    else { const q = T.q[t]; T.q[t] = { s, at: q && q.s === s ? nextBar(beatOf(actx.currentTime)) : launchAt(t) }; }
    renderGrid();
  }
  function stopTrack(t) { if (!T.playing) return; T.q[t] = { s: -1, at: nextBar(beatOf(actx.currentTime)) }; renderGrid(); }
  function stopAll() {
    if (!actx) return; if (VR) vozRecEnd(); if (T.playing) syncStop(); clock.off(); clearTimeout(T.ct); T.playing = false; T.song = null; T.sw = null; T.wrap = null; T.base = 0; vozOff();
    const now = actx.currentTime; mixer.strips.forEach(t => t.duckOff(now)); mvRest();
    mixer.strips.forEach(t => { t.gate.gain.cancelScheduledValues(now); t.gate.gain.setValueAtTime(t.gate.gain.value, now); t.gate.gain.linearRampToValueAtTime(0, now + 0.05); t.gate.gain.setValueAtTime(0, now + 0.3); t.gate.gain.linearRampToValueAtTime(1, now + 0.35); });
    TRS.forEach(t => fzStop(t)); T.loopSrc.forEach(a => { a.forEach(s => { try { s.stop(now + 0.05); } catch (e) {} }); a.length = 0; });
    for (const e of ENG) { if (!e) continue; if (e.bass) { e.bass.stop(now); e.bass.tempo(S.bpm, null, false); } if (e.dhs) e.dhs.stop(now); if (e.smp) e.smp.allOff(now); if (e.kit) e.kit.allOff(now); if (e.synth) e.synth.allOff(now); if (e.fb) e.fb.allOff(now); if (e.drums) { e.drums.stopAll(now + 0.05); e.drums.noDecode = false; } }
    clearTimeout(BRG.tm); if (BRG.api) BRG.tm = setTimeout(() => { if (!T.playing) brOff(); }, 2500);
    T.play = TRS.map(() => null); T.q = TRS.map(() => null); $('play').classList.remove('on'); $('pos').textContent = '1.1'; waitInfo(0);
    if (recLoop) cancelLoopRec(); renderGrid(); if (FZ.left) { FZ.left = false; fzTouched(); }
    if (T.lost) step('notas perdidas por retraso del reloj: ' + T.lost);
  }
  function tick() {
    if (!T.playing || !actx) return;
    const now = actx.currentTime, to = beatOf(now + LOOK), a0 = T.sched; let from = a0; if (to <= from) return;
    const late = beatOf(now) - 0.02; if (from < late) { T.lost++; from = late; }
    if (T.song && T.song.next < to + 0.001 && !T.song.queued) {
      const ni = nextSongScene(T.song.i);
      if (ni < 0) { for (const t of TRS) T.q[t] = { s: -1, at: T.song.next }; if (VZ.play) VZ.q = { s: -1, at: T.song.next }; T.song.end = T.song.next; }
      else { for (const t of TRS) T.q[t] = { s: clipOf(ni, t) ? ni : -1, at: T.song.next }; if (VZ.play) VZ.q = { s: ni, at: T.song.next }; if (ni <= T.song.i) T.wrap = T.song.next; T.song = { i: ni, next: T.song.next + sceneBeats(ni) * (S.scenes[ni].reps || 1) }; songTempo(); if (fzOn()) { const n2 = nextSongScene(ni); if (n2 >= 0) fzPrep([ni, n2], false, '', true).catch(() => {}); } }
      if (T.song.end != null) T.song.queued = true;
    }
    // golpe al revés antes de cambiar de escena (canción, o al lanzar otra escena)
    if (drums) { const q = T.q[TRS.find(isDr)], cur = T.play.find(x => x) || null, at = T.song ? (T.song.queued ? T.song.end : T.song.next) : q ? q.at : null; if (cur && at != null && at - SWL < to && T.sw !== at && S.scenes[cur.s] && S.scenes[cur.s].sw) { T.sw = at; if (at - SWL >= from - 0.5) drums.swell(timeOf(at), timeOf(at) - timeOf(at - SWL), 0.7); } }
    for (const t of TRS) {
      let a = from, al = a0; const q = T.q[t];
      if (q && q.at < to) {
        schedTrack(t, T.play[t], a, Math.max(a, q.at), al);
        if (FZ.src[t].length) fzStop(t, timeOf(q.at)); if (isLoopT(t)) T.loopSrc[t].forEach(s => { try { s.stop(Math.max(now, timeOf(q.at))); } catch (e) {} });
        T.play[t] = q.s >= 0 ? { s: q.s, start: q.at } : null; T.q[t] = null; a = Math.max(a, q.at); al = q.at;   // al: si se lanzó muy justo, el loop de audio entra igual, ya empezado
      }
      schedTrack(t, T.play[t], a, to, al);
    }
    fzWatch(); vozTick(from, to); if (SY.out) SY.out.upTo(to, b => perfAt(timeOf(b)));
    T.sched = to;
    if (T.song && T.song.end != null && beatOf(now) > T.song.end + 0.5) stopAll();
  }
  // la escena que sigue en la canción. Con «↻» (S.loopSong), tras la última vuelve la primera; al grabar la voz encima, no
  function nextSongScene(i) { const has = k => TRS.some(t => clipOf(k, t)); for (let k = i + 1; k < S.scenes.length; k++) if (has(k)) return k; if (S.loopSong && !VR) for (let k = 0; k <= i && k < S.scenes.length; k++) if (has(k)) return k; return -1; }
  function setLoopSong(v) {
    S.loopSong = !!v; showLoopSong(); save(); toast(v ? 'La canción se repite hasta que la pares' : 'La canción suena una vez');
    if (!T.playing || !T.song || VR) return;
    if (v && T.song.end != null) { T.song = { i: T.song.i, next: T.song.end }; TRS.forEach(t => { T.q[t] = null; }); VZ.q = null; }   // se activa cuando ya iba a acabar
    if (nextSongScene(T.song.i) < 0) tempoAt(T.song.next, -1); else songTempo();
  }
  function setWait(v) { WAIT = !!v; try { localStorage.setItem('dh_wait', WAIT ? '1' : '0'); } catch (e) {} showWait(); }
  const showWait = () => { $('lwBar').classList.toggle('on', !WAIT); $('lwEnd').classList.toggle('on', WAIT); $('lwBar').setAttribute('aria-pressed', !WAIT); $('lwEnd').setAttribute('aria-pressed', WAIT); };
  function waitInfo(b) { let x = ''; if (WAIT && T.playing && !T.song) { const q = T.q.find(q => q && q.s >= 0 && S.scenes[q.s]); if (q) { const n = Math.max(1, Math.ceil((q.at - b) / 4 - 1e-6)); x = '«' + S.scenes[q.s].name + '» entra en ' + n + (n === 1 ? ' compás' : ' compases') + '. Otro toque: en el siguiente'; } } const e = $('lwInfo'); if (e.textContent !== x) e.textContent = x; }
  const showLoopSong = () => { const b = $('songLoop'); b.classList.toggle('on', !!S.loopSong); b.setAttribute('aria-pressed', S.loopSong ? 'true' : 'false'); };
  /* movimientos: automatización de cada pista, por tramos igual que las notas. Mientras se toca con el dedo (MVL) manda el dedo */
  const MVL = {}, mvOf = c => c && DH.mov.any(c.mv) ? c.mv : null;
  function mvSched(t, pl, a, b) {
    const st = mixer.strips[t], m = pl ? mvOf(clipOf(pl.s, t)) : null; if (!m && !st.mov) return; const M = st.movOn(); for (const { id } of DH.mov.K) { if (MVL[t + id]) continue; const P = m && m[id]; if (P && P.length) M.plan(id, P, m.n || clipBeats(clipOf(pl.s, t)), pl.start, a, b, timeOf); else if (M.on[id]) { M.on[id] = 0; M.rest(id, Math.max(actx.currentTime, timeOf(a))); } }
  }
  function mvRest() { const now = actx.currentTime; for (const st of mixer.strips) if (st.mov) for (const { id } of DH.mov.K) { st.mov.on[id] = 0; st.mov.rest(id, now + 0.04); } }
  // el dedo: v = valor, null = soltar (vuelve a lo grabado o a como estaba)
  function mvLive(t, id, v) {
    if (!actx || !mixer) return; const st = mixer.strips[t], M = st.movOn(), now = actx.currentTime, k = t + id; if (v != null) { if (!MVL[k]) { MVL[k] = 1; M.hold(id, now); } M.go(id, v, now); return; } if (!MVL[k]) return; delete MVL[k]; M.on[id] = 0; const pl = T.playing && T.play[t], m = pl && mvOf(clipOf(pl.s, t)); if (m && m[id] && m[id].length) { const b = beatOf(now) + 0.02; if (T.sched > b) M.plan(id, m[id], m.n || clipBeats(clipOf(pl.s, t)), pl.start, b, T.sched, timeOf); } else M.rest(id, now);
  }
  let MVU0 = null; const MVU = () => MVU0 || (MVU0 = DH.mov.ui({ TR: () => TRS.map(t => ({ t, name: TRK(t).name, color: TRK(t).col || TRK(t).color || '#d65f00' })), playing: () => T.playing, beat: () => beatOf(heardT()), toast, dialog, closeDlg, undo: () => hiGo(-1), save,
    cur: t => { const pl = T.playing ? T.play[t] || T.play.find(x => x) : null, s = pl ? pl.s : sel.s; if (!S.scenes[s]) return null; const c = clipOf(s, t); return { s, clip: c, L: c ? clipBeats(c) : 4, name: S.scenes[s].name, start: pl ? pl.start : null }; }, play: () => launchScene(sel.s).catch(e => reportError('tocar', e)), stop: stopAll, live: mvLive }));
  const movOpen = t => MVU().open({ t: t == null ? sel.t : t });
  function schedTrack(t, pl, a, b, al) {
    if (a < b) mvSched(t, pl, a, b);
    if (!pl || a >= b) return; const c = clipOf(pl.s, t); if (!c) return; const L = clipBeats(c); let fz = -1;
    if (fzOn() && fzCan(t, c) && !T.ext) { const s0 = Math.min(a, al), k0 = Math.max(0, Math.floor((s0 - pl.start) / L)), k1 = Math.floor((b - pl.start) / L); for (let k = k0; k <= k1; k++) { const base = pl.start + k * L; if (base >= s0 && base < b) { const B = fzGet(pl.s, t); pl.fz = B ? k : -1; if (B) { pl.fzKey = fzKey(pl.s, t); fzPlay(t, B, base); } } } fz = pl.fz == null ? -1 : pl.fz; }
    if (c.loop) {
      const s0 = Math.min(a, al); const k0 = Math.floor((s0 - pl.start) / L), k1 = Math.floor((b - pl.start) / L);
      for (let k = Math.max(0, k0); k <= k1; k++) { const base = pl.start + k * L; if (base >= s0 && base < b && k !== fz && lapOn(c, pl.s, base - pl.start)) playLoopAt(c, base, L, t); }
      return;
    }
    const k0 = Math.floor((a - pl.start) / L), k1 = Math.floor((b - pl.start) / L);
    for (let k = Math.max(0, k0); k <= k1; k++) {
      const base = pl.start + k * L; if (k === fz) continue; if (c.laps && L >= sceneBeats(pl.s) && !lapOn(c, pl.s, k * L)) continue;
      for (const n of c.notes || []) { const tb = base + n.t; if (tb >= a && tb < b && n.t < L && condOn(n, k) && (!c.laps || lapOn(c, pl.s, tb - pl.start))) { const k2 = tb + offOf(t, n, base - pl.start + n.t); fire(t, n, timeOf(k2), n.d * spbAt(tb)); } }
    }
  }
  function playLoopAt(c, beat, Lb, t) {
    const lp = loopById(c.loop); if (!lp) return; const sp = T.ext ? spb() : spbAt(beat), buf = loopBuffer(actx, lp, 60 / sp); if (!buf) return;
    const s = actx.createBufferSource(); s.buffer = buf; s.connect(mixer.strips[t].in);
    const tt = timeOf(beat), off = Math.max(0, actx.currentTime - tt); if (off >= Lb * sp) return;
    s.start(Math.max(tt, actx.currentTime), off, Lb * sp - off); T.loopSrc[t].push(s); s.onended = () => { const i = T.loopSrc[t].indexOf(s); if (i >= 0) T.loopSrc[t].splice(i, 1); };
  }
  /* ============ clips preparados: en aparatos justos, cada clip (menos la batería) se calcula de antemano con sus efectos y en directo solo se reproduce ============
   * El volumen, el panorama, el delay y la reverb siguen en directo. Si se toca algo del clip o del sonido, esa pista vuelve a sonar en directo y se prepara otra vez. */
  const FZ = { auto: !!AUD.easy, map: new Map(), ver: 0, keys: new Map(), busy: null, bytes: 0, max: (LIGHT ? Math.max(70, Math.min(200, 24 * (navigator.deviceMemory || 3))) : 300) * 1e6, src: TRS.map(() => []), chk: 0, n: 0 };
  const fzOn = () => AUD.prep === 'on' || (AUD.prep === 'auto' && FZ.auto), fzCan = (t, c) => !!c && !isDr(t) && !c.laps && !hasCond(c) && !(c.loop ? !loopById(c.loop) : !(c.notes || []).length);
  function fzKey(s, t) { const id = s + '|' + t, o = FZ.keys.get(id); if (o && o.ver === FZ.ver) return o.key; const c = clipOf(s, t), tr = S.tracks[t]; let key = ''; if (fzCan(t, c)) { const fx = Object.assign({}, tr.fx, { dly: 0, rev: 0, preset: '' }), lp = c.loop && loopById(c.loop); key = JSON.stringify([c.notes, c.loop, c.steps || c.bars, lp ? [lp.ver, lp.bars, lp.mode, lp.gain, lp.pitch, lp.region] : 0, tr.inst, tr.snd, fx, S.feel, bpmOf(s), fx.duck > 0 && clipOf(s, 0) ? clipOf(s, 0).notes : 0, S.tracks.some(x => x.fx && x.fx.drive > 0)]); } FZ.keys.set(id, { ver: FZ.ver, key }); return key; }
  const fzGet = (s, t) => { const k = fzKey(s, t), b = k && FZ.map.get(k); if (b) b.used = ++FZ.n; return b || null; };
  /* prepara lo que falte de esas escenas, de una en una. wait: va delante de lo que se está preparando en segundo plano. Primero mira en la memoria, luego en el aparato, y si no está lo calcula */
  const FQ = []; let fqRun = false, fqN = 0;
  function fzPrep(list, wait, only, full) {
    if (!fzOn() || !actx) return Promise.resolve(); const P = [];
    for (const s of list) for (const t of TRS) { const k = fzKey(s, t); if (!k || FZ.map.has(k)) continue; const LB = libOf(S.tracks[t]), main = (kindOf(t) === 'bass' && !LB) || !!(LB && LB.k === 'dhs'); if (only === 'main' && !main) continue; let j = FQ.find(x => x.k === k); if (!j) { j = { s, t, k, main, pri: 9 }; j.p = new Promise(r => { j.done = r; }); FQ.push(j); } j.pri = Math.min(j.pri, wait ? (only ? 2 : 0) : T.playing ? 1 : 5); j.force = j.force || (wait && !only); j.full = j.full || full || (wait && !only); j.n = ++fqN; P.push(j.p); }
    if (!fqRun && FQ.length) { fqRun = true; fqLoop().catch(e => console.warn('[DarkHead] preparar clips', e)).then(() => { fqRun = false; prepInfo(); }); } return Promise.all(P);
  }
  async function fqLoop() { while (FQ.length) { let b = 0; for (let i = 1; i < FQ.length; i++) if (FQ[i].pri < FQ[b].pri || (FQ[i].pri === FQ[b].pri && FQ[i].n < FQ[b].n)) b = i; const j = FQ.splice(b, 1)[0]; try { await fzOne(j); } catch (e) { console.warn('[DarkHead] preparar clip', e); } j.done(); await new Promise(r => setTimeout(r, 4)); } }
  function fzPut(k, b) { const by = b.length * 8; FZ.map.set(k, { b, used: ++FZ.n, bytes: by }); FZ.bytes += by; while (FZ.bytes > FZ.max && FZ.map.size > 4) { let o = null; for (const [q, v] of FZ.map) if (q !== k && (!o || v.used < o[1].used)) o = [q, v]; if (!o) break; FZ.map.delete(o[0]); FZ.bytes -= o[1].bytes; } }
  const fzHash = k => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < k.length; i++) { const c = k.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 13; } return VERSION + ':' + actx.sampleRate + ':' + (a >>> 0).toString(36) + (b >>> 0).toString(36) + k.length.toString(36); };
  async function fzOne(j) {
    const { s, t, k } = j; if (!S.scenes[s] || fzKey(s, t) !== k || FZ.map.has(k)) return; const h = fzHash(k), sr = actx.sampleRate, L = clipBeats(clipOf(s, t)), own = !isLoopT(t) && !isPads(t);   // los loops y los pads dependen de audios de cada canción: solo en memoria
    if (own && !j.full && FZ.bytes > FZ.max * 0.6 && await dbGet('clips', h + '#t').catch(() => 0)) return;   // con poca memoria: ya está guardado en el aparato, se trae cuando le toque sonar
    const c = own ? await dbGet('clips', h).catch(() => null) : null; if (c && c.l && c.l.length) { if (FZ.map.has(k)) return; const b = actx.createBuffer(2, c.l.length, sr); [c.l, c.r].forEach((y, i) => { const x = b.getChannelData(i), g = c.g / 32767; for (let q = 0; q < y.length; q++) x[q] = y[q] * g; }); fzPut(k, b); FZ.hit = (FZ.hit || 0) + 1; dbPut('clips', h + '#t', Date.now()).catch(() => {}); return; }
    if (T.playing && j.main && !j.force) { FZ.left = true; return; }   // esos motores se calculan en el hilo principal: solo con la música parada
    const x = await render({ parts: [{ s, start: 0, len: L, all: 1 }], beats: L }, { only: t, pre: true, noSends: true, noNorm: true, sr }); if (!S.scenes[s] || fzKey(s, t) !== k) return;
    let e = x[0].length - 1; const min = Math.round(L * 60 / bpmOf(s) * sr); while (e > min && Math.abs(x[0][e]) < 1e-4 && Math.abs(x[1][e]) < 1e-4) e--; const b = actx.createBuffer(2, e + 1, sr); x.forEach((y, i) => b.copyToChannel(y.subarray(0, e + 1), i)); fzPut(k, b); FZ.made = (FZ.made || 0) + 1; if (own) fzKeep(h, b);
  }
  // copia en el aparato (16 bits, unos 40 MB por canción): al volver a abrir la app no hay que calcular nada. Se borra lo más antiguo
  async function fzKeep(h, b) { try { let g = 1e-6; for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > g) g = v; } } const q = [0, 1].map(c => { const x = b.getChannelData(c), y = new Int16Array(x.length), m = 32767 / g; for (let i = 0; i < x.length; i++) y[i] = Math.round(x[i] * m); return y; }); await dbPut('clips', h, { l: q[0], r: q[1], g }); await dbPut('clips', h + '#t', Date.now()); if (((FZ.kept = (FZ.kept || 0) + 1) % 12) === 1) await fzTrim(); } catch (e) { if (!FZ.noDb) { FZ.noDb = true; console.warn('[DarkHead] guardar clips preparados', e); fzTrim(20).catch(() => {}); } } }
  async function fzTrim(max) { const ks = (await dbKeys('clips')).map(String), cur = VERSION + ':', D = []; for (const k of ks) if (/#t$/.test(k)) D.push([k.slice(0, -2), k.startsWith(cur) ? await dbGet('clips', k) : 0]); for (const k of ks) if (!/#t$/.test(k) && !ks.includes(k + '#t')) D.push([k, 0]); D.sort((a, b) => b[1] - a[1]); for (const [i, [k, t]] of D.entries()) if (!t || i >= (max || (LIGHT ? 90 : 160))) { await dbDel('clips', k); await dbDel('clips', k + '#t'); } }
  function fzPlay(t, B, beat) { const s = actx.createBufferSource(), g = actx.createGain(), tt = timeOf(beat), off = Math.max(0, actx.currentTime - tt); if (off >= B.b.duration) return; s.buffer = B.b; s.connect(g); g.connect(mixer.strips[t].vol); s.start(Math.max(tt, actx.currentTime), off); const o = { s, g }; FZ.src[t].push(o); s.onended = () => { const i = FZ.src[t].indexOf(o); if (i >= 0) FZ.src[t].splice(i, 1); try { g.disconnect(); } catch (e) {} }; }
  function fzStop(t, at) { const k = Math.max(actx.currentTime, at || 0); for (const o of FZ.src[t]) { try { o.g.gain.setValueAtTime(1, k); o.g.gain.linearRampToValueAtTime(0, k + 0.03); o.s.stop(k + 0.04); } catch (e) {} } }
  function fzTouched() { FZ.ver++; clearTimeout(FZ.tm); if (fzOn()) FZ.tm = setTimeout(() => { if (!T.playing) fzPrep(S.scenes.map((_, s) => s)).catch(() => {}); else { const c = curScene(); if (c >= 0) fzPrep([c], false, '', true).catch(() => {}); } }, 1200); }
  function fzWatch() {   // si lo que suena preparado ya no es lo que hay, sigue en directo
    if (performance.now() - FZ.chk < 200) return; FZ.chk = performance.now(); for (const t of TRS) { const p = T.play[t]; if (p && p.fz >= 0 && p.fzKey !== fzKey(p.s, t)) { fzStop(t); p.fz = -1; } }
    if (AUD.prep === 'auto' && !FZ.auto && T.lost > 2) { FZ.auto = true; step('clips preparados: activado, el aparato va justo'); toast('Este aparato va justo: desde ahora preparo los clips antes de tocarlos para que no se corte'); fzTouched(); }
  }
  const prepInfo = () => { const e = $('aPrepI'); if (e) e.textContent = fzOn() ? FZ.map.size + ' clips listos · ' + Math.round(FZ.bytes / 1e6) + ' MB' : ''; };
  let lastUi = 0;
  function uiLoop(ts) {
    requestAnimationFrame(uiLoop); if (ts - lastUi < (LIGHT ? 90 : 45)) return; lastUi = ts;
    if (T.playing && actx) {
      const b0 = beatOf(heardT()); if (T.wrap != null && b0 >= T.wrap) { T.base = T.wrap; T.wrap = null; } const b = Math.max(0, b0 - (T.base || 0)); $('pos').textContent = (Math.floor(b / 4) + 1) + '.' + (Math.floor(b % 4) + 1);
      if (curView === 'escenas') waitInfo(b0);
      if (curView === 'escenas' && !gridDown) { const sg = playSig(); if (sg !== gridSig) renderGrid(); }   // al pasar de escena, la marca «▶» sigue a la que suena
      if (curView === 'escenas') document.querySelectorAll('.clip').forEach(el => { const s = +el.dataset.s, t = +el.dataset.t, pl = T.play[t]; const bar = el.querySelector('.bar'); if (pl && pl.s === s) { const L = clipBeats(clipOf(s, t)); bar.style.width = (((b0 - pl.start) % L + L) % L / L * 100) + '%'; } else if (bar.style.width !== '0px') bar.style.width = '0'; });
      if (curView === 'editar') drawEd();
    }
    if (curView === 'loops' && (prev.src || (T.playing && loopTracks().some(t => T.play[t])))) drawLoop();
    if (curView === 'mezcla' && mixer) meters();
  }

  /* ============ ESCENAS ============ */
  function clipLabel(c) {
    if (!c) return '';
    if (c.loop) { const l = loopById(c.loop); return l ? l.bars + 'c' + (l.pitch ? ' · ' + (l.pitch > 0 ? '+' : '') + l.pitch : '') : '?'; }
    return (c.laps ? '◐ ' : '') + (c.src ? '♫' : '♪') + (c.notes || []).length + ' · ' + (c.steps ? c.steps + ' pasos' : c.bars + 'c');
  }
  let gridSig = '', gridDown = false;
  const playSig = () => TRS.map(t => { const p = T.play[t], q = T.q[t]; return (T.playing && p ? p.s : '-') + (q ? 'q' + q.s : ''); }).join('|');
  $('grid').addEventListener('pointerdown', () => { gridDown = true; }); ['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, () => { gridDown = false; }));
  function renderGrid() {
    gridSig = playSig(); const g = $('grid'); g.replaceChildren();
    const hd = document.createElement('div'); hd.className = 'gh'; hd.textContent = 'Escena'; g.appendChild(hd);
    TRS.forEach(t => { const R = TRK(t), h = document.createElement('button'); h.className = 'gh'; h.textContent = R.short + ' ▾'; h.style.setProperty('--tc', R.col); h.title = 'Elegir el instrumento de la pista ' + (t + 1); h.onclick = () => instDialog(t); g.appendChild(h); });
    S.scenes.forEach((sc, s) => {
      const b = document.createElement('button'); b.className = 'scn' + (T.playing && T.play.some(p => p && p.s === s) ? ' on' : '');
      b.innerHTML = '<span>▶ ' + esc(sc.name) + '</span><small>×' + (sc.reps || 1) + ' · ' + sceneBeats(s) / 4 + 'c' + (sc.bpm ? ' · ' + String(sc.bpm).replace('.', ',') : '') + (hasVoz() && sc.v && sc.v[1] ? ' · voz' : '') + '</small>';
      let lp = 0; b.onclick = () => { if (lp === -1) { lp = 0; return; } launchScene(s).catch(e => reportError('lanzar escena', e)); }; b.oncontextmenu = e => { e.preventDefault(); lp = -1; sceneMenu(s); };
      b.onpointerdown = () => { lp = setTimeout(() => { lp = -1; sceneMenu(s); }, 550); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (lp > 0) { clearTimeout(lp); lp = 0; } };
      g.appendChild(b);
      TRS.forEach(t => {
        const R = TRK(t), c = clipOf(s, t), e = document.createElement('button'), pl = T.play[t], q = T.q[t];
        e.className = 'clip' + (c ? ' has' : '') + (sel.s === s && sel.t === t ? ' sel' : '') + (pl && pl.s === s ? ' play' : '') + (q && q.s === s ? ' q' : '');
        e.dataset.s = s; e.dataset.t = t; if (c) e.style.background = R.col + (pl && pl.s === s ? 'ee' : '88');
        const nm = c ? (c.loop ? ((loopById(c.loop) || {}).name || 'Loop') : (c.name || sc.name)) : '';
        e.innerHTML = c ? '<span>' + (pl && pl.s === s ? '▶ ' : '') + esc(nm) + '</span><em>' + clipLabel(c) + '</em><i class="bar"></i>' : '<i class="bar"></i><em>' + (isLoopT(t) ? '〰' : '+') + '</em>';
        e.onclick = () => { const was = sel.s === s && sel.t === t; sel = { s, t }; if (c && was) launchClip(s, t).catch(e2 => reportError('lanzar clip', e2)); renderGrid(); };
        let hp = 0; e.addEventListener('pointerdown', () => { hp = setTimeout(() => { hp = -1; clipMenu(s, t); }, 550); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) e.addEventListener(n, () => { if (hp > 0) clearTimeout(hp); }); e.oncontextmenu = ev => { ev.preventDefault(); if (hp > 0) clearTimeout(hp); clipMenu(s, t); };
        const oc = e.onclick; e.onclick = () => { if (hp === -1) { hp = 0; return; } oc(); };
        e.ondblclick = () => { sel = { s, t }; if (isLoopT(t)) { if (c) curLoop = c.loop; show('loops'); } else show('editar'); };
        g.appendChild(e);
      });
    });
    const sp = document.createElement('div'); g.appendChild(sp);
    TRS.forEach(t => { const b = document.createElement('button'); b.className = 'stopb'; b.textContent = '■'; b.title = 'Parar ' + TRK(t).name; b.onclick = () => stopTrack(t); g.appendChild(b); });
    const c = clipOf(sel.s, sel.t); $('selInfo').textContent = S.scenes[sel.s].name + ' · ' + TRK(sel.t).name + (c ? ' — otro toque: suena · dos toques: editar · mantén un clip o una escena: opciones' : ' — vacío') + ' · toca el nombre de una pista para cambiar su instrumento';
  }
  /* ---- opciones de un clip: copiar, mover, vueltas en las que suena, a la mitad o al doble ---- */
  const cloneClip = c => JSON.parse(JSON.stringify(c));
  function timeClip(c, f) {   // f = 2: a la mitad de velocidad (dura el doble) · f = 0.5: al doble
    if (!c || c.loop || !c.notes) return false; const L = clipBeats(c), nl = L * f;
    if (f > 1) { if (nl > 32 || (c.steps && c.steps * f > 64)) return false; c.notes = c.notes.map(n => Object.assign({}, n, { t: n.t * 2, d: n.d * 2 })); if (c.steps) c.steps *= 2; else c.bars = nl / 4; }
    else { const h = c.notes.map(n => Object.assign({}, n, { t: n.t / 2, d: Math.max(0.1, n.d / 2) })); c.notes = c.steps ? h : h.concat(h.map(n => Object.assign({}, n, { t: n.t + L / 2 }))); if (c.steps) { if (c.steps % 2) return false; c.steps /= 2; } }
    delete c.g; return true;
  }
  let clipBuf = null;
  function clipMenu(s, t) {
    const cls = k => k === 'loop' || k === 'pads' || k === 'drums' ? k : 'mel', c = clipOf(s, t), sc = S.scenes[s], k = ck(t), okPaste = clipBuf && cls(clipBuf.kind) === cls(kindOf(t)); sel = { s, t };
    dialog('<h2>' + TRK(t).name + ' · «' + esc(sc.name) + '»</h2><div class="bgrp c3"><button id="cmCopy">Copiar</button><button id="cmCut">Mover</button><button id="cmPaste">Pegar aquí</button><button id="cmNext">Repetir en la siguiente</button><button id="cmAll">Copiar a todas</button><button id="cmDel">Vaciar</button></div>' + (isLoopT(t) || isPads(t) ? '' : '<div class="bgrp c2"><button id="cmNew">🎲 Otra versión de este clip</button><button id="cmNewS">🎲 ' + TRK(t).name + ' en toda la canción</button></div>') +
      (c ? '<label class="f">Suena en estas vueltas de la escena (×' + (sc.reps || 1) + ')<select id="cmLap">' + Object.entries(LAPS).map(([v, n]) => '<option value="' + v + '"' + (v === (c.laps || '') ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' + (c.loop ? '' : '<div class="bgrp c2"><button id="cmHalf">A la mitad de velocidad</button><button id="cmDbl">Al doble de velocidad</button></div>') : '') + '<button id="cmOk" class="on">Hecho</button>');
    const done = m => { closeDlg(); renderGrid(); save(); if (m) toast(m); }, on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
    for (const id of ['cmCopy', 'cmCut', 'cmNext', 'cmAll', 'cmDel']) $(id).disabled = !c; $('cmPaste').disabled = !okPaste;
    on('cmCopy', () => { clipBuf = { kind: kindOf(t), c: cloneClip(c) }; done('Copiado: mantén otra casilla y «Pegar aquí»'); });
    on('cmCut', () => { clipBuf = { kind: kindOf(t), c: cloneClip(c), from: { sc, k } }; done('Mantén la casilla de destino y «Pegar aquí»'); });
    on('cmPaste', () => { sc.clips[k] = cloneClip(clipBuf.c); if (clipBuf.from) { const f = clipBuf.from; if (!(f.sc === sc && f.k === k)) delete f.sc.clips[f.k]; clipBuf.from = null; } done('Pegado'); });
    on('cmNext', () => { if (!S.scenes[s + 1]) S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); S.scenes[s + 1].clips[k] = cloneClip(c); done('Puesto en «' + S.scenes[s + 1].name + '»'); });
    on('cmAll', () => { if (!confirm('¿Poner este clip en todas las escenas que tienen música?')) return; S.scenes.forEach((x, i) => { if (TRS.some(q => clipOf(i, q))) x.clips[k] = cloneClip(c); }); done('Copiado a todas'); });
    on('cmDel', () => { delete sc.clips[k]; done(); });
    on('cmNew', () => { closeDlg(); regenSay(t, { dice: true, scenes: [s] }); }); on('cmNewS', () => { closeDlg(); regenSay(t, { dice: true }); });
    if (c) $('cmLap').onchange = () => { if ($('cmLap').value) c.laps = $('cmLap').value; else delete c.laps; if ($('cmLap').value && (sc.reps || 1) < 2) toast('Esta escena solo da una vuelta: sube «Vueltas» en su menú para notarlo'); renderGrid(); save(); };
    on('cmHalf', () => { const n = cloneClip(c); if (!timeClip(n, 2)) return toast('El clip ya es demasiado largo'); sc.clips[k] = n; done('A la mitad de velocidad'); });
    on('cmDbl', () => { const n = cloneClip(c); if (!timeClip(n, 0.5)) return toast('No se puede partir este clip'); sc.clips[k] = n; done('Al doble de velocidad'); });
    on('cmOk', () => done());
  }
  function sceneMenu(s) {
    const sc = S.scenes[s];
    dialog('<h2>Escena «' + esc(sc.name) + '»</h2><div class="row"><label class="f">Nombre<input type="text" id="snN" value="' + esc(sc.name) + '"></label><label class="f sm">Vueltas<select id="snR">' + [...new Set([1, 2, 3, 4, 6, 8, sc.reps || 1])].sort((a, b) => a - b).map(v => '<option' + (v === (sc.reps || 1) ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label><label class="f sm">Tempo<input type="number" id="snB" min="40" max="240" step="0.1" value="' + (sc.bpm || '') + '" placeholder="' + S.bpm + '"></label></div>' +
      '<div class="bgrp c3"><button id="snSw"' + (sc.sw ? ' class="on"' : '') + '>Golpe al revés al acabar</button><button id="snHalf">A la mitad</button><button id="snDbl">Al doble</button></div>' +
(hasVoz() ? '<div class="row"><label class="f">Voz<select id="snT"><option value="">Sin voz</option>' + S.voces.map(v => '<option value="' + v.id + '"' + (sc.v && sc.v[1] && sc.v[2] === v.id ? ' selected' : '') + '>' + esc(v.name) + '</option>').join('') + '</select></label><label class="f sm">Desde su compás<input type="number" id="snV" min="1" value="' + (sc.v && sc.v[1] ? sc.v[0] + 1 : 1) + '"></label></div>' : '') +
      '<div class="bgrp c3"><button id="snOk" class="on">Hecho</button><button id="snDup">Duplicar</button><button id="snDel">Borrar</button><button id="snUp">↑ Subir</button><button id="snDn">↓ Bajar</button></div>');
    $('snOk').onclick = () => { sc.name = $('snN').value || sc.name; sc.reps = +$('snR').value; { const b = +$('snB').value, o = sc.bpm; if (b >= 40 && b <= 240 && Math.abs(b - S.bpm) > 0.01) sc.bpm = Math.round(b * 10) / 10; else delete sc.bpm; if (o !== sc.bpm && T.playing) { if (curScene() === s) { const now = actx.currentTime, k = beatOf(now); T.tm = [{ b: k, t: now, bpm: bpmOf(s) }]; clockSet(T.tm[0]); } songTempo(); } }
      if ($('snT')) { const v = S.voces.find(x => x.id === $('snT').value), k = Math.max(1, Math.round(+$('snV').value || 1)); sc.v = v ? [Math.min(v.bars, k) - 1, sceneBeats(s) / 4 * sc.reps, v.id] : [0, 0]; vozPrep([s]).catch(() => {}); } closeDlg(); renderGrid(); save(); };
    $('snSw').onclick = () => { if (sc.sw) delete sc.sw; else sc.sw = 1; $('snSw').classList.toggle('on', !!sc.sw); save(); };
    const half = f => { const n = {}; let k = 0; for (const t of TRS) { const c = clipOf(s, t); if (!c || c.loop) continue; const x = cloneClip(c); if (!timeClip(x, f)) return toast(f > 1 ? 'Algún clip ya es demasiado largo' : 'Algún clip no se puede partir'); n[ck(t)] = x; k++; } if (!k) return toast('La escena no tiene notas'); Object.assign(sc.clips, n); closeDlg(); renderGrid(); save(); toast(f > 1 ? 'Escena a la mitad de velocidad' : 'Escena al doble de velocidad'); };
    $('snHalf').onclick = () => half(2); $('snDbl').onclick = () => half(0.5);
    $('snDup').onclick = () => { S.scenes.splice(s + 1, 0, JSON.parse(JSON.stringify(sc))); S.scenes[s + 1].name += ' (copia)'; closeDlg(); renderGrid(); save(); };
    $('snDel').onclick = () => { if (S.scenes.length < 2 || !confirm('¿Borrar la escena «' + sc.name + '»?')) return; S.scenes.splice(s, 1); sel.s = Math.min(sel.s, S.scenes.length - 1); closeDlg(); renderGrid(); save(); };
    $('snUp').onclick = () => { if (s < 1) return; S.scenes.splice(s - 1, 0, S.scenes.splice(s, 1)[0]); closeDlg(); renderGrid(); save(); };
    $('snDn').onclick = () => { if (s >= S.scenes.length - 1) return; S.scenes.splice(s + 1, 0, S.scenes.splice(s, 1)[0]); closeDlg(); renderGrid(); save(); };
  }
  $('sceneAdd').onclick = () => { S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); renderGrid(); save(); };
  $('toGen').onclick = () => show('generar');

  /* ============ TONO: transportar la canción, la escena o el clip sin volver a generar ============ */
  // La tonalidad de partida es la del proyecto (S.root/S.scale). La batería y los loops no cambian.
  // Al cambiar de escala, cada nota va al mismo grado de la escala nueva (las cromáticas conservan su distancia al grado).
  let tpUndo = null;
  const keyName = (r, sc) => DH.NOTA[r] + ' ' + DH.SCALES[sc].name.toLowerCase();
  function mapPc(pc, a, b) {
    if (a === b) return pc; const A = DH.SCALES[a].st, B = DH.SCALES[b].st;
    if (A.length === B.length) { let i = A.length - 1; while (i > 0 && A[i] > pc) i--; return B[i] + (pc - A[i]); }
    let best = B[0], bd = 99; for (const x of B) { const d = Math.min(Math.abs(x - pc), 12 - Math.abs(x - pc)); if (d < bd) { bd = d; best = x; } } return best;
  }
  function tpDelta(st) { return ((st.root - S.root + 6) % 12 + 12) % 12 - 6 + 12 * st.oct; }
  function tpPitch(p, st) { const rel = p - S.root, o = Math.floor(rel / 12), pc = rel - o * 12; return Math.max(0, Math.min(127, S.root + tpDelta(st) + o * 12 + mapPc(pc, S.scale, st.scale))); }
  function tpClips(list, st) { for (const c of list) { const ok = c.g && c.g.h === DH.gen.hash(c.notes), d = ((st.root - S.root) % 12 + 12) % 12; for (const n of c.notes) n.p = tpPitch(n.p, st); if (c.g) { c.g.r = st.root; c.g.k = st.scale; if (c.g.ch) c.g.ch = c.g.ch.map(x => Object.assign({}, x, { r: (x.r + d) % 12 })); if (ok) c.g.h = DH.gen.hash(c.notes); } } }
  function tpTargets(scope) {
    const out = [], tracks = TRS.filter(melodic);
    const scenes = scope === 'song' ? S.scenes.map((_, s) => s) : [sel.s];
    for (const s of scenes) for (const t of (scope === 'clip' ? [sel.t] : tracks)) { const c = clipOf(s, t); if (c && c.notes && !c.loop && melodic(t)) out.push(c); }
    return out;
  }
  // loops de audio afectados: [ {s, t, lp} ] de las escenas del ámbito
  function tpLoops(scope) {
    const out = []; if (scope === 'clip' && !isLoopT(sel.t)) return out;
    const scenes = scope === 'song' ? S.scenes.map((_, s) => s) : [sel.s], tracks = scope === 'clip' ? [sel.t] : loopTracks();
    for (const s of scenes) for (const t of tracks) { const c = clipOf(s, t), lp = c && c.loop && loopById(c.loop); if (lp) out.push({ s, t, lp }); }
    return out;
  }
  function tonoDialog(scope0) {
    const c = clipOf(sel.s, sel.t), canClip = !!(c && (melodic(sel.t) || isLoopT(sel.t)));
    const st = { scope: scope0 === 'clip' && !canClip ? 'scene' : scope0 || 'song', root: S.root, scale: S.scale, oct: 0, loops: true };
    const draw = () => {
      const d = tpDelta(st), n = tpTargets(st.scope).reduce((a, c2) => a + c2.notes.length, 0), nl = new Set(tpLoops(st.scope).map(x => x.lp.id)).size;
      dialog('<h2>♯ Tono</h2><div class="bgrp c3">' +
        [['song', 'Canción'], ['scene', 'Escena «' + esc(S.scenes[sel.s].name) + '»'], ['clip', canClip ? esc(TRK(sel.t).name) + ' de «' + esc(S.scenes[sel.s].name) + '»' : 'Clip']].map(([k, l]) => '<button data-sc="' + k + '"' + (st.scope === k ? ' class="on"' : '') + (k === 'clip' && !canClip ? ' disabled' : '') + '>' + l + '</button>').join('') + '</div>' +
        '<div class="row"><label class="f sm">Tono<select id="tpR">' + DH.NOTA.map((x, i) => '<option value="' + i + '"' + (i === st.root ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
        '<label class="f">Escala<select id="tpS">' + DH.SCALES.map((x, i) => '<option value="' + i + '"' + (i === st.scale ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></label></div>' +
        '<div class="bgrp c4"><button id="tpDn">− semitono</button><button id="tpUp">+ semitono</button><button id="tpOd">Octava −</button><button id="tpOu">Octava +</button></div>' +
        (nl ? '<button id="tpLoops"' + (st.loops ? ' class="on"' : '') + '>' + (st.loops ? '✓ ' : '') + 'Cambiar también ' + (nl === 1 ? 'el loop de audio' : 'los ' + nl + ' loops de audio') + '</button>' : '') +
        '<p class="note" style="margin:0">' + keyName(S.root, S.scale) + ' → <b style="color:var(--ink)">' + keyName(st.root, st.scale) + '</b> · ' + (d > 0 ? '+' : '') + d + ' semitonos · ' + n + ' notas' + (nl && st.loops ? ' y ' + nl + (nl === 1 ? ' loop' : ' loops') + (st.scale !== S.scale ? ' (al audio solo se le cambia el tono, no la escala)' : '') : '') + '. La batería y los pads no cambian.</p>' +
        '<div class="bgrp c3"><button id="tpOk" class="on"' + (n || (nl && st.loops) ? '' : ' disabled') + '>Aplicar</button><button id="tpUndo"' + (tpUndo ? '' : ' disabled') + '>Deshacer</button><button id="tpX">Cerrar</button></div>');
      $('dlgIn').querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { st.scope = b.dataset.sc; draw(); });
      $('tpR').onchange = () => { st.root = +$('tpR').value; draw(); }; $('tpS').onchange = () => { st.scale = +$('tpS').value; draw(); };
      $('tpUp').onclick = () => { st.root = (st.root + 1) % 12; if (tpDelta(st) === -6) st.oct++; draw(); };
      $('tpDn').onclick = () => { st.root = (st.root + 11) % 12; if (tpDelta(st) === 5) st.oct--; draw(); };
      $('tpOu').onclick = () => { st.oct++; draw(); }; $('tpOd').onclick = () => { st.oct--; draw(); };
      $('tpX').onclick = closeDlg;
      if ($('tpLoops')) $('tpLoops').onclick = () => { st.loops = !st.loops; draw(); };
      $('tpUndo').onclick = () => { if (!tpUndo) return; const u = JSON.parse(tpUndo); S.scenes.forEach((sc, i) => sc.clips = u.clips[i]); S.loops = u.loops; S.root = u.root; S.scale = u.scale; S.loopKey = u.loopKey; S.useLoopChords = u.useLoopChords; S.loops.forEach(touchLoop); tpUndo = null; afterTono('Tono deshecho'); };
      $('tpOk').onclick = () => {
        const list = tpTargets(st.scope), ll = st.loops ? tpLoops(st.scope) : []; if (!list.length && !ll.length) return;
        tpUndo = JSON.stringify({ clips: S.scenes.map(sc => sc.clips), loops: S.loops, root: S.root, scale: S.scale, loopKey: S.loopKey, useLoopChords: S.useLoopChords });
        const d = tpDelta(st);
        tpClips(list, st);
        // loops: el mismo cambio en semitonos; si el loop suena también fuera del ámbito, se hace una copia (mismo audio) para estas escenas
        const done = new Map();
        for (const x of ll) {
          if (!done.has(x.lp.id)) {
            const inScope = new Set(ll.filter(y => y.lp.id === x.lp.id).map(y => y.s + ':' + y.t));
            const elsewhere = S.scenes.some((_, s) => TRS.some(t => { const c3 = clipOf(s, t); return c3 && c3.loop === x.lp.id && !inScope.has(s + ':' + t); }));
            let lp = x.lp;
            if (elsewhere) { lp = Object.assign(JSON.parse(JSON.stringify(x.lp)), { id: newLoopId(), name: x.lp.name + ' ' + (d > 0 ? '+' : '') + d }); S.loops.push(lp); }
            lp.pitch = Math.max(-24, Math.min(24, (lp.pitch || 0) + d)); touchLoop(lp); done.set(x.lp.id, lp);
          }
          S.scenes[x.s].clips[ck(x.t)] = { loop: done.get(x.lp.id).id };
        }
        const msg = (st.scope === 'song' ? 'Canción' : st.scope === 'scene' ? 'Escena «' + S.scenes[sel.s].name + '»' : 'Clip') + ' en ' + keyName(st.root, st.scale) + (ll.length ? ' (con ' + done.size + (done.size === 1 ? ' loop)' : ' loops)') : '');
        if (st.scope === 'song') {
          if (S.loopKey && S.useLoopChords && ll.length && st.scale === S.scale) { const k = S.loopKey; k.root = ((k.root + d) % 12 + 12) % 12; k.chords = k.chords.map(c4 => ({ r: ((c4.r + d) % 12 + 12) % 12, m: c4.m })); }
          else if (S.loopKey && S.useLoopChords) S.useLoopChords = false;
          S.root = st.root; S.scale = st.scale;
        }
        afterTono(msg); prepareAll().catch(() => {});
      };
    };
    draw();
  }
  function afterTono(msg) { closeDlg(); renderGrid(); renderPads(); fillGen(); if (curView === 'editar') edLayout(); if (curView === 'loops') renderLoops(); save(); toast(msg); }
  $('tonoBtn').onclick = () => tonoDialog('song');
  $('lwBar').onclick = () => setWait(false); $('lwEnd').onclick = () => setWait(true); showWait();
  $('songLoop').onclick = () => setLoopSong(!S.loopSong);
  $('songPlay').onclick = async () => { const first = S.scenes.findIndex((_, s) => TRS.some(t => clipOf(s, t))); if (first < 0) { toast('No hay clips: genera una canción en «Generar»'); return; } if (T.playing) stopAll(); try { await launchScene(first, true); } catch (e) { reportError('canción', e); } };

  /* ============ PADS ============ */
  const KEYS = ['z', 'x', 'c', 'v', 'a', 's', 'd', 'f', 'q', 'w', 'e', 'r', '1', '2', '3', '4'];
  let padT = 0, padOct = 0, padBank = 0; const padEls = [];
  const padTracks = () => TRS.filter(t => !isLoopT(t));
  function padNotes(t) {
    const k = kindOf(t); if (k === 'drums') return DH.DRUM_PADS; if (k === 'pads') return Array.from({ length: 16 }, (_, i) => 36 + 16 * padBank + i);
    const st = DH.SCALES[S.scale].st; let base = (k === 'bass' ? 24 : k === 'gtr' ? 40 : k === 'synth' ? 48 : 60) + S.root + 12 * padOct; if (k === 'bass' && base < 26) base += 12;
    const out = []; for (let i = 0; i < 16; i++) out.push(base + 12 * Math.floor(i / st.length) + st[i % st.length]); return out;
  }
  function renderPadTop() {
    const w = $('padTrack'); w.replaceChildren(); if (isLoopT(padT)) padT = 0;
    padTracks().forEach(t => { const R = TRK(t), b = document.createElement('button'); b.textContent = R.name; b.style.setProperty('--tc', R.col); b.classList.toggle('on', t === padT); b.onclick = () => { padT = t; renderPadTop(); renderPads(); }; w.appendChild(b); });
    w.style.gridTemplateColumns = 'repeat(' + padTracks().length + ',minmax(0,1fr))';
  }
  function renderPads() {
    const g = $('pads'); g.replaceChildren(); padEls.length = 0; const ns = padNotes(padT), R = TRK(padT), dr = isDr(padT), pk = isPads(padT) ? S.tracks[padT].snd.pads || [] : null; g.style.setProperty('--tc', R.col);
    for (let r = 3; r >= 0; r--) for (let c = 0; c < 4; c++) {
      const k = r * 4 + c, n = ns[k], e = document.createElement('button'); e.className = 'pad' + (!dr && !pk && k % DH.SCALES[S.scale].st.length === 0 ? ' root' : '');
      const pd = pk && pk[n - 36]; e.innerHTML = pk ? '<b>' + esc(pd ? pd.n || 'Pad ' + (n - 35) : '') + '</b><small>' + (pd ? 'ABCD'[padBank] + (k + 1) : '') + '</small><u>' + KEYS[k].toUpperCase() + '</u>' : '<b>' + esc(dr ? (DH.NOTE_NAMES[n] || n) : DH.noteName(n)) + '</b><small>' + (dr ? n : '') + '</small><u>' + KEYS[k].toUpperCase() + '</u>';
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); padDown(k, 'p' + ev.pointerId, 0.85); });
      e.addEventListener('pointerup', ev => padUp('p' + ev.pointerId)); e.addEventListener('pointercancel', ev => padUp('p' + ev.pointerId)); e.addEventListener('pointerleave', ev => padUp('p' + ev.pointerId));
      padEls[k] = e; g.appendChild(e);
    }
    $('padInfo').textContent = pk ? 'Banco ' + 'ABCD'[padBank] : dr ? S.drums.kitName || 'Bedroom Drummer' : DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name.toLowerCase() + ' · oct ' + (padOct > 0 ? '+' : '') + padOct;
    $('padRec').classList.toggle('on', recOn);
  }
  $('octDn').onclick = () => { if (isPads(padT)) padBank = Math.max(0, padBank - 1); else padOct = Math.max(-2, padOct - 1); renderPads(); };
  $('octUp').onclick = () => { if (isPads(padT)) padBank = Math.min(3, padBank + 1); else padOct = Math.min(2, padOct + 1); renderPads(); };
  document.querySelectorAll('#padRoll button').forEach(b => b.onclick = () => { rollN = +b.dataset.r; document.querySelectorAll('#padRoll button').forEach(x => x.classList.toggle('on', x === b)); });
  $('padRec').onclick = () => { recOn = !recOn; $('rec').classList.toggle('on', recOn); renderPads(); toast(recOn ? 'Grabar notas: con la escena sonando, lo que toques entra en el clip' : 'Grabación de notas apagada'); };
  const held = new Map();
  // redoble: mientras se mantiene un pad, golpes seguidos cada vez más fuertes, en la rejilla si suena la música
  let rollN = 0; const rolls = new Map();
  function rollStart(t, n, who) {
    const o = { i: 0, last: null }; rolls.set(who, o); const step1 = () => { if (!rolls.has(who) || !actx) return; const now = actx.currentTime, D = 0.25 / rollN; if (T.playing) { let b = o.last == null ? Math.ceil(beatOf(now + 0.01) / D - 1e-6) * D : o.last + D; while (timeOf(b) < now + 0.09) { if (timeOf(b) >= now - 0.01) hitRoll(timeOf(b), D * spbAt(b), b); o.last = b; b += D; } } else { let x = o.last == null ? now + 0.005 : o.last + D * spb(); while (x < now + 0.09) { hitRoll(x, D * spb()); o.last = x; x += D * spb(); } } o.tm = setTimeout(step1, 25); };
    const hitRoll = (at, dur, b) => { const v = Math.min(0.95, 0.44 + 0.5 * Math.min(1, o.i / (4 * rollN))); o.i++; const e = ENG[t]; if (e && e.drums) e.drums.noDecode = false; fire(t, { p: n, v }, at, dur * 0.9); if (b != null && recOn && T.play[t]) { const c = clipOf(T.play[t].s, t), L = c && clipBeats(c), pos = c ? Math.round((((b - T.play[t].start) % L + L) % L) * 96) / 96 : 0; if (c && c.notes && !c.notes.some(x => x.p === n && Math.abs(x.t - pos) < 0.01)) { c.notes.push({ t: pos, d: 0.25 / rollN, p: n, v }); c.notes.sort((x, y) => x.t - y.t); } } }; step1();
  }
  function rollStop(who) { const o = rolls.get(who); if (!o) return false; clearTimeout(o.tm); rolls.delete(who); if (recOn) { renderGrid(); save(); } return true; }
  async function padDown(k, who, v) {
    try { await ensureAudio(); } catch (e) { return; }
    const n = padNotes(padT)[k]; if (n == null) return; if (rollN && who[0] !== 'm') rollStart(padT, n, who); else playNoteNow(padT, n, v, who);
    const el = padEls[k]; if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 120); }
  }
  function playNoteNow(t, n, v, who, noRec) {
    if (!BRG.told && brOn() && T.playing) { BRG.told = true; toast('Con la canción sonando, los pads tardan un poco más. Para tocar encima: «Sonidos › Audio del dispositivo › Sonido nativo de Android»'); }
    const now = actx.currentTime, e = ENG[t]; if (!e) return;
    if (e.drums) e.drums.hit(n, v, now);
    else if (e.dhs) e.dhs.on(now, n, v, 900 + n % 90); else if (e.smp) e.smp.noteOn(n, v, now, 30); else if (e.kit) e.kit.hit(n, v, now, 30);
    else if (e.bass) e.bass.on(now, 0, n, v, 900);
    else if (e.fb) e.fb.noteOn(n, v, now, 0.4);
    else if (e.synth) held.set(who + 'v', e.synth.noteOn(n, v, now, 30));
    const rec = noRec ? null : recNote(t, n, v); held.set(who, { t, n, rec, t0: now });
  }
  function padUp(who) {
    if (rollStop(who)) return; const h = held.get(who); if (!h) return; held.delete(who); const now = actx.currentTime, e = ENG[h.t];
    if (e && e.bass) e.bass.off(now, h.n, 900); if (e && e.dhs) e.dhs.off(now, 900 + h.n % 90); if (e && e.smp) e.smp.off(h.n, now); if (e && e.kit) e.kit.off(h.n, now);
    const v = held.get(who + 'v'); if (v && e && e.synth) { e.synth.release(v, now); held.delete(who + 'v'); }
    if (h.rec && !isDr(h.t)) { const d = Math.max(0.25, Math.round((now - h.t0) / spbAt() / 0.25) * 0.25); h.rec.d = Math.min(d, 16); renderGrid(); save(); }
  }
  function recNote(t, n, v) {
    if (!recOn || !T.playing || isLoopT(t)) return null;
    let pl = T.play[t]; const b = beatOf(heardT());
    if (!pl) { const s = sel.s; if (!clipOf(s, t)) S.scenes[s].clips[ck(t)] = setLen({ notes: [] }, edLen()); pl = T.play[t] = { s, start: Math.floor(b / 4) * 4 }; }
    const c = clipOf(pl.s, t), L = clipBeats(c); let pos = Math.round((((b - pl.start) % L + L) % L) / 0.25) * 0.25; if (pos >= L) pos = 0;
    if (c.notes.some(x => x.p === n && Math.abs(x.t - pos) < 0.01)) return null;
    const note = { t: pos, d: 0.25, p: n, v }; c.notes.push(note); c.notes.sort((a, b2) => a.t - b2.t); return note;
  }
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !/^(TEXTAREA)$/.test(e.target.tagName) && !(e.target.tagName === 'INPUT' && /^(text|number|url|password|search)$/.test(e.target.type))) { e.preventDefault(); if (!e.repeat || HI.i) hiGo(/y/i.test(e.key) || e.shiftKey ? 1 : -1); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Space') { e.preventDefault(); T.playing ? stopAll() : launchScene(sel.s); return; }
    const k = KEYS.indexOf(e.key.toLowerCase()); if (k >= 0 && curView === 'pads') padDown(k, 'k' + e.key, 0.85);
  });
  document.addEventListener('keyup', e => { const k = KEYS.indexOf(e.key.toLowerCase()); if (k >= 0) padUp('k' + e.key); });
  /* ============ SINCRONÍA: reloj MIDI y Ableton Link (dh-sync.js) ============ */
  // hora del audio ↔ performance.now(): lo que se programa en ctxAt(p) se oye en p
  let avOff = null; const avTick = () => { if (!actx || actx.state !== 'running') return; let c, p; const o = actx.getOutputTimestamp && actx.getOutputTimestamp(); if (o && o.contextTime > 0 && o.performanceTime > 0 && Math.abs(o.performanceTime - performance.now()) < 500) { c = o.contextTime; p = o.performanceTime; } else { c = actx.currentTime - (actx.outputLatency || 0) - (actx.baseLatency || 0); p = performance.now(); } const d = c * 1000 - p; avOff = avOff == null || Math.abs(d - avOff) > 40 ? d : avOff + (d - avOff) * 0.08; };
  setInterval(avTick, 100); const ctxAt = p => { if (avOff == null) avTick(); return (p + (avOff || 0) + SY.set.ms) / 1000; }, perfAt = c => { if (avOff == null) avTick(); return c * 1000 - (avOff || 0) - SY.set.ms; };
  const saveSync = () => { try { localStorage.setItem('dh_sync', JSON.stringify(SY.set)); } catch (e) {} };
  let midiOk = false;
  function setupMidi() {
    const MP = DH.midiPorts; if (midiOk || !MP || !MP.ok()) return; midiOk = true; MP.cb = midiMsg; MP.onports = () => { MP.hook(); fillSync(); }; MP.init().then(() => { MP.hook(); fillSync(); }).catch(() => { midiOk = false; });
  }
  function midiMsg(d, t, port) {
    if (d[0] >= 0xF8 || d[0] === 0xF2) { if (SY.set.mode === 'in' && (!SY.set.in || SY.set.in === port)) SY.in.msg(d, t); return; }
    const [st, n, v] = d, ty = st & 0xf0; if (ty === 0x90 && v > 0) { if (isDr(padT) && n >= 36 && n < 52 && !DH.NOTE_NAMES[n]) padDown(n - 36, 'm' + n, v / 127); else playNoteNow(padT, n, v / 127, 'm' + n); } else if (ty === 0x80 || (ty === 0x90 && v === 0)) padUp('m' + n);
  }
  // arrancar en una posición mandada desde fuera: beat = negra de la canción (o de la escena elegida), tc = hora del audio en que cae
  function extStart(beat, tc, bpm, kind) {
    if (!actx) return ensureAudio().then(() => prepareAll()).then(() => extStart(beat, tc == null ? null : tc, bpm, kind)); if (T.playing) { SY.remote = true; stopAll(); SY.remote = false; }
    const A = SY.set.what === 'scene' ? null : arrangement(), song = A && A.parts.length; let s = sel.s, st = 0; if (!song && !TRS.some(t => clipOf(s, t))) return; T.ext = kind; T.tm = [{ b: beat, t: tc, bpm }]; const from = Math.max(beat, beatOf(actx.currentTime - 0.06));
    if (song) { const off = Math.floor(beat / A.beats) * A.beats, p = A.parts.find(q => beat - off < q.start + q.len) || A.parts[0]; s = p.s; st = p.start + off; T.song = { i: s, next: st + p.len }; } else T.song = null;
    T.sched = from; T.playing = true; TRS.forEach(t => { T.play[t] = clipOf(s, t) ? { s, start: st } : null; T.q[t] = null; }); VZ.play = hasVoz() ? { s, start: st } : null; VZ.q = null; startClock(); renderGrid();
  }
  function steer(beat, p, bpm) {   // la otra máquina dice: a la hora p, la negra es «beat» y el tempo, «bpm»
    if (!T.playing || !T.ext) return; const tc = ctxAt(p), e = beat - beatOf(tc), now = actx.currentTime; SY.err = e * 60000 / bpm; if (Math.abs(e) > 0.35) { T.tm = [{ b: beat, t: tc, bpm }]; T.sched = Math.max(T.sched, beatOf(now)); step('sincronía: salto de ' + e.toFixed(2) + ' negras'); return; }
    T.tm = [{ b: beatOf(now), t: now, bpm: bpm * (1 + Math.max(-0.04, Math.min(0.04, e))) }]; const r = Math.round(bpm * 10) / 10, cur = curScene(), own = cur >= 0 && S.scenes[cur].bpm; if (Math.abs(r - S.bpm) > 0.15 && !(own && Math.abs(own - r) < 0.06)) { S.bpm = r; $('bpm').value = r; clockSet({ b: T.tm[0].b, t: T.tm[0].t, bpm: r }); }
  }
  const SY = { set: Object.assign({ mode: '', in: '', out: '', ms: 0, off: 5, ss: true, what: 'song' }, (() => { try { return JSON.parse(localStorage.getItem('dh_sync') || '{}'); } catch (e) { return {}; } })()), out: null, link: null, lb: 0, remote: false, err: 0 };
  SY.in = DH.ClockIn ? new DH.ClockIn({ base: () => S.bpm, ready: () => { ensureAudio().then(() => prepareAll()).catch(() => {}); }, start: (b, t, bpm) => extStart(b, actx ? ctxAt(t) : null, bpm, 'midi'), stop: why => { if (T.playing && T.ext === 'midi') stopAll(); if (why) toast(why); }, steer: (b, t, bpm) => { if (T.ext === 'midi') steer(b, t, bpm); } }) : null; if (SY.in) SY.in.off = SY.set.off;
  function syncStart() { if (SY.set.mode === 'out' && SY.set.out) { SY.out = new DH.ClockOut((b, t) => DH.midiPorts.send(SY.set.out, b, t)); const b = Math.max(0, T.sched); SY.out.start(b, perfAt(timeOf(b))); } }
  function syncStop() { if (SY.out) { SY.out.stop(); SY.out = null; } if (T.ext === 'link' && SY.set.ss && !SY.remote && SY.link) SY.link.setPlaying(false, performance.now()); }
  setInterval(() => { if (SY.in && SY.set.mode === 'in') SY.in.check(performance.now()); if (T.playing && T.ext === 'link' && SY.link) { const p = performance.now(); steer(SY.link.beatAt(p) - SY.lb, p, SY.link.bpm()); } }, 60);
  setInterval(() => { if (curView === 'sonidos') syncInfo(); }, 400);
  async function setSync(mode) {
    if (SY.link) { SY.link.close(); SY.link = null; } SY.set.mode = mode; saveSync(); if (mode === 'in' || mode === 'out') { setupMidi(); if (!DH.midiPorts.ok()) toast('Este navegador no tiene MIDI: usa Chrome o Edge, o la app instalada'); }
    if (mode === 'link') { const net = DH.linkNet(); if (!net) { SY.set.mode = ''; saveSync(); toast('Ableton Link necesita la app de Android o el programa de Mac o Windows: una página web no puede'); } else { await ensureAudio(); const L = new DH.Link(net); L.useSS = SY.set.ss; L.tl.mpb = Math.round(6e7 / S.bpm); L.cb = { tempo: b => { const r = Math.round(b * 10) / 10; if (!T.playing) { S.bpm = Math.max(40, Math.min(240, r)); $('bpm').value = S.bpm; applyMix(); save(); } syncInfo(); }, peers: () => syncInfo(), joined: () => { step('Link: en la sesión de otra máquina'); syncInfo(); }, startStop: (on, t) => { SY.remote = true; try { if (on && !T.playing) { const A = arrangement(), s = SY.set.what === 'scene' || !A.parts.length ? sel.s : A.parts[0].s; launchScene(s, SY.set.what !== 'scene').catch(() => {}).then(() => { SY.remote = false; }); return; } if (!on && T.playing) stopAll(); } finally { if (!on) SY.remote = false; } } }; try { await L.open(); SY.link = L; } catch (e) { SY.set.mode = ''; saveSync(); toast('No se ha podido abrir Link: ' + e.message); } } }
    fillSync();
  }
  function syncInfo() {
    const m = SY.set.mode, el = $('syInfo'); if (!el) return; let x = 'apagada', y = ''; if (m === 'link' && SY.link) { const n = SY.link.count || 0; x = 'Link · ' + SY.link.bpm().toFixed(1).replace('.', ',') + ' BPM'; y = n ? n + (n === 1 ? ' máquina o programa conectado' : ' máquinas o programas conectados') + (T.playing ? ' · desviación ' + SY.err.toFixed(1).replace('.', ',') + ' ms' : '') : 'Nadie más con Link en esta wifi todavía. Actívalo en Live (botón «Link») o en el Move.'; }
    else if (m === 'in') { const b = SY.in.avg ? 2500 / SY.in.avg : 0, live = SY.in.last && performance.now() - SY.in.last < 400; x = 'sigue el reloj MIDI'; y = live ? 'Llega a ' + b.toFixed(1).replace('.', ',') + ' BPM · irregularidad ' + SY.in.jitter().toFixed(1).replace('.', ',') + ' ms' + (T.ext === 'midi' && T.playing ? ' · desviación ' + SY.err.toFixed(1).replace('.', ',') + ' ms' : ' · dale al play en la otra máquina') : 'No llega ningún reloj: activa «MIDI Clock Out» o «Sync» en la otra máquina.'; }
    else if (m === 'out') { x = 'manda el reloj MIDI'; y = SY.set.out ? 'Manda inicio, parada, posición y tempo, también los cambios de cada escena.' : 'Elige a qué aparato.'; }
    el.textContent = x; $('syNote').textContent = y; $('syNote').hidden = !y;
  }
  function fillSync() {
    const m = SY.set.mode; document.querySelectorAll('#syMode button').forEach(b => { b.classList.toggle('on', b.dataset.m === m); b.onclick = () => setSync(b.dataset.m).catch(e => reportError('sincronía', e)); }); $('syMidi').hidden = m !== 'in' && m !== 'out'; $('syWhatL').hidden = !m || m === 'out'; $('sySS').hidden = m !== 'link'; $('syOffL').hidden = !m;
    if (m === 'in' || m === 'out') { const L = midiOk ? DH.midiPorts.list()[m] : [], s = $('syPort'); s.replaceChildren(new Option(m === 'in' ? 'Cualquiera' : L.length ? 'Elige…' : 'No hay ningún aparato MIDI', ''), ...L.map(p => new Option(p.name, p.id))); s.value = SY.set[m]; if (s.selectedIndex < 0) s.value = ''; $('syPortN').textContent = m === 'in' ? 'Llega de' : 'Se manda a'; s.onchange = () => { SY.set[m] = s.value; saveSync(); syncInfo(); }; }
    $('syWhat').value = SY.set.what; $('syWhat').onchange = () => { SY.set.what = $('syWhat').value; saveSync(); }; $('sySS').classList.toggle('on', SY.set.ss); $('sySS').onclick = () => { SY.set.ss = !SY.set.ss; if (SY.link) SY.link.useSS = SY.set.ss; saveSync(); fillSync(); };
    const r = $('syMs'); r.value = SY.set.ms; $('syMsV').textContent = (SY.set.ms > 0 ? '+' : '') + SY.set.ms + ' ms'; r.oninput = () => { SY.set.ms = +r.value; $('syMsV').textContent = (SY.set.ms > 0 ? '+' : '') + SY.set.ms + ' ms'; saveSync(); }; syncInfo();
  }

  /* ============ EDITAR ============ */
  const ED = { cw: 26, rh: 22, lw: 70, rows: [], undo: [], cond: '' };
  const edCv = $('ed'), edWrap = $('edwrap'); let clipboard = null;
  const edLen = () => { const v = $('edBars').value; return v[0] === 's' ? { bars: 1, steps: +v.slice(1) } : { bars: +v || 4, steps: 0 }; };
  function setLen(c, v) { c.bars = v.bars; if (v.steps) c.steps = v.steps; else delete c.steps; return c; }
  function edClip(create) {
    let c = clipOf(sel.s, sel.t);
    if (!c && create && !isLoopT(sel.t)) { c = S.scenes[sel.s].clips[ck(sel.t)] = setLen({ notes: [] }, edLen()); renderGrid(); }
    return c;
  }
  function edRows() {
    if (isPads(sel.t)) { const P = S.tracks[sel.t].snd.pads || [], c = edClip(), u = new Set(P.map((x, i) => x ? i : -1).filter(i => i >= 0)); if (c) for (const n of c.notes || []) u.add(n.p - 36); return [...u].sort((a, b) => b - a).map(i => ({ p: 36 + i, name: 'ABCD'[i >> 4] + (i % 16 + 1) + ' ' + ((P[i] || {}).n || ''), hi: false })); }
    if (isDr(sel.t)) return DH.DRUM_ROWS.slice().reverse().map(p => ({ p, name: DH.NOTE_NAMES[p], hi: false }));
    const kd = kindOf(sel.t), lo = kd === 'bass' ? 26 : kd === 'gtr' ? 38 : kd === 'synth' ? 45 : 48, hi = kd === 'bass' ? 57 : 88, st = DH.SCALES[S.scale].st, rows = [];
    const c = edClip(); let a = lo, b = hi; if (c) for (const n of c.notes || []) { a = Math.min(a, n.p); b = Math.max(b, n.p); }
    for (let p = b; p >= a; p--) { const d = ((p - S.root) % 12 + 12) % 12; rows.push({ p, name: DH.noteName(p), hi: st.includes(d), root: d === 0 }); }
    return rows;
  }
  function edLayout() {
    if (isLoopT(sel.t)) { sel.t = 0; } fillEdRole();
    ED.rows = edRows(); ED.lw = melodic(sel.t) ? 52 : 112; ED.rh = melodic(sel.t) ? 20 : 26;
    const c = edClip(), v = edLen(), steps = c ? Math.round(clipBeats(c) * 4) : v.steps || v.bars * 16; if (c) $('edBars').value = c.steps ? 's' + c.steps : c.bars;
    const W = ED.lw + steps * ED.cw, H = ED.rows.length * ED.rh, dpr = window.devicePixelRatio || 1;
    edCv.width = W * dpr; edCv.height = H * dpr; edCv.style.width = W + 'px'; edCv.style.height = H + 'px'; edCv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    $('edTitle').textContent = S.scenes[sel.s].name + ' · ' + TRK(sel.t).name; $('edTitle').style.color = TRK(sel.t).col;
    drawEd();
  }
  function drawEd() {
    const g = edCv.getContext('2d'), c = edClip(), W = parseFloat(edCv.style.width), H = parseFloat(edCv.style.height), sl = edWrap.scrollLeft;
    g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, W, H);
    ED.rows.forEach((r, i) => { g.fillStyle = r.root ? '#2a1820' : r.hi ? '#151922' : '#0d1015'; if (!melodic(sel.t)) g.fillStyle = i % 2 ? '#141820' : '#10131a'; g.fillRect(ED.lw, i * ED.rh, W, ED.rh); });
    const v = edLen(), steps = c ? Math.round(clipBeats(c) * 4) : v.steps || v.bars * 16;
    for (let s = 0; s <= steps; s++) { const x = ED.lw + s * ED.cw; g.fillStyle = s % 16 === 0 ? '#5a6170' : s % 4 === 0 ? '#2b313b' : '#1a1e25'; g.fillRect(x, 0, s % 16 === 0 ? 2 : 1, H); }
    if (c) {
      const col = TRK(sel.t).col;
      for (const n of c.notes || []) { const i = ED.rows.findIndex(r => r.p === n.p); if (i < 0) continue; const x = ED.lw + n.t * 4 * ED.cw, w = Math.max(4, (isDr(sel.t) ? 0.25 : n.d) * 4 * ED.cw - 2);
        g.globalAlpha = 0.45 + 0.55 * n.v; g.fillStyle = col; g.fillRect(x + 1, i * ED.rh + 2, w, ED.rh - 4); g.globalAlpha = 1; if (n.v > 0.95) { g.fillStyle = '#fff'; g.fillRect(x + 1, i * ED.rh + 2, 3, ED.rh - 4); } if (n.c) { g.fillStyle = '#101216'; g.font = '700 10px Barlow, system-ui'; g.textBaseline = 'middle'; g.fillText(n.c.join(':'), x + 3, i * ED.rh + ED.rh / 2); } }
      const pl = T.play[sel.t]; if (T.playing && pl && pl.s === sel.s) { const L = clipBeats(c), b = ((beatOf(heardT()) - pl.start) % L + L) % L; g.fillStyle = '#fff'; g.fillRect(ED.lw + b * 4 * ED.cw, 0, 2, H); }
    }
    g.fillStyle = '#1a1e25'; g.fillRect(sl, 0, ED.lw, H); g.font = '600 12px Barlow, system-ui'; g.textBaseline = 'middle';
    ED.rows.forEach((r, i) => { g.fillStyle = r.root ? '#ff8aa0' : r.hi || !melodic(sel.t) ? '#e9ecf1' : '#6d7380'; g.fillText(r.name, sl + 6, i * ED.rh + ED.rh / 2); });
  }
  edWrap.addEventListener('scroll', () => drawEd(), { passive: true });
  function edHit(e) { const r = edCv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const sl = edWrap.scrollLeft; if (x < sl + ED.lw) return null; return { st: Math.floor((x - ED.lw) / ED.cw), row: Math.floor(y / ED.rh) }; }
  const ptr = new Map(); let gest = null;
  function snapshot() { const c = edClip(); ED.undo.push(c ? JSON.stringify(c.notes) : null); if (ED.undo.length > 60) ED.undo.shift(); }
  edCv.addEventListener('pointerdown', e => {
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.size === 2) {
      if (gest && gest.changed) { const c = edClip(); const u = ED.undo.pop(); if (c && u) c.notes = JSON.parse(u); }
      if (gest && gest.lp) clearTimeout(gest.lp);
      const [a, b] = [...ptr.values()]; gest = { pinch: true, d0: Math.hypot(a.x - b.x, a.y - b.y), cw0: ED.cw, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, sl: edWrap.scrollLeft, st: edWrap.scrollTop }; drawEd(); return;
    }
    const h = edHit(e); if (!h || h.row < 0 || h.row >= ED.rows.length) return;
    gest = { x0: e.clientX, y0: e.clientY, h, moved: false, changed: false };
    gest.lp = setTimeout(() => { if (!gest || gest.moved || gest.pinch) return; const c = edClip(true); snapshot(); const p = ED.rows[h.row].p, t = h.st / 4; let n = c.notes.find(n => n.p === p && Math.abs(n.t - t) < 0.01); if (n) n.v = n.v > 0.95 ? 0.78 : 1; else c.notes.push({ t, d: 0.25, p, v: 1 }); gest.done = true; drawEd(); renderGrid(); save(); navigator.vibrate && navigator.vibrate(15); }, 450);
  });
  edCv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gest && gest.pinch && ptr.size >= 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const cw = Math.max(8, Math.min(90, gest.cw0 * d / gest.d0)); const r = edWrap.getBoundingClientRect(), fx = gest.mx - r.left;
      const ratio = cw / gest.cw0; ED.cw = cw; edLayout(); edWrap.scrollLeft = (gest.sl + fx - ED.lw) * ratio + ED.lw - fx - (mx - gest.mx); edWrap.scrollTop = gest.st - (my - gest.my); drawEd(); return;
    }
    if (!gest || gest.pinch) return;
    if (!gest.moved && Math.hypot(e.clientX - gest.x0, e.clientY - gest.y0) > 8) { gest.moved = true; clearTimeout(gest.lp); }
    if (gest.moved && !isDr(sel.t) && Math.abs(e.clientX - gest.x0) > Math.abs(e.clientY - gest.y0)) {
      const h = edHit(e); if (!h) return; const c = edClip(true), p = ED.rows[gest.h.row].p, t = gest.h.st / 4;
      if (!gest.changed) { snapshot(); gest.changed = true; if (!c.notes.find(n => n.p === p && Math.abs(n.t - t) < 0.01)) c.notes.push({ t, d: 0.25, p, v: 0.8 }); }
      const n = c.notes.find(n => n.p === p && Math.abs(n.t - t) < 0.01); if (n) n.d = Math.max(0.25, (h.st - gest.h.st + 1) / 4); drawEd(); e.preventDefault();
    }
  });
  function endPtr(e) {
    ptr.delete(e.pointerId); if (!gest) return;
    if (gest.pinch) { if (ptr.size === 0) gest = null; return; }
    clearTimeout(gest.lp);
    if (!gest.moved && !gest.done) {
      const c = edClip(true); if (c) { snapshot(); const p = ED.rows[gest.h.row].p, t = gest.h.st / 4, i = c.notes.findIndex(n => n.p === p && t >= n.t - 0.01 && t < n.t + Math.max(0.25, isDr(sel.t) ? 0.25 : n.d) - 0.01);
        if (i >= 0 && ED.cond !== '') { const n = c.notes[i]; if (ED.cond === 'x') delete n.c; else n.c = ED.cond.split(':').map(Number); } else if (i >= 0) c.notes.splice(i, 1); else { c.notes.push({ t, d: melodic(sel.t) ? 0.5 : 0.25, p, v: 0.8 }); if (actx) { playNoteNow(sel.t, p, 0.8, 'ed', true); setTimeout(() => padUp('ed'), 200); } } c.notes.sort((a, b) => a.t - b.t); }
      renderGrid(); save();
    } else if (gest.changed) { renderGrid(); save(); }
    gest = null; drawEd();
  }
  edCv.addEventListener('pointerup', endPtr);
  edCv.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); if (gest && !gest.pinch) { clearTimeout(gest.lp); gest = null; } else if (gest && ptr.size === 0) gest = null; });
  edWrap.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = edWrap.getBoundingClientRect(), fx = e.clientX - r.left, old = ED.cw; ED.cw = Math.max(8, Math.min(90, ED.cw * (e.deltaY < 0 ? 1.15 : 0.87))); const sl = edWrap.scrollLeft; edLayout(); edWrap.scrollLeft = (sl + fx - ED.lw) * ED.cw / old + ED.lw - fx; }, { passive: false });
  $('zIn').onclick = () => { ED.cw = Math.min(90, ED.cw * 1.25); edLayout(); };
  $('zOut').onclick = () => { ED.cw = Math.max(8, ED.cw / 1.25); edLayout(); };
  $('edBars').onchange = () => { const c = edClip(); if (c) { setLen(c, edLen()); renderGrid(); save(); } edLayout(); };
  // mover el clip una semicorchea (lo que sale por un lado entra por el otro)
  const edShift = d => { const c = edClip(); if (!c || !c.notes.length) return; snapshot(); const L = clipBeats(c); c.notes = c.notes.filter(n => n.t < L - 1e-6); c.notes.forEach(n => { n.t = Math.round((((n.t + d / 4) % L + L) % L) * 1e6) / 1e6; }); c.notes.sort((a, b) => a.t - b.t); renderGrid(); drawEd(); save(); };
  $('edCond').onchange = () => { ED.cond = $('edCond').value; toast(ED.cond === '' ? 'Los toques ponen y quitan notas' : ED.cond === 'x' ? 'Toca una nota: volverá a sonar siempre' : 'Toca notas: sonarán en la vuelta ' + ED.cond.replace(':', ' de cada ')); };
  $('edL').onclick = () => edShift(-1); $('edR').onclick = () => edShift(1);
  $('edUndo').onclick = () => hiGo(-1); $('edRedo').onclick = () => hiGo(1);
  $('edClear').onclick = () => { const c = edClip(); if (!c) return; if (!confirm('¿Vaciar el clip?')) return; snapshot(); c.notes = []; renderGrid(); edLayout(); save(); };
  $('edCopy').onclick = () => { const c = edClip(); if (c) { clipboard = { t: sel.t, c: JSON.parse(JSON.stringify(c)) }; toast('Clip copiado'); } };
  $('edPaste').onclick = () => { if (!clipboard) return toast('No hay nada copiado'); if (clipboard.t !== sel.t && !(melodic(clipboard.t) && melodic(sel.t))) return toast('Ese clip es de otro tipo de pista'); snapshot(); S.scenes[sel.s].clips[ck(sel.t)] = JSON.parse(JSON.stringify(clipboard.c)); renderGrid(); edLayout(); save(); };
  // rehacer el clip abierto: otra cosa que tocar (se queda apuntada en el clip) u otra versión de lo mismo
  function edRemake(dice) {
    const t = sel.t, s = sel.s; if (isLoopT(t) || isPads(t)) return toast(isPads(t) ? 'Los pads se tocan o se trocean desde «Loops»' : 'Esa pista es de loop: ve a «Loops»'); readGen(); snapshot(); const v = $('edRole').value, [n] = regen(t, { scenes: [s], dice, role: v }); if (!n) return toast('Con esa opción no sale ninguna nota'); fillEdRole(); toast(TRK(t).name + ' de «' + S.scenes[s].name + '»: ' + (dice ? 'otra versión' : v ? $('edRole').selectedOptions[0].text.toLowerCase() : 'lo de la canción'));
  }
  function fillEdRole() { const k = kindOf(sel.t), c = edClip(), e = $('edRole'), sec = secOf(S.scenes[sel.s]), r = isLoopT(sel.t) || isPads(sel.t) ? '' : roleOf(sel.t, sec), nm = r && r !== '-' ? (rolesOf(k).find(x => x[0] === r) || [])[1] : 'lo del estilo'; $('edRoleL').hidden = isLoopT(sel.t) || isPads(sel.t); e.replaceChildren(new Option('Lo de la canción (' + nm + ')', ''), optg(k === 'drums' ? 'Ritmo de otro estilo' : 'Rehacer este clip como', rolesOf(k))); e.value = c && c.g && c.g.ro || ''; }
  $('edRole').onchange = () => edRemake(false); $('edGen').onclick = () => edRemake(true);
  $('edTono').onclick = () => { if (!melodic(sel.t)) return toast('Esta pista no tiene tono: elige un clip de bajo, sinte, teclas o loop'); tonoDialog('clip'); };

  /* ============ LOOPS ============ */
  let curLoop = null; const LV = { a: 0, b: 1, undo: new Map(), mono: new Map(), ana: null };
  const prev = { src: null, t0: 0, lp: null };
  function newLoopId() { return 'L' + Date.now().toString(36) + Math.floor(Math.random() * 1e3); }
  function addLoop(audio, name, opts) {
    const id = 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); AUDIO[id] = audio;
    const lp = Object.assign({ id: newLoopId(), name: (name || 'Loop ' + (S.loops.length + 1)).slice(0, 28), audio: id, region: [0, LP.dur(audio)], bars: 2, mode: 'warp', gain: 0, ver: 1 }, opts || {});
    S.loops.push(lp); return lp;
  }
  const loopBpm = lp => lp.bars * 240 / Math.max(0.05, lp.region[1] - lp.region[0]);
  function assignLoop(s, id, on, t) { const k = ck(t), cl = S.scenes[s].clips; if (on) cl[k] = { loop: id }; else if (cl[k] && cl[k].loop === id) delete cl[k]; }
  // pista de loop para grabar o importar: la elegida si es de loop; si no, la primera; si no hay ninguna, se ofrece convertir la 4
  async function loopTrackFor() {
    if (isLoopT(sel.t)) return sel.t; const L = loopTracks(); if (L.length) return L.find(t => !clipOf(sel.s, t)) ?? L[0];
    if (!confirm('No hay ninguna pista de loop. ¿Convertir la pista 4 (' + TRK(3).name + ') en Loop?')) return -1;
    return (await setInst(3, 'loop')) ? 3 : -1;
  }
  function touchLoop(lp) { lp.ver = (lp.ver || 0) + 1; for (const k of [...loopCache.keys()]) if (k.startsWith(lp.id + '@')) loopCache.delete(k); LV.mono.delete(lp.audio + ':' + lp.ver); }
  function renderLoops() {
    const w = $('lList'); w.replaceChildren();
    if (curLoop && !loopById(curLoop)) curLoop = null; if (!curLoop && S.loops.length) curLoop = S.loops[0].id;
    S.loops.forEach(lp => { const b = document.createElement('button'); b.textContent = lp.name + ' · ' + lp.bars + 'c'; b.classList.toggle('on', lp.id === curLoop); b.onclick = () => { if (curLoop === lp.id) return renameLoop(lp); curLoop = lp.id; LV.ana = null; stopPreview(); renderLoops(); }; w.appendChild(b); });
    if (!S.loops.length) { const n = document.createElement('span'); n.className = 'note'; n.textContent = 'Graba con ● (Pocket Master o micro) o importa un audio o un vídeo.'; w.appendChild(n); }
    const lp = loopById(curLoop); ['lEdit', 'sWarp', 'sDetect'].forEach(id => $(id).hidden = !lp); $('lDel').disabled = !lp;
    $('lInfo').textContent = S.loops.length ? S.loops.length + (S.loops.length === 1 ? ' loop' : ' loops') : '';
    if (lp) { const d = LP.dur(AUDIO[lp.audio]); if (LV.lp !== lp.id) { LV.lp = lp.id; LV.a = 0; LV.b = d; } LV.b = Math.min(LV.b, d); $('lBarsN').value = lp.bars; $('lMode').value = lp.mode; $('lGain').value = lp.gain || 0; $('lPitch').value = lp.pitch || 0; renderLoopInfo(); renderLoopScenes(); requestAnimationFrame(sizeLoop); }
    $('lRecBars').value = S.loopIn.bars; $('lLat').value = S.loopIn.lat; $('lCount').value = S.loopIn.count ? '1' : '0';
  }
  function renameLoop(lp) { const n = prompt('Nombre del loop:', lp.name); if (n) { lp.name = n.slice(0, 28); renderLoops(); renderGrid(); save(); } }
  function renderLoopInfo() {
    const lp = loopById(curLoop); if (!lp) return; const rd = lp.region[1] - lp.region[0];
    $('lTempo').textContent = '≈ ' + loopBpm(lp).toFixed(1).replace('.', ',') + ' BPM · ' + rd.toFixed(2).replace('.', ',') + ' s' + (lp.mode !== 'raw' && Math.abs(loopBpm(lp) - S.bpm) > 0.3 ? ' → ' + S.bpm : '') + (lp.pitch ? ' · ' + (lp.pitch > 0 ? '+' : '') + lp.pitch + ' st' : '') + (lp.cents ? ' · ' + (lp.cents > 0 ? '+' : '') + lp.cents + ' ¢' : '');
    $('lKey').textContent = LV.ana && LV.ana.id === lp.id ? DH.NOTA[LV.ana.r.key.root] + ' ' + DH.SCALES[LV.ana.r.key.scale].name.toLowerCase() : '';
  }
  function renderLoopScenes() {
    const lp = loopById(curLoop), w = $('lScenes'); w.replaceChildren(); if (!lp) return; const L = loopTracks();
    if (!L.length) { const b = document.createElement('button'); b.textContent = 'Convertir la pista 4 en Loop'; b.onclick = () => setInst(3, 'loop').then(() => renderLoopScenes()); w.appendChild(b); return; }
    for (const t of L) {
      if (L.length > 1) { const h = document.createElement('span'); h.className = 'note'; h.style.cssText = 'width:100%;margin-top:2px'; h.textContent = TRK(t).name + ':'; w.appendChild(h); }
      S.scenes.forEach((sc, s) => { const c = clipOf(s, t), on = !!(c && c.loop === lp.id), b = document.createElement('button'); b.textContent = sc.name; b.classList.toggle('on', on);
        if (c && !on) b.title = 'Ahora suena «' + ((loopById(c.loop) || {}).name || '?') + '»';
        b.onclick = () => { assignLoop(s, lp.id, !on, t); renderLoopScenes(); renderGrid(); save(); }; w.appendChild(b); });
    }
  }
  // forma de onda
  const lcv = $('lcv'), lwrap = $('lwrap');
  function sizeLoop() { const r = lwrap.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; if (!r.width) return; lcv.width = Math.round(r.width * dpr); lcv.height = Math.round(r.height * dpr); drawLoop(); }
  function monoOf(lp) { const k = lp.audio + ':' + (lp.ver || 0); let m = LV.mono.get(k); if (!m) { m = LP.mono(AUDIO[lp.audio]); LV.mono.clear(); LV.mono.set(k, m); } return m; }
  const xOf = t => (t - LV.a) / (LV.b - LV.a) * lcv.width, tOf = x => LV.a + x / lcv.width * (LV.b - LV.a);
  function drawLoop() {
    const lp = loopById(curLoop), g = lcv.getContext('2d'), W = lcv.width, H = lcv.height, dpr = window.devicePixelRatio || 1; if (!W) return;
    g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, W, H); if (!lp || !AUDIO[lp.audio]) return;
    const a = AUDIO[lp.audio], m = monoOf(lp), sr = a.sr, x0 = xOf(lp.region[0]), x1 = xOf(lp.region[1]);
    g.fillStyle = '#f0883e22'; g.fillRect(x0, 0, x1 - x0, H);
    // rejilla de compases y tiempos dentro de la región
    const nb = lp.bars * 4, bw = (x1 - x0) / nb; for (let k = 0; k <= nb; k++) { g.fillStyle = k % 4 === 0 ? '#f0883e88' : '#ffffff1c'; g.fillRect(x0 + k * bw, 0, k % 4 === 0 ? 2 : 1, H); }
    g.fillStyle = '#e9ecf1'; const mid = H / 2, spp = (LV.b - LV.a) * sr / W;
    for (let x = 0; x < W; x++) { const i0 = Math.floor((LV.a * sr) + x * spp), i1 = Math.min(m.length, Math.floor(i0 + Math.max(1, spp))); let lo = 0, hi = 0; for (let i = Math.max(0, i0); i < i1; i += spp > 64 ? 4 : 1) { const v = m[i]; if (v < lo) lo = v; if (v > hi) hi = v; } g.fillRect(x, mid - hi * mid * 0.95, 1, Math.max(1, (hi - lo) * mid * 0.95)); }
    g.fillStyle = '#00000088'; g.fillRect(0, 0, Math.max(0, x0), H); g.fillRect(x1, 0, Math.max(0, W - x1), H);
    for (const x of [x0, x1]) { g.fillStyle = '#f0883e'; g.fillRect(x - 1.5 * dpr, 0, 3 * dpr, H); g.beginPath(); g.arc(x, 12 * dpr, 9 * dpr, 0, 7); g.fill(); }
    let ph = null;
    if (prev.src && prev.lp === lp.id) { const L = prev.dur; ph = lp.region[0] + ((actx.currentTime - prev.t0) % L + L) % L / L * (lp.region[1] - lp.region[0]); }
    else if (T.playing) { const t = loopTracks().find(t => T.play[t] && (clipOf(T.play[t].s, t) || {}).loop === lp.id); if (t != null) { const L = lp.bars * 4, b = ((beatOf(heardT()) - T.play[t].start) % L + L) % L; ph = lp.region[0] + b / L * (lp.region[1] - lp.region[0]); } }
    if (ph != null) { g.fillStyle = '#fff'; g.fillRect(xOf(ph), 0, 2 * dpr, H); }
  }
  const lptr = new Map(); let lg = null;
  lcv.addEventListener('pointerdown', e => {
    const lp = loopById(curLoop); if (!lp) return; lcv.setPointerCapture(e.pointerId);
    const r = lcv.getBoundingClientRect(), dpr = lcv.width / r.width, x = (e.clientX - r.left) * dpr; lptr.set(e.pointerId, e.clientX);
    if (lptr.size === 2) { const [p1, p2] = [...lptr.values()]; lg = { pinch: true, d0: Math.abs(p1 - p2) || 1, a: LV.a, b: LV.b, c: tOf(((p1 + p2) / 2 - r.left) * dpr) }; return; }
    const near = h => Math.abs(xOf(lp.region[h]) - x) < 22 * dpr;
    lg = near(0) ? { h: 0 } : near(1) ? { h: 1 } : { sel: tOf(x), x0: x, moved: false }; lg.undo = lp.region.slice();
  });
  lcv.addEventListener('pointermove', e => {
    if (!lg || !lptr.has(e.pointerId)) return; lptr.set(e.pointerId, e.clientX); const lp = loopById(curLoop), r = lcv.getBoundingClientRect(), dpr = lcv.width / r.width, x = (e.clientX - r.left) * dpr, d = LP.dur(AUDIO[lp.audio]);
    if (lg.pinch && lptr.size >= 2) { const [p1, p2] = [...lptr.values()], k = lg.d0 / Math.max(1, Math.abs(p1 - p2)), w = Math.max(0.05, Math.min(d, (lg.b - lg.a) * k)); LV.a = Math.max(0, Math.min(d - w, lg.c - (lg.c - lg.a) * w / (lg.b - lg.a))); LV.b = LV.a + w; drawLoop(); return; }
    const t = Math.max(0, Math.min(d, tOf(x)));
    if (lg.h != null) { lp.region[lg.h] = t; if (lp.region[0] > lp.region[1] - 0.05) { if (lg.h === 0) lp.region[0] = lp.region[1] - 0.05; else lp.region[1] = lp.region[0] + 0.05; } }
    else if (lg.sel != null) { if (!lg.moved && Math.abs(x - lg.x0) < 8 * dpr) return; lg.moved = true; lp.region = [Math.min(lg.sel, t), Math.max(lg.sel, t)]; }
    drawLoop(); renderLoopInfo();
  });
  const lEnd = e => { lptr.delete(e.pointerId); if (!lg) return; const lp = loopById(curLoop); if (lg.pinch) { if (!lptr.size) lg = null; return; } if (lp && (lg.h != null || lg.moved)) { lp.region = lp.region.map(v => Math.round(v * 1e4) / 1e4); touchLoop(lp); save(); if (prev.src) startPreview(); } lg = null; };
  lcv.addEventListener('pointerup', lEnd); lcv.addEventListener('pointercancel', lEnd);
  lwrap.addEventListener('wheel', e => { const lp = loopById(curLoop); if (!lp) return; e.preventDefault(); const d = LP.dur(AUDIO[lp.audio]), r = lcv.getBoundingClientRect(), c = tOf((e.clientX - r.left) * lcv.width / r.width);
    if (e.ctrlKey || e.metaKey) { const w = Math.max(0.05, Math.min(d, (LV.b - LV.a) * (e.deltaY < 0 ? 0.8 : 1.25))); LV.a = Math.max(0, Math.min(d - w, c - (c - LV.a) * w / (LV.b - LV.a))); LV.b = LV.a + w; }
    else { const w = LV.b - LV.a, dx = (e.deltaX || e.deltaY) / 600 * w; LV.a = Math.max(0, Math.min(d - w, LV.a + dx)); LV.b = LV.a + w; } drawLoop(); }, { passive: false });
  function zoomLoop(k) { const lp = loopById(curLoop); if (!lp) return; const d = LP.dur(AUDIO[lp.audio]), c = (lp.region[0] + lp.region[1]) / 2, w = Math.max(0.05, Math.min(d, (LV.b - LV.a) * k)); LV.a = Math.max(0, Math.min(d - w, c - w / 2)); LV.b = LV.a + w; drawLoop(); }
  $('lZi').onclick = () => zoomLoop(0.6); $('lZo').onclick = () => zoomLoop(1.6);
  $('lAll').onclick = () => { const lp = loopById(curLoop); if (!lp) return; LV.a = 0; LV.b = LP.dur(AUDIO[lp.audio]); drawLoop(); };
  // edición con deshacer (en memoria)
  function edit(fn, msg) {
    const lp = loopById(curLoop); if (!lp) return; const a = AUDIO[lp.audio]; const u = LV.undo.get(lp.id) || []; u.push({ audio: a, region: lp.region.slice() }); if (u.length > 8) u.shift(); LV.undo.set(lp.id, u);
    const r = fn(a, lp); AUDIO[lp.audio] = r.audio; lp.region = r.region; touchLoop(lp); LV.a = 0; LV.b = LP.dur(r.audio); renderLoops(); save(); if (msg) toast(msg);
  }
  $('lUndo').onclick = () => { const lp = loopById(curLoop); const u = lp && LV.undo.get(lp.id); if (!u || !u.length) return toast('Nada que deshacer'); const o = u.pop(); AUDIO[lp.audio] = o.audio; lp.region = o.region; touchLoop(lp); LV.a = 0; LV.b = LP.dur(o.audio); renderLoops(); save(); };
  $('lTrim').onclick = () => edit((a, lp) => { const y = LP.trim(a, lp.region[0], lp.region[1]); return { audio: y, region: [0, LP.dur(y)] }; }, 'Recortado a la región');
  $('lNorm').onclick = () => edit((a, lp) => ({ audio: LP.normalize(a, -1), region: lp.region }), 'Normalizado a −1 dB');
  $('lRev').onclick = () => edit((a, lp) => { const d = LP.dur(a); return { audio: LP.reverse(a), region: [d - lp.region[1], d - lp.region[0]] }; }, 'Invertido');
  $('lFade').onclick = () => edit((a, lp) => {   // fundidos cortos en los bordes de la región (quitan chasquidos al repetir)
    const ch = a.ch.map(x => x.slice()), i0 = Math.floor(lp.region[0] * a.sr), i1 = Math.floor(lp.region[1] * a.sr), nI = Math.round(0.008 * a.sr), nO = Math.round(0.015 * a.sr);
    for (const x of ch) { for (let i = 0; i < nI && i0 + i < x.length; i++) x[i0 + i] *= Math.sin(i / nI * Math.PI / 2); for (let i = 0; i < nO && i1 - 1 - i >= 0; i++) x[i1 - 1 - i] *= Math.sin(i / nO * Math.PI / 2); }
    return { audio: { sr: a.sr, ch }, region: lp.region };
  }, 'Fundidos aplicados');
  // escuchar la región en bucle (ya con el warp al tempo de la canción)
  function stopPreview() { if (prev.src) { try { prev.src.stop(); } catch (e) {} prev.src = null; } $('lPlay').textContent = '▶'; $('lPlay').classList.remove('on'); }
  async function startPreview() {
    await ensureAudio(); stopPreview(); const lp = loopById(curLoop); if (!lp) return; const buf = loopBuffer(actx, lp, S.bpm); if (!buf) return;
    const s = actx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(mixer.strips[loopTracks()[0] ?? 3].in); prev.t0 = actx.currentTime + 0.03; prev.dur = buf.duration; prev.lp = lp.id; s.start(prev.t0); prev.src = s;
    $('lPlay').textContent = '■'; $('lPlay').classList.add('on');
  }
  $('lPlay').onclick = () => { if (prev.src) stopPreview(); else startPreview().catch(e => reportError('escuchar loop', e)); };
  // tempo y warp
  $('lBarsN').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.bars = +$('lBarsN').value; touchLoop(lp); renderLoops(); renderGrid(); save(); if (prev.src) startPreview(); };
  $('lMode').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.mode = $('lMode').value; touchLoop(lp); renderLoopInfo(); save(); if (prev.src) startPreview(); };
  $('lGain').replaceChildren(...[-12, -9, -6, -3, 0, 3, 6, 9, 12].map(v => new Option((v > 0 ? '+' : '') + v + ' dB', v)));
  $('lPitch').replaceChildren(...Array.from({ length: 25 }, (_, i) => i - 12).map(v => new Option((v > 0 ? '+' : '') + v + (v === 0 ? ' (original)' : ' st'), v)));
  $('lPitch').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.pitch = +$('lPitch').value; touchLoop(lp); renderLoopInfo(); renderGrid(); save(); if (prev.src) startPreview(); };
  $('lToKey').onclick = () => {
    const lp = loopById(curLoop); if (!lp) return; const r = LV.ana && LV.ana.id === lp.id ? LV.ana.r : LP.analyze(AUDIO[lp.audio], lp.region, lp.bars); LV.ana = { id: lp.id, r };
    const d = ((S.root - r.key.root + 6) % 12 + 12) % 12 - 6; lp.pitch = d; touchLoop(lp); renderLoops(); renderGrid(); save(); if (prev.src) startPreview();
    toast('«' + lp.name + '» está en ' + DH.NOTA[r.key.root] + (r.key.minor ? ' menor' : ' mayor') + ': ' + (d ? (d > 0 ? '+' : '') + d + ' semitonos para ir a ' + DH.NOTA[S.root] : 'ya está en ' + DH.NOTA[S.root]));
  };
  $('lTune').onclick = () => {
    const lp = loopById(curLoop); if (!lp) return; const tu = LP.tuning(AUDIO[lp.audio], lp.region);
    if (!tu) return toast('No se encuentra un tono claro en el loop (¿es percusión o ruido?)');
    lp.cents = -tu.cents; touchLoop(lp); renderLoopInfo(); save(); if (prev.src) startPreview();
    toast(Math.abs(tu.cents) < 3 ? 'Ya está afinado (' + (tu.cents > 0 ? '+' : '') + tu.cents + ' cents)' : 'Estaba ' + (tu.cents > 0 ? '+' : '') + tu.cents + ' cents respecto a La 440: corregido');
  };
  $('lGain').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.gain = +$('lGain').value; touchLoop(lp); save(); if (prev.src) startPreview(); };
  $('lStart').onclick = () => { const lp = loopById(curLoop); if (!lp) return; const a = AUDIO[lp.audio], len = lp.region[1] - lp.region[0], st = LP.firstOnset(LP.slice(a, Math.max(0, lp.region[0] - 0.05), lp.region[1])) + Math.max(0, lp.region[0] - 0.05);
    lp.region = [st, Math.min(LP.dur(a), st + len)]; touchLoop(lp); drawLoop(); renderLoopInfo(); save(); toast('La región empieza en el primer golpe'); };
  $('lGuess').onclick = () => { const lp = loopById(curLoop); if (!lp) return; const a = AUDIO[lp.audio], bpm = LP.tempo(a, lp.region[0], lp.region[1]) || S.bpm, rd = lp.region[1] - lp.region[0];
    lp.bars = LP.guessBars(rd, bpm, true); touchLoop(lp); renderLoops(); renderGrid(); save(); toast('Tempo probable ' + bpm + ' BPM → ' + lp.bars + ' compases (' + loopBpm(lp).toFixed(1).replace('.', ',') + ' BPM)'); };
  $('lUseBpm').onclick = () => { const lp = loopById(curLoop); if (!lp) return; setBpm(loopBpm(lp)); toast('Canción a ' + S.bpm + ' BPM, el tempo del loop'); };
  $('lDel').onclick = () => { const lp = loopById(curLoop); if (!lp || !confirm('¿Borrar el loop «' + lp.name + '»?')) return; stopPreview(); S.scenes.forEach((_, s) => TRS.forEach(t => assignLoop(s, lp.id, false, t))); S.loops = S.loops.filter(l => l !== lp); if (!S.loops.some(l => l.audio === lp.audio) && !usedAudio()[lp.audio]) delete AUDIO[lp.audio]; curLoop = null; renderLoops(); renderGrid(); save(); };
  $('lChop').onclick = () => chopDialog();
  // importar audio o vídeo como loop
  async function importLoop(file) {
    await ensureAudio(); toast('Leyendo «' + file.name + '»…');
    const b = await actx.decodeAudioData(await file.arrayBuffer()), ch = []; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) ch.push(b.getChannelData(i).slice());
    return audioToLoop({ sr: b.sampleRate, ch }, file.name.replace(/\.[^.]+$/, ''), await loopTrackFor());
  }
  function audioToLoop(a, name, tl) {
    // un loop se toma entero desde el primer golpe; una toma larga (más de 24 s), 4 u 8 compases al tempo detectado
    const d = LP.dur(a), st = Math.min(d * 0.5, LP.firstOnset(a)), len = d - st, t0 = LP.tempo(a, st, Math.min(d, st + 30));
    let bars, end;
    if (len > 24 && t0) { bars = 8 * 240 / t0 <= len ? 8 : 4; end = st + bars * 240 / t0; }
    else { bars = LP.guessBars(len, t0 || S.bpm, !!t0); end = d; }
    const lp = addLoop(a, name, { region: [st, end], bars });
    if (tl == null) tl = loopTracks()[0]; if (tl != null && tl >= 0 && !clipOf(sel.s, tl)) assignLoop(sel.s, lp.id, true, tl);
    curLoop = lp.id; renderLoops(); renderGrid(); save(); toast('Loop «' + lp.name + '»: ' + bars + ' compases a ≈' + loopBpm(lp).toFixed(1).replace('.', ',') + ' BPM. Ajusta la región si hace falta.');
    return lp;
  }
  $('lImp').onchange = async () => { const f = $('lImp').files[0]; $('lImp').value = ''; if (!f) return; try { await importLoop(f); } catch (e) { reportError('importar audio', e); } };
  $('impIn').onchange = async () => { const f = $('impIn').files[0]; $('impIn').value = ''; if (!f) return; try { show('loops'); await importLoop(f); } catch (e) { reportError('importar audio', e); } };
  // afinador
  const TUN = { on: false };
  async function tunerOn() {
    await ensureAudio(); const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: S.loopIn.dev ? { exact: S.loopIn.dev } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = actx.createMediaStreamSource(stream), an = actx.createAnalyser(); an.fftSize = 4096; src.connect(an); const buf = new Float32Array(4096);
    Object.assign(TUN, { on: true, stream, src, an }); $('tOn').classList.add('on'); $('tOn').textContent = 'Parar afinador';
    let sm = 0; TUN.timer = setInterval(() => { an.getFloatTimeDomainData(buf); const hz = LP.yin(buf, actx.sampleRate, 35, 1200);
      if (!hz) { $('tHz').textContent = ''; return; } const n = LP.noteOfHz(hz); sm = sm ? sm * 0.6 + n.cents * 0.4 : n.cents;
      $('tNote').textContent = n.name; $('tHz').textContent = hz.toFixed(1).replace('.', ',') + ' Hz'; $('tNeedle').style.left = (50 + Math.max(-50, Math.min(50, sm))) + '%'; $('tNeedle').style.background = Math.abs(sm) < 5 ? 'var(--c5)' : '#e0533d'; }, 70);
  }
  function tunerOff() { if (!TUN.on) return; clearInterval(TUN.timer); TUN.stream.getTracks().forEach(t => t.stop()); TUN.src.disconnect(); TUN.on = false; $('tOn').classList.remove('on'); $('tOn').textContent = 'Afinador'; $('tNote').textContent = '–'; $('tHz').textContent = ''; }
  $('tOn').onclick = () => { if (TUN.on) tunerOff(); else tunerOn().catch(e => toast('No se pudo abrir la entrada: ' + e.message)); };
  // detección de tonalidad y acordes
  $('lAna').onclick = () => {
    const lp = loopById(curLoop); if (!lp) return; const r = LP.analyze(AUDIO[lp.audio], lp.region, lp.bars); LV.ana = { id: lp.id, r };
    $('lChords').innerHTML = '<b style="color:var(--ink)">' + DH.NOTA[r.key.root] + ' ' + DH.SCALES[r.key.scale].name.toLowerCase() + '</b> · acordes por compás: <b style="color:var(--ink)">' + r.chords.map(LP.chordName).join(' · ') + '</b><br>Notas más presentes: ' + r.notes.map(n => DH.NOTA[n]).join(', ');
    $('lApply').disabled = false; renderLoopInfo();
  };
  $('lApply').onclick = () => {
    const lp = loopById(curLoop); if (!LV.ana || !lp) return; const r = LV.ana.r;
    S.root = r.key.root; S.scale = r.key.scale; S.loopKey = { loop: lp.id, name: lp.name, root: r.key.root, scale: r.key.scale, chords: r.chords }; S.useLoopChords = true;
    fillGen(); renderPads(); save(); toast('Bajo, sinte y teclas en ' + DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name.toLowerCase() + ' con los acordes del loop. Genera en «Generar».');
  };
  // entrada de grabación
  $('lRecBars').onchange = () => { S.loopIn.bars = +$('lRecBars').value; save(); };
  $('lLat').onchange = () => { S.loopIn.lat = +$('lLat').value || 0; save(); };
  $('lCount').onchange = () => { S.loopIn.count = $('lCount').value === '1'; save(); };
  $('lIn').onchange = () => { S.loopIn.dev = $('lIn').value; $('lInName').textContent = $('lIn').selectedOptions[0] ? $('lIn').selectedOptions[0].text : ''; save(); };
  $('lPerm').onclick = async () => {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); } catch (e) { toast('Sin permiso para el micrófono: ' + e.message); }
    const ds = await navigator.mediaDevices.enumerateDevices(); const sel2 = $('lIn'); sel2.replaceChildren(new Option('Entrada por defecto', ''));
    ds.filter(d => d.kind === 'audioinput').forEach(d => sel2.appendChild(new Option(d.label || 'Entrada ' + d.deviceId.slice(0, 6), d.deviceId))); sel2.value = S.loopIn.dev;
    const pm = ds.find(d => d.kind === 'audioinput' && /pocket|sonicake/i.test(d.label)); if (pm && !S.loopIn.dev) { sel2.value = pm.deviceId; S.loopIn.dev = pm.deviceId; toast('Pocket Master encontrado'); save(); }
    $('lInName').textContent = sel2.selectedOptions[0] ? sel2.selectedOptions[0].text : '';
  };
  // grabar un loop nuevo (empieza en el compás siguiente; con la canción parada, con un compás de claqueta)
  let recOn = false, recLoop = null;
  const RECPROC = 'class R extends AudioWorkletProcessor{process(i){const x=i[0];if(x&&x.length){this.port.postMessage({f:currentFrame,ch:x.map(c=>c.slice())});}return true}}registerProcessor("dh-rec",R);';
  let recM = null; const recMod = () => recM || (recM = actx.audioWorklet.addModule(URL.createObjectURL(new Blob([RECPROC], { type: 'application/javascript' }))).catch(() => actx.audioWorklet.addModule('data:text/javascript;base64,' + btoa(RECPROC))));
  async function startLoopRec() {
    await ensureAudio(); const s = sel.s, tl = await loopTrackFor(); if (tl < 0) return; tunerOff();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: S.loopIn.dev ? { exact: S.loopIn.dev } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } });
    await recMod();
    const src = actx.createMediaStreamSource(stream), node = new AudioWorkletNode(actx, 'dh-rec', { numberOfInputs: 1, numberOfOutputs: 0 }); src.connect(node);
    const chunks = []; node.port.onmessage = e => chunks.push(e.data);
    const bars = S.loopIn.bars; let startB;
    if (!T.playing) { brOff();
      await prepareAll([s]); const pre = S.loopIn.count ? 4 : 0; startTempo(actx.currentTime + 0.15, -pre, s); T.sched = -pre; T.playing = true; T.play = TRS.map(t => t !== tl && clipOf(s, t) ? { s, start: 0 } : null); T.q = TRS.map(() => null);
      startClock(); startB = 0;
      for (let i = 0; i < pre; i++) click(timeOf(-pre + i), i === 0);
    } else startB = nextBar(beatOf(actx.currentTime));
    const endB = startB + bars * 4; recLoop = { stream, node, src, chunks, s, startB, endB, t: tl };
    toast('Grabando ' + bars + (bars === 1 ? ' compás' : ' compases') + '…'); $('rec').classList.add('on'); $('lRec').classList.add('on');
    const wait = () => { if (!recLoop) return; if (actx.currentTime > timeOf(endB) + 0.4 + outLat()) finishLoopRec(); else setTimeout(wait, 50); }; wait();
  }
  function click(t, acc) { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = acc ? 1600 : 1000; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(actx._out); o.start(t); o.stop(t + 0.06); }
  function cancelLoopRec() { if (!recLoop) return; recLoop.stream.getTracks().forEach(t => t.stop()); recLoop.src.disconnect(); recLoop = null; $('rec').classList.toggle('on', recOn); $('lRec').classList.remove('on'); }
  function finishLoopRec() {
    const R = recLoop; recLoop = null; R.stream.getTracks().forEach(t => t.stop()); R.src.disconnect(); $('lRec').classList.remove('on');
    const sr = actx.sampleRate, lat = outLat() + S.loopIn.lat / 1000;
    const f0 = Math.round((timeOf(R.startB) + lat) * sr), n = Math.round((timeOf(R.endB) - timeOf(R.startB)) * sr), C = Math.min(2, R.chunks[0] ? R.chunks[0].ch.length : 1);
    const ch = Array.from({ length: C }, () => new Float32Array(n));
    for (const c of R.chunks) { const o = c.f - f0; for (let k = 0; k < C; k++) { const x = c.ch[k] || c.ch[0]; for (let i = 0; i < x.length; i++) { const j = o + i; if (j >= 0 && j < n) ch[k][j] = x[i]; } } }
    const a = { sr, ch }, pk = LP.peak(a), bars = (R.endB - R.startB) / 4;
    const lp = addLoop(a, 'Loop ' + (S.loops.length + 1), { region: [0, n / sr], bars });
    assignLoop(R.s, lp.id, true, R.t); curLoop = lp.id;
    if (T.playing) T.q[R.t] = { s: R.s, at: R.endB + Math.ceil((actx.currentTime - timeOf(R.endB)) / spbAt(R.endB) / 4 + 1e-6) * 4 };
    $('rec').classList.toggle('on', recOn); renderGrid(); if (curView === 'loops') renderLoops(); save();
    toast(pk < 0.003 ? 'Grabado, pero casi sin señal: revisa la entrada' : '«' + lp.name + '» grabado (' + bars + (bars === 1 ? ' compás' : ' compases') + ')');
  }
  async function recButton() {
    if (recLoop) return cancelLoopRec();
    try { await startLoopRec(); } catch (e) { toast('No se pudo grabar: ' + e.message); console.error(e); }
  }
  $('lRec').onclick = recButton;
  $('rec').onclick = async () => {
    if (isLoopT(sel.t) || curView === 'loops') return recButton();
    recOn = !recOn; $('rec').classList.toggle('on', recOn); $('padRec').classList.toggle('on', recOn); toast(recOn ? 'Grabar notas: lo que toques en Pads entra en el clip' : 'Grabación de notas apagada');
  };


  /* ============ GENERAR ============ */
  function fillGen() {
    $('gStyle').innerHTML = styleOpts(S.style); $('gStyle').value = S.style;
    $('gRoot').replaceChildren(...DH.NOTA.map((n, i) => new Option(n, i))); $('gRoot').value = S.root;
    $('gScale').replaceChildren(...DH.SCALES.map((s, i) => new Option(s.name, i))); $('gScale').value = S.scale;
    $('gProg').replaceChildren(new Option('Los del estilo', ''), ...DH.PROGS.map((p, i) => new Option(p.name, i))); $('gProg').value = S.prog == null ? '' : S.prog;
    $('gFeel').replaceChildren(...Object.entries(DH.FEELS).map(([k, f]) => new Option(f.name, k))); $('gFeel').value = S.feel || 'maquina';
    $('gArr').replaceChildren(...Object.entries(DH.ARRS).map(([k, a]) => new Option(a.name, k))); $('gArr').value = S.arr || '';
    $('gDens').value = S.dens; $('gSeed').value = S.seed; updGen(); iaInfo(); renderGenTracks();
  }
  const GTG = [['gPoly', 'poly'], ['gLock', 'lock'], ['gH16', 'hats16'], ['gFlat', 'flat'], ['gRoom', 'room']];
  function updGen() {
    const st = DH.STYLES.find(s => s.id === $('gStyle').value) || DH.STYLES[0], n = DH.grooves.list.filter(g => g.kind === 'groove').length;
    $('gRef').textContent = st.ref + ' · ' + st.bpm + ' BPM';
    $('gGroove').classList.toggle('on', S.useGrooves && n > 0 && !st.own); $('gGroove').disabled = !n || !!st.own; $('gSounds').classList.toggle('on', S.sounds); for (const [id, k] of GTG) $(id).classList.toggle('on', !!S[k]); $('gVary').classList.toggle('on', S.vary !== false); $('gFill').value = S.fillEach || 0;
    $('gLoopCh').disabled = !S.loopKey; $('gLoopCh').classList.toggle('on', !!(S.useLoopChords && S.loopKey));
    const lk = S.loopKey && S.useLoopChords ? 'Acordes de «' + S.loopKey.name + '»: ' + S.loopKey.chords.map(LP.chordName).join(' · ') : '';
    $('gNote').textContent = ['Pistas: ' + TRS.map(t => TRK(t).name).join(' · '), st.own ? 'batería con el patrón propio del estilo' : n ? n + ' grooves de Bedroom Drummer' : 'Cargando grooves…', lk, S.sounds ? 'mezcla: ' + (DH.STYLE_MIX[st.id] || '–') : ''].filter(Boolean).join(' · ');
    $('gProg').disabled = !!(S.useLoopChords && S.loopKey);
    $('gBandB').hidden = !st.band; if (st.band) { $('gBandI').textContent = st.info; $('gBand').textContent = 'Poner sus pistas: ' + bandTracks(st) + ' · voz «' + st.voz + '»'; }
  }
  const bandTracks = st => ['drums', ...st.k].map(k => KINDS[k].name.toLowerCase()).join(', ');
  // pistas y papeles de una banda: instrumentos, lo que toca la segunda guitarra y el preset de voz
  $('gBand').onclick = async () => {
    readGen(); const st = styleOf(); if (!st.band) return;
    for (let i = 0; i < 3; i++) if (await setInst(i + 1, st.k[i]) === false) return;
    st.k.forEach((k, i) => { const tr = S.tracks[i + 1]; tr.role = (st.r || [])[i] || ''; tr.roles = st.quiet && tr.role ? { Intro: '-', Verso: '-' } : {}; tr.keep = false; }); S.tracks[0].role = ''; S.tracks[0].roles = {}; S.drums.keep = false;
    if (S.voz) S.voz.fx = fx0(Object.assign({}, DH.FXPRESETS.voz[st.voz], { preset: st.voz })); else S.voz = { on: 0, vol: -3, pan: 0, mute: false, solo: false, ms: 0, fx: fx0(Object.assign({}, DH.FXPRESETS.voz[st.voz], { preset: st.voz })) };
    applyStyleSounds(); applyMix(); renderGenTracks(); updGen(); save(); toast('Pistas de ' + st.name + ' puestas. Toca «Canción entera»');
  };
  function readGen() { S.style = $('gStyle').value; S.root = +$('gRoot').value; S.scale = +$('gScale').value; S.prog = $('gProg').value === '' ? null : +$('gProg').value; S.dens = +$('gDens').value; S.seed = +$('gSeed').value || 1; }
  $('gStyle').onchange = () => { const st = DH.STYLES.find(s => s.id === $('gStyle').value); if (!(S.useLoopChords && S.loopKey)) $('gScale').value = st.scale; readGen(); updGen(); renderGenTracks(); save(); };
  ['gRoot', 'gScale', 'gProg', 'gDens', 'gSeed'].forEach(id => $(id).onchange = () => {
    // con una canción hecha, el tono y la escala la transportan; los acordes rehacen las pistas con notas y la densidad, la batería
    if ((id === 'gRoot' || id === 'gScale') && tpTargets('song').length && !(S.useLoopChords && S.loopKey)) { const st = { root: +$('gRoot').value, scale: +$('gScale').value, oct: 0 }; tpClips(tpTargets('song'), st); readGen(); renderGrid(); renderPads(); save(); prepareAll().catch(() => {}); toast('Canción en ' + keyName(S.root, S.scale)); return; }
    readGen(); renderPads(); save(); if (id === 'gProg') applyOpt(['bass', 'synth', 'keys', 'gtr'], { prog: S.prog }); if (id === 'gDens') applyOpt(['drums']);
  });
  $('gFeel').onchange = () => { S.feel = $('gFeel').value; save(); };
  $('gDice').onclick = () => { $('gSeed').value = Math.floor(Math.random() * 99999) + 1; readGen(); save(); };
  $('gGroove').onclick = () => { S.useGrooves = !S.useGrooves; updGen(); save(); };
  GTG.forEach(([id, k]) => { $(id).onclick = () => { S[k] = !S[k]; updGen(); save(); applyOpt(k === 'lock' ? ['bass'] : k === 'room' ? ['keys'] : ['drums']); }; }); $('gVary').onclick = () => { S.vary = S.vary === false; updGen(); save(); applyOpt(['drums']); }; $('gFill').onchange = () => { S.fillEach = +$('gFill').value; save(); applyOpt(['drums']); }; $('gArr').onchange = () => { S.arr = $('gArr').value; save(); };
  $('gSounds').onclick = () => { S.sounds = !S.sounds; updGen(); save(); };
  $('gLoopCh').onclick = () => { if (!S.loopKey) return; S.useLoopChords = !S.useLoopChords; if (S.useLoopChords) { S.root = S.loopKey.root; S.scale = S.loopKey.scale; fillGen(); } updGen(); save(); };
  function genOpts(sec) { const lc = S.useLoopChords && S.loopKey; return { style: S.style, root: lc ? S.loopKey.root : S.root, scale: lc ? S.loopKey.scale : S.scale, prog: S.prog, seed: S.seed, dens: S.dens, useGrooves: S.useGrooves && DH.grooves.list.length > 0, bpm: S.bpm, sec, arr: S.arr || '', lock: !!S.lock, hats16: !!S.hats16, flat: !!S.flat, chords: lc ? S.loopKey.chords : null, tracks: TRS.map(kindOf), vary: S.vary !== false, fillEach: S.fillEach || 0, room: !!S.room, poly: !!S.poly, roles: TRS.map(t => roleOf(t)), roleAt: (t, q) => roleOf(t, q), roleSet: (t, q) => !!(S.tracks[t].roles && S.tracks[t].roles[partOf(q)]), tseed: TRS.map(t => S.tracks[t].ts || 0) }; }
  function setKit(name) { const k = DH.KITSETS[name]; if (!k) return; DH.PIECES.forEach(p => { S.drums.kit[p.id] = k[p.id] || DH.BD_KITS[p.id][0]; }); S.drums.kitName = name; if (drums) { syncDrums(drums); if (T.playing) prepareAll([Math.max(0, curScene())]).catch(() => {}); } }
  function applyStyleSounds() {
    const st = styleOf(); setBpm(st.bpm);
    TRS.forEach(t => { const k = kindOf(t); if (!S.tracks[t].keep && (k === 'bass' || k === 'synth' || k === 'keys' || k === 'gtr')) { S.tracks[t].snd = sndDefault(k, st); if (mixer) buildEngine(t).catch(e => console.warn(e)); } });
    if (S.drums.keep) { /* el kit lo has elegido tú */ } else if (st.kit) { setKit(st.kit); S.drums.auto = true; } else if (S.drums.auto) { setKit('Bedroom (real)'); S.drums.auto = false; }
    S.feel = st.feel || 'maquina'; $('gFeel').value = S.feel;
    if (DH.STYLE_MIX[st.id]) { applyMixPreset(S, DH.STYLE_MIX[st.id]); if (st.lv) S.tracks.forEach(tr => { const v = st.lv[tr.inst]; if (v) tr.vol = Math.max(-36, Math.min(6, tr.vol + v)); }); applyMix(); }   // lv: lo medido con cada kit
    fillSounds(); fillMixPresets(); renderMixer();
  }
  $('gSong').onclick = () => {
    readGen(); const has = S.scenes.some((sc, s) => TRS.some(t => !isLoopT(t) && clipOf(s, t)));
    if (has && !confirm('Se sustituyen las escenas de la canción (los loops se conservan). ¿Seguir?')) return;
    const keepBpm = S.useLoopChords && S.loopKey, bpm0 = S.bpm;
    if (S.sounds) { applyStyleSounds(); if (keepBpm) setBpm(bpm0); }
    const o = genOpts(); if (keepBpm) o.bpm = S.bpm;
    const scenes = DH.gen.song(o);
    if (scenes.grooveSong && !keepBpm) { setBpm(scenes.grooveSong.bpm); toast('Grooves de «' + scenes.grooveSong.song + '» (' + scenes.grooveSong.bpm + ' BPM)'); }
    scenes.forEach((g, i) => { if (!S.scenes[i]) S.scenes[i] = { name: g.name, reps: 1, clips: {} }; const sc = S.scenes[i]; sc.name = g.name; sc.reps = g.reps || (g.name === 'Intro' || g.name === 'Final' || g.name === 'Subida' ? 1 : 2); delete sc.sw; if (g.name === 'Subida') sc.sw = 1; for (const t of TRS) { if (isLoopT(t) || isPads(t)) continue; const c = g.clips[ck(t)]; if (c) sc.clips[ck(t)] = c; else delete sc.clips[ck(t)]; } });
    S.scenes.slice(scenes.length).forEach(sc => TRS.forEach(t => { if (!isLoopT(t) && !isPads(t)) delete sc.clips[ck(t)]; }));   // las escenas que sobran no se quedan con la canción anterior
    sel = { s: 1, t: 0 }; renderGrid(); save(); if (!scenes.grooveSong || keepBpm) toast('Canción generada · ' + styleOf().name); show('escenas');
    prepareAll().catch(() => {});
  };
  /* ---- rehacer una sola pista: en toda la canción o en una escena, sin tocar las demás ----
   * Cada clip generado guarda de dónde sale (clip.g). Los que no lo tienen (abiertos de otra versión, tocados o importados) sacan los acordes de lo que ya suena. */
  const ROLE_CH = [['cuerdas', 'Acordes largos'], ['pad', 'Acordes largos, abiertos'], ['golpes', 'Acordes a golpes'], ['organo', 'Órgano a contratiempo'], ['arpegio', 'Arpegio'], ['secuencia', 'Secuencia de semicorcheas'], ['poli', 'Secuencia que gira (12 pasos)'], ['lead', 'Melodía'], ['linea', 'Línea grave'], ['linea2', 'Frases sueltas'], ['piano', 'Notas sueltas'], ['campanas', 'Campanas'], ['marimba', 'Marimba'], ['ruido', 'Zumbido']];
  const ROLES = {
    bass: [['punk', 'Corcheas a la fundamental'], ['gallup', 'Corcheas con adornos'], ['hook', 'Melodía aguda'], ['octavas', 'Octavas'], ['ebm', 'Secuencia EBM'], ['molchat', 'Dark wave rusa'], ['darkclub', 'Dark wave de club'], ['coldwave', 'Cold wave'], ['siniestro', 'Siniestro 82'], ['deathrock', 'Deathrock'], ['dub', 'Dub'], ['onedrop', 'One drop'], ['redondo', 'Redondo, a negras'], ['largas', 'Notas largas'], ['nota', 'Una sola nota'], ['ostinato', 'Dos compases fijos'], ['tresillos', '3 + 3 + 2'], ['riff', 'Riff'], ['riff2', 'Riff con silencios'], ['gancho', 'Gancho sincopado'], ['linea', 'Línea que anda'], ['severin', 'Lleva el tema (dos compases)'], ['frio', 'Gancho hondo'], ['pisada', 'Negras que andan'], ['rockabilly', 'Rockabilly'], ['punteo', 'Punteo de sinte'], ['modular', 'Secuencia con saltos']],
    gtr: [['quintas', 'Quintas en corcheas'], ['rasgueo', 'Acordes rasgueados'], ['largo', 'Acordes largos'], ['skank', 'Acordes a contratiempo (dub)'], ['funk', 'Acordes en semicorcheas (funk)'], ['arpegio', 'Arpegio'], ['linea', 'Línea'], ['octavas', 'Octavas'], ['notas', 'Notas sueltas'], ['raspado', 'Golpes sueltos'], ['dron', 'Dron'], ['riff', 'Riff'], ['ruido', 'Ruido'], ['tension', 'Cuerdas al aire con roce'], ['sotano', 'Riff de garaje'], ['solista', 'Solista que estira'], ['deslizada', 'Notas deslizadas'], ['coros', 'Acordes que suenan']],
    synth: ROLE_CH, keys: ROLE_CH
  };
  const rolesOf = k => k === 'drums' ? DH.STYLES.map(x => [x.id, 'Ritmo de ' + x.name]).concat(DH.ritmoRoles(k).map(([v, n]) => [v, 'Ritmo de ' + n])) : ROLES[k] ? ROLES[k].concat(DH.ritmoRoles(k).map(([v, n]) => [v, (k === 'bass' ? 'Bajo de ' : 'Acordes de ') + n.charAt(0).toLowerCase() + n.slice(1)])) : [];
  if (DH.groove) DH.groove.names = ROLES.bass;
  const roleGroups = (k, lab) => { const L = rolesOf(k); return [[lab, L.filter(x => !/^x:/.test(x[0]))], ['Otros géneros', L.filter(x => /^x:/.test(x[0]))]]; };
  // lo que toca una pista: tr.role en toda la canción y tr.roles por partes ({Verso: 'arpegio', Puente: '-'}; '-' = no suena)
  const PARTS = ['Intro', 'Verso', 'Estribillo', 'Puente', 'Final'], partOf = sec => { const b = String(sec || '').replace(/ \d+$/, ''); return b === 'Subida' ? 'Verso' : b; };
  function roleOf(t, sec) { const tr = S.tracks[t], k = kindOf(t), ok = r => r && rolesOf(k).some(x => x[0] === r), p = sec && tr.roles && tr.roles[partOf(sec)]; if (p === '-' || ok(p)) return p; const r = tr.role || (k === 'gtr' ? S.gtr : '') || ''; return ok(r) ? r : ''; }
  let lastTrk = null;
  // o: {scenes, dice: otra versión, dry: solo los clips generados y sin editar, keep: no crear donde no hay}. Devuelve [clips rehechos, clips que no se tocan]
  function regen(t, o) {
    const k = kindOf(t); if (k === 'loop' || k === 'pads') { toast(k === 'pads' ? 'Los pads se tocan o se trocean desde «Loops»' : 'Esa pista es de loop: ve a «Loops»'); return [0, 0]; }
    const tr = S.tracks[t], all = S.scenes.map((_, s) => s), list = o.scenes || all, any = all.some(s => clipOf(s, t)), was = { t, ts: tr.ts, role: o.role0 != null ? o.role0 : tr.role, roles: o.roles0 !== undefined ? o.roles0 : tr.roles, snd: null, clips: S.scenes.map(sc => sc.clips[ck(t)]) }; let n = 0, skip = 0;
    if (o.dice) { const sh = 1 + Math.floor(Math.random() * 9999); if (!o.scenes) tr.ts = sh; o.shift = sh; }
    const song = isDr(t) && !roleOf(t) && S.useGrooves && DH.grooves.list.length && o.dice && !o.scenes ? DH.grooves.song(S.bpm, DH.rng(o.shift)) : null;
    for (const s of list) {
      const sc = S.scenes[s], c = clipOf(s, t), others = TRS.filter(q => q !== t && clipOf(s, q)); if (!c && (o.dry || o.keep || (!o.scenes && (any || !others.length)))) continue; const g = c && c.g;
      if (o.dry && (!g || g.h !== DH.gen.hash(c.notes))) { skip++; continue; }
      const sec = g ? g.sec : secOf(sc), ro = o.role != null ? o.role : g && g.ro && !o.clear ? g.ro : '', role = ro || roleOf(t, sec), bars = c && !(ro && c.steps) ? barsOf(c) : Math.max(1, ...others.filter(q => !isLoopT(q)).map(q => barsOf(clipOf(s, q)))) || 4, op = genOpts(sec); let pr = null;
      if (role === '-') { if (c) { delete sc.clips[ck(t)]; n++; } continue; }
      Object.assign(op, { bars, role, seed: (g ? g.sd : S.seed + Math.max(0, DH.SECTIONS.indexOf(sec)) * 13 + t) + (o.shift || 0) });
      // los acordes, siempre los que ya suenan en la escena: los de la propia marca, los de otra pista generada o los que se deducen de las notas
      const src = g || others.map(q => clipOf(s, q)).filter(x => x.g).map(x => x.g)[0];
      if (src && !op.chords) { op.root = src.r; op.scale = src.k; op.prog = src.pr; op.chords = src.ch || null; pr = src.pr; if (o.prog !== undefined) { pr = op.prog = o.prog != null ? (/Estribillo|Puente/.test(sec) ? src.pr : o.prog) : styleProg(sec); op.chords = null; } }
      else if (!op.chords && melodic(t) && (others.some(melodic) || c)) { if (sc.chk != null && sc.chk !== tonHash(sc)) { delete sc.ch; delete sc.chk; } op.chords = DH.song.chordsOfScene(sc, bars, TRS.map(q => ({ kind: kindOf(q), clip: isLoopT(q) || isPads(q) ? null : clipOf(s, q) })), { root: S.root, scale: S.scale }); }
      if (g && g.x) Object.assign(op, g.x); op.grooveSong = song ? song.song : g && g.gs && !o.dice ? g.gs : undefined;
      if (op.lock && k === 'bass') { const d = isDr(0) ? clipOf(s, 0) : null; op.kicks = d && d.notes ? d.notes.filter(x => x.p === 36).map(x => x.t) : null; }
      if (op.room && k === 'keys') { const q = TRS.find(q => kindOf(q) === 'synth' && clipOf(s, q)); if (q != null) op.lead = clipOf(s, q).notes; }
      let mu = 0, r = DH.gen.clip(k, op); if (!r.notes.length && !op.role && (o.dice || o.scenes)) r = DH.gen.clip(k, Object.assign({}, op, { role: k === 'synth' ? 'arpegio' : k === 'keys' ? 'pad' : k === 'gtr' ? 'arpegio' : '', useGrooves: false })); if (!r.notes.length) continue;
      let notes = r.notes.map(x => Object.assign({}, x)); if (o.dice && c && melodic(t) && !r.steps) { const pat = L => L.map(q => Math.round(q.t * 16) + ':' + q.p).sort().join(), now = pat(c.notes); if (pat(notes) === now || (g && g.mu)) { notes = DH.gen.mutate(k, notes, bars, op); mu = 1; } }
      if (g && g.stop && !r.steps) notes = DH.gen.stop(notes, bars * 4, isDr(t));
      const x = { notes, bars, src: r.src || undefined, g: DH.gen.mark(op, g && g.x, pr) }; if (mu) x.g.mu = 1; if (ro) x.g.ro = ro; if (g && g.stop) x.g.stop = 1; if (r.steps) x.steps = r.steps; else if (c && c.steps && !ro) { x.notes = x.notes.filter(q => q.t < c.steps / 4); x.steps = c.steps; } x.g.h = DH.gen.hash(x.notes); if (c && c.laps) x.laps = c.laps; sc.clips[ck(t)] = x; n++;
    }
    if (n) { lastTrk = was; renderGrid(); if (curView === 'editar') edLayout(); save(); prepareAll(list).catch(() => {}); } return [n, skip];
  }
  const styleProg = sec => { const p = styleOf().progs; return /Estribillo/.test(sec) && p[1] != null ? p[1] : sec === 'Puente' && p[2] != null ? p[2] : p[0]; };
  function regenSay(t, o, what) { const [n, sk] = regen(t, o); toast(n ? TRK(t).name + ': ' + (what || (o.dice ? 'versión nueva' : 'rehecho')) + (n === 1 ? ' en «' + S.scenes[(o.scenes || [sel.s])[0]].name + '»' : ' en ' + n + ' escenas') : sk ? 'Esos clips están editados a mano: para cambiarlos, usa 🎲' : 'No hay nada que rehacer: genera antes una canción'); renderTrackSounds(); return n; }
  function regenBack() { const w = lastTrk; if (!w) return toast('No hay nada que deshacer en esta pista'); const tr = S.tracks[w.t], now = { t: w.t, ts: tr.ts, role: tr.role, clips: S.scenes.map(sc => sc.clips[ck(w.t)]) }; tr.ts = w.ts; tr.role = w.role; now.roles = tr.roles; tr.roles = w.roles; S.scenes.forEach((sc, i) => { if (w.clips[i]) sc.clips[ck(w.t)] = w.clips[i]; else delete sc.clips[ck(w.t)]; }); lastTrk = now; renderGrid(); if (curView === 'editar') edLayout(); save(); prepareAll().catch(() => {}); renderTrackSounds(); toast(TRK(w.t).name + ': como estaba. Otro toque lo vuelve a poner'); }
  // cuando se toca una opción del generador, se aplica a los clips generados de las pistas que cambian (los editados a mano no se tocan)
  function applyOpt(kinds, o) { let n = 0, sk = 0; const L = TRS.filter(t => kinds.includes(kindOf(t))); if (!S.scenes.some((_, s) => L.some(t => clipOf(s, t)))) return; for (const t of L) { const r = regen(t, Object.assign({ dry: true }, o)); n += r[0]; sk += r[1]; } if (n || sk) toast(n ? 'Aplicado a ' + L.map(t => TRK(t).name.toLowerCase()).join(', ') + (sk ? ' (' + sk + (sk === 1 ? ' clip editado a mano se queda como está)' : ' clips editados a mano se quedan como están)') : '') : 'Los clips están editados a mano y no se tocan: usa 🎲 en Sonidos'); }
  /* ---- «Instrumentos y partes» (en Generar): qué instrumento, con qué sonido y qué toca en cada parte. Lo elegido aquí no lo cambia el estilo ---- */
  function kitGroups() { const n = Object.keys(DH.KITSETS); return [['Batería real', n.filter(x => /\(real\)/.test(x)).map(x => [x, x.replace(' (real)', '')])], ['Cajas de ritmos (muestras)', n.filter(x => /^Máquina/.test(x)).map(x => [x, x])], ['Cajas de ritmos (síntesis)', n.filter(x => /^Sinte/.test(x)).map(x => [x, x.replace('Sinte ', 'Tipo ')])]]; }
  function soundGroups(k) {
    if (k === 'drums') return kitGroups(); if (k === 'bass') return [HAS_BH ? ['Bajo eléctrico real', BH.PRESETS.map((p, i) => ['bh:' + i, p.name, p.v[0]]).filter(x => x[2] >= BH.FIRST_REAL)] : null, ['Bajos libres (muestras)', instItems('b')], window.DHS ? ['Sintes: EBM y dark wave', DHS.of('b').map(q => ['dhs:' + q.id, q.n])] : null, HAS_BH ? ['Sintetizados', BH.PRESETS.map((p, i) => ['bh:' + i, p.name, p.v[0]]).filter(x => x[2] < BH.FIRST_REAL)] : null].filter(x => x && x[1].length);
    if (k === 'gtr') return [['Guitarras', instItems('g')]]; return [['Sinte de DarkHead', DH.SYNTH_PRESETS.map((p, i) => ['sy:' + i, p.name])]].concat(window.DHS ? [['Teclas y cuerdas', DHS.of('k').map(q => ['dhs:' + q.id, q.n])], ['Secuencias y leads', DHS.of('s').map(q => ['dhs:' + q.id, q.n])]] : []);
  }
  const soundVal = t => { const k = kindOf(t), sn = S.tracks[t].snd || {}, L = libOf(S.tracks[t]); return k === 'drums' ? S.drums.kitName || '' : L ? sn.lib || 'inst:' + L.id : (k === 'bass' ? 'bh:' : 'sy:') + (sn.preset || 0); };
  async function pickSound(t, v) {   // v: '' = lo del estilo
    const tr = S.tracks[t], k = kindOf(t); if (k === 'drums') { S.drums.keep = !!v; S.drums.auto = !v; setKit(v || styleOf().kit || 'Bedroom (real)'); save(); if (drums && !T.playing) drums.prepare(null).catch(() => {}); return; }
    tr.keep = !!v; if (!v) { const a = libOf(tr); tr.snd = sndDefault(k, styleOf()); const b = libOf(tr); if (mixer && ((a && a.k) !== (b && b.k) || !ENG[t] || ENG[t].fb || k === 'bass')) { await buildEngine(t); applyMix(); } else applySnd(t); if (b && b.k === 'inst') loadInst(t).catch(() => {}); save(); return; }
    const m = /^(bh|sy):(\d+)$/.exec(v); if (m) { tr.snd.preset = +m[2]; tr.snd.vals = null; await setLib(t, ''); if (k === 'bass') applySnd(t); } else await setLib(t, v);
  }
  const songOn = t => S.scenes.some((_, s) => TRS.some(q => clipOf(s, q) && !isLoopT(q)));
  function setPart(t, part, v) {   // part '' = toda la canción; v '' = lo del estilo (o lo de toda la canción)
    const tr = S.tracks[t], r0 = tr.role || '', p0 = tr.roles; if (!part) { tr.role = v; if (kindOf(t) === 'gtr') S.gtr = ''; } else { tr.roles = Object.assign({}, tr.roles); if (v) tr.roles[part] = v; else delete tr.roles[part]; } save(); if (!songOn()) return;
    const list = S.scenes.map((_, s) => s).filter(s => TRS.some(q => clipOf(s, q)) && (part ? partOf(secOf(S.scenes[s])) === part : clipOf(s, t) || roleOf(t, secOf(S.scenes[s])))); if (!list.length) return toast('Esta canción no tiene esa parte'); const [n] = regen(t, { scenes: list, role0: r0, roles0: p0 || {}, clear: true }); if (n) toast(TRK(t).name + (part ? ' en ' + part.toLowerCase() : '') + ': ' + (v === '-' ? 'no suena' : v ? rolesOf(kindOf(t)).find(x => x[0] === v)[1].toLowerCase() : 'lo del estilo')); renderTrackSounds();
  }
  function renderGenTracks() {
    const host = $('gTrk'); host.replaceChildren(); const sel1 = (lab, groups, val, on) => { const s = document.createElement('select'); s.setAttribute('aria-label', lab); groups.forEach(([g, it]) => { if (g == null) it.forEach(([v, n]) => s.append(new Option(n, v))); else s.append(optg(g, it.map(x => [x[0], x[1]]))); }); s.value = val; if (s.selectedIndex < 0) s.selectedIndex = 0; s.onchange = () => on(s.value); return s; };
    TRS.forEach(t => {
      const k = kindOf(t), R = TRK(t), tr = S.tracks[t], w = document.createElement('div'); w.className = 'gtk'; w.style.setProperty('--tc', R.col); const a = document.createElement('div'); a.className = 'row';
      a.append(sel1('Instrumento de la pista ' + (t + 1), [[null, (t ? INST : INST0).map(x => [x, (t + 1) + ' · ' + KINDS[x].name])]], k, async v => { await setInst(t, v); renderGenTracks(); updGen(); }));
      if (k !== 'loop' && k !== 'pads') {
        const keep = k === 'drums' ? S.drums.keep : tr.keep, own = k === 'drums' ? S.drums.kitName || 'kit a tu medida' : sndName(t); a.append(sel1('Sonido', [[null, [['', keep ? 'El del estilo' : 'Del estilo: ' + own]]]].concat(soundGroups(k)), keep ? soundVal(t) : '', v => pickSound(t, v).then(() => { renderGenTracks(); renderTrackSounds(); renderGrid(); if (k === 'drums') fillSounds(); }).catch(e => reportError('cambiar el sonido', e))));
        const b = document.createElement('div'); b.className = 'row'; const gen = roleOf(t), parts = tr.roles || {}, nP = Object.keys(parts).length, open = foldOpen['gp' + t] === true; b.append(sel1(k === 'drums' ? 'Ritmo' : 'Lo que toca', [[null, [['', k === 'drums' ? 'Ritmo del estilo' : 'Toca lo del estilo']]], ...roleGroups(k, k === 'drums' ? 'Ritmo de otro estilo' : 'En toda la canción')], gen, v => { setPart(t, '', v); renderGenTracks(); }));
        const bt = document.createElement('button'); bt.textContent = 'Por partes' + (nP ? ' (' + nP + ')' : '') + (open ? ' ▾' : ' ▸'); bt.classList.toggle('on', nP > 0); bt.style.cssText = 'flex:none;padding:8px 10px'; bt.setAttribute('aria-expanded', open); bt.onclick = () => { foldOpen['gp' + t] = !open; renderGenTracks(); }; b.append(bt); w.append(a, b);
        if (open) { const g = document.createElement('div'); g.className = 'gpt'; PARTS.forEach(p => { const l = document.createElement('label'); l.className = 'f'; l.textContent = p; l.append(sel1(p, [[null, [['', 'Como en toda la canción'], ['-', 'No suena']]], ...roleGroups(k, k === 'drums' ? 'Ritmo de' : 'Toca').map(([g, L]) => [g, L.map(([v, n]) => [v, n.replace(/^Ritmo de /, '')])])], parts[p] || '', v => { setPart(t, p, v); renderGenTracks(); })); g.append(l); }); w.append(g); }
      } else { const n = document.createElement('span'); n.className = 'note'; n.style.cssText = 'margin:0;align-self:center;flex:1'; n.textContent = k === 'loop' ? 'Se elige en «Loops»' : 'Se tocan o se trocean desde «Loops»'; a.append(n); w.append(a); }
      host.append(w);
    });
  }
  // fila «Lo que toca» y botones de una pista (en Sonidos)
  function genRow(t) {
    const k = kindOf(t), w = document.createElement('div'); w.className = 'grow'; const l = document.createElement('label'); l.className = 'f'; l.textContent = 'Lo que toca'; const s = document.createElement('select'); s.append(new Option('Lo del estilo (' + styleOf().name + ')', '')); roleGroups(k, 'Lo que toca').forEach(([g, it]) => s.append(optg(g, it))); s.value = roleOf(t);
    s.onchange = () => { const r0 = S.tracks[t].role; const p0 = S.tracks[t].roles; S.tracks[t].role = s.value; S.tracks[t].roles = {}; if (k === 'gtr') S.gtr = ''; regenSay(t, { role0: r0 || '', roles0: p0, clear: true }, s.options[s.selectedIndex].text.toLowerCase()); }; l.append(s);
    const b = document.createElement('div'); b.className = 'bgrp gr3'; const mk = (n, f, tt) => { const x = document.createElement('button'); x.textContent = n; x.title = tt; x.setAttribute('aria-label', tt); x.onclick = f; b.append(x); return x; };
    mk('🎲 Toda la canción', () => regenSay(t, { dice: true }), 'Otra versión de ' + TRK(t).name + ' en toda la canción'); mk('🎲 Solo «' + S.scenes[sel.s].name + '»', () => regenSay(t, { dice: true, scenes: [sel.s] }), 'Otra versión de ' + TRK(t).name + ' en la escena elegida'); mk('↶', regenBack, 'Deshacer').disabled = !lastTrk || lastTrk.t !== t; w.append(l, b); return w;
  }
  function genClip(s, t) {
    if (isPads(t)) { toast('Los pads se tocan o se trocean desde «Loops»'); return false; } if (isLoopT(t)) { toast('Esa pista es de loop: ve a «Loops»'); return false; } const sc = S.scenes[s], sec = DH.SECTIONS.includes(sc.name) ? sc.name : 'Verso', cur = clipOf(s, t);
    const o = genOpts(sec); const keep = cur && cur.steps; o.bars = cur ? cur.bars : (sec === 'Intro' || sec === 'Final' ? 2 : 4); o.role = roleOf(t, sec); if (o.role === '-') { delete sc.clips[ck(t)]; return true; } o.seed = S.seed + s * 13 + t + (S.tracks[t].ts || 0); if (o.lock && kindOf(t) === 'bass') { const d = isDr(0) ? clipOf(s, 0) : null; o.kicks = d && d.notes ? d.notes.filter(n => n.p === 36).map(n => n.t) : null; } if (o.prog == null) o.prog = styleProg(sec);
    const g = DH.gen.clip(kindOf(t), o); if (g.notes.length) { const c = sc.clips[ck(t)] = Object.assign({ notes: keep && !g.steps ? g.notes.filter(n => n.t < keep / 4) : g.notes, bars: o.bars, src: g.src }, g.steps || keep ? { steps: g.steps || keep } : {}); c.g = DH.gen.mark(o); c.g.h = DH.gen.hash(c.notes); } else delete sc.clips[ck(t)]; return true;
  }
  $('gScene').onclick = () => { readGen(); for (const t of TRS) if (!isLoopT(t) && !isPads(t)) genClip(sel.s, t); renderGrid(); save(); prepareAll([sel.s]).catch(() => {}); toast('Escena «' + S.scenes[sel.s].name + '» generada'); };
  $('gClip').onclick = () => { readGen(); if (!genClip(sel.s, sel.t)) return; renderGrid(); save(); toast(TRK(sel.t).name + ' de «' + S.scenes[sel.s].name + '» generado'); };

  /* ============ ESCRIBIR CON IA ============ */
  const IA = DH.ia; const iaInfo = () => { const c = IA.cfg(); $('iaWho').textContent = IA.ready() ? (c.prov === 'claude' ? 'Claude' : 'Gemini') : 'sin clave: entiende solo lo básico'; };
  function iaCfg(then) {
    const c = IA.cfg(); dialog('<h2>IA para escribir música</h2><label class="f">Usar<select id="icP"><option value="gemini">Google Gemini (gratis)</option><option value="claude">Claude (de pago)</option></select></label><label class="f">Clave de Gemini<input type="password" id="icK" autocomplete="off" placeholder="AIza…"></label><label class="f">Clave de Claude<input type="password" id="icC" autocomplete="off" placeholder="sk-ant-…"></label><p class="note" style="margin:0">Es la misma clave que en PocketHead: en la web se comparte sola. La gratis se saca en aistudio.google.com/apikey. Se guarda solo en este aparato y se envían texto y notas, nunca audio; una foto o un PDF, solo cuando pides leerlos.</p><div class="bgrp c2"><button id="icNo">Cancelar</button><button id="icOk" class="on">Guardar</button></div>');
    $('icP').value = c.prov; $('icK').value = c.key; $('icC').value = c.ckey; $('icNo').onclick = closeDlg; $('icOk').onclick = () => { IA.save(Object.assign(c, { prov: $('icP').value, key: $('icK').value.trim(), ckey: $('icC').value.trim() })); closeDlg(); iaInfo(); if (then && IA.ready()) then(); };
  }
  async function iaSong() {
    const text = $('iaText').value.trim(); if (!text) return toast('Escribe qué quieres: grupos, ambiente, tempo, cómo va el bajo…'); if (S.scenes.some((_, s) => TRS.some(t => melodic(t) || isDr(t) ? clipOf(s, t) : 0)) && !confirm('Se sustituye la canción (puedes volver a ella con «Volver a la canción de antes»). ¿Seguir?')) return;
    const PQ = IA.parse(text), said = () => TRS.filter(t => PQ.parts[kindOf(t)] || (PQ.all && PQ.all.x)).map(t => { const g = PQ.parts[kindOf(t)] || PQ.all; return TRK(t).name.toLowerCase() + ' de ' + (g.x ? DH.RITMOS[g.x].n : (DH.STYLES.find(q => q.id === g.style) || {}).name).toLowerCase(); });
    if (!IA.ready()) {   // sin clave
      const o = IA.local(text); { const g = PQ.parts.drums && PQ.parts.drums.style || PQ.all && PQ.all.style || Object.values(PQ.parts).map(q => q.style).find(Boolean); if (g) o.style = g; else if (PQ.all && PQ.all.x === 'cumbia') o.style = 'cumbiasin'; if (PQ.bpm) o.bpm = PQ.bpm; } lastSong = { S: JSON.stringify(S) }; if (o.style) { $('gStyle').value = o.style; $('gStyle').onchange(); } if (o.root != null) $('gRoot').value = o.root; if (o.dens != null) $('gDens').value = o.dens; $('gSeed').value = Math.floor(Math.random() * 99999) + 1; readGen(); TRS.forEach(t => { const g = PQ.parts[kindOf(t)] || (PQ.all && PQ.all.x && PQ.all.x !== 'cumbia' ? PQ.all : null), r = g && (g.style ? g.style !== o.style : true) ? IA.roleFor(g, kindOf(t)) : ''; if (r && rolesOf(kindOf(t)).some(x => x[0] === r)) { S.tracks[t].role = r; S.tracks[t].roles = {}; } }); S.scenes.forEach(sc => TRS.forEach(t => { if (!isLoopT(t) && !isPads(t)) delete sc.clips[ck(t)]; })); $('gSong').onclick(); if (typeof renderGenTracks === 'function') renderGenTracks(); if (o.bpm || o.slow) setBpm(o.bpm || S.bpm * o.slow); $('gBack').hidden = false; { const w = said(); $('iaOut').textContent = 'Sin clave de IA lo hace el generador: «' + styleOf().name + '»' + (w.length ? ', con ' + w.join(' y ') : '') + '. Con una clave gratis de Gemini, las notas las escribe la IA.'; toast(w.length ? 'Hecho con el generador: ' + w.join(' y ') : 'Sin clave de IA: he usado el generador en «' + styleOf().name + '»'); } return;
    }
    await busy('La IA está escribiendo la canción…', async prog => {
      prog(0.1, 'pensando'); const kinds = TRS.map(kindOf); let j; try { j = await IA.ask(IA.songPrompt({ kinds, guide: IA.guide(PQ, kinds, PQ.bpm || S.bpm, S.scale) }), 'Petición: ' + text + '\n\nEstilo elegido ahora en la app: ' + styleOf().name + ' (cámbialo si la petición pide otro).', m => prog(0.3, m)); } catch (e) { return toast('IA: ' + e.message); } prog(0.8, 'comprobando');
      let R; try { R = IA.song(j, kinds, (k, sc, bars, i) => DH.gen.clip(k, Object.assign(genOpts(DH.SECTIONS.includes(sc.name) ? sc.name : 'Verso'), { style: j.estilo || S.style, root: ((+j.tonica || 0) % 12 + 12) % 12, scale: DH.SCALES[+j.escala] ? +j.escala : S.scale, bars, useGrooves: false, chords: null, seed: S.seed + i })).notes); } catch (e) { return toast('IA: ' + e.message + '. Prueba otra vez'); }
      lastSong = { S: JSON.stringify(S) }; if (T.playing) stopAll(); S.style = R.style; S.root = R.root; S.scale = R.scale; if (R.title && (!S.name || S.name === 'Sin título')) S.name = R.title; S.useLoopChords = false; if (S.sounds) applyStyleSounds(); setBpm(R.bpm); const keep = S.scenes; S.scenes = R.scenes.map((sc, i) => { TRS.forEach(t => { if ((isLoopT(t) || isPads(t)) && keep[i] && keep[i].clips[ck(t)]) sc.clips[ck(t)] = keep[i].clips[ck(t)]; }); return sc; }); while (S.scenes.length < 8) S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} });
      sel = { s: 0, t: 0 }; fillGen(); renderGrid(); renderPads(); save(); $('gBack').hidden = false; $('iaOut').textContent = (R.title ? '«' + R.title + '». ' : '') + R.text; step('IA (' + j._model + '): ' + R.scenes.length + ' escenas, ' + R.bad + ' partes descartadas'); prepareAll().catch(() => {}); toast('Canción escrita por la IA: ' + R.scenes.filter(x => Object.keys(x.clips).length).length + ' escenas');
    });
  }
  // acordes de una escena, escritos como grados de la escala, para que la IA los siga
  const iaChords = (s, bars) => { try { const st = DH.SCALES[S.scale].st, c = DH.song.chordsOfScene(S.scenes[s], bars, TRS.map(q => ({ kind: kindOf(q), clip: isLoopT(q) || isPads(q) ? null : clipOf(s, q) })), { root: S.root, scale: S.scale }); return c.map(x => { const r = ((x.r - S.root) % 12 + 12) % 12, i = st.indexOf(r); return (i >= 0 ? i + 1 : 'b' + (st.findIndex(q => q > r) + 1 || 1)) + (x.m ? 'm' : '') + ' (' + DH.tab.NOM[x.r] + (x.m ? 'm' : '') + ')'; }).join(' | '); } catch (e) { return ''; } };
  const iaCtx = (s, t) => { const cur = clipOf(s, t), bars = cur && !cur.steps ? cur.bars : Math.max(1, ...TRS.filter(q => q !== t && clipOf(s, q) && !isLoopT(q)).map(q => barsOf(clipOf(s, q)))) || 4, ch = iaChords(s, Math.min(8, bars)); return (ch ? 'Acordes, uno por compás: ' + ch + '\n' : '') + TRS.filter(x => x !== t && !isLoopT(x) && !isPads(x)).map(x => { const d = IA.describe(clipOf(s, x), kindOf(x), S.root, S.scale); return d ? TRK(x).name + ' (dos primeros compases): ' + d : ''; }).filter(Boolean).join('\n') + (cur ? '\nLo que toca ahora esta pista: ' + IA.describe(cur, kindOf(t), S.root, S.scale) : ''); };
  /* sin clave: si el texto nombra un género o un estilo, lo toca el generador. scenes: null = toda la canción */
  function iaLocalPart(text, t, scenes) { const P = IA.parse(text), g = P.parts[kindOf(t)] || P.all || (gens => gens.length === 1 ? gens[0] : null)(P.genres), r = IA.roleFor(g, kindOf(t)); if (!r || !rolesOf(kindOf(t)).some(x => x[0] === r)) return false; const nm = g.x ? DH.RITMOS[g.x].n : DH.STYLES.find(q => q.id === g.style).name; if (!scenes) { S.tracks[t].role = r; S.tracks[t].roles = {}; } const [n] = regen(t, scenes ? { scenes, role: r } : { clear: true }); if (!n) return false; $('iaOut').textContent = 'Sin clave de IA lo hace el generador: ' + TRK(t).name.toLowerCase() + ' de ' + nm.toLowerCase() + '. Con una clave gratis de Gemini, las notas las escribe la IA.'; toast(TRK(t).name + ' de ' + nm.toLowerCase() + (scenes ? ' en «' + S.scenes[scenes[0]].name + '»' : ' en toda la canción')); if (curView === 'editar') edLayout(); renderGenTracks(); return true; }
  const iaWhich = t => { if (isLoopT(t) || isPads(t)) { toast('Elige en «Escenas» un clip de batería, bajo, guitarra, sinte o teclas'); return false; } return true; };
  // si lo pedido nombra otro instrumento que está en la canción («un bajo de cumbia»), se escribe en esa pista aunque haya otra elegida
  function iaTrackOf(text) { const ks = IA.parse(text).want; if (!ks.length || ks.includes(kindOf(sel.t))) return sel.t; for (const k of ks) { const t = TRS.find(q => kindOf(q) === k); if (t != null) return t; } return sel.t; }
  async function iaWrite(o) {   // pregunta, comprueba que el ritmo pedido se reconoce y, si no, lo pide otra vez; a la segunda pone el del generador
    const { k, t, text, prog, P, sys, user, get } = o, g = P.parts[k] || (P.all && P.all.x ? P.all : null); let j = await IA.ask(sys, user, m => prog(0.4, m)), n = get(j), f = g ? IA.fits(n, g, k, S.bpm) : 1;
    if (g && g.x && f < 0.72) { prog(0.6, 'ajustando el ritmo'); const j2 = await IA.ask(sys, user + '\n\nTu intento anterior no sonaba a ' + DH.RITMOS[g.x].n + ': las notas no caían donde caen en ese ritmo. ' + DH.RITMOS[g.x].t + '. Usa la figura rítmica del ejemplo y cambia las alturas según los acordes.', m => prog(0.7, m)).catch(() => null); if (j2) try { const n2 = get(j2), f2 = IA.fits(n2, g, k, S.bpm); if (f2 > f) { j = j2; n = n2; f = f2; } } catch (e) { console.warn('[DarkHead] IA', e); } } step('IA (' + j._model + '): ' + TRK(t).name + ', parecido al ritmo pedido ' + Math.round(f * 100) + ' %'); return { j, n, weak: !!(g && g.x && f < 0.3) };
  }
  async function iaClip(extra) {
    const text = [$('iaText').value.trim(), extra].filter(Boolean).join('. ') || 'Una parte que encaje con lo que hay', t = extra ? sel.t : iaTrackOf(text), s = sel.s, k = kindOf(t); if (!iaWhich(t)) return; if (!IA.ready()) { if (!extra && iaLocalPart(text, t, [s])) return; return iaCfg(() => iaClip(extra)); }
    await busy('La IA está escribiendo ' + TRK(t).name.toLowerCase() + '…', async prog => {
      prog(0.2, 'pensando'); const cur = clipOf(s, t), bars = cur && !cur.steps ? cur.bars : 4, P = IA.parse(text);
      try { const r = await iaWrite({ k, t, text, prog, P, sys: IA.clipPrompt({ kind: k, style: styleOf().name + ' (' + styleOf().ref + ')', guide: IA.guide(P, [k], bpmOf(s), S.scale) }), user: 'Escribe la parte de ' + TRK(t).name.toLowerCase() + ' de la sección «' + S.scenes[s].name + '», a ' + bpmOf(s) + ' BPM, en ' + keyName(S.root, S.scale) + '. En las notas de abajo, [paso, duración, grado].\n' + iaCtx(s, t) + '\n\nPetición: ' + text, get: j => IA.clip(j, k, S.root, S.scale, bars) });
        if (r.weak && iaLocalPart(text, t, [s])) { $('iaOut').textContent = 'La IA no ha dado con ese ritmo, así que lo ha tocado el generador.'; return; } S.scenes[s].clips[ck(t)] = Object.assign({ notes: r.n, bars }, cur && cur.laps ? { laps: cur.laps } : {}); sel.t = t; renderGrid(); if (curView === 'editar') edLayout(); save(); $('iaOut').textContent = String(r.j.explicacion || ''); toast(TRK(t).name + ' de «' + S.scenes[s].name + '»: ' + r.n.length + ' notas nuevas'); prepareAll([s]).catch(() => {}); } catch (e) { toast('IA: ' + e.message); }
    });
  }
  // la pista elegida, en toda la canción: una parte por sección
  async function iaTrack() {
    const text = $('iaText').value.trim() || 'Una parte que encaje con lo que hay', t = iaTrackOf(text), k = kindOf(t); if (!iaWhich(t)) return; const list = S.scenes.map((_, s) => s).filter(s => TRS.some(q => clipOf(s, q))); if (!list.length) return toast('Primero hace falta una canción: esto escribe un instrumento encima'); if (!IA.ready()) { if (iaLocalPart(text, t, null)) return; return iaCfg(() => iaTrack()); }
    await busy('La IA está escribiendo ' + TRK(t).name.toLowerCase() + ' en toda la canción…', async prog => {
      prog(0.2, 'pensando'); const P = IA.parse(text), base = n => n.replace(/ \d+$/, ''), secs = [...new Set(list.map(s => base(S.scenes[s].name)))].slice(0, 10), first = secs.map(q => list.find(s => base(S.scenes[s].name) === q)), num = j => { const o = j.partes || {}, z = {}; for (const q of secs) if (o[q]) z[q] = o[q]; return z; };
      try { const r = await iaWrite({ k, t, text, prog, P, sys: IA.trackPrompt({ kind: k, secs, style: styleOf().name + ' (' + styleOf().ref + ')', guide: IA.guide(P, [k], S.bpm, S.scale) }), user: 'Escribe ' + TRK(t).name.toLowerCase() + ' para toda la canción, a ' + S.bpm + ' BPM, en ' + keyName(S.root, S.scale) + '. En las notas de abajo, [paso, duración, grado].\n\n' + secs.map((q, i) => 'SECCIÓN «' + q + '»\n' + iaCtx(first[i], t)).join('\n\n') + '\n\nPetición: ' + text, get: j => { const z = num(j); let b = null; for (const q in z) try { const n = IA.clip(z[q], k, S.root, S.scale, 2); if (!b || n.length > b.length) b = n; } catch (e) { /* sección vacía */ } if (!b) throw new Error('la respuesta no trae notas'); return b; } });
        if (r.weak && iaLocalPart(text, t, null)) { $('iaOut').textContent = 'La IA no ha dado con ese ritmo, así que lo ha tocado el generador.'; return; } const z = num(r.j); let n = 0; for (const s of list) { const q = z[base(S.scenes[s].name)]; if (!q) continue; const cur = clipOf(s, t), bars = cur && !cur.steps ? cur.bars : Math.max(1, ...TRS.filter(x => x !== t && clipOf(s, x) && !isLoopT(x)).map(x => barsOf(clipOf(s, x)))) || 4; let N = null; try { N = IA.clip(q, k, S.root, S.scale, bars); } catch (e) { N = null; } if (N) { S.scenes[s].clips[ck(t)] = { notes: N, bars }; n++; } else if (Array.isArray(q.notas) && !q.notas.length) delete S.scenes[s].clips[ck(t)]; }
        sel.t = t; renderGrid(); if (curView === 'editar') edLayout(); save(); $('iaOut').textContent = String(r.j.explicacion || ''); toast(TRK(t).name + ' en ' + n + (n === 1 ? ' escena' : ' escenas')); prepareAll().catch(() => {}); } catch (e) { toast('IA: ' + e.message); }
    });
  }
  $('iaSong').onclick = () => iaSong(); $('iaClip').onclick = () => iaClip(''); $('iaTrk').onclick = () => iaTrack(); $('iaVar').onclick = () => iaClip('Haz una variación de lo que toca ahora esta pista: conserva el carácter y cambia lo justo para que no se repita'); $('iaKey').onclick = () => iaCfg(); document.querySelectorAll('#iaIdeas button').forEach(b => b.onclick = () => { $('iaText').value = b.dataset.t || b.textContent; });

  /* ============ CAMBIAR DE ESTILO sin perder la canción ============ */
  // La estructura (escenas, vueltas, duración de cada clip) y el tono se quedan. Por pista: «same» las mismas notas · «adapt» los mismos
  // acordes con el ritmo del estilo · «new» otra vez de cero (acordes del estilo si ninguna pista guarda los de antes) · «voz» (sinte, desde un audio).
  let lastSong = null;
  const secOf = sc => { const n = sc.sec || sc.name.replace(/\s+\d+$/, ''); return DH.SECTIONS.includes(sc.name) ? sc.name : DH.SECTIONS.includes(n) ? n : /estrib|coro|fuerte/i.test(n) ? 'Estribillo' : /puente|l[ií]nea|solo/i.test(n) ? 'Puente' : /intro|cuenta/i.test(n) ? 'Intro' : /final|golpe/i.test(n) ? 'Final' : 'Verso'; };
  const barsOf = c => c.steps ? Math.max(1, Math.ceil(c.steps / 16)) : c.bars || 4;
  const tonHash = sc => { let h = 7; TRS.forEach(t => { if (!melodic(t)) return; const c = sc.clips[ck(t)]; for (const n of (c && c.notes) || []) h = (h * 31 + n.p * 97 + Math.round(n.t * 16)) | 0; }); return h; };
  function restyle(o) {   // o: {style, mode: [por pista], sounds, tempo: 'keep'|'style'}
    lastSong = { S: JSON.stringify(S) }; const st = DH.STYLES.find(x => x.id === o.style) || styleOf(), bpm0 = S.bpm; S.style = st.id;
    const tonal = TRS.filter(melodic), keep = tonal.some(t => o.mode[t] !== 'new' && S.scenes.some((_, s) => clipOf(s, t))), memo = new Map(), key = { root: S.root, scale: S.scale };
    S.scenes.forEach((sc, s) => {
      const has = TRS.filter(t => clipOf(s, t) && !isLoopT(t)); if (!has.length) return; const sec = secOf(sc), len = Math.max(...has.map(t => barsOf(clipOf(s, t))));
      if (sc.chk != null && sc.chk !== tonHash(sc)) { delete sc.ch; delete sc.chk; }   // se han tocado las notas: los acordes se vuelven a sacar
      const ch = DH.song.chordsOfScene(sc, len, TRS.map(t => ({ kind: kindOf(t), clip: isLoopT(t) || isPads(t) ? null : clipOf(s, t) })), key); if (!sc.ch && keep) sc.ch = ch; if (!keep) { delete sc.ch; delete sc.chk; }
      const drum0 = clipOf(s, 0), kicks0 = {};
      for (const t of TRS) {
        const k = kindOf(t), m = o.mode[t], c = clipOf(s, t); if (k === 'loop' || k === 'pads' || !m || m === 'same') continue;
        if (!c) continue; const bars = barsOf(c);
        const id = t + '|' + m + '|' + sec.replace(/ \d+$/, '') + '|' + bars + '|' + JSON.stringify(keep ? ch : 0) + '|' + (t === 0 || S.lock ? JSON.stringify((drum0 || {}).notes || 0) : ''); let g = memo.get(id);
        if (!g) {
          const op = Object.assign(genOpts(sec), { style: st.id, bars, noFill: m === 'adapt' && isDr(t), seed: S.seed + DH.SECTIONS.indexOf(sec) * 13 + t + (m === 'new' ? 101 : 0), role: m === 'new' ? roleOf(t, sec) : '' }); if (op.role === '-') { delete sc.clips[ck(t)]; continue; } if (keep) op.chords = ch; else { op.chords = null; const pr = st.progs; op.prog = /Estribillo/.test(sec) && pr[1] != null ? pr[1] : sec === 'Puente' && pr[2] != null ? pr[2] : pr[0]; }
          if (op.lock && k === 'bass') { const d = clipOf(s, 0); op.kicks = d && d.notes ? d.notes.filter(n => n.p === 36).map(n => n.t) : null; }
          if (isDr(t) && m === 'adapt') op.useGrooves = false; g = DH.gen.clip(k, op); let n = g.notes;
          if (isDr(t) && m === 'adapt' && c) { const own = x => x.p === 36 || x.p === 38 || x.p === 42 || x.p === 35; n = c.notes.filter(own).concat(n.filter(x => !own(x))); n.sort((a, b) => a.t - b.t); }
          if (!n.length && c && m !== 'new') n = c.notes;   // el estilo no usa esta pista: se queda lo que había
          g = { notes: n, steps: g.steps, src: g.src, op: m === 'new' ? op : null }; memo.set(id, g);
        }
        if (!g.notes.length) { delete sc.clips[ck(t)]; continue; } const x = { notes: g.notes.map(n => Object.assign({}, n)), bars, src: g.src || undefined }; if (g.op) { x.g = DH.gen.mark(g.op); x.g.h = DH.gen.hash(x.notes); } if (g.steps) x.steps = g.steps; if (c && c.laps) x.laps = c.laps; sc.clips[ck(t)] = x;
      }
    });
    S.scenes.forEach(sc => { if (sc.ch) sc.chk = tonHash(sc); });
    if (o.sounds) applyStyleSounds(); setBpm(o.tempo === 'style' ? st.bpm : o.bpm || bpm0);
    sel = { s: Math.min(1, S.scenes.length - 1), t: 0 }; fillGen(); renderGrid(); renderPads(); fillSounds(); renderMixer(); save(); $('gBack').hidden = false; prepareAll().catch(() => {});
  }
  $('gBack').onclick = async () => { if (!lastSong) return; const x = JSON.parse(lastSong.S); stopAll(); const A = lastSong.A || AUDIO; await loadState({ S: x, AUDIO: A }); lastSong = null; $('gBack').hidden = true; save(); toast('Vuelve la canción de antes'); };
  const MODES = { same: 'Igual (mismas notas)', adapt: 'Adaptar (mismos acordes, ritmo del estilo)', new: 'Nueva' }, MODED = { same: 'Igual (mismos golpes)', adapt: 'Adaptar (bombo y caja tuyos, lo demás del estilo)', new: 'La del estilo' };
  const styleOpts = cur => [['Estilos', DH.STYLES.filter(s => !s.band && !s.now)], ['Fusiones oscuras de ahora', DH.STYLES.filter(s => s.now)], ['Al estilo de una banda', DH.STYLES.filter(s => s.band).sort((a, b) => a.name.replace(/^(The|El|La) /, '').localeCompare(b.name.replace(/^(The|El|La) /, '')))]].map(([l, L]) => '<optgroup label="' + l + '">' + L.map(s => '<option value="' + s.id + '"' + (s.id === cur ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</optgroup>').join('');
  const modeSel = (t, list, def) => '<label class="f">' + TRK(t).name + '<select data-m="' + t + '">' + Object.entries(list).map(([k, n]) => '<option value="' + k + '"' + (k === def ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>';
  $('gRestyle').onclick = () => {
    if (!S.scenes.some((_, s) => TRS.some(t => !isLoopT(t) && clipOf(s, t)))) return toast('Primero genera o abre una canción');
    dialog('<h2>Cambiar de estilo</h2><p class="note" style="margin:0">Se quedan las escenas, sus vueltas y el tono. Elige qué pasa con cada pista.</p><label class="f">Estilo nuevo<select id="rsS">' + styleOpts(S.style) + '</select></label>' + TRS.filter(t => !isLoopT(t) && !isPads(t)).map(t => modeSel(t, isDr(t) ? MODED : MODES, isDr(t) ? 'new' : kindOf(t) === 'bass' ? 'adapt' : 'same')).join('') +
      '<label class="f">Tempo<select id="rsT"><option value="keep">El de ahora (' + S.bpm + ')</option><option value="style">El del estilo</option></select></label><label class="f">Sonidos y mezcla<select id="rsM"><option value="1">Los del estilo nuevo</option><option value="0">Los de ahora</option></select></label><div class="bgrp c2"><button id="rsNo">Cancelar</button><button id="rsOk" class="on">Cambiar</button></div>');
    $('rsNo').onclick = closeDlg; $('rsOk').onclick = () => { const mode = []; $('dlgIn').querySelectorAll('[data-m]').forEach(x => { mode[+x.dataset.m] = x.value; }); const o = { style: $('rsS').value, mode, sounds: $('rsM').value === '1', tempo: $('rsT').value }; closeDlg(); restyle(o); show('escenas'); toast('Ahora en «' + styleOf().name + '» · en «Generar» puedes volver atrás'); };
  };

  /* ============ CANCIÓN DESDE UN AUDIO (mezcla o pistas sueltas) ============ */
  const PARTN = { drums: 'Batería', bass: 'Bajo', vocals: 'Voz', other: 'Resto', mix: 'Mezcla' };
  const songName = fs => { const n = [...fs].map(f => { let t = f.name.replace(/\.[^.]+$/, ''); if (/\.zip$/i.test(f.name)) { t = t.replace(/[\s_(\[-]*(stems?|pistas|multitracks?|tracks?|wav|mp3|flac)([\s_()\[\]-]*(wav|mp3|flac|\d+|bits?))*[\s_()\[\]-]*$/i, '').replace(/-{2,}/g, ' – '); if (!/\s/.test(t.replace(/ – /g, ''))) t = t.replace(/[-_]/g, ' '); } return t; }); let p = n[0]; for (const x of n) while (!x.startsWith(p)) p = p.slice(0, -1); if (n.length > 1 && p.length < 3) return 'Canción desde audio'; return (p.replace(/[\s_(\[-]+$/, '') || 'Canción').slice(0, 60); };
  async function readParts(files) {   // archivos sueltos o un zip con las pistas
    const L0 = []; for (const f of files) { if (/\.zip$/i.test(f.name)) { for (const e of await DH.zip.list(f)) if (/\.(wav|mp3|flac|m4a|ogg|aiff?)$/i.test(e.name) && !/__MACOSX/.test(e.name)) { const u = await DH.zip.read(f, e); L0.push({ name: e.name.split('/').pop(), ab: u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) }); } } else L0.push({ name: f.name, ab: await f.arrayBuffer() }); }
    if (!L0.length) throw new Error('No hay audio en esos archivos'); const AC = {}, list = [], LAB = { kick: 'Bombo', snare: 'Caja', cym: 'Platos', toms: 'Toms', gtr: 'Guitarra', keys: 'Teclas', lead: 'Voz principal', back: 'Coros' }, SGX = DH.song, known = L0.filter(x => SGX.roleOf(x.name) !== 'mix').length;
    const add = (key, ch, sr, mono) => { const src = mono ? [Float32Array.from(ch[0], (v, i) => (v + ch[1][i]) / 2)] : ch, g = AC[key]; if (!g) { AC[key] = { sr, ch: mono ? src : src.map(c => c.slice()) }; return; } src.forEach((x, c) => { let y = g.ch[c]; if (x.length > y.length) { const z = new Float32Array(x.length); z.set(y); y = g.ch[c] = z; } for (let i = 0; i < x.length; i++) y[i] += x[i]; }); }, unk = [];
    for (const x of L0) {
      const b = await actx.decodeAudioData(x.ab), role = L0.length === 1 ? 'mix' : SGX.roleOf(x.name), sub = L0.length === 1 ? '' : SGX.subOf(x.name), ch = [0, 1].map(i => b.getChannelData(Math.min(i, b.numberOfChannels - 1))), sr = b.sampleRate; x.ab = null;
      // una pista que no suena (el separador la saca igual) no cuenta
      let e = 0, n = 0; for (let i = 0; i < ch[0].length; i += 7) { e += ch[0][i] * ch[0][i] + ch[1][i] * ch[1][i]; n += 2; } const quiet = L0.length > 1 && 10 * Math.log10(e / Math.max(1, n) + 1e-12) < -62; list.push(x.name + ' → ' + (quiet ? 'no suena, no se usa' : LAB[sub] || PARTN[role])); if (quiet) continue;
      if (role === 'mix') { if (known >= 2) unk.push({ i: list.length - 1, name: x.name, ch: ch.map(c => c.slice()), sr }); else if (!AC.mix) add('mix', ch, sr); }
      else if (role === 'drums') { if (/^(kick|snare|cym|toms)$/.test(sub)) { add('pieces', ch, sr); if (sub !== 'toms') add('u:' + sub, ch, sr, true); } else add('drums', ch, sr); }
      else if (role === 'vocals') { if (sub) { add('vsub', ch, sr); if (sub === 'lead') add('u:lead', ch, sr, true); } else add('vocals', ch, sr); }
      else if (role === 'other') { if (/instrumental/i.test(x.name) && known > 2) { list[list.length - 1] = x.name + ' → ya está en las demás pistas'; continue; } add('other', ch, sr); add('u:' + (sub || 'rest'), ch, sr, true); }
      else add(role, ch, sr);
    }
    // la batería entera ya lleva el bombo, la caja y los platos sueltos, y la voz entera, la principal y los coros: no se suman dos veces
    const G2 = {}, subs = {}; if (AC.drums || AC.pieces) G2.drums = AC.drums || AC.pieces; if (AC.bass) G2.bass = AC.bass; if (AC.vocals || AC.vsub) G2.vocals = AC.vocals || AC.vsub; if (AC.other) G2.other = AC.other; if (AC.mix) G2.mix = AC.mix; for (const k in AC) if (k.startsWith('u:')) subs[k.slice(2)] = AC[k]; if (!subs.gtr && !subs.keys) delete subs.rest;
    // un archivo sin nombre claro: si es la suma de los demás, la mezcla; si no, un instrumento más
    for (const u of unk) { const P2 = Object.values(G2), st = 97; let a = 0, p = 0, q = 0; for (let i = 0; i < u.ch[0].length; i += st) { let m = 0; for (const z of P2) if (z !== G2.mix) m += z.ch[0][Math.round(i * z.sr / u.sr)] || 0; a += m * u.ch[0][i]; p += m * m; q += u.ch[0][i] ** 2; } const r = a / Math.sqrt(p * q + 1e-12), mix = r > 0.6 && !G2.mix; list[u.i] = u.name + ' → ' + (mix ? 'Mezcla' : 'Resto'); if (mix) G2.mix = u; else { if (!AC.other) { AC.other = G2.other = { sr: u.sr, ch: u.ch }; } else add('other', u.ch, u.sr); } }
    return { parts: G2, subs, list, name: songName(files) };
  }
  const i16 = x => { const y = new Int16Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))); return y; };
  // canción desde un audio: archivos del dispositivo o un enlace (YouTube, SoundCloud…: SH.media, en el programa y en la app de Android)
  const MED = () => (typeof SH !== 'undefined' && SH.media) || null; let lastUrl = '', urlJob = 0;
  let auText = ''; $('gAudio').onclick = () => { auText = ''; audioAsk(); };   // auText: acordes o tablatura que ya estaban pegados al pedir el audio
  const audioAsk = () => { const md = MED(), can = !!(md && md.can());
    dialog('<h2>Canción desde un audio</h2><div class="bsec"><div class="bt">Archivos <small>una mezcla, sus pistas sueltas o un .zip</small></div><button id="auF" class="on">Elegir archivos…</button></div>' +
      (md ? '<div class="bsec"><div class="bt">Enlace <small>' + (can ? md.sites() : 'solo enlaces directos') + '</small></div><input type="url" id="auU" inputmode="url" autocomplete="off" placeholder="' + (can ? 'https://youtube.com/watch?v=…' : 'https://…/cancion.mp3') + '" aria-label="Enlace al audio" value="' + esc(lastUrl) + '"><button id="auG">Bajar y escuchar</button><p class="note" id="auM" aria-live="polite" style="margin:0">' + esc(md.hint()) + '</p></div>' : '') +
      '<button id="auX">Cancelar</button>');
    $('auF').onclick = () => { urlJob++; closeDlg(); $('gAudioIn').click(); }; $('auX').onclick = () => { urlJob++; closeDlg(); }; if (!md) return;
    const go = async () => { const m = ($('auU').value.match(/https?:\/\/\S+/) || [''])[0]; if (!m) { $('auM').textContent = 'Pega un enlace que empiece por https://'; return; }
      lastUrl = m; const job = ++urlJob, say = t => { const e = $('auM'); if (e && job === urlJob) e.textContent = t; }; $('auG').disabled = true; $('auU').disabled = true; say('Bajando el audio…'); step('canción desde enlace');
      try { const r = await md.fromUrl(m, p => say(p.text || 'Bajando el audio…')); if (job !== urlJob) return; const f = new File([r.data], String(r.name || 'Canción').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + '.' + (r.ext || 'm4a')); closeDlg(); await songFrom([f]); }
      catch (e) { if (job !== urlJob) return; console.warn('[DarkHead] enlace', e); say('No se pudo bajar: ' + (e && e.message || e)); $('auG').disabled = false; $('auU').disabled = false; } };
    $('auG').onclick = go; $('auU').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); };
  /* ---- canción desde acordes o tablatura pegados (petición del usuario, 24-12-2026). DH.tab los lee; la letra no se guarda ---- */
  $('gTab').onclick = () => tabDialog();
  const chTxt = c => c.map(x => DH.tab.NOM[x.r] + (x.m ? 'm' : '')).join(' ');
  let lastTab = '', openTo = null;
  /* abrir música escrita (26.12.104): PDF, foto, texto, MIDI, Guitar Pro o MusicXML. Lo que son notas con sus instrumentos va a impDialog; lo que es texto, a la caja de acordes y tablaturas */
  function openScore(cb) { openTo = cb || null; $('gScoreIn').click(); }
  $('mScore').onclick = () => openScore(); $('gScore').onclick = () => openScore();
  $('gScoreIn').onchange = () => { const f = $('gScoreIn').files[0]; $('gScoreIn').value = ''; const cb = openTo; openTo = null; if (f) scoreFile(f, cb); };
  async function scoreFile(f, cb) {
    const I = DH.imp, X = DH.pdf; let S0 = null, R0 = null, ask = null, bad = null; const text = (t, note) => { if (cb) return cb(t, note); lastTab = t; tabDialog({ note }); };
    try { await busy('Abriendo «' + f.name.slice(0, 40) + '»…', async prog => { try { prog(0.1, 'leyendo'); if (I.can(f)) S0 = await I.open(f); else if (X.isPdf(f)) { R0 = await X.read(f, (p, m) => prog(0.1 + 0.85 * p, m)); if (R0.kind === 'partitura' || R0.kind === 'foto' || R0.kind === 'nada') ask = R0.kind; } else if (X.isImg(f)) R0 = { kind: 'riff' }; else { const u = new Uint8Array(await f.arrayBuffer()), h = String.fromCharCode(...u.subarray(0, 4)); if (h === 'MThd') S0 = I.midi(u); else { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { t = new TextDecoder('windows-1252').decode(u); } if (/\u0000/.test(t.slice(0, 400))) throw new Error('no sé leer ese tipo de archivo'); R0 = { kind: 'texto', text: t }; } } } catch (e) { bad = e; } }); if (bad) throw bad; }
    catch (e) { console.warn('[DarkHead] abrir', f.name, e); step('no se ha podido abrir ' + f.name + ': ' + (e && e.message)); return toast('No se ha podido abrir: ' + (e && e.message || e)); }
    if (S0) { step('abierto ' + S0.kind + ': ' + S0.tracks.length + ' instrumentos, ' + S0.bars.length + ' compases'); return cb ? cb(null, null, S0) : impDialog(S0); }
    if (R0.kind === 'riff') return cb ? scoreIA(f, 'imagen', cb, text) : rfUI().images([f]).catch(e => reportError('leer la imagen', e)); if (ask) return scoreIA(f, ask, cb, text); step('PDF: ' + R0.kind + (R0.nums ? ', ' + R0.nums + ' números en ' + R0.bars + ' compases' : '')); text(R0.text, R0.kind === 'tab' ? 'Tablatura dibujada: ' + R0.nums + ' notas en ' + R0.bars + ' compases. Las cuerdas y los trastes son los del PDF; las duraciones salen de la separación entre los números, así que repásalas.' + (R0.approx ? ' En ' + R0.approx + (R0.approx === 1 ? ' compás' : ' compases') + ' van más a ojo.' : '') : '');
  }
  function scoreIA(f, kind, cb, text) {   // partituras, escaneos y fotos: los lee la IA, y solo si el usuario quiere mandarlos
    const why = kind === 'partitura' ? 'Es una partitura en pentagrama.' : kind === 'nada' ? 'En este PDF no encuentro acordes ni tablatura.' : 'Es una imagen, sin texto que copiar.', c = IA.cfg(), who = c.prov === 'claude' ? 'Claude' : 'Gemini';
    dialog('<h2>Leer «' + esc(f.name.slice(0, 40)) + '»</h2><p class="note" style="margin:0">' + why + ' Puede leerlo la IA: el archivo se envía a ' + who + ' y vuelve la música, con cada voz por separado. Suele acertar con hojas de acordes y partituras claras; con las cargadas o las fotos movidas falla notas, así que toca repasarla.</p><p class="note" style="margin:0">Si tienes la partitura en MusicXML, Guitar Pro o MIDI, ábrela así: sale exacta.</p><div class="bgrp c2"><button id="siNo">Cancelar</button><button id="siOk" class="on">' + (IA.ready() ? 'Leer con ' + who : 'Poner la clave…') + '</button></div>');
    $('siNo').onclick = closeDlg; $('siOk').onclick = async () => { if (!IA.ready()) return iaCfg(() => scoreIA(f, kind, cb, text)); closeDlg(); let r = null, er = null; await busy('Leyendo la música…', async prog => { prog(0.2, 'enviando'); try { r = await DH.pdf.ia(f, m => prog(0.5, m)); } catch (e) { er = e; } }); if (er) { console.warn('[DarkHead] leer con IA', er); return toast('IA: ' + er.message); } const note = 'Leído con IA: repásalo antes de darlo por bueno.' + (r.note ? ' ' + r.note : ''); if (r.song) { r.song.note = note; return cb ? cb(null, note, r.song) : impDialog(r.song); } text(r.text, note); };
  }
  // enlace de Songsterr: qué hacer con él
  const songsterrNote = t => { const m = /https?:\/\/\S*songsterr\.com\S*/i.exec(t || ''); if (!m) return ''; const x = DH.imp.songsterr(m[0]) || {}; return '<p class="note" style="margin:0"><b>Songsterr' + (x.title ? ': ' + esc(x.title) : '') + '.</b> La web no deja sacar las notas del enlace, pero sí exportar la canción entera, en MIDI o en Guitar Pro, con su plan Plus: abre la canción, menú ⋯ o «Export», y luego abre aquí el archivo. Salen todos los instrumentos por separado y eliges cuáles usar.<br>Si solo quieres un riff, haz una captura y ábrela con «Desde una captura».<br><a href="' + esc(m[0]) + '" target="_blank" rel="noopener">Abrir en Songsterr</a></p>'; };
  function tabDialog(o0) {
    o0 = o0 || {}; const mel = TRS.filter(melodic), t0 = mel.includes(sel.t) ? sel.t : mel[0], has = S.scenes.some((_, s) => TRS.some(t => clipOf(s, t)));
    dialog('<h2>Desde acordes, tablatura o partitura</h2><button id="tbFi">Abrir PDF, foto, MIDI, Guitar Pro…</button><textarea id="tbX" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;white-space:pre;overflow:auto" placeholder="Verso: Am E F Em&#10;Estribillo: C Dm F G&#10;&#10;También: acordes encima de la letra, tablatura de bajo (4 cuerdas), de guitarra (6) o de batería (HH, SD, BD…), o un enlace de Songsterr"></textarea><button id="tbDr" hidden></button><div id="tbN"></div><div id="tbP"></div>' +
      '<div class="bgrp c3" id="tbW"><button data-w="song">Canción nueva</button><button data-w="track">Un instrumento</button><button data-w="clip">Un clip</button></div>' +
      '<div id="tbSel"><div class="row"><label class="f">Instrumento<select id="tbT">' + mel.map(t => '<option value="' + t + '">' + (t + 1) + ' · ' + esc(TRK(t).name) + '</option>').join('') + '</select></label><label class="f" id="tbEl">Escena<select id="tbE">' + S.scenes.map((x, i) => '<option value="' + i + '">' + esc(x.name) + '</option>').join('') + '</select></label></div><div class="row"><label class="f">Lo que toca<select id="tbL"></select></label><label class="f" id="tbQl">Parte de lo pegado<select id="tbQ"></select></label></div><label class="chk" id="tbKl"><input type="checkbox" id="tbK"><span id="tbKt"></span></label></div>' +
      '<div class="row"><label class="f">Cada acorde dura<select id="tbD"><option value="1">1 compás</option><option value="2">2 compases</option><option value="4">4 compases</option></select></label><label class="f" id="tbFl">Forma<select id="tbF"><option value="full">Canción entera</option><option value="asis">Solo lo pegado</option></select></label></div>' +
      '<div id="tbSong"><div class="row"><label class="f">Estilo<select id="tbS">' + styleOpts(S.style) + '</select></label><label class="f sm">Tempo<input type="number" id="tbB" min="40" max="240" step="0.1"></label></div><div class="row"><label class="f sm">Tono<select id="tbR">' + DH.NOTA.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') + '</select></label><label class="f">Escala<select id="tbC">' + DH.SCALES.map((x, i) => '<option value="' + i + '">' + x.name + '</option>').join('') + '</select></label></div>' +
      '<button id="tbAu">Añadir también el audio de la canción…</button></div><div class="bgrp c2"><button id="tbNo">Cancelar</button><button id="tbOk" class="on">Crear la canción</button></div>');
    let P = null, L = [], handF = false, handT = false, where = o0.where || (has && tabWhere) || 'song'; const bpmS = () => { $('tbB').value = (DH.STYLES.find(x => x.id === $('tbS').value) || {}).bpm || S.bpm; }; bpmS(); $('tbS').onchange = bpmS; $('tbX').value = lastTab; $('tbT').value = t0; $('tbE').value = sel.s;
    const riffK = t => kindOf(t) === 'bass' ? 'bass' : 'gtr', lack = () => { const t = +$('tbT').value; return P.parts.some(p => p.riff[riffK(t)]); };
    const roles = () => { const t = +$('tbT').value, v = $('tbL').value, e = $('tbL'); e.replaceChildren(); if (P && lack()) e.append(new Option(kindOf(t) === 'bass' ? 'La tablatura de bajo' : 'La tablatura de guitarra', 'tab')); if (P && P.parts.some(p => p.ch.length)) { if (!isDr(t)) e.append(new Option('Lo del estilo (' + styleOf().name + ')', '')); roleGroups(kindOf(t), 'Con estos acordes').forEach(([g, it]) => e.append(optg(g, it))); } if ([...e.options].some(x => x.value === v) && v !== '') e.value = v; };
    const paint = () => { $('tbW').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.w === where); b.disabled = b.dataset.w === 'track' && !has; }); $('tbSel').hidden = where === 'song'; $('tbSong').hidden = $('tbFl').hidden = where !== 'song'; $('tbEl').hidden = $('tbQl').hidden = where !== 'clip'; const d = P && P.key && where !== 'song' ? ((S.root - P.key.root) % 12 + 12) % 12 : 0; $('tbKl').hidden = !d; if (d) $('tbKt').textContent = 'Pasar al tono de tu canción (' + keyName(S.root, S.scale) + '); lo pegado está en ' + keyName(P.key.root, P.key.scale); $('tbOk').textContent = where === 'song' ? 'Crear la canción' : where === 'track' ? 'Poner en la canción' : 'Poner en el clip'; $('tbOk').disabled = !L.length || (where !== 'song' && !$('tbL').options.length); };
    const look = () => { lastTab = $('tbX').value; P = DH.tab.parse(lastTab); const dt = DH.batab.parse(lastTab).bars; $('tbDr').hidden = !dt.length; $('tbDr').textContent = 'Poner la batería (' + dt.length + (dt.length === 1 ? ' compás)…' : ' compases)…'); $('tbDr').onclick = () => { closeDlg(); drumDialog(dt, 'De lo pegado'); }; const soloDr = dt.length && !P.parts.length; $('tbDr').classList.toggle('on', !!soloDr); $('tbW').hidden = $('tbD').closest('.row').hidden = $('tbOk').hidden = soloDr; if (!handF) $('tbF').value = P.parts.length > 4 ? 'asis' : 'full'; L = DH.tab.scenes(P, { per: +$('tbD').value, form: where === 'song' ? $('tbF').value : 'asis' }); if (P.key && !handT) { $('tbR').value = P.key.root; $('tbC').value = P.key.scale; } const q = $('tbQ').value; $('tbQ').replaceChildren(...L.map((x, i) => new Option(x.name + ' (' + x.len + (x.len === 1 ? ' compás)' : ' compases)'), i))); if (+q < L.length && q !== '') $('tbQ').value = q; roles(); $('tbN').innerHTML = (o0.note ? '<p class="note" style="margin:0">' + esc(o0.note) + '</p>' : '') + songsterrNote(lastTab);
      $('tbP').innerHTML = !lastTab.trim() ? '' : !P.parts.length ? (songsterrNote(lastTab) || dt.length ? '' : '<p class="note" style="margin:0">Aquí no veo acordes ni tablatura.</p>') : '<p class="note" style="margin:0">' + P.parts.map(p => '<b>' + esc(p.name) + '</b>: ' + [p.ch.length ? esc(p.ch.map(c => c.n).join(' ')) + (p.reps > 1 ? ' (×' + p.reps + ')' : '') : '', p.riff.bass ? 'riff de bajo, ' + p.riff.bass.bars + (p.riff.bass.bars === 1 ? ' compás' : ' compases') : '', p.riff.gtr ? 'riff de guitarra, ' + p.riff.gtr.bars + (p.riff.gtr.bars === 1 ? ' compás' : ' compases') : ''].filter(Boolean).join(' + ')).join('<br>') + (where === 'song' ? '<br>' + L.reduce((a, x) => a + x.len * x.reps, 0) + ' compases en ' + L.length + ' escenas' : '') + P.warn.map(w => '<br>⚠ ' + esc(w)).join('') + '</p>'; paint(); if (soloDr) $('tbSel').hidden = $('tbSong').hidden = true; };
    $('tbW').querySelectorAll('button').forEach(b => b.onclick = () => { where = b.dataset.w; look(); }); $('tbT').onchange = () => { roles(); paint(); }; $('tbFi').onclick = () => openScore();
    $('tbX').oninput = () => { o0.note = ''; look(); }; $('tbD').onchange = look; $('tbF').onchange = () => { handF = true; look(); }; $('tbR').onchange = $('tbC').onchange = () => { handT = true; }; look(); $('tbNo').onclick = closeDlg; $('tbAu').onclick = () => { auText = $('tbX').value; closeDlg(); audioAsk(); };
    $('tbOk').onclick = async () => { if (!L.length) return; tabWhere = where; if (where !== 'song') { const o = { where, t: +$('tbT').value, s: +$('tbE').value, role: $('tbL').value, part: +$('tbQ').value || 0, k: !$('tbKl').hidden && $('tbK').checked ? (d => d > 6 ? d - 12 : d)(((S.root - P.key.root) % 12 + 12) % 12) : 0 }; closeDlg(); try { return applyTab(L, o); } catch (e) { return reportError('poner la tablatura', e); } }
      if (has && !confirm('Se sustituye la canción que tienes abierta (podrás volver con ↶). ¿Seguir?')) return; const o = { style: $('tbS').value, bpm: Math.max(40, Math.min(240, +$('tbB').value || 120)), root: +$('tbR').value, scale: +$('tbC').value, keyed: handT || !!P.key }; closeDlg(); try { await hiHold(() => makeTab(L, o)); } catch (e) { reportError('crear desde acordes', e); } };
  }
  /* compases de batería leídos (captura o texto) → un clip en las escenas que se elijan, o repartidos en orden por toda la canción */
  function drumDialog(B, from) {
    return new Promise(done => {
      const n = B.length, bad = B.filter(b => !b.ok).length, sig = b => (b.len % 1 ? b.len * 2 + '/8' : b.len + '/4'), per = DH.batab.period(B), has = S.scenes.some((_, s) => TRS.some(t => clipOf(s, t))); let hear = null; const stopH = () => { if (hear) { clearTimeout(hear.tm); try { hear.g.disconnect(); } catch (e) {} hear = null; if ($('dtH')) $('dtH').textContent = '▶ Oír'; } };
      dialog('<h2>Batería</h2><p class="note" style="margin:0">' + esc(from) + ': ' + n + (n === 1 ? ' compás' : ' compases') + ' de ' + sig(B[0]) + (per < n ? ', que repiten ' + (per === 1 ? 'el mismo' : 'los ' + per + ' primeros') : '') + '.' + (bad ? '<br>⚠ ' + (bad === 1 ? 'En un compás' : 'En ' + bad + ' compases') + ' el ritmo es dudoso: óyelo antes.' : '') + '</p><div class="row"><label class="f sm">Desde<input type="number" id="dtA" min="1" max="' + n + '" value="1"></label><label class="f sm">Compases<input type="number" id="dtN" min="1" max="' + Math.min(16, n) + '" value="' + Math.min(16, per) + '"></label><button id="dtH" style="align-self:end">▶ Oír</button></div>' +
        '<label class="f">Dónde<select id="dtW"><option value="s">En las escenas que marque</option>' + (has && n > 1 ? '<option value="all">Repartida en orden por toda la canción</option>' : '') + '</select></label><div class="plist" id="dtS">' + S.scenes.map((x, i) => '<label class="chk"><input type="checkbox" value="' + i + '"' + (i === sel.s ? ' checked' : '') + '><span>' + esc(x.name) + '</span></label>').join('') + '<label class="chk"><input type="checkbox" value="new"><span>Una escena nueva</span></label></div><div class="bgrp c2"><button id="dtX">Cancelar</button><button id="dtOk" class="on">Poner la batería</button></div>');
      const cut = () => { const a = Math.max(1, Math.min(n, Math.round(+$('dtA').value) || 1)) - 1; return B.slice(a, a + Math.max(1, Math.min(16, Math.round(+$('dtN').value) || 1))); }; $('dtW').onchange = () => { const all = $('dtW').value === 'all'; $('dtS').hidden = all; $('dtN').disabled = all; }; $('dtX').onclick = () => { stopH(); closeDlg(); done(false); };
      $('dtH').onclick = async () => { if (hear) return stopH(); await ensureAudio(); if (T.playing) stopAll(); const g = actx.createGain(); g.gain.value = 0.6; g.connect(actx._out); const D = new DH.Drums(actx, g), c = DH.batab.clip(cut()), sp = 60 / bpmOf(sel.s), t0 = actx.currentTime + 0.12, L = clipBeats(c); D.src = 'synth'; c.notes.filter(x => x.t < 32).forEach(x => D.hit(x.p, x.v, t0 + x.t * sp)); $('dtH').textContent = '■ Parar'; hear = { g, tm: setTimeout(stopH, Math.min(32, L) * sp * 1000 + 600) }; };
      $('dtOk').onclick = async () => { const w = $('dtW').value, L1 = [...$('dtS').querySelectorAll('input:checked')].map(x => x.value); if (w === 's' && !L1.length) return toast('Elige al menos una escena'); const C = cut(), a0 = Math.max(1, Math.min(n, Math.round(+$('dtA').value) || 1)) - 1; stopH(); closeDlg();
        try { await hiHold(async () => { let k = 0, L = []; const put = (s, bs) => { const c = DH.batab.clip(bs); if (c.notes.length) { S.scenes[s].clips[ck(0)] = c; L.push(s); } }; if (w === 'all') { let i = a0; S.scenes.forEach((sc, s) => { if (!TRS.some(t => clipOf(s, t))) return; const m = Math.max(1, Math.round(sceneBeats(s) / B[0].len)); put(s, Array.from({ length: m }, () => B[i++ % n])); }); } else L1.forEach(x => { if (x === 'new') S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); put(x === 'new' ? S.scenes.length - 1 : +x, C); }); if (!L.length) return toast('En esos compases no hay ningún golpe'); sel = { s: L[0], t: 0 }; renderGrid(); if (curView === 'editar') edLayout(); save(); show('escenas'); prepareAll(L).catch(() => {}); toast('Batería puesta en ' + (L.length === 1 ? '«' + S.scenes[L[0]].name + '»' : L.length + ' escenas')); }); } catch (e) { reportError('poner la batería', e); } done(true); };
    });
  }
  let tabWhere = '';
  /* acordes o tablatura en un solo instrumento o en un solo clip; lo demás no se toca. o: {where, t, s, role: 'tab' (las notas escritas) u otro papel del generador, part, k: transporte} */
  function applyTab(L, o) {
    const t = o.t, k = kindOf(t), rk = k === 'bass' ? 'bass' : 'gtr', mv = c => ({ r: ((c.r + o.k) % 12 + 12) % 12, m: !!c.m }), base = n => partOf(n);
    const one = (x, bars, sec, i) => { if (o.role === 'tab') { const N = x[rk]; if (!N) return null; const out = []; for (let b = 0; b < bars; b += x.len) for (const n of N) if (n.t + b * 4 < bars * 4 - 1e-6) out.push({ t: n.t + b * 4, d: Math.min(n.d, bars * 4 - n.t - b * 4), p: n.p + o.k + (k === 'synth' || k === 'keys' ? 12 : 0), v: n.v }); return out.length ? { notes: out, bars } : null; }
      if (!x.ch) return null; const op = Object.assign(genOpts(sec), { bars, chords: Array.from({ length: bars }, (_, b) => mv(x.ch[b % x.ch.length])), role: o.role || roleOf(t, sec) || '', seed: S.seed + i * 13 + t, useGrooves: false }); if (op.role === '-') op.role = ''; let g = DH.gen.clip(k, op); if (!g.notes.length) g = DH.gen.clip(k, Object.assign({}, op, { role: k === 'synth' ? 'arpegio' : k === 'keys' ? 'pad' : k === 'gtr' ? 'arpegio' : 'punk' })); if (!g.notes.length) return null; const c = { notes: g.notes, bars, g: DH.gen.mark(op) }; if (op.role) c.g.ro = op.role; if (g.steps) c.steps = g.steps; c.g.h = DH.gen.hash(c.notes); return c; };
    let n = 0; if (o.where === 'clip') { const x = L[o.part] || L[0], c = one(x, Math.max(1, x.len), secOf(S.scenes[o.s]), o.s); if (!c) return toast('En esa parte no hay ' + (o.role === 'tab' ? 'tablatura para este instrumento' : 'acordes')); S.scenes[o.s].clips[ck(t)] = c; n = 1; }
    else { const used = {}, list = S.scenes.map((_, s) => s).filter(s => TRS.some(q => clipOf(s, q))); list.forEach((s, i) => { const sec = secOf(S.scenes[s]), C = L.filter(x => base(x.sec) === base(sec)), U = C.length ? C : L, j = used[base(sec)] = (used[base(sec)] == null ? -1 : used[base(sec)]) + 1, x = U[C.length ? j % U.length : i % U.length], c = one(x, Math.max(1, Math.round(sceneBeats(s) / 4)), sec, s); if (c) { const old = clipOf(s, t); if (old && old.laps) c.laps = old.laps; S.scenes[s].clips[ck(t)] = c; n++; } }); if (!n) return toast('Lo pegado no tiene ' + (o.role === 'tab' ? 'tablatura para este instrumento' : 'acordes')); }
    sel = { s: o.where === 'clip' ? o.s : sel.s, t }; renderGrid(); if (curView === 'editar') edLayout(); save(); show('escenas'); prepareAll(o.where === 'clip' ? [o.s] : null).catch(() => {}); toast(TRK(t).name + (o.where === 'clip' ? ' de «' + S.scenes[o.s].name + '»' : ' en ' + n + (n === 1 ? ' escena' : ' escenas')) + ': puesto. Lo demás sigue igual');
  }

  /* ---- canción escrita con sus instrumentos (MIDI, Guitar Pro, MusicXML o partitura leída) ---- */
  let hearN = null; function hearStop() { if (!hearN) return; const h = hearN; hearN = null; clearTimeout(h.tm); try { h.g.gain.setTargetAtTime(0, actx.currentTime, 0.03); } catch (e) {} setTimeout(() => { try { h.g.disconnect(); } catch (e) {} }, 400); if (h.b) h.b.textContent = '▶'; }
  async function hearTrack(S0, i, b) { const was = hearN && hearN.i === i; hearStop(); if (was) return; await ensureAudio(); if (T.playing) stopAll(); const x = S0.tracks[i], g = actx.createGain(); g.gain.value = 0.5; g.connect(actx._out); const a = Math.max(0, Math.floor(x.notes[0].t / 4) * 4), sp = 60 / S0.bpm, t0 = actx.currentTime + 0.12, N = (x.drums ? DH.imp.drums(x.notes) : x.notes).filter(n => n.t >= a && n.t < a + 32); if (x.drums) { const D = new DH.Drums(actx, g); D.src = 'synth'; N.forEach(n => D.hit(n.p, n.v, t0 + (n.t - a) * sp)); } else { const y = new DH.Synth(actx, g); y.setPreset(synthIdx(x.role === 'bass' ? 'Lead Odyssey' : 'Piano Casete')); N.forEach(n => y.noteOn(n.p, n.v * 0.8, t0 + (n.t - a) * sp, n.d * sp)); } hearN = { i, g, b, tm: setTimeout(hearStop, 32 * sp * 1000 + 900) }; b.textContent = '■'; }
  function impDialog(S0) {
    const I = DH.imp, PL = I.plan(S0), has = S.scenes.some((_, s) => TRS.some(t => clipOf(s, t))), mel = TRS.filter(t => !isLoopT(t) && !isPads(t)), inst = (x, i) => esc(x.name) + ' · ' + I.roleName[x.role] + ' · ' + x.notes.length + (x.notes.length === 1 ? ' nota' : ' notas'), odd = S0.bars.find(b => Math.abs(b.len - 4) > 0.01), src = TRS.map(k => { const i = PL.to.indexOf(k); return i >= 0 ? (k ? String(i) : 'dr') : k ? 'gen' : 'gen'; }), kinds = PL.kinds.slice(); let where = 'song';
    dialog('<h2>' + esc(S0.title || 'Canción') + '</h2><p class="note" style="margin:0">' + esc([S0.kind, S0.artist, S0.bars.length + ' compases', (Math.round(S0.bpm * 10) / 10 + ' BPM').replace('.', ',')].filter(Boolean).join(' · ')) + (S0.tempos.length > 1 && S0.tempos.some(t => Math.abs(t.bpm - S0.bpm) > 0.6) ? '<br>El tempo cambia: cada escena lleva el suyo.' : '') + (odd ? '<br>Tiene compases de ' + odd.n + '/' + odd.d + ': esas escenas duran lo que miden.' : '') + (S0.note ? '<br>⚠ ' + esc(S0.note) : '') + '</p>' +
      '<div class="bsec"><div class="bt">Instrumentos del archivo <small>▶ para oírlos</small></div><div class="plist" id="imL">' + S0.tracks.map((x, i) => '<div class="iml"><button data-h="' + i + '" aria-label="Oír ' + esc(x.name) + '">▶</button><span>' + inst(x, i) + '</span></div>').join('') + '</div></div>' +
      '<div class="bgrp c3" id="imW"><button data-w="song">Canción nueva</button><button data-w="track">Un instrumento</button><button data-w="clip">Un clip</button></div><div id="imS"></div><div id="imO"></div><div class="bgrp c2"><button id="imNo">Cancelar</button><button id="imOk" class="on">Crear la canción</button></div>');
    $('imL').querySelectorAll('[data-h]').forEach(b => b.onclick = () => hearTrack(S0, +b.dataset.h, b).catch(e => reportError('oír el instrumento', e)));
    const opt = (v, n, on) => '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + n + '</option>', drs = S0.tracks.filter(x => x.role === 'drums');
    const paint = () => {
      $('imW').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.w === where); b.disabled = b.dataset.w === 'track' && !has; }); $('imOk').textContent = where === 'song' ? 'Crear la canción' : where === 'track' ? 'Poner en la canción' : 'Poner en el clip';
      if (where === 'song') {
        $('imS').innerHTML = TRS.map(t => '<div class="gtk" style="--tc:' + KINDS[kinds[t]].col + '"><div class="row"><select data-k="' + t + '" aria-label="Instrumento de la pista ' + (t + 1) + '">' + (t ? ['bass', 'gtr', 'synth', 'keys'] : ['drums']).map(k => opt(k, (t + 1) + ' · ' + KINDS[k].name, k === kinds[t])).join('') + '</select></div><div class="row"><select data-s="' + t + '" aria-label="Lo que toca la pista ' + (t + 1) + '">' + (t ? S0.tracks.map((x, i) => x.role === 'drums' ? '' : opt(i, inst(x, i), src[t] === String(i))).join('') : drs.length ? opt('dr', 'La batería del archivo' + (drs.length > 1 ? ' (' + drs.length + ' pistas juntas)' : ''), src[0] === 'dr') : '') + opt('gen', t ? 'Lo del estilo, con estos acordes' : 'La del estilo', src[t] === 'gen') + opt('no', 'Vacía', src[t] === 'no') + '</select></div></div>').join('');
        const left = S0.tracks.filter((x, i) => x.role !== 'drums' && !src.includes(String(i))).length;
        $('imO').innerHTML = (left ? '<p class="note" style="margin:0">' + (left === 1 ? 'Queda fuera un instrumento' : 'Quedan fuera ' + left + ' instrumentos') + ' (la canción tiene 4 pistas). Cámbialo arriba, o súmalo después con «Un instrumento».</p>' : '') + '<div class="row"><label class="f">Sonidos y mezcla<select id="imSt">' + styleOpts(S.style) + '</select></label></div><div class="row"><label class="f">Escenas<select id="imM"><option value="fiel">Todo tal cual, nota a nota</option><option value="res">Resumida: las vueltas parecidas se juntan</option></select></label></div>';
        $('imS').querySelectorAll('[data-k]').forEach(e => e.onchange = () => { kinds[+e.dataset.k] = e.value; keep(); paint(); }); $('imS').querySelectorAll('[data-s]').forEach(e => e.onchange = () => { const t = +e.dataset.s; src[t] = e.value; const x = S0.tracks[+e.value]; if (t && x) kinds[t] = x.role === 'voz' ? 'synth' : x.role; keep(); paint(); }); $('imSt').value = st0; $('imM').value = md0;
      } else {
        $('imS').innerHTML = '<label class="f">Del archivo<select id="imI">' + S0.tracks.map((x, i) => opt(i, inst(x, i), i === one)).join('') + '</select></label><div class="row"><label class="f">A la pista<select id="imT">' + mel.map(t => opt(t, (t + 1) + ' · ' + esc(TRK(t).name))).join('') + '</select></label>' + (where === 'clip' ? '<label class="f">Escena<select id="imE">' + S.scenes.map((x, i) => opt(i, esc(x.name), i === sel.s)).join('') + '</select></label>' : '') + '</div><div class="row"><label class="f">Desde el compás<input type="number" id="imA" min="1" max="' + S0.bars.length + '" value="1"></label>' + (where === 'clip' ? '<label class="f">Cuántos<select id="imB">' + [1, 2, 4, 8].map(n => opt(n, n + (n === 1 ? ' compás' : ' compases'), n === 4)).join('') + '</select></label>' : '') + '</div><label class="chk" id="imKl"><input type="checkbox" id="imK"><span id="imKt"></span></label><p class="note" id="imH" style="margin:0"></p>';
        const upd = () => { one = +$('imI').value; const x = S0.tracks[one], dr = x.role === 'drums', want = dr ? 0 : mel.find(t => kindOf(t) === (x.role === 'voz' ? 'synth' : x.role)); if (want != null && !hand) $('imT').value = want; $('imA').value = where === 'clip' ? firstBar(S0, one) + 1 : 1; key(); }, key = () => { const x = S0.tracks[one], t = +$('imT').value, K = keyOfSong(S0), d = x.role !== 'drums' && !isDr(t) ? ((S.root - K.root) % 12 + 12) % 12 : 0, bad = (x.role === 'drums') !== isDr(t); $('imKl').hidden = !d; $('imKt').textContent = 'Pasar al tono de tu canción (' + keyName(S.root, S.scale) + '); el archivo está en ' + keyName(K.root, K.scale); $('imH').textContent = bad ? 'La batería solo puede ir a la pista de batería, y al revés.' : where === 'track' ? 'Se reparte por tus escenas en orden, cada una con los compases que dura. Lo demás no se toca.' : 'Solo cambia ese clip.'; $('imOk').disabled = bad; }; let hand = false; $('imI').onchange = () => { hand = false; upd(); }; $('imT').onchange = () => { hand = true; key(); }; upd(); $('imO').innerHTML = '';
      }
      if (where === 'song') $('imOk').disabled = src.every(x => x === 'no' || x === 'gen');
    }; let one = Math.max(0, S0.tracks.findIndex(x => x.role === kindOf(sel.t))), st0 = S.style, md0 = 'fiel'; const keep = () => { if ($('imSt')) { st0 = $('imSt').value; md0 = $('imM').value; } };
    $('imW').querySelectorAll('button').forEach(b => b.onclick = () => { keep(); where = b.dataset.w; paint(); }); paint(); $('imNo').onclick = () => { hearStop(); closeDlg(); };
    $('imOk').onclick = async () => { hearStop(); if (where === 'song') { keep(); if (has && !confirm('Se sustituye la canción que tienes abierta (podrás volver con ↶). ¿Seguir?')) return; closeDlg(); return hiHold(() => impSong(S0, { src, kinds, style: st0, mode: md0 })).catch(e => reportError('crear desde ' + S0.kind, e)); } const o = { where, i: +$('imI').value, t: +$('imT').value, s: $('imE') ? +$('imE').value : 0, a: Math.max(0, Math.min(S0.bars.length - 1, (+$('imA').value || 1) - 1)), n: $('imB') ? +$('imB').value : 0, k: !$('imKl').hidden && $('imK').checked ? (d => d > 6 ? d - 12 : d)(((S.root - keyOfSong(S0).root) % 12 + 12) % 12) : 0 }; closeDlg(); try { impPart(S0, o); } catch (e) { reportError('poner el instrumento', e); } };
  }
  const firstBar = (S0, i) => { const t = S0.tracks[i].notes[0].t; let k = 0; while (k + 1 < S0.bars.length && S0.bars[k + 1].b <= t + 0.05) k++; return k; };
  const keyOfSong = S0 => { if (S0._k) return S0._k; const h = new Float32Array(12); S0.tracks.forEach(x => { if (x.role !== 'drums') x.notes.forEach(n => { h[((n.p % 12) + 12) % 12] += Math.min(4, n.d) * (x.role === 'bass' ? 1.5 : 1); }); }); const m = Math.max(1e-6, ...h); return S0._k = DH.loop.key(h.map(v => v / m)); };
  // notas de un instrumento del archivo, en el registro del instrumento de la app
  const impNotes = (x, k) => { if (k === 'drums') return DH.imp.drums(x.notes); const lim = { bass: [23, 55], gtr: [36, 88], synth: [30, 100], keys: [24, 100] }[k] || [24, 100], ps = x.notes.map(n => n.p).sort((a, b) => a - b), md = ps[ps.length >> 1] || 60; let sh = 0; if (k === 'bass') while (md + sh > 50) sh -= 12; return x.notes.map(n => { let p = n.p + sh; while (p < lim[0]) p += 12; while (p > lim[1]) p -= 12; return Object.assign({}, n, { p }); }); };
  function impPart(S0, o) {   // un instrumento del archivo en una pista (repartido por las escenas) o en un clip
    const t = o.t, k = kindOf(t), N = impNotes(S0.tracks[o.i], k), b0 = S0.bars[o.a].b, end = S0.bars[S0.bars.length - 1].b + S0.bars[S0.bars.length - 1].len, cut = (a, len) => N.filter(n => n.t >= a - 0.02 && n.t < a + len - 0.02).map(n => ({ t: Math.round(Math.max(0, n.t - a) * 960) / 960, d: Math.round(Math.min(n.d, a + len - n.t) * 1000) / 1000, p: n.p + (isDr(t) ? 0 : o.k), v: Math.round(n.v * 100) / 100 })), clipL = (L, beats) => beats % 4 ? { notes: L, bars: Math.ceil(beats / 4), steps: Math.round(beats * 4) } : { notes: L, bars: beats / 4 };
    let n = 0; if (o.where === 'clip') { const z = S0.bars[Math.min(S0.bars.length - 1, o.a + o.n - 1)], len = z.b + z.len - b0, L = cut(b0, len); if (!L.length) return toast('En esos compases ese instrumento no toca'); S.scenes[o.s].clips[ck(t)] = clipL(L, len); n = 1; sel = { s: o.s, t }; }
    else { let p = b0; for (let s = 0; s < S.scenes.length; s++) { if (!TRS.some(q => q !== t && clipOf(s, q)) && !clipOf(s, t)) continue; if (p >= end - 0.1) p = b0; const len = sceneBeats(s), L = cut(p, len); if (L.length) { S.scenes[s].clips[ck(t)] = { notes: L, bars: len / 4 }; n++; } else delete S.scenes[s].clips[ck(t)]; p += len; } sel.t = t; }
    renderGrid(); if (curView === 'editar') edLayout(); save(); show('escenas'); prepareAll(o.where === 'clip' ? [o.s] : null).catch(() => {}); toast(S0.tracks[o.i].name + ' → ' + TRK(t).name.toLowerCase() + (o.where === 'clip' ? ' de «' + S.scenes[o.s].name + '»' : ' en ' + n + (n === 1 ? ' escena' : ' escenas')) + '. Lo demás sigue igual');
  }
  async function impSong(S0, o) {
    const old = JSON.stringify(S), N = newState(), st = DH.STYLES.find(q => q.id === o.style) || DH.STYLES[0], A = TRS.map(t => { const v = o.src[t]; if (v === 'dr') return { kind: 'drums', notes: DH.imp.drums(S0.tracks.filter(x => x.role === 'drums').flatMap(x => x.notes).sort((a, b) => a.t - b.t)) }; const x = /^\d+$/.test(v) ? S0.tracks[+v] : null; return { kind: o.kinds[t], notes: x ? impNotes(x, o.kinds[t]) : [], voz: x && x.role === 'voz' }; });
    // el análisis (tono, acordes y partes) usa todos los instrumentos, también los que no caben en las pistas
    const extra = S0.tracks.filter((x, i) => x.role !== 'drums' && !o.src.includes(String(i))).map(x => ({ kind: x.role === 'voz' ? 'synth' : x.role, notes: x.notes, voz: x.role === 'voz' })), R = DH.imp.scenes(S0, A.concat(extra), { mode: o.mode }), mark = b => ({ notes: [{ t: 0, d: 1, p: 60 + R.key.root, v: 0.1 }], bars: b });
    N.name = [S0.title, S0.artist].filter(Boolean).join(' · ').slice(0, 60) || 'Canción'; N.style = st.id; N.root = R.key.root; N.scale = R.key.scale; N.bpm = Math.max(40, Math.min(240, Math.round(R.list[0].bpm * 10) / 10)); N.useLoopChords = false; N.seed = S.seed; N.hats16 = S.hats16; N.flat = S.flat; N.lock = false; N.tracks = o.kinds.map(k => newTrack(k, st));
    N.scenes = R.list.map(x => { const c = {}, bars = Math.max(1, Math.ceil(x.beats / 4 - 1e-6)), odd = Math.abs(x.beats / 4 - Math.round(x.beats / 4)) > 0.01; TRS.forEach(t => { const L = x.clips[t]; if (L.length) { c[ck(t)] = { notes: L, bars }; if (odd) c[ck(t)].steps = Math.round(x.beats * 4); } else if (o.src[t] === 'gen') { c[ck(t)] = mark(bars); if (odd) c[ck(t)].steps = Math.round(x.beats * 4); } }); if (!Object.keys(c).length) c.t0 = { notes: [], bars }; const s = { name: x.name.slice(0, 24), sec: x.sec, reps: x.reps, ch: x.ch.slice(), clips: c }; if (Math.abs(x.bpm - N.bpm) > 0.5 && x.bpm >= 40 && x.bpm <= 240) s.bpm = x.bpm; return s; });
    if (T.playing) stopAll(); await ensureAudio(); await loadState({ S: N, AUDIO: {} }); const md = o.src.map(v => v === 'gen' ? 'new' : 'same'); restyle({ style: st.id, mode: md, sounds: true, tempo: 'keep', bpm: N.bpm }); S.scenes.forEach(sc => { for (const k of ['t1', 't2', 't3']) { const c = sc.clips[k]; if (c && c.notes && c.notes.length === 1 && c.notes[0].v === 0.1) delete sc.clips[k]; } }); if (S0.bars.some(b => Math.abs(b.len - 4) > 0.01)) S.scenes.forEach((sc, i) => { const x = R.list[i], L = S0.bars.slice(x.from, x.from + x.len); if (!L.some(b => Math.abs(b.len - 4) > 0.01)) return; TRS.forEach(t => { const c = sc.clips[ck(t)]; if (!c || o.src[t] !== 'gen') return; const out = []; let p = 0; L.forEach((b, k) => { for (const n of c.notes) if (n.t >= k * 4 - 1e-6 && n.t < k * 4 + Math.min(4, b.len) - 1e-6) out.push(Object.assign({}, n, { t: n.t - k * 4 + p, d: Math.min(n.d, b.len - (n.t - k * 4)) })); p += b.len; }); delete c.g; c.notes = out; if (x.beats % 4) { c.steps = Math.round(x.beats * 4); c.bars = Math.ceil(x.beats / 4); } else c.bars = x.beats / 4; }); });   // lo que pone el estilo está en 4/4: de cada compás se queda lo que cabe
    S.feel = 'maquina'; $('gFeel').value = S.feel;   // el archivo ya trae su tiempo: no se le suma otro
    lastTrk = null; await busy('Equilibrando los volúmenes…', prog => autoLevel(prog)); lastSong = { S: old }; renderGrid(); save(); show('escenas'); step('canción desde ' + S0.kind + ': ' + S.scenes.length + ' escenas'); toast('Canción creada en ' + keyName(S.root, S.scale) + ': ' + S.scenes.length + (S.scenes.length === 1 ? ' escena' : ' escenas'));
  }
  // ---- tablaturas de lo creado (dh-tabout.js): el clip abierto o la canción entera ----
  const TAB0 = { bass: { tun: 'e', capo: 0, pos: 'auto', txt: '' }, gtr: { tun: 'e', capo: 0, pos: 'auto', txt: '' } }, tabOpt = k => { const T = S.tabs = S.tabs || JSON.parse(JSON.stringify(Object.assign({}, TAB0, lsGet('darkhead.tabs')))); return T[k] = Object.assign({}, TAB0[k], T[k]); };
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } }
  const tabHas = t => melodic(t) && S.scenes.some((_, s) => { const c = clipOf(s, t); return c && c.notes && c.notes.length; }), tabKind = t => kindOf(t) === 'bass' ? 'bass' : 'gtr';
  // las notas de una pista en una escena, en su sitio de la rejilla (sin el retraso del «feel») y a la altura a la que suenan
  function tabNotes(s, t, len) { const c = clipOf(s, t); if (!c || !c.notes) return []; len = len || sceneBeats(s); const L = clipBeats(c), tr = S.tracks[t], o = libOf(tr) || kindOf(t) === 'bass' || kindOf(t) === 'gtr' ? 0 : 12 * ((DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}).oct || 0), out = []; for (let k = 0; k * L < len; k++) for (const n of c.notes) { const tb = k * L + n.t; if (tb < len - 1e-6 && n.t < L && condOn(n, k) && lapOn(c, s, tb)) out.push({ t: tb, d: Math.min(n.d, len - tb), p: n.p + o, v: n.v, tb: n.tb, u: n.u }); } return out; }
  // use: [[pista, 'bass'|'gtr']] · one: solo esa escena
  function tabData(use, one) {
    const tuned = use.map(([t, k]) => { const o = tabOpt(k), nm = (DH.tabout.TUN[k].find(x => x[0] === o.tun) || [])[1]; return { label: k === 'bass' ? 'Bajo' : 'Guitarra', kind: k, open: DH.tabout.tuning(k, o), capo: k === 'gtr' ? o.capo : 0, tun: o.tun === 'x' ? 'a tu gusto' : (nm || 'Normal').replace(/ \(.*/, ''), o }; }); if (tuned.length === 2 && tuned[0].kind === tuned[1].kind) tuned.forEach((x, i) => { x.label += ' ' + (i + 1); });
    const all = use.map(() => []), parts = [], W = { oct: use.map(() => 0), drop: 0, moved: 0 }, 
      // si algo cambia de una vuelta a otra, se escriben todas las vueltas seguidas
      vary = s => one == null && use.some(([t]) => { const c = clipOf(s, t); return c && (c.laps || hasCond(c)); }), lenOf = s => sceneBeats(s) * (vary(s) ? S.scenes[s].reps || 1 : 1), list = one != null ? [one] : S.scenes.map((_, s) => s).filter(s => TRS.some(t => clipOf(s, t))), at = new Map(); let base = 0; for (const s of list) { at.set(s, base); use.forEach(([t], i) => tabNotes(s, t, lenOf(s)).forEach(n => all[i].push(Object.assign({}, n, { t: n.t + base })))); base += lenOf(s) + 64; }
    const PL = use.map((_, i) => { const r = DH.tabout.place(all[i], tuned[i].open, { capo: tuned[i].capo, pos: tuned[i].o.pos }); W.oct[i] = r.oct; W.drop += r.drop; W.moved += r.moved; return r.ev; }), seen = new Map(), names = new Map();
    for (const s of list) { const sc = S.scenes[s], len = lenOf(s), b0 = at.get(s), tr = PL.map(ev => ({ ev: ev.filter(e => e.t > b0 - 0.02 && e.t < b0 + len - 0.02).map(e => ({ t: Math.max(0, e.t - b0), d: e.d, f: e.f, k: e.k, u: e.u })) })); let ch = null; try { ch = DH.song.chordsOfScene(sc, sceneBeats(s) / 4, TRS.map(t => ({ kind: kindOf(t), clip: isLoopT(t) || isPads(t) ? null : clipOf(s, t) })), { root: S.root, scale: S.scale }); } catch (e) { console.warn('[DarkHead] acordes', e); }
      let nm = sc.name; const c = (names.get(nm) || 0) + 1; names.set(sc.name, c); if (c > 1) nm += ' (' + c + ')'; const key = JSON.stringify([len, ch && ch.map(x => [x.r, !!x.m]), tr.map(x => x.ev.map(e => [Math.round(e.t * 48), e.f]))]), has = tr.some(x => x.ev.length); parts.push({ name: nm, reps: one != null || vary(s) ? 1 : sc.reps || 1, bars: len / 4, ch, tr, same: has && seen.get(key) || '' }); if (has && !seen.has(key)) seen.set(key, nm); }
    const notes = []; tuned.forEach((x, i) => { const o = W.oct[i]; if (o) notes.push(x.label + ': escrita ' + (Math.abs(o) === 24 ? 'dos octavas' : 'una octava') + ' más ' + (o > 0 ? 'arriba' : 'abajo') + ' de como suena, para que quepa en el mástil'); }); if (W.moved) notes.push(W.moved + (W.moved === 1 ? ' nota no cabía en el mástil y va en otra octava' : ' notas no cabían en el mástil y van en otra octava')); if (W.drop) notes.push(W.drop + (W.drop === 1 ? ' nota de acorde quitada: no hay dedos para todas' : ' notas de acorde quitadas: no hay dedos para todas'));
    if (PL.some(ev => ev.some(e => e.u))) notes.push('En otro color, notas dudosas: compruébalas de oído');
    return { title: S.name || 'DarkHead', bpm: S.bpm, key: DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name.toLowerCase(), tuned, parts, notes };
  }
  function tabOut(t0) {
    const L = TRS.filter(tabHas); if (!L.length) return toast('No hay notas de bajo, guitarra o sinte que escribir'); let t = t0 != null && L.includes(t0) ? t0 : L.includes(sel.t) ? sel.t : L[0], kd = tabKind(t), song = t0 == null; const bs = L.find(x => kindOf(x) === 'bass'), gt = L.find(x => kindOf(x) === 'gtr'), both = bs != null && gt != null; let sheet = false;
    dialog('<h2>Tablatura</h2><div class="row"><label class="f">Pista<select id="toT">' + L.map(x => '<option value="' + x + '">' + esc(TRK(x).name + ' · ' + sndName(x)) + '</option>').join('') + (both ? '<option value="2">Bajo y guitarra</option>'.replace('value="2"', 'value="bg"') : '') + '</select></label><label class="f sm">Qué<select id="toQ"><option value="clip">Clip</option><option value="song">Canción</option><option value="ch">Hoja de acordes</option></select></label></div>' +
      '<div class="row" id="toK1"><label class="f">Instrumento<select id="toI"><option value="bass">Bajo</option><option value="gtr">Guitarra</option></select></label><label class="f">En el mástil<select id="toP"><option value="auto">Lo más cómodo</option><option value="low">Abajo, con cuerdas al aire</option><option value="high">Del traste 5 hacia arriba</option></select></label></div><div class="row" id="toK2"><label class="f">Afinación<select id="toA"></select></label><label class="f sm" id="toCl">Cejilla<select id="toC">' + Array.from({ length: 10 }, (_, i) => '<option value="' + i + '">' + (i || 'No') + '</option>').join('') + '</select></label></div><label class="f" id="toXl">Cuerdas, de grave a aguda<input id="toX" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Re La Re Fa# La Re"></label>' +
      '<p class="note" id="toN" style="margin:0"></p><div id="toV" class="tabw"></div><div class="bgrp c3"><button id="toTx">Copiar</button><button id="toTf">Texto</button><button id="toPdf" class="on">PDF</button></div><button id="toNo">Cerrar</button>');
    let D = null; const use = () => $('toT').value === 'bg' ? [[bs, 'bass'], [gt, 'gtr']] : [[t, kd]];
    const paint = () => {
      const bg = $('toT').value === 'bg'; $('toK1').hidden = $('toK2').hidden = bg || sheet; const o = tabOpt(kd); if (!bg) { $('toI').value = kd; $('toP').value = o.pos; $('toA').replaceChildren(...DH.tabout.TUN[kd].map(x => new Option(x[1], x[0])), new Option('Otra…', 'x')); $('toA').value = o.tun; $('toC').value = o.capo; $('toCl').hidden = kd === 'bass'; } $('toXl').hidden = bg || sheet || o.tun !== 'x'; $('toX').value = o.txt || ''; $('toX').placeholder = kd === 'bass' ? 'Re La Re Sol' : 'Re La Re Fa# La Re'; look();
    }, look = () => {
      const o = tabOpt(kd), bad = $('toT').value !== 'bg' && o.tun === 'x' && !DH.tabout.custom(kd, o.txt); try { localStorage.setItem('darkhead.tabs', JSON.stringify(S.tabs)); } catch (e) { console.warn('[DarkHead] afinaciones', e); } const V = $('toV'), one = song ? null : sel.s; D = tabData(use(), one); const n = D.parts.reduce((a, p) => a + p.tr.reduce((q, x) => q + x.ev.length, 0), 0);
      $('toN').innerHTML = [bad ? 'Escribe ' + (kd === 'bass' ? '4 o 5 cuerdas' : '6 cuerdas') + ' separadas por espacios. Mientras, uso la afinación normal.' : '', ...D.notes].filter(Boolean).map(esc).join('<br>'); $('toN').hidden = !$('toN').innerHTML; if (sheet) $('toN').hidden = true; ['toTx', 'toTf', 'toPdf'].forEach(i => { $(i).disabled = !n && !sheet; });
      const w = Math.max(280, V.clientWidth - 16); V.innerHTML = sheet ? DH.tabout.svg(D, { w, sheet: 1 }) : n ? DH.tabout.svg(D, { w, m: 0, names: song ? 1 : 0, sp: 11, fs: 10.5 }) : '<p class="note" style="margin:0">' + (song ? 'Esa pista no tiene notas.' : 'Este clip está vacío.') + '</p>'; V.scrollTop = 0;
    };
    $('toT').value = t; $('toQ').value = song ? 'song' : 'clip'; $('toT').onchange = () => { if ($('toT').value !== 'bg') { t = +$('toT').value; kd = tabKind(t); } paint(); }; $('toQ').onchange = () => { sheet = $('toQ').value === 'ch'; song = sheet || $('toQ').value === 'song'; paint(); }; $('toI').onchange = () => { kd = $('toI').value; paint(); }; const set = (id, k, f) => { $(id).onchange = () => { tabOpt(kd)[k] = f($(id).value); save(); paint(); }; }; set('toP', 'pos', String); set('toA', 'tun', String); set('toC', 'capo', Number); $('toX').oninput = () => { tabOpt(kd).txt = $('toX').value; look(); }; $('toX').onchange = save;
    const txt = () => sheet ? DH.tabout.sheetText(D) : DH.tabout.text(D), file = () => fname() + (sheet ? '_acordes' : '_tablatura') + (song ? '' : '_' + S.scenes[sel.s].name.replace(/[^\wáéíóúñÁÉÍÓÚÑ]+/g, '_')); $('toTx').onclick = async () => { try { await navigator.clipboard.writeText(txt()); toast(sheet ? 'Acordes copiados' : 'Tablatura copiada. También se puede pegar en «Desde acordes o tablatura»'); } catch (e) { toast('No se ha podido copiar: usa «Texto»'); } }; $('toTf').onclick = () => dl(new Blob(['\ufeff' + txt().replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), file() + '.txt'); $('toPdf').onclick = () => dl(DH.tabout.pdf(D, sheet), file() + '.pdf'); $('toNo').onclick = closeDlg; paint();
  }
  /* ---- editor de tablatura y riffs desde una captura (petición del usuario, 29-12-2026): dh-riff.js, dh-riff-ui.js y dh-foto.js ---- */
  const octOf = t => libOf(S.tracks[t]) || kindOf(t) === 'bass' || kindOf(t) === 'gtr' ? 0 : 12 * ((DH.SYNTH_PRESETS[(S.tracks[t].snd || {}).preset || 0] || {}).oct || 0), RF_GTR = 'gretsch'; let rfOut = null;
  const rfTrack = k => { if (melodic(sel.t) && kindOf(sel.t) === k) return sel.t; const m = TRS.filter(melodic); return m.find(t => kindOf(t) === k) || m.find(t => kindOf(t) !== (k === 'bass' ? 'gtr' : 'bass')) || m[0]; };
  // con qué suena mientras se escribe: la pista elegida si ya es de ese instrumento, otra que lo sea o, si no hay ninguna, uno de reserva
  const rfVoice = (k, t) => kindOf(t) === k ? t : TRS.find(x => melodic(x) && kindOf(x) === k); async function rfReady(k, t, ps, s) { await ensureAudio(); const v = rfVoice(k, t); if (v == null) { if (!rfOut || rfOut.k !== k) { const g = actx.createGain(); g.gain.value = 0.55; g.connect(actx._out); const e = [null]; if (k === 'gtr' && DH.Sampler) { const y = new DH.Sampler(actx, g); y.set(RF_GTR, {}, false); e[0] = { smp: y }; } else { const y = new DH.Synth(actx, g); y.setPreset(synthIdx(k === 'bass' ? 'Lead Odyssey' : 'Piano Casete')); e[0] = { synth: y }; } rfOut = { k, e }; } if (k === 'gtr') await Promise.race([DH.inst.load(RF_GTR, ps), new Promise(r => setTimeout(r, 6000))]).catch(() => {}); } else { const L = libOf(S.tracks[v]); if (L && L.k === 'inst') await Promise.race([DH.inst.load(L.id, ps), new Promise(r => setTimeout(r, 6000))]).catch(() => {}); } if (s != null) await prepareAll([s]); }
  let RF0 = null; const rfUI = () => RF0 || (RF0 = DH.riff.ui({ esc, dialog, closeDlg, toast, step, error: reportError, busy, kind: t => kindOf(t) === 'gtr' ? 'gtr' : kindOf(t) === 'bass' ? 'bass' : 'gtr', tabOpt, keepTab: (k, o) => { Object.assign(tabOpt(k), o); try { localStorage.setItem('darkhead.tabs', JSON.stringify(S.tabs)); } catch (e) { console.warn('[DarkHead] afinaciones', e); } }, sel: () => sel, clip: (s, t) => { const c = clipOf(s, t); return c && c.notes ? flat(c) : null; }, beats: clipBeats, oct: octOf, key: () => ({ root: S.root, scale: S.scale }), sceneName: s => (S.scenes[s] || {}).name || '', scenes: () => S.scenes.map(x => x.name), bpm: bpmOf, setBpm: (v, s) => { if (S.scenes[s] && S.scenes[s].bpm) S.scenes[s].bpm = v; else { S.bpm = v; $('bpm').value = v; } applyMix(); save(); }, stopSong: () => { if (T.playing) stopAll(); }, track: rfTrack,
    ready: rfReady, now: () => actx.currentTime, lat: () => brOn() ? outLat() : Math.min(0.25, (actx.outputLatency || 0) || (actx.baseLatency || 0.02)), fire: (k, t, n, time, d) => { if (k === 'drums') return fire(0, n, time, d); const v = rfVoice(k, t); if (v == null) { if (rfOut) fire(0, n, time, d, rfOut.e); } else fire(v, { p: n.p - octOf(v), v: n.v }, time, d); }, quiet: (k, t) => { const v = rfVoice(k, t), e = v == null ? rfOut && rfOut.e[0] : ENG[v]; for (const x of [e && e.bass, e && e.dhs]) if (x) x.stop(0); if (e && e.smp) e.smp.allOff(); if (e && e.synth) e.synth.allOff ? e.synth.allOff() : 0; }, tick: () => {},
    click: (time, one) => { const o = actx.createOscillator(), g = actx.createGain(), t = Math.max(time, actx.currentTime); o.frequency.value = one ? 1760 : 1175; g.gain.setValueAtTime(one ? 0.22 : 0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.045); o.connect(g); g.connect(actx._out); o.start(t); o.stop(t + 0.06); }, drums: s => { const c = clipOf(s, 0); return c && c.notes && c.notes.length && !isPads(0) ? { notes: flat(c).notes, len: clipBeats(flat(c)) } : null; },
    targets: k => { const m = TRS.filter(melodic), nm = t => (t + 1) + ' · ' + TRK(t).name, to = k === 'bass' ? 'bajo' : 'guitarra'; return [...m.filter(t => kindOf(t) === k).map(t => ({ t, name: nm(t) })), ...m.filter(t => kindOf(t) !== k).flatMap(t => [{ t, conv: 1, name: nm(t) + ' → pasa a ser ' + to }, { t, name: nm(t) + ', con su sonido' }])]; },
    put: async o => { await hiHold(async () => { if (o.conv && kindOf(o.t) !== o.conv) await setInst(o.t, o.conv); const oc = octOf(o.t), L = o.scenes.map(x => { if (x !== 'new') return +x; S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); return S.scenes.length - 1; }); for (const s of L) { const c = JSON.parse(JSON.stringify(o.clip)); if (oc) { c.notes.forEach(n => { n.p -= oc; }); c.tab.h = DH.riff.hash(c.notes); } S.scenes[s].clips[ck(o.t)] = c; } sel = { s: L[0], t: o.t }; renderGrid(); if (curView === 'editar') edLayout(); save(); prepareAll(L).catch(() => {}); toast('Riff guardado en ' + TRK(o.t).name + (L.length === 1 ? ', «' + S.scenes[L[0]].name + '»' : ', ' + L.length + ' escenas')); }); },
    song: () => RS(), text: (t, note) => { lastTab = t; tabDialog({ note }); }, drums2: B => drumDialog(B, 'De la imagen'), ia: f => scoreIA(f, 'imagen', null, (t, note) => { lastTab = t; tabDialog({ note }); }) }));
  const riffEdit = t => { if (t == null) t = melodic(sel.t) && !isPads(sel.t) && !isLoopT(sel.t) ? sel.t : rfTrack('bass'); return rfUI().edit({ t, s: sel.s }).catch(e => reportError('abrir el editor de tablatura', e)); };
  /* capturas que llegan con «Compartir»: en Android las deja la app (SHExtra); con la web instalada, el service worker (sw.js) */
  let shB = false; async function takeShared() {
    if (shB) return; shB = true; try {
      const F = [], X = window.SHExtra; if (X && X.sharedList) { const L = JSON.parse(X.sharedList() || '[]'); for (const f of L) { try { const r = await fetch('/__compartido__/' + encodeURIComponent(f)); if (r.ok) { const n = f.replace(/^.*?__/, ''), b = await r.blob(); F.push(new File([b], n, { type: /\.jpe?g$/i.test(n) ? 'image/jpeg' : /\.webp$/i.test(n) ? 'image/webp' : 'image/png' })); } } catch (e) { console.warn('[DarkHead] compartido', e); } } if (L.length) X.sharedDone(L.join(',')); }
      else if (/[?&]compartido=1/.test(location.search) && window.caches) { const c = await caches.open('dh-compartido'); for (const k of (await c.keys()).sort((a, b) => a.url < b.url ? -1 : 1)) { const r = await c.match(k); if (r) { const b = await r.blob(); F.push(new File([b], 'captura.png', { type: b.type || 'image/png' })); } await c.delete(k); } history.replaceState(null, '', location.pathname); }
      if (F.length) { step('compartido: ' + F.length + (F.length === 1 ? ' imagen' : ' imágenes')); await rfUI().images(F.slice(0, 6)); }
    } catch (e) { reportError('abrir lo compartido', e); } finally { shB = false; }
  }
  addEventListener('sh-compartido', () => takeShared()); if (!window.SHExtra && /github\.io$/.test(location.hostname) && navigator.serviceWorker && window === window.top) navigator.serviceWorker.register('sw.js').catch(e => console.info('[DarkHead] compartir', e.message));
  $('gRiff').onclick = () => riffEdit(); $('edRiff').onclick = () => { if (!melodic(sel.t) || isLoopT(sel.t) || isPads(sel.t)) return toast('Elige un clip de bajo, guitarra o sinte'); riffEdit(sel.t); }; $('gFoto').onclick = () => rfUI().photo();
  /* ---- canción entera desde un riff (dh-cancion.js) ---- */
  function riffsOf() {   // los riffs escritos o copiados de una captura, agrupados por escena; y el clip elegido, aunque no venga de la tablatura
    const o = [], seen = new Set(); S.scenes.forEach((sc, s) => { const x = { s, name: '', sec: /Estribillo/.test(secOf(sc)) ? 'e' : 'v' }; for (const t of TRS) { const k = kindOf(t), c = clipOf(s, t); if ((k !== 'bass' && k !== 'gtr') || !c || !c.notes || !c.notes.length || x[k] || !(c.tab || (s === sel.s && t === sel.t))) continue; x[k] = Object.assign({}, flat(c), { t }); if (c.tab && c.tab.ch && !x.cap && c.tab.ch.every(Boolean) && c.tab.h === DH.riff.hash(c.notes)) x.cap = c.tab.ch.map(q => ({ r: q.r, m: !!q.m, q: q.q })); }
      if (!x.bass && !x.gtr) return; const id = [x.bass, x.gtr].map(c => c ? DH.riff.hash(c.notes) : 0).join(); if (seen.has(id)) return; seen.add(id); x.len = Math.max(1, ...[x.bass, x.gtr].filter(Boolean).map(c => Math.ceil(clipBeats(c) / 4 - 1e-6))); x.name = (x.bass && x.gtr ? 'Bajo y guitarra' : x.bass ? 'Bajo' : 'Guitarra') + ' de «' + sc.name + '»'; o.push(x); }); return o;
  }
  let RS0 = null; const RS = () => (RS0 = RS0 || DH.riffSong.ui({ esc, dialog, closeDlg, toast, error: reportError, S: () => S, bpm: () => bpmOf(sel.s), styles: styleOpts, riffs: riffsOf, sel: R => { const i = R.findIndex(x => x.s === sel.s); return i < 0 ? 0 : i; }, edit: () => riffEdit(), photo: () => rfUI().photo(),
    make: async (L, o, R) => {
      const st = DH.STYLES.find(q => q.id === o.style) || DH.STYLES[0], hasG = L.some(x => x.gtr), sk = (st.k || []).filter(k => k !== 'bass'), kinds = hasG ? ['drums', 'bass', 'gtr', sk.find(k => k !== 'gtr') || 'keys'] : ['drums', 'bass', sk[0] || 'synth', sk[1] || 'keys'], keep = {};
      for (const [k, t] of [['bass', 1], ['gtr', 2]]) { const x = R.map(q => q[k]).find(Boolean); if (x && o.own) { const tr = S.tracks[x.t]; keep[t] = JSON.parse(JSON.stringify({ snd: tr.snd, fx: tr.fx, vol: tr.vol, pan: tr.pan })); } }
      await makeTab(L, { style: o.style, root: o.key.root, scale: o.key.scale, keyed: true, bpm: o.bpm, name: 'Canción desde un riff', kinds, fix: async () => {
        S.scenes.forEach((sc, i) => { const x = L[i]; if (!x) return; if (x.R) for (const [k, t] of [['bass', 1], ['gtr', 2]]) { const c = x.R[k]; if (!c || !x[k]) continue; const y = { notes: c.notes.map(n => Object.assign({}, n)), bars: c.bars }; if (c.steps) y.steps = c.steps; if (c.tab) y.tab = JSON.parse(JSON.stringify(c.tab)); sc.clips['t' + t] = y; }   // tal cual se escribió: con sus dedos y su vuelta
          const d = sc.clips.t0, by = x.bass || x.gtr; if (o.kick && by && d && d.notes && DH.riffSong.kick(d.notes, by, d.bars || x.len) && d.g) d.g.h = 0;
          if (x.sec === 'Intro' && x.R) { const q = x.gtr ? 't3' : 't2'; delete sc.clips[q]; } else if (x.name === 'Verso' && x.R && L.some(z => z.name === 'Verso 2')) delete sc.clips.t3;   // las capas van entrando
          if (sc.ch) sc.chk = tonHash(sc); });
        for (const t in keep) { Object.assign(S.tracks[t], keep[t], { keep: true }); if (mixer) await buildEngine(+t).catch(() => {}); const l = libOf(S.tracks[t]); if (l && l.k === 'inst') await loadInst(+t).catch(() => {}); } applyMix(); fillSounds(); renderMixer();
      } });
    } }))();
  /* ---- de un riff grabado a su tablatura (dh-oido.js, 27.01.12) ---- */
  let OIDO = {}; try { OIDO = JSON.parse(localStorage.getItem('darkhead.oido') || '{}') || {}; } catch (e) { OIDO = {}; }
  async function riffFrom(lp) {
    if (!lp) return toast('Primero graba o importa un loop'); const a = LP.slice(lp.a || AUDIO[lp.audio], lp.region[0], lp.region[1]), d = LP.dur(a); if (d > 60) return toast('Es largo para un riff: marca en la onda la parte que quieras (hasta un minuto). Para una canción entera, «Generar › Desde un audio»'); let k0 = 'gtr'; try { k0 = await DH.oido.guess(a); } catch (e) { console.warn('[DarkHead] riff', e); }
    const tun = k => { const o = tabOpt(k); return DH.tabout.TUN[k].map(x => '<option value="' + x[0] + '"' + (x[0] === o.tun ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('') + (o.tun === 'x' ? '<option value="x" selected>La tuya: ' + esc(o.txt) + '</option>' : ''); }, opt = (L, v) => L.map(x => '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + x[1] + '</option>').join('');
    dialog('<h2>Tablatura de «' + esc(lp.name) + '»</h2><div class="row"><label class="f">Instrumento<select id="odK">' + opt([['bass', 'Bajo'], ['gtr', 'Guitarra']], k0) + '</select></label><label class="f">Qué toca<select id="odO">' + opt([['', 'Automático'], ['1', 'Una nota a la vez'], ['2', 'Acordes']], OIDO.one || '') + '</select></label></div><div class="row"><label class="f">Afinación<select id="odT"></select></label><label class="f sm" id="odC1">Cejilla<select id="odC">' + opt(Array.from({ length: 10 }, (_, i) => [i, i || 'No']), tabOpt('gtr').capo || 0) + '</select></label></div><label class="f">En el mástil<select id="odP">' + opt([['auto', 'Lo más cómodo'], ['low', 'Abajo, con cuerdas al aire'], ['high', 'Del traste 5 hacia arriba']], tabOpt(k0).pos) + '</select></label><div class="row"><label class="f">Compases<select id="odB">' + opt([1, 2, 3, 4, 6, 8, 12, 16].concat([lp.bars]).filter((v, i, A) => v >= 1 && v <= 16 && A.indexOf(v) === i).sort((x, y) => x - y).map(v => [v, v]), lp.bars) + '</select></label><label class="f">Ritmo<select id="odG">' + opt([['', 'Automático'], ['8', 'Corcheas'], ['16', 'Semicorcheas'], ['12', 'Tresillos']], '') + '</select></label></div><p class="note" id="odN" style="margin:0"></p><div class="bgrp c2"><button id="odNo">Cancelar</button><button id="odOk" class="on">Sacar tablatura</button></div>');
    const kd = () => $('odK').value, look = () => { $('odC1').hidden = kd() === 'bass'; const b = +$('odB').value * 240 / d; $('odN').innerHTML = 'Con ' + $('odB').value + ($('odB').value === '1' ? ' compás' : ' compases') + ' va a <b>' + b.toFixed(1).replace('.', ',') + ' BPM</b>. Si no es su tempo, cambia los compases.<br>Sale mejor con un solo instrumento, sin eco y con poca distorsión.'; }; $('odK').onchange = () => { $('odT').innerHTML = tun(kd()); $('odP').value = tabOpt(kd()).pos; look(); }; $('odB').onchange = look; $('odT').innerHTML = tun(kd()); look(); $('odNo').onclick = closeDlg;
    $('odOk').onclick = async () => {
      const k = kd(), o = tabOpt(k), bars = +$('odB').value, one = $('odO').value, grid = $('odG').value; o.tun = $('odT').value; o.pos = $('odP').value; if (k === 'gtr') o.capo = +$('odC').value; OIDO.one = one; try { localStorage.setItem('darkhead.oido', JSON.stringify(OIDO)); localStorage.setItem('darkhead.tabs', JSON.stringify(S.tabs)); } catch (e) { console.warn('[DarkHead] tablatura', e); } closeDlg(); let R = null, M = null; const open = DH.tabout.tuning(k, o), cap = k === 'gtr' ? o.capo || 0 : 0;
      await busy('Escuchando el riff…', async prog => { const t0 = performance.now(); await ensureAudio(); if (T.playing) stopAll(); stopPreview(); let tp = 0; if (bars === lp.bars) try { tp = LP.tempo(a, 0, d) || 0; } catch (e) { tp = 0; }
        R = await DH.oido.riff(a, { bars, kind: k, one: k === 'bass' || one === '1', poly: one === '2', grid, tempo: tp }, prog); if (!R.notes.length) return; let key = { root: S.root, scale: S.scale }; try { key = LP.analyze(a, [0, d], R.bars).key; } catch (e) { console.warn('[DarkHead] tono del riff', e); }
        M = DH.riff.open({ notes: R.notes, bars: R.bars }, k, R.bars * 4, open, { capo: cap, pos: o.pos }); M.ch = DH.oido.chords([{ kind: k, notes: R.notes }], R.bars, key); R.key = key; step('tablatura de un riff: ' + (k === 'bass' ? 'bajo' : 'guitarra') + ', ' + R.how + ', ' + R.notes.length + ' notas (' + R.doubt + ' dudosas), rejilla ' + R.grid + ', ' + R.bpm.toFixed(1) + ' BPM' + (R.fit ? ' (tempo ajustado)' : '') + ', desfase ' + Math.round(R.off * 1000) + ' ms, ' + Math.round(performance.now() - t0) + ' ms'); });
      if (!R) return; if (!M || !M.ev.length) return toast('No distingo ninguna nota. Prueba con el volumen más alto, sin eco, o elige «Una nota a la vez»');
      if (!S.scenes.some((_, s) => TRS.some(t => { const c = clipOf(s, t); return c && !c.loop; }))) { const b = Math.round(R.bpm * 10) / 10; if (b >= 40 && b <= 240 && Math.abs(b - S.bpm) > 0.05) setBpm(b); }   // proyecto sin música escrita: manda el tempo del riff
      let src = null; const orig = { play: end => { const b = actx.createBuffer(a.ch.length, a.ch[0].length, a.sr); a.ch.forEach((c, i) => b.copyToChannel(c, i)); src = actx.createBufferSource(); const g = actx.createGain(); g.gain.value = 0.8; src.buffer = b; src.connect(g); g.connect(actx._out); const me = src; src.onended = () => { if (src === me) { src = null; end(); } }; src.start(); }, stop: () => { const q = src; src = null; if (q) try { q.onended = null; q.stop(); } catch (e) { console.warn('[DarkHead] riff', e); } } };
      await rfUI().edit({ kind: k, t: rfTrack(k), s: sel.s, M, orig }); const n = M.ev.length, u = M.ev.filter(e => e.u).length; toast(n + (n === 1 ? ' golpe' : ' golpes') + (u ? ' · ' + u + (u === 1 ? ' dudoso, en ámbar' : ' dudosos, en ámbar') : '') + '. Compara con 🎧 y corrige tocando otro traste');
    };
  }
  $('lTab').onclick = () => riffFrom(loopById(curLoop)).catch(e => reportError('sacar la tablatura', e));
  $('gRiffA').onclick = () => { const L = S.loops; dialog('<h2>Tablatura de un riff grabado</h2><p class="note" style="margin:0">Un bajo o una guitarra sola, hasta un minuto. Salen la tablatura y el acorde de cada compás, y los puedes corregir.</p><button id="raF" class="on">Elegir un audio…</button><button id="raG">Grabarlo ahora…</button>' + (L.length ? '<div class="absec">O uno de tus loops</div><div class="plist">' + L.map(l => '<button data-l="' + esc(l.id) + '">' + esc(l.name) + ' · ' + l.bars + 'c</button>').join('') + '</div>' : '') + '<button id="raX">Cancelar</button>'); $('raX').onclick = closeDlg; $('raF').onclick = () => { closeDlg(); $('gRiffIn').click(); }; $('raG').onclick = () => { closeDlg(); show('loops'); toast('Dale a «● Grabar» y, al acabar, a «Sacar tablatura»'); }; $('dlgIn').querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { curLoop = b.dataset.l; closeDlg(); riffFrom(loopById(curLoop)).catch(e => reportError('sacar la tablatura', e)); }; }); };
  $('gRiffIn').onchange = async () => { const f = $('gRiffIn').files[0]; $('gRiffIn').value = ''; if (!f) return; try {   // sin tocar las pistas: el audio solo se lee
      let lp = null; await busy('Leyendo «' + f.name.slice(0, 40) + '»…', async prog => { prog(0.3); await ensureAudio(); const b = await actx.decodeAudioData(await f.arrayBuffer()), ch = []; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) ch.push(b.getChannelData(i).slice()); const a = { sr: b.sampleRate, ch }, d = LP.dur(a), st = Math.min(d * 0.5, LP.firstOnset(a)), len = d - st, t0 = LP.tempo(a, st, Math.min(d, st + 30)); let bars, end = d; if (len > 24 && t0) { bars = [16, 12, 8, 4].find(n => n * 240 / t0 <= Math.min(len, 60)) || 4; end = Math.min(d, st + bars * 240 / t0); } else bars = LP.guessBars(len, t0 || S.bpm, !!t0); lp = { name: f.name.replace(/\.[^.]+$/, '').slice(0, 28), a, region: [st, end], bars }; });
      if (lp) await riffFrom(lp); } catch (e) { reportError('leer el riff', e); } };
  $('edMov').onclick = () => movOpen(sel.t); $('mxMov').onclick = () => movOpen();
  /* ---- biblioteca y repertorio (dh-bib.js) ---- */
  let SAVED = ''; const stamp = () => fzTxt(JSON.stringify(Object.assign({}, S, { tabs: undefined, name: undefined, master: S.master }))), fzTxt = j => { let h = 5381; for (let i = 0; i < j.length; i++) h = ((h * 33) ^ j.charCodeAt(i)) >>> 0; return h.toString(36) + j.length; };
  const songSecs = () => { const A = arrangement(); return A.parts.length ? tempoMap(A).tm(A.beats) : 0; };
  async function store(n) { if (!n || n === 'Sin título') { const d = new Date(); n = 'Sin título ' + d.getDate() + '-' + (d.getMonth() + 1) + ' ' + d.getHours() + '.' + String(d.getMinutes()).padStart(2, '0'); } S.name = n; await dbPut('projects', 'p:' + n, { S, AUDIO: usedAudio(), ts: Date.now() }); SAVED = stamp(); try { DH.bib.touch(n, metaOf(S, songSecs())); } catch (e) { console.warn('[DarkHead] repertorio', e); } save(); }
  async function openProject(n) { const o = await dbGet('projects', 'p:' + n); if (!o || !o.S) return false; stopAll(); await loadState(o); S.name = n; SAVED = stamp(); save(); return true; }
  const metaOf = (q, secs) => ({ key: keyName(q.root, q.scale), bpm: q.bpm, secs: Math.round(secs || 0) }); let hearT = 0;
  let BIB0 = null; const BIB = () => (BIB0 = BIB0 || DH.bib.ui({ esc, dialog, closeDlg, toast, error: reportError, mobile: MOBILE, S: () => S, sel: () => sel, tracks: () => TRS, track: t => ({ kind: kindOf(t), name: TRK(t).name }), clip: clipOf, beats: clipBeats, bpm: bpmOf, soundName: sndName,
    sound: t => isDr(t) ? { kind: 'drums', fx: S.tracks[t].fx, drums: { src: S.drums.src, kit: S.drums.kit, kitName: S.drums.kitName, room: S.drums.room, piece: S.drums.piece } } : { kind: kindOf(t), snd: S.tracks[t].snd, fx: S.tracks[t].fx },
    useSound: async (t, x) => { const tr = S.tracks[t]; tr.fx = x.fx; if (x.drums) { Object.assign(S.drums, x.drums, { keep: true, auto: false }); if (drums) { syncDrums(drums); prepareAll().catch(() => {}); } } else { tr.snd = x.snd; tr.keep = true; HEAL[t].eng = 0; HEAL[t].noBass = false; if (mixer) await buildEngine(t); const l = libOf(tr); if (l && l.k === 'inst') await loadInst(t); } applyMix(); fillSounds(); renderMixer(); renderGrid(); save(); },
    useRiff: async o => { await hiHold(async () => { const src = o.kind === 'bass' || o.kind === 'gtr', oc = src ? octOf(o.t) : 0, L = o.scenes.map(x => { if (x !== 'new') return +x; S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); return S.scenes.length - 1; }); for (const s of L) { const c = JSON.parse(JSON.stringify(o.clip)); if (oc) { c.notes.forEach(n => { n.p -= oc; }); if (c.tab) c.tab.h = DH.riff.hash(c.notes); } S.scenes[s].clips[ck(o.t)] = c; } sel = { s: L[0], t: o.t }; renderGrid(); if (curView === 'editar') edLayout(); save(); prepareAll(L).catch(() => {}); toast('«' + o.name + '» puesto en ' + TRK(o.t).name + (o.k ? ', ' + Math.abs(o.k) + (Math.abs(o.k) === 1 ? ' semitono' : ' semitonos') + (o.k > 0 ? ' más arriba' : ' más abajo') : '') + (o.k && !o.tab ? '. No cabía en el mástil con los mismos dedos: la tablatura busca otros' : '')); }); },
    hear: async (x, end) => { await ensureAudio(); if (T.playing) stopAll(); const k = x.kind, t0 = TRS.find(t => kindOf(t) === k); await rfReady(k, t0 == null ? 1 : t0, x.clip.notes.map(n => n.p)); const v = rfVoice(k, t0 == null ? 1 : t0), L = Math.min(32, clipBeats(x.clip)), sp = 60 / x.bpm, at = actx.currentTime + 0.1; for (const n of x.clip.notes) if (n.t < L) fire(v == null ? 0 : v, n, at + n.t * sp, Math.min(n.d, L - n.t) * sp, v == null ? rfOut.e : undefined); clearTimeout(hearT); hearT = setTimeout(end, L * sp * 1000 + 300); },
    hush: () => { clearTimeout(hearT); if (!actx) return; for (const e of ENG.concat(rfOut ? rfOut.e : [])) { if (!e) continue; if (e.bass) e.bass.stop(0); if (e.dhs) e.dhs.stop(0); if (e.smp) e.smp.allOff(); if (e.synth) e.synth.allOff(); } },
    projects: async () => ((await dbKeys('projects')) || []).map(String).filter(k => k.startsWith('p:')).map(k => k.slice(2)), now: () => metaOf(S, songSecs()),
    meta: async n => { const o = await dbGet('projects', 'p:' + n); if (!o || !o.S) return null; const q = o.S; let sec = 0; (q.scenes || []).forEach(sc => { let b = 0; Object.values(sc.clips || {}).forEach(c => { if (!c) return; const l = c.loop && (q.loops || []).find(z => z.id === c.loop); b = Math.max(b, l ? l.bars * 4 : c.steps ? c.steps / 4 : (c.bars || 4) * 4); }); if (b) sec += Math.max(4, Math.ceil(b / 4 - 1e-6) * 4) * (sc.reps || 1) * 60 / (sc.bpm || q.bpm || 120); }); return metaOf(q, sec); },
    dirty: () => S.scenes.some(sc => Object.keys(sc.clips).length) && stamp() !== SAVED, store, load: openProject, bar: () => repBar(), zip: f => DH.zip.make(f), dl,
    text: async t => { try { await navigator.clipboard.writeText(t); toast('Lista copiada'); } catch (e) { dl(new Blob(['\ufeff' + t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), 'Repertorio.txt'); } },
    hold: async () => { stopAll(); clearTimeout(saveT); const j = JSON.stringify(S), A = AUDIO, sv = SAVED, sl = sel, on = HI.on; HI.on = false; return async () => { await loadState({ S: JSON.parse(j), AUDIO: A }); sel = sl; SAVED = sv; HI.on = on; renderGrid(); repBar(); }; },
    moveSet: async (n, o) => { const q = await dbGet('projects', 'p:' + n); if (!q || !q.S) return null; await loadState(q); return exportMove({ quiet: 1, name: o.name, label: o.label, mode: o.mode, by: o.by, loops: 'audio' }); } }));
  function repBar() { const e = $('repBar'), q = BIB0 && BIB0.now(); e.hidden = !q; if (!q) return; $('rbT').innerHTML = '<b>' + (q.i + 1) + ' de ' + q.n + ' · ' + esc(q.x.p) + '</b><small>' + esc(q.x.note || BIB0.info(q.x)) + (q.next ? ' · después, ' + esc(q.next.p) : ' · la última') + '</small>'; $('rbP').disabled = !q.prev; $('rbN').disabled = !q.next; }
  $('rbP').onclick = () => BIB().step(-1); $('rbN').onclick = () => BIB().step(1); $('rbT').onclick = () => BIB().rep(); $('mRep').onclick = () => BIB().rep(); $('mLib').onclick = $('gLib').onclick = $('edLib').onclick = () => BIB().lib('riffs'); $('sLib').onclick = () => BIB().lib('sounds');
  $('gRiffS').onclick = () => RS();
  $('eTab').onclick = () => tabOut(); $('edTab').onclick = () => { const t = tabHas(sel.t) ? sel.t : TRS.find(x => tabHas(x) && clipOf(sel.s, x)); tabOut(t == null ? null : t); };
  async function makeTab(L, o) {
    const old = JSON.stringify(S), N = newState(), st = DH.STYLES.find(q => q.id === o.style) || DH.STYLES[0], hasG = L.some(x => x.gtr), hasB = L.some(x => x.bass), kinds = o.kinds || ['drums', 'bass', hasG ? 'gtr' : 'synth', 'keys'], mark = n => ({ notes: [{ t: 0, d: 1, p: 60 + o.root, v: 0.1 }], bars: n });
    if (!o.keyed || L.some(x => !x.ch)) { const K = { root: o.root, scale: o.scale }; L.forEach(x => { if (!x.ch) x.ch = DH.song.chordsOfScene({ clips: {} }, x.len, [{ kind: 'bass', clip: x.bass ? { notes: x.bass, bars: x.len } : null }, { kind: 'gtr', clip: x.gtr ? { notes: x.gtr, bars: x.len } : null }], K); }); if (!o.keyed) { const k = DH.tab.key(L.map(x => ({ ch: x.ch, reps: x.reps }))); o.root = k.root; o.scale = k.scale; } }
    N.name = o.name || 'Canción'; N.style = o.style; N.root = o.root; N.scale = o.scale; N.bpm = o.bpm; N.useLoopChords = false; N.seed = S.seed; N.hats16 = S.hats16; N.flat = S.flat; N.lock = false; N.tracks = kinds.map(k => newTrack(k, st));
    N.scenes = L.map(x => ({ name: x.name, sec: x.sec, reps: x.reps, ch: x.ch.map(c => ({ r: c.r, m: c.m })), clips: { t0: mark(x.len), t1: x.bass ? { notes: x.bass, bars: x.len } : mark(x.len), t2: x.gtr ? { notes: x.gtr, bars: x.len } : mark(x.len), t3: mark(x.len) } }));
    if (T.playing) stopAll(); await ensureAudio(); await loadState({ S: N, AUDIO: {} }); restyle({ style: o.style, mode: ['new', hasB ? 'same' : 'new', hasG ? 'same' : 'new', 'new'], sounds: true, tempo: 'keep', bpm: o.bpm });
    for (const [t, k, has] of [[1, 'bass', hasB], [2, 'gtr', hasG]]) if (has) { const m = L.map((x, i) => x[k] ? -1 : i).filter(i => i >= 0); if (m.length) regen(t, { scenes: m }); }
    S.scenes.forEach(sc => { for (const k of ['t1', 't2', 't3']) { const c = sc.clips[k]; if (c && c.notes && c.notes.length === 1 && c.notes[0].v === 0.1) delete sc.clips[k]; } }); if (o.fix) await o.fix(); lastTrk = null; await busy('Equilibrando los volúmenes…', prog => autoLevel(prog)); lastSong = { S: old }; renderGrid(); save(); show('escenas'); step('canción desde ' + (o.fix ? 'un riff' : 'acordes') + ': ' + S.scenes.length + ' escenas'); toast('Canción creada en ' + keyName(S.root, S.scale) + ': ' + S.scenes.length + (S.scenes.length === 1 ? ' escena' : ' escenas'));
  }
  $('gAudioIn').onchange = () => { const files = [...$('gAudioIn').files]; $('gAudioIn').value = ''; if (files.length) songFrom(files); };
  async function songFrom(files, text) {
    let P = null, R = null, T1 = null;
    await busy('Escuchando la canción…', async prog => { await ensureAudio(); if (T.playing) stopAll(); prog(0.01, 'abriendo'); R = await readParts(files); const L = Math.max(...Object.values(R.parts).map(x => x.ch[0].length / x.sr)); if (L > 900) { toast('Dura ' + Math.round(L / 60) + ' minutos: elige una sola canción (hasta 15 minutos)'); return; } P = await DH.song.prepare(R.parts, prog, R.subs); T1 = await DH.song.analyze(P, {}, prog); step('canción desde audio: ' + Object.keys(R.parts).join('+') + (Object.keys(R.subs).length ? ' (' + Object.keys(R.subs).join('+') + ')' : '') + ' · ' + T1.bpm.toFixed(1) + ' BPM · ' + T1.bars + ' compases'); const tx = text || auText; if (tx) { const o = await tabTempo(P, T1, tx, prog); if (o) { step('tempo según lo pegado: ' + o.bpm.toFixed(1)); T1 = o; T1.byTab = true; } } });
    if (T1) songDialog(R, P, T1, { text: text || auText });
  }
  // el tempo leído puede ser otro que también encaja con los golpes (la mitad, ×⅔, ×1¼…): con los acordes o la tablatura delante, gana el tempo con el que cuadran
  async function tabTempo(P, A, text, prog) {
    const X = DH.tab.parse(text || ''); if (!X.parts.length) return null; const m = /(\d{2,3}(?:[.,]\d+)?)\s*(?:bpm|ppm)\b/i.exec(text) || /\btempo\s*[:=]?\s*(\d{2,3}(?:[.,]\d+)?)/i.exec(text), tb = m ? parseFloat(m[1].replace(',', '.')) : 0, L = [];
    const sc = a => { const f = DH.song.fuse(a, X); return { a, ok: f.ok, w: f.ok && f.bars >= f.of * 0.7, q: (f.gain || 0) * (f.ok ? 1 : 0.5) + (f.bass ? 0.1 * (f.bassFit || 0) : 0) }; }, b0 = sc(A); if (tb >= 40 && tb <= 240 && Math.abs(tb / A.bpm - 1) > 0.02) L.push(tb); if (!b0.w) for (const k of [1.25, 0.8, 4 / 3, 0.75, 1.5, 2 / 3, 2, 0.5, 1.2, 5 / 6]) { const v = A.bpm * k; if (v >= 55 && v <= 215 && !L.some(z => Math.abs(z / v - 1) < 0.03)) L.push(v); }
    let best = b0; for (const [i, v] of L.entries()) { const r = sc(await DH.song.analyze(P, { bpm: v, shift: 0 }, () => prog && prog((i + 0.5) / L.length, 'probando a ' + Math.round(v) + ' BPM'))); if (r.ok && (!best.ok || r.q > best.q * 1.1)) best = r; if (best.w && best !== b0) break; } return best === b0 ? null : best.a;
  }
  function songDialog(R, P, A0, opt) {
    // A0: lo que se oye · A: lo que se oye corregido con los acordes o la tablatura pegados (dh-fuse.js)
    if ((opt.simt || 0) !== (A0.simt || 0)) { A0.simt = +opt.simt || 0; A0.scenes = DH.song.sections(A0); }
    let A = A0, F = null; const fuse = () => { A = A0; F = null; const t = (opt.text || '').trim(); if (!t) return; const X = DH.tab.parse(t); F = X.parts.length ? DH.song.fuse(A0, X) : { ok: false, none: true, warn: [] }; if (F.ok) A = F.T; }; fuse();
    const st = R.parts, sep = !!(st.drums || st.bass), hasV = !!st.vocals; // fuentes sueltas que suenan: cada pista empieza con una distinta (con la misma en dos sonaba lo mismo dos veces)
    const SRC = [['gtr', 'La guitarra'], ['keys', 'Las teclas'], ['rest', 'El resto']].filter(([k]) => R.subs && R.subs[k]), SR1 = SRC.map(x => x[0]), auto = () => { if (!SRC.length) return { k: ['drums', 'bass', 'synth', 'keys'], m: ['same', 'same', 'mel', 'mus'] }; const k = ['drums', 'bass'], m = ['same', 'same']; for (const s of SR1.slice(0, 2)) { k.push(s === 'gtr' ? 'gtr' : 'keys'); m.push('mus:' + s); } while (k.length < 4) { k.push(k.includes('keys') ? 'synth' : 'keys'); m.push('none'); } return { k, m }; };
    // el estilo solo pone sonidos y mezcla cuando las notas salen de la demo: si el que está puesto va a otro tempo, se propone el más cercano
    const near = () => { const c = styleOf(), d = b => Math.abs(Math.log2(A0.bpm / b)); if (d(c.bpm) < 0.2) return S.style; const L = ['punk180', 'punk', 'revival', 'mcr', 'goth', 'cure', 'disco', 'bauhaus', 'shoe', 'dream', 'sumo'].map(i => DH.STYLES.find(q => q.id === i)).filter(Boolean).sort((a, b) => d(a.bpm) - d(b.bpm)); return L[0] && d(L[0].bpm) < d(c.bpm) ? L[0].id : S.style; };
    const def = opt.def || Object.assign({ style: sep ? near() : S.style, snd: ['', '', '', ''], tempo: 'keep' }, auto());
    dialog('<h2>Canción desde «' + esc(R.name) + '»</h2>' + (R.list.length > 1 ? '<p class="note" style="margin:0">' + R.list.map(esc).join('<br>') + '</p>' : '<p class="note" style="margin:0">Solo hay una mezcla. Con las pistas separadas sale bastante más parecida y puedes conservar la voz: sácalas en SampledHead App › Extractor y elige aquí los archivos (batería, bajo, voz, resto) o un .zip. Para acercarte más, pon en una pista «Loop»: suenan trozos de la demo.</p>') +
      '<div class="row"><label class="f sm">Tempo<input type="number" id="sgB" step="0.1" value="' + (Math.round(A.bpm * 10) / 10) + '"></label><label class="f sm">Tono<select id="sgR">' + DH.NOTA.map((n, i) => '<option value="' + i + '"' + (i === A.key.root ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label><label class="f">Escala<select id="sgC">' + DH.SCALES.map((x, i) => '<option value="' + i + '"' + (i === A.key.scale ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></label></div>' +
      '<div class="bgrp c4"><button id="sgH">Tempo ÷2</button><button id="sgD">Tempo ×2</button><button id="sg2">Tempo ×⅔</button><button id="sg3">Tempo ×1½</button></div><div class="bgrp c2"><button id="sgL">◂ El uno</button><button id="sgN">El uno ▸</button></div><button id="sgP">▶ Oír la demo con claqueta</button>' +
      '<p class="note" style="margin:0" id="sgI"></p><details id="sgXd"' + (opt.text ? ' open' : '') + '><summary>Añadir los acordes o la tablatura</summary><p class="note" style="margin:4px 0">Se juntan los dos: el audio pone el tempo, las partes, la batería y el ritmo; lo que pegues, los acordes, el tono y las notas exactas. Basta con cada parte una vez.</p><textarea id="sgX" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;white-space:pre;overflow:auto" placeholder="Verso: Am E F Em&#10;Estribillo: C Dm F G&#10;&#10;También tablatura de bajo (4 cuerdas) o de guitarra (6)"></textarea><p class="note" id="sgXi" style="margin:4px 0 0"></p></details>' +
      '<label class="f">Estilo<select id="sgS">' + styleOpts(def.style) + '</select></label>' +
      '<div id="sgTk"></div>' +
      '<details id="sgA"><summary>Ver y corregir los acordes</summary><p class="note" style="margin:4px 0">Un acorde por compás, los que he oído. Si tienes los buenos, escríbelos o pégalos encima.</p><div class="mvc" id="sgC2"></div></details>' +
      '<label class="f">Tempo de la canción<select id="sgT"><option value="keep">El de la demo</option><option value="style">El del estilo</option></select></label><div class="row"><label class="f">Notas del audio<select id="sgQ"><option value="x">Precisas (tarda más)</option><option value="">Rápidas</option></select></label><label class="f">Partes<select id="sgZ"><option value="0.5">Juntar más</option><option value="" selected>Normal</option><option value="0.82">Separar más</option></select></label></div><button id="sgTab">Ver tablatura y acordes…</button><div class="bgrp c2"><button id="sgNo">Cancelar</button><button id="sgOk" class="on">Crear la canción</button></div>');
    const info = () => {
      $('sgI').innerHTML = A.bars + ' compases en ' + A.scenes.length + ' escenas: ' + A.scenes.map(x => esc(x.name) + ' ×' + x.blocks.length).join(' · ') + (A.fixed ? '' : '<br>El tempo se mueve: la canción nueva irá a tempo fijo.');
      $('sgC2').innerHTML = A.scenes.map((x, i) => '<label>' + esc(x.name) + '<input type="text" data-i="' + i + '" spellcheck="false" autocapitalize="off" value="' + esc(chTxt(DH.song.chords(A, x))) + '"></label>').join('');
      const h = []; if (F && F.none) h.push('Aquí no veo acordes ni tablatura.'); else if (F && !F.ok) h.push('Lo pegado no cuadra con lo que se oye, así que no lo uso. Mira que sea la misma canción o corrige el tempo de arriba.<br><button id="sgXt" style="margin-top:6px">Buscar un tempo con el que cuadre</button>'); else if (F) { h.push('Encaja en ' + F.bars + ' de ' + F.of + ' compases.' + (F.fixed ? ' Corrige ' + F.fixed + (F.fixed === 1 ? ' acorde que había oído mal.' : ' acordes que había oído mal.') : ' Los acordes que oía ya eran esos.')); if (F.shift) h.push('Está escrito ' + Math.abs(F.shift) + (Math.abs(F.shift) === 1 ? ' semitono' : ' semitonos') + ' más ' + (F.shift < 0 ? 'arriba' : 'abajo') + ' de como suena el audio (cejilla u otra afinación): lo paso al tono del audio.'); if (F.bass || F.gtr) h.push('Notas de la tablatura: ' + [F.bass && 'bajo en ' + F.bassBars + ' compases', F.gtr && 'guitarra en ' + F.gtrBars].filter(Boolean).join(' y ') + '.'); F.warn.forEach(w => h.push('⚠ ' + esc(w))); if (F.bars < F.of * 0.7 && !A0.byTab) h.push('Falta por cubrir una parte: pega más partes o, si ya están todas, puede que el tempo sea otro.<br><button id="sgXt" style="margin-top:6px">Buscar un tempo con el que cuadre mejor</button>'); if (A0.byTab) h.push('El tempo es el que cuadra con lo pegado: ' + String(Math.round(A0.bpm * 10) / 10).replace('.', ',') + ' BPM.'); } $('sgXi').innerHTML = h.join('<br>');
      if ($('sgXt')) $('sgXt').onclick = async () => { stopP(); const d = defNow(), t = opt.text; closeDlg(); let o = null; await busy('Buscando el tempo…', async prog => { o = await tabTempo(P, A0, t, prog); }); if (o) o.byTab = true; else toast('No encuentro un tempo con el que cuadre'); songDialog(R, P, o || A0, Object.assign({}, opt, { def: Object.assign(d, { tabs: false }) }, o ? { bpm: o.bpm, shift: 0 } : {})); };
    };
    // cada pista: instrumento, sonido y de dónde salen sus notas
    const WHAT = k => k === 'drums' ? [['', [['same', 'Los golpes de la demo'], ['adapt', 'Bombo y caja de la demo, lo demás del estilo'], ['new', 'La del estilo']]]] : k === 'loop' ? [['', [['loop', 'Trozos de la demo, en bucle' + (st.other ? ' (sin batería, bajo ni voz)' : '')], ['loopt', 'Trozos de la demo sin graves']]]] :
      (F && F.ok && F[k === 'bass' ? 'bass' : 'gtr'] ? [['De lo pegado', [['tab', k === 'bass' ? 'La tablatura de bajo' : 'La tablatura de guitarra']]]] : []).concat([['De la demo', (k === 'bass' ? [['same', 'La línea de bajo'], ['mus', 'Lo que suena en graves y medios']] : (SRC.length ? SRC.flatMap(([s, n]) => [['mus:' + s, n], ['mel:' + s, n + ', una sola línea']]) : []).concat([['mus', SRC.length ? 'Todo junto (menos batería, bajo y voz)' : 'Lo que suena (aproximado, a varias voces)'], ['mel', 'La melodía principal']]).concat(hasV ? [['voz', 'La melodía de la voz']] : []))], ['Con los acordes de la demo', [['adapt', 'Lo del estilo']].concat(rolesOf(k).map(([v, n]) => ['r:' + v, n]))], ['Nada', [['none', 'Vacía']]]]);
    const TK = [0, 1, 2, 3].map(t => ({ k: def.k[t], m: def.m[t], snd: def.snd[t] })), drawTk = () => { const h = $('sgTk'); h.replaceChildren(); TK.forEach((x, t) => { const w = document.createElement('div'); w.className = 'gtk'; w.style.setProperty('--tc', KINDS[x.k].col); const mk = (lab, gs, v, f) => { const e = document.createElement('select'); e.setAttribute('aria-label', lab); gs.forEach(([g, it]) => g ? e.append(optg(g, it.map(y => [y[0], y[1]]))) : it.forEach(([a, b]) => e.append(new Option(b, a)))); e.value = v; if (e.selectedIndex < 0) e.selectedIndex = 0; e.onchange = () => f(e.value); return e; };
      const a = document.createElement('div'); a.className = 'row'; a.append(mk('Instrumento ' + (t + 1), [['', (t ? ['bass', 'gtr', 'synth', 'keys', 'loop'] : ['drums']).map(k => [k, (t + 1) + ' · ' + KINDS[k].name])]], x.k, v => { x.k = v; x.snd = ''; const used = TK.filter(y => y !== x).map(y => y.m), fr = SR1.find(s => !used.includes('mus:' + s) && (v === 'gtr') === (s === 'gtr')) || SR1.find(s => !used.includes('mus:' + s)); x.m = v === 'loop' ? 'loop' : v === 'bass' ? 'same' : fr ? 'mus:' + fr : used.includes('mus') ? 'adapt' : 'mus'; drawTk(); })); if (x.k !== 'loop') a.append(mk('Sonido', [['', [['', 'Sonido del estilo']]]].concat(soundGroups(x.k)), x.snd, v => { x.snd = v; }));
      const m = mk('Notas', WHAT(x.k), x.m, v => { x.m = v; drawTk(); }); x.m = m.value; w.append(a, m); h.append(w); }); const dup = TK.findIndex((x, t) => /^(mus|mel|voz)/.test(x.m) && TK.findIndex(y => y.m === x.m) < t); if (dup > 0) { const p = document.createElement('p'); p.className = 'note'; p.style.margin = '0'; p.textContent = '⚠ Las pistas ' + (TK.findIndex(y => y.m === TK[dup].m) + 1) + ' y ' + (dup + 1) + ' van a tocar las mismas notas.'; h.append(p); } }; drawTk(); $('sgT').value = def.tempo; let src = null;
    // con tablatura, esas pistas salen de ella (si no se había elegido otra cosa a mano)
    const useTab = () => { const b = F && F.ok && F.bass && !F.bad, g = F && F.ok && F.gtr; for (const x of TK) { if (x.m === 'tab' && !(x.k === 'bass' ? b : g)) x.m = x.k === 'bass' ? 'same' : 'mus'; else if (b && x.k === 'bass' && x.m === 'same') x.m = 'tab'; } if (g && !TK.some(x => x.k === 'gtr' && x.m === 'tab')) { const x = TK.find(x => x.k === 'gtr') || TK[2]; if (x.k !== 'gtr') x.snd = ''; x.k = 'gtr'; x.m = 'tab'; } drawTk(); };
    let tmX = 0; $('sgX').value = opt.text || ''; $('sgX').oninput = () => { clearTimeout(tmX); tmX = setTimeout(() => { if (!$('sgX')) return; opt.text = $('sgX').value; fuse(); $('sgR').value = A.key.root; $('sgC').value = A.key.scale; info(); useTab(); }, 450); }; info(); if (F && F.ok && !(opt.def && opt.def.tabs)) useTab(); const defNow = () => ({ style: $('sgS').value, m: TK.map(x => x.m), k: TK.map(x => x.k), snd: TK.map(x => x.snd), tempo: $('sgT').value, tabs: !!(F && F.ok) });
    const stopP = () => { if (src) { src.forEach(x => { try { x.stop(); } catch (e) {} }); src = null; $('sgP') && ($('sgP').textContent = '▶ Oír la demo con claqueta'); } };
    const again = async o => { stopP(); const n = Object.assign({}, opt, o, { def: defNow() }); closeDlg(); let a = null; await busy('Volviendo a mirar los compases…', async prog => { a = await DH.song.analyze(P, n, prog); }); songDialog(R, P, a || A0, n); };
    $('sgH').onclick = () => again({ bpm: A.bpm / 2, shift: 0 }); $('sgD').onclick = () => again({ bpm: A.bpm * 2, shift: 0 }); $('sg2').onclick = () => again({ bpm: A.bpm * 2 / 3, shift: 0 }); $('sg3').onclick = () => again({ bpm: A.bpm * 1.5, shift: 0 }); $('sgL').onclick = () => again({ bpm: A.bpm, shift: (opt.shift || 0) - 1 }); $('sgN').onclick = () => again({ bpm: A.bpm, shift: (opt.shift || 0) + 1 });
    $('sgB').onchange = () => { const v = +$('sgB').value; if (v >= 40 && v <= 240 && Math.abs(v - A.bpm) > 1) again({ bpm: v, shift: 0 }); };
    $('sgP').onclick = () => { if (src) return stopP(); const b = actx.createBuffer(1, P.mix.length, 22050); b.copyToChannel(P.mix, 0); const s = actx.createBufferSource(), g = actx.createGain(), i0 = Math.min(A.bars - 1, Math.floor(A.bars * 0.25)), t0 = actx.currentTime + 0.1, o = Math.max(0, A.barT[i0]); s.buffer = b; g.gain.value = 0.8; s.connect(g); g.connect(actx._out); s.start(t0, o, 16); src = [s]; $('sgP').textContent = '■ Parar'; for (let k = i0; k < A.bars && A.barT[k] - o < 16; k++) for (let j = 0; j < 4; j++) { const t = A.barT[k] + (A.barT[k + 1] - A.barT[k]) * j / 4 - o; if (t < 0 || t > 16) continue; const x = actx.createOscillator(), e = actx.createGain(); x.frequency.value = j ? 1000 : 1700; e.gain.setValueAtTime(0.25, t0 + t); e.gain.exponentialRampToValueAtTime(0.001, t0 + t + 0.05); x.connect(e); e.connect(actx._out); x.start(t0 + t); x.stop(t0 + t + 0.06); src.push(x); } s.onended = () => { if (src) stopP(); }; };
    $('sgZ').value = opt.simt || ''; $('sgZ').onchange = () => { opt.simt = +$('sgZ').value || 0; A0.simt = opt.simt; A0.scenes = DH.song.sections(A0); fuse(); info(); }; if (opt.prec === '') $('sgQ').value = ''; $('sgQ').onchange = () => { opt.prec = $('sgQ').value; };
    $('sgNo').onclick = () => { stopP(); closeDlg(); };
    const fixCh = () => $('sgA').querySelectorAll('input').forEach(e => { const x = A.scenes[+e.dataset.i]; if (e.value.trim() === chTxt(DH.song.chords(A, x))) return; const c = DH.tab.parse(e.value).parts.flatMap(p => Array(p.reps).fill(p.ch).flat()); if (c.length) x.chFix = Array.from({ length: x.len }, (_, k) => ({ r: c[k % c.length].r, m: c[k % c.length].m })); });
    $('sgTab').onclick = async () => { stopP(); fixCh(); const def = defNow(), key = { root: +$('sgR').value, scale: +$('sgC').value }, prec = $('sgQ').value === 'x', src = R.subs && R.subs.gtr ? 'gtr' : 'arm'; closeDlg(); if (prec) await busy('Sacando las notas…', async prog => { try { const b = await DH.song.hear(P, p => prog(p, 'escuchando nota a nota'), [src]); A.bp = A0.bp = b; } catch (e) { console.warn('[DarkHead] notas del audio', e); } }); songTabs(R, A, key, F, src, () => songDialog(R, P, A0, Object.assign({}, opt, { def }))); };
    $('sgOk').onclick = async () => {
      if (S.scenes.some((_, s) => TRS.some(t => clipOf(s, t))) && !confirm('Se sustituye la canción que tienes abierta (podrás volver a ella desde «Generar»). ¿Seguir?')) return;
      stopP(); fixCh();
      const $q = $('sgQ').value === 'x'; const o = Object.assign(defNow(), { root: +$('sgR').value, scale: +$('sgC').value }); closeDlg();
      if ($q && TK.some(x => x.k !== 'drums' && x.k !== 'loop' && /^(mus|mel)/.test(x.m))) await busy('Sacando las notas…', async prog => { try { const b = await DH.song.hear(P, p => prog(p, 'escuchando nota a nota'), TK.filter(x => x.k !== 'drums' && x.k !== 'loop' && /^(mus|mel)/.test(x.m)).map(x => x.m.split(':')[1] || 'arm')); A.bp = A0.bp = b; step('notas del audio: ' + ['arm', 'gtr', 'keys', 'rest'].reduce((n, k) => n + (b[k] ? b[k].length : 0), 0) + ' en ' + Math.round(b.ms / 1000) + ' s (' + b.back + ')'); } catch (e) { console.warn('[DarkHead] notas del audio', e); step('notas del audio: método sencillo (' + e.message + ')'); } }); else if (!$q) A.bp = null;
      await hiHold(() => makeSong(R, A, o));
    };
  }
  /* tablatura de bajo y guitarra y hoja de acordes de lo que se ha oído, sin crear la canción (27.01.12) */
  const SGSRC = src => src === 'gtr' ? 'gtr' : undefined;
  function songNotes(A, F, src) {   // por parte: notas del bajo y de la guitarra, y los acordes sin inventar la tercera
    const SG = DH.song, tab = F && F.ok; return A.scenes.map(x => { const b = (tab && F.bass && !F.bad && SG.tabNotes(A, x, 'bass')) || SG.bass(A, x), g = (tab && F.gtr && SG.tabNotes(A, x, 'gtr')) || SG.notes(A, x, { n: 3, src: SGSRC(src), lo: src === 'gtr' ? 40 : 50, hi: 76 }); return { x, b, g, ch: x.chFix || quintas(SG.chords(A, x), [b, g]) }; });
  }
  const quintas = (ch, sets) => { const N = sets.flat(); return ch.map((c, k) => { const w = DH.oido.weights(N, k * 4, k * 4 + 4); if (w.reduce((a, b) => a + b, 0) < 1) return { r: c.r, m: !!c.m }; const t = DH.oido.third(w, c.r); return t ? { r: c.r, m: t === 'm' } : { r: c.r, m: !!c.m, q: true }; }); };
  function songTabs(R, A, key, F, src, back) {
    const L = songNotes(A, F, src), hasB = L.some(z => z.b.length), hasG = L.some(z => z.g.length), nm = src === 'gtr' ? 'Guitarra' : 'Lo que suena'; let v = hasB && hasG ? 'bg' : hasB ? 'b' : hasG ? 'g' : 'c', D = null;
    const make = () => {
      const use = v === 'c' ? [] : [['b', 'bass'], ['g', 'gtr']].filter(([q]) => v.includes(q)), tuned = use.map(([q, k]) => { const o = tabOpt(k); return { label: q === 'b' ? 'Bajo' : nm, kind: k, open: DH.tabout.tuning(k, o), capo: k === 'gtr' ? o.capo || 0 : 0, tun: o.tun === 'x' ? 'a tu gusto' : ((DH.tabout.TUN[k].find(x => x[0] === o.tun) || [])[1] || 'Normal').replace(/ \(.*/, ''), o }; }), notes = [], at = []; let base = 0; L.forEach(z => { at.push(base); base += z.x.len * 4 + 64; });
      const PL = use.map(([q], i) => { const r = DH.tabout.place(L.flatMap((z, j) => z[q].map(n => Object.assign({}, n, { t: n.t + at[j] }))), tuned[i].open, { capo: tuned[i].capo, pos: tuned[i].o.pos }); if (r.oct) notes.push(tuned[i].label + ': escrita ' + Math.abs(r.oct) / 12 + (Math.abs(r.oct) === 12 ? ' octava más ' : ' octavas más ') + (r.oct > 0 ? 'arriba' : 'abajo') + ' de como suena'); return r.ev; }); if (PL.some(ev => ev.some(e => e.u))) notes.push('En otro color, notas dudosas: compruébalas de oído');
      const seen = new Map(), parts = L.map((z, j) => { const len = z.x.len * 4, tr = PL.map(ev => ({ ev: ev.filter(e => e.t > at[j] - 0.02 && e.t < at[j] + len - 0.02).map(e => ({ t: Math.max(0, e.t - at[j]), d: e.d, f: e.f, k: e.k, u: e.u })) })), k = JSON.stringify([len, z.ch.map(c => [c.r, c.m, c.q]), tr.map(x => x.ev.map(e => [Math.round(e.t * 48), e.f]))]), same = tr.some(x => x.ev.length) && seen.get(k) || ''; if (!same) seen.set(k, z.x.name); return { name: z.x.name, reps: z.x.blocks.length, bars: z.x.len, ch: z.ch, tr, same }; });
      return { title: R.name || 'Canción', bpm: Math.round(A.bpm * 10) / 10, key: DH.NOTA[key.root] + ' ' + DH.SCALES[key.scale].name.toLowerCase(), tuned, parts, notes };
    };
    const sel1 = (id, k, lab) => '<label class="f">' + lab + '<select id="' + id + '">' + DH.tabout.TUN[k].map(x => '<option value="' + x[0] + '">' + esc(x[1]) + '</option>').join('') + (tabOpt(k).tun === 'x' ? '<option value="x">La tuya: ' + esc(tabOpt(k).txt) + '</option>' : '') + '</select></label>', zone = (id, lab) => '<label class="f">' + lab + '<select id="' + id + '"><option value="auto">Lo más cómodo</option><option value="low">Abajo, con cuerdas al aire</option><option value="high">Del traste 5 hacia arriba</option></select></label>';
    dialog('<h2>Tablatura de «' + esc(R.name) + '»</h2><label class="f">Ver<select id="stV">' + (hasB && hasG ? '<option value="bg">Bajo y ' + (src === 'gtr' ? 'guitarra' : 'lo que suena') + '</option>' : '') + (hasB ? '<option value="b">Bajo</option>' : '') + (hasG ? '<option value="g">' + nm + '</option>' : '') + '<option value="c">Hoja de acordes</option></select></label><details><summary>Afinación y posición</summary><div class="row" id="stB">' + sel1('stBt', 'bass', 'Bajo') + zone('stBp', 'En el mástil') + '</div><div class="row" id="stG">' + sel1('stGt', 'gtr', 'Guitarra') + zone('stGp', 'En el mástil') + '</div></details><p class="note" id="stN" style="margin:0"></p><div id="stT" class="tabw"></div><div class="bgrp c3"><button id="stTx">Copiar</button><button id="stTf">Texto</button><button id="stPdf" class="on">PDF</button></div><div class="bgrp c2"><button id="stNo">Cerrar</button><button id="stBk">Crear la canción…</button></div>');
    const keep = () => { try { localStorage.setItem('darkhead.tabs', JSON.stringify(S.tabs)); } catch (e) { console.warn('[DarkHead] afinaciones', e); } }, look = () => { D = make(); const c = v === 'c', w = Math.max(280, $('stT').clientWidth - 16); $('stB').hidden = !v.includes('b'); $('stG').hidden = !v.includes('g'); $('stN').innerHTML = (c ? ['Un «5» quiere decir que solo suenan la fundamental y la quinta: ni mayor ni menor.'] : D.notes.concat(v.includes('g') ? ['La guitarra es aproximada; el bajo, más fiable.'] : [])).map(esc).join('<br>'); $('stN').hidden = !$('stN').innerHTML; $('stT').innerHTML = DH.tabout.svg(D, c ? { w, sheet: 1 } : { w, m: 0, names: 1, sp: 11, fs: 10.5 }); $('stT').scrollTop = 0; };
    $('stV').value = v; $('stV').onchange = () => { v = $('stV').value; look(); }; for (const [id, k, f] of [['stBt', 'bass', 'tun'], ['stBp', 'bass', 'pos'], ['stGt', 'gtr', 'tun'], ['stGp', 'gtr', 'pos']]) { $(id).value = tabOpt(k)[f]; $(id).onchange = () => { tabOpt(k)[f] = $(id).value; keep(); save(); look(); }; }
    const c = () => v === 'c', txt = () => c() ? DH.tabout.sheetText(D) : DH.tabout.text(D), file = () => (R.name || 'cancion').replace(/[^\wáéíóúñÁÉÍÓÚÑ -]+/g, '').trim().replace(/\s+/g, '_') + (c() ? '_acordes' : '_tablatura'); $('stTx').onclick = async () => { try { await navigator.clipboard.writeText(txt()); toast('Copiado'); } catch (e) { toast('No se ha podido copiar: usa «Texto»'); } }; $('stTf').onclick = () => dl(new Blob(['\ufeff' + txt().replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), file() + '.txt'); $('stPdf').onclick = () => dl(DH.tabout.pdf(D, c()), file() + '.pdf'); $('stNo').onclick = closeDlg; $('stBk').onclick = () => { closeDlg(); back(); }; look(); step('tablatura de las pistas: ' + D.parts.length + ' partes, bajo ' + L.reduce((n, z) => n + z.b.length, 0) + ' notas, ' + nm.toLowerCase() + ' ' + L.reduce((n, z) => n + z.g.length, 0));
  }
  // un trozo de la demo como loop: la vuelta con menos voz; con las pistas sueltas, solo el «resto». Se guarda recortado
  function demoLoop(R, A, x, N, AU, thin) {
    const src = R.parts.other || R.parts.mix || Object.values(R.parts)[0]; if (!src) return null; const b = DH.song.cleanBlock(A, x), t0 = Math.max(0, A.barT[b[0]]), t1 = A.barT[Math.min(A.barT.length - 1, b[0] + b[1])], a = Math.floor(t0 * src.sr), z = Math.min(src.ch[0].length, Math.floor(t1 * src.sr)); if (z - a < src.sr * 0.3) return null; const ch = src.ch.map(c => c.slice(a, z));
    if (thin) for (const c of ch) for (let ps = 0; ps < 2; ps++) { const w = 2 * Math.PI * 240 / src.sr, cs = Math.cos(w), al = Math.sin(w) / 1.4142, a0 = 1 + al, b0 = (1 + cs) / 2 / a0, b1 = -(1 + cs) / a0, a1 = -2 * cs / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < c.length; i++) { const v = c[i], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; c[i] = y; } }
    const id = 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1e6), L = { id: newLoopId() + '_' + N.loops.length, name: (x.name + (thin ? ' sin graves' : '')).slice(0, 28), audio: id, region: [0, (z - a) / src.sr], bars: b[1], mode: 'warp', gain: 0, ver: 1 }; AU[id] = { sr: src.sr, ch }; N.loops.push(L); return L.id;
  }
  async function makeSong(R, A, o) {
    const old = JSON.stringify(S), N = newState(), SG = DH.song, id = 'r' + Date.now().toString(36); N.name = R.name; N.style = o.style; N.root = o.root; N.scale = o.scale; N.bpm = Math.round(A.bpm * 10) / 10; N.useLoopChords = false; N.loops = S.loops.filter(() => false); N.seed = S.seed; N.hats16 = S.hats16; N.flat = S.flat; N.lock = false;
    const st0 = DH.STYLES.find(q => q.id === o.style) || DH.STYLES[0], AU = {}, mark = x => ({ notes: [{ t: 0, d: 1, p: 60 + o.root, v: 0.1 }], bars: x.len }); N.tracks = TRS.map(t => newTrack(o.k[t], st0));
    const partNotes = (x, t) => { const k = o.k[t], [m, src] = o.m[t].split(':'); if (m === 'tab') { const n = SG.tabNotes(A, x, k === 'bass' ? 'bass' : 'gtr'); if (n) return n; } if (m === 'voz') return SG.voice(A, x); if (m === 'mel') return SG.notes(A, x, { n: 1, one: 1, src, lo: k === 'gtr' ? (src ? 47 : 57) : src ? 52 : 60, hi: k === 'gtr' ? 83 : 86 }); if (k === 'bass') return m === 'mus' ? SG.notes(A, x, { n: 1, one: 1, lo: 45, hi: 60 }).map(n => Object.assign(n, { p: n.p > 52 ? n.p - 12 : n.p })) : SG.bass(A, x); return SG.notes(A, x, { n: 3, src, lo: k === 'gtr' ? (src ? 45 : 50) : src ? 48 : 52, hi: k === 'gtr' ? 76 : 81 }); };
    N.scenes = A.scenes.map((x, i) => { const c = {}; TRS.forEach(t => { const k = o.k[t], m = o.m[t]; if (m === 'none') return; if (k === 'loop') { const lp = demoLoop(R, A, x, N, AU, m === 'loopt'); if (lp) c[ck(t)] = { loop: lp }; return; } if (k === 'drums') { const d = SG.drums(A, x); if (d.length || m === 'new') c[ck(t)] = { notes: d, bars: x.len }; return; } if (m === 'adapt' || /^r:/.test(m)) { if (k === 'bass') { const b = SG.bass(A, x); if (b.length) c[ck(t)] = { notes: b, bars: x.len }; } else if (/^r:/.test(m) || k !== 'synth' || !['Intro', 'Final'].includes(x.sec)) c[ck(t)] = mark(x); return; } const n = partNotes(x, t); if (n.length) c[ck(t)] = { notes: n, bars: x.len }; }); return { name: x.name, sec: x.sec, reps: x.blocks.length, clips: c, ch: x.chFix || quintas(SG.chords(A, x), TRS.filter(t => o.k[t] !== 'drums' && c[ck(t)] && c[ck(t)].notes && !(c[ck(t)].notes.length === 1 && c[ck(t)].notes[0].v === 0.1)).map(t => c[ck(t)].notes)) }; });
    const ref = { id, name: R.name, barT: A.barT.map(t => Math.round(t * 1e5) / 1e5), bars: A.bars, voz: !!R.parts.vocals }; try { const pack = {}; if (R.parts.vocals) pack.voz = { sr: R.parts.vocals.sr, ch: R.parts.vocals.ch.map(i16) }; const mx = R.parts.mix || (() => { const k = Object.values(R.parts), n = Math.max(...k.map(x => x.ch[0].length)), ch = [new Float32Array(n), new Float32Array(n)]; for (const x of k) for (let c = 0; c < 2; c++) for (let i = 0; i < x.ch[c].length; i++) ch[c][i] += x.ch[c][i]; let p = 0; for (const c of ch) for (const v of c) p = Math.max(p, Math.abs(v)); if (p > 1) for (const c of ch) for (let i = 0; i < n; i++) c[i] /= p; return { sr: k[0].sr, ch }; })(); pack.mix = { sr: mx.sr, ch: mx.ch.map(i16) }; {   // las demos que ya no usa ningún proyecto se borran
        const ks = (await dbKeys('projects')) || [], used = new Set([id, S.ref && S.ref.id, ...(S.voces || []).map(v => v.id)]); for (const k of ks) if (String(k).startsWith('p:')) { const x = await dbGet('projects', k); if (x && x.S && x.S.ref) used.add(x.S.ref.id); if (x && x.S) (x.S.voces || []).forEach(v => used.add(v.id)); } for (const k of ks) if (String(k).startsWith('ref:') && !used.has(String(k).slice(4))) await dbDel('projects', k); }
      await dbPut('projects', 'ref:' + id, pack); N.ref = ref; } catch (e) { console.warn('[DarkHead] guardar el audio original', e); toast('No hay sitio para guardar la demo: la canción se crea igual'); }
    if (N.ref && N.ref.voz) { N.voces = [{ id: N.ref.id, name: 'Voz de la demo', barT: N.ref.barT, bars: N.ref.bars }]; let b = 0; N.scenes.forEach((x, i) => { const n = A.scenes[i].len * x.reps, a = A.scenes[i].blocks[0][0]; x.v = [a == null ? b : a, n, N.ref.id]; b += n; }); } await loadState({ S: N, AUDIO: AU }); TRS.forEach(t => { if (/^r:/.test(o.m[t])) S.tracks[t].role = o.m[t].slice(2); }); const md = o.m.map((m, t) => m === 'new' ? 'new' : /^r:/.test(m) ? 'new' : m === 'adapt' ? 'adapt' : 'same');
    // el relleno de sinte y teclas es solo una marca: si el estilo no usa esa pista, se queda vacía
    restyle({ style: o.style, mode: md, sounds: true, tempo: o.tempo, bpm: N.bpm }); for (const t of TRS) if (o.snd[t]) await pickSound(t, o.snd[t]).catch(e => console.warn('[DarkHead] sonido', e)); S.scenes.forEach(sc => { for (const k of ['t1', 't2', 't3']) { const c = sc.clips[k]; if (c && c.notes && c.notes.length === 1 && c.notes[0].v === 0.1) delete sc.clips[k]; } });
    await busy('Equilibrando los volúmenes…', prog => autoLevel(prog));
    lastSong = { S: old }; renderGrid(); save(); show('escenas'); toast('Canción creada: ' + S.scenes.length + ' escenas en «' + styleOf().name + '»');
  }

  /* ============ MEZCLA ============ */
  const FMIN = -40, FMAX = 6;
  function fader(host, cls, name, col, get, set, zero) {
    const ch = document.createElement('div'); ch.className = 'mxch ' + cls; ch.style.setProperty('--tc', col);
    ch.innerHTML = '<b></b><div class="mxtr"><s></s><u></u><i></i></div><span>' + esc(name) + '</span>'; host.appendChild(ch);
    const tr = ch.querySelector('.mxtr'), knob = tr.querySelector('i'), lbl = ch.querySelector('b'), mark = tr.querySelector('s');
    const pos = v => (1 - (v - FMIN) / (FMAX - FMIN)), place = () => { const v = get(), h = tr.clientHeight || 190; knob.style.top = (3 + pos(v) * (h - 20)) + 'px'; mark.style.top = (10 + pos(0) * (h - 20)) + 'px'; lbl.textContent = (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' dB'; };
    let drag = null, lastTap = 0;
    tr.addEventListener('pointerdown', e => { tr.setPointerCapture(e.pointerId); const now = Date.now(); if (now - lastTap < 320) { set(zero); place(); lastTap = 0; return; } lastTap = now; drag = { y: e.clientY, v: get() }; });
    tr.addEventListener('pointermove', e => { if (!drag) return; const h = (tr.clientHeight || 190) - 20, v = Math.max(FMIN, Math.min(FMAX, drag.v - (e.clientY - drag.y) / h * (FMAX - FMIN))); set(Math.round(v * 2) / 2); place(); });
    const end = () => { drag = null; }; tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end);
    ch.place = place; ch.meter = tr.querySelector('u'); requestAnimationFrame(place); return ch;
  }
  /* volúmenes medidos: toca la parte más llena, mide cada pista con sus efectos y deja cada una a una distancia fija de la batería (bajo −1, guitarra −4, sinte y teclas −5; loops −3 y pads 0 dB).
   * Con cada sonido y cada efecto suenan a un volumen muy distinto: en «I'm a Monster» el bajo 303 quedaba 18 dB por encima del arpegio */
  const LVLT = { drums: 0, bass: -1, gtr: -4, synth: -5, keys: -5, loop: -3, pads: 0 };
  async function autoLevel(prog) {
    const n = s => TRS.filter(t => clipOf(s, t)).length, all = S.scenes.map((_, s) => s).filter(n); if (!all.length) return null; const most = Math.max(...all.map(n)), best = all.filter(s => n(s) === most).sort((a, b) => /Estribillo/.test(secOf(S.scenes[b])) - /Estribillo/.test(secOf(S.scenes[a])))[0], L = {}, ref = isDr(0) || isPads(0) ? 0 : -1;
    for (const t of TRS) { prog && prog(t / NT, TRK(t).name); if (S.tracks[t].mute) continue; const s = clipOf(best, t) ? best : all.find(q => clipOf(q, t)); if (s == null) continue; const b = Math.min(8, sceneBeats(s)), x = await render({ parts: [{ s, start: 0, len: b, all: 1 }], beats: b }, { only: t, noVol: true, exact: true, noNorm: true, noMaster: true, sr: 22050, pad: 18 }); let e = 0; for (const c of x) for (let i = 0; i < c.length; i++) e += c[i] * c[i]; const d = 10 * Math.log10(e / (x[0].length * 2) + 1e-12) + 18; if (d > -80) L[t] = d; }
    const base = L[ref] != null ? L[ref] + (S.tracks[ref].vol || 0) - LVLT[kindOf(ref)] : -16, out = [], low = Math.min(8, Math.max(0, ...TRS.filter(t => L[t] != null && t !== ref).map(t => Math.ceil((base + LVLT[kindOf(t)] - L[t] - 6) * 2) / 2)));   // si a una pista floja no le llega el fader, bajan todas las demás
    if (low && ref >= 0) { S.tracks[ref].vol = (S.tracks[ref].vol || 0) - low; out.push(TRK(ref).name + ' −' + Math.round(low) + ' dB'); }
    for (const t of TRS) { if (L[t] == null || t === ref) continue; const v = Math.max(-24, Math.min(6, Math.round((base + LVLT[kindOf(t)] - L[t] - low) * 2) / 2)), was = S.tracks[t].vol || 0; S.tracks[t].vol = v; if (Math.abs(v - was) >= 1) out.push(TRK(t).name + ' ' + (v > was ? '+' : '−') + Math.abs(Math.round(v - was)) + ' dB'); } applyMix(); renderMixer(); save(); return out;
  }
  $('mxAuto').onclick = async () => { let r; await busy('Midiendo las pistas…', async prog => { r = await autoLevel(prog); }); if (r === null) toast('No hay nada que medir: genera antes una canción'); else if (r) toast(r.length ? 'Equilibrado: ' + r.join(', ') : 'Ya estaba equilibrado'); };
  let mxEls = [], mxVoz = null;
  function renderMixer() {
    const w = $('mx'); w.replaceChildren(); mxEls = [];
    TRS.forEach(t => {
      const R = TRK(t), s = S.tracks[t], ch = fader(w, s.mute ? 'mut' : '', R.short, R.col, () => s.vol, v => { s.vol = v; applyMix(); save(); }, 0);
      const ms = document.createElement('div'); ms.className = 'ms'; ms.innerHTML = '<button class="m">M</button><button class="s">S</button>'; ch.appendChild(ms);
      const [bm, bs] = ms.querySelectorAll('button'); bm.classList.toggle('on', s.mute); bs.classList.toggle('on', s.solo);
      bm.onclick = () => { s.mute = !s.mute; bm.classList.toggle('on', s.mute); ch.classList.toggle('mut', s.mute); applyMix(); save(); };
      bs.onclick = () => { s.solo = !s.solo; bs.classList.toggle('on', s.solo); applyMix(); save(); };
      mxEls.push(ch);
    });
    mxVoz = null; if (hasVoz()) { const v = vozSt(), ch = mxVoz = fader(w, v.mute ? 'mut' : '', 'Voz', '#f2c14e', () => v.vol, x => { v.vol = x; applyMix(); renderVoz(); save(); }, 0), ms = document.createElement('div'); ms.className = 'ms'; ms.innerHTML = '<button class="m">M</button><button class="s">S</button>'; ch.appendChild(ms); const [bm, bs] = ms.querySelectorAll('button'); bm.classList.toggle('on', v.mute); bs.classList.toggle('on', v.solo); bm.onclick = () => { v.mute = !v.mute; bm.classList.toggle('on', v.mute); ch.classList.toggle('mut', v.mute); applyMix(); renderVoz(); save(); }; bs.onclick = () => { v.solo = !v.solo; bs.classList.toggle('on', v.solo); applyMix(); save(); }; }
    const mch = fader(w, 'master', 'Máster', '#e8edf4', () => S.master.vol, v => { S.master.vol = v; applyMix(); save(); renderMasterK(); }, 0);
    const sp = document.createElement('div'); sp.className = 'ms'; sp.style.visibility = 'hidden'; sp.innerHTML = '<button>·</button>'; mch.appendChild(sp); mxEls.push(mch);
    $('mixName').textContent = S.mix || ''; $('mxInfo').textContent = 'doble toque: 0 dB';
    renderFx(); renderSends(); renderMaster();
    $('hear').querySelectorAll('button').forEach(b => { b.classList.toggle('on', (HEAR || '') === b.dataset.h); b.onclick = async () => { HEAR = b.dataset.h; await ensureAudio(); mixer.listen(HEAR); $('hear').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; });
  }
  let HEAR = '';
  function meters() {
    mixer.strips.forEach((st, i) => { const el = mxEls[i]; if (!el) return; const l = st.level(), d = l > 1e-5 ? 20 * Math.log10(l) : -90; el.meter.style.height = Math.max(0, Math.min(100, (d + 54) / 54 * 100)) + '%'; el.meter.classList.toggle('hot', l > 0.89); });
    if (mxVoz && mixer.vz) { mixer.vz.meter(true); const l = mixer.vz.level(), d = l > 1e-5 ? 20 * Math.log10(l) : -90; mxVoz.meter.style.height = Math.max(0, Math.min(100, (d + 54) / 54 * 100)) + '%'; }
    const m = mixer.mt, el = mxEls[NT]; if (el && m) { const p = Math.max(m.pk[0], m.pk[1]), d = p > 1e-5 ? 20 * Math.log10(p) : -90; el.meter.style.height = Math.max(0, Math.min(100, (d + 54) / 54 * 100)) + '%'; }
  }
  function showMasterMeter(m) {
    if (curView !== 'mezcla') return; const p = Math.max(m.pk[0], m.pk[1]), pd = p > 1e-5 ? 20 * Math.log10(p) : -90;
    $('mstGr').style.width = Math.min(100, Math.max(0, m.gr || 0) / 12 * 100) + '%';
    $('mstMeter').textContent = 'Pico ' + (pd < -80 ? '–' : pd.toFixed(1).replace('.', ',')) + ' dB · ' + (m.lufs < -69 ? '–' : m.lufs.toFixed(1).replace('.', ',')) + ' LUFS · reducción ' + Math.max(0, m.gr || 0).toFixed(1).replace('.', ',') + ' dB';
  }
  function knobs(host, defs, obj, onch) {
    host.replaceChildren();
    for (const d of defs) {
      const l = document.createElement('label'); if (d.w2) l.className = 'w2';
      if (d.opts) { l.innerHTML = '<span>' + d.n + '</span>'; const s = document.createElement('select'); for (const [v, t] of d.opts) s.appendChild(new Option(t, v)); s.value = obj[d.k]; s.onchange = () => { obj[d.k] = d.num ? +s.value : s.value; onch(d.k); }; l.appendChild(s); }
      else { l.innerHTML = '<span>' + d.n + '<b></b></span>'; const r = document.createElement('input'); r.type = 'range'; r.min = d.min; r.max = d.max; r.step = d.st || 0.01; r.value = obj[d.k]; const b = l.querySelector('b'); const fmt = () => { b.textContent = d.f ? d.f(obj[d.k]) : obj[d.k]; };
        r.oninput = () => { obj[d.k] = +r.value; fmt(); onch(d.k); }; r.ondblclick = () => { if (d.z != null) { obj[d.k] = d.z; r.value = d.z; fmt(); onch(d.k); } }; fmt(); l.appendChild(r); }
      host.appendChild(l);
    }
  }
  const fDb = v => (v > 0 ? '+' : '') + (+v).toFixed(1).replace('.', ',') + ' dB', fPct = v => Math.round(v * 100) + ' %', fPan = v => Math.abs(v) < 0.02 ? 'C' : (v < 0 ? 'I ' : 'D ') + Math.round(Math.abs(v) * 100), fHz = v => v < 20 ? 'apagado' : Math.round(v) + ' Hz';
  // «Modo Move» (petición del usuario, 24-12-2026: DarkHead es sobre todo para tocar con el Move): lo que el Move no tiene se graba en la muestra y queda oculto hasta pedirlo
  let MVM = true, mvAll = false; try { MVM = localStorage.getItem('dh_mvmode') !== '0'; } catch (e) {}
  const mvHide = () => MVM && !mvAll, mvHas = k => !!DH.move.LIVE[k], mvChain = n => { const f = DH.rackFrom(n) || []; return f.length > 0 && f.every(e => mvHas(e.t)); }, mvPre = f => !(f.rk || (f.rack && f.rack.length)) || (f.rk ? mvChain(f.rk) : f.rack.every(e => mvHas(e.t))), MORE = '+ Ver también lo que va en la muestra…';
  /* ---- los dos huecos del Move puestos a mano (26.12.99): cualquiera de sus 12 efectos, con sus mandos y presets propios. La app los toca parecido a como sonarán allí ---- */
  const MVF = DH.MVFX, isDP = i => isDr(i) || isPads(i);
  // host: dónde se pinta · L: los huecos [efecto | null] · o: {lab: nombres, key: para recordar lo abierto, ch(): cambió un mando, re(): cambió un efecto}
  function slotEd(host, L, o) {
    L.forEach((e, k) => {
      const b = document.createElement('div'), id = o.key + k, D = e && DH.RK.DEFS[e.t]; b.className = 'rki mvs' + (e && e.on === 0 ? ' off' : ''); const l = document.createElement('label'), s = document.createElement('select'); l.className = 'f'; l.append(o.lab[k], s); s.append(new Option('Vacío', ''));
      DH.RK.mv.forEach(t => s.append(new Option(DH.RK.DEFS[t].n, t))); s.value = e ? e.t : ''; s.onchange = () => { L[k] = s.value ? MVF.item(s.value, {}, '') : null; if (L[k]) { const q = MVF.PRE[s.value][0]; L[k] = MVF.item(s.value, q[1], q[0]); foldOpen[id] = true; } o.re(); }; b.append(l);
      if (e) {
        const r = document.createElement('div'), p = document.createElement('select'), pw = document.createElement('button'), P = MVF.PRE[e.t], hit = P.findIndex(q => q[0] === e.name); r.className = 'mvp'; pw.className = 'pw'; pw.title = 'Encender o apagar'; pw.textContent = e.on === 0 ? '○' : '●'; pw.onclick = () => { e.on = e.on === 0 ? 1 : 0; o.re(); };
        p.setAttribute('aria-label', 'Preset de ' + D.n); if (hit < 0) p.append(new Option(e.name === 'A medida' ? 'A medida de tu mezcla' : e.name ? e.name + ' (de DarkHead)' : 'A mi manera', '')); P.forEach((q, i) => p.append(new Option(q[0], i))); p.value = hit < 0 ? '' : hit; p.onchange = () => { if (p.value === '') return; const q = P[+p.value]; L[k] = MVF.item(e.t, q[1], q[0]); o.re(); }; r.append(pw, p); b.append(r);
        const d = document.createElement('details'), kn = document.createElement('div'); d.open = !!foldOpen[id]; d.ontoggle = () => { foldOpen[id] = d.open; }; d.innerHTML = '<summary>Mandos</summary><p class="note" style="margin:0 0 4px"></p>'; d.querySelector('p').textContent = D.d; kn.className = 'kn'; Object.assign(e.p, Object.assign(DH.RK.def(e.t), e.p)); knobs(kn, rackDefs(e.t), e.p, () => { if (hit >= 0 && p.options[0].value !== '') { p.prepend(new Option('A mi manera', '')); p.value = ''; e.name = ''; } o.ch(); }); d.append(kn); b.append(d);
      }
      host.append(b);
    });
  }
  const mvKind = i => { const k = TRK(i).kind; return MVF.COMBO[k] ? k : 'synth'; };
  // quita los huecos a mano y devuelve a la pista el volumen que se le sumó
  function mvClear(tr) { const f = tr.fx; if (!f || !f.mvs) return; tr.vol = clampVol(tr.vol - (f.mvd || 0)); delete f.mvs; delete f.mvc; delete f.mvd; delete f.mvn; f.mv = ''; }
  const clampVol = v => Math.max(-36, Math.min(6, Math.round(v * 2) / 2));
  function mvPut(tr, r, name) { mvClear(tr); const f = tr.fx; f.mvs = r.mvs; f.mvc = r.mvc; f.mv = r.mv || ''; f.mvn = name || ''; f.mvd = 0; }
  // cambia los efectos de las pistas ids dejando cada una con el volumen que tenía: se mide antes y después
  async function mvKeep(ids, fn) {
    await ensureAudio(); const use = S.scenes.map((_, s) => s), best = i => use.filter(s => { const c = clipOf(s, i); return c && (c.loop || (c.notes || []).length); }).sort((a, b) => (clipOf(b, i).notes || []).length - (clipOf(a, i).notes || []).length)[0], sc = new Map(ids.map(i => [i, best(i)]).filter(x => x[1] != null)); if (sc.size) await prepareAll([...new Set(sc.values())]);
    const lv = async i => { if (!sc.has(i)) return null; const s = sc.get(i), n = Math.min(8, sceneBeats(s)); return MVF.rms(await render({ parts: [{ s, start: 0, len: n, all: 1 }], beats: n }, { only: i, noMaster: true, exact: true, noNorm: true, sr: 44100, bpm: S.bpm })); };
    const a = new Map(); for (const i of ids) { const d = (S.tracks[i].fx || {}).mvs && S.tracks[i].fx.mvd || 0, v = await lv(i); a.set(i, v == null ? null : v - d); } fn(); for (const i of ids) { const b = await lv(i), x = a.get(i); if (b == null || x == null || b < -90 || x < -90) continue; const tr = S.tracks[i], v0 = tr.vol; tr.vol = clampVol(v0 + Math.max(-10, Math.min(10, x - b))); tr.fx.mvd = tr.vol - v0; }
  }
  const mvAdapt1 = i => { const tr = S.tracks[i]; mvClear(tr); mvPut(tr, MVF.adapt(tr.fx, S.sends, isDP(i), TRK(i).kind)); };
  // una cadena preparada: los efectos de DarkHead que hacen lo mismo dejan de sonar (si no, irían dos veces)
  function mvCombo(i, c) {
    const tr = S.tracks[i], drum = isDP(i), I = (drum ? [c[2]] : [c[1], c[2]]).map(MVF.it), T = I.map(e => e.t), f = tr.fx, cut = ['mod']; mvClear(tr); if (T.includes('m_dyn')) cut.push('dyn'); if (T.includes('m_sat')) cut.push('drive'); (f.rack || []).forEach(e => { if (['flan', 'trem', 'gate', 'taps', 'dbl', 'inf', 'lofi', 'comp3', 'spi', 'nolin'].includes(e.t)) cut.push(e.id); });
    mvPut(tr, { mvs: I, mvc: cut, mv: drum ? c[1] : '' }, c[0]); if (drum && !(f[c[1]] > 0.02)) f[c[1]] = c[1] === 'dly' ? 0.15 : 0.12;
  }
  const mvRedo = () => { renderFx(); applyMix(); if (typeof renderMixer === 'function' && $('v-mezcla') && !$('v-mezcla').hidden) renderMixer(); save(); };
  function mvBox(i, sec) {   // qué efectos de la pista van con los del Move
    let h = sec.querySelector('.mvx'); if (!h) { h = document.createElement('div'); h.className = 'mvx'; sec.querySelector('.bt').after(h); } h.hidden = !MVM; if (!MVM) return; const s = S.tracks[i], drum = isDP(i), fx = s.fx, P = DH.move.fxPlan(fx, drum), man = !!fx.mvs; h.replaceChildren();
    const mk = (t, e) => { const l = document.createElement('label'); l.className = 'f'; l.append(t, e); return l; }, n = document.createElement('p'), c = document.createElement('select'), C = MVF.COMBO[mvKind(i)], bt = document.createElement('button'); n.className = 'note'; n.style.margin = '0';
    if (!man) { const e = document.createElement('select'); e.append(new Option('Automático: ' + P.auto, '')); P.pairs.forEach(p => e.append(new Option(p.n, p.id))); e.append(new Option('Elegirlos a mano (los 12 del Move)…', '*')); e.value = P.sel; e.onchange = () => { if (e.value === '*') return busy('Pasando los efectos al Move…', async () => { await mvKeep([i], () => mvAdapt1(i)); foldOpen['fx' + i] = true; mvRedo(); }); fx.mv = e.value; mvBox(i, sec); save(); }; h.append(mk('Los dos efectos del Move', e)); }
    c.append(new Option(man ? 'Otra cadena…' : 'Elegir una…', '')); C.forEach((q, k) => c.append(new Option(q[0], k))); const at = C.findIndex(q => q[0] === fx.mvn); if (man && at >= 0) c.value = at; c.onchange = () => { if (c.value === '') return; const q = C[+c.value]; busy('Poniendo «' + q[0] + '»…', async () => { await mvKeep([i], () => mvCombo(i, q)); foldOpen['fx' + i] = true; mvRedo(); }); }; h.append(mk('Cadenas preparadas para el Move', c));
    if (man) {
      if (drum) { const e = document.createElement('select'); e.append(new Option('Reverb (la de «Envíos»)', 'rev'), new Option('Eco (el de «Envíos»)', 'dly')); e.value = fx.mv === 'dly' ? 'dly' : 'rev'; e.onchange = () => { fx.mv = e.value; mvBox(i, sec); save(); }; h.append(mk('Efecto 1: al que se manda cada ' + (isDr(i) ? 'golpe' : 'pad'), e)); }
      while (fx.mvs.length < (drum ? 1 : 2)) fx.mvs.push(null); slotEd(h, fx.mvs, { lab: drum ? ['Efecto 2: para toda la pista'] : ['Efecto 1', 'Efecto 2'], key: 'mvs' + i + '_', ch: () => { fx.mvn = ''; applyMix(); save(); }, re: () => { fx.mvn = ''; mvBox(i, sec); applyMix(); save(); } });
    }
    n.innerHTML = 'En la muestra: ' + (isLoopT(i) ? 'el audio' : isDr(i) ? 'los golpes' : isPads(i) ? 'los pads' : 'el sonido') + (P.baked.length ? ', ' + P.baked.map(x => esc(x.toLowerCase())).join(', ') : '') + '.' + (P.lost.length ? ' <b>No va: ' + P.lost.map(x => x.toLowerCase()).join(' y ') + '.</b> Solo caben dos.' : '') + (man && !drum ? ' Los envíos de DarkHead no suenan en esta pista.' : ''); h.append(n);
    if (man) { bt.textContent = 'Volver a automático'; bt.onclick = () => { mvClear(s); mvRedo(); }; h.append(bt); }
  }
  // arriba del todo: pasar la mezcla entera
  function mvTop() {
    const h = $('mvAdapt'); h.hidden = !MVM; h.replaceChildren(); if (!MVM) return; const any = TRS.some(i => S.tracks[i].fx && S.tracks[i].fx.mvs) || !!S.master.mvs, mx = S.mix || DH.STYLE_MIX[S.style], Y = MVF.STY[mx], g = document.createElement('div'), n = document.createElement('p'); g.className = 'bgrp ' + (Y ? 'c2' : ''); n.className = 'note'; n.style.margin = '0';
    const b = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = f; g.append(e); return e; };
    b('Adaptar mi mezcla', () => busy('Adaptando la mezcla al Move…', async () => { await mvKeep([...TRS], () => TRS.forEach(mvAdapt1)); applyMix(); await mstToMv(); mvRedo(); renderMaster(); toast('Mezcla adaptada: dos efectos por pista y dos en el máster'); }));
    if (Y) b('Cadenas de «' + mx + '»', () => busy('Montando las cadenas del Move…', async () => { await mvKeep([...TRS], () => TRS.forEach(i => { const k = mvKind(i), g2 = k === 'gtr' && Y[5] != null && TRS.some(j => j < i && mvKind(j) === 'gtr'), z = g2 ? 5 : { drums: 0, pads: 0, bass: 1, synth: 2, keys: 2, gtr: 3, loop: 3 }[k]; mvCombo(i, MVF.COMBO[k][Y[z]]); })); applyMix(); await mstToMv(MVF.MASTER[Y[4]]); mvRedo(); renderMaster(); toast('Cadenas de «' + mx + '» puestas'); }));
    if (any) { b('Todo en automático', () => { TRS.forEach(i => mvClear(S.tracks[i])); mstClear(); mvRedo(); renderMaster(); }).style.gridColumn = '1 / -1'; }
    n.textContent = any ? 'Los efectos puestos a mano suenan aquí como en el Move.' : 'Pone en cada pista dos efectos del Move y otros dos en el máster, y los oyes aquí como sonarán allí.'; h.append(g, n);
  }
  /* máster: q = uno de MVF.MASTER, o nada para sacarlo del máster que hay puesto. Mide la escena más llena para que entre con el nivel justo */
  async function mstMeasure() {
    await ensureAudio(); const use = S.scenes.map((_, s) => s).filter(s => TRS.some(t => clipOf(s, t))); if (!use.length) return null; await prepareAll(use); const load = s => TRS.reduce((a, t) => { const c = clipOf(s, t); return a + (!c || S.tracks[t].mute ? 0 : c.loop ? 20 : (flat(c).notes || []).length / Math.max(1, clipBeats(c)) * 4); }, 0), s = use.slice().sort((a, b) => load(b) - load(a))[0], len = Math.min(8, sceneBeats(s)), A = { parts: [{ s, start: 0, len, all: 1 }], beats: len };
    const m = S.master, hold = m.mvs, push = m.push; if (hold) { delete m.mvs; m.push = 0; } try { return { ma: await render(A, null, { exact: true, noNorm: true, bpm: S.bpm }), mb: await render(A, null, { exact: true, noNorm: true, noMaster: true, bpm: S.bpm, pad: 24 }).then(c => { const g = Math.pow(10, 24 / 20); for (const x of c) for (let i = 0; i < x.length; i++) x[i] *= g; return c; }) }; } finally { if (hold) { m.mvs = hold; m.push = push; } }
  }
  function mstClear() { const m = S.master; if (!m.mvs) return; delete m.mvs; m.push = m.mvp || 0; m.vol = m.mvv == null ? m.vol : m.mvv; delete m.mvp; delete m.mvv; delete m.mvn; }
  async function mstToMv(q) {
    mstClear(); const m = S.master, M = await mstMeasure(); m.mvp = m.push || 0; m.mvv = m.vol || 0; let L, up; if (!M) { L = (q || MVF.MASTER[0]).slice(1).map(MVF.it); up = 0; } else if (q) { L = q.slice(1).map(MVF.it); up = MVF.LIN - MVF.rms(M.mb); MVF.masterLevel(M.mb, L, up, Math.max(-15, Math.min(-10, MVF.rms(M.ma))), 44100, S.bpm); } else { const F = MVF.masterFit(M.mb, M.ma, DH.masterPreset(m.preset), 44100, S.bpm); L = F.mvs; up = F.up; }
    m.mvs = L; m.push = Math.round(Math.max(-18, Math.min(30, up + (M ? m.vol || 0 : 0))) * 2) / 2; m.mvn = q ? q[0] : ''; applyMix();
  }
  function renderMstMv() {
    const h = $('mstMv'), m = S.master; h.hidden = !MVM; h.replaceChildren(); if (!MVM) return; const n = document.createElement('p'), l = document.createElement('label'), c = document.createElement('select'), b = document.createElement('button'); n.className = 'note'; n.style.margin = '0'; l.className = 'f'; l.append('En el Move: dos efectos y su limitador', c);
    c.append(new Option(m.mvs ? (m.mvn ? 'Otro…' : 'Sacado de «' + m.preset + '»') : 'Automático: se saca de «' + m.preset + '» al exportar', '')); c.append(new Option('Pasar este máster al Move y oírlo aquí', '*')); MVF.MASTER.forEach((q, i) => c.append(new Option(q[0], i))); const at = MVF.MASTER.findIndex(q => q[0] === m.mvn); c.value = m.mvs && at >= 0 ? at : ''; c.onchange = () => { if (c.value === '') return; const q = c.value === '*' ? null : MVF.MASTER[+c.value]; busy('Ajustando el máster del Move…', async () => { await mstToMv(q); save(); renderMaster(); mvTop(); }); }; h.append(l);
    if (m.mvs) { while (m.mvs.length < 2) m.mvs.push(null); slotEd(h, m.mvs, { lab: ['Efecto 1 del máster', 'Efecto 2 del máster'], key: 'mvm_', ch: () => { m.mvn = ''; applyMix(); save(); }, re: () => { m.mvn = ''; applyMix(); save(); renderMstMv(); } }); b.textContent = 'Volver al máster completo de DarkHead'; b.onclick = () => { mstClear(); applyMix(); save(); renderMaster(); mvTop(); }; n.textContent = 'Suena aquí como sonará en el Move.'; h.append(b); } else n.textContent = 'El Move no tiene la cadena entera de DarkHead: al exportar se imita con Dynamics y Saturator, midiendo tu mezcla.'; h.append(n);
  }
  function renderFx() {
    $('mvMode').checked = MVM; $('mvMode').onchange = () => { MVM = $('mvMode').checked; mvAll = false; try { localStorage.setItem('dh_mvmode', MVM ? '1' : '0'); } catch (e) {} renderFx(); renderMaster(); }; mvTop();
    const host = $('fxs'); host.replaceChildren();
    [...TRS, ...(hasVoz() ? ['voz'] : [])].forEach(i => {
      const V = i === 'voz', R = V ? { name: 'Voz', kind: 'voz', col: '#f2c14e' } : TRK(i), s = V ? vozSt() : S.tracks[i], fx = s.fx = fx0(s.fx), sec = document.createElement('div'); if (fx.xo == null) fx.xo = 0; sec.className = 'bsec fold' + (foldOpen['fx' + i] ? '' : ' shut'); sec.style.setProperty('--acc', R.col);
      sec.innerHTML = '<div class="bt">' + R.name + ' · efectos <small></small></div>'; const small = sec.querySelector('small'); small.textContent = (fx.preset || '') + (DH.rackOn(fx) ? ' + rack' : '') + (fx.mvs ? ' · Move' : '');
      sec.querySelector('.bt').onclick = () => { sec.classList.toggle('shut'); foldOpen['fx' + i] = !sec.classList.contains('shut'); };
      const ps = document.createElement('select'); const P = DH.FXPRESETS[R.kind] || {}; ps.appendChild(new Option('Personalizado', '')); for (const n of Object.keys(P)) if (V || !mvHide() || mvPre(P[n]) || n === fx.preset) ps.appendChild(new Option(n, n)); if (!V && mvHide() && Object.values(P).some(f => !mvPre(f))) ps.appendChild(new Option(MORE, '+')); ps.value = P[fx.preset] ? fx.preset : '';
      const kn = document.createElement('div'); kn.className = 'kn';
      const KD = [
        { k: 'pan', n: 'Panorama', min: -1, max: 1, st: 0.05, f: fPan, z: 0 },
        { k: 'hp', n: 'Corte de graves', min: 0, max: 400, st: 5, f: fHz, z: 0 },
        { k: 'lo', n: 'Graves', min: -12, max: 12, st: 0.5, f: fDb, z: 0 }, { k: 'hi', n: 'Agudos', min: -12, max: 12, st: 0.5, f: fDb, z: 0 },
        { k: 'mid', n: 'Medios', min: -12, max: 12, st: 0.5, f: fDb, z: 0 }, { k: 'midF', n: 'Frec. medios', num: true, opts: [[0, 'La del instrumento']].concat(DH.MIDF.map(v => [v, v >= 1000 ? (v / 1000).toString().replace('.', ',') + ' kHz' : v + ' Hz'])) },
        { k: 'comp', n: 'Compresión', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }, { k: 'drive', n: 'Saturación', min: 0, max: 1, st: 0.05, f: fPct, z: 0 },
        { k: 'mod', n: 'Modulación', opts: Object.entries(DH.MODS) }, { k: 'modAmt', n: 'Cantidad', min: 0, max: 1, st: 0.05, f: fPct, z: 0 },
        { k: 'xo', n: 'Graves limpios', num: true, opts: [[0, 'No'], [100, 'Hasta 100 Hz'], [150, 'Hasta 150 Hz'], [200, 'Hasta 200 Hz'], [300, 'Hasta 300 Hz']] },
        { k: 'dly', n: 'Envío a delay', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }, { k: 'rev', n: 'Envío a reverb', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }
      ], hd = !V && mvHide(), kb = document.createElement('div'), KP = [new Proxy(fx, { get: (o, k) => k === 'pan' ? s.pan : o[k], set: (o, k, v) => { if (k === 'pan') s.pan = v; else o[k] = v; return true; } }), k => { if (k !== 'pan') { fx.preset = 'Personalizado'; ps.value = ''; small.textContent = 'Personalizado'; } if (!V) mvBox(i, sec); applyMix(); save(); }]; kb.className = 'kn';
      if (hd) { const LV2 = ['pan', 'drive', 'mod', 'modAmt', 'dly', 'rev'].filter(k => !fx.mvs || (k === 'dly' || k === 'rev' ? isDP(i) : k === 'drive' ? !(fx.mvc || []).includes('drive') : k === 'pan' || !(fx.mvc || []).includes('mod'))); knobs(kn, KD.filter(q => LV2.includes(q.k)), ...KP); knobs(kb, KD.filter(q => !LV2.includes(q.k)), ...KP); } else knobs(kn, KD, ...KP);
      ps.onchange = () => { if (!ps.value) return; if (ps.value === '+') { mvAll = true; return renderFx(); } const FT = DH.FXTRIM[R.kind === 'keys' ? 'synth' : R.kind] || {}; if (FT[fx.preset] != null && FT[ps.value] != null) s.vol = Math.max(-36, Math.min(6, s.vol + FT[ps.value] - FT[fx.preset])); const man = !V && !!s.fx.mvs; if (man) mvClear(s); s.fx = fx0(Object.assign({}, P[ps.value], { preset: ps.value })); if (man) { mvAdapt1(i); s.fx.mvd = 0; } if (R.kind === 'drums') { pieceSends(S, s.fx); if (drums) syncDrums(drums); fillSounds(); } renderFx(); applyMix(); if (V) renderVoz(); save(); };
      const rk = document.createElement('div'); rk.className = 'rack'; sec.append(ps, kn); let bk = sec; if (hd) { bk = document.createElement('details'); bk.className = 'mvd'; bk.open = !!foldOpen['mvd' + i]; bk.ontoggle = () => { foldOpen['mvd' + i] = bk.open; }; bk.innerHTML = '<summary>Lo que se graba en la muestra</summary>'; bk.append(kb); sec.append(bk); }
      if (!V && !isDr(i)) { const dk = document.createElement('div'); dk.className = 'kn'; knobs(dk, [{ k: 'duck', n: 'Bajar con la batería', min: 0, max: 1, st: 0.05, f: v => v ? '−' + Math.min(30, -20 * Math.log10(1 - Math.min(0.97, v))).toFixed(1).replace('.', ',') + ' dB' : 'no', z: 0 }, { k: 'duckBy', n: 'Con', opts: [['kick', 'El bombo'], ['snare', 'La caja']] }, { k: 'duckT', n: 'Vuelve en', min: 0.04, max: 0.6, st: 0.01, f: v => Math.round(v * 1000) + ' ms', z: 0.18, w2: true }], fx, () => { applyMix(); save(); }); bk.appendChild(dk); }
      renderRack(rk, i); sec.appendChild(rk); if (!V) mvBox(i, sec); host.appendChild(sec);
    });
  }
  /* ---- rack de efectos de una pista: añadir, ordenar, apagar y mandos ---- */
  const rackFmt = (u, st) => v => u === '%' ? Math.round(v * 100) + ' %' : (st >= 1 ? Math.round(v) : (+v).toFixed(st < 0.1 ? 2 : 1).replace('.', ',')) + (u ? (u[0] === ':' ? u : ' ' + u) : '');
  function rackDefs(t) { return DH.RK.DEFS[t].p.map(q => Array.isArray(q[6]) ? { k: q[0], n: q[1], num: true, opts: q[6].map((n, i) => [i, n]) } : { k: q[0], n: q[1], min: q[2], max: q[3], st: q[4], z: q[5], f: rackFmt(q[6], q[4]) }); }
  function renderRack(host, i) {
    const s = i === 'voz' ? vozSt() : S.tracks[i], fx = s.fx, R = i === 'voz' ? { name: 'Voz', kind: 'voz' } : TRK(i), L = fx.rack || (fx.rack = []); host.replaceChildren();
    const ch = () => { fx.rackName = ''; applyMix(); save(); const b = host.closest('.bsec'); if (b && i !== 'voz') mvBox(i, b); }, re = () => { ch(); renderRack(host, i); };
    const hd = document.createElement('div'); hd.className = 'rkh'; hd.innerHTML = '<b>Rack</b><small>' + (L.length ? L.filter(e => e.on).length + ' de ' + L.length + ' encendidos' : 'vacío') + '</small>'; host.appendChild(hd);
    const row = document.createElement('div'); row.className = 'bgrp c2'; const ps = document.createElement('select'), ad = document.createElement('select');
    ps.setAttribute('aria-label', 'Cadena preparada'); ad.setAttribute('aria-label', 'Añadir efecto');
    ps.appendChild(new Option('Cadena preparada…', '')); const g1 = document.createElement('optgroup'), g2 = document.createElement('optgroup'); g1.label = 'Para ' + R.name.toLowerCase(); g2.label = 'Otras';
    const hid = i !== 'voz' && mvHide(); DH.RACKPRESETS.forEach(([n, ks]) => { if (!hid || mvChain(n) || n === fx.rackName) (ks.includes(R.kind) ? g1 : g2).appendChild(new Option(n, n)); }); [g1, g2].forEach(g => { if (g.children.length) ps.append(g); }); if (hid) ps.appendChild(new Option(MORE, '+')); if (L.length) ps.appendChild(new Option('Quitar todo el rack', '-')); ps.value = fx.rackName || ''; if (ps.selectedIndex < 0) ps.value = '';
    ps.onchange = () => { if (!ps.value) return; const n = ps.value; if (n === '+') { mvAll = true; return renderFx(); } fx.rack = n === '-' ? [] : DH.rackFrom(n); re(); fx.rackName = n === '-' ? '' : n; renderRack(host, i); save(); };
    ad.appendChild(new Option('+ Añadir efecto…', '')); if (i === 'voz' || !MVM) DH.RK.order.forEach(k => ad.appendChild(new Option(DH.RK.DEFS[k].n, k))); else { ad.append(optg('En el Move', DH.RK.order.filter(mvHas).map(k => [k, DH.RK.DEFS[k].n + ' (' + DH.move.LIVE[k].m + ')']))); if (hid) ad.appendChild(new Option(MORE, '+')); else ad.append(optg('Se graban en la muestra', DH.RK.order.filter(k => !mvHas(k)).map(k => [k, DH.RK.DEFS[k].n]))); } ad.onchange = () => { if (!ad.value) return; if (ad.value === '+') { mvAll = true; return renderFx(); } if (L.length >= 6) { ad.value = ''; return toast('Hasta 6 efectos por pista'); } const e = DH.rackItem(ad.value); L.push(e); foldOpen['rk' + e.id] = true; re(); };
    row.append(ps, ad); host.appendChild(row);
    L.forEach((e, k) => {
      const D = DH.RK.DEFS[e.t], id = 'rk' + e.id, open = foldOpen[id] === true, b = document.createElement('div'); b.className = 'rki' + (e.on ? '' : ' off') + (open ? '' : ' shut');
      b.innerHTML = '<div class="rkt"><button class="pw" title="Encender o apagar">' + (e.on ? '●' : '○') + '</button><button class="nm">' + D.n + ' <i>' + (open ? '▾' : '▸') + '</i></button><button class="up" title="Antes"' + (k ? '' : ' disabled') + '>▲</button><button class="dn" title="Después"' + (k < L.length - 1 ? '' : ' disabled') + '>▼</button><button class="rm" title="Quitar">✕</button></div>';
      b.querySelector('.pw').onclick = () => { e.on = e.on ? 0 : 1; re(); }; b.querySelector('.nm').onclick = () => { foldOpen[id] = !open; renderRack(host, i); };
      b.querySelector('.up').onclick = () => { L.splice(k - 1, 0, L.splice(k, 1)[0]); re(); }; b.querySelector('.dn').onclick = () => { L.splice(k + 1, 0, L.splice(k, 1)[0]); re(); }; b.querySelector('.rm').onclick = () => { L.splice(k, 1); re(); };
      if (open) { const n = document.createElement('div'); n.className = 'note'; n.textContent = D.d; const kn = document.createElement('div'); kn.className = 'kn'; knobs(kn, rackDefs(e.t), e.p, ch); b.append(n, kn); }
      host.appendChild(b);
    });
    if (L.length) { const o = document.createElement('div'); o.className = 'kn'; knobs(o, [{ k: 'rackPos', n: 'Sitio del rack', w2: true, opts: [['post', 'Después del ecualizador, la compresión y la modulación'], ['pre', 'Lo primero: antes de todo lo demás']] }], fx, ch); host.appendChild(o); }
  }
  const DIVS = [[0.25, '1/16'], [0.5, '1/8'], [0.75, '1/8 con puntillo'], [1, '1/4'], [1.5, '3/8'], [2, '1/2'], [0.0625, 'Slap']];
  function renderSends() {
    const sd = S.sends, info = () => { $('sendInfo').textContent = (DH.REVERBS[sd.rev] || {}).name + ' · ' + (DIVS.find(d => d[0] === sd.div) || ['', ''])[1]; }; info();
    knobs($('sendK'), [
      { k: 'div', n: 'Delay', num: true, opts: DIVS }, { k: 'fb', n: 'Repeticiones', min: 0, max: 0.9, st: 0.05, f: fPct },
      { k: 'tone', n: 'Tono del delay', min: 800, max: 8000, st: 100, f: v => Math.round(v) + ' Hz' }, { k: 'rev', n: 'Reverb', opts: Object.entries(DH.REVERBS).map(([k, v]) => [k, v.name]) },
      { k: 'size', n: 'Tamaño de la reverb', min: 0.4, max: 1.6, st: 0.05, f: v => Math.round(v * 100) + ' %', w2: true }
    ], sd, () => { applyMix(); save(); info(); });
  }
  function renderMaster() {
    const s = $('mstPre'); s.replaceChildren(); const groups = {};
    for (const p of DH.MASTER_PRESETS) { if (!groups[p.c]) { groups[p.c] = document.createElement('optgroup'); groups[p.c].label = p.c; s.appendChild(groups[p.c]); } groups[p.c].appendChild(new Option(p.n, p.n)); }
    s.value = S.master.preset; s.onchange = () => { S.master.preset = s.value; if (S.master.mvs) return busy('Ajustando el máster del Move…', async () => { await mstToMv(); save(); renderMaster(); }); applyMix(); save(); renderMasterK(); renderMstMv(); };
    renderMasterK(); renderMstMv();
  }
  function renderMasterK() {
    const m = S.master; if (m.push == null) m.push = 0; if (m.ceil == null) m.ceil = -1; if (m.target == null) m.target = 0;
    $('mstInfo').textContent = (m.mvs ? (m.mvn || m.preset) + ' · como en el Move' : m.preset) + (mixer ? ' · en directo: ' + ({ full: 'completo', lite: 'ligero', off: 'apagado' }[mixer.liveMode] || '') : '');
    knobs($('mstK'), [{ k: 'push', n: m.mvs ? 'Entrada a los dos efectos' : 'Empuje', min: m.mvs ? -18 : -6, max: m.mvs ? 30 : 6, st: 0.5, f: fDb, z: m.mvs ? null : 0 }, { k: 'ceil', n: 'Techo', min: -3, max: -0.1, st: 0.1, f: fDb, z: -1 }, { k: 'vol', n: 'Volumen de salida', min: -24, max: 6, st: 0.5, f: fDb, z: 0 }, { k: 'target', n: 'Volumen al exportar', num: true, opts: [[0, 'Como suena'], [-14, 'De época (−14 LUFS)'], [-10, 'Actual (−10 LUFS)']] }], m, k => { applyMix(); save(); if (k === 'vol' && mxEls[NT]) mxEls[NT].place(); });
  }
  function fillMixPresets() { const s = $('mixPre'); const bn = Object.keys(DH.MIXPRESETS), ban = n => /^Banda · /.test(n); s.replaceChildren(optg('Estilos', bn.filter(n => !ban(n)).map(n => [n, n])), optg('Bandas', bn.filter(ban).map(n => [n, n.slice(8)]))); s.value = S.mix && DH.MIXPRESETS[S.mix] ? S.mix : (DH.STYLE_MIX[S.style] || Object.keys(DH.MIXPRESETS)[0]); }
  $('mixApply').onclick = () => { if (applyMixPreset(S, $('mixPre').value)) { applyMix(); if (drums) syncDrums(drums); fillSounds(); renderMixer(); save(); toast('Mezcla «' + S.mix + '» aplicada'); } };

  /* ============ SONIDOS ============ */
  let packEntries = [];
  function fillSounds() {
    $('dSrc').value = S.drums.src; $('dQual').value = S.drums.quality; $('dRoom').value = S.drums.room; $('dRoomV').textContent = fPct(S.drums.room);
    const k = $('kits'); k.replaceChildren();
    for (const p of DH.PIECES) {
      const avail = DH.BD_KITS[p.id].filter(kit => !packBd || packBd.maps[kit + ' ' + DH.BD_MAPNAME[p.id] + ' Close']);
      const l = document.createElement('label'); l.innerHTML = '<span>' + p.name + '</span>'; const s = document.createElement('select');
      (avail.length ? avail : DH.BD_KITS[p.id]).forEach(x => s.appendChild(new Option(x, x)));
      const re = DH.ONESHOT_OF[p.id], os = re && packBd ? [...new Set((packBd.oneshots || []).map(o => o.name).filter(n => re.test(n) && !(p.id === 'hatc' && /Open/.test(n))))] : []; if (os.length || /^1:/.test(S.drums.kit[p.id] || '')) { const g = document.createElement('optgroup'); g.label = 'Sonidos sueltos'; (os.length ? os : [S.drums.kit[p.id].slice(2)]).forEach(n => g.appendChild(new Option(n, '1:' + n))); s.appendChild(g); }
      s.appendChild(optg('Por síntesis', Object.entries(DH.MACHINES).map(([k, n]) => ['2:' + k, n.replace('Sinte ', 'Tipo ')])));
      s.value = S.drums.kit[p.id] || s.options[0].value; S.drums.kit[p.id] = s.value;
      s.onchange = () => { S.drums.kit[p.id] = s.value; S.drums.kitName = ''; $('kitSet').value = ''; if (drums) { syncDrums(drums); drums.prepare(p.notes).catch(() => {}); } save(); };
      l.appendChild(s); k.appendChild(l);
    }
    const ks = [...new Set(DH.PIECES.map(p => S.drums.kit[p.id]))]; $('kitsInfo').textContent = S.drums.kitName || (ks.length === 1 ? ks[0] : ks.length + ' kits');
    $('kitSet').replaceChildren(new Option('Personalizado', ''), ...Object.keys(DH.KITSETS).map(n => new Option(n, n))); $('kitSet').value = S.drums.kitName || '';
    $('kitSet').onchange = () => { if (!$('kitSet').value) return; setKit($('kitSet').value); S.drums.auto = false; fillSounds(); save(); if (drums && !T.playing) drums.prepare(null).catch(() => {}); };
    const sg = (v, d) => (v > 0 ? '+' : '') + v.toFixed(d).replace('.', ',');
    const pcVal = (k, v) => k === 'vol' ? sg(v, 1) + ' dB' : k === 'pitch' ? sg(v, 1) + ' st' : k === 'pan' ? (Math.abs(v) < 0.01 ? 'centro' : (v < 0 ? 'I ' : 'D ') + Math.round(Math.abs(v) * 100)) : k === 'lag' || k === 'layT' ? Math.round(v) + ' ms' : Math.round(v * 100) + ' %';
    const pc = $('pieces'); pc.replaceChildren();
    DH.PIECES.forEach((p, i) => {
      const s = S.drums.piece[i], row = document.createElement('div'); row.className = 'pcrow';
      row.innerHTML = '<span>' + p.name + '</span>';
      [['vol', -24, 12, 0.5, 'Volumen'], ['pitch', -12, 12, 0.5, 'Tono'], ['pan', -1, 1, 0.05, 'Pan'], ['rev', 0, 1, 0.05, 'A reverb'], ['dly', 0, 1, 0.05, 'A delay'], ['lag', 0, 40, 1, 'Retraso'], ['lay', 0, 1, 0.05, 'Capa sinte'], ['layT', 0, 40, 1, 'Capa: retraso']].forEach(([kk, a, b, st, n]) => { const L = document.createElement('label'); L.innerHTML = '<small>' + n + ' <b></b></small>'; const r = document.createElement('input'), out = L.querySelector('b'), txt = () => { out.textContent = pcVal(kk, +r.value); }; r.type = 'range'; r.min = a; r.max = b; r.step = st; r.value = s[kk] || 0; r.title = n; txt(); r.oninput = () => { s[kk] = +r.value; txt(); if (drums) syncDrums(drums); save(); }; r.ondblclick = () => { s[kk] = 0; r.value = 0; txt(); if (drums) syncDrums(drums); save(); }; L.appendChild(r); row.appendChild(L); });
      const m = document.createElement('button'); m.textContent = 'M'; m.classList.toggle('on', s.mute); m.onclick = () => { s.mute = !s.mute; m.classList.toggle('on', s.mute); if (drums) syncDrums(drums); save(); }; row.appendChild(m);
      pc.appendChild(row);
    });
    renderTrackSounds();
    $('aLat').value = AUD.lat; $('aMst').value = AUD.mst; $('aPrep').value = AUD.prep; $('aAwake').value = AUD.awake || 'play'; $('aNat').value = AUD.nat || 'song'; $('aNatL').hidden = !(window.SHNat && SHNat.native); prepInfo();
    packInfo(); audInfo(); fillSync();
  }
  // instrumento y sonido de cada pista (la 1, solo si es de pads: la batería tiene sus propias secciones)
  const optg = (label, items) => { const g = document.createElement('optgroup'); g.label = label; items.forEach(([v, n]) => g.appendChild(new Option(n, v))); return g; };
  const instItems = u => (DH.inst.list.length ? DH.inst.of(u) : []).map(q => ['inst:' + q.id, q.n]);
  let padSel = 0;
  function renderTrackSounds() {
    const host = $('trkSounds'); host.replaceChildren(); for (const id of ['sDrums', 'sKits', 'sPieces']) $(id).hidden = !isDr(0); if (isDr(0)) $('drGen').replaceChildren(genRow(0));
    TRS.filter(t => t || !isDr(0)).forEach(t => {
      const R = TRK(t), kd = kindOf(t), sn = S.tracks[t].snd, L = libOf(S.tracks[t]), sec = document.createElement('div'); sec.className = 'bsec fold' + (foldOpen['snd' + t] === false ? ' shut' : ''); sec.style.setProperty('--acc', R.col);
      sec.innerHTML = '<div class="bt">Pista ' + (t + 1) + ' · ' + R.name + ' <small>' + esc(sndName(t) || '') + '</small></div>';
      sec.querySelector('.bt').onclick = () => { sec.classList.toggle('shut'); foldOpen['snd' + t] = !sec.classList.contains('shut'); };
      if (kd !== 'loop' && kd !== 'pads') sec.appendChild(genRow(t));
      const ig = document.createElement('div'); ig.className = 'bgrp c3'; (t ? INST : INST0).forEach(k => { const b = document.createElement('button'); b.textContent = KINDS[k].name; b.style.boxShadow = 'inset 0 -3px 0 ' + KINDS[k].col; b.classList.toggle('on', kd === k); b.onclick = () => setInst(t, k); ig.appendChild(b); }); sec.appendChild(ig);
      const fx = v => '×' + (+v).toFixed(2).replace('.', ','), three = () => { const kn = document.createElement('div'); kn.className = 'kn'; for (const k of ['cut', 'atk', 'rel']) if (sn[k] == null) sn[k] = 1; knobs(kn, [{ k: 'cut', n: 'Brillo', min: 0.25, max: 2.5, st: 0.05, f: fx, z: 1 }, { k: 'atk', n: 'Ataque', min: 0.2, max: 4, st: 0.05, f: fx, z: 1 }, { k: 'rel', n: 'Suelta', min: 0.2, max: 4, st: 0.05, f: fx, z: 1 }], sn, () => { applySnd(t); save(); }); return kn; };
      const note = x => { const n = document.createElement('div'); n.className = 'note'; n.textContent = x; return n; }, pick = async v => { const m = /^bh:(\d+)$/.exec(v) || /^sy:(\d+)$/.exec(v); if (m) { sn.preset = +m[1]; sn.vals = null; await setLib(t, ''); if (kd === 'bass') applySnd(t); } else await setLib(t, v); renderTrackSounds(); renderGrid(); };
      if (kd === 'bass') {
        const bp = document.createElement('select'); bp.setAttribute('aria-label', 'Sonido de bajo'); if (HAS_BH) bp.append(optg('Bajo eléctrico real', BH.PRESETS.map((p, i) => ['bh:' + i, p.name, p.v[0]]).filter(x => x[2] >= BH.FIRST_REAL)));
        const li = instItems('b'); if (li.length) bp.append(optg('Bajos libres (muestras)', li)); if (window.DHS) bp.append(optg('Sintes: EBM y dark wave', DHS.of('b').map(q => ['dhs:' + q.id, q.n]))); if (HAS_BH) bp.append(optg('Sintetizados de BassHead', BH.PRESETS.map((p, i) => ['bh:' + i, p.name, p.v[0]]).filter(x => x[2] < BH.FIRST_REAL)));
        bp.value = L ? sn.lib : 'bh:' + (sn.preset || 0); if (bp.selectedIndex < 0 && L) { bp.appendChild(new Option(L.id, sn.lib)); bp.value = sn.lib; } bp.onchange = () => pick(bp.value).catch(e => reportError('cambiar el sonido', e)); sec.appendChild(bp);
        if (L) { sec.append(note(L.k === 'dhs' ? (dhsPre(S.tracks[t]) || {}).d || '' : (DH.inst.byId(L.id) || {}).d || ''), three()); }
        else if (HAS_BH) {
          const bc = document.createElement('div'); bc.className = 'kn'; const vals = bassVals(t);
          [['tone', 'Tono'], ['decay', 'Decay'], ['char', 'Carácter'], ['sub', 'Sub'], ['drive', 'Saturación'], ['comp', 'Compresión'], ['glide', 'Glide']].forEach(([id, name]) => {
            const i = BH.P[id], pr = BH.PARAMS[i], l = document.createElement('label'), pct = () => Math.round((vals[i] - pr.min) / (pr.max - pr.min) * 100) + ' %'; l.innerHTML = '<span>' + name + '<b>' + pct() + '</b></span>'; const r = document.createElement('input'); r.type = 'range'; r.min = pr.min; r.max = pr.max; r.step = 0.01; r.value = vals[i];
            r.oninput = () => { vals[i] = +r.value; l.querySelector('b').textContent = pct(); const e = ENG[t]; if (e && e.bass) e.bass.set(0, i, vals[i]); save(); }; l.appendChild(r); bc.appendChild(l);
          });
          sec.appendChild(bc);
        }
      } else if (kd === 'gtr') {
        const s = document.createElement('select'), li = instItems('g'); s.setAttribute('aria-label', 'Guitarra'); (li.length ? li : [['inst:' + L.id, 'Cargando la lista…']]).forEach(([v, n]) => s.appendChild(new Option(n, v))); s.value = 'inst:' + L.id; s.onchange = () => pick(s.value).catch(e => reportError('cambiar el sonido', e));
        sec.append(s, note(((DH.inst.byId(L.id) || {}).d || '') + '. El ampli, el fuzz y los ecos se eligen en Mezcla.'), three());
      } else if (kd === 'synth' || kd === 'keys') {
        const s = document.createElement('select'); s.setAttribute('aria-label', 'Sonido'); s.append(optg('Sinte de DarkHead', DH.SYNTH_PRESETS.map((p, i) => ['sy:' + i, p.name]))); if (window.DHS) s.append(optg('Nuevos: teclas y cuerdas', DHS.of('k').map(q => ['dhs:' + q.id, q.n])), optg('Nuevos: secuencias y leads', DHS.of('s').map(q => ['dhs:' + q.id, q.n]))); s.value = L ? sn.lib : 'sy:' + (sn.preset || 0); s.onchange = () => pick(s.value).catch(e => reportError('cambiar el sonido', e));
        sec.append(s); if (L && L.k === 'dhs') sec.append(note((dhsPre(S.tracks[t]) || {}).d || '')); sec.append(three());
      } else if (kd === 'pads') padEditor(sec, t, note);
      else sec.appendChild(note('Audio grabado o importado: se elige y se edita en «Loops».'));
      host.appendChild(sec);
    });
  }
  /* ---- editor de los pads de muestras ---- */
  const padSync = t => { const e = ENG[t]; if (e && e.kit) e.kit.set(S.tracks[t].snd.pads, AUDIO); };
  function padEditor(sec, t, note) {
    const sn = S.tracks[t].snd, P = sn.pads || (sn.pads = []), g = document.createElement('div'); g.className = 'bgrp c4 pdg'; const nb = Math.max(1, Math.ceil(P.length / 16)); padSel = Math.min(63, padSel); const bk = padSel >> 4;
    const tabs = document.createElement('div'); tabs.className = 'bgrp c4'; for (let b = 0; b < 4; b++) { const x = document.createElement('button'); x.textContent = 'Banco ' + 'ABCD'[b]; x.classList.toggle('on', b === bk); x.onclick = () => { padSel = b * 16 + padSel % 16; renderTrackSounds(); }; tabs.appendChild(x); } if (nb > 1 || padSel > 15 || P.length === 16) sec.appendChild(tabs);
    for (let r = 3; r >= 0; r--) for (let c = 0; c < 4; c++) { const i = bk * 16 + r * 4 + c, q = P[i], b = document.createElement('button'); b.textContent = q ? q.n || 'Pad ' + (i + 1) : '–'; b.classList.toggle('on', i === padSel); b.onclick = () => { padSel = i; if (q) ensureAudio().then(() => { padSync(t); ENG[t].kit.hit(36 + i, 0.85, actx.currentTime, 8); }).catch(() => {}); renderTrackSounds(); }; g.appendChild(b); } sec.appendChild(g);
    const q = P[padSel], A = q && AUDIO[q.a], row = document.createElement('div'); row.className = 'bgrp c3'; const mk = (n, f, on) => { const b = document.createElement('button'); b.textContent = n; if (on) b.classList.add('on'); b.onclick = f; row.appendChild(b); return b; }, re = () => { padSync(t); renderTrackSounds(); renderPads(); save(); };
    if (q && A) {
      const d = A.ch[0].length / A.sr, kn = document.createElement('div'); kn.className = 'kn'; const sg = u => v => (v > 0 ? '+' : '') + (+v).toFixed(1).replace('.', ',') + u, sc = v => (+v).toFixed(3).replace('.', ',') + ' s', lo = Math.max(0, q.s - 1), hi = Math.min(d, q.e + 1);
      knobs(kn, [{ k: 'v', n: 'Volumen', min: -24, max: 12, st: 0.5, f: sg(' dB'), z: 0 }, { k: 'p', n: 'Tono', min: -24, max: 24, st: 1, f: sg(' st'), z: 0 }, { k: 'pan', n: 'Panorama', min: -1, max: 1, st: 0.05, f: fPan, z: 0 }, { k: 'c', n: 'Se cortan entre sí', num: true, opts: [[0, 'No'], [1, 'Grupo 1'], [2, 'Grupo 2'], [3, 'Grupo 3']] }, { k: 's', n: 'Empieza', min: lo, max: hi, st: 0.001, f: sc }, { k: 'e', n: 'Acaba', min: lo, max: hi, st: 0.001, f: sc }], new Proxy(q, { get: (o, k) => o[k] || 0, set: (o, k, v) => { o[k] = v; if (o.e < o.s + 0.01) o.e = o.s + 0.01; return true; } }), () => { padSync(t); save(); }); sec.appendChild(kn);
      mk('Mientras lo toco', () => { q.g = q.g ? 0 : 1; re(); }, q.g); mk('Al revés', () => { q.r = q.r ? 0 : 1; re(); }, q.r); mk('Nombre', () => { const n = prompt('Nombre del pad:', q.n || ''); if (n != null) { q.n = n.slice(0, 20); re(); } }); mk('Vaciar', () => { P[padSel] = null; while (P.length && !P[P.length - 1]) P.pop(); re(); });
    } else sec.appendChild(note('Pad vacío. Carga un audio, o ve a «Loops» y usa «Trocear en pads».'));
    const lb = document.createElement('label'); lb.className = 'btn'; lb.textContent = q ? 'Cambiar audio…' : 'Cargar audio…'; const f = document.createElement('input'); f.type = 'file'; f.accept = 'audio/*,.wav,.mp3,.flac,.m4a,.ogg'; f.multiple = true; f.hidden = true; lb.appendChild(f); row.appendChild(lb);
    f.onchange = async () => { const fs = [...f.files]; let i = padSel; try { await ensureAudio(); for (const x of fs) { const b = await actx.decodeAudioData(await x.arrayBuffer()), ch = []; for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) ch.push(b.getChannelData(c).slice()); while (i < 64 && i !== padSel && P[i]) i++; if (i > 63) break; const id = 'a' + Date.now().toString(36) + i; AUDIO[id] = { sr: b.sampleRate, ch }; while (P.length < i) P.push(null); P[i] = { a: id, n: x.name.replace(/\.[^.]+$/, '').slice(0, 20), s: 0, e: b.duration, v: 0, p: 0, pan: 0, g: 0, c: 0, r: 0 }; i++; } re(); } catch (e) { reportError('cargar audio en un pad', e); } };
    sec.appendChild(row);
  }
  /* ---- trocear un loop en pads ---- */
  function chopDialog() {
    const lp = loopById(curLoop); if (!lp) return toast('Primero graba o importa un loop'); const A = AUDIO[lp.audio], L = TRS.filter(isPads), dest = L.length ? L[0] : loopTracks().length ? loopTracks()[0] : 3;
    dialog('<h2>Trocear «' + esc(lp.name) + '» en pads</h2><label class="f">Cortar<select id="chM"><option value="golpes">En los golpes</option><option value="4">En 4 partes iguales</option><option value="8" selected>En 8 partes iguales</option><option value="16">En 16 partes iguales</option></select></label>' +
      '<label class="f">En la pista<select id="chT">' + TRS.map(t => '<option value="' + t + '"' + (t === dest ? ' selected' : '') + '>' + (t + 1) + ' · ' + TRK(t).name + (isPads(t) ? '' : ' (pasa a Pads)') + '</option>').join('') + '</select></label>' +
      '<div class="bgrp c2"><button id="chC" class="on">Con el ritmo original</button><button id="chA" class="on">Añadir a los que hay</button></div><p class="note" id="chN" style="margin:0"></p><div class="bgrp c2"><button id="chNo">Cancelar</button><button id="chOk" class="on">Trocear</button></div>');
    let clip = true, add = true, cuts = []; const calc = () => { const m = $('chM').value; cuts = DH.inst.slices(A, lp.region[0], lp.region[1], m === 'golpes' ? m : +m, 16); $('chN').textContent = cuts.length + (cuts.length === 1 ? ' trozo' : ' trozos') + '. Cada trozo suena entero y sin estirar; el ritmo sigue el tempo de la canción.'; }; calc(); $('chM').onchange = calc;
    $('chC').onclick = () => { clip = !clip; $('chC').classList.toggle('on', clip); }; $('chA').onclick = () => { add = !add; $('chA').classList.toggle('on', add); }; $('chNo').onclick = closeDlg;
    $('chOk').onclick = async () => {
      const t = +$('chT').value; closeDlg(); if (!isPads(t)) { if ((await setInst(t, 'pads')) !== true) return; } const n = chop(lp, cuts, t, add, clip); if (!n) return toast('No caben más pads: hay 64'); if (mixer) { padSync(t); applyMix(); } sel = { s: sel.s, t }; padT = t; renderGrid(); renderPadTop(); renderPads(); renderMixer(); fillSounds(); save(); show('pads'); toast(n + ' pads en la pista ' + (t + 1) + (clip ? ', con su ritmo en «' + S.scenes[sel.s].name + '»' : ''));
    };
  }
  function chop(lp, cuts, t, add, clip) {
    const P = S.tracks[t].snd.pads || (S.tracks[t].snd.pads = []); if (!add) P.length = 0; const base = P.length ? Math.min(64, Math.ceil(P.length / 4) * 4) : 0, [a, b] = lp.region, notes = [], L = lp.bars * 4, grp = 1 + (base >> 4) % 3; let n = 0;
    cuts.forEach((c, i) => { const k = base + i; if (k > 63) return; while (P.length < k) P.push(null); const e = i + 1 < cuts.length ? cuts[i + 1] : b; P[k] = { a: lp.audio, n: lp.name.slice(0, 12) + ' ' + (i + 1), s: c, e, v: lp.gain || 0, p: lp.pitch || 0, pan: 0, g: 0, c: grp, r: 0 }; const tb = (c - a) / (b - a) * L; notes.push({ t: Math.round(tb * 96) / 96, d: Math.max(0.1, (e - c) / (b - a) * L), p: 36 + k, v: 0.8 }); n++; });
    if (clip && n) S.scenes[sel.s].clips[ck(t)] = { notes, bars: lp.bars }; return n;
  }
  function audInfo() { $('audInfo').textContent = actx ? actx.sampleRate + ' Hz · ' + Math.round(outLat() * 1000) + ' ms' + (brOn() ? ' (nativo)' : '') + ' · ' + CUT.n + (CUT.n === 1 ? ' corte' : ' cortes') : (LIGHT ? 'móvil: modo ligero' : ''); }
  $('aLat').onchange = async () => { AUD.lat = $('aLat').value; delete AUD.cfg; AUD.lvl = 0; AUD.easy = 0; FZ.auto = false; saveAud(); await resetAudio(); audInfo(); toast('Latencia cambiada'); };
  $('aTest').onclick = () => audTest().catch(e => reportError('prueba de audio', e));
  $('aMst').onchange = () => { AUD.mst = $('aMst').value; saveAud(); if (mixer) { mixer.liveSetting = AUD.mst; mixer.setMaster(S.master, true); } renderMasterK(); };
  $('aNat').onchange = () => { AUD.nat = $('aNat').value; saveAud(); if (!BRG.want) brOff(); toast(BRG.want ? 'Desde el próximo play, la canción sale por el sonido nativo' : 'La canción vuelve al audio web'); };
  $('aAwake').onchange = () => { AUD.awake = $('aAwake').value; saveAud(); awake().catch(() => {}); };
  $('aPrep').onchange = () => { AUD.prep = $('aPrep').value; saveAud(); if (!fzOn()) { FZ.map.clear(); FZ.bytes = 0; } fzTouched(); prepInfo(); };
  $('dSrc').onchange = () => { S.drums.src = $('dSrc').value; if (drums) { syncDrums(drums); if (S.drums.src === 'bd') prepPack(); } save(); };
  $('dQual').onchange = () => { S.drums.quality = $('dQual').value; if (drums) { syncDrums(drums); drums.cache.clear(); if (S.drums.src === 'bd') prepPack(); } save(); };
  $('dRoom').oninput = () => { S.drums.room = +$('dRoom').value; $('dRoomV').textContent = fPct(S.drums.room); if (drums) syncDrums(drums); save(); };
  function packInfo() {
    const z = packEntries.length, bd = packBd;
    $('packInfo').textContent = z ? 'zips FLAC: ' + z + ' · ' + (drums ? drums.cache.size : 0) + ' muestras listas' : bd ? 'incluida · ' + Object.keys(bd.maps).length + ' mapas · ' + DH.grooves.list.length + ' MIDIs' : (embErr ? 'sin sonidos incluidos: suena la sintética' : 'cargando…');
  }
  let embBd = null, embGrooves = null, embErr = '', packBd = null;
  async function loadEmbedded() {
    try { embBd = await DH.indexEmbedded(); step('sonidos incluidos: ' + Object.keys(embBd.maps).length + ' mapas'); } catch (e) { embErr = e.message || String(e); console.warn('[DarkHead] sonidos incluidos', e); }
    if (embBd) try { embGrooves = await DH.loadEmbeddedGrooves(embBd.url); } catch (e) { console.warn('[DarkHead] grooves incluidos', e); }
    if (!packEntries.length && embBd) useBd(embBd, embGrooves || []);
    packInfo();
  }
  function useBd(bd, grooves) { packBd = bd; DRB.clear(); if (drums) { drums.bd = bd; drums.cache.clear(); syncDrums(drums); } if (grooves) DH.grooves.list = grooves; fillSounds(); updGen(); }
  async function loadPackFromDb() {
    try { const ks = (await dbKeys('packs')) || []; packEntries = []; for (const k of ks) { const b = await dbGet('packs', k); if (b) packEntries.push([k, b]); } } catch (e) { console.warn('[DarkHead] paquetes', e); }
    if (packEntries.length) await indexPack();
  }
  async function indexPack() {
    const bar = $('packBar'); step('indexar paquete ' + packEntries.length);
    const bd = packBd = await DH.indexPack(packEntries, (k, n) => { bar.style.width = (k / n * 100) + '%'; });
    if (!Object.keys(bd.maps).length && embBd) { bd.maps = embBd.maps; bd.base = embBd.base; bd.oneshots = embBd.oneshots; }
    if (drums) { drums.bd = bd; drums.cache.clear(); syncDrums(drums); }
    DH.grooves.list = bd.midis.length ? [] : (embGrooves || []);
    for (const m of bd.midis) {
      try { const u8 = await DH.zip.read(bd.zips[m.zip].blob, m.entry), mid = DH.midi.parse(u8), info = DH.grooves.parseName(m.name); const end = mid.notes.reduce((a, n) => Math.max(a, n.t + n.d), 0);
        DH.grooves.list.push(Object.assign(info, { name: m.name.split('/').pop(), ts: mid.ts, kind: /fill/i.test(m.name) ? 'fill' : 'groove', notes: mid.notes.map(n => ({ t: n.t, d: n.d, p: n.p, v: n.v })), bars: Math.max(1, Math.ceil(end / 4 - 0.01)) })); } catch (e) { console.warn('[DarkHead] MIDI', m.name, e); }
    }
    bar.style.width = '100%'; setTimeout(() => bar.style.width = '0', 800); fillSounds(); updGen();
  }
  $('packIn').onchange = async () => {
    const fs = [...$('packIn').files]; $('packIn').value = ''; if (!fs.length) return;
    try { for (const f of fs) { await dbPut('packs', f.name, f); const i = packEntries.findIndex(e => e[0] === f.name); if (i >= 0) packEntries[i] = [f.name, f]; else packEntries.push([f.name, f]); }
      toast(fs.length + ' zip(s) guardados en este dispositivo'); await indexPack(); if (drums && drums.hasPack()) { S.drums.src = 'bd'; $('dSrc').value = 'bd'; syncDrums(drums); prepPack(); save(); } } catch (e) { reportError('cargar paquete', e); }
  };
  $('packDel').onclick = async () => { if (!packEntries.length) return toast('No hay zips cargados: se usan los sonidos incluidos'); if (!confirm('¿Borrar de este dispositivo los zips FLAC? (Siguen en tu repositorio; la app vuelve a los sonidos incluidos.)')) return; for (const [k] of packEntries) await dbDel('packs', k); packEntries = []; packBd = null; DH.grooves.list = []; if (drums) { drums.bd = null; drums.cache.clear(); } if (embBd) useBd(embBd, embGrooves || []); packInfo(); save(); };
  async function prepPack() { await ensureAudio(); if (!drums.hasPack()) return toast(embErr ? 'No se han podido abrir los sonidos incluidos' : 'Los sonidos aún se están cargando'); const bar = $('packBar'); await drums.prepare(null, (d, t) => { bar.style.width = (d / t * 100) + '%'; }); bar.style.width = '0'; packInfo(); toast('Batería lista (' + drums.cache.size + ' muestras)'); }
  $('packPrep').onclick = () => prepPack().catch(e => reportError('preparar sonidos', e));

  /* ============ exportar ============ */
  function arrangement(onlyScene, reps) {
    const out = []; let b = 0;
    const list = onlyScene != null ? [onlyScene] : S.scenes.map((_, s) => s).filter(s => TRS.some(t => clipOf(s, t)));
    for (const s of list) { const len = sceneBeats(s), r = reps != null ? reps : onlyScene != null ? 2 : (S.scenes[s].reps || 1); out.push({ s, start: b, len: len * r }); b += len * r; }
    return { parts: out, beats: b };
  }
  function notesOver(t, A) {
    const out = [];
    for (const p of A.parts) { const c = clipOf(p.s, t); if (!c || c.loop) continue; const L = clipBeats(c); for (let k = 0; k * L < p.len; k++) for (const n of c.notes || []) { const tb = k * L + n.t; if (tb < p.len && n.t < L && (p.all || (condOn(n, k) && lapOn(c, p.s, tb)))) { const o = { t: Math.max(0, p.start + tb + offOf(t, n, tb)), d: Math.min(n.d, p.len - tb), p: n.p, v: n.v }; if (muteOf(n)) o.tb = n.tb; out.push(o); } } }
    return out;
  }
  function midiBlob(A) {
    let ch = 0; const tr = TRS.filter(t => !isLoopT(t)).map(t => ({ name: isDr(t) ? 'Batería (mapa Bedroom Drummer)' : TRK(t).name, ch: isDr(t) ? 9 : ch++, notes: notesOver(t, A) })).filter(x => x.notes.length);
    return new Blob([DH.midi.write(tr, tempoMap(A).L[0].bpm, null, tempoMap(A).L)], { type: 'audio/midi' });
  }
  // render sin conexión. opts: {only: pista, noMaster, noVol (fader a 0 dB), exact (sin cola), noNorm}
  async function render(A, only, opts) {
    opts = opts || {}; if (typeof only === 'object' && only) { opts = only; only = opts.only; }
    await ensureAudio(); if (S.drums.src === 'bd' && drums) await drums.prepare([...new Set(notesOver(0, A).map(n => n.p))]);
    const TM = tempoMap(A, opts.bpm || (opts.notes ? S.bpm : 0)), sr = opts.sr || 44100, secs = TM.tm(A.beats) + (opts.exact ? 0 : 3), oc = new OfflineAudioContext(2, Math.ceil(secs * sr), sr);
    const mx = new DH.Mixer(oc, TRS.map(t => only != null && only !== t ? null : kindOf(t)), { light: false }); await mx.initMaster(only != null || opts.noMaster ? 'off' : 'full');
    const eng = [], used = t => opts.notes && t === only ? opts.notes : notesOver(t, A); let sinte = false;
    for (const t of TRS) { const L = libOf(S.tracks[t]); if (L && (only == null || only === t) && used(t).length) { if (L.k === 'inst') await DH.inst.load(L.id, used(t).map(n => n.p)); else { await DHS.ready(); sinte = true; } } }
    TRS.forEach(t => { if (only != null && only !== t) return; const k = kindOf(t), st = mx.strips[t], e = { kind: k };
      if (k === 'drums') { e.drums = new DH.Drums(oc, st.in, opts.noSends ? null : opts.noDly ? { rev: st.pieceSends.rev, dly: oc.createGain() } : st.pieceSends); e.drums.bd = drums.bd; e.drums.cache = drums.cache; syncDrums(e.drums); e.drums.decode = async () => null; e.drums.maxVoices = 64; }
      else if (libOf(S.tracks[t])) { const L = libOf(S.tracks[t]); if (L.k === 'inst') { e.smp = new DH.Sampler(oc, libGain(oc, L, st.in)); e.smp.set(L.id, S.tracks[t].snd, isMonoT(t)); } }
      else if (k === 'pads') { e.kit = new DH.PadKit(oc, st.in); e.kit.set(S.tracks[t].snd.pads, AUDIO); }
      else if (k === 'synth' || k === 'keys') { const sn = S.tracks[t].snd; e.synth = new DH.Synth(oc, st.in); e.synth.maxVoices = 32; e.synth.setPreset(sn.preset || 0); Object.assign(e.synth, { cut: sn.cut || 1, atk: sn.atk || 1, rel: sn.rel || 1 }); }
      eng[t] = e; });
    const st = JSON.parse(JSON.stringify(S)); if (only != null) { st.tracks.forEach((x, i) => { x.mute = i !== only; x.solo = false; }); if (st.voz) { st.voz.solo = false; st.voz.mute = only !== 'voz'; } } if (opts.pre && only != null) st.tracks[only].vol = -18; if (opts.noVol && only != null) (only === 'voz' ? st.voz : st.tracks[only]).vol = 0; if (only === 'voz') { if (opts.raw) { st.voz.fx = fx0(); st.voz.pan = 0; } if (opts.noSends) st.voz.fx.dly = st.voz.fx.rev = 0; }
    if (opts.noDly && only != null && only !== 'voz') { st.tracks[only].fx.dly = 0; st.tracks[only].pan = 0; if (st.drums) st.drums.piece.forEach(p => { p.dly = 0; }); }
    if (opts.noSends && only != null && only !== 'voz') { st.tracks[only].fx.dly = 0; st.tracks[only].fx.rev = 0; st.tracks[only].pan = 0; }
    if (opts.notes && only != null && only !== 'voz' && st.tracks[only].fx.rack) st.tracks[only].fx.rack = st.tracks[only].fx.rack.filter(e => e.t !== 'gate' && !(e.t === 'trem' && e.p.s > 0));   // notas sueltas: sin lo que va a tempo
    if (opts.cut && opts.cut.length && only != null && only !== 'voz') st.tracks[only].fx = DH.move.fxCut(st.tracks[only].fx, opts.cut);   // los que van vivos en el Move
    if (opts.raw && only != null && only !== 'voz') st.tracks[only].fx = fx0();   // sin efectos: muestras crudas para Live
    if (opts.notes && only != null && only !== 'voz' && st.tracks[only].fx.mvs) st.tracks[only].fx.mvs = st.tracks[only].fx.mvs.map(e => e && MVF.TEMPO(e) ? null : e);
    const notesOf = t => opts.notes && t === only ? opts.notes : notesOver(t, A);
    mx.clock(TM.L[0].bpm, 0); mx.apply(st, TM.L[0].bpm); mx.setMaster(st.master, true); if (opts.pad) mx.fader.gain.value *= Math.pow(10, -opts.pad / 20);   // más bajo, para que el recorte de seguridad de la salida no toque nada
    // cosas que se hacen con la mezcla en marcha. Las notas se van poniendo cada 4 s: con todas desde el principio, una canción larga tardaba cada vez más (el doble de compases, el triple de tiempo)
    const STOPS = new Map(), when = (t, f) => { const k = Math.ceil(t * sr / 128); if (!STOPS.has(k)) STOPS.set(k, []); STOPS.get(k).push(f); }, HOP = 4, LAZY = !!oc.suspend && secs > 14, inTime = (t0, f) => { if (!LAZY || t0 < HOP + 0.4) f(); else when(Math.floor((t0 - 0.4) / HOP) * HOP, f); };
    if (oc.suspend) for (const g of TM.L.slice(1)) if (g.t < secs) when(g.t, () => { mx.clock(g.bpm, g.t - g.b * 60 / g.bpm); mx.apply(st, g.bpm); });
    const tm = TM.tm;
    if (!opts.raw && !opts.notes && isDr(0) && S.tracks.some((x, i) => i && x.fx && x.fx.duck > 0)) for (const n of notesOver(0, A)) { const pi = DH.pieceOfNote(n.p); if (pi >= 0 && !S.drums.piece[pi].mute && !S.tracks[0].mute) mx.duck(st, n.p, tm(n.t)); }
    if (DH.mov && !opts.notes && !opts.pre && !opts.noVol && !opts.noSends && !opts.noMov) for (const t of TRS) { if (only != null && only !== t) continue; let M = null; for (const p of A.parts) { const c = clipOf(p.s, t), m = mvOf(c); if (!m && !M) continue; M = M || mx.strips[t].movOn(); for (const { id } of DH.mov.K) { const P = m && m[id]; if (P && P.length) { M.on[id] = 0; M.plan(id, P, m.n || clipBeats(c), p.start, p.start, p.start + p.len, tm); } else if (M.on[id]) { M.on[id] = 0; M.rest(id, tm(p.start)); } } } }
    if (eng[0] && eng[0].drums && !opts.raw) for (const p of A.parts) if (!p.all && S.scenes[p.s] && S.scenes[p.s].sw) eng[0].drums.swell(tm(p.start + p.len), tm(p.start + p.len) - tm(p.start + p.len - SWL), 0.7);
    for (const t of TRS) {
      if (only != null && only !== t) continue; const k = kindOf(t);
      const LB = libOf(S.tracks[t]);
      if (LB && LB.k === 'dhs') { const bn = notesOf(t); if (!bn.length) continue; const ev = []; bn.forEach((n, i) => { ev.push({ t: tm(n.t), on: 1, n: n.p, v: n.v, i: 100 + (i % 400) }, { t: tm(n.t) + n.d * TM.at(n.t) * 0.97, n: n.p, i: 100 + (i % 400) }); }); const x = DHS.render({ sr, frames: Math.ceil(secs * sr), v: DHS.vals(LB.id, S.tracks[t].snd), events: ev }), b = oc.createBuffer(2, x[0].length, sr); b.copyToChannel(x[0], 0); b.copyToChannel(x[1], 1); const s = oc.createBufferSource(); s.buffer = b; s.connect(libGain(oc, LB, mx.strips[t].in)); s.start(0); }
      else if (LB || k === 'pads' || k === 'synth' || k === 'keys' || k === 'drums') for (const n of notesOf(t)) { const t1 = tm(n.t); inTime(t1, () => fire(t, n, t1, n.d * TM.at(n.t), eng)); }
      else if (k === 'bass') {
        const bn = notesOf(t); if (!bn.length) continue;
        if (HAS_BH && BH.isReady()) { const ev = [], mb = bassMutes(bassVals(t)); bn.forEach((n, i) => { ev.push({ t: tm(n.t), on: true, b: mb ? muteOf(n) : 0, note: n.p, vel: n.v, idx: 100 + (i % 400) }, { t: tm(n.t) + n.d * TM.at(n.t) * 0.97, on: false, note: n.p, idx: 100 + (i % 400) }); });
          const x = BH.render({ sr, frames: Math.ceil(secs * sr), bpm: TM.L[0].bpm, banks: mb ? { 0: bassVals(t), 1: mb[0], 2: mb[1] } : { 0: bassVals(t) }, events: ev }); const b = oc.createBuffer(1, x.length, sr); b.copyToChannel(x, 0); const s = oc.createBufferSource(); s.buffer = b; s.connect(mx.strips[t].in); s.start(0); }
        else { const fb = new DH.Synth(oc, mx.strips[t].in); fb.setPreset(synthIdx('Lead Odyssey')); bn.forEach(n => fb.noteOn(n.p, n.v, tm(n.t), n.d * TM.at(n.t))); }
      } else if (k === 'loop') {
        for (const p of A.parts) { const c = clipOf(p.s, t), lp = c && loopById(c.loop); if (!lp) continue; const L = clipBeats(c), b = loopBuffer(oc, lp, 60 / TM.at(p.start)); if (!b) continue; for (let r = 0; r * L < p.len; r++) { if (!p.all && !lapOn(c, p.s, r * L)) continue; const s = oc.createBufferSource(); s.buffer = b; s.connect(mx.strips[t].in); s.start(tm(p.start + r * L), 0, Math.min(L, p.len - r * L) * TM.at(p.start)); } }
      }
    }
    if (hasVoz() && (only === 'voz' || (only == null && !vozSt().mute))) {   // la voz, por tramos seguidos
      await vozPrep(A.parts.map(p => p.s), opts.bpm).catch(() => null);
      for (const p of A.parts) { const vb = vozBuf(p.s, opts.bpm), D = 4 * TM.at(p.start), n = Math.round(p.len / 4); if (!vb) continue; for (let k = 0; k < n;) { const b0 = vozBar(p.s, k); let m = 1; if (b0 < 0) { k++; continue; } while (k + m < n && vozBar(p.s, k + m) === b0 + m) m++; const s = oc.createBufferSource(), g = oc.createGain(), t1 = tm(p.start + k * 4), t2 = t1 + m * D; s.buffer = vb; s.connect(g); g.connect(mx.vozIn()); g.gain.setValueAtTime(0, t1); g.gain.linearRampToValueAtTime(1, t1 + 0.008); g.gain.setValueAtTime(1, t2 - 0.008); g.gain.linearRampToValueAtTime(0, t2); s.start(t1, b0 * D, m * D); k += m; } }
    }
    for (const [k, L3] of STOPS) if (k * 128 < secs * sr - 256) oc.suspend(k * 128 / sr).then(() => { for (const f of L3) try { f(); } catch (e) { console.warn('[DarkHead] mezcla', e); } oc.resume(); }).catch(() => {});
    const pt = opts.prog ? setInterval(() => opts.prog(Math.min(1, oc.currentTime / secs)), 150) : 0; let out; try { out = await oc.startRendering(); } finally { clearInterval(pt); }
    const L = out.getChannelData(0), R2 = out.getChannelData(1); if (opts.pre) for (let i = 0; i < L.length; i++) { L[i] *= 7.943282; R2[i] *= 7.943282; }
    let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R2[i]));
    if (pk > 0.891 && !opts.noNorm) { const k = 0.891 / pk; for (let i = 0; i < L.length; i++) { L[i] *= k; R2[i] *= k; } step('exportar: bajado ' + (20 * Math.log10(k)).toFixed(1) + ' dB para no recortar'); }
    return [L, R2];
  }
  // volumen integrado (BS.1770, con puertas) de un estéreo
  function lufs(ch, sr) {
    const bq = (x, c) => { let a = 0, b = 0, p = 0, q = 0; const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const v = x[i], o = c[0] * v + c[1] * a + c[2] * b - c[3] * p - c[4] * q; b = a; a = v; q = p; p = o; y[i] = o; } return y; };
    const sh = (f, G, Q) => { const K = Math.tan(Math.PI * f / sr), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a = 1 + K / Q + K * K; return [(Vh + Vb * K / Q + K * K) / a, 2 * (K * K - Vh) / a, (Vh - Vb * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; }, hp = (f, Q) => { const K = Math.tan(Math.PI * f / sr), a = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; };
    const W = Math.round(sr * 0.4), H = Math.round(sr * 0.1), n = Math.floor((ch[0].length - W) / H) + 1, z = new Float64Array(Math.max(0, n));
    for (const x of ch) { const y = bq(bq(x, sh(1681.974450955533, 3.999843853973347, 0.7071752369554196)), hp(38.13547087602444, 0.5003270373238773)); const cs = new Float64Array(y.length + 1); for (let i = 0; i < y.length; i++) cs[i + 1] = cs[i] + y[i] * y[i]; for (let k = 0; k < n; k++) z[k] += (cs[k * H + W] - cs[k * H]) / W; }
    const L = e => -0.691 + 10 * Math.log10(e + 1e-15), m = a => a.reduce((p, q) => p + q, 0) / (a.length || 1), g1 = [...z].filter(e => L(e) > -70); if (!g1.length) return -70; const r = L(m(g1)) - 10, g2 = g1.filter(e => L(e) > r); return L(m(g2.length ? g2 : g1));
  }
  // la mezcla con el volumen pedido: se mide y se repite moviendo el «empuje» del máster (el techo no se toca)
  async function renderMix(A, prog) {
    const tg = +S.master.target || 0, p0 = S.master.push || 0; if (!tg) return render(A, null, { prog });
    try { let x = await render(A, null, { prog: f => prog(f / 3, 'midiendo') }), l = lufs(x, 44100); for (let k = 0; k < 2 && Math.abs(l - tg) > 0.4; k++) { S.master.push = Math.max(-18, Math.min(18, (S.master.push || 0) + (tg - l))); x = await render(A, null, { prog: f => prog((k + 1 + f) / 3, 'ajustando') }); l = lufs(x, 44100); } step('exportar: ' + l.toFixed(1) + ' LUFS'); toast('Queda en ' + l.toFixed(1).replace('.', ',') + ' LUFS'); return x; }
    finally { S.master.push = p0; }
  }
  // un archivo propio (.ablbundle, .koala) con tipo «zip» lo guarda Android como .zip: se manda sin tipo
  function dl(blob, name) { if (blob.type === 'application/zip' && !/\.zip$/i.test(name)) blob = new Blob([blob], { type: 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const fname = () => (S.name || 'DarkHead').replace(/[^\wáéíóúñÁÉÍÓÚÑ .-]+/g, '').trim().replace(/\s+/g, '_') || 'DarkHead';
  // trabajo largo: aviso con barra que se queda hasta terminar. fn recibe prog(fracción, texto)
  let working = false;
  async function busy(msg, fn) {
    if (working) return toast('Ya se está exportando algo: espera a que termine'); working = true; const w = $('work'); $('workT').textContent = msg; $('workB').style.width = '0'; $('workN').textContent = ''; w.hidden = false;
    const t0 = performance.now(), prog = (f, t) => { f = Math.max(0, Math.min(1, f)); $('workB').style.width = (f * 100).toFixed(1) + '%'; const s = (performance.now() - t0) / 1000, left = f > 0.05 ? s / f - s : 0; $('workN').textContent = (t ? t + ' · ' : '') + Math.round(f * 100) + ' %' + (left > 4 ? ' · quedan unos ' + (left > 90 ? Math.round(left / 60) + ' min' : Math.ceil(left) + ' s') : ''); };
    await new Promise(r => setTimeout(r, 30));
    try { await fn(prog); } catch (e) { reportError(msg, e); } finally { w.hidden = true; working = false; }
  }
  $('eMidiSong').onclick = () => { const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); dl(midiBlob(A), fname() + '.mid'); };
  $('eMidiScene').onclick = () => dl(midiBlob(arrangement(sel.s)), fname() + '_' + S.scenes[sel.s].name.replace(/\s+/g, '_') + '.mid');
  $('eWavSong').onclick = () => busy('Creando el WAV de la canción…', async prog => { const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); dl(DH.wav(await renderMix(A, prog), 44100), fname() + '.wav'); if (!+S.master.target) toast('WAV listo'); });
  $('eWavScene').onclick = () => busy('Creando el WAV de la escena…', async prog => { dl(DH.wav(await renderMix(arrangement(sel.s), prog), 44100), fname() + '_' + S.scenes[sel.s].name.replace(/\s+/g, '_') + '.wav'); toast('WAV listo'); });
  $('eStems').onclick = () => busy('Creando las pistas sueltas…', async prog => {
    const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); const files = [];
    const use = TRS.filter(t => A.parts.some(p => clipOf(p.s, t)));
    for (const [i, t] of use.entries()) { const w = DH.wav(await render(A, t, { prog: f => prog((i + f) / use.length, TRK(t).name) }), 44100); files.push({ name: fname() + '/' + (t + 1) + '_' + TRK(t).name.replace(/\s+/g, '_') + '.wav', data: new Uint8Array(await w.arrayBuffer()) }); }
    if (hasVoz()) files.push({ name: fname() + '/5_Voz.wav', data: new Uint8Array(await DH.wav(await render(A, 'voz', { prog: f => prog(f, 'Voz') }), 44100).arrayBuffer()) });
    files.push({ name: fname() + '/' + fname() + '.mid', data: new Uint8Array(await midiBlob(A).arrayBuffer()) });
    files.push({ name: fname() + '/LEEME.txt', data: new TextEncoder().encode('DarkHead ' + VERSION + ' · ' + S.bpm + ' BPM · ' + DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name + '\n\nPistas: ' + TRS.map(t => (t + 1) + ' ' + TRK(t).name).join(', ') + '\nArrastra los WAV a Ableton Live (empiezan todos en el compás 1, con ' + S.bpm + ' BPM).\nLas pistas sueltas llevan los efectos de cada instrumento y los envíos, pero no el máster (' + S.master.preset + '), para masterizar en Live.\nEl MIDI lleva la batería con el mapa de notas de Bedroom Drummer: en una pista MIDI con el plugin Bedroom Drummer suena igual (canal 10).\nEscenas: ' + A.parts.map(p => S.scenes[p.s].name + ' ×' + Math.round(p.len / sceneBeats(p.s))).join(', ') + '\n') });
    dl(DH.zip.make(files), fname() + '_pistas.zip'); toast('Pistas listas');
  });
  // ---- Ableton Move: set .ablbundle con las 4 pistas y una escena del Move por escena de DarkHead ----
  //  · batería: Drum Rack con las muestras de Bedroom Drummer de las piezas que se usan (máx. 16) y los clips con sus notas (editables en el Move)
  //  · bajo, sinte y teclas: banco afinado como el de TonoPad (una celda por nota, con los efectos de la pista sin envíos; los pads libres siguen la escala) y clips con sus notas
  //  · loop: el audio de cada escena (con sus efectos, sin el máster) en una celda; el clip la dispara al empezar
  // Set de Ableton Move. Cada pista es un Drum Rack de 16 celdas:
  //  · en las muestras va grabado lo que da carácter: ecualización, compresión, saturación, chorus y todo el rack de efectos (y la reverb con puerta de la batería, que el Move no tiene)
  //  · el delay y la reverb van como efectos del Move, para tocarlos: la reverb, con el envío de cada pad; el delay, en toda la pista
  //  · los volúmenes se miden: las muestras van al máximo y cada pista conserva el nivel que tiene en la app
  // o: {name, mode}. mode 'inst': bajo, sinte, teclas y guitarra como instrumento de una muestra, con sus notas de verdad (se puede cambiar de instrumento y sigue la melodía);
  // 'pads': una muestra por nota en un Drum Rack (más fiel, pero el clip toca pads, no notas)
  // las partes de la canción como las necesita el reparto en los 8 huecos por pista del Move
  function moveParts() {
    return S.scenes.map((sc, s) => ({ s, name: sc.name, sec: secOf(sc), beats: sceneBeats(s) * (sc.reps || 1), reps: sc.reps || 1, clips: TRS.map(t => { const c = flat(clipOf(s, t)); if (!c) return null; if (c.loop) return { loop: c.loop }; const L = clipBeats(c), dr = isDr(t), ev = (c.notes || []).filter(n => n.t < L && !(dr && (S.drums.piece[DH.pieceOfNote(DH.ALIAS[n.p] || n.p)] || { mute: 1 }).mute)).map(n => [n.t, dr ? DH.ALIAS[n.p] || n.p : n.p, dr || isPads(t) ? null : n.d]); return ev.length ? { len: L, ev } : null; }) })).filter(p => p.clips.some(Boolean));
  }
  // guía para tocarla: qué lleva cada columna y en qué orden suena la canción
  function moveGuide(PT, L) {
    const B = n => '<b>' + n + '</b>', sh = t => TRK(t).short, run = []; let h = '';
    if (L.mode === 'parts') { PT.forEach((p, i) => { const c = L.col[i]; if (c < 0) return; const q = run[run.length - 1], v = p.beats / sceneBeats(PT[L.cols[c].rep].s); if (q && q.c === c) q.n += v; else run.push({ c, n: v }); });
      h = '<p class="note" style="margin:0"><b>Columnas</b> (desliza el dedo por una y entra la parte entera): ' + L.cols.map((g, k) => g ? B(k + 1) + ' ' + esc(L.names[0][k]) : '').filter(Boolean).join(' · ') + '<br><b>Para tocarla como está</b>: ' + run.map(r => B(r.c + 1) + (Math.round(r.n * 2) / 2 > 1 ? ' ×' + String(Math.round(r.n * 2) / 2).replace('.', ',') : '')).join(' → ') + '</p>';
    } else h = '<p class="note" style="margin:0"><b>Clip de cada pista en cada parte</b> (— = parada):</p><table class="mvg"><tr><td></td>' + TRS.map(t => '<th>' + esc(sh(t)) + '</th>').join('') + '</tr>' + PT.map((p, i) => '<tr><td>' + esc(p.name) + (p.reps > 1 ? ' ×' + p.reps : '') + '</td>' + TRS.map(t => '<td>' + (L.slot[t][i] >= 0 ? L.slot[t][i] + 1 : '—') + '</td>').join('') + '</tr>').join('') + '</table>';
    const M = L.merged.slice().sort((a, b) => b.d - a.d), W = new Map(); M.forEach(m => { const k = m.from + '>' + m.to; if (!W.has(k)) W.set(k, { m, t: new Set() }); m.tracks.forEach(t => W.get(k).t.add(t)); });
    const big = [...W.values()].filter(x => x.m.d > 0.15), few = W.size - big.length;
    if (W.size) h += '<p class="note" style="margin:0"><b>Comparten clips (suena el de la que más dura)</b>: ' + big.slice(0, 7).map(({ m, t }) => esc(PT[m.from].name) + ' → ' + esc(PT[m.to].name) + ' (cambia ' + [...t].map(x => esc(sh(x).toLowerCase())).join(', ') + ')').join('; ') + (big.length > 7 ? ' y ' + (big.length - 7) + ' más' : '') + (big.length && few ? '. ' : '') + (few ? (few === 1 ? 'Una casi igual' : few + ' casi iguales') : '') + '.</p>';
    if (L.out && L.out.length) h += '<p class="note" style="margin:0"><b>No van</b>: ' + L.out.map(i => esc(PT[i].name)).join(', ') + '.</p>'; return h;
  }
  function moveDialog() {
    const PT = moveParts(); if (!PT.length) return toast('No hay nada que exportar'); const nm = S.name && S.name !== 'Sin título' ? S.name : 'DarkHead'; let cols = null;
    dialog('<h2>Set de Ableton Move</h2><label class="f">Nombre<input type="text" id="mvN" value="' + esc(nm) + '"></label><label class="f">Bajo, sinte, teclas y guitarra<select id="mvM"><option value="inst">Como instrumento: puedes cambiarlo y sigue las notas</option><option value="pads">Una muestra por nota: más fiel a la app</option><option value="drift">Sintes del Move (Drift): con sus mandos, para retocarlos allí</option></select></label>' +
      (TRS.some(t => isLoopT(t)) ? '<label class="f">Loops grabados<select id="mvL"><option value="audio">Pistas de audio: siguen el tempo del set</option><option value="pads">Muestras en pads: para un Move sin actualizar a la 2.0</option></select></label>' : '') + '<label class="f">Batería<select id="mvP"><option value="">Como suena en la app</option><option value="1">Con más pegada: el Punch del Move en bombo, caja y toms</option></select></label><label class="f">Clips (8 por pista)<select id="mvB"><option value="parts">Por partes: una columna es una parte entera</option><option value="clips">Clip a clip: ninguno repetido en su pista</option></select></label><div id="mvG"></div><details id="mvD"><summary>Elegir qué va en cada columna</summary><div id="mvC" class="mvc"></div></details>' +
      '<div class="row"><label class="f sm">Tono<select id="mvR">' + DH.NOTA.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') + '</select></label><label class="f">Escala<select id="mvS">' + DH.SCALES.map((x, i) => '<option value="' + i + '">' + x.name + '</option>').join('') + '</select></label></div><p class="note" id="mvI" style="margin:0"></p><div class="bgrp c2"><button id="mvNo">Cancelar</button><button id="mvGo" class="on">Crear el set</button></div>');
    try { $('mvM').value = localStorage.getItem('dh_move') || 'inst'; $('mvB').value = localStorage.getItem('dh_move_by') || 'parts'; } catch (e) {} if ($('mvB').selectedIndex < 0) $('mvB').value = 'parts'; const K = moveKey(), say = () => { $('mvI').textContent = 'El set lleva puestos este tono y esta escala: los instrumentos que añadas o cambies en el Move salen en ella.' + (+$('mvS').value === 7 ? ' El Move no tiene esta escala: va la más parecida, Mixolidio.' : '') + (K.auto && (+$('mvR').value !== K.root || +$('mvS').value !== K.scale) ? ' Ojo: las notas de la canción encajan mejor en ' + keyName(K.root, K.scale) + '.' : ''); };
    $('mvR').value = S.root; $('mvS').value = S.scale; $('mvR').onchange = $('mvS').onchange = say; say();
    const lay = () => { const by = $('mvB').value, L = DH.move.layout(PT, by, by === 'parts' ? cols : null); $('mvG').innerHTML = moveGuide(PT, L); $('mvD').hidden = by !== 'parts'; if (by !== 'parts') return; const h = $('mvC'); h.replaceChildren(); PT.forEach((p, i) => { const w = document.createElement('label'), e = document.createElement('select'); w.append(p.name + (p.reps > 1 ? ' ×' + p.reps : ''), e); for (let k = 0; k < 8; k++) e.append(new Option('Columna ' + (k + 1), k)); e.append(new Option('No va', -1)); e.value = L.col[i]; e.onchange = () => { cols = L.col.slice(); cols[i] = +e.value; lay(); }; h.append(w); }); const r = document.createElement('button'); r.textContent = 'Reparto automático'; r.hidden = !cols; r.onclick = () => { cols = null; lay(); }; h.append(r); }; $('mvB').onchange = lay; lay();
    $('mvNo').onclick = closeDlg; $('mvGo').onclick = () => { const o = { name: $('mvN').value, mode: $('mvM').value, loops: $('mvL') ? $('mvL').value : 'audio', punch: $('mvP').value === '1', by: $('mvB').value, cols: $('mvB').value === 'parts' ? cols : null, root: +$('mvR').value, scale: +$('mvS').value }; try { localStorage.setItem('dh_move', o.mode); localStorage.setItem('dh_move_by', o.by); } catch (e) {} closeDlg(); exportMove(o); };
  }
  // la tonalidad de la canción; si las notas no cuadran con la elegida en «Generar», la que mejor les va
  function moveKey() {
    const h = new Float64Array(12); S.scenes.forEach((sc, s) => TRS.forEach(t => { const c = clipOf(s, t); if (melodic(t) && c && c.notes) for (const n of c.notes) h[((n.p % 12) + 12) % 12] += Math.min(4, n.d) * (sc.reps || 1); })); const T0 = h.reduce((a, b) => a + b, 0); if (!T0) return { root: S.root, scale: S.scale };
    const fit = (r, k) => DH.SCALES[k].st.reduce((a, i) => a + h[(r + i) % 12], 0) / T0; if (fit(S.root, S.scale) > 0.9) return { root: S.root, scale: S.scale };
    let b = null; for (let r = 0; r < 12; r++) for (const k of [0, 1, 2, 3, 5, 6]) { const q = fit(r, k) + 0.25 * h[r] / T0 + 0.08 * h[(r + 7) % 12] / T0 - k * 0.002; if (!b || q > b.q) b = { q, root: r, scale: k }; } return fit(b.root, b.scale) > fit(S.root, S.scale) + 0.04 ? { root: b.root, scale: b.scale, auto: 1 } : { root: S.root, scale: S.scale };
  }
  const mvLine = (P, au, dr) => 'En el Move: ' + (au ? 'pista de audio, ' : dr ? 'Drift, ' : '') + (P.pick.length ? P.pick.map(x => x.k === 'mv' ? esc(DH.RK.DEFS[x.it.t].n) : esc(x.n.toLowerCase())).join(' y ') : 'sin efectos') + '.' + (P.baked.length ? (dr ? ' No va con Drift: ' : ' En la muestra: ') + P.baked.map(x => x.toLowerCase()).join(', ') + '.' : '') + (P.lost.length ? ' <b>No va: ' + P.lost.map(x => x.toLowerCase()).join(' y ') + '</b> (no caben más de dos).' : '');
  let moveInfo = null;   // resultado del comprobador en la última exportación
  // el sinte de la pista t hecho con el Drift del Move: {p, fit, raw(notas, segundos) → muestras del sinte de la app sin efectos}, o null si no se parece bastante (FM, órgano, muestras, BassHead)
  function driftOf(t) {
    const MS = DH.moveSint, tr = S.tracks[t], sn = tr.snd || {}, k = kindOf(t), L = libOf(tr); if (!MS || !['bass', 'synth', 'keys'].includes(k)) return null;
    if (L) {
      if (L.k !== 'dhs' || !MS.FIT[L.id]) return null; const v = DHS.vals(L.id, sn), p = MS.fromDhs(v, DHS.PN); if (!p) return null; const dry = v.slice(); dry[DHS.P.chorus] = 0;
      return { p, fit: MS.FIT[L.id], raw: async (notes, secs) => { await DHS.ready(); const ev = []; notes.forEach((n, i) => ev.push({ t: n.t, on: 1, n: n.p, v: n.v, i }, { t: n.t + n.d, n: n.p, i })); return DHS.render({ sr: 44100, frames: Math.ceil(secs * 44100), v: dry, events: ev })[0]; } };
    }
    if (k === 'bass') {   // BassHead: Moog y Reese sin wah
      if (!HAS_BH) return null; const v = bassVals(t).slice(), p = MS.fromBH(v), fit = MS.FIT[Math.round(v[0]) ? 'bh:reese' : 'bh:moog']; if (!p || !fit) return null; p.cut *= sn.cut || 1; p.aa *= sn.atk || 1; p.ar *= sn.rel || 1;
      return { p, fit, raw: async (notes, secs) => { await BH.ready(); const ev = []; notes.forEach((n, i) => ev.push({ t: n.t, on: true, b: 0, note: n.p, vel: n.v, idx: 100 + (i % 400) }, { t: n.t + n.d * 0.97, on: false, note: n.p, idx: 100 + (i % 400) })); ev.sort((a, b) => a.t - b.t || a.on - b.on); return BH.render({ sr: 44100, frames: Math.ceil(secs * 44100), bpm: S.bpm, banks: { 0: v }, events: ev }); } };
    }
    const i = sn.preset || 0, P = DH.SYNTH_PRESETS[i], fit = P && MS.FIT[P.name], p = fit && MS.fromCore(P); if (!p) return null; p.cut *= sn.cut || 1; p.aa *= sn.atk || 1; p.ar *= sn.rel || 1;
    return { p, fit, raw: async (notes, secs) => { const oc = new OfflineAudioContext(1, Math.ceil(secs * 44100), 44100), y = new DH.Synth(oc, oc.destination); y.maxVoices = 32; y.setPreset(i); Object.assign(y, { cut: sn.cut || 1, atk: sn.atk || 1, rel: sn.rel || 1 }); notes.slice().sort((a, b) => a.t - b.t).forEach(n => y.noteOn(n.p, n.v, n.t, n.d)); return (await oc.startRendering()).getChannelData(0); } };
  }
  async function exportMove(o) {
    o = o || {}; const MV = DH.move, INST1 = o.mode !== 'pads', PT = moveParts(); if (!PT.length) return toast('No hay nada que exportar');
    let OUT = null; const LAY = MV.layout(PT, o.by === 'clips' ? 'clips' : 'parts', o.cols), SRC = LAY.src.map(a => a.map(i => i == null ? null : PT[i].s)), use = PT.filter((_, i) => LAY.src.some(a => a.includes(i))).map(p => p.s), slotOf = (t, s) => LAY.slot[t][PT.findIndex(p => p.s === s)]; if (!use.length) return toast('No has dejado ninguna parte en el set');
    const name = (o.name || 'DarkHead').trim().replace(/[\\/:*?"<>|]+/g, '-') || 'DarkHead', KEY = { root: o.root ?? S.root, scale: o.scale ?? S.scale };
    await busy(o.label ? 'Set ' + o.label + '…' : 'Exportando para Move…', async prog => {
      await ensureAudio(); await prepareAll(use);
      const set = JSON.parse(JSON.stringify(MV.TPL)), t0 = set.tracks[0], files = [], uris = {}, enc = new TextEncoder(), SR = 44100, sp = spb();   // el Move toca a 44,1 kHz
      set.tempo = Math.round(S.bpm * 100) / 100; let dropped = 0, folded = 0; const movOk = [], movNo = [], tag = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 24) || 'DarkHead', noGate = [];
      const db = x => 20 * Math.log10(Math.max(x, 1e-6)), lin = x => Math.pow(10, x / 20), med = a => { const x = a.slice().sort((p, q) => p - q); return x[x.length >> 1]; }, clampV = (x, a, b) => Math.max(a, Math.min(b, x));
      const peak = ch => { let p = 0; for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; }, rmsOf = (ch, a, n) => { let e = 0; for (const c of ch) for (let i = a; i < Math.min(a + n, c.length); i++) e += c[i] * c[i]; return Math.sqrt(e / (n * ch.length)); };
      // recorta la cola inaudible, funde el final y deja en mono lo que lo es
      const tidy = (L, R, a, n, min, whole) => { let e = Math.min(L.length, a + n) - 1; const pk = Math.max(1e-5, peak([L.subarray(a, e), R.subarray(a, e)])) * 0.0012; while (e > a + min && Math.abs(L[e]) < pk && Math.abs(R[e]) < pk) e--; const m = Math.max(64, e - a + 1), x = [new Float32Array(m), new Float32Array(m)], f = Math.min(m >> 1, whole ? 64 : 480); x[0].set(L.subarray(a, a + m)); x[1].set(R.subarray(a, a + m)); for (const c of x) for (let j = 0; j < f; j++) c[m - 1 - j] *= j / f; let s = 0, d = 0; for (let i = 0; i < m; i++) { const q = x[0][i] + x[1][i], w = x[0][i] - x[1][i]; s += q * q; d += w * w; } if (d > s * 1e-4) return x; for (let i = 0; i < m; i++) x[0][i] = (x[0][i] + x[1][i]) / 2; return [x[0]]; };
      const velA = c => clampV(c.vs / MV.VEL.k, 0, 0.45), bake = (t, notes, secs, o) => render({ parts: [], beats: secs / sp }, Object.assign({ only: t, cut: (TR.find(c => c.t === t) || { PL: {} }).PL.cut, noVol: true, noSends: true, exact: true, noNorm: true, sr: SR, notes, pad: 24 }, o)).then(up), up = ch => { for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= UP; return ch; }, UP = lin(24);
      const TAILS = ['taps', 'spi', 'nolin', 'inf', 'desk', 'dual'], TR = [];
      for (const t of TRS) {
        prog(t / NT, TRK(t).name); const st = S.tracks[t], k0 = kindOf(t), dr = isDr(t), pads = isPads(t), fx = MVF.eff(st.fx || {}, dr || pads), loop = k0 === 'loop', audio = loop && o.loops !== 'pads', PL = MV.fxPlan(fx, !audio && !(INST1 && !dr && !pads && !loop) && (dr || pads || 'notas')), cut = PL.cut, C = { t, cells: [], notes: {}, fx, k: k0, PL, audio }; TR.push(C); if (!SRC[t].some(s => s != null) && !(INST1 && !dr && !pads && !loop)) continue;
        const eachClip = f => SRC[t].forEach((s, k) => { if (s == null) return; const c = flatM(clipOf(s, t)); if (c && c.notes && !c.loop) f(c, k, clipBeats(c), s); });
        if (loop) {   // loop: el audio de cada escena en una celda; el clip la dispara al empezar
          for (let k = 0; k < SRC[t].length; k++) { const s = SRC[t][k]; if (s == null || !clipOf(s, t)) continue; const beats = o.by === 'clips' ? clipBeats(clipOf(s, t)) : sceneBeats(s), [L, R2] = await render({ parts: [{ s, start: 0, len: beats, all: 1 }], beats }, { only: t, cut, noVol: true, noSends: true, exact: true, noNorm: true, sr: SR, bpm: S.bpm, pad: 24 }).then(up);
            C.cells[k] = { x: audio ? tidy(L, R2, 0, Math.min(L.length, Math.round(beats * sp * SR)), 1e9, 1) : tidy(L, R2, 0, L.length, 4800), n: S.scenes[s].name.replace(/[^A-Za-z0-9]+/g, ''), ln: (loopById(clipOf(s, t).loop) || {}).name || '', vs: 0, vr: 0.8 }; C.notes[k] = { len: beats, list: [{ noteNumber: 36 + k, startTime: 0, duration: Math.max(0.25, beats - 0.01), velocity: 102, offVelocity: 0 }] }; }
          continue;
        }
        const alias = p => dr ? DH.ALIAS[p] || p : p, cnt = new Map(), durs = new Map(), vels = new Map();
        eachClip((c, k, L, s) => { for (const n of c.notes) { if (n.t >= L) continue; const p = alias(n.p); if (dr && (S.drums.piece[DH.pieceOfNote(p)] || { mute: 1 }).mute) continue; if (pads && !(st.snd.pads || [])[p - 36]) continue; cnt.set(p, (cnt.get(p) || 0) + 1); if (!durs.has(p)) { durs.set(p, []); vels.set(p, []); } durs.get(p).push(n.d * 60 / bpmOf(s)); vels.get(p).push(n.v); } });
        if (pads) (st.snd.pads || []).forEach((x, i) => { if (x && !cnt.has(36 + i) && cnt.size < 16) cnt.set(36 + i, 0); }); if (!cnt.size && !dr && !pads && INST1) { const p = (k0 === 'bass' ? 28 : 52) + ((KEY.root - 4) % 12 + 12) % 12; cnt.set(p, 1); durs.set(p, [3]); vels.set(p, [0.85]); }   // pista vacía: queda su sonido listo para tocar en el tono de la canción
        if (!cnt.size) continue;
        const cells = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]).sort((a, b) => a - b), mel = !dr && !pads;
        // pads libres: se completan con las notas siguientes de la escala (para tocar y componer más en el Move)
        if (mel) { const sc = DH.SCALES[KEY.scale].st, inScale = p => sc.includes(((p - KEY.root) % 12 + 12) % 12); for (let p = cells[cells.length - 1] + 1; cells.length < 16 && p < 109; p++) if (inScale(p)) cells.push(p); }
        const pos = new Map(cells.map((p, i) => [p, i])), cellOf = p => { if (pos.has(p)) return pos.get(p); if (!mel) { dropped++; return -1; } let best = null, bd = 99; for (const q of cells) { const d = Math.abs(q - p), e = (q - p) % 12 === 0 ? d / 100 : d; if (e < bd) { bd = e; best = q; } } folded++; return pos.get(best); };
        const isMono = mel && isMonoT(t), P = st.snd.pads || [], long = DH.rackOn(fx) && fx.rack.some(e => e.on && TAILS.includes(e.t)), one = mel && INST1, gatedRev = dr && S.sends.rev === 'gated', piece = dr ? S.drums.piece : [], HATS = [5, 6, 7, 8, 9, 10];
        // qué se graba en cada celda: {p: nota, v: fuerza, k: toma}. En la batería, los pads libres llevan un golpe flojo y una segunda toma de las piezas que más suenan, para que no se repita siempre la misma muestra
        let items; const vOf = p => { const v = vels.get(p); return v ? clampV(med(v), 0.3, 1) : 0.85; };
        if (one) {   // instrumento: una sola muestra, en la nota que más pesa (la que menos hay que estirar)
          const ps = [...cnt.keys()], cost = r => ps.reduce((a, p) => a + cnt.get(p) * Math.pow(Math.abs(p - r) + (p < r ? 0 : 0.5), 1.5), 0), r = ps.slice().sort((a, b) => cost(a) - cost(b))[0]; C.root = r; C.span = Math.max(...ps.map(p => Math.abs(p - r))); items = [{ p: r, v: clampV(med([...vels.values()].flat()), 0.3, 1), k: 0 }];
          cells.length = 0; cells.push(r);
        } else items = cells.map(p => ({ p, v: vOf(p), k: 0 }));
        if (dr) {
          const W = [], real = p => { const m = S.drums.src === 'bd' && drums.mapsFor(DH.PIECES[DH.pieceOfNote(p)].id).close; return m && m[0] !== '@'; };
          for (const it of items.slice()) { const v = (vels.get(it.p) || []).slice().sort((x, y) => x - y), n = v.length; if (n < 4 || !real(it.p)) continue; const lo = v[Math.floor(n * 0.2)], hi = v[Math.floor(n * 0.8)], mid = (lo + hi) / 2, A = v.filter(x => x < mid), B = v.filter(x => x >= mid); const pw = it.p === 38 ? 1.8 : it.p === 36 ? 1.5 : it.p === 42 ? 1.3 : HATS.includes(DH.pieceOfNote(it.p)) ? 0.9 : 1.1; if (hi - lo > 0.16 && A.length > 1) W.push({ w: Math.sqrt(Math.min(A.length, B.length)) * 1.5 * pw, p: it.p, soft: med(A), hard: med(B), it }); W.push({ w: Math.sqrt(n) * pw, p: it.p, alt: 1, it }); }
          W.sort((x, y) => y.w - x.w); for (const q of W) { if (items.length >= 16) break; if (q.soft != null) { q.it.v = clampV(q.hard, 0.3, 1); items.push({ p: q.p, v: clampV(q.soft, 0.15, 1), k: 0, soft: 1 }); } else items.push({ p: q.p, v: q.it.v, k: 1 }); }
        }
        // lo que dura cada grabación: melódicas, su nota más larga (la envolvente del Move la corta al soltar); batería y pads, el golpe entero
        const lens = items.map(({ p }) => one ? clampV(Math.max(...[...durs].map(([q, d]) => Math.max(...d) * Math.pow(2, (q - p) / 12))), 0.4, isMono ? 5 : 7) : mel ? clampV(durs.has(p) ? Math.max(...durs.get(p)) : 1, 0.25, isMono ? 3 : 5) : pads ? clampV(((DH.inst.padBuffer(P[p - 36], AUDIO) || {}).duration || 1) / Math.pow(2, ((P[p - 36] || {}).p || 0) / 12), 0.1, 90) : 0.25);
        const tail = mel ? (long ? 3 : Math.max(k0 === 'bass' ? 0.35 : 0.6, Math.min(2.5, relOf(t) * 5))) : long ? 3.2 : pads ? 0.4 : 3, at = []; let end = 0; for (const l of lens) { at.push(end); end += l + tail + 0.15; }
        // la reverb de bombo, caja, rim y toms va grabada con ellos (da cuerpo y es la de la app); platos y charles usan la del Move. La de puerta, siempre grabada
        const wetP = p => dr && (gatedRev || !HATS.includes(DH.pieceOfNote(p))), anyWet = dr && ((fx.rev || 0) > 0.005 || piece.some(q => (q.rev || 0) > 0.005)), notesB = []; items.forEach((q, i) => { if (q.k && items.slice(0, i).filter(z => z.p === q.p).length % 2 === 0) notesB.push({ t: (end + 4) / sp, d: 0.1, p: q.p, v: q.v }); notesB.push({ t: at[i] / sp, d: lens[i] / sp, p: q.p, v: q.v }); });   // la app alterna dos tomas: si toca repetir la primera, un golpe fuera de la grabación hace avanzar el turno
        const D0 = await bake(t, notesB, end), DW = anyWet ? await bake(t, notesB, end, { noSends: false, noDly: true }) : null, L = D0[0], R2 = D0[1];
        // cuánto cambia el volumen con la fuerza, medido en la app con dos golpes flojo y fuerte por celda (melódicas: la del medio)
        const probe = one ? [C.root] : mel ? [cells[Math.floor(Math.min(cells.length, cnt.size) / 2)]] : pads ? [] : cells, VV = [0.3, 0.95], pl = 0.55, pr = []; if (probe.length) { probe.forEach((p, i) => VV.forEach((v, j) => pr.push({ t: (i * 2 + j) * pl / sp, d: 0.3 / sp, p, v }))); }
        const px = pr.length ? await bake(t, pr, pr.length * pl) : null, vs = new Map(), dark = new Map(); if (px) probe.forEach((p, i) => { const r = VV.map((_, j) => rmsOf(px, Math.round((i * 2 + j) * pl * SR), Math.round(0.3 * SR))); vs.set(p, r[0] > 1e-5 && r[1] > 1e-5 ? (db(r[1]) - db(r[0])) / ((VV[1] - VV[0]) * 127) : 0.14); if (dr && r[0] > 1e-5 && r[1] > 1e-5) dark.set(p, MV.darker(...VV.map((_, j) => px[0].subarray(Math.round((i * 2 + j) * pl * SR), Math.round(((i * 2 + j) * pl + 0.37) * SR))), SR)); });
        // caída al soltar: lo que tarda el sonido en bajar 20 dB después de la nota, medido en la grabación
        const fall = i => { const h = 480, a = Math.round((at[i] + lens[i]) * SR), r0 = rmsOf([L, R2], Math.max(0, a - 960), 960); if (r0 < 1e-5) return 0.05; for (let j = 0; j * h < tail * SR - h; j++) if (rmsOf([L, R2], a + j * h, h) < r0 * 0.1) return (j + 0.5) * h / SR; return tail; }, rels = mel ? clampV(med(items.slice(0, one ? 1 : cnt.size).map((_, i) => fall(i))) / 20 * MV.REL, 0.12, 30) : 0, seen = [];
        const same = (x, y) => { let a = 0, b = 0, c = 0; const n = Math.min(x.length, y.length, 9600); for (let i = 0; i < n; i++) { a += x[i] * y[i]; b += x[i] * x[i]; c += y[i] * y[i]; } return a / Math.sqrt(b * c + 1e-20) > 0.985; };
        items.forEach(({ p, v, k, soft }, i) => {
          const a = Math.round(at[i] * SR), n = Math.round((lens[i] + tail) * SR), q = P[p - 36], pc = piece[DH.pieceOfNote(p)] || {}, W = DW && wetP(p) ? DW : D0, x = tidy(W[0], W[1], a, n, Math.round(Math.min(lens[i], 0.1) * SR)); if (k && seen.some(z => z.p === p && z.k === 0 && !z.soft && same(z.x[0], x[0]))) return;   // si la otra toma es igual, sobra
          const nm = (mel ? DH.noteName(p).replace(/#/g, 's') : pads ? (q && q.n) || 'pad' : (DH.NOTE_NAMES[p] || String(p)) + (soft ? ' suave' : k ? ' 2' : '')).replace(/[^A-Za-z0-9]+/g, '');
          const c = { p, k, soft, x, n: nm, vs: pads ? 0.14 : vs.get(p) == null ? vs.values().next().value : vs.get(p), vr: v, dk: dr ? dark.get(p) || 0 : 0, gate: mel ? rels : pads && q && q.g ? 0.15 : 0, choke: mel ? (isMono ? 1 + t : null) : pads ? (q && q.c) || null : [8, 9].includes(DH.pieceOfNote(p)) ? 1 : null, rev: wetP(p) ? -1 : pc.rev || 0, dly: pc.dly || 0 }; C.cells.push(c); seen.push(c); });
        // compresión de toda la batería: con el bombo sonando baja también los platos, y en golpes sueltos no se nota. Se mide en la parte con más golpes y cada celda lleva lo suyo
        if (dr && (fx.comp > 0 || (fx.drive > 0 && !cut.includes('drive')))) {
          const ci = SRC[t].map((s, k) => [k, s == null ? 0 : ((flat(clipOf(s, t)) || {}).notes || []).length]).sort((a, b) => b[1] - a[1])[0][0], sN = SRC[t][ci], cN = flat(clipOf(sN, t)), bN = Math.min(16, clipBeats(cN)), rd = c2 => render({ parts: [{ s: sN, start: 0, len: bN, all: 1 }], beats: bN }, { only: t, cut: c2, noVol: true, noSends: true, exact: true, noNorm: true, sr: SR, bpm: S.bpm, pad: 24 }), off = cut.concat(['comp', 'drive']), [FA, FB, N0] = [await rd(cut), await rd(off), await bake(t, notesB, end, { cut: off })], win = Math.round(0.06 * SR), rat = (x, y, a) => { const p = rmsOf(x, a, win), q = rmsOf(y, a, win); return q > 1e-6 && p > 1e-7 ? db(p) - db(q) : null; };
          for (const c of C.cells) { const i = items.findIndex(q => q.p === c.p && !!q.soft === !!c.soft && q.k === c.k), alone = rat(D0, N0, Math.round(at[i] * SR)), g = cN.notes.filter(n => n.t < bN - 0.1 && alias(n.p) === c.p).map(n => rat([FA[0], FA[1]], [FB[0], FB[1]], Math.round((n.t + offOf(t, n)) * sp * SR))).filter(v => v != null); if (alone == null || !g.length) continue; const adj = clampV(g.reduce((a, b) => a + b, 0) / g.length - alone, -10, 3); for (const x of c.x) for (let j = 0; j < x.length; j++) x[j] *= lin(adj); }
        }
        const turn = new Map(), pick = (p, v) => { const L3 = C.cells.map((c, i) => [c, i]).filter(([c]) => c.p === p); if (L3.length < 2) return L3.length ? L3[0][1] : -1; const near = Math.min(...L3.map(([c]) => Math.abs(c.vr - v))), ok = L3.filter(([c]) => Math.abs(Math.abs(c.vr - v) - near) < 0.01), n = (turn.get(p) || 0); turn.set(p, n + 1); return ok[n % ok.length][1]; };
        eachClip((c, k, L2) => { const list = []; for (const n of c.notes.slice().sort((x, y) => x.t - y.t)) { if (n.t >= L2) continue; const p = alias(n.p); if (dr && (piece[DH.pieceOfNote(p)] || { mute: 1 }).mute) continue; let i; if (one) i = 0; else if (dr) { i = pos.has(p) ? pick(p, n.v) : (dropped++, -1); } else i = cellOf(p); if (i < 0) continue; const q = C.cells[i], a = velA(q), v = a > 0.02 ? q.vr * 127 + (n.v - q.vr) * 127 * q.vs / (a * MV.VEL.k) : n.v * 127; list.push({ noteNumber: one ? n.p : 36 + i, startTime: Math.max(0, n.t + offOf(t, n)), duration: dr ? clampV(L2 - n.t, 0.02, 0.25) : Math.max(0.05, Math.min(n.d, L2 - n.t)), velocity: clampV(Math.round(v), 1, 127), offVelocity: 0 }); } if (one && isMono) { list.sort((x, y) => x.startTime - y.startTime); list.forEach((n, i) => { const m = list[i + 1]; if (m && m.startTime > n.startTime + 0.01) n.duration = Math.min(n.duration, m.startTime - n.startTime - 0.004); }); } C.notes[k] = { len: L2, list }; });
        C.one = one; if (anyWet) noGate.push(gatedRev ? 2 : 1);
      }
      // niveles: las muestras de cada pista van al máximo y la celda y el fader devuelven el nivel de la app. Para acertar, se tocan aquí los clips como lo hará el Move:
      // se compara cada pista con la de la app (los golpes sueltos comprimen menos que seguidos) y todo sube junto hasta que la escena más llena queda con picos de −2 dB
      const play = (C, k) => {
        const N = C.notes[k], beats = Math.min(16, N.len), n = Math.ceil(beats * sp * SR), out = [new Float32Array(n), new Float32Array(n)], L = N.list.filter(q => q.startTime < beats).sort((a, b) => a.startTime - b.startTime);
        L.forEach((q, i) => { const c = C.cells[C.one ? 0 : q.noteNumber - 36]; if (!c) return; const rate = C.one ? Math.pow(2, (q.noteNumber - C.root) / 12) : 1, a = Math.round(q.startTime * sp * SR), g = lin(MV.VEL.gain(velA(c), q.velocity) - MV.VEL.gain(velA(c), Math.round(c.vr * 127))); let off = c.gate ? Math.round(q.duration * sp * SR) : 1e9, cut = 1e9; if (c.choke && !C.one) for (let j = i + 1; j < L.length; j++) { const d = C.cells[L[j].noteNumber - 36]; if (d && d.choke === c.choke && L[j].startTime > q.startTime + 1e-4) { cut = Math.round((L[j].startTime - q.startTime) * sp * SR); break; } }
          const x = c.x[0], y = c.x[1] || x, m = Math.min(Math.floor((x.length - 2) / rate), n - a, cut + 480), kr = c.gate ? Math.pow(10, -MV.REL / c.gate / SR / 20) : 1; let e = 1; for (let z = 0; z < m; z++) { if (z > off) e *= kr; const w = g * e * (z > cut ? 1 - (z - cut) / 480 : 1); if (rate === 1) { out[0][a + z] += x[z] * w; out[1][a + z] += y[z] * w; } else { const u = z * rate, i0 = u | 0, fr = u - i0; out[0][a + z] += (x[i0] + (x[i0 + 1] - x[i0]) * fr) * w; out[1][a + z] += (y[i0] + (y[i0 + 1] - y[i0]) * fr) * w; } } }); return out; };
      const nt = (C, k) => C.notes[slotOf(C.t, use[k])], load = k => TR.reduce((a, C) => a + (nt(C, k) ? C.k === 'loop' ? 20 : nt(C, k).list.reduce((q, n) => q + n.velocity / 127, 0) / nt(C, k).len * 4 : 0), 0), ks = use.map((_, k) => k), full = ks.slice().sort((a, b) => load(b) - load(a))[0]; let sum = null;
      for (const C of TR) {
        C.pk = 0; C.fix = 0; C.cells.forEach(c => { if (c) C.pk = Math.max(C.pk, peak(c.x)); });
        if (C.pk && C.k !== 'loop') { const g = lin(isDr(C.t) ? 5.5 : 2.5) / C.pk; for (const c of C.cells) if (c) for (const x of c.x) for (let i = 0; i < x.length; i++) { const z = x[i] * g, a = Math.abs(z); x[i] = a < 0.5 ? z : Math.sign(z) * (0.5 + 0.5 * Math.tanh((a - 0.5) / 0.5)); } C.pk = Math.max(...C.cells.map(c => c ? peak(c.x) : 0)); } const ok = ks.filter(k => nt(C, k) && nt(C, k).list.length); if (!ok.length || !C.pk) continue; prog(0.88 + 0.03 * C.t, 'niveles'); const k = ok.includes(full) ? full : ok[0], sk = slotOf(C.t, use[k]), a = play(C, sk);
        if (C.k !== 'loop') { const beats = Math.min(16, C.notes[sk].len), gd = isDr(C.t), b = up(await render({ parts: [{ s: SRC[C.t][sk], start: 0, len: beats, all: 1 }], beats }, { only: C.t, cut: C.PL.cut, noVol: true, noSends: !gd, noDly: gd, exact: true, noNorm: true, sr: SR, bpm: S.bpm, pad: 24 })), ra = rmsOf(a, 0, a[0].length), rb = rmsOf(b, 0, b[0].length); if (ra > 1e-6 && rb > 1e-6) C.fix = clampV(db(rb) - db(ra), -30, 20) + (isDr(C.t) ? 0.8 : 0);
          // lo que sube la app al encender su modulación (de mono a estéreo gana unos 3 dB) menos lo que baja el chorus del Move
          const md = C.PL.cut.filter(k => { const x = C.PL.pick.find(q => q.id === k || q.k === k); return x && (x.k === 'mod' || x.k === 'flan'); }); C.mg = 0; if (md.length && rb > 1e-6 && !gd) { const w = up(await render({ parts: [{ s: SRC[C.t][sk], start: 0, len: beats, all: 1 }], beats }, { only: C.t, cut: C.PL.cut.filter(k => !md.includes(k)), noVol: true, noSends: true, exact: true, noNorm: true, sr: SR, bpm: S.bpm, pad: 24 })), rw = rmsOf(w, 0, w[0].length); if (rw > 1e-6) C.mg = clampV(db(rw) - db(rb) + (C.fx.xo > 0 ? 0.8 : 2.6), -3, 8); }
          if (C.PL.man && !gd && C.PL.cut.length && rb > 1e-6) { const w = up(await render({ parts: [{ s: SRC[C.t][sk], start: 0, len: beats, all: 1 }], beats }, { only: C.t, cut: [], noVol: true, noSends: true, exact: true, noNorm: true, sr: SR, bpm: S.bpm, pad: 24 })), z = MVF.run(b, C.PL.pick.filter(x => x.k === 'mv').map(x => x.it), SR, S.bpm, 0), rw = rmsOf(w, 0, w[0].length), rz = rmsOf(z, 0, z[0].length); if (rw > 1e-6 && rz > 1e-6) C.mg = clampV(db(rw) - db(rz), -4, 6); }   // al pasar de mono a estéreo la app gana unos 3 dB: aquí se miden
          if (C.one && o.mode === 'drift' && rb > 1e-6) { const D = driftOf(C.t); if (D) { const x = await D.raw(C.notes[sk].list.filter(q => q.startTime < beats).map(q => ({ t: q.startTime * sp, d: q.duration * sp, p: q.noteNumber, v: q.velocity / 127 })), beats * sp), rd = rmsOf([x], 0, x.length); if (rd > 1e-6) { C.drift = D; C.dGain = db(rb) - (db(rd) - D.fit[0]); } } } }
        const st = S.tracks[C.t]; if (k === full && !st.mute) { const LM = C.PL.man ? C.PL.pick.filter(x => x.k === 'mv').map(x => x.it) : [], g = lin((st.vol || 0) + C.fix + (C.mg || 0)), aw = LM.length ? MVF.run(a, LM, SR, S.bpm, 0) : a; if (!sum) sum = a.map(x => new Float32Array(Math.round(16 * sp * SR) + 8)); aw.forEach((x, c) => { for (let i = 0; i < x.length; i++) sum[c][i] += x[i] * g; }); }
      }
      // sonoridad: la de la app con su máster (y nunca menos de −14 dB de media). El limitador que lleva el Move en el máster recoge los picos, como mucho 6 dB
      prog(0.95, 'sonoridad'); const fbt = Math.min(16, sceneBeats(use[full])), fA = { parts: [{ s: use[full], start: 0, len: fbt, all: 1 }], beats: fbt }, ma = await render(fA, null, { exact: true, noNorm: true, bpm: S.bpm }), mb = await render(fA, null, { exact: true, noNorm: true, noMaster: true, bpm: S.bpm, pad: 24 });
      const RA = Math.max(-14, Math.min(-10.5, db(rmsOf(ma, 0, ma[0].length)))), sr0 = sum ? db(rmsOf(sum, 0, Math.round(fbt * sp * SR))) : -14, m0 = S.master; mb.forEach(c => { for (let i = 0; i < c.length; i++) c[i] *= UP; });
      // máster: dos efectos y el limitador. A mano, los que hay puestos, con la mezcla entrando igual de fuerte que aquí; si no, un Dynamics y un Saturator sacados del máster de la app: mismo tono, misma compresión y misma sonoridad
      const manM = !!m0.mvs, MF = manM ? { mvs: m0.mvs.filter(e => e && e.on !== 0), up: (m0.push || 0) - (m0.vol || 0) } : MVF.masterFit(mb, ma, DH.masterPreset(m0.preset), SR, S.bpm, RA), G = clampV(db(rmsOf(mb, 0, mb[0].length)) + MF.up - sr0, -24, 40); { const D = set.masterTrack.devices, lim = D[D.length - 1]; set.masterTrack.devices = [...MF.mvs.map(e => MVF.device(e, S.bpm, 0)), lim]; }
      const tracks = [];
      for (const C of TR) {
        const t = C.t, dr2 = isDr(t), HAT2 = [5, 6, 7, 8, 9, 10], st = S.tracks[t], fx = C.fx, tr0 = JSON.parse(JSON.stringify(t0)), ir = tr0.devices[0].chains[0], rack = ir.devices[0], R = TRK(t);
        tr0.isSelected = t === 0; tr0.color = MV.COLS[t]; tr0.name = ''; const label = isDr(t) ? 'Batería ' + String(S.drums.src === 'synth' ? 'sintética' : S.drums.kitName || (ks => ks.length === 1 ? ks[0] : 'variada')([...new Set(DH.PIECES.map(p => S.drums.kit[p.id]))])).replace(/\s*\(.*\)|^\d:/g, '') : (sndName(t) || R.name); tr0.devices[0].presetUri = null; tr0.devices[0].name = rack.name = label.trim().slice(0, 32) || R.name;
        const cellS = JSON.parse(JSON.stringify(rack.chains[0].devices[0])), cellE = JSON.parse(JSON.stringify(rack.chains[4].devices[0]));
        for (const k of Object.keys(cellS.parameters)) { const v = cellS.parameters[k]; if (v && typeof v === 'object' && 'value' in v) cellS.parameters[k] = v.value; }
        rack.chains.forEach(c => { const e = JSON.parse(JSON.stringify(cellE)); e.deviceData = { sampleUri: null }; c.devices[0] = e; c.drumZoneSettings.chokeGroup = null; c.mixer.sends = [{ isEnabled: true, amount: -70 }]; });
        tr0.clipSlots.forEach(sl => { sl.clip = null; });
        // dos efectos del Move. Si algún pad de batería lleva su propio eco, el envío por pad es el delay y la reverb va en toda la pista
        const has = k => C.PL.pick.some(x => x.k === k), ownX = C.PL.pick.filter(x => x.k !== 'dly' && x.k !== 'rev'), own = ownX.map(x => MV.fxDevice(x, fx, 0, S.bpm)), byDly = !has('rev') || (has('dly') && C.cells.some(c => c && c.dly > 0.01)), gated = isDr(t) && S.sends.rev === 'gated', dlyA = has('dly') ? fx.dly || 0 : 0, rev = gated || !has('rev') ? 0 : fx.rev || 0, ins = own.length ? 0 : byDly ? rev : dlyA, wet = ins / (1 + ins);
        if (!rack.returnChains || !rack.returnChains[0]) rack.returnChains = [{ name: '', color: 0, devices: [], mixer: { pan: 0, 'solo-cue': false, speakerOn: true, volume: 0, sends: [{ isEnabled: false, amount: -70 }] } }];
        const sdR = isDr(t) && S.sends.rev === 'gated' ? Object.assign({}, S.sends, { rev: 'placa' }) : S.sends;
        rack.returnChains[0].devices = [byDly ? MV.delay(S.sends, S.bpm, 1) : MV.reverb(sdR, 1)]; ir.devices[1] = own.length ? own[own.length - 1] : byDly ? MV.reverb(sdR, wet) : MV.delay(S.sends, S.bpm, wet);
        const trim = C.pk > 0 ? db(C.pk) + 0.9 + G + C.fix - db(1 - wet) : 0;   // la mezcla seco/efecto baja la señal seca: se devuelve aquí
        const wr = 2 / Math.PI * Math.atan(rev), wd = dlyA / (1 + dlyA), line = () => { const q = own.slice(); C.PL.pick.forEach(x => { if (x.k === 'dly') q.push(MV.delay(S.sends, S.bpm, wd)); if (x.k === 'rev') q.push(MV.reverb(S.sends, wr)); }); return q; }, trimI = C.pk > 0 ? db(C.pk) + 0.9 + G + C.fix - db(1 - wd) - db(Math.cos(wr * Math.PI / 2)) : 0, nrm = C.pk > 0 ? db(0.9 / C.pk) : 0, gA = C.audio && C.PL.man && C.pk > 0.02 ? Math.min(1, 0.9 / C.pk) : C.pk > 0 ? 0.9 / C.pk : 1, total = (C.one || C.audio ? trimI : trim) + (st.vol || 0) + MV.fxGain(C.PL) + (C.mg || 0) + (C.audio && C.pk > 0 ? db(0.9 / C.pk / gA) : 0), fader = C.audio ? clampV(total, -60, 6) : C.PL.man ? clampV(total + nrm - C.fix, -30, 0) : clampV(total + 9, -30, 0), cellV = total - fader; { const K = C.audio ? db(gA) : cellV + nrm - C.fix; ownX.forEach((x, i) => { Object.assign(own[i], MV.fxDevice(x, fx, K, S.bpm)); }); }   // el fader del Move queda arriba y el resto lo lleva la celda. Con los huecos puestos a mano, la señal llega a los efectos con el nivel de la app: la compresión y la saturación dependen de él
        tr0.mixer.volume = Math.round(fader * 100) / 100; tr0.mixer.pan = Math.round(clampV(st.pan || 0, -1, 1) * 50 * 100) / 100; tr0.mixer['solo-cue'] = !!st.solo; tr0.mixer.speakerOn = !st.mute;
        if (byDly && !own.length) ir.devices[1].parameters.MixDirect = wr; if (C.PL.man && !own.length) ir.devices.length = 1;
        if (C.audio) {   // guitarras, teclas y demás loops: pista de audio, con un clip por parte que sigue el tempo del set
          const ts = { upper: 4, lower: 4 }, cl = tr0.clipSlots.map(() => ({ hasStop: true, clip: null })), g = gA, bp = String(set.tempo).replace('.', '_'); Object.keys(C.notes).forEach(k => { const c = C.cells[k], len = C.notes[k].len; for (const x of c.x) for (let j = 0; j < x.length; j++) x[j] *= g; const file = tag + '_p' + (t + 1) + '_' + String(+k + 1).padStart(2, '0') + '_' + (c.n || 'loop').slice(0, 24) + '_' + bp + 'bpm.wav', u = 'Samples/' + encodeURIComponent(file); files.push({ name: 'Samples/' + file, data: MV.wav16(c.x, SR) }); uris[u] = 'ableton:/user-library/Samples/DarkHead/' + encodeURIComponent(file);
            cl[k] = { hasStop: true, clip: { isPlaying: +k === slotOf(t, PT[LAY.first].s), name: LAY.names[t][k] || '', color: MV.COLS[t], isEnabled: true, timeSignature: ts, region: { start: 0, end: len, loop: { start: 0, end: len, isEnabled: true } }, stepEditorScrollPosition: 0, sampleUri: u, warping: { markers: [], tempoAfterLastMarker: set.tempo }, gain: 0, transpose: 0, detune: 0, envelopes: [] } }; });
          const NL = [...new Set(C.cells.filter(Boolean).map(c => c.ln || ''))], w0 = (NL[0] || '').split(' '); let nw = 0; while (nw < w0.length && NL.every(x => x.split(' ')[nw] === w0[nw])) nw++;   // nombre de la pista: lo que tienen en común sus loops
          tracks.push({ kind: 'audio', name: w0.slice(0, nw).join(' ').replace(/[\s·:,-]+$/, '').slice(0, 24) || TRK(t).name, color: MV.COLS[t], isSelected: t === 0, clipSlots: cl, devices: line(), mixer: tr0.mixer }); continue;
        }
        for (let i = 0; i < 16; i++) {
          const c = C.cells[i]; if (!c) continue; const g = 0.9 / C.pk; for (const x of c.x) for (let j = 0; j < x.length; j++) x[j] *= g;
          const file = tag + '_p' + (t + 1) + '_' + String(i + 1).padStart(2, '0') + '_' + (c.n || 'celda').slice(0, 24) + '.wav', u = 'Samples/' + encodeURIComponent(file); files.push({ name: 'Samples/' + file, data: MV.wav16(c.x, SR) }); uris[u] = 'ableton:/user-library/Samples/DarkHead/' + encodeURIComponent(file);
          const e = JSON.parse(JSON.stringify(cellS)), p = e.parameters, a = Math.round(velA(c) * 1000) / 1000; e.deviceData = { sampleUri: u };
          if (C.one && C.drift) {   // Drift y los dos efectos que más pesan en la pista (el Move deja dos)
            const chO = !has('mod') && !fx.mv && !fx.mvs ? C.drift.p.cho || 0 : 0, fr = has('rev') || chO ? fx.rev || 0 : 0, fd = has('dly') || chO ? fx.dly || 0 : 0, wr2 = 2 / Math.PI * Math.atan(fr), wd2 = fd / (1 + fd);   // el chorus propio del sinte ocupa el sitio del efecto que menos pesa
            const want = chO ? [['c', chO * 0.35, () => DH.moveSint.chorus(chO)], ['d', fd, () => MV.delay(S.sends, S.bpm, wd2)], ['r', fr * 1.2, () => MV.reverb(S.sends, wr2)]].sort((a, b) => b[1] - a[1]).slice(0, 2).sort((a, b) => 'cdr'.indexOf(a[0]) - 'cdr'.indexOf(b[0])) : null, wh = q => want ? want.some(z => z[0] === q) : has(q === 'd' ? 'dly' : 'rev');
            const tot = C.dGain + G + (st.vol || 0) + (want ? 0 : MV.fxGain(C.PL) + (C.mg || 0)) - (wh('d') ? db(1 - wd2) : 0) - (wh('r') ? db(Math.cos(wr2 * Math.PI / 2)) : 0), fd2 = clampV(tot, -40, 0), inst = DH.moveSint.device(C.drift.p, C.drift.fit, label.trim().slice(0, 32)); inst.chains[0].mixer.volume = Math.round(clampV(tot - fd2, 0, 24) * 100) / 100; tr0.mixer.volume = Math.round(fd2 * 100) / 100; if (!want) ownX.forEach((x, i) => { Object.assign(own[i], MV.fxDevice(x, fx, G + (st.vol || 0) - fd2, S.bpm)); }); ir.devices = [inst, ...(want ? want.map(z => z[2]()) : line())]; files.pop(); delete uris[u]; break;
          }
          if (C.one) { ir.devices = [MV.sampler(u, C.root, Math.round(clampV(cellV - MV.VEL.gain(a, Math.round(c.vr * 127)), -36, 24) * 100) / 100, a, c.gate / MV.REL * MV.SREL), ...line()]; break; }
          p.Voice_VelocityToVolume = a; p.Volume = Math.round(clampV(cellV - MV.VEL.gain(a, Math.round(c.vr * 127)), -36, 24) * 100) / 100; p.Pan = 0; p.Voice_Transpose = 0; p.Voice_Gain = 1;
          if (c.gate) { p.Voice_Envelope_Mode = 'A-S-R'; p.Voice_Envelope_Decay = Math.round(c.gate * 1000) / 1000; } else { p.Voice_Envelope_Mode = 'A-H-D'; p.Voice_Envelope_Hold = 60; p.Voice_Envelope_Decay = 0.05; }
          if (dr2) {   // efecto propio de cada golpe, listo en las ruedas del Move, y golpes suaves más oscuros, como en la app
            if (!HAT2.includes(DH.pieceOfNote(c.p))) { p.Effect_On = true; p.Effect_Type = 'Punch'; p.Effect_PunchAmount = o.punch ? 0.35 : 0; if (o.punch) p.Volume = Math.min(24, Math.round((p.Volume + 2.4) * 100) / 100); }
            if (c.dk) { const vr = Math.round(c.vr * 127), am = clampV(Math.log2(22000 / c.dk) / (4.8 * (0.95 - 0.3) * 127 / 64), 0, 1); p.Voice_Filter_On = true; p.Voice_Filter_Type = 'Lowpass 12dB'; p.Voice_Filter_Resonance = 0; p.Voice_ModulationSource = 'Velocity'; p.Voice_ModulationTarget = 'Filter'; p.Voice_ModulationAmount = Math.round(am * 1000) / 1000; p.Voice_Filter_Frequency = Math.round(clampV(22000 / Math.pow(2, 4.8 * am * (vr - 64) / 64), 200, 22000)); }
          }
          rack.chains[i].devices[0] = e; rack.chains[i].drumZoneSettings.chokeGroup = c.choke || null; const am = byDly ? (has('dly') ? dlyA + c.dly : 0) : c.rev < 0 || !has('rev') ? 0 : rev + (c.rev || 0); rack.chains[i].mixer.sends = [{ isEnabled: true, amount: am > 0.0005 ? Math.round(clampV(db(am), -70, 0) * 100) / 100 : -70 }];
        }
        for (const k of Object.keys(C.notes)) { const n = C.notes[k]; tr0.clipSlots[k] = { hasStop: true, clip: { isPlaying: +k === slotOf(t, PT[LAY.first].s), name: LAY.names[t][k] || '', color: MV.COLS[t], isEnabled: true, region: { start: 0, end: n.len, loop: { start: 0, end: n.len, isEnabled: true } }, grooveId: null, stepEditorScrollPosition: 0, envelopes: [], notes: MV.cleanNotes(n.list) } }; }
        tracks.push(tr0);
      }
      { const ids = { n: 2 }; TR.forEach((C, i) => { const M = {}; if (!C.cells.length) return; for (const k of Object.keys(C.notes)) { const s = SRC[C.t][k], c = s == null ? null : clipOf(s, C.t), m = mvOf(c); if (m) M[k] = { m, L: clipBeats(c) }; } if (!DH.mov || !Object.keys(M).length || !tracks[i]) return; movOk.push(TRK(C.t).name); const miss = MV.movements(tracks[i], C.audio ? 'audio' : isDr(C.t) || isPads(C.t) || !C.one ? 'drum' : 'one', M, ids); if (miss.length) movNo.push(TRK(C.t).name + ': ' + miss.join(', ').toLowerCase()); }); }
      set.tracks = tracks; set.rootNote = KEY.root; set.scale = MV.SCALES[KEY.scale] || 'Minor'; set.melodicLayout = 'inKey'; MV.fix(set);
      const CF = window.SH && SH.move ? SH.move.check(set, files.map(f => f.name)) : { fixed: [], warn: [] }, CK = MV.check(set, files); if (CK.err.length) { step('Move, set no válido: ' + CK.err.join(' · ')); throw new Error('El Move no aceptaría este set: ' + CK.err.slice(0, 3).join('; ')); } CK.warn.forEach(w => step('Move, aviso: ' + w)); moveInfo = CK;
      const all = [...files, { name: 'Song.abl', data: enc.encode(MV.json(set)) }, { name: 'BundleInfo.json', data: enc.encode(JSON.stringify({ originalSampleUris: uris }, null, 2)) }], W = [];
      if (!o.quiet) setNote(name); const pack0 = DH.zip.make(all); if (!o.quiet) dl(pack0, name + '.ablbundle'); step('Move (' + LAY.mode + '): ' + PT.length + ' partes → ' + SRC.map(a => a.filter(x => x != null).length).join('/') + ' clips, ' + files.length + ' muestras');
      if (movOk.length) W.push('Movimientos en los clips de: ' + movOk.join(', ')); if (movNo.length) W.push('Movimientos que no han cabido, porque la pista ya lleva dos efectos: ' + movNo.join(' · ')); if (use.some(q => bpmOf(q) !== S.bpm)) W.push('El Move lleva un solo tempo: todo a ' + S.bpm + ' BPM'); if (dropped) W.push(dropped + ' golpes sin celda: hay más de 16 sonidos en una pista'); if (folded) W.push(folded + ' notas a otra octava: hay más de 16 notas en una pista'); if (CF.fixed.length) W.push('Arreglado para el Move: ' + CF.fixed.join(', ')); if (o.mode === 'drift') { const a = TR.filter(C => C.drift).map(C => TRK(C.t).name), b = TR.filter(C => C.one && !C.drift).map(C => TRK(C.t).name); if (a.length) W.push('Con el Drift del Move: ' + a.join(', ') + '. Sus mandos mueven filtro, resonancia y cola; la distorsión, la compresión y el ampli de la app no van'); if (b.length) W.push('Con muestras, porque Drift no hace ese sonido: ' + b.join(', ')); } if (noGate.length) W.push(noGate.includes(2) ? 'La reverb con puerta de la batería va grabada en sus muestras' : 'La reverb de bombo, caja y toms va grabada en sus muestras; la del Move es para platos, charles y lo que quieras añadir'); const far = TR.filter(C => C.one && !C.drift && C.span > 12); if (far.length) W.push(far.map(C => TRK(C.t).name).join(' y ') + ': más de una octava con una sola muestra. Si suena estirado, exporta con «Una muestra por nota»'); if (S.tracks.some((x, i) => i && x.fx && x.fx.duck > 0)) W.push('La bajada de volumen con el bombo no pasa: el Move no la tiene por pista'); if (hasVoz()) W.push('La voz no va en el set: queda para cantarla'); [...new Set(CF.warn.concat(moveInfo.warn))].forEach(w => W.push(w[0].toUpperCase() + w.slice(1))); W.forEach(w => step('aviso: ' + w));
      OUT = { blob: pack0, name: name + '.ablbundle', warn: W, key: keyName(KEY.root, KEY.scale), bpm: S.bpm, cols: Array.from({ length: 8 }, (_, k) => LAY.names.map(a => a && a[k]).find(Boolean) || '').filter(Boolean) }; if (o.quiet) return;
      dialog('<h2>Set de Move listo</h2><p class="note" style="margin:0">«' + esc(name) + '.ablbundle»: súbelo con Move Manager. Comprobado con las reglas del Move'+ (moveInfo ? ' (' + Math.max(1, Math.round(moveInfo.mem)) + ' de 800 MB de muestras)' : '') + '. Tonalidad: ' + keyName(KEY.root, KEY.scale) + '.</p><p class="note" style="margin:0">' + TR.filter(C => C.cells.length).map(C => '<b>' + esc(TRK(C.t).short) + '</b> ' + mvLine(C.PL, C.audio, C.drift)).join('<br>') + '</p>' + '<p class="note" style="margin:0"><b>Máster</b> ' + (MF.mvs.length ? MF.mvs.map(e => esc(DH.RK.DEFS[e.t].n)).join(' y ') + (manM ? ', como los tienes puestos' : ', sacados de «' + esc(m0.preset) + '»') + ', y el limitador.' : 'solo el limitador.') + '</p>' + moveGuide(PT, LAY) + (W.length ? '<ul style="padding-left:18px;margin:0;font-size:12px;line-height:1.4">' + W.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '<div class="bgrp c2"><button id="mvTry">Probar en el Move</button><button id="mvOk" class="on">Hecho</button></div>'); $('mvOk').onclick = closeDlg;
      $('mvTry').hidden = !(window.SH && SH.move && SH.move.probar); $('mvTry').onclick = () => { const sc = k => { for (let t = 0; t < NT; t++) if (SRC[t][k] != null) return SRC[t][k]; return null; };
        SH.move.probar({ data: pack0, name: name + '.ablbundle', cols: Array.from({ length: 8 }, (_, k) => sc(k) == null ? null : LAY.names.map(a => a && a[k]).find(Boolean) || S.scenes[sc(k)].name), col: slotOf(TR[0].t, use[full]), tracks: TRS.map(t => SRC[t].some(x => x != null) && !S.tracks[t].mute ? TRK(t).name : null),
          app: async (k, sec, t) => { const s = t >= 0 ? SRC[t][k] : sc(k); if (s == null) return null; const len = Math.ceil(sec * bpmOf(s) / 60), x = await render({ parts: [{ s, start: 0, len, all: 1 }], beats: len }, Object.assign({ sr: 44100, noNorm: true }, t >= 0 ? { only: t, noMaster: true } : {})); return { sr: 44100, ch: [x[0], x[1]] }; } }); };
    });
    return OUT;
  }
  $('eMove').onclick = moveDialog;

  // ---- Koala, MPC Sample y SP-404MK2: abrir sus proyectos y crear los suyos (maquinas.js, que se carga solo cuando hace falta) ----
  let maqP = null;
  const loadMaq = () => window.DHMAQ ? Promise.resolve(DHMAQ) : maqP || (maqP = new Promise((ok, no) => { const s = document.createElement('script'), t = document.getElementById('maqjs'); if (t) { s.textContent = t.textContent; document.head.appendChild(s); return window.DHMAQ ? ok(DHMAQ) : no(new Error('no se ha podido cargar el módulo de máquinas')); } s.src = 'maquinas.js?v=' + VERSION; s.onload = () => window.DHMAQ ? ok(DHMAQ) : no(new Error('módulo de máquinas dañado')); s.onerror = () => { maqP = null; no(new Error('no se ha podido cargar maquinas.js')); }; document.head.appendChild(s); }));
  async function openMachine(files) {
    const X = await loadMaq(), P = await X.open(files), R = X.toDark(P); if (!R.tracks.some(t => t.pads.some(Boolean))) throw new Error('el proyecto no tiene pads con sonido');
    const N = newState(); N.name = R.name || 'Proyecto importado'; N.bpm = Math.max(40, Math.min(240, R.bpm)); N.scenes = R.scenes.length ? R.scenes : N.scenes; N.mix = ''; N.feel = 'maquina'; N.master.preset = N.master.preset;
    R.tracks.forEach((t, i) => { N.tracks[i] = Object.assign(newTrack('pads', styleOf()), { vol: 0, snd: { pads: t.pads } }); }); for (let i = R.tracks.length; i < 4; i++) N.tracks[i] = newTrack(['drums', 'bass', 'synth', 'keys'][i], styleOf());
    lastSong = { S: JSON.stringify(S), A: AUDIO }; stopAll(); await loadState({ S: N, AUDIO: R.audio }); sel = { s: 0, t: 0 }; save(); show('escenas'); step('abierto de ' + R.origin + ': ' + R.scenes.length + ' patrones, ' + R.tracks.map(t => t.pads.filter(Boolean).length).join('+') + ' pads'); P.warnings.concat(R.warn).forEach(w => step('aviso: ' + w));
    const w = P.warnings.concat(R.warn); dialog('<h2>«' + esc(N.name) + '» abierto</h2><p class="note" style="margin:0">De ' + esc(R.origin || 'una máquina') + ': ' + R.scenes.length + (R.scenes.length === 1 ? ' patrón es ahora una escena' : ' patrones son ahora escenas') + ' y los pads están en ' + (R.tracks.length === 1 ? 'la pista 1' : 'las pistas 1 a ' + R.tracks.length) + (R.tracks.length < 4 ? '. Las demás pistas están libres para bajo, guitarra o sinte' : '') + '.</p>' + (w.length ? '<details><summary>Lo que no es igual (' + w.length + ')</summary><ul style="padding-left:18px;margin:6px 0;font-size:12px;line-height:1.4">' + w.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>' : '') + '<button id="mqOk" class="on">Hecho</button>'); $('mqOk').onclick = closeDlg; return R;
  }
  $('impMaq').onchange = async () => { const f = [...$('impMaq').files]; $('impMaq').value = ''; if (!f.length) return; if (S.scenes.some((_, s) => TRS.some(t => clipOf(s, t))) && !confirm('Se abre en lugar de la canción de ahora (puedes volver a ella desde «Generar»). ¿Seguir?')) return; await busy('Abriendo el proyecto…', async () => { await ensureAudio(); await openMachine(f); $('gBack').hidden = false; }); };
  // ---- Ableton Live y Ableton Move: abrir sus proyectos (dh-open.js) ----
  // ¿el nombre del instrumento es uno de DarkHead? (proyectos exportados desde aquí: vuelve con su propio sonido)
  const abName = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function abKnown(T, want) {
    if (want === 'drums') return !!T.bd || (/^bateri/.test(abName(T.dev)) && !!T.pads && Object.values(T.pads).every(q => /_bat_|_p\d_\d\d_(Bombo|Caja|Rim|Tom|Floor|Hat|Crash|Ride|Campana|Pandereta|Baqueta)/.test((q.zones[0] || {}).file || '')));
    const L = [T.dev, (T.name.split(' · ')[1] || ''), T.name].map(abName).filter(Boolean), hit = (list, f) => { for (const n of L) { const i = list.findIndex(x => abName(f(x)) === n); if (i >= 0) return i; } return -1; }, of = k => ['bass', 'gtr', 'synth', 'keys'].includes(T.g) ? T.g : k; if (T.type !== 'midi' || T.pads) return null; let i;
    if (HAS_BH && (i = hit(BH.PRESETS, p => p.name)) >= 0) return { inst: 'bass', snd: { preset: i, vals: null, cut: 1, atk: 1, rel: 1 } };
    if ((i = hit(DH.SYNTH_PRESETS, p => p.name)) >= 0) return { inst: of('synth') === 'bass' || of('synth') === 'gtr' ? 'synth' : of('synth'), snd: { preset: i, cut: 1, atk: 1, rel: 1 } };
    if (window.DHS) for (const u of ['bass', 'synth', 'keys']) { const P = DHS.of(u[0]); if ((i = hit(P, p => p.n)) >= 0) return { inst: u === 'bass' ? 'bass' : of(u) === 'gtr' || of(u) === 'bass' ? u : of(u), snd: Object.assign({}, sndDefault(u, styleOf()), { lib: 'dhs:' + P[i].id }) }; }
    if ((i = hit(DH.inst.list, p => p.n)) >= 0) { const q = DH.inst.list[i], k = q.u === 'b' ? 'bass' : 'gtr'; return { inst: k, snd: Object.assign({}, sndDefault(k, styleOf()), { lib: 'inst:' + q.id }) }; } return null;
  }
  // al exportar a Live o al Move se apunta la mezcla del proyecto («set:<nombre>»): el archivo no puede llevarla entera, y al volver a abrirlo aquí recupera sus efectos, volúmenes, envíos, máster y vueltas
  const setNote = name => { const { loops, ref, ...R } = JSON.parse(JSON.stringify(S)); return dbPut('projects', 'set:' + abName(name), { S: R, ts: Date.now() }).catch(e => console.warn('[DarkHead] apuntar la mezcla', e)); };
  async function setFind(P) {
    let r = null; try { r = await dbGet('projects', 'set:' + abName(P.name)); if (!r) { const k = ((await dbKeys('projects')) || []).filter(x => String(x).startsWith('p:') && abName(String(x).slice(2)) === abName(P.name))[0]; if (k) { const x = await dbGet('projects', k); r = x && x.S ? { S: x.S } : null; } } } catch (e) { console.warn('[DarkHead] buscar la mezcla', e); } if (!r || !r.S || !r.S.scenes) return null;
    // tiene que ser la misma canción: casi todas las notas de bajo, guitarra o teclas están en el proyecto apuntado
    const A = new Set(); r.S.scenes.forEach(sc => { for (const k in sc.clips) (sc.clips[k].notes || []).forEach(n => A.add(Math.round(n.t * 8) + ':' + n.p)); }); let c = 0, t = 0; P.tracks.forEach(T0 => { if (T0.type === 'midi' && !['drums', 'hit'].includes(T0.g)) T0.all.forEach(q => (q.notes || []).forEach(n => { t++; if (A.has(Math.round(n.t * 8) + ':' + n.p)) c++; })); }); return !t || c / t > 0.6 ? r.S : null;
  }
  // la tonalidad que mejor encaja con las notas, si el proyecto no la trae puesta
  function abKey(P, view) {
    if (P.root != null && P.scale != null && (P.move || P.root || P.scaleId)) return { root: P.root, scale: P.scale }; const h = new Float64Array(12); P.tracks.forEach(t => { if (t.type === 'midi' && !['drums', 'hit'].includes(t.g) && !t.mute) t.all.forEach(c => c.notes.forEach(n => { h[((n.p % 12) + 12) % 12] += Math.min(4, n.d); })); }); const T0 = h.reduce((a, b) => a + b, 0); if (!T0) return { root: S.root, scale: S.scale };
    let b = null; for (let r = 0; r < 12; r++) for (const k of [0, 1, 2, 3, 5, 6]) { const q = DH.SCALES[k].st.reduce((a, i) => a + h[(r + i) % 12], 0) / T0 + 0.25 * h[r] / T0 + 0.08 * h[(r + 7) % 12] / T0 - k * 0.002; if (!b || q > b.q) b = { q, root: r, scale: k }; } return b;
  }
  const abAsk = () => { dialog('<h2>Abrir un proyecto de Ableton</h2><p class="note" style="margin:0"><b>Live</b>: elige la carpeta del proyecto, o un .zip con ella. Con solo el .als se abren las notas, pero no los audios.<br><b>Move</b>: elige el .ablbundle (en Move Manager, «Download»).</p><div class="grow"><button id="abF" class="on">Elegir archivos (.als, .zip, .ablbundle)</button>' + (MOBILE ? '' : '<button id="abD">Elegir la carpeta del proyecto de Live</button>') + '<button id="abNo">Cancelar</button></div>'); $('abNo').onclick = closeDlg; $('abF').onclick = () => { closeDlg(); $('impAb').click(); }; if ($('abD')) $('abD').onclick = () => { closeDlg(); $('impAbD').click(); }; };
  $('mImpAb').onclick = abAsk; let abBox = null, abMore = null;
  for (const id of ['impAb', 'impAbD']) $(id).onchange = async () => { const f = [...$(id).files]; $(id).value = ''; if (!f.length) { abMore = null; return; } const more = abMore; abMore = null; await busy('Leyendo el proyecto…', async () => { if (more) { const n = abBox.sets.length; await DH.open.addFiles(abBox, f); abBox.sets.length = n; } else { abBox = await DH.open.addFiles(DH.open.box(), f); if (!abBox.sets.length) throw new Error('No hay ningún proyecto de Ableton entre lo que has elegido: hace falta el .als o el .ablbundle'); } }); if (abBox && abBox.sets.length) await abOpen(more); };
  async function abOpen(keep) {
    let P = keep && keep.P; if (!P) await busy('Leyendo el proyecto…', async () => { await DH.inst.index().catch(() => {}); P = await DH.open.read(abBox, 0); P.mine = await setFind(P); }); if (!P) return; if (!P.tracks.some(t => t.all.length)) return toast('El proyecto no tiene clips con notas ni audio'); abDialog(P, keep && keep.plan, keep);
  }
  function abDialog(P, plan, keep) {
    const O = DH.open, NK = { drums: 'batería', hit: 'percusión', bass: 'bajo', gtr: 'guitarra', synth: 'sinte', keys: 'teclas', loop: 'audio', voz: 'voz' }, arr = O.hasArr(P), ses = O.hasSes(P); let view = plan ? plan.view : P.move || !arr ? 'ses' : 'arr', SC = []; const mk = () => { plan = O.plan(P, view, abKnown); }; if (!plan) mk(); const K = keep && keep.key || abKey(P); let fx = keep && keep.fx != null ? keep.fx : null;
    const ownFx = () => plan.kind.some((k, i) => k && k !== 'own' && k !== 'loop' && Object.values(plan.map).includes(i));
    dialog('<h2>«' + esc(P.name) + '»</h2><p class="note" style="margin:0" id="abI"></p>' + (P.list.length > 1 ? '<label class="f">Proyecto<select id="abP">' + P.list.map((n, i) => '<option value="' + i + '">' + esc(n) + '</option>').join('') + '</select></label>' : '') + (arr && ses ? '<label class="f">Qué se abre<select id="abV"><option value="arr">El Arrangement (la canción en orden)</option><option value="ses">Session (los clips por escenas)</option></select></label>' : '') +
      '<div class="absec">Qué va en cada pista de DarkHead</div><div id="abT" class="abt"></div><div class="absec">Con qué suena</div><div id="abS" class="abt"></div><p class="note" id="abM" style="margin:0"></p>' + '<div class="row"><label class="f sm">Tono<select id="abR">' + DH.NOTA.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') + '</select></label><label class="f">Escala<select id="abC">' + DH.SCALES.map((x, i) => '<option value="' + i + '">' + x.name + '</option>').join('') + '</select></label></div><label class="f" id="abXl">Efectos de los sonidos de DarkHead<select id="abX"><option value="">Sin efectos</option>' + DH.STYLES.map(s => '<option value="' + s.id + '">Como en ' + esc(s.name) + '</option>').join('') + '</select></label><div class="bgrp c2"><button id="abNo">Cancelar</button><button id="abOk" class="on">Abrir</button></div>');
    $('abR').value = K.root; $('abC').value = K.scale; if (P.mine) $('abX').prepend(new Option('Los que tenía en DarkHead', 'own')); $('abX').value = fx == null ? (P.mine ? 'own' : '') : fx; if ($('abV')) { $('abV').value = view; $('abV').onchange = () => { view = $('abV').value; mk(); paint(); }; } if ($('abP')) { $('abP').value = P.k || 0; $('abP').onchange = async () => { const k = +$('abP').value; closeDlg(); await busy('Leyendo el proyecto…', async () => { P = await O.read(P.box, k); P.k = k; P.mine = await setFind(P); }); abDialog(P); }; }
    const lack = () => { const m = new Set(), p = new Set(), q2 = new Set(); P.tracks.forEach(t => { const d = plan.map[t.id]; if (d === -1 || !O.inView(t, view)) return; const own = d === 'voz' || ['own', 'loop'].includes(plan.kind[d]); if (!own && (abKnown(t) || abKnown(t, 'drums'))) return; O.samplesOf(t).forEach(f => { if (!P.box.find(f) && !own) q2.add(f); else if (!P.box.find(f)) (t.all.some(c => c.audio && c.audio.file === f && c.audio.pack) || (t.zones || Object.values(t.pads || {}).flatMap(q => q.zones)).some(z => z.file === f && z.pack) ? p : m).add(f.split('/').pop()); }); }); return [m, p, q2]; };
    function paint() {
      const use = P.tracks.filter(t => O.inView(t, view)), ids = use.filter(t => plan.map[t.id] !== -1).map(t => t.id); try { SC = O.scenes(P, view, ids); } catch (e) { SC = []; } const b = SC.reduce((a, s) => a + s.len * s.reps, 0);
      $('abI').textContent = P.origin.replace(/^(Ableton Live [\d.]+).*/, '$1') + ' · ' + String(Math.round(P.bpm * 10) / 10).replace('.', ',') + ' BPM · ' + SC.length + (SC.length === 1 ? ' escena' : ' escenas') + (view === 'arr' ? ' · ' + Math.round(b / 4) + ' compases' : '');
      const h = $('abT'); h.replaceChildren(); use.forEach(t => { const w = document.createElement('label'), n = document.createElement('span'), e = document.createElement('select'); n.innerHTML = '<b></b><small></small>'; n.firstChild.textContent = t.name; n.lastChild.textContent = NK[t.g] + (t.type === 'midi' ? ' · ' + t.n + ' notas' : '') + (t.mute ? ' · silenciada' : ''); for (let k = 0; k < 4; k++) if (k || !['loop', 'voz'].includes(t.g)) e.append(new Option('Pista ' + (k + 1), k)); if (t.type === 'audio' && view === 'arr') e.append(new Option('Voz', 'voz')); e.append(new Option('No va', -1)); e.value = plan.map[t.id]; e.setAttribute('aria-label', t.name); e.onchange = () => { const v = e.value; if (v === 'voz') for (const k in plan.map) if (plan.map[k] === 'voz') plan.map[k] = -1; plan.map[t.id] = v === 'voz' ? v : +v; fix(); paint(); }; w.append(n, e); w.classList.toggle('off', plan.map[t.id] === -1); h.append(w); });
      const g = $('abS'); g.replaceChildren(); let bad = ''; for (let k = 0; k < 4; k++) { const L = use.filter(t => plan.map[t.id] === k); if (!L.length) continue; const au = L.some(t => t.type === 'audio'), mi = L.some(t => t.type === 'midi'); if (au && mi) bad = 'En la pista ' + (k + 1) + ' hay notas y audio: no se pueden juntar. Pasa una a otra pista.'; const w = document.createElement('label'), n = document.createElement('span'), e = document.createElement('select'); n.innerHTML = '<b>Pista ' + (k + 1) + '</b><small></small>'; n.lastChild.textContent = L.map(t => t.name).join(' + '); for (const [v, x, ok] of opts(k, L, au)) { const o = new Option(x, v); o.disabled = !ok; e.append(o); } e.value = plan.kind[k]; if (e.selectedIndex < 0) { e.selectedIndex = 0; plan.kind[k] = e.value; } e.setAttribute('aria-label', 'Sonido de la pista ' + (k + 1)); e.onchange = () => { plan.kind[k] = e.value; paint(); }; w.append(n, e); g.append(w); }
      const [m, p, q2] = lack(), M = $('abM'); M.replaceChildren(); const say = (t, c) => { const d = document.createElement('div'); d.textContent = t; if (c) d.className = c; M.append(d); }; if (bad) say(bad, 'abw'); if (m.size) { say((m.size === 1 ? 'Falta 1 archivo de audio: ' : 'Faltan ' + m.size + ' archivos de audio: ') + [...m].slice(0, 4).join(', ') + (m.size > 4 ? '…' : '') + '.', 'abw'); } else if (q2.size) say('Para que suene con sus propios sonidos hacen falta los audios del proyecto (' + q2.size + ').'); if (m.size || q2.size) { const w = document.createElement('div'); w.className = 'bgrp c2'; const more = id => { abMore = { P, plan, key: { root: +$('abR').value, scale: +$('abC').value }, fx: $('abX').value }; $(id).click(); }; for (const [t, id] of MOBILE ? [['Añadir los audios…', 'impAb']] : [['Añadir archivos…', 'impAb'], ['Añadir carpeta…', 'impAbD']]) { const q = document.createElement('button'); q.textContent = t; q.onclick = () => more(id); w.append(q); } if (MOBILE) w.classList.remove('c2'); M.append(w); }
      if (p.size) say(p.size + (p.size === 1 ? ' sonido es de fábrica' : ' sonidos son de fábrica') + ' de ' + (P.move ? 'Move' : 'Live') + ' y no va en el proyecto: ' + [...p].slice(0, 3).join(', ') + (p.size > 3 ? '…' : '') + '. ' + (P.move ? 'Pon esa pista con un sonido de DarkHead.' : 'En Live, «Archivo › Colectar todo y guardar» los mete en la carpeta.'));
      const no = use.filter(t => plan.map[t.id] === -1 && !t.mute); if (no.length) say('No van: ' + no.map(t => t.name).join(', ') + '. Para juntar dos pistas, ponlas en el mismo número.'); $('abXl').hidden = !ownFx(); $('abOk').disabled = !!bad || !ids.length;
    }
    const opts = (k, L, au) => { if (au) return [['loop', 'Loop de audio', 1]]; const f = L.some(t => O.found(P, t) > 0), o = [['own', 'Sus propios sonidos (pads)', f]]; if (k === 0) o.push(['drums', 'Batería de DarkHead', 1]); else { const kn = L.length === 1 && abKnown(L[0]); if (kn) o.unshift([kn.inst, L[0].dev && abName(L[0].name).indexOf(abName(L[0].dev)) < 0 && !/Sampler|Simpler/.test(L[0].dev) ? L[0].dev : (L[0].name.split(' · ')[1] || L[0].dev), 1]); for (const [v, x] of [['bass', 'Bajo de DarkHead'], ['gtr', 'Guitarra de DarkHead'], ['synth', 'Sinte de DarkHead'], ['keys', 'Teclas de DarkHead']]) if (!kn || kn.inst !== v) o.push([v, x, 1]); } return o; };
    const fix = () => { for (let k = 0; k < 4; k++) { const L = P.tracks.filter(t => plan.map[t.id] === k && O.inView(t, view)); if (!L.length) { plan.kind[k] = null; continue; } const o = opts(k, L, L.some(t => t.type === 'audio')).filter(x => x[2]).map(x => x[0]); if (!o.includes(plan.kind[k])) { const g = L[0].g; plan.kind[k] = o.includes(g) ? g : o[0]; } } }; fix(); paint();
    $('abNo').onclick = closeDlg; $('abOk').onclick = async () => { const o = { root: +$('abR').value, scale: +$('abC').value, fx: ownFx() ? $('abX').value : '' }; if (S.scenes.some((_, s) => TRS.some(t => clipOf(s, t))) && !confirm('Se abre en lugar de la canción de ahora (puedes volver a ella desde «Generar»). ¿Seguir?')) return; closeDlg(); let R = null; await busy('Abriendo «' + P.name + '»…', async prog => { await ensureAudio(); R = await abBuild(P, plan, o, prog); }); if (R) abDone(P, R); };
  }
  async function abBuild(P, plan, o, prog) {
    let n = 0; const base = Date.now().toString(36), R = await DH.open.build(P, plan, { prog: (f, t) => prog(f * 0.9, t), id: () => base + (n++) }), N = newState(), own = o.fx === 'own' ? P.mine : null, st = DH.STYLES.find(x => x.id === (own ? own.style : o.fx || S.style)) || styleOf(), inV = k => P.tracks.filter(t => plan.map[t.id] === k && DH.open.inView(t, plan.view));
    N.name = P.name.slice(0, 60); N.bpm = Math.max(40, Math.min(240, Math.round(P.bpm * 10) / 10)); N.style = st.id; N.root = o.root; N.scale = o.scale; N.scenes = R.scenes; N.mix = ''; N.feel = 'maquina'; N.loops = R.loops; let bal = false; const D0 = ['drums', 'bass', 'synth', 'keys'], keepV = {};
    for (let k = 0; k < 4; k++) { const L = inV(k), kd = L.length ? plan.kind[k] : null, v = L.length ? Math.max(...L.map(t => t.vol)) : 0, pan = L.length === 1 ? Math.max(-1, Math.min(1, L[0].pan)) : 0, vol = Math.round(Math.max(-36, Math.min(6, v)) * 2) / 2;
      if (!kd) { N.tracks[k] = newTrack(D0[k], st); continue; } if (kd === 'own') N.tracks[k] = Object.assign(newTrack('pads', st), { vol, pan, snd: { pads: R.pads[k] } }); else if (kd === 'loop') N.tracks[k] = Object.assign(newTrack('loop', st), { vol, pan }); else { const kn = k && L.length === 1 && abKnown(L[0]); N.tracks[k] = newTrack(kn && kn.inst === kd ? kn.inst : kd, st); if (kn && kn.inst === kd) { N.tracks[k].snd = kn.snd; if (!P.move && !o.fx) { keepV[k] = [Math.round(Math.max(-36, Math.min(6, v - (DH.live.CAL[kd] || 0))) * 2) / 2, pan]; continue; } } bal = true; continue; } keepV[k] = [vol, pan]; }
    if (bal) applyMixPreset(N, DH.STYLE_MIX[st.id]); if (!o.fx) { N.tracks.forEach(t => { t.fx = fx0(); }); N.master = { preset: '', vol: 0, push: 0, ceil: -1 }; } N.mix = o.fx ? N.mix : ''; for (const k in keepV) { N.tracks[k].fx = fx0(); [N.tracks[k].vol, N.tracks[k].pan] = keepV[k]; }
    if (P.move) for (let k = 0; k < 4; k++) if (inV(k).length && inV(k).every(t => t.mute)) N.tracks[k].mute = true;
    if (own) {   // la mezcla con la que se exportó
      for (let k = 0; k < 4; k++) { const q = own.tracks[k], n = N.tracks[k], sk = x => x === 'keys' ? 'synth' : x; if (!inV(k).length || !q || sk(q.inst) !== sk(n.inst)) continue; n.inst = q.inst; for (const f of ['vol', 'pan', 'mute', 'fx']) if (q[f] != null) n[f] = q[f]; if (!['pads', 'loop'].includes(q.inst)) n.snd = q.snd; }
      for (const f of ['sends', 'master', 'mix']) if (own[f] != null) N[f] = own[f]; if (plan.kind[0] === 'drums' && own.drums) N.drums = own.drums;
      if (plan.view === 'ses') N.scenes.forEach(x => { const q = own.scenes.find(y => y.name === x.name); if (q) { x.reps = q.reps || 1; if (q.v) x.v = q.v; } }); if (!R.voz && plan.view === 'ses' && own.voces && own.voces.length && await dbGet('projects', 'ref:' + own.voces[0].id)) { N.voces = own.voces; if (own.voz) N.voz = own.voz; } bal = false;
    }
    const bd = inV(0)[0]; if (!own && plan.kind[0] === 'drums' && bd) { const kit = bd.kit, nm = abName(bd.dev).replace(/^bateria /, ''), set = Object.keys(DH.KITSETS).find(k => abName(k).replace(/\s*\(.*/, '') === nm || abName(k).replace(/^maquina /, '') === nm); const base2 = set ? DH.KITSETS[set] : kit || null; if (base2) { DH.PIECES.forEach(p => { N.drums.kit[p.id] = base2[p.id] || DH.BD_KITS[p.id][0]; }); if (set) N.drums.kitName = set; N.drums.keep = true; } }
    if (R.voz) { const v = R.voz, id = 'r' + base; await dbPut('projects', 'ref:' + id, { voz: { sr: v.sr, ch: v.ch.map(i16) } }); N.voces = [{ id, name: v.name, barT: v.barT.map(t => Math.round(t * 1e5) / 1e5), bars: v.barT.length - 1 }]; N.scenes.forEach((sc, i) => { sc.v = v.sc[i][1] ? [v.sc[i][0], v.sc[i][1], id] : [0, 0]; }); N.voz = { on: 1, vol: Math.round(v.vol * 2) / 2, pan: v.pan, mute: false, solo: false, ms: 0 }; if (own && own.voz) for (const f of ['vol', 'pan', 'fx', 'mute', 'ms']) { if (own.voz[f] != null) N.voz[f] = own.voz[f]; } else if (!o.fx) N.voz.fx = fx0(); }
    lastSong = { S: JSON.stringify(S), A: AUDIO }; stopAll(); await loadState({ S: N, AUDIO: R.audio }); sel = { s: 0, t: 0 }; $('gBack').hidden = false; if (bal) try { await autoLevel(f => prog(0.9 + f * 0.1, 'volúmenes')); const K = Object.keys(keepV).filter(k => !S.tracks[k].mute); if (K.length) { const d = K.reduce((x, k) => x + S.tracks[k].vol - keepV[k][0], 0) / K.length; S.tracks.forEach((t, k) => { t.vol = keepV[k] ? keepV[k][0] : Math.round(Math.max(-36, Math.min(6, t.vol - d)) * 2) / 2; }); applyMix(); } } catch (e) { console.warn('[DarkHead] niveles', e); }
    save(); show('escenas'); renderGrid(); return R;
  }
  function abDone(P, R) {
    step('abierto de ' + P.origin + ': ' + R.scenes.length + ' escenas, ' + S.tracks.map(t => t.inst).join('+') + ', ' + R.loops.length + ' loops' + (R.voz ? ', voz' : '')); R.warn.forEach(w => step('aviso: ' + w));
    dialog('<h2>«' + esc(S.name) + '» abierto</h2><p class="note" style="margin:0">' + R.scenes.length + (R.scenes.length === 1 ? ' escena' : ' escenas') + '. ' + TRS.filter(t => S.scenes.some((_, s) => clipOf(s, t))).map(t => '<b>' + (t + 1) + '</b> ' + esc(isLoopT(t) ? 'Loop' : isPads(t) ? 'Pads' : isDr(t) ? 'Batería' : TRK(t).name + ' (' + sndName(t) + ')')).join(' · ') + (R.voz ? ' · <b>Voz</b>' : '') + '.</p>' + (R.warn.length ? '<details' + (R.warn.some(w => /^Falta/.test(w)) ? ' open' : '') + '><summary>Lo que no es igual (' + R.warn.length + ')</summary><ul style="padding-left:18px;margin:6px 0;font-size:12px;line-height:1.4">' + R.warn.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>' : '') + '<button id="mqOk" class="on">Hecho</button>'); $('mqOk').onclick = closeDlg;
  }
  // la canción en pads de 16 en 16: batería, instrumentos afinados nota a nota, pads y loops ya con sus efectos
  async function machineBank(max, prog) {
    const use = S.scenes.map((_, s) => s).filter(s => TRS.some(t => clipOf(s, t))), D = { name: S.name && S.name !== 'Sin título' ? S.name : 'DarkHead', bpm: S.bpm, pads: [], pats: use.map(s => ({ name: S.scenes[s].name, bpm: bpmOf(s), beats: sceneBeats(s), notes: [] })) }, W = []; if (!use.length) return null; await ensureAudio(); await prepareAll(use);
    const act = TRS.filter(t => use.some(s => clipOf(s, t))), solo = S.tracks.some(x => x.solo); let base = 0, lost = 0, fold = 0; const room = Math.floor(max / act.length / 16) * 16, G = (L, R) => { let e = L.length - 1; while (e > 480 && Math.abs(L[e]) < 2e-4 && Math.abs(R[e]) < 2e-4) e--; const f = Math.min(e >> 1, 240), o = [L, R].map(x => { const y = x.slice(0, e + 1); for (let j = 0; j < f; j++) y[e - j] *= j / f; return y; }); return o; };
    for (const [ti, t] of act.entries()) {
      const tr = S.tracks[t], k = kindOf(t), slot = new Map(); prog(ti / act.length, TRK(t).name); if (tr.mute || (solo && !tr.solo)) { continue; }
      const cnt = new Map(); use.forEach(s => { const c = clipOf(s, t); if (c && c.notes) for (const n of c.notes) if (n.t < clipBeats(c)) { const p = k === 'drums' ? DH.ALIAS[n.p] || n.p : n.p; cnt.set(p, (cnt.get(p) || 0) + 1); } }); const cap = Math.max(16, room), put = (p, o) => { const i = base + slot.size; slot.set(p, i); D.pads.push(Object.assign({ i }, o)); };
      if (k === 'loop') { for (const [pi, s] of use.entries()) { if (!clipOf(s, t) || slot.size >= cap) { if (clipOf(s, t)) lost++; continue; } const b = sceneBeats(s), id = JSON.stringify(clipOf(s, t)) + '|' + bpmOf(s) + '|' + b; if (!slot.has(id)) { const x = await render({ parts: [{ s, start: 0, len: b, all: 1 }], beats: b }, { only: t, noVol: true, exact: true, noNorm: true, sr: 48000 }); put(id, { name: S.scenes[s].name + ' ' + (loopById(clipOf(s, t).loop) || {}).name, ch: x, sr: 48000, v: tr.vol, pan: tr.pan, mute: 8 }); } D.pats[pi].notes.push({ i: slot.get(id), t: 0, d: b - 0.02, v: 1 }); } }
      else {
        const cells = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, cap).map(x => x[0]).sort((a, b) => a - b); if (!cells.length) continue;
        if (k === 'drums' || k === 'pads') { const len = 3.2, sp = spb(), x = await render({ parts: [], beats: cells.length * len / sp }, { only: t, noVol: true, exact: true, noNorm: true, sr: 48000, notes: cells.map((p, i) => ({ t: i * len / sp, d: (k === 'pads' ? len - 0.2 : 0.25) / sp, p, v: 0.9 })) }); cells.forEach((p, i) => { const a = Math.round(i * len * 48000), n = Math.round((len - 0.05) * 48000), c = G(x[0].slice(a, a + n), x[1].slice(a, a + n)), pi = DH.pieceOfNote(p), q = k === 'pads' ? (tr.snd.pads || [])[p - 36] : null; put(p, { name: k === 'pads' ? (q && q.n) || 'Pad' : DH.NOTE_NAMES[p] || 'Nota ' + p, ch: c, sr: 48000, v: tr.vol, pan: tr.pan, mute: k === 'pads' ? (q && q.c) || 0 : [8, 9].includes(pi) ? 1 : 0, gate: k === 'pads' && q && q.g }); }); }
        else { const mono = isMonoT(t), durs = new Map(); use.forEach(s => { const c = clipOf(s, t); if (c && c.notes) for (const n of c.notes) durs.set(n.p, Math.max(durs.get(n.p) || 0, n.d * 60 / bpmOf(s))); }); const sp = spb(), lens = cells.map(p => Math.max(0.25, Math.min(4, durs.get(p) || 1))), tail = k === 'bass' ? 0.35 : 1.5; let at = 0; const st = lens.map(l => { const a = at; at += l + tail + 0.1; return a; }), x = await render({ parts: [], beats: at / sp }, { only: t, noVol: true, exact: true, noNorm: true, sr: 48000, notes: cells.map((p, i) => ({ t: st[i] / sp, d: lens[i] / sp, p, v: 0.85 })) }); cells.forEach((p, i) => { const a = Math.round(st[i] * 48000), n = Math.round((lens[i] + tail) * 48000); put(p, { name: TRK(t).short + ' ' + DH.noteName(p), ch: G(x[0].slice(a, a + n), x[1].slice(a, a + n)), sr: 48000, v: tr.vol, pan: tr.pan, mute: mono ? 4 + t : 0, gate: true }); }); }
        const near = p => { if (slot.has(p)) return slot.get(p); let b = null, bd = 99; for (const q of cells) { const d = Math.abs(q - p) % 12 === 0 ? Math.abs(q - p) / 100 : Math.abs(q - p); if (d < bd) { bd = d; b = q; } } if (k === 'drums' || k === 'pads') { lost++; return -1; } fold++; return slot.get(b); };
        for (const n of notesOver(t, { parts: use.map((s, i) => ({ s, start: i * 10000, len: sceneBeats(s), all: 1 })) })) { const pi = Math.floor(n.t / 10000), i = near(k === 'drums' ? DH.ALIAS[n.p] || n.p : n.p), tt = n.t - pi * 10000; if (i >= 0 && tt < D.pats[pi].beats) D.pats[pi].notes.push({ i, t: tt, d: Math.max(0.05, Math.min(n.d, D.pats[pi].beats - tt)), v: n.v }); }
      }
      base += Math.max(16, Math.ceil(slot.size / 16) * 16); if (base >= max) break;
    }
    let pk = 0; for (const p of D.pads) for (const c of p.ch) for (let i = 0; i < c.length; i += 3) pk = Math.max(pk, Math.abs(c[i])); if (pk > 0.98) { const g = 0.95 / pk; for (const p of D.pads) p.ch.forEach(c => { for (let i = 0; i < c.length; i++) c[i] *= g; }); }
    if (S.scenes.some(sc => Object.values(sc.clips).some(c => c.laps || hasCond(c)))) W.push('Los clips y las notas que solo suenan en algunas vueltas: aquí suenan siempre'); if (lost) W.push(lost + ' golpes no caben en los pads'); if (fold) W.push(fold + ' notas van a otra octava: hay más notas distintas que pads'); if (hasVoz()) W.push('La voz no va: expórtala como WAV'); D.warn = W; return D;
  }
  async function exportMachine(kind) {
    const N = { koala: 'Koala', mpc: 'MPC Sample', sp: 'SP-404MK2' }[kind];
    await busy('Creando el proyecto de ' + N + '…', async prog => {
      const X = await loadMaq(), D = await machineBank({ koala: 64, mpc: 128, sp: 160 }[kind], f => prog(f * 0.9, 'sonidos')); if (!D || !D.pads.length) return toast('No hay nada que exportar'); prog(0.93, 'escribiendo'); const r = await X[{ koala: 'toKoala', mpc: 'toMpc', sp: 'toSp' }[kind]](D), W = (r.warn || []).concat(D.warn); dl(r.blob, r.name); step(N + ': ' + D.pads.length + ' pads, ' + D.pats.length + ' patrones'); W.forEach(w => step('aviso: ' + w));
      const how = { koala: 'Ábrelo con Koala (en el móvil: compartir o «abrir con» Koala).', mpc: 'Descomprime y copia la carpeta en «MPC-Sample/Projects» de la tarjeta, o ábrelo en MPC-Head y envíalo por USB.', sp: 'Ábrelo en SP Live Head y envíalo a la SP, o copia PROJECT_01 en la carpeta IMPORT de la tarjeta.' }[kind];
      dialog('<h2>Proyecto de ' + N + ' listo</h2><p class="note" style="margin:0">' + D.pads.length + ' pads y ' + D.pats.length + (D.pats.length === 1 ? ' patrón' : ' patrones') + ' en «' + esc(r.name) + '». ' + how + '</p>' + (W.length ? '<ul style="padding-left:18px;margin:0;font-size:12px;line-height:1.4">' + W.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '<button id="mqOk" class="on">Hecho</button>'); $('mqOk').onclick = closeDlg;
    });
  }
  $('eKoala').onclick = () => exportMachine('koala'); $('eMpc').onclick = () => exportMachine('mpc'); $('eSp').onclick = () => exportMachine('sp');

  // ---- Ableton Live 12: proyecto .als ----
  //  · batería: pista MIDI con el plugin Bedroom Drummer (kit de cada pieza puesto) y otra igual con Drum Rack y las muestras; suena una de las dos
  //  · bajo, sinte y teclas: Sampler con una muestra cruda por nota y los efectos con dispositivos de Live; las notas se pueden editar
  //  · loops: audio · voz: pista vacía preparada · además, el audio de DarkHead de cada pista (silenciado) para comparar
  function liveMiss() {   // lo que Live no tiene igual: para que no falte sin avisar
    const m = []; TRS.forEach(t => { const fx = S.tracks[t].fx; MVF.live(fx).forEach(e => { if (e.t === 'm_ero' || (e.t === 'm_filt' && ((e.p || {}).lfo || (e.p || {}).env || (e.p || {}).ty === 3))) m.push(TRK(t).name + ': ' + DH.RK.DEFS[e.t].n); }); if (DH.rackOn(fx)) for (const e of fx.rack) if (e.on) { const n = DH.RK.DEFS[e.t].n, q = e.p; if (e.t === 'fzh' || e.t === 'desk' || e.t === 'dees' || (e.t === 'nolin' && q.m === 1) || (e.t === 'ring' && q.m === 1) || (e.t === 'gate' && ![0, 1, 2, 6].includes(q.pat)) || (e.t === 'spi' && q.rnd) || (e.t === 'tape' && (q.wow || q.his)) || (e.t === 'oct' && q.fz) || (e.t === 'flan' && q.m === 2)) m.push(TRK(t).name + ': ' + n); } });
    if (S.drums.piece.some(p => p.lay > 0)) m.push('Batería: la capa de sinte bajo el bombo o la caja'); if (hasVoz() && ((S.voz.fx || {}).rack || []).some(e => e.on && e.t === 'fzh')) m.push('Voz: FuzzHead'); if (S.scenes.some(s => s.sw)) m.push('Batería: el golpe al revés del final de escena');
    return m.length ? '8. Sin equivalente exacto en Live (escúchalo en la pista «Audio DarkHead» y úsala si lo necesitas):\n   - ' + m.join('\n   - ') + '\n' : '';
  }
  async function exportLive(opts) {
    opts = opts || {}; const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar');
    const name = (opts.name || prompt('Nombre del proyecto de Ableton Live:', S.name && S.name !== 'Sin título' ? S.name : 'DarkHead') || '').trim().replace(/[\\/:*?"<>|]+/g, '-'); if (!name) return;
    let res = null;
    await busy('Creando el proyecto de Ableton Live…', async prog => {
      await ensureAudio(); await prepareAll(A.parts.map(p => p.s));
      const LV = DH.live, files = [], tag = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 24) || 'DarkHead', COL = [14, 24, 20, 3, 1], use = TRS.filter(t => A.parts.some(p => clipOf(p.s, t))), tot = use.length * 2;
      let done = 0; const step1 = (f, t) => prog((done + f) / tot, t);
      const TM = tempoMap(A), add = (file, ch, sr, bpm) => { const d = LV.wav16(ch, sr); files.push({ name: file, data: d }); return { file, bytes: d.length, frames: ch[0].length, sr, bpm: bpm || S.bpm }; };
      // un audio que va con toda la canción: una marca en cada cambio de tempo
      const whole = x => { const end = x.frames / x.sr, g = TM.L[TM.L.length - 1], beats = g.b + (end - g.t) * g.bpm / 60; if (!TM.fixed) x.warp = TM.L.map(q => [q.t, q.b]).concat([[end, beats]]); else x.bpm = TM.L[0].bpm; return { sample: x, beats }; };
      const scenes = A.parts.map(p => ({ name: S.scenes[p.s].name, beats: sceneBeats(p.s), start: p.start, len: p.len, bpm: bpmOf(p.s), own: !!S.scenes[p.s].bpm })), tracks = [];
      const clipsOf = t => { const o = {}; A.parts.forEach((p, i) => { const c = flatM(clipOf(p.s, t)); if (c && !c.loop && c.notes.length) { const L = clipBeats(c); o[i] = { mv: mvOf(c), name: S.scenes[p.s].name, loop: L, spans: lapSpans(c, p), notes: c.notes.filter(n => n.t < L).map(n => ({ t: Math.max(0, Math.min(L - 0.01, n.t + offOf(t, n) + (isDr(t) ? ((S.drums.piece[DH.pieceOfNote(n.p)] || {}).lag || 0) / 1000 / spb() : 0))), d: Math.min(n.d, L - n.t), p: isDr(t) ? DH.ALIAS[n.p] || n.p : n.p, v: n.v })) }; } }); return o; };
      const raw1 = [];
      for (const t of use) {
        const tr = S.tracks[t], R = TRK(t), base = { color: COL[t], kind: kindOf(t), fx: tr.fx, vol: tr.vol, pan: tr.pan };
        if (isPads(t)) {
          const clips = clipsOf(t), P = tr.snd.pads || [], used = [...new Set(Object.values(clips).flatMap(c => c.notes.map(n => n.p)).concat(P.map((x, i) => x ? 36 + i : -1)))].filter(p => P[p - 36]).sort((a, b) => a - b), pads = [];
          for (const p of used) { const q = P[p - 36], b = DH.inst.padBuffer(q, AUDIO); if (!b) continue; pads.push({ note: p, name: (q.n || 'Pad ' + (p - 35)).slice(0, 30), zones: [{ sample: add(tag + '_pads' + (t + 1) + '_' + String(p - 35).padStart(2, '0') + '.wav', Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), b.sampleRate), vlo: 1, vhi: 127 }], vel: 0.75, vol: (q.v || 0) - (b.numberOfChannels === 1 ? 3 : 0), pan: q.pan || 0, pitch: q.p || 0, choke: q.c || 0 }); }
          if (pads.length) tracks.push(Object.assign({}, base, { type: 'midi', name: R.name, drum: 1, device: { type: 'rack', pads }, clips, mute: tr.mute }));
        } else if (t === 0) {
          const clips = clipsOf(0), used = [...new Set(Object.values(clips).flatMap(c => c.notes.map(n => n.p)))].filter(p => DH.pieceOfNote(p) >= 0).sort((a, b) => a - b), pads = [];
          for (const p of used) {
            const pi = DH.pieceOfNote(p), pc = S.drums.piece[pi], m = drums.mapsFor(DH.PIECES[pi].id), zones = []; let vel = 0;
            const layers = drums.src === 'bd' && drums.hasPack() ? drums.sel(m.close, p) : null, room = m.room && S.drums.room > 0.01 ? drums.sel(m.room, p) : null;
            const get = async r => { try { return await drums.decode(r); } catch (e) { return null; } };
            if (layers) for (const [i, Y] of layers.entries()) {
              const bc = await get(Y.rrs[0]); if (!bc) continue; const mid = (Y.vlo + Y.vhi) / 2, rl = room && room.reduce((a, b) => Math.abs((b.vlo + b.vhi) / 2 - mid) < Math.abs((a.vlo + a.vhi) / 2 - mid) ? b : a), br = rl ? await get(rl.rrs[0]) : null;
              const n = Math.max(bc.length, br ? br.length : 0), ch = [new Float32Array(n), new Float32Array(n)], mix = (b, g) => { for (let c = 0; c < 2; c++) { const d = b.getChannelData(Math.min(c, b.numberOfChannels - 1)); for (let j = 0; j < d.length; j++) ch[c][j] += d[j] * g; } }; mix(bc, m.room ? 1 : 0.63); if (br) mix(br, S.drums.room * 1.4);
              let e = n - 1; while (e > 2205 && Math.abs(ch[0][e]) < 3e-4 && Math.abs(ch[1][e]) < 3e-4) e--; if (e < n - 1) for (let c = 0; c < 2; c++) { ch[c] = ch[c].slice(0, e + 1); for (let j = 0; j < 441; j++) ch[c][e - j] *= j / 441; }
              const s = add(tag + '_bat_' + p + '_' + (DH.NOTE_NAMES[p] || p).replace(/[^A-Za-z0-9]+/g, '') + '_' + (i + 1) + '.wav', ch, bc.sampleRate);
              zones.push({ sample: s, vlo: i ? zones.length ? zones[zones.length - 1].vhi + 1 : 1 : 1, vhi: i === layers.length - 1 ? 127 : Y.vhi });
            }
            if (m.close[0] === '@' && drums.src === 'bd') [[0.3, 1, 69], [0.9, 70, 127]].forEach(([v, a, z], i) => { const b = drums.bufFor(m.close, p, v); if (b) zones.push({ sample: add(tag + '_bat_' + p + '_' + (DH.NOTE_NAMES[p] || p).replace(/[^A-Za-z0-9]+/g, '') + '_' + (i + 1) + '.wav', [b.getChannelData(0).map(x => x * 0.63)], b.sampleRate), vlo: a, vhi: z }); });
            if (!m.room) vel = 0.8;
            if (!zones.length && drums.synth[p]) { const b = drums.synth[p]; zones.push({ sample: add(tag + '_bat_' + p + '.wav', [b.getChannelData(0)], b.sampleRate), vlo: 1, vhi: 127 }); vel = 0.8; }
            if (zones.length) pads.push({ note: p, name: DH.NOTE_NAMES[p] || String(p), zones, vel, vol: pc.mute ? -60 : pc.vol, pan: pc.pan, pitch: pc.pitch, choke: [8, 9].includes(pi) ? 1 : 0 });
          }
          const own = S.drums.src === 'synth' || Object.keys(DH.BD_KITS).some(k => /^[12]:/.test(S.drums.kit[k] || '') && used.some(p => DH.PIECES[DH.pieceOfNote(p)].id === k));
          tracks.push(Object.assign({}, base, { type: 'midi', name: 'Batería · Bedroom Drummer', drum: 1, off: own, device: { type: 'bd', kit: S.drums.kit }, clips, mute: own || tr.mute, note: 'Plugin Bedroom Drummer de IOF Sounds. Si no lo tienes instalado, activa la pista «Batería · muestras».' }));
          if (pads.length) tracks.push(Object.assign({}, base, { type: 'midi', name: 'Batería · muestras', drum: 1, off: !own, device: { type: 'rack', pads }, clips, mute: !own || tr.mute, note: 'Las mismas muestras que suenan en DarkHead, con sus capas de fuerza.' }));
          LV.own = own;
        } else if (kindOf(t) !== 'loop') {
          const clips = clipsOf(t), durs = new Map(); Object.values(clips).forEach(c => c.notes.forEach(n => durs.set(n.p, Math.max(durs.get(n.p) || 0, n.d * 60 / slowBpm())))); const cells = [...durs.keys()].sort((a, b) => a - b); if (!cells.length) continue;
          const SP = DH.SYNTH_PRESETS[(tr.snd || {}).preset || 0] || {}, bass = kindOf(t) === 'bass', rel = relOf(t), sp = spb();
          const lens = cells.map(p => Math.max(0.3, Math.min(8, durs.get(p) + 0.05))), tail = bass ? 0.3 : Math.min(2.5, rel + 0.3); let at = 0; const starts = lens.map(l => { const a = at; at += l + tail + 0.1; return a; });
          const [L, R2] = await render({ parts: [], beats: at / sp }, { only: t, noVol: true, noSends: true, exact: true, noNorm: true, raw: true, sr: 44100, notes: cells.map((p, i) => ({ t: starts[i] / sp, d: lens[i] / sp, p, v: 1 })), prog: f => step1(f, R.name) });
          const zones = cells.map((p, i) => { const a = Math.round(starts[i] * 44100), n = Math.min(L.length - a, Math.round((lens[i] + tail) * 44100)), f = Math.min(n >> 1, 441), ch = (bass ? [L] : [L, R2]).map(x => { const y = x.slice(a, a + n); for (let j = 0; j < f; j++) y[n - 1 - j] *= j / f; return y; });
            return { sample: add(tag + '_p' + (t + 1) + '_' + String(p).padStart(3, '0') + '_' + DH.noteName(p).replace(/#/g, 's').replace(/[^A-Za-z0-9]+/g, '') + '.wav', ch, 44100), root: p, lo: i ? Math.floor((cells[i - 1] + p) / 2) + 1 : 0, hi: i < cells.length - 1 ? Math.floor((p + cells[i + 1]) / 2) : 127 }; });
          tracks.push(Object.assign({}, base, { type: 'midi', name: R.name + ' · ' + sndName(t), device: { type: 'sampler', zones, vel: 0.65, rel: rel * 1000, mono: isMonoT(t) }, clips, mute: tr.mute }));
        } else {
          const clips = {}; for (const [i, p] of A.parts.entries()) { const c = clipOf(p.s, t); if (!c) continue; const beats = sceneBeats(p.s), [L, R2] = await render({ parts: [{ s: p.s, start: 0, len: beats, all: 1 }], beats }, { only: t, noVol: true, noSends: true, exact: true, noNorm: true, raw: true }); clips[i] = { mv: mvOf(c), name: S.scenes[p.s].name, beats, spans: lapSpans(c, p), sample: add(tag + '_loop' + (t + 1) + '_' + String(i + 1).padStart(2, '0') + '.wav', [L, R2], 44100, bpmOf(p.s)) }; step1(i / A.parts.length, R.name); }
          tracks.push(Object.assign({}, base, { type: 'audio', name: R.name, clips, mute: tr.mute, mode: 0 }));
        }
        done++;
      }
      let rf = null; if (S.ref) { try { rf = await dbGet('projects', 'ref:' + S.ref.id); } catch (e) { console.warn('[DarkHead] demo', e); } } const same = S.ref && Math.abs(A.beats - S.ref.bars * 4) < 0.01, refT = (k, file) => { const x = rf[k], f = x.ch.map(c => { const y = new Float32Array(c.length); for (let i = 0; i < c.length; i++) y[i] = c[i] / 32767; return y; }), s = add(tag + file, f, x.sr); s.warp = S.ref.barT.map((t, i) => [Math.max(0, t), i * 4]); return { sample: s, beats: S.ref.bars * 4 }; };
      LV.demo = rf ? (same ? 1 : 2) : 0; if (rf && rf.mix) raw1.push({ type: 'audio', name: 'Demo original', color: 27, kind: 'loop', vol: -6, pan: 0, mute: true, mode: 4, whole: refT('mix', '_demo.wav'), note: 'La demo de la que salió la canción, encajada en los compases.' });
      if (S.ref) for (const x of opts.extra || []) { rf = rf || {}; rf[x.id] = { sr: x.sr, ch: x.ch }; raw1.push({ type: 'audio', name: x.name, color: x.color || 27, kind: 'loop', vol: x.vol || 0, pan: 0, mute: !!x.mute, mode: x.mode == null ? 4 : x.mode, whole: refT(x.id, '_' + x.id + '.wav'), note: x.note || '' }); }   // pistas sueltas del original (Int16)
      let vw; if (hasVoz() && A.parts.some(p => vozBar(p.s, 0) >= 0)) { const [L] = await render(A, 'voz', { raw: true, noVol: true, noSends: true, noNorm: true }); vw = whole(add(tag + '_voz.wav', [L], 44100)); }
      { const v = vozSt(); tracks.push({ type: 'audio', name: 'Voz', whole: vw, mode: 4, color: 13, kind: 'voz', vol: vw ? v.vol : 0, pan: vw ? v.pan : 0, mute: !!vw && v.mute && !v.mig, fx: vw ? v.fx : { hp: 100, mid: -2, midF: 400, hi: 2, comp: 0.4, dly: 0.12, rev: 0.25 }, note: vw ? 'La voz sin efectos en el archivo: los lleva la pista.' : 'Pista preparada para grabar la voz: corte de graves, compresión y envíos a reverb y delay.' }); }
      for (const t of opts.lite ? [] : use) {   // el audio tal como suena en DarkHead (con efectos y envíos, sin el máster)
        const R = TRK(t), [L, R2] = await render(A, t, { exact: false, noNorm: true, prog: f => step1(f, R.name + ' (audio)') }); let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R2[i])); const g = pk > 0.98 ? 0.98 / pk : 1; if (g < 1) for (let i = 0; i < L.length; i++) { L[i] *= g; R2[i] *= g; }
        raw1.push({ type: 'audio', name: 'Audio DarkHead · ' + R.name, color: 27, kind: kindOf(t), vol: -20 * Math.log10(g), pan: 0, mute: true, mode: isDr(t) || isPads(t) ? 0 : 2, whole: whole(add(tag + '_audio_' + (t + 1) + '.wav', [L, R2], 44100)) }); done++;
      }
      if (vw && (DH.rackOn(vozSt().fx) || vozSt().fx.mod)) {   // los dobles, la octava grave, el flanger… de la voz no tienen dispositivo equivalente: va también tal como suena aquí
        const [L, R2] = await render(A, 'voz', { exact: false, noNorm: true }); let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R2[i])); const g = pk > 0.98 ? 0.98 / pk : 1; if (g < 1) for (let i = 0; i < L.length; i++) { L[i] *= g; R2[i] *= g; }
        raw1.push({ type: 'audio', name: 'Audio DarkHead · Voz', color: 27, kind: 'voz', vol: -20 * Math.log10(g), pan: 0, mute: true, mode: 4, whole: whole(add(tag + '_audio_voz.wav', [L, R2], 44100)) });
      }
      tracks.push(...raw1);
      const readme = 'DarkHead ' + VERSION + ' · ' + S.bpm + ' BPM · ' + DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name + '\n\n1. Descomprime la carpeta entera y abre «' + name + '.als» con Ableton Live 12.3 o posterior.\n2. La canción está en Arrangement y cada escena, en Session.\n3. Batería: suena la pista «' + (LV.own ? 'Batería · muestras' : 'Batería · Bedroom Drummer') + '». La otra pista de batería lleva las mismas notas y está silenciada.\n   El kit de bombo, caja, tom, goliat y charles va puesto en el plugin; platos, volúmenes por pieza y envíos por pieza, no.\n4. Bajo, sinte y teclas: Sampler con el sonido crudo y los efectos con dispositivos de Live, aproximados.\n5. «Audio DarkHead»: cada pista tal como suena en la app, silenciada, para comparar o para usarla en su lugar.\n' + (LV.demo || vw ? (vw ? '6. «Voz»: la voz, encajada en los compases, con efectos.\n' : '6. «Voz»: pista vacía con efectos, lista para grabar.\n') + (rf && rf.mix ? '   «Demo original»: la demo entera, silenciada, para comparar.' : '') + (LV.demo === 2 ? ' Has cambiado la estructura desde que se creó, así que ya no coincide con las escenas.' : '') + '\n' : '6. «Voz»: pista vacía con efectos, lista para grabar.\n') + '7. El máster de DarkHead (' + S.master.preset + ') no se copia: en Main solo hay un Limiter.\n' + liveMiss();
      res = await LV.build({ name, bpm: TM.L[0].bpm, tempo: TM.L, scale: [S.root, [1, 5, 2, 13, 11, 0, 3, 3][S.scale] || 0], scenes, sends: S.sends, ceil: S.master.ceil, mvs: S.master.mvs, tracks, files, readme });
      setNote(name); dl(res.blob, name + '_Live.zip'); toast('Proyecto de Live listo: descomprime «' + name + '_Live.zip» y abre el .als'); step('Live: ' + tracks.length + ' pistas, ' + files.length + ' muestras, ' + Math.round(res.blob.size / 1e6) + ' MB');
    });
    return res;
  }
  $('eLive').onclick = () => exportLive();
  // presets sueltos para Live 12: los de una banda o los de todas
  $('eRacks').onclick = () => { const cur = DH.BANDS.find(b => b.id === S.style); dialog('<h2>Presets para Ableton Live 12</h2><p class="note" style="margin:0">Cada banda lleva su batería, bajo, sintes, guitarras, voz y máster: una versión con los mismos dos efectos que en el Move y otra con la cadena entera.</p><label class="f">Bandas<select id="rkB"><option value="*">Todas (' + DH.BANDS.length + ')</option>' + DH.BANDS.map(b => '<option value="' + b.id + '"' + (b === cur ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select></label><div class="row"><button id="rkNo">Cancelar</button><button class="pri" id="rkGo">Descargar</button></div>'); $('rkNo').onclick = closeDlg; $('rkGo').onclick = () => { const v = $('rkB').value, L = v === '*' ? DH.BANDS : DH.BANDS.filter(b => b.id === v); closeDlg(); busy('Preparando los presets…', async prog => { dl(await DH.racks.zip(L, prog), 'DarkHead_Presets_Live12' + (v === '*' ? '' : '_' + v) + '.zip'); toast('Descomprime y copia la carpeta en la User Library de Live'); }); }; };

  /* ============ voz (fuera de las 4 pistas): se graba, se carga o sale de una demo. Suena en la app, en el WAV, en las pistas y en Live; al Move no va ============ */
  // S.voces = [{id, name, barT, bars}] (barT: segundo en que empieza cada compás); el audio está en IndexedDB («ref:<id>»). Cada escena: sc.v = [compás de la toma en que empieza, cuántos, toma]
  const VZ = { raw: new Map(), bufs: new Map(), wait: null, play: null, q: null, cur: null, err: '' }; let VR = null;
  const hasVoz = () => !!(S.voces && S.voces.length), vozById = id => (S.voces || []).find(v => v.id === id) || null;
  function vozSt() { S.voz = Object.assign({ on: 1, vol: -3, pan: 0, mute: false, solo: false, ms: 0 }, S.voz); S.voz.on = 1; S.voz.fx = fx0(S.voz.fx || Object.assign({}, DH.FXPRESETS.voz['Natural'], { preset: 'Natural' })); return S.voz; }
  function vozMap(id) { let b = 0; const v = vozById(id); if (!v) return; S.scenes.forEach((sc, i) => { if (!TRS.some(t => clipOf(i, t))) return; const n = sceneBeats(i) / 4 * (sc.reps || 1); sc.v = b < v.bars ? [b, n, id] : [0, 0]; b += n; }); }
  const vozOf = s => { const v = S.scenes[s] && S.scenes[s].v; return v && v[1] > 0 ? vozById(v[2]) : null; };
  const vozBar = (s, k) => { const o = vozOf(s); if (!o) return -1; const v = S.scenes[s].v, n = v[0] + k % v[1]; return n < o.bars ? n : -1; };
  async function vozRaw(id) {
    const c = VZ.raw.get(id); if (c) return c; const p = await dbGet('projects', 'ref:' + id); if (!p || !p.voz) throw new Error('la voz no está guardada en este aparato');
    const n = p.voz.ch[0].length, x = new Float32Array(n), k = 1 / 32767 / p.voz.ch.length; for (const c2 of p.voz.ch) for (let i = 0; i < n; i++) x[i] += c2[i] * k; const r = { sr: p.voz.sr, x }; VZ.raw.set(id, r); while (VZ.raw.size > 3) VZ.raw.delete(VZ.raw.keys().next().value); return r;
  }
  const vozKey = (id, bpm) => [id, bpm, vozSt().ms].join('|');
  const vozBuf = (s, bpm) => { const v = vozOf(s); return v ? VZ.bufs.get(vozKey(v.id, bpm || bpmOf(s))) || null : null; };
  function vozFit(r, bt, D) {   // encaja la toma en compases de D segundos; si ya va a ese tempo, se copia tal cual
    if (bt.every((t, i) => Math.abs(t - bt[0] - i * D) < 0.004)) { const o = Math.round(bt[0] * r.sr), n = Math.ceil((bt.length - 1) * D * r.sr), y = new Float32Array(n); for (let i = Math.max(0, -o); i < n && o + i < r.x.length; i++) y[i] = r.x[o + i]; return Promise.resolve(y); }
    return new Promise((ok, no) => { const w = new Worker(URL.createObjectURL(new Blob(['const f=' + DH.song.warp.toString() + ';onmessage=e=>{const y=f(...e.data).slice();postMessage(y,[y.buffer])}'], { type: 'application/javascript' }))); w.onmessage = e => { w.terminate(); ok(e.data); }; w.onerror = e => { w.terminate(); no(new Error(e.message || 'worker')); }; w.postMessage([r.x, r.sr, bt, D]); }).catch(() => DH.song.warp(r.x, r.sr, bt, D));
  }
  function vozPrep(list, bpm) {   // las tomas que hacen falta, encajadas en el tempo de cada escena
    if (!hasVoz() || !actx) return Promise.resolve(); const need = new Map(); (list || S.scenes.map((_, i) => i)).forEach(s => { const v = vozOf(s); if (v) { const b = bpm || bpmOf(s), k = vozKey(v.id, b); if (!VZ.bufs.has(k)) need.set(k, [v, b]); } }); if (!need.size) return VZ.wait || Promise.resolve();
    const run = (VZ.wait || Promise.resolve()).catch(() => {}).then(async () => { for (const [k, [v, b]] of need) { if (VZ.bufs.has(k)) continue; const t0 = performance.now(), r = await vozRaw(v.id), ms = vozSt().ms / 1000, y = await vozFit(r, v.barT.map(t => t - ms), 240 / b), q = actx.createBuffer(1, Math.max(1, y.length), r.sr); q.copyToChannel(y, 0); VZ.bufs.set(k, q); while (VZ.bufs.size > 8) VZ.bufs.delete(VZ.bufs.keys().next().value); VZ.err = ''; step('voz preparada en ' + Math.round(performance.now() - t0) + ' ms'); } });
    VZ.wait = run; run.catch(e => { VZ.err = e.message || String(e); console.warn('[DarkHead] voz', e); }).then(() => { if (VZ.wait === run) VZ.wait = null; renderVoz(); }); return run;
  }
  function vozStop(at) { const c = VZ.cur; if (!c) return; VZ.cur = null; const t = Math.max(at == null ? actx.currentTime : at, actx.currentTime); try { c.g.gain.setValueAtTime(1, t); c.g.gain.linearRampToValueAtTime(0, t + 0.015); c.s.stop(t + 0.02); } catch (e) {} }
  function vozOff() { if (actx) vozStop(); VZ.play = VZ.q = null; }
  function vozAt(n, b, s) {   // compás n de la toma en la negra b: si es el que sigue, no se corta
    const buf = n < 0 ? null : vozBuf(s, 60 / spbAt(b)); if (VZ.cur && VZ.cur.next === n && VZ.cur.buf === buf && buf) { VZ.cur.next++; return; }
    const t = timeOf(b); vozStop(t); if (!buf) return;
    const x = actx.createBufferSource(), g = actx.createGain(), late = Math.max(0, actx.currentTime - t), o = n * 4 * spbAt(b) + late; if (o >= buf.duration) return; x.buffer = buf; x.connect(g); g.connect(mixer.vozIn()); const t1 = t + late; g.gain.setValueAtTime(0, t1); g.gain.linearRampToValueAtTime(1, t1 + 0.008); x.start(t1, o); VZ.cur = { s: x, g, buf, next: n + 1 };
  }
  function vozTick(from, to) {
    if (!VZ.play && !VZ.q) return; if (!hasVoz()) return vozOff(); const go = (pl, a, b) => { if (pl && !VR) for (let x = Math.ceil((a - 1e-6) / 4) * 4; x < b - 1e-6; x += 4) vozAt(vozBar(pl.s, (x - pl.start) / 4), x, pl.s); };
    const q = VZ.q; if (q && q.at < to) { go(VZ.play, from, q.at); VZ.play = q.s >= 0 ? { s: q.s, start: q.at } : null; VZ.q = null; if (!VZ.play) vozStop(timeOf(q.at)); go(VZ.play, q.at, to); } else go(VZ.play, from, to);
  }
  async function vozAdd(name, sr, ch, barT) {   // guarda una toma nueva
    const id = 'r' + Date.now().toString(36); await dbPut('projects', 'ref:' + id, { voz: { sr, ch: ch.map(c => c instanceof Int16Array ? c : i16(c)) } }); S.voces = (S.voces || []).concat({ id, name, barT: barT.map(t => Math.round(t * 1e5) / 1e5), bars: barT.length - 1 }); vozSt(); S.voz.mute = false; delete S.voz.mig; return id;
  }
  const vozNew = () => { VZ.err = ''; applyMix(); renderVoz(); renderMixer(); renderGrid(); save(); if (actx) vozPrep().catch(() => {}); };
  // un archivo que empieza en el primer compás, al tempo de la canción (con los cambios de cada escena)
  const barsFor = secs => { const M = tempoMap(arrangement()), b = [0]; for (let k = 1; b[b.length - 1] < secs - 0.05 && k < 2000; k++) b.push(M.tm(k * 4)); return b; };
  /* grabar: encima de la escena elegida o de toda la canción, con el compás de claqueta de «Entrada para grabar» */
  async function vozRec(song) {
    if (VR) return stopAll(); const s = song ? S.scenes.findIndex((_, i) => TRS.some(t => clipOf(i, t))) : sel.s; if (s < 0 || !TRS.some(t => clipOf(s, t))) return toast('Primero hace falta música en ' + (song ? 'la canción' : 'la escena elegida')); await ensureAudio(); tunerOff(); if (T.playing) stopAll(); brOff();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: S.loopIn.dev ? { exact: S.loopIn.dev } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); await recMod(); await prepareAll(song ? null : [s]);
    const src = actx.createMediaStreamSource(stream), node = new AudioWorkletNode(actx, 'dh-rec', { numberOfInputs: 1, numberOfOutputs: 0 }), chunks = []; src.connect(node); node.port.onmessage = e => chunks.push(e.data); vozSt(); const mon = S.voz.hear ? actx.createGain() : null; if (mon) { src.connect(mon); mon.connect(mixer.vozIn()); applyMix(); }
    const pre = S.loopIn.count ? 4 : 0, len = sceneBeats(s) * (S.scenes[s].reps || 1); startTempo(actx.currentTime + 0.2, -pre, s); T.sched = -pre; T.playing = true; T.play = TRS.map(t => clipOf(s, t) ? { s, start: 0 } : null); T.q = TRS.map(() => null); VZ.play = VZ.q = null; T.song = { i: s, next: len }; if (!song) { T.song.end = len; T.song.queued = true; TRS.forEach(t => { T.q[t] = { s: -1, at: len }; }); }
    VR = { stream, src, node, chunks, mon, s, song, name: 'Toma ' + ((S.voces || []).length + 1) }; startClock(); for (let i = 0; i < pre; i++) click(timeOf(-pre + i), i === 0); renderVoz(); renderGrid(); toast(song ? 'Grabando la voz encima de la canción · ■ para acabar' : 'Grabando la voz de «' + S.scenes[s].name + '»');
  }
  function vozRecEnd() {   // antes de parar el transporte: aún se sabe a qué hora cayó cada compás
    const R = VR; VR = null; const sr = actx.sampleRate, lat = outLat() + S.loopIn.lat / 1000, t0 = timeOf(0), now = Math.min(actx.currentTime, T.song && T.song.end != null ? timeOf(T.song.end) + 0.5 : 1e9), last = beatOf(now), nb = Math.max(0, Math.min(T.song && T.song.end != null ? Math.round(T.song.end / 4) : 1e9, Math.ceil(last / 4 - 0.15))); const barT = [];
    for (let k = 0; k <= nb; k++) barT.push(recTime(R, k * 4) - t0); setTimeout(() => {
      R.stream.getTracks().forEach(t => t.stop()); try { R.src.disconnect(); if (R.mon) R.mon.disconnect(); } catch (e) {} if (nb < 1) { renderVoz(); return toast('Grabación demasiado corta'); }
      const f0 = Math.round((t0 + lat) * sr), n = Math.round((barT[nb] + 0.4) * sr), x = new Float32Array(n); let pk = 0; for (const c of R.chunks) { const o = c.f - f0; for (let i = 0; i < c.ch[0].length; i++) { const j = o + i; if (j >= 0 && j < n) { const v = c.ch[0][i]; x[j] = v; if (Math.abs(v) > pk) pk = Math.abs(v); } } }
      vozAdd(R.name, sr, [x], barT).then(id => { if (R.song) vozMap(id); else S.scenes[R.s].v = [0, nb, id]; vozNew(); toast(pk < 0.003 ? 'Grabado, pero casi sin señal: revisa la entrada' : '«' + R.name + '» grabada (' + nb + (nb === 1 ? ' compás' : ' compases') + ')'); }).catch(e => reportError('guardar la voz', e));
    }, 250 + lat * 1000);
  }
  // los tramos de tempo ya pasados se van quitando de T.tm: para la toma se guardan todos
  const recTime = (R, b) => { const L = R.tm || T.tm; const g = segOf(L, 'b', b); return g.t + (b - g.b) * 60 / g.bpm; };
  function renderVoz() {
    const h = hasVoz(), v = h ? vozSt() : null; $('vzHas').hidden = !h; $('vzNone').hidden = h; $('vzRecS').textContent = VR && !VR.song ? '■ Parar' : '● Escena'; $('vzRecA').textContent = VR && VR.song ? '■ Parar' : '● Canción'; $('vzRecS').classList.toggle('on', !!(VR && !VR.song)); $('vzRecA').classList.toggle('on', !!(VR && VR.song)); $('vzHear').classList.toggle('on', !!(S.voz && S.voz.hear)); $('vzInfo').textContent = h ? S.voces.length + (S.voces.length === 1 ? ' toma' : ' tomas') + (VZ.err ? ' · ' + VZ.err : VZ.wait ? ' · preparando…' : '') : 'opcional'; if (!h) return;
    const w = $('vzTakes'); w.replaceChildren(); S.voces.forEach(o => { const b = document.createElement('button'), n = S.scenes.filter((_, i) => vozOf(i) === o).length; b.textContent = o.name + ' · ' + o.bars + 'c' + (n ? '' : ' (sin usar)'); b.classList.toggle('on', n > 0); b.onclick = () => takeMenu(o); w.appendChild(b); });
    const P = $('vzPre'); if (!P.options.length) { P.appendChild(new Option('Personalizado', '')); Object.keys(DH.FXPRESETS.voz).forEach(n => P.appendChild(new Option(n, n))); } P.value = DH.FXPRESETS.voz[v.fx.preset] ? v.fx.preset : '';
    $('vzOn').textContent = v.mute ? 'Callada' : 'Suena'; $('vzOn').classList.toggle('on', !v.mute); $('vzVol').value = v.vol; $('vzVolV').textContent = fDb(v.vol); $('vzMs').value = v.ms; $('vzMsV').textContent = (v.ms > 0 ? '+' : '') + v.ms + ' ms'; $('vzRev').value = v.fx.rev; $('vzRevV').textContent = fPct(v.fx.rev); $('vzDly').value = v.fx.dly; $('vzDlyV').textContent = fPct(v.fx.dly);
  }
  function takeMenu(o) {
    dialog('<h2>' + esc(o.name) + '</h2><p class="note" style="margin:0">' + o.bars + ' compases. Suena en: ' + (S.scenes.filter((_, i) => vozOf(i) === o).map(x => esc(x.name)).join(', ') || 'ninguna escena') + '.</p><div class="bgrp c2"><button id="tkAll">Poner en toda la canción</button><button id="tkOne">Poner en «' + esc(S.scenes[sel.s].name) + '»</button><button id="tkName">Cambiar nombre</button><button id="tkWav">Guardar WAV</button><button id="tkDel">Borrar la toma</button><button id="tkOk" class="on">Cerrar</button></div>');
    const done = () => { closeDlg(); vozNew(); }; $('tkOk').onclick = closeDlg; $('tkAll').onclick = () => { vozMap(o.id); done(); }; $('tkOne').onclick = () => { const sc = S.scenes[sel.s]; sc.v = [0, sceneBeats(sel.s) / 4 * (sc.reps || 1), o.id]; done(); }; $('tkName').onclick = () => { const n = prompt('Nombre de la toma:', o.name); if (n) { o.name = n.slice(0, 28); done(); } };
    $('tkWav').onclick = async () => { try { const r = await vozRaw(o.id); dl(DH.wav([r.x, r.x], r.sr), fname() + '_' + o.name.replace(/\s+/g, '_') + '.wav'); } catch (e) { toast(e.message); } }; $('tkDel').onclick = () => { if (!confirm('¿Borrar «' + o.name + '»?')) return; vozStop(); S.voces = S.voces.filter(x => x !== o); S.scenes.forEach(sc => { if (sc.v && sc.v[2] === o.id) delete sc.v; }); done(); };
  }
  $('vzOn').onclick = () => { const v = vozSt(); v.mute = !v.mute; delete v.mig; applyMix(); renderVoz(); renderMixer(); save(); };
  $('vzVol').oninput = () => { vozSt().vol = +$('vzVol').value; applyMix(); renderVoz(); save(); }; $('vzVol').onchange = () => renderMixer();
  $('vzRev').oninput = () => { vozSt().fx.rev = +$('vzRev').value; applyMix(); renderVoz(); save(); }; $('vzDly').oninput = () => { vozSt().fx.dly = +$('vzDly').value; applyMix(); renderVoz(); save(); };
  $('vzMs').oninput = () => { vozSt().ms = +$('vzMs').value; $('vzMsV').textContent = (vozSt().ms > 0 ? '+' : '') + vozSt().ms + ' ms'; }; $('vzMs').onchange = () => { save(); vozPrep().catch(() => {}); };
  $('vzPre').onchange = () => { const n = $('vzPre').value; if (!n) return; vozSt().fx = fx0(Object.assign({}, DH.FXPRESETS.voz[n], { preset: n })); applyMix(); renderVoz(); renderMixer(); save(); };
  $('vzHear').onclick = () => { vozSt().hear = !S.voz.hear; renderVoz(); save(); if (S.voz.hear) toast('Te oirás mientras grabas: usa auriculares'); };
  const recGo = song => vozRec(song).catch(e => { VR = null; renderVoz(); toast('No se pudo grabar: ' + e.message); console.error(e); }); $('vzRecS').onclick = () => recGo(false); $('vzRecA').onclick = () => recGo(true);
  $('vzLoad').onclick = () => $('vzIn').click();
  $('vzIn').onchange = async () => { const f = $('vzIn').files[0]; $('vzIn').value = ''; if (!f) return; await busy('Cargando la voz…', async () => { await ensureAudio(); const b = await actx.decodeAudioData(await f.arrayBuffer()), n = b.length, x = new Float32Array(n); for (let c = 0; c < b.numberOfChannels; c++) { const y = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] += y[i] / b.numberOfChannels; } if (T.playing) stopAll(); vozMap(await vozAdd(f.name.replace(/\.[^.]+$/, '').slice(0, 28), b.sampleRate, [x], barsFor(b.duration))); vozNew(); toast('Voz cargada: empieza en el primer compás'); }); };

  /* ============ proyectos ============ */
  let saveT = 0;
  function usedAudio() { const k = {}; for (const l of S.loops) if (AUDIO[l.audio]) k[l.audio] = AUDIO[l.audio]; for (const t of S.tracks) for (const q of (t.snd && t.snd.pads) || []) if (q && AUDIO[q.a]) k[q.a] = AUDIO[q.a]; return k; }
  function save(quiet) { fzTouched(); if (quiet !== true) { hiSoon(); hiShow(); } clearTimeout(saveT); saveT = setTimeout(() => { dbPut('projects', '__auto__', { S, AUDIO: usedAudio(), ts: Date.now() }).catch(e => console.warn('[DarkHead] autoguardado', e)); }, 800); }
  /* ---- deshacer y rehacer, en toda la app: cada vez que se guarda un cambio se apunta cómo queda el proyecto entero (notas, sonidos, mezcla, escenas, estilo).
   * Los cambios seguidos (arrastrar un mando) cuentan como uno. Los audios no se copian: se guarda a cuáles apuntaba. No entran ni lo que se toca en directo ni las tomas de voz ya grabadas ---- */
  const HI = { L: [], i: -1, t: 0, on: false, bytes: 0, busy: false };
  const hiState = () => ({ j: JSON.stringify(Object.assign({}, S, { tabs: undefined })), A: AUDIO, U: Object.assign({}, AUDIO), s: sel.s, k: sel.t });
  function hiReset() { clearTimeout(HI.t); HI.t = 0; HI.L = [hiState()]; HI.i = 0; HI.bytes = HI.L[0].j.length; HI.on = true; hiShow(); }
  function hiCommit() { clearTimeout(HI.t); HI.t = 0; if (!HI.on || HI.busy) return; const x = hiState(), c = HI.L[HI.i]; if (c && c.j === x.j && Object.keys(x.U).every(k => c.U[k] === x.U[k])) return; for (const o of HI.L.splice(HI.i + 1)) HI.bytes -= o.j.length; HI.L.push(x); HI.bytes += x.j.length; HI.i = HI.L.length - 1; while (HI.L.length > 80 || (HI.bytes > (LIGHT ? 16e6 : 60e6) && HI.L.length > 3)) { HI.bytes -= HI.L.shift().j.length; HI.i--; } hiShow(); }
  const hiSoon = () => { if (!HI.on || HI.busy) return; clearTimeout(HI.t); HI.t = setTimeout(() => HI.hold || working ? hiSoon() : hiCommit(), 450); };
  // crear una canción entera son muchos pasos por dentro, pero se deshace de una vez
  const hiHold = async f => { hiCommit(); HI.hold = (HI.hold || 0) + 1; try { return await f(); } finally { HI.hold--; hiSoon(); } };
  function hiShow() { const u = $('undo'), r = $('redo'); if (!u) return; u.disabled = !(HI.i > 0 || HI.t); r.disabled = HI.i >= HI.L.length - 1; }
  // qué ha cambiado, para decirlo
  function hiWhat(a, b) { try { const x = JSON.parse(a), y = JSON.parse(b); if (x.scenes.length !== y.scenes.length) return 'escenas'; const c = []; x.scenes.forEach((q, i) => { const w = y.scenes[i]; for (let t = 0; t < 4; t++) if (JSON.stringify(q.clips['t' + t]) !== JSON.stringify(w.clips['t' + t])) c.push([i, t]); }); if (c.length === 1) return KINDS[y.tracks[c[0][1]].inst].name.toLowerCase() + ' de «' + y.scenes[c[0][0]].name + '»'; if (c.length) { const T2 = [...new Set(c.map(q => q[1]))]; return T2.length === 1 ? KINDS[y.tracks[T2[0]].inst].name.toLowerCase() + ', ' + c.length + ' clips' : c.length + ' clips'; } if (x.bpm !== y.bpm) return 'tempo'; for (let t = 0; t < 4; t++) if (x.tracks[t].inst !== y.tracks[t].inst) return 'instrumento de la pista ' + (t + 1); for (let t = 0; t < 4; t++) if (JSON.stringify(x.tracks[t]) !== JSON.stringify(y.tracks[t])) return 'sonido o mezcla de ' + KINDS[y.tracks[t].inst].name.toLowerCase(); if (JSON.stringify(x.drums) !== JSON.stringify(y.drums)) return 'sonido de la batería'; if (JSON.stringify([x.master, x.sends]) !== JSON.stringify([y.master, y.sends])) return 'máster y envíos'; return 'ajustes'; } catch (e) { return ''; } }
  async function hiGo(d) {
    if (HI.busy || HI.hold || working) return; hiCommit(); const n = HI.i + d; if (n < 0 || n >= HI.L.length) return toast(d < 0 ? 'No queda nada que deshacer' : 'No queda nada que rehacer'); const from = HI.L[HI.i], to = HI.L[n]; HI.busy = true;
    try {
      const N = JSON.parse(to.j); if (S.tabs) N.tabs = S.tabs; if (S.voces) N.voces = S.voces; if (S.ref) N.ref = S.ref; const old = S.tracks.map(t => [t.inst, JSON.stringify((libOf(t) || {}).k || ''), (libOf(t) || {}).id || '']), snd = S.tracks.map(t => JSON.stringify(t.snd)); S = N; AUDIO = Object.assign(to.A, to.U); loopCache.clear(); FZ.ver++;
      sel = { s: Math.min(to.s, S.scenes.length - 1), t: to.k }; if (curLoop && !loopById(curLoop)) curLoop = null; HI.i = n;
      const ch = TRS.filter(t => old[t][0] !== kindOf(t) || old[t][1] !== JSON.stringify((libOf(S.tracks[t]) || {}).k || '')), li = TRS.filter(t => !ch.includes(t) && snd[t] !== JSON.stringify(S.tracks[t].snd)); if (T.playing && (ch.length || T.play.some(p => p && !S.scenes[p.s]))) stopAll();
      if (mixer) { for (const t of ch) { mixer.strips[t].setKind(kindOf(t)); await buildEngine(t); } }
      const v = curView; $('bpm').value = S.bpm; applyAll(); for (const t of li) { const L = libOf(S.tracks[t]); if (L && L.k === 'inst') loadInst(t).catch(() => {}); } if (v === 'editar') { ED.undo.length = 0; edClip(true); edLayout(); } if (v === 'pads') { renderPadTop(); renderPads(); } if (v === 'sonidos') renderTrackSounds(); if (v === 'generar') fillGen();
      const w = d < 0 ? hiWhat(from.j, to.j) : hiWhat(from.j, to.j); toast((d < 0 ? 'Deshecho' : 'Rehecho') + (w ? ': ' + w : '')); if (T.playing) prepareAll([Math.max(0, curScene())]).catch(() => {});
    } catch (e) { reportError(d < 0 ? 'deshacer' : 'rehacer', e); } finally { HI.busy = false; }
    save(true); hiShow();
  }
  $('undo').onclick = () => hiGo(-1); $('redo').onclick = () => hiGo(1);
  const OLD5 = ['drums', 'bass', 'synth', 'keys', 'loop'];
  function migrate(o) {
    const s = JSON.parse(JSON.stringify(o.S || o, (k, v) => v instanceof Float32Array ? undefined : v)), d = newState();
    // 1) hasta 26.12.71 (v ≤ 2): pistas sin efectos, máster simple, loops como audio en la columna Loop
    if (!(s.v >= 3)) {
      const om = s.master || {};
      s.tracks = OLD5.map((_, i) => { const t = (s.tracks || [])[i] || {}; return { vol: t.vol != null ? t.vol : -6, pan: t.pan || 0, mute: !!t.mute, solo: !!t.solo, fx: fx0({ preset: 'Personalizado', drive: t.drive || 0, mod: t.chorus ? 'chorus' : '', modAmt: t.chorus || 0, dly: t.dly || 0, rev: t.rev || 0 }) }; });
      s.sends = { div: om.div || 0.75, fb: om.fb != null ? om.fb : 0.35, tone: 3000, rev: 'hall', size: Math.max(0.4, Math.min(1.6, (om.rev || 2.6) / 2.8)) };
      s.master = { preset: d.master.preset, vol: om.vol || 0, push: 0, ceil: -1 }; s.mix = ''; s.loops = [];
      (s.scenes || []).forEach(sc => { const c = sc.clips && sc.clips.loop; if (c && c.audio && AUDIO[c.audio]) { let lp = s.loops.find(l => l.audio === c.audio); if (!lp) { lp = { id: newLoopId() + s.loops.length, name: (c.name || 'Loop') + ' ' + (s.loops.length + 1), audio: c.audio, region: [0, LP.dur(AUDIO[c.audio])], bars: c.bars || 2, mode: 'warp', gain: 0, ver: 1 }; s.loops.push(lp); } sc.clips.loop = { loop: lp.id }; } else if (sc.clips && c && !c.loop) delete sc.clips.loop; });
      if (!(s.v >= 2) && s.drums) s.drums.src = 'bd'; s.v = 3;
    }
    // 2) 26.12.72 (v3): 5 pistas fijas → 4 pistas (batería, bajo, sinte y la 4.ª: loop si había loops, si no teclas)
    if (s.v === 3) {
      const hasLoop = (s.scenes || []).some(sc => sc.clips && sc.clips.loop), k4 = hasLoop ? 'loop' : 'keys', kinds = ['drums', 'bass', 'synth', k4], lost = hasLoop && (s.scenes || []).some(sc => sc.clips && sc.clips.keys);
      const snd = { bass: s.bass || {}, synth: s.synth || {}, keys: s.keys || {} };
      s.tracks = kinds.map(k => { const old = (s.tracks || [])[OLD5.indexOf(k)] || {}; return Object.assign({ vol: -6, pan: 0, mute: false, solo: false }, old, { inst: k, fx: fx0(old.fx), snd: k === 'bass' ? { preset: snd.bass.preset || 0, vals: snd.bass.vals || null } : k === 'synth' || k === 'keys' ? Object.assign({ preset: 0, cut: 1, atk: 1, rel: 1 }, snd[k]) : {} }); });
      (s.scenes || []).forEach(sc => { const c = sc.clips || {}, n = {}; kinds.forEach((k, i) => { if (c[k]) n['t' + i] = c[k]; }); sc.clips = n; });
      delete s.bass; delete s.synth; delete s.keys; s.v = 4;
      if (lost) setTimeout(() => toast('Ahora hay 4 pistas: la 4.ª es el Loop y los clips de teclas de este proyecto se han quitado. Puedes poner una pista en Teclas y volver a generarlos.'), 900);
    }
    const N = Object.assign(newState(), s);
    N.drums = Object.assign(d.drums, s.drums); N.loopIn = Object.assign(d.loopIn, s.loopIn); N.master = Object.assign(d.master, s.master); N.sends = Object.assign(d.sends, s.sends);
    N.drums.piece = DH.PIECES.map((_, i) => Object.assign({ vol: 0, pitch: 0, pan: 0, mute: false, rev: 0, dly: 0, lag: 0, lay: 0, layT: 0 }, (N.drums.piece || [])[i] || {})); N.drums.kit = N.drums.kit || {};
    N.tracks = TRS.map(i => { const t = (s.tracks || [])[i] || newTrack(i ? ['bass', 'synth', 'keys'][i - 1] : 'drums'); const inst = i === 0 ? (INST0.includes(t.inst) ? t.inst : 'drums') : (INST.includes(t.inst) ? t.inst : 'synth'); return Object.assign({ vol: -6, pan: 0, mute: false, solo: false }, t, { inst, fx: fx0(t.fx), snd: Object.assign(sndDefault(inst), t.snd || {}) }); });
    N.loops = s.loops || [];
    if (N.ref && N.ref.voz && !N.voces) { N.voces = [{ id: N.ref.id, name: 'Voz de la demo', barT: N.ref.barT, bars: N.ref.bars }]; N.scenes.forEach(x => { if (x.v && x.v[1]) x.v[2] = N.ref.id; }); N.voz = Object.assign({ vol: -3, pan: 0, solo: false, ms: 0 }, s.voz, { on: 1, mute: true, mig: 1 }); if (N.voz.fx) N.voz.fx = fx0(N.voz.fx); }
    return N;
  }
  async function loadState(o) {
    for (const k of FZ.map.keys()) if (/"loop"|"pads"/.test(k)) { FZ.bytes -= FZ.map.get(k).bytes; FZ.map.delete(k); } FZ.keys.clear(); FZ.ver++;
    AUDIO = o.AUDIO || {}; loopCache.clear(); S = migrate(o); curLoop = null; sel = { s: Math.min(1, S.scenes.length - 1), t: 0 };
    if (mixer) { for (const t of TRS) { mixer.strips[t].setKind(kindOf(t)); await buildEngine(t); } }
    applyAll();
  }
  function applyAll() { vozOff(); VZ.err = ''; if (hasVoz()) { vozSt(); if (actx) vozPrep().catch(() => {}); } renderVoz(); showLoopSong(); $('bpm').value = S.bpm; applyMix(); if (drums) syncDrums(drums); TRS.forEach(applySnd); fillGen(); fillSounds(); fillMixPresets(); renderMixer(); renderGrid(); renderPadTop(); renderPads(); if (curView === 'loops') renderLoops(); }
  $('mNew').onclick = async () => { if (!confirm('¿Proyecto nuevo? Lo que no hayas guardado en «Mis proyectos» se pierde.')) return; stopAll(); await loadState({ S: newState(), AUDIO: {} }); save(); };
  $('mSave').onclick = async () => { const n = prompt('Nombre del proyecto:', S.name || 'Sin título'); if (!n) return; S.name = n; try { await store(n); toast('Guardado en «Mis proyectos»'); } catch (e) { reportError('guardar', e); } };
  $('mOpen').onclick = async () => {
    const ks = ((await dbKeys('projects')) || []).filter(k => String(k).startsWith('p:'));
    dialog('<h2>Mis proyectos</h2><div class="plist">' + (ks.length ? ks.map(k => '<button data-k="' + esc(k) + '"><span>' + esc(k.slice(2)) + '</span><span>Abrir</span></button>').join('') : '<p class="note">Aún no hay proyectos guardados.</p>') + '</div><button id="plClose">Cerrar</button>');
    $('plClose').onclick = closeDlg;
    $('dlgIn').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { if (await openProject(b.dataset.k.slice(2))) toast('Abierto: ' + b.dataset.k.slice(2)); closeDlg(); if (BIB0) repBar(); });
  };
  const pcm16 = x => { const b = new Int16Array(x.length); for (let i = 0; i < x.length; i++) b[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))); let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const unpcm = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); const b = new Int16Array(u.buffer), x = new Float32Array(b.length); for (let i = 0; i < b.length; i++) x[i] = b[i] / 32768; return x; };
  const b64i = b => { let s = ''; const u = new Uint8Array(b.buffer, b.byteOffset, b.byteLength); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  $('mDl').onclick = async () => { const VOCES = {}; for (const v of S.voces || []) try { const r = await vozRaw(v.id); VOCES[v.id] = { sr: r.sr, pcm: b64i(i16(r.x)) }; } catch (e) { console.warn('[DarkHead] voz', e); } const A = {}, U = usedAudio(); for (const k in U) A[k] = { sr: U[k].sr, ch: U[k].ch.map(pcm16) }; dl(new Blob([JSON.stringify({ darkhead: 1, version: VERSION, S, AUDIO16: A, VOCES })], { type: 'application/json' }), fname() + '.darkhead'); };
  $('openFileIn').onchange = async () => { const f = $('openFileIn').files[0]; $('openFileIn').value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); const A = {}; for (const k in o.AUDIO16 || {}) A[k] = { sr: o.AUDIO16[k].sr, ch: o.AUDIO16[k].ch.map(unpcm) }; stopAll();
    if (o.VOCES && o.S && o.S.voces) { const L = []; for (const v of o.S.voces) { const z = o.VOCES[v.id]; if (z) { const id = 'r' + Date.now().toString(36) + L.length; try { await dbPut('projects', 'ref:' + id, { voz: { sr: z.sr, ch: [new Int16Array(Uint8Array.from(atob(z.pcm), c => c.charCodeAt(0)).buffer)] } }); } catch (e) { toast('No hay sitio para guardar la voz'); continue; } o.S.scenes.forEach(x => { if (x.v && x.v[2] === v.id) x.v[2] = id; }); L.push(Object.assign({}, v, { id })); } else if (await dbGet('projects', 'ref:' + v.id)) L.push(v); } o.S.voces = L; }
    else if (o.REF && o.REF.voz && o.S && o.S.ref) { const z = o.REF.voz, u = Uint8Array.from(atob(z.pcm || z.file), c => c.charCodeAt(0)); let sr = z.sr, ch; if (z.pcm) ch = [new Int16Array(u.buffer)]; else { await ensureAudio(); const b = await actx.decodeAudioData(u.buffer); sr = b.sampleRate; ch = [i16(b.getChannelData(0))]; } o.S.ref.id = 'r' + Date.now().toString(36); try { await dbPut('projects', 'ref:' + o.S.ref.id, { voz: { sr, ch } }); } catch (e) { toast('No hay sitio para guardar la voz'); console.warn('[DarkHead] voz', e); } } else if (o.S && o.S.ref && o.S.ref.voz && !(await dbGet('projects', 'ref:' + o.S.ref.id))) o.S.ref.voz = false;
    await loadState({ S: o.S, AUDIO: A }); save(); toast('Proyecto abierto'); } catch (e) { reportError('abrir archivo', e); } };

  /* ============ vistas, menú común y diálogos ============ */
  let curView = 'escenas'; const foldOpen = {};
  function show(v) {
    const was = curView; curView = v;
    document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v)); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    if (was === 'loops' && v !== 'loops') { stopPreview(); tunerOff(); }
    if (mixer) mixer.strips.forEach(s => s.meter(v === 'mezcla'));
    if (v === 'editar') { if (isLoopT(sel.t)) sel.t = 0; edClip(true); edLayout(); }
    if (v === 'pads') { padT = isLoopT(sel.t) ? 0 : sel.t; renderPadTop(); renderPads(); }
    if (v === 'mezcla') renderMixer(); if (v === 'generar') fillGen(); if (v === 'loops') renderLoops(); if (v === 'escenas') renderGrid(); if (v === 'sonidos') fillSounds();
    document.querySelector('main').scrollTop = 0;
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.v));
  const FOLD = (() => { try { return JSON.parse(localStorage.getItem('dh_fold') || '{}'); } catch (e) { return {}; } })();
  document.querySelectorAll('.bsec.fold[id]').forEach(s => { if (FOLD[s.id] != null) s.classList.toggle('shut', !FOLD[s.id]); s.querySelector('.bt').addEventListener('click', () => { s.classList.toggle('shut'); FOLD[s.id] = !s.classList.contains('shut'); try { localStorage.setItem('dh_fold', JSON.stringify(FOLD)); } catch (e) {} if (s.id === 'sWarp' || s.id === 'sDetect') requestAnimationFrame(sizeLoop); }); });
  window.addEventListener('resize', () => { if (curView === 'loops') sizeLoop(); if (curView === 'mezcla') mxEls.forEach(e => e.place && e.place()); });
  let toastT = 0; function toast(m) { const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', 3600); }
  function dialog(html) { $('dlgIn').innerHTML = html; $('dlg').classList.add('on'); }
  function closeDlg() { $('dlg').classList.remove('on'); }
  $('dlg').onclick = e => { if (e.target === $('dlg')) closeDlg(); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function guide() {
    const L = x => '<li>' + x + '</li>', B = (t, a) => '<details><summary>' + t + '</summary><ul>' + a.map(L).join('') + '</ul></details>';
    dialog('<h2>DarkHead · guía rápida</h2><div class="gdl">' +
      B('Pistas y escenas', ['<b>4 pistas</b>, como el Move. La 1 es batería o pads; en las otras eliges bajo, sinte, teclas, guitarra o loop, y se pueden repetir. Se cambia tocando el nombre de la pista o en «Sonidos».', 'Toca una escena para lanzarla: entra al compás siguiente o al acabar la que suena, como elijas. Un clip: toque = elegir, otro toque = sonar, dos toques = editar.', 'Con <b>«Al acabar»</b>, debajo de las escenas, lo que lances espera a que termine la vuelta de lo que suena. Si lo tocas otra vez mientras espera, entra en el compás siguiente.', '<b>↶ y ↷</b>, arriba: deshacen y rehacen cualquier cambio (notas, sonidos, mezcla, escenas o la canción entera). En el teclado, Ctrl+Z y Ctrl+Mayús+Z.', 'Mantén pulsado un clip para copiarlo, moverlo, cambiarle la velocidad o elegir en qué vueltas suena.', 'Mantén pulsada una escena para sus vueltas, su orden, <b>su tempo</b> y el golpe al revés del final.', '«▶ Canción» toca las escenas en orden. Con <b>↻</b> encendido, al acabar vuelve a empezar sin corte hasta que la pares; se guarda con el proyecto. Los archivos exportados llevan la canción una vez.']) +
      B('Generar', ['<b>Instrumentos y partes</b>: elige el instrumento y el sonido de cada pista, el tipo de batería (real o caja de ritmos) y lo que toca, en toda la canción o por partes: arpegio en el verso, quintas en el estribillo, nada en el puente. Lo que elijas aquí se queda aunque cambies de estilo.', '<b>Desde un audio…</b>: saca partes, batería, bajo, acordes, melodía y lo que suena, y puede usar trozos de la demo como loops. Con las pistas separadas acierta mucho más. «Notas del audio: precisas» tarda más y acierta más en acordes y melodías. Si ves partes de más o de menos, cambia «Partes».', '<b>Audio y acordes a la vez</b>: en «Desde un audio», abre «Añadir los acordes o la tablatura» y pégalos. El audio pone el tempo, las partes, la batería y el ritmo; lo pegado, los acordes, el tono y las notas exactas. Si está en otro tono, se pasa al del audio. También puedes empezar por los acordes y añadir después el audio.', 'Elige estilo, tono y escala, y pulsa «Canción entera». «Sonidos y mezcla» pone también los sonidos, la mezcla y el máster del estilo.', '<b>Variar en cada compás</b>: los adornos cambian de una vuelta a otra. <b>Polimetría</b>: charles, tom y aro dan vueltas de otra longitud. <b>Hueco para la melodía</b>: las teclas callan cuando toca el sinte.', '<b>Una sola pista</b>: en «Sonidos», cada instrumento tiene «Lo que toca» (acordes, arpegio, línea…), que se aplica al momento, y 🎲 para sacar otra versión en toda la canción o solo en la escena elegida. También está al mantener pulsado un clip y al tocar el nombre de la pista. ↶ deshace.', 'Las opciones de «Generar» (tono, acordes, densidad, rellenos…) se aplican al tocarlas. Lo que hayas editado a mano no se toca.', '<b>Cambiar de estilo</b> conserva la estructura y las notas que elijas. <b>Desde un audio</b> convierte una demo en una canción del estilo que quieras, mejor con las pistas separadas.', '<b>Escribir con IA</b>: escribe lo que buscas y prepara la canción o un clip. Usa tu clave gratuita de Gemini; sin clave trabaja con las reglas de la app. Puedes pedir la canción, <b>solo una pista</b> o solo un clip, y mezclar géneros: «un bajo de cumbia sobre la batería».', '<b>Otros géneros</b>: en «Lo que toca», cada instrumento puede tocar como en la cumbia, el dembow, la salsa, el flamenco, el funk, el house, el trap… encima de cualquier estilo. Si la canción va muy rápida, el patrón se estira al doble para que se siga reconociendo.', '<b>Fusiones oscuras de ahora</b>, en la lista de estilos: cumbia siniestra y rebajada, neoperreo, dark disco, witch house, trap gótico, techno frío y flamenco oscuro.']) +
      B('Abrir canciones escritas', ['<b>MIDI, Guitar Pro y MusicXML</b>: en «Generar» o en el menú, «MIDI, Guitar Pro, PDF o partitura». Salen todos los instrumentos por separado, los puedes oír y eliges cuál va a cada pista.', '<b>PDF</b>: acordes, tablaturas escritas y tablaturas dibujadas. En estas últimas las cuerdas y los trastes son exactos y las duraciones salen de la separación entre números: repásalas. Las partituras en pentagrama y las fotos las lee la IA, si se lo pides.', '<b>Canción nueva, un instrumento o un clip</b>: lo abierto o lo pegado puede ir a la canción entera o solo a un sitio; lo demás no se toca.', '<b>Songsterr</b>: exporta allí la canción en MIDI o Guitar Pro (es parte de su plan de pago) y abre aquí el archivo.', 'Si pegas acordes sin títulos, la app busca sola las partes que se repiten.']) +
      B('Escribir un riff o copiarlo de una captura', ['«Generar › Escribir tablatura» (o «Editar como tablatura» en un clip): elige la duración y toca cuerda y traste. Cada toque escribe una nota y avanza.', 'Encima de una nota ya escrita, tocar otro traste la cambia y conserva el ritmo: así se copia una figura en otra posición.', '«Acorde» junta varias cuerdas; «Quinta» pone el acorde de quinta entero. «Ritmo»: marcas el compás con el dedo y luego tocas los trastes.', '«Compás ▾» repite, duplica, copia o mueve. Palm mute, ligado, deslizar, bend, apagada… se oyen y viajan a Live, al Move y al MIDI como notas.', '«Desde una captura»: lee números, cuerdas y ritmo en tu aparato, sin conexión. Toca los compases que quieras y repasa los que salgan en ámbar: el recorte se queda a la vista mientras corriges.', 'En la misma captura lee los <b>nombres de los acordes</b> de encima, <b>partituras de batería</b>, hojas de <b>letra con acordes</b> (guarda los acordes, no la letra) y tablaturas escritas con texto. La batería también se puede pegar escrita: HH|x-x-…, SD, BD.', 'En Android, desde la galería: <b>Compartir › DarkHead</b>.', 'Funciona mejor con una captura que con una foto. No lee ligados, bends ni palm mute: añádelos tú. Las melodías en pentagrama siguen siendo cosa de la IA.', '<b>Canción desde un riff</b>, en «Generar»: el riff se queda como lo escribiste y se componen alrededor batería, acordes y las demás partes. Los acordes salen del riff o de la captura, y se pueden corregir.', 'Las notas apagadas y el palm mute del bajo suenan con su propio toque dentro de DarkHead. En Live y en el Move son notas cortas.']) +
      B('Tablatura de lo que grabas', ['<b>Un riff</b>: «Loops › Sacar tablatura» o «Generar › Tablatura de un riff grabado». Un bajo o una guitarra sola, hasta un minuto. Elige afinación y compases, y se abre en el editor con el acorde de cada compás.', 'Las notas en ámbar son dudosas. 🎧 toca tu grabación y «Oír», la tablatura. Para llevarla a otra zona del mástil: ⚙ › «En el mástil».', '<b>Una canción con sus pistas</b>: en «Desde un audio», «Ver tablatura y acordes» escribe bajo y guitarra por partes y la hoja de acordes, en PDF o texto, sin crear la canción.', 'Sale mejor con la guitarra limpia y sin eco. Con mucha distorsión, los acordes son aproximados. Un «5» (La5) es solo fundamental y quinta. Bends, slides y palm mute se añaden a mano.']) +
      B('Grooves de bajo', ['En el editor de tablatura, <b>Groove</b> le pone a tu riff la manera de tocar de un bajista (Hook, Wobble, Jamerson, Palladino…), un estilo de DarkHead u otro género.', '<b>Solo el toque</b> cambia acentos, duración y retraso. <b>El ritmo</b> reparte tus notas, en su orden, con ese patrón. <b>Con adornos</b> añade octavas, quintas, notas de paso y apagadas donde repites nota o queda hueco.', '«Original» compara, «Cantidad» lo suaviza y «Quitar groove» devuelve el riff como estaba. Llega igual a Live y al Move.', 'Son aproximaciones a su forma de tocar, no copias de sus líneas. Con guitarra hay toque y ritmo, sin adornos.']) +
      B('Movimientos', ['En «Editar» y en «Mezcla», <b>Movimientos</b>: mueve con el dedo el filtro, el volumen, la reverb o el eco mientras suena y se queda grabado en ese clip.', 'Salen en el WAV, en Ableton Live como automatización y en el Move dentro de cada clip.']) +
      B('Repertorio y biblioteca', ['<b>Repertorio</b>, en el menú: las canciones en el orden del concierto, con su tono, tempo y duración. Con una lista abierta, en «Escenas» pasas a la siguiente con un toque.', '«Exportar todos los sets del Move» prepara un zip con un set por canción y una hoja con el orden.', '<b>Biblioteca</b>: guarda riffs y sonidos y úsalos en cualquier canción. Los riffs se pueden pasar al tono de la canción abierta.', 'Con Google Drive conectado, el repertorio y la biblioteca van también a tus otros aparatos.', '<b>Pantalla encendida</b>, en «Audio del dispositivo»: mientras suena, siempre o como tenga el aparato.']) +
      B('Pads y edición', ['Los pads tocan la pista elegida; con «● Notas» y la música sonando, se graba en el clip. Con <b>Redoble</b>, mantén un pad para que repita, cada vez más fuerte.', 'En «Editar», «Lo que toca este clip» lo rehace como arpegio, acordes, riff, melodía… y 🎲 da otra versión. ↶ deshace.', '<b>Tablatura</b>, en «Editar»: el clip o la canción para bajo de 4 o 5 cuerdas o guitarra, en la afinación que uses (también Re abierto, Sol abierto, DADGAD, Drop D o la tuya) y con cejilla. Se copia o se guarda en PDF y en texto.', 'En «Editar», «Al tocar una nota» sirve para que una nota suene solo en una de cada dos, tres o cuatro vueltas.']) +
      B('Loops y muestras', ['Graba (Pocket Master o micro) o importa audio o vídeo: región, compases, ajuste al tempo, «Suena en», afinador y acordes para los generadores.', '<b>Trocear en pads</b> reparte un loop por los 16 pads de la pista 1.']) +
      B('Voz', ['En «Escenas», debajo de los clips: graba una escena o la canción entera con «● Escena» y «● Canción». Se guardan varias tomas y eliges cuál suena. Los efectos están en «Mezcla».', 'La voz sale en los WAV, en las pistas sueltas y en Ableton Live. En el Move siguen siendo 4 pistas.']) +
      B('Mezcla', ['Cada pista tiene un rack de hasta 6 efectos en el orden que quieras: amplis, octavador, casete, <b>FuzzHead completo</b>… Las pistas 2 a 4 pueden bajar con el bombo o la caja.', '«Escucha» te deja oírlo en mono o como en un altavoz pequeño.']) +
      B('Tocar con otras máquinas', ['«Sincronía con otras máquinas», en «Sonidos»: reloj MIDI de entrada o salida, y Ableton Link por la wifi. El reloj MIDI necesita la app instalada o Chrome; Link, la app instalada.', 'Si el móvil va justo, deja «Preparar los clips» en automático o siempre: los clips suenan ya calculados. Se calculan una vez y se guardan en el aparato: al darle otra vez al play, o al volver a abrir la app, no hay que esperar.']) +
      B('Guardar y exportar', ['<b>Ableton Live 12</b>: proyecto con Bedroom Drummer, instrumentos, efectos, pads, voz y los cambios de tempo.', '<b>Ableton Move</b>: un .ablbundle que se sube con Move Manager. El ampli, la distorsión, la compresión y el chorus van en las muestras; la reverb y el delay son los del Move. La batería lleva tu kit, con golpes suaves y segundas tomas, y el set, la tonalidad de la canción. Al exportar eliges: «Como instrumento», para cambiar de sonido y seguir la escala, o «Una muestra por nota», más fiel a la app.', '<b>Koala, MPC Sample y SP-404MK2</b>: la batería y los patrones como muestras. También puedes abrir aquí proyectos de esas máquinas.', '<b>Abrir proyectos de Live y del Move</b>: Menú › Importar › «Proyecto de Ableton Live o Move…». Para Live, la carpeta del proyecto o su .zip; para el Move, el .ablbundle. Eliges qué va en cada pista y si suena con sus propios sonidos o con los de DarkHead. Los efectos y las automatizaciones no se traen.', 'Y MIDI, WAV y pistas sueltas.']) +
      '</div><p class="note">Versión ' + VERSION + '</p><button id="gdOk" class="on">Entendido</button>');
    $('gdOk').onclick = closeDlg; $('dlgIn').querySelectorAll('details').forEach((d, i, all) => { if (!i) d.open = true; d.ontoggle = () => { if (d.open) all.forEach(x => { if (x !== d) x.open = false; }); }; });
  }
  $('hGuide').onclick = guide;
  function sceneItem() { return (async () => { const ch = await render(arrangement(sel.s)); const b = new AudioBuffer({ numberOfChannels: 2, length: ch[0].length, sampleRate: 44100 }); b.copyToChannel(ch[0], 0); b.copyToChannel(ch[1], 1); return [{ name: 'DarkHead · ' + S.scenes[sel.s].name, kind: 'loop', audio: b, bpm: S.bpm }]; })(); }
  function setupMenu() {
    if (window.SH && SH.ui && SH.ui.menu) {
      SH.ui.menu({
        me: 'darkhead', name: 'DarkHead', version: VERSION, button: '#menuBtn',
        proyecto: [{ click: '#mNew', icon: '＋' }, { click: '#mSave', icon: '💾', pri: true }, { click: '#mOpen', icon: '📂' }, { click: '#mRep', icon: '☰' }, { click: '#mLib', icon: '★' }, { click: '#mDl', icon: '⬇' }, { click: '#mOpenFile', icon: '📄' }],
        importar: [{ click: '#mScore', icon: '🎼' }, { click: '#mImp', icon: '🎸' }, { click: '#mImpAb', icon: '🎚' }, { click: '#mImpMaq', icon: '🎛' }, { label: 'Zips FLAC de Bedroom Drummer…', icon: '🥁', run: () => $('packIn').click() }],
        exportar: [{ click: '#eLive', icon: '🎚', pri: true }, { click: '#eMove', icon: '⬛', pri: true }, { click: '#eStems', icon: '🎛' }, { click: '#eKoala', icon: '🐨' }, { click: '#eMpc', icon: '▦' }, { click: '#eSp', icon: '▤' }, { click: '#eTab', icon: '🎸' }, { click: '#eMidiSong', icon: '♫' }, { click: '#eMidiScene', icon: '♫' }, { click: '#eWavSong', icon: '🔊' }, { click: '#eWavScene', icon: '🔊' }],
        apps: { kinds: ['loop'], provide: sceneItem, accept: async items => { await ensureAudio(); show('loops'); const tl = await loopTrackFor(); for (const it of items) { let b = it.audio; if (!b && it.wav) b = await actx.decodeAudioData(it.wav.slice(0)); if (b) { const ch = []; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) ch.push(b.getChannelData(i).slice()); audioToLoop({ sr: b.sampleRate, ch }, it.name, tl); } } return true; } },
        ajustes: [{ label: 'Audio del dispositivo', icon: '🔊', run: () => { show('sonidos'); const s = $('sAudio'); s.classList.remove('shut'); s.scrollIntoView({ block: 'nearest' }); } }],
        guide, report: () => reportDl()
      });
    } else $('menuBtn').onclick = () => { dialog('<h2>Menú</h2><div class="plist">' + ['mNew', 'mSave', 'mOpen', 'mRep', 'mLib', 'mDl', 'eLive', 'eMove', 'eKoala', 'eMpc', 'eSp', 'eStems', 'eTab', 'eMidiSong', 'eWavSong', 'hGuide'].map(id => '<button data-id="' + id + '"><span>' + $(id).textContent + '</span></button>').join('') + '</div>'); $('dlgIn').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { closeDlg(); $(b.dataset.id).click(); }); };
  }

  /* ============ cabecera ============ */
  $('play').onclick = () => { if (T.playing) stopAll(); else launchScene(sel.s).catch(e => reportError('reproducir', e)); };
  $('stop').onclick = () => { stopAll(); stopPreview(); };
  $('bpm').onchange = () => setBpm($('bpm').value);
  document.querySelectorAll('.rep').forEach(b => b.onclick = () => reportDl());
  document.querySelectorAll('.ver').forEach(e => e.textContent = 'DarkHead ' + VERSION);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && actx && actx.state === 'suspended') actx.resume().catch(() => {}); });

  /* ============ arranque ============ */
  (async () => {
    step('inicio ' + VERSION + (MOBILE ? ' (móvil)' : ''));
    try { const o = await dbGet('projects', '__auto__'); if (o && o.S) await loadState(o); else applyAll(); } catch (e) { console.warn('[DarkHead] estado', e); applyAll(); }
    hiReset(); setupMenu(); requestAnimationFrame(uiLoop); takeShared(); if (SY.set.mode === 'in' || SY.set.mode === 'out') setupMidi(); if (SY.set.mode === 'link') { SY.set.mode = ''; }
    loadPackFromDb().catch(e => console.warn(e)).then(loadEmbedded).then(() => warmSoon(200)).catch(e => console.warn(e));
    DH.inst.index().then(() => { if (curView === 'sonidos') renderTrackSounds(); }).catch(e => step('instrumentos incluidos: no cargan (' + e.message + ')'));
    if (!S.scenes.some(sc => Object.keys(sc.clips).length)) setTimeout(() => toast('Empieza en «Generar»: elige un estilo y pulsa «Canción entera»'), 600);
  })();
  window.DarkHead = { get G() { return mixer; }, get mixer() { return mixer; }, get S() { return S; }, get T() { return T; }, get drums() { return drums; }, get ENG() { return ENG; }, get actx() { return actx; }, get AUDIO() { return AUDIO; }, ensureAudio, launchScene, stopAll, render, arrangement, midiBlob, setKit, applyMixPreset, notesOver, show, renderGrid, genClip, audioToLoop, prepareAll, loadState, restyle, readParts, makeSong, songDialog, setInst, setLib, libOf, sndName, chop, chopDialog, regen, autoLevel, pickSound, dbPut, dbGet, tabDialog, makeTab, applyTab, get RF() { return rfUI(); }, riffEdit, movOpen, mvLive, get MVU() { return MVU(); }, get BIB() { return BIB(); }, store, openProject, impDialog, impSong, impPart, scoreFile, tabOut, tabData, tabNotes, abOpen, abBuild, abKnown, abDialog, exportMove, moveParts, moveDialog, exportLive, exportMachine, machineBank, openMachine, loadMaq, iaSong, iaClip, iaTrack, tonoDialog, FZ, AUD, fzPrep, fzKey, SY, setSync, midiMsg, extStart, steer, beatOf, timeOf, perfAt, ctxAt, VZ, vozPrep, vozAdd, vozMap, vozNew, vozRec, tempoMap, HEAL, healLog, VERSION };
})();
