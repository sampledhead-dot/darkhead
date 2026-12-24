/* DarkHead — audio y acordes/tablatura a la vez. El audio pone el tempo, las partes, la batería, el ritmo y la fuerza;
 * lo pegado pone los acordes, el tono y las notas exactas. SG.fuse(T, P): busca en qué compases del audio va cada parte del texto
 * (Viterbi: cada compás es una posición de una parte o «sin texto») y devuelve el análisis corregido. */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, SG = DH.song = DH.song || {}, mod = x => ((x % 12) + 12) % 12;
  const corr = (a, b) => { let ma = 0, mb = 0; for (let i = 0; i < 12; i++) { ma += a[i] / 12; mb += b[i] / 12; } let s = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { const x = a[i] - ma, y = b[i] - mb; s += x * y; p += x * x; q += y * y; } return s / Math.sqrt(p * q + 1e-9); };
  const TPL = (r, m) => { const t = new Float32Array(12); t[r] = 1; t[mod(r + 7)] = 0.8; t[mod(r + (m ? 3 : 4))] = 0.75; return t; };
  const inCh = (p, c) => { const d = mod(p - c.r); return d === 0 || d === 7 || d === (c.m ? 3 : 4); };
  function look(T) {   // lo que se oye en cada compás, listo para comparar
    const all = []; for (let r = 0; r < 12; r++) all.push({ r, m: false }, { r, m: true });
    return T.B.map(b => { const h = i => { const c = new Float32Array(12); for (let k = i; k < i + 2; k++) for (let j = 0; j < 12; j++) c[j] += b.cv[k * 12 + j] || 0; return c; }, c0 = h(0), c1 = h(2), c = c0.map((v, i) => v + c1[i]), bh = [new Float32Array(12), new Float32Array(12)]; b.row.forEach((p, i) => { if (p) bh[i >> 3][mod(p)] += i % 8 < 2 ? 2 : 1; });
      const one = (cc, hh, x) => { const n = hh.reduce((a, v) => a + v, 0); let e = corr(cc, TPL(x.r, x.m)); if (n > 2) { let top = 0; for (let i = 1; i < 12; i++) if (hh[i] > hh[top]) top = i; e += 0.35 * (top === (x.b == null ? x.r : x.b) || top === x.r ? 1 : inCh(top, x) ? 0.3 : -0.45) * Math.min(1, hh[top] / n * 1.4); } return e; };
      const bb = bh[0].map((v, i) => v + bh[1][i]), full = x => one(c, bb, x), M = Math.max(0.12, ...all.map(full)); return { full, half: (x, i) => one(i ? c1 : c0, bh[i], x), M, row: b.row, c }; });
  }
  const shiftCh = (c, k) => ({ r: mod(c.r + k), m: c.m, b: c.b == null ? mod(c.r + k) : mod(c.b + k) });
  // cada parte escrita, en compases, con las duraciones posibles de cada acorde (½, 1 o 2 compases)
  function patterns(P) {
    const V = []; P.parts.forEach((p, i) => { const rb = Math.max(p.riff.bass ? p.riff.bass.bars : 0, p.riff.gtr ? p.riff.gtr.bars : 0), n = p.ch.length; if (!n && !rb) return; const add = (per, cost) => { const L = n ? Math.max(1, Math.ceil(n * per)) : 0, N = Math.max(L, rb), bars = []; for (let b = 0; b < N; b++) bars.push(!n ? null : per === 0.5 ? [p.ch[(b % L) * 2], p.ch[Math.min(n - 1, (b % L) * 2 + 1)]] : [p.ch[Math.floor((b % L) / per)]]); V.push({ i, per, cost, bars, p }); };
      if (!n || rb === n) return add(1, 0); add(1, 0); add(2, 0.12); if (n > 1) add(0.5, 0.12); if (n <= 4) add(4, 0.3); }); return V;
  }
  const riffBar = (R, b, k) => { const a = (b % R.bars) * 4; return R.notes.filter(x => x.t >= a - 1e-6 && x.t < a + 4 - 1e-6).map(x => ({ t: x.t - a, d: x.d, p: x.p + k, v: x.v, g: x.g })); };
  function hitRow(row, N) { let s = 0, n = 0; for (const x of N) for (let q = Math.round(x.t * 4); q < Math.min(16, Math.round((x.t + Math.max(0.25, x.d)) * 4)); q++) if (row[q]) { n++; if (mod(row[q]) === mod(x.p)) s++; } return n >= 3 ? s / n : null; }
  function align(T, X, V, k) {
    const nb = T.used || T.bars, st = []; V.forEach((v, j) => v.bars.forEach((c, b) => st.push({ v: j, b, end: b === v.bars.length - 1, c: c && c.map(x => shiftCh(x, k)), rb: v.p.riff.bass && riffBar(v.p.riff.bass, b, k), rg: v.p.riff.gtr && riffBar(v.p.riff.gtr, b, k) }))); const first = V.map((_, j) => st.findIndex(s => s.v === j)), S = st.length, U = S;
    const em = (b, s) => { const x = X[b]; let e = null; if (s.c) e = s.c.length > 1 ? (x.half(s.c[0], 0) + x.half(s.c[1], 1)) / 2 : x.full(s.c[0]); if (s.rb) { const h = hitRow(x.row, s.rb); if (h != null) e = e == null ? x.M * Math.min(1, h * 1.25) : e + 0.5 * (h - 0.35); } if (s.rg && e == null) { const c = new Float32Array(12); s.rg.forEach(n => { c[mod(n.p)] += n.d; }); e = s.rg.length ? corr(x.c, c) : 0; } return e == null ? 0 : e; };
    let D = new Float64Array(S + 1).fill(-1e9); const bk = []; for (let s = 0; s < S; s++) { const v = V[st[s].v]; D[s] = em(0, st[s]) - v.cost - (st[s].b ? 0.9 : 0.05 * v.i); } D[U] = 0.6 * X[0].M - 0.1;
    for (let b = 1; b < nb; b++) {
      const N = new Float64Array(S + 1).fill(-1e9), K = new Int32Array(S + 1); let mid = 0, ends = []; for (let s = 0; s < S; s++) { if (D[s] > D[mid]) mid = s; if (st[s].end) ends.push(s); }
      for (let s = 0; s < S; s++) { const x = st[s]; let q = -1e9, f = 0; const go = (a, c) => { const z = D[a] - c; if (z > q) { q = z; f = a; } }; if (x.b) { go(s - 1, 0); go(U, 0.9); go(mid, 1.5); } else { const vi = V[x.v].i; for (const a of ends) { const y = V[st[a].v]; go(a, a === s || st[a].v === x.v ? 0.06 : vi === y.i + 1 ? 0.1 + V[x.v].cost : 0.3 + V[x.v].cost); } go(U, 0.3 + V[x.v].cost); go(mid, 1.1 + V[x.v].cost); } N[s] = q + em(b, x); K[s] = f; }
      let q = D[U], f = U; for (const a of ends) if (D[a] - 0.35 > q) { q = D[a] - 0.35; f = a; } if (D[mid] - 0.9 > q) { q = D[mid] - 0.9; f = mid; } N[U] = q + 0.6 * X[b].M; K[U] = f; D = N; bk.push(K);
    }
    let s = 0; for (let j = 1; j <= S; j++) if (D[j] > D[s]) s = j; const tot = D[s], path = [s]; for (let b = nb - 2; b >= 0; b--) { s = bk[b][s]; path.push(s); } path.reverse(); let un = 0; for (let b = 0; b < nb; b++) un += 0.6 * X[b].M; return { gain: tot - un, at: path.map(j => j === U ? null : { i: V[st[j].v].i, v: st[j].v, b: st[j].b, c: st[j].c && st[j].c[0], rb: st[j].rb, rg: st[j].rg }) };
  }
  /* T: análisis del audio · P: DH.tab.parse(texto) → {T: análisis corregido, ok, bars, of, fixed, shift, bass, gtr, warn} */
  SG.fuse = function (T, P) {
    const V = patterns(P), nb = T.used || T.bars, out = { T, ok: false, bars: 0, of: nb, fixed: 0, shift: 0, bass: false, gtr: false, warn: [] }; if (!V.length || nb < 2) return out;
    const X = look(T), R = []; for (let k = 0; k < 12; k++) R.push(align(T, X, V, k > 6 ? k - 12 : k)); let bk = 0; R.forEach((r, k) => { if (r.gain > R[bk].gain) bk = k; }); if (bk && !(R[bk].gain > R[0].gain * 1.2 + 0.035 * nb)) bk = 0; const A = R[bk], at = A.at; out.shift = bk > 6 ? bk - 12 : bk; out.bars = at.filter(Boolean).length; out.gain = A.gain / nb;
    if (out.bars < nb * (out.shift ? 0.6 : 0.35) || A.gain < 0.02 * nb) return out;
    // el tono de lo pegado tiene que compartir casi todas las notas con lo que se oye (más aún si hay que transportarlo)
    if (P.key) { const set = (r, s) => new Set(DH.SCALES[s].st.map(i => mod(i + r))), a = set(P.key.root + out.shift, P.key.scale), b = set(T.key.root, T.key.scale); let c = 0; a.forEach(x => { if (b.has(x)) c++; }); if (c < Math.min(a.size, b.size) - (out.shift ? 1 : 2) && out.bars < nb * 0.95) return out; } out.ok = true;
    const B = T.B.map((b, i) => { const a = at[i]; if (!a) return b; let c = a.c; if (!c && a.rg && a.rg.length > 2) { const h = new Float32Array(12); a.rg.forEach(n => { h[mod(n.p)] += n.d; }); c = null; } if (!c) return b; if (c.r !== b.ch.r || !!c.m !== !!b.ch.m) out.fixed++; return Object.assign({}, b, { ch: { r: c.r, m: !!c.m }, read: b.ch }); });
    const key = P.key ? { root: mod(P.key.root + out.shift), scale: P.key.scale } : T.key, N = Object.assign({}, T, { B, key, known: !!P.key, at });
    // una nota de bajo que no es ni de la escala ni del acorde y está a un semitono de una que sí: es un error de lectura
    if (P.key) { const st = DH.SCALES[key.scale].st; N.bn = T.bn.map((p, i) => { if (!p) return p; const b = Math.floor((i - T.g0) / 16), a = at[b], c = a && a.c; if (!c || inCh(p, c) || st.includes(mod(p - key.root))) return p; for (const d of [-1, 1]) if (inCh(p + d, c)) return p + d; return p; }); }
    N.scenes = SG.sections(N); const cnt = {}, uniq = new Set(V.filter(v => v.per === 1).map(v => v.i + ':' + v.bars.map(c => c ? c[0].r + (c[0].m ? 'm' : '') : '-').join())), sig = new Set([...uniq].map(s => s.replace(/^\d+:/, ''))), named = sig.size === uniq.size || P.parts.some(p => p.riff.bass);
    // si el texto cubre casi todo y sus partes se distinguen, las escenas siguen al texto (y se cortan donde el audio cambia de fuerza)
    if (named && out.bars >= nb * 0.8) {
      const sc = new Array(nb).fill(null); N.scenes.forEach((x, i) => x.blocks.forEach(b => { for (let k = 0; k < b[1]; k++) if (b[0] + k < nb) sc[b[0] + k] = [i, x]; })); const runs = []; for (let b = 0; b < nb;) { const a = at[b]; let n = 1; while (b + n < nb && n < 8 && (a ? at[b + n] && at[b + n].v === a.v && at[b + n].b === a.b + n : !at[b + n] && n < 4)) n++; runs.push({ b, n, k: (a ? a.v + ':' + a.b : 'x' + (sc[b] ? sc[b][0] : 0)) + '/' + n, s: sc[b] ? sc[b][0] : -1, a }); b += n; }
      const mk = cut => { const o = []; for (const r of runs) { const l = o[o.length - 1]; if (l && l.k === r.k && (!cut || l.s === r.s) && l.blocks.length < 16) l.blocks.push([r.b, r.n]); else { const w = sc[r.b] && sc[r.b][1]; o.push({ k: r.k, s: r.s, id: o.length, len: r.n, blocks: [[r.b, r.n]], name: w ? w.name : 'Parte', sec: w ? w.sec : 'Verso' }); } } return o; }; let o = mk(true); if (o.length > 24) o = mk(false); if (o.length <= 32) N.scenes = o;
    }
    N.scenes.forEach(x => {
      x.tx = Array.from({ length: x.len }, (_, k) => { const m = new Map(); x.blocks.forEach(b => { const a = at[b[0] + k], q = a ? a.v + ':' + a.b : '-', z = m.get(q); if (z) z.n++; else m.set(q, { n: 1, a }); }); return [...m.values()].sort((p, q) => q.n - p.n)[0].a; });
      const h = {}; x.tx.forEach(a => { if (a) h[a.i] = (h[a.i] || 0) + 1; }); const top = Object.keys(h).sort((p, q) => h[q] - h[p])[0]; if (named && P.parts.length > 1 && top != null && h[top] >= x.len * 0.6) { x.part = +top; x.sec = P.parts[top].sec; x.name = P.parts[top].name; }
    }); N.scenes.forEach(x => { cnt[x.name] = (cnt[x.name] || 0) + 1; if (cnt[x.name] > 1 && x.part != null) x.name = x.name.replace(/ \d+$/, '') + ' ' + cnt[x.name]; }); { const u = new Set(); N.scenes.forEach(x => { let n = x.name, k = 2; while (u.has(n)) n = x.name.replace(/ \d+$/, '') + ' ' + k++; x.name = n; u.add(n); }); }
    // ¿la tablatura de bajo cuadra con el bajo que se oye?
    for (const [k, key2] of [['bass', 'rb'], ['gtr', 'rg']]) { if (!P.parts.some(p => p.riff[k])) continue; let s = 0, n = 0, c = 0; at.forEach((a, b) => { const r = a && a[key2]; if (!r || !r.length) return; c++; if (k === 'bass') { const h = hitRow(T.B[b].row, r); if (h != null) { s += h; n++; } } }); if (!c) { out.warn.push('La tablatura de ' + (k === 'bass' ? 'bajo' : 'guitarra') + ' no encuentra su sitio en el audio'); continue; } out[k] = true; out[k + 'Bars'] = c; if (k === 'bass' && n > 3) { out.bassFit = s / n; if (s / n < 0.3) out.bad = true, out.warn.push('La tablatura de bajo y lo que se oye se parecen poco: compruébala, o elige «La línea de bajo» del audio'); } }
    out.T = N; return out;
  };
  /* notas de la tablatura para una escena: la altura es la escrita; la fuerza, la del audio; y el ritmo también, si el escrito es aproximado */
  SG.tabNotes = function (T, sc, k) {
    if (!sc.tx) return null; const N = []; let cov = 0; sc.tx.forEach((a, b) => { const r = a && a[k === 'bass' ? 'rb' : 'rg']; if (!r) return; cov++; r.forEach(x => N.push({ t: b * 4 + x.t, d: x.d, p: x.p, v: x.v, g: x.g })); }); if (cov < sc.len * 0.5) return null; if (!N.length) return [];
    const H = k === 'bass' ? SG.bass(T, sc) : []; if (H.length) {
      const near = (L, t) => L.some(x => Math.abs(x.t - t) < 0.13), f1 = 2 * N.filter(x => near(H, x.t)).length / (N.length + H.length);
      if (f1 < 0.8 && !N.every(x => x.g) && Math.abs(N.length - H.length) <= Math.max(3, N.length * 0.5)) {   // emparejar en orden: notas de la tablatura con los ataques que se oyen
        const n = N.length, m = H.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(1e9)), K = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); D[0].forEach((_, j) => { D[0][j] = j * 0.4; }); for (let i = 1; i <= n; i++) { D[i][0] = i * 0.6; for (let j = 1; j <= m; j++) { const dt = Math.abs(N[i - 1].t - H[j - 1].t), a = dt > 1 ? 1e9 : D[i - 1][j - 1] + dt * 0.4 + (mod(N[i - 1].p) === mod(H[j - 1].p) ? 0 : 0.5), b = D[i - 1][j] + 0.6, c = D[i][j - 1] + 0.4; D[i][j] = Math.min(a, b, c); K[i][j] = D[i][j] === a ? 1 : D[i][j] === b ? 2 : 3; } }
        let i = n, j = m, ok = 0; const pr = []; while (i && j) { if (K[i][j] === 1) { pr.push([i - 1, j - 1]); if (mod(N[i - 1].p) === mod(H[j - 1].p)) ok++; i--; j--; } else if (K[i][j] === 2) i--; else j--; } if (T.B[0] && !T.B[0].hard) {   // con el bajo suelto, su lectura es buena: manda su ritmo y la tablatura corrige las notas
          const pc = new Map(), L = H.map(x => Object.assign({}, x)), of = new Set(); N.forEach(x => { const b = x.t >> 2; if (!pc.has(b)) pc.set(b, new Set()); pc.get(b).add(mod(x.p)); }); pr.forEach(([a, b]) => { L[b].p = N[a].p; of.add(b); }); N.splice(0, N.length, ...L.filter((x, b) => of.has(b) || (pc.get(x.t >> 2) || new Set()).has(mod(x.p))));
        } else if (ok >= n * 0.6) pr.forEach(([a, b]) => { N[a].t = H[b].t; N[a].d = H[b].d; });
      }
      const A = i => T.ba[i] || 0, ref = [...sc.blocks.flatMap(b => Array.from({ length: sc.len * 16 }, (_, q) => A(T.g0 + b[0] * 16 + q)))].sort((a, b) => a - b), top = ref[Math.floor(ref.length * 0.9)] || 1; N.forEach(x => { const q = Math.round(x.t * 4), a = sc.blocks.map(b => Math.max(A(T.g0 + b[0] * 16 + q), A(T.g0 + b[0] * 16 + q + 1))).sort((p, r) => p - r)[sc.blocks.length >> 1]; x.v = Math.round(100 * Math.max(0.55, Math.min(0.97, 0.55 + 0.4 * a / top))) / 100; });
    }
    N.sort((a, b) => a.t - b.t || a.p - b.p); const E = sc.len * 4; N.forEach(x => { x.d = Math.min(x.d, E - x.t); }); const seen = new Set(); return N.filter(x => { const q = Math.round(x.t * 12) + ':' + x.p; if (seen.has(q)) return false; seen.add(q); return x.t < E; }).map(({ g, ...x }) => x);
  };
})(typeof window !== 'undefined' ? window : globalThis);
