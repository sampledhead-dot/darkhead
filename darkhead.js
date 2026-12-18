/* DarkHead (Sampled Head) — app: escenas y clips, pads, editor, loops (grabar, editar, warp, afinador y detección),
 * generadores, mezclador con efectos y máster, sonidos, proyectos y exportación.
 * Versión común de Sampled Head: la cambia scripts/version.py. */
(function () {
  'use strict';
  const VERSION = '26.12.72';
  const $ = id => document.getElementById(id);
  const TR = [
    { id: 'drums', name: 'Batería', short: 'Bat.', col: '#e0533d' }, { id: 'bass', name: 'Bajo', short: 'Bajo', col: '#9b7bff' },
    { id: 'synth', name: 'Sinte', short: 'Sinte', col: '#35c6c6' }, { id: 'keys', name: 'Teclas', short: 'Teclas', col: '#e2b93b' }, { id: 'loop', name: 'Loop', short: 'Loop', col: '#f0883e' }
  ];
  const HAS_BH = !!(window.BH && BH.PRESETS);
  const bhPresetIdx = name => HAS_BH ? Math.max(0, BH.PRESETS.findIndex(p => p.name === name)) : 0;
  const synthIdx = name => Math.max(0, DH.SYNTH_PRESETS.findIndex(p => p.name === name));
  const LP = DH.loop;
  // móvil: buffer de audio más grande, menos voces, reverb más corta y máster ligero en directo
  const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  const LIGHT = MOBILE;
  const AUD = (() => { try { return Object.assign({ lat: 'auto', mst: 'auto' }, JSON.parse(localStorage.getItem('dh_audio') || '{}')); } catch (e) { return { lat: 'auto', mst: 'auto' }; } })();
  const saveAud = () => { try { localStorage.setItem('dh_audio', JSON.stringify(AUD)); } catch (e) {} };

  /* ============ informe de error ============ */
  const step = t => { try { if (window.SH && SH.report) SH.report.step(t); } catch (e) {} };
  function reportDl(where, err) { if (window.SH && SH.report) SH.report.download(where, err); else alert('Informe no disponible: ' + (err && err.message || where || '')); }
  function reportError(where, e) { console.error('[DarkHead]', where, e); toast('Error en ' + where + ': ' + (e && e.message || e) + ' — se descarga el informe'); reportDl(where, e); }
  if (window.SH && SH.report) SH.report.install({ me: 'darkhead', version: VERSION, auto: true, options: () => ({ estilo: S.style, bpm: S.bpm, tonalidad: S.root, escala: S.scale, bateria: S.drums.src, calidad: S.drums.quality, paquete: drums && drums.bd ? (drums.bd.embedded ? 'incluido' : Object.keys(drums.bd.zips).length + ' zips') : 'no', grooves: DH.grooves.list.length, escenas: S.scenes.length, loops: S.loops.length, audio: actx ? actx.sampleRate + ' Hz, ' + actx.state + ', latencia ' + Math.round(((actx.baseLatency || 0) + (actx.outputLatency || 0)) * 1000) + ' ms' : 'sin crear', movil: MOBILE, ajustesAudio: AUD, master: S.master.preset + (mixer ? ' · ' + mixer.liveMode + (mixer.node ? '' : ' (sin worklet: ' + (mixer.err || '?') + ')') : ''), notasPerdidas: T.lost, bassHead: HAS_BH }) });
  else { window.addEventListener('error', e => console.error(e.message)); }

  /* ============ estado ============ */
  const fx0 = o => Object.assign({}, DH.FX0, o || {});
  const presetFor = (i, name) => (DH.FXPRESETS[TR[i].id] || {})[name] || null;
  function applyMixPreset(st, name) {
    const m = DH.MIXPRESETS[name]; if (!m) return false; st.mix = name;
    m.tracks.forEach((t, i) => { const tr = st.tracks[i]; tr.vol = t.vol; tr.pan = t.pan; tr.fx = fx0(Object.assign({}, presetFor(i, t.fx) || {}, { preset: t.fx })); });
    st.sends = Object.assign({}, m.send); st.master.preset = m.master; return true;
  }
  function newState() {
    const st = DH.STYLES[0];
    const s = {
      v: 3, name: 'Sin título', bpm: st.bpm, style: st.id, root: 9, scale: st.scale, prog: null, seed: 1, dens: 0.5, useGrooves: true, sounds: true, useLoopChords: false, loopKey: null,
      scenes: DH.SECTIONS.map(n => ({ name: n, reps: n === 'Intro' || n === 'Final' ? 1 : 2, clips: {} })).concat([{ name: 'Escena 8', reps: 1, clips: {} }]),
      tracks: TR.map(() => ({ vol: -6, pan: 0, mute: false, solo: false, fx: fx0() })),
      sends: { div: 0.75, fb: 0.35, tone: 3000, rev: 'sala', size: 1 },
      master: { preset: 'Post-punk · Clásico años 80', vol: 0, push: 0, ceil: -1 }, mix: '',
      drums: { src: 'bd', kit: {}, room: 0.35, quality: 'normal', piece: DH.PIECES.map(() => ({ vol: 0, pitch: 0, pan: 0, mute: false })) },
      bass: { preset: bhPresetIdx(st.bassPreset), vals: null },
      synth: { preset: synthIdx(st.synth[1]), cut: 1, atk: 1, rel: 1 }, keys: { preset: synthIdx(st.keys[1]), cut: 1, atk: 1, rel: 1 },
      loopIn: { dev: '', bars: 2, lat: 0, count: true }, loops: []
    };
    applyMixPreset(s, DH.STYLE_MIX[st.id]); return s;
  }
  let S = newState(), AUDIO = {};   // AUDIO: id → {sr, ch:[Float32Array]}
  let sel = { s: 1, t: 0 };            // clip elegido (escena, pista)
  const loopById = id => S.loops.find(l => l.id === id) || null;
  const clipOf = (s, t) => (S.scenes[s] && S.scenes[s].clips[TR[t].id]) || null;
  const clipBeats = c => { if (c && c.loop) { const l = loopById(c.loop); return (l ? l.bars : 2) * 4; } return (c && c.bars ? c.bars : 4) * 4; };
  const sceneBeats = s => { let m = 0; for (let t = 0; t < TR.length; t++) { const c = clipOf(s, t); if (c) m = Math.max(m, clipBeats(c)); } return m || 16; };

  /* ============ IndexedDB (sin versión fija: se crean los almacenes que falten) ============ */
  const STORES = ['projects', 'packs'];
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

  /* ============ audio ============ */
  let actx = null, mixer = null, drums = null, bassNode = null, synth = null, keys = null, starting = null, bassFallback = null;
  function latencyHint() { const l = AUD.lat === 'auto' ? (MOBILE ? 'stable' : 'low') : AUD.lat; return l === 'stable' ? 'playback' : 'interactive'; }
  function makeEngines(ctx, mx) {
    const d = new DH.Drums(ctx, mx.strips[0].in); d.maxVoices = LIGHT ? 24 : 48;
    const s1 = new DH.Synth(ctx, mx.strips[2].in), s2 = new DH.Synth(ctx, mx.strips[3].in); s1.maxVoices = s2.maxVoices = LIGHT ? 8 : 16;
    return { d, s1, s2 };
  }
  function syncDrums(d) {
    d.src = S.drums.src; d.room = S.drums.room; d.quality = S.drums.quality; Object.assign(d.kit, S.drums.kit);
    d.piece = S.drums.piece.map(p => Object.assign({}, p)); d.applyMix(); if (d.bd) d.bd.selc = {};
  }
  function bassVals() { if (!HAS_BH) return null; if (!S.bass.vals) { S.bass.vals = BH.applyPreset(BH.defaults(0), S.bass.preset); S.bass.vals[BH.P.mode] = 1; } return S.bass.vals; }
  const applyMix = () => { if (mixer) mixer.apply(S, S.bpm); };
  async function ensureAudio() {
    if (actx) { if (actx.state === 'suspended') await actx.resume(); return; }
    if (starting) return starting;
    starting = (async () => {
      step('crear audio (' + latencyHint() + ')');
      actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: latencyHint() });
      mixer = new DH.Mixer(actx, TR.map(t => t.id), { light: LIGHT });
      await mixer.initMaster(AUD.mst); mixer.meterCb = showMasterMeter;
      const e = makeEngines(actx, mixer); drums = e.d; synth = e.s1; keys = e.s2;
      if (packBd) drums.bd = packBd;
      syncDrums(drums); applySynths(); applyMix();
      if (HAS_BH) {
        try { await BH.ready(); bassNode = await BH.node(actx); bassNode.bank(0, bassVals()); bassNode.tempo(S.bpm, null, false); bassNode.connect(mixer.strips[1].in); step('BassHead listo' + (BH.hasBajos() ? ' (con bajo real)' : ' (sin bajo real)')); }
        catch (err) { console.warn('[DarkHead] BassHead', err); bassNode = null; }
      }
      if (!bassNode) { bassFallback = new DH.Synth(actx, mixer.strips[1].in); bassFallback.setPreset(synthIdx('Lead Odyssey')); toast('El motor de bajo (BassHead) no ha cargado: suena un sinte de reserva'); }
      if (actx.state === 'suspended') await actx.resume();
      step('audio listo ' + actx.sampleRate + ' Hz · máster ' + mixer.liveMode + (mixer.node ? '' : ' (sin worklet)')); setupMidi(); audInfo();
    })();
    try { await starting; } catch (e) { reportError('crear audio', e); throw e; } finally { starting = null; }
  }
  function applySynths() { if (synth) { synth.setPreset(S.synth.preset); Object.assign(synth, { cut: S.synth.cut, atk: S.synth.atk, rel: S.synth.rel }); } if (keys) { keys.setPreset(S.keys.preset); Object.assign(keys, { cut: S.keys.cut, atk: S.keys.atk, rel: S.keys.rel }); } }
  let vidx = 0;
  function fire(t, n, time, dur, eng) {
    eng = eng || { drums, bassNode, synth, keys, bassFallback };
    if (t === 0) eng.drums.hit(n.p, n.v, time);
    else if (t === 1) { if (eng.bassNode) { const id = 100 + (vidx++ % 400); eng.bassNode.on(time, 0, n.p, n.v, id); eng.bassNode.off(time + dur * 0.97, n.p, id); } else if (eng.bassFallback) eng.bassFallback.noteOn(n.p, n.v, time, dur); }
    else if (t === 2) eng.synth.noteOn(n.p, n.v, time, dur);
    else if (t === 3) eng.keys.noteOn(n.p, n.v, time, dur);
  }

  /* ============ loops: audio listo para sonar ============ */
  const loopCache = new Map();   // id → {key, buf}
  function loopBuffer(ctx, lp, bpm) {
    const a = AUDIO[lp.audio]; if (!a) return null;
    const key = [lp.ver || 0, bpm, lp.bars, lp.mode, lp.gain || 0, lp.region ? lp.region.join(',') : ''].join('|'), live = ctx === actx;
    const c = loopCache.get(lp.id); if (live && c && c.key === key) return c.buf;
    const y = LP.render(a, lp, bpm), b = ctx.createBuffer(y.ch.length, y.ch[0].length, y.sr); y.ch.forEach((x, i) => b.copyToChannel(x, i));
    if (live) loopCache.set(lp.id, { key, buf: b }); return b;
  }

  /* ============ transporte (reloj en un Worker: no se frena cuando la página está ocupada) ============ */
  const T = { playing: false, t0: 0, sched: 0, play: TR.map(() => null), q: TR.map(() => null), song: null, loopSrc: TR.map(() => []), lost: 0 };
  const LOOK = LIGHT ? 0.3 : 0.16;
  const spb = () => 60 / S.bpm;
  const beatOf = t => (t - T.t0) / spb(), timeOf = b => T.t0 + b * spb();
  const nextBar = b => Math.ceil(b / 4 - 1e-6) * 4;
  const clock = (() => {
    try { const w = new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}'], { type: 'application/javascript' }))); w.onmessage = () => tick(); return { on() { w.postMessage(25); }, off() { w.postMessage(0); } }; }
    catch (e) { let t = 0; return { on() { clearInterval(t); t = setInterval(tick, 25); }, off() { clearInterval(t); } }; }
  })();
  function setBpm(v) {
    v = Math.max(40, Math.min(240, Math.round((+v || 120) * 10) / 10)); if (actx && T.playing) { const b = beatOf(actx.currentTime); S.bpm = v; T.t0 = actx.currentTime - b * spb(); } else S.bpm = v;
    $('bpm').value = v; applyMix(); if (bassNode) bassNode.tempo(S.bpm, null, T.playing); save(); if (curView === 'loops') renderLoopInfo();
  }
  // todo lo que va a sonar, preparado ANTES de reproducir (descodificar durante la reproducción da tirones en el móvil)
  async function prepareAll(scenes) {
    await ensureAudio();
    const list = scenes || S.scenes.map((_, s) => s), notes = new Set();
    for (const s of list) { const c = clipOf(s, 0); if (c && c.notes) c.notes.forEach(n => notes.add(n.p)); }
    if (drums.src === 'bd' && drums.hasPack() && notes.size) {
      const t0 = performance.now(); let shown = false, bar = $('packBar');
      await drums.prepare([...notes], (d, n) => { if (!shown && performance.now() - t0 > 400) { shown = true; toast('Preparando la batería…'); } if (bar) bar.style.width = (d / n * 100) + '%'; });
      if (bar) bar.style.width = '0';
    }
    for (const s of list) { const c = clipOf(s, 4); const lp = c && c.loop && loopById(c.loop); if (lp) loopBuffer(actx, lp, S.bpm); }
  }
  function startClock() { T.lost = 0; clock.on(); tick(); $('play').classList.add('on'); drums.noDecode = true; }
  async function launchScene(s, song) {
    await ensureAudio();
    if (!T.playing) {
      await prepareAll(song ? null : [s]);
      T.t0 = actx.currentTime + (LIGHT ? 0.15 : 0.08); T.sched = 0; T.playing = true;
      for (let t = 0; t < TR.length; t++) { T.play[t] = clipOf(s, t) ? { s, start: 0 } : null; T.q[t] = null; }
      T.song = song ? { i: s, next: sceneBeats(s) * (S.scenes[s].reps || 1) } : null;
      startClock(); if (bassNode) bassNode.tempo(S.bpm, 0, true);
    } else {
      prepareAll([s]).catch(() => {});
      const at = nextBar(beatOf(actx.currentTime));
      for (let t = 0; t < TR.length; t++) T.q[t] = { s: clipOf(s, t) ? s : -1, at };
      T.song = song ? { i: s, next: at + sceneBeats(s) * (S.scenes[s].reps || 1) } : T.song && !song ? null : T.song;
    }
    renderGrid();
  }
  async function launchClip(s, t) {
    await ensureAudio(); if (!clipOf(s, t)) return;
    if (!T.playing) { await prepareAll([s]); T.t0 = actx.currentTime + (LIGHT ? 0.15 : 0.08); T.sched = 0; T.playing = true; T.play = TR.map(() => null); T.q = TR.map(() => null); T.play[t] = { s, start: 0 }; T.song = null; startClock(); }
    else T.q[t] = { s, at: nextBar(beatOf(actx.currentTime)) };
    renderGrid();
  }
  function stopTrack(t) { if (!T.playing) return; T.q[t] = { s: -1, at: nextBar(beatOf(actx.currentTime)) }; renderGrid(); }
  function stopAll() {
    if (!actx) return; clock.off(); T.playing = false; T.song = null;
    const now = actx.currentTime;
    mixer.strips.forEach(t => { t.gate.gain.cancelScheduledValues(now); t.gate.gain.setValueAtTime(t.gate.gain.value, now); t.gate.gain.linearRampToValueAtTime(0, now + 0.05); t.gate.gain.setValueAtTime(0, now + 0.3); t.gate.gain.linearRampToValueAtTime(1, now + 0.35); });
    T.loopSrc.forEach(a => { a.forEach(s => { try { s.stop(now + 0.05); } catch (e) {} }); a.length = 0; });
    if (bassNode) { bassNode.stop(now); bassNode.tempo(S.bpm, null, false); }
    if (synth) synth.allOff(now); if (keys) keys.allOff(now); if (drums) { drums.stopAll(now + 0.05); drums.noDecode = false; }
    T.play = TR.map(() => null); T.q = TR.map(() => null); $('play').classList.remove('on'); $('pos').textContent = '1.1';
    if (recLoop) cancelLoopRec(); renderGrid();
    if (T.lost) step('notas perdidas por retraso del reloj: ' + T.lost);
  }
  function tick() {
    if (!T.playing || !actx) return;
    const now = actx.currentTime, to = beatOf(now + LOOK), a0 = T.sched; let from = a0; if (to <= from) return;
    // si el reloj llegó tarde (página muy ocupada), lo atrasado no se toca de golpe: se salta y el tempo sigue firme
    const late = beatOf(now) - 0.02; if (from < late) { T.lost++; from = late; }
    if (T.song && T.song.next < to + 0.001 && !T.song.queued) {
      const ni = nextSongScene(T.song.i);
      if (ni < 0) { for (let t = 0; t < TR.length; t++) T.q[t] = { s: -1, at: T.song.next }; T.song.end = T.song.next; }
      else { for (let t = 0; t < TR.length; t++) T.q[t] = { s: clipOf(ni, t) ? ni : -1, at: T.song.next }; T.song = { i: ni, next: T.song.next + sceneBeats(ni) * (S.scenes[ni].reps || 1) }; }
      if (T.song.end != null) T.song.queued = true;
    }
    for (let t = 0; t < TR.length; t++) {
      let a = from, al = a0; const q = T.q[t];
      if (q && q.at < to) {
        schedTrack(t, T.play[t], a, Math.max(a, q.at), al);
        if (t === 4) T.loopSrc[4].forEach(s => { try { s.stop(Math.max(now, timeOf(q.at))); } catch (e) {} });
        T.play[t] = q.s >= 0 ? { s: q.s, start: q.at } : null; T.q[t] = null; a = Math.max(a, q.at); al = Math.max(al, q.at);
      }
      schedTrack(t, T.play[t], a, to, al);
    }
    T.sched = to;
    if (T.song && T.song.end != null && beatOf(now) > T.song.end + 0.5) stopAll();
  }
  function nextSongScene(i) { for (let k = i + 1; k < S.scenes.length; k++) if (TR.some((_, t) => clipOf(k, t))) return k; return -1; }
  function schedTrack(t, pl, a, b, al) {
    if (!pl || a >= b) return; const c = clipOf(pl.s, t); if (!c) return; const L = clipBeats(c);
    if (t === 4) {   // el loop empieza aunque el reloj llegue tarde (con el desfase correspondiente)
      const s0 = Math.min(a, al); const k0 = Math.floor((s0 - pl.start) / L), k1 = Math.floor((b - pl.start) / L);
      for (let k = Math.max(0, k0); k <= k1; k++) { const base = pl.start + k * L; if (base >= s0 && base < b) playLoopAt(c, base, L); }
      return;
    }
    const k0 = Math.floor((a - pl.start) / L), k1 = Math.floor((b - pl.start) / L);
    for (let k = Math.max(0, k0); k <= k1; k++) {
      const base = pl.start + k * L;
      for (const n of c.notes || []) { const tb = base + n.t; if (tb >= a && tb < b && n.t < L) fire(t, n, timeOf(tb), n.d * spb()); }
    }
  }
  function playLoopAt(c, beat, Lb) {
    const lp = loopById(c.loop); if (!lp) return; const buf = loopBuffer(actx, lp, S.bpm); if (!buf) return;
    const s = actx.createBufferSource(); s.buffer = buf; s.connect(mixer.strips[4].in);
    const t = timeOf(beat), off = Math.max(0, actx.currentTime - t); if (off >= Lb * spb()) return;
    s.start(Math.max(t, actx.currentTime), off, Lb * spb() - off); T.loopSrc[4].push(s); s.onended = () => { const i = T.loopSrc[4].indexOf(s); if (i >= 0) T.loopSrc[4].splice(i, 1); };
  }
  // reloj y marcas en pantalla (a ritmo moderado: en el móvil, redibujar cada fotograma quita tiempo al audio)
  let lastUi = 0;
  function uiLoop(ts) {
    requestAnimationFrame(uiLoop); if (ts - lastUi < (LIGHT ? 90 : 45)) return; lastUi = ts;
    if (T.playing && actx) {
      const b = Math.max(0, beatOf(actx.currentTime)); $('pos').textContent = (Math.floor(b / 4) + 1) + '.' + (Math.floor(b % 4) + 1);
      if (curView === 'escenas') document.querySelectorAll('.clip').forEach(el => { const s = +el.dataset.s, t = +el.dataset.t, pl = T.play[t]; const bar = el.querySelector('.bar'); if (pl && pl.s === s) { const L = clipBeats(clipOf(s, t)); bar.style.width = (((b - pl.start) % L + L) % L / L * 100) + '%'; } else if (bar.style.width !== '0px') bar.style.width = '0'; });
      if (curView === 'editar') drawEd();
    }
    if (curView === 'loops' && (prev.src || (T.playing && T.play[4]))) drawLoop();
    if (curView === 'mezcla' && mixer) meters();
  }

  /* ============ ESCENAS ============ */
  function clipLabel(c, t) {
    if (!c) return '';
    if (t === 4) { const l = loopById(c.loop); return l ? l.bars + 'c' : '?'; }
    return (c.src ? '♫' : '♪') + (c.notes || []).length + ' · ' + c.bars + 'c';
  }
  function renderGrid() {
    const g = $('grid'); g.replaceChildren();
    const hd = document.createElement('div'); hd.className = 'gh'; hd.textContent = 'Escena'; g.appendChild(hd);
    TR.forEach(t => { const h = document.createElement('div'); h.className = 'gh'; h.textContent = t.short; h.style.setProperty('--tc', t.col); g.appendChild(h); });
    S.scenes.forEach((sc, s) => {
      const b = document.createElement('button'); b.className = 'scn' + (T.playing && T.play.some(p => p && p.s === s) ? ' on' : '');
      b.innerHTML = '<span>▶ ' + esc(sc.name) + '</span><small>×' + (sc.reps || 1) + ' · ' + sceneBeats(s) / 4 + 'c</small>';
      let lp = 0; b.onclick = () => { if (lp === -1) { lp = 0; return; } launchScene(s).catch(e => reportError('lanzar escena', e)); }; b.oncontextmenu = e => { e.preventDefault(); lp = -1; sceneMenu(s); };
      b.onpointerdown = () => { lp = setTimeout(() => { lp = -1; sceneMenu(s); }, 550); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (lp > 0) { clearTimeout(lp); lp = 0; } };
      g.appendChild(b);
      TR.forEach((tr, t) => {
        const c = clipOf(s, t), e = document.createElement('button'), pl = T.play[t], q = T.q[t];
        e.className = 'clip' + (c ? ' has' : '') + (sel.s === s && sel.t === t ? ' sel' : '') + (pl && pl.s === s ? ' play' : '') + (q && q.s === s ? ' q' : '');
        e.dataset.s = s; e.dataset.t = t; if (c) e.style.background = tr.col + (pl && pl.s === s ? 'ee' : '88');
        const nm = c ? (t === 4 ? ((loopById(c.loop) || {}).name || 'Loop') : (c.name || sc.name)) : '';
        e.innerHTML = c ? '<span>' + (pl && pl.s === s ? '▶ ' : '') + esc(nm) + '</span><em>' + clipLabel(c, t) + '</em><i class="bar"></i>' : '<i class="bar"></i><em>' + (t === 4 ? '〰' : '+') + '</em>';
        e.onclick = () => { const was = sel.s === s && sel.t === t; sel = { s, t }; if (c && was) launchClip(s, t).catch(e2 => reportError('lanzar clip', e2)); renderGrid(); };
        e.ondblclick = () => { sel = { s, t }; if (t === 4) { if (c) curLoop = c.loop; show('loops'); } else show('editar'); };
        g.appendChild(e);
      });
    });
    const sp = document.createElement('div'); g.appendChild(sp);
    TR.forEach((tr, t) => { const b = document.createElement('button'); b.className = 'stopb'; b.textContent = '■'; b.title = 'Parar ' + tr.name; b.onclick = () => stopTrack(t); g.appendChild(b); });
    const c = clipOf(sel.s, sel.t); $('selInfo').textContent = S.scenes[sel.s].name + ' · ' + TR[sel.t].name + (c ? ' — otro toque: suena · dos toques: editar · mantén la escena: opciones' : ' — vacío');
  }
  function sceneMenu(s) {
    const sc = S.scenes[s];
    dialog('<h2>Escena «' + esc(sc.name) + '»</h2><div class="row"><label class="f">Nombre<input type="text" id="snN" value="' + esc(sc.name) + '"></label><label class="f sm">Vueltas<select id="snR">' + [1, 2, 3, 4, 8].map(v => '<option' + (v === (sc.reps || 1) ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label></div>' +
      '<div class="bgrp c3"><button id="snOk" class="on">Hecho</button><button id="snDup">Duplicar</button><button id="snDel">Borrar</button><button id="snUp">↑ Subir</button><button id="snDn">↓ Bajar</button></div>');
    $('snOk').onclick = () => { sc.name = $('snN').value || sc.name; sc.reps = +$('snR').value; closeDlg(); renderGrid(); save(); };
    $('snDup').onclick = () => { S.scenes.splice(s + 1, 0, JSON.parse(JSON.stringify(sc))); S.scenes[s + 1].name += ' (copia)'; closeDlg(); renderGrid(); save(); };
    $('snDel').onclick = () => { if (S.scenes.length < 2 || !confirm('¿Borrar la escena «' + sc.name + '»?')) return; S.scenes.splice(s, 1); sel.s = Math.min(sel.s, S.scenes.length - 1); closeDlg(); renderGrid(); save(); };
    $('snUp').onclick = () => { if (s < 1) return; S.scenes.splice(s - 1, 0, S.scenes.splice(s, 1)[0]); closeDlg(); renderGrid(); save(); };
    $('snDn').onclick = () => { if (s >= S.scenes.length - 1) return; S.scenes.splice(s + 1, 0, S.scenes.splice(s, 1)[0]); closeDlg(); renderGrid(); save(); };
  }
  $('sceneAdd').onclick = () => { S.scenes.push({ name: 'Escena ' + (S.scenes.length + 1), reps: 1, clips: {} }); renderGrid(); save(); };
  $('toGen').onclick = () => show('generar');
  $('songPlay').onclick = async () => { const first = S.scenes.findIndex((_, s) => TR.some((_, t) => clipOf(s, t))); if (first < 0) { toast('No hay clips: genera una canción en «Generar»'); return; } if (T.playing) stopAll(); try { await launchScene(first, true); } catch (e) { reportError('canción', e); } };

  /* ============ PADS ============ */
  const KEYS = ['z', 'x', 'c', 'v', 'a', 's', 'd', 'f', 'q', 'w', 'e', 'r', '1', '2', '3', '4'];
  let padT = 0, padOct = 0; const padEls = [];
  function padNotes(t) {
    if (t === 0) return DH.DRUM_PADS;
    const st = DH.SCALES[S.scale].st; let base = (t === 1 ? 24 : t === 2 ? 48 : 60) + S.root + 12 * padOct; if (t === 1 && base < 26) base += 12;
    const out = []; for (let k = 0; k < 16; k++) out.push(base + 12 * Math.floor(k / st.length) + st[k % st.length]); return out;
  }
  function renderPadTop() {
    const w = $('padTrack'); w.replaceChildren();
    TR.slice(0, 4).forEach((tr, i) => { const b = document.createElement('button'); b.textContent = tr.name; b.style.setProperty('--tc', tr.col); b.classList.toggle('on', i === padT); b.onclick = () => { padT = i; renderPadTop(); renderPads(); }; w.appendChild(b); });
  }
  function renderPads() {
    const g = $('pads'); g.replaceChildren(); padEls.length = 0; const ns = padNotes(padT), col = TR[padT].col; g.style.setProperty('--tc', col);
    for (let r = 3; r >= 0; r--) for (let c = 0; c < 4; c++) {
      const k = r * 4 + c, n = ns[k], e = document.createElement('button'); e.className = 'pad' + (padT && k % DH.SCALES[S.scale].st.length === 0 ? ' root' : '');
      e.innerHTML = '<b>' + esc(padT === 0 ? (DH.NOTE_NAMES[n] || n) : DH.noteName(n)) + '</b><small>' + (padT === 0 ? n : '') + '</small><u>' + KEYS[k].toUpperCase() + '</u>';
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); padDown(k, 'p' + ev.pointerId, 0.85); });
      e.addEventListener('pointerup', ev => padUp('p' + ev.pointerId)); e.addEventListener('pointercancel', ev => padUp('p' + ev.pointerId)); e.addEventListener('pointerleave', ev => padUp('p' + ev.pointerId));
      padEls[k] = e; g.appendChild(e);
    }
    $('padInfo').textContent = padT ? DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name.toLowerCase() + ' · oct ' + (padOct > 0 ? '+' : '') + padOct : 'Bedroom Drummer';
    $('padRec').classList.toggle('on', recOn);
  }
  $('octDn').onclick = () => { padOct = Math.max(-2, padOct - 1); renderPads(); };
  $('octUp').onclick = () => { padOct = Math.min(2, padOct + 1); renderPads(); };
  $('padRec').onclick = () => { recOn = !recOn; $('rec').classList.toggle('on', recOn); renderPads(); toast(recOn ? 'Grabar notas: con la escena sonando, lo que toques entra en el clip' : 'Grabación de notas apagada'); };
  const held = new Map();
  async function padDown(k, who, v) {
    try { await ensureAudio(); } catch (e) { return; }
    const n = padNotes(padT)[k]; if (n == null) return; playNoteNow(padT, n, v, who);
    const el = padEls[k]; if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 120); }
  }
  function playNoteNow(t, n, v, who, noRec) {
    const now = actx.currentTime;
    if (t === 0) drums.hit(n, v, now);
    else if (t === 1) { if (bassNode) bassNode.on(now, 0, n, v, 900); else if (bassFallback) bassFallback.noteOn(n, v, now, 0.4); }
    else { const eng = t === 2 ? synth : keys; held.set(who + 'v', eng.noteOn(n, v, now, 30)); }
    const rec = noRec ? null : recNote(t, n, v); held.set(who, { t, n, rec, t0: now });
  }
  function padUp(who) {
    const h = held.get(who); if (!h) return; held.delete(who); const now = actx.currentTime;
    if (h.t === 1 && bassNode) bassNode.off(now, h.n, 900);
    const v = held.get(who + 'v'); if (v) { (h.t === 2 ? synth : keys).release(v, now); held.delete(who + 'v'); }
    if (h.rec && h.t > 0) { const d = Math.max(0.25, Math.round((now - h.t0) / spb() / 0.25) * 0.25); h.rec.d = Math.min(d, 16); renderGrid(); save(); }
  }
  function recNote(t, n, v) {
    if (!recOn || !T.playing || t === 4) return null;
    let pl = T.play[t]; const b = beatOf(actx.currentTime);
    if (!pl) { const s = sel.s; if (!clipOf(s, t)) S.scenes[s].clips[TR[t].id] = { notes: [], bars: +$('edBars').value || 4 }; pl = T.play[t] = { s, start: Math.floor(b / 4) * 4 }; }
    const c = clipOf(pl.s, t), L = clipBeats(c); let pos = Math.round((((b - pl.start) % L + L) % L) / 0.25) * 0.25; if (pos >= L) pos = 0;
    if (c.notes.some(x => x.p === n && Math.abs(x.t - pos) < 0.01)) return null;
    const note = { t: pos, d: 0.25, p: n, v }; c.notes.push(note); c.notes.sort((a, b2) => a.t - b2.t); return note;
  }
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Space') { e.preventDefault(); T.playing ? stopAll() : launchScene(sel.s); return; }
    const k = KEYS.indexOf(e.key.toLowerCase()); if (k >= 0 && curView === 'pads') padDown(k, 'k' + e.key, 0.85);
  });
  document.addEventListener('keyup', e => { const k = KEYS.indexOf(e.key.toLowerCase()); if (k >= 0) padUp('k' + e.key); });
  let midiOk = false;
  function setupMidi() {
    if (midiOk || !navigator.requestMIDIAccess) return; midiOk = true;
    navigator.requestMIDIAccess().then(m => {
      const hook = () => m.inputs.forEach(i => { i.onmidimessage = ev => { const [st, n, v] = ev.data, ty = st & 0xf0; if (ty === 0x90 && v > 0) { if (padT === 0 && n >= 36 && n < 52 && !DH.NOTE_NAMES[n]) padDown(n - 36, 'm' + n, v / 127); else playNoteNow(padT, n, v / 127, 'm' + n); } else if (ty === 0x80 || (ty === 0x90 && v === 0)) padUp('m' + n); }; });
      hook(); m.onstatechange = hook;
    }).catch(() => {});
  }

  /* ============ EDITAR ============ */
  const ED = { cw: 26, rh: 22, lw: 70, rows: [], undo: [] };
  const edCv = $('ed'), edWrap = $('edwrap'); let clipboard = null;
  function edClip(create) {
    let c = clipOf(sel.s, sel.t);
    if (!c && create && sel.t !== 4) { c = S.scenes[sel.s].clips[TR[sel.t].id] = { notes: [], bars: +$('edBars').value || 4 }; renderGrid(); }
    return c;
  }
  function edRows() {
    if (sel.t === 0) return DH.DRUM_ROWS.slice().reverse().map(p => ({ p, name: DH.NOTE_NAMES[p], hi: false }));
    const lo = sel.t === 1 ? 26 : sel.t === 2 ? 45 : 48, hi = sel.t === 1 ? 57 : 88, st = DH.SCALES[S.scale].st, rows = [];
    const c = edClip(); let a = lo, b = hi; if (c) for (const n of c.notes || []) { a = Math.min(a, n.p); b = Math.max(b, n.p); }
    for (let p = b; p >= a; p--) { const d = ((p - S.root) % 12 + 12) % 12; rows.push({ p, name: DH.noteName(p), hi: st.includes(d), root: d === 0 }); }
    return rows;
  }
  function edLayout() {
    if (sel.t === 4) { sel.t = 0; }
    ED.rows = edRows(); ED.lw = sel.t === 0 ? 112 : 52; ED.rh = sel.t === 0 ? 26 : 20;
    const c = edClip(), bars = c ? c.bars : +$('edBars').value; if (c) $('edBars').value = c.bars;
    const W = ED.lw + bars * 16 * ED.cw, H = ED.rows.length * ED.rh, dpr = window.devicePixelRatio || 1;
    edCv.width = W * dpr; edCv.height = H * dpr; edCv.style.width = W + 'px'; edCv.style.height = H + 'px'; edCv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    $('edTitle').textContent = S.scenes[sel.s].name + ' · ' + TR[sel.t].name; $('edTitle').style.color = TR[sel.t].col;
    drawEd();
  }
  function drawEd() {
    const g = edCv.getContext('2d'), c = edClip(), W = parseFloat(edCv.style.width), H = parseFloat(edCv.style.height), sl = edWrap.scrollLeft;
    g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, W, H);
    ED.rows.forEach((r, i) => { g.fillStyle = r.root ? '#2a1820' : r.hi ? '#151922' : '#0d1015'; if (sel.t === 0) g.fillStyle = i % 2 ? '#141820' : '#10131a'; g.fillRect(ED.lw, i * ED.rh, W, ED.rh); });
    const steps = (c ? c.bars : +$('edBars').value) * 16;
    for (let s = 0; s <= steps; s++) { const x = ED.lw + s * ED.cw; g.fillStyle = s % 16 === 0 ? '#5a6170' : s % 4 === 0 ? '#2b313b' : '#1a1e25'; g.fillRect(x, 0, s % 16 === 0 ? 2 : 1, H); }
    if (c) {
      const col = TR[sel.t].col;
      for (const n of c.notes || []) { const i = ED.rows.findIndex(r => r.p === n.p); if (i < 0) continue; const x = ED.lw + n.t * 4 * ED.cw, w = Math.max(4, (sel.t === 0 ? 0.25 : n.d) * 4 * ED.cw - 2);
        g.globalAlpha = 0.45 + 0.55 * n.v; g.fillStyle = col; g.fillRect(x + 1, i * ED.rh + 2, w, ED.rh - 4); g.globalAlpha = 1; if (n.v > 0.95) { g.fillStyle = '#fff'; g.fillRect(x + 1, i * ED.rh + 2, 3, ED.rh - 4); } }
      const pl = T.play[sel.t]; if (T.playing && pl && pl.s === sel.s) { const L = clipBeats(c), b = ((beatOf(actx.currentTime) - pl.start) % L + L) % L; g.fillStyle = '#fff'; g.fillRect(ED.lw + b * 4 * ED.cw, 0, 2, H); }
    }
    g.fillStyle = '#1a1e25'; g.fillRect(sl, 0, ED.lw, H); g.font = '600 12px Barlow, system-ui'; g.textBaseline = 'middle';
    ED.rows.forEach((r, i) => { g.fillStyle = r.root ? '#ff8aa0' : r.hi || sel.t === 0 ? '#e9ecf1' : '#6d7380'; g.fillText(r.name, sl + 6, i * ED.rh + ED.rh / 2); });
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
    if (gest.moved && sel.t > 0 && Math.abs(e.clientX - gest.x0) > Math.abs(e.clientY - gest.y0)) {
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
      const c = edClip(true); if (c) { snapshot(); const p = ED.rows[gest.h.row].p, t = gest.h.st / 4, i = c.notes.findIndex(n => n.p === p && t >= n.t - 0.01 && t < n.t + Math.max(0.25, sel.t === 0 ? 0.25 : n.d) - 0.01);
        if (i >= 0) c.notes.splice(i, 1); else { c.notes.push({ t, d: sel.t === 0 ? 0.25 : 0.5, p, v: 0.8 }); if (actx) { playNoteNow(sel.t, p, 0.8, 'ed', true); setTimeout(() => padUp('ed'), 200); } } c.notes.sort((a, b) => a.t - b.t); }
      renderGrid(); save();
    } else if (gest.changed) { renderGrid(); save(); }
    gest = null; drawEd();
  }
  edCv.addEventListener('pointerup', endPtr);
  edCv.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); if (gest && !gest.pinch) { clearTimeout(gest.lp); gest = null; } else if (gest && ptr.size === 0) gest = null; });
  edWrap.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = edWrap.getBoundingClientRect(), fx = e.clientX - r.left, old = ED.cw; ED.cw = Math.max(8, Math.min(90, ED.cw * (e.deltaY < 0 ? 1.15 : 0.87))); const sl = edWrap.scrollLeft; edLayout(); edWrap.scrollLeft = (sl + fx - ED.lw) * ED.cw / old + ED.lw - fx; }, { passive: false });
  $('zIn').onclick = () => { ED.cw = Math.min(90, ED.cw * 1.25); edLayout(); };
  $('zOut').onclick = () => { ED.cw = Math.max(8, ED.cw / 1.25); edLayout(); };
  $('edBars').onchange = () => { const c = edClip(); if (c) { c.bars = +$('edBars').value; renderGrid(); save(); } edLayout(); };
  $('edUndo').onclick = () => { const c = edClip(); const u = ED.undo.pop(); if (c && u != null) { c.notes = JSON.parse(u); renderGrid(); drawEd(); save(); } };
  $('edClear').onclick = () => { const c = edClip(); if (!c) return; if (!confirm('¿Vaciar el clip?')) return; snapshot(); c.notes = []; renderGrid(); edLayout(); save(); };
  $('edCopy').onclick = () => { const c = edClip(); if (c) { clipboard = { t: sel.t, c: JSON.parse(JSON.stringify(c)) }; toast('Clip copiado'); } };
  $('edPaste').onclick = () => { if (!clipboard) return toast('No hay nada copiado'); if (clipboard.t !== sel.t && (clipboard.t === 0 || sel.t === 0)) return toast('Ese clip es de otro tipo de pista'); snapshot(); S.scenes[sel.s].clips[TR[sel.t].id] = JSON.parse(JSON.stringify(clipboard.c)); renderGrid(); edLayout(); save(); };
  $('edGen').onclick = () => { readGen(); snapshot(); if (genClip(sel.s, sel.t)) { renderGrid(); edLayout(); save(); } };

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
  function assignLoop(s, id, on) { if (on) S.scenes[s].clips.loop = { loop: id }; else if (S.scenes[s].clips.loop && S.scenes[s].clips.loop.loop === id) delete S.scenes[s].clips.loop; }
  function touchLoop(lp) { lp.ver = (lp.ver || 0) + 1; loopCache.delete(lp.id); LV.mono.delete(lp.audio + ':' + lp.ver); }
  function renderLoops() {
    const w = $('lList'); w.replaceChildren();
    if (curLoop && !loopById(curLoop)) curLoop = null; if (!curLoop && S.loops.length) curLoop = S.loops[0].id;
    S.loops.forEach(lp => { const b = document.createElement('button'); b.textContent = lp.name + ' · ' + lp.bars + 'c'; b.classList.toggle('on', lp.id === curLoop); b.onclick = () => { if (curLoop === lp.id) return renameLoop(lp); curLoop = lp.id; LV.ana = null; stopPreview(); renderLoops(); }; w.appendChild(b); });
    if (!S.loops.length) { const n = document.createElement('span'); n.className = 'note'; n.textContent = 'Graba con ● (Pocket Master o micro) o importa un audio o un vídeo.'; w.appendChild(n); }
    const lp = loopById(curLoop); ['lEdit', 'sWarp', 'sDetect'].forEach(id => $(id).hidden = !lp); $('lDel').disabled = !lp;
    $('lInfo').textContent = S.loops.length ? S.loops.length + (S.loops.length === 1 ? ' loop' : ' loops') : '';
    if (lp) { const d = LP.dur(AUDIO[lp.audio]); if (LV.lp !== lp.id) { LV.lp = lp.id; LV.a = 0; LV.b = d; } LV.b = Math.min(LV.b, d); $('lBarsN').value = lp.bars; $('lMode').value = lp.mode; $('lGain').value = lp.gain || 0; renderLoopInfo(); renderLoopScenes(); requestAnimationFrame(sizeLoop); }
    $('lRecBars').value = S.loopIn.bars; $('lLat').value = S.loopIn.lat; $('lCount').value = S.loopIn.count ? '1' : '0';
  }
  function renameLoop(lp) { const n = prompt('Nombre del loop:', lp.name); if (n) { lp.name = n.slice(0, 28); renderLoops(); renderGrid(); save(); } }
  function renderLoopInfo() {
    const lp = loopById(curLoop); if (!lp) return; const rd = lp.region[1] - lp.region[0];
    $('lTempo').textContent = '≈ ' + loopBpm(lp).toFixed(1).replace('.', ',') + ' BPM · ' + rd.toFixed(2).replace('.', ',') + ' s' + (lp.mode !== 'raw' && Math.abs(loopBpm(lp) - S.bpm) > 0.3 ? ' → ' + S.bpm : '');
    $('lKey').textContent = LV.ana && LV.ana.id === lp.id ? DH.NOTA[LV.ana.r.key.root] + ' ' + DH.SCALES[LV.ana.r.key.scale].name.toLowerCase() : '';
  }
  function renderLoopScenes() {
    const lp = loopById(curLoop), w = $('lScenes'); w.replaceChildren(); if (!lp) return;
    S.scenes.forEach((sc, s) => { const c = sc.clips.loop, on = !!(c && c.loop === lp.id), b = document.createElement('button'); b.textContent = sc.name; b.classList.toggle('on', on);
      if (c && !on) b.title = 'Ahora suena «' + ((loopById(c.loop) || {}).name || '?') + '»';
      b.onclick = () => { assignLoop(s, lp.id, !on); renderLoopScenes(); renderGrid(); save(); }; w.appendChild(b); });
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
    else if (T.playing && T.play[4] && clipOf(T.play[4].s, 4) && clipOf(T.play[4].s, 4).loop === lp.id) { const L = lp.bars * 4, b = ((beatOf(actx.currentTime) - T.play[4].start) % L + L) % L; ph = lp.region[0] + b / L * (lp.region[1] - lp.region[0]); }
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
    const s = actx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(mixer.strips[4].in); prev.t0 = actx.currentTime + 0.03; prev.dur = buf.duration; prev.lp = lp.id; s.start(prev.t0); prev.src = s;
    $('lPlay').textContent = '■'; $('lPlay').classList.add('on');
  }
  $('lPlay').onclick = () => { if (prev.src) stopPreview(); else startPreview().catch(e => reportError('escuchar loop', e)); };
  // tempo y warp
  $('lBarsN').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.bars = +$('lBarsN').value; touchLoop(lp); renderLoops(); renderGrid(); save(); if (prev.src) startPreview(); };
  $('lMode').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.mode = $('lMode').value; touchLoop(lp); renderLoopInfo(); save(); if (prev.src) startPreview(); };
  $('lGain').replaceChildren(...[-12, -9, -6, -3, 0, 3, 6, 9, 12].map(v => new Option((v > 0 ? '+' : '') + v + ' dB', v)));
  $('lGain').onchange = () => { const lp = loopById(curLoop); if (!lp) return; lp.gain = +$('lGain').value; touchLoop(lp); save(); if (prev.src) startPreview(); };
  $('lStart').onclick = () => { const lp = loopById(curLoop); if (!lp) return; const a = AUDIO[lp.audio], len = lp.region[1] - lp.region[0], st = LP.firstOnset(LP.slice(a, Math.max(0, lp.region[0] - 0.05), lp.region[1])) + Math.max(0, lp.region[0] - 0.05);
    lp.region = [st, Math.min(LP.dur(a), st + len)]; touchLoop(lp); drawLoop(); renderLoopInfo(); save(); toast('La región empieza en el primer golpe'); };
  $('lGuess').onclick = () => { const lp = loopById(curLoop); if (!lp) return; const a = AUDIO[lp.audio], bpm = LP.tempo(a, lp.region[0], lp.region[1]) || S.bpm, rd = lp.region[1] - lp.region[0];
    lp.bars = LP.guessBars(rd, bpm, true); touchLoop(lp); renderLoops(); renderGrid(); save(); toast('Tempo probable ' + bpm + ' BPM → ' + lp.bars + ' compases (' + loopBpm(lp).toFixed(1).replace('.', ',') + ' BPM)'); };
  $('lUseBpm').onclick = () => { const lp = loopById(curLoop); if (!lp) return; setBpm(loopBpm(lp)); toast('Canción a ' + S.bpm + ' BPM, el tempo del loop'); };
  $('lDel').onclick = () => { const lp = loopById(curLoop); if (!lp || !confirm('¿Borrar el loop «' + lp.name + '»?')) return; stopPreview(); S.scenes.forEach((_, s) => assignLoop(s, lp.id, false)); S.loops = S.loops.filter(l => l !== lp); if (!S.loops.some(l => l.audio === lp.audio)) delete AUDIO[lp.audio]; curLoop = null; renderLoops(); renderGrid(); save(); };
  // importar audio o vídeo como loop
  async function importLoop(file) {
    await ensureAudio(); toast('Leyendo «' + file.name + '»…');
    const b = await actx.decodeAudioData(await file.arrayBuffer()), ch = []; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) ch.push(b.getChannelData(i).slice());
    return audioToLoop({ sr: b.sampleRate, ch }, file.name.replace(/\.[^.]+$/, ''));
  }
  function audioToLoop(a, name) {
    // un loop se toma entero desde el primer golpe; una toma larga (más de 24 s), 4 u 8 compases al tempo detectado
    const d = LP.dur(a), st = Math.min(d * 0.5, LP.firstOnset(a)), len = d - st, t0 = LP.tempo(a, st, Math.min(d, st + 30));
    let bars, end;
    if (len > 24 && t0) { bars = 8 * 240 / t0 <= len ? 8 : 4; end = st + bars * 240 / t0; }
    else { bars = LP.guessBars(len, t0 || S.bpm, !!t0); end = d; }
    const lp = addLoop(a, name, { region: [st, end], bars });
    if (!clipOf(sel.s, 4)) assignLoop(sel.s, lp.id, true);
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
  async function startLoopRec() {
    await ensureAudio(); const s = sel.s; tunerOff();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: S.loopIn.dev ? { exact: S.loopIn.dev } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } });
    if (!startLoopRec.mod) { const u = URL.createObjectURL(new Blob([RECPROC], { type: 'application/javascript' })); startLoopRec.mod = actx.audioWorklet.addModule(u).catch(() => actx.audioWorklet.addModule('data:text/javascript;base64,' + btoa(RECPROC))); }
    await startLoopRec.mod;
    const src = actx.createMediaStreamSource(stream), node = new AudioWorkletNode(actx, 'dh-rec', { numberOfInputs: 1, numberOfOutputs: 0 }); src.connect(node);
    const chunks = []; node.port.onmessage = e => chunks.push(e.data);
    const bars = S.loopIn.bars; let startB;
    if (!T.playing) {
      await prepareAll([s]); const pre = S.loopIn.count ? 4 : 0; T.t0 = actx.currentTime + 0.15 + pre * spb(); T.sched = -pre; T.playing = true; T.play = TR.map((_, t) => t !== 4 && clipOf(s, t) ? { s, start: 0 } : null); T.q = TR.map(() => null);
      startClock(); startB = 0;
      for (let i = 0; i < pre; i++) click(timeOf(-pre + i), i === 0);
    } else startB = nextBar(beatOf(actx.currentTime));
    const endB = startB + bars * 4; recLoop = { stream, node, src, chunks, s, startB, endB };
    toast('Grabando ' + bars + (bars === 1 ? ' compás' : ' compases') + '…'); $('rec').classList.add('on'); $('lRec').classList.add('on');
    const wait = () => { if (!recLoop) return; if (actx.currentTime > timeOf(endB) + 0.4 + (actx.outputLatency || 0)) finishLoopRec(); else setTimeout(wait, 50); }; wait();
  }
  function click(t, acc) { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = acc ? 1600 : 1000; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.06); }
  function cancelLoopRec() { if (!recLoop) return; recLoop.stream.getTracks().forEach(t => t.stop()); recLoop.src.disconnect(); recLoop = null; $('rec').classList.toggle('on', recOn); $('lRec').classList.remove('on'); }
  function finishLoopRec() {
    const R = recLoop; recLoop = null; R.stream.getTracks().forEach(t => t.stop()); R.src.disconnect(); $('lRec').classList.remove('on');
    const sr = actx.sampleRate, lat = (actx.outputLatency || 0) + (actx.baseLatency || 0) + S.loopIn.lat / 1000;
    const f0 = Math.round((timeOf(R.startB) + lat) * sr), n = Math.round((R.endB - R.startB) * spb() * sr), C = Math.min(2, R.chunks[0] ? R.chunks[0].ch.length : 1);
    const ch = Array.from({ length: C }, () => new Float32Array(n));
    for (const c of R.chunks) { const o = c.f - f0; for (let k = 0; k < C; k++) { const x = c.ch[k] || c.ch[0]; for (let i = 0; i < x.length; i++) { const j = o + i; if (j >= 0 && j < n) ch[k][j] = x[i]; } } }
    const a = { sr, ch }, pk = LP.peak(a), bars = (R.endB - R.startB) / 4;
    const lp = addLoop(a, 'Loop ' + (S.loops.length + 1), { region: [0, n / sr], bars });
    assignLoop(R.s, lp.id, true); curLoop = lp.id;
    if (T.playing) T.q[4] = { s: R.s, at: R.endB + Math.ceil((actx.currentTime - timeOf(R.endB)) / spb() / 4 + 1e-6) * 4 };
    $('rec').classList.toggle('on', recOn); renderGrid(); if (curView === 'loops') renderLoops(); save();
    toast(pk < 0.003 ? 'Grabado, pero casi sin señal: revisa la entrada' : '«' + lp.name + '» grabado (' + bars + (bars === 1 ? ' compás' : ' compases') + ')');
  }
  async function recButton() {
    if (recLoop) return cancelLoopRec();
    try { await startLoopRec(); } catch (e) { toast('No se pudo grabar: ' + e.message); console.error(e); }
  }
  $('lRec').onclick = recButton;
  $('rec').onclick = async () => {
    if (sel.t === 4 || curView === 'loops') return recButton();
    recOn = !recOn; $('rec').classList.toggle('on', recOn); $('padRec').classList.toggle('on', recOn); toast(recOn ? 'Grabar notas: lo que toques en Pads entra en el clip' : 'Grabación de notas apagada');
  };

  /* ============ GENERAR ============ */
  function fillGen() {
    $('gStyle').replaceChildren(...DH.STYLES.map(s => new Option(s.name, s.id))); $('gStyle').value = S.style;
    $('gRoot').replaceChildren(...DH.NOTA.map((n, i) => new Option(n, i))); $('gRoot').value = S.root;
    $('gScale').replaceChildren(...DH.SCALES.map((s, i) => new Option(s.name, i))); $('gScale').value = S.scale;
    $('gProg').replaceChildren(new Option('Los del estilo', ''), ...DH.PROGS.map((p, i) => new Option(p.name, i))); $('gProg').value = S.prog == null ? '' : S.prog;
    $('gDens').value = S.dens; $('gSeed').value = S.seed; updGen();
  }
  function updGen() {
    const st = DH.STYLES.find(s => s.id === $('gStyle').value) || DH.STYLES[0], n = DH.grooves.list.filter(g => g.kind === 'groove').length;
    $('gRef').textContent = st.ref + ' · ' + st.bpm + ' BPM';
    $('gGroove').classList.toggle('on', S.useGrooves && n > 0); $('gGroove').disabled = !n; $('gSounds').classList.toggle('on', S.sounds);
    $('gLoopCh').disabled = !S.loopKey; $('gLoopCh').classList.toggle('on', !!(S.useLoopChords && S.loopKey));
    const lk = S.loopKey && S.useLoopChords ? 'Acordes de «' + S.loopKey.name + '»: ' + S.loopKey.chords.map(LP.chordName).join(' · ') : '';
    $('gNote').textContent = [n ? n + ' grooves de Bedroom Drummer' : 'Cargando grooves…', lk, S.sounds ? 'mezcla: ' + (DH.STYLE_MIX[st.id] || '–') : ''].filter(Boolean).join(' · ');
    $('gProg').disabled = !!(S.useLoopChords && S.loopKey);
  }
  function readGen() { S.style = $('gStyle').value; S.root = +$('gRoot').value; S.scale = +$('gScale').value; S.prog = $('gProg').value === '' ? null : +$('gProg').value; S.dens = +$('gDens').value; S.seed = +$('gSeed').value || 1; }
  $('gStyle').onchange = () => { const st = DH.STYLES.find(s => s.id === $('gStyle').value); if (!(S.useLoopChords && S.loopKey)) $('gScale').value = st.scale; readGen(); updGen(); save(); };
  ['gRoot', 'gScale', 'gProg', 'gDens', 'gSeed'].forEach(id => $(id).onchange = () => { readGen(); renderPads(); save(); });
  $('gDice').onclick = () => { $('gSeed').value = Math.floor(Math.random() * 99999) + 1; readGen(); save(); };
  $('gGroove').onclick = () => { S.useGrooves = !S.useGrooves; updGen(); save(); };
  $('gSounds').onclick = () => { S.sounds = !S.sounds; updGen(); save(); };
  $('gLoopCh').onclick = () => { if (!S.loopKey) return; S.useLoopChords = !S.useLoopChords; if (S.useLoopChords) { S.root = S.loopKey.root; S.scale = S.loopKey.scale; fillGen(); } updGen(); save(); };
  function genOpts(sec) { const lc = S.useLoopChords && S.loopKey; return { style: S.style, root: lc ? S.loopKey.root : S.root, scale: lc ? S.loopKey.scale : S.scale, prog: S.prog, seed: S.seed, dens: S.dens, useGrooves: S.useGrooves && DH.grooves.list.length > 0, bpm: S.bpm, sec, chords: lc ? S.loopKey.chords : null }; }
  function applyStyleSounds() {
    const st = DH.STYLES.find(s => s.id === S.style); if (!st) return; setBpm(st.bpm);
    if (HAS_BH) { S.bass.preset = bhPresetIdx(st.bassPreset); S.bass.vals = null; if (bassNode) bassNode.bank(0, bassVals()); }
    if (st.synth) S.synth.preset = synthIdx(st.synth[1]); if (st.keys) S.keys.preset = synthIdx(st.keys[1]); applySynths();
    if (DH.STYLE_MIX[st.id]) { applyMixPreset(S, DH.STYLE_MIX[st.id]); applyMix(); }
    fillSounds(); renderMixer();
  }
  $('gSong').onclick = () => {
    readGen(); const has = S.scenes.some(sc => ['drums', 'bass', 'synth', 'keys'].some(k => sc.clips[k]));
    if (has && !confirm('Se sustituyen las escenas de la canción (los loops se conservan). ¿Seguir?')) return;
    const keepBpm = S.useLoopChords && S.loopKey; const bpm0 = S.bpm;
    if (S.sounds) { applyStyleSounds(); if (keepBpm) setBpm(bpm0); }
    const o = genOpts(); if (keepBpm) o.bpm = S.bpm;
    const scenes = DH.gen.song(o);
    if (scenes.grooveSong && !keepBpm) { setBpm(scenes.grooveSong.bpm); toast('Grooves de «' + scenes.grooveSong.song + '» (' + scenes.grooveSong.bpm + ' BPM)'); }
    scenes.forEach((g, i) => { if (!S.scenes[i]) S.scenes[i] = { name: g.name, reps: 1, clips: {} }; const sc = S.scenes[i]; sc.name = g.name; sc.reps = g.name === 'Intro' || g.name === 'Final' ? 1 : 2; for (const k of ['drums', 'bass', 'synth', 'keys']) { if (g.clips[k]) sc.clips[k] = g.clips[k]; else delete sc.clips[k]; } });
    sel = { s: 1, t: 0 }; renderGrid(); save(); if (!scenes.grooveSong || keepBpm) toast('Canción generada · ' + (DH.STYLES.find(s => s.id === S.style) || {}).name); show('escenas');
    prepareAll().catch(() => {});
  };
  function genClip(s, t) {
    if (t === 4) { toast('La columna Loop es para audio: ve a «Loops»'); return false; } const sc = S.scenes[s], sec = DH.SECTIONS.includes(sc.name) ? sc.name : 'Verso', cur = clipOf(s, t);
    const o = genOpts(sec); o.bars = cur ? cur.bars : (sec === 'Intro' || sec === 'Final' ? 2 : 4); o.seed = S.seed + s * 13 + t;
    const g = DH.gen.clip(TR[t].id, o); if (g.notes.length) sc.clips[TR[t].id] = { notes: g.notes, bars: o.bars, src: g.src }; else delete sc.clips[TR[t].id]; return true;
  }
  $('gScene').onclick = () => { readGen(); for (let t = 0; t < 4; t++) genClip(sel.s, t); renderGrid(); save(); prepareAll([sel.s]).catch(() => {}); toast('Escena «' + S.scenes[sel.s].name + '» generada'); };
  $('gClip').onclick = () => { readGen(); if (!genClip(sel.s, sel.t)) return; renderGrid(); save(); toast(TR[sel.t].name + ' de «' + S.scenes[sel.s].name + '» generado'); };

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
  let mxEls = [];
  function renderMixer() {
    const w = $('mx'); w.replaceChildren(); mxEls = [];
    TR.forEach((t, i) => {
      const s = S.tracks[i], ch = fader(w, s.mute ? 'mut' : '', t.short, t.col, () => s.vol, v => { s.vol = v; applyMix(); save(); }, 0);
      const ms = document.createElement('div'); ms.className = 'ms'; ms.innerHTML = '<button class="m">M</button><button class="s">S</button>'; ch.appendChild(ms);
      const [bm, bs] = ms.querySelectorAll('button'); bm.classList.toggle('on', s.mute); bs.classList.toggle('on', s.solo);
      bm.onclick = () => { s.mute = !s.mute; bm.classList.toggle('on', s.mute); ch.classList.toggle('mut', s.mute); applyMix(); save(); };
      bs.onclick = () => { s.solo = !s.solo; bs.classList.toggle('on', s.solo); applyMix(); save(); };
      mxEls.push(ch);
    });
    const mch = fader(w, 'master', 'Máster', '#e8edf4', () => S.master.vol, v => { S.master.vol = v; applyMix(); save(); renderMasterK(); }, 0);
    const sp = document.createElement('div'); sp.className = 'ms'; sp.style.visibility = 'hidden'; sp.innerHTML = '<button>·</button>'; mch.appendChild(sp); mxEls.push(mch);
    $('mixName').textContent = S.mix || ''; $('mxInfo').textContent = 'doble toque: 0 dB';
    renderFx(); renderSends(); renderMaster();
  }
  function meters() {
    mixer.strips.forEach((st, i) => { const el = mxEls[i]; if (!el) return; const l = st.level(), d = l > 1e-5 ? 20 * Math.log10(l) : -90; el.meter.style.height = Math.max(0, Math.min(100, (d + 54) / 54 * 100)) + '%'; el.meter.classList.toggle('hot', l > 0.89); });
    const m = mixer.mt, el = mxEls[5]; if (el && m) { const p = Math.max(m.pk[0], m.pk[1]), d = p > 1e-5 ? 20 * Math.log10(p) : -90; el.meter.style.height = Math.max(0, Math.min(100, (d + 54) / 54 * 100)) + '%'; }
  }
  function showMasterMeter(m) {
    if (curView !== 'mezcla') return; const p = Math.max(m.pk[0], m.pk[1]), pd = p > 1e-5 ? 20 * Math.log10(p) : -90;
    $('mstGr').style.width = Math.min(100, Math.max(0, m.gr || 0) / 12 * 100) + '%';
    $('mstMeter').textContent = 'Pico ' + (pd < -80 ? '–' : pd.toFixed(1).replace('.', ',')) + ' dB · ' + (m.lufs < -69 ? '–' : m.lufs.toFixed(1).replace('.', ',')) + ' LUFS · reducción ' + Math.max(0, m.gr || 0).toFixed(1).replace('.', ',') + ' dB';
  }
  // mandos genéricos: [clave, nombre, min, max, paso, formato] o select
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
  function renderFx() {
    const host = $('fxs'); host.replaceChildren();
    TR.forEach((tr, i) => {
      const s = S.tracks[i], fx = s.fx = fx0(s.fx), sec = document.createElement('div'); sec.className = 'bsec fold' + (foldOpen['fx' + i] ? '' : ' shut'); sec.style.setProperty('--acc', tr.col);
      sec.innerHTML = '<div class="bt">' + tr.name + ' · efectos <small></small></div>'; const small = sec.querySelector('small'); small.textContent = fx.preset || '';
      sec.querySelector('.bt').onclick = () => { sec.classList.toggle('shut'); foldOpen['fx' + i] = !sec.classList.contains('shut'); };
      const ps = document.createElement('select'); const P = DH.FXPRESETS[tr.id] || {}; ps.appendChild(new Option('Personalizado', '')); for (const n of Object.keys(P)) ps.appendChild(new Option(n, n)); ps.value = P[fx.preset] ? fx.preset : '';
      const kn = document.createElement('div'); kn.className = 'kn';
      const build = () => knobs(kn, [
        { k: 'pan', n: 'Panorama', min: -1, max: 1, st: 0.05, f: fPan, z: 0, tr: true },
        { k: 'hp', n: 'Corte de graves', min: 0, max: 400, st: 5, f: fHz, z: 0 },
        { k: 'lo', n: 'Graves', min: -12, max: 12, st: 0.5, f: fDb, z: 0 }, { k: 'hi', n: 'Agudos', min: -12, max: 12, st: 0.5, f: fDb, z: 0 },
        { k: 'mid', n: 'Medios', min: -12, max: 12, st: 0.5, f: fDb, z: 0 }, { k: 'midF', n: 'Frec. medios', num: true, opts: [[0, 'La del instrumento']].concat(DH.MIDF.map(v => [v, v >= 1000 ? (v / 1000).toString().replace('.', ',') + ' kHz' : v + ' Hz'])) },
        { k: 'comp', n: 'Compresión', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }, { k: 'drive', n: 'Saturación', min: 0, max: 1, st: 0.05, f: fPct, z: 0 },
        { k: 'mod', n: 'Modulación', opts: Object.entries(DH.MODS) }, { k: 'modAmt', n: 'Cantidad', min: 0, max: 1, st: 0.05, f: fPct, z: 0 },
        { k: 'dly', n: 'Envío a delay', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }, { k: 'rev', n: 'Envío a reverb', min: 0, max: 1, st: 0.05, f: fPct, z: 0 }
      ], new Proxy(fx, { get: (o, k) => k === 'pan' ? s.pan : o[k], set: (o, k, v) => { if (k === 'pan') s.pan = v; else o[k] = v; return true; } }), k => { if (k !== 'pan') { fx.preset = 'Personalizado'; ps.value = ''; small.textContent = 'Personalizado'; } applyMix(); save(); });
      ps.onchange = () => { if (!ps.value) return; s.fx = fx0(Object.assign({}, P[ps.value], { preset: ps.value })); renderFx(); applyMix(); save(); };
      build(); sec.append(ps, kn); host.appendChild(sec);
    });
  }
  const DIVS = [[0.25, '1/16'], [0.5, '1/8'], [0.75, '1/8 con puntillo'], [1, '1/4'], [1.5, '3/8'], [2, '1/2'], [0.0625, 'Slap']];
  function renderSends() {
    const sd = S.sends; $('sendInfo').textContent = (DH.REVERBS[sd.rev] || {}).name + ' · ' + (DIVS.find(d => d[0] === sd.div) || ['', ''])[1];
    knobs($('sendK'), [
      { k: 'div', n: 'Delay', num: true, opts: DIVS }, { k: 'fb', n: 'Repeticiones', min: 0, max: 0.9, st: 0.05, f: fPct },
      { k: 'tone', n: 'Tono del delay', min: 800, max: 8000, st: 100, f: v => Math.round(v) + ' Hz' }, { k: 'rev', n: 'Reverb', opts: Object.entries(DH.REVERBS).map(([k, v]) => [k, v.name]) },
      { k: 'size', n: 'Tamaño de la reverb', min: 0.4, max: 1.6, st: 0.05, f: v => Math.round(v * 100) + ' %', w2: true }
    ], sd, () => { applyMix(); save(); $('sendInfo').textContent = (DH.REVERBS[sd.rev] || {}).name + ' · ' + (DIVS.find(d => d[0] === sd.div) || ['', ''])[1]; });
  }
  function renderMaster() {
    const s = $('mstPre'); s.replaceChildren(); const groups = {};
    for (const p of DH.MASTER_PRESETS) { if (!groups[p.c]) { groups[p.c] = document.createElement('optgroup'); groups[p.c].label = p.c; s.appendChild(groups[p.c]); } groups[p.c].appendChild(new Option(p.n, p.n)); }
    s.value = S.master.preset; s.onchange = () => { S.master.preset = s.value; applyMix(); save(); renderMasterK(); };
    renderMasterK();
  }
  function renderMasterK() {
    const m = S.master; if (m.push == null) m.push = 0; if (m.ceil == null) m.ceil = -1;
    $('mstInfo').textContent = m.preset + (mixer ? ' · en directo: ' + ({ full: 'completo', lite: 'ligero', off: 'apagado' }[mixer.liveMode] || '') : '');
    knobs($('mstK'), [{ k: 'push', n: 'Empuje', min: -6, max: 6, st: 0.5, f: fDb, z: 0 }, { k: 'ceil', n: 'Techo', min: -3, max: -0.1, st: 0.1, f: fDb, z: -1 }, { k: 'vol', n: 'Volumen de salida', min: -24, max: 6, st: 0.5, f: fDb, z: 0, w2: true }], m, k => { applyMix(); save(); if (k === 'vol' && mxEls[5]) mxEls[5].place(); });
  }
  function fillMixPresets() { const s = $('mixPre'); s.replaceChildren(...Object.keys(DH.MIXPRESETS).map(n => new Option(n, n))); s.value = S.mix && DH.MIXPRESETS[S.mix] ? S.mix : (DH.STYLE_MIX[S.style] || Object.keys(DH.MIXPRESETS)[0]); }
  $('mixApply').onclick = () => { if (applyMixPreset(S, $('mixPre').value)) { applyMix(); renderMixer(); save(); toast('Mezcla «' + S.mix + '» aplicada'); } };

  /* ============ SONIDOS ============ */
  let packEntries = [];
  function fillSounds() {
    $('dSrc').value = S.drums.src; $('dQual').value = S.drums.quality; $('dRoom').value = S.drums.room; $('dRoomV').textContent = fPct(S.drums.room);
    const k = $('kits'); k.replaceChildren();
    for (const p of DH.PIECES) {
      const avail = DH.BD_KITS[p.id].filter(kit => !packBd || packBd.maps[kit + ' ' + DH.BD_MAPNAME[p.id] + ' Close']);
      const l = document.createElement('label'); l.innerHTML = '<span>' + p.name + '</span>'; const s = document.createElement('select');
      (avail.length ? avail : DH.BD_KITS[p.id]).forEach(x => s.appendChild(new Option(x, x))); s.value = S.drums.kit[p.id] || s.options[0].value; S.drums.kit[p.id] = s.value;
      s.disabled = !(packBd && Object.keys(packBd.maps).length); s.onchange = () => { S.drums.kit[p.id] = s.value; if (drums) { syncDrums(drums); if (!T.playing) drums.prepare(p.notes).catch(() => {}); } save(); };
      l.appendChild(s); k.appendChild(l);
    }
    const ks = [...new Set(DH.PIECES.map(p => S.drums.kit[p.id]))]; $('kitsInfo').textContent = ks.length === 1 ? ks[0] : ks.length + ' kits';
    const pc = $('pieces'); pc.replaceChildren();
    DH.PIECES.forEach((p, i) => {
      const s = S.drums.piece[i], row = document.createElement('div'); row.style.cssText = 'display:grid;grid-template-columns:74px 1fr 1fr 1fr 40px;gap:6px;align-items:center;font-size:12px';
      row.innerHTML = '<span>' + p.name + '</span>';
      [['vol', -24, 12, 0.5, 'Volumen'], ['pitch', -12, 12, 0.5, 'Tono'], ['pan', -1, 1, 0.05, 'Panorama']].forEach(([kk, a, b, st, n]) => { const r = document.createElement('input'); r.type = 'range'; r.min = a; r.max = b; r.step = st; r.value = s[kk]; r.title = n; r.oninput = () => { s[kk] = +r.value; if (drums) syncDrums(drums); save(); }; r.ondblclick = () => { s[kk] = 0; r.value = 0; if (drums) syncDrums(drums); save(); }; row.appendChild(r); });
      const m = document.createElement('button'); m.textContent = 'M'; m.style.cssText = 'min-height:32px;padding:0'; m.classList.toggle('on', s.mute); m.onclick = () => { s.mute = !s.mute; m.classList.toggle('on', s.mute); if (drums) syncDrums(drums); save(); }; row.appendChild(m);
      pc.appendChild(row);
    });
    const bp = $('bPreset'); bp.replaceChildren();
    if (HAS_BH) {
      const g1 = document.createElement('optgroup'), g2 = document.createElement('optgroup'); g1.label = 'Sintetizados'; g2.label = 'Bajo eléctrico real';
      BH.PRESETS.forEach((p, i) => (p.v[0] >= BH.FIRST_REAL ? g2 : g1).appendChild(new Option(p.name, i))); bp.append(g2, g1); bp.value = S.bass.preset;
      const bc = $('bCtrls'); bc.replaceChildren(); const vals = bassVals();
      [['tone', 'Tono'], ['decay', 'Decay'], ['char', 'Carácter'], ['sub', 'Sub'], ['drive', 'Saturación'], ['comp', 'Compresión'], ['glide', 'Glide']].forEach(([id, name]) => {
        const i = BH.P[id], pr = BH.PARAMS[i], l = document.createElement('label'); l.innerHTML = '<span>' + name + '<b>' + Math.round((vals[i] - pr.min) / (pr.max - pr.min) * 100) + ' %</b></span>'; const r = document.createElement('input'); r.type = 'range'; r.min = pr.min; r.max = pr.max; r.step = 0.01; r.value = vals[i];
        r.oninput = () => { vals[i] = +r.value; l.querySelector('b').textContent = Math.round((vals[i] - pr.min) / (pr.max - pr.min) * 100) + ' %'; if (bassNode) bassNode.set(0, i, vals[i]); save(); }; l.appendChild(r); bc.appendChild(l);
      });
    } else bp.appendChild(new Option('BassHead no disponible', 0));
    for (const [sid, cid, key] of [['sPreset', 'sCtrls', 'synth'], ['kPreset', 'kCtrls', 'keys']]) {
      const s = $(sid); s.replaceChildren(...DH.SYNTH_PRESETS.map((p, i) => new Option(p.name, i))); s.value = S[key].preset;
      knobs($(cid), [{ k: 'cut', n: 'Brillo', min: 0.25, max: 2.5, st: 0.05, f: v => '×' + (+v).toFixed(2).replace('.', ','), z: 1 }, { k: 'atk', n: 'Ataque', min: 0.2, max: 4, st: 0.05, f: v => '×' + (+v).toFixed(2).replace('.', ','), z: 1 }, { k: 'rel', n: 'Suelta', min: 0.2, max: 4, st: 0.05, f: v => '×' + (+v).toFixed(2).replace('.', ','), z: 1 }], S[key], () => { applySynths(); save(); });
    }
    $('aLat').value = AUD.lat; $('aMst').value = AUD.mst;
    packInfo(); audInfo();
  }
  function audInfo() { $('audInfo').textContent = actx ? actx.sampleRate + ' Hz · ' + Math.round(((actx.baseLatency || 0) + (actx.outputLatency || 0)) * 1000) + ' ms' + (LIGHT ? ' · móvil' : '') : (LIGHT ? 'móvil: modo ligero' : ''); }
  $('aLat').onchange = () => { AUD.lat = $('aLat').value; saveAud(); toast('Latencia: se aplica al volver a abrir DarkHead'); };
  $('aMst').onchange = () => { AUD.mst = $('aMst').value; saveAud(); if (mixer) { mixer.liveSetting = AUD.mst; mixer.setMaster(S.master, true); } renderMasterK(); };
  $('bPreset').onchange = () => { if (!HAS_BH) return; S.bass.preset = +$('bPreset').value; S.bass.vals = null; if (bassNode) bassNode.bank(0, bassVals()); fillSounds(); save(); };
  $('sPreset').onchange = () => { S.synth.preset = +$('sPreset').value; applySynths(); save(); };
  $('kPreset').onchange = () => { S.keys.preset = +$('kPreset').value; applySynths(); save(); };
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
  function useBd(bd, grooves) { packBd = bd; if (drums) { drums.bd = bd; drums.cache.clear(); syncDrums(drums); } if (grooves) DH.grooves.list = grooves; fillSounds(); updGen(); }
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
  function arrangement(onlyScene) {
    const out = []; let b = 0;
    const list = onlyScene != null ? [onlyScene] : S.scenes.map((_, s) => s).filter(s => TR.some((_, t) => clipOf(s, t)));
    for (const s of list) { const len = sceneBeats(s), reps = onlyScene != null ? 2 : (S.scenes[s].reps || 1); out.push({ s, start: b, len: len * reps }); b += len * reps; }
    return { parts: out, beats: b };
  }
  function notesOver(t, A) {
    const out = [];
    for (const p of A.parts) { const c = clipOf(p.s, t); if (!c || t === 4) continue; const L = clipBeats(c); for (let k = 0; k * L < p.len; k++) for (const n of c.notes || []) { const tb = k * L + n.t; if (tb < p.len && n.t < L) out.push({ t: p.start + tb, d: Math.min(n.d, p.len - tb), p: n.p, v: n.v }); } }
    return out;
  }
  function midiBlob(A) { const tr = [{ name: 'Batería (mapa Bedroom Drummer)', ch: 9 }, { name: 'Bajo', ch: 0 }, { name: 'Sinte', ch: 1 }, { name: 'Teclas', ch: 2 }].map((x, t) => Object.assign(x, { notes: notesOver(t, A) })).filter(x => x.notes.length); return new Blob([DH.midi.write(tr, S.bpm)], { type: 'audio/midi' }); }
  async function render(A, only) {
    await ensureAudio(); if (S.drums.src === 'bd' && drums.hasPack()) await drums.prepare([...new Set(notesOver(0, A).map(n => n.p))]);
    const sr = 44100, secs = A.beats * spb() + 3, oc = new OfflineAudioContext(2, Math.ceil(secs * sr), sr);
    const mx = new DH.Mixer(oc, TR.map(t => t.id), { light: false }); await mx.initMaster(only != null ? 'off' : 'full');
    const e = makeEngines(oc, mx); e.d.bd = drums.bd; e.d.cache = drums.cache; syncDrums(e.d); e.d.decode = async () => null; e.d.maxVoices = 64; e.s1.maxVoices = e.s2.maxVoices = 32;
    const s1 = e.s1, s2 = e.s2; s1.setPreset(S.synth.preset); Object.assign(s1, { cut: S.synth.cut, atk: S.synth.atk, rel: S.synth.rel }); s2.setPreset(S.keys.preset); Object.assign(s2, { cut: S.keys.cut, atk: S.keys.atk, rel: S.keys.rel });
    const st = JSON.parse(JSON.stringify(S)); if (only != null) st.tracks.forEach((t, i) => { t.mute = i !== only; t.solo = false; }); mx.apply(st, S.bpm); mx.setMaster(st.master, true);
    const t0 = 0.05, tm = b => t0 + b * spb(), eng = { drums: e.d, synth: s1, keys: s2, bassNode: null, bassFallback: null };
    for (let t = 0; t < 4; t++) { if (only != null && only !== t) continue; if (t === 1) continue; for (const n of notesOver(t, A)) fire(t, n, tm(n.t), n.d * spb(), eng); }
    if (only == null || only === 1) {
      const bn = notesOver(1, A);
      if (bn.length) {
        if (HAS_BH && BH.isReady()) { const ev = []; bn.forEach((n, i) => { ev.push({ t: tm(n.t), on: true, b: 0, note: n.p, vel: n.v, idx: 100 + (i % 400) }, { t: tm(n.t) + n.d * spb() * 0.97, on: false, note: n.p, idx: 100 + (i % 400) }); });
          const x = BH.render({ sr, frames: Math.ceil(secs * sr), bpm: S.bpm, banks: { 0: bassVals() }, events: ev }); const b = oc.createBuffer(1, x.length, sr); b.copyToChannel(x, 0); const s = oc.createBufferSource(); s.buffer = b; s.connect(mx.strips[1].in); s.start(0); }
        else { const fb = new DH.Synth(oc, mx.strips[1].in); fb.setPreset(synthIdx('Lead Odyssey')); bn.forEach(n => fb.noteOn(n.p, n.v, tm(n.t), n.d * spb())); }
      }
    }
    if (only == null || only === 4) for (const p of A.parts) { const c = clipOf(p.s, 4), lp = c && loopById(c.loop); if (!lp) continue; const L = clipBeats(c), b = loopBuffer(oc, lp, S.bpm); if (!b) continue; for (let k = 0; k * L < p.len; k++) { const s = oc.createBufferSource(); s.buffer = b; s.connect(mx.strips[4].in); s.start(tm(p.start + k * L), 0, Math.min(L, p.len - k * L) * spb()); } }
    const out = await oc.startRendering(), L = out.getChannelData(0), R2 = out.getChannelData(1);
    let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R2[i]));
    if (pk > 0.891) { const k = 0.891 / pk; for (let i = 0; i < L.length; i++) { L[i] *= k; R2[i] *= k; } step('exportar: bajado ' + (20 * Math.log10(k)).toFixed(1) + ' dB para no recortar'); }
    return [L, R2];
  }
  function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const fname = () => (S.name || 'DarkHead').replace(/[^\wáéíóúñÁÉÍÓÚÑ .-]+/g, '').trim().replace(/\s+/g, '_') || 'DarkHead';
  async function busy(msg, fn) { toast(msg); try { await fn(); } catch (e) { reportError(msg, e); } }
  $('eMidiSong').onclick = () => { const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); dl(midiBlob(A), fname() + '.mid'); };
  $('eMidiScene').onclick = () => dl(midiBlob(arrangement(sel.s)), fname() + '_' + S.scenes[sel.s].name.replace(/\s+/g, '_') + '.mid');
  $('eWavSong').onclick = () => busy('Creando el WAV de la canción…', async () => { const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); dl(DH.wav(await render(A), 44100), fname() + '.wav'); toast('WAV listo'); });
  $('eWavScene').onclick = () => busy('Creando el WAV de la escena…', async () => { dl(DH.wav(await render(arrangement(sel.s)), 44100), fname() + '_' + S.scenes[sel.s].name.replace(/\s+/g, '_') + '.wav'); toast('WAV listo'); });
  $('eStems').onclick = () => busy('Creando las pistas sueltas (una a una)…', async () => {
    const A = arrangement(); if (!A.parts.length) return toast('No hay nada que exportar'); const files = [];
    for (let t = 0; t < TR.length; t++) { if (t < 4 ? !notesOver(t, A).length : !A.parts.some(p => clipOf(p.s, 4))) continue; const w = DH.wav(await render(A, t), 44100); files.push({ name: fname() + '/' + (t + 1) + '_' + TR[t].name + '.wav', data: new Uint8Array(await w.arrayBuffer()) }); }
    files.push({ name: fname() + '/' + fname() + '.mid', data: new Uint8Array(await midiBlob(A).arrayBuffer()) });
    files.push({ name: fname() + '/LEEME.txt', data: new TextEncoder().encode('DarkHead ' + VERSION + ' · ' + S.bpm + ' BPM · ' + DH.NOTA[S.root] + ' ' + DH.SCALES[S.scale].name + '\n\nArrastra los WAV a Ableton Live (empiezan todos en el compás 1, con ' + S.bpm + ' BPM).\nLas pistas sueltas llevan los efectos de cada instrumento y los envíos, pero no el máster (' + S.master.preset + '), para masterizar en Live.\nEl MIDI lleva la batería con el mapa de notas de Bedroom Drummer: en una pista MIDI con el plugin Bedroom Drummer suena igual (canal 10).\nEscenas: ' + A.parts.map(p => S.scenes[p.s].name + ' ×' + Math.round(p.len / sceneBeats(p.s))).join(', ') + '\n') });
    dl(DH.zip.make(files), fname() + '_pistas.zip'); toast('Pistas listas');
  });

  /* ============ proyectos ============ */
  let saveT = 0;
  function usedAudio() { const k = {}; for (const l of S.loops) if (AUDIO[l.audio]) k[l.audio] = AUDIO[l.audio]; return k; }
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { dbPut('projects', '__auto__', { S, AUDIO: usedAudio(), ts: Date.now() }).catch(e => console.warn('[DarkHead] autoguardado', e)); }, 800); }
  function migrate(o) {
    const s = o.S || o, d = newState(), N = Object.assign(newState(), s);   // d: valores por defecto (no se toca)
    N.drums = Object.assign(d.drums, s.drums); N.loopIn = Object.assign(d.loopIn, s.loopIn);
    N.drums.piece = DH.PIECES.map((_, i) => Object.assign({ vol: 0, pitch: 0, pan: 0, mute: false }, (N.drums.piece || [])[i] || {})); N.drums.kit = N.drums.kit || {};
    if (!(s.v >= 2)) N.drums.src = 'bd';
    if (!(s.v >= 3)) {   // 26.12.70/71 → 26.12.72: efectos por pista, envíos, máster con presets y biblioteca de loops
      const om = s.master || {};
      N.tracks = TR.map((_, i) => { const t = (s.tracks || [])[i] || {}; return { vol: t.vol != null ? t.vol : -6, pan: t.pan || 0, mute: !!t.mute, solo: !!t.solo, fx: fx0({ preset: 'Personalizado', drive: t.drive || 0, mod: t.chorus ? 'chorus' : '', modAmt: t.chorus || 0, dly: t.dly || 0, rev: t.rev || 0 }) }; });
      N.sends = { div: om.div || 0.75, fb: om.fb != null ? om.fb : 0.35, tone: 3000, rev: 'hall', size: Math.max(0.4, Math.min(1.6, (om.rev || 2.6) / 2.8)) };
      N.master = Object.assign({}, d.master, { vol: om.vol || 0 }); N.mix = '';
      N.loops = [];
      N.scenes.forEach(sc => { const c = sc.clips.loop; if (c && c.audio && AUDIO[c.audio]) { let lp = N.loops.find(l => l.audio === c.audio); if (!lp) { lp = { id: newLoopId() + N.loops.length, name: (c.name || 'Loop') + ' ' + (N.loops.length + 1), audio: c.audio, region: [0, LP.dur(AUDIO[c.audio])], bars: c.bars || 2, mode: 'warp', gain: 0, ver: 1 }; N.loops.push(lp); } sc.clips.loop = { loop: lp.id }; } else if (c && !c.loop) delete sc.clips.loop; });
      N.v = 3;
    } else { N.master = Object.assign(d.master, s.master); N.sends = Object.assign(d.sends, s.sends); N.tracks = TR.map((_, i) => Object.assign({ vol: -6, pan: 0, mute: false, solo: false }, (s.tracks || [])[i] || {}, { fx: fx0(((s.tracks || [])[i] || {}).fx) })); N.loops = s.loops || []; }
    return N;
  }
  function loadState(o) { AUDIO = o.AUDIO || {}; loopCache.clear(); S = migrate(o); curLoop = null; sel = { s: Math.min(1, S.scenes.length - 1), t: 0 }; applyAll(); }
  function applyAll() { $('bpm').value = S.bpm; applyMix(); if (drums) syncDrums(drums); applySynths(); if (bassNode && HAS_BH) bassNode.bank(0, bassVals()); fillGen(); fillSounds(); fillMixPresets(); renderMixer(); renderGrid(); renderPadTop(); renderPads(); if (curView === 'loops') renderLoops(); }
  $('mNew').onclick = () => { if (!confirm('¿Proyecto nuevo? Lo que no hayas guardado en «Mis proyectos» se pierde.')) return; stopAll(); S = newState(); AUDIO = {}; loopCache.clear(); curLoop = null; sel = { s: 1, t: 0 }; applyAll(); save(); };
  $('mSave').onclick = async () => { const n = prompt('Nombre del proyecto:', S.name || 'Sin título'); if (!n) return; S.name = n; try { await dbPut('projects', 'p:' + n, { S, AUDIO: usedAudio(), ts: Date.now() }); toast('Guardado en «Mis proyectos»'); save(); } catch (e) { reportError('guardar', e); } };
  $('mOpen').onclick = async () => {
    const ks = ((await dbKeys('projects')) || []).filter(k => String(k).startsWith('p:'));
    dialog('<h2>Mis proyectos</h2><div class="plist">' + (ks.length ? ks.map(k => '<button data-k="' + esc(k) + '"><span>' + esc(k.slice(2)) + '</span><span>Abrir</span></button>').join('') : '<p class="note">Aún no hay proyectos guardados.</p>') + '</div><button id="plClose">Cerrar</button>');
    $('plClose').onclick = closeDlg;
    $('dlgIn').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { const o = await dbGet('projects', b.dataset.k); if (o) { stopAll(); loadState(o); save(); toast('Abierto: ' + b.dataset.k.slice(2)); } closeDlg(); });
  };
  const pcm16 = x => { const b = new Int16Array(x.length); for (let i = 0; i < x.length; i++) b[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))); let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const unpcm = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); const b = new Int16Array(u.buffer), x = new Float32Array(b.length); for (let i = 0; i < b.length; i++) x[i] = b[i] / 32768; return x; };
  $('mDl').onclick = () => { const A = {}, U = usedAudio(); for (const k in U) A[k] = { sr: U[k].sr, ch: U[k].ch.map(pcm16) }; dl(new Blob([JSON.stringify({ darkhead: 1, version: VERSION, S, AUDIO16: A })], { type: 'application/json' }), fname() + '.darkhead'); };
  $('openFileIn').onchange = async () => { const f = $('openFileIn').files[0]; $('openFileIn').value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); const A = {}; for (const k in o.AUDIO16 || {}) A[k] = { sr: o.AUDIO16[k].sr, ch: o.AUDIO16[k].ch.map(unpcm) }; stopAll(); loadState({ S: o.S, AUDIO: A }); save(); toast('Proyecto abierto'); } catch (e) { reportError('abrir archivo', e); } };

  /* ============ vistas, menú común y diálogos ============ */
  let curView = 'escenas'; const foldOpen = {};
  function show(v) {
    const was = curView; curView = v;
    document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v)); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    if (was === 'loops' && v !== 'loops') { stopPreview(); tunerOff(); }
    if (mixer) mixer.strips.forEach(s => s.meter(v === 'mezcla'));
    if (v === 'editar') { if (sel.t !== 4) edClip(true); edLayout(); }
    if (v === 'pads') { padT = Math.min(sel.t, 3); renderPadTop(); renderPads(); }
    if (v === 'mezcla') renderMixer(); if (v === 'generar') { fillGen(); } if (v === 'loops') renderLoops(); if (v === 'escenas') renderGrid();
    document.querySelector('main').scrollTop = 0;
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.v));
  // secciones plegables (se recuerda cuáles están abiertas)
  const FOLD = (() => { try { return JSON.parse(localStorage.getItem('dh_fold') || '{}'); } catch (e) { return {}; } })();
  document.querySelectorAll('.bsec.fold[id]').forEach(s => { if (FOLD[s.id] != null) s.classList.toggle('shut', !FOLD[s.id]); s.querySelector('.bt').addEventListener('click', () => { s.classList.toggle('shut'); FOLD[s.id] = !s.classList.contains('shut'); try { localStorage.setItem('dh_fold', JSON.stringify(FOLD)); } catch (e) {} if (s.id === 'sWarp' || s.id === 'sDetect') requestAnimationFrame(sizeLoop); }); });
  window.addEventListener('resize', () => { if (curView === 'loops') sizeLoop(); if (curView === 'mezcla') mxEls.forEach(e => e.place && e.place()); });
  let toastT = 0; function toast(m) { const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', 3400); }
  function dialog(html) { $('dlgIn').innerHTML = html; $('dlg').classList.add('on'); }
  function closeDlg() { $('dlg').classList.remove('on'); }
  $('dlg').onclick = e => { if (e.target === $('dlg')) closeDlg(); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function guide() {
    dialog('<h2>DarkHead · guía rápida</h2><ol style="padding-left:18px;line-height:1.5;margin:0">' +
      '<li><b>Generar</b>: estilo, tono y escala, y «Canción entera». «Sonidos y mezcla» pone también los sonidos, la mezcla y el máster del estilo.</li>' +
      '<li><b>Escenas</b>: toca una escena para lanzarla (entra al compás siguiente). Un clip: toque = elegir, otro toque = sonar, dos toques = editar. Mantén pulsada una escena para sus opciones.</li>' +
      '<li><b>Pads</b>: toca la pista elegida; con «● Notas» y la música sonando, se graba en el clip.</li>' +
      '<li><b>Loops</b>: graba (Pocket Master o micro) o importa audio o vídeo. Ajusta la región (arrastra los tiradores), los compases y el warp. «Suena en» elige en qué escenas suena cada loop. «Analizar» saca la tonalidad y los acordes para los generadores; el afinador usa la misma entrada.</li>' +
      '<li><b>Mezcla</b>: faders (doble toque = 0 dB), efectos de cada instrumento con presets, delay y reverb, y el máster con los presets de SampledHead Editor.</li>' +
      '<li><b>Sonidos</b>: kits de Bedroom Drummer por pieza, bajo de BassHead, sintes y ajustes de audio del dispositivo.</li>' +
      '<li><b>Exportar</b> (☰): MIDI, WAV y pistas sueltas para Ableton.</li></ol>' +
      '<p class="note">Versión ' + VERSION + '</p><button id="gdOk" class="on">Entendido</button>');
    $('gdOk').onclick = closeDlg;
  }
  $('hGuide').onclick = guide;
  function sceneItem() { return (async () => { const ch = await render(arrangement(sel.s)); const b = new AudioBuffer({ numberOfChannels: 2, length: ch[0].length, sampleRate: 44100 }); b.copyToChannel(ch[0], 0); b.copyToChannel(ch[1], 1); return [{ name: 'DarkHead · ' + S.scenes[sel.s].name, kind: 'loop', audio: b, bpm: S.bpm }]; })(); }
  function setupMenu() {
    if (window.SH && SH.ui && SH.ui.menu) {
      SH.ui.menu({
        me: 'darkhead', name: 'DarkHead', version: VERSION, button: '#menuBtn',
        proyecto: [{ click: '#mNew', icon: '＋' }, { click: '#mSave', icon: '💾', pri: true }, { click: '#mOpen', icon: '📂' }, { click: '#mDl', icon: '⬇' }, { click: '#mOpenFile', icon: '📄' }],
        importar: [{ click: '#mImp', icon: '🎸' }, { label: 'Zips FLAC de Bedroom Drummer…', icon: '🥁', run: () => $('packIn').click() }],
        exportar: [{ click: '#eStems', icon: '🎛', pri: true }, { click: '#eMidiSong', icon: '♫' }, { click: '#eMidiScene', icon: '♫' }, { click: '#eWavSong', icon: '🔊' }, { click: '#eWavScene', icon: '🔊' }],
        apps: { kinds: ['loop'], provide: sceneItem, accept: async items => { await ensureAudio(); show('loops'); for (const it of items) { let b = it.audio; if (!b && it.wav) b = await actx.decodeAudioData(it.wav.slice(0)); if (b) { const ch = []; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) ch.push(b.getChannelData(i).slice()); audioToLoop({ sr: b.sampleRate, ch }, it.name); } } return true; } },
        ajustes: [{ label: 'Audio del dispositivo', icon: '🔊', run: () => { show('sonidos'); const s = $('sAudio'); s.classList.remove('shut'); s.scrollIntoView({ block: 'nearest' }); } }],
        guide, report: () => reportDl()
      });
    } else $('menuBtn').onclick = () => { dialog('<h2>Menú</h2><div class="plist">' + ['mNew', 'mSave', 'mOpen', 'mDl', 'eStems', 'eMidiSong', 'eWavSong', 'hGuide'].map(id => '<button data-id="' + id + '"><span>' + $(id).textContent + '</span></button>').join('') + '</div>'); $('dlgIn').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { closeDlg(); $(b.dataset.id).click(); }); };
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
    try { const o = await dbGet('projects', '__auto__'); if (o && o.S) loadState(o); else applyAll(); } catch (e) { console.warn('[DarkHead] estado', e); applyAll(); }
    setupMenu(); requestAnimationFrame(uiLoop);
    loadPackFromDb().catch(e => console.warn(e)).then(loadEmbedded);
    if (!S.scenes.some(sc => Object.keys(sc.clips).length)) setTimeout(() => toast('Empieza en «Generar»: elige un estilo y pulsa «Canción entera»'), 600);
  })();
  window.DarkHead = { get G() { return mixer; }, get mixer() { return mixer; }, get S() { return S; }, get T() { return T; }, get drums() { return drums; }, get actx() { return actx; }, get AUDIO() { return AUDIO; }, ensureAudio, launchScene, stopAll, render, arrangement, midiBlob, show, renderGrid, genClip, audioToLoop, prepareAll, loadState, VERSION };
})();
