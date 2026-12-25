/* DarkHead — abrir proyectos de Ableton Live (.als, carpeta o .zip) y sets de Ableton Move (.ablbundle) (26.12.96).
 *   DH.open.read(files)          → P: el proyecto leído, sin decidir nada
 *   DH.open.scenes(P, 'ses'|'arr') → partes (las escenas de Session, o el Arrangement cortado en partes)
 *   DH.open.plan(P, view)        → propuesta: qué pista del proyecto va a cuál de las 4 y con qué sonido
 *   DH.open.build(P, plan, H)    → escenas, pads, loops y voz con el formato de DarkHead
 * Los tiempos van en negras. Formatos: sets guardados con Live 12.3.2 y 12.4 del usuario, y sets de Move (Song.abl). */
(function (G) {
  'use strict';
  const DH = G.DH, O = DH.open = {}, LP = DH.loop, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), dB = x => x > 1e-5 ? 20 * Math.log10(x) : -70;
  const kids = (e, tag) => { const r = []; for (let c = e && e.firstElementChild; c; c = c.nextElementSibling) if (!tag || c.tagName === tag) r.push(c); return r; };
  const sub = (e, path) => { for (const p of path.split('/')) { if (!e) return null; let f = null; for (let c = e.firstElementChild; c; c = c.nextElementSibling) if (c.tagName === p) { f = c; break; } e = f; } return e; };
  const val = (e, path, d) => { const x = path ? sub(e, path) : e, v = x && x.getAttribute('Value'); return v == null ? d : v; }, num = (e, path, d) => { const v = parseFloat(val(e, path)); return isFinite(v) ? v : d; }, man = (e, path, d) => num(e, path + '/Manual', d), yes = (e, path, d) => { const v = val(e, path); return v == null ? d : v === 'true'; };
  const base = p => String(p || '').split(/[\\/]/).pop(), key = p => base(p).normalize('NFC').toLowerCase();

  /* ---------------- archivos que trae la persona: sueltos, carpeta o zips ---------------- */
  O.addFiles = async (B, files) => {
    for (const f of files) {
      const h = new Uint8Array(await f.slice(0, 4).arrayBuffer()), path = f.webkitRelativePath || f.name;
      if (h[0] === 0x50 && h[1] === 0x4b) { const E = await DH.zip.list(f), song = E.find(e => /(^|\/)Song\.abl$/i.test(e.name)); if (song) B.sets.push({ path, move: 1, get: () => DH.zip.read(f, song) }); for (const e of E) { const n = e.name; if (/\/$|(^|\/)(__MACOSX|\._)/.test(n)) continue; const get = () => DH.zip.read(f, e); if (/\.als$/i.test(n)) B.sets.push({ path: n, get }); else B.add(n, get); } }
      else { const get = async () => new Uint8Array(await f.arrayBuffer()); if ((h[0] === 0x1f && h[1] === 0x8b) || /\.als$/i.test(f.name)) B.sets.push({ path, get }); else if (/\.abl$/i.test(f.name)) B.sets.push({ path, move: 1, get }); else B.add(path, get); }
    }
    return B;
  };
  O.box = () => { const by = new Map(); return { sets: [], by, n: 0, add(path, get) { const k = key(path); if (!by.has(k)) by.set(k, []); by.get(k).push({ path: path.replace(/\\/g, '/'), get }); this.n++; },
    find(ref) { const L = by.get(key(ref)); if (!L) return null; if (L.length === 1) return L[0]; const w = ref.replace(/\\/g, '/').toLowerCase().split('/').reverse(); let b = L[0], bs = -1; for (const x of L) { const p = x.path.toLowerCase().split('/').reverse(); let s = 0; while (s < p.length && s < w.length && p[s] === w[s]) s++; if (s > bs) { bs = s; b = x; } } return b; } }; };

  /* ---------------- AIFF (Chrome no lo abre) ---------------- */
  O.aiff = u => {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength), id = o => String.fromCharCode(u[o], u[o + 1], u[o + 2], u[o + 3]); if (id(0) !== 'FORM' || !/^AIF[FC]$/.test(id(8))) return null;
    let o = 12, C = null, D = null; while (o + 8 <= u.length) { const n = v.getUint32(o + 4), b = o + 8; if (id(o) === 'COMM') { const e = v.getUint16(b + 8), m = v.getUint32(b + 10); C = { ch: v.getUint16(b), n: v.getUint32(b + 2), bits: v.getUint16(b + 6), sr: m * Math.pow(2, (e & 0x7fff) - 16383 - 31), t: n >= 22 ? id(b + 18) : 'NONE' }; } else if (id(o) === 'SSND') D = b + 8 + v.getUint32(b); o = b + n + (n & 1); }
    if (!C || !D) return null; const le = C.t === 'sowt', fl = /^fl(32|64)$/i.test(C.t), by = fl ? +C.t.slice(2) / 8 : Math.ceil(C.bits / 8); if (!le && !fl && !/^(NONE|twos|in24|in32)$/.test(C.t)) throw new Error('AIFF comprimido (' + C.t.trim() + ')');
    const n = Math.min(C.n, Math.floor((u.length - D) / by / C.ch)), out = Array.from({ length: Math.min(2, C.ch) }, () => new Float32Array(n));
    for (let i = 0; i < n; i++) for (let c = 0; c < out.length; c++) { const p = D + (i * C.ch + c) * by; out[c][i] = fl ? (by === 8 ? v.getFloat64(p) : v.getFloat32(p)) : by === 1 ? v.getInt8(p) / 128 : by === 2 ? v.getInt16(p, le) / 32768 : by === 3 ? (le ? (u[p] | u[p + 1] << 8 | v.getInt8(p + 2) << 16) : (v.getInt8(p) << 16 | u[p + 1] << 8 | u[p + 2])) / 8388608 : v.getInt32(p, le) / 2147483648; }
    return { sr: Math.round(C.sr), ch: out };
  };
  let dctx = null;
  O.decode = async u => { const a = O.aiff(u); if (a) return a; dctx = dctx || new (G.OfflineAudioContext || G.webkitOfflineAudioContext)(1, 1, 48000); const b = await dctx.decodeAudioData(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), ch = []; for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) ch.push(b.getChannelData(c).slice()); if (ch[1]) { let d = 0; for (let i = 0; i < ch[0].length && !d; i += 7) if (Math.abs(ch[0][i] - ch[1][i]) > 1e-5) d = 1; if (!d) ch.length = 1; } return { sr: b.sampleRate, ch }; };

  /* ---------------- qué es cada pista ---------------- */
  const HIT = [[/kick|bombo|\bbd\b|bass ?drum/, 36], [/snare|\bcaja|\bsd\b|redoblante/, 38], [/clap|palma/, 38], [/rim|side ?stick|aro\b/, 42], [/open.*(hat|hh)|(hat|hh).*open|\boh\b|charles? abiert|hat abierto|hat semiab/, 68], [/pedal.*hat|hat.*pedal/, 55], [/hi-?hat|\bhats?\b|\bhh\b|\bch\b|charles|charly|hat cerr/, 57], [/floor|low ?tom|tom ?low|goliat/, 51], [/\btoms?\b|timbal/, 45], [/crash|plato|cymbal/, 73], [/\bride\b/, 83], [/tamb|shaker|maraca|pandereta|cabasa/, 91], [/cow ?bell|cencerro|campana|\bbell\b/, 86], [/conga|bongo|perc|block|clave|snap|chasquido/, 42]];
  const GM = { 35: 36, 36: 36, 37: 42, 38: 38, 39: 38, 40: 38, 41: 51, 43: 51, 45: 45, 47: 45, 48: 45, 50: 45, 42: 57, 44: 55, 46: 68, 49: 73, 57: 78, 52: 78, 55: 73, 51: 83, 59: 83, 53: 86, 54: 91, 69: 91, 70: 91, 82: 91, 56: 86 };
  const low = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/_/g, ' '), hitOf = s => { const x = low(s), h = HIT.find(q => q[0].test(x)); return h ? h[1] : 0; };
  const KW = [['bass', /bass|bajo|\b303\b|\bsub\b/], ['gtr', /guit|\bgtr\b|telecaster|strat|gretsch|hofner/], ['keys', /key|tecla|piano|organ|cuerda|string|coro|choir|\bpad\b|rhodes|clav|solina|ensemble|mellotron/], ['synth', /synth|sinte|lead|arp|seq|secuenc|pluck|juno|moog|poly/]];
  function guess(T) {   // T.g: drums, hit (una sola pieza), bass, gtr, synth, keys, loop o voz
    const n = low(T.name), d = low(T.dev); if (T.type === 'audio') return /\bvo(z|x|cal)|voice|\bvocs?\b/.test(n) ? 'voz' : 'loop';
    if (T.bd || (T.pads && !T.mel && Object.keys(T.pads).length > 2) || /drum|bater|percus/.test(n + ' ' + d)) return 'drums';
    if (/^(bat|bat\.|beats?)\b/.test(n)) return 'drums'; const kw = KW.find(k => k[1].test(n)) || KW.find(k => k[1].test(d)); if (hitOf(n) && !kw) return 'hit'; if (T.zones && T.zones.length === 1 && !kw && hitOf(T.zones[0].name)) return 'hit'; if (T.pads && !T.mel) return 'drums'; if (kw) return kw[0];
    const ps = []; let poly = 0; for (const c of T.all) for (const x of c.notes || []) ps.push(x.p); if (!ps.length) return 'synth'; ps.sort((a, b) => a - b); for (const c of T.all) { const by = {}; for (const x of c.notes || []) { const k = Math.round(x.t * 8); by[k] = (by[k] || 0) + 1; } if (Object.values(by).filter(q => q > 2).length > Object.keys(by).length * 0.3) poly++; } return ps[ps.length >> 1] < 48 ? 'bass' : poly ? 'keys' : 'synth';
  }

  /* ---------------- Ableton Live ---------------- */
  const gunzip = async u => u[0] === 0x1f && u[1] === 0x8b ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : u;
  const fileRef = r => { const f = sub(r, 'FileRef'); if (!f) return ''; const p = val(f, 'Path', ''), n = val(f, 'Name', ''), rel = val(f, 'RelativePath', null); if (rel) return rel; const L = kids(sub(f, 'RelativePath')).map(x => x.getAttribute('Dir')); return n ? L.concat(n).join('/') : p; };
  const pack = r => { const f = sub(r, 'FileRef'); return f ? val(f, 'LivePackName', '') : ''; };
  function zonesOf(d) {   // Simpler y Sampler
    const vol = man(d, 'VolumeAndPan/Volume', 0), tr = man(d, 'Pitch/TransposeKey', 0) + man(d, 'Pitch/TransposeFine', 0) / 100, one = num(d, 'Globals/PlaybackMode', 0), slice = d.tagName === 'OriginalSimpler' && one === 2;
    return kids(sub(d, 'Player/MultiSampleMap/SampleParts'), 'MultiSamplePart').map(p => { const r = sub(p, 'SampleRef'), sr = num(r, 'DefaultSampleRate', 44100) || 44100, st = kids(sub(p, 'SlicePoints'), 'SlicePoint').concat(kids(sub(p, 'ManualSlicePoints'), 'SlicePoint')).map(x => parseFloat(x.getAttribute('TimeInSeconds'))).filter(isFinite).sort((a, b) => a - b);
      return { name: val(p, 'Name', '') || base(fileRef(r)).replace(/\.\w+$/, ''), file: fileRef(r), pack: pack(r), root: num(p, 'RootKey', 60), lo: num(p, 'KeyRange/Min', 0), hi: num(p, 'KeyRange/Max', 127), vlo: num(p, 'VelocityRange/Min', 1), vhi: num(p, 'VelocityRange/Max', 127), a: num(p, 'SampleStart', 0) / sr, b: num(p, 'SampleEnd', 0) / sr, v: vol + dB(num(p, 'Volume', 1)), pan: num(p, 'Panorama', 0), p: tr + num(p, 'Detune', 0) / 100, gate: one !== 1 && !(d.tagName === 'DrumCell'), slices: slice && st.length ? st : null }; }).filter(z => z.file);
  }
  const INSTR = /^(OriginalSimpler|MultiSampler|DrumGroupDevice|InstrumentGroupDevice|DrumCell|Drift|Operator|InstrumentVector|UltraAnalog|Collision|StringStudio|LoungeLizard|InstrumentImpulse|InstrumentMeld|PluginDevice|AuPluginDevice|Vst3PluginDevice|MxDeviceInstrument)$/;
  function cellOf(d) {   // celda «Drum Sampler» de Live 12
    const r = sub(d, 'UserSample/Value/SampleRef') || d.getElementsByTagName('SampleRef')[0]; if (!r) return null; const len = num(r, 'DefaultDuration', 0) / (num(r, 'DefaultSampleRate', 44100) || 44100), s = man(d, 'Voice_PlaybackStart', 0), l = man(d, 'Voice_PlaybackLength', 1);
    return { name: base(fileRef(r)).replace(/\.\w+$/, ''), file: fileRef(r), pack: pack(r), root: 60, lo: 0, hi: 127, vlo: 1, vhi: 127, a: s * len, b: len ? Math.min(len, (s + l) * len) : 0, v: man(d, 'Volume', 0) + dB(man(d, 'Voice_Gain', 1)), pan: man(d, 'Pan', 0), p: man(d, 'Voice_Transpose', 0) + man(d, 'Voice_Detune', 0) / 100, gate: false };
  }
  function device(T, devs, deep) {   // rellena T.pads o T.zones con el primer instrumento que encuentra
    for (const d of devs) {
      const t = d.tagName; if (!yes(d, 'On/Manual', true)) continue; if (!INSTR.test(t)) { if (!/^Midi/.test(t) && !T.dev) T.fx = 1; continue; } if (!T.dev) T.dev = val(d, 'UserName', '') || t;
      if (t === 'DrumGroupDevice') { T.pads = T.pads || {}; if (val(d, 'UserName')) T.dev = val(d, 'UserName'); for (const b of kids(sub(d, 'Branches'), 'DrumBranch')) { const note = 128 - num(b, 'BranchInfo/ReceivingNote', 128), send = num(b, 'BranchInfo/SendingNote', 60), Q = { zones: null }; device(Q, kids(sub(b, 'DeviceChain/MidiToAudioDeviceChain/Devices')), 1); if (note < 0 || note > 127) continue; const nm = val(b, 'Name/UserName', '') || val(b, 'Name/EffectiveName', ''), v = dB(man(b, 'MixerDevice/Volume', 1)), pan = man(b, 'MixerDevice/Panorama', 0), on = yes(b, 'MixerDevice/On/Manual', true) && yes(b, 'MixerDevice/Speaker/Manual', true); if (Q.pads) { for (const k in Q.pads) T.pads[note] = T.pads[note] || Q.pads[k]; continue; }
        T.pads[note] = { name: nm || (Q.zones && Q.zones[0] && Q.zones[0].name) || '', zones: Q.zones || [], send, v, pan, c: num(b, 'BranchInfo/ChokeGroup', 0), off: !on, dev: Q.dev || '' }; } return true; }
      if (t === 'InstrumentGroupDevice') { const br = kids(sub(d, 'Branches'), 'InstrumentBranch'); for (const b of br) if (device(T, kids(sub(b, 'DeviceChain/MidiToAudioDeviceChain/Devices')), 1)) { if (br.length > 1) T.layers = br.length; const n = val(d, 'UserName', ''); if (n) T.dev = n; return true; } return !!T.dev; }
      if (t === 'OriginalSimpler' || t === 'MultiSampler') { const z = zonesOf(d); if (z.length) { if (z[0].slices && !deep) { const s = z[0].slices; T.pads = {}; T.sliced = 1; s.slice(0, 64).forEach((x, i) => { T.pads[36 + i] = { name: z[0].name + ' ' + (i + 1), zones: [Object.assign({}, z[0], { a: x, b: s[i + 1] || z[0].b, root: 60 })], send: 60, v: 0, pan: 0, c: 0 }; }); } else T.zones = z; } return true; }
      if (t === 'DrumCell') { const z = cellOf(d); if (z) T.zones = [z]; return true; }
      if (/Plugin/.test(t)) { const n = [...d.querySelectorAll('PluginDesc Name, PluginDesc PlugName')].map(x => x.getAttribute('Value')).find(Boolean) || val(d, 'UserName', '') || 'Plugin'; T.dev = n; if (/bedroom/i.test(n)) { T.bd = 1; T.kit = DH.live && DH.live.kitOf ? DH.live.kitOf(d) : null; } return true; }
      return true;
    }
    return false;
  }
  const midiNotes = c => { const o = []; for (const k of kids(sub(c, 'Notes/KeyTracks'), 'KeyTrack')) { const p = num(k, 'MidiKey', 60); for (const n of kids(sub(k, 'Notes'), 'MidiNoteEvent')) { if (n.getAttribute('IsEnabled') === 'false') continue; o.push({ t: +n.getAttribute('Time'), d: +n.getAttribute('Duration'), p, v: clamp((parseFloat(n.getAttribute('Velocity')) || 100) / 127, 0.02, 1) }); } } return o.sort((a, b) => a.t - b.t || a.p - b.p); };
  // un clip: s0 = por dónde empieza; a–b = vuelta (coordenadas del clip); loop
  function clipOf(c) {
    const audio = c.tagName === 'AudioClip', loop = yes(c, 'Loop/LoopOn', false), a = num(c, 'Loop/LoopStart', 0), b = num(c, 'Loop/LoopEnd', 4), X = { name: val(c, 'Name', ''), off: yes(c, 'Disabled', false), loop, a, b, s0: a + (loop ? num(c, 'Loop/StartRelative', 0) : 0), at: num(c, 'CurrentStart', 0), end: num(c, 'CurrentEnd', 0) }; const sg = sub(c, 'TimeSignature/TimeSignatures/RemoteableTimeSignature'); if (sg) X.sig = [num(sg, 'Numerator', 4), num(sg, 'Denominator', 4)];
    if (!audio) X.notes = midiNotes(c); else { const r = sub(c, 'SampleRef'); X.audio = { file: fileRef(r), pack: pack(r), warp: yes(c, 'IsWarped', true) ? kids(sub(c, 'WarpMarkers'), 'WarpMarker').map(w => [+w.getAttribute('SecTime'), +w.getAttribute('BeatTime')]).sort((x, y) => x[1] - y[1]) : null, mode: num(c, 'WarpMode', 0), v: dB(num(c, 'SampleVolume', 1)), p: num(c, 'PitchCoarse', 0) + num(c, 'PitchFine', 0) / 100 }; if (X.audio.warp && X.audio.warp.length < 2) X.audio.warp = null; } return X;
  }
  O.readLive = async (u, name) => {
    const xml = new DOMParser().parseFromString(new TextDecoder().decode(await gunzip(u)), 'application/xml'), root = xml.documentElement, LS = sub(root, 'LiveSet'); if (!LS) throw new Error('El archivo .als no se puede leer');
    const M = sub(LS, 'MainTrack') || sub(LS, 'MasterTrack'), TE = sub(M, 'DeviceChain/Mixer/Tempo') || sub(M, 'MasterChain/Mixer/Tempo'), P = { origin: root.getAttribute('Creator') || 'Ableton Live', name: name || 'Proyecto de Live', bpm: 120, tracks: [], session: [], locs: [], tempo: [], warn: [] }; P.bpm = num(TE, 'Manual', 120);
    const tid = TE && sub(TE, 'AutomationTarget') && sub(TE, 'AutomationTarget').getAttribute('Id'); if (tid) for (const e of kids(sub(M, 'AutomationEnvelopes/Envelopes'), 'AutomationEnvelope')) if (val(e, 'EnvelopeTarget/PointeeId') === tid) P.tempo = kids(sub(e, 'Automation/Events'), 'FloatEvent').map(x => [Math.max(0, +x.getAttribute('Time')), +x.getAttribute('Value')]).filter(x => x[1] > 10);
    if (P.tempo.length) P.bpm = P.tempo[0][1]; const SC = sub(LS, 'ScaleInformation'), rn = SC ? num(SC, 'Root', num(SC, 'RootNote', NaN)) : NaN; if (isFinite(rn) && yes(LS, 'InKey', true)) { P.root = rn; P.scaleId = num(SC, 'Name', -1); P.scale = { 1: 0, 5: 1, 2: 2, 13: 3, 11: 4, 0: 5, 3: 6 }[P.scaleId]; }
    P.session = kids(sub(LS, 'Scenes'), 'Scene').map((s, i) => { const n = val(s, 'Name') || s.getAttribute('Value') || '', bt = num(s, 'Tempo', 0); return { name: n || 'Escena ' + (i + 1), bpm: yes(s, 'IsTempoEnabled', false) && bt > 10 ? bt : 0 }; }); if (!P.session.length) P.session = kids(sub(LS, 'SceneNames'), 'Scene').map((s, i) => ({ name: val(s, 'Name') || s.getAttribute('Value') || 'Escena ' + (i + 1), bpm: 0 }));
    P.locs = kids(sub(LS, 'Locators/Locators'), 'Locator').map(l => [num(l, 'Time', 0), val(l, 'Name', '')]).sort((a, b) => a[0] - b[0]);
    const all = kids(sub(LS, 'Tracks')), G2 = {}; let id = 0; all.filter(t => t.tagName === 'GroupTrack').forEach(t => { G2[t.getAttribute('Id')] = { mute: !yes(t, 'DeviceChain/Mixer/Speaker/Manual', true), vol: dB(man(t, 'DeviceChain/Mixer/Volume', 1)), up: val(t, 'TrackGroupId', '-1') }; });
    for (const t of all) {
      if (t.tagName !== 'MidiTrack' && t.tagName !== 'AudioTrack') continue; const audio = t.tagName === 'AudioTrack', S = sub(t, 'DeviceChain/MainSequencer'), T = { id: id++, name: val(t, 'Name/UserName', '') || val(t, 'Name/EffectiveName', '') || 'Pista ' + id, type: audio ? 'audio' : 'midi', mute: !yes(t, 'DeviceChain/Mixer/Speaker/Manual', true), vol: dB(man(t, 'DeviceChain/Mixer/Volume', 1)), pan: man(t, 'DeviceChain/Mixer/Pan', 0), ses: {}, arr: [], dev: '' };
      for (let g = G2[val(t, 'TrackGroupId', '-1')], k = 0; g && k < 9; g = G2[g.up], k++) { T.mute = T.mute || g.mute; T.vol += g.vol; }
      kids(sub(S, 'ClipSlotList'), 'ClipSlot').forEach((q, i) => { const c = kids(sub(q, 'ClipSlot/Value'))[0]; if (c && /Clip$/.test(c.tagName)) { const x = clipOf(c); if (!x.off) T.ses[i] = x; } });
      const ev = sub(S, 'ClipTimeable/ArrangerAutomation/Events') || sub(S, 'Sample/ArrangerAutomation/Events'); kids(ev).forEach(c => { if (/^(Midi|Audio)Clip$/.test(c.tagName)) { const x = clipOf(c); if (!x.off && x.end > x.at) T.arr.push(x); } }); T.arr.sort((a, b) => a.at - b.at);
      if (!audio) device(T, kids(sub(t, 'DeviceChain/DeviceChain/Devices'))); done(T); if (T.all.length) P.tracks.push(T);
    }
    const sg = P.tracks.flatMap(t => t.all).filter(c => c.sig && c.sig[0] / c.sig[1] !== 1).length; if (sg) P.warn.push('Hay clips que no son de 4/4: DarkHead cuenta en 4/4 y las partes pueden cortarse en otro sitio'); return P;
  };
  // el nombre de una muestra de un banco afinado hecho por DarkHead lleva la nota: «…_p2_03_Re2.wav»
  const NT = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }, noteIn = f => { const m = /_p\d_\d\d_(do|re|mi|fa|sol|la|si)(s?)(-?\d)\.wav$/i.exec(base(f)); return m ? NT[m[1].toLowerCase()] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 : null; };
  function done(T) {
    T.all = Object.values(T.ses).concat(T.arr);
    if (T.pads) { const L = Object.entries(T.pads).filter(([, q]) => q.zones && q.zones[0]); if (L.length && L.every(([, q]) => noteIn(q.zones[0].file) != null)) { const M = new Map(L.map(([n, q]) => [+n, noteIn(q.zones[0].file)])); T.mel = 1; T.zones = L.map(([, q]) => { const r = noteIn(q.zones[0].file); return Object.assign({}, q.zones[0], { root: r, lo: r, hi: r, v: q.zones[0].v + q.v, gate: true, p: 0 }); }); delete T.pads; for (const c of T.all) if (c.notes) c.notes.forEach(n => { if (M.has(n.p)) n.p = M.get(n.p); }); } }
    if (T.type === 'audio') T.all.forEach(c => { if (!c.audio.file) c.audio.bad = 1; }); T.all = T.all.filter(c => c.audio ? !c.audio.bad : c.notes && c.notes.length); T.g = guess(T); T.n = T.all.reduce((a, c) => a + (c.notes ? c.notes.length : 0), 0); return T;
  }

  /* ---------------- Ableton Move ---------------- */
  O.readMove = (u, name, dir) => {
    const J = JSON.parse(new TextDecoder().decode(u)), P = { origin: 'Ableton Move', move: 1, name, bpm: J.tempo || 120, root: J.rootNote, scale: { minor: 0, phrygian: 1, dorian: 2, 'harmonic minor': 3, 'minor pentatonic': 4, major: 5, mixolydian: 6 }[String(J.scale || '').toLowerCase()], tracks: [], locs: [], tempo: [], warn: [] };
    const V = x => x && typeof x === 'object' && 'value' in x ? x.value : x, uri = s => { if (!s) return ''; try { s = decodeURIComponent(s); } catch (e) {} return s; }, isPack = s => /^ableton:/.test(s);
    const zone = d => { const p = d.parameters || {}, f = uri((d.deviceData || {}).sampleUri), g = (k, z) => { const v = V(p[k]); return typeof v === 'number' ? v : z; }; if (!f) return null; const drum = d.kind === 'drumCell'; return { name: base(f).replace(/\.\w+$/, ''), file: f, pack: isPack(f) ? 'Move' : '', root: 60, lo: 0, hi: 127, vlo: 1, vhi: 127, fa: g('Voice_PlaybackStart', 0), fl: g('Voice_PlaybackLength', 1), a: 0, b: 0, v: g('Volume', 0) + dB(g('Voice_Gain', 1)), pan: drum ? g('Pan', 0) : 0, p: g('Voice_Transpose', 0) + g('Voice_Detune', 0) / 100, vv: g('Voice_VelocityToVolume', 0), gate: drum ? V(p.Voice_Envelope_Mode) === 'A-S-R' : V(p.Voice_AmplitudeEnvelope_SustainMode) !== 'Trigger' }; };
    (J.tracks || []).forEach((t, i) => {
      const T = { id: i, name: t.name || '', type: t.kind === 'audio' ? 'audio' : 'midi', mute: t.mixer && V(t.mixer.speakerOn) === false, vol: t.mixer ? +V(t.mixer.volume) || 0 : 0, pan: t.mixer ? (+V(t.mixer.pan) || 0) / 50 : 0, ses: {}, arr: [], dev: '' };
      const walk = L => { for (const d of L || []) { if (/^(instrument|drum)Rack$/.test(d.kind)) { if (d.name && !T.dev) T.dev = d.name; if (d.kind === 'drumRack') { T.pads = {}; (d.chains || []).forEach(c => { const q = c.drumZoneSettings || {}, z = (c.devices || []).map(zone).find(Boolean), m = c.mixer || {}; if (q.receivingNote == null || !z) return; T.pads[q.receivingNote] = { name: c.name || z.name, zones: [z], send: q.sendingNote == null ? 60 : q.sendingNote, v: +V(m.volume) || 0, pan: (+V(m.pan) || 0) / 50, c: q.chokeGroup || 0, off: V(m.speakerOn) === false }; }); return true; } for (const c of d.chains || []) if (walk(c.devices)) return true; }
        else if (d.kind === 'melodicSampler' || d.kind === 'drumCell') { const z = zone(d); if (z) T.zones = [z]; if (!T.dev) T.dev = d.name || d.kind; return true; } else if (/^(drift|wavetable|operator|simpler|sampler)$/i.test(d.kind || '')) { if (!T.dev) T.dev = d.name || d.kind; return true; } } return false; }; walk(t.devices);
      if (!T.name) T.name = T.dev || 'Pista ' + (i + 1);
      (t.clipSlots || []).forEach((s, k) => { const c = s && s.clip; if (!c || c.isEnabled === false) return; const r = c.region || {}, l = r.loop || {}, on = l.isEnabled !== false, a = on && l.start != null ? l.start : r.start || 0, b = on && l.end != null ? l.end : r.end || 4; if (!c.notes) {   // pistas de audio (loops): como los clips de audio de Live
          const f = uri(c.sampleUri), w = c.warping, tm = m => m.sampleTime != null ? m.sampleTime : m.secTime != null ? m.secTime : m.time; if (!f) return; let W = null; if (w) { W = (w.markers || []).map(m => [+tm(m), +m.beatTime]).filter(m => isFinite(m[0]) && isFinite(m[1])).sort((x, y) => x[1] - y[1]); if (!W.length) W = [[0, 0]]; const z = W[W.length - 1], bt = +w.tempoAfterLastMarker || P.bpm; W.push([z[0] + 60 / bt * 4, z[1] + 4]); }
          T.type = 'audio'; T.ses[k] = { name: c.name || '', loop: on, a, b, s0: r.start == null ? a : r.start, at: 0, end: b - a, audio: { file: f, pack: isPack(f) ? 'Move' : '', warp: W, mode: 4, v: +V(c.gain) || 0, p: (+V(c.transpose) || 0) + (+V(c.detune) || 0) / 100 } }; return; }
        T.ses[k] = { name: c.name || '', loop: on, a, b, s0: r.start == null ? a : r.start, at: 0, end: b - a, notes: c.notes.map(n => ({ t: n.startTime, d: n.duration, p: n.noteNumber, v: clamp(n.velocity / 127, 0.02, 1) })).sort((x, y) => x.t - y.t || x.p - y.p) }; });
      // en el Move la fuerza sube o baja el volumen de la celda (0,4 dB por unidad, con el cero en 70): se deja cada sonido como suena a su fuerza habitual
      const velo = (z, p) => { if (!z || !z.vv) return; const L = Object.values(T.ses).flatMap(c => c.notes).filter(n => p == null || n.p === p).map(n => n.v).sort((x, y) => x - y), m = L.length ? L[L.length >> 1] : 0.79; z.v += DH.move.VEL.gain(z.vv, m * 127) - dB(0.25 + 0.75 * m); };
      if (T.pads) Object.entries(T.pads).forEach(([p, q]) => velo(q.zones[0], +p)); else if (T.zones) T.zones.forEach(z => velo(z));
      done(T); if (T.all.length || T.pads || T.zones) P.tracks.push(T);
    });
    const N = Math.max(0, ...P.tracks.flatMap(t => Object.keys(t.ses).map(k => +k + 1))); P.session = Array.from({ length: N }, (_, i) => { const s = (J.scenes || [])[i] || {}, c = P.tracks.map(t => t.ses[i]).find(c => c && c.name); return { name: s.name || (c && c.name) || 'Escena ' + (i + 1), bpm: 0 }; });
    return P;
  };
  O.read = async (B, k) => { const L = B.sets.filter(s => !/(^|\/)Backup\//.test(s.path)), s = (L.length ? L : B.sets)[k || 0]; if (!s) throw new Error('No hay ningún proyecto de Ableton: elige el archivo .als, la carpeta del proyecto, un .zip o un .ablbundle'); const n = base(s.path).replace(/\.(als|ablbundle|abl|zip)$/i, '').replace(/\s*\[[\d -]+\]$/, ''), u = await s.get(), P = s.move ? O.readMove(u, n, s.dir) : await O.readLive(u, n); P.list = (L.length ? L : B.sets).map(x => base(x.path)); P.box = B; return P; };

  /* ---------------- partes ---------------- */
  // notas de un clip desde su punto de partida durante «len» negras
  const unroll = (c, len) => { const o = [], L = c.b - c.a; if (!c.loop) { for (const n of c.notes) if (n.t >= c.a - 1e-6 && n.t < Math.min(c.b, c.a + len) - 1e-6) o.push(Object.assign({}, n, { t: n.t - c.a, d: Math.min(n.d, len - n.t + c.a) })); return o; } if (L < 0.02) return o;
    let t0 = -(c.s0 - c.a), first = 1; if (c.s0 < c.a) { for (const n of c.notes) if (n.t >= c.s0 && n.t < c.a && n.t - c.s0 < len) o.push(Object.assign({}, n, { t: n.t - c.s0 })); t0 = c.a - c.s0; }
    for (; t0 < len - 1e-6; t0 += L, first = 0) for (const n of c.notes) if (n.t >= c.a - 1e-6 && n.t < c.b - 1e-6) { const t = t0 + n.t - c.a; if (t < -1e-6 || t >= len - 1e-6) continue; o.push(Object.assign({}, n, { t: Math.max(0, t), d: Math.min(n.d, len - t, c.b - n.t + 1e9) })); } return o.sort((x, y) => x.t - y.t || x.p - y.p); };
  const Q = x => Math.round(x * 1e4) / 1e4;
  // el trozo a–a+len del Arrangement: notas o tramos de audio
  function cut(T, a, len) {
    if (T.type === 'midi') { const o = []; for (const c of T.arr) { if (c.end <= a + 1e-6 || c.at >= a + len - 1e-6) continue; for (const n of c.un || (c.un = unroll(c, c.end - c.at))) { const t = c.at + n.t - a; if (t >= -1e-6 && t < len - 1e-6) o.push({ t: Q(Math.max(0, t)), d: Q(Math.min(n.d, len - t)), p: n.p, v: n.v }); } } return { notes: o.sort((x, y) => x.t - y.t || x.p - y.p) }; }
    const o = []; for (const c of T.arr) { const s = Math.max(a, c.at), e = Math.min(a + len, c.end); if (e > s + 1e-3) o.push({ t: Q(s - a), len: Q(e - s), c, off: Q(s - c.at) }); } return { segs: o };
  }
  const bpmAt = (P, b) => { let v = P.bpm; for (const e of P.tempo) if (e[0] <= b + 1e-6) v = e[1]; return v; };
  const sig = x => x.notes ? x.notes.map(n => n.p + '@' + Math.round(n.t * 24)).join() : x.segs.map(s => [s.c.audio.file, Math.round((s.c.s0 + s.off) * 24), Math.round(s.t * 24), Math.round(s.len * 24)].join(':')).join();
  O.scenes = (P, view, ids) => {
    const TS = P.tracks.filter(t => !ids || ids.includes(t.id));
    if (view !== 'arr') { const out = []; P.session.forEach((s, i) => { const has = TS.filter(t => t.ses[i] && (t.type === 'audio' ? !t.ses[i].audio.bad : 1)); if (!has.length) return; const L = c => c.audio && !c.audio.warp ? (c.b - c.a) * P.bpm / 60 : c.b - c.a, len = Math.max(4, Math.ceil(Math.max(...has.map(t => L(t.ses[i]))) / 4 - 0.01) * 4); out.push({ name: s.name, bpm: s.bpm, len, reps: 1, i, at: 0 }); }); return out; }
    const E = Math.ceil(Math.max(0, ...TS.flatMap(t => t.arr.map(c => c.end))) / 4 - 0.01) * 4, A0 = Math.floor(Math.min(E, ...TS.flatMap(t => t.arr.map(c => c.at))) / 4 + 0.01) * 4; if (!E) return [];
    const bar = b => Math.round(b / 4) * 4; let cuts; const loc = P.locs.filter(l => l[0] >= A0 - 2 && l[0] < E - 1);
    if (loc.length > 1) cuts = [A0, ...loc.map(l => bar(l[0]))]; else {
      // sin marcas: se corta donde entra o sale alguna pista, o donde cambian de clip varias a la vez
      const on = b => TS.map(t => t.arr.some(c => c.at < b + 3.9 && c.end > b + 0.1) ? 1 : 0).join(''), cnt = {}; TS.forEach(t => t.arr.forEach(c => { if (Math.abs(c.at - bar(c.at)) < 0.02) cnt[bar(c.at)] = (cnt[bar(c.at)] || 0) + 1; })); cuts = [A0]; for (let b = A0 + 4; b < E; b += 4) if (on(b) !== on(b - 4) || (cnt[b] || 0) >= Math.max(2, TS.length * 0.4)) { if (b - cuts[cuts.length - 1] >= 8 || E - b < 8) cuts.push(b); }
    }
    for (const e of P.tempo) if (e[0] > A0 + 0.5 && e[0] < E && Math.abs(e[1] - bpmAt(P, e[0] - 0.01)) > 0.3) cuts.push(bar(e[0])); cuts = [...new Set(cuts)].filter(b => b >= A0 && b < E).sort((a, b) => a - b); if (cuts.length > 1 && cuts[1] - cuts[0] < 1) cuts.shift();
    const nameAt = b => { const l = loc.filter(l => bar(l[0]) === b).pop(); if (l && l[1]) return l[1]; const c = TS.map(t => t.arr.find(c => Math.abs(c.at - b) < 0.02 && c.name)).filter(Boolean).map(c => c.name), m = {}; c.forEach(n => m[n] = (m[n] || 0) + 1); const w = Object.keys(m).sort((x, y) => m[y] - m[x])[0]; return w && m[w] > 1 ? w : ''; };
    const out = [], piece = (a, len) => TS.map(t => sig(cut(t, a, len))).join('|'); let k = 0;
    cuts.forEach((a, i) => {
      const L = (cuts[i + 1] || E) - a, nm = nameAt(a) || 'Parte ' + (++k), put = (at, len, reps, n) => { const p = out[out.length - 1]; out.push({ name: n, bpm: Q(bpmAt(P, at)), len, reps, at }); };
      for (const p of [4, 8, 16, 32]) { if (p >= L || L % p) continue; const s = piece(a, p); let ok = true; for (let b = p; b < L && ok; b += p) ok = piece(a + b, p) === s; if (ok) return put(a, p, L / p, nm); }
      if (L <= 64) return put(a, L, 1, nm); const ch = L % 32 === 0 || L > 128 ? 32 : 16; for (let b = 0, j = 1; b < L; b += ch, j++) put(a + b, Math.min(ch, L - b), 1, nm + ' ' + j);
    });
    out.forEach(s => { if (!TS.some(t => { const c = cut(t, s.at, s.len); return (c.notes || c.segs).length; })) s.empty = 1; }); return out.filter(s => !s.empty);
  };

  /* ---------------- propuesta de reparto ---------------- */
  O.hasArr = P => P.tracks.some(t => t.arr.length); O.hasSes = P => P.tracks.some(t => Object.keys(t.ses).length);
  O.inView = (T, view) => view === 'arr' ? T.arr.some(c => c.audio ? !c.audio.bad : c.notes.length) : Object.values(T.ses).some(c => c.audio ? !c.audio.bad : c.notes.length);
  const beats = (T, view) => (view === 'arr' ? T.arr.map(c => c.end - c.at) : Object.values(T.ses).map(c => 8)).reduce((a, b) => a + b, 0);
  O.samplesOf = T => { const f = new Set(); if (T.pads) for (const k in T.pads) for (const z of T.pads[k].zones) f.add(z.file); if (T.zones) T.zones.forEach(z => f.add(z.file)); if (T.type === 'audio') T.all.forEach(c => f.add(c.audio.file)); return [...f].filter(Boolean); };
  O.found = (P, T) => { const L = O.samplesOf(T); return L.length ? L.filter(f => P.box.find(f)).length / L.length : 0; };
  // map: pista del proyecto → 0–3, 'voz' o −1 · kind: tipo de cada una de las 4 · snd: 'own' (sus sonidos) o nombre conocido
  O.plan = (P, view, known) => {
    const map = {}, kind = [null, null, null, null], use = P.tracks.filter(t => O.inView(t, view)); P.tracks.forEach(t => { map[t.id] = -1; }); let L = use.filter(t => !t.mute || P.move); if (!L.length) L = use;   // las cuatro del Move entran siempre, también la que está en silencio
    let D = L.filter(t => t.g === 'drums' || t.g === 'hit'); const A = L.filter(t => t.type === 'audio' && !(t.g === 'voz' && view === 'arr')), M = L.filter(t => t.type === 'midi' && !['drums', 'hit'].includes(t.g)), V = L.filter(t => t.g === 'voz' && view === 'arr'); if (V.length) map[V[0].id] = 'voz'; A.push(...V.slice(1));
    // si hay varias baterías completas con las mismas notas (la del plugin y la de muestras), una basta
    // un rack de pads que no es una batería (trozos de loop, efectos…) va en su propia pista si queda sitio
    const isKit = t => { if (t.g === 'hit' || t.bd || (known && known(t, 'drums'))) return true; const q = Object.values(t.pads || {}); return !q.length || q.filter(x => hitOf(x.name) || hitOf(x.zones[0] && x.zones[0].name)).length >= q.length * 0.4; };
    const RK = D.filter(t => t.pads && !isKit(t) && O.found(P, t) === 1); if (RK.length < D.length) D = D.filter(t => !RK.includes(t)); else RK.length = 0;
    D.forEach(t => { map[t.id] = 0; }); if (D.length) kind[0] = (P.mine && ((P.mine.tracks || [])[0] || {}).inst === 'drums') || D.some(t => known && known(t, 'drums')) ? 'drums' : D.some(t => O.found(P, t) > 0.4) ? 'own' : 'drums';
    const KN = t => (known && known(t)) || null, kOf = t => { const k = KN(t); return k ? k.inst : ['bass', 'gtr', 'synth', 'keys'].includes(t.g) ? t.g : 'synth'; }; let free = [1, 2, 3], G3 = M.map(t => ({ k: kOf(t), t: [t] })), nA = A.length ? 1 : 0;
    const room = () => free.length - Math.min(nA, 1); if (G3.length + A.length > free.length) nA = Math.min(1, A.length); else nA = A.length; const slotsM = Math.max(1, 3 - nA);
    if (G3.length > slotsM) { const by = {}; G3.forEach(g => { (by[g.k] = by[g.k] || { k: g.k, t: [] }).t.push(...g.t); }); G3 = Object.values(by); while (G3.length > slotsM) { const i = G3.findIndex(g => g.k === 'gtr'), a = i >= 0 && G3.length > slotsM ? G3.splice(i, 1)[0] : null, to = G3.find(g => g.k === 'synth') || G3.find(g => g.k === 'keys') || G3[G3.length - 1]; if (a) { to.t.push(...a.t); continue; } const z = G3.findIndex(g => g.k === 'synth'), y = G3.findIndex(g => g.k === 'keys'); if (z >= 0 && y >= 0) { G3[y].t.push(...G3[z].t); G3.splice(z, 1); } else { const q = G3.pop(); G3[G3.length - 1].t.push(...q.t); } } }
    const ord = { bass: 0, gtr: 1, synth: 2, keys: 3 }, mi = ((P.mine || {}).tracks || []).map(t => (t || {}).inst), slot = k => { let i = free.findIndex(x => mi[x] === k); if (i < 0 && (k === 'synth' || k === 'keys')) i = free.findIndex(x => mi[x] === (k === 'keys' ? 'synth' : 'keys')); i = Math.max(0, i); return free.splice(i, 1)[0]; };   // un proyecto nuestro vuelve con las pistas en su sitio
    G3.sort((a, b) => ord[a.k] - ord[b.k]).forEach(g => { const s = slot(g.k); g.t.forEach(t => { map[t.id] = s; }); const kn = g.t.length === 1 && KN(g.t[0]); kind[s] = kn ? g.k : g.t.every(t => O.found(P, t) === 1 && t.zones) && g.t.reduce((a, t) => a + new Set(t.all.flatMap(c => c.notes.map(n => n.p))).size, 0) <= 64 ? 'own' : g.k; });
    if (A.length && free.length) { A.sort((a, b) => beats(b, view) - beats(a, view)); if (A.length <= free.length) A.forEach(t => { const s = slot('loop'); map[t.id] = s; kind[s] = 'loop'; }); else { const s = free.shift(); A.forEach(t => { map[t.id] = s; }); kind[s] = 'loop'; } }
    if (RK.length > free.length) RK.sort((a, b) => b.n - a.n); RK.forEach(t => { if (free.length) { const s = free.shift(); map[t.id] = s; kind[s] = 'own'; } else { const s = kind.indexOf('own', 1); map[t.id] = s > 0 ? s : 0; } });
    // un set del Move conserva el orden de sus pistas (la primera solo puede ser de batería o pads)
    if (P.move) { const id = L.filter(t => map[t.id] >= 0); if (id.every(t => t.id < 4) && new Set(id.map(t => map[t.id])).size === id.length) { const o = {}; id.forEach(t => { o[t.id] = kind[map[t.id]]; }); if (o[0] === undefined || ['drums', 'own'].includes(o[0])) { if (!(id.some(t => t.id && o[t.id] === 'drums'))) { kind.fill(null); id.forEach(t => { map[t.id] = t.id; kind[t.id] = o[t.id]; }); } } } }
    return { view, map, kind };
  };

  /* ---------------- conversión ---------------- */
  // segundo del archivo que suena en la coordenada x del clip
  const secAt = (A, x) => { const w = A.warp; if (!w) return x; let i = 1; while (i < w.length - 1 && w[i][1] < x) i++; const [s0, b0] = w[i - 1], [s1, b1] = w[i]; return s0 + (x - b0) * (s1 - s0) / ((b1 - b0) || 1); };
  const grab = (a, s0, s1) => { const n = Math.max(1, Math.round((s1 - s0) * a.sr)), o = Math.round(s0 * a.sr); return { sr: a.sr, ch: a.ch.map(x => { const y = new Float32Array(n), i0 = Math.max(0, -o); for (let i = i0; i < n && o + i < x.length; i++) y[i] = x[o + i]; return y; }) }; };
  // tramos seguidos del clip: [desde (negras del trozo), cuántas, coordenada del clip]
  const runs = (c, off, len, bpm) => { const k = c.audio.warp ? 1 : 60 / bpm, o = [], L = (c.b - c.a) / k; if (!c.loop) { const n = Math.min(len, (c.b - c.s0) / k - off); if (n > 1e-3) o.push([0, n, c.s0 + off * k]); return o; } if (L < 0.05) return o; let x = off + (c.s0 - c.a) / k; if (x >= L) x %= L; for (let t = 0; t < len - 1e-3;) { const n = Math.min(len - t, L - x); o.push([t, n, c.a + x * k]); t += n; x = 0; } return o; };
  // mezcla tramos de audio en un trozo de «len» negras a bpm
  O.mixSegs = async (segs, len, bpm, get, pad) => {
    const SR = 44100, N = Math.round(len * 60 / bpm * SR), out = [new Float32Array(N), new Float32Array(N)]; let st = 0, any = 0;
    for (const s of segs) {
      const a = await get(s.c.audio.file); if (!a) continue; const A = s.c.audio, g = Math.pow(10, ((A.v || 0) + (s.v || 0)) / 20), pan = s.pan || 0;
      for (const [t, n, x] of runs(s.c, s.off, s.len, bpm)) {
        // las marcas de warp que cambian el paso parten el tramo
        const P0 = [[x, t]]; if (A.warp) { const r = (secAt(A, x + n) - secAt(A, x)) / n; for (const w of A.warp) if (w[1] > x + 0.02 && w[1] < x + n - 0.02 && Math.abs((secAt(A, w[1]) - secAt(A, x)) - (w[1] - x) * r) > 0.012) P0.push([w[1], t + w[1] - x]); } P0.push([x + (A.warp ? n : n * 60 / bpm), t + n]);
        for (let i = 0; i + 1 < P0.length; i++) {
          const s0 = secAt(A, P0[i][0]), s1 = secAt(A, P0[i + 1][0]), o0 = Math.round((s.t + P0[i][1]) * 60 / bpm * SR), o1 = Math.min(N, Math.round((s.t + P0[i + 1][1]) * 60 / bpm * SR)), M = o1 - o0, fd = 220, extra = i + 2 < P0.length ? Math.min(fd, N - o1) : 0; if (M < 2 || s1 <= s0) continue; const rate = (s1 - s0) * SR / M; const W = M + extra, at44 = z => z.sr === SR ? z : { sr: SR, ch: LP.resample(z, Math.max(1, Math.round(z.ch[0].length * SR / z.sr))).ch }; let y = grab(a, s0, s1 + extra * rate / SR);
          const natural = Math.abs(rate - 1) < 0.004 || !A.warp || A.mode === 3; y = Math.abs(A.p) > 0.001 && A.warp && A.mode !== 3 ? LP.shift(at44(y), A.p, W) : natural ? LP.resample(y, W) : LP.wsola(at44(y), W); if (!A.warp && Math.abs(A.p) > 0.001) { const z = grab(a, s0, s0 + (s1 - s0) * Math.pow(2, A.p / 12)); y = LP.resample(z, W); }
          any = 1; if (y.ch.length > 1 || pan) st = 1; const Lg = g * (pan > 0 ? 1 - pan : 1), Rg = g * (pan < 0 ? 1 + pan : 1), l = y.ch[0], r = y.ch[1] || l, K = Math.min(W, l.length, N - o0); for (let j = 0; j < K; j++) { let e = j < fd && (i || x > c0(s.c)) ? j / fd : 1; if (j >= K - fd && (i + 2 < P0.length || o0 + K < N)) e *= (K - j) / fd; out[0][o0 + j] += l[j] * Lg * e; out[1][o0 + j] += r[j] * Rg * e; }
        }
      }
    }
    return any ? { sr: SR, ch: st ? out : [out[0]] } : null;
  }; const c0 = c => c.a + 1e-3;
  O.drumNote = (T, p) => { if (T.bd) return DH.ALIAS[p] || p; const q = T.pads && T.pads[p]; if (T.g === 'hit') return hitOf(T.name) || (T.zones && hitOf(T.zones[0].name)) || 38; if (q) { const n = Object.keys(DH.NOTE_NAMES).find(k => low(DH.NOTE_NAMES[k]).replace(/[^a-z0-9]/g, '') === low(q.name).replace(/^.*\d\d /, '').replace(/( suave| 2)$/, '').replace(/[^a-z0-9]/g, '').replace(/(suave|2)$/, '')); if (n) return +n; const h = hitOf(q.name) || hitOf(q.zones[0] && q.zones[0].name); if (h) return h; } return GM[p] || (DH.pieceOfNote(p) >= 0 && p > 60 ? p : 42); };
  /* H: {known, prog, id(), voice(name, sr, ch, barT)} → {scenes, pads: {pista: […]}, kinds, audio, loops, warn} */
  O.build = async (P, plan, H) => {
    const view = plan.view, use = P.tracks.filter(t => plan.map[t.id] !== -1 && O.inView(t, view)), SC = O.scenes(P, view, use.map(t => t.id)), W = P.warn.slice(), audio = {}, loops = [], pads = {}, files = new Map(), lost = new Set(); if (!SC.length) throw new Error('No hay clips en las pistas elegidas');
    const get = f => { if (!files.has(f)) files.set(f, (async () => { const x = P.box.find(f); if (!x) { lost.add(base(f)); return null; } try { return await O.decode(await x.get()); } catch (e) { W.push('«' + base(f) + '» no se puede leer' + (/AIFF/.test(e.message) ? ': ' + e.message : '')); return null; } })()); return files.get(f); };
    const scenes = SC.map(s => { const o = { name: String(s.name).replace(/^\d+\s*[-.]\s*/, '').slice(0, 24) || 'Escena', reps: Math.min(64, s.reps), clips: {} }; if (s.bpm && Math.abs(s.bpm - P.bpm) > 0.05) o.bpm = Math.round(s.bpm * 10) / 10; return o; });
    const clipFrom = (T, s) => { if (view === 'arr') { const x = cut(T, s.at, s.len); return x.notes ? (x.notes.length ? { len: s.len, notes: x.notes } : null) : x.segs.length ? { len: s.len, segs: x.segs } : null; } const c = T.ses[s.i]; if (!c) return null; if (c.audio) { if (c.audio.bad) return null; const n = c.audio.warp ? c.b - c.a : (c.b - c.a) * (s.bpm || P.bpm) / 60; return { len: n, one: c, segs: [{ t: 0, len: c.loop ? s.len : Math.min(n, s.len), c, off: 0 }] }; } const L = c.b - c.a; if (L < 0.1) return null; const n = unroll(c, L); return n.length ? { len: L, notes: n } : null; };
    // sus sonidos: cada muestra es un pad (los instrumentos afinados, un pad por nota)
    const padOf = async (T, p, z, q) => { const a = await get(z.file); if (!a) return null; const id = 'o' + key(z.file) + a.sr; audio[id] = a; const D = a.ch[0].length / a.sr, s = z.fa != null ? z.fa * D : Math.min(z.a, D - 0.005), e = z.fa != null ? Math.min(D, (z.fa + z.fl) * D) : z.b > s ? Math.min(D, z.b) : D; return { a: id, n: String((q && q.name) || z.name || T.name).slice(0, 20), s, e, v: Math.round(clamp(z.v + (q ? q.v : 0) + (a.ch.length === 1 ? 3 : 0), -60, 12) * 10) / 10, p: Math.round((p - z.root + z.p) * 100) / 100, pan: clamp(z.pan + (q ? q.pan : 0), -1, 1), c: q ? q.c : 0, g: z.gate ? 1 : 0 }; };
    let nP = 0; const big = use.length + SC.length;
    for (let k = 0; k < 4; k++) {
      const TS = use.filter(t => plan.map[t.id] === k), kd = plan.kind[k]; if (!TS.length || !kd) continue; const own = kd === 'own';
      if (kd === 'loop') {
        const memo = new Map(), AT = TS.filter(t => t.type === 'audio'); if (AT.length < TS.length) W.push('En la pista ' + (k + 1) + ' solo entra el audio: las notas no'); const v0 = Math.max(...AT.map(t => t.vol));
        for (const [i, s] of SC.entries()) {
          const L = AT.map(t => { const c = clipFrom(t, s); return c && { t, c }; }).filter(Boolean); if (!L.length) continue; H.prog && H.prog((k + i / SC.length) / 4, 'audio'); const bpm = s.bpm || P.bpm, sg = L.flatMap(({ t, c }) => c.segs.map(x => Object.assign({}, x, { v: t.vol - v0, pan: L.length > 1 ? t.pan : 0 })));
          const id0 = JSON.stringify([bpm, s.len, sg.map(x => [x.c.audio.file, x.c.s0, x.c.a, x.c.b, x.c.loop, x.off, x.t, x.len, x.v])]); let lid = memo.get(id0);
          if (!lid) {
            const c = L.length === 1 && L[0].c.segs.length === 1 ? sg[0] : null, A = c && c.c.audio, n = c ? (c.c.loop && c.off === 0 && Math.abs(c.c.s0 - c.c.a) < 1e-3 ? L[0].c.one ? L[0].c.len : c.len : c.len) : 0; let y = null, bars = 0, rg = null;
            // un clip entero y al compás: se guarda su trozo de archivo tal cual, y así se puede cambiar de tempo sin perder calidad
            if (c && A.warp && Math.abs(A.p) < 0.001 && c.t < 1e-3 && n >= 3.99 && Math.abs(n / 4 - Math.round(n / 4)) < 0.003 && (view !== 'arr' || c.len > s.len - 0.01) && (!c.c.loop || c.off + n <= c.c.b - c.c.s0 + 0.01)) { const x0 = c.c.s0 + c.off, r = (secAt(A, x0 + n) - secAt(A, x0)) / n; if (A.warp.every(w => w[1] < x0 || w[1] > x0 + n || Math.abs(secAt(A, w[1]) - secAt(A, x0) - (w[1] - x0) * r) < 0.012)) { const a = await get(A.file); if (a) { y = grab(a, secAt(A, x0), secAt(A, x0 + n)); bars = Math.round(n / 4); if (A.v) y = LP.gain(y, A.v); } } }
            if (!y) { y = await O.mixSegs(sg, s.len, bpm, get); bars = s.len / 4; } if (!y) { memo.set(id0, '-'); continue; }
            const pk = LP.peak(y); if (pk > 1) y = LP.gain(y, dB(0.99 / pk)); const aid = 'ol' + H.id() + loops.length; audio[aid] = y; lid = 'L' + H.id() + '_' + loops.length; loops.push({ id: lid, name: ((L.length > 1 ? scenes[i].name : L[0].c.one && L[0].c.one.name || L[0].t.name) + (memo.size && L.length === 1 && !(L[0].c.one && L[0].c.one.name) ? ' ' + (memo.size + 1) : '')).slice(0, 28), audio: aid, region: [0, y.ch[0].length / y.sr], bars, mode: A && A.mode === 3 ? 'pitch' : 'warp', gain: y.ch.length === 1 ? 3 : 0, ver: 1 }); memo.set(id0, lid);
          }
          if (lid !== '-') scenes[i].clips['t' + k] = { loop: lid };
        } continue;
      }
      // notas
      const slot = new Map(), PL = []; const place = async (T, p) => { const id = T.id + ':' + p; if (slot.has(id)) return slot.get(id); let q = null, z = null; if (T.pads) { q = T.pads[p]; z = q && !q.off && q.zones.find(x => x.vlo <= 100 && x.vhi >= 100) || (q && q.zones[0]); } else if (T.zones) z = T.zones.find(x => p >= x.lo && p <= x.hi && x.vlo <= 100 && x.vhi >= 100) || T.zones.slice().sort((a, b) => Math.abs(a.root - p) - Math.abs(b.root - p))[0]; let i = -1; if (z && PL.length < 64) { const x = await padOf(T, q ? q.send : p, z, q); if (x) { x.v = Math.round((x.v + (T.vol - vmax) - (!P.move && T.pads ? DH.live.CAL.rack || 0 : 0)) * 10) / 10; if (!q && T.g !== 'hit' && T.type === 'midi') x.c = 0; i = PL.length; PL.push(x); } } if (i < 0) nP++; slot.set(id, i); return i; };
      const MT = TS.filter(t => t.type === 'midi'); if (MT.length < TS.length) W.push('En la pista ' + (k + 1) + ' no se pueden juntar notas y audio: van solo las notas'); const vmax = Math.max(...MT.map(t => t.vol));
      if (own) for (const T of MT) if (T.pads) for (const p of Object.keys(T.pads).map(Number).sort((a, b) => a - b)) if (T.all.some(c => c.notes.some(n => n.p === p)) || (MT.length === 1 && PL.length < 16)) await place(T, p);
      for (const [i, s] of SC.entries()) {
        const L = MT.map(t => { const c = clipFrom(t, s); return c && { t, c }; }).filter(Boolean); if (!L.length) continue; H.prog && H.prog((k + i / SC.length) / 4, 'notas');
        const f = x => Math.round(x * 4) / 4, g = (a, b) => b > 1e-6 ? g(b, a % b) : a; let len = f(L[0].c.len) || 0.25; for (const x of L.slice(1)) { const m = f(x.c.len) || 0.25; len = Math.min(256, len * m / g(len, m)); }
        const N = []; for (const { t, c } of L) for (let r = 0; r * c.len < len - 1e-6; r++) for (const n of c.notes) { const tt = r * c.len + n.t; if (tt >= len) continue; let p = n.p; if (own) { p = await place(t, n.p); if (p < 0) continue; p += 36; } else if (kd === 'drums') p = O.drumNote(t, n.p); N.push({ t: Q(tt), d: Math.max(0.05, Q(Math.min(n.d, len - tt))), p, v: Math.round(n.v * 1000) / 1000 }); }
        if (!N.length) continue; N.sort((a, b) => a.t - b.t || a.p - b.p); const seen = new Set(), R = N.filter(n => { const q = n.p + '@' + Math.round(n.t * 96); if (seen.has(q)) return false; seen.add(q); return true; }), cl = { notes: R, bars: Math.max(1, Math.ceil(len / 4 - 1e-6)) }; if (Math.abs(len / 4 - Math.round(len / 4)) > 1e-3) cl.steps = Math.round(len * 4); scenes[i].clips['t' + k] = cl;
      }
      if (own) pads[k] = PL;
    }
    // voz: toda la pista de audio en una toma, compás a compás
    const vt = use.find(t => plan.map[t.id] === 'voz'); let voz = null;
    if (vt && view === 'arr') { H.prog && H.prog(0.95, 'voz'); const ch = [], barT = [0]; let tm = 0, b = 0; for (const s of SC) { const bpm = s.bpm || P.bpm, seg = cut(vt, s.at, s.len * s.reps).segs, y = seg.length ? await O.mixSegs(seg, s.len * s.reps, bpm, get) : null, n = Math.round(s.len * s.reps * 60 / bpm * 44100), m = new Float32Array(n); if (y) for (let i = 0; i < Math.min(n, y.ch[0].length); i++) m[i] = y.ch[1] ? (y.ch[0][i] + y.ch[1][i]) / 2 : y.ch[0][i]; ch.push(m); s.vb = b; s.vn = y ? s.len * s.reps / 4 : 0; for (let i = 1; i <= s.len * s.reps / 4; i++) barT.push(tm + i * 240 / bpm); tm += s.len * s.reps * 60 / bpm; b += s.len * s.reps / 4; }
      const tot = ch.reduce((a, x) => a + x.length, 0), x = new Float32Array(tot); let o = 0, pk = 0; for (const c of ch) { x.set(c, o); o += c.length; } for (let i = 0; i < tot; i++) pk = Math.max(pk, Math.abs(x[i])); if (pk > 1e-4) { const want = vt.vol + 3, g = Math.min(0.99 / pk, Math.pow(10, Math.max(0, want - 6) / 20)); if (Math.abs(g - 1) > 1e-3) for (let i = 0; i < tot; i++) x[i] *= g; voz = { name: vt.name.slice(0, 24), sr: 44100, ch: [x], barT, vol: clamp(want - dB(g), -36, 6), pan: vt.pan, sc: SC.map(s => [s.vb, s.vn]) }; } }
    if (lost.size) W.push((lost.size === 1 ? 'Falta 1 muestra' : 'Faltan ' + lost.size + ' muestras') + ': ' + [...lost].slice(0, 6).join(', ') + (lost.size > 6 ? '…' : '')); if (nP) W.push(nP + ' sonidos distintos no tienen muestra o no caben (64 pads por pista)');
    if (use.some(t => t.layers)) W.push('Los instrumentos en capas: aquí suena solo la primera'); W.push('Los efectos, las automatizaciones y el máster del proyecto no se traen'); if (Object.keys(pads).length) W.push('De Simpler, Sampler y Drum Rack se conservan la muestra, el recorte, el tono, el volumen, el panorama y los grupos de corte; filtros, envolventes y efectos, no');
    return { scenes, pads, audio, loops, voz, warn: [...new Set(W)] };
  };
})(window);
