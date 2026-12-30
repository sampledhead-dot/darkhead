/* DarkHead — grooves de bajista y de estilo para un riff ya escrito (26.12.106, petición del usuario, 30-12-2026).
 * DH.groove.apply(M, {id, mode, amt, bpm, key, open}) → otro riff. mode: 't' solo el toque · 'r' el ritmo · 'a' ritmo con adornos. amt: 0 a 100.
 *   El toque (acentos, duración, swing, retraso) no cambia lo escrito: va en M.g y se aplica al sonar (DH.riff.compile → feel), así la tablatura sigue limpia.
 *   El ritmo reparte las notas del riff, en su orden, sobre los golpes del patrón; los adornos solo caen donde una nota se repite o hay hueco.
 * Los patrones son propios: imitan la manera de tocar que se conoce de cada uno, no copian ninguna de sus líneas.
 *   r: compases de 16 pasos. 0 la nota del riff · 8 octava · 5 quinta · 3 tercera · 7 séptima · 2 4 6 grados · q cuarta por debajo · a nota de paso hacia la siguiente · x nota apagada · - se alarga · . silencio
 *   sw: swing de semicorcheas (1 = tresillo) · sw8: de corcheas · lag: retraso en negras (menos: se adelanta) · gate: cuánto dura cada nota · acc: fuerza de cada paso · mid: tempo cómodo; si la canción va mucho más rápida, el patrón se estira */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, X = DH.groove = {}, Q = 48, cl = (v, a, b) => v < a ? a : v > b ? b : v, mod = (v, n) => ((v % n) + n) % n, r6 = v => Math.round(v * 1e6) / 1e6;
  const g = (id, n, ref, t, o, ...r) => Object.assign({ id, n, ref, t, mid: 120, sw: 0, sw8: 0, lag: 0, gate: 1, acc: '8060706080607060', r }, o);
  const POST = [
    g('hook', 'Peter Hook', 'Joy Division, New Order', 'corcheas seguidas y ligadas, como una melodía', { mid: 140, acc: '8070707080707070' }, '0-0-0-0-0-0-0---', '0-0-0-0-0---0-0-'),
    g('gallup', 'Simon Gallup', 'The Cure', 'corcheas con púa y saltos de octava', { mid: 135, gate: 0.92, acc: '9060706080607070' }, '0-0-0-8-0-0-0-8-', '0-0-0-8-0-5-0-7-'),
    g('adams', 'Craig Adams', 'The Sisters of Mercy', 'corcheas machaconas, todas igual de fuertes y algo cortas', { mid: 135, gate: 0.78, acc: '9080908090809080' }, '0-0-0-0-0-0-0-0-'),
    g('severin', 'Steven Severin', 'Siouxsie and the Banshees', 'figura fija de dos compases con respuesta arriba', { mid: 135, gate: 0.95, acc: '9060806080607060' }, '0-0-8-7-0-0-5-7-', '0-0-8---8-7-5---'),
    g('wobble', 'Jah Wobble', 'Public Image Ltd', 'dub hondo: notas largas, huecos y todo un poco tarde', { mid: 96, lag: 0.035, sw8: 0.15, acc: '9060706080607060' }, '0-----0-5---0---', '..0-0---7---5---'),
    g('weymouth', 'Tina Weymouth', 'Talking Heads', 'frase corta y bailable, con silencios fijos', { mid: 114, gate: 0.6, acc: '9058706080607070' }, '0--00-..0-0.7-8.', '0--00-..5-7.8---'),
    g('davidj', 'David J', 'Bauhaus', 'notas que bajan despacio, con aire de dub', { mid: 112, lag: 0.02, acc: '8060706080607060' }, '0-----7-5-----3-', '0-------..3-2---'),
    g('adamson', 'Barry Adamson', 'Magazine', 'sincopado y elástico, con la respuesta al final del compás', { mid: 122, gate: 0.72, acc: '9060706080706080' }, '0-..0-5-..7-5-0.', '0-..0-8-..7-5-3-'),
    g('karn', 'Mick Karn', 'Japan', 'frases que esquivan el pulso y saltan de registro', { mid: 104, gate: 0.85, sw: 0.2, acc: '8058806070806070' }, '0--8-.7-..5--x0-', '..0--7-.8--x5-3-'),
    g('deal', 'Kim Deal', 'Pixies', 'corcheas iguales y llenas, con un remate cada dos compases', { mid: 135, gate: 0.96, acc: '8080808080808080' }, '0-0-0-0-0-0-0-0-', '0-0-0-0-0-0-5-7-')
  ], PUNK = [
    g('deedee', 'Dee Dee Ramone', 'Ramones', 'todo corcheas con púa hacia abajo, empujando', { mid: 170, lag: -0.012, gate: 0.9, acc: '9090909090909090' }, '0-0-0-0-0-0-0-0-'),
    g('simonon', 'Paul Simonon', 'The Clash', 'punk con oído de reggae: deja huecos y contesta', { mid: 134, lag: 0.015, gate: 0.78, acc: '9060706080607070' }, '0---..0-5---..7-', '0---..0-5-3-0---'),
    g('watt', 'Mike Watt', 'Minutemen', 'golpes secos, saltos y notas apagadas', { mid: 122, lag: -0.01, gate: 0.55, acc: '9068607080606070' }, '0.0x8.0.7x5.0.x0', '0.0x8.7.5.3x0.5.'),
    g('gordon', 'Kim Gordon', 'Sonic Youth', 'pocas notas y largas, hipnóticas', { mid: 130, acc: '8060706080607060' }, '0-------0---0---', '0-----0-0-------'),
    g('sims', 'David Wm. Sims', 'The Jesus Lizard', 'pegado al bombo, seco y con parones', { mid: 126, gate: 0.74, acc: '9070806090708070' }, '0-0x0-..0-0x0.7.', '0-0x0-..0.7.5.3.'),
    g('lally', 'Joe Lally', 'Fugazi', 'gancho sincopado con mucho aire', { mid: 112, lag: 0.015, gate: 0.82, acc: '9060806080607060' }, '0-..0.0-..5-7-..', '0-..0.0-..7-5-3-')
  ], GRV = [
    g('jamerson', 'James Jamerson', 'Motown', 'semicorcheas sueltas, notas apagadas y paso cromático', { mid: 114, gate: 0.76, sw: 0.1, acc: '9047605580476056' }, '0--x0x5-0x3-5xa-', '0--x0-x5-x6-5-a-'),
    g('edwards', 'Bernard Edwards', 'Chic', 'disco en semicorcheas, corto y saltarín', { mid: 114, gate: 0.55, acc: '9047704780477058' }, '0-x0.x8.x0.7x8.5', '0-x0.x8.0.3.5.a.'),
    g('bootsy', 'Bootsy Collins', 'James Brown, Parliament', 'todo el peso en el uno y lo demás corto', { mid: 104, gate: 0.5, sw: 0.2, acc: '9035604560456055' }, '0--.x.8..x7.8.5.', '0-....8.0.x.5.a.'),
    g('graham', 'Larry Graham', 'Sly and the Family Stone', 'pulgar en la nota y tirón en la octava', { mid: 108, gate: 0.5, sw: 0.25, acc: '9058708090587080' }, '0..x0.8.0..x0.8.', '0..x0.8.7.8x0.a.'),
    g('jaco', 'Jaco Pastorius', 'Weather Report', 'semicorcheas muy ligeras con apagadas entre medias', { mid: 108, gate: 0.52, sw: 0.12, acc: '8057604770576047' }, '0.x0x5.7x8.7x5.x', '0.x0x5.8x7.5x3.a'),
    g('palladino', 'Pino Palladino', 'D’Angelo', 'muy atrás del pulso, con swing y notas redondas', { mid: 88, lag: 0.05, sw: 0.45, gate: 0.9, acc: '8046605570466055' }, '0--..x0-..0-x.7-', '0--..x5-..7-x.a-'),
    g('thundercat', 'Thundercat', 'jazz y electrónica', 'casi sin huecos, atrás y con saltos', { mid: 96, lag: 0.035, sw: 0.25, gate: 0.66, acc: '8057706070576060' }, '0x5x8-7x5x3-0x5-', '0x5x8-7x8x7-5xa-'),
    g('familyman', 'Aston «Family Man» Barrett', 'The Wailers', 'reggae: melodía grave que a veces calla en el uno', { mid: 76, lag: 0.03, sw8: 0.3, gate: 0.92, acc: '9060706080607060' }, '0---..0-3---5---', '....0-0-5---3-0-'),
    g('shakespeare', 'Robbie Shakespeare', 'Sly & Robbie', 'reggae apretado, corto y muy a tierra', { mid: 78, lag: 0.01, sw8: 0.15, gate: 0.68, acc: '9070707080707070' }, '0-0.0-..0-0.5-7-', '0-0.0-..5-5.3-2-'),
    g('chambers', 'Paul Chambers', 'Miles Davis', 'negras que andan hacia el acorde siguiente', { mid: 150, lag: -0.01, sw8: 0.9, gate: 0.94, acc: '7050805070508050' }, '0---3---5---a---', '0---5---6---a---'),
    g('cachao', 'Israel «Cachao» López', 'mambo y descarga', 'tumbao: no pisa el uno, se adelanta', { mid: 100, gate: 0.9, acc: '6050608060508070' }, '0-....5-....8---', '......5-....0---'),
    g('andy', 'Andy González', 'salsa de Nueva York', 'tumbao con apagadas y bajadas', { mid: 100, lag: 0.02, gate: 0.85, acc: '6050608060608070' }, '...x..5-..x.0---', '......5-..3-a---')
  ];
  const TICKS = p => { const o = []; for (let i = 0; i < p.length; i++) { const c = p[i]; if (c === '.' || c === '-') continue; let n = 1; while (p[i + n] === '-') n++; o.push([i * 12, n * 12, c]); } return o; };
  const iv = k => { const m = mod(k, 12); return k === 0 ? '0' : k >= 12 ? '8' : k === -5 ? 'q' : { 0: '0', 1: '2', 2: '2', 3: '3', 4: '3', 5: '4', 6: '4', 7: '5', 8: '6', 9: '6', 10: '7', 11: '7' }[m]; };
  // de los patrones con notas ([paso, dura, qué, fuerza]) salen también el acento y la duración del toque
  const derive = B => { const a = new Array(16).fill(0), n = new Array(16).fill(0); let gs = 0, gn = 0; for (const b of B) b.forEach((e, i) => { const s = Math.round(e[0] / 12) % 16, nx = b[i + 1]; a[s] += e[3] || 0.85; n[s]++; if (nx) { gs += cl(e[1] / Math.max(6, nx[0] - e[0]), 0.3, 1); gn++; } }); return { acc: a.map((v, i) => n[i] ? cl(Math.round((v / n[i] - 0.35) / 0.65 * 9), 1, 9) : i % 4 ? 5 : 7).join(''), gate: gn ? Math.round(gs / gn * 100) / 100 : 1 }; };
  const SWG = { blues: [0, 1], boombap: [0.5, 0, 0.03], reggae: [0, 0.3, 0.03], ska: [0, 0.2], house: [0.2, 0], ukg: [0.5, 0], amapiano: [0.3, 0], afro: [0.15, 0], funk: [0.15, 0], motown: [0.1, 0], bachata: [0, 0], trap: [0, 0], cumbia: [0.1, 0] };
  let cache = null; X.names = []; // [clave del generador, nombre], los pone la app
  function build() {
    const o = [['Post-punk y oscuros', POST], ['Punk y noise', PUNK], ['Soul, funk, reggae, jazz y latino', GRV]], C = { root: 33, tri: [33, 36, 40] }, seen = new Set();
    if (DH.bassBar) { const L = []; for (const [k, n] of X.names) { try { const B = [0, 1].map(b => DH.bassBar(k, C, C, 0, 9, () => 0.4, [[0, 2, 0], [2, 2, 1], [4, 2, 2], [6, 2, 4], [8, 4, 3], [12, 2, 2], [14, 2, 1]], 'Verso', b).sort((a, z) => a.t - z.t)), lo = Math.min(...B[0].map(e => e.p)); const r = B.map(b => b.map(e => [Math.round(e.t * Q), Math.max(6, Math.round(e.d * Q)), iv(e.p - (k === 'hook' ? B[0][0].p : 33)), e.v])); void lo; if (!r[0].length) continue; if (JSON.stringify(r[0]) === JSON.stringify(r[1])) r.pop(); L.push(Object.assign(g('k:' + k, n, 'patrón de DarkHead', '', { mid: 124 }), { r }, derive(r))); } catch (e) { console.warn('[DarkHead] groove', k, e); } } if (L.length) o.push(['Estilos de DarkHead', L]); }
    if (DH.RITMOS) o.push(['Otros géneros', Object.keys(DH.RITMOS).map(k => { const R = DH.RITMOS[k], s = SWG[k] || [0, 0], r = R.b.map(b => b.map(e => [Math.round(e[0] * 12), Math.max(6, Math.round(e[1] * 12)), e[2] === '-5' ? 'q' : e[2][0] === 'n' ? '0' : e[2], e[3]])); return Object.assign(g('x:' + k, R.n, 'género', R.t || '', { mid: R.mid, sw: s[0], sw8: s[1], lag: s[2] || 0 }), { r }, derive(r)); })]);
    o.forEach(([, L]) => L.forEach(x => { if (seen.has(x.id)) throw new Error('groove repetido ' + x.id); seen.add(x.id); if (typeof x.r[0] === 'string') x.r = x.r.map(TICKS); })); return o;
  }
  X.groups = () => cache || (cache = build()); X.get = id => { for (const [, L] of X.groups()) for (const x of L) if (x.id === id) return x; return null; };
  X.stretch = (z, bpm) => bpm && Math.abs(Math.log2(bpm / 2 / z.mid)) < Math.abs(Math.log2(bpm / z.mid)) - 0.02 ? 2 : 1;
  const evs = (P, b, f) => { const n = P.length; if (f === 1) return P[b % n]; const h = (b % 2) * 192; return P[Math.floor(b / 2) % n].map(x => [x[0] * 2 - h, x[1] * 2, ...x.slice(2)]).filter(x => x[0] >= 0 && x[0] < 192); };

  /* ---- el toque: se aplica a lo que suena ---- */
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, sw = (t, u, s) => { const k = Math.floor(t / u + 1e-9), x = t - k * u, h = u / 2; return k * u + (x < h ? x * (h + s) / h : h + s + (x - h) * (h - s) / h); };
  X.feel = (M, N) => {
    const z = M.g && X.get(M.g.id), a = z ? cl(M.g.amt / 100, 0, 1) : 0; if (!z || !a) return N; const f = M.g.f || 1, L = M.nb * M.bl / Q, B = M.bl / Q, tri = new Set(); M.ev.forEach(e => { if (e.t % 12 && e.t % 16 === 0) tri.add(Math.floor(e.t / Q)); });
    const warp = t => { if (tri.has(Math.floor(t + 1e-9))) return t; const s = z.sw * a / 12, s8 = z.sw8 * a / 6; if (f === 1) { if (s) t = sw(t, 0.5, s); if (s8) t = sw(t, 1, s8); } else if (s) t = sw(t, 1, s * 2); return t; }, S = N.slice().sort((x, y) => x.t - y.t);
    return S.map((n, i) => {
      const o = Object.assign({}, n), k = n.tb && n.tb[2] || '', e = n.t + n.d, b = n.t - Math.floor(n.t / B + 1e-9) * B, st = Math.round(b * 4 / f) % 16, nx = S[i + 1], tied = n.tb === 0 || (nx && nx.tb === 0 && nx.t < e + 0.01), T = Math.max(0, warp(n.t) + z.lag * a + (rnd(i) - 0.5) * 0.012 * a), E = Math.min(L, warp(e) + z.lag * a); let d = Math.max(0.06, E - T);
      if (!tied && !/[mxr^]/.test(k)) d = n.d <= 1 ? d * (1 - a + a * z.gate) : d - (1 - z.gate) * a * 0.5; const v = 0.3 + 0.7 * (+z.acc[st]) / 9; o.t = r6(Math.min(T, L - 0.02)); o.d = r6(Math.max(0.06, Math.min(d, L - o.t))); o.v = r6(cl(n.v * (1 - a) + a * (/x/.test(k) ? 0.22 + v * 0.3 : v + n.v - 0.8), 0.1, 1)); return o;
    }).sort((x, y) => x.t - y.t || x.p - y.p);
  };

  /* ---- el ritmo y los adornos ---- */
  const nk = n => n.map(z => z.s + ':' + z.f).join('+'), dead = e => e.n.length > 0 && e.n.every(z => z.x), cpn = n => n.map(z => Object.assign({}, z));
  // dónde se toca p cerca de donde está la mano
  const place = (p, at, open, cap) => { let b = null; open.forEach((o, s) => { const f = p - o - cap; if (f < 0 || f > 20) return; const q = Math.abs(f - at.f) + Math.abs(s - at.s) * 1.1 + (f === 0 ? -0.5 : 0); if (!b || q < b.q) b = { q, s, f }; }); return b && { s: b.s, f: b.f }; };
  const REL = { '2': 2, '3': 3, '4': 5, '5': 7, '6': 9, '7': 10, '8': 12, 'q': -5 };
  const orn = (tk, p, nx, key) => { const st = DH.SCALES[key.scale].st, ok = q => st.includes(mod(q - key.root, 12)); if (tk === 'a') { if (nx == null || nx === p) return p; const s = nx > p ? -1 : 1, d = [1, 2].map(k => nx + s * k); return ok(d[1]) && !ok(d[0]) ? d[1] : d[0]; } const q = p + REL[tk]; if (tk === '8') return q; if (!ok(p)) return tk === '5' || tk === 'q' ? q : p; return ok(q) ? q : ok(q + 1) ? q + 1 : ok(q - 1) ? q - 1 : q; };
  // notas del riff sobre los golpes: en orden, cada una cerca de donde estaba, y sin saltarse ninguna si caben
  function align(O, R) {
    const n = O.length, K = R.length, INF = 1e9, C = O.map(() => new Float64Array(K).fill(INF)), B = O.map(() => new Int16Array(K)), sk = R.map((r, i) => 30 + (i ? 0 : 60) + Math.min(48, r.w) / 4), P = [0]; sk.forEach((v, i) => P.push(P[i] + v)); const cost = (o, k) => o.fix != null ? (o.fix === k ? 0 : 4000) : o.t < R[k].a ? (R[k].a - o.t) / 6 : o.t >= R[k].z ? (o.t - R[k].z) / 9 + 0.5 : 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const c = cost(O[i], k); if (!i) { C[0][k] = c + P[k]; continue; } for (let j = 0; j <= k; j++) { const v = C[i - 1][j] + c + (k > j ? P[k] - P[j + 1] : 0); if (v < C[i][k]) { C[i][k] = v; B[i][k] = j; } } }
    let k = 0, best = INF; for (let j = 0; j < K; j++) { const v = C[n - 1][j] + P[K] - P[j + 1]; if (v < best) { best = v; k = j; } } const a = []; for (let i = n - 1; i >= 0; i--) { a[i] = k; k = B[i][k]; } return a;
  }
  X.sig = M => { let h = 5381; const s = JSON.stringify([M.bl, M.nb, M.ev]); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; };
  // el riff como estaba antes del groove, si no se ha tocado después
  X.base = M => { const o = JSON.parse(JSON.stringify(M)); if (o.g) { if (o.g.ev0 && o.g.sig === X.sig(M)) o.ev = JSON.parse(JSON.stringify(o.g.ev0)); delete o.g; } return o; };
  X.apply = (M0, o) => {
    // sin elegir velocidad: la que pide el tempo, salvo que así se pierda buena parte del riff
    if (!o.f && o.mode !== 't') { const z = X.get(o.id), f = z ? X.stretch(z, o.bpm) : 1, R = X.apply(M0, Object.assign({}, o, { f })); if (f === 1 || !(R.g && R.g.lost > R.g.ev0.length * 0.2)) return R; const R1 = X.apply(M0, Object.assign({}, o, { f: 1 })); return (R1.g.lost || 0) < R.g.lost ? R1 : R; }
    const z = X.get(o.id), M = X.base(M0); if (!z) return M; const amt = cl(Math.round(o.amt), 0, 100), f = o.f || X.stretch(z, o.bpm); M.g = { id: z.id, mode: o.mode, amt, f }; if (o.mode === 't' || !amt) return M; const ev0 = JSON.parse(JSON.stringify(M.ev)), open = o.open, cap = o.capo || 0, P = n => open[n.s] + cap + n.f, out = [], bt = Math.ceil(M.bl / Q);
    // con menos cantidad cambian menos pulsos: primero el último de cada compás; el uno, el último en cambiar
    const ord = bt === 4 ? [3, 1, 2, 0] : Array.from({ length: bt }, (_, i) => bt - 1 - i), use = new Set(ord.slice(0, Math.ceil(amt / 100 * bt))); const bars = []; let lost = 0; for (let b = 0; b < M.nb; b++) { const E = M.ev.filter(e => e.t >= b * M.bl && e.t < (b + 1) * M.bl).map(e => ({ t: e.t - b * M.bl, d: Math.min(e.d, (b + 1) * M.bl - e.t), n: e.n, k: e.k })), R = []; E.forEach(e => { if (dead(e)) return; const l = R[R.length - 1]; if (l && l.key === nk(e.n)) { l.z = e.t + e.d; l.w += e.d; e.run = R.length - 1; return; } R.push({ key: nk(e.n), n: e.n, k: e.k, a: e.t, z: e.t + e.d, w: e.d }); e.run = R.length - 1; }); bars.push({ E, R }); }
    for (let b = 0; b < M.nb; b++) {
      const { E, R } = bars[b], at = b * M.bl; if (!R.length) { out.push(...E.map(e => ({ t: at + e.t, d: e.d, n: cpn(e.n), k: e.k }))); continue; } const inU = t => use.has(Math.floor(t / Q)), pt = evs(z.r, b, f).filter(e => e[0] < M.bl && inU(e[0])), gh = pt.filter(e => e[2] === 'x'), O = pt.filter(e => e[2] !== 'x').map(e => ({ t: e[0], d: e[1], tk: e[2] })); E.forEach(e => { if (!inU(e.t) && !dead(e)) O.push({ t: e.t, d: e.d, tk: '0', fix: e.run, k: e.k }); });
      O.sort((x, y) => x.t - y.t); if (!O.length) { out.push(...E.map(e => ({ t: at + e.t, d: e.d, n: cpn(e.n), k: e.k }))); continue; } const A = align(O, R); lost += R.length - new Set(A).size; const next = k => k + 1 < R.length ? R[k + 1] : (bars[(b + 1) % M.nb].R[0] || null), H = [];
      O.forEach((q, i) => { const k = A[i], first = i === 0 || A[i - 1] !== k, r = R[k]; let n = cpn(r.n), K = q.k != null ? q.k : first ? r.k : r.k.replace(/[h/br]/g, ''); if (o.mode === 'a' && q.fix == null && !first && q.tk !== '0' && r.n.length === 1) { const p = P(r.n[0]), nx = next(k), w = orn(q.tk, p, nx ? P(nx.n[0]) : null, o.key); let s = place(w, r.n[0], open, cap); if (!s && w > p) s = place(w - 12, r.n[0], open, cap); if (s) { n = [s]; K = K.replace(/[h/br]/g, ''); } } H.push({ t: q.t, d: q.d, n, k: K }); });
      if (o.mode === 'a') gh.forEach(e => { if (H.some(h => h.t === e[0])) return; let l = null; H.forEach(h => { if (h.t < e[0] && (!l || h.t > l.t)) l = h; }); l = l || H[0]; H.push({ t: e[0], d: Math.min(12, e[1]), n: [{ s: l.n[0].s, f: l.n[0].f, x: true }], k: '' }); }); E.forEach(e => { if (dead(e) && !inU(e.t) && !H.some(h => h.t === e.t)) H.push({ t: e.t, d: e.d, n: cpn(e.n), k: e.k }); });
      H.sort((x, y) => x.t - y.t); H.forEach((h, i) => { h.d = Math.max(3, Math.min(h.d, (i + 1 < H.length ? H[i + 1].t : M.bl) - h.t)); if (h.d < 10) h.k = h.k.replace('b', ''); h.t += at; out.push(h); });
    }
    M.ev = out; M.g.ev0 = ev0; M.g.sig = X.sig(M); if (lost) M.g.lost = lost; return M;
  };
  // tono para los adornos: el de la canción si el riff cabe en él; si no, el que se saca del riff
  X.key = (N, bars, song) => { if (!N.length) return song; const st = DH.SCALES[song.scale].st, w = N.reduce((a, n) => a + n.d, 0) || 1, fit = N.reduce((a, n) => a + (st.includes(mod(n.p - song.root, 12)) ? n.d : 0), 0) / w; if (fit > 0.97 || !DH.riffSong) return song; const k = DH.riffSong.key(N, bars); return k && k.fit > fit + 0.02 ? { root: k.root, scale: k.scale } : song; };
})(typeof window !== 'undefined' ? window : globalThis);
