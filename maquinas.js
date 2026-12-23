/* DarkHead — abrir y crear proyectos de Koala, MPC Sample (firmware de Akai y Melodee) y SP-404MK2. GENERADO por src-maquinas/build.js:
 * los lectores (model, koala, mpc, melodee, sp404) son los de SP Live Head y MPC-Head, nuestros; los escritores de Koala y de la SP están en dh-maq.js.
 * Se carga solo cuando hace falta (window.DHMAQ). */
(function () {
'use strict';
var MACHINE = { id: 'dh', name: 'DarkHead', app: 'DarkHead', key: 'darkhead', banks: 'ABCDEFGHIJ', padOrder: 'bottom', muteMax: 16, tempo: 'pattern', levelScale: 'mpc', levelDefault: 100, pitchRange: 24, feat: {} };
var window = { SPL: { version: '', app: 'DarkHead', MACHINE: MACHINE, feat: {}, formats: {}, step: function (t) { try { if (self.SH && self.SH.report) self.SH.report.step(t); } catch (e) {} }, toast: function () {},
  clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); }, BANKS: 'ABCDEFGHIJ'.split(''), padLabel: function (b, i) { return b + String(i + 1).padStart(2, '0'); }, fmtBpm: function (b) { return (Math.round(b * 10) / 10).toString(); } } };
var SPL = window.SPL, localStorage = { getItem: function () { return null; }, setItem: function () {} };
/* lo justo de JSZip, con el zip de DarkHead */
function JSZip() { this.files = {}; }
JSZip.prototype.file = function (n, d) { var z = this; if (d !== undefined) { z.files[n] = { name: n, dir: false, data: d }; return z; } var f = z.files[n]; return f && !f.dir ? f : null; };
JSZip.prototype.forEach = function (cb) { var z = this; Object.keys(z.files).forEach(function (n) { cb(n, z.files[n]); }); };
JSZip.prototype.generateAsync = async function () { var z = this; return DH.zip.make(Object.keys(z.files).map(function (n) { var d = z.files[n].data; return { name: n, data: typeof d === 'string' ? new TextEncoder().encode(d) : d }; })); };
JSZip.open = async function (blob) { var z = new JSZip(), L = await DH.zip.list(blob); L.forEach(function (e) { var dir = /\/$/.test(e.name); z.files[e.name] = { name: e.name, dir: dir, async: async function (t) { var u = new Uint8Array(await DH.zip.read(blob, e)); return t === 'string' ? new TextDecoder('utf-8').decode(u) : t === 'arraybuffer' ? u.slice().buffer : u.slice(); } }; }); return z; };
JSZip.loadAsync = function (d) { return JSZip.open(new Blob([d])); };

/* ===== model.js (SP Live Head / MPC-Head) ===== */
/* SP Live Head — modelo del proyecto (v2): pads con su muestra y sus ajustes (como en la SP-404MK2), patrones y pistas.
 *
 *  P = { v:2, name, origin, pads:[Pad], padById:{}, patterns:[Pattern], tracks:[Track], warnings:[] }
 *  Pad = { id:'A13', bank:'A', index:12, name, wav:'A13_nombre.wav', data:Uint8Array (WAV 16 bit), sr, ch, frames,
 *          start, end, loopTop (fotogramas; end exclusivo), gate, loop (interruptores de la SP: ninguno = ONE SHOT, por defecto), reverse, level 0–127, pan −50…50,
 *          pitch −12…12, fine −100…100, mute 0–10 (grupo de silencio), chromatic (se toca en una pista cromática) }
 *  Pattern = { id:'A02', bpm, tsNum, tsDen, beats, clips:{ claveDePista: [{t,d,v,k}] }, plug?:{ pistaDeMelodee: [{t,d,v,k}] } }
 *  P.plugins = [{ t, name, plugin:'BassHead', state }]: pistas de BassHead de un proyecto de Melodee (van a Live con su VST3)
 *  Track (derivada) = { idx:'A' (banco, Drum Rack) | 'B01' (pad cromático), kind:'drum'|'chrom', bank, padId, name, css }
 *  Notas: en pistas de banco k = nota del pad (36–51, pad 13 = 36); en pistas cromáticas k = 60 + semitonos.
 */
