/* DarkHead — exportar un proyecto de Ableton Live 12 (.als con sus muestras, en un zip).
 * Los trozos XML salen de sets guardados con el Live 12.3.2 del usuario (dh-live-tpl.js, tools/plantilla_live.py).
 * Reglas aprendidas en SP Live Head: punteros (AutomationTarget…) únicos en todo el set, siempre ≥ 2 escenas, sin notas
 * solapadas en la misma tecla, los ClipSlot de todas las pistas con tantas casillas como escenas. */
(function (G) {
  'use strict';
  const DH = G.DH, L = DH.live = {};
  const kids = (e, tag) => { const r = []; for (let c = e && e.firstElementChild; c; c = c.nextElementSibling) if (!tag || c.tagName === tag) r.push(c); return r; };
  const sub = (e, path) => { for (const p of path.split('/')) { if (!e) return null; let f = null; for (let c = e.firstElementChild; c; c = c.nextElementSibling) if (c.tagName === p) { f = c; break; } e = f; } return e; };
  const set = (e, path, v) => { const x = sub(e, path); if (!x) throw new Error('Falta «' + path + '» en la plantilla de Live'); x.setAttribute('Value', typeof v === 'number' ? fmt(v) : String(v)); return x; };
  const fmt = x => { const s = (+x).toFixed(9).replace(/0+$/, '').replace(/\.$/, ''); return s === '' || s === '-0' ? '0' : s; };
  const man = (e, path, v) => set(e, path + '/Manual', v);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lin = db => Math.pow(10, db / 20);
  const pipe = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());
  let F = null;
  async function frags() { if (F) return F; const z = Uint8Array.from(atob(DH.LIVE_TPL), c => c.charCodeAt(0)); return F = JSON.parse(new TextDecoder().decode(await pipe(z, new DecompressionStream('gzip')))); }
  const parse = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('Plantilla de Live no válida'); return d; };
  let doc = null; const cache = {};
  const frag = k => doc.importNode((cache[k] || (cache[k] = parse(F[k]))).documentElement, true);
  const el = (tag, a) => { const e = doc.createElement(tag); for (const k in a) e.setAttribute(k, String(a[k])); return e; };

  // WAV 16 bits, mono o estéreo
  L.wav16 = (ch, sr) => { const n = ch[0].length, C = ch.length, b = new ArrayBuffer(44 + n * 2 * C), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2 * C, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, C, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2 * C, true); v.setUint16(32, 2 * C, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2 * C, true);
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) { v.setInt16(o, clamp(Math.round(ch[c][i] * 32767), -32768, 32767), true); o += 2; } return new Uint8Array(b); };

  function sampleRef(ref, s) {   // s: {file, bytes, frames, sr}
    const f = sub(ref, 'FileRef'), rel = 'Samples/Imported/' + s.file;
    set(f, 'RelativePathType', '1'); set(f, 'RelativePath', rel); set(f, 'Path', rel); set(f, 'Type', '1'); set(f, 'LivePackName', ''); set(f, 'LivePackId', ''); set(f, 'OriginalFileSize', s.bytes); set(f, 'OriginalCrc', 0);
    set(ref, 'LastModDate', Math.floor(Date.now() / 1000)); set(ref, 'DefaultDuration', s.frames); set(ref, 'DefaultSampleRate', s.sr);
  }
  function range(e, lo, hi) { for (const [k, v] of [['Min', lo], ['Max', hi], ['CrossfadeMin', lo], ['CrossfadeMax', hi]]) set(e, k, v); }
  // Sampler con zonas: [{sample, root, lo, hi, vlo, vhi}]
  function sampler(zones, o) {
    const d = frag('sampler'); if (o.name) set(d, 'UserName', o.name); const sp = sub(d, 'Player/MultiSampleMap/SampleParts');
    zones.forEach((z, i) => { const p = frag('part'), s = z.sample; p.setAttribute('Id', i); set(p, 'Name', s.file.replace(/\.wav$/, '')); set(p, 'Selection', i === 0 ? 'true' : 'false'); range(sub(p, 'KeyRange'), z.lo, z.hi); range(sub(p, 'VelocityRange'), z.vlo || 1, z.vhi || 127); set(p, 'RootKey', z.root); set(p, 'Volume', 1); set(p, 'Panorama', 0); set(p, 'Detune', 0);
      sampleRef(sub(p, 'SampleRef'), s); set(p, 'SampleStart', 0); set(p, 'SampleEnd', s.frames - 1); for (const k of ['SustainLoop', 'ReleaseLoop']) { set(p, k + '/Start', 0); set(p, k + '/End', s.frames - 1); } set(p, 'SustainLoop/Mode', 0); set(p, 'ReleaseLoop/Mode', 3);
      set(p, 'SampleWarpProperties/IsWarped', 'false'); sp.appendChild(p); });
    man(d, 'VolumeAndPan/Volume', o.vol || 0); man(d, 'VolumeAndPan/VolumeVelScale', o.vel || 0); man(d, 'VolumeAndPan/Envelope/ReleaseTime', clamp(o.rel || 50, 1, 20000)); man(d, 'Filter/IsOn', 'false');
    if (o.mono) set(d, 'Globals/NumVoices', 0); if (o.pitch) { man(d, 'Pitch/TransposeKey', Math.round(o.pitch)); man(d, 'Pitch/TransposeFine', (o.pitch - Math.round(o.pitch)) * 100); }
    return d;
  }
  function rack(pads) {   // pads: [{note, name, zones, vel, vol, pan, pitch, choke}]
    const d = frag('rack'); set(d, 'UserName', 'DarkHead'); const br = sub(d, 'Branches');
    pads.forEach((p, i) => { const b = frag('branch'); b.setAttribute('Id', i); set(b, 'Name/EffectiveName', p.name); set(b, 'Name/UserName', p.name); set(b, 'BranchInfo/ReceivingNote', 128 - p.note); set(b, 'BranchInfo/SendingNote', 60); set(b, 'BranchInfo/ChokeGroup', p.choke || 0); set(b, 'IsSelected', i ? 'false' : 'true');
      const s = sampler(p.zones.map(z => Object.assign({ root: 60, lo: 0, hi: 127 }, z)), { vol: 0, vel: p.vel, rel: 8000, pitch: p.pitch }); sub(b, 'DeviceChain/MidiToAudioDeviceChain/Devices').appendChild(s);
      man(b, 'MixerDevice/Volume', clamp(lin(p.vol || 0), 0.0004, 1.99)); man(b, 'MixerDevice/Panorama', clamp(p.pan || 0, -1, 1)); br.appendChild(b); });
    return d;
  }
  /* Bedroom Drummer (VST3) con su estado: el kit de cada pieza va en «soundSelectN», un double de JUCE que se cambia en su sitio
   * (el tamaño del estado no varía). Controles comprobados en el set 2 de referencia. */
  L.BD_SELECT = { tom: [1, ['Bedroom', 'Sticky', 'Edgy', 'Garage']], floor: [2, ['Bedroom', 'Sticky', 'Edgy', 'Garage']], snare: [3, ['Bedroom', 'Sticky', 'Edgy', 'Midnight', 'Snappy', 'FAT', 'Garage', 'Surf']], kick: [4, ['Bedroom', 'Sticky', 'Edgy', 'Midnight', 'Snappy', 'Garage']], hatc: [5, ['Bedroom', 'Garage']] };
  function bedroom(kit) {
    const d = frag('PluginDevice'), ps = d.getElementsByTagName('ProcessorState')[0], hex = ps.textContent.replace(/\s+/g, ''), u = new Uint8Array(hex.length / 2), dv = new DataView(u.buffer);
    for (let i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16);
    const find = (name, from) => { const b = new TextEncoder().encode(name + '\0'); for (let i = from || 0; i < u.length - b.length; i++) { let k = 0; while (k < b.length && u[i + k] === b[k]) k++; if (k === b.length) return i + b.length; } return -1; };
    let n = 0; for (const pid in L.BD_SELECT) { const [num, list] = L.BD_SELECT[pid], v = list.indexOf(kit[pid]) + 1; if (!v) continue;
      const at = find('soundSelect' + num), val = at < 0 ? -1 : find('value', at); if (val < 0 || val - at > 40 || u[val] !== 1 || u[val + 1] !== 9 || u[val + 2] !== 4) continue; dv.setFloat64(val + 3, v, true); n++; }
    let h = ''; for (let i = 0; i < u.length; i++) { h += (u[i] < 16 ? '0' : '') + u[i].toString(16).toUpperCase(); } ps.textContent = h.replace(/(.{80})/g, '$1\n'); L.bdSet = n; return d;
  }
  // ---- efectos de la pista con dispositivos nativos de Live
  function fxChain(fx, kind) {
    const out = [], f = DH.EQF[kind] || DH.EQF.synth;
    if (fx.hp > 0 || fx.lo || fx.mid || fx.hi) { const e = frag('Eq8'), band = (i, mode, fr, g, q) => { const p = 'Bands.' + i + '/ParameterA/'; man(e, p + 'IsOn', 'true'); man(e, p + 'Mode', mode); man(e, p + 'Freq', fr); man(e, p + 'Gain', g); man(e, p + 'Q', q); };
      if (fx.hp > 0) band(0, 1, fx.hp, 0, 0.7071); else man(e, 'Bands.0/ParameterA/IsOn', 'false'); band(1, 2, f[0], fx.lo || 0, 0.7071); band(2, 3, fx.midF || f[1], fx.mid || 0, 1); band(3, 5, f[2], fx.hi || 0, 0.7071); out.push(e); }
    if (fx.comp > 0) { const a = fx.comp, c = frag('Compressor2'), th = -6 - 24 * a, ra = 1.5 + 4.5 * a;   // Web Audio añade 0,6 × la reducción a 0 dBFS como ganancia automática
      man(c, 'Threshold', lin(th)); man(c, 'Ratio', ra); man(c, 'Attack', kind === 'drums' ? 12 : 6); man(c, 'Release', 160); man(c, 'Gain', a * 6 + 0.6 * -th * (1 - 1 / ra)); man(c, 'Model', 0); out.push(c); }
    if (fx.drive > 0) { const a = fx.drive, s = frag('Saturator'), w = Math.min(1, a * 1.6) * 0.7, d = 1 - Math.min(0.6, a); man(s, 'Type', 1); man(s, 'PreDrive', 20 * Math.log10(1 + 20 * a)); man(s, 'ColorOn', 'false'); man(s, 'DryWet', w / (w + d)); man(s, 'PostDrive', 20 * Math.log10(w + d)); out.push(s); }
    if (fx.mod && fx.modAmt > 0) { const m = fx.modAmt;
      if (fx.mod === 'flanger') { const p = frag('PhaserNew'), w = m * 0.8; man(p, 'Mode', 1); man(p, 'Modulation_Sync', 'false'); man(p, 'Modulation_Frequency', 0.22); man(p, 'FlangerDelayTime', 0.003); man(p, 'Modulation_Amount', 0.7); man(p, 'Feedback', 0.55); man(p, 'DryWet', w / (w + 1 - w * 0.45)); out.push(p); }
      else { const c = frag('Chorus2'), w = m * (fx.mod === 'ensemble' ? 0.9 : 0.85); man(c, 'Mode', fx.mod === 'ensemble' ? 1 : 0); man(c, 'Rate', fx.mod === 'ensemble' ? 1.1 : 0.6); man(c, 'Amount', fx.mod === 'ensemble' ? 0.8 : 0.5); man(c, 'DryWet', w / (w + 1 - w * 0.45)); if (fx.xo > 0) { man(c, 'HighpassEnabled', 'true'); man(c, 'HighpassFrequency', fx.xo); } out.push(c); } }
    return out;
  }
  function notesXml(clip, notes) {
    const per = new Map(); for (const n of notes) { if (!per.has(n.p)) per.set(n.p, []); per.get(n.p).push(n); }
    const kt = sub(clip, 'Notes/KeyTracks'); kids(kt).forEach(c => c.remove()); let id = 1;
    [...per.keys()].sort((a, b) => a - b).forEach((p, i) => { const t = el('KeyTrack', { Id: i }), ns = el('Notes', {}), l = per.get(p).sort((a, b) => a.t - b.t).filter((n, j, a) => !j || n.t - a[j - 1].t > 0.004);
      l.forEach((n, j) => { const nx = l[j + 1], d = Math.max(0.01, nx ? Math.min(n.d, nx.t - n.t) : n.d); ns.appendChild(el('MidiNoteEvent', { Time: fmt(n.t), Duration: fmt(d), Velocity: clamp(Math.round(n.v * 127), 1, 127), OffVelocity: 64, NoteId: id++ })); });
      t.append(ns, el('MidiKey', { Value: p })); kt.appendChild(t); });
    set(clip, 'Notes/NoteIdGenerator/NextId', id);
  }
  // tiempos comunes: at = negras en el arreglo (null en Session), len = lo que dura, loop = vuelta
  function clipTimes(c, at, len, loop) { c.setAttribute('Time', fmt(at || 0)); set(c, 'CurrentStart', at || 0); set(c, 'CurrentEnd', (at || 0) + len); set(c, 'Loop/LoopStart', 0); set(c, 'Loop/LoopEnd', loop); set(c, 'Loop/StartRelative', 0); set(c, 'Loop/LoopOn', 'true'); set(c, 'Loop/OutMarker', loop); set(c, 'Loop/HiddenLoopStart', 0); set(c, 'Loop/HiddenLoopEnd', loop); }
  function midiClip(name, color, notes, loop, at, len) { const c = frag('clipMidi'); clipTimes(c, at, len || loop, loop); set(c, 'Name', name); set(c, 'Color', color); set(c, 'GrooveSettings/GrooveId', -1); notesXml(c, notes); return c; }
  function audioClip(name, color, s, beats, at, len, mode) {   // s: muestra con su duración exacta en negras
    const c = frag('clipAudio'); clipTimes(c, at, len || beats, beats); set(c, 'Name', name); set(c, 'Color', color); set(c, 'GrooveSettings/GrooveId', -1); sampleRef(sub(c, 'SampleRef'), s); set(c, 'IsWarped', 'true'); set(c, 'WarpMode', mode || 0);
    const w = sub(c, 'WarpMarkers'), b = s.frames / s.sr * s.bpm / 60; kids(w).forEach(x => x.remove()); w.append(el('WarpMarker', { Id: 0, SecTime: 0, BeatTime: 0 }), el('WarpMarker', { Id: 1, SecTime: fmt(s.frames / s.sr), BeatTime: fmt(b) }), el('WarpMarker', { Id: 2, SecTime: fmt(s.frames / s.sr + 0.03125 * 60 / s.bpm), BeatTime: fmt(b + 0.03125) })); return c;
  }
  // corrección de nivel (dB) para que cada pista suene en Live como en DarkHead: medida en Live 12.3.2 con «Disco-punk» (23-12-2026)
  L.CAL = { bd: -5, rack: -2, bass: -3, synth: -5, keys: -5 };
  const SYNC = { 0.25: 0, 0.5: 1, 0.75: 2, 1: 3, 1.5: 5, 2: 6 };
  function returns(ls, sd, bpm) {
    const [rv, dl] = kids(sub(ls, 'Tracks'), 'ReturnTrack'), R = DH.REVERBS[sd.rev] || DH.REVERBS.sala, r = sub(rv, 'DeviceChain/DeviceChain/Devices/Reverb'), len = R.len * (sd.size || 1);
    const nm = (t, n) => { set(t, 'Name/EffectiveName', n); set(t, 'Name/UserName', n); }; nm(rv, 'Reverb · ' + R.name); nm(dl, 'Delay');
    man(r, 'DecayTime', clamp(len * 900 * (R.gated ? 3 : 1), 200, 60000)); man(r, 'PreDelay', clamp(R.pre * 1000, 0.5, 250)); man(r, 'ShelfHiFreq', clamp(R.damp, 20, 16000)); man(r, 'ShelfLowOn', 'true'); man(r, 'BandLowOn', 'true');
    if (R.gated) { const g = frag('Gate'); g.setAttribute('Id', 1); man(g, 'Threshold', lin(-34)); man(g, 'Attack', 0.5); man(g, 'Hold', clamp(len * 400, 20, 500)); man(g, 'Release', 40); sub(rv, 'DeviceChain/DeviceChain/Devices').appendChild(g); }
    const d = sub(dl, 'DeviceChain/DeviceChain/Devices/Delay'), k = SYNC[sd.div], sec = Math.min(4.9, sd.div * 60 / bpm); man(d, 'DelayLine_PingPong', 'true'); man(d, 'DelayLine_Link', 'true'); man(d, 'Feedback', clamp(sd.fb == null ? 0.35 : sd.fb, 0, 0.92)); man(d, 'Filter_On', 'true'); man(d, 'Filter_Frequency', clamp(Math.sqrt(180 * (sd.tone || 3000)), 50, 18000)); man(d, 'Filter_Bandwidth', clamp(Math.log2((sd.tone || 3000) / 180) * 1.6, 0.5, 9));
    for (const s of ['L', 'R']) { man(d, 'DelayLine_Sync' + s, k == null ? 'false' : 'true'); if (k != null) man(d, 'DelayLine_SyncedSixteenth' + s, k); man(d, 'DelayLine_Time' + s, sec); }
  }

  /* spec: {name, bpm, scenes: [{name, beats, start, len}], sends, ceil, tracks: [{name, color, type: 'midi'|'audio', device, fx, kind, vol, pan, mute,
   *   clips: {índice de escena: {name, notes, loop} | {name, sample, beats}}, whole: {sample, beats}, mode}], files: [{name, data}], readme} */
  L.build = async function (sp) {
    await frags(); doc = parse(F.base); const ls = doc.getElementsByTagName('LiveSet')[0], tr = sub(ls, 'Tracks'), firstR = kids(tr, 'ReturnTrack')[0], nsc = Math.max(2, sp.scenes.length); let tid = 30;
    for (const T of sp.tracks) {
      const t = frag(T.type === 'midi' ? 'midiTrack' : 'audioTrack'); t.setAttribute('Id', tid++); set(t, 'Name/EffectiveName', T.name); set(t, 'Name/UserName', T.name); set(t, 'Color', T.color); if (T.note) set(t, 'Name/Annotation', T.note);
      const mx = 'DeviceChain/Mixer/', fx = T.fx || {}; man(t, mx + 'Volume', clamp(lin((T.vol || 0) + (T.device ? L.CAL[T.device.type === 'sampler' ? T.kind : T.device.type] || 0 : 0)), 0.0003162277571, 1.99)); man(t, mx + 'Pan', clamp(T.pan || 0, -1, 1)); man(t, mx + 'Speaker', T.mute ? 'false' : 'true');
      const sh = kids(sub(t, mx + 'Sends')); [fx.rev || 0, fx.dly || 0].forEach((v, i) => { if (sh[i]) man(sh[i], 'Send', clamp(v, 0.0003162277571, 1)); });
      const dv = sub(t, 'DeviceChain/DeviceChain/Devices'), list = []; const D = T.device; if (D) list.push(D.type === 'bd' ? bedroom(D.kit) : D.type === 'rack' ? rack(D.pads) : sampler(D.zones, D)); list.push(...fxChain(fx, T.kind)); list.forEach((x, i) => { x.setAttribute('Id', i); dv.appendChild(x); });
      const seq = sub(t, 'DeviceChain/MainSequencer'), sl = sub(seq, 'ClipSlotList'), ev = sub(seq, (T.type === 'midi' ? 'ClipTimeable' : 'Sample') + '/ArrangerAutomation/Events'); let aid = 0;
      for (let i = 0; i < nsc; i++) { const s = frag('slot'); s.setAttribute('Id', i); const c = T.clips && T.clips[i], sc = sp.scenes[i]; sl.appendChild(s); if (!c) continue;
        const mk = (at, len) => c.notes ? midiClip(c.name, T.color, c.notes, c.loop, at, len) : audioClip(c.name, T.color, c.sample, c.beats, at, len, T.mode);
        sub(s, 'ClipSlot/Value').appendChild(mk(0)); const a = mk(sc.start, sc.len); a.setAttribute('Id', aid++); ev.appendChild(a); }
      if (T.whole) { const a = audioClip(T.name, T.color, T.whole.sample, T.whole.beats, 0, T.whole.beats, T.mode); set(a, 'Loop/LoopOn', 'false'); a.setAttribute('Id', aid++); ev.appendChild(a); }
      const fr = sub(t, 'DeviceChain/FreezeSequencer/ClipSlotList'); if (fr) for (let i = 0; i < nsc; i++) { const s = frag('slot'); s.setAttribute('Id', i); fr.appendChild(s); }
      tr.insertBefore(t, firstR);
    }
    returns(ls, sp.sends, sp.bpm);
    const sc = sub(ls, 'Scenes'); for (let i = 0; i < nsc; i++) { const s = frag('scene'), x = sp.scenes[i]; s.setAttribute('Id', i); set(s, 'Name', x ? x.name : ''); set(s, 'Tempo', sp.bpm); sc.appendChild(s); }
    const lo = sub(ls, 'Locators/Locators'); sp.scenes.forEach((x, i) => { const l = frag('locator'); l.setAttribute('Id', i); set(l, 'Time', x.start); set(l, 'Name', x.name); lo.appendChild(l); });
    const main = sub(ls, 'MainTrack'), mix = 'DeviceChain/Mixer/'; man(main, mix + 'Tempo', sp.bpm); const tp = sub(main, mix + 'Tempo/AutomationTarget').getAttribute('Id');
    kids(sub(main, 'AutomationEnvelopes/Envelopes')).forEach(e => { if (sub(e, 'EnvelopeTarget/PointeeId').getAttribute('Value') === tp) kids(sub(e, 'Automation/Events')).forEach(v => v.setAttribute('Value', fmt(sp.bpm))); });
    const lim = frag('Limiter'); lim.setAttribute('Id', 0); man(lim, 'Ceiling', clamp(sp.ceil == null ? -1 : sp.ceil, -24, 0)); sub(main, 'DeviceChain/DeviceChain/Devices').appendChild(lim);
    // punteros únicos en todo el set; los que ya estaban en la base conservan el suyo (los envolventes del máster los citan)
    const seen = new Set(); let next = 1; const all = doc.getElementsByTagName('*'), ptr = e => e.hasAttribute('Id') && (/Target$|^Pointee$/.test(e.tagName) || e.tagName.startsWith('ControllerTargets.')), P = [];
    for (let i = 0; i < all.length; i++) if (ptr(all[i])) P.push(all[i]);
    const baseP = new Set(); [...kids(tr, 'ReturnTrack'), main, sub(ls, 'PreHearTrack')].forEach(b => { if (!b) return; for (const e of b.getElementsByTagName('*')) if (ptr(e)) baseP.add(e); });
    for (const e of P) { const id = +e.getAttribute('Id'); if (baseP.has(e) && !seen.has(id)) seen.add(id); else e.removeAttribute('Id'); next = Math.max(next, id + 1); }
    for (const e of P) if (!e.hasAttribute('Id')) e.setAttribute('Id', next++);
    set(ls, 'NextPointeeId', next + 10);
    const xml = new XMLSerializer().serializeToString(doc), als = await pipe(new TextEncoder().encode((/^<\?xml/.test(xml) ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n') + xml), new CompressionStream('gzip'));
    const root = sp.name + ' Project/', files = [{ name: root + sp.name + '.als', data: als }, ...sp.files.map(f => ({ name: root + 'Samples/Imported/' + f.name, data: f.data })), { name: root + 'LEEME.txt', data: new TextEncoder().encode(sp.readme || '') }];
    doc = null; return { blob: DH.zip.make(files), als, files };
  };
})(typeof window !== 'undefined' ? window : globalThis);
