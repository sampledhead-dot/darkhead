/* DarkHead — bandas (26.12.100; ajustadas en la 26.12.101 y la 26.12.102 con 197 vídeos transcritos: rig rundowns, clases y entrevistas): un estilo por banda con su ritmo, bajo, guitarra, sintes, mezcla, voz y máster, y su cadena para el Move.
 * Salen de entrevistas y artículos sobre cómo tocaban y grababan (claude/DarkHead_investigacion_bandas_2.md en el proyecto). Son aproximaciones
 * para componer en ese estilo: no copian canciones, ni llevan sonidos de sus discos, y no están medidas contra las grabaciones. */
(function (G) {
  'use strict';
  const DH = G.DH, P = o => Object.assign({}, DH.FX0, o), F = DH.FXPRESETS, M = DH.MVFX;

  /* ---------------- sonidos de sinte (siempre al final: los proyectos guardan su número) ---------------- */
  DH.SYNTH_PRESETS.push(
    { name: 'Violín oscuro', role: 'lead', o: [['sawtooth', 0, -4, 0.5], ['sawtooth', 0, 5, 0.35]], f: ['lowpass', 2900, 2.2, 0.35, 0.4], fe: [0.12, 0.6, 0.7, 0.4], ae: [0.09, 0.3, 0.85, 0.3], ch: [0.35, 5.4, 0.35, 0.003], oct: 0, mono: true, glide: 0.05 },
    { name: 'Coro de sampler', role: 'pad', vox: true, o: [['sawtooth', 0, -7, 0.45], ['sawtooth', 0, 7, 0.45], ['triangle', -12, 0, 0.35]], f: ['lowpass', 1500, 1.4, 0.25, 0.2], fe: [0.25, 1, 0.8, 1], ae: [0.22, 0.6, 0.85, 1.1], ch: [0.7, 0.35, 0.8, 0.008], oct: 0 },
    { name: 'Órgano de terror', role: 'organo', org: [1, 0.35, 0.7, 0.1, 0.3], o: [], f: ['lowpass', 3400, 0.8, 0, 0], fe: [0, 1, 1, 1], ae: [0.008, 0.1, 1, 0.09], ch: [0.85, 6.2, 0.55, 0.003], oct: 0 },
    { name: 'Taladro', role: 'secuencia', noise: 1.4, o: [['sawtooth', 0, 0, 2.4], ['square', 0, 14, 1.6]], f: ['bandpass', 1100, 7, 1.6, 0.5], fe: [0.002, 0.22, 0.25, 0.1], ae: [0.001, 0.25, 0.5, 0.08], ch: [0.1, 0.5, 0.3, 0.004], oct: 0 },
    { name: 'Guitarra como chelo', role: 'cuerdas', o: [['sawtooth', 0, -3, 0.45], ['triangle', 0, 3, 0.4]], f: ['lowpass', 1500, 1, 0.3, 0.3], fe: [0.7, 1, 0.8, 0.8], ae: [0.65, 0.6, 0.9, 0.7], ch: [0.4, 0.6, 0.5, 0.006], oct: -1 },
    { name: 'Autoarpa', role: 'arpegio', fm: { ratio: 2, index: 1.8, dec: 0.18 }, o: [['triangle', 0, -5, 0.6], ['sawtooth', 12, 6, 0.16]], f: ['lowpass', 5200, 0.8, 0.8, 0.3], fe: [0.001, 0.5, 0.2, 0.4], ae: [0.002, 1.3, 0.05, 0.9], ch: [0.4, 0.7, 0.4, 0.008], oct: 0 },
    { name: 'Vibráfono', role: 'marimba', fm: { ratio: 4, index: 0.9, dec: 0.35 }, o: [['sine', 0, 0, 0.9]], f: ['lowpass', 6500, 0.5, 0, 0], fe: [0, 1, 1, 1], ae: [0.002, 1.9, 0, 1.2], ch: [0.5, 5.2, 0.3, 0.004], oct: 0 },
    { name: 'Piano destripado', role: 'piano', fm: { ratio: 1.01, index: 2.6, dec: 0.3 }, o: [['triangle', 0, -9, 0.6], ['sawtooth', 0, 11, 0.22], ['sine', -12, 0, 0.35]], f: ['lowpass', 2300, 1.2, 1.4, 0.4], fe: [0.001, 0.5, 0.05, 0.4], ae: [0.002, 1.5, 0, 0.5], ch: [0.25, 0.3, 0.3, 0.011], oct: -1 },
    { name: 'Punteo con chorus', role: 'secuencia', o: [['square', 0, 0, 0.5], ['sawtooth', 0, -7, 0.35]], f: ['lowpass', 620, 5, 2.6, 0.6], fe: [0.001, 0.16, 0.05, 0.1], ae: [0.001, 0.2, 0.12, 0.12], ch: [0.55, 0.8, 0.8, 0.009], oct: 0 },
    { name: 'Secuencia de modular', role: 'secuencia', o: [['square', 0, 0, 0.5], ['square', 12, 3, 0.28], ['square', 19, -2, 0.14]], f: ['lowpass', 520, 4, 2.8, 0.7], fe: [0.001, 0.1, 0.02, 0.05], ae: [0.001, 0.11, 0.04, 0.05], ch: [0, 0.5, 0.3, 0.004], oct: -1 },
    { name: 'Supersierra', role: 'pad', o: [['sawtooth', 0, -19, 0.26], ['sawtooth', 0, -8, 0.3], ['sawtooth', 0, 0, 0.36], ['sawtooth', 0, 9, 0.3], ['sawtooth', 0, 21, 0.26]], f: ['lowpass', 2100, 0.9, 0.5, 0.35], fe: [0.5, 1.2, 0.7, 1], ae: [0.28, 0.6, 0.85, 1.2], ch: [0.35, 0.4, 0.5, 0.006], oct: 0 }
  );

  /* ---------------- cadenas del rack ---------------- */
  const g = ['gtr', 'loop'], gs = ['gtr', 'loop', 'synth', 'keys'], d = ['drums', 'pads'], b = ['bass', 'loop'], v = ['voz'], s = ['synth', 'keys', 'loop'], de = ['dees', { f: 6500, th: -32, am: 0.6 }];
  DH.RACKPRESETS.push(
    ['Siouxsie · Fuzz, flanger y combo', g, [['muff', { sus: 0.22, tone: 0.62, mix: 0.75 }], ['flan', { m: 0, r: 0.22, dep: 0.75, fb: 0.55, mix: 0.45 }], ['amp', { k: 2, g: 0.2, mic: 0.45, vol: 1 }]]],
    ['Killing Joke · Dos amplis y 132 ms', g, [['taps', { n: 3, t: 130, g: 1.98, w: 0.2, dec: 0.5, mix: 0.32 }], ['dbl', { tl: 18, tr: 24, c: 6, mix: 0.45 }], ['amp', { k: 2, g: 0.38, mic: 0.5, vol: 0 }]]],
    ['Bunnymen · Combo limpio y eco de cinta', g, [['amp', { k: 2, g: 0.1, mic: 0.5, vol: 2 }], ['taps', { n: 3, t: 210, g: 1.98, w: 0.5, dec: 0.45, mix: 0.28 }], ['tape', { n: 1, wow: 0.35, sat: 0.2, his: 0, mix: 0.6 }]]],
    ['Bunnymen · Cinta acelerada (doble toma)', gs, [['dbl', { tl: 14, tr: 24, c: 16, mix: 0.5 }], ['amp', { k: 2, g: 0.12, mic: 0.5, vol: 1.5 }]]],
    ['Bunnymen · Notas al revés', gs, [['nolin', { m: 1, t: 420, pre: 0, lp: 7000, mix: 0.8 }], ['amp', { k: 2, g: 0.1, mic: 0.4, vol: 2 }]]],
    ['Cramps · Trémolo, combo y slap', g, [['taps', { n: 1, t: 118, w: 0, dec: 0.3, mix: 0.22 }], ['amp', { k: 2, g: 0.45, mic: 0.55, vol: -1 }], ['trem', { s: 0, r: 5.6, dep: 0.5, sq: 0.1 }]]],
    ['Cramps · Fuzz de sierra', g, [['muff', { sus: 0.45, tone: 0.85 }], ['amp', { k: 2, g: 0.35, mic: 0.5, vol: -1 }], ['trem', { s: 0, r: 5.6, dep: 0.4, sq: 0.1 }]]],
    ['Bad Seeds · Arañazo', g, [['amp', { k: 2, g: 0.5, mic: 0.3, vol: -1 }], ['nolin', { m: 0, t: 380, lp: 5000, hp: 200, mix: 0.4 }]]],
    ['Bad Seeds · Piano por un ampli', s, [['amp', { k: 2, g: 0.25, mic: 0.3, mix: 0.5 }]]],
    ['Pixies · Solista', g, [['amp', { k: 1, g: 0.5, mic: 0.6, vol: -2 }], ['dbl', { tl: 8, tr: 13, c: 4, mix: 0.2 }]]],
    ['Misfits · Sierra', g, [['muff', { sus: 0.35, tone: 0.6, vol: -2 }], ['amp', { k: 1, g: 0.7, mic: 0.55, vol: -3 }], ['dbl', { tl: 20, tr: 27, c: 2, mix: 0.35 }]]],
    ['Christian Death · Flanger en espiral', g, [['muff', { sus: 0.18, tone: 0.6, mix: 0.7 }], ['flan', { m: 0, r: 0.14, dep: 0.95, fb: 0.72, mix: 0.5 }], ['amp', { k: 2, g: 0.3, mic: 0.45, vol: 0 }]]],
    ['TAB · Muro con melodía', g, [['inf', { dec: 3, lp: 6000, mix: 0.25 }], ['muff', { sus: 0.7, tone: 0.55 }], ['amp', { k: 1, g: 0.3, mic: 0.5 }], ['dbl', { tl: 12, tr: 21, c: 9, mix: 0.4 }]]],
    ['Frustration · Taladro', s, [['amp', { k: 1, g: 0.55, mic: 0.6, mix: 0.7, vol: -2 }], ['ring', { m: 2, f: 74, w: 0, mix: 0.18 }]]],
    ['Depeche Mode · Muestreador', gs, [['lofi', { b: 10, sr: 27700, mix: 0.8 }], ['dbl', { tl: 11, tr: 18, c: 5, mix: 0.3 }]]],
    ['Depeche Mode · Sinte por un ampli en la sala', s, [['amp', { k: 1, g: 0.3, mic: 0.25, mix: 0.45 }], ['taps', { n: 4, t: 14, g: 1.5, w: 0.9, dec: 0.3, mix: 0.2 }]]],
    ['Depeche Mode · Trémolo y muelle', g, [['amp', { k: 2, g: 0.4, mic: 0.5, vol: 0 }], ['trem', { s: 0, r: 5, dep: 0.35, sq: 0 }]]],
    ['Bad Seeds · Eco que tiembla', g, [['amp', { k: 2, g: 0.45, mic: 0.4, vol: -1 }], ['taps', { n: 3, t: 268, g: 1.98, w: 0.5, dec: 0.5, mix: 0.28 }], ['tape', { n: 1, wow: 0.35, sat: 0.2, his: 0, mix: 0.5 }]]],
    ['Drone · Fuzz cortado y eco de cinta', g, [['muff', { sus: 0.5, tone: 0.58, mix: 0.85 }], ['taps', { n: 5, t: 330, g: 1.99, w: 0.5, dec: 0.4, mix: 0.3 }], ['tape', { n: 1, wow: 0.3, sat: 0.25, his: 0, mix: 0.5 }], ['amp', { k: 2, g: 0.3, mic: 0.45, vol: -1 }], ['trem', { s: 3, dep: 0.65, sq: 0.5 }]]],
    ['Drone · Bajo: ancla limpia y fuzz', b, [['muff', { sus: 0.4, tone: 0.45, mix: 0.45, low: 200 }], ['taps', { n: 3, t: 330, g: 1.99, w: 0.3, dec: 0.5, mix: 0.14 }]]],
    ['Drone · Sinte que no se apaga', s, [['muff', { sus: 0.22, tone: 0.5, mix: 0.4, low: 180 }], ['inf', { dec: 7, sz: 1.2, lp: 3500, mix: 0.3 }], ['trem', { s: 1, dep: 0.25, sq: 0 }]]],
    ['Batería · Bombo seco y eco metálico', d, [['muff', { sus: 0.15, tone: 0.6, mix: 0.3, low: 200 }], ['ring', { m: 2, f: 410, w: 0, mix: 0.08 }]]],
    ['IAMX · Sucio y ancho', s, [['muff', { sus: 0.2, tone: 0.6, mix: 0.45, low: 120 }], ['dbl', { tl: 13, tr: 22, c: 10, mix: 0.45 }]]],
    ['Batería · Caja de ritmos por un ampli', d, [['amp', { k: 2, g: 0.32, mic: 0.7, mix: 0.55 }], ['taps', { n: 2, t: 95, g: 1.6, w: 0.4, dec: 0.35, mix: 0.16 }]]],
    ['Batería · Micros de sala', d, [['taps', { n: 5, t: 9, g: 1.42, w: 0.9, dec: 0.3, mix: 0.26 }], ['comp3', { n: 1, th: -30, ra: 8, a: 2, r: 140, mk: 12, mix: 0.3 }]]],
    ['Batería · Toms y sala aplastada', d, [['comp3', { n: 2, th: -32, ra: 12, a: 1, r: 160, mk: 14, mix: 0.45 }], ['nolin', { t: 260, lp: 7000, mix: 0.25 }]]],
    ['Voz · doblada y placa', v, [de, ['dbl', { tl: 21, tr: 32, c: 9, mix: 0.4, low: 160 }], ['taps', { n: 1, t: 125, w: 0, dec: 0.3, mix: 0.24 }], ['inf', { dec: 1.6, sz: 0.7, lp: 7000, mix: 0.18 }]]],
    ['Voz · slap de los 50', v, [['amp', { k: 2, g: 0.18, mic: 0.7, mix: 0.4 }], ['taps', { n: 1, t: 122, w: 0, dec: 0.3, mix: 0.4 }]]],
    ['Voz · por un ampli', v, [['amp', { k: 1, g: 0.65, mic: 0.5, mix: 0.85, vol: 0 }]]],
    ['Voz · en octavas', v, [de, ['oct', { up: 0.12, dry: 0.85, sub: 0.45, det: 1, tone: 0.5 }], ['dbl', { tl: 16, tr: 25, c: 7, mix: 0.3, low: 160 }]]],
    ['Voz · rota con octava', v, [de, ['oct', { up: 0, dry: 0.9, sub: 0.25, det: 1, tone: 0.5 }], ['amp', { k: 4, g: 0.35, mix: 0.15 }], ['dbl', { tl: 17, tr: 26, c: 8, mix: 0.35, low: 180 }]]],
    ['McGeoch · Jazz Chorus y Marshall', g, [['flan', { m: 0, r: 0.3, dep: 0.7, fb: 0.5, mix: 0.4 }], ['dbl', { tl: 9, tr: 15, c: 8, mix: 0.35 }], ['amp', { k: 1, g: 0.3, mic: 0.5, mix: 0.35, vol: 0 }]]],
    ['Pixies · Ampli en el baño', g, [['amp', { k: 1, g: 0.55, mic: 0.6, vol: -2 }], ['taps', { n: 5, t: 11, g: 1.55, w: 0.9, dec: 0.25, mix: 0.36 }]]],
    ['TAB · Fuzz con octava', g, [['oct', { up: 0.35, dry: 0.8, sub: 0, det: 1, tone: 0.6 }], ['muff', { sus: 0.78, tone: 0.62 }], ['amp', { k: 1, g: 0.3, mic: 0.5 }]]],
    ['TAB · Bajo partido en dos', b, [['muff', { sus: 0.5, tone: 0.5, mix: 0.6, low: 180 }], ['amp', { k: 0, g: 0.4, mic: 0.5, mix: 0.5 }]]],
    ['Misfits · Bajo de medios', b, [['muff', { sus: 0.4, tone: 0.42, mix: 0.7 }], ['amp', { k: 0, g: 0.55, mic: 0.5, mix: 0.7, vol: -2 }]]],
    ['Killing Joke · Teclado quemado', s, [['muff', { sus: 0.4, tone: 0.55, mix: 0.6, low: 140 }]]],
    ['Depeche Mode · Flanger y eco', g, [['amp', { k: 2, g: 0.14, mic: 0.5, vol: 1.5 }], ['flan', { m: 0, r: 0.2, dep: 0.6, fb: 0.4, mix: 0.36 }]]],
    ['Black Angels · Fuzz de una nota', g, [['muff', { sus: 0.62, tone: 0.74, low: 160 }], ['amp', { k: 2, g: 0.25, mic: 0.5, vol: 0 }]]],
    ['Batería · Bombo que gruñe', d, [['amp', { k: 0, g: 0.6, mic: 0.3, mix: 0.28 }]]],
    ['Voz · susurro', v, [de, ['comp3', { n: 2, th: -30, ra: 5, a: 2, r: 120, mk: 9 }], ['dbl', { tl: 15, tr: 23, c: 6, mix: 0.3, low: 180 }]]]
  );

  /* ---------------- efectos por instrumento ---------------- */
  Object.assign(F.drums, {
    'Siouxsie · Toms y sala, sin platos': P({ hp: 30, lo: 2, mid: -2, midF: 400, hi: -1, comp: 0.35, rev: 0.2, rk: 'Batería · Toms y sala aplastada' }),
    'Cold wave · Reverb solo en la caja': P({ hp: 45, lo: 1, mid: -2, midF: 400, hi: -2, comp: 0.4, drive: 0.15, piece: { snare: { rev: 0.45 }, rim: { rev: 0.45 } } }),
    'Killing Joke · Tambores de guerra': P({ hp: 30, lo: 3, mid: -1.5, midF: 400, hi: 1.5, comp: 0.6, drive: 0.22, rev: 0.26 }),
    'Bunnymen · Seca y con aire': P({ hp: 35, lo: 1, mid: -2, midF: 600, hi: 2.5, comp: 0.35, rev: 0.28 }),
    'Bad Seeds · Golpe y madera': P({ hp: 28, lo: 3, mid: 1, midF: 250, hi: -2, comp: 0.35, drive: 0.1, rev: 0.3 }),
    'Bad Seeds · Bombo que gruñe': P({ hp: 28, lo: 2, mid: 0.5, midF: 250, hi: -1.5, comp: 0.3, rev: 0.26, rk: 'Batería · Bombo que gruñe' }),
    'Depeche Mode · Pisotones en la escalera': P({ hp: 30, lo: 2, mid: -1, midF: 400, hi: 0.5, comp: 0.5, drive: 0.12, piece: { kick: { rev: 0.4 }, snare: { rev: 0.45 }, tom: { rev: 0.5 }, floor: { rev: 0.5 } } }),
    'Cramps · Sótano': P({ hp: 60, lo: 1, mid: 2.5, midF: 800, hi: -3.5, comp: 0.5, drive: 0.28, rev: 0.22 }),
    'Misfits · Maqueta rabiosa': P({ hp: 45, lo: 1, mid: 2, midF: 1200, hi: 1, comp: 0.75, drive: 0.4, rev: 0.16 }),
    'Alien Sex Fiend · Caja de ritmos por un ampli': P({ hp: 35, lo: 1.5, mid: 1, midF: 800, hi: -0.5, comp: 0.45, dly: 0.14, rev: 0.14, rk: 'Batería · Caja de ritmos por un ampli' }),
    'Black Angel · Caja de ritmos en catedral': P({ hp: 30, lo: 2.5, mid: -3, midF: 400, hi: 3, comp: 0.6, drive: 0.1, piece: { snare: { rev: 0.6 }, tom: { rev: 0.45 }, floor: { rev: 0.45 }, rim: { rev: 0.35 } } }),
    'Boy Harsher · Recortada': P({ hp: 38, lo: 2.5, mid: -3, midF: 400, hi: 0.5, comp: 0.7, drive: 0.35, piece: { snare: { rev: 0.35 }, rim: { rev: 0.35 } } }),
    'IAMX · Cabaret': P({ hp: 35, lo: 2, mid: -2, midF: 400, hi: 3, comp: 0.7, drive: 0.32, rev: 0.12 }),
    'Depeche Mode · Chapa sampleada': P({ hp: 32, lo: 2, mid: -1.5, midF: 400, hi: 1.5, comp: 0.45, rk: 'Batería · Muestreador de 12 bits', piece: { snare: { rev: 0.4 }, rim: { rev: 0.5 }, tom: { rev: 0.35 } } }),
    'Pixies · Micros de sala': P({ hp: 28, lo: 1.5, mid: -1, midF: 400, hi: 1, comp: 0.12, rev: 0.05, rk: 'Batería · Micros de sala' }),
    'Motorik · Fija y seca': P({ hp: 35, lo: 1.5, mid: -1.5, midF: 400, hi: 1, comp: 0.6, drive: 0.2, rev: 0.08 }),
    'Black Angels · Primitiva': P({ hp: 32, lo: 2, mid: 1, midF: 800, hi: -1.5, comp: 0.55, drive: 0.2, rev: 0.12 }),
    'TAB · Mi catedral (poca compresión)': P({ hp: 30, lo: 1.5, mid: -1, midF: 500, hi: -0.5, comp: 0.18, rev: 0.13 }),
    'Bunnymen · Escobillas': P({ hp: 38, lo: 0.5, mid: -1.5, midF: 500, hi: 2, comp: 0.22, rev: 0.3 }),
    'Depeche Mode · Caja con ruido': P({ hp: 32, lo: 2, mid: -1.5, midF: 400, hi: 1, comp: 0.45, rk: 'Batería · Muestreador de 12 bits', piece: { snare: { rev: 0.5 }, rim: { rev: 0.5 }, tom: { rev: 0.35 } } }),
    'Industrial · Bombo seco y eco metálico': P({ hp: 32, lo: 2, mid: -1, midF: 400, hi: 1, comp: 0.5, drive: 0.1, rk: 'Batería · Bombo seco y eco metálico', piece: { snare: { dly: 0.25, rev: 0.35 }, rim: { dly: 0.4, rev: 0.4 }, hatc: { dly: 0.12 }, tom: { rev: 0.3 } } }),
    'TAB · Dentro del muro': P({ hp: 32, lo: 2, mid: 1.5, midF: 1200, hi: 1, comp: 0.75, drive: 0.35, rev: 0.22 })
  });
  Object.assign(F.bass, {
    'Siouxsie · Severin (lleva el tema)': P({ hp: 45, lo: 0, mid: 3, midF: 800, hi: 2, comp: 0.5, drive: 0.12, mod: 'flanger', modAmt: 0.28, rev: 0.06, xo: 150 }),
    'Lebanon Hanover · Gancho hondo': P({ hp: 35, lo: 2, mid: 3, midF: 1200, hi: 0, comp: 0.55, drive: 0.14, mod: 'chorus', modAmt: 0.45, rev: 0.1, xo: 150 }),
    'Killing Joke · Bajo de asalto': P({ hp: 38, lo: 1.5, mid: 2, midF: 800, hi: 1, comp: 0.65, drive: 0.35, xo: 150 }),
    'Bunnymen · Granito': P({ hp: 40, lo: 1, mid: 2.5, midF: 600, hi: 1.5, comp: 0.6, drive: 0.08, rev: 0.05, xo: 150 }),
    'Bad Seeds · Cuerda y madera': P({ hp: 32, lo: 2.5, mid: 1, midF: 400, hi: -2, comp: 0.55, drive: 0.14 }),
    'Boy Harsher · Punteo delante': P({ hp: 35, lo: 2.5, mid: 1.5, midF: 800, hi: 0, comp: 0.6, drive: 0.24, mod: 'chorus', modAmt: 0.25, xo: 180, duck: 0.35 }),
    'Alien Sex Fiend · Bajo de sinte barato': P({ hp: 35, lo: 2, mid: 2, midF: 600, hi: -1, comp: 0.55, drive: 0.3, dly: 0.08, xo: 150 }),
    'Black Angel · En cada golpe': P({ hp: 42, lo: 1, mid: 2.5, midF: 1200, hi: 2, comp: 0.7, drive: 0.2, mod: 'chorus', modAmt: 0.25, xo: 150 }),
    'Mouth Ulcers · Trueno': P({ hp: 35, lo: 2, mid: 2, midF: 800, hi: 1.5, comp: 0.65, drive: 0.25, mod: 'chorus', modAmt: 0.25, rev: 0.05, xo: 150 }),
    'IAMX · Sierra gorda': P({ hp: 32, lo: 2, mid: 1, midF: 800, hi: 1, comp: 0.65, drive: 0.4, xo: 160, duck: 0.35 }),
    'Bande-son · Secuencia que respira': P({ hp: 32, lo: 2, mid: 1, midF: 600, hi: 0, comp: 0.55, drive: 0.12, mod: 'chorus', modAmt: 0.35, xo: 150, duck: 0.3 }),
    'Black Angels · Cuerdas muertas por un válvulas': P({ hp: 34, lo: 2, mid: 1.5, midF: 400, hi: -3, comp: 0.5, drive: 0.24, rev: 0.12, xo: 120 }),
    'Drone · Ancla limpia y fuzz': P({ hp: 34, lo: 1.5, mid: 1.5, midF: 800, hi: -0.5, comp: 0.5, rev: 0.08, rk: 'Drone · Bajo: ancla limpia y fuzz', xo: 150, duck: 0.25 }),
    'Depeche Mode · Modular': P({ hp: 32, lo: 2, mid: 0.5, midF: 600, hi: 0.5, comp: 0.5, drive: 0.1, dly: 0.07, xo: 150 }),
    'SH-101 · Cuadrada con mordida': P({ hp: 32, lo: 2, mid: 2, midF: 1000, hi: 0.5, comp: 0.5, drive: 0.3, xo: 160, duck: 0.25, lv: { DriveAmount: 0.1, DriveType: 1, CrunchAmount: 0.25, TransientShaping: 0.2, BoomAmount: 0.12, BoomDecay: 0.2, BoomFrequency: 50 } }),
    'Misfits · Medios y distorsión': P({ hp: 70, lo: -4, mid: 4, midF: 700, hi: -3, comp: 0.6, rk: 'Misfits · Bajo de medios' }),
    'TAB · Partido en dos amplis': P({ hp: 34, lo: 2, mid: 1.5, midF: 1200, hi: 0, comp: 0.6, rk: 'TAB · Bajo partido en dos' }),
    'Pixies · Púa de metal': P({ hp: 40, lo: 1, mid: 2, midF: 1200, hi: 1.5, comp: 0.4, drive: 0.12 })
  });
  Object.assign(F.synth, {
    'Killing Joke · Teclado quemado': P({ hp: 120, mid: 2, midF: 1200, hi: 0.5, comp: 0.3, rev: 0.42, rk: 'Killing Joke · Teclado quemado' }),
    'Columpio Asesino · Atmósfera': P({ hp: 120, mid: -1, midF: 500, hi: 1, comp: 0.2, mod: 'chorus', modAmt: 0.45, dly: 0.12, rev: 0.42 }),
    'Depeche Mode · Muestreador': P({ hp: 100, mid: -1, midF: 400, hi: 0.5, comp: 0.2, dly: 0.15, rev: 0.3, rk: 'Depeche Mode · Muestreador' }),
    'Depeche Mode · Sinte por un ampli en la sala': P({ hp: 90, mid: 1, midF: 1200, hi: 0, comp: 0.35, rev: 0.12, rk: 'Depeche Mode · Sinte por un ampli en la sala' }),
    'Drone · Zumbido que no se apaga': P({ hp: 70, mid: 1, midF: 600, hi: -2, comp: 0.35, rk: 'Drone · Sinte que no se apaga', duck: 0.2 }),
    'Boy Harsher · Colchón oscuro': P({ hp: 110, hi: -3, comp: 0.2, mod: 'chorus', modAmt: 0.55, rev: 0.3 }),
    'IAMX · Sucio y ancho': P({ hp: 110, mid: 1, midF: 1200, hi: 2, comp: 0.4, dly: 0.15, rev: 0.15, rk: 'IAMX · Sucio y ancho' }),
    'Frustration · Taladro': P({ hp: 140, mid: 2, midF: 1200, hi: 1, comp: 0.4, rev: 0.06, rk: 'Frustration · Taladro' }),
    'Alien Sex Fiend · Terror barato': P({ hp: 130, mid: 2, midF: 1200, hi: -1, drive: 0.25, mod: 'flanger', modAmt: 0.35, dly: 0.3, rev: 0.25 }),
    'Bande-son · Violín en la cripta': P({ hp: 180, mid: 1, midF: 1200, hi: 1, comp: 0.35, dly: 0.2, rev: 0.45 }),
    'Bad Seeds · Piano por un ampli': P({ hp: 70, lo: 1, mid: 1, midF: 400, hi: -1, comp: 0.4, rev: 0.25, rk: 'Bad Seeds · Piano por un ampli' }),
    'Bunnymen · Cuerdas de fondo': P({ hp: 130, lo: -1, hi: 1.5, comp: 0.2, mod: 'chorus', modAmt: 0.25, rev: 0.45 }),
    'Past Self · Niebla': P({ hp: 130, hi: 1, mod: 'ensemble', modAmt: 0.6, dly: 0.2, rev: 0.55 })
  });
  Object.assign(F.gtr, {
    'Depeche Mode · Flanger y eco': P({ hp: 110, mid: -0.5, midF: 500, hi: 1.5, comp: 0.35, dly: 0.24, rev: 0.22, rk: 'Depeche Mode · Flanger y eco' }),
    'Black Angels · Solo de una nota': P({ hp: 150, lo: -2, mid: 2, midF: 2000, hi: 0.5, comp: 0.2, rev: 0.45, rk: 'Black Angels · Fuzz de una nota' }),
    'Siouxsie · Fuzz y flanger': P({ hp: 100, mid: -1, midF: 400, hi: 2, comp: 0.3, dly: 0.14, rev: 0.25, rk: 'Siouxsie · Fuzz, flanger y combo' }),
    'McGeoch · Jazz Chorus y Marshall': P({ hp: 110, mid: -1, midF: 400, hi: 2.5, comp: 0.35, dly: 0.2, rev: 0.2, rk: 'McGeoch · Jazz Chorus y Marshall' }),
    'Pixies · Ampli en el baño': P({ hp: 100, mid: 1.5, midF: 1200, hi: 1.5, comp: 0.3, rev: 0.06, rk: 'Pixies · Ampli en el baño' }),
    'TAB · Fuzz con octava': P({ hp: 110, mid: 1.5, midF: 2000, hi: 0.5, comp: 0.2, rev: 0.12, rk: 'TAB · Fuzz con octava' }),
    'Lebanon Hanover · Flanger frío': P({ hp: 120, lo: -2, hi: 1, comp: 0.35, mod: 'flanger', modAmt: 0.4, dly: 0.18, rev: 0.25, rk: 'Guitarra · combo limpio' }),
    'Killing Joke · Dos amplis y 132 ms': P({ hp: 90, mid: 1, midF: 800, hi: 1, comp: 0.35, rev: 0.12, rk: 'Killing Joke · Dos amplis y 132 ms' }),
    'Bunnymen · Telecaster y eco de cinta': P({ hp: 100, mid: -1, midF: 400, hi: 2, comp: 0.35, rev: 0.32, rk: 'Bunnymen · Combo limpio y eco de cinta' }),
    'Bunnymen · Doble toma (cinta)': P({ hp: 100, hi: 1.5, comp: 0.35, dly: 0.15, rev: 0.25, rk: 'Bunnymen · Cinta acelerada (doble toma)' }),
    'Bunnymen · Notas al revés': P({ hp: 110, hi: 0.5, comp: 0.3, dly: 0.25, rev: 0.3, rk: 'Bunnymen · Notas al revés' }),
    'Cramps · Trémolo y slap': P({ hp: 90, mid: 1, midF: 1200, hi: 3, comp: 0.3, rev: 0.2, rk: 'Cramps · Trémolo, combo y slap' }),
    'Cramps · Fuzz de sierra': P({ hp: 150, lo: -3, mid: 2, midF: 2000, hi: 2.5, comp: 0.25, rev: 0.16, rk: 'Cramps · Fuzz de sierra' }),
    'Bad Seeds · Arañazo': P({ hp: 130, mid: 2, midF: 2000, hi: 0.5, comp: 0.25, rev: 0.22, rk: 'Bad Seeds · Arañazo' }),
    'Bad Seeds · Eco que tiembla': P({ hp: 110, mid: 1, midF: 1200, hi: 0, comp: 0.3, rev: 0.32, rk: 'Bad Seeds · Eco que tiembla' }),
    'Depeche Mode · Trémolo y muelle': P({ hp: 90, mid: 1, midF: 1200, hi: 1, comp: 0.35, dly: 0.1, rev: 0.28, rk: 'Depeche Mode · Trémolo y muelle' }),
    'Black Angels · Fuzz cortado y eco de cinta': P({ hp: 90, mid: 1.5, midF: 2000, hi: 0.5, comp: 0.3, rev: 0.32, rk: 'Drone · Fuzz cortado y eco de cinta' }),
    'Pixies · Solista': P({ hp: 90, mid: 2, midF: 800, hi: 1, comp: 0.3, rev: 0.05, rk: 'Pixies · Solista' }),
    'Pixies · Rítmica al frente': P({ hp: 90, mid: 1, midF: 2000, hi: 1, comp: 0.45, rev: 0.04, rk: 'Guitarra · combo roto' }),
    'Misfits · Sierra': P({ hp: 90, lo: 2, mid: -3.5, midF: 600, hi: 3, comp: 0.3, rev: 0.1, rk: 'Misfits · Sierra' }),
    'Christian Death · Flanger en espiral': P({ hp: 100, hi: 1.5, comp: 0.35, dly: 0.2, rev: 0.32, rk: 'Christian Death · Flanger en espiral' }),
    'Black Angel · Acordes que suenan': P({ hp: 110, mid: -1.5, midF: 400, hi: 2.5, comp: 0.45, mod: 'chorus', modAmt: 0.45, dly: 0.28, rev: 0.4, rk: 'Guitarra · combo limpio' }),
    'Mouth Ulcers · Alambre': P({ hp: 130, lo: -2, mid: 1.5, midF: 2000, hi: 2.5, comp: 0.4, mod: 'chorus', modAmt: 0.25, dly: 0.15, rev: 0.22, rk: 'Guitarra · combo limpio' }),
    'Past Self · Brillo con mucha reverb': P({ hp: 120, hi: 2, comp: 0.45, mod: 'chorus', modAmt: 0.5, dly: 0.28, rev: 0.55, rk: 'Guitarra · combo limpio' }),
    'Frustration · Cortante': P({ hp: 130, lo: -2, mid: 3, midF: 2000, hi: 1, comp: 0.35, rev: 0.08, rk: 'Guitarra · combo roto' }),
    'TAB · Muro con melodía': P({ hp: 85, mid: 1.5, midF: 1200, hi: 1, comp: 0.25, rev: 0.22, rk: 'TAB · Muro con melodía' }),
    'Columpio Asesino · Fuzz hipnótico': P({ hp: 100, mid: 2.5, midF: 800, hi: 0, comp: 0.35, dly: 0.24, rev: 0.16, rk: 'Guitarra · fuzz y 4x12' })
  });
  Object.assign(F.voz, {
    'Siouxsie · Fría con eco': P({ hp: 140, mid: 1, midF: 2000, hi: 1.5, comp: 0.5, dly: 0.25, rev: 0.25, rk: 'Voz · de-esser' }),
    'Misfits · Doblada y placa': P({ hp: 110, mid: 1.5, midF: 1200, comp: 0.6, drive: 0.12, rev: 0.12, rk: 'Voz · doblada y placa' }),
    'Cramps · Slap de los 50': P({ hp: 150, mid: 2, midF: 1200, hi: -1, comp: 0.55, rev: 0.12, rk: 'Voz · slap de los 50' }),
    'Bad Seeds · Predicador': P({ hp: 85, lo: 1.5, mid: 1, midF: 2000, comp: 0.6, rev: 0.12, rk: 'Voz · de-esser' }),
    'Pixies · Seca, casi sin eco': P({ hp: 130, mid: 1, midF: 2000, hi: 1, comp: 0.55, rev: 0.07, rk: 'Voz · de-esser' }),
    'Black Angels · Por un ampli pequeño': P({ hp: 140, mid: 2, midF: 1200, hi: -1.5, comp: 0.55, dly: 0.22, rev: 0.18, rk: 'Voz · por un ampli' }),
    'Pixies · Por un ampli': P({ hp: 160, comp: 0.5, rev: 0.05, rk: 'Voz · por un ampli' }),
    'Depeche Mode · Barítono limpio': P({ hp: 90, lo: 1, mid: -1.5, midF: 400, hi: 2, comp: 0.55, dly: 0.16, rev: 0.18, rk: 'Voz · de-esser' }),
    'Depeche Mode · Con puerta, en la sala de control': P({ hp: 110, lo: 0.5, mid: 1.5, midF: 3000, hi: 1, comp: 0.65, dly: 0.12, rev: 0.12, rk: 'Voz · de-esser' }),
    'Black Angel · En octavas': P({ hp: 80, lo: 1, comp: 0.55, dly: 0.12, rev: 0.35, rk: 'Voz · en octavas' }),
    'Boy Harsher · Susurro': P({ hp: 130, mid: 1, midF: 3000, hi: 1, comp: 0.5, dly: 0.3, rev: 0.14, rk: 'Voz · susurro' }),
    'IAMX · Rota y doblada': P({ hp: 130, mid: 1.5, midF: 2000, hi: 1.5, comp: 0.7, drive: 0.18, dly: 0.2, rev: 0.2, rk: 'Voz · rota con octava' }),
    'Alien Sex Fiend · Cripta con eco': P({ hp: 170, mid: 2, midF: 1200, hi: -1, comp: 0.55, drive: 0.25, dly: 0.42, rev: 0.2, rk: 'Voz · slap' }),
    'TAB · Enterrada en el muro': P({ hp: 160, hi: 1, comp: 0.6, drive: 0.15, mod: 'chorus', modAmt: 0.25, dly: 0.12, rev: 0.4, rk: 'Voz · doblada' })
  });

  // compensación de volumen, medida con las mismas notas que los presets de siempre (25-12-2026)
  Object.assign(DH.FXTRIM.drums, {"Siouxsie · Toms y sala, sin platos": 11.5, "Killing Joke · Tambores de guerra": 4.5, "Bunnymen · Seca y con aire": 7.0, "Bad Seeds · Golpe y madera": 5.5, "Cramps · Sótano": 4.0, "Misfits · Maqueta rabiosa": 2.5, "Alien Sex Fiend · Caja de ritmos por un ampli": 11.0, "Black Angel · Caja de ritmos en catedral": 5.5, "IAMX · Cabaret": 3.5, "Depeche Mode · Chapa sampleada": 6.5, "Pixies · Micros de sala": 11.0, "Motorik · Fija y seca": 4.5, "TAB · Dentro del muro": 3.0, "Cold wave · Reverb solo en la caja": 5.5, "Boy Harsher · Recortada": 3.0, "Black Angels · Primitiva": 4.5, "Industrial · Bombo seco y eco metálico": 8.0});
  Object.assign(DH.FXTRIM.bass, {"Siouxsie · Severin (lleva el tema)": -8.0, "Killing Joke · Bajo de asalto": -10.5, "Bunnymen · Granito": -8.5, "Bad Seeds · Cuerda y madera": -6.0, "Alien Sex Fiend · Bajo de sinte barato": -10.0, "Black Angel · En cada golpe": -8.5, "Mouth Ulcers · Trueno": -9.0, "Depeche Mode · Modular": -8.5, "Pixies · Púa de metal": -5.5, "Lebanon Hanover · Gancho hondo": -8.0, "Boy Harsher · Punteo delante": -10.0, "IAMX · Sierra gorda": -11.0, "Bande-son · Secuencia que respira": -8.0, "Black Angels · Cuerdas muertas por un válvulas": -9.0, "Drone · Ancla limpia y fuzz": 0.0});
  Object.assign(DH.FXTRIM.synth, {"Depeche Mode · Muestreador": 0.5, "Boy Harsher · Colchón oscuro": 0.0, "IAMX · Sucio y ancho": 3.0, "Frustration · Taladro": 0.5, "Alien Sex Fiend · Terror barato": -2.0, "Bande-son · Violín en la cripta": -1.5, "Bad Seeds · Piano por un ampli": -3.0, "Bunnymen · Cuerdas de fondo": 0.5, "Past Self · Niebla": 4.5, "Depeche Mode · Sinte por un ampli en la sala": -1.5, "Drone · Zumbido que no se apaga": 2.0});
  Object.assign(DH.FXTRIM.gtr, {"Lebanon Hanover · Flanger frío": -1.5, "Bunnymen · Telecaster y eco de cinta": 1.0, "Bunnymen · Doble toma (cinta)": -1.0, "Bunnymen · Notas al revés": -2.5, "Cramps · Trémolo y slap": 4.0, "Cramps · Fuzz de sierra": 4.0, "Bad Seeds · Arañazo": 2.5, "Pixies · Solista": 3.5, "Pixies · Rítmica al frente": -2.0, "Christian Death · Flanger en espiral": 4.0, "Black Angel · Acordes que suenan": -2.0, "Mouth Ulcers · Alambre": -2.0, "Past Self · Brillo con mucha reverb": -2.0, "Frustration · Cortante": 3.0, "Columpio Asesino · Fuzz hipnótico": 3.5, "Siouxsie · Fuzz y flanger": 4.5, "Killing Joke · Dos amplis y 132 ms": 1.0, "Bad Seeds · Eco que tiembla": 4.0, "Depeche Mode · Trémolo y muelle": 1.5, "Misfits · Sierra": 4.5, "TAB · Muro con melodía": 4.0, "Black Angels · Fuzz cortado y eco de cinta": 6.0});
  Object.assign(DH.FXTRIM.drums, { 'Bad Seeds · Bombo que gruñe': 8.5, 'Depeche Mode · Pisotones en la escalera': 5.5 }); Object.assign(DH.FXTRIM.bass, { 'Misfits · Medios y distorsión': 2.5, 'TAB · Partido en dos amplis': 1 });   // 26.12.101
  Object.assign(DH.FXTRIM.gtr, { 'McGeoch · Jazz Chorus y Marshall': 2, 'Pixies · Ampli en el baño': 4, 'TAB · Fuzz con octava': 2.5, 'Cramps · Fuzz de sierra': 6 });
  Object.assign(DH.FXTRIM.drums, { 'TAB · Mi catedral (poca compresión)': 11, 'Bunnymen · Escobillas': 8, 'Depeche Mode · Caja con ruido': 6.5 }); Object.assign(DH.FXTRIM.bass, { 'SH-101 · Cuadrada con mordida': -8 });   // 26.12.102
  Object.assign(DH.FXTRIM.synth, { 'Killing Joke · Teclado quemado': -9.5 });
  Object.assign(DH.TRIM.synth, {'Supersierra': 8, 'Secuencia de modular': 11, 'Violín oscuro': 8.5, 'Coro de sampler': 2, 'Órgano de terror': -2, 'Taladro': 14, 'Guitarra como chelo': 6, 'Autoarpa': 6, 'Vibráfono': 0, 'Piano destripado': 6, 'Punteo con chorus': 7.5});

  /* ---------------- másteres ---------------- */
  const c = 'DarkHead · Bandas', im = (x, w) => ({ n: w.length, x, w });
  DH.MASTER_PRESETS.push(
    { c, n: 'Siouxsie · Frío y con aire', p: { eq: [['hp', 35, 0, 0.7], ['pk', 260, -1.5, 1.1], ['pk', 2600, 1.2, 1], ['hs', 10000, 1.5, 0.7]], cp: { th: -18, ra: 2, at: 45, re: 180, mk: 0.5, hp: 100, kn: 6 }, im: im([150, 3500], [-60, 10, 25]), mx: { g: 3.6, c: -1, ch: 1.5, mo: 2 } } },
    { c, n: 'Bunnymen · Grande y abierto', p: { eq: [['hp', 32, 0, 0.7], ['pk', 350, -1.2, 1], ['pk', 1800, 0.8, 1], ['hs', 11000, 1.8, 0.7]], cp: { th: -19, ra: 1.7, at: 60, re: 240, mk: 0.5, hp: 90, kn: 8 }, im: im([140, 3000], [-40, 20, 35]), mx: { g: 3, c: -1, ch: 1, mo: 2 } } },
    { c, n: 'Bad Seeds · Grave y natural', p: { eq: [['hp', 28, 0, 0.7], ['ls', 90, 1.2, 0.7], ['pk', 450, -0.8, 1], ['hs', 8000, -1.2, 0.7]], cp: { th: -14, ra: 1.8, at: 60, re: 260, mk: 0.3, hp: 80, kn: 8 }, tp: { dr: 3, bi: 0.5, hb: 3, hf: 4, ev: 3, sp: 1 }, mx: { g: 2.4, c: -1, ch: 1, mo: 2 } } },
    { c, n: 'Cramps · Casi mono, de los 50', p: { eq: [['hp', 60, 0, 0.7], ['pk', 900, 1.5, 0.9], ['hs', 7000, -3, 0.7]], cp: { th: -20, ra: 2.5, at: 20, re: 160, mk: 0.5, hp: 90, kn: 6 }, tp: { dr: 6, bi: 0.5, hb: 2, hf: 3, ev: 4, sp: 1 }, im: im([200], [-100, -70]), mx: { g: 3.6, c: -1, ch: 2, mo: 2 } } },
    { c, n: 'Misfits · Maqueta rabiosa', p: { eq: [['hp', 45, 0, 0.7], ['pk', 1600, 1.8, 0.9], ['hs', 9000, -1, 0.7]], cp: { th: -20, ra: 3, at: 12, re: 110, mk: 0.5, hp: 110, kn: 5 }, tp: { dr: 5, bi: 0, hb: 2, hf: 4, ev: 2, sp: 1 }, im: im([200], [-100, -40]), mx: { g: 5, c: -1, ch: 3, mo: 2 } } },
    { c, n: 'Depeche Mode · Limpio y ancho', p: { eq: [['hp', 28, 0, 0.7], ['ls', 70, 1, 0.7], ['pk', 350, -1.5, 1], ['hs', 10000, 1.5, 0.7]], cp: { th: -18, ra: 1.8, at: 50, re: 180, mk: 0.5, hp: 100, kn: 8 }, im: im([140, 3500], [-60, 15, 35]), mx: { g: 4.8, c: -1, ch: 1, mo: 2 } } },
    { c, n: 'Boy Harsher · Club oscuro', p: { eq: [['hp', 30, 0, 0.7], ['ls', 65, 1.5, 0.7], ['pk', 400, -1.8, 1], ['hs', 9000, -1, 0.7]], cp: { th: -18, ra: 2.5, at: 30, re: 130, mk: 0.5, hp: 110, kn: 6 }, ex: { n: 2, x: [250], b: [{ m: 3, a: 2, x: 20 }, { m: 4, a: 2, x: 15 }] }, im: im([150], [-90, 10]), mx: { g: 4.5, c: -1, ch: 2, mo: 2 } } },
    { c, n: 'Pixies · Natural, con dinámica', p: { eq: [['hp', 32, 0, 0.7], ['pk', 300, -0.8, 1], ['pk', 2500, 0.8, 1]], cp: { th: -14, ra: 1.5, at: 60, re: 200, mk: 0.3, hp: 90, kn: 8 }, mx: { g: 5, c: -1, ch: 1, mo: 2 } } },
    { c, n: 'Drone · Cinta en paralelo', p: { eq: [['hp', 28, 0, 0.7], ['pk', 320, -1, 1], ['pk', 2800, -0.8, 1.1], ['hs', 9000, -0.5, 0.7]], cp: { th: -18, ra: 1.8, at: 35, re: 200, mk: 0.5, hp: 100, kn: 8 }, tp: { dr: 4, bi: 0.5, hb: 2, hf: 4, ev: 3, sp: 1 }, im: im([140, 3500], [-80, 10, 20]), mx: { g: 4, c: -1, ch: 1.5, mo: 2 } } },
    { c, n: 'TAB · Muro controlado', p: { eq: [['hp', 34, 0, 0.7], ['pk', 280, -1.5, 1], ['pk', 3200, -0.8, 1.2], ['hs', 11000, 1, 0.7]], cp: { th: -19, ra: 2.2, at: 30, re: 160, mk: 0.5, hp: 110, kn: 6 }, tp: { dr: 3, bi: 0, hb: 2, hf: 5, ev: 2, sp: 1 }, im: im([150, 3500], [-60, 15, 25]), mx: { g: 5, c: -1, ch: 2, mo: 2 } } }
  );

  /* ---------------- Move: cadenas de dos efectos y másteres (los índices de STY cuentan con este orden) ---------------- */
  const pr = M.pr, N0 = { bass: M.COMBO.bass.length, synth: M.COMBO.synth.length, gtr: M.COMBO.gtr.length, drums: M.COMBO.drums.length, ms: M.MASTER.length };
  M.COMBO.bass.push(
    ['Siouxsie · Medio con flanger suave', pr('m_dyn', 'Bajo Hook (medio delante)'), pr('m_pha', 'Flanger The Cure', { mix: 0.35, low: 160 })],
    ['Boy Harsher · Punteo con chorus', pr('m_dyn', 'Bajo firme'), pr('m_cho', 'Digital de rack', { hp: 150 })],
    ['Pixies · Púa sin adornos', pr('m_sat', 'Bajo con púa', { dr: 7, out: -10 }), pr('m_dyn', 'Bajo firme', { lo: 0.5 })],
    ['Depeche Mode · Secuencia que se abre', pr('m_filt', 'Se abre con la fuerza', { f: 520 }), pr('m_sat', 'Calor')],
    ['Misfits · Medios y distorsión', pr('m_sat', 'Garaje', { dr: 16, out: -16.5, mix: 0.8 }), pr('m_dyn', 'Bajo Hook (medio delante)', { lo: -5, mid: 5, mf: 700, hi: -4, mk: 2 })],
    ['Killing Joke · Asalto con fuzz', pr('m_sat', 'Bajo con púa', { dr: 14, out: -16 }), pr('m_dyn', 'Bajo firme', { lo: 1, mid: 2.5, mf: 800 })],
    ['TAB · Partido en dos', pr('m_sat', 'Garaje', { mix: 0.55, dr: 16, out: -14 }), pr('m_dyn', 'Bajo firme', { lo: 3, mid: 1.5, mf: 1200 })],
    ['Black Angels · Fuzz con ancla', pr('m_sat', 'Garaje', { mix: 0.5, dr: 14, out: -13, co: 0 }), pr('m_dly', 'Eco de cinta', { mix: 0.14, fb: 0.4 })],
    ['Lebanon Hanover · Gancho hondo', pr('m_dyn', 'Bajo Hook (medio delante)', { lo: 1, mid: 3, mf: 1200, hi: 0 }), pr('m_cho', 'Bajo post-punk')],
    ['Bunnymen · Granito', pr('m_dyn', 'Bajo Hook (medio delante)', { lo: 1, mid: 3, mf: 600, hi: 1.5 }), pr('m_sat', 'Calor')],
    ['IAMX · Sierra gorda', pr('m_sat', 'Garaje', { dr: 14, out: -14.5, mix: 0.75 }), pr('m_dyn', 'EBM duro', { lo: 2, mid: 0.5, hi: 1, mk: 2 })],
    ['Bande-son · Secuencia que respira', pr('m_filt', 'Secuencia que respira'), pr('m_cho', 'Bajo post-punk', { mix: 0.34 })],
    ['SH-101 · Cuadrada con mordida', pr('m_sat', 'Bajo con púa', { dr: 10, out: -13, co: 5, cf: 1000 }), pr('m_filt', 'Se abre con la fuerza', { f: 700, q: 0.45, env: 0.5 })]);
  M.COMBO.synth.push(
    ['Depeche Mode · Muestreador y placa', pr('m_red', 'Sampler de 12 bits'), pr('m_rev', 'Placa', { mix: 0.24 })],
    ['Frustration · Taladro', pr('m_sat', 'Fuzz plegado', { dr: 14, out: -13 }), pr('m_filt', 'Ácido lento')],
    ['IAMX · Sucio y ancho', pr('m_sat', 'Garaje', { dr: 13, out: -14.5 }), pr('m_cho', 'Juno II')],
    ['Bad Seeds · Piano en la sala', pr('m_sat', 'Calor'), pr('m_rev', 'Sala de batería', { mix: 0.3 })],
    ['Bande-son · Violín en la cripta', pr('m_dly', 'Eco de cinta', { mix: 0.24 }), pr('m_rev', 'Cripta', { mix: 0.34 })],
    ['Alien Sex Fiend · Terror barato', pr('m_pha', 'Flanger The Cure', { mix: 0.5 }), pr('m_dly', 'Negra gótica', { fb: 0.55 })],
    ['Black Angels · Órgano que late', pr('m_pan', 'Trémolo de combo', { r: 6.2, am: 0.45 }), pr('m_dly', 'Eco de cinta', { mix: 0.24 })],
    ['Killing Joke · Ruido quemado', pr('m_sat', 'Fuzz plegado', { dr: 16, out: -15 }), pr('m_rev', 'Hall oscuro', { dec: 2.2, hc: 5000, dmp: 0.35, mix: 0.34 })],
    ['Columpio Asesino · Atmósfera', pr('m_cho', 'Juno II'), pr('m_rev', 'Hall oscuro', { hc: 5000, mix: 0.34 })]);
  M.COMBO.gtr.push(
    ['Killing Joke · 132 ms y doble toma', pr('m_dly', 'Slap de garaje', { t: 130, fb: 0.42, md: 0.06, mr: 0.6, hc: 5000, mix: 0.34 }), pr('m_pha', 'Doble toma', { t: 21, am: 0.15, mix: 0.62, low: 100 })],
    ['Bunnymen · Eco de cinta y placa', pr('m_dly', 'Eco de cinta', { mix: 0.3 }), pr('m_rev', 'Placa', { mix: 0.26 })],
    ['Pixies · Seca y al frente', pr('m_sat', 'Garaje', { dr: 14, out: -15.5 }), pr('m_dyn', 'Guitarra pareja', { mk: 2 })],
    ['Christian Death · Flanger en espiral', pr('m_pha', 'Jet', { mix: 0.65, am: 0.9, fb: 0.75 }), pr('m_rev', 'Hall oscuro', { mix: 0.26 })],
    ['Misfits · Sierra y falso estéreo', pr('m_sat', 'Garaje'), pr('m_pha', 'Doble toma', { t: 24, am: 0.05, mix: 0.55, low: 90 })],
    ['Past Self · Brillo y nube', pr('m_cho', 'Guitarra helada'), pr('m_rev', 'Nube', { mix: 0.32 })],
    ['Bad Seeds · Arañazo en muelle', pr('m_sat', 'Garaje', { dr: 12, out: -14 }), pr('m_rev', 'Muelle')],
    ['Killing Joke · Semicorcheas y doble toma', pr('m_dly', 'Semicorcheas EBM', { pp: 0, fb: 0.15, lc: 150, hc: 7000, mix: 0.32 }), pr('m_pha', 'Doble toma', { t: 21, am: 0.15, mix: 0.62, low: 100 })],
    ['Cramps · Slap y trémolo', pr('m_dly', 'Slap de garaje', { t: 118, mix: 0.24 }), pr('m_pan', 'Trémolo de combo', { r: 5.6, am: 0.6, sh: 0.1 })],
    ['Cramps · Fuzz con trémolo', pr('m_sat', 'Garaje', { dr: 20, out: -20.5, co: 10, cf: 3000, mix: 0.95 }), pr('m_pan', 'Trémolo de combo', { r: 5.6, am: 0.5, sh: 0.1 })],
    ['Black Angels · Eco de disco y trémolo duro', pr('m_dly', 'Eco de cinta', { fb: 0.6, hc: 2000, mix: 0.4 }), pr('m_pan', 'Puerta de corcheas', { am: 0.75, sh: 0.55 })],
    ['Black Angels · Muff y muelle al 10', pr('m_sat', 'Garaje', { dr: 20, out: -20 }), pr('m_rev', 'Muelle', { dec: 2.6, mix: 0.46 })],
    ['McGeoch · Flanger y dos ecos', pr('m_pha', 'Flanger McGeoch', { mix: 0.65 }), pr('m_dly', 'Corchea con puntillo', { fb: 0.3, pp: 0, mix: 0.24 })],
    ['Pixies · Ampli en el baño', pr('m_sat', 'Garaje', { dr: 14, out: -15.5 }), pr('m_rev', 'Sala fría', { dec: 0.8, sz: 10, pre: 3, mix: 0.3 })],
    ['Muro · La reverb antes de la distorsión', pr('m_rev', 'Placa', { dec: 2.6, mix: 0.36 }), pr('m_sat', 'Garaje', { dr: 16, out: -17, mix: 1 })],
    ['TAB · Octava y fuzz', pr('m_shi', 'Octava arriba mezclada', { mix: 0.3 }), pr('m_sat', 'Garaje', { dr: 20, out: -20, mix: 1 })],
    ['Columpio Asesino · Fuzz hipnótico', pr('m_sat', 'Garaje', { dr: 18, out: -18.5 }), pr('m_dly', 'Eco de cinta', { fb: 0.45, mix: 0.3 })],
    ['Lebanon Hanover · Flanger frío', pr('m_pha', 'Flanger The Cure', { mix: 0.6 }), pr('m_rev', 'Sala fría', { mix: 0.24 })],
    ['Black Angel · Acordes que suenan', pr('m_cho', 'Guitarra helada', { mix: 0.45 }), pr('m_dly', 'Negra gótica')],
    ['Mouth Ulcers · Alambre', pr('m_eq', 'Delgado y frío', { lo: -5 }), pr('m_cho', 'Guitarra helada', { mix: 0.35 })],
    ['Frustration · Cortante', pr('m_sat', 'Garaje', { dr: 14, out: -15.5 }), pr('m_eq', 'Delgado y frío', { lo: -6, mid: 4, mf: 2000, hi: 1 })],
    ['Alien Sex Fiend · Cripta con eco', pr('m_pha', 'Flanger The Cure', { mix: 0.7 }), pr('m_dly', 'Negra gótica', { fb: 0.58, mix: 0.36 })],
    ['Depeche Mode · Flanger y eco', pr('m_pha', 'Flanger The Cure', { mix: 0.48, am: 0.6, fb: 0.4 }), pr('m_dly', 'Corchea con puntillo', { fb: 0.32, mix: 0.24 })],
    ['Black Angels · Solo de una nota', pr('m_sat', 'Garaje', { dr: 22, out: -22, co: 9, cf: 2200, mix: 1 }), pr('m_rev', 'Muelle', { dec: 2.6, mix: 0.4 })],
    ['Pixies · Solista doblada', pr('m_sat', 'Garaje', { dr: 15, out: -16 }), pr('m_cho', 'Digital de rack', { hp: 150, mix: 0.42 })]);
  M.COMBO.drums.push(
    ['Siouxsie · Toms y sala aplastada', 'rev', pr('m_dyn', 'Batería aplastada', { mix: 0.4 })],
    ['Alien Sex Fiend · Máquina con eco', 'dly', pr('m_sat', 'Caja de ritmos quemada', { mix: 0.4 })],
    ['Pixies · Casi sin tocar', 'rev', pr('m_dyn', 'Pegamento suave')],
    ['Depeche Mode · Chapa sampleada', 'rev', pr('m_red', 'Sampler de 12 bits')],
    ['Bad Seeds · Bombo que gruñe', 'rev', pr('m_sat', 'Calor', { dr: 9, out: -9.5, co: 8, cf: 90, mix: 0.45 })],
    ['Killing Joke · Tambores de guerra', 'rev', pr('m_dyn', 'Batería con pegada', { lo: 3, mid: -1.5, hi: 1.5, th: -26, ra: 5, mk: 4 })],
    ['Cramps · Sótano', 'rev', pr('m_dyn', 'Batería con pegada', { lo: 0, mid: 3, mf: 800, hi: -4, hp: 1, mk: 3 })],
    ['Black Angels · Primitiva', 'rev', pr('m_sat', 'Batería roñosa', { mix: 0.45 })],
    ['Motorik · Fija y seca', 'rev', pr('m_dyn', 'Batería con pegada', { lo: 1, mid: -1.5, hi: 1, th: -20, mk: 2 })],
    ['TAB · Mi catedral', 'rev', pr('m_dyn', 'Pegamento suave', { lo: 1.5, mid: -1, mf: 500, hi: -0.5, th: -18, ra: 1.6, mk: 0.5 })],
    ['Bunnymen · Escobillas', 'rev', pr('m_dyn', 'Pegamento suave', { mid: -1.5, mf: 500, hi: 2 })]);
  M.MASTER.push(
    ['Bunnymen · Grande y abierta', M.ND({ lo: 0.5, mid: -1.5, mf: 380, hi: 2, th: -17, ra: 1.7, a: 45, r: 240, mk: 3 }), M.NS({ ty: 1, dr: 1, out: -2 })],
    ['Depeche Mode · Limpia', M.ND({ lo: 1, mid: -1.5, mf: 350, hi: 1.5, th: -18, ra: 1.8, a: 40, r: 180, mk: 3.5 }), M.NS({ ty: 0, dr: 1, out: -1 })],
    ['Pixies · Con dinámica', M.ND({ mid: -0.5, mf: 300, hi: 0.5, th: -13, ra: 1.5, a: 45, r: 200, mk: 2 }), M.NS({ ty: 0, dr: 0, out: 0 })],
    ['Cramps · Medios y cinta', M.ND({ lo: -2, mid: 2, mf: 900, hi: -3, hp: 1, th: -20, ra: 2.5, a: 20, r: 160, mk: 3.5 }), pr('m_sat', 'Calor', { dr: 5, out: -5 })]);
  const X = (dr, ba, sy, gt, ms, g2) => [typeof dr === 'string' ? N0.drums + +dr : dr, typeof ba === 'string' ? N0.bass + +ba : ba, typeof sy === 'string' ? N0.synth + +sy : sy, typeof gt === 'string' ? N0.gtr + +gt : gt, typeof ms === 'string' ? N0.ms + +ms : ms, ...(g2 == null ? [] : [typeof g2 === 'string' ? N0.gtr + +g2 : g2])];   // '0' = la primera de las nuevas

  /* ---------------- las bandas ----------------
   * k: instrumentos de las pistas 2, 3 y 4 · r: qué toca cada una (si no es lo normal) · gtr2: sonido de la segunda guitarra · mx: efectos de batería, bajo, sinte, teclas y guitarra (volumen, lado, preset)
   * snd: envíos [división, realimentación, tono, reverb, tamaño] · mv: cadenas para el Move · info: de dónde sale */
  const B = [
    { id: 'pastself', name: 'Past Self', bpm: 138, scale: 0, progs: [6, 0, 3], drum: 'niebla', drumC: 'nieblab', kit: 'Seco y corto (real)', bass: 'molchat', bassPreset: 'Post punk púa', synth: ['pad', 'Juno Pad Frío'], keys: ['campanas', 'Campana DX'], gt: ['arpegio', 'hofner'], k: ['bass', 'gtr', 'synth'],
      mx: [[-6, 0, 'Bunnymen · Seca y con aire'], [-3.5, 0, 'Post-punk · Hook (agudo con chorus)'], [-9.5, -0.25, 'Past Self · Niebla'], [-11, 0.3, 'Juno · Chorus II'], [-7, 0.25, 'Past Self · Brillo con mucha reverb']], snd: [0.75, 0.38, 3400, 'hall', 1.2], ms: 'Bunnymen · Grande y abierto', voz: 'Dream pop · Lejos', mv: X(0, 0, 10, '5', '0'),
      info: 'K-goth de Las Vegas: letras en coreano e inglés, darkwave, shoegaze y post-punk. Guitarras soñadoras con mucha reverb, entre The Cure y DIIV.' },
    { id: 'siouxsie', name: 'Siouxsie and the Banshees', bpm: 150, scale: 1, progs: [2, 4, 3], drum: 'siouxsie', drumC: 'siouxsieb', kit: 'Oscuro (real)', feel: 'adelante', bass: 'severin', bassPreset: 'Post punk púa', synth: ['marimba', 'Vibráfono'], keys: ['pad', 'Coro Vocal'], gt: ['tension', 'hofner'], k: ['bass', 'gtr', 'gtr'], r: ['', '', 'arpegio'], gtr2: 'McGeoch · Jazz Chorus y Marshall',
      mx: [[-5, 0, 'Siouxsie · Toms y sala, sin platos'], [-0.5, 0, 'Siouxsie · Severin (lleva el tema)'], [-9, -0.35, 'Post-punk · Espacio Hannett'], [-11, 0.3, 'Gótico · Catedral'], [-7.5, 0.3, 'Siouxsie · Fuzz y flanger']], g2v: 8.5, snd: [0.75, 0.32, 3000, 'hall', 1], ms: 'Siouxsie · Frío y con aire', voz: 'Siouxsie · Fría con eco', mv: X('0', '0', 1, 2, 1, '12'),
      info: 'Toms y sala comprimida con los platos casi prohibidos (Lillywhite en The Scream), bajo de Severin que lleva el tema y flanger MXR movido a mano (McGeoch); McKay sumaba fuzz y reverb de Fender Twin. McGeoch: Jazz Chorus limpio con un Marshall apenas roto por debajo, el flanger a mano y cuerdas al aire que siguen sonando.' },
    { id: 'lebanon', name: 'Lebanon Hanover', bpm: 122, scale: 0, progs: [5, 1, 4], drum: 'coldwave', drumC: 'recorte', back: 42, kit: 'Sinte DR-55', bass: 'frio', bassPreset: 'Post punk púa', synth: ['lead', 'Lead Transcendent'], keys: ['pad', 'Juno Pad Frío'], gt: ['arpegio', 'gretsch'], k: ['bass', 'synth', 'gtr'],
      mx: [[-6.5, 0, 'Cold wave · Reverb solo en la caja'], [-2.5, 0, 'Lebanon Hanover · Gancho hondo'], [-6.5, -0.25, 'Cold wave · Casete'], [-11, 0.3, 'Juno · Chorus II'], [-6, 0.3, 'Lebanon Hanover · Flanger frío']], snd: [0.75, 0.28, 2600, 'placa', 1], ms: 'Cold wave · Frío y seco', voz: 'Hannett · Digital y frío', mv: X(3, '8', 5, '17', 3),
      info: 'Cold wave mínimo: caja de ritmos que no cambia, bajo hondo y melódico que hace de gancho, sinte de una voz y guitarra con flanger.' },
    { id: 'kjoke', name: 'Killing Joke', bpm: 142, scale: 1, progs: [2, 4, 1], drum: 'guerra', drumC: 'guerrab', kit: 'Gordo (real)', feel: 'adelante', bass: 'gallup', bassPreset: 'Post punk fuzz', synth: ['ruido', 'Ruido Industrial'], keys: ['pad', 'Zumbido fijo'], gt: ['tension', 'hofner'], k: ['bass', 'gtr', 'synth'],
      mx: [[-4.5, 0, 'Killing Joke · Tambores de guerra'], [-2, 0, 'Killing Joke · Bajo de asalto'], [-1.5, -0.3, 'Killing Joke · Teclado quemado'], [-12, 0.3, 'Killing Joke · Teclado quemado'], [-5.5, 0.1, 'Killing Joke · Dos amplis y 132 ms']], snd: [0.5, 0.25, 2800, 'hall', 0.9], ms: 'Deathrock · Crudo y oscuro', voz: 'Doble voz y eco', mv: X('5', '5', '7', '0', 2),
      info: 'Geordie Walker: semihueca a dos amplis, unidades de doble toma en estéreo y un eco de unos 132 ms con dos repeticiones; intervalos muy juntos y cuerdas al aire. Batería tribal. El eco va antes de los amplis, por eso las repeticiones también se rompen; guitarra un tono abajo (re estándar), cuerdas gruesas y altavoces de 10. Un truco suyo: apretar el puente para bajar el tono. En la mezcla del primer disco, Jaz Coleman pedía los teclados más agresivos y con más reverb.' },
    { id: 'misfits', name: 'Misfits', bpm: 180, scale: 5, progs: [8, 0, 6], drum: 'horror', drumC: 'horrorb', kit: 'Garage (real)', feel: 'adelante', bass: 'punk', bassPreset: 'Post punk corcheas', synth: ['organo', 'Órgano de terror'], keys: null, gt: ['quintas', 'gretsch-seca'], k: ['bass', 'gtr', 'gtr'],
      mx: [[-5, 0, 'Misfits · Maqueta rabiosa'], [-1, 0, 'Misfits · Medios y distorsión'], [-11, -0.3, 'Punk · Órgano de garaje'], [-12, 0.3, 'Seco'], [-4, 0.35, 'Misfits · Sierra']], snd: [0.5, 0.2, 3000, 'placa', 0.7], ms: 'Misfits · Maqueta rabiosa', voz: 'Misfits · Doblada y placa', mv: X(6, '4', 9, '4', 6),
      info: 'Static Age: tomas en directo, casi sin añadidos, en 16 pistas. Walk Among Us mezcla sesiones de varios estudios con guitarras dobladas y coros en casi todo. Melodía de los 50 sobre punk rápido. En varias canciones hay una sola guitarra: la mandaban al otro altavoz con un retraso mínimo para que pareciera doble. Bajo con mucha distorsión, medios delante y pocos graves.' },
    { id: 'mica', name: 'Mica', bpm: 130, scale: 0, progs: [0, 6, 3], drum: 'hueco', drumC: 'huecob', kit: 'Máquina 80s', bass: 'gallup', bassPreset: 'Post punk púa', synth: ['lead', 'Lead Odyssey'], keys: ['cuerdas', 'Solina Ensemble'], gt: ['linea', 'gretsch'], k: ['bass', 'synth', 'gtr'],
      mx: [[-5.5, 0, 'Dark wave · Máquina 80s'], [-2.5, 0, 'Post-punk · Hook (agudo con chorus)'], [-8, -0.25, 'Dark wave · Brillo 80s'], [-11, 0.3, 'Solina · Ensemble'], [-4, 0.3, 'Guitarra post-punk · Chorus y eco']], snd: [0.75, 0.32, 3200, 'hall', 1], ms: 'Dark wave · Mordiente', voz: 'Gótica · Catedral', mv: X(2, 0, 0, 0, 4),
      info: 'Dustin Mica (Los Ángeles): darkwave y post-punk con estructura de canción pop. Hay poca información técnica publicada: los sonidos son de su género.' },
    { id: 'bunnymen', name: 'Echo & the Bunnymen', bpm: 136, scale: 0, progs: [9, 6, 5], drum: 'conejo', drumC: 'conejob', kit: 'Seco y corto (real)', feel: 'suelto', bass: 'molchat', bassPreset: 'Post punk púa', synth: ['arpegio', 'Autoarpa'], keys: ['cuerdas', 'Guitarra como chelo'], gt: ['linea', 'gretsch'], k: ['bass', 'gtr', 'keys'],
      mx: [[-6, 0, 'Bunnymen · Seca y con aire'], [-3.5, 0, 'Bunnymen · Granito'], [-9, -0.3, 'Juno · Chorus I'], [-9.5, 0.3, 'Bunnymen · Cuerdas de fondo'], [-4.5, 0.3, 'Bunnymen · Telecaster y eco de cinta']], snd: [0.75, 0.35, 3200, 'hall', 1.1], ms: 'Bunnymen · Grande y abierto', voz: 'Post-punk · Eco a tempo', mv: X(0, '9', 2, '1', '0'),
      info: 'Will Sergeant: eco de cinta (RE-201 y SRE-555, moviendo la velocidad), Jazz Chorus, guitarra doblada con la cinta a otra velocidad, notas al revés y un efecto de volumen que suena a chelo en «Ocean Rain»; autoarpa en «The Killing Moon».' },
    { id: 'badseeds', name: 'Nick Cave & the Bad Seeds', bpm: 112, scale: 3, progs: [1, 4, 9], drum: 'semillas', drumC: 'semillasb', kit: 'Gordo (real)', feel: 'atras', bass: 'pisada', bassPreset: 'Post punk corcheas', bassLib: 'inst:b-precision', synth: ['marimba', 'Vibráfono'], keys: ['piano', 'Piano destripado'], gt: ['deslizada', 'gretsch'], k: ['bass', 'gtr', 'keys'], gtr2: 'Bad Seeds · Eco que tiembla',
      mx: [[-5, 0, 'Bad Seeds · Bombo que gruñe'], [-5.5, 0, 'Bad Seeds · Cuerda y madera'], [-8, -0.25, 'Bad Seeds · Piano por un ampli'], [-9, 0.25, 'Bad Seeds · Piano por un ampli'], [-5, 0.35, 'Bad Seeds · Arañazo']], snd: [0.75, 0.25, 2400, 'sala', 1.3], ms: 'Bad Seeds · Grave y natural', voz: 'Bad Seeds · Predicador', mv: X('4', 4, '3', '6', 2),
      info: 'Flood: el sonido de Your Funeral… My Trial partió de las tripas de un piano de cola que trajo Mick Harvey. Hammond, vibráfono y armónica, y Blixa Bargeld con la guitarra como fuente de ruidos y notas deslizadas. Nick Launay: distorsiona aparte los graves del bombo y los mezcla con el original, y ajusta el compresor de la mezcla en la parte más fuerte para no tocar las flojas.' },
    { id: 'cramps', name: 'The Cramps', bpm: 152, scale: 6, progs: [7, 4], drum: 'sotano', drumC: 'sotanob', kit: 'Surf (real)', feel: 'swing', bass: 'rockabilly', bassPreset: 'Post punk corcheas', bassLib: 'inst:b-contrabajo', synth: ['golpes', 'Órgano de terror'], keys: null, gt: ['sotano', 'gretsch'], k: ['gtr', 'gtr', 'bass'], r: ['', 'quintas', ''], gtr2: 'Cramps · Fuzz de sierra',
      mx: [[-6, 0, 'Cramps · Sótano'], [-3, 0, 'Bad Seeds · Cuerda y madera'], [-10, -0.3, 'Punk · Órgano de garaje'], [-12, 0.3, 'Seco'], [-5, -0.25, 'Cramps · Trémolo y slap']], snd: [0.5, 0.2, 2400, 'placa', 0.9], ms: 'Cramps · Casi mono, de los 50', voz: 'Cramps · Slap de los 50', mv: X('6', 7, 9, '8', '3', '9'),
      info: 'Dos guitarras y sin bajo en los primeros discos (silencia la pista 4 para esa época). Poison Ivy: ampli pequeño con su reverb, trémolo, fuzz Univox y un delay corto de rebote. Pastilla del puente y agudos casi al máximo; el orden es fuzz, delay, trémolo y la reverb del ampli, que apenas se nota.' },
    { id: 'harsher', name: 'Boy Harsher', bpm: 118, scale: 0, progs: [4, 0, 5], drum: 'recorte', drumC: 'recorteb', kit: 'Sinte 808', bass: 'punteo', bassPreset: 'Moog seco', bassLib: 'dhs:pluck101', synth: ['secuencia', 'Punteo con chorus'], keys: ['pad', 'Zumbido fijo'], gt: ['notas', 'gretsch'], k: ['bass', 'synth', 'keys'],
      mx: [[-14.5, 0, 'Boy Harsher · Recortada'], [0, 0, 'Boy Harsher · Punteo delante'], [-10.5, -0.2, 'Juno · Chorus II'], [-11.5, 0.25, 'Boy Harsher · Colchón oscuro'], [-10, 0.3, 'Gótico · Delay largo']], snd: [0.75, 0.38, 2600, 'placa', 0.9], ms: 'Boy Harsher · Club oscuro', voz: 'Boy Harsher · Susurro', mv: X(4, '1', 0, 0, 4),
      info: 'El sonido de la SH-101 está en todos sus discos; Juno-106 y MC-505 en el primer EP. Bajo muy delante, batería recortada y repetición; la voz, seca y con eco.' },
    { id: 'iamx', name: 'IAMX', bpm: 126, scale: 3, progs: [0, 9, 3], drum: 'cabaret', drumC: 'cabaretb', kit: 'Máquina Digi', bass: 'octavas', bassPreset: 'Reese corto', bassLib: 'dhs:rasposo20', synth: ['secuencia', 'Secuencia MS-20'], keys: ['cuerdas', 'Cuerdas Omni'], gt: ['notas', 'gretsch'], k: ['bass', 'synth', 'keys'],
      mx: [[-6.5, 0, 'IAMX · Cabaret'], [0.5, 0, 'IAMX · Sierra gorda'], [-10.5, -0.25, 'IAMX · Sucio y ancho'], [-7.5, 0.3, 'Dark wave · Brillo 80s'], [-9, 0.3, 'Guitarra post-punk · Chorus y eco']], snd: [0.5, 0.3, 3600, 'placa', 1], ms: 'Dark wave · Mordiente', voz: 'IAMX · Rota y doblada', mv: X(4, '10', '2', 0, 5),
      info: 'Chris Corner lo escribe y produce casi todo él: electrónica sucia, cuerdas dramáticas y voz muy expuesta. En directo, un Minilogue como teclado principal.' },
    { id: 'asf', name: 'Alien Sex Fiend', bpm: 138, scale: 1, progs: [4, 2], drum: 'murcielago', drumC: 'murcielagob', kit: 'Sinte 808', bass: 'darkclub', bassPreset: 'Moog seco', bassLib: 'dhs:redondo3', synth: ['golpes', 'Órgano de terror'], keys: ['ruido', 'Ruido Industrial'], gt: ['raspado', 'gretsch'], k: ['bass', 'synth', 'gtr'],
      mx: [[-14.5, 0, 'Alien Sex Fiend · Caja de ritmos por un ampli'], [-6, 0, 'Alien Sex Fiend · Bajo de sinte barato'], [-7.5, -0.3, 'Alien Sex Fiend · Terror barato'], [-13, 0.3, 'Noise · Ruido sucio'], [-2.5, 0.35, 'Christian Death · Flanger en espiral']], snd: [0.75, 0.48, 2400, 'sala', 1.1], ms: 'Dark wave · Sombrío', voz: 'Alien Sex Fiend · Cripta con eco', mv: X('1', 5, '5', '21', 2),
      info: 'Roland CR-8000 en casi todo, tocada en directo con un pedal y a veces con batería encima; los graves, de sinte; las primeras grabaciones, improvisadas. Aquí la caja es la 808 sintetizada, de la misma época y marca.' },
    { id: 'blackangel', name: 'Black Angel', bpm: 132, scale: 3, progs: [0, 3, 9], drum: 'hueco', drumC: 'huecob', kit: 'Máquina 80s', bass: 'adams', bassPreset: 'Post punk púa', synth: ['cuerdas', 'Cuerdas Omni'], keys: ['pad', 'Coro Vocal'], gt: ['coros', 'hofner'], k: ['bass', 'gtr', 'gtr'], r: ['', '', 'arpegio'], gtr2: 'Gótico · Delay largo',
      mx: [[-4.5, 0, 'Black Angel · Caja de ritmos en catedral'], [-2, 0, 'Black Angel · En cada golpe'], [-12, -0.3, 'Gótico · Catedral'], [-12, 0.3, 'Gótico · Catedral'], [-5.5, 0.3, 'Black Angel · Acordes que suenan']], snd: [0.75, 0.32, 3200, 'catedral', 0.9], ms: 'Gótico · Oscuro y grande', voz: 'Black Angel · En octavas', mv: X(2, 3, 1, '18', 1),
      info: 'Gothic rock de Matt Vowles a la manera de los Sisters: su caja de ritmos se llama Hollowman, bajo en cada golpe, guitarras que resuenan, sintes solo de apoyo y varias tomas de voz a distancia de octava.' },
    { id: 'blackangels', name: 'The Black Angels', bpm: 104, scale: 6, progs: [7, 4], drum: 'pantano', drumC: 'pantanob', kit: 'Gordo (real)', feel: 'atras', bass: 'pisada', bassPreset: 'Post punk fuzz', bassLib: 'inst:b-jazz-pua', synth: ['organo', 'Órgano de terror'], keys: ['pad', 'Zumbido fijo'], gt: ['octavas', 'gretsch'], k: ['bass', 'gtr', 'keys'], gtr2: 'Black Angels · Solo de una nota',
      mx: [[-5, 0, 'Black Angels · Primitiva'], [-4, 0, 'Black Angels · Cuerdas muertas por un válvulas'], [-11, -0.3, 'Punk · Órgano de garaje'], [-10, 0.2, 'Drone · Zumbido que no se apaga'], [-5, 0.3, 'Black Angels · Fuzz cortado y eco de cinta']], snd: [0.75, 0.42, 2400, 'sala', 1.3], ms: 'Drone · Cinta en paralelo', voz: 'Black Angels · Por un ampli pequeño', mv: X('7', '7', '6', '10', '3', '23'),
      info: 'Austin (2004), otra banda: psicodelia de zumbido fijo. En «Death Song», eco de cinta Fulltone y un Binson de verdad, fuzz tipo Fuzzrite, trémolo, Rickenbacker, bajo con cuerdas viejas por línea y amplis de válvulas, y la voz por un Vox pequeño. Mezcla con poca reverb, para que no se embarre. Christian Bland: fuzz, eco de cinta y un Twin con el muelle al máximo; el trémolo, duro, parte el zumbido en pulsos. Para los solos, un Fuzz Face de 1967 que solo funciona con notas sueltas: si pones otra pista de guitarra, sale con ese sonido.' },
    { id: 'ulcers', name: 'Mouth Ulcers', bpm: 146, scale: 0, progs: [0, 5, 9], drum: 'alambre', drumC: 'alambreb', kit: 'Garage (real)', feel: 'suelto', bass: 'gallup', bassPreset: 'Post punk púa', synth: ['lead', 'Lead Transcendent'], keys: ['pad', 'Pad Disintegration'], gt: ['linea', 'gretsch'], k: ['bass', 'gtr', 'gtr'], r: ['', '', 'tension'], gtr2: 'Guitarra post-punk · Chorus y eco',
      mx: [[-2, 0, 'Post-punk · Hannett (seca con gated)'], [-7.5, 0, 'Mouth Ulcers · Trueno'], [-11, -0.3, 'Post-punk · Espacio Hannett'], [-12, 0.3, 'The Cure · Disintegration'], [-9.5, 0.35, 'Mouth Ulcers · Alambre']], snd: [0.75, 0.3, 3000, 'gated', 1], ms: 'Post-punk · Clásico años 80', voz: 'Gótica · Catedral', mv: X(1, 0, 3, '19', 0),
      info: 'Londres, 2025: bajo que atruena, dos guitarras finas y limpias que se clavan, voz de barítono y batería real; tramos de grunge y texturas de shoegaze. Beben de Joy Division, The Cure y Bauhaus.' },
    { id: 'frustration', name: 'Frustration', bpm: 158, scale: 0, progs: [3, 1, 4], drum: 'fijo', drumC: 'fijob', kit: 'Seco y corto (real)', feel: 'adelante', bass: 'motorik', bassPreset: 'Post punk corcheas', synth: ['secuencia', 'Taladro'], keys: ['cuerdas', 'Solina Ensemble'], gt: ['octavas', 'gretsch-seca'], k: ['bass', 'gtr', 'synth'],
      mx: [[-5, 0, 'Motorik · Fija y seca'], [0, 0, 'Killing Joke · Bajo de asalto'], [-4.5, -0.3, 'Frustration · Taladro'], [-11, 0.3, 'Solina · Ensemble'], [-2, 0.3, 'Frustration · Cortante']], snd: [0.5, 0.22, 3000, 'sala', 0.8], ms: 'Post-punk · Angular y seco', voz: 'EBM · Orden', mv: X('8', 7, '1', '20', 6),
      info: 'París, 2002: guitarras a trompicones, sintes que chirrían y martillean (Fred pone de ejemplo a Cabaret Voltaire), melodía cold wave y empuje punk. Influencias: Crisis, Warsaw, Killing Joke y The Fall.' },
    { id: 'tab', name: 'Triángulo de Amor Bizarro', bpm: 160, scale: 5, progs: [9, 8, 5], drum: 'muralla', drumC: 'murallab', kit: 'Gordo (real)', bass: 'punk', bassPreset: 'Post punk fuzz', synth: ['lead', 'Lead Odyssey'], keys: ['organo', 'Órgano Frío'], gt: ['rasgueo', 'hofner'], k: ['bass', 'gtr', 'synth'],
      mx: [[-5, 0, 'TAB · Dentro del muro'], [-0.5, 0, 'TAB · Partido en dos amplis'], [-6.5, -0.3, 'Dark wave · Brillo 80s'], [-11, 0.3, 'Punk · Órgano de garaje'], [-4.5, 0.1, 'TAB · Muro con melodía']], snd: [0.5, 0.3, 3000, 'placa', 1.2], ms: 'TAB · Muro controlado', voz: 'TAB · Enterrada en el muro', mv: X(7, '6', 10, '14', 8),
      info: 'Boiro, Galicia: muro de ruido con melodía pop encima, cerca del shoegaze. Producción de Carlos Hernández Nombela; la batería gana mucho en Salve Discordia. El bajo va partido a dos amplis, uno limpio y grave y otro con los pedales; la guitarra encadena ganancias suaves y un fuzz con octava.' },
    { id: 'columpio', name: 'El Columpio Asesino', bpm: 130, scale: 0, progs: [4, 1, 5], drum: 'fijo', drumC: 'fijob', kit: 'Con filo (real)', bass: 'motorik', bassPreset: 'Post punk púa', bassLib: 'inst:b-jazz-pua', synth: ['secuencia', 'Secuencia SH-101'], keys: ['cuerdas', 'Solina Ensemble'], gt: ['octavas', 'gretsch'], k: ['bass', 'gtr', 'synth'],
      mx: [[-5, 0, 'Motorik · Fija y seca'], [0.5, 0, 'Bunnymen · Granito'], [-7.5, -0.25, 'EBM · Seco y duro'], [-11, 0.3, 'Solina · Ensemble'], [-7, 0.3, 'Columpio Asesino · Fuzz hipnótico']], snd: [0.75, 0.35, 3000, 'placa', 0.9], ms: 'Post-punk · Revival moderno', voz: 'Seca y delante', mv: X('8', '9', 7, '16', 4),
      info: 'Pamplona, 1999-2023: ritmo motorik, guitarras con fuzz y pulso de baile; en el último disco los sintes ganan a las guitarras.' },
    { id: 'christian', name: 'Christian Death', bpm: 150, scale: 1, progs: [2, 4, 1], drum: 'teatro', drumC: 'teatrob', kit: 'Pegajoso (real)', bass: 'deathrock', bassPreset: 'Post punk fuzz', synth: ['campanas', 'Campana DX'], keys: ['cuerdas', 'Cuerdas Omni'], gt: ['tension', 'gretsch'], k: ['bass', 'gtr', 'keys'],
      mx: [[-5.5, 0, 'Deathrock · Tribal'], [-3.5, 0, 'The Cure · Gallup (flanger y fuzz)'], [-10, -0.35, 'Gótico · Catedral'], [-9, 0.3, 'Gótico · Catedral'], [-7.5, 0.25, 'Christian Death · Flanger en espiral']], snd: [0.75, 0.32, 2600, 'hall', 1.1], ms: 'Deathrock · Crudo y oscuro', voz: 'Siouxsie · Fría con eco', mv: X(0, 2, 1, '3', 2),
      info: 'Only Theatre of Pain (1982, con Thom Wilson, grabado en pocos días): empieza con campanas; Rikk Agnew venía del punk de Adolescents y llenaba con guitarra de flanger y acoples.' },
    { id: 'dmode', name: 'Depeche Mode', bpm: 116, scale: 0, progs: [0, 9, 6], drum: 'chapa', drumC: 'chapab', kit: 'Máquina Iron, caja con ruido', bass: 'modular', bassPreset: 'Moog seco', bassLib: 'dhs:odisea', synth: ['secuencia', 'Secuencia de modular'], keys: ['cuerdas', 'Coro de sampler'], gt: ['linea', 'gretsch'], k: ['bass', 'keys', 'gtr'],
      mx: [[-5, 0, 'Depeche Mode · Caja con ruido'], [-5.5, 0, 'Depeche Mode · Modular'], [-9.5, -0.25, 'Depeche Mode · Sinte por un ampli en la sala'], [-12.5, 0.2, 'Depeche Mode · Muestreador'], [-10, 0.3, 'Depeche Mode · Flanger y eco']], snd: [0.75, 0.3, 3400, 'placa', 1.1], ms: 'Depeche Mode · Limpio y ancho', voz: 'Depeche Mode · Barítono limpio', mv: X('3', '3', '0', '22', '1'),
      info: 'Sonidos sampleados (golpes en hormigón, respiraciones), Emulator y Akai junto a ARP 2600, Minimoog y modulares. «Enjoy the Silence»: ritmo sacado de un clásico disco, bajo del modular, coro de un disquete del Emulator y guitarra encima. En la época de Hansa pasaban los sintes por amplis y mezclaban limpio, micro cercano y micro lejano. Violator: el bajo de «Enjoy the Silence» son ondas cuadradas a octava y quinta con el filtro distinto en cada paso; los pisotones de «Personal Jesus» se grabaron en una escalera; Gahan cantó con un SM57 en la sala de control y una puerta de ruido. La caja lleva ruido blanco que se corta de golpe, el filtro del bajo cambia en cada nota y la guitarra va con flanger y eco (para «Personal Jesus», «Depeche Mode · Trémolo y muelle»).' },
    { id: 'pixies', name: 'Pixies', bpm: 132, scale: 5, progs: [9, 6, 8], drum: 'boston', drumC: 'bostonb', kit: 'Garage (real)', feel: 'suelto', bass: 'motorik', bassPreset: 'Post punk púa', bassLib: 'inst:b-roundwound', synth: ['lead', 'Lead Odyssey'], keys: null, gt: ['quintas', 'hofner-seca'], k: ['bass', 'gtr', 'gtr'], r: ['', '', 'solista'], gtr2: 'Pixies · Solista', quiet: 1,
      mx: [[-3.5, 0, 'Pixies · Micros de sala'], [-9, 0, 'Pixies · Púa de metal'], [-11, -0.3, 'Punk · Órgano de garaje'], [-12, 0.3, 'Seco'], [-9.5, -0.35, 'Pixies · Rítmica al frente']], snd: [0.5, 0.15, 3200, 'sala', 1], ms: 'Pixies · Natural, con dinámica', voz: 'Pixies · Seca, casi sin eco', mv: X('2', '2', 9, '2', '2', '24'),
      info: 'Surfer Rosa: Albini graba la batería con micros de sala, púas de metal en bajo y guitarra, y en una canción pasa la voz por un ampli. En Doolittle, Gil Norton usa poca placa y algo de muelle, sin ecos grandes. Verso vacío y estribillo fuerte: aquí la guitarra solista calla en los versos. El eco real de la guitarra es un ampli metido en un baño de azulejo.' },
    { id: 'bandeson', name: 'La Bande-Son Imaginaire', bpm: 124, scale: 3, progs: [0, 7, 9], drum: 'recorteb', drumC: 'cabaretb', kit: 'Máquina 80s', bass: 'octavas', bassPreset: 'Moog seco', bassLib: 'dhs:cuadrada101', synth: ['lead', 'Violín oscuro'], keys: ['cuerdas', 'Cuerdas Omni'], gt: ['notas', 'gretsch'], k: ['bass', 'synth', 'keys'],
      mx: [[-5, 0, 'Dark wave · Máquina 80s'], [0, 0, 'Bande-son · Secuencia que respira'], [-8.5, 0.1, 'Bande-son · Violín en la cripta'], [-8.5, 0.3, 'Dark wave · Brillo 80s'], [-9, 0.3, 'Gótico · Delay largo']], snd: [0.75, 0.32, 3000, 'hall', 1], ms: 'Dark wave · Mordiente', voz: 'Gótica · Catedral', mv: X(2, '11', '4', 0, 4),
      info: 'Trío de Oaxaca (2014): violín sobre bases electrónicas, dark wave de aire centroeuropeo e imaginería mexicana de la muerte.' }
  ];
  // variantes de una banda (26.12.102): lo que no se dice es igual que en la original
  const V = (de, id, o) => { const b = B.find(x => x.id === de), n = Object.assign({}, b, { id }, o); n.mx = b.mx.map((m, i) => (o.mx || {})[i] || m); n.mv = b.mv.slice(); const y = o.mv || {}; if (y.length) n.mv = y; B.push(n); };
  V('tab', 'tabcat', { name: 'Triángulo de Amor Bizarro (Mi catedral)', bpm: 148, drum: 'catedral', drumC: 'catedralb', kit: 'Garage (real)', feel: 'suelto', k: ['bass', 'gtr', 'gtr'], r: ['', '', 'octavas'], gtr2: 'TAB · Fuzz con octava', mx: { 0: [-5, 0, 'TAB · Mi catedral (poca compresión)'], 1: [-11.5, 0, 'TAB · Partido en dos amplis'], 4: [-14, 0.3, 'TAB · Muro con melodía'] }, ms: 'Pixies · Natural, con dinámica', mv: X('9', '6', 10, '14', '2', '15'),
    info: 'El disco como trío: guitarra, bajo y batería, tomas rápidas, buenos micros y poco proceso. La mezcla se sostiene con los volúmenes, sin apilar compresión, y el charles va bajo para que no tape la guitarra.' });
  V('bunnymen', 'bunnybrush', { name: 'Echo & the Bunnymen (escobillas)', bpm: 118, drum: 'conejoe', drumC: 'conejoeb', kit: 'Seco con escobillas', feel: 'sinclic', mx: { 0: [-6, 0, 'Bunnymen · Escobillas'], 1: [-5.5, 0, 'Bunnymen · Granito'] }, mv: X('10', '9', 2, '1', '0'),
    info: 'Como «The Killing Moon»: batería con escobillas, bajo que lleva la canción y tiempo menos exacto (a Will Sergeant no le gusta la exactitud del clic). Las escobillas son sintetizadas, hechas para DarkHead.' });
  V('columpio', 'columpiosint', { name: 'El Columpio Asesino (sintes)', bpm: 122, kit: 'Máquina 80s', bassPreset: 'Moog seco', bassLib: 'dhs:cuadrada101', synth: ['pad', 'Supersierra'], keys: ['secuencia', 'Secuencia SH-101'], k: ['bass', 'synth', 'keys'], mx: { 0: [-5, 0, 'Dark wave · Máquina 80s'], 1: [0, 0, 'SH-101 · Cuadrada con mordida'], 2: [-9, -0.15, 'Columpio Asesino · Atmósfera'], 3: [-5, 0.3, 'EBM · Seco y duro'] }, ms: 'Dark wave · Mordiente', mv: X(2, '12', '8', '16', 4),
    info: 'Sus últimos discos: las atmósferas de sinte ocupan el sitio de parte de las guitarras. Empezaron la electrónica con un Roland JP-8000: aquí, un sinte de cinco sierras desafinadas, bajo tipo SH-101 y caja de ritmos.' });
  const MX = b => ({ tracks: b.mx.map(([vol, pan, fx]) => ({ vol, pan, fx })), send: { div: b.snd[0], fb: b.snd[1], tone: b.snd[2], rev: b.snd[3], size: b.snd[4] }, master: b.ms, gtr2: b.gtr2 || '', g2v: b.g2v || 0 });
  DH.BANDS = B;
  for (const b of B) {
    b.ref = b.name; b.own = 1; b.band = 1;
    DH.STYLES.push(b); DH.GTR_ROLES[b.id] = b.gt[0]; DH.STYLE_GTR[b.id] = b.gt[1];
    const n = 'Banda · ' + b.name; DH.MIXPRESETS[n] = MX(b); DH.STYLE_MIX[b.id] = n; M.STY[n] = b.mv;
    for (const [i, k] of ['drums', 'bass', 'synth', 'keys', 'gtr'].entries()) if (!F[k][b.mx[i][2]]) throw new Error(b.name + ': falta ' + b.mx[i][2]);
    if (!F.voz[b.voz]) throw new Error(b.name + ': falta la voz ' + b.voz);
    if (b.gtr2 && !F.gtr[b.gtr2]) throw new Error(b.name + ': falta ' + b.gtr2);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = DH;
})(typeof window !== 'undefined' ? window : globalThis);