(function () {
  'use strict';
  var SPL = window.SPL;
  var M = SPL.model = {};
  var BANKS = M.BANKS = SPL.BANKS.slice();     // los de la máquina (SP A–J, MPC A–H)
  var COLORS = ['#ff8a3d', '#f2c14e', '#7bd389', '#4fc3f7', '#b39ddb', '#f48fb1', '#ffb74d', '#aed581', '#80cbc4', '#e57373'];

  var MCH = M.MACHINE = SPL.MACHINE || { padOrder: 'top', tempo: 'bank', muteMax: 10, feat: {} };
  var BOTTOM = MCH.padOrder === 'bottom';      // MPC: pad 1 abajo a la izquierda, nota 36 + pad (padNoteMap por defecto)
  M.padLabel = function (bank, i) { return bank + String(i + 1).padStart(2, '0'); };
  M.padNote = BOTTOM ? function (i) { return 36 + i; } : function (i) { return 36 + 4 * (3 - Math.floor(i / 4)) + (i % 4); };          // SP: pad 13 (índice 12) = 36
  M.padIndexFromNote = BOTTOM ? function (n) { var x = n - 36; return x < 0 || x > 15 ? -1 : x; } : function (n) { var x = n - 36; if (x < 0 || x > 15) return -1; return (3 - Math.floor(x / 4)) * 4 + (x % 4); };
  /* pad que va en la casilla p de la rejilla 4×4 (de arriba a la izquierda, por filas) */
  M.padAt = BOTTOM ? function (p) { return (3 - Math.floor(p / 4)) * 4 + (p % 4); } : function (p) { return p; };
  /* nombre del banco de pads (MPC: «KIT 2 · A» si el proyecto tiene varias pistas de kit) */
  M.bankName = function (P, b) { return (P && P.bankLabels && P.bankLabels[b]) || 'Banco ' + b; };
  /* nivel del pad → ganancia y dB relativos al valor por defecto (SP: 0–127, 127 = por defecto; MPC: escala de la MPC,
     100 = 0 dB, 127 = +6 dB, 1 = −74 dB, como Melodee model/sampler.h) */
  M.LEVEL_DEF = MCH.levelDefault || 127;
  M.levelDb = MCH.levelScale === 'mpc'
    ? function (lv) { lv = lv == null ? 100 : lv; if (lv <= 0) return -Infinity; return lv <= 100 ? 37 * Math.log10(lv / 100) : 6 * (Math.min(lv, 127) - 100) / 27; }
    : function (lv) { lv = lv == null ? 127 : lv; return lv <= 0 ? -Infinity : 20 * Math.log10(lv / 127); };
  M.dbLevel = MCH.levelScale === 'mpc'
    ? function (db) { if (!isFinite(db) || db < -74) return 0; return db >= 0 ? Math.min(127, Math.round(100 + db / 6 * 27)) : Math.max(1, Math.round(100 * Math.pow(10, db / 37))); }
    : function (db) { return !isFinite(db) ? 0 : Math.max(0, Math.min(127, Math.round(127 * Math.pow(10, db / 20)))); };
  /* las dos escalas, para convertir proyectos de una máquina a otra */
  M.SCALES = {
    sp: { db: function (lv) { return lv <= 0 ? -Infinity : 20 * Math.log10(lv / 127); }, level: function (db) { return !isFinite(db) ? 0 : Math.max(0, Math.min(127, Math.round(127 * Math.pow(10, db / 20)))); } },
    mpc: { db: function (lv) { if (lv <= 0) return -Infinity; return lv <= 100 ? 37 * Math.log10(lv / 100) : 6 * (Math.min(lv, 127) - 100) / 27; },
      level: function (db) { if (!isFinite(db) || db < -74) return 0; return db >= 0 ? Math.min(127, Math.round(100 + db / 6 * 27)) : Math.max(1, Math.round(100 * Math.pow(10, db / 37))); } }
  };
  M.SCALE_ID = MCH.levelScale === 'mpc' ? 'mpc' : 'sp';
  M.levelGain = function (lv) { var d = M.levelDb(lv); return isFinite(d) ? Math.pow(10, d / 20) : 0; };
  M.beatsPerBar = function (p) { return p.tsNum * 4 / p.tsDen; };
  M.cmpId = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };
  /* Color propio del pad (0xRRGGBB, como Melodee y la MPC; sin él, el de siempre). */
  M.colorHex = function (c) { return c == null || c === '' || !(c >= 0) ? '' : '#' + ('00000' + (Number(c) & 0xFFFFFF).toString(16)).slice(-6); };
  M.colorFromHex = function (h) { var m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); return m ? parseInt(m[1], 16) : null; };
  M.cleanName = function (s) { s = String(s || '').replace(/[\\\/:*?"<>|]+/g, '_').replace(/^[ ._]+|[ ._]+$/g, ''); return s.slice(0, 40) || 'sin_nombre'; };

  M.newProject = function (name) {
    var P = { v: 2, name: name || 'Proyecto nuevo', origin: 'nuevo', pads: [], padById: {}, patterns: [], tracks: [], warnings: [],
      tempo: { banks: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90], project: 90, sel: 'bank' } };
    M.newPattern(P, 'A01', null);
    M.tracks(P);
    return P;
  };

  /* Ajustes de la SP que la app usa además de los básicos (nombres de la app de Roland 4.05 y manual v5.50 p. 161):
     palabra 15 Play Mode 0 Forward, 1 Reverse, 2 Fwd Ping-Pong, 3 Rev Ping-Pong · 22 ATTACK 0–127 (127 = 3 s de fundido de entrada)
     · 23 HOLD 1–100 % (parte de la muestra que suena; los fundidos van dentro) · 24 RELEASE 0–127 (127 = 3 s de fundido de salida;
     con GATE, empieza al soltar). Comprobado con PROJECT_09 del usuario (A01: ATTACK 17 → palabra 22, RELEASE 12 → palabra 24). */
  M.ENV_SEC = 3;
  M.spExtras = function (pad, w) {
    if (!w) return pad;
    var pm = w[15] >>> 0; pad.reverse = pm === 1 || pm === 3; pad.pingpong = pm === 2 || pm === 3;
    var a = w[22] >>> 0, h = w[23] >>> 0, r = w[24] >>> 0;
    pad.attack = a <= 127 ? a : 0; pad.hold = h >= 1 && h <= 100 ? h : 100; pad.release = r <= 127 ? r : 0;
    var bu = w[20] >>> 0; pad.bus = bu <= 2 ? bu : 1;          // BUS FX Assign: 0 DRY, 1 BUS 1, 2 BUS 2 (PROJECT_09_fx del usuario)
    return pad;
  };
  M.BUS_NAMES = ['DRY', 'BUS 1', 'BUS 2'];
  M.busOf = function (pad) { var b = pad && pad.bus; return b === 0 || b === 2 ? b : 1; };
  M.playMode = function (pad) { return (pad.reverse ? 1 : 0) + (pad.pingpong ? 2 : 0); };
  M.envSec = function (v) { return SPL.clamp(v | 0, 0, 127) / 127 * M.ENV_SEC; };
  M.newPad = function (P, id) {
    var bank = id[0], index = Number(id.slice(1)) - 1;
    var pad = { id: id, bank: bank, index: index, name: '', wav: null, data: null, sr: 48000, ch: 2, frames: 0,
      start: 0, end: 0, loopTop: 0, gate: false, loop: false, reverse: false, pingpong: false, attack: 0, hold: 100, release: 0, bus: 1, vinyl: true, level: M.LEVEL_DEF, pan: 0, pitch: 0, fine: 0, mute: 0, chromatic: false,
      buf: null, revBuf: null, bufErr: null };
    P.pads.push(pad); P.padById[id] = pad;
    P.pads.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    return pad;
  };
  M.removePad = function (P, id) {
    var pad = P.padById[id]; if (!pad) return;
    delete P.padById[id];
    P.pads = P.pads.filter(function (p) { return p !== pad; });
  };
  M.hasSound = function (pad) { return !!(pad && pad.data && pad.frames > 0); };
  /* Disparo como en la SP: GATE y LOOP son interruptores independientes.
     ninguno = ONE SHOT (suena entera) · GATE = mientras se pulsa · GATE+LOOP = en bucle mientras se pulsa ·
     solo LOOP = en bucle hasta volver a pulsar el pad (enganche) */
  /* Tono del pad en la SP (SparkyMK2 + proyectos del usuario):
     - VINYL encendido (campo 17 = 1, lo normal): el PITCH que enseña la SP sale de la velocidad del campo 16
       (parámetro 0x76, Time Stretch, 5000–15000) = 10000·2^(semitonos/12): 5000 = −12,00, 12599 = +4,00. Cambia tono y duración, como un vinilo.
     - VINYL apagado: Pitch Coarse = campo 13 (0x73, −12…12) y Pitch Fine = campo 14 (0x74, −100…100); el campo 16 es entonces
       el Time Stretch (duración sin tono), que la app no aplica. */
  M.pitchFromSp = function (w) {
    var vinyl = w[17] !== 0, st;
    if (vinyl) { var sp = w[16] >>> 0; st = sp > 0 && sp < 1000000 ? 12 * Math.log2(sp / 10000) : 0; }
    else st = ((w[13] | 0) || 0) + ((w[14] | 0) || 0) / 100;
    st = Math.max(-24, Math.min(24, Math.round(st * 100) / 100));
    var p = Math.round(st);
    return { pitch: p, fine: Math.round((st - p) * 100), vinyl: vinyl, stretch: vinyl ? 10000 : (w[16] >>> 0) };
  };
  M.SPEED_MIN = 5000; M.SPEED_MAX = 15000;
  M.spSpeed = function (pad) { return Math.round(10000 * Math.pow(2, ((pad.pitch || 0) + (pad.fine || 0) / 100) / 12)); };
  M.isOneShot = function (p) { return !p.gate && !p.loop; };
  M.isLatch = function (p) { return !!p.loop && !p.gate; };
  M.modeLabel = function (p) { var g = MCH.gateLabel || 'GATE'; return p.gate && p.loop ? g + ' + LOOP' : p.gate ? g : p.loop ? 'LOOP' : 'ONE SHOT'; };
  M.modeLetter = function (p) { var g = (MCH.gateLabel || 'GATE')[0]; return p.gate && p.loop ? g + 'L' : p.gate ? g : p.loop ? 'L' : 'O'; };

  // notas iguales y solapadas en la misma tecla (la SP y la MPC las permiten; Live no)
  M.cleanNotes = function (list, L) {
    var per = {}, out = [];
    list.forEach(function (n) { (per[n.k] = per[n.k] || []).push(n); });
    Object.keys(per).forEach(function (k) {
      var a = per[k].sort(function (x, y) { return x.t - y.t; }), keep = [];
      a.forEach(function (n) {
        var last = keep[keep.length - 1];
        if (last && Math.abs(n.t - last.t) < 1e-6) return;
        if (last && last.t + last.d > n.t - 0.0005) last.d = Math.max(n.t - last.t - 0.0005, 0.01);
        keep.push(n);
      });
      keep.forEach(function (n) { n.d = Math.max(0.01, Math.min(n.d, L - n.t)); out.push(n); });
    });
    return out.sort(function (x, y) { return x.t - y.t || x.k - y.k; });
  };

  /* ---------- un proyecto de la otra máquina → esta (al abrir) ----------
     SP Live Head abre proyectos de la MPC Sample y MPC-Head los de la SP-404MK2. El lector deja P.levelScale ('sp' | 'mpc');
     aquí se pasan los niveles a la escala de esta máquina (por dB), los grupos de silencio a su rango, los bancos de pads y de
     patrones a los suyos (la MPC Sample solo tiene A–H: los de I y J van a bancos libres o, si no caben, se quitan con aviso)
     y el tempo a su forma (SP: por banco; MPC: por secuencia). */
  /* ---- orden de los pads de cada máquina (petición del usuario, 26.12.60): SP-404MK2 y Koala ponen el pad 1 arriba a la
     izquierda; la MPC Sample y Melodee, abajo. Al pasar de una a otra, cada pad va al MISMO SITIO de la rejilla (la fila de
     arriba sigue arriba) aunque cambie su número: pad 1 de la SP ⇄ pad 13 de la MPC. P.padOrder = orden de la máquina de la
     que vienen los números de los pads ('top' | 'bottom'); sin él, el de esta app. */
  M.flipIndex = function (i) { return (3 - Math.floor(i / 4)) * 4 + (i % 4); };
  function flipLabel(id) { var n = Number(String(id).slice(1)) - 1; return /^[A-J]\d\d$/.test(id) && n >= 0 && n < 16 ? M.padLabel(id[0], M.flipIndex(n)) : id; }
  // cambia P: cada pad a la fila simétrica de su banco; las notas de los bancos lo siguen (notesToo) o ya van por sitio
  function flipPads(P, notesToo) {
    P.pads.forEach(function (p) { p.index = M.flipIndex(p.index); p.id = M.padLabel(p.bank, p.index); });
    P.padById = {}; P.pads.forEach(function (p) { P.padById[p.id] = p; });
    P.patterns.forEach(function (pt) {
      var nc = {};
      Object.keys(pt.clips).forEach(function (k) {
        if (k.length === 1) nc[k] = !notesToo ? pt.clips[k] : pt.clips[k].map(function (n) {
          var i = M.padIndexFromNote(n.k); return i < 0 ? n : Object.assign({}, n, { k: M.padNote(M.flipIndex(i)) });
        });
        else nc[flipLabel(k)] = pt.clips[k];                         // pista cromática de un pad
      });
      pt.clips = nc;
    });
    if (P.mpc && P.mpc.current) P.mpc.current = flipLabel(P.mpc.current);
  }
  /* Copia de P con los números de pad de la máquina `order` (para escribir el proyecto de la otra máquina). P no cambia. */
  M.inOrder = function (P, order) {
    if ((P.padOrder || MCH.padOrder || 'top') === order) return P;
    var Q = Object.assign({}, P, {
      pads: P.pads.map(function (p) { return Object.assign({}, p); }),
      patterns: P.patterns.map(function (pt) { return Object.assign({}, pt, { clips: Object.assign({}, pt.clips) }); }),
      mpc: P.mpc ? Object.assign({}, P.mpc) : P.mpc
    });
    flipPads(Q, true); Q.padOrder = order;
    return Q;
  };
  M.fitMachine = function (P) {
    var W = P.warnings = P.warnings || [];
    var here = MCH.padOrder || 'top', from = P.padOrder || here;
    if (from !== here) {
      flipPads(P, !P.notesByPlace);
      W.push('Pads en el mismo sitio que en ' + (P.origin || 'la otra máquina') + ' (la fila de arriba sigue arriba): en la ' + (MCH.name || 'máquina') +
        ' el pad 1 está ' + (here === 'bottom' ? 'abajo' : 'arriba') + ' a la izquierda, así que cambian los números (pad 1 ⇄ pad 13).');
    }
    P.padOrder = here; delete P.notesByPlace;
    var src = P.levelScale || M.SCALE_ID, dst = M.SCALE_ID;
    if (src !== dst && M.SCALES[src]) P.pads.forEach(function (pad) { if (pad.level != null) pad.level = M.SCALES[dst].level(M.SCALES[src].db(pad.level)); });
    P.levelScale = dst;
    var mm = MCH.muteMax || 10, mc = 0;
    P.pads.forEach(function (pad) { if ((pad.mute | 0) > mm) { pad.mute = 0; mc++; } });
    if (mc) W.push(mc + ' pad(s) tenían un grupo de silencio mayor que ' + mm + ' (el máximo de la ' + (MCH.name || 'máquina') + '): se ha quitado.');
    // bancos de pads
    var allowed = BANKS, moved = [], lostPads = 0, lostNotes = 0;
    var badPadBanks = []; P.pads.forEach(function (p) { if (allowed.indexOf(p.bank) < 0 && badPadBanks.indexOf(p.bank) < 0) badPadBanks.push(p.bank); });
    badPadBanks.sort();
    var freePad = allowed.filter(function (b) { return !P.pads.some(function (p) { return p.bank === b; }) && !P.patterns.some(function (pt) { return (pt.clips[b] || []).length; }); });
    var bankMap = {};
    badPadBanks.forEach(function (b) { var nb = freePad.shift(); bankMap[b] = nb || null; if (nb) moved.push('pads ' + b + ' → ' + nb); });
    if (badPadBanks.length) {
      var keep = [];
      P.pads.forEach(function (p) {
        if (allowed.indexOf(p.bank) >= 0) { keep.push(p); return; }
        var nb = bankMap[p.bank]; if (!nb) { lostPads++; return; }
        var old = p.id; p.bank = nb; p.id = M.padLabel(nb, p.index); keep.push(p);
        P.patterns.forEach(function (pt) { if (pt.clips[old]) { pt.clips[p.id] = pt.clips[old]; delete pt.clips[old]; } });
      });
      P.pads = keep; P.padById = {}; keep.forEach(function (p) { P.padById[p.id] = p; });
      P.patterns.forEach(function (pt) {
        Object.keys(pt.clips).forEach(function (k) {
          if (k.length !== 1 || allowed.indexOf(k) >= 0) { if (k.length > 1 && !P.padById[k]) { lostNotes += pt.clips[k].length; delete pt.clips[k]; } return; }
          var nb = bankMap[k]; if (nb) { pt.clips[nb] = (pt.clips[nb] || []).concat(pt.clips[k]); } else lostNotes += pt.clips[k].length;
          delete pt.clips[k];
        });
      });
    }
    // bancos de patrones
    var badPat = P.patterns.filter(function (pt) { return allowed.indexOf(pt.id[0]) < 0; }), lostPats = 0;
    if (badPat.length) {
      var used = {}; P.patterns.forEach(function (pt) { used[pt.id[0]] = 1; });
      var freeP = allowed.filter(function (b) { return !used[b]; }), pmap = {};
      badPat.forEach(function (pt) {
        var b = pt.id[0]; if (!(b in pmap)) { pmap[b] = freeP.shift() || null; if (pmap[b]) moved.push('patrones ' + b + ' → ' + pmap[b]); }
        if (!pmap[b]) { lostPats++; pt._drop = true; return; }
        var nid = pmap[b] + pt.id.slice(1);
        if (P.tempo && P.tempo.pats && P.tempo.pats[pt.id]) { P.tempo.pats[nid] = P.tempo.pats[pt.id]; delete P.tempo.pats[pt.id]; }
        pt.id = nid;
      });
      P.patterns = P.patterns.filter(function (pt) { return !pt._drop; });
      P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    }
    if (moved.length) W.push('La ' + (MCH.name || 'máquina') + ' solo tiene los bancos ' + allowed[0] + '–' + allowed[allowed.length - 1] + ': ' + moved.join(', ') + '.');
    if (lostPads || lostPats) W.push('No caben en los bancos ' + allowed[0] + '–' + allowed[allowed.length - 1] + ': ' + (lostPads ? lostPads + ' pad(s)' : '') + (lostPads && lostPats ? ' y ' : '') + (lostPats ? lostPats + ' patrón(es)' : '') + ' (se han quitado' + (lostNotes ? ', con ' + lostNotes + ' nota(s)' : '') + ').');
    if (P.bankLabels) Object.keys(P.bankLabels).forEach(function (b) { if (allowed.indexOf(b) < 0) delete P.bankLabels[b]; });
    // tempo
    if (P.tempo) {
      if (M.PER_PATTERN) {
        if (!P.tempo.pats) { P.tempo.pats = {}; P.patterns.forEach(function (pt) { if (pt.bpm > 0) P.tempo.pats[pt.id] = pt.bpm; }); }
      } else if (P.tempo.pats) {
        var diff = [];
        BANKS.forEach(function (b, bi) {
          var ps = P.patterns.filter(function (pt) { return pt.id[0] === b; }); if (!ps.length) return;
          var t0 = P.tempo.pats[ps[0].id] || ps[0].bpm; P.tempo.banks[bi] = t0;
          if (ps.some(function (pt) { return Math.abs((P.tempo.pats[pt.id] || pt.bpm) - t0) > 0.005; })) diff.push(b);
        });
        if (diff.length) W.push('En la SP el tempo es del banco de patrones: los bancos ' + diff.join(', ') + ' tenían secuencias con tempos distintos y toman el de la primera.');
        delete P.tempo.pats;
        if (P.tempo.sel !== 'project') P.patterns.forEach(function (pt) { pt.bpm = P.tempo.banks[M.bankOf(pt.id)]; });
      }
    }
    if (MCH.tsGlobal && P.patterns.length > 1) {
      var ts = P.patterns.map(function (pt) { return pt.tsNum + '/' + pt.tsDen; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (ts.length > 1) W.push('En la ' + MCH.name + ' todas las secuencias tienen el mismo compás; este proyecto tiene varios (' + ts.join(', ') + '): se conservan, pero al cambiar el compás en la app cambia en todas.');
    }
    P.warnings = W.filter(function (w, i) { return W.indexOf(w) === i; });   // dos llamadas no repiten avisos
    return P;
  };

  // ---------- pistas derivadas ----------
  M.trackKeyForPad = function (pad) { return pad.chromatic ? pad.id : pad.bank; };
  M.tracks = function (P) {
    var T = [], banks = {};
    P.pads.forEach(function (p) { if (M.hasSound(p) && !p.chromatic) banks[p.bank] = 1; });
    // también los bancos con notas (aunque falte la muestra) para no perderlas de vista
    P.patterns.forEach(function (pat) { Object.keys(pat.clips).forEach(function (k) { if (k.length === 1 && pat.clips[k].length) banks[k] = 1; }); });
    BANKS.forEach(function (b, bi) { if (banks[b]) T.push({ idx: b, kind: 'drum', bank: b, padId: null, name: M.bankName(P, b), css: COLORS[bi] }); });
    P.pads.forEach(function (p, i) {
      if (p.chromatic) T.push({ idx: p.id, kind: 'chrom', bank: p.bank, padId: p.id, name: p.id + ' ' + (p.name || '') + ' (cromático)', css: COLORS[(BANKS.indexOf(p.bank) + 5) % 10] });
    });
    P.tracks = T;
    return T;
  };
  M.trackByIdx = function (P, idx) { for (var i = 0; i < P.tracks.length; i++) if (P.tracks[i].idx === idx) return P.tracks[i]; return null; };

  // ---------- patrones ----------
  M.patternById = function (P, id) { for (var i = 0; i < P.patterns.length; i++) if (P.patterns[i].id === id) return P.patterns[i]; return null; };
  /* ---------- tempo (como en la SP, manual v5.50 p. 89–91) ----------
     Cada banco A–J tiene su tempo, común a todos sus patrones (y base del BPM SYNC de sus muestras); los bancos que comparten
     botón (A/F, B/G…) tienen cada uno el suyo. TEMPO SEL = «PROJECT»: todos los patrones van al tempo del proyecto.
     P.tempo = { banks: [10 BPM], project: BPM, sel: 'bank' | 'project' }. pat.bpm es siempre el tempo efectivo de su banco. */
  M.TEMPO_MIN = 40; M.TEMPO_MAX = 200;
  /* CHROMATIC de la SP: semitonos del pad i (0–15, pad 1 = arriba a la izquierda) con el 0 en el pad «zero» (1–16, 5 por defecto).
     La escala sube desde abajo a la izquierda: pad 13 = 0.º, 14, 15, 16, 9, 10 … 4 = 15.º (pantalla de la SP, foto del usuario). */
  M.chromPos = BOTTOM ? function (i) { return i; } : function (i) { return (3 - Math.floor(i / 4)) * 4 + (i % 4); };   // MPC: pad 1 = el más grave
  M.chromKey = function (i, zero) { return M.chromPos(i) - M.chromPos(((zero || 5) - 1) | 0); };
  M.bankOf = function (id) { return BANKS.indexOf(String(id)[0]); };
  M.PER_PATTERN = MCH.tempo === 'pattern';      // MPC: cada secuencia tiene su tempo (o el del proyecto: Master Tempo)
  M.tempoOf = function (P, bank) {
    var T = M.ensureTempo(P);
    if (T.sel === 'project') return T.project;
    if (M.PER_PATTERN) {
      var pid = typeof bank === 'string' && bank.length > 1 ? bank : null;
      if (pid && T.pats && T.pats[pid] > 0) return T.pats[pid];
      var pt = pid ? M.patternById(P, pid) : null; if (pt && pt.bpm > 0) return pt.bpm;
      var b0 = typeof bank === 'number' ? bank : M.bankOf(bank);
      return T.banks[b0] || T.project || 90;
    }
    var b = typeof bank === 'number' ? bank : M.bankOf(bank);
    return T.sel === 'project' ? T.project : (T.banks[b] || 90);
  };
  /* Crea P.tempo si falta (proyectos de antes o de Live): cada banco toma el tempo de su primer patrón; si sus patrones
     tenían tempos distintos, se igualan (en la SP no puede ser) y se avisa */
  M.ensureTempo = function (P, quiet) {
    if (P.tempo && P.tempo.banks && P.tempo.banks.length === 10) return P.tempo;
    var src = P.spInfo && P.spInfo.tempos, banks = [];
    for (var b = 0; b < 10; b++) banks.push(src && src[b] ? src[b] : 90);
    var seen = {};
    P.patterns.slice().sort(function (x, y) { return M.cmpId(x.id, y.id); }).forEach(function (pat) {
      var b = M.bankOf(pat.id); if (b < 0 || seen[b]) return; seen[b] = 1; if (pat.bpm > 0) banks[b] = pat.bpm;
    });
    P.tempo = { banks: banks, project: (P.spInfo && P.spInfo.project) || banks[0] || 90, sel: (P.spInfo && P.spInfo.sel) || 'bank' };
    if (M.PER_PATTERN) {        // cada patrón conserva su tempo
      P.tempo.pats = {}; P.patterns.forEach(function (pt) { if (pt.bpm > 0) P.tempo.pats[pt.id] = pt.bpm; });
      return P.tempo;
    }
    var fixed = M.syncTempos(P);
    if (fixed.length && !quiet) (P.warnings = P.warnings || []).push('En la SP-404MK2 todos los patrones de un banco van al mismo tempo: ' +
      fixed.map(function (f) { return f.id + ' ' + SPL.fmtBpm(f.from) + ' → ' + SPL.fmtBpm(f.to); }).join(', ') + ' BPM (el del primer patrón de su banco).');
    return P.tempo;
  };
  /* Pone a cada patrón el tempo de su banco (o el del proyecto). Devuelve los que cambiaron. */
  M.syncTempos = function (P) {
    var out = [];
    if (M.PER_PATTERN && P.tempo && P.tempo.sel !== 'project') {
      P.tempo.pats = P.tempo.pats || {};
      P.patterns.forEach(function (pat) { if (P.tempo.pats[pat.id] > 0) pat.bpm = P.tempo.pats[pat.id]; else if (pat.bpm > 0) P.tempo.pats[pat.id] = pat.bpm; });
      return out;
    }
    P.patterns.forEach(function (pat) {
      var t = M.tempoOf(P, pat.id);
      if (!(Math.abs((pat.bpm || 0) - t) < 0.005)) { out.push({ id: pat.id, from: pat.bpm, to: t }); pat.bpm = t; }
    });
    return out;
  };
  /* Cambia el tempo del banco del patrón (o el del proyecto con TEMPO SEL = PROJECT): todos sus patrones lo siguen */
  M.setTempo = function (P, bank, bpm) {
    var T = M.ensureTempo(P), b = typeof bank === 'number' ? bank : M.bankOf(bank);
    bpm = Math.round(Math.max(M.TEMPO_MIN, Math.min(M.TEMPO_MAX, bpm)) * 100) / 100;
    if (M.PER_PATTERN && T.sel !== 'project') {      // MPC: solo esa secuencia
      var one = typeof bank === 'string' && bank.length > 1 ? M.patternById(P, bank) : null;
      if (one) { T.pats = T.pats || {}; T.pats[one.id] = bpm; one.bpm = bpm; return [one]; }
    }
    if (T.sel === 'project') T.project = bpm; else T.banks[b] = bpm;
    M.syncTempos(P);
    return P.patterns.filter(function (p) { return T.sel === 'project' || M.bankOf(p.id) === b; });
  };
  M.setTempoSel = function (P, sel) {
    var T = M.ensureTempo(P);
    if (M.PER_PATTERN && T.sel === 'project' && sel !== 'project') { T.sel = 'bank'; P.patterns.forEach(function (pt) { pt.bpm = (T.pats && T.pats[pt.id]) || T.project; }); return; }
    T.sel = sel === 'project' ? 'project' : 'bank'; M.syncTempos(P);
    if (M.PER_PATTERN && T.sel === 'project') P.patterns.forEach(function (pt) { pt.bpm = T.project; });
  };

  M.newPattern = function (P, id, tpl) {
    var p = { id: id, bpm: (P.tempo || P.spInfo) ? M.tempoOf(P, id) : (tpl ? tpl.bpm : 90), tsNum: tpl ? tpl.tsNum : 4, tsDen: tpl ? tpl.tsDen : 4, beats: 0, clips: {}, isNew: true };
    p.beats = M.beatsPerBar(p) * 2;
    P.patterns.push(p);
    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    return p;
  };
  M.deletePattern = function (P, pat) { P.patterns = P.patterns.filter(function (p) { return p !== pat; }); };

  // ---------- pad cromático ⇄ banco: se pasan sus notas de una pista a otra ----------
  M.setChromatic = function (P, pad, on) {
    if (!!pad.chromatic === !!on) return;
    var note = M.padNote(pad.index);
    P.patterns.forEach(function (pat) {
      if (on) {
        var src = pat.clips[pad.bank] || [], keep = [], moved = [];
        src.forEach(function (n) { if (n.k === note) moved.push({ t: n.t, d: n.d, v: n.v, k: 60 }); else keep.push(n); });
        pat.clips[pad.bank] = keep;
        if (moved.length) pat.clips[pad.id] = (pat.clips[pad.id] || []).concat(moved);
      } else {
        var ch = pat.clips[pad.id] || [];
        if (ch.length) pat.clips[pad.bank] = (pat.clips[pad.bank] || []).concat(ch.map(function (n) { return { t: n.t, d: n.d, v: n.v, k: note }; }));
        delete pat.clips[pad.id];
      }
    });
    pad.chromatic = !!on;
    M.tracks(P);
  };

  // Mover o intercambiar dos pads (como «arrastrar un pad a otro» en la SP): también se mueven sus notas.
  /* Duplicar un pad en otro (vacío o no): copia la muestra y los ajustes; las notas no se copian */
  M.duplicatePad = function (P, fromId, toId) {
    var a = P.padById[fromId]; if (!a || fromId === toId) return null;
    if (P.padById[toId]) M.removePad(P, toId);
    var b = M.newPad(P, toId);
    PADKEYS.forEach(function (k) { if (k !== 'id' && k !== 'wav' && k !== 'chromatic' && a[k] !== undefined) b[k] = a[k]; });
    b.data = a.data ? a.data.slice() : null; b.spRaw = a.spRaw ? a.spRaw.slice() : null;
    b.wav = toId + '_' + M.cleanName(b.name || toId) + '.wav';
    M.tracks(P);
    return b;
  };
  /* ---------- canales para Ableton ----------
     Cada pad puede ir a un canal (pad.group: «Baterías», «Bajo», «Samples» u otro nombre). Al exportar a Live, cada canal es una pista
     con su instrumento y sus notas; los pads sin canal siguen en «Banco X». P.groupOpts[nombre].split = una pista por pad. */
  M.GROUPS = ['Baterías', 'Bajo', 'Samples'];
  M.groupNames = function (P) {
    var out = M.GROUPS.slice();
    P.pads.forEach(function (p) { if (p.group && out.indexOf(p.group) < 0) out.push(p.group); });
    Object.keys(P.groupOpts || {}).forEach(function (g) { if (out.indexOf(g) < 0) out.push(g); });
    return out;
  };
  M.cleanGroup = function (g) { return String(g || '').replace(/[\u0000-\u001f"<>·]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32); };
  /* Pistas de Live: [{ name, kind: 'drum' | 'chrom', pads: [...], group }], en el orden del primer pad.
     drum: Drum Rack; con canal, cada pad su nota desde 36 (C1) en orden de pad; sin canal («Banco X»), la nota de la rejilla de la SP.
     chrom: un pad tocado en cromático, pista Sampler (nota 60 = tono del pad). */
  M.liveTracks = function (P, opts) {
    var buses = !!(opts && opts.buses);
    var pads = P.pads.filter(M.hasSound).slice().sort(function (a, b) { return M.cmpId(a.id, b.id); });
    var groups = {}, order = [], out = [];
    pads.forEach(function (p) {
      var g = M.cleanGroup(p.group), key = g ? 'g:' + g : 'b:' + p.bank;
      if (!groups[key]) { groups[key] = { key: key, group: g, bank: g ? null : p.bank, pads: [] }; order.push(groups[key]); }
      groups[key].pads.push(p);
    });
    if (buses) {     // buses de efectos de la SP: los pads de un canal o banco van a una pista por bus (DRY, BUS 1, BUS 2)
      var res = [];
      order.forEach(function (G) {
        var by = {};
        G.pads.forEach(function (p) { (by[M.busOf(p)] = by[M.busOf(p)] || []).push(p); });
        var ks = Object.keys(by).map(Number).sort();
        if (!ks.length) { G.bus = 0; res.push(G); return; }
        ks.forEach(function (b) { res.push({ key: G.key + ':' + b, group: G.group, bank: G.bank, pads: by[b], bus: b, gfirst: G.pads[0].id }); });
      });
      order = res;
      order.forEach(function (G) { groups[G.key] = G; });
    }
    // bancos con notas de pads sin muestra (p. ej. tras «Borrar»): siguen en su pista «Banco X», como antes
    P.patterns.forEach(function (pat) {
      Object.keys(pat.clips).forEach(function (b) {
        if (b.length !== 1 || groups['b:' + b]) return;
        var orphan = (pat.clips[b] || []).some(function (n) { var i = M.padIndexFromNote(n.k), q = i >= 0 && P.padById[M.padLabel(b, i)]; return !(q && M.hasSound(q)); });
        if (orphan && !order.some(function (G) { return G.key.indexOf('b:' + b) === 0; })) { groups['b:' + b] = { key: 'b:' + b, group: '', bank: b, pads: [], bus: 0 }; order.push(groups['b:' + b]); }
      });
    });
    order.forEach(function (G) {
      var n0 = out.length, sfx = buses ? ' · ' + M.BUS_NAMES[G.bus | 0] : '';
      var drums = G.pads.filter(function (p) { return !p.chromatic; }), chrom = G.pads.filter(function (p) { return p.chromatic; });
      var split = G.group && P.groupOpts && P.groupOpts[G.group] && P.groupOpts[G.group].split;
      function nm(p) { return p.id + ' ' + String(p.name || '').replace(/["·]/g, '').trim().slice(0, 24); }
      if (G.group) {
        if (split) drums.forEach(function (p) { out.push({ name: G.group + ' · ' + nm(p), kind: 'drum', pads: [p], group: G.group, noteOf: function () { return 36; }, first: p.id }); });
        else if (drums.length) out.push({ name: G.group, kind: 'drum', pads: drums, group: G.group, noteOf: (function (list) { return function (p) { return 36 + list.indexOf(p); }; })(drums), first: drums[0].id });
        chrom.forEach(function (p) { out.push({ name: G.group + ' · ' + nm(p), kind: 'chrom', pads: [p], group: G.group, first: p.id }); });
      } else {
        if (drums.length || !G.pads.length) out.push({ name: 'Banco ' + G.bank, kind: 'drum', pads: drums, group: '', bank: G.bank, noteOf: function (p) { return M.padNote(p.index); }, first: drums.length ? drums[0].id : G.bank + '01' });
        chrom.forEach(function (p) { out.push({ name: nm(p) + ' (cromático)', kind: 'chrom', pads: [p], group: '', first: p.id }); });
      }
      for (var q = n0; q < out.length; q++) { out[q].bus = buses ? (G.bus | 0) : null; out[q].gfirst = G.gfirst || out[q].first; if (sfx) out[q].name += sfx; }
    });
    // primero los canales (en el orden de su primer pad); después, como siempre, los bancos y luego los pads cromáticos sin canal
    function rank(T) { return T.group ? 0 : T.kind === 'drum' ? 1 : 2; }
    out.sort(function (a, b) { return rank(a) - rank(b) || (buses && a.kind === 'drum' && b.kind === 'drum' ? M.cmpId(a.gfirst, b.gfirst) || (a.bus | 0) - (b.bus | 0) : 0) || M.cmpId(a.first, b.first) || (a.bus | 0) - (b.bus | 0); });
    var seen = {};      // las notas de pads sin muestra de un banco van solo a su primera pista «Banco X»
    out.forEach(function (T) { if (T.bank && T.kind === 'drum') { T.orphans = !seen[T.bank]; seen[T.bank] = true; } });
    return out;
  };

  /* Notas de un pad en todos los patrones (las de su pista de banco con su nota, o su pista cromática) */
  M.padNotes = function (P, id) {
    var pad = P.padById[id], k = M.padNote(Number(id.slice(1)) - 1), out = [];
    P.patterns.forEach(function (pat) {
      var l = pad && pad.chromatic ? (pat.clips[id] || []) : (pat.clips[id[0]] || []).filter(function (n) { return n.k === k; });
      if (l.length) out.push({ pat: pat, notes: l });
    });
    return out;
  };
  /* Copiar un pad en otro: muestra y ajustes (también CHROMATIC y canal) y, si se pide, también su secuencia
     (sus notas se duplican en el pad nuevo, en todos los patrones) */
  M.copyPad = function (P, fromId, toId, withNotes) {
    var a = P.padById[fromId]; if (!a || fromId === toId) return null;
    var src = withNotes ? M.padNotes(P, fromId) : [];
    var b = M.duplicatePad(P, fromId, toId); if (!b) return null;
    b.chromatic = !!a.chromatic;
    src.forEach(function (x) {
      var pat = x.pat, copy = x.notes.map(function (n) { var c = { t: n.t, d: n.d, v: n.v, k: n.k }; if (n.x) c.x = n.x; if (n.b3) c.b3 = n.b3; return c; });
      if (b.chromatic) pat.clips[toId] = (pat.clips[toId] || []).concat(copy);
      else { var k = M.padNote(b.index); pat.clips[b.bank] = (pat.clips[b.bank] || []).concat(copy.map(function (n) { n.k = k; return n; })); }
    });
    M.tracks(P);
    return b;
  };
  /* Mover (o intercambiar) un pad. withNotes (por defecto sí): sus notas van con él; si no, se quedan en el hueco de antes */
  M.movePad = function (P, fromId, toId, exchange, withNotes) {
    var a = P.padById[fromId], b = P.padById[toId];
    if (!a || fromId === toId) return;
    if (withNotes === false) {
      function relabel0(pad, id) { delete P.padById[pad.id]; pad.id = id; pad.bank = id[0]; pad.index = Number(id.slice(1)) - 1; P.padById[id] = pad; }
      if (b && !exchange) M.removePad(P, toId);
      if (b && exchange) relabel0(b, '__tmp');
      relabel0(a, toId);
      if (b && exchange) relabel0(b, fromId);
      P.pads.sort(function (x, y) { return M.cmpId(x.id, y.id); });
      M.tracks(P);
      return;
    }
    function noteOf(id) { return M.padNote(Number(id.slice(1)) - 1); }
    function relabel(pad, id) { delete P.padById[pad.id]; pad.id = id; pad.bank = id[0]; pad.index = Number(id.slice(1)) - 1; P.padById[id] = pad; }
    // notas: se sacan las de los dos pads y se vuelven a poner cambiadas
    P.patterns.forEach(function (pat) {
      var na = [], nb = [];
      [[fromId, na], [toId, nb]].forEach(function (x) {
        var id = x[0], pad = P.padById[id];
        if (pad && pad.chromatic) { (pat.clips[id] || []).forEach(function (n) { x[1].push(n); }); delete pat.clips[id]; }
        else {
          var k = noteOf(id), list = pat.clips[id[0]] || [];
          pat.clips[id[0]] = list.filter(function (n) { if (n.k === k) { x[1].push(n); return false; } return true; });
        }
      });
      function put(notes, id, chrom) {
        if (!notes.length) return;
        if (chrom) pat.clips[id] = (pat.clips[id] || []).concat(notes);
        else { var k = noteOf(id); pat.clips[id[0]] = (pat.clips[id[0]] || []).concat(notes.map(function (n) { return { t: n.t, d: n.d, v: n.v, k: k }; })); }
      }
      put(na, toId, a.chromatic);
      if (b && exchange) put(nb, fromId, b.chromatic);
    });
    if (b && !exchange) M.removePad(P, toId);
    if (b && exchange) { relabel(b, '__tmp'); }
    relabel(a, toId);
    if (b && exchange) relabel(b, fromId);
    P.pads.sort(function (x, y) { return M.cmpId(x.id, y.id); });
    M.tracks(P);
  };

  // ---------- WAV ----------
  M.parseWav = function (u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    function str(o) { return String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]); }
    if (u8.length < 44 || str(0) !== 'RIFF' || str(8) !== 'WAVE') return null;
    var o = 12, fmt = null, data = null;
    while (o + 8 <= u8.length) {
      var id = str(o), n = dv.getUint32(o + 4, true);
      if (id === 'fmt ') fmt = { format: dv.getUint16(o + 8, true), ch: dv.getUint16(o + 10, true), sr: dv.getUint32(o + 12, true), bits: dv.getUint16(o + 22, true) };
      else if (id === 'data') { data = { at: o + 8, n: Math.min(n, u8.length - o - 8) }; break; }
      o += 8 + n + (n & 1);
    }
    if (!fmt || !data) return null;
    return { sr: fmt.sr, ch: fmt.ch, bits: fmt.bits, format: fmt.format, frames: Math.floor(data.n / (fmt.ch * fmt.bits / 8)), dataAt: data.at };
  };
  // canales Float32 → WAV PCM 16 bit
  M.encodeWav16 = function (chans, sr) {
    var nc = chans.length, n = chans[0].length, out = new Uint8Array(44 + n * nc * 2), dv = new DataView(out.buffer);
    function s(o, t) { for (var i = 0; i < t.length; i++) out[o + i] = t.charCodeAt(i); }
    s(0, 'RIFF'); dv.setUint32(4, 36 + n * nc * 2, true); s(8, 'WAVE'); s(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true); dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true); s(36, 'data'); dv.setUint32(40, n * nc * 2, true);
    var o = 44;
    for (var i = 0; i < n; i++) for (var c = 0; c < nc; c++) { var v = chans[c][i]; v = v > 1 ? 1 : v < -1 ? -1 : v || 0; dv.setInt16(o, Math.round(v < 0 ? v * 32768 : v * 32767), true); o += 2; }
    return out;
  };
  // decodifica a la frecuencia original (sin remuestrear) → AudioBuffer
  M.decode = async function (u8, sr) {
    var info = M.parseWav(u8);
    var rate = (info && info.sr) || sr || 48000;
    var ctx = new OfflineAudioContext(1, 1, rate);
    var ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
    return await ctx.decodeAudioData(ab);
  };

  /* Pone una muestra en un pad desde un AudioBuffer (o {channels:[Float32Array], sampleRate}). Máximo 2 canales. */
  M.setPadAudio = function (pad, buf, name) {
    var nc = Math.min(2, buf.numberOfChannels || buf.channels.length), chans = [];
    for (var c = 0; c < nc; c++) chans.push(buf.getChannelData ? buf.getChannelData(c) : buf.channels[c]);
    var sr = buf.sampleRate;
    pad.data = M.encodeWav16(chans, sr);
    pad.sr = sr; pad.ch = nc; pad.frames = chans[0].length;
    pad.start = 0; pad.end = pad.frames; pad.loopTop = 0;
    if (name != null) pad.name = String(name).slice(0, 23);
    pad.wav = pad.id + '_' + M.cleanName(pad.name || pad.id) + '.wav';
    pad.buf = null; pad.revBuf = null; pad.bufErr = null;
  };
  /* Cargar un archivo de audio cualquiera (WAV, AIFF, MP3, FLAC… lo que decodifique el navegador) en un pad */
  M.loadFileIntoPad = async function (P, id, file) {
    var ab = await file.arrayBuffer();
    var ctx = new OfflineAudioContext(1, 1, 48000);
    var info = M.parseWav(new Uint8Array(ab));
    if (info && info.sr) ctx = new OfflineAudioContext(1, 1, info.sr);       // WAV: se conserva su frecuencia
    var buf = await ctx.decodeAudioData(ab.slice(0));
    if (!buf.length) throw new Error('El archivo no tiene audio');
    var pad = P.padById[id] || M.newPad(P, id);
    M.setPadAudio(pad, buf, String(file.name || 'muestra').replace(/\.[^.]+$/, ''));
    M.tracks(P);
    return pad;
  };

  // ---------- operaciones de muestra (las mismas que la SP: recortar y normalizar) ----------
  M.truncate = function (pad) {
    var b = pad.buf; if (!b) throw new Error('La muestra aún no está cargada');
    var s = Math.max(0, pad.start | 0), e = Math.min(pad.frames, pad.end | 0); if (!(e > s)) throw new Error('El inicio y el final no dejan nada');
    var chans = []; for (var c = 0; c < b.numberOfChannels && c < 2; c++) chans.push(b.getChannelData(c).slice(s, e));
    var lt = Math.max(0, (pad.loopTop | 0) - s);
    pad.data = M.encodeWav16(chans, pad.sr); pad.frames = e - s; pad.start = 0; pad.end = pad.frames; pad.loopTop = Math.min(lt, pad.frames - 1);
    pad.buf = null; pad.revBuf = null;
  };
  M.normalize = function (pad) {
    var b = pad.buf; if (!b) throw new Error('La muestra aún no está cargada');
    var peak = 0, chans = [];
    for (var c = 0; c < b.numberOfChannels && c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < d.length; i++) { var a = Math.abs(d[i]); if (a > peak) peak = a; } }
    if (!(peak > 1e-6)) throw new Error('La muestra está en silencio');
    var g = 0.999 / peak;
    for (var c2 = 0; c2 < b.numberOfChannels && c2 < 2; c2++) { var src = b.getChannelData(c2), o = new Float32Array(src.length); for (var j = 0; j < src.length; j++) o[j] = src[j] * g; chans.push(o); }
    pad.data = M.encodeWav16(chans, pad.sr); pad.buf = null; pad.revBuf = null;
    return 20 * Math.log10(g);
  };
  M.clearPad = function (P, pad) {          // borrar la muestra (el pad queda vacío)
    pad.data = null; pad.frames = 0; pad.buf = null; pad.revBuf = null; pad.wav = null; pad.name = '';
    if (pad.chromatic) M.setChromatic(P, pad, false);
    M.removePad(P, pad.id); M.tracks(P);
  };

  // ---------- archivo propio de la app (.splive = zip con project.json + samples/*.wav) ----------
  var PADKEYS = ['id', 'name', 'wav', 'sr', 'ch', 'frames', 'start', 'end', 'loopTop', 'gate', 'loop', 'reverse', 'pingpong', 'attack', 'hold', 'release', 'bus', 'vinyl', 'group', 'level', 'pan', 'pitch', 'fine', 'mute', 'chromatic', 'spRaw', 'color', 'stretch', 'bpm', 'key'];
  M.toJSON = function (P) {
    return {
      app: SPL.app, machine: SPL.MACHINE.id, padOrder: SPL.MACHINE.padOrder || 'top', format: 2, version: SPL.version, saved: new Date().toISOString(), name: P.name, origin: P.origin || '',
      warnings: P.warnings || [],
      pads: P.pads.filter(M.hasSound).map(function (p) { var o = {}; PADKEYS.forEach(function (k) { o[k] = p[k]; }); return o; }),
      patterns: P.patterns.map(function (p) { var o = { id: p.id, bpm: p.bpm, tsNum: p.tsNum, tsDen: p.tsDen, beats: p.beats, clips: p.clips }; if (p.plug) o.plug = p.plug; return o; }),
      plugins: P.plugins && P.plugins.length ? P.plugins : undefined,
      groupOpts: P.groupOpts || {},
      tempo: M.ensureTempo(P), bankLabels: P.bankLabels || undefined, mpc: P.mpc || undefined
    };
  };
  M.saveZip = async function (P) {
    var z = new JSZip(), j = M.toJSON(P), used = {};
    P.pads.filter(M.hasSound).forEach(function (p, i) {
      var nm = p.wav || (p.id + '.wav'); if (used[nm]) nm = p.id + '_' + i + '.wav'; used[nm] = 1; j.pads[i].wav = nm;
      z.file('samples/' + nm, p.data);
    });
    if (P.pictures && SPL.screens) SPL.screens.NAMES.forEach(function (n) { z.file('pictures/' + n + '.bmp', SPL.screens.encode(P.pictures[n])); });
    z.file('project.json', JSON.stringify(j, null, 1));
    return await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 }, mimeType: 'application/zip' });
  };
  M.isNativeZip = function (zip) { return !!zip.file('project.json'); };
  M.fromZip = async function (zip) {
    var j = JSON.parse(await zip.file('project.json').async('string'));
    if (j.app !== 'SP Live Head' && j.app !== 'MPC-Head') throw new Error('Este project.json no es de SP Live Head ni de MPC-Head.');
    var P = { v: 2, name: j.name || 'Proyecto', origin: j.origin || '', pads: [], padById: {}, patterns: [], tracks: [], warnings: j.warnings || [] };
    // escala de los niveles: la de la app que lo guardó (MPC-Head = MPC; SP Live Head y los antiguos = SP)
    P.levelScale = j.machine === 'mpc' || (!j.machine && j.app === 'MPC-Head') ? 'mpc' : 'sp';
    // números de pad de la app que lo guardó (MPC-Head = pad 1 abajo); sus notas ya van por sitio (nota 36 = abajo a la izquierda)
    P.padOrder = j.padOrder || (P.levelScale === 'mpc' ? 'bottom' : 'top'); P.notesByPlace = true;
    for (var i = 0; i < (j.pads || []).length; i++) {
      var q = j.pads[i], pad = M.newPad(P, q.id);
      PADKEYS.forEach(function (k) { if (q[k] !== undefined) pad[k] = q[k]; });
      if (q.mode && q.gate === undefined) { pad.gate = q.mode === 'gate'; pad.loop = q.mode === 'loop'; }   // primeros .splive de prueba
      var f = zip.file('samples/' + q.wav);
      if (f) pad.data = await f.async('uint8array'); else { pad.bufErr = 'Falta ' + q.wav; P.warnings.push('Falta la muestra ' + q.wav + ' del pad ' + q.id); }
    }
    (j.patterns || []).forEach(function (q) { var o = { id: q.id, bpm: q.bpm, tsNum: q.tsNum, tsDen: q.tsDen, beats: q.beats, clips: q.clips || {} }; if (q.plug) o.plug = q.plug; P.patterns.push(o); });
    if (j.plugins) P.plugins = j.plugins;   // pistas de BassHead (de Melodee): sus notas van en pattern.plug
    P.groupOpts = j.groupOpts || {};
    // Hasta la 26.12.19 las teclas de CHROMATIC leídas de la SP salían 4 semitonos altas (b3 − 137 en vez de b3 − 141)
    (function () {
      var v = String(j.version || '0').split('.').map(Number), old = (v[0] || 0) * 1e4 + (v[1] || 0) * 100 + (v[2] || 0) < 261220;
      var ch = (j.pads || []).filter(function (q) { return q.chromatic; }).map(function (q) { return q.id; });
      if (old && j.origin === 'SP-404MK2' && ch.length && (j.patterns || []).some(function (q) { return ch.some(function (id) { return q.clips && q.clips[id] && q.clips[id].length; }); }))
        P.warnings.push('Proyecto leído de la SP con una versión anterior a la 26.12.20: las notas de ' + ch.join(', ') + ' (CHROMATIC) pueden estar 4 semitonos más altas de lo que suena en la SP. Para tenerlas bien, vuelve a abrirlo desde la SP o desde su zip.');
    })();
    if (j.tempo && j.tempo.banks) { P.tempo = { banks: j.tempo.banks.slice(0, 10), project: j.tempo.project || 90, sel: j.tempo.sel === 'project' ? 'project' : 'bank' }; if (j.tempo.pats) P.tempo.pats = j.tempo.pats; }
    if (j.bankLabels) P.bankLabels = j.bankLabels;
    if (j.mpc) P.mpc = j.mpc;
    if (SPL.screens && zip.file('pictures/startup_1.bmp')) {           // pantallas de la SP (26.12.77)
      try { var pic = {}; for (var pi = 0; pi < SPL.screens.NAMES.length; pi++) { var pf = zip.file('pictures/' + SPL.screens.NAMES[pi] + '.bmp'); pic[SPL.screens.NAMES[pi]] = pf ? SPL.screens.decode(await pf.async('uint8array')) : new Uint8Array(8192); } P.pictures = pic; }
      catch (e) { P.warnings.push('Las pantallas guardadas no se pueden leer: ' + e.message); }
    }
    M.ensureTempo(P);
    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    if (!P.patterns.length) M.newPattern(P, 'A01', null);
    M.tracks(P);
    return P;
  };
})();

/* ===== koala.js (SP Live Head / MPC-Head) ===== */
/* SP Live Head / MPC-Head · koala.js (común) — proyectos de Koala Sampler (.koala) → modelo de la app.
 *
 * Un .koala es un zip (lo mismo que exportan SampledHead App y CrazyHead; comprobado con «SAMPLED HEAD IS BACK-1» del usuario,
 * Koala 2.0.33 para Android):
 *   song.json              nombre, versión, pad elegido…
 *   sequence.json          bpm, beatsPerBar, swing y 32 secuencias: sequences[i].noteSequence.pattern = { numBars, notes[] }
 *                          nota = { num (pad 0–63), timeOffset (4096 por negra: 16 384 por compás de 4/4), start (0), length
 *                          (mismas unidades), vel (0–127), pitch (semitonos), chance (0–1), subPad (−1), pan }
 *   sampler/sampler.json   pads[] = { pad ("0"–"63"), sampleId, label, start, end (último fotograma), vol (lineal, 1 = 0 dB),
 *                          pan (0–1, 0,5 centro), pitch (semitonos), oneshot / looping / reverse / pingpong ("true"/"false"),
 *                          loopPoint, chokeGroup (0 = ninguno), attack / release (segundos), color ("#RRGGBB"), stretching… }
 *                          y samples[] = { id, metadata }
 *   sampler/<id>.wav       la muestra de cada pad
 * Banco = pad ÷ 16 (A–D); pad 1 = el primero de Koala. La secuencia i es el patrón i de la app (A01 = 1.ª). */
(function () {
  'use strict';
  var M = SPL.model;
  var X = SPL.koala = {};
  var TPQ = 4096;                       // pulsos de Koala por negra
  var bool = function (v) { return v === true || String(v).toLowerCase() === 'true'; };
  var base = function (p) { return String(p).split('/').pop(); };

  X.is = function (names) { return names.some(function (n) { return /(^|\/)sampler\/sampler\.json$/i.test(n); }); };

  // la carpeta del proyecto dentro del zip (el que tiene sampler/sampler.json)
  function rootOf(names) {
    var j = names.filter(function (n) { return /(^|\/)sampler\/sampler\.json$/i.test(n) && !/^__MACOSX\//.test(n); })
      .sort(function (a, b) { return a.length - b.length; })[0];
    return j == null ? null : j.slice(0, j.length - 'sampler/sampler.json'.length);
  }

  /* fuente: { name, json(rel), wav(id) } */
  function sourceFromZip(zip, name) {
    var names = Object.keys(zip.files), r = rootOf(names);
    if (r == null) return null;
    var low = {}; names.forEach(function (n) { low[n.toLowerCase()] = n; });
    var file = function (rel) { var n = low[(r + rel).toLowerCase()]; return n ? zip.file(n) : null; };
    return {
      name: name,
      json: async function (rel) { var f = file(rel); if (!f) return null; return JSON.parse(await f.async('string')); },
      wav: async function (id) {
        var f = file('sampler/' + id + '.wav') || file('sampler/' + id + '.aif') || file('sampler/' + id + '.flac');
        return f ? await f.async('uint8array') : null;
      }
    };
  }
  X.sourceFromZip = sourceFromZip;

  X.decode = async function (src, opts) {
    opts = opts || {};
    SPL.step('Koala: leyendo ' + (src.name || 'proyecto'));
    var song = (await src.json('song.json')) || {}, seq = (await src.json('sequence.json')) || {}, smp = await src.json('sampler/sampler.json');
    if (!smp || !Array.isArray(smp.pads)) throw new Error('No es un proyecto de Koala (falta sampler/sampler.json).');
    var name = String(song.name || opts.name || src.name || 'Proyecto de Koala').replace(/\.koala(?:[_ ]?\(?\d+\)?)?$/i, '');
    var P = { v: 2, name: name, origin: 'Koala', padOrder: 'top', pads: [], padById: {}, patterns: [], tracks: [], warnings: [], levelScale: M.SCALE_ID };
    P.koala = { version: song.version || '', platform: song.platform || '' };
    var BANKS = M.BANKS, max = BANKS.length * 16;

    // pads
    var lost = [], missing = [], decodeErr = [], stretched = [], muted = 0, byNum = {};
    var pads = smp.pads.slice().sort(function (a, b) { return Number(a.pad) - Number(b.pad); });
    for (var i = 0; i < pads.length; i++) {
      var x = pads[i], n = Number(x.pad);
      if (!(n >= 0) || x.type && x.type !== 'sample' || x.sampleId == null) continue;
      if (n >= max) { lost.push(n + 1); continue; }
      var bytes = await src.wav(x.sampleId);
      var label = String(x.label || ('Pad ' + (n + 1))).replace(/\.(wav|aiff?|flac|mp3|ogg)$/i, '');
      if (!bytes) { missing.push(label); continue; }
      var id = M.padLabel(BANKS[n >> 4], n & 15), pad = M.newPad(P, id);
      try { M.setPadAudio(pad, await M.decode(bytes), label); }
      catch (e) { decodeErr.push(label + ' (' + (e.message || e) + ')'); M.removePad(P, id); continue; }
      var fr = pad.frames;
      pad.start = SPL.clamp(Math.round(Number(x.start) || 0), 0, Math.max(0, fr - 1));
      var en = Number(x.end); pad.end = en > 0 ? Math.min(fr, Math.round(en) + 1) : fr;      // «end» = último fotograma que suena
      if (pad.end <= pad.start) pad.end = fr;
      pad.gate = !bool(x.oneshot); pad.loop = bool(x.looping); pad.reverse = bool(x.reverse); pad.pingpong = bool(x.pingpong);
      pad.loopTop = bool(x.hasLoopPoint) && Number(x.loopPoint) >= 0 ? SPL.clamp(Math.round(Number(x.loopPoint)), pad.start, Math.max(pad.start, pad.end - 1)) : pad.start;
      var vol = Number(x.vol); vol = isFinite(vol) ? vol : 1;
      pad.level = vol <= 0 ? 0 : M.dbLevel(20 * Math.log10(vol));
      var pn = Number(x.pan); pad.pan = isFinite(pn) ? SPL.clamp(Math.round((pn - 0.5) * 100), -50, 50) : 0;
      var pt = Number(x.pitch) || 0; pad.pitch = SPL.clamp(Math.round(pt), -24, 24); pad.fine = SPL.clamp(Math.round((pt - Math.round(pt)) * 100), -99, 99);
      var cg = Number(x.chokeGroup) || 0; pad.mute = cg > 0 ? cg : 0;
      pad.attack = SPL.clamp(Math.round((Number(x.attack) || 0) / 3 * 127), 0, 127);
      pad.release = SPL.clamp(Math.round((Number(x.release) || 0) / 3 * 127), 0, 127);
      var col = /^#?([0-9a-f]{6})$/i.exec(String(x.color || '')); if (col) pad.color = parseInt(col[1], 16);
      if (bool(x.stretching) && Number(x.stretchLength) > 0) { pad.stretch = { beats: Math.round(Number(x.stretchLength) * 100) / 100 }; stretched.push(id); }
      if (bool(x.muted)) muted++;
      pad.koala = { pad: n, sampleId: x.sampleId };
      byNum[n] = pad;
    }

    // secuencias → patrones (la i es el patrón i: A01…B16)
    var bpm = SPL.clamp(Number(seq.bpm) || 120, 20, 300), num = SPL.clamp(Number(seq.beatsPerBar) || 4, 1, 16);
    var S = Array.isArray(seq.sequences) ? seq.sequences : [], orphan = 0, tuned = {}, chance = 0, subPads = 0, autom = 0, offStart = 0;
    for (var q = 0; q < S.length && q < max; q++) {
      var s = S[q], pat0 = s && s.noteSequence && s.noteSequence.pattern, notes = pat0 && Array.isArray(pat0.notes) ? pat0.notes : [];
      if (s && s.parameterSequences && Object.keys(s.parameterSequences).length) autom++;
      if (!notes.length) continue;
      var bars = Math.max(1, Number(pat0.numBars) || 1), beats = bars * num, len = beats * TPQ;
      var pid = M.padLabel(BANKS[q >> 4], q & 15);
      var pat = { id: pid, bpm: Math.round(bpm * 100) / 100, tsNum: num, tsDen: 4, beats: beats, clips: {} };
      notes.forEach(function (e) {
        var pad = byNum[Number(e.num)]; if (!pad) { orphan++; return; }
        var tk = (Number(e.timeOffset) || 0); if (Number(e.start)) offStart++;
        tk = ((tk % len) + len) % len;
        var p = Number(e.pitch) || 0; if (p) tuned[pad.id] = 1;
        if (Number(e.chance) < 1) chance++;
        if (Number(e.subPad) >= 0) subPads++;
        (pat.clips[pad.id] = pat.clips[pad.id] || []).push({ t: tk / TPQ, d: Math.max(1, Number(e.length) || TPQ / 4) / TPQ, v: SPL.clamp(Math.round(Number(e.vel) || 100), 1, 127), k: M.padNote(pad.index), _p: Math.round(p) });
      });
      P.patterns.push(pat);
    }
    // notas con tono → pad cromático; las demás, al banco
    P.patterns.forEach(function (pat) {
      Object.keys(pat.clips).forEach(function (padId) {
        var list = pat.clips[padId], pad = P.padById[padId];
        if (tuned[padId]) { pad.chromatic = true; list.forEach(function (nt) { nt.k = SPL.clamp(60 + nt._p, 0, 127); }); }
        list.forEach(function (nt) { delete nt._p; });
      });
      Object.keys(pat.clips).forEach(function (padId) {
        var pad = P.padById[padId]; if (!pad || pad.chromatic) return;
        pat.clips[pad.bank] = (pat.clips[pad.bank] || []).concat(pat.clips[padId]); delete pat.clips[padId];
      });
      Object.keys(pat.clips).forEach(function (k) { pat.clips[k].sort(function (a, b) { return a.t - b.t || a.k - b.k; }); });
    });

    var W = P.warnings;
    if (lost.length) W.push(lost.length + ' pad(s) de Koala no caben en los ' + BANKS.length + ' bancos de la app: ' + lost.slice(0, 8).join(', ') + '.');
    if (missing.length) W.push('Faltan las muestras de ' + missing.length + ' pad(s): ' + missing.slice(0, 6).join(', ') + '.');
    if (decodeErr.length) W.push('No se pudieron leer: ' + decodeErr.join(', '));
    if (stretched.length) W.push('Pads con «Stretch» de Koala (' + stretched.join(', ') + '): pasan con STRETCH (se estiran al tempo; a Ableton con Warp; a la SP y la MPC, consolidados).');
    if (Object.keys(tuned).length) W.push(Object.keys(tuned).length + ' pad(s) tocados con tono por nota pasan a cromático.');
    if (orphan) W.push(orphan + ' nota(s) de pads sin sonido se han quitado.');
    if (chance) W.push(chance + ' nota(s) con probabilidad: aquí suenan siempre.');
    if (subPads) W.push(subPads + ' nota(s) de sub-pads (chop) de Koala: suenan con el pad entero.');
    if (autom) W.push('La automatización de ' + autom + ' secuencia(s) de Koala no se carga.');
    if (offStart) W.push(offStart + ' nota(s) con «start» distinto de 0 (sin confirmar qué significa): se usa su posición en la rejilla.');
    if (muted) W.push(muted + ' pad(s) silenciados en el mezclador de Koala: aquí suenan.');
    if (Number(seq.swing) > 0.01) W.push('El swing de Koala no se aplica a las notas.');
    W.push('Efectos de Koala (FX, EQ, buses, tono «tone») no se pasan.');

    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    var t = Math.round(bpm * 100) / 100;
    P.tempo = { banks: BANKS.map(function () { return t; }), project: t, sel: 'bank', pats: {} };
    P.patterns.forEach(function (pt) { P.tempo.pats[pt.id] = pt.bpm; });
    if (!P.patterns.length) { M.newPattern(P, 'A01', { bpm: t, tsNum: num, tsDen: 4 }); W.push('El proyecto no tiene secuencias con notas: se ha creado A01 vacío.'); }
    M.tracks(P);
    SPL.step('Koala: ' + P.pads.length + ' pad(s), ' + P.patterns.length + ' secuencia(s), ' + t + ' BPM');
    return P;
  };

  SPL.formats.koala = {
    label: 'Koala', single: /\.koala(?:[_ ]?\(?\d+\)?)?$/i,
    fromZip: async function (zip, name) {
      var names = Object.keys(zip.files), src = sourceFromZip(zip, String(name || '').replace(/\.(zip|koala(?:[_ ]?\(?\d+\)?)?)$/i, ''));
      if (!src) {                                                  // un zip con un .koala dentro
        var k = names.filter(function (n) { return /\.koala(?:[_ ]?\(?\d+\)?)?$/i.test(n) && !/^__MACOSX\//.test(n); })[0];
        if (!k) return null;
        src = sourceFromZip(await JSZip.loadAsync(await zip.file(k).async('uint8array')), base(k).replace(/\.koala(?:[_ ]?\(?\d+\)?)?$/i, ''));
        if (!src) return null;
      }
      return await X.decode(src, { name: src.name });
    },
    fromFiles: async function (items, name) {
      var one = items.length === 1 && /\.koala(?:[_ ]?\(?\d+\)?)?$/i.test(items[0].name || '');
      if (one) {
        var z = await JSZip.loadAsync(await items[0].arrayBuffer()), src = sourceFromZip(z, items[0].name.replace(/\.koala(?:[_ ]?\(?\d+\)?)?$/i, ''));
        if (!src) throw new Error('«' + items[0].name + '» no es un proyecto de Koala.');
        return await X.decode(src, { name: src.name });
      }
      // la carpeta de un .koala descomprimido
      var paths = items.map(function (f) { return f.webkitRelativePath || f.name; });
      var r = rootOf(paths), byPath = {}, byName = {};
      items.forEach(function (f, i) { byPath[paths[i].toLowerCase()] = f; byName[base(paths[i]).toLowerCase()] = byName[base(paths[i]).toLowerCase()] || f; });
      if (r == null && !(byName['sampler.json'] && byName['sequence.json'])) return null;          // sin rutas (algunos navegadores): por el nombre
      var get = function (rel) { return r != null ? byPath[(r + rel).toLowerCase()] : byName[base(rel).toLowerCase()]; };
      return await X.decode({
        name: ((r || '').replace(/\/$/, '').split('/').pop() || name || 'Koala'),
        json: async function (rel) { var f = get(rel); return f ? JSON.parse(await f.text()) : null; },
        wav: async function (id) { var f = get('sampler/' + id + '.wav'); return f ? new Uint8Array(await f.arrayBuffer()) : null; }
      }, {});
    }
  };
})();

/* ===== mpc.js (SP Live Head / MPC-Head) ===== */
/* Proyectos de la Akai MPC Sample (.xpj) ⇄ modelo de la app. COMÚN a MPC-Head y SP Live Head (se edita en sp-live-head).
 *
 * Formato (ellic-core de Melodee, MIT: src/melodee/shell/mpc_project.cpp, y la plantilla de un proyecto real que usa la
 * SampledHead App): el .xpj es gzip (a veces varios miembros seguidos) de 5 líneas de cabecera («ACVS», versión,
 * «SerialisableProjectData», «json», plataforma) y un JSON cuyo «data» tiene:
 *   tracks[]  · cada pista: name, program{type (0 batería, 1 keygroup, 6 audio, 8 submix, 9 salidas), mixable, padNoteMap.noteForPad
 *               {valueN: nota del pad N}, drum.instruments[128] (un instrumento por pad, sus capas en layersv[])}
 *   sequences[] · {key: n.º de secuencia 0–127, value: {name, bpm, lengthBars | lengthPulses, timeSignatureTrack, trackClipMaps:
 *               [[{key: nombre de la pista, value: {eventList: {events: [{type: 3 = nota, time (960 por negra), note: {note,
 *               velocity 0–1, length}}]}}}]]}}
 *   masterTempoEnabled, masterTempo, currentSequence.
 * Las muestras están en «<nombre>_[ProjectData]/» al lado del .xpj.
 *
 * En la app: cada pista de batería ocupa tantos bancos A–J como bancos A–H de la MPC use (pads con muestra o con notas).
 * Con una sola pista los bancos se llaman igual que en la MPC; con varias, «KIT 2 · A»… (P.bankLabels). Cada secuencia n es el
 * patrón de la casilla n (secuencia 1 = A01, 17 = B01) con su tempo. P.mpc guarda de dónde sale cada cosa (para volver a escribir).
 */
(function () {
  'use strict';
  var SPL = window.SPL, M = SPL.model;
  var X = SPL.mpc = {};
  var PPQ = 960, NOTE = 3;
  var MPC_BANKS = 'ABCDEFGH';

  function num(o, k, d) { var v = o ? o[k] : undefined; if (v === undefined || v === null || v === '') return d; var n = Number(v); return isFinite(n) ? n : d; }
  function flag(o, k, d) { var v = o ? o[k] : undefined; return v === undefined || v === null ? d : !!v; }
  function val0(o, d) { return num(o, 'value0', d); }

  /* ---------- el archivo ---------- */
  async function gunzipOne(u8) {
    var s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  /* Uno o varios miembros gzip seguidos (los kits y demos de fábrica: la cabecera en uno y el JSON en otro); o texto sin comprimir */
  X.fileText = async function (u8) {
    if (!(u8[0] === 0x1f && u8[1] === 0x8b)) return new TextDecoder('utf-8').decode(u8);
    var parts = [], start = 0, guard = 0;
    while (start + 18 <= u8.length && guard++ < 16) {
      var next = 0;
      for (var k = start + 18; k + 2 < u8.length; k++) if (u8[k] === 0x1f && u8[k + 1] === 0x8b && u8[k + 2] === 8) {
        // un miembro acaba con su tamaño (4 bytes): solo es un corte si el siguiente empieza justo después
        try { await gunzipOne(u8.subarray(start, k)); next = k; break; } catch (e) { }
      }
      var member = await gunzipOne(next ? u8.subarray(start, next) : u8.subarray(start));
      parts.push(member);
      if (!next) break;
      start = next;
    }
    var n = 0; parts.forEach(function (p) { n += p.length; });
    var all = new Uint8Array(n), o = 0; parts.forEach(function (p) { all.set(p, o); o += p.length; });
    return new TextDecoder('utf-8').decode(all);
  };
  X.readDoc = async function (u8) {
    var text = await X.fileText(u8), lines = [], at = 0;
    for (var i = 0; i < 5; i++) { var e = text.indexOf('\n', at); if (e < 0) throw new Error('No es un proyecto de la MPC (.xpj): falta la cabecera'); lines.push(text.slice(at, e).replace(/\r$/, '')); at = e + 1; }
    if (lines[0] !== 'ACVS' || lines[2].indexOf('Serialisable') !== 0 || lines[3] !== 'json') throw new Error('No es un proyecto de la MPC (.xpj): cabecera «' + lines[0] + ' · ' + lines[2] + '»');
    var j = JSON.parse(text.slice(at));
    if (!j || !j.data) throw new Error('El proyecto de la MPC no tiene datos');
    return { head: lines, data: j.data, json: j };
  };
  X.isMelodee = function (u8) { return u8 && u8.length > 8 && String.fromCharCode.apply(null, u8.subarray(0, 8)) === 'MELODEE1'; };

  /* ---------- fuentes: zip, carpeta, archivos sueltos, la MPC (Melodee) ----------
     src = { name, xpj: Uint8Array, getSample: async (rutaEnProjectData) → Uint8Array | null, where } */
  function base(p) { return String(p || '').replace(/\\/g, '/').split('/').pop(); }
  function lower(p) { return String(p || '').toLowerCase(); }
  /* Proyecto de Melodee: «<nombre>.mldp» y sus muestras (en la tarjeta: «Melodee/Projects/<nombre> Samples/», o donde diga
     la ruta de cada muestra). files = [{ path (relativa a la carpeta del .mldp), get }]; se busca por ruta desde la tarjeta,
     por «<nombre> Samples/<archivo>» y por el nombre del archivo. */
  function melodeeSource(stem, where, mldp, files) {
    var byRel = {}, byName = {}, inSamples = {}, sdir = lower(stem + ' Samples/');
    files.forEach(function (f) {
      var l = lower(f.path.replace(/\\/g, '/')), b = lower(base(l));
      byRel[l] = f; if (l.indexOf(sdir) >= 0) inSamples[b] = f; if (!byName[b]) byName[b] = f;
    });
    return {
      name: stem, where: where, mldp: mldp,
      getSample: async function (cardPath) {
        var l = lower(String(cardPath).replace(/\\/g, '/')), b = lower(base(l)), f = null;
        Object.keys(byRel).some(function (k) { if (l === k || (l.length > k.length && l.slice(-k.length - 1) === '/' + k)) { f = byRel[k]; return true; } return false; });
        f = f || inSamples[b] || byName[b];
        return f ? await f.get() : null;
      }
    };
  }
  X.melodeeSource = melodeeSource;
  X.sourceFromZip = function (zip) {
    var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
    var xpjs = names.filter(function (n) { return /\.xpj$/i.test(n) && !/\/\._/.test('/' + n); });
    if (!xpjs.length) {
      var mls = names.filter(function (n) { return /\.mldp$/i.test(n) && !/\/\._/.test('/' + n) && !/^__MACOSX\//.test(n); });
      if (!mls.length) return null;
      var ml = mls.sort(function (a, b) { return a.split('/').length - b.split('/').length; })[0];
      var mstem = base(ml).replace(/\.mldp$/i, ''), mdir = ml.slice(0, ml.length - base(ml).length);
      var real = names.filter(function (n) { return !/^__MACOSX\//.test(n) && !/\/\._/.test('/' + n); });
      return melodeeSource(mstem, 'zip', function () { return zip.file(ml).async('uint8array'); }, real.map(function (n) {
        return { path: n.slice(n.indexOf(mdir) === 0 ? mdir.length : 0), get: function () { return zip.file(n).async('uint8array'); } };
      }));
    }
    var xp = xpjs.sort(function (a, b) { return a.split('/').length - b.split('/').length; })[0];
    var stem = base(xp).replace(/\.xpj$/i, ''), dir = xp.slice(0, xp.length - base(xp).length);
    var dataDir = lower(dir + stem + '_[ProjectData]/');
    var byPath = {}, byName = {};
    names.forEach(function (n) { var l = lower(n); if (l.indexOf(dataDir) === 0) byPath[l.slice(dataDir.length)] = n; if (!byName[lower(base(n))]) byName[lower(base(n))] = n; });
    return {
      name: stem, where: 'zip',
      xpj: function () { return zip.file(xp).async('uint8array'); },
      getSample: async function (p) {
        var k = byPath[lower(String(p).replace(/\\/g, '/'))] || byPath[lower(base(p))] || byName[lower(base(p))];
        return k ? await zip.file(k).async('uint8array') : null;
      }
    };
  };
  X.sourceFromFiles = function (items) {
    items = Array.prototype.slice.call(items);
    var path = function (f) { return f.webkitRelativePath || f._path || f.name || ''; };
    var xpjs = items.filter(function (f) { return /\.xpj$/i.test(f.name || ''); });
    if (!xpjs.length) {
      var ml = items.filter(function (f) { return /\.mldp$/i.test(f.name || '') && !/^\._/.test(f.name || ''); })[0];
      if (!ml) return null;
      var mp = path(ml), mdir = mp.slice(0, mp.length - (ml.name || '').length);
      return melodeeSource(ml.name.replace(/\.mldp$/i, ''), 'carpeta', async function () { return new Uint8Array(await ml.arrayBuffer()); }, items.map(function (f) {
        var fp = path(f); return { path: fp.indexOf(mdir) === 0 ? fp.slice(mdir.length) : fp, get: async function () { return new Uint8Array(await f.arrayBuffer()); } };
      }));
    }
    var xf = xpjs.sort(function (a, b) { return path(a).split('/').length - path(b).split('/').length; })[0];
    var stem = xf.name.replace(/\.xpj$/i, ''), byName = {}, inData = {};
    items.forEach(function (f) {
      var p = lower(path(f)), b = lower(f.name || base(p));
      if (p.indexOf(lower(stem + '_[projectdata]/')) >= 0) inData[b] = f;
      if (!byName[b]) byName[b] = f;
    });
    return {
      name: stem, where: 'carpeta',
      xpj: async function () { return new Uint8Array(await xf.arrayBuffer()); },
      getSample: async function (p) { var f = inData[lower(base(p))] || byName[lower(base(p))]; return f ? new Uint8Array(await f.arrayBuffer()) : null; }
    };
  };

  /* ---------- nivel, tono y envolvente de la MPC ---------- */
  // volumen de la MPC (0–1; dB = 40·log10 v + 6; 0,7079 = 0 dB) → nivel de la MPC 0–127 (100 = 0 dB), como Melodee
  X.levelOfVolume = function (v) {
    if (!(v > 0)) return 0;
    var db = 40 * Math.log10(v) + 6;
    if (db >= 0) return Math.max(100, Math.min(127, Math.round(100 + db / 6 * 27)));
    return Math.max(1, Math.min(100, Math.round(100 * Math.pow(10, db / 37))));
  };
  X.volumeOfLevel = function (lv) {
    if (!lv) return 0;
    var db = lv >= 100 ? (lv - 100) / 27 * 6 : 37 * Math.log10(lv / 100);
    return Math.pow(10, (db - 6) / 40);
  };

  function soundingLayer(inst) {
    var L = inst && inst.layersv;
    if (L) for (var i = 0; i < L.length; i++) { var l = L[i]; if (flag(l, 'active', true) && l.sampleFile && !/[\/\\]$/.test(String(l.sampleFile))) return { layer: l, index: i }; }
    return null;
  }
  function clipOf(seq, trackName) {
    var maps = seq && seq.trackClipMaps;
    if (maps) for (var i = 0; i < maps.length; i++) {
      var arr = maps[i]; if (!Array.isArray(arr)) arr = [arr];
      for (var j = 0; j < arr.length; j++) if (arr[j] && String(arr[j].key) === String(trackName)) return arr[j].value;
    }
    return null;
  }
  function noteEvents(clip) {
    var ev = clip && clip.eventList && clip.eventList.events, out = [];
    if (!ev) return out;
    ev.forEach(function (e) {
      if (num(e, 'type', -1) !== NOTE || flag(e, 'muted', false)) return;
      var n = e.note || {}, key = num(n, 'note', -1);
      if (key < 0 || key > 127) return;
      out.push({ time: Math.max(0, num(e, 'time', 0)), key: key, vel: Math.max(1, Math.min(127, Math.round(num(n, 'velocity', 1) * 127))), len: Math.max(1, num(n, 'length', 240)) });
    });
    return out;
  }
  function seqLength(seq) {
    var ts = seq.timeSignatureTrack && seq.timeSignatureTrack.timeSignatures && seq.timeSignatureTrack.timeSignatures[0];
    var bpb = ts ? num(ts, 'beatsPerBar', 4) : 4, bl = ts ? num(ts, 'beatLength', PPQ) : PPQ;
    var pulses = num(seq, 'lengthPulses', 0);
    if (!pulses) pulses = num(seq, 'lengthBars', 2) * bpb * bl;
    var den = Math.round(4 * PPQ / bl); if ([2, 4, 8, 16].indexOf(den) < 0) den = 4;
    return { pulses: Math.max(PPQ / 4, pulses), tsNum: Math.max(1, Math.min(16, Math.round(bpb))), tsDen: den };
  }

  /* WAV de la tarjeta → pad (se decodifica a su frecuencia y se guarda en WAV de 16 bits) */
  async function setSample(pad, bytes, name) {
    var ab = await M.decode(bytes);
    M.setPadAudio(pad, ab, name);
  }

  /* ---------- el proyecto ---------- */
  X.decode = async function (src, opts) {
    opts = opts || {};
    if (src.mldp) return await SPL.melodee.decode(src, opts);
    SPL.step('MPC: leyendo ' + (src.name || 'proyecto') + '.xpj');
    var doc = await X.readDoc(await src.xpj()), d = doc.data;
    var tracks = d.tracks || [];
    var P = { v: 2, name: opts.name || src.name || 'Proyecto de la MPC', origin: 'MPC Sample', padOrder: 'bottom', pads: [], padById: {}, patterns: [], tracks: [], warnings: [], levelScale: 'mpc' };
    P.mpc = { version: doc.head[1], file: (src.name || '') + '.xpj', banks: {}, pads: {}, tracks: [] };

    // secuencias por número
    var seqs = [];
    (d.sequences || []).forEach(function (s, at) { var k = num(s, 'key', -1); if (k >= 0 && k < 160 && s.value) seqs.push({ n: k, v: s.value, at: at }); });
    seqs.sort(function (a, b) { return a.n - b.n; });

    // pistas de batería (y keygroup) con algo dentro
    var kits = [], audioTracks = 0, other = 0;
    tracks.forEach(function (t, ti) {
      var prog = t.program || {}, type = num(prog, 'type', 0), insts = prog.drum && prog.drum.instruments;
      if (type === 6) { if (seqs.some(function (s) { var c = clipOf(s.v, t.name); return c && c.eventList && (c.eventList.events || []).some(function (e) { return num(e, 'type', -1) === 4; }); })) audioTracks++; return; }
      if (!insts || !insts.length) return;                    // submixes y salidas
      var notes = seqs.some(function (s) { return noteEvents(clipOf(s.v, t.name)).length; });
      var sounds = insts.some(function (x) { return !!soundingLayer(x); });
      if (!notes && !sounds) return;
      kits.push({ t: t, ti: ti, type: type, insts: insts, prog: prog });
    });
    if (audioTracks) P.warnings.push(audioTracks + ' pista(s) de audio de la MPC no se han cargado (la app trabaja con pads).');
    if (!kits.length) P.warnings.push('El proyecto no tiene pistas de batería con sonidos o notas.');

    // bancos: cada pista ocupa los bancos de la MPC que usa; una sola pista = los mismos nombres
    var next = 0, many = kits.filter(function (k) { return k.type !== 1; }).length > 1;
    var appBank = {};                // 'ti:mpcBank' → letra de la app
    var lost = 0;
    kits.forEach(function (K, kn) {
      var noteOfPad = [], padOfNote = {};
      var nfp = K.prog.padNoteMap && K.prog.padNoteMap.noteForPad;
      for (var p = 127; p >= 0; p--) { var nt = nfp && nfp['value' + p] !== undefined ? num(nfp, 'value' + p, (36 + p) % 128) : (36 + p) % 128; noteOfPad[p] = nt; if (nt >= 0 && nt < 128) padOfNote[nt] = p; }
      K.padOfNote = padOfNote; K.noteOfPad = noteOfPad;
      if (K.type === 1) return;      // keygroup: más abajo, como pad cromático
      var used = {};
      K.insts.forEach(function (x, p) { if (p < 128 && soundingLayer(x)) used[p >> 4] = 1; });
      seqs.forEach(function (s) { noteEvents(clipOf(s.v, K.t.name)).forEach(function (e) { var p = padOfNote[e.key]; if (p != null) used[p >> 4] = 1; }); });
      Object.keys(used).map(Number).sort(function (a, b) { return a - b; }).forEach(function (mb) {
        var letter;
        if (!many) letter = M.BANKS[mb];
        else letter = next < M.BANKS.length ? M.BANKS[next] : null;
        next++;
        if (!letter) { lost++; return; }
        appBank[K.ti + ':' + mb] = letter;
        P.mpc.banks[letter] = { track: K.ti, bank: mb };
        if (many) (P.bankLabels = P.bankLabels || {})[letter] = (K.t.name || ('Pista ' + (kn + 1))) + ' · ' + MPC_BANKS[mb];
      });
    });
    if (lost) P.warnings.push(lost + ' banco(s) de la MPC no caben en los 10 bancos de la app y no se han cargado.');

    // pads
    var missing = [], decodeErr = [];
    for (var kn = 0; kn < kits.length; kn++) {
      var K = kits[kn], name = K.t.name;
      P.mpc.tracks.push({ json: K.ti, name: name, type: K.type });
      if (K.type === 1) {             // keygroup: su primer instrumento con muestra, como pad cromático en un banco libre
        var first = null; for (var q = 0; q < K.insts.length && !first; q++) if (soundingLayer(K.insts[q])) first = q;
        if (first == null) continue;
        var freeB = M.BANKS.filter(function (b) { return !P.mpc.banks[b]; })[0];
        if (!freeB) { lost++; continue; }
        P.mpc.banks[freeB] = { track: K.ti, keygroup: true }; (P.bankLabels = P.bankLabels || {})[freeB] = name + ' (keygroup)';
        K.kgPad = freeB + '01';
        await readPad(P, K, first, freeB + '01', src, missing, decodeErr);
        if (P.padById[K.kgPad]) { P.padById[K.kgPad].chromatic = true; P.padById[K.kgPad].gate = true; }
        continue;
      }
      for (var pi = 0; pi < Math.min(128, K.insts.length); pi++) {
        if (!soundingLayer(K.insts[pi])) continue;
        var L = appBank[K.ti + ':' + (pi >> 4)]; if (!L) continue;
        await readPad(P, K, pi, M.padLabel(L, pi & 15), src, missing, decodeErr);
      }
    }
    if (missing.length) P.warnings.push('Faltan ' + missing.length + ' muestra(s) en la carpeta «' + (src.name || '') + '_[ProjectData]»: ' + missing.slice(0, 8).join(', ') + (missing.length > 8 ? '…' : '') + '. Abre la carpeta del proyecto entera o su zip (el .xpj y su carpeta [ProjectData]).');
    if (decodeErr.length) P.warnings.push('No se pudieron leer: ' + decodeErr.join(', '));

    // secuencias → patrones
    var master = flag(d, 'masterTempoEnabled', false), mt = num(d, 'masterTempo', 120);
    var orphan = 0;
    seqs.forEach(function (s) {
      if (s.n >= M.BANKS.length * 16) return;
      var len = seqLength(s.v), id = M.padLabel(M.BANKS[s.n >> 4], s.n & 15);
      var pat = { id: id, bpm: Math.round(SPL.clamp(num(s.v, 'bpm', mt), 20, 300) * 100) / 100, tsNum: len.tsNum, tsDen: len.tsDen, beats: len.pulses / PPQ, clips: {} };
      if (s.v.name && !/^Sequence \d+$/i.test(s.v.name)) pat.name = String(s.v.name).slice(0, 32);
      pat.mpc = { at: s.at, n: s.n };
      kits.forEach(function (K) {
        noteEvents(clipOf(s.v, K.t.name)).forEach(function (e) {
          var t = (e.time % len.pulses) / PPQ, dd = e.len / PPQ;
          if (K.type === 1) {
            if (!K.kgPad || !P.padById[K.kgPad]) { orphan++; return; }
            var root = K.kgRoot != null ? K.kgRoot : 60;
            (pat.clips[K.kgPad] = pat.clips[K.kgPad] || []).push({ t: t, d: dd, v: e.vel, k: SPL.clamp(60 + e.key - root, 0, 127) });
            return;
          }
          var p = K.padOfNote[e.key]; if (p == null) { orphan++; return; }
          var L = appBank[K.ti + ':' + (p >> 4)]; if (!L) { orphan++; return; }
          var pad = P.padById[M.padLabel(L, p & 15)];
          if (pad && pad.chromatic) { (pat.clips[pad.id] = pat.clips[pad.id] || []).push({ t: t, d: dd, v: e.vel, k: 60 }); return; }
          (pat.clips[L] = pat.clips[L] || []).push({ t: t, d: dd, v: e.vel, k: M.padNote(p & 15) });
        });
      });
      Object.keys(pat.clips).forEach(function (k) { pat.clips[k].sort(function (a, b) { return a.t - b.t || a.k - b.k; }); });
      P.patterns.push(pat);
    });
    if (orphan) P.warnings.push(orphan + ' nota(s) de pads que no se han cargado se han quitado.');
    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    P.tempo = { banks: [mt, mt, mt, mt, mt, mt, mt, mt, mt, mt], project: Math.round(mt * 100) / 100, sel: master ? 'project' : 'bank', pats: {} };
    P.patterns.forEach(function (pt) { P.tempo.pats[pt.id] = pt.bpm; if (master) pt.bpm = P.tempo.project; });
    if (!P.patterns.length) { M.newPattern(P, 'A01', { bpm: mt, tsNum: 4, tsDen: 4 }); P.warnings.push('El proyecto no tiene secuencias: se ha creado A01 vacía.'); }
    var cur = num(d, 'currentSequence', 0);
    P.mpc.current = M.padLabel(M.BANKS[Math.min(M.BANKS.length - 1, cur >> 4)], cur & 15);
    M.tracks(P);
    SPL.step('MPC: ' + kits.length + ' pista(s), ' + P.pads.length + ' pad(s), ' + P.patterns.length + ' secuencia(s)');
    return P;
  };

  /* Color del pad: program.programPads (como las MPC: «Universal» = todos el mismo; «PadsFollowTrackColour» = el de la pista;
     si no, pads.valueN = 0xRRGGBB; 0 = sin color). Fuente: ellic-core (MIT), shell/mpc_project.cpp pad_colours_of(). */
  function padColorOf(prog, n) {
    var pp = prog && prog.programPads; if (!pp || typeof pp !== 'object') return null;
    if (flag(pp.PadsFollowTrackColour, 'value0', false)) return null;
    var v = flag(pp.Universal, 'value0', false) ? pp.universalPad : (pp.pads ? pp.pads['value' + n] : undefined);
    v = Number(v); return v > 0 ? (v & 0xFFFFFF) : null;
  }
  async function readPad(P, K, pi, id, src, missing, decodeErr) {
    var inst = K.insts[pi], sl = soundingLayer(inst), layer = sl.layer, slice = layer.sliceInfo || {};
    var syn = inst.synthSection || {}, amp = syn.ampEnvelope || {}, mix = inst.mixable || {};
    var file = String(layer.sampleFile || '').replace(/\\/g, '/');
    var bytes = null;
    try { bytes = await src.getSample(file.replace(/^\.\.\//, '')); } catch (e) { bytes = null; }
    var nm = String(layer.sampleName || base(file).replace(/\.[^.]+$/, '') || id);
    if (!bytes) { missing.push(base(file)); return; }
    var pad = M.newPad(P, id);
    try { await setSample(pad, bytes, nm); }
    catch (e) { decodeErr.push(base(file) + ' (' + (e.message || e) + ')'); M.removePad(P, id); return; }
    var fr = pad.frames;
    var s = Math.round(num(slice, 'Start', 0)), e = Math.round(num(slice, 'End', 0)), ls = Math.round(num(slice, 'LoopStart', 0));
    pad.start = SPL.clamp(s, 0, Math.max(0, fr - 1));
    pad.end = e > pad.start ? Math.min(fr, e + (e < fr ? 1 : 0)) : fr;           // End de la MPC = último fotograma que suena
    pad.loopTop = SPL.clamp(ls, pad.start, Math.max(pad.start, pad.end - 1));
    var noteOn = num(inst, 'triggerMode', 1) === 2 || !flag(amp.OneShot, 'value0', true);
    var loopMode = flag(layer, 'layerLoopModeOverridesSliceLoopMode', true) ? num(layer, 'loopMode', 0) : num(slice, 'LoopMode', 0);
    pad.gate = noteOn; pad.loop = loopMode !== 0;
    pad.reverse = num(layer, 'direction', 0) === 1;
    pad.level = X.levelOfVolume(num(mix, 'volume', 0.7079));
    pad.pan = SPL.clamp(Math.round((num(mix, 'pan', 0.5) - 0.5) * 100), -50, 50);
    pad.pitch = SPL.clamp(num(inst, 'coarseTune', 0) + num(layer, 'coarseTune', 0), -48, 48);
    pad.fine = SPL.clamp(num(inst, 'fineTune', 0) + num(layer, 'fineTune', 0), -99, 99);
    pad.mute = SPL.clamp(num(inst, 'whichMuteGroup', 0), 0, 16);
    // envolvente de la MPC (0–1): ATTACK y RELEASE a la escala de la app (127 = 3 s, aproximado); DECAY y SUSTAIN se guardan
    var A = val0(amp.Attack, 0), D = val0(amp.Decay, 0), Sus = val0(amp.Sustain, 1), R = val0(amp.Release, 0);
    pad.attack = SPL.clamp(Math.round(A * 127), 0, 127); pad.release = SPL.clamp(Math.round(R * 127), 0, 127); pad.hold = 100;
    pad.mpcEnv = { attack: A, decay: D, sustain: Sus, release: R, decayFromEnd: flag(amp.DecayFromEnd, 'value0', true) };
    var pc = padColorOf(K.prog, pi); if (pc != null) pad.color = pc;
    // Warp de la MPC (warpEnable + tempo de la muestra) → STRETCH; con warp la MPC Sample no aplica la afinación del pad (Padbangers, de oído)
    var we = inst.warpEnable; we = we && typeof we === 'object' ? we.value0 : we;
    var wt = Number(inst.tempo && typeof inst.tempo === 'object' ? inst.tempo.value0 : inst.tempo);
    if ((we === true || we === 'true' || we === 1) && wt > 0 && pad.sr) {
      var bts = (pad.end - pad.start) / pad.sr * wt / 60;
      if (bts > 0.05) { pad.stretch = { beats: Math.round(bts * 100) / 100 }; pad.pitch = 0; pad.fine = 0; }
    }
    pad.mpc = { track: K.ti, inst: pi, layer: sl.index, file: file };
    pad.vinyl = true;
    if (K.type === 1) K.kgRoot = num(layer, 'rootNote', 61) - 1;
  }

  /* ---------- modelo → proyecto de la MPC Sample (.xpj + carpeta «<nombre>_[ProjectData]») ----------
     Parte de la plantilla de un proyecto real de la MPC Sample (la misma que usa la SampledHead App: kit «KIT», Submix 1,
     salidas). La MPC Sample tiene un solo kit con 8 bancos A–H (128 pads) y 8 bancos de secuencias A–H (128), un compás para
     todas las secuencias y tempo por secuencia o común (Master Tempo). Los pads y patrones de los bancos I y J (SP) van a
     bancos libres; un pad cromático se reparte en copias del pad afinadas (como «16 Levels: Tune»). */
  X.TPL_B64 = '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';
  var HEAD = 'ACVS\n1.3.0.12\nSerialisableProjectData\njson\nLinux\n', tplCache = null;
  async function tpl() { if (!tplCache) tplCache = JSON.parse(new TextDecoder().decode(await gunzipOne(Uint8Array.from(atob(X.TPL_B64), function (c) { return c.charCodeAt(0); })))); return tplCache; }
  function F(x) { x = Number(x) || 0; var t = String(x); if (!/[.e]/.test(t)) t += '.0'; return '\u0001F' + t; }   // float con decimales, como los guarda la MPC
  function fileSafe(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .+()-]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 40) || 'sample'; }
  X.fileSafe = fileSafe;
  var NOTE_EV = { version: 2, time: 0, type: 3, channel: 0, selected: false, muted: false, invented: false, note: { version: 1, note: 36, velocity: 1.0, length: 240, probability: 100, ratchet: 1 } };
  async function gzipBytes(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); }

  X.build = async function (P, opts) {
    opts = opts || {};
    var W = [], T = await tpl(), name = fileSafe(opts.name || P.name || 'Proyecto');
    if (SPL.stretch) P = await SPL.stretch.consolidate(P, W);
    P = M.inOrder(P, 'bottom');                                                   // la MPC: pad 1 abajo (cada pad en su sitio)                  // STRETCH: se consolida (la muestra va ya estirada al tempo)
    var MB = 'ABCDEFGH'.split(''), appB = M.BANKS;
    var D = JSON.parse(T.shell.split('@KIT@').join('KIT')), d = D.data, kit = d.tracks[0];
    var pads = P.pads.filter(M.hasSound);
    // bancos de pads de la app → bancos de la MPC
    var usedB = {}; pads.forEach(function (p) { usedB[p.bank] = 1; });
    P.patterns.forEach(function (pt) { Object.keys(pt.clips).forEach(function (k) { if (k.length === 1 && (pt.clips[k] || []).length) usedB[k] = 1; }); });
    var bmap = {}, freeMB = MB.filter(function (b) { return !usedB[b]; }), dropped = [];
    appB.forEach(function (b) { if (!usedB[b]) return; if (MB.indexOf(b) >= 0) bmap[b] = MB.indexOf(b); else { var f = freeMB.shift(); if (f) { bmap[b] = MB.indexOf(f); W.push('Los pads del banco ' + b + ' van al banco ' + f + ' (la MPC Sample solo tiene A–H).'); } else dropped.push(b); } });
    if (dropped.length) W.push('No caben en los bancos A–H de la MPC: los pads del banco ' + dropped.join(', ') + ' (se quitan con sus notas).');
    var slotOf = {}, takenSlots = {};
    pads.forEach(function (p) { if (bmap[p.bank] == null) return; var n = bmap[p.bank] * 16 + p.index; slotOf[p.id] = n; takenSlots[n] = 1; });
    // notas de cada banco usadas en pads sin muestra también ocupan su sitio
    P.patterns.forEach(function (pt) { Object.keys(pt.clips).forEach(function (k) { if (k.length !== 1 || bmap[k] == null) return; pt.clips[k].forEach(function (n) { var i = M.padIndexFromNote(n.k); if (i >= 0) takenSlots[bmap[k] * 16 + i] = 1; }); }); });
    // pads cromáticos: una copia afinada por cada tono que se toca (en huecos libres, primero en su banco)
    var tuned = {}, lostChrom = 0;
    function freeSlot(pref) { for (var k = 0; k < 128; k++) { var n = (pref * 16 + k) % 128; if (!takenSlots[n]) { takenSlots[n] = 1; return n; } } return -1; }
    pads.forEach(function (p) {
      if (!p.chromatic || slotOf[p.id] == null) return;
      var keys = {}; P.patterns.forEach(function (pt) { (pt.clips[p.id] || []).forEach(function (n) { keys[n.k] = 1; }); });
      Object.keys(keys).map(Number).forEach(function (k) {
        var semi = k - 60; if (!semi) { (tuned[p.id] = tuned[p.id] || {})[k] = slotOf[p.id]; return; }
        var n = freeSlot(bmap[p.bank]); if (n < 0) { lostChrom++; return; }
        (tuned[p.id] = tuned[p.id] || {})[k] = n;
      });
    });
    if (lostChrom) W.push(lostChrom + ' tono(s) de pads cromáticos no caben en los pads libres (se quitan sus notas).');
    var chromN = Object.keys(tuned).reduce(function (a, id) { return a + Object.keys(tuned[id]).filter(function (k) { return k != 60; }).length; }, 0);
    if (chromN) W.push('Los pads cromáticos se reparten en ' + chromN + ' copia(s) del pad afinadas (en la MPC Sample un kit no toca cromático).');
    // instrumentos y muestras
    var ins = []; for (var q = 0; q < 128; q++) ins.push(JSON.parse(T.empty));
    var pool = [], files = [], names = {};
    var srcScale = M.SCALE_ID;
    function inst(p, n, semi) {
      var x = JSON.parse(T.one), L = x.layersv[0], si = L.sliceInfo, amp = x.synthSection.ampEnvelope;
      var fname = names[p.id];
      L.sampleName = fname; L.sampleFile = fname + '.wav';
      si.Start = Math.max(0, p.start | 0); si.End = Math.max(si.Start, (p.end | 0) - 1); si.LoopStart = SPL.clamp(p.loopTop | 0, si.Start, si.End);
      L.layerLoopModeOverridesSliceLoopMode = true; L.loopMode = p.loop ? 1 : 0; si.LoopMode = p.loop ? 1 : 0;
      L.direction = p.reverse ? 1 : 0;
      x.coarseTune = SPL.clamp(Math.round((p.pitch | 0) + (semi || 0)), -36, 36); x.fineTune = SPL.clamp(p.fine | 0, -99, 99);
      x.whichMuteGroup = SPL.clamp(p.mute | 0, 0, 16);
      x.triggerMode = p.gate ? 2 : 0; amp.OneShot.value0 = !p.gate;
      var db = M.SCALES[srcScale].db(p.level == null ? M.LEVEL_DEF : p.level);
      x.mixable.volume = isFinite(db) ? Math.min(1, Math.pow(10, (db - 6) / 40)) : 0;
      x.mixable.pan = SPL.clamp(0.5 + (p.pan || 0) / 100, 0, 1);
      var E = p.mpcEnv;
      amp.Attack.value0 = E ? E.attack : (p.attack | 0) / 127;
      if (E) { amp.Decay.value0 = F(E.decay); amp.Sustain.value0 = F(E.sustain); amp.DecayFromEnd.value0 = !!E.decayFromEnd; }
      amp.Release.value0 = E ? E.release : (p.release | 0) / 127;
      if (typeof amp.Attack.value0 === 'number') amp.Attack.value0 = F(amp.Attack.value0);
      if (typeof amp.Release.value0 === 'number') amp.Release.value0 = F(amp.Release.value0);
      x.mixable.volume = F(x.mixable.volume); x.mixable.pan = F(x.mixable.pan);
      x.mixable.audioRoute.destination = n < 32 ? 1 : 2;
      ins[n] = x;
    }
    pads.forEach(function (p) {
      if (slotOf[p.id] == null) return;
      var base = fileSafe(p.name || p.id), nm = base, k = 2; while (names.__all && names.__all[nm.toLowerCase()]) nm = base + ' ' + k++;
      (names.__all = names.__all || {})[nm.toLowerCase()] = 1; names[p.id] = nm;
      files.push([name + '_[ProjectData]/' + nm + '.wav', p.data]);
      var mk = p.key ? (p.key.replace(/m$/, '') + (/m$/.test(p.key) ? ' Minor' : ' Major')) : 'C Major';      // tonalidad y BPM detectados (26.12.77)
      pool.push({ version: 1, name: nm, path: nm + '.wav', loadImpl: 0, metadata: { tempo: F(p.bpm > 0 ? p.bpm : 0), rootNote: 60, tune: F(0), key: mk } });
      inst(p, slotOf[p.id], 0);
      if (tuned[p.id]) Object.keys(tuned[p.id]).forEach(function (kk) { var n = tuned[p.id][kk]; if (n !== slotOf[p.id]) inst(p, n, Number(kk) - 60); });
    });
    d.samples = pool; kit.samples = JSON.parse(JSON.stringify(pool));
    ins.forEach(function (x, j) { if (x.mixable && x.mixable.audioRoute) x.mixable.audioRoute.destination = j < 32 ? 1 : 2; });   // como el proyecto original: pads 1–32 al Submix 1
    kit.program.drum.instruments = ins;
    /* Colores de los pads (26.12.62, informe del usuario: «se ponen todos en azul en la MPC»): programPads como la MPC y Melodee
       los leen (ellic-core pad_colours_of): Universal = false y pads.valueN = 0xRRGGBB del pad n (n = banco·16 + pad); los pads sin
       color propio y los vacíos, el color único que traía la plantilla (universalPad, el azul de siempre). */
    var pp = kit.program.programPads, cols = {};
    pads.forEach(function (p) {
      if (p.color == null || slotOf[p.id] == null) return;
      cols[slotOf[p.id]] = p.color & 0xFFFFFF;
      if (tuned[p.id]) Object.keys(tuned[p.id]).forEach(function (kk) { cols[tuned[p.id][kk]] = p.color & 0xFFFFFF; });   // copias afinadas: el mismo color
    });
    if (pp && Object.keys(cols).length) {
      var def = Number(pp.universalPad) || 0; pp.Universal = { value0: false }; pp.PadsFollowTrackColour = { value0: false };
      pp.pads = pp.pads || {}; for (var c = 0; c < 128; c++) pp.pads['value' + c] = cols[c] != null ? cols[c] : def;
    }
    var nfp = kit.program.padNoteMap && kit.program.padNoteMap.noteForPad;
    function noteOf(n) { var v = nfp && nfp['value' + n]; return v != null ? Number(v) : (36 + n) % 128; }
    // secuencias
    var base0 = d.sequences[0], seqs = [], pmap = {}, usedS = {};
    P.patterns.forEach(function (pt) { usedS[pt.id[0]] = 1; });
    var freeS = MB.filter(function (b) { return !usedS[b]; }), lostSeq = 0, ts = {};
    P.patterns.forEach(function (pt) {
      var b = pt.id[0]; if (!(b in pmap)) { if (MB.indexOf(b) >= 0) pmap[b] = b; else { pmap[b] = freeS.shift() || null; if (pmap[b]) W.push('Los patrones del banco ' + b + ' van al banco de secuencias ' + pmap[b] + '.'); } }
      if (!pmap[b]) { lostSeq++; return; }
      var key = MB.indexOf(pmap[b]) * 16 + Number(pt.id.slice(1)) - 1;
      var s = JSON.parse(JSON.stringify(base0)), v = s.value; s.key = key;
      var pulses = Math.max(240, Math.round(pt.beats * PPQ)), bpb = pt.tsNum || 4, bl = Math.round(4 * PPQ / (pt.tsDen || 4));
      ts[bpb + '/' + (pt.tsDen || 4)] = 1;
      v.name = pt.name || ('Sequence ' + String(key + 1).padStart(2, '0'));
      v.bpm = F(Math.round(pt.bpm * 100) / 100);
      v.lengthBars = Math.max(1, Math.round(pulses / (bpb * bl))); v.loopStartBar = 0; v.loopEndBar = v.lengthBars;
      v.lengthPulses = pulses; v.loopStartPulses = 0; v.loopEndPulses = pulses;
      v.timeSignatureTrack.timeSignatures = [{ beatsPerBar: bpb, beatLength: bl, barStart: 0 }];
      v.trackClipMaps.forEach(function (arr) { (Array.isArray(arr) ? arr : [arr]).forEach(function (c) { if (!c || !c.value) return; c.value.endPulses = pulses; c.value.loopEndPulses = pulses; if (c.value.eventList) c.value.eventList.events = []; }); });
      var clip = clipOf(v, 'KIT'), ev = [];
      Object.keys(pt.clips).forEach(function (k) {
        (pt.clips[k] || []).forEach(function (n) {
          var slot = -1;
          if (k.length === 1) { if (bmap[k] == null) return; var i = M.padIndexFromNote(n.k); if (i < 0) return; slot = bmap[k] * 16 + i; }
          else { if (tuned[k] && tuned[k][n.k] != null) slot = tuned[k][n.k]; else if (slotOf[k] != null && !(P.padById[k] && P.padById[k].chromatic)) slot = slotOf[k]; }
          if (slot < 0) return;
          var e = JSON.parse(JSON.stringify(NOTE_EV));
          e.time = Math.max(0, Math.round(n.t * PPQ)); e.note.note = noteOf(slot); e.note.velocity = F(Math.round(SPL.clamp(n.v, 1, 127) / 127 * 10000) / 10000); e.note.length = Math.max(1, Math.round(n.d * PPQ));
          ev.push(e);
        });
      });
      ev.sort(function (a, b) { return a.time - b.time || a.note.note - b.note.note; });
      if (clip && clip.eventList) clip.eventList.events = ev;
      seqs.push(s);
    });
    if (lostSeq) W.push(lostSeq + ' patrón(es) no caben en los 8 bancos de secuencias de la MPC (se quitan).');
    if (Object.keys(ts).length > 1) W.push('En la MPC Sample todas las secuencias tienen el mismo compás; este proyecto tiene varios (' + Object.keys(ts).join(', ') + '): se guardan así, pero la MPC puede igualarlos.');
    if (!seqs.length) seqs.push(base0);
    seqs.sort(function (a, b) { return a.key - b.key; });
    d.sequences = seqs;
    var TT = M.ensureTempo(P);
    d.masterTempoEnabled = TT.sel === 'project'; d.masterTempo = F(Math.round((TT.project || 120) * 100) / 100);
    d.currentSequence = seqs[0].key;
    var text = HEAD + JSON.stringify(D).replace(/"\\u0001F(-?\d+(?:\.\d+)?(?:e-?\d+)?)"/g, '$1').replace(/"\\u0001I(-?\d+)"/g, '$1');
    var xpj = await gzipBytes(new TextEncoder().encode(text));
    files.unshift([name + '.xpj', xpj]);
    return { name: name, files: files, warnings: W, pads: pads.length, sequences: seqs.length };
  };
  /* «Exportar como proyecto de la MPC Sample»: zip con la carpeta del proyecto (cópiala a MPC-Sample/Projects de la tarjeta) */
  X.exportZip = async function (P) {
    var r = await X.build(P), z = new JSZip();
    r.files.forEach(function (f) { z.file(r.name + '/' + f[0], f[1]); });
    return { blob: await z.generateAsync({ type: 'blob', compression: 'STORE' }), name: r.name + ' (MPC Sample).zip', warnings: r.warnings, built: r };
  };

  /* Formato «mpc» para las dos apps (MPC-Head y SP Live Head) */
  SPL.formats.mpc = {
    label: 'MPC Sample', single: /\.(xpj|mldp)$/i,
    fromZip: async function (zip, name) {
      var src = X.sourceFromZip(zip); if (!src) return null;
      SPL.step('Proyecto de la MPC Sample');
      return await X.decode(src, { name: src.name || String(name || '').replace(/\.zip$/i, '') });
    },
    fromFiles: async function (items, name) {
      var src = X.sourceFromFiles(items); if (!src) return null;
      return await X.decode(src, { name: src.name });
    }
  };
})();

/* ===== melodee.js (SP Live Head / MPC-Head) ===== */
/* SP Live Head / MPC-Head · melodee.js (común) — proyectos de Melodee (.mldp) → modelo de la app.
 *
 * Formato sacado del código de ellic-core (Kerem Kilic, Ellic Studio, licencia MIT: src/melodee/model/project_file.cpp,
 * sampler.h, limits.h, project.h, pattern.h; shell/mpc_wav_slices.h). El código de aquí es propio.
 *
 * Archivo: «MELODEE1» y secciones [4 letras][u32 longitud][contenido], todo little-endian; el texto es u8 longitud + bytes.
 * Un lector salta lo que no conoce. Lo que se usa:
 *   PROJ  nombre, tempo (décimas de BPM), swing, tono, escala
 *   TPQN  pulsos por negra de los tiempos del archivo (sin ella, 96)
 *   TRAK  pista t (16): motor (6 = sampler/kit, 7 MIDI, 8 plugin, 9 keygroup, 10 audio), nombre, valores, mezcla,
 *         cadena de efectos, y los pads de los bancos A–D; KITX los de E–H (pad n = nota 36 + n, 128 pads)
 *   PAD4  modo de muestra del pad (loop, punto de loop, mono, filtro, warp…)
 *   PCOL  color propio de cada pad (u8 pista, u8 nº, y por pad u8 pad + u32 0x00RRGGBB); PKCL el que traía su kit
 *   SMPL / SMPX  muestra n: ruta en la tarjeta («/media/<tarjeta>/…») y nombre
 *   EVNT  patrón p (128 por pista, A–H × 16) de la pista t: largo en pulsos y notas (pulso, duración, tecla, velocidad,
 *         probabilidad, banderas: 8 = silenciada); ELEN duraciones largas; PTCH semitonos por nota (16 Levels Tune);
 *         SLCE corte por nota (Chop: corte + 1); los cortes están en el WAV (bloque «atem», JSON, como la MPC)
 *   TIME  compás (índice de una tabla), «BPM por patrón» y tempos; TIM2 el tempo de cada patrón; PSIG su compás
 *   PLGT  pista t de plug-in (u8 pista, u8 entrada); PLUG entrada e: ruta del plug-in en la tarjeta, su estado (u32 + bytes; el
 *         de un CLAP empieza por «MCLP»), id, nombre, transporte y último preset. BassHead (instrumento de Sampled Head) pasa
 *         a Live como su VST3 con el mismo estado; los demás plug-ins, aviso. */
(function () {
  'use strict';
  var M = SPL.model;
  var X = SPL.melodee = {};

  /* ---------- lectura de bajo nivel ---------- */
  function Reader(u8, start, end) { this.b = u8; this.p = start || 0; this.end = end == null ? u8.length : end; this.ok = true; }
  Reader.prototype.done = function () { return this.p >= this.end; };
  Reader.prototype.u8 = function () { if (this.p >= this.end) { this.ok = false; return 0; } return this.b[this.p++]; };
  Reader.prototype.u16 = function () { var a = this.u8(); return a | (this.u8() << 8); };
  Reader.prototype.i16 = function () { var v = this.u16(); return v >= 0x8000 ? v - 0x10000 : v; };
  Reader.prototype.u32 = function () { var a = this.u16(); return a + this.u16() * 65536; };
  Reader.prototype.i8 = function () { var v = this.u8(); return v >= 128 ? v - 256 : v; };
  Reader.prototype.text = function () {
    var n = this.u8(), s = this.b.subarray(this.p, Math.min(this.end, this.p + n)); this.p += n;
    if (this.p > this.end) this.ok = false;
    try { return new TextDecoder('utf-8').decode(s); } catch (e) { return String.fromCharCode.apply(null, s); }
  };
  Reader.prototype.skip = function (n) { this.p += n; if (this.p > this.end) this.ok = false; };

  // tabla de compases de Melodee (model/project.h: time_signatures)
  var SIGS = [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [3, 8], [5, 8], [6, 8], [7, 8], [9, 8], [11, 8], [12, 8],
    [13, 8], [15, 8], [5, 16], [7, 16], [9, 16], [11, 16], [13, 16], [15, 16], [8, 8], [10, 8]];
  var ENGINES = { 0: 'vacía', 6: 'kit', 7: 'MIDI', 8: 'plugin', 9: 'keygroup', 10: 'audio' };
  var PPQ = 960, FIRST_NOTE = 36, PADS = 128;

  X.is = function (u8) { return !!u8 && u8.length > 8 && String.fromCharCode.apply(null, u8.subarray(0, 8)) === 'MELODEE1'; };

  /* ---------- el archivo → datos ---------- */
  X.parse = function (u8) {
    if (!X.is(u8)) throw new Error('No es un proyecto de Melodee (falta «MELODEE1»).');
    var out = { name: '', tempo: 120, swing: 50, sig: 3, seqTempo: false, patTempo: {}, patSig: {}, tracks: {}, samples: {}, sections: {}, plugins: {} };
    var fileTicks = 96;
    var ticks = function (v) { return Math.round(v * PPQ / fileTicks); };
    var trk = function (t) { return out.tracks[t] || (out.tracks[t] = { t: t, engine: 0, name: '', pads: {}, pats: {} }); };
    function readPad(r, T) {
      var n = r.u8() % PADS, pad = T.pads[n] || (T.pads[n] = { n: n });
      pad.sample = r.u16(); pad.start = r.u32(); pad.end = r.u32();
      pad.pitch = SPL.clamp(r.i16(), -24, 24); pad.fine = SPL.clamp(r.i16(), -50, 50);
      pad.level = Math.min(127, r.u8()); pad.pan = SPL.clamp(r.i16(), -50, 50);
      pad.oneShot = (r.u8() & 1) === 1; pad.reverse = r.u8() !== 0; pad.group = r.u8() % 17;
      pad.attack = r.u8(); pad.decay = r.u8(); pad.sustain = r.u8(); pad.release = r.u8(); pad.ownTempo = r.u16();
    }
    var r0 = new Reader(u8, 8);
    while (!r0.done() && r0.ok) {
      var tag = String.fromCharCode(r0.u8(), r0.u8(), r0.u8(), r0.u8()), len = r0.u32();
      if (!r0.ok || r0.p + len > u8.length) throw new Error('Proyecto de Melodee dañado (sección «' + tag + '»).');
      var r = new Reader(u8, r0.p, r0.p + len); r0.p += len;
      out.sections[tag] = (out.sections[tag] || 0) + 1;
      var t, p, T, pat, n, k, c;
      switch (tag) {
        case 'PROJ':
          out.name = r.text(); out.tempo = SPL.clamp(r.u16(), 300, 3000) / 10; out.swing = r.u8(); out.root = r.u8() % 12; out.scale = r.u8();
          break;
        case 'TPQN': fileTicks = Math.max(1, r.u16()); break;
        case 'TRAK':
          t = r.u8(); if (t >= 16) break;
          T = trk(t); T.engine = r.u8(); T.preset = r.u16(); T.name = r.text();
          n = r.u8(); r.skip(2 * n);                                         // valores del motor
          T.level = Math.min(127, r.u8()); T.pan = r.i16(); r.u8(); r.u8(); T.mute = r.u8() !== 0; T.solo = r.u8() !== 0;
          T.pattern = r.u8(); r.u8(); r.i16(); r.u8();                        // patrón, disposición, octava, última nota
          n = r.u8(); r.skip(4 * n);                                          // modulación
          r.u8(); n = Math.min(6, r.u8()); r.skip(n * (2 + 12));              // cadena de efectos
          r.u8(); r.u8(); r.u8(); r.u8(); r.u8();                             // banco, último pad, 16 Levels
          n = r.u8(); for (k = 0; k < n && r.ok; k++) readPad(r, T);
          break;
        case 'KITX':
          t = r.u8(); if (t >= 16) break;
          T = trk(t); n = r.u8(); for (k = 0; k < n && r.ok; k++) readPad(r, T);
          break;
        case 'PAD4':
          t = r.u8(); if (t >= 16) break;
          T = trk(t); n = r.u8();
          for (k = 0; k < n && r.ok; k++) {
            var pn = r.u8() % PADS, P4 = T.pads[pn] || (T.pads[pn] = { n: pn }), fl = r.u8();
            P4.loop = !!(fl & 1); P4.loopLock = !!(fl & 2); P4.mono = !!(fl & 4); P4.decayFromStart = !!(fl & 8);
            P4.loopStart = r.u32(); r.u8(); r.u8(); r.u8();                   // link, offset, sensibilidad
            P4.filter = r.u8(); P4.cutoff = r.u8(); P4.resonance = r.u8(); r.skip(5);
            P4.warp = r.u8(); P4.beats = r.u8(); P4.gain = r.i16();
          }
          break;
        case 'PCOL': case 'PKCL':                                             // color propio del pad / el que traía el kit (0xRRGGBB)
          t = r.u8(); if (t >= 16) break;
          T = trk(t); n = r.u8();
          for (k = 0; k < n && r.ok; k++) { var cn = r.u8() % PADS, cv = r.u32() % 0x1000000; (T[tag === 'PCOL' ? 'colors' : 'kitColors'] = T[tag === 'PCOL' ? 'colors' : 'kitColors'] || {})[cn] = cv; }
          break;
        case 'SMPL': case 'SMPX':
          n = tag === 'SMPX' ? r.u16() : r.u8();
          out.samples[n] = { path: r.text(), name: r.text() };
          break;
        case 'EVNT':
          t = r.u8(); p = r.u8(); if (t >= 16 || p >= 128) break;
          pat = trk(t).pats[p] = { len: Math.max(1, ticks(r.u32())), div: r.u8(), events: [] };
          c = r.u32();
          for (k = 0; k < c && r.ok; k++) {
            var ev = { tick: ticks(r.u32()), len: Math.max(1, ticks(r.u16())), key: r.u8(), vel: SPL.clamp(r.u8(), 1, 127), chance: Math.min(100, r.u8()), flags: r.u8(), pitch: 0, slice: 0 };
            if (r.ok) pat.events.push(ev);
          }
          break;
        case 'ELEN': case 'PTCH': case 'SLCE':
          t = r.u8(); p = r.u8(); pat = out.tracks[t] && out.tracks[t].pats[p]; c = r.u32();
          for (k = 0; k < c && r.ok; k++) {
            var at = r.u32(), v = tag === 'ELEN' ? r.u32() : r.u8();
            var e = pat && pat.events[at]; if (!e) continue;
            if (tag === 'ELEN') e.len = Math.max(1, ticks(v));
            else if (tag === 'PTCH') e.pitch = v >= 128 ? v - 256 : v;
            else e.slice = v;                                                  // corte + 1 (255: al azar)
          }
          break;
        case 'TIME':
          out.sig = r.u8(); out.seqTempo = r.u8() !== 0;
          for (k = 0; k < 16; k++) { v = r.u16(); if (v) out.patTempo[k] = SPL.clamp(v, 300, 3000) / 10; }
          break;
        case 'TIM2':
          c = r.u8(); for (k = 0; k < c && r.ok; k++) { v = r.u16(); if (v) out.patTempo[k] = SPL.clamp(v, 300, 3000) / 10; else delete out.patTempo[k]; }
          break;
        case 'PLGT':                                                          // pista de plug-in: TRAK decía «ninguno»
          t = r.u8(); k = r.u8(); if (t >= 16 || !r.ok) break;
          T = trk(t); T.engine = 8; T.plugin = k;
          break;
        case 'PLUG':
          k = r.u8(); n = r.u16();
          var pth = r.b.subarray(r.p, Math.min(r.end, r.p + n)); r.skip(n);
          c = r.u32(); var st = r.b.slice(r.p, Math.min(r.end, r.p + c)); r.skip(c);
          var pl = { path: new TextDecoder('utf-8').decode(pth), state: st, name: '' };
          if (!r.done()) { r.u32(); pl.name = r.text(); }
          if (r.ok) out.plugins[k] = pl;
          break;
        case 'PSIG':
          c = r.u8(); for (k = 0; k < c && r.ok; k++) { v = r.u8(); if (v) out.patSig[k] = v - 1; }
          break;
      }
    }
    return out;
  };

  /* ---------- cortes guardados en el WAV («atem»: JSON con «Slice 0», «Slice 1»… Start / End) ---------- */
  X.wavSlices = function (u8) {
    try {
      if (!u8 || u8.length < 12 || String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'RIFF') return [];
      var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), i = 12;
      while (i + 8 <= u8.length) {
        var id = String.fromCharCode(u8[i], u8[i + 1], u8[i + 2], u8[i + 3]), len = dv.getUint32(i + 4, true);
        if (id === 'atem') {
          var j = JSON.parse(new TextDecoder().decode(u8.subarray(i + 8, i + 8 + len)).replace(/\0+$/, ''));
          var v0 = j.value0 || {}, n = Number(v0['Num slices']) || 0, out = [];
          for (var s = 0; s < n; s++) { var sl = v0['Slice ' + s]; if (sl) out.push({ start: Number(sl.Start) || 0, end: Number(sl.End) || 0 }); }
          return out;
        }
        i += 8 + len + (len & 1);
      }
    } catch (e) { SPL.step('Melodee: cortes del WAV ilegibles (' + (e.message || e) + ')'); }
    return [];
  };

  /* ---------- plug-ins ---------- */
  // ¿Es BassHead? (Melodee/Plugins/BassHead/BassHead.clap, o su nombre)
  X.isBassHead = function (pl) { return !!pl && (/(^|\/)basshead(\.clap)?($|\/)/i.test(String(pl.path || '')) || /^basshead$/i.test(String(pl.name || ''))); };
  // estado guardado por Melodee («MCLP» + el del plug-in) → el texto de BassHead («basshead 1…»)
  X.pluginState = function (u8) {
    if (!u8 || !u8.length) return '';
    var b = u8.length >= 4 && String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) === 'MCLP' ? u8.subarray(4) : u8;
    var t = new TextDecoder('utf-8').decode(b).replace(/\0[\s\S]*$/, '');
    return /^basshead /.test(t) ? t : '';
  };

  /* ---------- la ruta de una muestra ---------- */
  // «/media/MPC SAMPLE/Melodee/Projects/x Samples/a.wav» → «Melodee/Projects/x Samples/a.wav» (desde la raíz de la tarjeta)
  X.cardPath = function (p) {
    p = String(p || '').replace(/\\/g, '/');
    var m = /^\/(?:media|mnt|run\/media\/[^/]+)\/[^/]+\/(.*)$/.exec(p);
    return m ? m[1] : p.replace(/^\/+/, '');
  };

  /* ---------- datos → modelo de la app ---------- */
  X.decode = async function (src, opts) {
    opts = opts || {};
    SPL.step('Melodee: leyendo ' + (src.name || 'proyecto') + '.mldp');
    var D = X.parse(await src.mldp());
    var P = { v: 2, name: opts.name || D.name || src.name || 'Proyecto de Melodee', origin: 'Melodee', padOrder: 'bottom', pads: [], padById: {}, patterns: [], tracks: [], warnings: [], levelScale: 'mpc' };
    P.melodee = { file: (src.name || D.name) + '.mldp', tracks: [] };

    // pistas de kit con sonidos o notas; las demás, aviso
    var kits = [], other = [], bass = [];
    Object.keys(D.tracks).map(Number).sort(function (a, b) { return a - b; }).forEach(function (t) {
      var T = D.tracks[t];
      var sounds = Object.keys(T.pads).some(function (n) { var x = T.pads[n]; return x.sample != null && x.sample !== 0xffff && D.samples[x.sample]; });
      var notes = Object.keys(T.pats).some(function (p) { return T.pats[p].events.length; });
      var plug = T.engine === 8 ? D.plugins[T.plugin] : null;
      if (T.engine === 6) { if (sounds || notes) kits.push(T); }
      else if (plug && X.isBassHead(plug)) { T.plug = plug; bass.push(T); }
      else if (T.engine && (notes || T.engine !== 7)) other.push((T.name || ('Pista ' + (t + 1))) + ' (' + (plug ? (plug.name || String(plug.path).split('/').pop()) : (ENGINES[T.engine] || ('motor ' + T.engine))) + ')');
    });
    if (other.length) P.warnings.push('Pistas de Melodee que la app no carga (solo pistas de kit y de BassHead): ' + other.join(', ') + '.');
    if (!kits.length && !bass.length) P.warnings.push('El proyecto no tiene pistas de kit con sonidos o notas.');

    // bancos: cada pista de kit ocupa los bancos que usa; con una sola pista, los mismos nombres
    var many = kits.length > 1, next = 0, appBank = {}, lost = 0;
    kits.forEach(function (T) {
      var used = {};
      Object.keys(T.pads).forEach(function (n) { var x = T.pads[n]; if (x.sample != null && D.samples[x.sample]) used[n >> 4] = 1; });
      Object.keys(T.pats).forEach(function (p) { T.pats[p].events.forEach(function (e) { var n = e.key - FIRST_NOTE; if (n >= 0 && n < PADS) used[n >> 4] = 1; }); });
      Object.keys(used).map(Number).sort(function (a, b) { return a - b; }).forEach(function (mb) {
        var letter = !many ? M.BANKS[mb] : (next < M.BANKS.length ? M.BANKS[next] : null); next++;
        if (!letter) { lost++; return; }
        appBank[T.t + ':' + mb] = letter;
        if (many) (P.bankLabels = P.bankLabels || {})[letter] = (T.name || ('Pista ' + (T.t + 1))) + ' · ' + 'ABCDEFGH'[mb];
      });
      P.melodee.tracks.push({ t: T.t, name: T.name });
    });
    if (lost) P.warnings.push(lost + ' banco(s) de Melodee no caben en los ' + M.BANKS.length + ' bancos de la app y no se han cargado.');

    // muestras (cada archivo se lee una vez)
    var cache = {}, missing = [], decodeErr = [];
    async function sampleBytes(n) {
      if (cache[n] !== undefined) return cache[n];
      var s = D.samples[n], b = null;
      if (s) { try { b = await src.getSample(X.cardPath(s.path)); } catch (e) { b = null; } }
      if (!b && s) missing.push(String(s.path).split('/').pop());
      return (cache[n] = b);
    }
    function idOf(T, n) { var L = appBank[T.t + ':' + (n >> 4)]; return L ? M.padLabel(L, n & 15) : null; }
    var freeIds = function () {
      var out = [];
      M.BANKS.forEach(function (b) { for (var i = 1; i <= 16; i++) { var id = M.padLabel(b, i - 1); if (!P.padById[id]) out.push(id); } });
      return out;
    };

    async function makePad(T, x, id, sliceRange) {
      var bytes = await sampleBytes(x.sample); if (!bytes) return null;
      var s = D.samples[x.sample], nm = String(s.name || String(s.path).split('/').pop().replace(/\.[^.]+$/, '') || id);
      var pad = M.newPad(P, id);
      try { M.setPadAudio(pad, await M.decode(bytes), nm); }
      catch (e) { decodeErr.push(String(s.path).split('/').pop() + ' (' + (e.message || e) + ')'); M.removePad(P, id); return null; }
      var fr = pad.frames;
      var st = sliceRange ? sliceRange.start : x.start, en = sliceRange ? sliceRange.end : x.end;
      pad.start = SPL.clamp(Math.round(st || 0), 0, Math.max(0, fr - 1));
      // fin: 0 = el final; si no, el último fotograma que suena (como el End de la MPC; los cortes del WAV ya van pasado)
      pad.end = !en ? fr : Math.min(fr, en + (sliceRange ? 0 : (en < fr ? 1 : 0)));
      if (pad.end <= pad.start) pad.end = fr;
      pad.loop = !!x.loop;
      pad.loopTop = SPL.clamp(x.loopLock === false ? (x.loopStart || 0) : pad.start, pad.start, Math.max(pad.start, pad.end - 1));
      pad.gate = x.oneShot === false; pad.reverse = !!x.reverse;
      pad.level = x.level == null ? 100 : x.level; pad.pan = x.pan || 0;
      pad.pitch = x.pitch || 0; pad.fine = x.fine || 0; pad.mute = x.group || 0;
      // envolvente de Melodee (0–100; tiempo = 1 ms · 10000^(v/100)) → la de la app (127 = 3 s)
      var secs = function (v) { return 0.001 * Math.pow(10000, SPL.clamp(v || 0, 0, 100) / 100); };
      pad.attack = SPL.clamp(Math.round(secs(x.attack) * 0.3 / 3 * 127), 0, 127);
      pad.release = SPL.clamp(Math.round((secs(x.release) * 0.5 + 0.003) / 3 * 127), 0, 127); pad.hold = 100;
      pad.mlEnv = { attack: x.attack, decay: x.decay, sustain: x.sustain, release: x.release, decayFromStart: !!x.decayFromStart };
      if (T.colors && T.colors[x.n] != null) pad.color = T.colors[x.n];
      // Warp «Seq» de Melodee (warp = 1: sigue el tempo; «beats» negras, o 0 = su tempo propio en décimas) → STRETCH
      if (x.warp === 1 && !sliceRange) {
        var wb = x.beats > 0 ? x.beats : (x.ownTempo > 0 ? (pad.end - pad.start) / pad.sr * (x.ownTempo / 10) / 60 : 0);
        if (wb > 0.05) pad.stretch = { beats: Math.round(wb * 100) / 100 };
      }
      pad.melodee = { track: T.t, pad: x.n, sample: x.sample, file: s.path };
      pad.vinyl = true;
      return pad;
    }

    // pads
    for (var ki = 0; ki < kits.length; ki++) {
      var T = kits[ki];
      var ns = Object.keys(T.pads).map(Number).sort(function (a, b) { return a - b; });
      for (var j = 0; j < ns.length; j++) {
        var x = T.pads[ns[j]];
        if (x.sample == null || x.sample === 0xffff || !D.samples[x.sample]) continue;
        var id = idOf(T, x.n); if (!id) continue;
        await makePad(T, x, id);
      }
    }

    // patrones: el patrón p de todas las pistas de kit es el patrón p de la app (A01 = 1.º)
    var pats = {}, orphan = 0, sliceNo = 0, sliceMade = {}, sliceLost = 0, tuned = {};
    var sigOf = function (p) { var i = D.seqTempo && D.patSig[p] != null ? D.patSig[p] : D.sig; return SIGS[i] || SIGS[3]; };
    var bpmOf = function (p) { return D.seqTempo && D.patTempo[p] ? D.patTempo[p] : D.tempo; };
    for (ki = 0; ki < kits.length; ki++) {
      T = kits[ki];
      var ps = Object.keys(T.pats).map(Number).sort(function (a, b) { return a - b; });
      for (j = 0; j < ps.length; j++) {
        var p = ps[j]; if (p >= M.BANKS.length * 16) continue;
        var src0 = T.pats[p], sg = sigOf(p);
        var pid = M.padLabel(M.BANKS[p >> 4], p & 15);
        var pat = pats[pid] || (pats[pid] = { id: pid, bpm: Math.round(SPL.clamp(bpmOf(p), 20, 300) * 100) / 100, tsNum: sg[0], tsDen: sg[1], beats: 0, clips: {} });
        pat.beats = Math.max(pat.beats, src0.len / PPQ);
        for (var q = 0; q < src0.events.length; q++) {
          var e = src0.events[q];
          if (e.flags & 8) continue;                                           // silenciada
          var n = e.key - FIRST_NOTE; if (n < 0 || n >= PADS) { orphan++; continue; }
          var pid2 = idOf(T, n), pad = pid2 && P.padById[pid2];
          if (!pad) { orphan++; continue; }
          // golpe de un corte (Chop): una copia del pad con ese corte, en un pad libre
          if (e.slice && e.slice !== 255) {
            var key = pid2 + ':' + e.slice;
            if (sliceMade[key] === undefined) {
              var sl = X.wavSlices(await sampleBytes(T.pads[n].sample))[e.slice - 1], free = freeIds()[0];
              sliceMade[key] = null;
              if (sl && free) {
                var cp = await makePad(T, T.pads[n], free, sl);
                if (cp) { cp.name = (pad.name + ' · ' + e.slice).slice(0, 23); sliceMade[key] = cp.id; sliceNo++; }
              } else sliceLost++;
            }
            if (sliceMade[key]) pad = P.padById[sliceMade[key]];
          }
          var tt = (e.tick % src0.len) / PPQ, dd = e.len / PPQ;
          if (e.pitch) tuned[pad.id] = 1;
          (pat.clips[pad.id] = pat.clips[pad.id] || []).push({ t: tt, d: dd, v: e.vel, k: M.padNote(pad.index), _p: e.pitch || 0 });
        }
      }
    }
    // pistas de BassHead: sus notas tal cual (36–99 = A01–D16 de sus bancos), aparte de los pads; en Live, su VST3 con su estado
    P.plugins = bass.map(function (T) { return { t: T.t, name: T.name || 'BassHead', plugin: 'BassHead', state: X.pluginState(T.plug.state) }; });
    bass.forEach(function (T) {
      Object.keys(T.pats).map(Number).sort(function (a, b) { return a - b; }).forEach(function (p) {
        if (p >= M.BANKS.length * 16) return;
        var src0 = T.pats[p], sg = sigOf(p), pid = M.padLabel(M.BANKS[p >> 4], p & 15);
        var list = src0.events.filter(function (e) { return !(e.flags & 8); }).map(function (e) { return { t: (e.tick % src0.len) / PPQ, d: e.len / PPQ, v: e.vel, k: e.key }; });
        if (!list.length) return;
        var pat = pats[pid] || (pats[pid] = { id: pid, bpm: Math.round(SPL.clamp(bpmOf(p), 20, 300) * 100) / 100, tsNum: sg[0], tsDen: sg[1], beats: 0, clips: {} });
        pat.beats = Math.max(pat.beats, src0.len / PPQ);
        (pat.plug = pat.plug || {})[T.t] = list.sort(function (a, b) { return a.t - b.t || a.k - b.k; });
      });
    });
    if (bass.length) P.warnings.push(bass.length + ' pista(s) de BassHead: en Ableton Live van con el plugin BassHead (VST3) y sus ajustes de la MPC; en la app no se ven ni se editan.');

    // pads tocados con tono por nota (16 Levels Tune): pad cromático con sus notas en su pista
    Object.keys(pats).forEach(function (pid) {
      var pat = pats[pid];
      Object.keys(pat.clips).forEach(function (padId) {
        var list = pat.clips[padId], pad = P.padById[padId];
        if (pad && tuned[padId]) { pad.chromatic = true; list.forEach(function (nt) { nt.k = SPL.clamp(60 + nt._p, 0, 127); }); }
        list.forEach(function (nt) { delete nt._p; });
      });
      // los pads normales van al banco (clave = letra del banco, nota de la rejilla)
      Object.keys(pat.clips).forEach(function (padId) {
        var pad = P.padById[padId]; if (!pad || pad.chromatic) return;
        var L = pad.bank; pat.clips[L] = (pat.clips[L] || []).concat(pat.clips[padId]); delete pat.clips[padId];
      });
      Object.keys(pat.clips).forEach(function (k) { pat.clips[k].sort(function (a, b) { return a.t - b.t || a.k - b.k; }); });
      if (!pat.beats) pat.beats = pat.tsNum * 4 / pat.tsDen;
      P.patterns.push(pat);
    });
    if (sliceNo) P.warnings.push(sliceNo + ' corte(s) de Chop tocados en las secuencias se han puesto en pads libres (un pad por corte).');
    if (sliceLost) P.warnings.push(sliceLost + ' corte(s) de Chop no se han podido poner (sin pads libres o sin cortes en el WAV): suenan con el pad entero.');
    if (Object.keys(tuned).length) P.warnings.push(Object.keys(tuned).length + ' pad(s) tocados con tono por nota (16 Levels Tune) pasan a cromático.');
    if (orphan) P.warnings.push(orphan + ' nota(s) de pads sin sonido se han quitado.');
    if (missing.length) P.warnings.push('Faltan ' + missing.length + ' muestra(s): ' + missing.slice(0, 8).join(', ') + (missing.length > 8 ? '…' : '') + '. Abre el zip o la carpeta con el .mldp y su carpeta «' + (D.name || src.name) + ' Samples».');
    if (decodeErr.length) P.warnings.push('No se pudieron leer: ' + decodeErr.join(', '));

    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    var bpm = Math.round(D.tempo * 100) / 100;
    P.tempo = { banks: M.BANKS.map(function () { return bpm; }), project: bpm, sel: D.seqTempo ? 'bank' : 'project', pats: {} };
    P.patterns.forEach(function (pt) { P.tempo.pats[pt.id] = pt.bpm; });
    if (!P.patterns.length) { M.newPattern(P, 'A01', { bpm: bpm, tsNum: SIGS[D.sig] ? SIGS[D.sig][0] : 4, tsDen: SIGS[D.sig] ? SIGS[D.sig][1] : 4 }); P.warnings.push('El proyecto no tiene patrones: se ha creado A01 vacío.'); }
    if (D.swing && D.swing !== 50) P.warnings.push('El swing de Melodee (' + D.swing + ' %) no se aplica a las notas.');
    M.tracks(P);
    SPL.step('Melodee: ' + kits.length + ' pista(s) de kit, ' + P.pads.length + ' pad(s), ' + P.patterns.length + ' patrón(es)');
    return P;
  };
})();

/* ===== sp404.js (SP Live Head / MPC-Head) ===== */
/* SP Live Head — proyectos de la SP-404MK2 → modelo de la app.
 * Origen: carpeta PROJECT_xx (PADCONF.BIN, PTN/*.BIN, SMPL/*.SMP), su .zip, o la propia SP por USB (sp-device.js).
 *
 * Formato (docs del proyecto «SP404MK2_formato_proyecto.md» y SparkyMK2 docs/re):
 *  - PADCONF.BIN (big-endian): 'RFPD'; ajustes del proyecto en 0x10 (28 palabras; palabra 12+banco = protección (bit 0) y
 *    tempo del banco ×100 (bits 1–16)); nombre en 0x80; 160 registros de pad de 43 palabras en 0xA0; nombres en 0x6C20.
 *    Campo n del pad = parámetro 0x66+n: 0 tamaño .SMP, 1 Start, 2 End (bytes), 3 Level, 4 Gate, 5 Loop (7FFFFFFF = sí),
 *    7 Mute Group, 9 BPM×100, 10 banderas (32 = One Shot), 11 Loop Top (bytes), 13 Pitch, 14 Fine, 15 Play Mode
 *    (1/3 = al revés), 18 Balance (64 = centro).
 *  - PTN: registros de 8 bytes (b0 = ticks hasta el siguiente, b1 = 0x2F + pad dentro del grupo, b2 & 0x0F = grupo
 *    (0 = A–E, 1 = F–J), b3 = tecla cromática, b4 = velocidad, b6–7 = duración en ticks); fin 0x8C + pie de 8 bytes. 480 ppq.
 *  - SMP: 'RFWV', cabecera de 512 B, PCM 16 bit big-endian (mono o estéreo).
 */
(function () {
  'use strict';
  var SPL = window.SPL, M = SPL.model;
  var Q = SPL.sp = {};
  var NAMES = 'ABCDEFGHIJ';
  /* Tecla de las notas tocadas en CHROMATIC (b3) = 133 + posición del pad en la escala (0 = pad 13, abajo a la izquierda … 15 = pad 4).
     El tono original es el «pad del 0» (ajuste de la SP, que no va en el proyecto): con el 0 en el pad 5 (lo del usuario) b3 = 141 + semitonos
     (−8…+7 = 133…148, el rango de «demo sh»; las notas de TR-REC llevan 141). Con el 0 en el pad 9, b3 = 137 + semitonos («demo sh 2»).
     Corregido el 04-12-2026: antes se usaba el orden de los pads de arriba abajo (b3 − 137 con el 0 en el pad 5: la SP tocaba lo enviado
     por la app 4 semitonos más bajo y la escala de la app no era la de la SP). La app usa su ajuste «0 en el pad N» (CHROMATIC). */
  Q.chromZeroPad = function () { try { var z = Number(localStorage.getItem('splive.chromZero')); return z >= 1 && z <= 16 ? z : 5; } catch (e) { return 5; } };
  Q.b3Zero = function () { return 133 + M.chromPos(Q.chromZeroPad() - 1); };

  function padname(i) { return NAMES[Math.floor(i / 16)] + String(i % 16 + 1).padStart(2, '0'); }
  function ascii(u8, a, b) { var s = ''; for (var i = a; i < b && u8[i] !== 0; i++) s += u8[i] < 128 ? String.fromCharCode(u8[i]) : '�'; return s.trim(); }

  // ---------- origen: zip, carpeta o lista {ruta: leer()} ----------
  function normPath(p) { return p.replace(/\\/g, '/').replace(/^\/+/, ''); }
  function skip(p) { return /^__MACOSX\//.test(p) || /(^|\/)\._/.test(p) || /(^|\/)\.DS_Store$/i.test(p); }
  Q.sourceFromZip = function (zip) {
    var list = [];
    zip.forEach(function (p, f) { if (!f.dir && !skip(p)) list.push({ path: normPath(p), read: function () { return f.async('uint8array'); } }); });
    return makeSource(list);
  };
  Q.sourceFromFiles = function (fileList) {
    var list = [];
    Array.prototype.forEach.call(fileList, function (f) {
      var p = normPath(f.webkitRelativePath || f.name);
      if (!skip(p)) list.push({ path: p, read: function () { return f.arrayBuffer().then(function (b) { return new Uint8Array(b); }); } });
    });
    return makeSource(list);
  };
  Q.makeSource = makeSource;
  function makeSource(list) {
    var pc = null;
    list.forEach(function (e) { if (/(^|\/)padconf\.bin$/i.test(e.path) && (!pc || e.path.length < pc.path.length)) pc = e; });
    if (!pc) return null;
    var root = pc.path.slice(0, pc.path.length - 'PADCONF.BIN'.length), files = {};
    list.forEach(function (e) { if (e.path.toLowerCase().indexOf(root.toLowerCase()) === 0) files[e.path.slice(root.length).toLowerCase()] = e; });
    return { files: files, root: root };
  }

  // ---------- PADCONF ----------
  Q.readPadconf = function (u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8.length < 0x6C00 || String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'RFPD') throw new Error('PADCONF.BIN no es válido (no empieza por RFPD).');
    var ver = u8[8], v2 = ver === 2;
    var padsAt = v2 ? 0x80 : 0xA0, namesAt = v2 ? 0x6C00 : 0x6C20;
    var set = []; for (var i = 0; i < 28; i++) set.push(dv.getUint32(0x10 + i * 4, false));
    var pads = [];
    for (var idx = 0; idx < 160; idx++) {
      var w = [], o = padsAt + idx * 172;
      for (var k = 0; k < 43; k++) w.push(dv.getUint32(o + k * 4, false));
      pads.push({ idx: idx, w: w, name: u8.length >= namesAt + (idx + 1) * 24 ? ascii(u8, namesAt + idx * 24, namesAt + (idx + 1) * 24) : '' });
    }
    return { version: ver, name: v2 ? '' : ascii(u8, 0x80, 0xA0), settings: set, pads: pads };
  };
  /* Palabra 0 de los ajustes (0x10): bits 0–15 tempo del proyecto ×100, bit 16 TEMPO SEL (1 = PROJECT) (SparkyMK2, parámetros 0A/0B) */
  Q.projectTempo = function (set) { var v = ((set[0] >>> 0) & 0xFFFF) / 100; return { project: v >= 20 ? v : 90, sel: ((set[0] >>> 16) & 1) ? 'project' : 'bank' }; };
  Q.bankTempos = function (set) { var t = []; for (var b = 0; b < 10; b++) { var v = ((set[12 + b] >>> 1) & 0xFFFF) / 100; t.push(v > 20 ? v : 90); } return t; };

  // ---------- SMP → WAV ----------
  Q.smpToWav = function (u8) {
    if (u8.length < 512 || String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'RFWV') throw new Error('no es un .SMP de la SP-404MK2');
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var sr = dv.getUint32(8, false) || 48000, ch = dv.getUint32(12, false) || 1;
    var n = Math.floor((u8.length - 512) / 2) * 2;
    var wav = new Uint8Array(44 + n), o = new DataView(wav.buffer);
    function str(off, s) { for (var i = 0; i < s.length; i++) wav[off + i] = s.charCodeAt(i); }
    str(0, 'RIFF'); o.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
    o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, ch, true); o.setUint32(24, sr, true);
    o.setUint32(28, sr * ch * 2, true); o.setUint16(32, ch * 2, true); o.setUint16(34, 16, true);
    str(36, 'data'); o.setUint32(40, n, true);
    for (var i = 0; i < n; i += 2) { wav[44 + i] = u8[512 + i + 1]; wav[44 + i + 1] = u8[512 + i]; }
    return { wav: wav, sr: sr, ch: ch, frames: Math.floor(n / 2 / ch) };
  };

  // ---------- PTN ----------
  Q.readPtn = function (d) {
    var n = Math.floor(d.length / 8);
    if (n < 3) throw new Error('patrón demasiado corto');
    var foot = d.subarray(d.length - 8), bars = foot[0] || 1, tsCode = foot[4];
    var t = 0, notes = [], other = 0, endAt = n - 2, events = [];
    for (var i = 0; i < n - 1; i++) { if (d[i * 8 + 1] === 0x8C) { endAt = i; break; } }
    for (var j = 0; j < endAt; j++) {
      var r = d.subarray(j * 8, j * 8 + 8), t0 = t;
      t += r[0];
      var b1 = r[1];
      if (b1 >= 0x2F && b1 <= 0x7E) notes.push({ t: t0, pad: (b1 - 0x2F) + 80 * (r[2] & 0x0F), dur: r[6] | (r[7] << 8), vel: r[4], b2: r[2], b3: r[3], b5: r[5] });
      else if (b1 === 0x8D) other++;
      // se guardan como eventos las notas, los Roll (0x8D) y las marcas 0x80 que llevan algo más que la espera (b7 = FF: ¿marca de grabación?)
      // todos los registros como eventos (las esperas 0x80 «vacías» se marcan: al reescribir un patrón editado se pueden quitar)
      events.push({ t: t0, b: Array.prototype.slice.call(r), wait: b1 === 0x80 && !(r[2] || r[3] || r[4] || r[5] || r[6] || r[7]) });
    }
    // compás: por los ticks (480 por negra) si cuadran con los compases del pie; si no, por la tabla de SparkyMK2
    var num = t / (bars * 480);
    if (!(Math.abs(num - Math.round(num)) < 1e-9 && num >= 1 && num <= 7)) num = ({ 0: 4, 1: 3, 2: 2, 3: 3, 4: 5, 5: 6, 6: 7 })[tsCode] || 4;
    num = Math.round(num);
    return { bars: bars, tsNum: num, tsCode: tsCode, ticks: t || bars * num * 480, notes: notes, other: other, events: events };
  };

  /* Escribe un PTN (inverso exacto de readPtn; comprobado byte a byte con los patrones del usuario).
     events = [{ t: tick, b: [8 bytes] }] (notas 0x2F+pad y Roll 0x8D; b[0] se calcula). Cada registro lleva en b0 los ticks
     hasta el siguiente; si pasan de 255 se añaden registros de espera 0x80. Al final: 00 8C y el pie. */
  Q.TS_CODE = { 4: 0, 3: 1, 2: 2, 5: 4, 6: 5, 7: 6 };
  Q.writePtn = function (events, ticks, bars, tsCode) {
    var ev = events.slice().sort(function (a, b) { return a.t - b.t; }), out = [], cur = 0;
    function wait(n) { while (n > 0) { var k = Math.min(255, n); out.push([k, 0x80, 0, 0, 0, 0, 0, 0]); n -= k; } }
    if (ev.length && ev[0].t > 0) wait(ev[0].t);
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], next = i + 1 < ev.length ? ev[i + 1].t : ticks, gap = Math.max(0, next - e.t), r = e.b.slice(0, 8);
      r[0] = Math.min(255, gap); out.push(r); wait(gap - r[0]);
    }
    if (!ev.length) wait(ticks);
    out.push([0, 0x8C, 0, 0, 0, 0, 0, 0]);
    out.push([bars & 255, 0, 0, 0, tsCode & 255, 0x80, bars & 255, 1]);
    var u = new Uint8Array(out.length * 8); out.forEach(function (r, i) { u.set(r, i * 8); });
    return u;
  };

  /* Decodifica un origen (zip, carpeta o SP por USB) → modelo de la app.
     opts.live = { words: [160 × [43 palabras]], names: [160], tempos: [10] } (estado real leído por USB: manda sobre PADCONF) */
  Q.decode = async function (src, opts) {
    opts = opts || {};
    SPL.step('Leyendo PADCONF.BIN');
    var pc = Q.readPadconf(await src.files['padconf.bin'].read());
    var tempos = (opts.live && opts.live.tempos) || Q.bankTempos(pc.settings);
    var pt = (opts.live && opts.live.words) && opts.live.setWords ? Q.projectTempo(opts.live.setWords) : Q.projectTempo(pc.settings);
    var tSel = pt.sel, tProj = pt.project;
    function tempoFor(bank) { return tSel === 'project' ? tProj : tempos[bank]; }
    var P = { v: 2, name: opts.name || pc.name || 'SP-404MK2', origin: 'SP-404MK2', padOrder: 'top', pads: [], padById: {}, patterns: [], tracks: [], warnings: [] };
    if (pc.version === 2) P.warnings.push('PADCONF.BIN de una versión antigua del firmware (sin nombre de proyecto).');
    SPL.step('Convirtiendo muestras (.SMP → WAV)');
    var smpKeys = [];
    for (var i = 0; i < 160; i++) {
      var w = (opts.live && opts.live.words && opts.live.words[i]) || pc.pads[i].w;
      var nm = (opts.live && opts.live.names && opts.live.names[i] != null) ? opts.live.names[i] : pc.pads[i].name;
      if (!w || !w[0]) continue;
      var key = ('smpl/BANK' + (Math.floor(i / 16) + 1) + '-' + String(i % 16 + 1).padStart(2, '0') + '.smp').toLowerCase();
      smpKeys.push({ i: i, w: w, nm: nm, key: key });
    }
    for (var s = 0; s < smpKeys.length; s++) {
      var it = smpKeys[s], f = src.files[it.key], id = padname(it.i);
      if (opts.onProgress) opts.onProgress(s, smpKeys.length, id);
      if (!f) { P.warnings.push('Falta la muestra ' + id + ' (' + it.key.toUpperCase() + ').'); continue; }
      var cv;
      try { cv = Q.smpToWav(await f.read()); } catch (e) { P.warnings.push('Muestra ' + id + ' no convertida: ' + e.message); continue; }
      var pad = M.newPad(P, id), w2 = it.w, bpf = 2 * cv.ch;
      function fr(bytes) { return Math.max(0, Math.min(cv.frames, Math.floor((bytes - 512) / bpf))); }
      pad.name = it.nm || id; pad.data = cv.wav; pad.sr = cv.sr; pad.ch = cv.ch; pad.frames = cv.frames;
      pad.start = w2[1] ? fr(w2[1]) : 0;
      pad.end = w2[2] ? fr(w2[2]) : cv.frames; if (!(pad.end > pad.start)) { pad.start = 0; pad.end = cv.frames; }
      pad.loopTop = w2[11] ? fr(w2[11]) : pad.start;
      pad.level = w2[3] > 0 && w2[3] <= 127 ? w2[3] : 127;
      pad.gate = w2[4] === 1; pad.loop = w2[5] === 0x7FFFFFFF;
      M.spExtras(pad, w2);
      pad.mute = w2[7] <= 10 ? w2[7] : 0;
      var tn = M.pitchFromSp(w2); pad.pitch = tn.pitch; pad.fine = tn.fine; pad.vinyl = tn.vinyl;
      if (!tn.vinyl && tn.stretch && Math.abs(tn.stretch - 10000) > 50) P.warnings.push('Pad ' + id + ': Time Stretch ' + (tn.stretch / 100).toFixed(1) + ' % (Vinyl apagado): la app no lo aplica.');
      var bal = w2[18]; pad.pan = (bal >= 13 && bal <= 115) ? Math.max(-50, Math.min(50, bal - 64)) : 0;
      pad.wav = id + '_' + M.cleanName(pad.name) + '.wav';
      pad.spRaw = w2.slice(0, 25);
    }
    SPL.step('Leyendo patrones');
    var ptns = Object.keys(src.files).filter(function (k) { return /^ptn\/ptn\d+\.bin$/.test(k); }).sort();
    var chromVals = {}, raw = [];
    for (var j = 0; j < ptns.length; j++) {
      var k = parseInt(ptns[j].replace(/\D/g, ''), 10);
      if (!(k >= 1 && k <= 160)) continue;
      try {
        var pt = Q.readPtn(await src.files[ptns[j]].read());
        raw.push({ id: padname(k - 1), bpm: tempoFor(Math.floor((k - 1) / 16)), pt: pt, file: 'PTN/PTN' + String(k).padStart(5, '0') + '.BIN' });
        pt.notes.forEach(function (e) { if (e.b3 && P.padById[padname(e.pad)]) (chromVals[e.pad] = chromVals[e.pad] || {})[e.b3] = 1; });
        if (pt.other) P.warnings.push('Patrón ' + padname(k - 1) + ': ' + pt.other + ' evento(s) de Roll Set no se han convertido.');
      } catch (e) { P.warnings.push('Patrón ' + ptns[j] + ' no leído: ' + e.message); }
    }
    // pad tocado con CHROMATIC = notas con varias teclas (b3). Una sola tecla no basta: en «demo sh 2» A13–A15 (bombo, charles,
    // caja) llevan todas b3 = 141 y no son cromáticos. El resto del banco sigue en su Drum Rack; b3 se conserva al guardar en la SP.
    Object.keys(chromVals).forEach(function (pi) { if (Object.keys(chromVals[pi]).length > 1) P.padById[padname(Number(pi))].chromatic = true; });
    raw.forEach(function (r) {
      var pat = { id: r.id, bpm: r.bpm, tsNum: r.pt.tsNum, tsDen: 4, beats: r.pt.ticks / 480, clips: {} };
      var b3z = Q.b3Zero();
      r.pt.notes.forEach(function (e) {
        var pad = P.padById[padname(e.pad)];
        if (!pad) { return; }
        var t = (e.t % r.pt.ticks) / 480, d = Math.max(e.dur, 1) / 480, v = Math.max(1, Math.min(127, e.vel)), n;
        if (pad.chromatic) (pat.clips[pad.id] = pat.clips[pad.id] || []).push(n = { t: t, d: d, v: v, k: 60 + (e.b3 ? e.b3 - b3z : 0) });
        else { (pat.clips[pad.bank] = pat.clips[pad.bank] || []).push(n = { t: t, d: d, v: v, k: M.padNote(pad.index) }); if (e.b3) n.b3 = e.b3; }
        if (e.b2 & 0xF0) n.x = e.b2 & 0xF0;          // bits de la SP sin descifrar: se conservan al volver a escribir
      });
      Object.keys(pat.clips).forEach(function (key) { pat.clips[key] = cleanNotes(pat.clips[key], pat.beats); });
      // para guardar en la SP: archivo, Roll y marcas (eventos que no son notas) y la firma para saber si se ha editado
      pat.sp = { file: r.file, ticks: r.pt.ticks, tsCode: r.pt.tsCode, tsNum: r.pt.tsNum,
        extra: r.pt.events.filter(function (ev) { return !ev.wait && !(ev.b[1] >= 0x2F && ev.b[1] <= 0x7E); }), sig: null };
      P.patterns.push(pat);
    });
    var lost = 0; raw.forEach(function (r) { r.pt.notes.forEach(function (e) { if (!P.padById[padname(e.pad)]) lost++; }); });
    if (lost) P.warnings.push(lost + ' nota(s) de pads sin muestra no se han cargado.');
    P.patterns.sort(function (a, b) { return M.cmpId(a.id, b.id); });
    P.patterns.forEach(function (pt) { if (pt.sp) pt.sp.sig = Q.patSig(pt); });
    P.spPatIds = P.patterns.map(function (pt) { return pt.id; });
    if (!P.patterns.length) { M.newPattern(P, 'A01', { bpm: tempoFor(0), tsNum: 4, tsDen: 4 }); P.warnings.push('El proyecto no tiene patrones: se ha creado A01 vacío.'); }
    M.tracks(P);
    P.spInfo = { name: pc.name, tempos: tempos.slice(), project: tProj, sel: tSel, version: pc.version };
    P.tempo = { banks: tempos.slice(), project: tProj, sel: tSel };
    M.syncTempos(P);
    if (tSel === 'project') P.warnings.push('TEMPO SEL de este proyecto = PROJECT: todos los patrones van al tempo del proyecto (' + SPL.fmtBpm(tProj) + ' BPM), no al de su banco.');
    if (SPL.screens) { try { var pics = await SPL.screens.readFromSource(src); if (pics) P.pictures = pics; } catch (e) { SPL.step('Pantallas no leídas: ' + e.message); } }
    return P;
  };

  /* Firma de un patrón: si cambia, el patrón se ha editado en la app y hay que volver a escribirlo */
  Q.patSig = function (pat) {
    var c = {};
    Object.keys(pat.clips).sort().forEach(function (k) {
      var l = pat.clips[k]; if (!l || !l.length) return;
      c[k] = l.map(function (n) { return [Math.round(n.t * 480), Math.round(n.d * 480), n.v, n.k, n.b3 || 0, n.x || 0]; })
        .sort(function (a, b) { return a[0] - b[0] || a[3] - b[3]; });
    });
    return JSON.stringify({ c: c, b: Math.round(pat.beats * 480), n: pat.tsNum });
  };
  Q.patEdited = function (pat) { return !pat.sp || pat.sp.sig !== Q.patSig(pat); };
  Q.patIndex = function (id) { return M.BANKS.indexOf(id[0]) * 16 + Number(id.slice(1)) - 1; };
  Q.patFile = function (id) { return 'PTN/PTN' + String(Q.patIndex(id) + 1).padStart(5, '0') + '.BIN'; };
  /* Patrón de la app → PTN de la SP. Notas de pads sin muestra no se escriben. Los Roll y marcas del original se conservan
     si la longitud no ha cambiado. Devuelve { bytes, notes, skipped, lostExtra } */
  Q.patternToPtn = function (P, pat) {
    var ticks = Math.max(1, Math.round(pat.beats * 480)), tsNum = pat.tsNum || 4;
    var bars = Math.max(1, Math.round(ticks / (480 * tsNum)));
    var tsCode = pat.sp && pat.sp.tsNum === tsNum ? pat.sp.tsCode : (Q.TS_CODE[tsNum] != null ? Q.TS_CODE[tsNum] : 0);
    var ev = [], skipped = 0, count = 0;
    Object.keys(pat.clips).forEach(function (key) {
      var T = M.trackByIdx(P, key);
      (pat.clips[key] || []).forEach(function (n) {
        var pad, b3 = 0;
        if (P.padById[key]) { pad = P.padById[key]; b3 = Math.max(1, Math.min(255, Q.b3Zero() + (n.k - 60))); }      // pista cromática
        else { var i = M.padIndexFromNote(n.k); pad = i >= 0 ? P.padById[M.padLabel(key, i)] : null; b3 = n.b3 || 0; }
        if (!pad || (T && T.kind === 'chrom' && !P.padById[key])) { skipped++; return; }
        var idx = Q.patIndex(pad.id), t = Math.round(n.t * 480) % ticks;
        var dur = Math.max(1, Math.min(65535, Math.round(n.d * 480)));
        ev.push({ t: t, b: [0, 0x2F + (idx % 80), (idx >= 80 ? 1 : 0) | (n.x || 0), b3, Math.max(1, Math.min(127, Math.round(n.v || 100))), 0x40, dur & 255, dur >> 8] });
        count++;
      });
    });
    var lostExtra = 0;
    if (pat.sp && pat.sp.extra && pat.sp.extra.length) {
      if (pat.sp.ticks === ticks) pat.sp.extra.forEach(function (x) { ev.push({ t: x.t, b: x.b.slice() }); });
      else lostExtra = pat.sp.extra.length;
    }
    // la SP escribe las notas que empiezan a la vez por orden de pad; aquí también, para que sea estable
    ev.sort(function (a, b) { return a.t - b.t; });
    return { bytes: Q.writePtn(ev, ticks, bars, tsCode), notes: count, skipped: skipped, lostExtra: lostExtra };
  };

  // notas iguales y solapadas en la misma tecla (la SP las permite; Live no)
  function cleanNotes(list, L) {
    var per = {}, out = [];
    list.forEach(function (n) { (per[n.k] = per[n.k] || []).push(n); });
    Object.keys(per).forEach(function (k) {
      var a = per[k].sort(function (x, y) { return x.t - y.t; }), keep = [];
      a.forEach(function (n) {
        var last = keep[keep.length - 1];
        if (last && Math.abs(n.t - last.t) < 1e-6) return;
        if (last && last.t + last.d > n.t - 0.0005) last.d = Math.max(n.t - last.t - 0.0005, 0.01);
        keep.push(n);
      });
      keep.forEach(function (n) { n.d = Math.max(0.01, Math.min(n.d, L - n.t)); out.push(n); });
    });
    return out.sort(function (x, y) { return x.t - y.t || x.k - y.k; });
  }
  Q.cleanNotes = cleanNotes;

  /* Formato «sp» para las dos apps (SP Live Head y MPC-Head): zip de la SP o carpeta PROJECT_xx */
  SPL.formats.sp = {
    label: 'SP-404MK2',
    fromZip: async function (zip, name) {
      var src = Q.sourceFromZip(zip); if (!src) return null;
      SPL.step('Proyecto de la SP-404MK2');
      var P = await Q.decode(src, { name: String(name || '').replace(/\.zip$/i, '').replace(/^(SP404MK2_)?PROJECT_/i, '') });
      P.levelScale = 'sp'; return P;
    },
    fromFiles: async function (items, name) {
      var src = Q.sourceFromFiles(items); if (!src) return null;
      var P = await Q.decode(src, { name: String(name || '').replace(/^PROJECT_/i, '') });
      P.levelScale = 'sp'; return P;
    }
  };
})();

/* ---------------- DarkHead ⇄ máquinas ---------------- */
(function () {
  var M = SPL.model, X = self.DHMAQ = { SPL: SPL }, enc = new TextEncoder();
  /* abrir: un zip, un .koala, un .xpj/.mldp suelto o los archivos de una carpeta → el proyecto en común (P) */
  X.open = async function (files) {
    files = Array.prototype.slice.call(files); var P = null, f = files[0], nm = f ? f.name.replace(/\s*\(\d+\)\s*$/, '') : '', kinds = ['koala', 'sp', 'mpc'];
    if (files.length === 1 && !/\.(xpj|mldp)$/i.test(nm)) { var z; try { z = await JSZip.open(f); } catch (e) { throw new Error('No es un proyecto de Koala, de la MPC Sample ni de la SP-404 (' + (e.message || e) + ')'); } for (var i = 0; i < kinds.length && !P; i++) if (SPL.formats[kinds[i]]) P = await SPL.formats[kinds[i]].fromZip(z, nm); }
    else for (var j = 0; j < kinds.length && !P; j++) if (SPL.formats[kinds[j]]) P = await SPL.formats[kinds[j]].fromFiles(files, nm.replace(/\.[^.]+$/, ''));
    if (!P) throw new Error('No encuentro un proyecto de Koala, de la MPC Sample ni de la SP-404 en lo que has elegido'); M.fitMachine(P); return P;
  };
  function wavInfo(u8) { var i = M.parseWav(u8); return i; }
  function floatOf(u8) { var i = wavInfo(u8); if (!i || i.bits !== 16) return null; var dv = new DataView(u8.buffer, u8.byteOffset + i.dataAt, i.frames * i.ch * 2), ch = [], c, k; for (c = 0; c < i.ch; c++) ch.push(new Float32Array(i.frames)); for (k = 0; k < i.frames; k++) for (c = 0; c < i.ch; c++) ch[c][k] = dv.getInt16((k * i.ch + c) * 2, true) / 32768; return { sr: i.sr, ch: ch.slice(0, 2) }; }
  /* P → lo que entiende DarkHead: hasta 4 pistas de pads (bancos de 16) y una escena por patrón */
  X.toDark = function (P) {
    var W = [], pads = P.pads.filter(M.hasSound), used = {}, banks = []; pads.forEach(function (p) { if (!used[p.bank]) { used[p.bank] = 1; banks.push(p.bank); } }); banks.sort(); if (banks.length > 16) banks.length = 16;
    var per = banks.length <= 4 ? 1 : Math.ceil(banks.length / 4), nt = Math.ceil(banks.length / per) || 1, tracks = [], audio = {}, where = {}, loops = 0, extra = 0, lost = 0;
    for (var t = 0; t < nt; t++) tracks.push({ pads: [], name: banks.slice(t * per, t * per + per).join('+') });
    var mk = function (p, semi) { var a = 'm' + p.id; if (!audio[a]) { var f = floatOf(p.data); if (!f) return null; audio[a] = f; } var sr = audio[a].sr, db = M.levelDb(p.level); if (p.loop) loops++; return { a: a, n: String(p.name || p.id).slice(0, 20), s: (p.start || 0) / sr, e: (p.end || p.frames) / sr, v: isFinite(db) ? Math.round(db * 2) / 2 : -60, p: (p.pitch || 0) + (p.fine || 0) / 100 + (semi || 0), pan: (p.pan || 0) / 50, g: p.gate ? 1 : 0, c: p.mute || 0, r: p.reverse ? 1 : 0 }; };
    pads.forEach(function (p) { var b = banks.indexOf(p.bank); if (b < 0) { lost++; return; } var q = mk(p, 0); if (!q) { lost++; return; } var tk = Math.floor(b / per), i = (b % per) * 16 + p.index; tracks[tk].pads[i] = q; where[p.id] = [tk, i]; });
    // pads tocados con varios tonos: una copia por tono, en los huecos
    var tuned = {}; P.patterns.forEach(function (pt) { Object.keys(pt.clips).forEach(function (k) { var p = P.padById[k], w = where[k]; if (!p || k.length === 1 || !w) return; pt.clips[k].forEach(function (n) { var semi = n.k - 60, key = k + '|' + semi; if (tuned[key] != null) return; if (!semi) { tuned[key] = w[1]; return; } var L = tracks[w[0]].pads, i = 0; while (i < 64 && L[i]) i++; if (i > 63) { tuned[key] = -1; return; } L[i] = mk(p, semi); tuned[key] = i; extra++; }); }); });
    tracks.forEach(function (T) { for (var i = 0; i < T.pads.length; i++) if (!T.pads[i]) T.pads[i] = null; });
    var bc = {}, scenes = P.patterns.map(function (pt) {
      var clips = {}, bars = pt.beats / 4, steps = Math.round(pt.beats * 4); bc[pt.bpm] = (bc[pt.bpm] || 0) + 1;
      var add = function (tk, i, n) { (clips['t' + tk] = clips['t' + tk] || []).push({ t: n.t, d: Math.max(0.05, n.d), p: 36 + i, v: Math.max(0.02, Math.min(1, n.v / 127)) }); };
      Object.keys(pt.clips).forEach(function (k) { (pt.clips[k] || []).forEach(function (n) { if (k.length === 1) { var i = M.padIndexFromNote(n.k), w = i >= 0 && where[M.padLabel(k, i)]; if (w) add(w[0], w[1], n); } else { var j = tuned[k + '|' + (n.k - 60)], w2 = where[k]; if (j >= 0 && w2) add(w2[0], j, n); } }); });
      var out = {}; Object.keys(clips).forEach(function (c) { out[c] = { notes: clips[c].sort(function (a, b) { return a.t - b.t; }), bars: Math.max(1, Math.ceil(bars)) }; if (Math.abs(bars - Math.round(bars)) > 0.001) out[c].steps = steps; });
      return { name: pt.name || pt.id, bpm: pt.bpm, reps: 1, clips: out };
    });
    var bpm = Object.keys(bc).sort(function (a, b) { return bc[b] - bc[a]; })[0] || 120; scenes.forEach(function (s) { if (Math.abs(s.bpm - bpm) < 0.01) delete s.bpm; else s.bpm = Math.round(s.bpm * 10) / 10; });
    if (loops) W.push(loops + ' pads en bucle: aquí suenan una vez'); if (extra) W.push(extra + ' copias de pads tocados en varios tonos'); if (lost) W.push(lost + ' pads no caben o no se pueden leer');
    return { name: P.name, origin: P.origin, bpm: Math.round(bpm * 10) / 10, tracks: tracks, audio: audio, scenes: scenes, warn: W };
  };
  /* ---- escribir. D = {name, bpm, pads: [{i: 0–127, name, ch: [L, R?], sr, v dB, pan −1…1, pitch, gate, mute}], pats: [{name, bpm, beats, notes: [{i, t, d, v 0–1}]}]}; el pad i va en el banco i ÷ 16, el 0 abajo a la izquierda ---- */
  var top = function (i) { return (i & ~15) + (3 - ((i & 15) >> 2)) * 4 + (i & 3); };   // Koala y la SP cuentan los pads desde arriba
  function wav16(ch, sr) { return M.encodeWav16(ch, sr); }
  X.toSPL = function (D, order, group) {   // group: patrones por banco de tempo (la SP)
    var P = { v: 2, name: D.name, origin: 'DarkHead', padOrder: 'bottom', levelScale: 'mpc', pads: [], padById: {}, patterns: [], tracks: [], warnings: [] };
    D.pads.forEach(function (q) { var id = M.padLabel(M.BANKS[q.i >> 4], q.i & 15), p = M.newPad(P, id); p.name = q.name; p.data = wav16(q.ch, q.sr); p.sr = q.sr; p.ch = q.ch.length; p.frames = q.ch[0].length; p.start = 0; p.end = p.frames; p.loopTop = 0; p.level = M.dbLevel(q.v || 0); p.pan = Math.round((q.pan || 0) * 50); p.pitch = Math.round(q.pitch || 0); p.fine = Math.round(((q.pitch || 0) - Math.round(q.pitch || 0)) * 100); p.gate = !!q.gate; p.loop = false; p.mute = q.mute || 0; });
    var slots = []; if (group) { var by = []; D.pats.forEach(function (t) { var g = by.find(function (x) { return Math.abs(x.bpm - t.bpm) < 0.01 && x.l.length < 16; }); if (!g) by.push(g = { bpm: t.bpm, l: [] }); g.l.push(t); }); by.slice(0, 10).forEach(function (g, b) { g.l.forEach(function (t, k) { slots.push([M.padLabel(M.BANKS[b], k), t]); }); }); } else D.pats.slice(0, 128).forEach(function (t, k) { slots.push([M.padLabel(M.BANKS[k >> 4], k & 15), t]); });
    slots.forEach(function (s) { var t = s[1], pt = { id: s[0], name: t.name, bpm: t.bpm, tsNum: 4, tsDen: 4, beats: t.beats, clips: {} }; t.notes.forEach(function (n) { var b = M.BANKS[n.i >> 4]; (pt.clips[b] = pt.clips[b] || []).push({ t: n.t, d: n.d, v: Math.max(1, Math.min(127, Math.round(n.v * 127))), k: M.padNote(n.i & 15) }); }); Object.keys(pt.clips).forEach(function (k) { pt.clips[k].sort(function (a, b) { return a.t - b.t || a.k - b.k; }); }); P.patterns.push(pt); });
    M.ensureTempo(P); P.tempo.sel = 'bank'; P.tempo.project = D.bpm; P.tempo.banks = M.BANKS.map(function (b) { var q = P.patterns.find(function (x) { return x.id[0] === b; }); return q ? q.bpm : D.bpm; }); P.tempo.pats = {}; P.patterns.forEach(function (x) { P.tempo.pats[x.id] = x.bpm; }); M.tracks(P); return P;
  };
  X.toMpc = async function (D) { var r = await SPL.mpc.exportZip(X.toSPL(D)); return { blob: r.blob, name: r.name, warn: r.warnings }; };
  /* ---- Koala (.koala): formato medido con proyectos de Koala 2.0.24 y 2.0.33; 4096 pulsos por negra ---- */
  X.toKoala = async function (D) {
    var W = [], files = [], pads = [], samples = [], when = new Date().toISOString().replace('T', ' ').slice(0, 19), sid = 0, js = function (o) { return enc.encode(JSON.stringify(o, null, '\t')); };
    var off = 'false', eq = function (f, t) { return { freq: f, gain: 0, q: 1, type: t }; };
    D.pads.forEach(function (q) { if (q.i > 63) return; sid++; var n = q.ch[0].length, lab = String(q.name || 'Pad').replace(/[\\/:*?"<>|]+/g, '-') + '.wav'; files.push({ name: 'sampler/' + sid + '.wav', data: wav16(q.ch, q.sr) });
      pads.push({ bitDepth: 'Original', color: null, quantumLoop: false, attack: 0.00011, bus: -1, channel: 0, chokeGroup: Math.min(16, q.mute || 0), cyclicPeriod: 20, end: n - 1, eq: { enabled: off, hi: eq(8000, 'highshelf'), lo: eq(100, 'lowshelf'), mid: eq(1000, 'peaking') }, hasLoopPoint: off, interpolation: 'Classic', label: lab, loopPoint: -1, looping: off, muted: false, oneshot: q.gate ? off : 'true', pad: String(top(q.i)), pan: Math.max(0, Math.min(1, 0.5 + (q.pan || 0) / 2)), pingpong: off, pitch: Math.max(-24, Math.min(24, q.pitch || 0)), quality: 'Original', release: q.gate ? 0.05 : 0, reverse: off, sampleId: sid, start: 0, stretch: 1, stretchLength: 0, stretching: false, tone: 0, type: 'sample', vol: Math.min(2, Math.pow(10, (q.v || 0) / 20)), xfade: 200, zoomEnd: n - 1, zoomStart: 0 });
      samples.push({ id: sid, metadata: { bpm: 0, creationTime: when, musicalKey: '', originalPath: '/data/user/0/com.elf.koalasampler/cache/' + lab, rootNote: 'none', source: 'Imported', tags: [] } }); });
    var Q = 4096, seqs = D.pats.slice(0, 32).map(function (t) { var L = Math.round(t.beats * Q), ns = t.notes.filter(function (n) { return n.i < 64; }).map(function (n) { return { chance: 1, length: Math.max(1, Math.round(n.d * Q)), num: top(n.i), pan: -1.0078740119934082, pitch: 0, start: 0, subPad: -1, timeOffset: Math.min(L - 1, Math.max(0, Math.round(n.t * Q))), vel: Math.max(1, Math.min(127, Math.round(n.v * 127))) }; }).sort(function (a, b) { return a.timeOffset - b.timeOffset; }); return { lastViewedPath: '', noteSequence: { pattern: { notes: ns.length ? ns : null, numBars: Math.max(1, Math.ceil(t.beats / 4)) } }, parameterSequences: null }; });
    if (D.pats.length > 32) W.push('Koala tiene 32 secuencias: van las primeras'); if (D.pats.some(function (t) { return Math.abs(t.bpm - D.pats[0].bpm) > 0.01; })) W.push('Koala tiene un solo tempo: ' + D.bpm); while (seqs.length < 32) seqs.push({ lastViewedPath: '', noteSequence: { pattern: { notes: null, numBars: 1 } }, parameterSequences: null });
    var fx = function (l) { return l.map(function (n) { return { name: n, value: /PITCH|FILTER|VIBROFLANGE/.test(n) ? 0.5 : 0 }; }); };
    files.push({ name: 'sequence.json', data: js({ autoPlay: 'off', beatsPerBar: 4, bpm: D.bpm, currSequenceId: 0, quantizeDivision: 16, quantizing: false, seqSnap: 'None', swing: 0, sequences: seqs }) }, { name: 'song.json', data: js({ availableSpace: '', currSongIsICloud: false, inputFXShowing: false, isPro: true, keyboardMode: false, keyboardScale: 'Pentatonic', mixerOut: false, name: D.name, numSessions: 1, osVersion: '16', padEditorShowing: false, padGrid: 0, platform: 'Android', section: 0, selectedPad: 0, sequencePage: 0, version: '2.0.24 (1)' }) },
      { name: 'fx.json', data: js({ buses: { strawberry: fx(['CUTTER', 'REVERSE', 'DUB', 'TEMPO DELAY', 'TALKBOX', 'VIBROFLANGE', 'DIRTY', 'COMPRESSOR']), vanilla: fx(['CRUSH', 'PITCH', 'COMB', 'RING', 'REVERB', 'STUTTER', 'GATE', 'FILTER']) }, hold: false }) }, { name: 'sampler/sampler.json', data: js({ pads: pads, samples: samples }) });
    return { blob: DH.zip.make(files), name: M.cleanName(D.name).replace(/ +/g, '_') + '.koala', warn: W };
  };
  /* ---- SP-404MK2: PADCONF.BIN, SMPL y PTN. Escrito a partir de nuestro análisis del formato (claude/SP404MK2_formato_proyecto.md) ---- */
  function md5(u8) {   // RFC 1321
    var s = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]], n = u8.length, m = new Uint8Array((((n + 8) >> 6) + 1) << 6), dv = new DataView(m.buffer), h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476], i; m.set(u8); m[n] = 128; dv.setUint32(m.length - 8, n * 8, true);
    for (var o = 0; o < m.length; o += 64) { var a = h[0], b = h[1], c = h[2], d = h[3]; for (i = 0; i < 64; i++) { var r = i >> 4, f = r === 0 ? (b & c) | (~b & d) : r === 1 ? (d & b) | (~d & c) : r === 2 ? b ^ c ^ d : c ^ (b | ~d), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][r] & 15, x = (a + f + ((Math.abs(Math.sin(i + 1)) * 4294967296) | 0) + dv.getInt32(o + g * 4, true)) | 0, k = s[r][i & 3]; a = d; d = c; c = b; b = (b + ((x << k) | (x >>> (32 - k)))) | 0; } h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; }
    var out = new Uint8Array(16), dv2 = new DataView(out.buffer); for (i = 0; i < 4; i++) dv2.setInt32(i * 4, h[i], true); return out;
  }
  X.md5 = md5;
  async function smp(ch, sr) {   // 48 kHz, 16 bits, big-endian, con cabecera de 512 bytes
    if (sr !== 48000) { var n0 = Math.max(16, Math.round(ch[0].length * 48000 / sr)), oc = new OfflineAudioContext(ch.length, n0, 48000), b = oc.createBuffer(ch.length, ch[0].length, sr), s = oc.createBufferSource(); ch.forEach(function (x, c) { b.copyToChannel(x, c); }); s.buffer = b; s.connect(oc.destination); s.start(); var r = await oc.startRendering(); ch = ch.map(function (_, c) { return r.getChannelData(c); }); }
    var C = ch.length, n = ch[0].length, u = new Uint8Array(512 + n * C * 2), dv = new DataView(u.buffer), i, c2; u.set([0x52, 0x46, 0x57, 0x56]); dv.setUint32(4, n * C * 2 + 504); dv.setUint32(8, 48000); dv.setUint32(12, C); dv.setUint32(16, 16); u.set(md5(u.subarray(4, 20)), 0x20); (self.crypto || {}).getRandomValues && self.crypto.getRandomValues(u.subarray(0x30, 512));
    for (i = 0; i < n; i++) for (c2 = 0; c2 < C; c2++) dv.setInt16(512 + (i * C + c2) * 2, Math.max(-32768, Math.min(32767, Math.round(ch[c2][i] * 32767)))); return { u: u, ch: C, n: n };
  }
  X.toSp = async function (D) {
    var W = [], P = M.inOrder(X.toSPL(D, 'top', true), 'top'), u = new Uint8Array(52000), dv = new DataView(u.buffer), files = [], tx = function (s, at, n, fill, zero) { s = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, ''); for (var k = 0; k < n; k++) u[at + k] = k < s.length ? s.charCodeAt(k) : fill; if (zero) u[at + n] = 0; }, b, i;
    u.set([0x52, 0x46, 0x50, 0x44, 0, 0, 0, 0xA0, 3, 0, 0, 0, 0, 0, 0x7A, 0x80]); [Math.round(SPL.clamp(D.bpm, 40, 200) * 100), 0, 0, 64, 64, 64, 0, 32, 32, 32, 32, 32].forEach(function (v, k) { dv.setUint32(16 + k * 4, v); }); for (b = 0; b < 10; b++) dv.setUint32(16 + (12 + b) * 4, Math.round(SPL.clamp(P.tempo.banks[b], 40, 200) * 100) * 2); tx(D.name, 0x80, 31, 32);
    var def = { 3: 127, 4: 1, 6: 1, 9: 9000, 16: 10000, 17: 1, 18: 64, 20: 1, 21: 2, 23: 100 }; for (i = 0; i < 160; i++) { Object.keys(def).forEach(function (k) { dv.setUint32(0xA0 + i * 172 + k * 4, def[k]); }); tx('', 0x6C20 + i * 24, 23, 32); } u.fill(255, 0x7B20, 0x7B20 + 160 * 128);
    for (i = 0; i < P.pads.length; i++) { var p = P.pads[i], f = floatOf(p.data), s = await smp(f.ch, f.sr), x = M.BANKS.indexOf(p.bank) * 16 + p.index, at = 0xA0 + x * 172, semi = SPL.clamp((p.pitch || 0) + (p.fine || 0) / 100, -12, 7), w = { 0: s.u.length, 1: 512, 2: s.u.length, 11: 512, 3: M.SCALES.sp.level(M.levelDb(p.level)), 4: p.gate ? 1 : 0, 5: 0, 7: Math.min(10, p.mute || 0), 16: Math.round(10000 * Math.pow(2, semi / 12)), 18: 64 + (p.pan || 0) }; Object.keys(w).forEach(function (k) { dv.setUint32(at + k * 4, w[k]); });
      for (var k = 0; k < 24; k++) u[0x6C20 + x * 24 + k] = 0; tx(String(p.name).slice(0, 23), 0x6C20 + x * 24, Math.min(23, String(p.name).length), 0); files.push({ name: 'PROJECT_01/SMPL/BANK' + ((x >> 4) + 1) + '-' + String((x & 15) + 1).padStart(2, '0') + '.SMP', data: s.u }); }
    P.patterns.forEach(function (t) { files.unshift({ name: 'PROJECT_01/' + SPL.sp.patFile(t.id), data: SPL.sp.patternToPtn(P, t).bytes }); }); files.unshift({ name: 'PROJECT_01/PADCONF.BIN', data: u });
    if (D.pats.some(function (t) { return t.bpm > 200 || t.bpm < 40; })) W.push('La SP va de 40 a 200 BPM: el tempo se ha recortado'); if (P.patterns.length < D.pats.length) W.push('No caben todas las escenas'); if (P.pads.some(function (p) { return (p.pitch || 0) > 7 || (p.pitch || 0) < -12; })) W.push('En la SP el tono de un pad va de −12 a +7'); return { blob: DH.zip.make(files), name: M.cleanName(D.name) + ' (SP-404MK2).zip', warn: W };
  };
})();
})();
