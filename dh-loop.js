/* DarkHead — loops de audio: edición (recortar, normalizar, fundidos, invertir), warp al tempo (WSOLA, mantiene el tono)
 * o re-pitch (cambia velocidad y tono), detección de inicio, tempo, tonalidad, escala y acordes por compás (cromagrama), y
 * afinador (YIN). Audio: {sr, ch: [Float32Array, …]}. */
(function (G) {
  'use strict';
  const DH = G.DH;
  const L = DH.loop = {};

  /* ---------------- utilidades ---------------- */
  L.mono = a => { const n = a.ch[0].length, m = new Float32Array(n); for (const x of a.ch) for (let i = 0; i < n; i++) m[i] += x[i] / a.ch.length; return m; };
  L.slice = (a, s0, s1) => ({ sr: a.sr, ch: a.ch.map(x => x.slice(Math.max(0, Math.floor(s0 * a.sr)), Math.min(x.length, Math.ceil(s1 * a.sr)))) });
  L.peak = a => { let p = 0; for (const x of a.ch) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > p) p = v; } return p; };
  L.dur = a => a.ch[0].length / a.sr;

  /* ---------------- edición (devuelven audio nuevo; el anterior queda para deshacer) ---------------- */
  L.trim = (a, s0, s1) => L.slice(a, s0, s1);
  L.normalize = (a, db) => { const p = L.peak(a), k = p > 1e-6 ? Math.pow(10, (db == null ? -1 : db) / 20) / p : 1; return { sr: a.sr, ch: a.ch.map(x => x.map(v => v * k)) }; };
  L.gain = (a, db) => { const k = Math.pow(10, db / 20); return { sr: a.sr, ch: a.ch.map(x => x.map(v => v * k)) }; };
  L.reverse = a => ({ sr: a.sr, ch: a.ch.map(x => x.slice().reverse()) });
  L.fades = (a, sIn, sOut) => {
    const ch = a.ch.map(x => x.slice()), nI = Math.round((sIn == null ? 0.006 : sIn) * a.sr), nO = Math.round((sOut == null ? 0.012 : sOut) * a.sr);
    for (const x of ch) { const n = x.length; for (let i = 0; i < Math.min(nI, n); i++) x[i] *= Math.sin(i / nI * Math.PI / 2); for (let i = 0; i < Math.min(nO, n); i++) x[n - 1 - i] *= Math.sin(i / nO * Math.PI / 2); }
    return { sr: a.sr, ch };
  };

  /* ---------------- cambio de duración ---------------- */
  // re-pitch: velocidad y tono juntos (como un vinilo o el modo «Re-Pitch» de Live)
  L.resample = (a, outLen) => {
    const ch = a.ch.map(x => { const n = x.length, y = new Float32Array(outLen), r = n / outLen;
      for (let i = 0; i < outLen; i++) { const p = i * r, k = Math.floor(p), f = p - k, x0 = x[Math.max(0, k - 1)], x1 = x[k] || 0, x2 = x[Math.min(n - 1, k + 1)] || 0, x3 = x[Math.min(n - 1, k + 2)] || 0;
        y[i] = x1 + 0.5 * f * (x2 - x0 + f * (2 * x0 - 5 * x1 + 4 * x2 - x3 + f * (3 * (x1 - x2) + x3 - x0))); }
      return y; });
    return { sr: a.sr, ch };
  };
  // warp: WSOLA (superposición con búsqueda del mejor encaje), mantiene el tono
  L.wsola = (a, outLen) => {
    const sr = a.sr, inLen = a.ch[0].length, N = sr > 30000 ? 2048 : 1024, Hs = N >> 2, ratio = outLen / inLen, Ha = Hs / ratio, D = N >> 2, dec = 4;
    if (Math.abs(ratio - 1) < 0.002) return L.resample(a, outLen);
    const m = L.mono(a), w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const out = a.ch.map(() => new Float32Array(outLen + N)), norm = new Float32Array(outLen + N);
    let prev = 0;
    for (let k = 0; k * Hs < outLen; k++) {
      const nom = Math.round(k * Ha); let best = nom;
      if (k > 0) {   // el trozo que mejor continúa al anterior (correlación sobre la señal diezmada)
        const tpl = prev + Hs; let bc = -Infinity;
        for (let d = -D; d <= D; d += dec) {
          const p = nom + d; if (p < 0 || p + N >= inLen) continue; let c = 0;
          for (let i = 0; i < N; i += dec * 2) { const t = tpl + i; if (t >= inLen) break; c += m[t] * m[p + i]; }
          if (c > bc) { bc = c; best = p; }
        }
      }
      best = Math.max(0, Math.min(inLen - 1, best)); prev = best; const o = k * Hs;
      for (let c = 0; c < a.ch.length; c++) { const x = a.ch[c], y = out[c]; for (let i = 0; i < N; i++) { const j = best + i; if (j >= inLen) break; y[o + i] += x[j] * w[i]; } }
      for (let i = 0; i < N; i++) norm[o + i] += w[i];
    }
    return { sr, ch: out.map(y => { const z = new Float32Array(outLen); for (let i = 0; i < outLen; i++) z[i] = norm[i] > 0.05 ? y[i] / norm[i] : y[i]; return z; }) };
  };
  // cambio de tono sin cambiar la duración: estirar con WSOLA por r = 2^(semitonos/12) y remuestrear a la duración buscada
  L.shift = (a, semis, outLen) => {
    const len = a.ch[0].length; outLen = outLen || len; const r = Math.pow(2, (semis || 0) / 12);
    if (Math.abs(r - 1) < 1e-4) return outLen === len ? a : L.wsola(a, outLen);
    return L.resample(L.wsola(a, Math.round(outLen * r)), outLen);
  };
  // audio del loop listo para sonar: región → tono (lp.pitch semitonos + lp.cents) → warp/re-pitch a «bars» compases al tempo dado
  L.render = (a, lp, bpm) => {
    const r = lp.region || [0, L.dur(a)], seg = L.slice(a, r[0], r[1]), len = seg.ch[0].length, target = Math.round(lp.bars * 4 * 60 / bpm * a.sr);
    const semis = (lp.pitch || 0) + (lp.cents || 0) / 100, k = Math.pow(2, semis / 12);
    let y;
    if (lp.mode === 'raw') y = L.shift(seg, semis, len);
    else if (lp.mode === 'pitch') y = L.resample(Math.abs(k - 1) < 1e-4 ? seg : L.wsola(seg, Math.round(len * k)), target);   // re-pitch: el tempo cambia el tono, y además los semitonos
    else y = L.shift(seg, semis, target);   // warp: duración al tempo y el tono que se pida
    if (y.ch[0].length !== target) y = { sr: y.sr, ch: y.ch.map(x => { const z = new Float32Array(target); z.set(x.subarray(0, target)); return z; }) };
    const g = Math.pow(10, (lp.gain || 0) / 20); if (g !== 1) y = { sr: y.sr, ch: y.ch.map(x => x.map(v => v * g)) };
    return L.fades(y, 0.003, 0.004);
  };
  // desafinación de un audio respecto a La 440 (mediana en cents de las ventanas con tono claro)
  L.tuning = (a, region) => {
    const [s0, s1] = region || [0, L.dur(a)], seg = L.slice(a, s0, Math.min(s1, s0 + 30)), m = L.mono(seg), N = 2048, hop = 2048, cs = [];
    for (let p = 0; p + N <= m.length; p += hop) { const hz = L.yin(m.subarray(p, p + N), a.sr, 40, 1000); if (!hz) continue; const x = 69 + 12 * Math.log2(hz / 440); cs.push(Math.round((x - Math.round(x)) * 100)); }
    if (cs.length < 3) return null; cs.sort((p, q) => p - q); return { cents: cs[cs.length >> 1], n: cs.length };
  };
  /* ---------------- análisis ---------------- */
  L.fft = (re, im) => {   // radix 2 en el sitio
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ar = re[i + k], ai = im[i + k], br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi; re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  };
  // envolvente de energía y primer golpe
  L.envelope = (m, sr, hop) => { hop = hop || 256; const n = Math.floor(m.length / hop), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let i = 0; i < hop; i++) { const v = m[k * hop + i]; s += v * v; } e[k] = Math.sqrt(s / hop); } return e; };
  L.firstOnset = a => {
    const m = L.mono(a), hop = 128, e = L.envelope(m, a.sr, hop); let mx = 0; for (const v of e) mx = Math.max(mx, v); if (mx < 1e-4) return 0;
    for (let k = 1; k < e.length; k++) if (e[k] > mx * 0.18 && e[k] > e[k - 1] * 1.8) { let i = Math.max(0, k - 2) * hop; return i / a.sr; }
    for (let k = 0; k < e.length; k++) if (e[k] > mx * 0.1) return k * hop / a.sr; return 0;
  };
  // tempo probable por autocorrelación de la novedad de energía (70–180 BPM)
  L.tempo = (a, s0, s1) => {
    const seg = L.slice(a, s0 || 0, s1 || L.dur(a)), m = L.mono(seg), hop = 256, e = L.envelope(m, a.sr, hop), d = new Float32Array(e.length);
    for (let k = 1; k < e.length; k++) d[k] = Math.max(0, e[k] - e[k - 1]);
    const fps = a.sr / hop; let best = 0, bv = 0;
    for (let bpm = 70; bpm <= 180; bpm += 0.5) { const lag = 60 / bpm * fps, l0 = Math.floor(lag), f = lag - l0; let s = 0; for (let k = 0; k + l0 + 1 < d.length; k++) s += d[k] * (d[k + l0] * (1 - f) + d[k + l0 + 1] * f); s /= Math.max(1, d.length - lag); if (s > bv) { bv = s; best = bpm; } }
    return best || 0;
  };
  // compases que mejor encajan con una duración (el tempo resultante más cerca del que se espera)
  // octave: el tempo detectado puede estar al doble o a la mitad (pasa con acordes largos o con hats en semicorcheas)
  L.guessBars = (dur, want, octave) => {
    let best = 1, bd = Infinity; for (const b of [1, 2, 4, 8, 16]) { const bpm = b * 240 / dur; if (bpm < 50 || bpm > 220) continue;
      const d = Math.min(...(octave ? [want, want * 2, want / 2] : [want]).map(w => Math.abs(Math.log(bpm / w)))); if (d < bd) { bd = d; best = b; } }
    return best;
  };
  // cromagrama: 12 clases de nota por ventana (55 Hz – 2 kHz)
  L.chroma = (a, s0, s1) => {
    const seg = L.slice(a, s0 || 0, s1 || L.dur(a)), m = L.mono(seg), sr = a.sr, N = sr > 30000 ? 8192 : 4096, hop = N >> 1, frames = [];
    const w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const pcOf = new Int8Array(N / 2), kLo = Math.ceil(55 * N / sr), kHi = Math.floor(2000 * N / sr);
    for (let k = 0; k < N / 2; k++) pcOf[k] = k >= kLo && k <= kHi ? ((Math.round(12 * Math.log2(k * sr / N / 440) + 69) % 12) + 12) % 12 : -1;
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let p = 0; p + N <= m.length || (p === 0 && m.length > 0); p += hop) {
      re.fill(0); im.fill(0); for (let i = 0; i < N && p + i < m.length; i++) re[i] = m[p + i] * w[i];
      L.fft(re, im); const c = new Float32Array(12); let e = 0;
      for (let k = kLo; k <= kHi; k++) { const pc = pcOf[k]; if (pc < 0) continue; const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]); c[pc] += mag; e += mag; }
      frames.push({ t: (p + N / 2) / sr, c, e });
      if (p + N > m.length) break;
    }
    return frames;
  };
  const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const corr = (x, y) => { const mx = x.reduce((a, b) => a + b) / 12, my = y.reduce((a, b) => a + b) / 12; let s = 0, sx = 0, sy = 0; for (let i = 0; i < 12; i++) { s += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return s / Math.sqrt(sx * sy + 1e-12); };
  // tonalidad (Krumhansl) y escala de DarkHead (índice de DH.SCALES)
  L.key = c => {
    let best = { r: 0, minor: true, s: -2 };
    for (let r = 0; r < 12; r++) { const rot = Array.from({ length: 12 }, (_, i) => c[(i + r) % 12]); const a = corr(rot, KMAJ), b = corr(rot, KMIN); if (a > best.s) best = { r, minor: false, s: a }; if (b > best.s) best = { r, minor: true, s: b }; }
    const at = i => c[(best.r + i) % 12]; let scale;
    if (best.minor) scale = at(1) > at(2) * 1.1 ? 1 : at(9) > at(8) * 1.1 ? 2 : at(11) > at(10) * 1.1 ? 3 : 0;
    else scale = at(10) > at(11) * 1.1 ? 6 : 5;
    return { root: best.r, minor: best.minor, scale, score: best.s };
  };
  // acorde de un tramo: tríada mayor o menor que mejor encaja (con preferencia por las de la tonalidad)
  L.chordOf = (c, key) => {
    const n = Math.sqrt(c.reduce((a, b) => a + b * b, 0)) || 1, x = c.map(v => v / n); let best = { r: 0, m: true, s: -1 };
    const dia = key ? DH.SCALES[key.scale].st.map(i => (i + key.root) % 12) : null;
    for (let r = 0; r < 12; r++) for (const m of [false, true]) {
      const t = [r, (r + (m ? 3 : 4)) % 12, (r + 7) % 12]; let s = x[t[0]] * 1 + x[t[1]] * 0.85 + x[t[2]] * 0.8; s /= 1.53;
      if (dia && dia.includes(r) && dia.includes(t[1])) s += 0.04;
      if (s > best.s) best = { r, m, s };
    }
    return best;
  };
  // análisis completo de una región: tonalidad, notas más presentes y acorde de cada compás
  L.analyze = (a, region, bars) => {
    const [s0, s1] = region || [0, L.dur(a)], fr = L.chroma(a, s0, s1), tot = new Float32Array(12);
    for (const f of fr) for (let i = 0; i < 12; i++) tot[i] += f.c[i];
    const key = L.key(tot), mx = Math.max(...tot) || 1, notes = [...tot].map((v, i) => [i, v / mx]).filter(x => x[1] > 0.45).sort((p, q) => q[1] - p[1]).map(x => x[0]);
    const nb = Math.max(1, bars || 1), bl = (s1 - s0) / nb, chords = [];
    for (let b = 0; b < nb; b++) { const c = new Float32Array(12); for (const f of fr) if (f.t >= b * bl && f.t < (b + 1) * bl) for (let i = 0; i < 12; i++) c[i] += f.c[i]; chords.push(c.some(v => v > 0) ? L.chordOf(c, key) : null); }
    for (let b = 0; b < nb; b++) if (!chords[b]) chords[b] = chords[b - 1] || { r: key.root, m: key.minor, s: 0 };
    // mayor y su relativa menor comparten notas: si el loop empieza en la relativa menor, manda la menor
    if (!key.minor && chords[0].m && chords[0].r === (key.root + 9) % 12) { key.root = chords[0].r; key.minor = true; key.scale = 0; }
    return { key, notes, chords: chords.map(c => ({ r: c.r, m: c.m })) };
  };
  L.chordName = c => DH.NOTA[c.r] + (c.m ? 'm' : '');

  /* ---------------- afinador (YIN) ---------------- */
  L.yin = (x, sr, fmin, fmax) => {
    const tMin = Math.floor(sr / (fmax || 1000)), tMax = Math.min(Math.floor(sr / (fmin || 38)), x.length >> 1), W = x.length - tMax, d = new Float32Array(tMax + 1);
    if (W < 64) return 0; let rms = 0; for (let i = 0; i < x.length; i++) rms += x[i] * x[i]; if (Math.sqrt(rms / x.length) < 0.004) return 0;
    // 27.01.12: con muchas cuentas, lo mismo por FFT: (x₀−xτ)² = e₀ + eτ − 2·r(τ)
    if (tMax * W < 60000) for (let t = 1; t <= tMax; t++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[i] - x[i + t]; s += v * v; } d[t] = s; }
    else {
      let n = 1; while (n < x.length + W) n <<= 1; const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < x.length; i++) re[i] = x[i]; for (let i = 0; i < W; i++) im[i] = x[i]; L.fft(re, im);   // dos señales reales en una sola FFT
      const pr = new Float64Array(n), pi = new Float64Array(n); for (let k = 0; k < n; k++) { const m = (n - k) & (n - 1), ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2; pr[k] = ar * br + ai * bi; pi[k] = -(ai * br - ar * bi); } L.fft(pr, pi);   // conjugado: la FFT directa hace de inversa
      let e0 = 0; for (let i = 0; i < W; i++) e0 += x[i] * x[i]; let e = e0; for (let t = 1; t <= tMax; t++) { e += x[t + W - 1] * x[t + W - 1] - x[t - 1] * x[t - 1]; d[t] = Math.max(0, e0 + e - 2 * pr[t] / n); }
    }
    let run = 0; d[0] = 1; for (let t = 1; t <= tMax; t++) { run += d[t]; d[t] = d[t] * t / (run || 1); }
    let tau = -1; for (let t = tMin; t <= tMax; t++) if (d[t] < 0.15) { while (t + 1 <= tMax && d[t + 1] < d[t]) t++; tau = t; break; }
    if (tau < 0) return 0;
    const a = d[tau - 1] || d[tau], b = d[tau], c = d[tau + 1] || d[tau], den = a - 2 * b + c, sh = den ? (a - c) / (2 * den) : 0;
    return sr / (tau + sh);
  };
  L.noteOfHz = hz => { const m = 69 + 12 * Math.log2(hz / 440), n = Math.round(m); return { midi: n, cents: Math.round((m - n) * 100), name: DH.noteName(n) }; };
})(typeof window !== 'undefined' ? window : globalThis);
