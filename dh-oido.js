/* DarkHead — de un riff grabado a su tablatura (27.01.12, petición del usuario, 02-01-2027).
 * DH.oido.riff(audio {sr, ch}, {bars, kind: 'bass'|'gtr', one, grid}) → {notes: [{t, d, p, v, u}], bars, grid, tune, off}. t y d en negras; u: nota dudosa.
 * El loop ya dice cuántos compases dura, así que la rejilla es exacta. Dónde ataca cada nota sale de la subida de energía; qué nota es, de YIN (una nota a la vez) o de Basic Pitch (acordes).
 * DH.oido.chords(notas, compases, tono) → [{r, m, q, n}]: con solo fundamental y quinta no se inventa la tercera (q: quinta). */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, O = DH.oido = {}, L = DH.loop, med = a => { const x = [...a].sort((p, q) => p - q); return x.length ? x[x.length >> 1] : 0; }, pct = (a, p) => { const x = [...a].sort((q, r) => q - r); return x.length ? x[Math.min(x.length - 1, Math.floor(p * x.length))] : 0; };

  O.TH = 0.2;
  // ataques: [{t, a}] en segundos
  O.onsets = async x => {
    const SG = DH.song, FP = SG.FPS, pad = new Float32Array(x.length + 4096); pad.set(x, 2048); const f = await SG.flux(pad, () => {}), n = f.a.length, on = new Float32Array(n), tp = b => Math.max(0.12, pct(f[b], 0.985)), ka = tp('a'), kn = tp('n'), kh = tp('h'), km = tp('m');   // la púa se oye arriba; los graves de un acorde con distorsión laten y engañan
    for (let i = 0; i < n; i++) { let h = 0; for (let k = -1; k <= 1; k++) h = Math.max(h, f.h[i + k] || 0); on[i] = 0.9 * f.a[i] / ka + f.n[i] / kn + 0.8 * h / kh + 0.25 * f.m[i] / km; }
    const top = pct(on, 0.985) || 1, o = []; for (let i = 3; i < n - 3; i++) { let pk = true; for (let k = -5; k <= 5; k++) if ((on[i + k] || 0) > on[i]) { pk = false; break; } if (!pk || on[i] < top * O.TH) continue; let m = 0, c = 0; for (let k = -28; k <= 28; k++) if (on[i + k] != null) { m += on[i + k]; c++; } if (on[i] < m / c * 1.7) continue; const t = i / FP + 0.0232 - 2048 / SG.SR - 0.024; if (o.length && t - o[o.length - 1].t < 0.045) { if (on[i] > o[o.length - 1].a * top) o[o.length - 1] = { t, a: on[i] / top }; continue; } o.push({ t, a: on[i] / top }); }
    return o;
  };
  // altura y volumen cada 8 ms (una sola nota a la vez)
  O.line = (x, sr, kind) => {
    const dec = kind === 'bass' ? 4 : 2, s2 = sr / dec, y = new Float32Array(Math.floor(x.length / dec)); let a = 0, b = 0; const k = 1 - Math.exp(-2 * Math.PI * (kind === 'bass' ? 900 : 2200) / sr); for (let i = 0; i < y.length * dec; i++) { a += (x[i] - a) * k; b += (a - b) * k; if (i % dec === 0) y[i / dec] = b; }
    const lo = kind === 'bass' ? 29 : 62, hi = kind === 'bass' ? 420 : 1400, W = Math.round(s2 / lo * 2.25), H = Math.round(s2 * 0.008), F = []; for (let p = 0; p + W < y.length; p += H) { const s = y.subarray(p, p + W); let e = 0; for (const v of s) e += v * v; const hz = L.yin(s, s2, lo, hi); F.push({ t: (p + W * 0.5) / s2, p: hz ? 69 + 12 * Math.log2(hz / 440) : 0, e: Math.sqrt(e / W) }); } F.half = W / 2 / s2; return F;
  };
  // octava: si los armónicos impares de la octava de abajo suenan, la buena es esa
  const fixOct = N => { for (let i = 0; i < N.length; i++) { const n = N[i], near = N.filter((m, j) => j !== i && Math.abs(j - i) <= 4 && (m.p - n.p) % 12 === 0); if (near.length >= 3 && near.filter(m => m.p !== n.p).length >= near.length * 0.75 && n.cf < 0.8) n.p = med(near.map(m => m.p)); } return N; };

  O.mono = async (x, sr, kind) => {
    const on = await O.onsets(x), F = O.line(x, sr, kind), dur = x.length / sr, top = pct(F.map(f => f.e), 0.95) || 1, fr = F.filter(f => f.p && f.e > top * 0.1).map(f => f.p - Math.round(f.p)), tune = fr.length > 20 && Math.abs(med(fr)) < 0.45 ? med(fr) : 0; F.forEach(f => { f.n = f.p && f.e > top * 0.05 ? Math.round(f.p - tune) : 0; });
    const cuts = on.map(o => ({ t: o.t, a: o.a })); // ligados: la altura cambia y se queda, sin ataque
    for (let i = 0; i < F.length;) { let j = i; while (j < F.length && F[j].n === F[i].n) j++; if (F[i].n && F[j - 1].t - F[i].t >= 0.055 && i) { const t = F[i].t; let pv = 0; for (let k = i - 1; k >= 0 && F[i].t - F[k].t < 0.12; k--) if (F[k].n && F[k].n !== F[i].n) { pv = 1; break; } if (pv && !cuts.some(c => t - c.t > -0.03 && t - c.t < F.half + 0.05)) cuts.push({ t: t - 0.01, a: 0.3, leg: true }); } i = j; }
    cuts.sort((a, b) => a.t - b.t); const N = []; cuts.forEach((c, i) => {
      const end = cuts[i + 1] ? cuts[i + 1].t : dur, a = c.t + Math.min(F.half * 0.9, (end - c.t) * 0.45), z = Math.max(a + 0.01, end - Math.min(F.half * 0.5, (end - c.t) * 0.25)), S = F.filter(f => f.t >= a - 0.004 && f.t <= z), V = S.filter(f => f.n); if (!V.length) return; const C = new Map(); V.forEach(f => C.set(f.n, (C.get(f.n) || 0) + f.e)); const [p] = [...C.entries()].sort((q, r) => r[1] - q[1])[0], cf = V.filter(f => f.n === p).length / S.length, pk = Math.max(...S.map(f => f.e)); if (pk < top * 0.07) return;
      let e = end; for (const f of F) if (f.t > c.t + 0.05 && f.t < end && f.e < Math.max(pk * 0.12, top * 0.035)) { e = f.t; break; } N.push({ s: c.t, e, p, a: c.a, lv: pk / top, cf, leg: c.leg }); });
    return { N: fixOct(N), tune, on };
  };
  // cuánto tiene que sonar un armónico (respecto a su fundamental) para contarlo como nota
  O.HA = { 12: 0.5, 19: 0.55, 24: 0.6, 28: 0.7, 31: 0.75, 34: 0.95, 36: 0.8 };
  O.poly = async (x, sr, prog) => {
    const on = await O.onsets(x), r = await DH.song.bpNotes(x, {}, prog), B = r.notes.map(n => ({ s: n[0], e: n[0] + n[1], p: n[2], a: n[3] })).filter(n => n.p >= 36 && n.p <= 88), top = pct(B.map(n => n.a), 0.9) || 1, dur = x.length / sr, N = [], cuts = on.slice(), pc = p => ((p % 12) + 12) % 12;
    // notas que la red oye empezar sin ataque: las que llegan tarde son del golpe anterior; las demás, ligados
    B.sort((p, q) => p.s - q.s); for (const n of B) { let c = null; for (const q of cuts) if (q.t <= n.s + 0.07 && (!c || q.t > c.t)) c = q; n.on = c && n.s - c.t < 0.2 ? c : null; if (!n.on && n.a > top * 0.55 && !B.some(m => m !== n && m.s < n.s - 0.02 && m.e > n.s + 0.03 && pc(m.p) === pc(n.p))) { const q = { t: n.s, a: 0.25, leg: true }; cuts.push(q); n.on = q; } } cuts.sort((a, b) => a.t - b.t);
    cuts.forEach((c, i) => {
      const end = cuts[i + 1] ? cuts[i + 1].t : dur, len = end - c.t, a = c.t + Math.min(0.03, len * 0.3), z = Math.min(end, c.t + 0.3); let S = B.map(n => ({ n, ov: Math.min(n.e, z) - Math.max(n.s, a), fresh: n.on === c })).filter(q => q.ov > Math.min(0.05, (z - a) * 0.35)); if (!S.length) return;
      if (c.leg) S = S.filter(q => q.fresh); else { const fr = S.filter(q => q.fresh); if (fr.length) { const m = Math.max(...fr.map(q => q.n.a)); S = S.filter(q => q.fresh || q.n.a > m * 0.75 && q.n.e > c.t + Math.min(0.12, len * 0.6)); } } if (!S.length) return;
      const mx = Math.max(...S.map(q => q.n.a)), lo = Math.min(...S.filter(q => q.n.a > mx * 0.5).map(q => q.n.p)); S = S.filter(q => q.n.a > mx * 0.42 && q.n.a > top * 0.25); // armónicos de la distorsión
      // quinta con distorsión: entre sus dos notas sale una octava por debajo que nadie toca
      { const g = S.slice().sort((p, q) => p.n.p - q.n.p)[0], a1 = S.find(q => q.n.p === g.n.p + 12), a2 = S.find(q => q.n.p === g.n.p + 19); if (a1 && a2 && g.n.a < a1.n.a * 0.95 && a2.n.a > a1.n.a * 0.5) S = S.filter(q => q !== g); }
      S = S.filter(q => !S.some(w => w !== q && w.n.p < q.n.p && [12, 19, 24, 28, 31, 34, 36].includes(q.n.p - w.n.p) && q.n.a < w.n.a * O.HA[q.n.p - w.n.p])); if (!S.length) return; S.sort((p, q) => q.n.a - p.n.a); S = S.slice(0, 6); void lo;
      for (const q of S) N.push({ s: c.t, e: Math.min(end, Math.max(q.n.e, c.t + 0.05)), p: q.n.p, a: c.a, lv: q.n.a / top, cf: Math.min(1, q.n.a / top), leg: c.leg }); });
    return { N, tune: 0, on };
  };

  // de segundos a la rejilla: 16 pasos por compás o 12 si cuadra mejor (tresillos); un desfase común (la latencia al grabar) se quita antes
  O.grid = (N, dur, bars, want) => {
    const D = dur / bars, st = [...new Set(N.map(n => n.s))], fit = g => { const c = D / g; let sx = 0, sy = 0; for (const t of st) { const a = 2 * Math.PI * t / c; sx += Math.cos(a); sy += Math.sin(a); } const R = Math.hypot(sx, sy) / Math.max(1, st.length); let off = Math.atan2(sy, sx) / (2 * Math.PI) * c; if (Math.abs(off) > Math.min(0.045, c * 0.45)) off = 0; const er = st.reduce((s, t) => { const q = (t - off) / c; return s + Math.abs(q - Math.round(q)) * c; }, 0) / Math.max(1, st.length); return { g, off, er, R }; };
    if (+want) return fit(+want); const a = fit(16), b = fit(12), e8 = fit(8); if (st.length > 3 && e8.er < a.er * 1.15 + 0.002 && e8.er < D / 8 * 0.12) return e8; return st.length > 5 && b.er < a.er * 0.62 ? b : a;
  };
  // un archivo con cola o que no acaba en el compás: el tempo que mejor coloca los ataques, cerca del que se detecta
  O.fitTempo = (N, t0) => { const st = [...new Set(N.map(n => n.s))]; if (!t0 || st.length < 5) return null; let b = null; for (const k of [1, 2, 0.5]) for (let r = 0.95; r <= 1.0501; r += 0.0025) { const bpm = t0 * k * r; if (bpm < 55 || bpm > 210) continue; const c = 15 / bpm, z = st[0], er = st.reduce((s, t) => { const q = (t - z) / c; return s + Math.abs(q - Math.round(q)); }, 0) / st.length, w = er + (k === 1 ? 0 : 0.05) + Math.abs(r - 1) * 0.3; if (!b || w < b.w) b = { bpm, er, w, z }; } return b; };
  O.riff = async (audio, o, prog) => {
    prog = prog || (() => {}); const SG = DH.song, x0 = await SG.mono(audio), sr = SG.SR, dur = x0.length / sr; let pk = 0; for (const v of x0) pk = Math.max(pk, Math.abs(v)); if (pk < 0.004) throw new Error('el audio no tiene señal'); const x = x0.map(v => v * 0.8 / pk);
    prog(0.1, 'buscando los ataques'); let R = null, how = 'una nota'; if (o.kind === 'bass' || o.one) R = await O.mono(x, sr, o.kind); else { try { R = await O.poly(x, sr, p => prog(0.15 + 0.75 * p, 'escuchando nota a nota')); how = 'acordes'; const M = await O.mono(x, sr, 'gtr'), cell = new Map(); R.N.forEach(n => { const c = cell.get(n.s) || []; c.push(n); cell.set(n.s, c); });
      // ¿una sola línea? Si la nota que da YIN es la que manda en lo que oye la red, y lo demás es cola de la anterior, sí. Con un acorde, YIN da una octava de más abajo
      let ok = 0, all = 0, was = null; if (!o.poly) for (const m of M.N) { let c = null; for (const [t, q] of cell) if (Math.abs(t - m.s) < 0.05) c = q; if (!c) continue; all++; const w = c.find(q => q.p === m.p); if (w && !c.some(q => q !== w && q.p !== was && q.lv > w.lv * ([12, 19, 24].includes(q.p - w.p) ? 0.9 : 0.72))) ok++; was = m.p; } if (all > 2 && ok >= all * 0.7) { R = M; how = 'una nota'; } } catch (e) { console.warn('[DarkHead] riff', e); R = await O.mono(x, sr, o.kind); how = 'una nota (sin la red: ' + e.message + ')'; } }
    prog(0.92, 'colocando las notas'); let bars = o.bars, len = dur, K = O.grid(R.N, dur, bars, o.grid); const rel = K.er / (dur / bars / 16);
    if (o.tempo && rel > 0.13) { const f = O.fitTempo(R.N, o.tempo); if (f && f.er < rel * 0.7) { const D = 240 / f.bpm, z = Math.max(...R.N.map(n => n.s)) - f.z; bars = Math.max(1, Math.min(16, Math.ceil((z + 0.03) / D))); if (bars === 3) bars = 4; else if (bars > 4 && bars % 2) bars++; len = bars * D; R.N.forEach(n => { n.s -= f.z; n.e -= f.z; }); K = O.grid(R.N, len, bars, o.grid); K.fit = true; } }
    const c = len / bars / K.g, q = 4 / K.g, T = bars * K.g, by = new Map(); for (const n of R.N) { const f = (n.s - K.off) / c; let i = Math.round(f); if (i < 0) i = 0; if (i >= T) continue; const k = i + ':' + n.p, e = Math.max(1, Math.round((n.e - K.off) / c - i)), was = by.get(k), u = n.cf < 0.55 || n.lv < 0.16 || (!n.leg && Math.abs(f - Math.round(f)) > 0.36); if (!was || n.lv > was.lv) by.set(k, { i, e, p: n.p, lv: n.lv, at: n.a, u, mono: how.startsWith('una') }); }
    const PV = [...by.values()].sort((a, b) => a.i - b.i); PV.forEach((n, j) => { if (n.mono && j && PV[j - 1].p === n.p && n.i % 2 && n.i - PV[j - 1].i === 1 && n.at < 0.45) n.u = true; });   // la misma nota repetida una semicorchea después y floja: puede ser el final de la anterior
    let Q = PV.sort((a, b) => a.i - b.i || b.lv - a.lv); if (how.startsWith('una')) Q = Q.filter((n, j) => !j || Q[j - 1].i !== n.i); const S = [...new Set(Q.map(n => n.i))];
    const notes = Q.map(n => { const nx = S.find(i => i > n.i), lim = (nx == null ? T : nx) - n.i; let d = Math.min(n.e, lim); if (lim - d <= 1 && d >= lim * 0.45) d = lim; return { t: n.i * q || 0, d: d * q, p: n.p, v: Math.round(100 * Math.min(0.96, 0.55 + 0.4 * n.lv)) / 100, u: n.u ? 1 : 0 }; }).sort((a, b) => a.t - b.t || a.p - b.p);
    const bpm = bars * 240 / len; let out = notes; if (K.g === 16 && !+o.grid && bpm >= 150) { const odd = notes.filter(n => Math.round(n.t * 4) % 2).length; if (odd && odd < notes.length * 0.34) out = DH.song.on8({ fixed: false, bpm }, notes, !how.startsWith('una')); }
    return { notes: out, bars, grid: K.g, off: K.off, tune: R.tune, how, bpm, fit: !!K.fit, doubt: out.filter(n => n.u).length };
  };
  // ¿bajo o guitarra? Por la nota más grave que se oye
