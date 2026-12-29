/* DarkHead — núcleo de sonido (Sampled Head).
 * DH.zip     lector de zip (STORED y DEFLATE) sobre un Blob, sin cargarlo entero
 * DH.midi    leer y escribir MIDI
 * DH.wav     escribir WAV
 * DH.Drums   batería: Bedroom Drummer incluida (Ogg Opus en sonidos/bd/), zips FLAC opcionales o sintética, mapa de notas de Bedroom Drummer
 * DH.Synth   sinte polifónico (cuerdas, pads, leads, secuencias, campanas FM, órgano, piano)
 * DH.fx      chorus/flanger, drive, delay al tempo, reverb
 */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {};

  /* ======================= utilidades ======================= */
  DH.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  DH.NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  DH.NOTA = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  DH.noteName = m => DH.NOTA[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  DH.mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ======================= ZIP ======================= */
  DH.zip = {
    // lee el directorio central: [{name, method, csize, size, lho}] sin leer el resto del archivo
    async list(blob) {
      const tailN = Math.min(blob.size, 65557 + 22);
      const tail = new DataView(await blob.slice(blob.size - tailN).arrayBuffer());
      let eocd = -1;
      for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      if (eocd < 0) throw new Error('No es un zip válido');
      let cdSize = tail.getUint32(eocd + 12, true), cdOff = tail.getUint32(eocd + 16, true), n = tail.getUint16(eocd + 10, true);
      if (cdOff === 0xffffffff || n === 0xffff) {   // ZIP64
        const loc = eocd - 20;
        if (loc >= 0 && tail.getUint32(loc, true) === 0x07064b50) {
          const z64 = Number(tail.getBigUint64(loc + 8, true));
          const r = new DataView(await blob.slice(z64, z64 + 56).arrayBuffer());
          n = Number(r.getBigUint64(32, true)); cdSize = Number(r.getBigUint64(40, true)); cdOff = Number(r.getBigUint64(48, true));
        }
      }
      const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()), dec = new TextDecoder();
      const out = []; let p = 0;
      for (let k = 0; k < n && p + 46 <= cd.byteLength; k++) {
        if (cd.getUint32(p, true) !== 0x02014b50) break;
        const method = cd.getUint16(p + 10, true); let csize = cd.getUint32(p + 20, true), size = cd.getUint32(p + 24, true);
        const nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true); let lho = cd.getUint32(p + 42, true);
        const name = dec.decode(new Uint8Array(cd.buffer, p + 46, nl));
        if (csize === 0xffffffff || size === 0xffffffff || lho === 0xffffffff) {   // extra ZIP64
          let q = p + 46 + nl; const qe = q + xl;
          while (q + 4 <= qe) {
            const id = cd.getUint16(q, true), sz = cd.getUint16(q + 2, true); let r = q + 4;
            if (id === 1) { if (size === 0xffffffff) { size = Number(cd.getBigUint64(r, true)); r += 8; } if (csize === 0xffffffff) { csize = Number(cd.getBigUint64(r, true)); r += 8; } if (lho === 0xffffffff) { lho = Number(cd.getBigUint64(r, true)); } }
            q += 4 + sz;
          }
        }
        out.push({ name, method, csize, size, lho });
        p += 46 + nl + xl + cl;
      }
      return out;
    },
    async read(blob, e) {   // → Uint8Array con el contenido
      const h = new DataView(await blob.slice(e.lho, e.lho + 30).arrayBuffer());
      const start = e.lho + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const raw = blob.slice(start, start + e.csize);
      if (e.method === 0) return new Uint8Array(await raw.arrayBuffer());
      if (e.method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no sabe descomprimir zip (DecompressionStream)');
        const s = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(s).arrayBuffer());
      }
      throw new Error('Compresión de zip no admitida: ' + e.method);
    },
    // escribir zip STORED (para exportar pistas)
    make(files) {   // [{name, data:Uint8Array}] → Blob
      const enc = new TextEncoder(), parts = [], cds = []; let off = 0;
      const crcT = DH.zip._crcT || (DH.zip._crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })());
      const crc = d => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = crcT[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
      const now = new Date(), dt = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, dd = Math.max(0, now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
      for (const f of files) {
        const nm = enc.encode(f.name), c = crc(f.data), lh = new DataView(new ArrayBuffer(30)), fl = nm.length === f.name.length ? 0 : 0x0800;
        lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, fl, true); lh.setUint16(10, dt, true); lh.setUint16(12, dd, true); lh.setUint32(14, c, true); lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true); lh.setUint16(26, nm.length, true);
        parts.push(lh.buffer, nm, f.data);
        const ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, fl, true); ch.setUint16(12, dt, true); ch.setUint16(14, dd, true); ch.setUint32(16, c, true); ch.setUint32(20, f.data.length, true); ch.setUint32(24, f.data.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
        cds.push(ch.buffer, nm); off += 30 + nm.length + f.data.length;
      }
      const cdSize = cds.reduce((s, b) => s + (b.byteLength || b.length), 0), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
      return new Blob(parts.concat(cds, [e.buffer]), { type: 'application/zip' });
    }
  };
  DH.csv = function (text) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    const h = rows.shift() || [];
    return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
  };

  /* ======================= MIDI ======================= */
  DH.midi = {
    parse(u8) {   // → {ppq, tempo(bpm|null), ts:[n,d], notes:[{t,d,p,v,ch}] en negras}
      const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let p = 0;
      const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + i]); return s; };
      if (str(4) !== 'MThd') throw new Error('No es MIDI');
      const hl = dv.getUint32(4), ntr = dv.getUint16(10), div = dv.getUint16(12); p = 8 + hl;
      const ppq = div & 0x8000 ? 480 : div; const notes = []; let tempo = null, ts = [4, 4];
      for (let tr = 0; tr < ntr && p < u8.length; tr++) {
        if (str(4) !== 'MTrk') break;
        const len = dv.getUint32(p + 4); let q = p + 8; const end = q + len; let t = 0, run = 0; const open = {};
        const vlq = () => { let v = 0, b; do { b = u8[q++]; v = (v << 7) | (b & 127); } while (b & 128 && q < end); return v; };
        while (q < end) {
          t += vlq(); let st = u8[q];
          if (st & 128) q++; else st = run;
          const ty = st & 0xf0, ch = st & 15;
          if (st === 0xff) { const mt = u8[q++], ml = vlq(); if (mt === 0x51 && tempo == null) tempo = 60e6 / ((u8[q] << 16) | (u8[q + 1] << 8) | u8[q + 2]); if (mt === 0x58) ts = [u8[q], 1 << u8[q + 1]]; q += ml; continue; }
          if (st === 0xf0 || st === 0xf7) { q += vlq(); continue; }
          run = st;
          if (ty === 0x90 || ty === 0x80) {
            const n = u8[q++], v = u8[q++], key = ch * 128 + n;
            if (ty === 0x90 && v > 0) { if (open[key]) { const o = open[key]; o.d = Math.max(1, t - o.t); } open[key] = { t, p: n, v, ch }; notes.push(open[key]); }
            else if (open[key]) { open[key].d = Math.max(1, t - open[key].t); delete open[key]; }
          } else if (ty === 0xc0 || ty === 0xd0) q += 1; else q += 2;
        }
        p = end;
      }
      return { ppq, tempo, ts, notes: notes.map(n => ({ t: n.t / ppq, d: (n.d || ppq / 4) / ppq, p: n.p, v: n.v / 127, ch: n.ch })).sort((a, b) => a.t - b.t) };
    },
    // tracks: [{name, ch, notes:[{t,d,p,v}] en negras}] → Uint8Array (tipo 1, 480 PPQ)
    write(tracks, bpm, ts, tempos) {   // tempos: [{b, bpm}] si el tempo cambia
      const PPQ = 480, out = [];
      const u32 = v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = v => [v >> 8 & 255, v & 255];
      const vlq = v => { const b = [v & 127]; while ((v >>= 7)) b.unshift(128 | (v & 127)); return b; };
      const chunk = (id, data) => { out.push(...[...id].map(c => c.charCodeAt(0)), ...u32(data.length), ...data); };
      chunk('MThd', [...u16(1), ...u16(tracks.length + 1), ...u16(PPQ)]);
      const us = Math.round(60e6 / bpm), ts0 = ts || [4, 4];
      const tv = []; let tl = 0; for (const g of (tempos || []).slice(1)) { const k = Math.round(g.b * PPQ), u = Math.round(60e6 / g.bpm); tv.push(...vlq(k - tl), 0xff, 0x51, 3, u >> 16 & 255, u >> 8 & 255, u & 255); tl = k; }
      chunk('MTrk', [0, 0xff, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 0xff, 0x58, 4, ts0[0], Math.log2(ts0[1]), 24, 8, ...tv, 0, 0xff, 0x2f, 0]);
      for (const tr of tracks) {
        const ev = []; const name = new TextEncoder().encode(tr.name || '');
        for (const n of tr.notes) {
          const a = Math.max(0, Math.round(n.t * PPQ)), b = Math.max(a + 1, Math.round((n.t + n.d) * PPQ)), v = Math.max(1, Math.min(127, Math.round(n.v * 127)));
          ev.push([a, 1, 0x90 | tr.ch, n.p, v], [b, 0, 0x80 | tr.ch, n.p, 0]);
        }
        ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
        const d = [0, 0xff, 0x03, ...vlq(name.length), ...name]; let last = 0;
        for (const e of ev) { d.push(...vlq(e[0] - last), e[2], e[3], e[4]); last = e[0]; }
        d.push(0, 0xff, 0x2f, 0); chunk('MTrk', d);
      }
      return new Uint8Array(out);
    }
  };

  /* ======================= WAV ======================= */
  DH.wav = function (chs, sr) {   // [Float32Array…] → Blob WAV 24 bits
    const n = chs[0].length, C = chs.length, buf = new ArrayBuffer(44 + n * C * 3), dv = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * C * 3, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, C, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * C * 3, true); dv.setUint16(32, C * 3, true); dv.setUint16(34, 24, true); w(36, 'data'); dv.setUint32(40, n * C * 3, true);
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) { let v = Math.max(-1, Math.min(1, chs[c][i])) * 8388607 | 0; dv.setUint8(o, v & 255); dv.setUint8(o + 1, v >> 8 & 255); dv.setUint8(o + 2, v >> 16 & 255); o += 3; }
    return new Blob([buf], { type: 'audio/wav' });
  };

  /* ======================= Batería ======================= */
  // Las 12 piezas de Bedroom Drummer (mismo orden que su ventana) y el mapa de notas del plugin (no es General MIDI).
  DH.PIECES = [
    { id: 'kick', name: 'Bombo', notes: [36] },
    { id: 'snare', name: 'Caja', notes: [35, 38] },
    { id: 'tom', name: 'Tom', notes: [45] },
    { id: 'floor', name: 'Floor', notes: [51] },
    { id: 'rim', name: 'Rim', notes: [42] },
    { id: 'stick', name: 'Baqueta', notes: [97] },
    { id: 'crashl', name: 'Crash L', notes: [73, 74, 75] },
    { id: 'crashr', name: 'Crash R', notes: [78, 79, 80] },
    { id: 'hatc', name: 'Hat cerrado', notes: [55, 57, 58, 59, 60] },
    { id: 'hato', name: 'Hat abierto', notes: [65, 66, 68, 70] },
    { id: 'ride', name: 'Ride', notes: [83, 84, 85, 86, 87] },
    { id: 'tamb', name: 'Pandereta', notes: [91, 92, 93] }
  ];
  // Notas que usan los MIDIs de Bedroom Drummer sin muestra directa (por confirmar de oído): 81 marca corcheas, 82 negras.
  DH.ALIAS = { 81: 83, 82: 86 };
  DH.NOTE_NAMES = { 35: 'Caja buzz', 36: 'Bombo', 38: 'Caja', 42: 'Rim', 45: 'Tom', 51: 'Floor', 55: 'Hat pedal', 57: 'Hat cerrado', 58: 'Hat cerrado borde', 59: 'Hat semicerrado', 60: 'Hat semicerrado borde', 65: 'Hat semiabierto', 66: 'Hat semiabierto borde', 68: 'Hat abierto', 70: 'Hat abierto borde', 73: 'Crash L', 74: 'Crash L borde', 75: 'Crash L choke', 78: 'Crash R', 79: 'Crash R borde', 80: 'Crash R choke', 83: 'Ride', 84: 'Ride zona 2', 85: 'Ride crash', 86: 'Campana', 87: 'Ride choke', 91: 'Pandereta', 92: 'Pandereta mano', 93: 'Pandereta reversa', 97: 'Baqueta', 81: 'Ride (81)', 82: 'Campana (82)' };
  // Filas del editor de batería (de abajo arriba se leen al revés en pantalla)
  DH.DRUM_ROWS = [36, 38, 35, 42, 45, 51, 57, 59, 55, 65, 68, 73, 78, 83, 86, 91, 97];
  // Pads de batería (pad 1 abajo a la izquierda)
  DH.DRUM_PADS = [36, 38, 42, 35, 45, 51, 55, 97, 57, 59, 65, 68, 73, 78, 83, 86];
  DH.pieceOfNote = function (n) { n = DH.ALIAS[n] || n; return DH.PIECES.findIndex(p => p.notes.includes(n)); };
  // Kits de Bedroom Drummer por pieza (como los 8 desplegables del plugin)
  DH.BD_KITS = {
    kick: ['Bedroom', 'Edgy', 'Garage', 'Midnight', 'Snappy', 'Sticky'],
    snare: ['Bedroom', 'Edgy', 'FAT', 'Garage', 'Midnight', 'Snappy', 'Sticky', 'Surf'],
    rim: ['Bedroom', 'Edgy', 'FAT', 'Garage', 'Midnight', 'Snappy', 'Sticky', 'Surf'],
    tom: ['Bedroom', 'Edgy', 'Garage', 'Sticky'], floor: ['Bedroom', 'Edgy', 'Garage', 'Sticky'],
    hatc: ['Bedroom', 'Garage'], hato: ['Bedroom', 'Garage'], crashl: ['Bedroom', 'Garage'], crashr: ['Bedroom', 'Garage'], ride: ['Bedroom', 'Garage'],
    tamb: ['Bedroom'], stick: ['Bedroom']
  };
  // Kits completos con los sonidos sueltos de Bedroom Drummer (familias con el nombre que les da el plugin)
  DH.KITSETS = {
    'Bedroom (real)': {}, 'Garage (real)': { kick: 'Garage', snare: 'Garage', rim: 'Garage', tom: 'Garage', floor: 'Garage', hatc: 'Garage', hato: 'Garage', crashl: 'Garage', crashr: 'Garage', ride: 'Garage' },
    'Seco y corto (real)': { kick: 'Snappy', snare: 'Snappy', rim: 'Snappy', tom: 'Edgy', floor: 'Edgy' }, 'Oscuro (real)': { kick: 'Midnight', snare: 'Midnight', rim: 'Midnight', tom: 'Sticky', floor: 'Sticky' },
    'Con filo (real)': { kick: 'Edgy', snare: 'Edgy', rim: 'Edgy', tom: 'Edgy', floor: 'Edgy' }, 'Pegajoso (real)': { kick: 'Sticky', snare: 'Sticky', rim: 'Sticky', tom: 'Sticky', floor: 'Sticky' },
    'Gordo (real)': { kick: 'Garage', snare: 'FAT', rim: 'FAT', tom: 'Garage', floor: 'Garage' }, 'Surf (real)': { kick: 'Snappy', snare: 'Surf', rim: 'Surf' },
    'Máquina 80s': { kick: '1:80s Kick', snare: '1:IOF 80s Snare', tom: '1:80s Tom', floor: '1:Boomy Tom', hatc: '1:Classic Hat', hato: '1:Burn Open Hat', rim: '1:Classic Cowbell', tamb: '1:Classic Tambourine Perc' },
    'Máquina Iron': { kick: '1:Iron Kick', snare: '1:Iron Snare', hatc: '1:Iron Closed Hat', hato: '1:Iron Open Hat', tom: '1:Hard Tom', floor: '1:Skyscraper Tom', rim: '1:Vandal Perc' },
    'Máquina Sabotage': { kick: '1:Sabotage Kick', snare: '1:Sabotage Snare', hatc: '1:Sabotage Closed Hat', hato: '1:Sabotage Open Hat', rim: '1:Sabotage Clap', tom: '1:Ghosts Tom', floor: '1:Ignorant Tom' },
    'Máquina Digi': { kick: '1:Digi Kick', snare: '1:Game Snare', hatc: '1:Simple Hat', hato: '1:Coma Open Hat', rim: '1:Senses Perc', tom: '1:Classic Weird Tom', floor: '1:Whale Tom' },
    'Máquina Trippy': { kick: '1:Trippy Kick', snare: '1:Trippy Snare', hatc: '1:Trippy Closed Hat', hato: '1:Okay Bro Open Hat', rim: '1:Trippy Clap', tom: '1:Trippy Tom 1', floor: '1:Trippy Tom 2', tamb: '1:Trippy Shaker' }
  };
  // cajas de ritmos por síntesis (medidas de 808 y 909: guía de GEN-1, de Bruno; las otras tres, propias)
  const all = id => { const o = {}; for (const p of DH.PIECES) o[p.id] = '2:' + id; return o; };
  Object.assign(DH.KITSETS, { 'Sinte 808': all('808'), 'Sinte 909': all('909'), 'Sinte 606': all('606'), 'Sinte CR-78': all('78'), 'Sinte DR-55': all('55') });
  DH.MACHINES = { 808: 'Sinte 808', 909: 'Sinte 909', 606: 'Sinte 606', 78: 'Sinte CR-78', 55: 'Sinte DR-55', 90: 'Sinte 1990 (caja con ruido y puerta)', 91: 'Sinte Escobillas' };
  // 26.12.102: caja con ruido blanco que se corta de golpe (como una puerta que abre la propia caja) y escobillas; el resto del kit sigue siendo el de siempre
  Object.assign(DH.KITSETS, { 'Sinte 1990': all('90'), 'Máquina Iron, caja con ruido': Object.assign({}, DH.KITSETS['Máquina Iron'], { snare: '2:90' }), 'Seco con escobillas': Object.assign({}, DH.KITSETS['Seco y corto (real)'], { snare: '2:91' }) });
  DH.ONESHOT_OF = { kick: / Kick/, snare: / Snare/, tom: / Tom/, floor: / Tom/, hatc: /Hat/, hato: /Open Hat/, rim: /Perc|Clap|Cowbell|Rim/, crashl: /Cymbal/, crashr: /Cymbal/, ride: /Ride|Cymbal/, tamb: /Tamb|Shaker/, stick: null };
  DH.BD_MAPNAME = { kick: 'Kick', snare: 'Snare', rim: 'Rim', tom: 'Tom', floor: 'Floor', hatc: 'Hat Closed', hato: 'Hat', crashl: 'Crash L', crashr: 'Crash R', ride: 'Ride', tamb: 'Tambourine', stick: 'Drumstick' };

  // ---- batería sintética incluida (se genera al arrancar; suena sin paquetes)
  function synthHit(sr, note) {
    const n = DH.ALIAS[note] || note; const R = DH.rng(note * 7919 + 13);
    const len = s => new Float32Array(Math.ceil(s * sr));
    const noise = () => R() * 2 - 1;
    const metal = (x, dec, hp, amp) => {   // 6 cuadradas inarmónicas (como una 808) → paso alto
      const fr = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * 1.7); let y1 = 0, x1 = 0; const a = Math.exp(-2 * Math.PI * hp / sr);
      for (let i = 0; i < x.length; i++) { const t = i / sr; let s = 0; for (const f of fr) s += (Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1); s = s / 6 * 0.6 + noise() * 0.4; const y = a * (y1 + s - x1); x1 = s; y1 = y; x[i] += y * amp * Math.exp(-t / dec); }
    };
    const tone = (x, f0, f1, pdec, dec, amp) => { let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / pdec); ph += 2 * Math.PI * f / sr; x[i] += Math.sin(ph) * amp * Math.exp(-t / dec); } };
    const nz = (x, dec, lp, hp, amp, d0) => { let l = 0, h = 0, px = 0; const al = 1 - Math.exp(-2 * Math.PI * lp / sr), ah = Math.exp(-2 * Math.PI * hp / sr); for (let i = 0; i < x.length; i++) { const t = i / sr - (d0 || 0); if (t < 0) continue; l += al * (noise() - l); const y = ah * (h + l - px); px = l; h = y; x[i] += y * amp * Math.exp(-t / dec); } };
    let x;
    switch (n) {
      case 36: x = len(0.6); tone(x, 160, 48, 0.035, 0.32, 1); nz(x, 0.006, 6000, 800, 0.35); break;
      case 38: x = len(0.45); tone(x, 240, 185, 0.02, 0.09, 0.6); nz(x, 0.16, 9000, 1200, 0.9); break;
      case 35: x = len(0.9); nz(x, 0.45, 7000, 900, 0.6); tone(x, 200, 185, 0.02, 0.2, 0.25); break;
      case 42: x = len(0.12); tone(x, 1700, 1500, 0.004, 0.012, 0.8); nz(x, 0.008, 9000, 2500, 0.5); break;
      case 45: x = len(0.7); tone(x, 190, 120, 0.05, 0.3, 0.9); nz(x, 0.01, 5000, 400, 0.2); break;
      case 51: x = len(0.9); tone(x, 130, 82, 0.06, 0.42, 0.95); nz(x, 0.01, 4000, 300, 0.2); break;
      case 55: x = len(0.12); metal(x, 0.025, 6500, 0.6); break;
      case 57: case 58: x = len(0.15); metal(x, n === 58 ? 0.05 : 0.04, 7000, 0.9); break;
      case 59: case 60: x = len(0.3); metal(x, 0.1, 6500, 0.85); break;
      case 65: case 66: x = len(0.6); metal(x, 0.25, 6000, 0.8); break;
      case 68: case 70: x = len(1.0); metal(x, 0.45, 5500, 0.85); break;
      case 73: case 74: case 78: case 79: case 85: x = len(2.6); metal(x, 0.9, 3500, 0.55); nz(x, 1.1, 12000, 3000, 0.5); break;
      case 75: case 80: case 87: x = len(0.25); metal(x, 0.06, 3500, 0.55); nz(x, 0.06, 12000, 3000, 0.4); break;
      case 83: case 84: x = len(1.8); metal(x, 0.8, 5000, 0.35); tone(x, 2600, 2600, 1, 0.6, 0.08); nz(x, 0.5, 14000, 6000, 0.15); break;
      case 86: x = len(1.6); tone(x, 2300, 2300, 1, 0.7, 0.4); tone(x, 3450, 3450, 1, 0.4, 0.2); metal(x, 0.3, 5000, 0.2); break;
      case 91: case 92: case 93: x = len(0.35); nz(x, 0.06, 14000, 6000, 0.9); nz(x, 0.05, 14000, 6000, 0.6, 0.03); break;
      case 97: x = len(0.08); tone(x, 2500, 2200, 0.003, 0.01, 0.6); nz(x, 0.006, 9000, 3000, 0.5); break;
      default: return null;
    }
    let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); const g = pk > 0 ? 0.8 / pk : 1; for (let i = 0; i < x.length; i++) x[i] *= g;
    const f = Math.min(x.length, Math.round(0.004 * sr)); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f;
    return x;
  }

  /* ---- cajas de ritmos por síntesis: k = bombo [Hz, veces más agudo al empezar, caída s, saturación, clic], s = caja [cuerpo, mezcla de ruido, ruido s, cuerpo s, corte Hz], h = charles [cerrado s, abierto s, banda Hz, ruido], t = [tom Hz, goliat Hz, s], c = platos s, clap = [ráfagas, separación s, cola s], bell = cencerro s ---- */
  const MACH = {
    808: { k: [48, 2.6, 0.62, 0.25, 0.10], s: [185, 330, 0.55, 0.115, 0.075, 1800], h: [0.045, 0.40, 8000, 0.25], t: [118, 78, 0.42], c: 1.5, clap: [4, 0.0105, 0.16], bell: 0.24, body: 'clap' },
    909: { k: [52, 4.8, 0.30, 0.55, 0.45], s: [185, 330, 0.62, 0.15, 0.085, 1500], h: [0.05, 0.34, 9200, 0.55], t: [128, 84, 0.30], c: 1.7, clap: [4, 0.010, 0.13], bell: 0.2 },
    606: { k: [58, 2.6, 0.17, 0.15, 0.28], s: [200, 350, 0.62, 0.085, 0.05, 2400], h: [0.035, 0.24, 9800, 0.2], t: [150, 104, 0.17], c: 1.0, clap: [3, 0.011, 0.1], bell: 0.12 },
    78: { k: [62, 1.7, 0.16, 0.05, 0.12], s: [240, 420, 0.72, 0.09, 0.03, 3200], h: [0.028, 0.16, 10500, 0.75], t: [205, 138, 0.13], c: 0.8, clap: [2, 0.012, 0.07], bell: 0.3 },
    90: { k: [57, 2.8, 0.2, 0.35, 0.4], s: [188, 335, 0.5, 0.06, 0.07, 1700], ng: [0.16, 1.1], h: [0.042, 0.3, 9000, 0.45], t: [140, 92, 0.24], c: 1.4, clap: [4, 0.010, 0.12], bell: 0.18 },
    91: { k: [60, 1.8, 0.2, 0.05, 0.1], s: [205, 0, 0.8, 0.09, 0.03, 900], br: 1, h: [0.03, 0.2, 9500, 0.7], t: [150, 100, 0.22], c: 1.2, clap: [2, 0.012, 0.08], bell: 0.25 },
    55: { k: [66, 2.1, 0.11, 0.1, 0.2], s: [220, 0, 0.85, 0.07, 0.025, 2800], h: [0.022, 0.12, 9000, 0.85], t: [190, 126, 0.11], c: 0.6, clap: [3, 0.011, 0.08], bell: 0.1 }
  };
  function machHit(sr, id, note, soft) {
    const M = MACH[id] || MACH[808], n = DH.ALIAS[note] || note, R = DH.rng(note * 7919 + 13 + (soft ? 5 : 0)), noise = () => R() * 2 - 1, pi = DH.PIECES.findIndex(p => p.notes.includes(n)); if (pi < 0) return null; const pid = DH.PIECES[pi].id, W = 2 * Math.PI;
    const len = s => new Float32Array(Math.ceil(s * sr)), sine = (x, f, up, tau, dec, amp, sat) => { let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; ph += W * f * (1 + (up - 1) * Math.exp(-t / tau)) / sr; let v = Math.sin(ph); if (sat) v = Math.tanh(v * (1 + 3 * sat)) / Math.tanh(1 + 3 * sat); x[i] += v * amp * Math.exp(-t / dec) * Math.min(1, i / (0.0006 * sr)); } };
    const hpf = (x, f) => { const a = Math.exp(-W * f / sr); let y = 0, q = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; y = a * (y + v - q); q = v; x[i] = y; } return x; }, lpf = (x, f) => { const a = 1 - Math.exp(-W * Math.min(f, sr * 0.45) / sr); let y = 0; for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y); return x; };
    const bpf = (x, f, q) => { const w = W * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / 2 / q, c = Math.cos(w), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = (al * v - al * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; };
    const add = (x, y, g) => { for (let i = 0; i < Math.min(x.length, y.length); i++) x[i] += y[i] * g; }, white = L => { const y = len(L); for (let i = 0; i < y.length; i++) y[i] = noise(); return y; };
    const env = (y, dec, hold) => { const h = (hold || 0) * sr; for (let i = 0; i < y.length; i++) y[i] *= i < h ? 1 : Math.exp(-(i - h) / sr / dec); return y; };   // se mantiene un poco antes de caer: así el charles no suena a madera
    const metal = (dec, band, nz, hold) => { const y = len(Math.min(3, dec * 6 + 0.05)), F = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * (id === '909' || id === 909 ? 1.42 : 1.13)), ph = F.map(() => R()); for (let i = 0; i < y.length; i++) { let v = 0; for (let k = 0; k < 6; k++) { ph[k] += F[k] / sr; v += ph[k] % 1 < 0.5 ? 1 : -1; } y[i] = v / 6 * (1 - nz) + noise() * nz; } hpf(hpf(bpf(y, band, 0.7), 6000), 6000); return env(y, dec, hold); };
    const S = soft ? 0.75 : 1; let x;
    if (pid === 'kick') { const [f, up, d, sat, cl] = M.k; x = len(d * 5); sine(x, f, up, id == 909 ? 0.018 : 0.012, d, 1, sat * S); add(x, env(hpf(white(0.03), 2500), 0.007), cl * S); }
    else if (pid === 'snare' && M.br) {   // escobilla: un roce que entra poco a poco y un toque de parche; la nota 35, el arrastre largo
      const drag = n === 35, d = drag ? 0.2 : 0.075, at = drag ? 0.07 : 0.007; x = len(at + d * 6); const z = lpf(hpf(white(at + d * 6), 700), soft ? 5000 : 7500), q = bpf(white(at + d * 6), 2600, 0.6); for (let i = 0; i < x.length; i++) { const t = i / sr, e = t < at ? t / at : Math.exp(-(t - at) / d); x[i] = (z[i] * 0.6 + q[i] * 0.9) * e * (drag ? 0.75 + 0.25 * Math.sin(W * 17 * t) : 1); }
      if (!drag) sine(x, 205, 1.25, 0.01, 0.045, soft ? 0.12 : 0.3, 0); }
    else if (pid === 'snare') { const [f1, f2, mix, nd, bd, hp] = M.s; const buzz = n === 35 ? 2.2 : 1; x = len(nd * buzz * 6); sine(x, f1, 1.4, 0.012, bd, 0.75, 0.1); if (f2) sine(x, f2, 1.4, 0.012, bd * 0.7, 0.42, 0); const z = hpf(white(nd * buzz * 6), hp); lpf(z, soft ? 7000 : 12500); add(x, env(z, nd * buzz), mix * 1.5 * S); if (M.ng) { const [h, g] = M.ng, y = hpf(white(h + 0.05), 900), a = len(h + 0.05); lpf(y, 9000); for (let i = 0; i < y.length; i++) { const t = i / sr; y[i] *= (t < h ? 1 - 0.35 * t / h : 0.65 * Math.exp(-(t - h) / 0.006)); } if (x.length < a.length) { const b = a; b.set(x); x = b; } add(x, y, g * S); } }
    else if (pid === 'tom' || pid === 'floor') { const f = M.t[pid === 'tom' ? 0 : 1]; x = len(M.t[2] * 5); sine(x, f, 1.35, 0.025, M.t[2], 1, 0.08); add(x, env(lpf(white(0.2), 4000), 0.03), 0.22); }
    else if (pid === 'rim') {   // aro: en la 808, dos senos saturados
      x = len(0.12); sine(x, 1667, 1, 1, 0.006, 0.8, 0.8); sine(x, 455, 1, 1, 0.010, 0.8, 0.8); add(x, env(hpf(white(0.05), 3000), 0.005), 0.25); }
    else if (pid === 'stick') { x = len(0.06); sine(x, 2500, 1, 1, 0.009, 1, 0.3); }
    else if (pid === 'hatc' || pid === 'hato') { const [c, o, b, z] = M.h, half = [59, 60, 65, 66].includes(n), d = pid === 'hatc' ? (n === 55 ? c * 0.7 : half ? c * 2.6 : c) : half ? o * 0.55 : o; x = metal(d * (soft ? 0.8 : 1), soft ? b * 0.88 : b, z, Math.max(0.003, Math.min(0.01, d * 0.2))); }
    else if (pid === 'crashl' || pid === 'crashr') { const ck = n === 75 || n === 80, d = ck ? 0.05 : M.c * 0.33; x = metal(d, pid === 'crashl' ? 6200 : 7100, 0.55, 0.012); }
    else if (pid === 'ride') { if (n === 86 || n === 87) { x = len(M.bell * 5); const y = len(M.bell * 5); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { a += 540 / sr; b += 800 / sr; y[i] = (a % 1 < 0.5 ? 1 : -1) * 0.5 + (b % 1 < 0.5 ? 1 : -1) * 0.5; } bpf(y, 1700, 0.8); for (let i = 0; i < y.length; i++) y[i] *= 0.6 * Math.exp(-i / sr / 0.02) + 0.4 * Math.exp(-i / sr / M.bell); add(x, y, 1); } else x = metal(M.c * 0.24, 7600, 0.12, 0.01); }
    else { const [k, gap, tail] = M.clap; x = len(tail * 6); const z = bpf(white(tail * 6), 1150, 0.9), z2 = hpf(z, 600); for (let i = 0; i < x.length; i++) { const t = i / sr; let e = 0; for (let j = 0; j < k - 1; j++) if (t >= j * gap) e = Math.max(e, Math.exp(-(t - j * gap) / 0.0035)); const t2 = t - (k - 1) * gap; if (t2 >= 0) e = Math.max(e, 0.95 * Math.exp(-t2 / tail)); x[i] = z2[i] * e; } }   // pandereta: aquí son palmas
    let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let e = x.length - 1; while (e > 400 && Math.abs(x[e]) < pk * 4e-4) e--; x = x.slice(0, e + 1); const g = pk > 0 ? 0.8 / pk : 1; for (let i = 0; i < x.length; i++) x[i] *= g; const f = Math.min(x.length, Math.round(0.004 * sr)); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; return x;
  }
  DH.machHit = machHit;

  const rj = (t, k) => { const x = Math.sin(Math.round(t * 1000) * 0.127 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  class Drums {
    constructor(ctx, out, sends) {   // sends: {rev, dly} — entradas de los envíos por pieza (Strip)
      this.ctx = ctx; this.out = out; this.synth = {}; this.src = 'synth'; this.sends = sends || null;
      this.kit = {}; for (const p of DH.PIECES) this.kit[p.id] = DH.BD_KITS[p.id][0];
      this.room = 0.35; this.quality = 'normal';
      this.piece = DH.PIECES.map(() => ({ vol: 0, pitch: 0, pan: 0, mute: false }));
      this.chan = DH.PIECES.map(() => { const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) { g.connect(p); p.connect(out); } else g.connect(out); return { g, p }; });
      this.bd = null;        // índice del paquete: { maps: {mapName: [{note, vlo, vhi, rr, zip, entry}]}, zips: {name: {blob, entries}} }
      this.cache = new Map(); this.loading = new Map(); this.bad = new Map(); this.rrc = {}; this.choke = [];
      this.applyMix();
      const sr = ctx.sampleRate;
      for (const n of Object.keys(DH.NOTE_NAMES).map(Number)) { const x = synthHit(sr, n); if (x) { const b = ctx.createBuffer(1, x.length, sr); b.copyToChannel(x, 0); this.synth[n] = b; } }
    }
    applyMix() { this.piece.forEach((s, i) => { const c = this.chan[i];
      if (this.sends) for (const k of ['rev', 'dly']) { const v = s[k] || 0; if (v > 0 && !c[k]) { c[k] = this.ctx.createGain(); (c.p || c.g).connect(c[k]); c[k].connect(this.sends[k]); } if (c[k]) c[k].gain.value = v; }
      c.g.gain.value = s.mute ? 0 : Math.pow(10, s.vol / 20); if (c.p) c.p.pan.value = s.pan; }); }
    hasPack() { return !!(this.bd && Object.keys(this.bd.maps).length); }
    // ---- Bedroom Drummer: elegir las muestras de una pieza
    mapsFor(pid) { const k = this.kit[pid]; if (k && k.startsWith('2:')) return { close: '@' + k.slice(2), room: null }; if (k && k.startsWith('1:')) return { close: '#' + k.slice(2), room: null }; const base = k + ' ' + DH.BD_MAPNAME[pid]; return { close: base + ' Close', room: base + ' RVRB' }; }
    layersFor(rows) {   // reduce capas de velocidad según la calidad
      const byVel = new Map(); for (const r of rows) { const k = r.vlo + '-' + r.vhi; if (!byVel.has(k)) byVel.set(k, []); byVel.get(k).push(r); }
      const L = [...byVel.values()].sort((a, b) => a[0].vlo - b[0].vlo);
      const nL = this.quality === 'ligera' ? 3 : this.quality === 'completa' ? L.length : 6, nRR = this.quality === 'ligera' ? 1 : this.quality === 'completa' ? 5 : 2;
      const pick = []; for (let i = 0; i < Math.min(nL, L.length); i++) pick.push(L[Math.round(i * (L.length - 1) / Math.max(1, Math.min(nL, L.length) - 1))]);
      return [...new Set(pick)].map(g => ({ vlo: g[0].vlo, vhi: g[0].vhi, rrs: g.sort((a, b) => a.rr - b.rr).slice(0, nRR) }));
    }
    // caja de ritmos por síntesis: cada golpe se crea la primera vez que hace falta (fuerte o flojo)
    // con un bombo grabado, la caja con ruido (90) y las escobillas (91) bajan: van normalizadas y las muestras del kit no
    mach(id, note, vel) { const soft = vel < 0.55, mg = /^2:/.test(this.kit.kick || '') ? 0 : { 90: -6, 91: -12 }[id] || 0, k = '@' + id + '/' + note + (soft ? 's' : '') + (mg ? 'm' : ''); let b = this.cache.get(k); if (!b) { const x = machHit(this.ctx.sampleRate, id, note, soft); if (!x) return null; if (mg) { const g = Math.pow(10, mg / 20); for (let i = 0; i < x.length; i++) x[i] *= g; } b = this.ctx.createBuffer(1, x.length, this.ctx.sampleRate); b.copyToChannel(x, 0); this.cache.set(k, b); } return b; }
    sel(mapName, note) {
      if (mapName && mapName[0] === '@') return null;
      if (!this.bd || !mapName) return null; const rows = mapName[0] === '#' ? (this.bd.oneshots || []).filter(r => r.name === mapName.slice(1)).slice(0, 1) : (this.bd.maps[mapName] || []).filter(r => r.lo <= note && note <= r.hi); if (!rows.length) return null;
      const key = mapName + '|' + note + '|' + this.quality; if (!this.bd.selc) this.bd.selc = {};
      return this.bd.selc[key] || (this.bd.selc[key] = this.layersFor(rows));
    }
    async decode(row) {
      const id = row.zip + '/' + row.file; if (this.cache.has(id)) return this.cache.get(id);
      if (this.loading.has(id)) return this.loading.get(id);
      const p = (async () => {
        let ab;
        if (row.zip === '@') {   // sonidos incluidos en la app (Ogg Opus en sonidos/bd/)
          const r = await fetch(this.bd.base + row.file.split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + row.file); ab = await r.arrayBuffer();
        } else {
          const z = this.bd.zips[row.zip]; if (!z) throw new Error('Falta el zip ' + row.zip);
          const u8 = await DH.zip.read(z.blob, z.entries[row.file]); ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
        }
        const buf = await this.ctx.decodeAudioData(ab);
        this.cache.set(id, buf); this.loading.delete(id); return buf;
      })();
      this.loading.set(id, p); p.catch(() => this.loading.delete(id)); return p;
    }
    // descodifica lo que hace falta para las notas dadas (o todas las del kit)
    async prepare(notes, onProg) {
      if (this.src !== 'bd') return 0; for (const n of notes || []) { const pi = DH.pieceOfNote(n); if (pi < 0) continue; const m = this.mapsFor(DH.PIECES[pi].id).close; if (m[0] === '@') { this.mach(m.slice(1), DH.ALIAS[n] || n, 1); this.mach(m.slice(1), DH.ALIAS[n] || n, 0.3); } } if (!this.hasPack()) return 0;
      const want = []; const ns = notes ? [...new Set(notes.map(n => DH.ALIAS[n] || n))] : DH.PIECES.flatMap(p => p.notes);
      for (const n of ns) {
        const pi = DH.pieceOfNote(n); if (pi < 0) continue; const m = this.mapsFor(DH.PIECES[pi].id);
        for (const mn of this.room > 0.01 && m.room ? [m.close, m.room] : [m.close]) { const s = this.sel(mn, n); if (s) for (const L of s) for (const r of L.rrs) want.push(r); }
      }
      let done = 0; const now = Date.now(), todo = want.filter(r => { const k = r.zip + '/' + r.file, b = this.bad.get(k); return !this.cache.has(k) && !(b && now - b < 120000); });   // lo que acaba de fallar no se vuelve a esperar en cada play
      const workers = Array.from({ length: 3 }, async () => { while (todo.length) { const r = todo.shift(); try { await this.decode(r); } catch (e) { this.bad.set(r.zip + '/' + r.file, Date.now()); console.warn('[DarkHead] muestra', r.file, e); } done++; if (onProg) onProg(done, done + todo.length); } });
      await Promise.all(workers); return done;
    }
    bufFor(mapName, note, vel) {
      if (mapName && mapName[0] === '@') return this.mach(mapName.slice(1), note, vel);
      const s = this.sel(mapName, note); if (!s || !s.length) return null;
      const v = vel * 127; let L = s.find(l => v >= l.vlo && v <= l.vhi);
      if (!L) L = s.reduce((a, b) => Math.abs((b.vlo + b.vhi) / 2 - v) < Math.abs((a.vlo + a.vhi) / 2 - v) ? b : a);
      const k = mapName + note; this.rrc[k] = ((this.rrc[k] || 0) + 1) % L.rrs.length; const r = L.rrs[this.rrc[k]];
      const b = this.cache.get(r.zip + '/' + r.file); if (!b && !this.noDecode) this.decode(r).catch(() => {}); return b || null;
    }
    // toca una nota a la hora t; dest opcional (para exportar)
    hit(note, vel, t, ctxOut) {
      const n = DH.ALIAS[note] || note, pi = DH.pieceOfNote(n); if (pi < 0) return;
      const ps = this.piece[pi]; if (ps.mute) return;
      const ctx = this.ctx, chan = this.chan[pi]; if (ps.lag) t += ps.lag / 1000;
      // choke de los hats: un hat corta al anterior
      if (pi === 8 || pi === 9) { for (const c of this.choke) try { c.g.gain.setTargetAtTime(0, t, 0.012); c.s.stop(t + 0.1); c.end = t + 0.1; } catch (e) {} this.choke = []; }
      if ((n === 75 || n === 80 || n === 87) && this.lastCym) { try { this.lastCym.g.gain.setTargetAtTime(0, t, 0.02); this.lastCym.s.stop(t + 0.2); this.lastCym.end = t + 0.2; } catch (e) {} }
      const rate = Math.pow(2, ps.pitch / 12), list = [];
      const mk = this.src === 'bd' ? this.mapsFor(DH.PIECES[pi].id) : null; let jit = 0;
      if (mk && (this.hasPack() || mk.close[0] === '@')) {
        if (mk.close[0] === '@') jit = 1; const m = mk, bc = this.bufFor(m.close, n, vel);
        if (bc) list.push([bc, m.room ? 1 : 0.63 * (0.15 + 0.85 * vel) * (jit ? 1 + 0.12 * (rj(t, n) - 0.5) : 1)]);   // los sonidos sueltos no traen capas de fuerza
        if (this.room > 0.01 && m.room) { const br = this.bufFor(m.room, n, vel); if (br) list.push([br, this.room * 1.4]); }
        if (!list.length && this.synth[n]) list.push([this.synth[n], vel]);   // aún descodificando: suena la sintética
      } else if (this.synth[n]) list.push([this.synth[n], 0.2 + 0.8 * vel]);
      if (ps.lay > 0 && this.synth[n] && list.length) list.push([this.synth[n], ps.lay * (0.3 + 0.9 * vel), (ps.layT || 0) / 1000]);   // capa de sinte por debajo, con su retraso
      for (const [b, gv, dl] of list) {
        const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = jit ? rate * Math.pow(2, (rj(t, n + 1) - 0.5) * (pi >= 6 && pi <= 10 ? 0.44 : 0.16) / 12) : rate;   // cada golpe, un poco distinto
        const g = ctx.createGain(); g.gain.value = gv; s.connect(g); g.connect(ctxOut ? ctxOut[pi] : chan.g);
        const at = Math.max(t + (dl || 0), ctx.currentTime); s.start(at); const o = { s, g, at, end: at + b.duration / rate };
        if (pi === 8 || pi === 9) this.choke.push(o);
        if (pi === 6 || pi === 7 || pi === 10) this.lastCym = o;
        // límite de voces (en el móvil, demasiadas muestras a la vez saturan el hilo de audio): se apaga la más antigua
        const A = this.active || (this.active = []); for (let i = A.length - 1; i >= 0; i--) if (A[i].end < at) A.splice(i, 1);
        A.push(o); while (A.length > (this.maxVoices || 40)) { const v = A.shift(); try { v.g.gain.setTargetAtTime(0, at, 0.015); v.s.stop(at + 0.08); } catch (e) {} }
      }
    }
    // golpe al revés que termina justo en tEnd: caja y cola de ruido invertidas (transición entre escenas)
    swell(tEnd, len, vel) {
      const ctx = this.ctx, sr = ctx.sampleRate, n = Math.round(sr * Math.min(3, Math.max(0.3, len))), key = n;
      if (!this.sw || this.sw.key !== key) { const b = ctx.createBuffer(2, n, sr), sn = (this.synth[38] || this.synth[36]).getChannelData(0); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c), r = DH.rng(31 + c); let lp = 0; for (let i = 0; i < n; i++) { const u = i / sr, k = n - 1 - i, e = Math.exp(-u / (n / sr) * 4.2); lp += ((r() * 2 - 1) - lp) * (0.12 + 0.5 * e); x[k] = lp * e * 0.55 * Math.min(1, i / 60) + (i < sn.length ? sn[i] * 0.5 : 0); } } this.sw = { key, b }; }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = this.sw.b; g.gain.value = vel == null ? 0.7 : vel; s.connect(g); g.connect(this.out); const st = tEnd - n / sr, now = ctx.currentTime; if (tEnd <= now) return; s.start(Math.max(st, now), Math.max(0, now - st)); const o = { s, g, at: st, end: tEnd }; (this.active || (this.active = [])).push(o);
    }
    stopAll(t) { t = t || this.ctx.currentTime; for (const v of this.active || []) { try { v.g.gain.setTargetAtTime(0, t, 0.02); v.s.stop(t + 0.12); } catch (e) {} } this.active = []; this.choke = []; }
    async index(zipBlobs, onProg) { const bd = await DH.indexPack(zipBlobs, onProg); this.bd = bd; this.cache.clear(); return bd; }
  }
  // índice del paquete a partir de los zips guardados (no necesita audio)
  DH.indexPack = async function (zipBlobs, onProg) {
      const bd = { maps: {}, zips: {}, oneshots: [], midis: [] };
      let k = 0;
      for (const [name, blob] of zipBlobs) {
        k++; if (onProg) onProg(k, zipBlobs.length, name);
        let entries; try { entries = await DH.zip.list(blob); } catch (e) { console.warn('[DarkHead] zip', name, e); continue; }
        const byName = {}; for (const e of entries) byName[e.name] = e;
        bd.zips[name] = { blob, entries: byName };
        for (const e of entries) {
          if (/indice_.*\.csv$/i.test(e.name)) {
            const rows = DH.csv(new TextDecoder().decode(await DH.zip.read(blob, e)));
            for (const r of rows) {
              if (!r.archivo) continue;
              const row = { file: r.archivo, zip: name, lo: +r.nota_baja, hi: +r.nota_alta, root: +r.nota, vlo: +r.vel_baja, vhi: +r.vel_alta, rr: +r.rr || 1 };
              if (r.archivo.startsWith('Bedroom Oneshots')) bd.oneshots.push(Object.assign(row, { name: r.mapa }));
              else (bd.maps[r.mapa] || (bd.maps[r.mapa] = [])).push(row);
            }
          } else if (/\.midi?$/i.test(e.name) && !/__MACOSX/.test(e.name)) bd.midis.push({ zip: name, entry: e, name: e.name });
        }
      }
      return bd;
  };
  // sonidos incluidos: sonidos/bd/indice.json → [archivo, nota_baja, nota_alta, vel_baja, vel_alta, rr] por mapa
  DH.EMBED_URLS = ['sonidos/', 'https://sampledhead-dot.github.io/darkhead/sonidos/'];
  DH.indexEmbedded = async function () {
    let last;
    for (const u of DH.EMBED_URLS) {
      try {
        const base = new URL(u, location.href).href, r = await fetch(base + 'bd/indice.json'); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json();
        const bd = { maps: {}, zips: {}, oneshots: [], midis: [], base: base + 'bd/', embedded: true, url: base };
        for (const [m, rows] of Object.entries(j.maps)) bd.maps[m] = rows.map(([file, lo, hi, vlo, vhi, rr]) => ({ file, zip: '@', lo, hi, root: lo, vlo, vhi, rr }));
        for (const [name, file] of j.oneshots || []) bd.oneshots.push({ file, zip: '@', name, lo: 0, hi: 127, vlo: 0, vhi: 127, rr: 1 });
        return bd;
      } catch (e) { last = e; }
    }
    throw last || new Error('sin sonidos incluidos');
  };
  DH.loadEmbeddedGrooves = async function (url) {
    const r = await fetch(url + 'grooves.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()).map(g => Object.assign(g, { notes: g.notes.map(([t, d, p, v]) => ({ t, d, p, v: v / 127 })) }));
  };
  DH.Drums = Drums;

  /* ======================= efectos ======================= */
  DH.fx = {
    // chorus / flanger estéreo (dos líneas moduladas en contrafase)
    chorus(ctx) {
      const inp = ctx.createGain(), out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), sp = ctx.createChannelSplitter(2), mg = ctx.createChannelMerger(2);
      const dl = [ctx.createDelay(0.1), ctx.createDelay(0.1)], lfo = ctx.createOscillator(), dep = [ctx.createGain(), ctx.createGain()], fb = [ctx.createGain(), ctx.createGain()];
      inp.connect(dry); dry.connect(out); inp.connect(dl[0]); inp.connect(dl[1]);
      lfo.connect(dep[0]); lfo.connect(dep[1]); dep[0].connect(dl[0].delayTime); dep[1].connect(dl[1].delayTime);
      dl.forEach((d, i) => { d.connect(fb[i]); fb[i].connect(d); d.connect(mg, 0, i); });
      mg.connect(wet); wet.connect(out); lfo.start(); let fn = null, fon = false;
      const o = { input: inp, output: out };
      o.set = (mix, rate, depth, base, feedback) => {
        const t = ctx.currentTime; wet.gain.setTargetAtTime(mix, t, 0.02); dry.gain.setTargetAtTime(1 - mix * 0.45, t, 0.02);
        lfo.frequency.setTargetAtTime(rate || 0.6, t, 0.02); const b = base || 0.007, d = (depth == null ? 0.5 : depth) * b * 0.8;
        dl[0].delayTime.value = b; dl[1].delayTime.value = b * 1.13; dep[0].gain.value = d; dep[1].gain.value = -d;
        const v = { r: rate || 0.6, d, b, f: feedback || 0 }, big = feedback > 0 && mix > 0 && (ctx.renderQuantumSize || 128) > 128 && ctx._dhRackOk;
        if (big) { if (!fn) fn = new AudioWorkletNode(ctx, 'dh-flan', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: v }); else fn.port.postMessage(v); }
        if (big && !fon) { fon = true; dl.forEach(d => inp.disconnect(d)); mg.disconnect(); inp.connect(fn); fn.connect(wet); } else if (!big && fon) { fon = false; inp.disconnect(fn); fn.disconnect(); dl.forEach(d => inp.connect(d)); mg.connect(wet); }
        fb[0].gain.value = fb[1].gain.value = feedback || 0;
      };
      o.set(0); return o;
    },
    drive(ctx) {   // seco y saturado van en la misma curva, con sobremuestreo ×4: los agudos ya no se ensucian (26.12.88)
      const inp = ctx.createGain(), sh = ctx.createWaveShaper(), H = 4; inp.gain.value = 1 / H; inp.connect(sh); sh.oversample = '4x'; let last = -1;
      const o = { input: inp, output: sh };
      o.set = amt => { if (amt === last) return; last = amt; const k = 1 + amt * 20, w = amt > 0 ? Math.min(1, amt * 1.6) * 0.7 : 0, d = 1 - Math.min(0.6, amt), n = 8192, c = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * H; c[i] = d * x + w * Math.tanh(k * x) / Math.tanh(k); } sh.curve = c; };
      o.set(0); return o;
    },
    delay(ctx) {   // ping-pong con filtro en la realimentación
      const inp = ctx.createGain(), out = ctx.createGain(), mg = ctx.createChannelMerger(2), l = ctx.createDelay(4), r = ctx.createDelay(4), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 3200; hp.type = 'highpass'; hp.frequency.value = 180;
      inp.connect(hp); hp.connect(l); l.connect(lp); lp.connect(r); r.connect(fb); fb.connect(l);
      l.connect(mg, 0, 0); r.connect(mg, 0, 1); mg.connect(out);
      const o = { input: inp, output: out };
      const lag = (ctx.renderQuantumSize || 128) / ctx.sampleRate;   // Chrome alarga cada vuelta un bloque: con 1024, 23 ms por vuelta y el eco se iba de tempo
      o.set = (sec, feed, tone) => { l.delayTime.value = sec; r.delayTime.value = Math.max(0, sec - lag); fb.gain.value = Math.min(0.92, feed); lp.frequency.value = tone || 3200; };
      o.set(0.375, 0.35); return o;
    },
    reverb(ctx) {
      const inp = ctx.createGain(), cv = ctx.createConvolver(), out = ctx.createGain(), pre = ctx.createDelay(0.2), hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 180; inp.connect(hp); hp.connect(pre); pre.connect(cv); cv.connect(out); pre.delayTime.value = 0.02;
      const o = { input: inp, output: out, key: '' };
      // tipos: sala, placa, hall, gated (caja de los 80, Hannett), catedral. size multiplica la duración; maxLen la limita (móvil)
      o.set = (type, size, maxLen) => {
        const T = DH.REVERBS[type] || DH.REVERBS.sala, len = Math.max(0.25, Math.min(maxLen || 6, T.len * (size || 1))), key = type + '|' + len.toFixed(2);
        if (key === o.key) return; o.key = key; pre.delayTime.value = T.pre;
        const sr = ctx.sampleRate, n = Math.floor(sr * len), b = ctx.createBuffer(2, n, sr), R = DH.rng(99);
        for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let lp = 0; const a = Math.exp(-2 * Math.PI * T.damp / sr);
          for (let i = 0; i < n; i++) { const t = i / n; lp = a * lp + (1 - a) * (R() * 2 - 1);
            const env = T.gated ? (t < 0.78 ? 1 - t * 0.35 : Math.max(0, 1 - (t - 0.78) / 0.22) * 0.7) : Math.pow(1 - t, T.shape);
            x[i] = (T.dense ? lp * 0.6 + (R() * 2 - 1) * 0.4 * (1 - t) : lp) * env * (i < sr * 0.003 ? i / (sr * 0.003) : 1); } }
        cv.buffer = b; out.gain.value = T.gain || 1;
      };
      o.set('sala', 1); return o;
    }
  };
  DH.REVERBS = {
    sala: { name: 'Sala', len: 1.0, damp: 6500, pre: 0.008, shape: 3 },
    placa: { name: 'Placa', len: 1.8, damp: 9500, pre: 0.004, shape: 1.7, dense: true, gain: 0.8 },
    hall: { name: 'Hall', len: 2.8, damp: 4500, pre: 0.03, shape: 2.2 },
    gated: { name: 'Gated (caja de los 80)', len: 0.5, damp: 8000, pre: 0.002, gated: true, gain: 0.9 },
    catedral: { name: 'Catedral', len: 4.6, damp: 3200, pre: 0.045, shape: 1.8, gain: 0.85 }
  };

  /* ======================= sinte polifónico ======================= */
  // Presets (nombres de la investigación de DarkHead; sonidos aproximados con síntesis propia)
  DH.SYNTH_PRESETS = [
    { name: 'Cuerdas Omni', role: 'cuerdas', o: [['sawtooth', 0, 0, 0.5], ['sawtooth', 0, 9, 0.5]], f: ['lowpass', 2600, 0.6, 0.2, 0.2], fe: [0.4, 1, 0.8, 1.2], ae: [0.35, 0.5, 0.85, 1.2], ch: [0.7, 0.5, 0.9, 0.006], oct: 0 },
    { name: 'Solina Ensemble', role: 'cuerdas', o: [['sawtooth', 0, -6, 0.45], ['sawtooth', 0, 6, 0.45], ['sawtooth', 12, 0, 0.2]], f: ['lowpass', 3800, 0.4, 0, 0], fe: [0.1, 1, 1, 1], ae: [0.25, 0.4, 0.9, 0.9], ch: [0.9, 0.9, 1, 0.005], oct: 0 },
    { name: 'Pad Disintegration', role: 'pad', o: [['sawtooth', 0, -8, 0.4], ['square', 0, 7, 0.3], ['triangle', -12, 0, 0.3]], f: ['lowpass', 1500, 2, 0.4, 0.3], fe: [1.2, 1.5, 0.6, 2], ae: [0.9, 1, 0.85, 2.2], ch: [0.8, 0.35, 0.8, 0.008], oct: 0 },
    { name: 'Juno Pad Frío', role: 'pad', o: [['sawtooth', 0, 0, 0.5], ['square', -12, 0, 0.35]], f: ['lowpass', 1900, 3, 0.3, 0.3], fe: [0.6, 1.2, 0.5, 1], ae: [0.5, 0.8, 0.8, 1.5], ch: [0.75, 0.5, 0.7, 0.006], oct: 0 },
    { name: 'Juno Brass', role: 'cuerdas', o: [['sawtooth', 0, 0, 0.6], ['sawtooth', 0, 4, 0.4]], f: ['lowpass', 900, 2, 2.2, 0.3], fe: [0.08, 0.4, 0.4, 0.4], ae: [0.05, 0.3, 0.8, 0.4], ch: [0.6, 0.5, 0.7, 0.006], oct: 0 },
    { name: 'Lead Transcendent', role: 'lead', o: [['square', 0, 0, 0.6], ['square', 0, 7, 0.35]], f: ['lowpass', 2400, 4, 0.8, 0.5], fe: [0.01, 0.4, 0.5, 0.3], ae: [0.01, 0.2, 0.75, 0.35], ch: [0.25, 0.4, 0.5, 0.006], oct: 0, mono: true, glide: 0.04 },
    { name: 'Lead Odyssey', role: 'lead', o: [['sawtooth', 0, 0, 0.6], ['sawtooth', 12, -5, 0.25]], f: ['lowpass', 1600, 8, 1.6, 0.5], fe: [0.005, 0.3, 0.35, 0.3], ae: [0.005, 0.2, 0.7, 0.25], ch: [0.15, 0.5, 0.4, 0.006], oct: 0, mono: true, glide: 0.06 },
    { name: 'Secuencia MS-20', role: 'secuencia', o: [['sawtooth', 0, 0, 0.7], ['square', -12, 0, 0.3]], f: ['lowpass', 500, 10, 3.2, 0.7], fe: [0.001, 0.18, 0, 0.1], ae: [0.001, 0.22, 0.1, 0.08], ch: [0, 0, 0, 0], oct: 0 },
    { name: 'Secuencia SH-101', role: 'secuencia', o: [['square', 0, 0, 0.55], ['square', -12, 0, 0.45]], f: ['lowpass', 700, 6, 2.4, 0.6], fe: [0.001, 0.15, 0.1, 0.1], ae: [0.001, 0.15, 0.3, 0.08], ch: [0.15, 0.4, 0.4, 0.006], oct: 0 },
    { name: 'Campana DX', role: 'campanas', fm: { ratio: 3.5, index: 6, dec: 0.6 }, o: [['sine', 0, 0, 0.8]], f: ['lowpass', 9000, 0.5, 0, 0], fe: [0, 1, 1, 1], ae: [0.002, 1.6, 0, 1.4], ch: [0.4, 0.3, 0.6, 0.007], oct: 0 },
    { name: 'Órgano Frío', role: 'organo', org: [1, 0.6, 0.45, 0.2, 0.15], o: [], f: ['lowpass', 5000, 0.5, 0, 0], fe: [0, 1, 1, 1], ae: [0.01, 0.1, 1, 0.08], ch: [0.55, 6.5, 0.35, 0.003], oct: 0 },
    { name: 'Piano Casete', role: 'piano', o: [['triangle', 0, 0, 0.7], ['sawtooth', 0, 3, 0.15], ['sine', 12, 0, 0.2]], f: ['lowpass', 2600, 0.7, 1.2, 0.5], fe: [0.001, 0.8, 0, 0.5], ae: [0.002, 1.8, 0, 0.6], ch: [0.35, 0.8, 0.25, 0.012], oct: 0 },
    { name: 'Coro Vocal', role: 'pad', vox: true, o: [['sawtooth', 0, -5, 0.5], ['sawtooth', 0, 5, 0.5]], f: ['bandpass', 800, 3, 0.2, 0], fe: [0.5, 1, 0.8, 1], ae: [0.6, 0.6, 0.85, 1.4], ch: [0.8, 0.4, 0.8, 0.007], oct: 0 },
    { name: 'Arpegio Frío', role: 'arpegio', o: [['sawtooth', 0, 0, 0.5], ['square', 0, 5, 0.3]], f: ['lowpass', 1200, 5, 2, 0.5], fe: [0.001, 0.25, 0.2, 0.15], ae: [0.002, 0.3, 0.35, 0.2], ch: [0.6, 0.5, 0.7, 0.006], oct: 0 },
    { name: 'Ruido Industrial', role: 'ruido', noise: 1, o: [['square', 0, 0, 0.2]], f: ['bandpass', 1400, 6, 2, 0], fe: [0.01, 0.4, 0.2, 0.5], ae: [0.01, 0.5, 0.3, 0.5], ch: [0.2, 0.3, 0.4, 0.004], oct: 0 },
    // 26.12.88
    { name: 'Bajo VI', role: 'lead', o: [['triangle', 0, 0, 0.7], ['sawtooth', 0, 4, 0.22], ['sine', 12, 0, 0.12]], f: ['lowpass', 1700, 1.2, 0.9, 0.4], fe: [0.001, 0.5, 0.25, 0.3], ae: [0.003, 1.6, 0.25, 0.25], ch: [0.45, 0.6, 0.5, 0.007], oct: -1, mono: true, glide: 0.015 },
    { name: 'Marimba', role: 'marimba', fm: { ratio: 4, index: 1.6, dec: 0.12 }, o: [['sine', 0, 0, 0.9]], f: ['lowpass', 6000, 0.5, 0, 0], fe: [0, 1, 1, 1], ae: [0.001, 0.35, 0, 0.3], ch: [0.1, 0.4, 0.3, 0.006], oct: 0 },
    { name: 'Metal industrial', role: 'golpes', fm: { ratio: 1.414, index: 9, dec: 0.25 }, o: [['square', 0, 0, 0.7], ['sine', 7, 31, 1]], f: ['lowpass', 5200, 1.2, 0.6, 0.2], fe: [0.001, 0.25, 0.2, 0.2], ae: [0.001, 0.4, 0, 0.35], ch: [0, 0, 0, 0], oct: 0 },
    { name: 'Zumbido fijo', role: 'pad', o: [['sawtooth', 0, -3, 0.4], ['sawtooth', 0, 3, 0.4], ['square', -12, 0, 0.3]], f: ['lowpass', 700, 3, 0.3, 0.1], fe: [2, 2, 0.8, 2], ae: [1.2, 1, 0.95, 2.5], ch: [0.5, 0.2, 0.8, 0.009], oct: 0 },
    { name: 'Tecla electrónica húmeda', role: 'pad', fm: { ratio: 1, index: 1.2, dec: 1.4 }, o: [['sine', 0, -4, 0.6], ['sine', 12, 5, 0.25]], f: ['lowpass', 3200, 0.7, 0.2, 0.2], fe: [0.05, 1, 0.7, 1], ae: [0.02, 1.5, 0.45, 1.6], ch: [0.8, 0.45, 0.8, 0.008], oct: 0 }
  ];
  let NOISE = null;
  function noiseBuf(ctx) { if (NOISE && NOISE.sampleRate === ctx.sampleRate && NOISE._ctx === ctx) return NOISE; const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0), R = DH.rng(7); for (let i = 0; i < n; i++) x[i] = R() * 2 - 1; b._ctx = ctx; NOISE = b; return b; }
  const ORGW = new WeakMap();
  class Synth {
    constructor(ctx, out) { this.ctx = ctx; this.out = out; this.live = []; this.p = DH.SYNTH_PRESETS[0]; this.cut = 1; this.atk = 1; this.rel = 1; this.monoV = null; this.maxVoices = 16; }
    setPreset(k) { this.p = DH.SYNTH_PRESETS[k] || DH.SYNTH_PRESETS[0]; }
    noteOn(note, vel, t, dur, dest) {
      const ctx = this.ctx, P = this.p, f0 = DH.mtof(note + 12 * (P.oct || 0)); t = Math.max(t, ctx.currentTime);
      let fromF = 0;
      if (P.mono && !dest && this.monoV && this.monoV.end > t - 0.01) {   // monofónico: la nota nueva corta la anterior y hace glide desde ella
        const pv = this.monoV; fromF = DH.mtof(pv.note + 12 * (P.oct || 0));
        try { pv.amp.gain.cancelScheduledValues(t); pv.amp.gain.setTargetAtTime(0, t, 0.006); } catch (e) {}
      }
      const vg = ctx.createGain(), flt = ctx.createBiquadFilter(), amp = ctx.createGain();
      flt.type = P.f[0]; flt.Q.value = P.f[2]; const cut = Math.min(18000, P.f[1] * this.cut * (1 + (P.f[4] || 0) * (note - 60) / 24) * (0.6 + 0.4 * vel));
      const env = P.f[3] || 0, fe = P.fe, ae = P.ae.slice(); ae[0] *= this.atk; ae[3] *= this.rel;
      flt.frequency.setValueAtTime(cut, t); if (env > 0) { flt.frequency.linearRampToValueAtTime(Math.min(18000, cut * (1 + env * 4)), t + fe[0] + 0.001); flt.frequency.setTargetAtTime(Math.min(18000, cut * (1 + env * 4 * fe[2])), t + fe[0] + 0.001, fe[1] / 3 + 0.001); }   // después de la rampa: si empieza antes, la rampa la pisa y el filtro no se cierra
      vg.gain.value = 0.22 * (0.35 + 0.65 * vel);
      const oscs = [];
      if (P.org) {
        let w = ORGW.get(ctx); if (!w) { const re = new Float32Array(10), im = new Float32Array(10); [0, 1, 2, 3, 4].forEach((h, i) => { im[[1, 2, 3, 4, 8][i]] = P.org[i]; }); w = ctx.createPeriodicWave(re, im); ORGW.set(ctx, w); }
        const o = ctx.createOscillator(); o.setPeriodicWave(w); o.frequency.value = f0; o.connect(flt); oscs.push({ o, m: 1 });
      }
      for (const [type, semi, cents, lvl] of P.o) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f0 * Math.pow(2, semi / 12); o.detune.value = cents;
        g.gain.value = lvl; o.connect(g);
        if (P.fm) { const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = f0 * P.fm.ratio; mg.gain.setValueAtTime(f0 * P.fm.index, t); mg.gain.setTargetAtTime(f0 * P.fm.index * 0.08, t, P.fm.dec / 3); m.connect(mg); mg.connect(o.frequency); m.start(t); oscs.push({ o: m, m: P.fm.ratio, fm: true }); }
        g.connect(flt); oscs.push({ o, m: Math.pow(2, semi / 12) });
      }
      if (P.noise) { const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx); s.loop = true; const g = ctx.createGain(); g.gain.value = P.noise * 0.6; s.connect(g); g.connect(flt); oscs.push({ o: s, m: 1, noise: true }); }
      flt.connect(amp); amp.connect(vg); vg.connect(dest || this.out);
      amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(1, t + ae[0] + 0.002); amp.gain.setTargetAtTime(ae[2], t + ae[0] + 0.002, ae[1] / 3 + 0.001);
      if (fromF && P.glide) oscs.forEach(o => { if (o.noise) return; const tf = f0 * o.m; o.o.frequency.setValueAtTime(fromF * o.m, t); o.o.frequency.setTargetAtTime(tf, t, P.glide); });
      oscs.forEach(o => { try { o.o.start(t); } catch (e) {} });
      const v = { oscs, amp, flt, ae, t0: t, end: t + dur, note, stopAt: t + dur + ae[3] * 1.6 + 0.05 };
      if (dur < 29) this.release(v, t + dur);   // las notas «sostenidas» (pads) las suelta quien las tocó
      if (P.mono && !dest) this.monoV = v;
      if (!dest) {   // límite de voces: la más antigua se apaga rápido (pads largos que se solapan)
        const L = this.live; for (let i = L.length - 1; i >= 0; i--) if (L[i].stopAt < t) L.splice(i, 1);
        L.push(v); while (L.length > this.maxVoices) { const o = L.shift(); try { o.amp.gain.cancelScheduledValues(t); o.amp.gain.setTargetAtTime(0, t, 0.02); o.oscs.forEach(x => { try { x.o.stop(t + 0.12); } catch (e) {} }); } catch (e) {} }
      }
      return v;
    }
    release(v, t) {
      v.end = t; const r = v.ae[3];
      // soltar antes de acabar el ataque: al cancelar se borra también la subida (la nota corta de un pad se quedaba muda), así que se sube solo hasta donde llegaría
      const at = v.ae[0] + 0.002, k = (t - v.t0) / at;
      try { v.amp.gain.cancelScheduledValues(t); if (k > 0 && k <= 1) v.amp.gain.linearRampToValueAtTime(k, t); v.amp.gain.setTargetAtTime(0, t, r / 4 + 0.003); } catch (e) {}
      v.stopAt = t + r * 1.6 + 0.05; v.oscs.forEach(o => { try { o.o.stop(v.stopAt); } catch (e) {} });
    }
    allOff(t) {   // parar: suelta todo enseguida
      t = t || this.ctx.currentTime; this.monoV = null;
      for (const v of this.live) { if (v.stopAt < t) continue; try { v.amp.gain.cancelScheduledValues(t); v.amp.gain.setTargetAtTime(0, t, 0.03); v.oscs.forEach(o => { try { o.o.stop(t + 0.2); } catch (e) {} }); } catch (e) {} }
      this.live = [];
    }
  }
  DH.Synth = Synth;
})(typeof window !== 'undefined' ? window : globalThis);
