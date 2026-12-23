/* DarkHead — mezclador: canal por pista (EQ, compresor, saturación, chorus/flanger, panorama, envíos), buses de delay y
 * reverb, máster con la cadena de SampledHead Editor (worklet «master-fx» de master-dsp.js) y los presets de mezcla.
 * Para el móvil: los módulos apagados no se conectan (no gastan), la reverb se acorta y el máster en directo va «ligero»
 * (sin dinámica multibanda ni exciter); al exportar siempre se usa la cadena completa. */
(function (G) {
  'use strict';
  const DH = G.DH;
  const dB = x => Math.pow(10, x / 20);

  /* ---------------- EQ de cada pista: frecuencias de graves, medios y agudos ---------------- */
  DH.EQF = { drums: [80, 400, 6000], bass: [80, 800, 3000], synth: [200, 1200, 6000], keys: [200, 1200, 6000], loop: [120, 900, 5000] };
  DH.MIDF = [250, 400, 600, 800, 1200, 2000, 3000];
  DH.MODS = { '': 'Sin modulación', chorus: 'Chorus', flanger: 'Flanger', ensemble: 'Ensemble (Solina)' };
  DH.FX0 = { preset: 'Seco', hp: 0, lo: 0, mid: 0, midF: 0, hi: 0, comp: 0, drive: 0, mod: '', modAmt: 0, dly: 0, rev: 0 };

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
      'Dub · Profundo': P({ hp: 25, lo: 4, mid: -1, midF: 600, hi: -4, comp: 0.5, dly: 0.25 })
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
  DH.TRIM = {"synth": {"Cuerdas Omni": 3.0, "Solina Ensemble": 3.5, "Pad Disintegration": 3.0, "Juno Pad Frío": 3.0, "Juno Brass": 3.0, "Lead Transcendent": 2.0, "Lead Odyssey": 9.0, "Secuencia MS-20": 9.0, "Secuencia SH-101": 6.0, "Campana DX": 1.0, "Órgano Frío": -1.5, "Piano Casete": 4.5, "Coro Vocal": 14, "Arpegio Frío": 7.0, "Ruido Industrial": 14}, "bass": {"Moog redondo": -1.0, "Moog G-funk": -1.0, "Moog seco": 0.5, "Rhodes grave": -2, "Rhodes con wah": -0.5, "Rhodes sucio": -2, "Reese corto": 0.5, "FM eléctrico": -2, "FM con pegada": -0.5, "FM suave": -1.0, "HH dedo boom bap": 0.5, "HH apagado seco": 0.5, "Funk slap y pop": 1.5, "Funk solo slap": 1.5, "Funk púa con wah": 2.5, "Funk dedo": 2.0, "Soul Motown": -0.5, "Soul Stax": 0.5, "Soul apagado": 0.5, "Jazz dedo": -1.0, "Jazz fusion": -0.5, "Nu soul profundo": -0.5, "Post punk púa": 1.0, "Post punk fuzz": -0.5, "Post punk corcheas": 0.5, "Disco octavas": 2.5, "Rock medio": -1.0}};
  // y por preset de efectos: la compresión y la saturación suben el volumen hasta 17 dB (medido en LUFS con la misma parte)
  DH.FXTRIM = {"drums": {"Seco": 13.5, "Post-punk · Hannett (seca con gated)": 6.5, "Gótico · Caja de ritmos grande": 6.5, "The Cure · Pornography (tom-tom)": 5.5, "Dark wave · Máquina 80s": 4.5, "Cold wave · Lo-fi apagada": 3.0, "EBM · Seca y dura": 3.5, "Punk · Garaje en directo": 1.5, "Noise rock · Aplastada": -2.5, "Deathrock · Tribal": 6.5, "Máquina 80s · Caja con puerta": 5.5, "Shoegaze · Hundida": 3.0, "Dub · Caja con eco": 7.0}, "bass": {"Seco": 5.0, "Post-punk · Hook (agudo con chorus)": -8.0, "The Cure · Gallup (flanger y fuzz)": -9.5, "Gótico · Púa con chorus": -8.0, "Dark wave · Sinte grave": -8.0, "Cold wave · Chorus frío": -7.5, "EBM · Secuencia dura": -10.0, "Punk · Púa saturada": -11.0, "Noise rock · Fuzz": -12.5, "Dub · Redondo delante": -3.5, "Dub · Profundo": -4.0}, "synth": {"Seco": 8.0, "Juno · Chorus I": 4.0, "Juno · Chorus II": 4.0, "Solina · Ensemble": 4.0, "Post-punk · Espacio Hannett": 7.0, "The Cure · Disintegration": 4.0, "Gótico · Catedral": 3.5, "Cold wave · Casete": -1.0, "Dark wave · Brillo 80s": -1.5, "EBM · Seco y duro": -9.0, "Noise · Ruido sucio": -7.5, "Punk · Órgano de garaje": -1.5}};
  DH.MIX_KIND = { drums: 0, bass: 1, synth: 2, keys: 3, loop: 4 };   // posición de cada instrumento en tracks de DH.MIXPRESETS
  DH.STYLE_MIX = { mcr: 'Post-punk · Martin Hannett', cure: 'The Cure · Pornography', goth: 'Gótico · Sisters of Mercy', bauhaus: 'Dub gótico · Bauhaus', cold: 'Cold wave', molchat: 'Darkwave ruso', club: 'Darkwave club', ebm: 'EBM', siniestro: 'Siniestro 82 / Movida', death: 'Deathrock', punk: 'Punk', noise: 'Noise rock', sumo: 'Dub punk', sec83: 'Secuencias 83', disco: 'Disco-punk', tribal: 'Tribal gótico', indus: 'Industrial', shoe: 'Shoegaze', dream: 'Dream pop', pared: 'Pop ruidoso', revival: 'Revival 2000' };

  /* ---------------- presets de máster: los de SampledHead Editor (Ozone 9 + estilos) ---------------- */
  DH.MASTER_PRESETS = [];   // [{c, n, p}] — los rellena dh-master-presets.js
  DH.masterPreset = n => DH.MASTER_PRESETS.find(p => p.n === n) || null;

  /* ---------------- canal de una pista ---------------- */
  class Strip {
    constructor(ctx, id, dest, bus) {
      const c = ctx; this.ctx = c; this.id = id; this.dest = dest;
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
      this.key = null; this.an = null;
    }
    // «graves limpios»: por debajo del corte la señal no pasa por saturación ni modulación (Linkwitz-Riley de 4.º orden)
    cross() {
      if (this.xo) return this.xo; const c = this.ctx, f = t => { const b = c.createBiquadFilter(); b.type = t; b.Q.value = 0.7071; return b; };
      const l1 = f('lowpass'), l2 = f('lowpass'), h1 = f('highpass'), h2 = f('highpass'), i = c.createGain(); l1.connect(l2); h1.connect(h2); i.connect(l1); i.connect(h1);
      return this.xo = { input: i, low: l2, output: h2, f: v => { for (const b of [l1, l2, h1, h2]) b.frequency.value = v; } };
    }
    // conecta solo los módulos que están en uso (lo que no suena no gasta CPU)
    wire(fx) {
      const on = [this.in];
      if (fx.hp > 0) on.push(this.hp);
      if (fx.lo || fx.mid || fx.hi) on.push(this.lo, this.mid, this.hi);
      if (fx.comp > 0) on.push(this.comp, this.mk);
      const col = fx.drive > 0 || (fx.mod && fx.modAmt > 0), xo = fx.xo > 0 && col ? this.cross() : null; if (xo) { xo.f(fx.xo); on.push(xo); }
      if (fx.drive > 0) on.push(this.drive);
      if (fx.mod && fx.modAmt > 0) on.push(this.mod);
      on.push(this.vol);
      const key = on.map(n => n === this.in ? 'i' : n === this.hp ? 'h' : n === this.lo ? 'e' : n === this.comp ? 'c' : n === this.drive ? 'd' : n === this.mod ? 'm' : n === this.vol ? 'v' : n === this.xo ? 'x' : '').join('');
      if (key === this.key) return; this.key = key;
      for (const n of [this.in, this.hp, this.hi, this.mk, this.drive.output, this.mod.output]) try { n.disconnect(); } catch (e) {}
      this.lo.disconnect(); this.mid.disconnect(); this.comp.disconnect(); this.lo.connect(this.mid); this.mid.connect(this.hi); this.comp.connect(this.mk);
      if (this.xo) { try { this.xo.low.disconnect(); this.xo.output.disconnect(); } catch (e) {} if (xo) xo.low.connect(this.vol); }
      const outOf = n => n === this.lo ? this.hi : n === this.comp ? this.mk : n.output || n, inOf = n => n.input || n;
      const seq = on.filter(n => n !== this.mid && n !== this.hi && n !== this.mk);
      for (let i = 0; i < seq.length - 1; i++) outOf(seq[i]).connect(inOf(seq[i + 1]));
    }
    set(tr, fx, on) {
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
    const pr = preset ? JSON.parse(JSON.stringify(preset.p)) : {};
    const p = Object.assign(MD, pr);
    if (!p.mx) p.mx = { g: 0, c: -1, ch: 0, mo: 2 };   // siempre con techo: nada pasa de −1 dB
    p.mx.g = (p.mx.g || 0) + (m.push || 0); if (m.ceil != null) p.mx.c = m.ceil;
    if (live === 'lite') { p.dy = null; p.ex = null; if (p.im && p.im.n > 1) p.im = { n: 1, x: [], w: [p.im.w.reduce((a, b) => a + b, 0) / p.im.w.length] }; }
    return p;
  };
  function moduleUrls() {
    const el = document.getElementById('masterdsp');   // versión de un archivo: el código va dentro
    if (!el) return [new URL('master-dsp.js', location.href).href];
    const t = el.textContent; let b64 = ''; try { b64 = btoa(unescape(encodeURIComponent(t))); } catch (e) {}
    return [URL.createObjectURL(new Blob([t], { type: 'application/javascript' })), 'data:text/javascript;base64,' + b64];   // desde el disco (file://) el blob no vale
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
      this.sum.connect(this.fader); this.fader.connect(this.safe); this.safe.connect(this.out); this.out.connect(c.destination);
      this.node = null; this.liveMode = 'full'; this.meterCb = null; this.mt = null; this.lastPreset = null;
    }
    async initMaster(liveSetting) {
      this.liveSetting = liveSetting || 'auto'; this.liveMode = this.liveSetting === 'auto' ? (this.light ? 'lite' : 'full') : this.liveSetting;
      try { this.node = await loadMaster(this.ctx); this.node.port.onmessage = e => { if (e.data && e.data.m) { this.mt = e.data.m; if (this.meterCb) this.meterCb(this.mt); } }; }
      catch (e) { console.warn('[DarkHead] máster', e); this.node = null; this.err = e.message || String(e); }
      this.route();
    }
    route() {
      try { this.sum.disconnect(); } catch (e) {} if (this.node) try { this.node.disconnect(); } catch (e) {}
      if (this.node && this.liveMode !== 'off') { this.sum.connect(this.node); this.node.connect(this.fader); } else this.sum.connect(this.fader);
    }
    apply(S, bpm) {
      const anySolo = S.tracks.some(t => t.solo);
      S.tracks.forEach((tr, i) => { const st = this.strips[i]; if (st) st.set(tr, tr.fx || DH.FX0, !tr.mute && (!anySolo || tr.solo)); });
      const sd = S.sends;
      this.delay.set(Math.min(3.9, (sd.div || 0.75) * 60 / bpm), sd.fb == null ? 0.35 : sd.fb, sd.tone || 3000);
      this.reverb.set(sd.rev || 'sala', sd.size || 1, this.light ? 1.8 : 6);
      if (this.ctx.startRendering) this.fader.gain.value = dB(S.master.vol || 0); else this.fader.gain.setTargetAtTime(dB(S.master.vol || 0), this.ctx.currentTime, 0.02);
      this.setMaster(S.master);
    }
    setMaster(m, force) {
      const ls = this.liveSetting || m.live || 'auto', live = ls === 'auto' ? (this.light ? 'lite' : 'full') : ls;
      if (live !== this.liveMode) { this.liveMode = live; this.route(); }
      if (!this.node) return;
      const key = JSON.stringify([m.preset, m.push, m.ceil, live]); if (key === this.lastPreset && !force) return; this.lastPreset = key;
      this.node.port.postMessage({ p: DH.masterParams(DH.masterPreset(m.preset), m, live === 'off' ? 'full' : live) });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
