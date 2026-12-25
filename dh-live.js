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
  L.kitOf = d => {   // al revés: qué kit lleva puesto cada pieza en un proyecto guardado con Live
    try { const ps = d.getElementsByTagName('ProcessorState')[0], hex = ps.textContent.replace(/\s+/g, ''), u = new Uint8Array(hex.length / 2), dv = new DataView(u.buffer); for (let i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16); const find = (name, from) => { const b = new TextEncoder().encode(name + '\0'); for (let i = from; i < u.length - b.length; i++) { let k = 0; while (k < b.length && u[i + k] === b[k]) k++; if (k === b.length) return i + b.length; } return -1; }, o = {};
      for (const pid in L.BD_SELECT) { const [num, list] = L.BD_SELECT[pid], at = find('soundSelect' + num, 0), v = at < 0 ? -1 : find('value', at); if (v < 0 || v - at > 40 || u[v + 2] !== 4) continue; const n = list[Math.round(dv.getFloat64(v + 3, true)) - 1]; if (n) o[pid] = n; } return Object.keys(o).length ? o : null; } catch (e) { return null; }
  };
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

  /* ---- pedalera de dos caminos (26.12.88): una entrada, «Drop» común y dos amplis, como la de Tus Hermanas.
   * Camino 1: Bass Big Muff → chorus BBD → ampli de bajo. Camino 2: octavador (Klowra Leap: +OCT, DRY, −OCT) → Muff → ampli de guitarra.
   * El Drop va dentro de cada cambio de tono (no se cambia dos veces) y un solo macro mueve todos. */
  L.macro = function (e, path, i, lo, hi) {   // asigna un parámetro al macro i del rack que lo contiene
    const x = sub(e, path), k = el('KeyMidi', {}); for (const [t, v] of [['PersistentKeyString', ''], ['IsNote', 'false'], ['Channel', 16], ['NoteOrController', i], ['LowerRangeNote', -1], ['UpperRangeNote', -1], ['ControllerMapMode', 0]]) k.appendChild(el(t, { Value: v }));
    x.insertBefore(k, sub(x, 'Manual')); if (lo != null) { set(x, 'MidiControllerRange/Min', lo); set(x, 'MidiControllerRange/Max', hi); }
  };
  function fxRack(name, chains, macros) {   // chains: [{name, devs, vol (dB), pan}] · macros: [[nombre, valor 0–127]]
    const d = frag('fxrack'), br = sub(d, 'Branches'); set(d, 'UserName', name); set(d, 'AreMacroControlsVisible', macros.length ? 'true' : 'false');
    chains.forEach((c, i) => { const b = frag('fxbranch'); b.setAttribute('Id', i); set(b, 'Name/EffectiveName', c.name); set(b, 'Name/UserName', c.name); set(b, 'IsSelected', i ? 'false' : 'true'); const dv = sub(b, 'DeviceChain/AudioToAudioDeviceChain/Devices');
      c.devs.forEach((x, j) => { x.setAttribute('Id', j); dv.appendChild(x); }); man(b, 'MixerDevice/Volume', clamp(lin(c.vol || 0), 0.0003162277571, 1.99)); man(b, 'MixerDevice/Panorama', clamp(c.pan || 0, -1, 1)); br.appendChild(b); c.el = b; if (c.map) c.map(b); });
    macros.forEach((m, i) => { set(d, 'MacroDisplayNames.' + i, m[0]); man(d, 'MacroControls.' + i, clamp(m[1], 0, 127)); set(d, 'MacroDefaults.' + i, m[1]); }); return d;
  }
  const named = (d, n) => { set(d, 'UserName', n); return d; };
  /* amplis de Bruno (26.12.91): saturación suave y la misma curva de filtros que rack-dsp.js (Cab 7 y 8), con dispositivos de Live */
  const CABQ = { 7: ['GR Bass Cube 1x12', [[1, 38, 0, 0.75], [2, 90, 1.8, 0.7], [3, 650, -1.5, 0.9], [3, 2800, 1.25, 0.9], [6, 9000, 0, 0.75]]], 8: ['Roland Cube 60', [[1, 82, 0, 0.75], [2, 140, 1.5, 0.7], [3, 500, -2, 0.9], [3, 2700, 3.6, 0.9], [6, 4800, 0, 0.75]]] };
  L.cabDevices = function (k, drive, out) {
    const [n, c] = CABQ[k], s = named(frag('Saturator'), n), e = named(frag('Eq8'), n + ' · altavoz'); man(s, 'Type', 1); man(s, 'PreDrive', drive); man(s, 'PostDrive', out);
    for (let i = 0; i < 8; i++) if (sub(e, 'Bands.' + i)) man(e, 'Bands.' + i + '/ParameterA/IsOn', 'false');
    c.forEach(([m, f, g, q], i) => { const p = 'Bands.' + i + '/ParameterA/'; man(e, p + 'IsOn', 'true'); man(e, p + 'Mode', m); man(e, p + 'Freq', f); man(e, p + 'Gain', g); man(e, p + 'Q', q); }); return [s, e];
  };
  L.dualDevices = function (p) {
    const q = Object.assign({}, DH.RK ? DH.RK.def('dual') : {}, p), M127 = 127, drop = clamp(q.drop || 0, 0, 12), V = 'MixerDevice/Volume', VR = [0.0003162277571, 1];
    const shift = (n, st, tone) => { const s = named(frag('Shifter'), n); man(s, 'Pitch_Coarse', st - drop); man(s, 'Pitch_WindowSize', st > 0 ? 0.03 : 0.06); man(s, 'Global_Tone', tone || 22000); return s; };
    const muff = (n, g, tone, mix) => { const s = named(frag('Pedal'), n); man(s, 'Type', 2); man(s, 'Gain', clamp(g, 0, 1)); man(s, 'Treble', clamp((tone - 0.5) * 1.4, -1, 1)); man(s, 'Mid', -0.25); man(s, 'Output', -10 * clamp(g, 0, 1)); man(s, 'DryWet', clamp(mix, 0, 1)); return s; };
    // camino 1
    const d1 = shift('Drop', 0), f1 = muff('Bass Big Muff', q.af, q.at, q.am), ch = named(frag('Chorus2'), 'BBD Chorus'); man(ch, 'Mode', 0); man(ch, 'Rate', q.ar); man(ch, 'Amount', clamp(q.ad, 0, 1)); man(ch, 'DryWet', clamp(q.ac * 0.5, 0, 1)); man(ch, 'HighpassEnabled', 'true'); man(ch, 'HighpassFrequency', 120); man(f1, 'Bass', 0.3);
    const a1 = named(frag('Amp'), 'Ampli de bajo'), c1 = frag('Cabinet'); man(a1, 'AmpType', 6); man(a1, 'Gain', 3); man(a1, 'Volume', 7); man(a1, 'Middle', 10); man(f1, 'Output', 0); man(c1, 'CabinetType', 4); man(c1, 'MicrophonePosition', 1);
    L.macro(d1, 'Pitch_Coarse', 0, 0, -12); L.macro(f1, 'DryWet', 1, 0, 1); L.macro(f1, 'Gain', 2, 0, 1); L.macro(ch, 'DryWet', 3, 0, 0.5);
    // camino 2
    const cut = 900 * Math.pow(15.5, clamp(q.tone, 0, 1)), up = shift('+OCT', 12, q.tm === 0 ? cut : 22000), dr = shift('DRY', 0), sb = shift('−OCT', -12); if (q.det) { man(up, 'Pitch_Fine', q.det === 2 ? 0.14 : 0.07); }
    L.macro(up, 'Pitch_Coarse', 3, 12, 0); L.macro(dr, 'Pitch_Coarse', 3, 0, -12); L.macro(sb, 'Pitch_Coarse', 3, -12, -24);
    const lv = x => { const d = x > 0.0004 ? 20 * Math.log10(Math.min(1, x)) : -70; return 127 * (d >= -18 ? (d / 40 + 0.85) / 0.85 : 0.4 / 0.85 * Math.pow((d + 70) / 52, 1.9)); }, vdb = x => x > 0.001 ? 20 * Math.log10(x) : -70, mv = i => b => L.macro(b, V, i, VR[0], VR[1]);
    const leap = fxRack('Klowra Leap', [{ name: '+OCT', devs: [up], vol: vdb(q.up), map: mv(0) }, { name: 'DRY', devs: [dr], vol: vdb(q.dry), map: mv(1) }, { name: '−OCT', devs: [sb], vol: vdb(q.sub), map: mv(2) }], [['+OCT', lv(q.up)], ['DRY', lv(q.dry)], ['−OCT', lv(q.sub)], ['Drop', drop / 12 * M127]]);
    L.macro(leap, 'MacroControls.3', 0, 0, 127); L.macro(leap, 'MacroControls.0', 4, 0, 127);
    const f2 = muff('Creamy Pi', q.bf, q.bt, q.bm), eq = frag('Eq8'), a2 = named(frag('Amp'), 'Ampli de guitarra'), c2 = frag('Cabinet'); man(eq, 'Bands.0/ParameterA/IsOn', 'true'); man(eq, 'Bands.0/ParameterA/Mode', 1); man(eq, 'Bands.0/ParameterA/Freq', 150);
    man(f2, 'Output', 0); man(a2, 'AmpType', 2); man(a2, 'Gain', 4); man(a2, 'Volume', 7); man(c2, 'CabinetType', 2); man(c2, 'MicrophonePosition', 1); L.macro(f2, 'Gain', 5, 0, 1);
    for (const x of [a1, c1, a2, c2]) if (!q.amp) man(x, 'On', 'false'); man(c1, 'On', 'false');   // medido en Live 12.3.2: el altavoz de bajo quitaba 7–15 dB por encima de 500 Hz; apagado se parece más a DarkHead y a la demo
    const br = q.amp > 1, A1 = br ? L.cabDevices(7, 1, -3.7) : [a1, c1], A2 = br ? L.cabDevices(8, 3.5, -3.7) : [a2, c2];   // salida medida en Live 12.3.2 frente a la app
    return fxRack('Pedalera de dos amplis', [{ name: br ? 'Bajo · GR Cube' : 'Bajo', devs: [d1, f1, ch, ...A1], vol: q.av, pan: 0, map: b => L.macro(b, V, 6, VR[0], VR[1]) }, { name: br ? 'Octavado · Roland Cube 60' : 'Octavado (guitarra)', devs: [leap, f2, eq, ...A2], vol: q.bv, pan: q.bp || 0, map: b => L.macro(b, V, 7, VR[0], VR[1]) }],
      [['Drop', drop / 12 * M127], ['Fuzz bajo', q.am * M127], ['Sustain bajo', q.af * M127], ['Chorus', q.ac * M127], ['+OCT', lv(q.up)], ['Sustain Creamy', q.bf * M127], ['Vol. bajo', lv(lin(q.av || 0))], ['Vol. octavado', lv(lin(q.bv || 0))]]);
  };
  /* ---- rack de DarkHead → dispositivos de Live. Lo que no tiene equivalente se apunta en miss (está en la pista «Audio DarkHead»). ---- */
  L.rackDevices = function (list, kind, bpm) {
    const out = [], miss = [], nm = t => DH.RK.DEFS[t].n, BPS = bpm / 60;
    const eq = (n, a) => { const e = named(frag('Eq8'), n); for (let i = 0; i < 8; i++) if (sub(e, 'Bands.' + i)) man(e, 'Bands.' + i + '/ParameterA/IsOn', 'false'); a.forEach(([m, f, g, q], i) => { const p = 'Bands.' + i + '/ParameterA/'; man(e, p + 'IsOn', 'true'); man(e, p + 'Mode', m); man(e, p + 'Freq', f); man(e, p + 'Gain', g || 0); man(e, p + 'Q', q || 0.7071); }); return e; };   // 1 corte de graves, 2 estante, 3 campana, 6 corte de agudos
    const shf = (n, st, ct) => { const x = named(frag('Shifter'), n); man(x, 'Pitch_Coarse', clamp(Math.round(st), -24, 24)); man(x, 'Pitch_Fine', clamp((ct || 0) / 100, -1, 1)); man(x, 'Pitch_WindowSize', 0.05); return x; };
    const dly = (n, ms, fb) => { const d = named(frag('Delay'), n); for (const c of ['L', 'R']) { man(d, 'DelayLine_Sync' + c, 'false'); man(d, 'DelayLine_Time' + c, clamp(ms / 1000, 0.001, 5)); } man(d, 'DelayLine_Link', 'true'); man(d, 'DelayLine_PingPong', 'false'); man(d, 'Filter_On', 'false'); man(d, 'Feedback', clamp(fb || 0, 0, 0.95)); man(d, 'DryWet', 1); return d; };
    const pan = (n, amt, sq, w) => { const a = named(frag('AutoPan2'), n); man(a, 'Mode', 1); man(a, 'Modulation_Amount', clamp(amt, 0, 1)); man(a, 'Modulation_Waveform', sq > 0.5 ? 5 : 0); man(a, 'Modulation_Phase', 180 * (w || 0)); return a; };
    const par = (n, mix, devs, dry) => fxRack(n, [{ name: 'Directo', devs: [], vol: dry == null ? (mix >= 0.995 ? -70 : 20 * Math.log10(1 - mix)) : dry }, { name: 'Efecto', devs, vol: 20 * Math.log10(Math.max(0.0004, mix)) }], []);
    for (const e of list || []) {
      if (!e.on || !DH.RK.DEFS[e.t]) continue; const q = Object.assign(DH.RK.def(e.t), e.p), n = nm(e.t);
      if (e.t === 'dual') out.push(L.dualDevices(q));
      // los efectos del Move son los de Live: mismos dispositivos y mismos mandos (26.12.101: Channel EQ, Compressor y Auto Filter de verdad)
      else if (e.t === 'm_eq' || e.t === 'm_dyn') {
        const c = named(frag('ChannelEq'), n); if (e.t === 'm_eq' || q.lo || q.mid || q.hi || q.hp > 0) { man(c, 'LowShelfGain', clamp(lin(q.lo), 0.18, 5.6)); man(c, 'MidGain', clamp(lin(q.mid), 0.25, 4)); man(c, 'MidFrequency', clamp(q.mf, 120, 7500)); man(c, 'HighShelfGain', clamp(lin(q.hi), 0.18, 5.6)); man(c, 'HighpassOn', q.hp > 0 ? 'true' : 'false'); man(c, 'Gain', clamp(lin(q.g || 0), 0.25, 4)); out.push(c); }
        if (e.t === 'm_dyn' && q.mix > 0.005 && (q.ra > 1.01 || q.mk)) { const k = named(frag('Compressor2'), 'Compresor'); man(k, 'Threshold', lin(q.th)); man(k, 'Ratio', q.ra); man(k, 'Attack', clamp(q.a, 0.01, 1000)); man(k, 'Release', clamp(q.r, 1, 3000)); man(k, 'Knee', 6); man(k, 'Model', 1); man(k, 'Gain', clamp(q.mk, 0, 36)); const w = kids(k, 'DryWet')[0]; w.getElementsByTagName('Manual')[0].setAttribute('Value', fmt(q.mix)); out.push(k); }
      }
      else if (e.t === 'm_sat') { const s = named(frag('Saturator'), n); man(s, 'Type', [0, 1, 3, 4, 5, 6][q.ty]) /* en Live 12 el 2 es Bass Shaper, que el Move no tiene */; man(s, 'PreDrive', q.dr); man(s, 'PostDrive', clamp(q.out, -36, 0)); man(s, 'ColorOn', q.co ? 'true' : 'false'); if (q.co) { man(s, 'ColorDepth', clamp(q.co, -24, 24)); man(s, 'ColorFrequency', clamp(q.cf, 30, 18500)); } man(s, 'DryWet', q.mix); out.push(s); }
      else if (e.t === 'm_cho') { const c = named(frag('Chorus2'), n); man(c, 'Mode', q.ty); man(c, 'Rate', q.r); man(c, 'Amount', q.am); man(c, 'Feedback', clamp(q.fb, 0, 0.99)); man(c, 'Width', clamp(q.w, 0, 2)); man(c, 'OutputGain', clamp(lin(q.out), 0, 2)); man(c, 'DryWet', q.mix); if (q.hp > 0) { man(c, 'HighpassEnabled', 'true'); man(c, 'HighpassFrequency', clamp(q.hp, 20, 2000)); } out.push(c); }
      else if (e.t === 'm_pha') { const p = named(frag('PhaserNew'), n); man(p, 'Mode', q.ty); man(p, 'Modulation_Sync', q.s > 0 ? 'true' : 'false'); if (q.s > 0) man(p, 'Modulation_SyncedRate', DH.MVFX.SI[q.s]); else man(p, 'Modulation_Frequency', q.r); man(p, 'Modulation_Amount', q.am); man(p, 'Modulation_EnvelopeEnabled', 'false'); man(p, 'Notches', Math.round(q.n)); man(p, 'CenterFrequency', q.f); man(p, 'FlangerDelayTime', clamp(q.t / 1000, 0.0005, 0.02)); man(p, 'DoublerDelayTime', clamp(q.t / 1000, 0.02, 0.15)); man(p, 'Feedback', q.fb); man(p, 'InvertWet', q.inv > 0 ? 'true' : 'false'); man(p, 'SafeBassFrequency', q.low); man(p, 'DryWet', q.mix); out.push(p); }
      else if (e.t === 'm_pan') { const a = named(frag('AutoPan2'), n); man(a, 'Mode', q.ty > 0 ? 0 : 1); man(a, 'Modulation_Amount', q.am); man(a, 'Modulation_Waveform', 0); man(a, 'TremoloWaveformShape', q.sh); man(a, 'PanningWaveformShape', Math.max(0, q.sh)); man(a, 'Modulation_Phase', q.ty > 0 ? 180 : 0); man(a, 'Modulation_PhaseOffset', q.of); if (q.s > 0) { man(a, 'Modulation_TimeMode', 2); man(a, 'Modulation_SyncedRate', DH.MVFX.SI[q.s]); } else man(a, 'Modulation_Frequency', q.r); out.push(a); }
      else if (e.t === 'm_red') { const r = named(frag('Redux2'), n); man(r, 'SampleRate', q.sr); man(r, 'BitDepth', q.b); man(r, 'Jitter', q.j); man(r, 'EnablePreFilter', q.pre > 0 ? 'true' : 'false'); man(r, 'EnablePostFilter', q.post > 0 ? 'true' : 'false'); man(r, 'DryWet', q.mix); out.push(r); }
      else if (e.t === 'm_dly') { const d = named(frag('Delay'), n), ms = q.s > 0 ? DH.RK.DV[q.s] * 60000 / bpm : q.t; for (const c of ['L', 'R']) { man(d, 'DelayLine_Sync' + c, 'false'); man(d, 'DelayLine_Time' + c, clamp(ms / 1000, 0.001, 5)); } man(d, 'DelayLine_Link', 'true'); man(d, 'DelayLine_PingPong', q.pp > 0 ? 'true' : 'false'); man(d, 'Filter_On', 'true'); man(d, 'Filter_Frequency', clamp(Math.sqrt(q.lc * q.hc), 50, 18000)); man(d, 'Filter_Bandwidth', clamp(Math.log2(q.hc / q.lc), 0.5, 9)); man(d, 'Feedback', q.fb); set(d, 'DryWetMode', 0); man(d, 'Modulation_AmountTime', clamp(q.md, 0, 1)); man(d, 'Modulation_Frequency', clamp(q.mr, 0.01, 40)); man(d, 'DryWet', q.mix); out.push(d); }
      else if (e.t === 'm_rev') { const r = named(frag('Reverb'), n), p = DH.MVFX.device(e, bpm).parameters; for (const k of ['DecayTime', 'RoomSize', 'PreDelay', 'MixDirect', 'MixDiffuse', 'MixReflect', 'BandFreq', 'BandWidth', 'ShelfHiFreq', 'ShelfHiGain', 'StereoSeparation']) man(r, k, p[k]); man(r, 'BandHighOn', 'true'); man(r, 'BandLowOn', 'true'); man(r, 'ShelfHighOn', 'true'); for (const k of ['AllPassGain', 'AllPassSize', 'DiffuseDelay', 'EarlyReflectModDepth', 'EarlyReflectModFreq', 'SizeModDepth', 'SizeModFreq', 'ShelfLoFreq', 'ShelfLoGain']) man(r, k, p[k]); for (const k of ['ChorusOn', 'SpinOn', 'FreezeOn', 'ShelfLowOn']) man(r, k, 'false'); man(r, 'HighFilterType', 0); man(r, 'RoomType', 0); man(r, 'SizeSmoothing', 2); out.push(r); }
      else if (e.t === 'm_shi') { const x = shf(n, q.st, q.c); if (q.mix > 0.995) out.push(x); else out.push(par(n, Math.sin(q.mix * Math.PI / 2), [x], 20 * Math.log10(Math.cos(q.mix * Math.PI / 2)))); if (q.af || q.va || q.fo) miss.push(n + ': afinación, vibrato y timbre'); }
      else if (e.t === 'm_filt') { const a = named(frag('AutoFilter2'), n); man(a, 'Filter_Type', [0, 1, 2, 5][q.ty]); man(a, 'Filter_Slope', q.sl > 0 ? 1 : 0); man(a, 'Filter_Circuit', 0); man(a, 'Filter_Frequency', clamp(q.f, 20, 19999)); man(a, 'Filter_DjControl', clamp(q.dj, -1, 1)); man(a, 'Filter_Resonance', clamp(q.q, 0, 1)); man(a, 'Envelope_Amount', clamp(q.env, -1, 1)); man(a, 'Envelope_HoldOn', 'false'); man(a, 'Lfo_Amount', clamp(q.lfo, 0, 1)); if (q.s > 0) { man(a, 'Lfo_TimeMode', 2); man(a, 'Lfo_SyncedRate', DH.MVFX.SI[q.s]); } else { man(a, 'Lfo_TimeMode', 0); man(a, 'Lfo_Frequency', clamp(q.r, 0.1, 60)); } man(a, 'DryWet', q.mix); out.push(a); }
      else if (e.t === 'oct') { const v = x => x > 0.001 ? 20 * Math.log10(x) : -70, up = shf('+OCT', 12, [0, 7, 14][q.det]); man(up, 'Global_Tone', q.tm === 0 ? 900 * Math.pow(15.5, clamp(q.tone, 0, 1)) : 22000); out.push(fxRack(n, [{ name: '+OCT', devs: [up], vol: v(q.up) }, { name: 'DRY', devs: [], vol: v(q.dry) }, { name: '−OCT', devs: [shf('−OCT', -12)], vol: v(q.sub) }], [])); if (q.fz) miss.push(n + ': congelar'); }
      else if (e.t === 'muff') { const f = named(frag('Pedal'), n); man(f, 'Type', 2); man(f, 'Gain', clamp(q.sus, 0, 1)); man(f, 'Treble', clamp((q.tone - 0.5) * 1.4, -1, 1)); man(f, 'Mid', -0.25); man(f, 'Output', clamp(q.vol - 4 * q.sus, -20, 20)); man(f, 'DryWet', q.mix); if (q.low > 0) { man(f, 'Bass', 0.3); } out.push(f); }
      else if (e.t === 'amp') {
        if (q.k > 6) { const v = L.cabDevices(q.k, 20 * Math.log10(1 + 14 * q.g * q.g), -14.4 * Math.log10(1 + 14 * q.g * q.g) + (q.mix >= 0.995 ? q.vol : 0)); if (q.mix >= 0.995) out.push(...v); else out.push(par(n, q.mix, v)); }
        else if (q.k < 3 || q.k === 6) { const a = named(frag('Amp'), n), c = frag('Cabinet'); man(a, 'AmpType', q.k === 0 ? 6 : 2); man(a, 'Gain', clamp(1 + q.g * 8, 0, 10)); man(a, 'Volume', 7); man(a, 'DualMono', kind === 'bass' ? 'false' : 'true'); man(c, 'CabinetType', q.k === 0 ? 4 : q.k === 2 ? 0 : 2); if (q.k === 0) { man(a, 'Middle', 10); man(c, 'On', 'false'); } man(c, 'MicrophonePosition', q.mic > 0.6 ? 0 : q.mic > 0.25 ? 1 : 2); man(c, 'DualMono', kind === 'bass' ? 'false' : 'true'); out.push(q.mix >= 0.995 ? a : par(n, q.mix, [a, c])); if (q.mix >= 0.995) out.push(c); }
        else { const s = named(frag('Saturator'), n); man(s, 'Type', 1); man(s, 'PreDrive', 24 * q.g); man(s, 'PostDrive', -10 * q.g); out.push(eq(n, q.k === 4 ? [[1, 400], [1, 400], [3, 1600, 5, 1], [6, 3200], [6, 3200]] : q.k === 5 ? [[1, 250], [3, 1200, 5, 0.8], [6, 4500], [6, 4500]] : [[1, 300], [3, 2000, 4, 0.8], [6, 6000]]), s); }
      }
      else if (e.t === 'dbl') { const v = 20 * Math.log10(Math.max(0.001, q.mix * 1.4)); out.push(fxRack(n, [{ name: 'Directo', devs: [], vol: 20 * Math.log10(1 - q.mix * 0.4) }, { name: 'Izquierda', devs: [shf('+' + q.c + ' cents', 0, q.c), dly(q.tl + ' ms', q.tl, q.fb)], vol: v, pan: -1 }, { name: 'Derecha', devs: [shf('−' + q.c + ' cents', 0, -q.c), dly(q.tr + ' ms', q.tr, q.fb)], vol: v, pan: 1 }], [])); }
      else if (e.t === 'flan') { const p = named(frag('PhaserNew'), n); man(p, 'Mode', 1); man(p, 'Modulation_Sync', 'false'); man(p, 'Modulation_Frequency', clamp(q.r, 0.01, 40)); man(p, 'FlangerDelayTime', 0.003); man(p, 'Modulation_Amount', q.m === 0 ? q.dep : 0); man(p, 'Modulation_EnvelopeEnabled', q.m === 1 ? 'true' : 'false'); man(p, 'Modulation_EnvelopeAmount', q.m === 1 ? q.dep : 0); man(p, 'Feedback', clamp(Math.abs(q.fb), 0, 0.95)); man(p, 'InvertWet', q.fb < 0 ? 'true' : 'false'); man(p, 'SafeBassFrequency', clamp(q.low || 5, 5, 3000)); man(p, 'DryWet', q.mix * 0.62); out.push(p); if (q.m === 2) miss.push(n + ': el barrido a mano es fijo en Live'); }
      else if (e.t === 'trem') { const a = pan(n, q.dep, q.sq, q.w); if (q.s > 0) { man(a, 'Modulation_TimeMode', 2); man(a, 'Modulation_SyncedRate', [0, 12, 13, 15, 16, 17, 19][q.s]); } else man(a, 'Modulation_Frequency', clamp(q.r, 0.1, 60)); out.push(a); }
      else if (e.t === 'gate') { const r = { 0: 17, 1: 15, 2: 12, 6: 16 }[q.pat]; if (r == null) { miss.push(n + ' (patrón «' + DH.RK.DEFS.gate.p[0][6][q.pat] + '»)'); continue; } const a = pan(n, q.dep, 1, 0); man(a, 'Modulation_TimeMode', 2); man(a, 'Modulation_SyncedRate', r); if (q.pat === 2) man(a, 'Modulation_PhaseOffset', 180); out.push(a); }
      else if (e.t === 'spi') { const x = shf(n, q.st, q.c); man(x, 'Delay_On', 'true'); man(x, 'Delay_SyncOn', 'false'); man(x, 'Delay_TimeSeconds', clamp(q.t / 1000, 0.01, 8)); man(x, 'Delay_Feedback', clamp(q.fb, 0, 0.95)); man(x, 'Global_Tone', clamp(q.lp, 300, 22000)); man(x, 'Global_DryWet', clamp(q.mix, 0, 1)); out.push(x); if (q.rnd) miss.push(n + ': azar en cada repetición'); }
      else if (e.t === 'taps') { const ch = [{ name: 'Directo', devs: [], vol: 20 * Math.log10(1 - q.mix * 0.4) }]; let t = q.t, g = 1, en = 0; const T = []; for (let k = 0; k < q.n; k++) { T.push([t, g]); en += g * g; t = t * q.g + 1; g *= 1 - q.dec * 0.5; } T.forEach(([ms, g2], k) => ch.push({ name: 'Toma ' + (k + 1), devs: [dly(Math.round(ms) + ' ms', ms, 0)], vol: 20 * Math.log10(Math.max(0.0004, q.mix * 1.4 / Math.sqrt(en) * g2)), pan: q.n === 1 ? 0 : (k & 1 ? 1 : -1) * q.w })); out.push(fxRack(n, ch, [])); }
      else if (e.t === 'nolin') { if (q.m === 1) { miss.push(n + ': la reverb invertida'); continue; } const r = frag('Reverb'), g = frag('Gate'); man(r, 'DecayTime', clamp(q.t * 8, 200, 60000)); man(r, 'PreDelay', clamp(q.pre, 0.5, 250)); man(r, 'MixDirect', 1); man(r, 'ShelfHiFreq', clamp(q.lp, 20, 16000)); man(r, 'ShelfLowOn', 'true'); man(r, 'ShelfLoFreq', clamp(q.hp, 20, 15000)); man(g, 'Threshold', lin(-30)); man(g, 'Attack', 0.5); man(g, 'Hold', clamp(q.t, 1, 1500)); man(g, 'Release', 25); out.push(par(n, q.mix, [r, g], 20 * Math.log10(1 - q.mix * 0.35))); }
      else if (e.t === 'inf') { const r = frag('Reverb'); man(r, 'DecayTime', q.dec >= 19.95 ? 60000 : clamp(q.dec * 1000, 200, 60000)); man(r, 'MixDirect', 1); man(r, 'ShelfHiFreq', clamp(q.lp, 20, 16000)); man(r, 'RoomSize', clamp(100 * q.sz, 0.3, 499)); man(r, 'FreezeOn', q.hold ? 'true' : 'false'); out.push(par(n, q.mix, [r], 20 * Math.log10(1 - q.mix * 0.3))); }
      else if (e.t === 'lofi') { if (q.dn) out.push(shf('Bajar ' + q.dn + ' semitonos', -q.dn, 0)); const r = named(frag('Redux2'), n); man(r, 'SampleRate', clamp(q.dn ? q.sr * Math.pow(2, -q.dn / 12) : q.sr, 20, 40000)); man(r, 'BitDepth', clamp(q.b, 1, 16)); man(r, 'Jitter', q.j); man(r, 'DryWet', q.mix); out.push(r); }
      else if (e.t === 'ring') { if (q.m === 1) { miss.push(n + ' (filtro)'); continue; } if (q.m === 0) { const a = pan(n, q.dep * q.mix, q.w === 1 ? 1 : 0, 0); if (q.w === 2) man(a, 'Modulation_Waveform', 4); if (q.w === 3) man(a, 'Modulation_Waveform', 8); man(a, 'Modulation_Frequency', clamp(q.f, 0.1, 60)); out.push(a); } else { const x = named(frag('Shifter'), n); man(x, 'Global_ShifterMode', 2); man(x, 'ModBasedShifting_RingMod_Coarse', clamp(q.f, 1, 10000)); man(x, 'Global_DryWet', clamp(q.mix * q.dep, 0, 1)); out.push(x); } }
      else if (e.t === 'tape') { const s = named(frag('Saturator'), n); man(s, 'Type', 1); man(s, 'PreDrive', q.sat * 4 * q.n); man(s, 'PostDrive', -q.sat * 2.6 * q.n); out.push(s, eq(n, [[1, 28 + 6 * q.n], [3, 90, 0.7 * q.n, 0.8], [6, 15000 * Math.pow(0.78, q.n - 1)]])); if (q.wow || q.his) miss.push(n + ': el lloro y el soplido'); }
      else if (e.t === 'dees') { const c = named(frag('Compressor2'), n); man(c, 'Threshold', lin(clamp(q.th, -60, 0))); man(c, 'Ratio', 1 + 7 * q.am); man(c, 'Attack', 0.5); man(c, 'Release', 60); man(c, 'Knee', 6); man(c, 'Model', 0); const x = sub(c, 'SideChain') && c.getElementsByTagName('SideChainEq_On')[0]; if (x) { x.getElementsByTagName('Manual')[0].setAttribute('Value', 'true'); c.getElementsByTagName('SideChainEq_Mode')[0].getElementsByTagName('Manual')[0].setAttribute('Value', '5'); c.getElementsByTagName('SideChainEq_Freq')[0].getElementsByTagName('Manual')[0].setAttribute('Value', fmt(clamp(q.f, 30, 15000))); } out.push(c); }   // compresor que solo escucha las eses
      else if (e.t === 'comp3') { const cs = []; for (let k = 0; k < q.n; k++) { const c = named(frag('Compressor2'), n + ' ' + (k + 1)); man(c, 'Threshold', lin(q.th)); man(c, 'Ratio', q.ra); man(c, 'Attack', clamp(q.a, 0.01, 1000)); man(c, 'Release', clamp(q.r, 1, 3000)); man(c, 'Knee', 0); man(c, 'Model', 0); man(c, 'Gain', k === q.n - 1 ? clamp(q.mk, -36, 36) : 0); cs.push(c); } if (q.mix >= 0.995) out.push(...cs); else out.push(par(n, q.mix, cs)); }
      else miss.push(n);
    }
    return { devs: out, miss };
  };
  // bajar la pista con el bombo o la caja: compresor con entrada lateral desde la batería que suena (el filtro lateral separa el bombo)
  function ducker(fx, src) {
    const c = named(frag('Compressor2'), 'Bajar con ' + (fx.duckBy === 'snare' ? 'la caja' : 'el bombo')), db = Math.min(30, -20 * Math.log10(1 - Math.min(0.97, fx.duck))); man(c, 'Threshold', lin(-34)); man(c, 'Ratio', clamp(1 / Math.max(0.05, 1 - db / 18), 1.2, 20)); man(c, 'Attack', 1); man(c, 'Release', clamp((fx.duckT || 0.18) * 1000, 10, 3000)); man(c, 'Knee', 3); man(c, 'Model', 0);
    man(c, 'SideChain/OnOff', 'true'); const r = 'SideChain/RoutedInput/Routable/'; set(c, r + 'Target', 'AudioIn/Track.' + src + '/PreFxOut'); set(c, r + 'UpperDisplayString', 'Batería'); set(c, r + 'LowerDisplayString', 'Pre FX'); man(c, 'SideChainEq_On', 'true'); man(c, 'SideChainEq_Mode', fx.duckBy === 'snare' ? 4 : 3); man(c, 'SideChainEq_Freq', fx.duckBy === 'snare' ? 220 : 90); return c;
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
    if (s.warp && s.warp.length > 1) { const w = sub(c, 'WarpMarkers'); kids(w).forEach(x => x.remove()); s.warp.forEach(([t, b], i) => w.appendChild(el('WarpMarker', { Id: i, SecTime: fmt(t), BeatTime: fmt(b) }))); const z = s.warp[s.warp.length - 1], y = s.warp[s.warp.length - 2], v = (z[0] - y[0]) / (z[1] - y[1]); w.appendChild(el('WarpMarker', { Id: s.warp.length, SecTime: fmt(z[0] + v * 0.03125), BeatTime: fmt(z[1] + 0.03125) })); return c; }   // tempo que se mueve: una marca por compás
    const w = sub(c, 'WarpMarkers'), b = s.frames / s.sr * s.bpm / 60; kids(w).forEach(x => x.remove()); w.append(el('WarpMarker', { Id: 0, SecTime: 0, BeatTime: 0 }), el('WarpMarker', { Id: 1, SecTime: fmt(s.frames / s.sr), BeatTime: fmt(b) }), el('WarpMarker', { Id: 2, SecTime: fmt(s.frames / s.sr + 0.03125 * 60 / s.bpm), BeatTime: fmt(b + 0.03125) })); return c;
  }
  // corrección de nivel (dB) para que cada pista suene en Live como en DarkHead: medida en Live 12.3.2 con «Disco-punk» (23-12-2026)
  L.CAL = { bd: -5, rack: -2, bass: -3, synth: -5, keys: -5, gtr: -5 };
  const SYNC = { 0.25: 0, 0.5: 1, 0.75: 2, 1: 3, 1.5: 5, 2: 6 };
  function returns(ls, sd, bpm) {
    const [rv, dl] = kids(sub(ls, 'Tracks'), 'ReturnTrack'), R = DH.REVERBS[sd.rev] || DH.REVERBS.sala, r = sub(rv, 'DeviceChain/DeviceChain/Devices/Reverb'), len = R.len * (sd.size || 1);
    const nm = (t, n) => { set(t, 'Name/EffectiveName', n); set(t, 'Name/UserName', n); }; nm(rv, 'Reverb · ' + R.name); nm(dl, 'Delay');
    man(r, 'DecayTime', clamp(len * 900 * (R.gated ? 3 : 1), 200, 60000)); man(r, 'PreDelay', clamp(R.pre * 1000, 0.5, 250)); man(r, 'ShelfHiFreq', clamp(R.damp, 20, 16000)); man(r, 'ShelfLowOn', 'true'); man(r, 'BandLowOn', 'true');
    if (R.gated) { const g = frag('Gate'); g.setAttribute('Id', 1); man(g, 'Threshold', lin(-34)); man(g, 'Attack', 0.5); man(g, 'Hold', clamp(len * 400, 20, 500)); man(g, 'Release', 40); sub(rv, 'DeviceChain/DeviceChain/Devices').appendChild(g); }
    const d = sub(dl, 'DeviceChain/DeviceChain/Devices/Delay'), k = SYNC[sd.div], sec = Math.min(4.9, sd.div * 60 / bpm); man(d, 'DelayLine_PingPong', 'true'); man(d, 'DelayLine_Link', 'true'); man(d, 'Feedback', clamp(sd.fb == null ? 0.35 : sd.fb, 0, 0.92)); man(d, 'Filter_On', 'true'); man(d, 'Filter_Frequency', clamp(Math.sqrt(180 * (sd.tone || 3000)), 50, 18000)); man(d, 'Filter_Bandwidth', clamp(Math.log2((sd.tone || 3000) / 180) * 1.6, 0.5, 9));
    for (const s of ['L', 'R']) { man(d, 'DelayLine_Sync' + s, k == null ? 'false' : 'true'); if (k != null) man(d, 'DelayLine_SyncedSixteenth' + s, k); man(d, 'DelayLine_Time' + s, sec); }
  }

  /* ---- presets sueltos para Live 12: un rack de efectos (.adg) con los dispositivos en cadena y hasta 8 mandos ----
   * En un .adg las cadenas no van dentro del rack, sino al lado (BranchPresets), y cada dispositivo es su propio preset. */
  L.adg = async function (name, make, o) {   // make(): dispositivos ya montados · o.macros: [[nombre, dispositivo, ruta, mín., máx., valor, 1 si va al cuadrado]] · o.note: texto de ayuda
    await frags(); doc = parse('<?xml version="1.0" encoding="UTF-8"?><Ableton MajorVersion="5" MinorVersion="12.0_12300" SchemaChangeCount="1" Creator="Ableton Live 12.3.2" Revision="49ca8995cfdbe384bd4648a2e0d5a14dba7b993d"/>');
    const pref = n => { const p = el('PresetRef', {}), a = el('AbletonDefaultPresetRef', { Id: 0 }), f = el('FileRef', {}); for (const [k, v] of [['RelativePathType', 0], ['RelativePath', ''], ['Path', ''], ['Type', 1], ['LivePackName', ''], ['LivePackId', ''], ['OriginalFileSize', 0], ['OriginalCrc', 0], ['SourceHint', '']]) f.appendChild(el(k, { Value: v })); a.append(f, el('DeviceId', { Name: n })); p.appendChild(a); return p; };
    const wrap = (d, id) => { const w = el('AbletonDevicePreset', { Id: id }), v = el('Device', {}); d.setAttribute('Id', 0); v.appendChild(d); w.append(el('OverwriteProtectionNumber', { Value: 3075 }), v, pref(d.tagName)); return w; };
    const group = (d, id, ins) => { if (ins) { const I = el('InstrumentGroupDevice', { Id: 0 }); [...d.childNodes].forEach(x => I.appendChild(x)); I.append(el('ChainSelectorFilterMidiCtrl', { Value: 'false' }), el('RangeTypeIndex', { Value: 1 }), el('ShowsZonesInsteadOfNoteNames', { Value: 'false' })); d = I; } const G = el('GroupDevicePreset', id == null ? {} : { Id: id }), v = el('Device', {}), B = el('BranchPresets', {}), br = sub(d, 'Branches'); kids(br).forEach((b, i) => { b.remove(); B.appendChild(branch(b, i, ins)); }); d.setAttribute('Id', 0); v.appendChild(d); G.append(el('OverwriteProtectionNumber', { Value: 3075 }), v, pref(d.tagName), B, el('ReturnBranchPresets', {})); return G; };
    const branch = (b, i, ins) => { const P = el(ins ? 'InstrumentBranchPreset' : 'AudioEffectBranchPreset', { Id: i }), D = el('DevicePresets', {}), M = el('MixerPreset', {}), m0 = sub(b, 'MixerDevice'), m = el('AudioBranchMixerDevice', { Id: 0 }); [...m0.childNodes].forEach(x => m.appendChild(x));
      kids(sub(b, 'DeviceChain/AudioToAudioDeviceChain/Devices')).forEach((x, k) => { x.remove(); D.appendChild(x.tagName === 'AudioEffectGroupDevice' ? group(x, k) : wrap(x, k)); }); M.appendChild(wrap(m, 0)); const r = sub(b, 'BranchSelectorRange'); r.remove();
      P.append(el('Name', { Value: sub(b, 'Name/UserName').getAttribute('Value') }), el('IsSoloed', { Value: 'false' }), D, M, r, el('SessionViewBranchWidth', { Value: 55 }), el('DocumentColorIndex', { Value: 0 }), el('AutoColored', { Value: 'true' }), el('AutoColorScheme', { Value: 0 }), el('SourceContext', {}));
      if (ins) { const z = el('ZoneSettings', {}); for (const [t, a, c] of [['KeyRange', 0, 127], ['VelocityRange', 1, 127]]) { const r = el(t, {}); for (const [k, v] of [['Min', a], ['Max', c], ['CrossfadeMin', a], ['CrossfadeMax', c]]) r.appendChild(el(k, { Value: v })); z.appendChild(r); } P.appendChild(z); } return P; };
    const devs = make(), mc = (o && o.macros ? o.macros(devs) : []).slice(0, 8); const R = fxRack(name, [{ name: '', devs, vol: o && o.vol || 0 }], mc.map(m => [m[0], m[6] ? Math.sqrt(m[5] / m[4]) * 127 : (m[5] - m[3]) / (m[4] - m[3]) * 127])); if (o && o.note) set(R, 'Annotation', o.note);
    mc.forEach((m, i) => { const x = m[2] === 'DryWet' ? kids(m[1], 'DryWet')[0] : sub(m[1], m[2]), k = el('KeyMidi', {}); for (const [t, v] of [['PersistentKeyString', ''], ['IsNote', 'false'], ['Channel', 16], ['NoteOrController', i], ['LowerRangeNote', -1], ['UpperRangeNote', -1], ['ControllerMapMode', 0]]) k.appendChild(el(t, { Value: v })); x.insertBefore(k, sub(x, 'Manual')); set(x, 'MidiControllerRange/Min', m[3]); set(x, 'MidiControllerRange/Max', m[4]); });
    doc.documentElement.appendChild(group(R, null, devs[0] && devs[0].tagName === 'Drift')); const all = doc.getElementsByTagName('*'); for (let i = 0; i < all.length; i++) if (all[i].hasAttribute('Id') && (/Target$|^Pointee$/.test(all[i].tagName) || all[i].tagName.startsWith('ControllerTargets.'))) all[i].setAttribute('Id', 0);
    const xml = new XMLSerializer().serializeToString(doc); doc = null; return pipe(new TextEncoder().encode((/^<\?xml/.test(xml) ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n') + xml), new CompressionStream('gzip'));
  };
  /* el Drift de Live es el mismo que el del Move: los parámetros salen de dh-movesint.js, con los nombres cambiados por su número (listas leídas en Live 12.3.2) */
  const DEN = { Filter_Type: ['I', 'II'], Global_VoiceMode: ['Poly', 'Mono', 'Stereo', 'Unison'], Global_Envelope2Mode: ['Env', 'Cyc'], CyclingEnvelope_Mode: ['Freq', 'Time', 'Ratio', 'Sync'], Lfo_Mode: ['Freq', 'Time', 'Ratio', 'Sync'], Lfo_Shape: ['Sine'], Oscillator1_Type: ['Sine', 'Triangle', 'Shark Tooth', 'Saturated', 'Saw', 'Pulse', 'Rectangle'], Oscillator2_Type: ['Sine', 'Triangle', 'Saturated', 'Saw', 'Rectangle'] }, SRC = ['Env 1', 'Env 2 / Cyc', 'LFO', 'Key', 'Velocity', 'Modwheel', 'Pressure', 'Slide'];
  L.driftDevice = (p, fit, name) => { const d = named(frag('Drift'), name || 'Drift'), q = DH.moveSint.params(p, fit); for (const k in q) { let v = q[k]; const x = sub(d, k); if (!x) { if (k === 'Enabled') continue; throw new Error('Drift: falta ' + k); } if (k === 'Global_VoiceCount') v = 1; else if (typeof v === 'string') { const a = DEN[k] || (/Source/.test(k) ? SRC : /Target/.test(k) ? ['None'] : null), i = a ? a.indexOf(v) : -1; if (i < 0) throw new Error('Drift: ' + k + ' «' + v + '»'); v = i; }
    const m = kids(x, 'Manual')[0]; (m || x).setAttribute('Value', typeof v === 'number' ? fmt(v) : String(v)); } return d; };
  L.fxDevices = (fx, kind, bpm, sends) => {   // la cadena entera de un preset de DarkHead, con el eco y la reverb al final (en la app van por envíos)
    const rk = fx.rack && fx.rack.length ? L.rackDevices(fx.rack, kind, bpm) : { devs: [], miss: [] }, D = [], m = []; if (fx.rackPos === 'pre') D.push(...rk.devs); if (fx.lv) { const b = frag('DrumBuss'); for (const k in fx.lv) man(b, k, fx.lv[k]); D.push(named(b, 'Drum Buss')); } D.push(...fxChain(fx, kind)); if (fx.rackPos !== 'pre') D.push(...rk.devs);   // lv: Drum Buss, solo en Live
    for (const k of ['dly', 'rev']) if (fx[k] > 0.02) { const c = DH.MVFX.CONV[k](fx, sends || {}); D.push(...L.rackDevices([DH.MVFX.item(c[0], c[1], c[2])], kind, bpm).devs); } return { devs: D, miss: rk.miss };
  };

  /* spec: {name, bpm, scenes: [{name, beats, start, len}], sends, ceil, tracks: [{name, color, type: 'midi'|'audio', device, fx, kind, vol, pan, mute,
   *   clips: {índice de escena: {name, notes, loop} | {name, sample, beats}}, whole: {sample, beats}, mode}], files: [{name, data}], readme} */
  L.build = async function (sp) {
    await frags(); doc = parse(F.base); const ls = doc.getElementsByTagName('LiveSet')[0], tr = sub(ls, 'Tracks'), firstR = kids(tr, 'ReturnTrack')[0], nsc = Math.max(2, sp.scenes.length); let tid = 30; const di = sp.tracks.findIndex(T => T.drum && !T.off), duckSrc = di < 0 ? null : 30 + di;
    for (const T of sp.tracks) {
      const t = frag(T.type === 'midi' ? 'midiTrack' : 'audioTrack'); t.setAttribute('Id', tid++); set(t, 'Name/EffectiveName', T.name); set(t, 'Name/UserName', T.name); set(t, 'Color', T.color); if (T.note) set(t, 'Name/Annotation', T.note); if (T.input) set(t, 'DeviceChain/MainSequencer/MonitoringEnum', 1);
      const mx = 'DeviceChain/Mixer/', fx = DH.MVFX ? DH.MVFX.eff(T.fx || {}, T.kind === 'drums' || T.kind === 'pads') : T.fx || {}, mvL = DH.MVFX ? DH.MVFX.live(fx) : []; man(t, mx + 'Volume', clamp(lin((T.vol || 0) + (T.device ? L.CAL[T.device.type === 'sampler' ? T.kind : T.device.type] || 0 : 0)), 0.0003162277571, 1.99)); man(t, mx + 'Pan', clamp(T.pan || 0, -1, 1)); man(t, mx + 'Speaker', T.mute ? 'false' : 'true');
      const sh = kids(sub(t, mx + 'Sends')); [fx.rev || 0, fx.dly || 0].forEach((v, i) => { if (sh[i]) man(sh[i], 'Send', clamp(v, 0.0003162277571, 1)); });
      const dv = sub(t, 'DeviceChain/DeviceChain/Devices'), list = []; const D = T.device; if (D) list.push(D.type === 'bd' ? bedroom(D.kit) : D.type === 'rack' ? rack(D.pads) : sampler(D.zones, D)); if (T.dual) list.push(L.dualDevices(T.dual)); const rk = fx.rack && fx.rack.length ? L.rackDevices(fx.rack, T.kind, sp.bpm) : null; if (rk && fx.rackPos === 'pre') list.push(...rk.devs); list.push(...fxChain(fx, T.kind)); if (rk && fx.rackPos !== 'pre') list.push(...rk.devs); if (mvL.length) list.push(...L.rackDevices(mvL, T.kind, sp.bpm).devs); const lv = !mvL.length && !(T.fx || {}).mv && DH.racks && ((DH.racks.DIF || {})[T.kind] || {})[(T.fx || {}).preset]; if (lv) { const u = named(frag('StereoGain'), 'Nivel de DarkHead'); man(u, 'Gain', clamp(lin(lv), 0.001, 4)); list.push(u); } if (fx.duck > 0 && T.type && duckSrc != null) list.push(ducker(fx, duckSrc)); list.forEach((x, i) => { x.setAttribute('Id', i); dv.appendChild(x); });
      const seq = sub(t, 'DeviceChain/MainSequencer'), sl = sub(seq, 'ClipSlotList'), ev = sub(seq, (T.type === 'midi' ? 'ClipTimeable' : 'Sample') + '/ArrangerAutomation/Events'); let aid = 0;
      for (let i = 0; i < nsc; i++) { const s = frag('slot'); s.setAttribute('Id', i); const c = T.clips && T.clips[i], sc = sp.scenes[i]; sl.appendChild(s); if (!c) continue;
        const mk = (at, len) => c.notes ? midiClip(c.name, T.color, c.notes, c.loop, at, len) : audioClip(c.name, T.color, c.sample, c.beats, at, len, T.mode);
        sub(s, 'ClipSlot/Value').appendChild(mk(0)); const L0 = c.notes ? c.loop : c.beats;
        for (const [o, l] of c.spans || [[0, sc.len]]) { const a = mk(sc.start + o, l); if (o % L0) set(a, 'Loop/StartRelative', o % L0); a.setAttribute('Id', aid++); ev.appendChild(a); } }
      if (T.whole) { const a = audioClip(T.name, T.color, T.whole.sample, T.whole.beats, 0, T.whole.beats, T.mode); set(a, 'Loop/LoopOn', 'false'); a.setAttribute('Id', aid++); ev.appendChild(a); }
      const fr = sub(t, 'DeviceChain/FreezeSequencer/ClipSlotList'); if (fr) for (let i = 0; i < nsc; i++) { const s = frag('slot'); s.setAttribute('Id', i); fr.appendChild(s); }
      tr.insertBefore(t, firstR);
    }
    returns(ls, sp.sends, sp.bpm);
    const sc = sub(ls, 'Scenes'); for (let i = 0; i < nsc; i++) { const s = frag('scene'), x = sp.scenes[i]; s.setAttribute('Id', i); set(s, 'Name', x ? x.name : ''); set(s, 'Tempo', x && x.bpm || sp.bpm); if (sp.tempo && sp.tempo.length > 1 && x) set(s, 'IsTempoEnabled', 'true'); sc.appendChild(s); }
    const lo = sub(ls, 'Locators/Locators'); sp.scenes.forEach((x, i) => { const l = frag('locator'); l.setAttribute('Id', i); set(l, 'Time', x.start); set(l, 'Name', x.name); lo.appendChild(l); });
    const main = sub(ls, 'MainTrack'), mix = 'DeviceChain/Mixer/'; man(main, mix + 'Tempo', sp.bpm); const tp = sub(main, mix + 'Tempo/AutomationTarget').getAttribute('Id');
    kids(sub(main, 'AutomationEnvelopes/Envelopes')).forEach(e => { if (sub(e, 'EnvelopeTarget/PointeeId').getAttribute('Value') === tp) { const E = sub(e, 'Automation/Events'); kids(E).forEach(v => v.setAttribute('Value', fmt(sp.bpm))); if (sp.tempo) { let id = 1000, v0 = sp.bpm; for (const g of sp.tempo.slice(1)) { E.append(el('FloatEvent', { Id: id++, Time: fmt(g.b), Value: fmt(v0) }), el('FloatEvent', { Id: id++, Time: fmt(g.b), Value: fmt(g.bpm) })); v0 = g.bpm; } } } });
    const lim = frag('Limiter'), mdv = sub(main, 'DeviceChain/DeviceChain/Devices'), mL = sp.mvs && DH.MVFX ? L.rackDevices(DH.MVFX.live(sp), 'master', sp.bpm).devs : []; mL.forEach((x, i) => { x.setAttribute('Id', i); mdv.appendChild(x); }); lim.setAttribute('Id', mL.length); man(lim, 'Ceiling', clamp(sp.ceil == null ? -1 : sp.ceil, -24, 0)); mdv.appendChild(lim);
    // punteros únicos en todo el set; los que ya estaban en la base conservan el suyo (los envolventes del máster los citan)
    const seen = new Set(); let next = 1; const all = doc.getElementsByTagName('*'), ptr = e => e.hasAttribute('Id') && (/Target$|^Pointee$/.test(e.tagName) || e.tagName.startsWith('ControllerTargets.')), P = [];
    for (let i = 0; i < all.length; i++) if (ptr(all[i])) P.push(all[i]);
    const baseP = new Set(); [...kids(tr, 'ReturnTrack'), main, sub(ls, 'PreHearTrack')].forEach(b => { if (!b) return; for (const e of b.getElementsByTagName('*')) if (ptr(e)) baseP.add(e); });
    for (const e of P) { const id = +e.getAttribute('Id'); if (baseP.has(e) && !seen.has(id)) seen.add(id); else e.removeAttribute('Id'); next = Math.max(next, id + 1); }
    for (const e of P) if (!e.hasAttribute('Id')) e.setAttribute('Id', next++);
    // la escala del set y la de cada clip MIDI: al elegir un clip, Live enseña la suya
    if (sp.scale) [...kids(ls, 'ScaleInformation'), ...[...doc.getElementsByTagName('MidiClip')].flatMap(c => kids(c, 'ScaleInformation'))].forEach(e => { sub(e, 'Root').setAttribute('Value', sp.scale[0]); sub(e, 'Name').setAttribute('Value', sp.scale[1]); });
    set(ls, 'NextPointeeId', next + 10);
    const xml = new XMLSerializer().serializeToString(doc), als = await pipe(new TextEncoder().encode((/^<\?xml/.test(xml) ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n') + xml), new CompressionStream('gzip'));
    const root = sp.name + ' Project/', files = [{ name: root + sp.name + '.als', data: als }, ...sp.files.map(f => ({ name: root + 'Samples/Imported/' + f.name, data: f.data })), { name: root + 'Ableton Project Info/LEEME.txt', data: new TextEncoder().encode('Live usa esta carpeta para reconocer el proyecto: no la borres.\r\n') }, { name: root + 'LEEME.txt', data: new TextEncoder().encode(sp.readme || '') }];
    doc = null; return { blob: DH.zip.make(files), als, files };
  };
})(typeof window !== 'undefined' ? window : globalThis);
