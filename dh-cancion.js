/* DarkHead — crear la canción entera a partir de un riff (26.12.105, petición del usuario, 30-12-2026).
 * El riff no se toca: de sus notas se sacan la tonalidad y el acorde de cada compás, y todo lo demás se compone alrededor con el generador del estilo.
 * DH.riffSong.plan(...) decide partes y acordes (sin pantalla, se prueba en node); DH.riffSong.ui(H) es la ventana. */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, X = DH.riffSong = {}, mod = (v, n) => ((v % n) + n) % n;
  // tonalidad de un riff suelto: qué escala contiene sus notas, contando cuánto dura cada una; mandan la primera nota y la más grave de cada compás
  X.key = (N, bars) => {
    const h = new Float64Array(12), T = N.reduce((a, n) => a + n.d, 0) || 1; N.forEach(n => { h[mod(n.p, 12)] += (n.d + 0.15) * (n.t % 4 < 0.12 ? 1.5 : 1); }); const S = h.reduce((a, b) => a + b, 0), z = N.slice().sort((a, b) => a.t - b.t || a.p - b.p), first = mod(z[0].p, 12), low = mod(Math.min(...N.map(n => n.p)), 12), last = mod(z[z.length - 1].p, 12); let b = null;
    for (let r = 0; r < 12; r++) for (const k of [0, 5, 2, 1, 6, 3]) { const st = DH.SCALES[k].st, inn = st.reduce((a, i) => a + h[mod(r + i, 12)], 0) / S, q = inn * 2 + 0.55 * h[r] / S + 0.25 * h[mod(r + 7, 12)] / S + (first === r ? 0.28 : 0) + (low === r ? 0.08 : 0) + (last === r ? 0.04 : 0) + ({ 0: 0.06, 5: 0.03, 2: 0.02, 1: 0.02, 6: 0, 3: -0.02 })[k]; if (!b || q > b.q + 1e-9) b = { q, root: r, scale: k, fit: inn }; } return { root: b.root, scale: b.scale, fit: b.fit };
  };
  // el acorde de cada compás: la nota que manda (la del primer tiempo, lo que dura y si es la más grave) y, si el riff toca su tercera, mayor o menor; si no, la que toca en la escala
  X.chords = (N, bars, key) => {
    const st = DH.SCALES[key.scale].st.map(i => mod(i + key.root, 12)), o = []; let was = null; for (let b = 0; b < bars; b++) {
      const L = N.filter(n => n.t >= b * 4 - 0.01 && n.t < b * 4 + 4 - 0.01), h = new Float64Array(12); if (!L.length) { o.push(was || { r: key.root, m: st.includes(mod(key.root + 3, 12)) }); continue; } const low = Math.min(...L.map(n => n.p)), poly = L.some((n, i) => L.some((m, j) => j !== i && Math.abs(m.t - n.t) < 0.02));
      L.forEach(n => { h[mod(n.p, 12)] += Math.min(4, n.d) + 0.1 + (n.t - b * 4 < 0.12 ? 1.4 : 0) + (n.p === low ? 0.35 : 0); }); let r = 0, q = -1; for (let i = 0; i < 12; i++) { const v = h[i] ? h[i] + 0.45 * h[mod(i + 7, 12)] + 0.3 * Math.max(h[mod(i + 3, 12)], h[mod(i + 4, 12)]) + (st.includes(i) ? 0.2 : 0) + (poly && mod(low, 12) === i ? 1 : 0) : 0; if (v > q) { q = v; r = i; } }
      const a = h[mod(r + 3, 12)], z = h[mod(r + 4, 12)], m = a > z * 1.2 ? true : z > a * 1.2 ? false : st.includes(mod(r + 3, 12)) && !(st.includes(mod(r + 4, 12)) && !st.includes(r)) ? true : !st.includes(mod(r + 4, 12)) ? true : false; was = { r, m }; o.push(was);
    } return o;
  };
  X.name = c => DH.tab.NOM[c.r] + (c.m ? 'm' : '');
  X.text = L => { let o = L.slice(); for (const p of [1, 2, 4]) if (o.length > p && o.length % p === 0 && o.every((c, i) => c.r === o[i % p].r && c.m === o[i % p].m)) { o = o.slice(0, p); break; } return o.map(X.name).join(' | '); };
  X.parse = t => { const L = String(t || '').split(/[|\s,;–—-]+/).filter(Boolean).map(DH.tab.chord); return L.length && L.every(Boolean) ? L.map(c => ({ r: c.r, m: !!c.m })) : null; };
  const tile = (N, len, total) => { const o = []; for (let t = 0; t < total - 0.01; t += len) for (const n of N) if (t + n.t < total - 0.01) o.push(Object.assign({}, n, { t: t + n.t, d: Math.min(n.d, total - t - n.t) })); return o; };
  X.tile = tile;
  // acordes de un estilo en una tonalidad
  X.prog = (st, i, key) => { const P = DH.PROGS[st.progs[i] != null ? st.progs[i] : st.progs[0]].d, s = DH.SCALES[key.scale].st, S7 = s.length === 7 ? s : DH.SCALES[0].st; return P.map(d => { const a = S7[mod(d, 7)], b = S7[mod(d + 2, 7)]; return { r: mod(key.root + a, 12), m: mod(b - a, 12) === 3 }; }); };
  const SEC = [['Intro', 'in'], ['Verso', 'v'], ['Estribillo', 'e'], ['Verso 2', 'v'], ['Estribillo 2', 'e'], ['Puente', 'p'], ['Estribillo 3', 'e'], ['Final', 'f']];
  X.PARTS = [['in', 'Intro'], ['v', 'Estrofas'], ['e', 'Estribillos'], ['p', 'Puente'], ['f', 'Final']];
  /* R: [{bass?: clip, gtr?: clip, len: compases, ch: acordes}] · o: {style, key, use: {in, v, e, p, f}: '0'… (ese riff) | 'c0' (sus acordes) | 'n' (nuevos) | '-', size: 'c'|'n'|'l'}
   * → partes para makeTab: {name, sec, len, reps, ch, bass, gtr, R} */
  X.plan = (R, o) => {
    const st = DH.STYLES.find(s => s.id === o.style) || DH.STYLES[0], L = [], size = { c: 8, n: 16, l: 24 }[o.size] || 16; let prev = '';
    for (const [name, k] of SEC) {
      if (o.size === 'c' && (name === 'Estribillo 3' || k === 'p')) continue; const u = o.use[k] == null ? 'n' : String(o.use[k]); if (u === '-') continue; const own = /^\d+$/.test(u), r = own ? R[+u] : u[0] === 'c' ? R[+u.slice(1)] : null, ch0 = r ? r.ch : X.prog(st, k === 'e' ? 1 : k === 'p' ? 2 : 0, o.key), want = k === 'in' || k === 'p' ? 8 : k === 'f' ? 4 : k === 'e' ? Math.min(16, size) : size;
      let len = own ? r.len : ch0.length; while (len < 4) len *= 2; const reps = Math.max(1, Math.round(want / len)), x = { name, sec: name, len, reps, ch: Array.from({ length: len }, (_, i) => ch0[i % ch0.length]) }; if (own) { x.R = r; for (const q of ['bass', 'gtr']) if (r[q]) x[q] = tile(r[q].notes, X.beats(r[q]), len * 4).map(n => ({ t: n.t, d: n.d, p: n.p, v: n.v })); } L.push(x); prev = u;
    } return L;
  };
  X.beats = c => c.steps ? c.steps / 4 : (c.bars || 4) * 4;
  // el bombo busca los golpes del riff: el del primer tiempo se queda; los que caen cerca (hasta dos semicorcheas) de una nota del riff van con ella. Con bombo a negras no se toca nada
  X.kick = (D, B, bars) => {
    const on = [...new Set(B.map(n => Math.round(n.t * 4)))], K = D.filter(n => n.p === 36 || n.p === 35), sn = new Set(D.filter(n => n.p === 38 || n.p === 37 || n.p === 39).map(n => Math.round(n.t * 4))); if (!K.length || !on.length) return 0; let mv = 0;
    for (let b = 0; b < bars; b++) { const k = K.filter(n => n.t >= b * 4 - 0.05 && n.t < b * 4 + 3.95), g = k.map(n => Math.round(n.t * 4) - b * 16); if ([0, 4, 8, 12].every(x => g.includes(x))) continue; const used = new Set(k.map(n => Math.round(n.t * 4))); for (const n of k) { const q = Math.round(n.t * 4), r = q - b * 16; if (r === 0 || on.includes(q)) continue; let c = null; for (const x of on) { const d = Math.abs(x - q); if (d <= 2 && x > b * 16 && x < b * 16 + 16 && !used.has(x) && !sn.has(x) && (c == null || d < Math.abs(c - q))) c = x; } if (c == null) continue; used.delete(q); used.add(c); n.t += (c - q) / 4; mv++; } } D.sort((a, b) => a.t - b.t || a.p - b.p); return mv;
  };

  /* ---- ventana ----
   * H: {esc, dialog, closeDlg, toast, error, S(), riffs(): [{name, bass?, gtr?, len, ch?}], sel(): índice del riff elegido, styles(id): opciones, bpm(), make(L, o), edit()} */
  X.ui = H => {
    const $ = id => document.getElementById(id), esc = H.esc;
    return function open(pick) {
      const R = H.riffs(); if (!R.length) { H.dialog('<h2>Canción desde un riff</h2><p class="note" style="margin:0">Todavía no hay ningún riff de bajo o guitarra en la canción. Escríbelo en la tablatura o cópialo de una captura y vuelve aquí.</p><div class="bgrp c2"><button id="rnE" class="on">Escribir uno</button><button id="rnF">Desde una captura</button></div><button id="rnX">Cerrar</button>'); $('rnX').onclick = H.closeDlg; $('rnE').onclick = () => { H.closeDlg(); H.edit(); }; $('rnF').onclick = () => { H.closeDlg(); H.photo(); }; return; }
      const a = Math.max(0, pick == null ? H.sel(R) : pick), b = R.findIndex((x, i) => i !== a && x.sec === 'e' || (i !== a && R.length === 2)), all = R.flatMap(r => ['bass', 'gtr'].filter(k => r[k]).flatMap(k => r[k].notes.map(n => ({ t: n.t, d: n.d, p: n.p })))); let key = X.key((R[a].bass || R[a].gtr).notes, R[a].len), hand = false; if (X.key(all, 1).fit > 0.97 && key.fit < 0.9) key = X.key(all, 1);
      const cap = L => { const st = DH.SCALES[key.scale].st.map(i => mod(i + key.root, 12)); return L.map(c => ({ r: c.r, m: c.q ? st.includes(mod(c.r + 3, 12)) || !st.includes(mod(c.r + 4, 12)) : !!c.m })); }, chOf = r => r.cap && r.cap.length ? cap(r.cap) : X.chords((r.bass && r.gtr ? r.bass.notes.concat(r.gtr.notes) : (r.bass || r.gtr).notes), r.len, key), opt = d => R.map((r, i) => '<option value="' + i + '"' + (d === String(i) ? ' selected' : '') + '>El riff' + (R.length > 1 ? ' ' + (i + 1) : '') + '</option><option value="c' + i + '"' + (d === 'c' + i ? ' selected' : '') + '>Sus acordes, con otra línea' + (R.length > 1 ? ' (' + (i + 1) + ')' : '') + '</option>').join('') + '<option value="n"' + (d === 'n' ? ' selected' : '') + '>Acordes nuevos del estilo</option><option value="-">No ponerla</option>', def = { in: String(a), v: String(a), e: b >= 0 ? String(b) : 'n', p: 'c' + a, f: String(a) };
      H.dialog('<h2>Canción desde ' + (R.length > 1 ? 'tus riffs' : 'un riff') + '</h2><div class="plist">' + R.map((r, i) => '<label class="f">' + (R.length > 1 ? (i + 1) + ' · ' : '') + esc(r.name) + '<input type="text" data-ch="' + i + '" value="' + esc(X.text(chOf(r))) + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Acordes, uno por compás"></label>').join('') + '</div><p class="note" style="margin:0" id="rnN">Los acordes, uno por compás, se han sacado de las notas del riff: corrígelos si oyes otra cosa. El riff se queda tal cual.</p>' +
        '<div class="row"><label class="f sm">Tono<select id="rnR">' + DH.NOTA.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') + '</select></label><label class="f">Escala<select id="rnS">' + DH.SCALES.map((x, i) => '<option value="' + i + '">' + x.name + '</option>').join('') + '</select></label><label class="f sm">Tempo<input type="number" id="rnB" min="40" max="240" step="0.5" value="' + H.bpm() + '"></label></div>' +
        '<label class="f">Estilo<select id="rnY">' + H.styles(H.S().style) + '</select></label><div class="absec">Qué suena en cada parte</div>' + X.PARTS.map(([k, n]) => '<label class="f rnp"><span>' + n + '</span><select data-p="' + k + '">' + opt(def[k]) + '</select></label>').join('') +
        '<label class="f">Duración<select id="rnZ"><option value="c">Corta, sin puente</option><option value="n" selected>Normal</option><option value="l">Larga</option></select></label><label class="chk"><input type="checkbox" id="rnK" checked><span>El bombo acompaña al riff</span></label><label class="chk"><input type="checkbox" id="rnO" checked><span>Dejar el sonido que tiene ahora la pista del riff</span></label><div class="bgrp c2"><button id="rnX">Cancelar</button><button id="rnG" class="on">Crear la canción</button></div>');
      const put = () => { $('rnR').value = key.root; $('rnS').value = key.scale; }; put(); const chs = () => $('dlgIn').querySelectorAll('[data-ch]'), re = () => { key = { root: +$('rnR').value, scale: +$('rnS').value }; chs().forEach(e => { if (!e.dataset.own) e.value = X.text(chOf(R[+e.dataset.ch])); }); }; $('rnR').onchange = $('rnS').onchange = re; chs().forEach(e => { e.oninput = () => { e.dataset.own = 1; const ok = X.parse(e.value); e.style.outline = ok ? '' : '2px solid #e0475b'; }; });
      $('rnX').onclick = H.closeDlg; $('rnG').onclick = async () => {
        let bad = false; chs().forEach(e => { const c = X.parse(e.value); if (!c) bad = true; else R[+e.dataset.ch].ch = c; }); if (bad) return H.toast('Hay un acorde que no entiendo: escríbelos como Am, F, C, G o La m, Fa, Do, Sol'); const use = {}; $('dlgIn').querySelectorAll('[data-p]').forEach(e => { use[e.dataset.p] = e.value; }); if (Object.values(use).every(v => v === '-')) return H.toast('Deja al menos una parte');
        const o = { style: $('rnY').value, key: { root: +$('rnR').value, scale: +$('rnS').value }, use, size: $('rnZ').value, bpm: Math.max(40, Math.min(240, +$('rnB').value || H.bpm())), kick: $('rnK').checked, own: $('rnO').checked }; H.closeDlg(); try { await H.make(X.plan(R, o), o, R); } catch (e) { H.error('canción desde un riff', e); }
      };
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
