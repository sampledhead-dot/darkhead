// node src-sinte/build.js → ../dh-sinte.js (motor en WebAssembly + presets, con el nivel igualado midiendo cada uno)
const fs = require('fs'), path = require('path'), cp = require('child_process'); process.chdir(__dirname);
cp.execSync('clang --target=wasm32 -O3 -fno-math-errno -fno-builtin -nostdlib -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=32768 -o dhs.wasm dhs.c', { stdio: 'inherit' });
const PN = 'o1wave o1pw o1lvl o1oct o2wave o2pw o2lvl o2semi o2cents sub sub2 noise pwmrate pwmdepth ftype cut res fenv ktrack fvel hpf fa fd fs fr aa ad as ar avel pre sat post gain fm fmratio fmidx fmidxs fmdec fmfb fmmix chorus drift click mono glide vib vibr cutm'.split(' ');
const DEF = { o1pw: .5, o1lvl: 1, o2pw: .5, cut: 800, res: .2, fenv: 2, ktrack: .5, fvel: 1, hpf: 20, fa: .001, fd: .25, fr: .2, aa: .002, ad: .5, as: .8, ar: .15, avel: .5, pre: 1, sat: 1.5, gain: .9, fmratio: 1, fmidx: 3, fmidxs: .5, fmdec: .15, fmmix: 1, drift: 3, vibr: 5, cutm: 1 };
const wasm = fs.readFileSync('dhs.wasm'), PR = require('./presets.js'), out = [];
for (const q of PR) for (const k in q.p) if (!PN.includes(k)) throw new Error(q.id + ': ' + k);
(async () => {
  const mod = await WebAssembly.compile(wasm);
  for (const q of PR) {
    const val = PN.map(k => q.p[k] != null ? q.p[k] : DEF[k] || 0), run = (notes, secs) => { const x = new WebAssembly.Instance(mod, {}).exports; x.init(44100); val.forEach((v, i) => x.set(i, v)); const N = Math.round(secs * 44100), L = new Float32Array(N), R = new Float32Array(N); for (const n of notes) x.on(n, .8, n); for (let p = 0; p < N; p += 128) { if (p >= N * .7 && p < N * .7 + 128) notes.forEach(n => x.off(n)); x.process(128); L.set(new Float32Array(x.memory.buffer, x.bufL(), Math.min(128, N - p)), p); R.set(new Float32Array(x.memory.buffer, x.bufR(), Math.min(128, N - p)), p); } return [L, R]; };
    const base = q.u === 'b' ? [33, 40] : q.u === 's' ? [57, 64] : [57, 64]; let e = 0, n = 0, pk = 0;
    // nivel: RMS de los primeros 0,5 s con una curva sencilla que quita graves (se acerca a lo que se oye)
    for (const b of base) { const [L, R] = run([b], .75); let hp = 0, px = 0; const a = Math.exp(-2 * Math.PI * 90 / 44100); for (let i = 0; i < 22050; i++) { const v = (L[i] + R[i]) / 2; if (v !== v) throw new Error(q.id + ' NaN'); hp = a * (hp + v - px); px = v; e += hp * hp; n++; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); } }
    const rms = Math.sqrt(e / n); let g = (q.u === 'b' ? .16 : q.u === 's' ? .11 : .075) / rms; g = Math.min(g, .85 / pk); val[PN.indexOf('gain')] = +(.9 * g).toFixed(4);
    out.push({ id: q.id, n: q.n, d: q.d, u: q.u, v: val.map(v => +(+v).toFixed(4)) }); console.log(q.id.padEnd(12), 'ganancia', (20 * Math.log10(g)).toFixed(1), 'dB  pico', (pk * g).toFixed(2));
  }
  const src = fs.readFileSync('dh-sinte.src.js', 'utf8').replace('__WASM__', wasm.toString('base64')).replace('__PN__', JSON.stringify(PN)).replace('__PRESETS__', JSON.stringify(out)); fs.writeFileSync('../dh-sinte.js', src); console.log('dh-sinte.js', (src.length / 1024).toFixed(0) + ' KB', out.length, 'presets');
})();
