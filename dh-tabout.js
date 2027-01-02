/* DarkHead — tablaturas de lo que tocan el bajo y la guitarra.
 * DH.tabout: afinaciones, digitación (qué cuerda y traste para cada nota, moviendo la mano lo menos posible), dibujo en pantalla (SVG), PDF propio y texto.
 * El texto se puede volver a pegar en «Desde acordes o tablatura…» y da las mismas notas. */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, NN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], ES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'Sib', 'Si'], mod = x => ((x % 12) + 12) % 12;
  // de grave a aguda
  const TUN = {
    bass: [['e', 'Normal (Mi La Re Sol)', [28, 33, 38, 43]], ['b5', '5 cuerdas (Si Mi La Re Sol)', [23, 28, 33, 38, 43]], ['dd', 'Drop D (Re La Re Sol)', [26, 33, 38, 43]], ['h', 'Medio tono abajo', [27, 32, 37, 42]], ['w', 'Un tono abajo', [26, 31, 36, 41]], ['c', 'Drop C (Do Sol Do Fa)', [24, 31, 36, 41]]],
    gtr: [['e', 'Normal (Mi La Re Sol Si Mi)', [40, 45, 50, 55, 59, 64]], ['dd', 'Drop D (Re La Re Sol Si Mi)', [38, 45, 50, 55, 59, 64]], ['h', 'Medio tono abajo', [39, 44, 49, 54, 58, 63]], ['w', 'Un tono abajo', [38, 43, 48, 53, 57, 62]], ['od', 'Re abierto (Re La Re Fa# La Re)', [38, 45, 50, 54, 57, 62]], ['og', 'Sol abierto (Re Sol Re Sol Si Re)', [38, 43, 50, 55, 59, 62]], ['oe', 'Mi abierto (Mi Si Mi Sol# Si Mi)', [40, 47, 52, 56, 59, 64]], ['da', 'DADGAD (Re La Re Sol La Re)', [38, 45, 50, 55, 57, 62]], ['dc', 'Drop C (Do Sol Do Fa La Re)', [36, 43, 48, 53, 57, 62]]]
  };
  const LAT = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }, PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  // «Re La Re Fa# La Re» o «D A D F# A D», de grave a aguda → notas MIDI, cada cuerda en la octava más cercana a la normal
  function custom(kind, txt) {
    const T = String(txt || '').trim().toLowerCase().split(/[\s,;-]+/).filter(Boolean).map(s => { const x = /^(do|re|mi|fa|sol|la|si|[a-g])([#♯b♭]?)$/.exec(s); return x ? mod((x[1] in LAT ? LAT[x[1]] : PC[x[1]]) + (x[2] ? /[#♯]/.test(x[2]) ? 1 : -1 : 0)) : null; }); if (T.some(x => x == null)) return null;
    const std = kind === 'bass' ? (T.length === 5 ? TUN.bass[1][2] : T.length === 4 ? TUN.bass[0][2] : null) : T.length === 6 ? TUN.gtr[0][2] : null; if (!std) return null; return T.map((p, i) => { let d = mod(p - std[i]); if (d > 6) d -= 12; return std[i] + d; });
  }
  const tuning = (kind, o) => (o.tun === 'x' ? custom(kind, o.txt) : (TUN[kind].find(t => t[0] === o.tun) || [])[2]) || TUN[kind][0][2];
  const strName = (p, i, n) => { const s = NN[mod(p)]; return i === n - 1 && n === 6 && s.length === 1 ? s.toLowerCase() : s; };

  /* notas [{t,d,p,v}] → {ev:[{t,f:[[cuerda,traste]…]}], drop, oct, moved} */
  function place(notes, open, o) {
    o = o || {}; const cap = o.capo || 0, top = (o.frets || (open.length < 6 ? 20 : 22)) - cap, op = open.map(p => p + cap), n = op.length, lo = Math.min(...op), hi = Math.max(...op) + top, res = { ev: [], drop: 0, oct: 0, moved: 0 };
    // si la parte entera queda fuera del mástil, se cambia de octava toda junta
    const out = k => notes.reduce((a, x) => a + (x.p + k < lo || x.p + k > hi ? 1 : 0), 0); if (notes.length) { let b = 0, q = out(0); for (const k of [12, -12, 24, -24]) { const z = out(k); if (z < q - notes.length * 0.05) { q = z; b = k; } } res.oct = b; }
    // lo escrito en el editor de tablatura lleva su cuerda y su traste (tb); las notas de paso de un deslizado o un bend (tb: 0) no se escriben
    const E = []; notes = notes.filter(x => x.tb !== 0); for (const x of notes.slice().sort((a, b) => a.t - b.t || a.p - b.p)) { let p = x.p + res.oct, mv = 0; while (p < lo) { p += 12; mv = 1; } while (p > hi) { p -= 12; mv = 1; } res.moved += mv; const l = E[E.length - 1]; if (l && x.t - l.t < 0.04) { if (!l.p.includes(p)) { l.p.push(p); l.p.sort((a, b) => a - b); l.tb.push(x.tb); } l.d = Math.max(l.d, x.d); l.u = l.u || x.u; } else E.push({ t: x.t, d: x.d, p: [p], tb: [x.tb], u: x.u }); }
    const pos = o.pos || 'auto', memo = new Map();
    // digitaciones posibles de un golpe: [{f:[[cuerda,traste]], a, z (primer y último traste pisados), c}]
    const cands = P => {
      const key = P.join(); if (memo.has(key)) return memo.get(key); const C = []; const go = (i, k0, F) => {
        if (i === P.length) { const fr = F.map(x => x[1]).filter(x => x > 0), a = fr.length ? Math.min(...fr) : 0, z = fr.length ? Math.max(...fr) : 0, sp = z - a; if (sp > (a >= 7 ? 4 : 3) + (P.length < 3 ? 1 : 0)) return; const fing = fr.filter(x => x !== a).length + (fr.length ? 1 : 0); if (fing > 4) return; const skip = F.reduce((s, x, j) => s + (j ? x[0] - F[j - 1][0] - 1 : 0), 0);
          let c = sp * 0.35 + skip * 0.5 + fing * 0.12; for (const x of F) { const f = x[1]; c += pos === 'low' ? f * 0.16 : pos === 'high' ? (f === 0 ? 3 : f < 5 ? (5 - f) * 0.7 : f > 14 ? (f - 14) * 0.3 : 0) : f === 0 ? -0.15 : f > 12 ? (f - 12) * 0.22 + 0.36 : f * 0.03; } C.push({ f: F.slice(), a, z, c }); return; }
        for (let k = k0; k <= n - (P.length - i); k++) { const f = P[i] - op[k]; if (f < 0 || f > top) continue; F.push([k, f]); go(i + 1, k + 1, F); F.pop(); }
      }; if (P.length <= n) go(0, 0, []); C.sort((a, b) => a.c - b.c); C.length = Math.min(C.length, 40); memo.set(key, C); return C;
    };
    let prev = null; const L = []; for (const e of E) {
      const own = !res.oct && e.tb.every(z => z && op[z[0]] != null && z[1] >= 0 && e.p.includes(op[z[0]] + z[1])) && new Set(e.tb.map(z => z[0])).size === e.tb.length ? e.tb.map(z => [z[0], z[1]]).sort((a, b) => a[0] - b[0]) : null; e.k = [...new Set(e.tb.map(z => z && z[2] || '').join(''))].join(''); if (own) { const fr = own.map(x => x[1]).filter(x => x > 0); L.push({ e, C: [{ f: own, a: fr.length ? Math.min(...fr) : 0, z: fr.length ? Math.max(...fr) : 0, c: 0 }] }); continue; } let P = e.p.slice(), C = cands(P); while (!C.length && P.length > 1) { let k = P.length > 2 ? P.length >> 1 : 1; let best = null; for (let i = P.length - 1; i > 0; i--) { const Q = P.filter((_, j) => j !== i), c = cands(Q); if (c.length && (!best || c[0].c < best[1][0].c)) best = [Q, c]; } if (best) { P = best[0]; C = best[1]; res.drop++; break; } P.splice(k, 1); res.drop++; C = cands(P); }
      if (!C.length) continue; L.push({ e, C });
    }
    // camino de menor movimiento de la mano: el estado es la digitación y dónde queda la mano
    let S = null; const B = []; L.forEach((x, i) => {
      const gap = i ? x.e.t - L[i - 1].e.t : 4, ease = 1 / (0.6 + Math.min(4, gap)), T = [], bk = [];
      for (const c of x.C) for (const h of c.a ? [c.a, Math.max(1, c.a - 1), Math.max(1, c.z - 3)].filter((v, k, A) => A.indexOf(v) === k && c.z - v <= 4) : [null]) {
        const ex = c.a && c.z - h > 3 ? 0.5 : 0; if (!S) { T.push({ c, h: h == null ? 0 : h, q: c.c + ex }); bk.push(-1); continue; }
        let b = 1e9, k = 0; S.forEach((s, j) => { const H = h == null ? s.h : h, mv = s.h && H ? Math.abs(H - s.h) : 0, st = Math.abs(c.f[0][0] - s.c.f[0][0]), q = s.q + (mv ? 0.35 + mv * 0.45 : 0) * ease * 1.4 + st * 0.05 + (pos !== 'low' && H >= 7 && c.f.some(y => y[1] === 0) ? 0.6 : 0); if (q < b) { b = q; k = j; } }); T.push({ c, h: h == null ? S[k].h : h, q: b + c.c + ex }); bk.push(k);
      }
      if (T.length > 60) { const I = T.map((_, j) => j).sort((a, b) => T[a].q - T[b].q).slice(0, 60); S = I.map(j => T[j]); B.push([S, I.map(j => bk[j])]); } else { S = T; B.push([T, bk]); }
    });
    if (S) { let k = S.reduce((b, s, i) => s.q < S[b].q ? i : b, 0); for (let i = B.length - 1; i >= 0; i--) { L[i].f = B[i][0][k].c.f; k = B[i][1][k]; } } res.ev = L.map(x => ({ t: x.e.t, d: x.e.d, f: x.f, k: x.e.k || '', u: x.e.u ? 1 : 0 })); return res;
  }
  // rejilla de cada compás: 16 pasos, o 12 si es de tresillos
  function bars(ev, nb) {
    return Array.from({ length: nb }, (_, b) => { const E = ev.filter(e => Math.round(e.t * 48) >= b * 192 && Math.round(e.t * 48) < (b + 1) * 192).map(e => ({ x: e.t - b * 4, f: e.f, d: e.d, k: e.k || '', u: e.u })), err = g => E.reduce((a, e) => a + Math.abs(e.x * g / 4 - Math.round(e.x * g / 4)) / g, 0), g = E.length && err(12) < err(16) * 0.5 - 1e-6 ? 12 : 16, M = new Map(); E.forEach(e => { const q = Math.min(g - 1, Math.round(e.x * g / 4)), z = M.get(q); if (!z) M.set(q, { q, f: e.f.slice(), k: e.k, u: e.u }); else e.f.forEach(y => { if (!z.f.some(w => w[0] === y[0])) z.f.push(y); }); }); return { g, ev: [...M.values()].sort((a, b) => a.q - b.q) }; });
  }
  const MK = { x: '', m: 'PM', h: 'lig', '/': '/', r: 'let', b: 'b', '>': '>', '^': '·' };
  const chName = c => ES[mod(c.r)] + (c.q ? '5' : c.m ? 'm' : '');   // q: solo fundamental y quinta

  /* D = {title, bpm, key, tuned:[{label, kind, open, capo, tun}], parts:[{name, reps, bars, ch, same, tr:[{ev}…]}], notes:[…]} */
  function text(D, o) {
    o = o || {}; const per = o.per || 2, out = [D.title, [D.bpm ? String(D.bpm).replace('.', ',') + ' BPM' : '', D.key || ''].filter(Boolean).join(' - ')]; D.tuned.forEach(T => { out.push(T.label + ', afinación: ' + T.tun + ' (de grave a aguda: ' + T.open.map(p => NN[mod(p)]).join(' ') + ')'); if (T.capo) out.push('Cejilla en el traste ' + T.capo + ' (los números se cuentan desde la cejilla)'); }); (D.notes || []).forEach(x => out.push('* ' + x)); out.push('');
    for (const p of D.parts) {
      out.push('[' + p.name + '] (x' + (p.reps || 1) + ')' + (p.same ? ' igual que «' + p.same + '»' : '')); if (p.same) { out.push(''); continue; }
      const BB = p.tr.map(t => t && t.ev.length ? bars(t.ev, p.bars) : null); let any = 0; for (let a = 0; a < p.bars; a += per) {
        const z = Math.min(p.bars, a + per), w = Array.from({ length: z - a }, (_, i) => { let cw = 2; BB.forEach(B => { if (!B) return; const b = B[a + i], m = new Map(); if (b.g === 12) cw = 3; b.ev.forEach(e => e.f.forEach(([k, f]) => { if (m.get(k) != null && e.q - m.get(k)[0] < 2 && m.get(k)[1] > 9) cw = 3; if (e.q === b.g - 1 && f > 9) cw = 3; m.set(k, [e.q, f]); })); }); const tri = BB.some(B => B && B[a + i].g === 12); return tri ? 48 : cw * 16; });
        if (p.ch && p.ch.length && !any++) out.push('| ' + Array.from({ length: p.bars }, (_, i) => p.ch[i % p.ch.length]).map(chName).join(' | ') + ' |', '');
        BB.forEach((B, k) => { if (!B) return; const T = D.tuned[k], n = T.open.length; if (D.tuned.length > 1) out.push('· ' + T.label); for (let s = n - 1; s >= 0; s--) { const nm = strName(T.open[s] , s, n).padEnd(2); let l = nm + '|'; for (let i = a; i < z; i++) { const W = w[i - a], b = B[i], c = Array(W + 1).fill('-'); b.ev.forEach(e => { const f = e.f.find(y => y[0] === s); if (!f) return; const x = 1 + e.q * (b.g === 12 ? 4 : W / 16), t = String(f[1]); for (let j = 0; j < t.length; j++) c[x + j] = t[j]; }); l += c.join('') + '|'; } out.push(l); } let r = '   '; for (let i = a; i < z; i++) { const W = w[i - a], c = Array(W + 2).fill(' '); for (let q = 0; q < 4; q++) c[1 + q * W / 4] = String(q + 1); r += c.join(''); } out.push(r.replace(/\s+$/, ''), ''); });
      }
      out.push('');
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* dibujo: devuelve páginas de primitivas en puntos. W ancho útil; H alto de página (0: una sola tira) */
  function draw(D, o) {
    const W = o.w, H = o.h || 0, M = o.m == null ? 0 : o.m, sp = o.sp || 9, fs = o.fs || 8.5, pages = []; let P = null, y = 0; const np = () => { P = { it: [], h: 0 }; pages.push(P); y = M; }, need = h => { if (H && y + h > H - M && y > M) np(); }, T = (x, yy, s, z, a) => P.it.push(Object.assign({ k: 't', x, y: yy, s, z }, a)), Ln = (x1, y1, x2, y2, w, c) => P.it.push({ k: 'l', x1, y1, x2, y2, w, c }); np(); const x0 = M, x1 = M + W, lab = 15;
    if (D.title && o.head) { T(x0, y + 15, D.title, 17, { b: 1 }); y += 24; T(x0, y + 7, [D.bpm ? String(D.bpm).replace('.', ',') + ' BPM' : '', D.key || ''].filter(Boolean).join(' · '), 9.5); y += 13; D.tuned.forEach(q => { T(x0, y + 7, q.label + ' · ' + q.tun + (q.capo ? ' · cejilla en el traste ' + q.capo : ''), 9.5); y += 13; }); (D.notes || []).forEach(s => { T(x0, y + 7, s, 8.5, { c: 1 }); y += 12; }); y += 8; }
    for (const p of D.parts) {
      const BB = p.same ? [] : p.tr.map(t => t && t.ev.length ? bars(t.ev, p.bars) : null), hs = D.tuned.map(q => (q.open.length - 1) * sp), sysH = BB.reduce((a, B, k) => a + (B ? hs[k] + 25 : 0), 0) + (p.ch && p.ch.length ? 13 : 0); if (o.names !== 0) { need(20 + sysH); T(x0, y + 11, p.name + (p.reps > 1 ? '  ×' + p.reps : ''), 12.5, { b: 1 }); if (p.same) T(x0 + 150, y + 11, 'igual que «' + p.same + '»', 9.5, { c: 1 }); y += 21; } if (p.same) { y += 4; continue; } if (!BB.some(Boolean)) { T(x0, y + 6, 'No toca', 9, { c: 1 }); y += 16; continue; }
      const dens = Math.max(1, ...BB.filter(Boolean).flatMap(B => B.map(b => { let m = 16; for (let i = 1; i < b.ev.length; i++) m = Math.min(m, (b.ev[i].q - b.ev[i - 1].q) * 16 / b.g); return 16 / m; }))), wb = Math.max(o.min || 60, dens * (fs * 1.05) + 14); let per = Math.max(1, Math.min(4, Math.floor((W - lab) / wb))); if (per === 3 && p.bars % 3) per = 2;
      for (let a = 0; a < p.bars; a += per) {
        need(sysH); const z = Math.min(p.bars, a + per), bw = (W - lab) / per, X = i => x0 + lab + (i - a) * bw; if (p.ch && p.ch.length) { for (let i = a; i < z; i++) T(X(i) + 5, y + 8, chName(p.ch[i % p.ch.length]), 9.5, { b: 1, ac: 1 }); y += 13; }
        BB.forEach((B, k) => { if (!B) return; const q = D.tuned[k], n = q.open.length, y0 = y + 5, Y = s => y0 + (n - 1 - s) * sp; for (let s = 0; s < n; s++) { T(x0 + lab - 4, Y(s) + 2.6, strName(q.open[s], s, n), 7, { a: 2, c: 1 }); Ln(x0 + lab, Y(s), X(z), Y(s), 0.5, 1); } for (let i = a; i <= z; i++) Ln(X(i), Y(n - 1), X(i), Y(0), i === p.bars ? 1.6 : 0.8, 0);
          for (let i = a; i < z; i++) { const b = B[i], g = b.g, pad = 9, xq = e => X(i) + pad + e / g * (bw - pad - 3), yb = Y(0) + 5, yt = Y(0) + 14; b.ev.forEach((e, j) => { if (e.k) T(xq(e.q), Y(n - 1) - (e.f.some(z => z[0] === n - 1) ? 5.5 : 2), [...e.k].map(c => MK[c] || '').join(' ').trim(), 6, { a: 1, c: 1 }); e.f.forEach(([s, f]) => { const t = (e.k || '').includes('x') ? 'x' : String(f), w = t.length * fs * 0.56 + 1.6; P.it.push({ k: 'r', x: xq(e.q) - w / 2, y: Y(s) - fs * 0.42, w, h: fs * 0.84 }); T(xq(e.q), Y(s) + fs * 0.36, t, fs, { a: 1, b: 1, u: e.u }); });
              // ritmo: plica y barras según lo que falta hasta la nota siguiente, dentro de cada negra
              const bt = g / 4, B0 = Math.floor(e.q / bt), nx = b.ev[j + 1], gp = Math.min((nx ? nx.q : g) - e.q, bt - (e.q % bt)) / bt, lv = gp <= 0.34 && g === 16 ? 2 : gp < 0.99 ? 1 : 0; Ln(xq(e.q), yb, xq(e.q), yt, 0.7, 0); const pr = b.ev[j - 1], sameN = nx && Math.floor(nx.q / bt) === B0, sameP = pr && Math.floor(pr.q / bt) === B0; for (let r = 0; r < lv; r++) { const yy = yt - r * 2.6; if (sameN) Ln(xq(e.q), yy, r ? xq(e.q) + Math.min(xq(nx.q) - xq(e.q), 1e3) : xq(nx.q), yy, 1.5, 0); else if (!sameP) Ln(xq(e.q), yy, xq(e.q) + 4, yy - 1.8, 1.2, 0); else if (r) Ln(xq(e.q) - 4, yy, xq(e.q), yy, 1.5, 0); }
              if (g === 12 && !sameP && sameN) T((xq(e.q) + xq((B0 + 1) * bt - 1)) / 2, yt + 7, '3', 6.5, { a: 1, c: 1 }); }); } y += hs[k] + 25; });
      } y += 5;
    }
    pages.forEach(q => { q.h = H; }); if (!H) P.h = y + 2; return pages;
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), r2 = x => Math.round(x * 100) / 100;
  // hoja de acordes: cada parte con su nombre, sus vueltas y un acorde por compás, cuatro por línea
  const chords = p => Array.from({ length: p.bars }, (_, i) => p.ch && p.ch.length ? p.ch[i % p.ch.length] : null);
  function sheet(D, o) {
    const W = o.w, H = o.h || 0, M = o.m || 0, big = o.head ? 1 : 0, fs = big ? 15 : 13, rh = big ? 30 : 27, pages = []; let P = null, y = 0; const np = () => { P = { it: [], h: H }; pages.push(P); y = M; }, T = (x, yy, s, z, a) => P.it.push(Object.assign({ k: 't', x, y: yy, s, z }, a)), Ln = (x1, y1, x2, y2, w, c) => P.it.push({ k: 'l', x1, y1, x2, y2, w, c }); np(); if (big) { T(M, y + 15, D.title, 17, { b: 1 }); y += 24; T(M, y + 7, [D.bpm ? String(D.bpm).replace('.', ',') + ' BPM' : '', D.key || ''].filter(Boolean).join(' · '), 9.5); y += 20; }
    for (const p of D.parts) { const C = chords(p); let n = C.length; for (const k of [1, 2, 4, 8]) if (k < n && n % k === 0 && C.every((c, i) => (c ? chName(c) : '') === (C[i % k] ? chName(C[i % k]) : ''))) { n = k; break; } const turns = C.length / n * (p.reps || 1), rows = Math.ceil(n / 4); if (H && y + 20 + rows * rh > H - M && y > M) np(); T(M, y + 12, p.name + (turns > 1 ? '  ×' + turns : ''), 12.5, { b: 1 }); y += 19; for (let r = 0; r < rows; r++) { const k = Math.min(4, n - r * 4), bw = W / 4; for (let i = 0; i <= k; i++) Ln(M + i * bw, y, M + i * bw, y + rh - 7, i === k && r === rows - 1 ? 1.6 : 0.8, 0); for (let i = 0; i < k; i++) { const c = C[r * 4 + i]; T(M + i * bw + 8, y + rh / 2 + 1.5, c ? chName(c) : '–', fs, { b: 1, ac: 1 }); } y += rh; } y += 6; }
    if (!H) P.h = y + 2; return pages;
  }
  const sheetText = D => [D.title, [D.bpm ? String(D.bpm).replace('.', ',') + ' BPM' : '', D.key || ''].filter(Boolean).join(' - '), ''].concat(D.parts.flatMap(p => ['[' + p.name + '] (x' + (p.reps || 1) + ')', '| ' + chords(p).map(c => c ? chName(c) : '-').join(' | ') + ' |', ''])).join('\n').trim() + '\n';
  function svg(D, o) {
    const P = (o.sheet ? sheet : draw)(D, o)[0]; return '<svg viewBox="0 0 ' + o.w + ' ' + r2(P.h) + '" width="100%" role="img" aria-label="Tablatura" style="display:block">' + P.it.map(i => i.k === 'l' ? '<path d="M' + r2(i.x1) + ' ' + r2(i.y1) + 'L' + r2(i.x2) + ' ' + r2(i.y2) + '" stroke="' + (i.c ? 'var(--tabl)' : 'var(--ink)') + '" stroke-width="' + i.w + '"/>' : i.k === 'r' ? '<rect x="' + r2(i.x) + '" y="' + r2(i.y) + '" width="' + r2(i.w) + '" height="' + r2(i.h) + '" fill="var(--tabb)"/>' : '<text x="' + r2(i.x) + '" y="' + r2(i.y) + '" font-size="' + i.z + '"' + (i.b ? ' font-weight="700"' : '') + (i.a ? ' text-anchor="' + (i.a === 1 ? 'middle' : 'end') + '"' : '') + ' fill="' + (i.u ? 'var(--tabu,#e2b93b)' : i.ac ? 'var(--tabc)' : i.c ? 'var(--tabg)' : 'var(--ink)') + '">' + esc(i.s) + '</text>').join('') + '</svg>';
  }
  // PDF A4 con las fuentes de serie (Helvetica), sin librerías
  const HW = { ' ': 278, '#': 556, i: 222, l: 222, j: 222, t: 278, f: 278, r: 333, m: 833, w: 722, I: 278, M: 833, W: 944, '.': 278, ',': 278, '·': 278, '|': 260, '-': 333, '(': 333, ')': 333 }, tw = (s, z, b) => [...s].reduce((a, c) => a + (HW[c] || (/[A-ZÁÉÍÓÚÑ]/.test(c) ? 690 : 556)), 0) / 1000 * z * (b ? 1.04 : 1);
  function pdf(D, only) {
    const W = 595.28, H = 841.89, M = 40, pages = (only ? sheet : draw)(D, { w: W - M * 2, h: H - 14, m: M, head: 1, fs: 8.5, sp: 8.5, min: 118 }), n = v => String(r2(v)), enc = s => { let o = ''; for (const c of s) { const k = c.charCodeAt(0), q = { '×': 215, '–': 150, '—': 151, '…': 133, '’': 146 }[c] || k; o += q > 255 ? '?' : q === 40 || q === 41 || q === 92 ? '\\' + String.fromCharCode(q) : String.fromCharCode(q); } return o; };
    const obj = [], add = s => { obj.push(s); return obj.length; }; add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); const kids = [];
    pages.forEach((P, k) => { P.it.push({ k: 't', x: W - M, y: H - 22, s: D.title + ' · ' + (k + 1) + ' de ' + pages.length, z: 8, a: 2, c: 1 }); const c = P.it.map(i => { if (i.k === 'l') return (i.c ? '0.62' : '0.1') + ' G ' + n(i.w) + ' w ' + n(i.x1) + ' ' + n(H - i.y1) + ' m ' + n(i.x2) + ' ' + n(H - i.y2) + ' l S'; if (i.k === 'r') return '1 g ' + n(i.x) + ' ' + n(H - i.y - i.h) + ' ' + n(i.w) + ' ' + n(i.h) + ' re f'; const x = i.a ? i.x - tw(i.s, i.z, i.b) / (i.a === 1 ? 2 : 1) : i.x; return 'BT ' + (i.u ? '0.82 0.36 0 rg' : (i.c ? '0.4' : '0.05') + ' g') + ' /F' + (i.b ? 2 : 1) + ' ' + n(i.z) + ' Tf ' + n(x) + ' ' + n(H - i.y) + ' Td (' + enc(i.s) + ') Tj ET'; }).join('\n'); const s = add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream'); kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + s + ' 0 R >>')); });
    obj[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] >>'; let s = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const off = []; obj.forEach((x, i) => { off.push(s.length); s += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; }); const xr = s.length; s += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + off.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF'; const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: 'application/pdf' });
  }
  DH.tabout = { sheet, sheetText, chName, TUN, tuning, custom, place, bars, text, draw, svg, pdf, NN };
})(typeof window !== 'undefined' ? window : globalThis);
