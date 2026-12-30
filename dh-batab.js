/* DarkHead — tablatura de batería escrita con texto (26.12.105, petición del usuario, 30-12-2026).
 * DH.batab.parse(texto) → {bars: [{len: negras, notes: [{t, d, p: nota GM, v}], ok}], sig}
 *   HH|x-x-x-x-x-x-x-x-|   una línea por pieza; el tiempo sale de la posición de cada golpe dentro del compás
 * Bajo y guitarra van por DH.tab: aquí solo se aceptan bloques con nombres de pieza y sin números de traste. */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, X = DH.batab = {};
  const MAP = [[/^(bd|b|k|kd|kick|bass|bo|bombo|bdr)\d?$/i, 36], [/^(ss|rs|xs|side|rim)$/i, 37], [/^(sd|s|sn|snare|ca|caja)$/i, 38], [/^(cp|clap|palmas?)$/i, 39], [/^(hf|fh|hp|ph|hhf|pedal|lh)$/i, 44], [/^(oh|ohh|ho|hho|open)$/i, 46], [/^(hh|h|ch|chh|hc|hi-?hat|charles)$/i, 42],
    [/^(cc?2|cr2|crash2)$/i, 57], [/^(cc?|cc?1|cr|cr1|crash|pl|plato)$/i, 49], [/^(chi?|cn|china)$/i, 52], [/^(sp|splash)$/i, 55], [/^(rb|bell)$/i, 53], [/^(rc|rd|r|ride|ri)\d?$/i, 51], [/^(cb|cow|cowbell)$/i, 56], [/^(tb|tamb|pand)$/i, 54], [/^(ft|f|t3|t4|lt|t5|floor|ft1|ft2)$/i, 43], [/^(mt|t2|m)$/i, 47], [/^(ht|t|t1|tt|tom|st)$/i, 50]];
  const SURE = /^(bd|sd|hh|ch|oh|hf|cc|cr|crash|rd|rc|ride|ft|t\d|ht|mt|lt|sn|snare|kick|bombo|caja|charles|hi-?hat|s|k|h|r)\d?$/i, gm = n => { const m = MAP.find(x => x[0].test(n)); return m ? m[1] : 0; };
  const line = l => {
    const t = l.replace(/[│¦‖∥]/g, '|').replace(/[–—―−]/g, '-').replace(/\s+$/, ''), m = /^\s*([A-Za-záéíóú][A-Za-záéíóú\-]{0,8}\d?)\s*[:|]*\s*(\|.*|[-xXoO0].*)$/.exec(t); if (!m) return null; const s0 = m[2], rep = /(?:\(?x\s*(\d+)\)?|(\d+)\s*x)\s*$/i.exec(s0.replace(/^.*\|/, '')), s = s0.replace(/\|[^|]*$/, z => /^\|\s*(\(?x\s*\d+\)?|\d+\s*x)?\s*$/i.test(z) ? '|' : z);
    if (s.length < 5 || !/[-|]/.test(s) || !/^[-xXoO0@#fFgGdDrRbBlLsScCpP*.+|:()\s]+$/.test(s)) return null; const p = gm(m[1].replace(/-$/, '')); if (!p) return null; return { p, n: m[1], s: s.replace(/^[|:\s]+/, ''), rep: rep ? +(rep[1] || rep[2]) : 1, off: t.length - s0.length + (s0.length - s0.replace(/^[|:\s]+/, '').length) };
  };
  // la línea de contar («1 e & a 2 e & a»), si la hay: dice cuántos pulsos tiene el compás
  const count = (l, off) => { if (!/\d/.test(l) || !/^[\s\d+&eaEAyYiI|.,'-]+$/.test(l)) return null; const c = l.slice(Math.max(0, off)).split('|')[0], d = (c.match(/\d+/g) || []).map(Number); let n = 0; for (const v of d) if (v === n + 1) n++; else break; return n >= 2 && n <= 13 ? n : null; };
  X.parse = text => {
    const L = String(text || '').replace(/\r/g, '').split('\n'), R = { bars: [], sig: null }; let B = [], cnt = null, before = null;
    const flush = () => {
      const b = B; B = []; if (!b.length || !b.some(x => SURE.test(x.n)) || !b.some(x => /[xXoO0]/.test(x.s))) { cnt = null; return; } const c = cnt; cnt = null; const S = b.map(x => x.s.split('|').map(z => z.replace(/^:|:$/g, ''))), nb = Math.max(...S.map(s => s.length)), out = [];
      for (let k = 0; k < nb; k++) {
        const G = S.map(s => s[k] || ''); let n = Math.max(...G.map(z => z.trimEnd().length)); if (n < 3) continue; const pad = n % 2 === 1 && G.every(z => !/[^-\s]/.test(z[0] || '-')) ? 1 : 0; n -= pad; let q = 4, ok = true; if (c) q = c; else if (n % 16 === 0 || n === 8 || n === 4) q = 4; else if (n === 12 || n === 24 || n === 48) { q = 4; ok = false; } else if (n % 4 === 0 && n <= 40) q = n / 4; else if (n % 2 === 0 && n <= 28) q = n / 4; else ok = false; if (c && n % c) ok = false;
        const N = [], sn = G.some((z, i) => b[i].p === 38 && /[oO]/.test(z)); G.forEach((z, i) => { for (let j = pad; j < z.length; j++) { const h = z[j]; if (/[-\s.|:()+]/.test(h)) continue; let p = b[i].p, v = /[XO#@]/.test(h) ? 1 : /[g]/.test(h) ? 0.35 : 0.8; if (p === 42 && /[oO]/.test(h)) p = 46; if (p === 42 && /[fFpP]/.test(h)) p = 44; if (p === 38 && h === 'x' && sn) p = 37; if (p === 51 && /[bB]/.test(h)) p = 53; if (p === 36 && /[xX]/.test(h)) v = 0.8; const t = Math.round((j - pad) / n * q * 48) / 48; if (t >= q) continue; N.push({ t, d: 0.25, p, v }); if (/[dD]/.test(h)) N.push({ t: t + q / n / 2, d: 0.125, p, v: v * 0.8 }); if (/[fF]/.test(h) && p !== 44) N.push({ t: Math.max(0, t - 0.06), d: 0.1, p, v: 0.4 }); } });
        out.push({ len: q, notes: N.sort((x, y) => x.t - y.t || x.p - y.p), ok });
      }
      const rep = Math.max(1, Math.min(16, ...[Math.max(...b.map(x => x.rep))])); for (let r = 0; r < rep; r++) R.bars.push(...out.map(o => ({ len: o.len, ok: o.ok, notes: o.notes.map(n => Object.assign({}, n)) })));
    };
    for (const l of L) { const x = line(l); if (x) { if (!B.length && before) cnt = count(before, x.off); B.push(x); } else { if (B.length && cnt == null) { const c = count(l, B[0].off); if (c) cnt = c; } if (B.length) flush(); } before = l; } flush();
    if (!R.bars.some(b => b.notes.length)) R.bars = []; while (R.bars.length > 200) R.bars.pop(); if (R.bars.length) R.sig = R.bars[0].len; return R;
  };
  // lo leído en una captura de partitura → los mismos compases
  X.fromFoto = (B, ticks) => B.map(b => ({ len: (ticks || 192) / 48, ok: b.ok, notes: b.ev.flatMap(e => e.n.map(z => ({ t: e.t / 48, d: 0.25, p: z.p, v: e.t % 48 ? 0.74 : 0.84 }))) }));
  // varios compases → un clip (las piezas en la numeración de Bedroom Drummer, como al abrir un MIDI)
  X.clip = B => { let t = 0; const N = []; for (const b of B) { for (const n of b.notes) if (n.t < b.len) N.push({ t: t + n.t, d: n.d, p: n.p, v: n.v }); t += b.len; } const c = { notes: DH.imp.drums(N).map(n => Object.assign(n, { t: Math.round(n.t * 1e6) / 1e6 })), bars: Math.max(1, Math.ceil(t / 4 - 1e-6)) }; if (t % 4) c.steps = Math.round(t * 4); return c; };
  X.period = B => { const J = b => b.len + JSON.stringify(b.notes.map(n => [Math.round(n.t * 48), n.p])); const K = B.map(J); for (let p = 1; p < B.length; p++) if (B.length % p === 0 && K.every((k, i) => k === K[i % p])) return p; return B.length; };
})(typeof window !== 'undefined' ? window : globalThis);
