/* DarkHead — mezclador: canal por pista (EQ, compresor, saturación, chorus/flanger, panorama, envíos), buses de delay y
 * reverb, máster con la cadena de SampledHead Editor (worklet «master-fx» de master-dsp.js) y los presets de mezcla.
 * Para el móvil: los módulos apagados no se conectan (no gastan), la reverb se acorta y el máster en directo va «ligero»
 * (sin dinámica multibanda ni exciter); al exportar siempre se usa la cadena completa. */
(function (G) {
  'use strict';
  const DH = G.DH;
  const dB = x => Math.pow(10, x / 20);

  /* ---------------- EQ de cada pista: frecuencias de graves, medios y agudos ---------------- */
  DH.EQF = { voz: [200, 1200, 7000], drums: [80, 400, 6000], bass: [80, 800, 3000], synth: [200, 1200, 6000], keys: [200, 1200, 6000], loop: [120, 900, 5000], gtr: [150, 900, 4000], pads: [100, 800, 6000] };
  DH.MIDF = [250, 400, 600, 800, 1200, 2000, 3000];
  DH.MODS = { '': 'Sin modulación', chorus: 'Chorus', flanger: 'Flanger', ensemble: 'Ensemble (Solina)' };
  DH.FX0 = { preset: 'Seco', hp: 0, lo: 0, mid: 0, midF: 0, hi: 0, comp: 0, drive: 0, mod: '', modAmt: 0, dly: 0, rev: 0, rack: null, rackPos: 'post', duck: 0, duckBy: 'kick', duckT: 0.18 };

  /* ---------------- presets por instrumento (criterios de mezcla de post-punk, gótico, dark/cold wave, punk y noise) ----------- */
  const P = (o) => Object.assign({}, DH.FX0, o);
  DH.FXPRESETS = {
    drums: {
      'Seco': P({}),
      'Post-punk · Hannett (seca con gated)': P({ hp: 35, lo: 1, mid: -2.5, midF: 400, hi: 2, comp: 0.5, drive: 0.08, dly: 0.12, rev: 0.32 }),
      'Gótico · Caja de ritmos grande': P({ hp: 30, lo: 3, mid: -3, midF: 400, hi: 2, comp: 0.6, rev: 0.4 }),
      'The Cure · Pornography (tom-tom)': P({ hp: 30, lo: 2.5, mid: -1.5, midF: 400, hi: 1, comp: 0.55, drive: 0.12, rev: 0.45 }),
      'Dark wave · Máquina 80s': P({ hp: 35, lo: 2, mid: -2, midF: 600, hi: 3, comp: 0.45, drive: 0.2, rev: 0.25 }),
      'Cold wave · Lo-fi apagada': P({ hp: 60, lo: 1, mid: 1, midF: 800, hi: -4, comp: 0.4, drive: 0.3, rev: 0.22 }),
      'EBM · Seca y dura': P({ hp: 35, lo: 2, mid: -2, midF: 400, hi: 2, comp: 0.55, drive: 0.25, rev: 0.05 }),
      'Punk · Garaje en directo': P({ hp: 30, lo: 2, mid: 1.5, midF: 1200, hi: 1.5, comp: 0.7, drive: 0.35, rev: 0.12 }),
      'Noise rock · Aplastada': P({ hp: 30, lo: 1, mid: 2.5, midF: 1200, hi: 3, comp: 0.85, drive: 0.6, rev: 0.08 }),
      'Deathrock · Tribal': P({ hp: 30, lo: 3, mid: -1.5, midF: 400, hi: 1, comp: 0.5, rev: 0.35, dly: 0.08 }),
      'Máquina 80s · Caja con puerta': P({ hp: 30, lo: 2, mid: -2, midF: 600, hi: 2.5, comp: 0.45, drive: 0.15, piece: { snare: { rev: 0.65 }, tom: { rev: 0.45 }, floor: { rev: 0.45 } } }),
      'Shoegaze · Hundida': P({ hp: 40, lo: 1, mid: 1, midF: 800, hi: -3, comp: 0.7, drive: 0.25, rev: 0.4 }),
      'Dub · Caja con eco': P({ hp: 30, lo: 2, mid: -2, midF: 400, hi: -1, comp: 0.45, dly: 0.3, rev: 0.25 })
    },
    bass: {
      'Seco': P({}),
      'Post-punk · Hook (agudo con chorus)': P({ hp: 60, lo: -2, mid: 3, midF: 800, hi: 2.5, comp: 0.5, drive: 0.1, mod: 'chorus', modAmt: 0.45, rev: 0.08, xo: 150 }),
      'The Cure · Gallup (flanger y fuzz)': P({ hp: 40, lo: 0, mid: 2, midF: 600, hi: 1, comp: 0.5, drive: 0.35, mod: 'flanger', modAmt: 0.55, xo: 150 }),
      'Gótico · Púa con chorus': P({ hp: 40, lo: 2, mid: 1.5, midF: 800, hi: 1, comp: 0.6, mod: 'chorus', modAmt: 0.35, rev: 0.06, xo: 150 }),
      'Dark wave · Sinte grave': P({ hp: 30, lo: 2, mid: 0, midF: 600, hi: -2, comp: 0.5, mod: 'chorus', modAmt: 0.15, xo: 150 }),
      'Cold wave · Chorus frío': P({ hp: 50, lo: 0, mid: 1, midF: 800, hi: 0, comp: 0.4, mod: 'chorus', modAmt: 0.6, rev: 0.2, xo: 150 }),
      'EBM · Secuencia dura': P({ hp: 35, lo: 2, mid: 1, midF: 600, hi: 1, comp: 0.6, drive: 0.3, xo: 150 }),
      'Punk · Púa saturada': P({ hp: 40, lo: 1, mid: 3, midF: 1200, hi: 1, comp: 0.7, drive: 0.4, xo: 150 }),
      'Noise rock · Fuzz': P({ hp: 40, lo: 0, mid: 4, midF: 1200, hi: 2, comp: 0.6, drive: 0.8, xo: 150 }),
      'Dub · Redondo delante': P({ hp: 30, lo: 3, mid: -1.5, midF: 400, hi: -2, comp: 0.6 }),
      'Dub · Profundo': P({ hp: 25, lo: 4, mid: -1, midF: 600, hi: -4, comp: 0.5, dly: 0.25 }),
      'Dos amplis (Tus Hermanas)': P({ hp: 35, comp: 0.3, rk: 'Tus Hermanas · dos amplis' }),
      'Fuzz en paralelo con graves limpios': P({ hp: 35, lo: 1, comp: 0.4, rk: 'Muro (fuzz y reverb al revés)', xo: 0 })
    },
    synth: {
      'Seco': P({}),
      'Juno · Chorus I': P({ hp: 100, mod: 'chorus', modAmt: 0.5, rev: 0.2 }),
      'Juno · Chorus II': P({ hp: 100, mod: 'chorus', modAmt: 0.75, rev: 0.25 }),
      'Solina · Ensemble': P({ hp: 120, hi: 1, mod: 'ensemble', modAmt: 0.9, rev: 0.3 }),
      'Post-punk · Espacio Hannett': P({ hp: 150, mid: -1, midF: 600, dly: 0.35, rev: 0.45 }),
      'The Cure · Disintegration': P({ hp: 120, hi: -1, mod: 'chorus', modAmt: 0.6, rev: 0.6 }),
      'Gótico · Catedral': P({ hp: 120, lo: 1, mod: 'chorus', modAmt: 0.3, rev: 0.7 }),
      'Cold wave · Casete': P({ hp: 120, hi: -4, drive: 0.2, mod: 'chorus', modAmt: 0.4, rev: 0.25 }),
      'Dark wave · Brillo 80s': P({ hp: 120, hi: 3, comp: 0.3, mod: 'chorus', modAmt: 0.5, rev: 0.35 }),
      'EBM · Seco y duro': P({ hp: 80, comp: 0.5, drive: 0.25, rev: 0.05 }),
      'Noise · Ruido sucio': P({ hp: 100, mid: 3, midF: 1200, drive: 0.7, rev: 0.2 }),
      'Punk · Órgano de garaje': P({ hp: 100, mid: 1.5, midF: 1200, drive: 0.35, rev: 0.15 })
    },
    loop: {
      'Seco': P({}),
      'Guitarra post-punk · Chorus y eco': P({ hp: 100, mid: -2, midF: 400, hi: 2, mod: 'chorus', modAmt: 0.5, dly: 0.25, rev: 0.3 }),
      'The Cure · Flanger': P({ hp: 90, mid: -1, midF: 400, hi: 1, mod: 'flanger', modAmt: 0.5, rev: 0.35 }),
      'Gótico · Delay largo': P({ hp: 100, hi: 1, dly: 0.45, rev: 0.45 }),
      'Cold wave · Chorus y casete': P({ hp: 100, hi: -3, drive: 0.15, mod: 'chorus', modAmt: 0.6, rev: 0.2 }),
      'Punk · Saturada': P({ hp: 90, mid: 2, midF: 1200, hi: 1, comp: 0.6, drive: 0.5 }),
      'Noise rock · Muro': P({ hp: 80, mid: 3, midF: 1200, hi: 2, comp: 0.5, drive: 0.85, rev: 0.25 }),
      'Bajo grabado · Post-punk': P({ hp: 40, lo: -1, mid: 3, midF: 800, hi: 2, comp: 0.6, mod: 'chorus', modAmt: 0.4 }),
      'Bajo grabado · Gótico': P({ hp: 40, lo: 2, mid: 1.5, midF: 800, comp: 0.6, mod: 'chorus', modAmt: 0.3 })
    }
  };
  DH.FXPRESETS.keys = DH.FXPRESETS.synth;
  // guitarra (26.12.90): las muestras son cuerda y pastilla; el ampli va en el rack
  DH.FXPRESETS.gtr = {
    'Seco': P({}),
    'Limpia · Combo con chorus': P({ hp: 90, hi: 1, comp: 0.35, mod: 'chorus', modAmt: 0.5, rev: 0.2, rk: 'Guitarra · combo limpio' }),
    'Guitarra post-punk · Chorus y eco': P({ hp: 100, mid: -2, midF: 400, hi: 2, comp: 0.3, mod: 'chorus', modAmt: 0.5, dly: 0.25, rev: 0.3, rk: 'Guitarra · combo limpio' }),
    'The Cure · Flanger': P({ hp: 90, mid: -1, midF: 400, hi: 1, comp: 0.3, mod: 'flanger', modAmt: 0.5, rev: 0.35, rk: 'Guitarra · combo limpio' }),
    'Gótico · Delay largo': P({ hp: 100, hi: 1, comp: 0.35, dly: 0.45, rev: 0.45, rk: 'Guitarra · combo limpio' }),
    'McGeoch · Flanger por la fuerza': P({ hp: 90, hi: 2, comp: 0.4, rev: 0.2, rk: 'Guitarra · McGeoch' }),
    'Cold wave · Chorus y casete': P({ hp: 100, hi: -3, drive: 0.15, mod: 'chorus', modAmt: 0.6, rev: 0.2, rk: 'Guitarra · combo limpio' }),
    'Cocteau · Nube': P({ hp: 110, comp: 0.5, mod: 'chorus', modAmt: 0.6, rev: 0.35, rk: 'Guitarra bosque' }),
    'Punk · Saturada': P({ hp: 90, mid: 2, midF: 1200, hi: 1, comp: 0.4, rk: 'Guitarra · 4x12 saturado' }),
    'Garaje · Combo roto': P({ hp: 100, mid: 2.5, midF: 1200, hi: 1, comp: 0.4, rev: 0.15, rk: 'Guitarra · combo roto' }),
    'Noise rock · Muro': P({ hp: 80, mid: 3, midF: 1200, hi: 2, comp: 0.3, rev: 0.25, rk: 'Guitarra · fuzz y 4x12' }),
    'Shoegaze · Al revés': P({ hp: 100, comp: 0.3, mod: 'chorus', modAmt: 0.4, rev: 0.4, rk: 'Guitarra al revés (glide)' }),
    'Dub · Rasgueo con eco': P({ hp: 180, hi: -1, comp: 0.4, dly: 0.45, rev: 0.25, rk: 'Guitarra · combo limpio' })
  };
  DH.FXPRESETS.pads = DH.FXPRESETS.loop;
  // canal de voz: ecos a tempo y dobles voces, como en directo
  DH.FXPRESETS.voz = {
    'Natural': P({ hp: 110, comp: 0.35, hi: 1.5, rev: 0.1 }),
    'Seca y delante': P({ hp: 120, mid: 1, midF: 3000, hi: 2, comp: 0.55, rk: 'Voz · de-esser' }),
    'Post-punk · Eco a tempo': P({ hp: 130, mid: -1, midF: 400, hi: 1, comp: 0.5, dly: 0.35, rev: 0.12, rk: 'Voz · de-esser' }),
    'Doble voz': P({ hp: 120, comp: 0.5, hi: 1.5, rev: 0.12, rk: 'Voz · doblada' }),
    'Doble voz y eco': P({ hp: 120, comp: 0.5, hi: 1.5, dly: 0.3, rev: 0.15, rk: 'Voz · doblada' }),
    'Hannett · Digital y frío': P({ hp: 150, mid: -2, midF: 400, hi: 2, comp: 0.5, dly: 0.2, rev: 0.3, rk: 'Voz · doblada digital' }),
    'Gótica · Catedral': P({ hp: 100, lo: 1, comp: 0.5, dly: 0.15, rev: 0.55, rk: 'Voz · de-esser' }),
    'Tomas cortas (slap)': P({ hp: 130, comp: 0.55, hi: 1, rev: 0.06, rk: 'Voz · slap' }),
    'Megáfono punk': P({ hp: 250, comp: 0.6, rev: 0.06, rk: 'Voz · megáfono' }),
    'EBM · Orden': P({ hp: 160, mid: 2, midF: 1200, comp: 0.7, drive: 0.3, dly: 0.12, rev: 0.05, rk: 'Voz · doblada digital' }),
    'Más grave (octava)': P({ hp: 70, comp: 0.5, rev: 0.15, rk: 'Voz · con octava abajo' }),
    'Espiral': P({ hp: 130, comp: 0.5, rev: 0.25, rk: 'Espiral que sube' }),
    'Dub · Eco oscuro': P({ hp: 120, hi: -2, comp: 0.5, dly: 0.5, rev: 0.2 }),
    'Dream pop · Lejos': P({ hp: 180, hi: 1, comp: 0.5, mod: 'chorus', modAmt: 0.4, dly: 0.2, rev: 0.6 })
  };

  /* ---------------- cadenas de efectos preparadas para el rack (26.12.88): [nombre, para qué pistas, [[tipo, mandos]…], posición] ---------------- */
  const K = { d: ['drums', 'pads'], b: ['bass', 'loop'], g: ['gtr', 'loop', 'synth', 'keys'], s: ['synth', 'keys', 'loop'], x: ['drums', 'bass', 'gtr', 'synth', 'keys', 'pads', 'loop', 'voz'], q: ['gtr', 'loop'], v: ['voz'] };
  DH.RACKPRESETS = [
    ['Tus Hermanas · dos amplis', K.b, [['dual', {}]]],
    ['Tus Hermanas · solo el camino del bajo', K.b, [['dual', { bv: -30 }]]],
    ['Tus Hermanas · solo el octavado', K.b, [['dual', { av: -30, bv: 0, bp: 0 }]]],
    ['Doblado AMS a los lados', K.x, [['dbl', { tl: 12, tr: 17, c: 7, mix: 0.45 }]]],
    ['Acople en tercera (Eventide)', K.g, [['spi', { t: 40, st: 4, fb: 0, lp: 7000, mix: 0.35 }]]],
    ['Espiral que sube', K.x, [['spi', { t: 280, st: 1, fb: 0.7, mix: 0.35 }]]],
    ['Espiral que baja', K.x, [['spi', { t: 330, st: -2, fb: 0.72, lp: 3500, mix: 0.4 }]]],
    ['Repeticiones al azar', K.x, [['spi', { t: 190, st: 0, rnd: 5, fb: 0.6, mix: 0.35 }]]],
    ['Bajo protagonista', K.b, [['comp3', { n: 1, th: -22, ra: 4, a: 6, r: 160, mk: 5 }], ['amp', { k: 0, g: 0.2, mix: 0.7 }], ['dbl', { tl: 9, tr: 14, c: 8, mix: 0.4, low: 400 }]]],
    ['Muro (fuzz y reverb al revés)', K.b.concat(['synth', 'keys']), [['muff', { sus: 0.5, tone: 0.45 }], ['nolin', { m: 1, t: 420, mix: 0.6 }], ['comp3', { n: 1, th: -20, ra: 4, a: 5, r: 200, mk: 3 }]]],
    ['Guitarra al revés (glide)', K.g, [['nolin', { m: 1, t: 250, pre: 0, lp: 6000, mix: 0.9 }], ['trem', { s: 0, r: 5.2, dep: 0.25, sq: 0 }]]],
    ['Guitarra bosque', K.g, [['flan', { m: 1, dep: 0.7, fb: 0.55, mix: 0.45 }], ['taps', { n: 3, t: 260, g: 1.5, dec: 0.5, mix: 0.35 }], ['inf', { dec: 3.5, mix: 0.3 }]]],
    ['Ecos cortos a los lados', K.g, [['taps', { n: 6, t: 60, g: 1.35, w: 1, dec: 0.35, mix: 0.45 }], ['dbl', { tl: 10, tr: 15, c: 6, mix: 0.3 }]]],
    ['Teclado helado', K.s, [['gate', { pat: 0, len: 0.55, r: 40 }], ['inf', { dec: 3, lp: 2500, mix: 0.35 }]]],
    ['Teclado infinito', K.s, [['inf', { dec: 20, sz: 1.3, lp: 3500, mix: 0.4 }]]],
    ['Órgano de garaje', K.s, [['amp', { k: 2, g: 0.45, mic: 0.6 }], ['trem', { s: 0, r: 6.4, dep: 0.45, sq: 0 }]]],
    ['Muestra estirada (Reznor)', K.x, [['lofi', { b: 12, sr: 26000, dn: 12, mix: 1 }]]],
    ['Anillo mineral', K.x, [['ring', { m: 2, f: 60, w: 0, mix: 0.35 }], ['taps', { n: 2, t: 180, g: 2, mix: 0.3 }]]],
    ['Gristleizer', K.x, [['ring', { m: 1, f: 4.5, w: 1, dep: 0.8, mix: 0.7 }]]],
    ['Batería · Cripta', K.d, [['taps', { n: 1, t: 8, w: 0, mix: 0.2 }]]],
    ['Batería · Caja fría', K.d, [['taps', { n: 2, t: 40, g: 1.02, dec: 0.4, mix: 0.18 }], ['nolin', { t: 250, mix: 0.3 }]]],
    ['Batería · Doktor', K.d, [['lofi', { b: 12, sr: 27000 }], ['amp', { k: 2, g: 0.2, mic: 1, mix: 0.35 }], ['nolin', { t: 300, mix: 0.35 }]]],
    ['Batería · Sala falsa', K.d, [['taps', { n: 6, t: 11, g: 1.38, dec: 0.2, mix: 0.35 }]]],
    ['Batería · Aplastada en paralelo', K.d, [['comp3', { n: 2, th: -30, ra: 10, a: 1, r: 120, mk: 14, mix: 0.4 }]]],
    ['Batería · Muestreador de 12 bits', K.d, [['lofi', { b: 12, sr: 26000 }]]],
    ['Batería · Por un ampli en la sala', K.d, [['amp', { k: 6, g: 0.35, mic: 0.15, mix: 0.45 }]]],
    ['Maqueta de casete', K.x, [['tape', { n: 3, wow: 0.3, sat: 0.4, his: 0.12 }]]],
    ['Radio vieja', K.x, [['amp', { k: 5, g: 0.35 }]]],
    ['Guitarra · combo limpio', K.q, [['amp', { k: 2, g: 0.12, mic: 0.5, vol: 2 }]]],
    ['Guitarra · combo roto', K.q, [['amp', { k: 2, g: 0.6, mic: 0.6, vol: -2 }]]],
    ['Guitarra · 4x12 saturado', K.q, [['muff', { sus: 0.12, tone: 0.55, vol: 0 }], ['amp', { k: 1, g: 0.55, mic: 0.6, vol: -2 }]]],
    ['Guitarra · fuzz y 4x12', K.q, [['muff', { sus: 0.6, tone: 0.5 }], ['amp', { k: 1, g: 0.25, mic: 0.5 }]]],
    ['Guitarra · McGeoch', K.q, [['flan', { m: 1, dep: 0.8, fb: 0.6, mix: 0.5 }], ['amp', { k: 2, g: 0.2, mic: 0.5, vol: 2 }], ['taps', { n: 2, t: 90, g: 1.5, dec: 0.4, mix: 0.2 }]]],
    ['FuzzHead · Guitarra sinte grave', ['gtr', 'loop', 'bass'], [['fzh', { e: 0, d: 0.3, mix: 0.8 }], ['amp', { k: 2, g: 0.15, mic: 0.5 }]]],
    ['FuzzHead · Quinta y octava', ['gtr', 'loop'], [['fzh', { e: 4, i1: 7, i2: 12, d: 0.35, mix: 0.7 }]]],
    ['FuzzHead · Cuerdas', ['gtr', 'loop', 'voz'], [['fzh', { e: 3, d: 0, mo: 0.4, mix: 0.7 }], ['inf', { dec: 3, mix: 0.3 }]]],
    ['FuzzHead · Fuzz plegado', ['gtr', 'loop', 'bass'], [['fzh', { e: 1, d: 0.6, dm: 3, mix: 0.6 }]]],
    ['Voz · de-esser', K.v, [['dees', { f: 6500, th: -32, am: 0.6 }]]],
    ['Voz · doblada', K.v, [['dees', { f: 6500, th: -32, am: 0.6 }], ['dbl', { tl: 18, tr: 27, c: 8, mix: 0.4, low: 180 }]]],
    ['Voz · doblada digital', K.v, [['dees', { f: 6500, th: -32, am: 0.6 }], ['lofi', { b: 12, sr: 30000, mix: 0.5 }], ['dbl', { tl: 12, tr: 33, c: 6, fb: 0.2, mix: 0.4, low: 180 }]]],
    ['Voz · slap', K.v, [['dees', { f: 6500, th: -32, am: 0.6 }], ['taps', { n: 2, t: 85, g: 1.6, w: 0.4, dec: 0.4, mix: 0.3 }]]],
    ['Voz · megáfono', K.v, [['amp', { k: 4, g: 0.6, mix: 1, vol: 2 }], ['taps', { n: 1, t: 60, w: 0, mix: 0.15 }]]],
    ['Voz · con octava abajo', K.v, [['oct', { up: 0, dry: 0.85, sub: 0.55, det: 1, tone: 0.5 }]]],
    ['Plato infinito', K.g, [['comp3', { n: 3, th: -26, ra: 8, a: 1, r: 400, mk: 12 }], ['flan', { m: 1, dep: 0.8, fb: 0.6, mix: 0.5 }]]]
  ];
  let rid = 0;
  DH.rackItem = (t, p) => ({ id: Date.now().toString(36) + (rid++), t, on: 1, p: Object.assign(DH.RK.def(t), p || {}) });
  DH.rackFrom = name => { const e = DH.RACKPRESETS.find(x => x[0] === name); return e ? e[2].map(([t, p]) => DH.rackItem(t, p)) : null; };
  DH.rackOn = fx => !!(fx && fx.rack && fx.rack.some(e => e.on && DH.RK && DH.RK.DEFS[e.t]));

  /* ---------------- presets de mezcla completa (uno por estilo) ---------------- */
  // tracks: [vol, pan, preset] de Batería, Bajo, Sinte, Teclas, Loop · send: delay (fracción de negra), realimentación, reverb, tamaño
  const MX = (tracks, send, master) => ({ tracks: tracks.map(([vol, pan, fx]) => ({ vol, pan, fx })), send, master });
  DH.MIXPRESETS = {
    'Post-punk · Martin Hannett': MX([[-6, 0, 'Post-punk · Hannett (seca con gated)'], [-4.5, 0, 'Post-punk · Hook (agudo con chorus)'], [-10, -0.35, 'Post-punk · Espacio Hannett'], [-11, 0.35, 'Juno · Chorus I'], [-8, 0.3, 'Guitarra post-punk · Chorus y eco']], { div: 0.75, fb: 0.32, tone: 2800, rev: 'gated', size: 1 }, 'Post-punk · Clásico años 80'),
    'The Cure · Pornography': MX([[-5.5, 0, 'The Cure · Pornography (tom-tom)'], [-5, 0, 'The Cure · Gallup (flanger y fuzz)'], [-9, -0.3, 'The Cure · Disintegration'], [-10, 0.3, 'Solina · Ensemble'], [-8, 0.35, 'The Cure · Flanger']], { div: 0.75, fb: 0.35, tone: 3000, rev: 'hall', size: 1.1 }, 'Dark wave · Profundo y envolvente'),
    'Gótico · Sisters of Mercy': MX([[-5, 0, 'Gótico · Caja de ritmos grande'], [-5.5, 0, 'Gótico · Púa con chorus'], [-10, -0.3, 'Gótico · Catedral'], [-11, 0.3, 'Gótico · Catedral'], [-8, 0.3, 'Gótico · Delay largo']], { div: 1, fb: 0.3, tone: 3000, rev: 'catedral', size: 0.9 }, 'Dark wave · Profundo y envolvente'),
    'Dub gótico · Bauhaus': MX([[-6, 0, 'Dub · Caja con eco'], [-4.5, 0, 'Dub · Profundo'], [-10, -0.4, 'Post-punk · Espacio Hannett'], [-11, 0.4, 'Juno · Chorus I'], [-8, 0.3, 'Gótico · Delay largo']], { div: 0.75, fb: 0.55, tone: 2200, rev: 'placa', size: 1.2 }, 'Dark wave · Sombrío'),
    'Cold wave': MX([[-6.5, 0, 'Cold wave · Lo-fi apagada'], [-5, 0, 'Cold wave · Chorus frío'], [-9, -0.3, 'Cold wave · Casete'], [-10, 0.3, 'Juno · Chorus II'], [-8, 0.3, 'Cold wave · Chorus y casete']], { div: 0.75, fb: 0.3, tone: 2400, rev: 'placa', size: 1 }, 'Cold wave · Cinta de casete'),
    'Darkwave ruso': MX([[-6, 0, 'Dark wave · Máquina 80s'], [-5, 0, 'Post-punk · Hook (agudo con chorus)'], [-9, -0.3, 'Dark wave · Brillo 80s'], [-10, 0.3, 'Juno · Chorus II'], [-8, 0.3, 'Cold wave · Chorus y casete']], { div: 0.75, fb: 0.3, tone: 3000, rev: 'placa', size: 1 }, 'Cold wave · Frío y seco'),
    'Darkwave club': MX([[-5, 0, 'Dark wave · Máquina 80s'], [-5, 0, 'Dark wave · Sinte grave'], [-8.5, -0.25, 'Dark wave · Brillo 80s'], [-10, 0.3, 'Solina · Ensemble'], [-8, 0.3, 'Guitarra post-punk · Chorus y eco']], { div: 0.75, fb: 0.28, tone: 3500, rev: 'hall', size: 0.9 }, 'Dark wave · Mordiente'),
    'EBM': MX([[-5, 0, 'EBM · Seca y dura'], [-4.5, 0, 'EBM · Secuencia dura'], [-9, -0.2, 'EBM · Seco y duro'], [-10, 0.2, 'EBM · Seco y duro'], [-8, 0.2, 'Punk · Saturada']], { div: 0.5, fb: 0.2, tone: 3500, rev: 'sala', size: 0.8 }, 'Cold wave · Metálico'),
    'Siniestro 82 / Movida': MX([[-6, 0, 'Punk · Garaje en directo'], [-5, 0, 'Post-punk · Hook (agudo con chorus)'], [-9, -0.3, 'Cold wave · Casete'], [-10, 0.3, 'Punk · Órgano de garaje'], [-7.5, 0.3, 'Guitarra post-punk · Chorus y eco']], { div: 0.75, fb: 0.28, tone: 2800, rev: 'placa', size: 0.9 }, 'Post-punk · Angular y seco'),
    'Deathrock': MX([[-5.5, 0, 'Deathrock · Tribal'], [-5, 0, 'The Cure · Gallup (flanger y fuzz)'], [-10, -0.35, 'Noise · Ruido sucio'], [-10, 0.35, 'Gótico · Catedral'], [-7.5, 0.3, 'The Cure · Flanger']], { div: 0.75, fb: 0.35, tone: 2600, rev: 'hall', size: 1.1 }, 'Dark wave · Mordiente'),
    'Punk': MX([[-5, 0, 'Punk · Garaje en directo'], [-5, 0, 'Punk · Púa saturada'], [-10, -0.4, 'Punk · Órgano de garaje'], [-11, 0.4, 'Punk · Órgano de garaje'], [-6.5, 0.4, 'Punk · Saturada']], { div: 0.5, fb: 0.2, tone: 3000, rev: 'sala', size: 0.8 }, 'Punk · Directo y alto'),
    'Noise rock': MX([[-5, 0, 'Noise rock · Aplastada'], [-5, 0, 'Noise rock · Fuzz'], [-9, -0.4, 'Noise · Ruido sucio'], [-12, 0.4, 'Seco'], [-6.5, 0.35, 'Noise rock · Muro']], { div: 0.75, fb: 0.4, tone: 2500, rev: 'sala', size: 1 }, 'Noise rock · Pesado y abrasivo'),
    'Dub punk': MX([[-6, 0, 'Dub · Caja con eco'], [-4.5, 0, 'Dub · Profundo'], [-9, -0.3, 'Punk · Órgano de garaje'], [-10, 0.3, 'Cold wave · Casete'], [-8, 0.3, 'Gótico · Delay largo']], { div: 0.75, fb: 0.5, tone: 2200, rev: 'placa', size: 1.1 }, 'Punk · Garaje lo-fi'),
    'Tus Hermanas · dos amplis': MX([[-5, 0, 'Punk · Garaje en directo'], [-4, 0, 'Dos amplis (Tus Hermanas)'], [-9, -0.35, 'Noise · Ruido sucio'], [-10, 0.35, 'Punk · Órgano de garaje'], [-7, 0.3, 'Punk · Saturada']], { div: 0.75, fb: 0.3, tone: 2600, rev: 'sala', size: 1 }, 'Punk · Directo y alto'),
    // 26.12.85
    'Secuencias 83': MX([[-5, 0, 'Máquina 80s · Caja con puerta'], [-5, 0, 'EBM · Secuencia dura'], [-9, -0.25, 'EBM · Seco y duro'], [-10, 0.3, 'Dark wave · Brillo 80s'], [-8, 0.3, 'Guitarra post-punk · Chorus y eco']], { div: 0.75, fb: 0.3, tone: 3500, rev: 'gated', size: 1 }, 'Dark wave · Mordiente'),
    'Disco-punk': MX([[-5, 0, 'Post-punk · Hannett (seca con gated)'], [-4, 0, 'Dub · Redondo delante'], [-6, -0.4, 'Punk · Órgano de garaje'], [-10, 0.4, 'Juno · Chorus I'], [-7.5, 0.35, 'Guitarra post-punk · Chorus y eco']], { div: 0.75, fb: 0.35, tone: 2600, rev: 'placa', size: 0.8 }, 'Post-punk · Angular y seco'),
    'Tribal gótico': MX([[-5, 0, 'The Cure · Pornography (tom-tom)'], [-5.5, 0, 'The Cure · Gallup (flanger y fuzz)'], [-9, -0.35, 'Post-punk · Espacio Hannett'], [-10, 0.3, 'Gótico · Catedral'], [-8, 0.35, 'The Cure · Flanger']], { div: 0.75, fb: 0.32, tone: 2800, rev: 'hall', size: 1.1 }, 'Gótico · Oscuro y grande'),
    'Industrial': MX([[-5, 0, 'Noise rock · Aplastada'], [-5, 0, 'EBM · Secuencia dura'], [-10, -0.25, 'EBM · Seco y duro'], [-11, 0.3, 'Noise · Ruido sucio'], [-7.5, 0.3, 'Noise rock · Muro']], { div: 0.5, fb: 0.45, tone: 2400, rev: 'sala', size: 0.9 }, 'Cold wave · Metálico'),
    'Shoegaze': MX([[-7, 0, 'Shoegaze · Hundida'], [-5.5, 0, 'Dark wave · Sinte grave'], [-7.5, -0.35, 'The Cure · Disintegration'], [-8, 0.35, 'Solina · Ensemble'], [-5.5, 0, 'Noise rock · Muro']], { div: 1, fb: 0.4, tone: 2600, rev: 'catedral', size: 1.1 }, 'Dark wave · Profundo y envolvente'),
    'Dream pop': MX([[-7, 0, 'Máquina 80s · Caja con puerta'], [-5.5, 0, 'Cold wave · Chorus frío'], [-8.5, -0.3, 'The Cure · Disintegration'], [-9.5, 0.3, 'Juno · Chorus II'], [-7.5, 0.25, 'Gótico · Delay largo']], { div: 0.75, fb: 0.42, tone: 3400, rev: 'hall', size: 1.3 }, 'Dark wave · Profundo y envolvente'),
    'Pop ruidoso': MX([[-6, 0, 'Shoegaze · Hundida'], [-5.5, 0, 'Punk · Púa saturada'], [-9, -0.35, 'Noise · Ruido sucio'], [-10, 0.35, 'Punk · Órgano de garaje'], [-5, 0.15, 'Noise rock · Muro']], { div: 0.5, fb: 0.3, tone: 2600, rev: 'placa', size: 1.3 }, 'Noise rock · Pesado y abrasivo'),
    'Revival 2000': MX([[-5, 0, 'Punk · Garaje en directo'], [-5, 0, 'Post-punk · Hook (agudo con chorus)'], [-7, -0.3, 'Punk · Órgano de garaje'], [-10, 0.3, 'Juno · Chorus I'], [-7, 0.35, 'Guitarra post-punk · Chorus y eco']], { div: 0.5, fb: 0.22, tone: 3200, rev: 'sala', size: 0.9 }, 'Post-punk · Revival moderno')
  };
  // compensación de volumen por sonido (dB): los presets de sinte medían hasta 29 dB de diferencia con las mismas notas (23-12-2026)
  DH.TRIM = {"synth": {"Cuerdas Omni": 3.0, "Solina Ensemble": 3.5, "Pad Disintegration": 3.0, "Juno Pad Frío": 3.0, "Juno Brass": 3.0, "Lead Transcendent": 2.0, "Lead Odyssey": 9.0, "Secuencia MS-20": 8.5, "Secuencia SH-101": 6.0, "Campana DX": 1.0, "Órgano Frío": -1.5, "Piano Casete": 4.5, "Coro Vocal": 14, "Arpegio Frío": 7.0, "Ruido Industrial": 15.0}, "bass": {"Moog redondo": -1.0, "Moog G-funk": -1.0, "Moog seco": 0.5, "Rhodes grave": -2, "Rhodes con wah": -0.5, "Rhodes sucio": -2, "Reese corto": 0.5, "FM eléctrico": -2, "FM con pegada": -0.5, "FM suave": -1.0, "HH dedo boom bap": 0.5, "HH apagado seco": 0.5, "Funk slap y pop": 1.5, "Funk solo slap": 1.5, "Funk púa con wah": 2.5, "Funk dedo": 2.0, "Soul Motown": -0.5, "Soul Stax": 0.5, "Soul apagado": 0.5, "Jazz dedo": -1.0, "Jazz fusion": -0.5, "Nu soul profundo": -0.5, "Post punk púa": 1.0, "Post punk fuzz": -0.5, "Post punk corcheas": 0.5, "Disco octavas": 2.5, "Rock medio": -1.0}};
  // y por preset de efectos: la compresión y la saturación suben el volumen hasta 17 dB (medido en LUFS con la misma parte)
  DH.FXTRIM = {"drums": {"Seco": 13.5, "Post-punk · Hannett (seca con gated)": 6.5, "Gótico · Caja de ritmos grande": 6.5, "The Cure · Pornography (tom-tom)": 5.5, "Dark wave · Máquina 80s": 4.5, "Cold wave · Lo-fi apagada": 3.0, "EBM · Seca y dura": 3.5, "Punk · Garaje en directo": 1.5, "Noise rock · Aplastada": -2.5, "Deathrock · Tribal": 6.5, "Máquina 80s · Caja con puerta": 5.5, "Shoegaze · Hundida": 3.0, "Dub · Caja con eco": 7.0}, "bass": {"Seco": 5.0, "Post-punk · Hook (agudo con chorus)": -8.0, "The Cure · Gallup (flanger y fuzz)": -9.5, "Gótico · Púa con chorus": -8.0, "Dark wave · Sinte grave": -8.0, "Cold wave · Chorus frío": -7.5, "EBM · Secuencia dura": -10.0, "Punk · Púa saturada": -11.0, "Noise rock · Fuzz": -12.5, "Dub · Redondo delante": -3.5, "Dub · Profundo": -4.0}, "synth": {"Seco": 8.0, "Juno · Chorus I": 4.0, "Juno · Chorus II": 4.0, "Solina · Ensemble": 4.0, "Post-punk · Espacio Hannett": 7.0, "The Cure · Disintegration": 4.0, "Gótico · Catedral": 3.5, "Cold wave · Casete": -1.0, "Dark wave · Brillo 80s": -1.5, "EBM · Seco y duro": -9.0, "Noise · Ruido sucio": -7.5, "Punk · Órgano de garaje": -1.5}};
  Object.assign(DH.FXTRIM.bass, { 'Dos amplis (Tus Hermanas)': 2.5, 'Fuzz en paralelo con graves limpios': 7 });   // medidos igual (26.12.88)
  Object.assign(DH.TRIM.synth, { 'Bajo VI': 4.5, 'Marimba': 4.5, 'Metal industrial': 2, 'Zumbido fijo': 2, 'Tecla electrónica húmeda': 2 });
  // sonidos nuevos (26.12.90): ganancia antes de los efectos para que entren con el mismo nivel que los de siempre, y compensación por instrumento
  DH.LIBGAIN = {'dhs:sierra20':-4.5, 'dhs:rasposo20':-4.5, 'dhs:pulso20':-4.5, 'dhs:cuadrada101':-5.0, 'dhs:pluck101':0.5, 'dhs:odisea':-4.5, 'dhs:junobajo':-5.5, 'dhs:pluckdark':-2.0, 'dhs:redondo3':-6.5, 'dhs:profrio':-4.5, 'dhs:acido303':-4.0, 'dhs:acido303c':-5.0, 'dhs:fmdigital':-5.5, 'dhs:fmanalogico':-5.5, 'dhs:fmmetal':-5.0, 'dhs:pedal':-8.0, 'dhs:subseno':-4.5, 'dhs:olafria':-4.5, 'dhs:fuzzindus':-4.0, 'dhs:profeta':-2.5, 'dhs:solina':-7.5, 'dhs:solinabaja':-8.5, 'dhs:omnifria':-8.0, 'dhs:coro':-7.0, 'dhs:juno':-6.0, 'dhs:epianofm':-2.5, 'dhs:campanafm':-4.0, 'dhs:organofm':-6.5, 'dhs:metalfm':-5.5, 'dhs:acidolead':-3.0, 'dhs:secms20':-7.0, 'dhs:secfm':-6.0, 'dhs:leadfrio':-3.5, 'dhs:sincro':-3.0, 'dhs:voxfm':-3.5, 'dhs:brass':-1.0, 'dhs:barrido':-4.5, 'inst:b-jazz-pua':3.0, 'inst:b-jazz-seco':3.5, 'inst:b-roundwound':3.0, 'inst:b-flatwound':2.0, 'inst:b-precision':2.5, 'inst:b-negro':1.5, 'inst:b-azul':1.0, 'inst:b-contrabajo':0.5, 'inst:b-contrabajo-suave':0.5, 'inst:b-lately':1.0, 'inst:b-dx7':1.0, 'inst:gretsch':-2.5, 'inst:hofner':0.0, 'inst:gretsch-seca':0.5, 'inst:hofner-seca':4.0, 'inst:puente':0.5};
  DH.LIBTRIM = { 'dhs:bass': 0.5, 'inst:bass': 0.5, 'dhs:keys': 3, 'dhs:synth': 2 };
  DH.FXTRIM.gtr = { 'Seco': 7, 'Limpia · Combo con chorus': -1.5, 'Guitarra post-punk · Chorus y eco': -1, 'The Cure · Flanger': -1, 'Gótico · Delay largo': -2.5, 'McGeoch · Flanger por la fuerza': -1, 'Cold wave · Chorus y casete': 0, 'Cocteau · Nube': 2.5, 'Punk · Saturada': 2, 'Garaje · Combo roto': 3, 'Noise rock · Muro': 3, 'Shoegaze · Al revés': 0, 'Dub · Rasgueo con eco': -2.5 };
  DH.MIX_KIND = { drums: 0, bass: 1, synth: 2, keys: 3, loop: 4, gtr: 4 };   // posición de cada instrumento en tracks de DH.MIXPRESETS
  DH.STYLE_MIX = { mcr: 'Post-punk · Martin Hannett', cure: 'The Cure · Pornography', goth: 'Gótico · Sisters of Mercy', bauhaus: 'Dub gótico · Bauhaus', cold: 'Cold wave', molchat: 'Darkwave ruso', club: 'Darkwave club', ebm: 'EBM', siniestro: 'Siniestro 82 / Movida', death: 'Deathrock', punk: 'Punk', noise: 'Noise rock', sumo: 'Dub punk', sec83: 'Secuencias 83', disco: 'Disco-punk', tribal: 'Tribal gótico', indus: 'Industrial', shoe: 'Shoegaze', dream: 'Dream pop', pared: 'Pop ruidoso', revival: 'Revival 2000', punk180: 'Punk', stoner: 'Tus Hermanas · dos amplis', rapm: 'Tus Hermanas · dos amplis', bigb: 'Noise rock', posthc: 'Revival 2000', cruz: 'Disco-punk', halfdrop: 'Dub punk', steppers: 'Dub gótico · Bauhaus', newwave: 'Revival 2000', planet: 'Secuencias 83' };

  /* ---------------- presets de máster: los de SampledHead Editor (Ozone 9 + estilos) ---------------- */
  DH.MASTER_PRESETS = [];   // [{c, n, p}] — los rellena dh-master-presets.js
  DH.masterPreset = n => DH.MASTER_PRESETS.find(p => p.n === n) || null;

  /* ---------------- canal de una pista ---------------- */
  const DRV = 192;   // muestras que retrasa el sobremuestreo ×4 de la saturación (medido en Chrome): las demás señales se retrasan igual
  class Strip {
    constructor(ctx, id, dest, bus) {
      const c = ctx; this.ctx = c; this.id = id; this.dest = dest; this.bus = bus;
      this.in = c.createGain();
      this.hp = c.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.Q.value = 0.707;
      this.lo = c.createBiquadFilter(); this.lo.type = 'lowshelf';
      this.mid = c.createBiquadFilter(); this.mid.type = 'peaking'; this.mid.Q.value = 1;
      this.hi = c.createBiquadFilter(); this.hi.type = 'highshelf';
      const f = DH.EQF[id] || DH.EQF.synth; this.lo.frequency.value = f[0]; this.mid.frequency.value = f[1]; this.hi.frequency.value = f[2];
      this.comp = c.createDynamicsCompressor(); this.comp.knee.value = 6; this.mk = c.createGain();
      this.drive = DH.fx.drive(c); this.mod = DH.fx.chorus(c);
      this.vol = c.createGain(); this.pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); this.gate = c.createGain();
      this.sd = c.createGain(); this.sr = c.createGain(); this.sd.gain.value = 0; this.sr.gain.value = 0;
      this.vol.connect(this.pan); this.pan.connect(this.gate); this.gate.connect(dest);
      this.gate.connect(this.sd); this.sd.connect(bus.delay.input); this.gate.connect(this.sr); this.sr.connect(bus.reverb.input);
      // envíos de las piezas de la batería: siguen el fader de la pista
      this.prv = c.createGain(); this.pdl = c.createGain(); this.prv.connect(bus.reverb.input); this.pdl.connect(bus.delay.input);
      this.pieceSends = { rev: this.prv, dly: this.pdl };
      this.key = null; this.an = null; this.rk = null; this.rkKey = ''; this.bpm = 120; this.t0 = 0;
      this.pd = c.createDelay(0.02); this.pd.delayTime.value = DRV / c.sampleRate; this.pad = false;   // compensa el retraso de la saturación de las otras pistas
      this.dk = c.createGain();   // bajar la pista con cada bombo o caja
    }
    // movimientos (dh-mov.js): entre el panorama y la salida; solo se conecta en las pistas que los usan
    movOn() { if (this.mov || !DH.mov) return this.mov; const m = this.mov = new DH.mov.Sect(this.ctx, this.bus); try { this.pan.disconnect(this.gate); } catch (e) {} this.pan.connect(m.i); m.o.connect(this.gate); return m; }
    // rack: un solo nodo por pista con toda la cadena; se crea la primera vez que hace falta
    // los dos huecos del Move (fx.mvs) van detrás del rack, en el mismo nodo; si el rack va lo primero, en otro (rk2)
    rackNode(fx, two) {
      const mv = DH.MVFX ? DH.MVFX.live(fx) : [], pre = fx.rackPos === 'pre' && DH.rackOn(fx), src = two ? (pre ? mv : []) : (DH.rackOn(fx) ? fx.rack.filter(e => e.on) : []).concat(pre ? [] : mv); if (!this.ctx._dhRackOk || this.noRack || !src.length) return null;
      const L = src.map(e => ({ t: e.t, on: 1, p: Object.assign({}, e.p), id: e.id })), key = JSON.stringify(L); if (two) return this.rk2 = this.nodeOf(this.rk2, L, key, 'rkKey2');
      if (!this.rk) this.rk = new AudioWorkletNode(this.ctx, 'dh-rack', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { rack: L, bpm: this.bpm, t0: this.t0 } }), this.rk.onprocessorerror = e => { if (this.bus.onfail) this.bus.onfail(this, 'rack', e && e.message || 'el procesador se ha parado'); }, this.rk.port.onmessage = e => { if (e.data && e.data.bad && this.bus.onfail) this.bus.onfail(this, 'efecto', e.data.bad + ': ' + e.data.why); };
      else if (key !== this.rkKey) this.rk.port.postMessage({ rack: L });
      this.rkKey = key; return this.rk;
    }
    nodeOf(nd, L, key, kk) { if (!nd) { nd = new AudioWorkletNode(this.ctx, 'dh-rack', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { rack: L, bpm: this.bpm, t0: this.t0 } }); nd.onprocessorerror = e => { if (this.bus.onfail) this.bus.onfail(this, 'rack', e && e.message || 'el procesador se ha parado'); }; } else if (key !== this[kk]) nd.port.postMessage({ rack: L }); this[kk] = key; return nd; }
    clock(bpm, t0) { if (bpm) this.bpm = bpm; if (t0 != null) this.t0 = t0; for (const k of [this.rk, this.rk2]) if (k) k.port.postMessage({ bpm: this.bpm, t0: this.t0 }); }
    duckAt(t, amt, rel) { const g = this.dk.gain, k = Math.max(t, this.ctx.currentTime); g.setTargetAtTime(1 - amt, k, 0.004); g.setTargetAtTime(1, k + 0.035, Math.max(0.02, rel / 2.5)); }
    duckOff(t) { this.dk.gain.cancelScheduledValues(t); this.dk.gain.setTargetAtTime(1, t, 0.02); }
    // «graves limpios»: por debajo del corte la señal no pasa por saturación ni modulación (Linkwitz-Riley de 4.º orden)
    cross() {
      if (this.xo) return this.xo; const c = this.ctx, f = t => { const b = c.createBiquadFilter(); b.type = t; b.Q.value = 0.7071; return b; };
      const l1 = f('lowpass'), l2 = f('lowpass'), h1 = f('highpass'), h2 = f('highpass'), i = c.createGain(); const dl = c.createDelay(0.02); l1.connect(l2); l2.connect(dl); h1.connect(h2); i.connect(l1); i.connect(h1);
      return this.xo = { input: i, low: dl, output: h2, late: v => { dl.delayTime.value = v ? DRV / c.sampleRate : 0; }, f: v => { for (const b of [l1, l2, h1, h2]) b.frequency.value = v; } };
    }
    // vuelve a crear el rack (o lo quita del todo) sin tocar los ajustes de la pista
    resetRack(off) { for (const k of [this.rk, this.rk2]) if (k) { try { k.disconnect(); } catch (e) {} k.onprocessorerror = null; } this.rk = this.rk2 = null; this.rkKey = this.rkKey2 = ''; this.noRack = !!off; this.key = null; try { this.in.disconnect(); this.vol && this.hp.disconnect(); } catch (e) {} }
    // dos puntos de escucha (entrada y salida de la pista) para saber si algo se ha quedado mudo
    probe() { if (!this.a1) { const an = () => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0; return a; }; this.a1 = an(); this.a2 = an(); this.pb = new Float32Array(2048); this.in.connect(this.a1); this.pan.connect(this.a2); } const pk = a => { a.getFloatTimeDomainData(this.pb); let p = 0; for (const v of this.pb) p = Math.max(p, Math.abs(v)); return p; }; return [pk(this.a1), pk(this.a2)]; }
    // conecta solo los módulos que están en uso (lo que no suena no gasta CPU)
    wire(fx) {
      const pre = fx.rackPos === 'pre' && DH.rackOn(fx), rk = this.rackNode(fx), rk2 = this.rackNode(fx, true), on = [this.in];
      if (rk && pre) on.push(rk);
      if (fx.hp > 0) on.push(this.hp);
      if (fx.lo || fx.mid || fx.hi) on.push(this.lo, this.mid, this.hi);
      if (fx.comp > 0) on.push(this.comp, this.mk);
      const col = fx.drive > 0 || (fx.mod && fx.modAmt > 0) || fx.xoKeep, xo = fx.xo > 0 && col ? this.cross() : null; if (xo) { xo.f(fx.xo); xo.late(fx.drive > 0); on.push(xo); }
      if (fx.drive > 0) on.push(this.drive);
      if (fx.mod && fx.modAmt > 0) on.push(this.mod);
      const pad = this.pad && !(fx.drive > 0); if (pad) on.push(this.pd);
      if (rk && !pre) on.push(rk); if (rk2) on.push(rk2);
      if (fx.duck > 0) on.push(this.dk);
      on.push(this.vol);
      const key = on.map(n => n === this.in ? 'i' : n === this.hp ? 'h' : n === this.lo ? 'e' : n === this.comp ? 'c' : n === this.drive ? 'd' : n === this.mod ? 'm' : n === this.vol ? 'v' : n === this.xo ? 'x' : n === this.rk ? 'r' : n === this.rk2 ? 'q' : n === this.dk ? 'k' : n === this.pd ? 'p' : '').join('');
      if (key === this.key) return; this.key = key;
      for (const n of [this.in, this.hp, this.hi, this.mk, this.drive.output, this.mod.output, this.dk, this.pd].concat([this.rk, this.rk2].filter(Boolean))) try { n.disconnect(); } catch (e) {}
      this.lo.disconnect(); this.mid.disconnect(); this.comp.disconnect(); this.lo.connect(this.mid); this.mid.connect(this.hi); this.comp.connect(this.mk);
      if (this.xo) { try { this.xo.low.disconnect(); this.xo.output.disconnect(); } catch (e) {} if (xo) xo.low.connect(pad ? this.pd : rk && !pre ? rk : rk2 ? rk2 : fx.duck > 0 ? this.dk : this.vol); }
      const outOf = n => n === this.lo ? this.hi : n === this.comp ? this.mk : n.output || n, inOf = n => n.input || n;
      const seq = on.filter(n => n !== this.mid && n !== this.hi && n !== this.mk);
      for (let i = 0; i < seq.length - 1; i++) outOf(seq[i]).connect(inOf(seq[i + 1]));
      if (this.a1) this.in.connect(this.a1);
    }
    set(tr, fx, on) {
      if (DH.MVFX) fx = DH.MVFX.eff(fx, tr.inst === 'drums' || tr.inst === 'pads');
      const c = this.ctx, t = c.currentTime, f = DH.EQF[this.id] || DH.EQF.synth, off = !!c.startRendering;   // al exportar, los valores entran de golpe (sin rampa en el primer golpe)
      const to = (p, v, k) => { if (off) p.value = v; else p.setTargetAtTime(v, t, k); };
      this.wire(fx);
      to(this.hp.frequency, Math.max(20, fx.hp || 20), 0.02);
      to(this.lo.gain, fx.lo || 0, 0.02); to(this.mid.gain, fx.mid || 0, 0.02); to(this.hi.gain, fx.hi || 0, 0.02);
      to(this.mid.frequency, fx.midF || f[1], 0.02);
      const a = fx.comp || 0; this.comp.threshold.value = -6 - 24 * a; this.comp.ratio.value = 1.5 + 4.5 * a; this.comp.attack.value = this.id === 'drums' ? 0.012 : 0.006; this.comp.release.value = 0.16; this.mk.gain.value = dB(a * 6);
      this.drive.set(fx.drive || 0);
      const m = fx.modAmt || 0;
      if (fx.mod === 'flanger') this.mod.set(m * 0.8, 0.22, 0.95, 0.003, 0.55); else if (fx.mod === 'ensemble') this.mod.set(m * 0.9, 1.1, 0.9, 0.005, 0); else this.mod.set(m * 0.85, 0.6, 0.55, 0.007, 0);
      const lv = on ? dB(tr.vol) : 0; to(this.vol.gain, lv, 0.015); to(this.prv.gain, lv, 0.015); to(this.pdl.gain, lv, 0.015);
      if (this.pan.pan) to(this.pan.pan, tr.pan || 0, 0.02);
      to(this.sd.gain, fx.dly || 0, 0.02); to(this.sr.gain, fx.rev || 0, 0.02);
    }
    setKind(id) {   // la pista cambia de instrumento: frecuencias de su EQ
      this.id = id; const f = DH.EQF[id] || DH.EQF.synth; this.lo.frequency.value = f[0]; this.mid.frequency.value = f[1]; this.hi.frequency.value = f[2];
    }
    meter(on) {   // medidor (solo mientras se ve el mezclador)
      if (on && !this.an) { this.an = this.ctx.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = 0; this.gate.connect(this.an); this.buf = new Float32Array(512); }
      else if (!on && this.an) { try { this.gate.disconnect(this.an); } catch (e) {} this.an = null; }
    }
    level() { if (!this.an) return 0; this.an.getFloatTimeDomainData(this.buf); let p = 0; for (const v of this.buf) p = Math.max(p, Math.abs(v)); return p; }
  }

  /* ---------------- máster ---------------- */
  // live: 'full' (cadena completa), 'lite' (sin multibanda ni exciter; imager de una banda), 'off'
  DH.masterParams = function (preset, m, live) {
    const MD = G.MasterDSP && G.MasterDSP.defaults ? G.MasterDSP.defaults() : { bypass: 0, inG: 0, outG: 0, eq: [], cp: null, dy: null, ex: null, tp: null, im: null, mx: null };
    const mv = !!(m.mvs && DH.MVFX), pr = preset && !mv ? JSON.parse(JSON.stringify(preset.p)) : {};   // con los dos huecos del Move puestos, detrás solo queda el limitador
    const p = Object.assign(MD, pr);
    if (!p.mx) p.mx = { g: 0, c: -1, ch: 0, mo: 2 };   // siempre con techo: nada pasa de −1 dB
    p.mx.g = (p.mx.g || 0) + (mv ? 0 : m.push || 0); if (m.ceil != null) p.mx.c = m.ceil;
    if (live === 'lite') { p.dy = null; p.ex = null; if (p.im && p.im.n > 1) p.im = { n: 1, x: [], w: [p.im.w.reduce((a, b) => a + b, 0) / p.im.w.length] }; }
    return p;
  };
  function moduleUrls() {
    const el = document.getElementById('masterdsp');   // versión de un archivo: el código va dentro
    if (!el) return [new URL('master-dsp.js', location.href).href];
    const t = el.textContent; let b64 = ''; try { b64 = btoa(unescape(encodeURIComponent(t))); } catch (e) {}
    return [URL.createObjectURL(new Blob([t], { type: 'application/javascript' })), 'data:text/javascript;base64,' + b64];   // desde el disco (file://) el blob no vale
  }
  // rack: el mismo archivo que usa la página (en la versión de un archivo, como texto)
  async function loadRack(ctx) {
    if (!ctx.audioWorklet) return false;
    if (!ctx._dhRack) ctx._dhRack = (async () => {
      const el = document.getElementById('rackdsp'), urls = []; if (el) { const t = el.textContent; urls.push(URL.createObjectURL(new Blob([t], { type: 'application/javascript' }))); try { urls.push('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(t)))); } catch (e) {} } else urls.push(new URL('rack-dsp.js', location.href).href);
      let err; for (const u of urls) { try { await ctx.audioWorklet.addModule(u); ctx._dhRackOk = true; return true; } catch (e) { err = e; } } console.warn('[DarkHead] rack', err); return false; })();
    return ctx._dhRack;
  }
  async function loadMaster(ctx) {
    if (!ctx.audioWorklet) throw new Error('sin AudioWorklet');
    if (!ctx._dhMaster) ctx._dhMaster = (async () => { let err; for (const u of moduleUrls()) { try { await ctx.audioWorklet.addModule(u); return; } catch (e) { err = e; } } throw err; })();
    await ctx._dhMaster;
    return new AudioWorkletNode(ctx, 'master-fx', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  }

  /* ---------------- mezclador completo ---------------- */
  // tracks: ids de las pistas. opts: {light: móvil, maxRev: segundos}
  DH.Mixer = class Mixer {
    constructor(ctx, ids, opts) {
      const c = ctx; this.ctx = c; this.opts = opts || {}; this.light = !!this.opts.light;
      this.sum = c.createGain(); this.fader = c.createGain(); this.safe = c.createWaveShaper(); this.out = c.createGain();
      const k = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1, a = Math.abs(x); k[i] = a < 0.9 ? x : Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1)); } this.safe.curve = k;
      this.delay = DH.fx.delay(c); this.reverb = DH.fx.reverb(c); this.delay.output.connect(this.sum); this.reverb.output.connect(this.sum);
      this.strips = ids.map(id => id ? new Strip(c, id, this.sum, this) : null);   // null: pista que no hace falta (exportar una sola)
      this.tracks = this.strips;   // compatibilidad: G.tracks[i].in
      this.sum.connect(this.fader); this.fader.connect(this.safe); this.safe.connect(this.out); this.out.connect(c._out || c.destination); this.hear = '';
      this.node = null; this.liveMode = 'full'; this.meterCb = null; this.mt = null; this.lastPreset = null;
    }
    async initMaster(liveSetting) {
      this.liveSetting = liveSetting || 'auto'; this.liveMode = this.liveSetting === 'auto' ? (this.light ? 'lite' : 'full') : this.liveSetting;
      try { this.node = await loadMaster(this.ctx); this.node.port.onmessage = e => { if (e.data && e.data.m) { this.mt = e.data.m; if (this.meterCb) this.meterCb(this.mt); } }; }
      catch (e) { console.warn('[DarkHead] máster', e); this.node = null; this.err = e.message || String(e); }
      await loadRack(this.ctx); this.route();
    }
    // escucha: en mono o como un altavoz pequeño (solo se oye así; no cambia lo que se exporta)
    listen(m) {
      if (m === this.hear) return; this.hear = m; const c = this.ctx; try { this.out.disconnect(); } catch (e) {} if (!m) { this.out.connect(c._out || c.destination); return; }
      if (!this.mono) { this.mono = c.createGain(); this.mono.channelCount = 1; this.mono.channelCountMode = 'explicit'; const f = (t, v, q) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = v; b.Q.value = q; return b; }; this.spk = [f('highpass', 220, 0.8), f('highpass', 180, 0.7), f('peaking', 1800, 0.8), f('lowpass', 7500, 0.7)]; this.spk[2].gain.value = 5; for (let i = 0; i < 3; i++) this.spk[i].connect(this.spk[i + 1]); this.spk[3].connect(c._out || c.destination); }
      try { this.mono.disconnect(); } catch (e) {} this.out.connect(this.mono); this.mono.connect(m === 'mono' ? c._out || c.destination : this.spk[0]);
    }
    vozIn() { if (!this.vz) this.vz = new Strip(this.ctx, 'voz', this.sum, this); return this.vz.in; }   // canal de la voz (fuera de las 4 pistas)
    clock(bpm, t0) { if (bpm) this.bpm = bpm; if (t0 != null) this.t0 = t0; if (this.mrk) this.mrk.port.postMessage({ bpm: this.bpm, t0: this.t0 }); if (this.vz) this.vz.clock(bpm, t0); this.strips.forEach(s => s && s.clock(bpm, t0)); }
    // golpe de batería a la hora t: baja las pistas que lo tengan puesto
    duck(S, note, t) { const w = note === 36 ? 'kick' : note === 38 || note === 42 ? 'snare' : ''; if (!w) return; S.tracks.forEach((tr, i) => { const f = tr.fx, s = this.strips[i]; if (tr.inst !== 'drums' && s && f && f.duck > 0 && f.duckBy === w) s.duckAt(t, Math.min(0.97, f.duck), f.duckT || 0.18); }); }
    route() {
      try { this.sum.disconnect(); } catch (e) {} if (this.node) try { this.node.disconnect(); } catch (e) {}
      if (this.mrk) try { this.mrk.disconnect(); this.mpre.disconnect(); } catch (e) {}
      const mk = this.mrkOn && this.liveMode !== 'off'; if (mk) { this.sum.connect(this.mpre); this.mpre.connect(this.mrk); }
      if (this.node && this.liveMode !== 'off') { (mk ? this.mrk : this.sum).connect(this.node); this.node.connect(this.fader); } else (mk ? this.mrk : this.sum).connect(this.fader);
    }
    apply(S, bpm) {
      const vz = S.voz && S.voz.on ? S.voz : null, anySolo = S.tracks.some(t => t.solo) || !!(vz && vz.solo); if (vz) { this.vozIn(); if (this.vz.bpm !== bpm) this.vz.clock(bpm); } this.strips.forEach(s => { if (s && s.bpm !== bpm) s.clock(bpm); });
      const late = S.tracks.some(t => t.fx && t.fx.drive > 0); S.tracks.forEach((tr, i) => { const st = this.strips[i]; if (st) st.pad = late; if (st) st.set(tr, tr.fx || DH.FX0, !tr.mute && (!anySolo || tr.solo)); });
      if (vz) { this.vz.pad = late; this.vz.set(vz, vz.fx || DH.FX0, !vz.mute && (!anySolo || vz.solo)); }
      const sd = S.sends;
      this.delay.set(Math.min(3.9, (sd.div || 0.75) * 60 / bpm), sd.fb == null ? 0.35 : sd.fb, sd.tone || 3000);
      this.reverb.set(sd.rev || 'sala', sd.size || 1, this.maxRev || (this.light ? 1.8 : 6));
      if (this.ctx.startRendering) this.fader.gain.value = dB(S.master.vol || 0); else this.fader.gain.setTargetAtTime(dB(S.master.vol || 0), this.ctx.currentTime, 0.02);
      this.setMaster(S.master);
    }
    setMaster(m, force) {
      const ls = this.liveSetting || m.live || 'auto', live = ls === 'auto' ? (this.light ? 'lite' : 'full') : ls;
      const L = m.mvs && DH.MVFX && this.ctx._dhRackOk ? DH.MVFX.live(m).map(e => ({ t: e.t, on: 1, p: Object.assign({}, e.p), id: e.id })) : null, was = this.mrkOn; this.mrkOn = !!L;
      if (L) { const k = JSON.stringify(L); if (!this.mrk) { this.mpre = this.ctx.createGain(); this.mrk = new AudioWorkletNode(this.ctx, 'dh-rack', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { rack: L, bpm: this.bpm || 120, t0: this.t0 || 0 } }); } else if (k !== this.mrkKey) this.mrk.port.postMessage({ rack: L }); this.mrkKey = k; this.mpre.gain.value = dB(m.push || 0); }
      if (live !== this.liveMode || was !== this.mrkOn) { this.liveMode = live; this.route(); }
      if (!this.node) return;
      const key = JSON.stringify([m.preset, m.push, m.ceil, live, !!L]); if (key === this.lastPreset && !force) return; this.lastPreset = key;
      this.node.port.postMessage({ p: DH.masterParams(DH.masterPreset(m.preset), m, live === 'off' ? 'full' : live) });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
