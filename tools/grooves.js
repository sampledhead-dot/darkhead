// grooves.json: los 496 MIDIs de Bedroom Drummer ya leídos con el mismo lector de la app
const fs = require('fs'), path = require('path'), vm = require('vm');
const [, , core, gen, dir, out] = process.argv;
const ctx = { window: {}, console, TextDecoder, TextEncoder, Math, Uint8Array, DataView };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(core, 'utf8'), ctx); vm.runInContext(fs.readFileSync(gen, 'utf8'), ctx);
const DH = ctx.DH, list = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === '__MACOSX' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]);
for (const f of walk(dir).filter(f => /\.midi?$/i.test(f)).sort()) {
  const name = path.relative(dir, f), mid = DH.midi.parse(new Uint8Array(fs.readFileSync(f))), info = DH.grooves.parseName(name);
  const end = mid.notes.reduce((a, n) => Math.max(a, n.t + n.d), 0), r = x => Math.round(x * 1000) / 1000;
  list.push(Object.assign(info, { name: name.split('/').pop(), ts: mid.ts, kind: /fill/i.test(name) ? 'fill' : 'groove', notes: mid.notes.map(n => [r(n.t), r(n.d), n.p, Math.round(n.v * 127)]), bars: Math.max(1, Math.ceil(end / 4 - 0.01)) }));
}
fs.writeFileSync(out, JSON.stringify(list));
console.log(list.length, 'MIDIs', (fs.statSync(out).size / 1024 | 0) + ' KB', 'ej. v', list[0].notes[0]);