O.guess = async audio => { const x = await DH.song.mono(audio), n = Math.min(x.length, 22050 * 12), k = 1 - Math.exp(-2 * Math.PI * 62 / 22050), z = [0, 0, 0, 0]; let e = 0, t = 0; for (let i = 0; i < n; i++) { let v = x[i]; t += v * v; for (let j = 0; j < 4; j++) { z[j] += (v - z[j]) * k; v = z[j]; } e += v * v; } O.low = e / (t || 1); return O.low > O.LOW ? 'bass' : 'gtr'; }; O.LOW = 0.0014;

  // acorde de cada compás con lo que toca. key: {root, scale}
  const ES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'Sib', 'Si']; O.name = c => ES[c.r] + (c.q ? '5' : c.m ? 'm' : '');
  O.third = (w, r) => { const s = w.reduce((a, b) => a + b, 0) || 1, a = w[(r + 3) % 12] / s, b = w[(r + 4) % 12] / s; return Math.max(a, b) < 0.13 ? 0 : a >= b ? 'm' : 'M'; };   // 0: nadie toca la tercera lo bastante
  O.weights = (notes, t0, t1) => { const w = new Array(12).fill(0); for (const n of notes) { const d = Math.min(n.t + n.d, t1) - Math.max(n.t, t0); if (d > 0) w[((n.p % 12) + 12) % 12] += d; } return w; };
  O.chords = (sets, bars, key) => { const all = sets.flatMap(s => s.notes), C = DH.song.chordsOfScene({ clips: {} }, bars, sets.map(s => ({ kind: s.kind, clip: { notes: s.notes, bars } })), key); return C.map((c, b) => { const t = O.third(O.weights(all, b * 4, b * 4 + 4), c.r), x = { r: c.r, m: t === 'm' || (!t && !!c.m) }; if (!t) x.q = true; x.n = O.name(x); return x; }); };
})(typeof window !== 'undefined' ? window : globalThis);
