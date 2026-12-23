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
