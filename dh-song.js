/* DarkHead — canción a partir de un audio (26.12.89): una mezcla o sus pistas sueltas (batería, bajo, voz, resto).
 * Saca pulso, tempo, tonalidad, acordes por compás, golpes de batería, notas del bajo, melodía de la voz y secciones, y lo deja en
 * escenas de DarkHead. Todo en el dispositivo; con las pistas sueltas acierta mucho más que con la mezcla. */
(function (G) {
  'use strict';
  const DH = G.DH, L = DH.loop, SG = DH.song = {}, SR = 22050, HOP = 128, FPS = SR / HOP;
  const pause = () => new Promise(r => setTimeout(r, 0)), med = a => { const x = [...a].sort((p, q) => p - q); return x.length ? x[x.length >> 1] : 0; };
  const pct = (a, p) => { const x = [...a].sort((q, r) => q - r); return x.length ? x[Math.min(x.length - 1, Math.floor(p * x.length))] : 0; };

  // qué es cada archivo, por su nombre (Suno, Demucs, Moises, Logic…)
  SG.roleOf = n => { n = n.split('/').pop().toLowerCase(); return /instrumental/.test(n) ? 'other' : /drum|bater|perc|beat/.test(n) ? 'drums' : /bass(?!oon)|bajo/.test(n) ? 'bass' : /voc|voz|voice|lead_?v|acapella|a cappella|choir|coro/.test(n) ? 'vocals' : /guit|synth|sinte|key|tecl|piano|organ|other|otros|string|cuerda|brass|wood|viento|\bfx\b|pad|lead|resto|melod/.test(n) ? 'other' : 'mix'; };
  async function mono(a) {   // a 22 050 Hz, mono
    const n = Math.ceil(L.dur(a) * SR), oc = new OfflineAudioContext(1, Math.max(1, n), SR), b = oc.createBuffer(a.ch.length, a.ch[0].length, a.sr); a.ch.forEach((x, i) => b.copyToChannel(x, i));
    const s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start(); return (await oc.startRendering()).getChannelData(0);
  }
  const BANDS = { k: [30, 115], m: [180, 520], n: [1500, 4200], h: [6500, 10800], a: [30, 10800] };
  async function flux(x, prog) {   // subida de energía por bandas
    const N = 1024, nf = Math.floor((x.length - N) / HOP), w = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N), o = {}, pv = {}, ix = {};
    for (const b in BANDS) { o[b] = new Float32Array(Math.max(1, nf)); pv[b] = []; ix[b] = BANDS[b].map(f => Math.round(f * N / SR)); }
    for (let f = 0; f < nf; f++) {
      for (let i = 0; i < N; i++) { re[i] = x[f * HOP + i] * w[i]; im[i] = 0; } L.fft(re, im);
      for (const b in BANDS) { let e = 0; for (let k = Math.max(1, ix[b][0]); k <= ix[b][1]; k++) e += Math.sqrt(re[k] * re[k] + im[k] * im[k]); e = Math.log1p(3 * e); const p = pv[b], q = p.length > 2 ? p[p.length - 3] : e; o[b][f] = Math.max(0, e - q); p.push(e); if (p.length > 4) p.shift(); }
      if (!(f & 2047)) { prog(f / nf); await pause(); }
    }
    return o;
  }
  function tempoOf(on) {   // autocorrelación con preferencia por 85–175
    const n = on.length, mean = on.reduce((a, b) => a + b, 0) / n, d = on.map(v => v - mean), ac = lag => { const l0 = Math.floor(lag), f = lag - l0; let s = 0; for (let i = 0; i + l0 + 1 < n; i += 1) s += d[i] * (d[i + l0] * (1 - f) + d[i + l0 + 1] * f); return s / (n - lag); };
    let best = 120, bv = -1; const C = []; for (let b = 60; b <= 200; b += 0.5) { const l = 60 / b * FPS; let v = ac(l) + 0.5 * ac(l * 2) + 0.25 * ac(l * 4); v *= Math.exp(-0.5 * Math.pow(Math.log2(b / 125) / 0.55, 2)); C.push([b, v]); if (v > bv) { bv = v; best = b; } }
    let fb = best; bv = -1; for (let b = best - 0.6; b <= best + 0.6; b += 0.02) { const l = 60 / b * FPS, v = ac(l * 8) + ac(l * 16) + ac(l * 32 < n / 2 ? l * 32 : l * 16); if (v > bv) { bv = v; fb = b; } } return fb;
  }
  function beatsOf(on, bpm) {   // programación dinámica (Ellis): los pulsos siguen a la música aunque el tempo se mueva
    const P = 60 / bpm * FPS, n = on.length, sd = Math.sqrt(on.reduce((a, b) => a + b * b, 0) / n) || 1, s = new Float32Array(n), g = Math.max(2, Math.round(P / 24));
    for (let i = 0; i < n; i++) { let v = 0; for (let k = -g; k <= g; k++) v += (on[i + k] || 0) * Math.exp(-0.5 * (k / (g / 2)) ** 2); s[i] = v / sd; }
    const C = new Float32Array(n), B = new Int32Array(n).fill(-1), lo = Math.round(P * 0.55), hi = Math.round(P * 1.8), T = 300;
    for (let i = 0; i < n; i++) { let b = -1, bv = 0; for (let l = lo; l <= hi; l++) { const j = i - l; if (j < 0) break; const v = C[j] - T * Math.pow(Math.log(l / P), 2); if (b < 0 || v > bv) { bv = v; b = j; } } C[i] = s[i] + (b >= 0 ? bv : 0); B[i] = b; }
    let e = n - 1; for (let i = Math.max(0, n - Math.round(P * 1.2)); i < n; i++) if (C[i] > C[e]) e = i; const o = []; for (let i = e; i >= 0; i = B[i]) o.push(i / FPS); o.reverse();
    while (o[0] > P / FPS * 1.01) o.unshift(o[0] - P / FPS); return o;
  }
  // recta que mejor sigue a los pulsos: con tempo fijo (Suno, cajas de ritmos) la rejilla es exacta
  function straighten(b) {
    const n = b.length; if (n < 16) return { beats: b, fixed: false }; let use = b.map((t, i) => [i, t]), a = 0, c = 0;
    for (let it = 0; it < 4; it++) { const mx = use.reduce((s, q) => s + q[0], 0) / use.length, my = use.reduce((s, q) => s + q[1], 0) / use.length; let u = 0, v = 0; for (const [i, t] of use) { u += (i - mx) * (t - my); v += (i - mx) ** 2; } a = u / v; c = my - a * mx; const nx = use.filter(([i, t]) => Math.abs(t - a * i - c) < 0.05); if (nx.length < n * 0.4) break; use = nx; }
    const ok = b.filter((t, i) => Math.abs(t - a * i - c) < 0.035).length / n, r = b.map((t, i) => a * i + c); while (r[0] > a) { r.unshift(r[0] - a); } return ok > 0.85 ? { beats: r.filter(t => t > -0.03), fixed: true, bpm: 60 / a } : { beats: b, fixed: false, bpm: 60 / med(b.slice(1).map((t, i) => t - b[i])) };
  }
  // altura de una línea de una sola voz (bajo o voz), por celdas de semicorchea
  async function line(x, G16, fmin, fmax, dec, prog) {
    const sr = SR / dec, y = new Float32Array(Math.floor(x.length / dec)); let l1 = 0, l2 = 0; const k = 1 - Math.exp(-2 * Math.PI * (sr * 0.35) / SR); for (let i = 0; i < y.length * dec; i++) { l1 += (x[i] - l1) * k; l2 += (l1 - l2) * k; if (i % dec === 0) y[i / dec] = l2; }
    const W = Math.round(sr / fmin * 2.6), o = [], amp = []; for (let i = 0; i < G16.length - 1; i++) { const len = G16[i + 1] - G16[i], ps = []; let e = 0; for (const q of [0.35, 0.6, 0.85]) { const p = Math.round((G16[i] + len * q) * sr - W * 0.35); if (p < 0 || p + W >= y.length) continue; const s = y.subarray(p, p + W); let r = 0; for (const v of s) r += v * v; e = Math.max(e, Math.sqrt(r / W)); const hz = L.yin(s, sr, fmin, fmax); if (hz) ps.push(69 + 12 * Math.log2(hz / 440)); } o.push(ps.length ? med(ps) : 0); amp.push(e); if (!(i & 255)) { prog(i / G16.length); await pause(); } }
    return { p: o, a: amp };
  }
  // bajo dentro de una mezcla: suma de armónicos en el grave (sin fiarse del primero, que tapa el bombo) y el camino más continuo
  async function bassInMix(x, G16, key, prog) {
    const dec = 4, sr = SR / dec, y = new Float32Array(Math.floor(x.length / dec)); let l1 = 0, l2 = 0; const k = 1 - Math.exp(-2 * Math.PI * 1500 / SR); for (let i = 0; i < y.length * dec; i++) { l1 += (x[i] - l1) * k; l2 += (l1 - l2) * k; if (i % dec === 0) y[i / dec] = l2; }
    const W = 1024, N = 4096, LO = 28, NP = 24, w = new Float32Array(W).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / W)), re = new Float32Array(N), im = new Float32Array(N), S = [], amp = [], st = key ? DH.SCALES[key.scale].st.map(i => (i + key.root) % 12) : null, HW = [0.55, 1, 0.8, 0.6, 0.4], bins = Array.from({ length: NP }, (_, i) => HW.map((_, h) => (h + 1) * 440 * Math.pow(2, (LO + i - 69) / 12) * N / sr));
    for (let i = 0; i < G16.length - 1; i++) {
      const p = Math.round((G16[i] + (G16[i + 1] - G16[i]) * 0.55) * sr - W / 2); re.fill(0); im.fill(0); for (let j = 0; j < W; j++) re[j] = (y[p + j] || 0) * w[j]; L.fft(re, im); const m = new Float32Array(N / 2); for (let j = 1; j < N / 2; j++) m[j] = Math.sqrt(re[j] * re[j] + im[j] * im[j]);
      let e = 0; for (let j = Math.round(60 * N / sr); j < Math.round(400 * N / sr); j++) e += m[j]; amp.push(e); const v = new Float32Array(NP), pk = f => { const c = Math.round(f); return Math.max(m[c - 1] || 0, m[c] || 0, m[c + 1] || 0); }; let mx = 1e-9;
      for (let q = 0; q < NP; q++) { let s = 0; bins[q].forEach((f, h) => { s += HW[h] * Math.sqrt(pk(f)); }); const half = Math.sqrt(pk(bins[q][0] * 1.5)) + Math.sqrt(pk(bins[q][0] * 2.5)); s -= 0.45 * half; if (st && st.includes((LO + q) % 12)) s *= 1.06; v[q] = s; mx = Math.max(mx, s); } for (let q = 0; q < NP; q++) v[q] /= mx; S.push(v); if (!(i & 255)) { prog(i / G16.length); await pause(); }
    }
    const n = S.length, C = [], B = []; for (let i = 0; i < n; i++) { const c = new Float32Array(NP), b = new Int8Array(NP); let mj = 0; if (i) for (let q = 0; q < NP; q++) if (C[i - 1][q] > C[i - 1][mj]) mj = q; for (let q = 0; q < NP; q++) { const pen = i % 2 ? 0.34 : 0.2; if (!i) c[q] = S[i][q]; else { const stay = C[i - 1][q], jump = C[i - 1][mj] - pen; if (stay >= jump) { c[q] = stay + S[i][q]; b[q] = q; } else { c[q] = jump + S[i][q]; b[q] = mj; } } } C.push(c); B.push(b); }
    let q = 0; if (n) for (let j = 0; j < NP; j++) if (C[n - 1][j] > C[n - 1][q]) q = j; const o = new Array(n); for (let i = n - 1; i >= 0; i--) { o[i] = LO + q; q = B[i][q]; } return { p: o, a: amp };
  }
  // quita de la mezcla lo que no es golpe (medianas en tiempo y frecuencia) para leer mejor la batería
  async function percussive(x, prog) {
    const N = 1024, H = 512, w = new Float32Array(N).map((_, i) => Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N))), nf = Math.floor((x.length - N) / H), K = N / 2 + 1, R2 = [], I2 = [], M = [], out = new Float32Array(x.length); for (let f = 0; f < nf; f++) { const re = new Float32Array(N), im = new Float32Array(N), m = new Float32Array(K); for (let i = 0; i < N; i++) re[i] = x[f * H + i] * w[i]; L.fft(re, im); for (let k = 0; k < K; k++) m[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]); R2.push(re); I2.push(im); M.push(m); if (!(f & 511)) { prog(0.4 * f / nf); await pause(); } }
    const m9 = new Float32Array(9), md = () => { for (let i = 1; i < 9; i++) { const v = m9[i]; let j = i - 1; while (j >= 0 && m9[j] > v) { m9[j + 1] = m9[j]; j--; } m9[j + 1] = v; } return m9[4]; };
    for (let f = 0; f < nf; f++) { const re = R2[f], im = I2[f]; for (let k = 0; k < K; k++) { for (let j = 0; j < 9; j++) m9[j] = M[Math.max(0, Math.min(nf - 1, f + (j - 4) * 2))][k]; const h = md(); for (let j = 0; j < 9; j++) m9[j] = M[f][Math.max(0, Math.min(K - 1, k + (j - 4) * 2))]; const p = md(), g = p * p / (p * p + h * h + 1e-12); re[k] *= g; im[k] *= g; if (k && k < N / 2) { re[N - k] *= g; im[N - k] *= g; } } for (let i = 0; i < N; i++) im[i] = -im[i]; L.fft(re, im); for (let i = 0; i < N; i++) out[f * H + i] += re[i] / N * w[i]; if (!(f & 255)) { prog(0.4 + 0.6 * f / nf); await pause(); } }
    return out;
  }
  // energía por bandas (dB) entre dos instantes: distingue partes que tocan lo mismo pero con más o menos cosas sonando
  function bandSpec(x) {
    const N = 2048, w = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N), BD = [[30, 100], [100, 280], [280, 900], [900, 2600], [2600, 8000]].map(q => q.map(f => Math.round(f * N / SR)));
    return (t0, t1) => { const o = [0, 0, 0, 0, 0], H = 3072; let n = 0; for (let p = Math.max(0, Math.round(t0 * SR)); p + N < Math.min(x.length, t1 * SR); p += H) { for (let i = 0; i < N; i++) { re[i] = x[p + i] * w[i]; im[i] = 0; } L.fft(re, im); BD.forEach(([a, b], j) => { let e = 0; for (let k = a; k < b; k++) e += re[k] * re[k] + im[k] * im[k]; o[j] += e; }); n++; } return o.map(e => 10 * Math.log10(e / Math.max(1, n) + 1e-6)); };
  }
  // cuánto suena cada nota (Do2 a Mi6) en cada semicorchea: suma de armónicos menos lo que hay entre las notas
  const S0 = 45, SN = 44;
  async function salience(x, G16, prog) {
    const N = 4096, w = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N), out = [], HW = [1, 0.6, 0.35, 0.2], bin = p => 440 * Math.pow(2, (p - 69) / 12) * N / SR;
    for (let g = 0; g < G16.length - 1; g++) {
      const c = Math.round((G16[g] * 0.45 + G16[g + 1] * 0.55) * SR) - N / 2; for (let i = 0; i < N; i++) { re[i] = (x[c + i] || 0) * w[i]; im[i] = 0; } L.fft(re, im); const m = new Float32Array(N / 2); for (let k = 1; k < N / 2; k++) m[k] = Math.sqrt(Math.sqrt(re[k] * re[k] + im[k] * im[k]));
      const v = new Float32Array(SN), pk = f => { const k = Math.round(f); return Math.max(m[k - 1] || 0, m[k] || 0, m[k + 1] || 0); }; for (let q = 0; q < SN; q++) { let s = 0; HW.forEach((h, i) => { const f = bin(S0 + q) * (i + 1); if (f < N / 2 - 2) s += h * Math.max(0, pk(f) - 0.5 * (pk(f * 0.9576) + pk(f * 1.0443))); }); v[q] = s; } out.push(v); if (!(g & 127)) { prog(0.9 + 0.08 * g / G16.length); await pause(); }
    } return out;
  }
  /* golpes de una batería suelta, por niveles (dB) y no por subida relativa: el chasquido del bombo sube en todas las bandas y se leía como caja y charles.
   * Caja: el ruido de 1,5–5 kHz llega al nivel de las cajas de verdad. Charles: agudo por encima del que ya llevan el bombo y la caja. */
  function stemHits(x, G16) {
    const N = 1024, w = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N), BD = [[35, 115], [1500, 5000], [7000, 10800]].map(q => q.map(f => Math.round(f * N / SR))), lev = c => { for (let i = 0; i < N; i++) { re[i] = (x[c - (N >> 1) + i] || 0) * w[i]; im[i] = 0; } L.fft(re, im); return BD.map(([a, b]) => { let e = 0; for (let k = Math.max(1, a); k <= b; k++) e += re[k] * re[k] + im[k] * im[k]; return 10 * Math.log10(e + 1e-7); }); };
    const max3 = (t, L3) => { const o = [-99, -99, -99]; for (const d of L3) lev(Math.round((t + d) * SR)).forEach((v, i) => { if (v > o[i]) o[i] = v; }); return o; }, C = G16.map(t => { const a = max3(t, [0.018, 0.036]), b = max3(t, [-0.045, -0.031]), z = lev(Math.round((t + 0.055) * SR)); return { k: a[0], n: Math.min(a[1], z[1] + 4), h: a[2], rk: a[0] - b[0], rn: Math.min(a[1], z[1] + 4) - b[1], rh: a[2] - b[2] }; });
    const kt = pct(C.filter(c => c.rk > 3).map(c => c.k), 0.9), kick = C.map(c => c.rk > 3 && c.k > kt - 8), cand = C.filter(c => c.rn > 4).map(c => c.n).sort((a, b) => b - a); if (!cand.length) return C.map((_, i) => kick[i] ? [[36, 0.9]] : []);
    // corte entre las cajas y los demás ruidos: donde menos golpes hay por debajo del nivel de las cajas (ajustado con doce baterías conocidas)
    const nt = cand[Math.floor(cand.length * 0.05)], h2 = new Array(60).fill(0); cand.forEach(v => { const b = Math.floor(nt - v + 5); if (b >= 0 && b < 60) h2[b]++; }); let cut = nt - 7, bg = 1e9; for (let d = 3; d <= 7; d++) { const v = h2[d + 4] + h2[d + 5] + h2[d + 6] + d * cand.length / 100; if (v < bg - 1e-9) { bg = v; cut = nt - d - 0.5; } }
    const sn = C.map((c, i) => c.rn > 4 && c.n > cut && (kick[i] || c.n > c.h - 3)), hat = C.map(() => false);
    // charles: su nivel sale de los que suenan solos; si no hay, el agudo que se oye es del bombo y de la caja
    const s0 = C.filter((c, i) => !kick[i] && !sn[i] && c.rh > 2 && c.h > -20).map(c => c.h); let hl = 0;
    if (s0.length > C.length * 0.015) {
      const t = pct(s0, 0.9); hl = med(s0.filter(v => v > t - 17)); const kk = C.filter((c, i) => kick[i] && !sn[i]).map(c => c.h), ck = kk.length ? pct(kk, 0.1) : -99; C.forEach((c, i) => { hat[i] = !sn[i] && c.rh > 2 && c.h > hl - 17 && (!kick[i] || c.h > ck + 3 || ck > hl - 9); });
      C.forEach((c, i) => { if (sn[i] && (hat[i - 2] && hat[i + 2] || hat[i - 1] && hat[i + 1])) hat[i] = true; }); C.forEach((c, i) => { if (!hat[i] && !sn[i] && hat[i - 2] && hat[i + 2] && c.h > hl - 25 && c.rh > -20) hat[i] = true; });
    }
    const v = (l, t, r) => Math.max(0.35, Math.min(1, 0.95 + (l - t) / r)); return C.map((c, i) => { const o = []; if (kick[i]) o.push([36, v(c.k, kt, 30)]); if (sn[i]) o.push([38, v(c.n, nt, 26)]); if (hat[i]) o.push([57, sn[i] ? 0.75 : Math.min(0.92, v(c.h, hl, 30) - 0.12)]); return o; });
  }
  // la rejilla sale de una FFT, que adelanta los golpes entre 5 y 25 ms según lo secos que sean: se mide en el propio audio cuándo empiezan y se corrige
  function lagOf(x, bt) {
    const H = Math.round(SR / 1000), a = Math.round(0.05 * SR), n = Math.floor(0.13 * SR / H), o = [], pk = []; const E = bt.map(t => { const p = Math.round(t * SR) - a, e = new Float32Array(n); if (p < 1 || p + n * H >= x.length) return null; for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < H; j++) { const q = p + i * H + j, v = Math.abs(x[q] - 0.9 * x[q - 1]); if (v > m) m = v; } e[i] = m; } return e; });
    E.forEach(e => { if (e) pk.push(Math.max(...e)); }); if (pk.length < 12) return 0; const th = pct(pk, 0.9) * 0.2;
    for (const e of E) { if (!e) continue; const m = Math.max(...e); if (m < th) continue; const k = e.findIndex(v => v > m * 0.3); if (k < 3 || k > n - 8) continue; o.push(k * H / SR - 0.05); }
    if (o.length < 12) return 0; const c = med(o); return o.filter(v => Math.abs(v - c) < 0.012).length > o.length * 0.35 ? Math.max(-0.04, Math.min(0.045, c)) : 0;
  }
  const at = (e, t, back, fwd) => { const f = Math.round(t * FPS) - 4; let m = 0; for (let i = Math.max(0, f - back); i <= Math.min(e.length - 1, f + fwd); i++) m = Math.max(m, e[i]); return m; };   // −4: la ventana de la FFT adelanta el golpe

  /* parts: {drums?, bass?, vocals?, other?, mix?} con {sr, ch} · opts: {mul: 0.5|1|2, shift: pulsos, bpm} */
  SG.prepare = async function (parts, prog) {
    prog = prog || (() => {}); const M = {}, keys = Object.keys(parts); for (const [i, k] of keys.entries()) { prog(0.02 + 0.13 * i / keys.length, 'leyendo'); M[k] = await mono(parts[k]); await pause(); }
    const len = Math.max(...keys.map(k => M[k].length)), sum = ks => { const y = new Float32Array(len); for (const k of ks) if (M[k]) for (let i = 0; i < M[k].length; i++) y[i] += M[k][i]; return y; };
    const stems = !!(M.drums || M.bass || M.vocals), mix = M.mix || sum(keys), D = M.drums || mix, H = M.other ? sum(['other', 'bass']) : M.vocals && !M.mix ? sum(keys.filter(k => k !== 'vocals' && k !== 'drums')) : mix;
    const Dp = M.drums ? D : await percussive(mix, f => prog(0.15 + 0.15 * f, 'separando los golpes')); const fd = await flux(Dp, f => prog((M.drums ? 0.15 : 0.3) + (M.drums ? 0.4 : 0.25) * f, 'buscando el pulso')); const on = fd.a.map((v, i) => v + 0.6 * fd.k[i] + 0.5 * fd.n[i]);
    return { M, mix, D, Dp, H, fd, on, stems, dur: len / SR, bpm0: tempoOf(on), cache: {} };
  };
  SG.analyze = async function (P, opts, prog) {
    opts = opts || {}; prog = prog || (() => {}); const bpm = opts.bpm || P.bpm0 * (opts.mul || 1), kb = 'b' + bpm.toFixed(2), sb = P.cache[kb] || (P.cache[kb] = (z => { const c = lagOf(P.M.drums || P.Dp || P.D, z.beats); z.lag = c; z.beats = z.beats.map(t => t + c); return z; })(straighten(beatsOf(P.on, bpm)))), bt = sb.beats, { fd } = P;
    // golpes en cada semicorchea
    const G = []; for (let i = 0; i < bt.length - 1; i++) for (let q = 0; q < 4; q++) G.push(bt[i] + (bt[i + 1] - bt[i]) * q / 4); const w = Math.max(2, Math.round((bt[1] - bt[0]) / 4 * FPS * 0.42)), E = {}; for (const b of 'kmnh') { const v = G.map(t => at(fd[b], t, w, w)), r = pct(v, 0.97) || 1; E[b] = v.map(x => Math.min(1.3, x / r)); }
    const ka = 'n' + kb; if (!P.cache[ka]) { const kr = P.M.bass ? null : (() => { const c = new Float32Array(12); for (const f of L.chroma({ sr: SR, ch: [P.H] })) for (let i = 0; i < 12; i++) c[i] += f.c[i]; return L.key(c); })(); P.cache[ka] = { bass: P.M.bass ? await line(P.M.bass, G, 31, 330, 8, f => prog(0.55 + 0.2 * f, 'sacando el bajo')) : await bassInMix(P.H, G, kr, f => prog(0.55 + 0.2 * f, 'sacando el bajo')), voz: P.M.vocals ? await line(P.M.vocals, G, 80, 900, 3, f => prog(0.75 + 0.1 * f, 'sacando la melodía de la voz')) : null, ch: L.chroma({ sr: SR, ch: [P.H] }) }; }
    const N = P.cache[ka]; if (!P.cache.spec) P.cache.spec = bandSpec(P.mix); N.bands = P.cache.spec; if (!P.cache['s' + kb]) P.cache['s' + kb] = await salience(P.M.other || P.H, G, prog);
    if (P.M.drums && !P.cache['g' + kb]) P.cache['g' + kb] = stemHits(P.M.drums, G); const SH = P.cache['g' + kb] || null;
    // dónde está el uno: bombo al empezar, caja después, y el bajo y los acordes cambian ahí
    const nb = bt.length - 1, beatV = (v, i) => v[i * 4] || 0, roots = Array.from({ length: nb }, (_, i) => { const x = N.bass.p.slice(i * 4, i * 4 + 4).filter(Boolean); return x.length ? Math.round(med(x)) % 12 : -1; }), chr = Array.from({ length: nb }, () => new Float32Array(12)); { let j = 0; for (const f of N.ch) { while (j < nb - 1 && f.t >= bt[j + 1]) j++; if (f.t >= bt[j]) for (let i = 0; i < 12; i++) chr[j][i] += f.c[i]; } }
    const dist = (a, b) => { let s = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return 1 - s / Math.sqrt(p * q + 1e-9); };
    const sc = [0, 1, 2, 3].map(p => { let s = 0, c = 0; for (let i = p; i < nb - 3; i += 4) { c++; const sn = j => Math.max(0, beatV(E.m, i + j) - 0.6 * beatV(E.k, i + j)); s += 1.1 * beatV(E.k, i) - 0.4 * beatV(E.k, i + 3) + 0.5 * (Math.max(sn(1) + sn(3), 2 * sn(2)) - sn(0) * 2); if (i > 0) s += 1.2 * dist(chr[i], chr[i - 1]) + (roots[i] >= 0 && roots[i] !== roots[i - 1] ? 0.35 : 0); } return s / Math.max(1, c); });
    // y las entradas y los cortes: cuando la batería o el bajo callan dos pulsos o más, casi siempre vuelven (y se van) en el uno
    { const ed = [0, 0, 0, 0]; let ne = 0; const mark = act => { let i = 0; while (i < nb) { let j = i; while (j < nb && act[j] === act[i]) j++; const pr = i ? act[i] !== act[i - 1] : false; if (pr && (act[i] ? j - i >= 8 : j - i >= 2)) { ed[i % 4]++; ne++; } i = j; } };
      if (SH) mark(Array.from({ length: nb }, (_, i) => SH.slice(i * 4, i * 4 + 4).some(h => h.some(x => x[0] !== 57)))); if (P.M.bass) { const a = N.bass.a, th = pct(a, 0.9) * 0.16; mark(Array.from({ length: nb }, (_, i) => a.slice(i * 4, i * 4 + 4).filter(v => v > th).length > 1)); }
      if (ne > 2) for (let p = 0; p < 4; p++) sc[p] += 1.6 * ed[p] / ne * Math.min(1, ne / 5);
      // con la batería suelta: la caja, en el segundo y el cuarto pulso
      if (SH) { const q = [0, 0, 0, 0]; let t = 0; for (let i = 0; i < nb; i++) if (SH[i * 4] && SH[i * 4].some(x => x[0] === 38)) { q[i % 4]++; t++; } if (t > nb * 0.12) for (let p = 0; p < 4; p++) sc[p] += 1.8 * (q[(p + 1) % 4] + q[(p + 3) % 4] - q[p] - q[(p + 2) % 4]) / t; } }
    let ph = sc.indexOf(Math.max(...sc)); ph = ((ph + (opts.shift || 0)) % 4 + 4) % 4; const bars = Math.floor((nb - ph) / 4), g0 = ph * 4, barT = Array.from({ length: bars + 1 }, (_, i) => bt[Math.min(bt.length - 1, ph + i * 4)]);
    // batería: grave → bombo; cuerpo y ruido sin tanto grave → caja; agudo → charles
    const hit = (i) => { if (SH) return SH[g0 + i] || []; const q = g0 + i, k = E.k[q] || 0, m = E.m[q] || 0, n = E.n[q] || 0, h = E.h[q] || 0, o = []; const sn = Math.min(m, n * 1.25); if (k > 0.36 && (k > sn * 0.62 || k > 0.75)) o.push([36, Math.min(1, 0.45 + 0.55 * k)]); if (sn > 0.42 && k < sn * 0.95) o.push([38, Math.min(1, 0.4 + 0.6 * sn)]); if (h > 0.3) o.push([57, Math.min(0.95, 0.3 + 0.6 * h)]); return o; };
    // afinación general y notas del bajo
    const fr = N.bass.p.filter(Boolean).map(p => p - Math.round(p)), tune = Math.abs(med(fr)) > 0.15 ? med(fr) : 0, ath = pct(N.bass.a, 0.9) * 0.16, bp = N.bass.p.map((p, i) => p && N.bass.a[i] > ath ? Math.round(p - tune) : 0), ba = N.bass.a;
    const clean = v => { const c = v.slice(); for (let i = 1; i < c.length - 1; i++) { if (c[i - 1] && c[i + 1] === c[i - 1] && c[i] !== c[i - 1]) c[i] = c[i - 1]; if (c[i] && c[i - 1] && Math.abs(c[i] - c[i - 1]) === 12 && c[i + 1] !== c[i]) c[i] = c[i - 1]; } return c; }, bn = clean(bp); const fold = p => { while (p < 28) p += 12; while (p > 55) p -= 12; return p; };
    const tot = new Float32Array(12); for (const c of chr) for (let i = 0; i < 12; i++) tot[i] += c[i]; const bw = new Float32Array(12); for (const p of bn) if (p) bw[p % 12]++; const bm = Math.max(1, ...bw), tm = Math.max(1e-6, ...tot); const key = L.key(Float32Array.from(tot, (v, i) => v / tm + 0.6 * bw[i] / bm));
    const B = []; for (let b = 0; b < bars; b++) {
      const d = [], c = new Float32Array(12); for (let q = 0; q < 16; q++) for (const [p, v] of hit(b * 16 + q)) d.push({ q, p, v }); for (let i = 0; i < 4; i++) for (let k = 0; k < 12; k++) c[k] += chr[ph + b * 4 + i] ? chr[ph + b * 4 + i][k] : 0;
      const row = bn.slice(g0 + b * 16, g0 + b * 16 + 16), rb = new Float32Array(12); row.forEach((p, i) => { if (p) rb[p % 12] += i < 2 ? 2 : 1; }); const cm = Math.max(1e-6, ...c), rm = Math.max(1, ...rb), ch0 = L.chordOf(Float32Array.from(c, (v, i) => v / cm + 0.7 * rb[i] / rm), key);
      // si el bajo se queda en una nota que no es del acorde leído, manda el bajo (una guitarra con cuerdas al aire engaña)
      const bn0 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; row.forEach(p => { if (p) bn0[p % 12]++; }); const br = bn0.indexOf(Math.max(...bn0)), ch = bn0[br] >= 10 && ![0, ch0.m ? 3 : 4, 7].some(i => (ch0.r + i) % 12 === br) ? { r: br, m: c[(br + 3) % 12] > c[(br + 4) % 12] } : ch0;
      const s0 = Math.floor(barT[b] * SR), s1 = Math.floor(barT[b + 1] * SR), rms = x => { if (!x) return -99; let s = 0, n = 0; for (let i = s0; i < s1 && i < x.length; i += 4) { s += x[i] * x[i]; n++; } return 10 * Math.log10(s / Math.max(1, n) + 1e-9); };
      const bd = N.bands ? N.bands(barT[b], barT[b + 1]) : null; B.push({ bd, d, row, ch: { r: ch.r, m: ch.m }, lv: rms(P.mix), lb: rms(P.M.bass || null), ld: rms(P.M.drums || null), vz: rms(P.M.vocals || null), cv: Array.from({ length: 4 }, (_, i) => { const x = chr[ph + b * 4 + i] || new Float32Array(12), m = Math.max(1e-6, ...x), a = x.reduce((p, q) => p + q, 0) / 12; return Array.from(x, v => (v - a) / m); }).flat(), ov: ['k', 'm', 'h'].flatMap(z => E[z].slice(g0 + b * 16, g0 + b * 16 + 16)), hard: !P.M.bass });
    }
    const T = { sal: P.cache['s' + kb], bpm: sb.bpm, fixed: sb.fixed, lag: sb.lag, key, bars, barT, B, bn, ba, bf: fold, voz: N.voz, g0, stems: P.stems, dur: P.dur }; T.scenes = sections(T); prog(1); return T;
  };
  // ---- secciones (26.12.104): dónde empieza cada parte y cuáles son la misma
  const cosv = (a, b) => { let s = 0, p = 0, q = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return s / Math.sqrt(p * q + 1e-9); };
  /* parecido entre compases, de 0 a 1 y en relación con lo que se parecen entre sí los de esta canción: acordes y bajo, ritmo, y cuánto suena en cada banda */
  function simMatrix(B, n) {
    const raw = [], F = [], bdD = (x, y) => { if (!x.bd || !y.bd) return Math.abs(x.lv - y.lv); let m = 0, s = 0; const W = [0.8, 0.9, 1, 0.9, 0.7]; for (let i = 0; i < 5; i++) { const d = Math.abs(Math.max(x.bd[i], -45) - Math.max(y.bd[i], -45)) * W[i]; m = Math.max(m, d); s += d / 5; } return 0.5 * m + 0.5 * s; };
    const rowS = (x, y) => { let a = 0, c = 0; for (let i = 0; i < 16; i++) if (x.row[i] || y.row[i]) { c++; if (x.row[i] && y.row[i] && x.row[i] % 12 === y.row[i] % 12) a++; } return c > 3 ? a / c : null; };
    const H = [], R = [], E = []; for (let i = 0; i < n; i++) { H.push(new Float32Array(n)); R.push(new Float32Array(n)); E.push(new Float32Array(n)); for (let j = 0; j < i; j++) { const x = B[i], y = B[j], c = Math.max(0, cosv(x.cv, y.cv)), r = rowS(x, y), h = r == null ? c : x.hard ? 0.8 * c + 0.2 * r : 0.55 * c + 0.45 * r; H[i][j] = H[j][i] = h; R[i][j] = R[j][i] = Math.max(0, cosv(x.ov, y.ov)); E[i][j] = E[j][i] = bdD(x, y); } }
    // cada medida se estira entre lo que más se repite y lo corriente en esta canción
    const norm = (M, inv) => { const v = [], near = []; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) v.push(M[i][j]); for (let i = 0; i < n; i++) { let b = inv ? 1e9 : -1; for (let j = 0; j < n; j++) if (Math.abs(i - j) > 1) b = inv ? Math.min(b, M[i][j]) : Math.max(b, M[i][j]); near.push(b); } const lo = pct(v, inv ? 0.7 : 0.35), hi = med(near); return (i, j) => { const d = hi - lo; if (Math.abs(d) < (inv ? 1.2 : 0.06)) return inv ? (M[i][j] <= hi + 1.2 ? 1 : 0.5) : (M[i][j] >= hi - 0.05 ? 1 : Math.max(0, 1 - (hi - M[i][j]) * 5)); return Math.max(0, Math.min(1, (M[i][j] - lo) / d)); }; };
    // lo que no cambia en toda la canción (o no se sabe, como el volumen en unos acordes escritos) no cuenta
    const span = X2 => { const v = []; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) v.push(X2[i][j]); return pct(v, 0.95) - pct(v, 0.05); }, wr = span(R) < 0.04 ? 0 : 0.2, we = span(E) < 0.8 ? 0 : 0.38, h = norm(H), r = norm(R), e = norm(E, 1), M = Array.from({ length: n }, () => new Float32Array(n)); for (let i = 0; i < n; i++) { M[i][i] = 1; for (let j = 0; j < i; j++) { const vo = Math.abs(Math.max(-45, B[i].vz) - Math.max(-45, B[j].vz)) > 12 ? 0.85 : 1; M[i][j] = M[j][i] = (0.42 * h(i, j) + wr * r(i, j) + we * e(i, j)) / (0.42 + wr + we) * vo; } } M.e = E; M.h = h; return M;
  }
  function sections(T) {
    // el fundido o el silencio del final no es una parte: ahí no se lee nada fiable
    const { B } = T, SM = T.simt || .65; let bars = T.bars; { const lv = B.map(b => b.lv).sort((p, q) => p - q), top = lv[Math.floor(lv.length * 0.8)] || 0; while (bars > 8 && B[bars - 1].lv < top - 13) bars--; T.used = bars; }
    const n = bars, M = simMatrix(B, n), nov = new Float32Array(n + 1), edge = new Float32Array(n + 1);
    // novedad: los cuatro compases que empiezan aquí no son los cuatro de antes; y además algo entra o sale justo en este compás
    for (let b = 1; b < n; b++) { let s = 0, c = 0; for (let k = 0; k < 4 && b + k < n; k++) for (const l of [4]) if (b + k - l >= 0) { s += 1 - M[b + k][b + k - l]; c++; } nov[b] = c ? s / c : 0; let a = 0, ca = 0; for (let k = 1; k <= 2; k++) for (let j = 0; j < 2; j++) if (b - k >= 0 && b + j < n) { a += M.e[b + j][b - k]; ca++; } edge[b] = a / Math.max(1, ca); } if (n > 4) for (let b = 1; b < 4; b++) nov[b] *= b / 4;
    const em = med([...edge.slice(1, n)]), W = new Float32Array(n + 1); for (let b = 1; b < n; b++) W[b] = nov[b] + .4 * Math.max(0, Math.min(1, (edge[b] - em) / 4)); const mw = Math.min(0.3, med([...W.slice(1, n)])); for (let b = 1; b < n; b++) W[b] = Math.max(0, W[b] - mw);
    // la curva sube y baja alrededor de cada cambio: cuenta la cima, y empezar un bloque al lado de una cima resta
    const PR = new Float32Array(n + 1), mn = (a, z) => { let m = 9; for (let k = Math.max(1, a); k <= Math.min(n - 1, z); k++) m = Math.min(m, W[k]); return m === 9 ? 0 : m; }; for (let b = 1; b < n; b++) PR[b] = Math.max(0, W[b] - 0.5 * (mn(b - 4, b - 1) + mn(b + 1, b + 4)));   // si todo cambia todo el rato, ninguna cima vale mucho y manda la rejilla de cuatro
    const V = new Float32Array(n + 1); for (let b = 1; b < n; b++) { let m = 0, at = b; for (let k = -3; k <= 3; k++) if (b + k > 0 && b + k < n && W[b + k] > m + (k > 0 ? 0.015 : 0)) { m = W[b + k]; at = b + k; } if (m > .2) V[b] = at === b ? PR[b] : -.8 * PR[at]; }
    // bloques: de cuatro compases salvo que la música diga claramente otra cosa (remates de dos, compases de más)
    const PX = T.sym ? 2 : 1, PEN = { 1: .62 * PX, 2: .42 * PX, 3: .62 * PX, 4: 0, 5: .62 * PX, 6: .42 * PX + 0.06 }, INN = (a, L) => { let s = 0; for (let j = 1; j < L; j++) if (V[a + j] > 0) s += V[a + j]; return s * .8; }, D = new Float64Array(n + 1).fill(-1e9), K = new Int32Array(n + 1); D[0] = 0; for (let b = 1; b <= n; b++) for (const L in PEN) { const a = b - L; if (a < 0) continue; let v = D[a] + V[a] - PEN[L] - INN(a, +L); if (b === n || a === 0) v += PEN[L] * 0.6; if (v > D[b]) { D[b] = v; K[b] = a; } }
    let bl = []; for (let b = n; b > 0; b = K[b]) bl.push([K[b], b - K[b]]); bl.reverse(); { const o = []; for (const [a, l] of bl) { if (l === 5) o.push([a, 4], [a + 4, 1]); else if (l === 6) o.push([a, 4], [a + 4, 2]); else o.push([a, l]); } bl = o; }
    // misma parte: media de los compases en el mismo sitio; se van juntando los grupos que más se parecen
    const bs = (p, q) => { const m = Math.min(p[1], q[1]); let s = 0; for (let k = 0; k < m; k++) s += M[p[0] + k][q[0] + k]; return s / m - (p[1] !== q[1] ? 0.06 : 0); }, G2 = bl.map((_, i) => [i]), SB = bl.map(p => bl.map(q => bs(p, q)));
    const link = (a, b) => { let s = 0; for (const i of a) for (const j of b) s += SB[i][j]; return s / (a.length * b.length); }; for (;;) { let bi = -1, bj = -1, bv = SM; for (let i = 0; i < G2.length; i++) for (let j = 0; j < i; j++) { const v = link(G2[i], G2[j]); if (v > bv) { bv = v; bi = i; bj = j; } } if (bi < 0) break; G2[bj].push(...G2[bi]); G2.splice(bi, 1); }
    const id = new Array(bl.length); G2.forEach((g, i) => g.forEach(k => { id[k] = i; }));
    // un bloque suelto entre dos iguales que se le parecen bastante es el mismo (una lectura mala no abre una parte)
    for (let i = 1; i + 1 < bl.length; i++) if (id[i] !== id[i - 1] && id[i - 1] === id[i + 1] && bl[i][1] === 4 && Math.min(SB[i][i - 1], SB[i][i + 1]) > SM - 0.14) id[i] = id[i - 1];
    const out = []; bl.forEach((b, i) => { const l = out[out.length - 1]; if (l && l.id === id[i] && l.len === b[1] && l.blocks.length < 16) l.blocks.push(b); else out.push({ id: id[i], len: b[1], blocks: [b] }); });
    // dos bloques que se van alternando (A B A B) hacen una escena más larga que se repite
    for (let i = 0; i + 3 < out.length; i++) { const [a, b, c, d] = out.slice(i, i + 4); if (a.id === c.id && b.id === d.id && a.id !== b.id && a.len === 4 && b.len === 4 && a.blocks.length === 1 && c.blocks.length === 1 && b.blocks.length === 1 && d.blocks.length === 1) { let m = 2; while (out[i + 2 * m + 1] && out[i + 2 * m].id === a.id && out[i + 2 * m + 1].id === b.id && out[i + 2 * m].blocks.length === 1 && out[i + 2 * m + 1].blocks.length === 1) m++; const s0 = a.blocks[0][0]; out.splice(i, 2 * m, { id: 'p' + a.id + '-' + b.id, pair: [a.id, b.id], len: 8, blocks: Array.from({ length: m }, (_, k) => [s0 + k * 8, 8]) }); } }
    chordSplit(T, out); return nameSections(T, out);
  }
  function chordSplit(T, out) {
    const { B } = T;
    // dos vueltas con acordes distintos (el segundo final de una estrofa, por ejemplo) no son la misma escena: si no, la votación se queda con los de una sola
    { const root = b => { const n = new Map(); for (const p of B[b].row) if (p) n.set(p % 12, (n.get(p % 12) || 0) + 1); const x = [...n.entries()].sort((p, q) => q[1] - p[1])[0]; return x && x[1] >= 6 ? x[0] : -1; }, sure = b => { const r = root(b), c = B[b].ch; return r >= 0 && (r === c.r || r === (c.r + 7) % 12 || r === (c.r + (c.m ? 3 : 4)) % 12); }, dif = (p, q) => { for (let k = 0; k < Math.min(p[1], q[1]); k++) if (B[p[0] + k].ch.r !== B[q[0] + k].ch.r && sure(p[0] + k) && sure(q[0] + k)) return true; return false; }, res = [], seen = [];
      for (const o of out) { const seg = []; for (const b of o.blocks) { const l = seg[seg.length - 1]; if (l && !dif(l[0], b)) l.push(b); else seg.push([b]); } for (const g of seg) { let k = seen.findIndex(x => x.id0 === o.id && !dif(x.b, g[0])); if (k < 0) { seen.push({ id0: o.id, b: g[0] }); k = seen.length - 1; } const l = res[res.length - 1]; if (l && l.id === k && l.len === o.len) l.blocks.push(...g); else res.push(Object.assign({}, o, { id: k, fam: o.id, blocks: g })); } }
      // solo si la lectura es de fiar: las vueltas de una misma parte coinciden casi siempre. Con una mezcla confusa las «diferencias» son errores y salían veinte escenas
      let ag = 0, an = 0; for (const i of new Set(out.map(o => o.id))) { const bs2 = out.filter(o => o.id === i).flatMap(o => o.blocks); if (bs2.length < 2) continue; for (let k = 0; k < bs2[0][1]; k++) { const n = {}; bs2.filter(b => k < b[1]).forEach(b => { const r = B[b[0] + k].ch.r; n[r] = (n[r] || 0) + 1; }); ag += Math.max(...Object.values(n)); an += bs2.length; } } T.agree = an ? ag / an : 0; T.split = [out.length, res.length];
      if (res.length <= 24 && T.agree >= 0.82) out.splice(0, out.length, ...res); }
  }
  /* nombres: el estribillo es la parte que vuelve y suena con más fuerza; el verso, la otra que más ocupa; lo que sale una vez en medio, puente */
  function nameSections(T, out) {
    const { B } = T, fam = o => o.fam == null ? o.id : o.fam, LV = o => o.blocks.reduce((s, b) => s + B.slice(b[0], b[0] + b[1]).reduce((q, x) => q + x.lv + (x.bd ? 0.25 * Math.max(-45, x.bd[3]) + 0.25 * Math.max(-45, x.bd[2]) : 0), 0) / b[1], 0) / o.blocks.length, len = o => o.len * o.blocks.length, ids = [...new Set(out.map(fam))], I = {}; const tot = out.reduce((s, o) => s + len(o), 0);
    ids.forEach(i => { const x = out.filter(o => fam(o) === i); let runs = 0, last = -2; out.forEach((o, k) => { if (fam(o) === i) { if (k !== last + 1) runs++; last = k; } }); I[i] = { bars: x.reduce((s, o) => s + len(o), 0), runs, lev: x.reduce((s, o) => s + LV(o) * len(o), 0) / x.reduce((s, o) => s + len(o), 0), at: out.findIndex(o => fam(o) === i) }; });
    const L = ids.filter(i => I[i].bars >= 4), lv = L.map(i => I[i].lev), hi = Math.max(...lv), lo = Math.min(...lv), sc = i => (I[i].runs > 1 ? 1 : 0) + 0.25 * Math.min(4, I[i].runs) + (hi - lo > 0.8 ? 0.9 * (I[i].lev - lo) / (hi - lo) : 0.4) - (I[i].at === 0 ? 0.5 : 0) + 0.4 * Math.min(1, I[i].bars / tot * 3); let ch = null; if (L.length > 1) { ch = L.slice().sort((a, b) => sc(b) - sc(a))[0]; if (I[ch].runs < 2 && I[ch].bars < 8) ch = null; }
    const vs = L.filter(i => i !== ch).sort((a, b) => (I[b].bars + (I[b].runs > 1 ? 6 : 0) - (I[b].at > out.length / 2 ? 5 : 0)) - (I[a].bars + (I[a].runs > 1 ? 6 : 0) - (I[a].at > out.length / 2 ? 5 : 0)))[0], cnt = {}; let ls = '';
    out.forEach((o, i) => { const f = fam(o), one = I[f].runs === 1; let n; if (i === 0 && f !== vs && f !== ch) n = 'Intro'; else if (i === 0 && out.length > 3 && len(o) <= 4 && I[f].lev < hi - 1.5 && out[1] && fam(out[1]) !== f) n = 'Intro'; else if (i === out.length - 1 && out.length > 2 && one && f !== vs && f !== ch) n = 'Final'; else if (f === ch) n = 'Estribillo'; else if (f === vs) n = 'Verso'; else if (o.len < 4 && len(o) < 4) n = 'Remate'; else n = I[f].runs > 1 && L.length > 3 && I[f].bars > 7 ? 'Verso' : 'Puente'; cnt[n] = (cnt[n] || 0) + 1; o.name = n + (cnt[n] > 1 ? ' ' + cnt[n] : ''); o.sec = n === 'Remate' ? (ls || 'Verso') : n; ls = o.sec; });
    return out;
  }
  SG.sections = sections;
  // notas de una escena: lo que más se repite entre sus vueltas (quita errores de detección)
  const vote = (a, f) => { const m = new Map(); for (const x of a) { const k = f ? f(x) : x; m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((p, q) => q[1] - p[1])[0]; };
  SG.drums = (T, sc) => { const o = [], n = sc.blocks.length; for (let k = 0; k < sc.len; k++) { const c = new Map(); for (const b of sc.blocks) for (const h of T.B[b[0] + k].d) { const i = h.p * 16 + h.q, e = c.get(i) || { n: 0, v: 0, h }; e.n++; e.v += h.v; c.set(i, e); } for (const e of c.values()) if (e.n > n * 0.5 - (n < 3 ? 0.01 : 0)) o.push({ t: k * 4 + e.h.q / 4, d: 0.25, p: e.h.p, v: Math.round(e.v / e.n * 100) / 100 }); } return o.sort((a, b) => a.t - b.t); };
  SG.bass = (T, sc) => {
    const row = [], st = []; for (let k = 0; k < sc.len; k++) for (let q = 0; q < 16; q++) { const v = vote(sc.blocks.map(b => { const p = T.bn[T.g0 + (b[0] + k) * 16 + q]; return p ? T.bf(p) : 0; })); row.push(v[0]); const at2 = sc.blocks.map(b => { const i = T.g0 + (b[0] + k) * 16 + q, a = T.ba; return a[i] > (a[i - 1] || 0) * 1.35 ? 1 : 0; }); st.push(at2.reduce((x, y) => x + y, 0) > sc.blocks.length * 0.5); }
    const o = []; let c = null; row.forEach((p, i) => { if (p && c && c.p === p && !st[i]) c.d += 0.25; else if (p) { c = { t: i / 4, d: 0.25, p, v: i % 4 ? 0.82 : 0.94 }; o.push(c); } else c = null; });
    // una celda suelta entre dos notas es casi siempre el paso de una a otra
    return o.filter((n, i) => !(n.d <= 0.25 && i && i < o.length - 1 && o[i - 1].t + o[i - 1].d >= n.t && o[i + 1].t <= n.t + 0.26 && Math.abs(o[i - 1].p - n.p) <= 2 && o[i + 1].d > 0.25) || (o[i - 1].d += n.d, false)).map(n => Object.assign(n, { d: n.d * 0.96 }));
  };
  // lo que suena en la escena: por cada semicorchea, la mediana entre sus vueltas (la voz, que cambia, se va; lo que se repite, se queda)
  const medSal = (T, sc) => { if (sc._sal) return sc._sal; const o = []; for (let i = 0; i < sc.len * 16; i++) { const v = new Float32Array(SN); for (let q = 0; q < SN; q++) { const a = sc.blocks.map(b => (T.sal[T.g0 + b[0] * 16 + i] || [])[q] || 0).sort((x, y) => x - y); v[q] = a[(a.length - 1) >> 1]; } o.push(v); } Object.defineProperty(sc, '_sal', { value: o, enumerable: false }); return o; };
  // o: {n: notas a la vez, lo, hi, one: una sola línea}
  SG.notes = (T, sc, o) => {   // con la red, sus notas y, además, los acordes largos y suaves que ella no oye empezar
    const old = SG.notes0(T, sc, o); if (!T.bp || !T.bp.arm || !T.bp.arm.length) return old; const a = SG.bpScene(T, sc, T.bp.arm, Object.assign({}, o, { n: o.one ? 1 : Math.max(4, o.n) })); if (!a.length) return old; if (o.one) return a; const b = old.filter(n => n.d >= 1.4 && !a.some(q => q.p % 12 === n.p % 12 && q.t < n.t + n.d * 0.6 && q.t + q.d > n.t + 0.1)); return a.concat(b).sort((x, y) => x.t - y.t || x.p - y.p);
  };
  SG.notes0 = (T, sc, o) => {
    if (!T.sal) return []; const V = medSal(T, sc), st = DH.SCALES[T.key.scale].st, inS = p => st.includes(((p - T.key.root) % 12 + 12) % 12), KC = T.known ? SG.chords(T, sc) : null, wt = (p, i, a, b) => { if (!KC) return inS(p) ? 1 : b; const c = KC[i >> 4], d = ((p - c.r) % 12 + 12) % 12; return d === 0 || d === 7 || d === (c.m ? 3 : 4) ? 1 : inS(p) ? a : b * a; }, lo = Math.max(0, o.lo - S0), hi = Math.min(SN - 1, o.hi - S0), all = []; for (const v of V) for (let q = lo; q <= hi; q++) all.push(v[q]); const top = pct(all, 0.985) || 1, th = top * (o.one ? 0.3 : 0.38), on = V.map(() => []);
    V.forEach((v, i) => { const c = []; for (let q = lo; q <= hi; q++) if (v[q] > th * wt(S0 + q, i, 1.25, 1.5) && v[q] >= (v[q - 1] || 0) && v[q] >= (v[q + 1] || 0)) c.push([q, v[q]]); c.sort((a, b) => b[1] - a[1]); const k = []; for (const x of c) { if (k.length >= o.n) break; if (o.n > 1 && k.some(y => x[0] - y[0] === 12 || x[0] - y[0] === 19) && x[1] < 0.8 * Math.max(...k.map(y => y[1]))) continue; k.push(x); } on[i] = k; });
    if (o.one) {   // el camino más continuo entre las notas que más suenan
      const n = V.length, NP = hi - lo + 1, C = [], K = []; for (let i = 0; i < n; i++) { const c = new Float32Array(NP), b = new Int16Array(NP); let mj = 0; if (i) for (let q = 1; q < NP; q++) if (C[i - 1][q] > C[i - 1][mj]) mj = q; for (let q = 0; q < NP; q++) { const e = V[i][lo + q] / top * (KC ? 1 / wt(S0 + lo + q, i, 1.1, 1.25) : inS(S0 + lo + q) ? 1 : 0.8) * (1 + q / NP * 0.35); if (!i) c[q] = e; else { const stay = C[i - 1][q], jump = C[i - 1][mj] - (i % 2 ? 0.3 : 0.16); if (stay >= jump) { c[q] = stay + e; b[q] = q; } else { c[q] = jump + e; b[q] = mj; } } } C.push(c); K.push(b); }
      let q = 0; for (let j = 1; j < NP; j++) if (C[n - 1][j] > C[n - 1][q]) q = j; for (let i = n - 1; i >= 0; i--) { const v = V[i][lo + q]; on[i] = v > th ? [[lo + q, v]] : []; q = K[i][q]; }
    }
    const act = new Map(), out = []; for (let i = 0; i <= V.length; i++) { const now = new Map(i < V.length ? on[i] : []); for (const [q, a] of act) { const v = now.get(q), hit = v && i % 2 === 0 && v > a.last * 1.35; if (!v || hit) { if (a.d >= 0.5 || (o.one && a.d >= 0.25 && a.pk > th * 1.5)) out.push({ t: a.t, d: a.d * 0.97, p: S0 + q, v: a.pk }); act.delete(q); } else { a.d += 0.25; a.last = Math.max(v, a.last * 0.92); a.pk = Math.max(a.pk, v); } } for (const [q, v] of now) if (!act.has(q)) act.set(q, { t: i / 4, d: 0.25, last: v, pk: v }); }
    const mx = Math.max(1e-6, ...out.map(n => n.v)); return out.map(n => ({ t: n.t, d: n.d, p: n.p, v: Math.round(100 * Math.min(0.95, 0.5 + 0.45 * n.v / mx)) / 100 })).sort((a, b) => a.t - b.t || a.p - b.p);
  };
  /* ---- notas con Basic Pitch (Spotify, Apache 2.0): una red pequeña que oye varias notas a la vez. Va en el aparato, en un Worker (vendor/notas). Si no carga o tarda demasiado, siguen las medidas de siempre ---- */
  let BW = null, bwN = 0; const bwJobs = new Map(); function bpWorker() { if (BW) return BW; const base = DH.imp.base() + 'notas/', same = base.startsWith(location.origin); BW = new Worker(same ? base + 'notas-worker.js' : URL.createObjectURL(new Blob(['importScripts(' + JSON.stringify(base + 'notas-worker.js') + ')'], { type: 'text/javascript' }))); BW.model = base + 'model.json'; BW.onmessage = e => { const m = e.data, j = bwJobs.get(m.id); if (!j) return; j.at = performance.now(); if (m.type === 'progress') return j.prog(m.p); bwJobs.delete(m.id); m.type === 'done' ? j.ok(m) : j.no(new Error(m.message)); }; BW.onerror = e => { for (const j of bwJobs.values()) j.no(new Error(e.message || 'no carga')); bwJobs.clear(); BW = null; }; return BW; }
  SG.bpNotes = (x, o, prog) => new Promise((ok, no) => { const w = bpWorker(), id = ++bwN, j = { ok, no, prog: prog || (() => {}), at: performance.now() }; bwJobs.set(id, j); const tm = setInterval(() => { if (!bwJobs.has(id)) return clearInterval(tm); if (performance.now() - j.at > 60000) { clearInterval(tm); bwJobs.delete(id); try { BW.terminate(); } catch (e) {} BW = null; no(new Error('sin respuesta')); } }, 2000); const y = x.slice(); w.postMessage(Object.assign({ id, audio: y, model: w.model, backends: SG.bpBack || ['wasm', 'webgl', 'cpu'] }, o), [y.buffer]); });
  // P: lo que da SG.prepare. Deja P.bp = {arm}: las notas de lo que no es batería, bajo ni voz (o de la mezcla). El bajo sigue saliendo de SG.bass, que en las pruebas acierta más
  SG.hear = async function (P, prog) {
    if (P.bp) return P.bp; const L = [['arm', P.M.other || P.H, {}]], o = {}; let k = 0, back = ''; const t0 = performance.now(); for (const [n, x, q] of L) { const r = await SG.bpNotes(x, q, p => prog && prog((k + p) / L.length)); o[n] = r.notes; back = r.backend; k++; } o.back = back; o.ms = Math.round(performance.now() - t0); return P.bp = o;
  };
  // de segundos a semicorcheas dentro de la escena, votando entre sus vueltas
  function bpGrid(T, sc, N) { const S2 = N._s || (N._s = N.slice().sort((a, b) => a[0] - b[0])), map = new Map(), nb = sc.blocks.length; for (const b of sc.blocks) { const t0 = T.barT[b[0]], t1 = T.barT[Math.min(T.barT.length - 1, b[0] + sc.len)], pos = t => { let k = b[0]; while (k + 1 < T.barT.length - 1 && T.barT[k + 1] <= t) k++; return (k - b[0] + (t - T.barT[k]) / Math.max(0.05, T.barT[k + 1] - T.barT[k])) * 16; }, seen = new Set(); for (const [t, d, p, a] of S2) { if (t < t0 - 0.05) continue; if (t >= t1 - 0.03) break; const q = Math.max(0, Math.round(pos(t))), e = pos(Math.min(t1, t + d)); if (q >= sc.len * 16) continue; const k = q * 128 + p; if (seen.has(k)) continue; seen.add(k); const x = map.get(k) || { q, p, n: 0, a: 0, d: [] }; x.n++; x.a += a; x.d.push(Math.max(1, e - q)); map.set(k, x); } }
    const L = [...map.values()]; for (const x of L) for (const y of L) if (x !== y && x.p === y.p && Math.abs(x.q - y.q) === 1 && y.n > 0 && (x.n > y.n || (x.n === y.n && x.q % 2 < y.q % 2))) { x.n += y.n; x.a += y.a; x.d.push(...y.d); y.n = 0; } return L.filter(x => x.n >= Math.max(1, nb * 0.5 - 0.01)).map(x => ({ q: x.q, p: x.p, a: x.a / x.n, d: med(x.d), n: x.n / nb })); }
  SG.bpScene = (T, sc, N, o) => {
    let L = bpGrid(T, sc, N).filter(x => x.p >= o.lo && x.p <= o.hi); if (!L.length) return []; const top = pct(L.map(x => x.a), 0.9), st = DH.SCALES[T.key.scale].st, inS = p => st.includes(((p - T.key.root) % 12 + 12) % 12); L = L.filter(x => x.a > top * (inS(x.p) ? o.th || 0.45 : (o.th || 0.45) + 0.17)); const by = new Map(); L.forEach(x => { if (!by.has(x.q)) by.set(x.q, []); by.get(x.q).push(x); }); const out = []; for (const [q, c] of [...by.entries()].sort((a, b) => a[0] - b[0])) { c.sort((a, b) => (o.one ? b.a + (b.p - a.p) * 0.012 - a.a : b.a - a.a)); const k = []; for (const x of c) { if (k.length >= o.n) break; if (k.some(y => Math.abs(x.p - y.p) === 12 || Math.abs(x.p - y.p) === 19) && x.a < 0.75 * k[0].a) continue; k.push(x); } out.push(...k); }
    if (o.one) for (let i = 0; i < out.length; i++) { const z = out[i + 1]; if (z && out[i].q + out[i].d > z.q) out[i].d = z.q - out[i].q; } const E = sc.len * 16, mx = Math.max(...out.map(x => x.a)); return out.filter(x => x.d > 0.4).map(x => ({ t: x.q / 4, d: Math.min(E - x.q, Math.max(0.8, x.d)) / 4 * 0.97, p: x.p, v: Math.round(100 * Math.min(0.96, 0.5 + 0.46 * x.a / mx)) / 100 })).sort((a, b) => a.t - b.t || a.p - b.p);
  };
  // vuelta de la escena con menos voz (menos energía en medios): la mejor para sacar un loop
  SG.cleanBlock = (T, sc) => sc.blocks.slice().sort((a, b) => { const e = x => { let s = 0; for (let k = 0; k < x[1]; k++) { const d = T.B[x[0] + k].bd; s += d ? d[2] + d[3] : 0; } return s / x[1]; }, i = Math.abs(e(a) - e(b)) < 0.4 ? sc.blocks.indexOf(a) - sc.blocks.indexOf(b) : e(a) - e(b); return i; })[0];
  SG.voice = (T, sc) => { if (!T.voz) return []; const b = sc.blocks[0], a0 = T.g0 + b[0] * 16, th = pct(T.voz.a, 0.9) * 0.2, o = []; let c = null; for (let i = 0; i < sc.len * 16; i++) { const p = T.voz.p[a0 + i] && T.voz.a[a0 + i] > th ? Math.round(T.voz.p[a0 + i]) : 0; if (p && c && Math.abs(c.p - p) < 1) c.d += 0.25; else if (p) { c = { t: i / 4, d: 0.25, p, v: 0.8 }; o.push(c); } else c = null; } const st = DH.SCALES[T.key.scale].st.map(x => (x + T.key.root) % 12); return o.filter(n => n.d > 0.25).map(n => { let p = n.p; if (!st.includes(p % 12)) p += st.includes((p + 1) % 12) ? 1 : -1; while (p < 60) p += 12; while (p > 84) p -= 12; return Object.assign(n, { p }); }); };
  SG.chords = (T, sc) => Array.from({ length: sc.len }, (_, k) => { const v = vote(sc.blocks.map(b => T.B[b[0] + k].ch), c => c.r + (c.m ? 'm' : ''))[0]; return { r: parseInt(v), m: /m/.test(v) }; });

  // acordes de una escena ya hecha: los guardados o, si no hay, los que salen de sus notas
  SG.chordsOfScene = (sc, bars, clips, key) => { if (sc.ch && sc.ch.length) return Array.from({ length: bars }, (_, b) => sc.ch[b % sc.ch.length]); const K = { root: key.root, scale: key.scale }, st = DH.SCALES[key.scale].st.map(i => (i + key.root) % 12); let last = { r: key.root, m: st.includes((key.root + 3) % 12) };
    return Array.from({ length: bars }, (_, b) => { const c = new Float32Array(12); let bass = null; for (const { kind, clip } of clips) { if (!clip || !clip.notes || kind === 'drums') continue; const Lb = clip.steps ? clip.steps / 4 : (clip.bars || 4) * 4; for (let k = Math.floor(b * 4 / Lb); k * Lb < b * 4 + 4; k++) for (const n of clip.notes) { const t = n.t + k * Lb, d = Math.min(t + n.d, b * 4 + 4) - Math.max(t, b * 4); if (d <= 0) continue; c[n.p % 12] += d * (kind === 'bass' ? 1.5 : 1); if (kind === 'bass' && t < b * 4 + 1 && (bass == null || n.p < bass)) bass = n.p; } } if (!c.some(v => v > 0)) return last; if (bass != null) c[bass % 12] += 2.5; const x = L.chordOf(c, K); let r = x.r, m = x.m; if (bass != null && c.filter(v => v > 0.4).length < 3) { r = bass % 12; m = st.includes((r + 3) % 12) || !st.includes((r + 4) % 12); } return last = { r, m }; }); };

  // encaja un audio en la rejilla de la canción sin cambiar el tono: barT = segundo en que empieza cada compás; D = segundos que dura el compás en la canción
  // (trozos de 40 ms solapados; cada uno se busca donde mejor continúa el anterior). Es una función suelta para poder pasarla a un Worker.
  SG.warp = function (x, sr, barT, D) {
    const nb = barT.length - 1, W = Math.round(sr * 0.04) & ~1, H = W >> 1, S = Math.round(sr * 0.009), N = Math.ceil(nb * D * sr), y = new Float32Array(N + W), w = new Float32Array(W); for (let i = 0; i < W; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / W);
    const at = o => { const b = Math.max(0, Math.min(nb - 1, Math.floor(o / sr / D))), f = o / sr / D - b; return (barT[b] + (barT[b + 1] - barT[b]) * f) * sr; }, L = x.length; let prev = null;
    for (let o = -H; o < N; o += H) {
      const c = Math.round(at(Math.max(0, o + H)) - H); let best = c;
      if (prev != null) { const nx = prev + H; if (Math.abs(nx - c) <= 2) best = nx; else { let bs = -1e9; const lo = c - S, hi = c + S, q = (p, st) => { let s = 0, e = 1e-6; for (let i = 0; i < H; i += st) { const a = x[nx + i], b = x[p + i]; if (a === undefined || b === undefined) continue; s += a * b; e += b * b; } return s / Math.sqrt(e); };
        const ok = nx >= 0 && nx < L; if (ok) { let k = c; for (let p = lo; p <= hi; p += 6) { const v = q(p, 7) - Math.abs(p - c) * 1e-7; if (v > bs) { bs = v; k = p; } } bs = -1e9; for (let p = k - 5; p <= k + 5; p++) { const v = q(p, 3); if (v > bs) { bs = v; best = p; } } } } }
      for (let i = 0; i < W; i++) { const j = o + i, k = best + i; if (j >= 0 && j < N && k >= 0 && k < L) y[j] += x[k] * w[i]; } prev = best;
    }
    return y.subarray(0, N);
  };
})(typeof window !== 'undefined' ? window : globalThis);
