/* DarkHead — generadores (batería, bajo, sinte y teclas) por estilo, y canción completa por escenas.
 * Notas en negras: {t, d, p, v}. Batería con el mapa de notas de Bedroom Drummer (DH.PIECES).
 * Los estilos son aproximaciones inspiradas en bandas (patrón, registro, sonido), no copias. */
(function (G) {
  'use strict';
  const DH = G.DH;

  DH.SCALES = [
    { name: 'Menor natural', st: [0, 2, 3, 5, 7, 8, 10] },
    { name: 'Frigio', st: [0, 1, 3, 5, 7, 8, 10] },
    { name: 'Dórico', st: [0, 2, 3, 5, 7, 9, 10] },
    { name: 'Menor armónica', st: [0, 2, 3, 5, 7, 8, 11] },
    { name: 'Pentatónica menor', st: [0, 3, 5, 7, 10], harm: 0 },
    { name: 'Mayor', st: [0, 2, 4, 5, 7, 9, 11] },
    { name: 'Mixolidio', st: [0, 2, 4, 5, 7, 9, 10] },
    { name: 'Mixolidia con sexta menor', st: [0, 2, 4, 5, 7, 8, 10] }
  ];
  DH.PROGS = [
    { name: 'i – VI – VII', d: [0, 5, 6, 6] }, { name: 'i – iv', d: [0, 0, 3, 3] }, { name: 'i – bII (frigio)', d: [0, 0, 1, 1] },
    { name: 'i – bVII – VI', d: [0, 6, 5, 5] }, { name: 'Pedal en la tónica', d: [0, 0, 0, 0] }, { name: 'Dos acordes: i – VI', d: [0, 5, 0, 5] },
    { name: 'i – VI – III – VII', d: [0, 5, 2, 6] }, { name: 'i – iv – v', d: [0, 3, 4, 4] }, { name: 'i – IV (dórico)', d: [0, 0, 3, 3] }, { name: 'i – v – VI – iv', d: [0, 4, 5, 3] }
  ];
  // patrones de batería: 16 pasos por compás; x acento, o normal, . fantasma
  const DP = {
    jd: { 36: 'x-------x-x-----', 38: '----x-------x---', 57: 'o-o-o-o-o-o-o-o-', 51: '--------------o-' },
    cure: { 36: 'x-----x-x-------', 38: '----x-------x---', 57: 'o.o.o.o.o.o.o.o.' },
    gothic: { 36: 'x---x---x---x---', 38: '----x-------x---', 57: 'o.o.o.o.o.o.o.o.', 91: '----o-------o---' },
    motorik: { 36: 'x---x-x-x---x-x-', 38: '----x-------x---', 57: 'o-o-o-o-o-o-o-o-' },
    coldwave: { 36: 'x-------x-------', 42: '------------x---', 65: '--o---o---o---o-' },
    darkclub: { 36: 'x---x---x---x---', 38: '----x-------x---', 68: '--o---o---o---o-', 57: '.-..-..-.-..-..-' },
    ebm: { 36: 'x---x---x---x---', 38: '----x-------x---', 57: '.o.o.o.o.o.o.o.o', 42: '-------o-------o' },
    punk: { 36: 'x-------x-x-----', 38: '----x-------x---', 58: 'x-x-x-x-x-x-x-x-' },
    deathrock: { 36: 'x-------x-------', 38: '--------x-------', 51: 'o-o-o-o-o-o-o-o-', 45: '---o-------o----' },
    onedrop: { 36: '--------x-------', 42: '--------x-------', 57: 'o-o-o-o-o-o-o-o-', 68: '--------------o-' },
    siniestro: { 36: 'x-----x-x-----x-', 38: '----x-------x---', 57: 'o-o-o-o-o-o-o---', 68: '--------------o-' },
    bauhaus: { 36: 'x--x------x-----', 42: '----x-------x---', 51: '------o-------o-', 57: 'o---o---o---o---' },
    // 26.12.85 (guía de técnicas): un patrón de 32 pasos dura dos compases
    sec83: { 36: 'x---x---x---x---x---x---x-x-x-xx', 38: '----x-------x-------x-------x---', 57: 'o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.', 68: '--o---o---o---o---o---o---o---o-' },
    sec83b: { 36: 'x---x---x---x---x---x---x-x-x-xx', 38: '----x-------x-------x-------x-xx', 68: '--x---x---x---x---x---x---x---x-', 45: '---------------------------o--o-' },
    disco: { 36: 'x-------x-------', 38: '----x-------x---', 68: '--x---x---x---x-' },
    discob: { 36: 'x---x---x---x---', 38: '----x-------x---', 68: '--x---x---x---x-', 91: 'o.oooo.oo.oooo.o' },
    tribal: { 36: 'x-------x-------', 51: 'x--o--x-o--o--x-', 45: '--o--x---o---x--' },
    tribalb: { 36: 'x---x---x---x---', 38: '----x-------x---', 51: 'x-ox--o-x-ox--o-' },
    pared: { 36: 'x-----x-x-------', 38: '------------x---', 91: 'x-o-x-o-x-o-x-o-' },
    indus: { 36: 'x--x------x-----', 38: '--------x-------', 42: 'x..x..x.x..x..x.' },
    indusb: { 36: 'x--x--x---x-x---', 38: '----x-------x---', 42: 'x..x..x.x..x..x.', 73: 'x---------------' },
    shoe: { 36: 'x-----x---x-----', 38: '----x-------x---', 83: 'x-o-x-o-x-o-x-o-' },
    revival: { 36: 'x---x---x-x-x---', 38: '----x-------x---', 57: 'x-o-x-o-x-o-x-o-' },
    revivalb: { 36: 'x---x---x-x-x---', 38: '----x-------x---', 68: 'x-x-x-x-x-x-x-x-' },
    dream: { 36: 'x-----x-----x---', 38: '--------x-------', 57: 'x---o---x---o---' },
    // 26.12.88
    punk180: { 36: 'x---x---x---x---', 38: '--x---x---x---x-', 58: 'x-x-x-x-x-x-x-x-' },
    punk180b: { 36: 'x--x--x-x--x--x-', 38: '----x-------x---', 85: 'x---x---x---x---' },
    stoner: { 36: 'x--x------x-----x--x--x---x-x---', 38: '--------x---------------x-------', 68: 'x---x---x---x---x---x---x---x---' },
    stonerb: { 36: 'x-----x---x-----x--x--x---x-----', 38: '--------x---------------x-----x-', 85: 'x---x---x---x---x---x---x---x---' },
    rapm: { 36: 'x--x--x---x-----x-xx--x---x-----', 38: '----x--.-.--x-------x--.-.--x---', 57: 'x-o-x-o-x-o-x-o-x-o-x-o-x-o-x-o-' },
    rapmb: { 36: 'x-x---x---x--x--x-x---x---x-x---', 38: '----x-------x-------x-------x---', 68: 'x---x---x---x---x---x---x---x---' },
    bigb: { 36: 'x-xx--x-x-xx--x-', 38: '----x-------x---', 57: 'x.x.x.x.x.x.x.x.' },
    bigbb: { 36: 'x-x-x-x-x-x-x-x-', 38: '----x-------x-xx', 42: '--x---x---x---x-' },
    posthc: { 36: 'x-----x--x------x-----x-x-------', 38: '----x--.----x--.----x--.-x--x---', 57: 'x-o-x-o-x-o-x-o-x-o-x-o-x-o-x---', 68: '------------------------------x-' },
    posthcb: { 36: 'x-x---x-x-x-----', 38: '----x-------x---', 83: 'x-x-x-x-x-x-x-x-' },
    halfdrop: { 36: 'x---------------', 42: '--------x-------', 57: 'x-x-x-x-x-x-x-x-', 68: '--------------o-' },
    twodrop: { 36: 'x-------x-------', 42: '--------x-------', 57: 'x-x-x-x-x-x-x-x-' },
    steppers: { 36: 'x---x---x---x---', 42: '--------x-------', 57: 'x-x-x-x-x-x-x-x-' },
    newwave: { 36: 'x-----x-xx------', 38: '----x-------x---', 57: 'xxxxxxxxxxxxxxxx', 68: '--x-------------' },
    planet: { 36: 'x-----x---x--x--', 38: '----x-------x---', 57: 'x-xxx-xxx-xxxxxx', 86: 'x-x-x-xx-x-xx-x-' },
    cruz: { 36: 'x-----x---x-----', 38: '----x-------x---', 57: 'o.o-o.o-o.o-o.o-', 45: '-------------.--' },
    // bandas (dh-bandas.js): ritmos propios, hechos con lo que se sabe de cada una; no son copias de canciones
    siouxsie: { 36: 'x-----x-x-------', 38: '------------x---', 51: '--x--x----x--x-x', 45: '----x--x------x-' },
    siouxsieb: { 36: 'x---x---x---x---', 38: '----x-------x---', 51: 'x-xx--x-x-xx--x-', 45: '---------------x' },
    guerra: { 36: 'x---x---x---x---', 38: '----x-------x---', 51: '--xx--x---xx--xx' },
    guerrab: { 36: 'x---x---x---x-x-', 38: '----x-------x---', 68: 'x---x---x---x---', 51: '------xx------xx' },
    horror: { 36: 'x-----x-x-x-----', 38: '----x-------x---', 58: 'x-x-x-x-x-x-x-x-' },
    horrorb: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 85: 'x---x---x---x---' },
    conejo: { 36: 'x-----x---x-----', 38: '----x-------x---', 57: 'x-o.x-o.x-o.x-o.', 51: '--------------o-' },
    conejoe: { 36: 'x-----x---------', 38: '----x-------x---', 35: 'o-------o-------', 57: '--o---o---o---o-' },
    conejoeb: { 36: 'x-----x---x-----', 38: '----x-----o-x---', 35: 'o-------o-------', 57: 'o-o-o-o-o-o-o-o-' },
    conejob: { 36: 'x---x-x---x-x---', 38: '----x-------x---', 83: 'x-o-x-o-x-o-x-o-', 91: '----o-------o---' },
    semillas: { 36: 'x-------x--x----', 38: '----x-------x---', 51: 'o-----o-o-----oo' },
    semillasb: { 36: 'x-----x-x--x----', 38: '----x-------x-x-', 85: 'x-------x-------', 51: '--o---o---o---o-' },
    sotano: { 36: 'x-------x-x-----', 38: '----x-.-----x-.-', 51: 'o-o-o-o-o-o-o-o-' },
    sotanob: { 36: 'x-------x-x-----', 38: '----x--x----x--x', 83: 'x--ox--ox--ox--o' },
    recorte: { 36: 'x---x---x---x---', 38: '----x-------x---', 57: '..o...o...o...o.' },
    recorteb: { 36: 'x---x---x---x---', 38: '----x-------x---', 68: '--x---x---x---x-', 57: '.o.-.o.-.o.-.o.-' },
    cabaret: { 36: 'x---x---x--xx---', 38: '----x-------x--.', 57: 'o.oxo.oxo.oxo.ox' },
    cabaretb: { 36: 'x---x---x---x-x-', 38: '----x-------x---', 68: '--x---x---x---x-', 42: '-------o------o-' },
    murcielago: { 36: 'x---x---x-x-x---', 38: '----x-------x---', 42: '--o--o--o--o--o-', 57: 'x.x.x.x.x.x.x.x.' },
    murcielagob: { 36: 'x---x---x---x---', 38: '----x-------x-xx', 51: 'x--x--x-x--x--x-', 57: 'x.x.x.x.x.x.x.x.' },
    hueco: { 36: 'x---x-x-x---x-x-', 38: '----x-------x---', 57: 'xoxoxoxoxoxoxoxo' },
    huecob: { 36: 'x---x-x-x---x-x-', 38: '----x-------x---', 57: 'xoxoxoxoxoxoxoxo', 68: '--o---o---o---o-', 73: 'o---------------' },
    alambre: { 36: 'x-----x-x-----x-', 38: '----x-------x---', 57: 'x-o-x-o-x-o-x-o-' },
    alambreb: { 36: 'x-----x-x-x---x-', 38: '----x-------x---', 83: 'x-x-x-x-x-x-x-x-' },
    muralla: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 58: 'x-x-x-x-x-x-x-x-' },
    catedral: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 58: 'o-.-o-.-o-.-o-.-' },
    catedralb: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 58: 'o-o-o-o-o-o-o-o-', 74: 'o---------------' },
    murallab: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 85: 'x-x-x-x-x-x-x-x-' },
    fijo: { 36: 'x---x-x-x---x-x-', 38: '----x-------x---', 57: 'x-x-x-x-x-x-x-x-' },
    fijob: { 36: 'x---x-x-x---x-x-', 38: '----x-------x---', 57: 'x-x-x-x-x-x-x-x-', 91: 'o.o.o.o.o.o.o.o.' },
    teatro: { 36: 'x-------x-----x-', 38: '--------x-------', 51: 'o-oxo-o-o-oxo-oo', 45: '---o-------o----' },
    teatrob: { 36: 'x---x---x---x---', 38: '----x-------x---', 85: 'x---x---x---x---', 45: '--------------oo' },
    chapa: { 36: 'x-----x-x-x-----', 38: '----x-------x---', 42: '---o--o----o--o-', 57: 'o.o.o.o.o.o.o.o.' },
    chapab: { 36: 'x---x---x---x---', 38: '----x-------x---', 68: '--x---x---x---x-', 42: '---o--o----o--o-' },
    boston: { 36: 'x-x-----x-x-----', 38: '----x-------x---', 57: 'x-o-x-o-x-o-x-o-' },
    bostonb: { 36: 'x-x---x-x-x---x-', 38: '----x-------x---', 85: 'x-x-x-x-x-x-x-x-' },
    niebla: { 36: 'x-----x---x-----', 38: '----x-------x---', 57: 'o-o-o-o-o-o-o-o-', 68: '--------------o-' },
    nieblab: { 36: 'x-----x---x---x-', 38: '----x-------x---', 83: 'x-o-x-o-x-o-x-o-', 91: '--o---o---o---o-' },
    pantano: { 36: 'x-----x-x-------', 38: '----x-------x---', 45: 'x-o-x-o-x-o-x-o-', 91: 'o-o-o-o-o-o-o-o-' },
    pantanob: { 36: 'x-----x-x-----x-', 38: '----x-------x---', 83: 'x-o-x-o-x-o-x-o-', 91: 'x-x-x-x-x-x-x-x-' }
  };
  DH.DP = DP;
  DH.STYLES = [
    { id: 'mcr', name: 'Post-punk Manchester', ref: 'Joy Division, primeros New Order', bpm: 148, scale: 0, progs: [0, 5, 3], drum: 'jd', bass: 'hook', bassV: 'gallup', bassPreset: 'Post punk púa', synth: ['lead', 'Lead Transcendent'], keys: ['cuerdas', 'Cuerdas Omni'] },
    { id: 'cure', name: 'The Cure oscuro', ref: 'The Cure (Seventeen Seconds, Faith, Pornography)', bpm: 128, scale: 0, progs: [5, 3, 9], drum: 'cure', bass: 'gallup', bassPreset: 'Post punk fuzz', synth: ['piano', 'Piano Casete'], keys: ['pad', 'Pad Disintegration'] },
    { id: 'goth', name: 'Gothic rock', ref: 'The Sisters of Mercy, Fields of the Nephilim', bpm: 132, scale: 3, progs: [0, 3, 9], drum: 'gothic', bass: 'adams', bassPreset: 'Post punk corcheas', synth: ['organo', 'Órgano Frío'], keys: ['cuerdas', 'Cuerdas Omni'] },
    { id: 'bauhaus', back: 42, name: 'Dub gótico', ref: 'Bauhaus, Siouxsie and the Banshees', bpm: 108, scale: 1, progs: [2, 4], drum: 'bauhaus', bass: 'dub', bassPreset: 'Dub profundo', synth: ['ruido', 'Ruido Industrial'], keys: ['pad', 'Coro Vocal'] },
    { id: 'cold', back: 42, name: 'Cold wave', ref: 'Lebanon Hanover, Mica, Asylum Party', bpm: 118, scale: 0, progs: [5, 1, 4], drum: 'coldwave', bass: 'coldwave', bassPreset: 'Post punk púa', synth: ['lead', 'Lead Transcendent'], keys: ['pad', 'Juno Pad Frío'] },
    { id: 'molchat', name: 'Darkwave ruso', ref: 'Molchat Doma, Ploho, Motorama', bpm: 128, scale: 0, progs: [6, 0, 3], drum: 'cure', bass: 'molchat', bassPreset: 'Post punk púa', synth: ['campanas', 'Campana DX'], keys: ['pad', 'Juno Pad Frío'] },
    { id: 'club', name: 'Darkwave club', ref: 'She Wants Revenge, Boy Harsher, Drab Majesty', bpm: 120, scale: 0, progs: [0, 3, 6], drum: 'darkclub', bass: 'darkclub', bassPreset: 'Moog seco', synth: ['secuencia', 'Secuencia MS-20'], keys: ['cuerdas', 'Solina Ensemble'] },
    { id: 'ebm', bassLib: 'dhs:sierra20', name: 'EBM', ref: 'DAF, Nitzer Ebb, Front 242', bpm: 122, scale: 1, progs: [4, 2], drum: 'ebm', bass: 'ebm', bassPreset: 'Reese corto', synth: ['secuencia', 'Secuencia SH-101'], keys: ['organo', 'Juno Brass'] },
    { id: 'siniestro', name: 'Siniestro 82 / Movida', ref: 'Parálisis Permanente, Gabinete Caligari, Alaska y los Pegamoides', bpm: 150, scale: 0, progs: [3, 0, 6], drum: 'siniestro', bass: 'siniestro', bassPreset: 'Post punk corcheas', synth: ['lead', 'Lead Odyssey'], keys: ['organo', 'Órgano Frío'] },
    { id: 'death', name: 'Deathrock', ref: 'Christian Death, 45 Grave, Kælan Mikla', bpm: 150, scale: 1, progs: [2, 4], drum: 'deathrock', bass: 'deathrock', bassPreset: 'Post punk fuzz', synth: ['ruido', 'Ruido Industrial'], keys: ['cuerdas', 'Cuerdas Omni'] },
    { id: 'punk', name: 'Punk', ref: 'Ramones, Sex Pistols, Eskorbuto', bpm: 176, scale: 4, progs: [7, 1], drum: 'punk', bass: 'punk', bassPreset: 'Post punk corcheas', synth: null, keys: null },
    { id: 'noise', name: 'Noise rock', ref: 'Sonic Youth, Big Black, The Jesus Lizard, Swans', bpm: 138, scale: 1, progs: [2, 4, 1], drum: 'motorik', bass: 'punk', bassPreset: 'Post punk fuzz', synth: ['ruido', 'Ruido Industrial'], keys: null },
    { id: 'sumo', back: 42, name: 'Dub punk', ref: 'Sumo, The Clash, The Ruts', bpm: 84, scale: 2, progs: [8, 1], drum: 'onedrop', bass: 'onedrop', bassPreset: 'Dub profundo', synth: ['organo', 'Órgano Frío'], keys: ['piano', 'Piano Casete'] },
    // drumC / drumB: patrón del estribillo y del puente · own: la batería sale siempre del patrón del estilo · kit: kit completo · feel: tiempo humano
    { id: 'sec83', bassLib: 'dhs:cuadrada101', name: 'Secuencias 83', ref: 'New Order, Section 25, Cabaret Voltaire', bpm: 128, scale: 0, progs: [4, 0, 3], drum: 'sec83', drumC: 'sec83b', own: 1, kit: 'Máquina 80s', bass: 'octavas', bassPreset: 'Moog seco', synth: ['poli', 'Secuencia MS-20'], keys: ['pad', 'Coro Vocal'] },
    { id: 'disco', name: 'Disco-punk', ref: 'PiL, Gang of Four, ESG', bpm: 118, scale: 2, progs: [4, 8, 1], drum: 'disco', drumC: 'discob', own: 1, kit: 'Seco y corto (real)', feel: 'atras', bass: 'ostinato', bassPreset: 'Post punk púa', synth: ['golpes', 'Órgano Frío'], keys: null },
    { id: 'tribal', name: 'Tribal gótico', ref: 'Siouxsie and the Banshees, The Creatures', bpm: 140, scale: 1, progs: [2, 4, 3], drum: 'tribal', drumC: 'tribalb', own: 1, kit: 'Oscuro (real)', feel: 'adelante', bass: 'tresillos', bassPreset: 'Post punk corcheas', synth: ['marimba', 'Piano Casete'], keys: ['pad', 'Coro Vocal'] },
    { id: 'indus', bassLib: 'dhs:fmmetal', name: 'Industrial', ref: 'Throbbing Gristle, Skinny Puppy, SPK', bpm: 102, scale: 1, progs: [4, 2], drum: 'indus', drumC: 'indusb', own: 1, kit: 'Máquina Iron', bass: 'nota', bassPreset: 'Reese corto', synth: ['poli5', 'Secuencia SH-101'], keys: ['ruido', 'Ruido Industrial'] },
    { id: 'shoe', name: 'Shoegaze', ref: 'My Bloody Valentine, Slowdive', bpm: 106, scale: 5, progs: [9, 0, 8], drum: 'shoe', kit: 'Bedroom (real)', feel: 'atras', bass: 'largas', bassPreset: 'Post punk fuzz', synth: ['pad', 'Pad Disintegration'], keys: ['cuerdas', 'Solina Ensemble'] },
    { id: 'dream', name: 'Dream pop', ref: 'Cocteau Twins', bpm: 94, scale: 5, progs: [5, 9, 6], drum: 'dream', own: 1, kit: 'Máquina 80s', bass: 'redondo', bassPreset: 'Post punk púa', synth: ['arpegio', 'Arpegio Frío'], keys: ['pad', 'Juno Pad Frío'] },
    { id: 'pared', name: 'Pop ruidoso', ref: 'The Jesus and Mary Chain', bpm: 114, scale: 5, progs: [8, 7, 9], drum: 'pared', own: 1, kit: 'Garage (real)', bass: 'motorik', bassPreset: 'Post punk corcheas', synth: null, keys: null },
    { id: 'revival', name: 'Revival 2000', ref: 'Interpol, Idles, Fontaines D.C.', bpm: 152, scale: 0, progs: [9, 6, 3], drum: 'revival', drumC: 'revivalb', kit: 'Seco y corto (real)', bass: 'adams', bassPreset: 'Post punk púa', synth: ['organo', 'Órgano Frío'], keys: null },
    // 26.12.88
    { id: 'punk180', name: 'Punk a 180', ref: 'Black Flag, Minor Threat, Bad Brains', bpm: 182, scale: 4, progs: [7, 1, 2], drum: 'punk180', drumC: 'punk180b', own: 1, kit: 'Garage (real)', feel: 'adelante', bass: 'punk', bassPreset: 'Post punk púa', synth: null, keys: null },
    { id: 'stoner', name: 'Stoner a medio tiempo', ref: 'Kyuss, Sleep, Fu Manchu', bpm: 138, scale: 4, progs: [4, 1], drum: 'stoner', drumC: 'stonerb', own: 1, kit: 'Bedroom (real)', feel: 'atras', bass: 'riff', bassPreset: 'Post punk fuzz', synth: null, keys: null },
    { id: 'rapm', name: 'Rap metal', ref: 'Rage Against the Machine, Beastie Boys', bpm: 90, scale: 4, progs: [4, 1], drum: 'rapm', drumC: 'rapmb', own: 1, kit: 'Seco y corto (real)', feel: 'mpc54', bass: 'riff2', bassPreset: 'Post punk púa', synth: null, keys: null },
    { id: 'bigb', name: 'Noise con caja de ritmos', ref: 'Big Black, Godflesh', bpm: 146, scale: 1, progs: [4, 2], drum: 'bigb', drumC: 'bigbb', own: 1, kit: 'Máquina Sabotage', bass: 'punk', bassPreset: 'Post punk fuzz', synth: ['golpes', 'Metal industrial'], keys: null },
    { id: 'posthc', name: 'Post-hardcore', ref: 'Fugazi, Drive Like Jehu', bpm: 126, scale: 2, progs: [4, 8, 1], drum: 'posthc', drumC: 'posthcb', own: 1, kit: 'Bedroom (real)', feel: 'suelto', bass: 'gancho', bassPreset: 'Post punk púa', synth: null, keys: null },
    { id: 'cruz', name: 'Líneas cruzadas sin acordes', ref: 'Wire, Television, Young Marble Giants', bpm: 134, scale: 2, progs: [4, 1, 8], drum: 'cruz', own: 1, kit: 'Seco y corto (real)', bass: 'linea', bassPreset: 'Post punk púa', synth: ['linea', 'Bajo VI'], keys: ['linea2', 'Tecla electrónica húmeda'] },
    // 26.12.90 (siempre al final: los proyectos guardan el estilo por su id y el resto por su orden)
    { id: 'halfdrop', bassLib: 'inst:b-flatwound', back: 42, name: 'Dub · Half drop', ref: 'dub de los 70, PiL', bpm: 76, scale: 2, progs: [8, 4], drum: 'halfdrop', drumC: 'twodrop', own: 1, kit: 'Oscuro (real)', bass: 'dub', bassPreset: 'Dub profundo', synth: ['golpes', 'Órgano Frío'], keys: ['piano', 'Piano Casete'] },
    { id: 'steppers', bassLib: 'dhs:subseno', back: 42, name: 'Dub · Steppers', ref: 'The Disciples, On-U Sound, African Head Charge', bpm: 132, scale: 1, progs: [4, 2], drum: 'steppers', drumC: 'steppers', own: 1, kit: 'Oscuro (real)', bass: 'onedrop', bassPreset: 'Dub profundo', synth: ['golpes', 'Órgano Frío'], keys: ['pad', 'Coro Vocal'] },
    { id: 'newwave', name: 'New wave', ref: 'Devo, Blondie, The Cars', bpm: 144, scale: 5, progs: [8, 0, 7], drum: 'newwave', drumC: 'newwave', own: 1, kit: 'Seco y corto (real)', bass: 'motorik', bassPreset: 'Post punk corcheas', synth: ['lead', 'Lead Odyssey'], keys: ['organo', 'Órgano Frío'] },
    { id: 'planet', bassLib: 'dhs:cuadrada101', name: 'Electro frío', ref: 'Kraftwerk, Afrika Bambaataa, Cybotron', bpm: 124, scale: 0, progs: [4, 0], drum: 'planet', drumC: 'planet', own: 1, kit: 'Sinte 808', bass: 'octavas', bassPreset: 'Moog seco', synth: ['secuencia', 'Secuencia SH-101'], keys: ['cuerdas', 'Cuerdas Omni'] }
  ];
  // retraso de las semicorcheas pares en la MPC60, en 96 pulsos por negra (del 50 al 75 %)
  DH.MPC60 = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12];
  // tiempo humano: caja antes o después (fracción de negra), azar y swing (retraso de las semicorcheas pares)
  DH.FEELS = { maquina: { name: 'Máquina' }, atras: { name: 'Caja atrás', sn: 0.01 }, adelante: { name: 'Caja adelante', sn: -0.0075 }, suelto: { name: 'Suelto', rnd: 0.02 }, sinclic: { name: 'Muy suelto (sin clic)', rnd: 0.034 }, dilla: { name: 'Caja muy adelante (Dilla)', sn: -0.104, hh: 0.02 }, soulq: { name: 'Caja antes, bajo y teclas después', sn: -0.0625, mel: 0.0625 }, melatras: { name: 'Bajo y teclas atrás', mel: 0.03 }, swing: { name: 'Swing suave', sw: 0.035 }, swing2: { name: 'Swing marcado', sw: 0.07 } };
  for (const v of [54, 58, 62, 66, 71]) DH.FEELS['mpc' + v] = { name: 'Swing MPC60 · ' + v + ' %', sw: DH.MPC60[v - 50] / 96 };
  DH.feelOff = function (feel, drum, n, abs, back) {   // back: nota que hace de caja en ese estilo (rim en cold wave y dub)
      // desfase en negras; el azar sale de la posición, así suena igual al repetir y al exportar
    const f = DH.FEELS[feel]; if (!f) return 0; let o = 0; const st = Math.round(n.t * 4);
    if (f.sw && Math.abs(n.t * 4 - st) < 0.02 && st % 2) o += f.sw;
    if (f.sn && drum && (n.p === 38 || n.p === 35 || (back && n.p === back))) o += f.sn; if (f.hh && drum && HATS.has(n.p)) o += f.hh; if (f.mel && !drum) o += f.mel;
    if (f.rnd) { const x = Math.sin((abs == null ? n.t : abs) * 127.1 + n.p * 311.7) * 43758.5453; o += ((x - Math.floor(x)) * 2 - 1) * f.rnd * (drum && n.p === 36 ? 0.4 : 1); }
    return o;
  };
  DH.SECTIONS = ['Intro', 'Verso', 'Estribillo', 'Verso 2', 'Puente', 'Estribillo 2', 'Final'];

  // formas de la canción · plan: [escena, pistas que suenan (d batería, b bajo, 1 y 2 el resto), vueltas, parte B]
  DH.ARRS = {
    '': { name: 'Canción' },
    subida: { name: 'Verso sin hat y subida', up: 1, secs: ['Intro', 'Verso', 'Subida', 'Estribillo', 'Verso 2', 'Subida', 'Estribillo 2', 'Puente', 'Final'] },
    paradas: { name: 'Con paradas', stop: 1 },
    vamp: { name: 'Vamp (una sola vuelta)', plan: [['Batería', 'd', 2], ['Con bajo', 'db', 4], ['Entra el sinte', 'db1', 4], ['Todo', 'db12', 4], ['Sin bajo', 'd12', 2], ['Todo otra vez', 'db12', 4], ['Salida', 'db', 2]] },
    dub: { name: 'Dub por bloques', plan: [['Todo', 'db12', 2], ['Batería y bajo', 'db', 2], ['Solo batería', 'd', 1], ['Bajo y teclas', 'b2', 2], ['Entra batería', 'db2', 2], ['Solo bajo', 'b', 1], ['Todo', 'db12', 2], ['Batería y ecos', 'd1', 2], ['Final', 'db', 1]] },
    capas: { name: 'Por capas', two: 1, plan: [['Capa 1', '2', 2], ['Capa 2', 'b2', 2], ['Capa 3', 'db2', 2], ['Capa 4', 'db12', 4], ['Parte B', 'db12', 2, 1], ['Quita bajo', 'd12', 2], ['Vuelve', 'db12', 4], ['Final', '2', 2]] }
  };

  // número de 0 a 1 que depende solo de la semilla y la posición: cambiar una nota no cambia las demás (guía de GEN-1, de Bruno)
  const azar = DH.azar = (seed, bar, step, salt) => { let a = (seed ^ Math.imul(bar * 16 + step + 1, 0x9E3779B1) ^ Math.imul(salt, 0x85EBCA6B)) >>> 0; a = Math.imul(a ^ a >>> 16, 0x7FEB352D); a = Math.imul(a ^ a >>> 15, 0x846CA68B); return ((a ^ a >>> 16) >>> 0) / 4294967296; };
  const HATS = new Set([55, 57, 58, 59, 60, 65, 66, 68, 70, 83, 84, 85, 86, 91, 92]);
  // charles y platos con dinámica: fuerte a tiempo, menos en la corchea y flojo en el resto, con una curva suave distinta en cada compás
  const hatVel = (step, bar, seed, w) => { const base = step % 4 === 0 ? 0.80 : step % 2 === 0 ? 0.64 : 0.46; return Math.max(0.14, Math.min(1, (base * (w === 1 ? 1.12 : w === 0.78 ? 1 : 0.62)) + 0.05 * Math.sin((step / 16 + azar(seed, bar, 0, 3)) * 2 * Math.PI) + (azar(seed, bar, step, 4) - 0.5) * 0.12)); };
  const vel = c => c === 'x' ? 1 : c === 'o' ? 0.78 : c === '.' ? 0.38 : 0;
  // ---------------- armonía
  function chordOf(sc, root, deg) {   // → notas de la tríada (en semitonos sobre root, sin octava fija) y la raíz
    const S = DH.SCALES[sc], st = S.st.length === 7 ? S.st : DH.SCALES[0].st;
    const at = k => st[k % 7] + 12 * Math.floor(k / 7);
    return { root: root + at(deg), tri: [at(deg), at(deg + 2), at(deg + 4), at(deg + 6)].map(x => root + x) };
  }
  function chordFrom(c) {   // {r: clase de nota 0–11, m: menor} → la misma forma que chordOf
    const iv = c.m ? [0, 3, 7, 10] : [0, 4, 7, 11]; return { root: c.r, tri: iv.map(x => c.r + x) };
  }
  const inRange = (n, lo, hi) => { while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  function scaleNotes(sc, root, lo, hi) { const st = DH.SCALES[sc].st, out = []; for (let n = lo; n <= hi; n++) if (st.includes(((n - root) % 12 + 12) % 12)) out.push(n); return out; }

  // ---------------- batería
  function drumBar(style, sec, R, dens, fill, first, bar, o) {
    const L = drumBar0(style, sec, R, dens, fill, first, bar, o); o = o || {}; let out = L;
    if (o.hats16) {   // hats en semicorcheas con la fuerza cambiando
      const h = L.filter(n => n.p === 57 || n.p === 58 || n.p === 59 || n.p === 91), lim = h.length ? Math.max(...h.map(n => n.t)) + 0.5 : 0; if (h.length > 2) { out = L.filter(n => !h.includes(n)); const A = [0.95, 0.4, 0.68, 0.46]; for (let i = 0; i < lim * 4 && i < 16; i++) if (!L.some(n => (n.p === 68 || n.p === 65) && n.t === i / 4)) out.push({ t: i / 4, d: 0.25, p: h[0].p, v: Math.max(0.15, Math.min(1, A[i % 4] + (R() - 0.5) * 0.14)) }); }
    }
    if (o.noHat) out = out.filter(n => DH.pieceOfNote(n.p) < 8 || DH.pieceOfNote(n.p) === 5);
    if (o.kickOnly) out = [0, 1, 2, 3].map(t => ({ t, d: 0.25, p: 36, v: 0.8 + 0.2 * (((bar || 0) % 4) + t / 4) / 4 }));
    if (o.flat) out = out.filter(n => n.v >= 0.45).map(n => Object.assign(n, { v: 0.88 }));   // «olvidar los acentos»: todos los golpes iguales
    return out;
  }
  function drumBar0(style, sec, R, dens, fill, first, bar, o0) {
    const pk = /Estribillo/.test(sec) && style.drumC ? style.drumC : sec === 'Puente' && style.drumB ? style.drumB : style.drum, neu = !!(style.own || style.drumC);
    const pat = DP[pk] || DP.jd, out = [], hum = () => (R() - 0.5) * 0.08, seed = Math.floor(R() * 1e9), B = bar || 0, SD = o0 && o0.seed0 != null ? o0.seed0 : seed;
    const soft = sec === 'Intro' || sec === 'Final', big = /Estribillo/.test(sec), bridge = sec === 'Puente';
    for (const k in pat) {
      let n = +k; const s = pat[k].length === 32 ? pat[k].slice(((bar || 0) % 2) * 16, ((bar || 0) % 2) * 16 + 16) : pat[k];
      if (soft && (n === 38 || n === 42) && style.drum !== 'coldwave') continue;
      if (bridge && (n === 57 || n === 58)) n = 83;            // puente: ride
      if (big && n === 57 && style.drum !== 'ebm' && !neu) n = 59;     // estribillo: hat semiabierto
      for (let i = 0; i < 16; i++) { const v = vel(s[i]); if (v) out.push({ t: i / 4, d: 0.25, p: n, v: HATS.has(n) ? hatVel(i, B, SD, v) : Math.min(1, Math.max(0.15, v + (azar(SD, B, i, 5) - 0.5) * 0.08)) }); }
    }
    // fantasmas en la caja y bombos extra según la densidad
    // cada paso tiene su número: subir la densidad solo añade. Los pasos pegados a un bombo o una caja quedan libres
    if (!soft && dens > 0.35 && !(style.own && /M.quina|Sinte/.test(style.kit || ''))) { const busy = new Set(out.filter(n => n.p === 36 || n.p === 38 || n.p === 42).map(n => Math.round(n.t * 4))); for (let i = 1; i < 16; i++) { if (i % 4 === 0 || busy.has(i - 1) || busy.has(i) || busy.has(i + 1)) continue; if (azar(SD, B, i, 1) < (dens - 0.35) * 0.5) out.push({ t: i / 4, d: 0.25, p: 38, v: 0.22 + 0.14 * azar(SD, B, i, 2) }); } }
    if (dens > 0.6 && azar(SD, B, 14, 6) < dens - 0.4) { const k = azar(SD, B, 15, 6) < 0.5 ? 14 : 15; if (!out.some(n => n.p === 36 && n.t === k / 4)) out.push({ t: k / 4, d: 0.25, p: 36, v: 0.7 }); }
    // que no se repita igual: en los compases que no abren frase cambia algo pequeño del bombo o del charles
    if (o0 && o0.vary && B % 4 && !soft) {
      const u = azar(SD, B, 0, 7), kk = out.filter(n => n.p === 36 && n.t % 1 !== 0), hh = out.filter(n => HATS.has(n.p));
      if (u < 0.3) { const at = [6, 10, 14, 7, 11][Math.floor(azar(SD, B, 1, 7) * 5)] / 4; if (!out.some(n => (n.p === 36 || n.p === 38) && Math.abs(n.t - at) < 0.01)) out.push({ t: at, d: 0.25, p: 36, v: 0.72 }); }
      else if (u < 0.5 && kk.length) out.splice(out.indexOf(kk[Math.floor(azar(SD, B, 2, 7) * kk.length)]), 1);
      else if (u < 0.72 && hh.length > 3 && !style.own) { const h = hh[Math.floor(azar(SD, B, 3, 7) * hh.length)]; if (h.p === 57 || h.p === 58 || h.p === 59) h.p = 68; }
      else if (u < 0.85) { const q = out.find(n => n.p === 38 && n.t >= 3); if (q) out.push({ t: q.t - 0.25, d: 0.25, p: 38, v: 0.34 }); }
    }
    if (first && (big || sec === 'Verso 2')) { out.push({ t: 0, d: 0.5, p: R() < 0.5 ? 73 : 78, v: 0.95 }); }
    if (fill) {   // relleno en el último tiempo (o dos)
      const from = dens > 0.6 ? 2 : 3; for (let i = out.length - 1; i >= 0; i--) if (out[i].t >= from && out[i].p !== 36) out.splice(i, 1);
      const seq = style.drum === 'deathrock' || style.drum === 'jd' || style.drum === 'tribal' ? [45, 45, 51, 51] : R() < 0.5 ? [38, 38, 45, 51] : [38, 38, 38, 38];
      for (let i = from * 4; i < 16; i++) out.push({ t: i / 4, d: 0.25, p: seq[i % 4], v: 0.55 + 0.45 * (i - from * 4) / (16 - from * 4) });
    }
    return out;
  }
  // ---------------- bajo
  // nota de paso que no choque: si no es de la escala ni del acorde, la siguiente que lo sea (la séptima menor sobre un acorde mayor chocaba)
  const fitN = (p, ch, sc, root) => { const ok = q => (((q - ch.root) % 12 + 12) % 12) === 0 || (ch.tri || []).some(x => (x - q) % 12 === 0) || DH.SCALES[sc].st.includes(((q - root) % 12 + 12) % 12); return ok(p) ? p : ok(p + 1) ? p + 1 : ok(p - 1) ? p - 1 : p; };
  let curBpm = 0;   // tempo de la canción: los ritmos de otros géneros se estiran si va muy rápida (dh-ritmos.js)
  const genre = k => typeof k === 'string' && k.slice(0, 2) === 'x:' && DH.RITMOS && DH.RITMOS[k.slice(2)] ? k.slice(2) : '';
  function bassBar(kind, ch, next, sc, root, R, motif, sec, bar) {
    if (genre(kind)) return DH.ritmoBass(genre(kind), { ch, next, sc, root, b: bar, bpm: curBpm, sec });
    const r = inRange(ch.root, 28, 39), f5 = r + 7, oc = r + 12, out = [], free = kind === 'riff' || kind === 'deathrock';   // estos dos llevan el semitono a propósito
    const N = (s, len, p, v) => out.push({ t: s / 4, d: len / 4 * 0.92, p: free ? p : fitN(p, ch, sc, root), v: v == null ? 0.82 : v });
    const nr = next ? inRange(next.root, 28, 39) : r;
    switch (kind) {
      case 'adams': case 'motorik': case 'punk':
        for (let i = 0; i < 8; i++) N(i * 2, 2, r, i % 2 ? 0.72 : 0.95); break;
      case 'gallup':
        for (let i = 0; i < 8; i++) N(i * 2, 2, i === 3 || i === 7 ? oc : (i === 5 && R() < 0.5 ? f5 : r), i % 2 ? 0.75 : 0.95); break;
      case 'hook': {   // melodía aguda (octava alta) que se repite y responde
        const sn = scaleNotes(sc, root, r + 10, r + 26), pick = k => sn[Math.max(0, Math.min(sn.length - 1, k))];
        const b0 = Math.max(0, sn.findIndex(n => ((n - ch.root) % 12 + 12) % 12 === 0));
        motif.forEach(([s, len, k]) => N(s, len, pick(b0 + k), s % 4 ? 0.78 : 0.95)); break;
      }
      case 'molchat':
        for (let i = 0; i < 6; i++) N(i * 2, 2, r, i % 2 ? 0.75 : 0.95);
        N(12, 2, R() < 0.5 ? f5 : r + 10, 0.9); N(14, 2, nr === r ? oc : nr + (nr > r ? -1 : 1), 0.85); break;
      case 'ebm':
        for (let i = 0; i < 16; i++) { if (i % 4 === 0) continue; N(i, 1, i % 4 === 2 ? oc : r, i % 4 === 2 ? 0.95 : 0.75); } break;
      case 'dub':
        N(0, 6, r, 0.95); N(8, 3, r + (R() < 0.5 ? 7 : 10), 0.8); N(12, 2, r + 3, 0.75); break;
      case 'coldwave':
        N(0, 8, r, 0.85); N(8, 8, R() < 0.5 ? r + 3 : r + 7, 0.75); break;
      case 'siniestro':
        for (let i = 0; i < 6; i++) N(i * 2, 2, r, i % 2 ? 0.75 : 0.95);
        N(12, 1, r + 3, 0.85); N(13, 1, r + 5, 0.85); N(14, 1, r + 7, 0.9); N(15, 1, r + 10, 0.85); break;
      case 'deathrock':
        for (let i = 0; i < 8; i++) N(i * 2, 2, i % 4 === 3 ? r + 1 : r, i % 2 ? 0.75 : 0.95); break;
      case 'onedrop':
        N(2, 1, r, 0.9); N(6, 2, r + 7, 0.8); N(8, 1, r, 0.95); N(11, 1, r + 3, 0.75); N(14, 1, r + 10, 0.8); break;
      case 'darkclub':
        for (let i = 0; i < 8; i++) N(i * 2, 1.5, i % 2 ? oc : r, i % 2 ? 0.8 : 0.95); break;
      case 'octavas':   // semicorcheas con saltos de octava; el segundo compás responde
        for (let i = 0; i < 16; i++) { if (i % 4 === 1) continue; N(i, 0.8, i % 4 === 2 ? oc : i === 15 ? r + 10 : r, i % 4 === 0 ? 0.95 : 0.76); } break;
      case 'ostinato':   // dos compases que no cambian en toda la canción
        if (bar % 2 === 0) { N(0, 2, r, 0.95); N(3, 1, r, 0.75); N(6, 2, f5, 0.85); N(8, 1, oc, 0.95); N(10, 1, r + 10, 0.8); N(12, 2, f5, 0.85); N(14, 1, r + 3, 0.75); }
        else { N(0, 2, r, 0.95); N(3, 1, r, 0.75); N(6, 1, r + 3, 0.85); N(7, 1, r + 5, 0.8); N(8, 4, f5, 0.95); N(14, 2, r - 2, 0.85); } break;
      case 'tresillos':   // 3+3+2 con quinta y octava
        [[0, 3, r], [3, 3, f5], [6, 2, oc], [8, 3, r], [11, 3, f5], [14, 2, bar % 2 ? r + 10 : oc]].forEach(([s, l, p], i) => N(s, l, p, i % 3 ? 0.8 : 0.95)); break;
      case 'nota':   // una sola nota, 3+3+2
        [0, 3, 6, 8, 10, 11, 14].forEach((s, i) => N(s, 1.4, r, i % 2 ? 0.8 : 0.98)); break;
      case 'largas': N(0, 14, r, 0.85); if (R() < 0.6) N(14, 2, nr === r ? f5 : nr + (nr > r ? -2 : 2), 0.72); break;
      case 'redondo': N(0, 6, r, 0.9); N(6, 2, r + 7, 0.72); N(8, 4, oc, 0.82); N(12, 4, R() < 0.5 ? f5 : r + 4, 0.74); break;
      case 'riff': {   // pentatónica con la quinta bemol, dos compases
        const a = [[0, 3, 0], [3, 3, 0], [6, 2, 3], [8, 4, 0], [12, 2, 5], [14, 2, 6]], b = [[0, 3, 0], [3, 3, 0], [6, 2, 3], [8, 3, 5], [11, 1, 3], [12, 4, bar % 4 === 3 ? -2 : 0]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => N(s, l, r + k, i ? 0.85 : 0.98)); break; }
      case 'riff2': {   // más corto y con silencios: el hueco lo llena la caja
        const a = [[0, 2, 0], [3, 1, 0], [6, 1, 10], [7, 1, 12], [10, 2, 0]], b = [[0, 2, 0], [2, 1, 3], [3, 1, 0], [6, 2, 5], [10, 1, 3], [11, 1, 0], [14, 2, -2]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => N(s, l, r + k, i ? 0.84 : 0.98)); break; }
      case 'gancho': {   // sincopado, con aire antes del uno
        const a = [[0, 3, 0], [3, 1, 7], [6, 2, 10], [9, 3, 7], [13, 1, 5]], b = [[0, 3, 0], [3, 1, 7], [6, 2, 12], [9, 2, 10], [12, 2, 7]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => N(s, l, r + k, i ? 0.82 : 0.96)); break; }
      case 'linea': {   // una línea que anda por la escala sin quedarse en la fundamental
        const sn = scaleNotes(sc, root, r, r + 14), q = [[0, 2, 4, 3], [2, 1, 0, 1]][bar % 2]; q.forEach((k, i) => N(i * 4, 3, sn[Math.min(sn.length - 1, k)], i ? 0.8 : 0.93)); if (bar % 2) N(15, 1, sn[Math.min(sn.length - 1, 1)], 0.7); break; }
      // bandas (dh-bandas.js)
      case 'severin': {   // el bajo lleva el tema: pedal grave y respuesta arriba, dos compases que no cambian
        const a = [[0, 2, 0], [2, 2, 0], [4, 2, 12], [6, 2, 10], [8, 2, 0], [10, 2, 0], [12, 2, 7], [14, 2, 10]], b = [[0, 2, 0], [2, 2, 0], [4, 2, 12], [6, 2, 15], [8, 4, 12], [12, 2, 10], [14, 2, 7]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => N(s, l, r + k, i % 2 ? 0.78 : 0.95)); break; }
      case 'frio': {   // gancho hondo de pocas notas
        const a = [[0, 3, 0], [3, 1, 0], [4, 4, 3], [8, 4, 0], [12, 4, 7]], b = [[0, 3, 0], [3, 1, 0], [4, 4, 3], [8, 6, 5], [14, 2, 3]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => N(s, l, r + k, i ? 0.8 : 0.95)); break; }
      case 'pisada': {   // negras que andan hacia el acorde siguiente
        const d = nr === r ? [0, 0, 7, 10] : [0, 0, nr > r ? 3 : 7, nr - r + (nr > r ? -1 : 1)]; d.forEach((k, i) => N(i * 4, 3, r + k, i ? 0.82 : 0.97)); if (bar % 2) N(14, 1.5, nr + (nr > r ? -2 : 2), 0.7); break; }
      case 'rockabilly': [0, 0, 4, 7, 9, 7, 4, 2].forEach((k, i) => { const th = ch.tri[1] - ch.tri[0]; N(i * 2, 1.7, r + (k === 4 ? th : k), i % 2 ? 0.74 : 0.92); }); break;
      case 'punteo': {   // punteo de sinte con huecos
        const a = [[0, 1, 0], [3, 1, 0], [4, 1, 12], [6, 1, 0], [8, 1, 0], [11, 1, 3], [12, 1, 12], [14, 1, 10]]; a.forEach(([s, l, k], i) => { if (bar % 2 && i === 7) k = 7; N(s, l, r + k, i % 3 ? 0.78 : 0.95); }); break; }
      case 'modular': {   // secuencia de semicorcheas con silencios y un salto de octava
        const q = [0, null, 0, 12, null, 0, 12, 0, 0, null, 0, 12, null, 0, 10, 12], v = [0.96, 0, 0.58, 0.8, 0, 0.66, 0.9, 0.5, 0.94, 0, 0.62, 0.86, 0, 0.54, 0.74, 1]; q.forEach((k, i) => { if (k != null) N(i, 0.8, r + k, v[i]); }); break; }   // cada paso con su fuerza: es lo que abre el filtro (app, Move y Live)
      default: for (let i = 0; i < 8; i++) N(i * 2, 2, r);
    }
    if (sec === 'Intro' || sec === 'Final') { const keep = out.filter(n => n.t % 1 === 0); return keep.length ? keep : out; }
    return out;
  }
  function hookMotif(R) {   // [paso, duración, grado relativo]
    const shapes = [[[0, 2, 0], [2, 2, 1], [4, 2, 2], [6, 2, 4], [8, 4, 3], [12, 2, 2], [14, 2, 1]], [[0, 4, 4], [4, 2, 3], [6, 2, 2], [8, 6, 0], [14, 2, 1]], [[0, 2, 2], [2, 2, 2], [4, 2, 4], [6, 2, 2], [8, 2, 1], [10, 2, 0], [12, 4, -1]]];
    return shapes[Math.floor(R() * shapes.length)];
  }
  // ---------------- sinte y teclas
  let lastVoicing = null;
  function voice(tri, lo, n) { const t = tri.slice(0, n).map(x => inRange(x, lo, lo + 11)).sort((a, b) => a - b); if (lastVoicing) { /* conducción de voces sencilla */ const c = lastVoicing.reduce((a, b) => a + b, 0) / lastVoicing.length; const m = t.reduce((a, b) => a + b, 0) / t.length; if (m - c > 6) t[t.length - 1] -= 12; if (c - m > 6) t[0] += 12; t.sort((a, b) => a - b); } lastVoicing = t; return t; }
  function partBar(role, ch, sc, root, R, motif, sec, bar, next) {
    if (genre(role)) return DH.ritmoComp(genre(role), { ch, next, sc, root, b: bar, bpm: curBpm, sec, lo: 57, alt: 1 });
    const out = [], N = (s, len, p, v) => out.push({ t: s / 4, d: len / 4, p: /secuencia|poli|linea/.test(role) ? fitN(p, ch, sc, root) : p, v: v == null ? 0.75 : v });
    switch (role) {
      case 'cuerdas': voice(ch.tri, 55, 3).forEach(p => N(0, 16, p, 0.7)); break;
      case 'pad': voice(ch.tri, 53, 4).forEach(p => N(0, 16, p, 0.65)); break;
      case 'organo': { const v = voice(ch.tri, 55, 3); if (/Estribillo|Verso/.test(sec) && R() < 0.6) { for (let b = 0; b < 4; b++) v.forEach(p => N(b * 4 + 2, 1.5, p, 0.7)); } else v.forEach(p => N(0, 16, p, 0.6)); break; }
      case 'lead': { if (sec === 'Intro' && bar % 2) break; const sn = scaleNotes(sc, root, 67, 86); const b0 = Math.max(0, sn.findIndex(n => n % 12 === ch.root % 12)); motif.forEach(([s, len, k]) => N(s, len, sn[Math.max(0, Math.min(sn.length - 1, b0 + k))], 0.8)); break; }
      case 'secuencia': { const r = inRange(ch.root, 45, 56), pat = [0, 12, 7, 12, 0, 12, 3, 10]; for (let i = 0; i < 16; i++) N(i, 0.9, r + pat[i % 8], i % 4 === 0 ? 0.9 : 0.7); break; }
      case 'arpegio': { const v = voice(ch.tri, 60, 3), seq = [0, 1, 2, 1]; for (let i = 0; i < 8; i++) N(i * 2, 2, v[seq[i % 4]], 0.72); break; }
      case 'campanas': { const v = ch.tri.map(x => inRange(x, 76, 88)); for (let i = 0; i < 8; i++) if (R() < 0.3 || i === 0) N(i * 2, 4, v[Math.floor(R() * v.length)], 0.6 + R() * 0.3); break; }
      case 'piano': { const v = voice(ch.tri, 60, 3); N(0, 4, v[0], 0.7); if (R() < 0.7) N(6, 2, v[2], 0.6); N(8, 6, v[1], 0.65); break; }
      case 'golpes': { const v = voice(ch.tri, 57, 3); [2, 6, 11, 14].forEach(s => { if (R() < 0.8) v.forEach(p => N(s, 0.8, p, 0.75)); }); break; }
      case 'marimba': { const v = ch.tri.slice(0, 3).map(x => inRange(x, 62, 76)), q = [0, 2, 1, 0, 2, 1, 2, 1]; for (let i = 0; i < 8; i++) N(i * 2, 1.5, v[q[i]] + (i % 4 === 3 ? 12 : 0), i % 3 === 0 ? 0.88 : 0.66); break; }
      case 'linea': { const sn = scaleNotes(sc, root, 55, 74), a = sn.findIndex(n => (n - root) % 12 === 0), q = [[2, 2, 4], [4, 2, 3], [7, 3, 2], [12, 2, 4]], w = [[1, 2, 5], [4, 3, 4], [9, 2, 2], [11, 3, 1]]; (bar % 2 ? w : q).forEach(([s, l, k]) => N(s, l, sn[Math.min(sn.length - 1, a + k)], 0.8)); break; }
      case 'linea2': { const sn = scaleNotes(sc, root, 62, 82), a = sn.findIndex(n => (n - root) % 12 === 0); if (bar % 2) [[0, 6, 4], [6, 2, 5], [10, 6, 2]].forEach(([s, l, k]) => N(s, l, sn[Math.min(sn.length - 1, a + k)], 0.62)); break; }
      case 'ruido': if (bar % 2 === 0) N(0, 28, inRange(ch.root, 48, 59), 0.55); break;
    }
    return out;
  }
  // ---------------- guitarra: acordes rasgueados (con el tiempo que tarda la púa), quintas, arpegios, líneas
  const GTR = { mcr: 'linea', cure: 'arpegio', goth: 'arpegio', bauhaus: 'raspado', cold: 'arpegio', molchat: 'linea', club: 'notas', ebm: 'quintas', siniestro: 'rasgueo', death: 'quintas', punk: 'quintas', noise: 'ruido', sumo: 'skank', sec83: 'arpegio', disco: 'funk', tribal: 'dron', indus: 'raspado', shoe: 'largo', dream: 'arpegio', pared: 'rasgueo', revival: 'octavas', punk180: 'quintas', stoner: 'riff', rapm: 'riff', bigb: 'ruido', posthc: 'octavas', cruz: 'linea', halfdrop: 'skank', steppers: 'skank', newwave: 'rasgueo', planet: 'funk' };
  DH.GTR_ROLES = GTR; DH.STYLE_GTR = { punk: 'gretsch-seca', punk180: 'gretsch-seca', siniestro: 'gretsch', disco: 'gretsch-seca', planet: 'gretsch-seca', stoner: 'hofner-seca', rapm: 'gretsch-seca', sumo: 'gretsch-seca', halfdrop: 'hofner-seca', steppers: 'hofner-seca', bauhaus: 'gretsch-seca', dream: 'hofner', shoe: 'hofner', tribal: 'hofner', indus: 'puente' };
  function gtrBar(role, ch, next, sc, root, R, motif, sec, bar, seed) {
    if (genre(role)) return DH.ritmoComp(genre(role), { ch, next, sc, root, b: bar, bpm: curBpm, sec, lo: 52, strum: 1, wide: 1, line: 0 });
    const out = [], r = inRange(ch.root, 40, 51), big = /Estribillo/.test(sec), soft = sec === 'Intro' || sec === 'Final', third = ch.tri[1] - ch.tri[0], N = (s, len, p, v) => { if (p >= 38 && p <= 86) out.push({ t: s / 4, d: len / 4 * 0.94, p, v: Math.min(1, v == null ? 0.8 : v) }); };
    const open = r <= 45 ? [r, r + 7, r + 12, r + 12 + third, r + 19, r + 24] : [r, r + 7, r + 12, r + 12 + third, r + 19], strum = (s, len, v, up, k) => { const c = (k ? open.slice(-k) : open), q = up ? c.slice().reverse() : c; q.forEach((p, i) => out.push({ t: s / 4 + i * 0.022, d: len / 4 * 0.95 - i * 0.022, p, v: Math.min(1, v * (1 - 0.04 * i)) })); }, five = (s, len, v) => { N(s, len, r, v); N(s, len, r + 7, v * 0.95); if (big) N(s, len, r + 12, v * 0.9); };
    switch (role) {
      case 'quintas': if (soft && bar % 2) { five(0, 14, 0.9); break; } for (let i = 0; i < 8; i++) five(i * 2, i % 2 ? 1.6 : 1.8, i % 4 === 0 ? 0.95 : i % 2 ? 0.7 : 0.82); break;
      case 'rasgueo': [[0, 0, 0.92], [2, 1, 0.6], [4, 0, 0.85], [6, 1, 0.62], [8, 0, 0.88], [10, 1, 0.6], [12, 0, 0.85], [14, 1, 0.66]].forEach(([s, u, v], i) => { if (azar(seed, bar, s, 21) < 0.92 || i === 0) strum(s, 2, v, u, u ? 3 : 0); }); break;
      case 'largo': strum(0, 8, 0.85); strum(8, 8, 0.75, 0, 4); break;
      case 'skank': [4, 12].forEach(s => { strum(s, 1, 0.85, 1, 3); if (azar(seed, bar, s, 22) < 0.35) strum(s + 2, 0.8, 0.55, 0, 3); }); break;
      case 'funk': for (let i = 0; i < 16; i++) { const on = [0, 3, 6, 10, 12, 15].includes(i), v = on ? 0.88 : 0.34; if (on || azar(seed, bar, i, 23) < 0.5) strum(i, on ? 0.8 : 0.35, v, i % 2, 3); } break;
      case 'arpegio': { const c = [r + 12, r + 19, r + 24, r + 12 + third, r + 24, r + 19, r + 24, r + 12 + third].map(p => inRange(p, 52, 79)); for (let i = 0; i < 8; i++) N(i * 2, 5, c[i], i % 4 === 0 ? 0.86 : 0.66 + 0.1 * azar(seed, bar, i, 24)); break; }
      case 'linea': { const sn = scaleNotes(sc, root, 62, 82), b0 = Math.max(0, sn.findIndex(n => ((n - ch.root) % 12 + 12) % 12 === 0)); if (soft && bar % 2) break; motif.forEach(([s, l, k]) => N(s, l, sn[Math.max(0, Math.min(sn.length - 1, b0 + k))], s % 4 ? 0.7 : 0.88)); break; }
      case 'octavas': { const nr = next ? inRange(next.root, 45, 56) : r, o1 = inRange(ch.root, 45, 56); for (let i = 0; i < 8; i++) { const p = i === 7 && nr !== o1 ? nr + (nr > o1 ? -1 : 1) : i === 3 ? o1 + third : o1, v = i % 4 === 0 ? 0.92 : 0.72; N(i * 2, 1.7, p, v); N(i * 2, 1.7, p + 12, v * 0.92); } break; }
      case 'notas': { const sn = scaleNotes(sc, root, 64, 79); [0, 6, 12].forEach((s, i) => { if (azar(seed, bar, i, 25) < 0.6) N(s, 5, sn[Math.floor(azar(seed, bar, i, 26) * sn.length)], 0.7); }); break; }
      case 'raspado': [[2, 0.5], [3, 0.5], [6, 1], [11, 0.5], [14, 2]].forEach(([s, l], i) => { if (azar(seed, bar, s, 27) < 0.7) strum(s, l, i % 2 ? 0.55 : 0.85, i % 2, 3); }); break;
      case 'dron': N(0, 15, r, 0.85); N(0, 15, r + 7, 0.75); for (let i = 1; i < 8; i++) N(i * 2, 2, r + 12 + (i % 3 === 2 ? 1 : 0), 0.62); break;
      case 'ruido': { const c = [r, r + 1 + 12, r + 6 + 12, r + 11 + 12]; if (bar % 2 === 0) c.forEach((p, i) => out.push({ t: i * 0.03, d: 3.6, p, v: 0.88 })); else [0, 3, 6, 8, 11, 14].forEach((s, i) => { N(s, 1.4, r + 12, 0.85); N(s, 1.4, r + 13 + (i % 3), 0.8); }); break; }
      // bandas (dh-bandas.js)
      case 'tension': for (let i = 0; i < 8; i++) { const v = i % 4 === 0 ? 0.92 : i % 2 ? 0.66 : 0.8; N(i * 2, 3, r, v); N(i * 2, 3, r + 7, v * 0.9); N(i * 2, 3, r + 12 + (bar % 2 && i > 3 ? 1 : 2), v * 0.9); N(i * 2, 3, r + 19, v * 0.8); } break;   // cuerdas al aire con una segunda que roza
      case 'sotano': { const q = [0, 0, 3, 4, 7, 4, 3, 0]; q.forEach((k, i) => { const p = r + (third === 4 ? k : k === 4 ? 3 : k); N(i * 2, 1.8, p, i % 4 === 0 ? 0.95 : 0.76); if (i % 4 === 2) N(i * 2, 1.8, p + 12, 0.66); }); if (bar % 4 === 3) strum(14, 2, 0.8, 0, 3); break; }
      case 'solista': { const p = inRange(ch.root, 64, 75); if (bar % 2 === 0) { N(0, 6, p, 0.92); N(0, 6, p - 2, 0.86); N(6, 2, p, 0.8); N(8, 7, p + third, 0.88); } else { [0, 2, 4, 6].forEach((s, i) => N(s, 1.8, p + (i % 2 ? 1 : 0), 0.85)); N(8, 7, p - 5, 0.8); } break; }
      case 'deslizada': { const p = inRange(ch.root, 57, 68); if (bar % 2 === 0) { for (let i = 0; i < 5; i++) N(8 + i * 0.6, 0.6, p - 5 + i, 0.6 + i * 0.06); N(11, 5, p, 0.92); } else { N(3, 1, p + 12, 0.7); N(10, 1, p + 13, 0.62); } break; }
      case 'coros': { const q = [[0, 6], [6, 2], [8, 6], [14, 2]]; q.forEach(([s, l], i) => strum(s, l, i % 2 ? 0.62 : 0.86, i % 2, i % 2 ? 3 : 0)); break; }
      case 'riff': { const a = [[0, 3, 0], [3, 3, 0], [6, 2, 3], [8, 4, 0], [12, 2, 5], [14, 2, 6]], b = [[0, 3, 0], [3, 3, 0], [6, 2, 3], [8, 3, 5], [11, 1, 3], [12, 4, bar % 4 === 3 ? -2 : 0]]; (bar % 2 ? b : a).forEach(([s, l, k], i) => { N(s, l, r + k, i ? 0.86 : 0.98); N(s, l, r + k + 7, i ? 0.8 : 0.92); }); break; }
    }
    return out;
  }
  // secuencia de «steps» semicorcheas sobre el pedal de la tónica (raíz, quinta, séptima y octava: valen para todos los acordes)
  function polySeq(steps, sc, root, R) {
    const st = DH.SCALES[sc].st, r = inRange(root, 57, 68), set = [0, 12, 7, st.includes(10) ? 10 : 7, 12, 3 + (st.includes(3) ? 0 : 1)], out = [];
    let last = 0; const pick = () => { let x = last; while (x === last) x = set[Math.floor(R() * set.length)]; return last = x; };
    for (let i = 0; i < steps; i++) { if (i % 3 === 1 && R() < 0.35) continue; out.push({ t: i / 4, d: 0.2, p: r + (i === 0 ? 0 : pick()), v: i % 3 === 0 ? 0.92 : 0.68 }); }
    return out;
  }
  DH.polySeq = polySeq;
  // ---------------- grooves del paquete (MIDIs de Bedroom Drummer)
  DH.grooves = {
    list: [],   // {name, bpm, song, part, kind:'groove'|'fill', notes, bars}
    parseName(n) { const b = n.split('/').pop().replace(/\.midi?$/i, ''); const m = b.match(/^(\d+)\s*bpm\s*(.*)$/i); const bpm = m ? +m[1] : 0, rest = m ? m[2] : b; const pm = rest.match(/(.*?)\s+(Intro|Verse|Pre|Chorus|Bridge|Outro|Fill|FULL|Post|Solo)\b.*$/i); return { bpm, song: pm ? pm[1].trim() : rest, part: pm ? pm[2].toLowerCase() : '' }; },
    // solo grooves de 4/4 por partes (los FULL son canciones enteras y los 3.4 van en 3/4); si se da una canción, sus partes primero
    usable(kind) { return this.list.filter(g => g.kind === (kind || 'groove') && g.part !== 'full' && !/\b3\.4\b/.test(g.name) && (!g.ts || g.ts[0] === 4) && g.bars <= 16); },
    song(bpm, R) { const L = this.usable(); const near = L.filter(g => Math.abs(g.bpm - bpm) <= 8); const P = near.length ? near : L.slice().sort((a, b) => Math.abs(a.bpm - bpm) - Math.abs(b.bpm - bpm)).slice(0, 12); if (!P.length) return null; const songs = [...new Set(P.map(g => g.song))]; const ok = songs.filter(s => L.some(g => g.song === s && g.part === 'chorus') && L.some(g => g.song === s && g.part === 'verse')); const pool = ok.length ? ok : songs; const s = pool[Math.floor(R() * pool.length)]; return { song: s, bpm: (L.find(g => g.song === s) || {}).bpm || bpm }; },
    pick(bpm, part, R, kind, song) {
      let L = this.usable(kind); if (!L.length) return null;
      if (song) { const S2 = L.filter(g => g.song === song); if (S2.length) L = S2; }
      const want = { Intro: ['intro', 'verse'], Verso: ['verse'], 'Verso 2': ['verse', 'pre'], Estribillo: ['chorus'], 'Estribillo 2': ['chorus'], Puente: ['bridge', 'pre', 'post'], Final: ['outro', 'chorus'] }[part] || ['verse'];
      const near = L.filter(g => Math.abs(g.bpm - bpm) <= 8); const pool = near.length ? near : L.slice().sort((a, b) => Math.abs(a.bpm - bpm) - Math.abs(b.bpm - bpm)).slice(0, 12);
      const byPart = pool.filter(g => want.includes(g.part)); const P = byPart.length ? byPart : pool;
      return P[Math.floor(R() * P.length)];
    }
  };
  function fromGroove(g, bars) {   // recorta/repite el groove a la longitud del clip
    const len = bars * 4, gl = Math.max(1, Math.round(g.bars)) * 4, out = [];
    for (let off = 0; off < len; off += gl) for (const n of g.notes) { const t = n.t + off; if (t < len) out.push({ t, d: Math.min(n.d, 0.5), p: n.p, v: n.v }); }
    return out;
  }

  // ---------------- clip de una pista
  DH.bassBar = bassBar;
  DH.gen = {
    clip(track, o) {   // o: {style, sec, bars, root, scale, prog, seed, dens, useGrooves, bpm}
      const st = DH.STYLES.find(s => s.id === o.style) || DH.STYLES[0], R = DH.rng((o.seed || 1) * 977 + track.length * 31 + DH.SECTIONS.indexOf(o.sec) * 7);
      const prog = DH.PROGS[o.prog != null ? o.prog : st.progs[0]].d, bars = o.bars || 4, notes = [];
      const chords = []; curBpm = o.bpm || st.bpm;
      if (o.chords && o.chords.length) for (let b = 0; b < bars; b++) chords.push(chordFrom(o.chords[b % o.chords.length]));   // acordes detectados en un loop
      else for (let b = 0; b < bars; b++) chords.push(chordOf(o.scale, o.root, prog[b % prog.length]));
      lastVoicing = null;
      if (track === 'drums') {
        const dst = o.role && (genre(o.role) ? DH.ritmoDrum(genre(o.role), curBpm) : DH.STYLES.find(x => x.id === o.role)) || (genre(st.drum) ? Object.assign({}, st, DH.ritmoDrum(genre(st.drum), curBpm), { kit: st.kit, back: st.back }) : st);   // papel de la batería: el ritmo de otro estilo
        if (!o.role && o.useGrooves && DH.grooves.list.length && !st.own) {
          const g = DH.grooves.pick(o.bpm || st.bpm, o.sec, R, 'groove', o.grooveSong); if (g) { let n = fromGroove(g, bars); if (o.noHat) n = n.filter(x => { const k = DH.pieceOfNote(DH.ALIAS[x.p] || x.p); return k < 8 || k === 5; }); if (o.flat) n = n.filter(x => x.v >= 0.35).map(x => Object.assign({}, x, { v: 0.88 })); if (o.kickOnly) n = [...Array(bars * 4)].map((_, t) => ({ t, d: 0.25, p: 36, v: 0.78 + 0.2 * t / (bars * 4) })); n.src = g.name; return { notes: n, src: g.name }; }
        }
        const fe = o.fillEach == null ? 0 : +o.fillEach, isFill = b => o.noFill || o.sec === 'Final' ? false : fe < 0 ? false : fe > 0 ? (b + 1) % fe === 0 : b === bars - 1 && bars > 1; o = Object.assign({}, o, { seed0: (o.seed || 1) * 7919 + DH.SECTIONS.indexOf(o.sec) * 31 | 0 });
        for (let b = 0; b < bars; b++) drumBar(dst, o.sec, R, o.dens == null ? 0.5 : o.dens, isFill(b), b === 0, b, o).forEach(n => notes.push(Object.assign(n, { t: n.t + b * 4 })));
        if (o.poly) {   // polimetría: charles, tom y aro dan vueltas de otra longitud y vuelven a coincidir al empezar cada frase de 4 compases
          const sd = o.seed0, eu = (n, k, r) => { const a = []; for (let i = 0; i < n; i++) a.push((i * k + r) % n < k); return a; }, HP = [57, 58, 59, 60, 68, 65, 91], hat = notes.find(n => HP.includes(n.p)), hp = hat ? hat.p : 57, N = [10, 11, 13, 14][Math.floor(azar(sd, 0, 1, 31) * 4)], TN = [9, 10, 11][Math.floor(azar(sd, 0, 2, 31) * 3)], CN = [5, 6, 7][Math.floor(azar(sd, 0, 3, 31) * 3)], hE = eu(N, Math.round(N * 0.6), 0), tE = eu(TN, 2 + Math.floor(azar(sd, 0, 4, 31) * 2), 0), cE = eu(CN, 2, 0);
          const back = dst.back || 38; for (let i = notes.length - 1; i >= 0; i--) if (HP.includes(notes[i].p) || notes[i].p === 45) notes.splice(i, 1);
          for (let i = 0; i < bars * 16; i++) { const q = i % 64, t = i / 4; if (hE[q % N]) notes.push({ t, d: 0.25, p: hp, v: hatVel(i % 16, i >> 4, sd, 0.78) }); if (o.dens !== 0 && tE[q % TN]) notes.push({ t, d: 0.25, p: 45, v: 0.5 + 0.2 * azar(sd, i >> 4, i & 15, 32) }); if (back !== 42 && cE[q % CN] && azar(sd, i >> 6, q % CN, 33) < (o.dens == null ? 0.5 : o.dens)) notes.push({ t, d: 0.25, p: 42, v: 0.4 }); } notes.sort((a, b) => a.t - b.t);
        }
      } else if (track === 'bass') {
        const kind = o.role ? o.role : (o.sec === 'Verso' || o.sec === 'Verso 2') && st.bassV ? st.bassV : st.bass, motif = hookMotif(R);
        for (let b = 0; b < bars; b++) bassBar(kind, chords[b], chords[b + 1] || chords[0], o.scale, o.root, R, motif, o.sec, b).forEach(n => notes.push(Object.assign(n, { t: n.t + b * 4 })));
        if (o.lock && o.kicks && o.kicks.length) { const src = notes.slice().sort((a, b) => a.t - b.t), ks = [...new Set(o.kicks.map(t => Math.round(t * 4) / 4))].filter(t => t < bars * 4).sort((a, b) => a - b); if (src.length && ks.length) { notes.length = 0; ks.forEach((t, i) => { let n = src[0]; for (const x of src) if (x.t <= t + 0.01) n = x; const nx = i + 1 < ks.length ? ks[i + 1] : bars * 4; notes.push({ t, d: Math.min(1.5, (nx - t) * 0.92), p: n.p, v: i % 2 ? 0.84 : 0.95 }); }); } }   // el bajo pega donde pega el bombo
      } else if (track === 'gtr') {
        const role = o.role || o.gtr || GTR[st.id] || 'arpegio', motif = hookMotif(R), sd = (o.seed || 1) * 104729 | 0; for (let b = 0; b < bars; b++) gtrBar(role, chords[b], chords[b + 1] || chords[0], o.scale, o.root, R, motif, o.sec, b, sd).forEach(n => { n.t += b * 4; if (n.d > 0.05) notes.push(n); });
      } else if (track === 'pads') return { notes: [] };
      else {
        const role = o.role ? [o.role] : (track === 'synth' ? st.synth : st.keys); if (!role) return { notes: [] };
        if (!o.role && track === 'synth' && (o.sec === 'Verso' || o.sec === 'Verso 2') && role[0] === 'lead' && R() < 0.5) return { notes: [] };
        // secuencias de 3, 5 o 7 tiempos de semicorchea agrupados: no encajan con el compás y van girando sobre él
        if (role[0] === 'poli' || role[0] === 'poli5') { const steps = role[0] === 'poli' ? 12 : 10; return { notes: polySeq(steps, o.scale, o.root, R), steps }; }
        const motif = hookMotif(R);
        for (let b = 0; b < bars; b++) partBar(role[0], chords[b], o.scale, o.root, R, motif, o.sec, b, chords[b + 1] || chords[0]).forEach(n => notes.push(Object.assign(n, { t: n.t + b * 4 })));
        if (o.room && track === 'keys' && o.lead && o.lead.length) { const busy = o.lead.map(n => [n.t, n.t + n.d]); for (const n of notes) { const b = busy.find(([a, z]) => a < n.t + n.d - 0.01 && z > n.t + 0.01); if (b && b[0] > n.t + 0.45) n.d = Math.max(0.4, b[0] - n.t - 0.05); else if (b) n.v *= 0.72; } }
      }
      return { notes };
    },
    // canción entera: una escena por sección
    song(o) {
      const sign = L => { L.forEach(x => Object.values(x.clips).forEach(c => { if (c && c.g) c.g.h = DH.gen.hash(c.notes); })); return L; };
      const st = DH.STYLES.find(s => s.id === o.style) || DH.STYLES[0], scenes = [];
      const secs = o.sections || DH.SECTIONS, R = DH.rng((o.seed || 1) * 131 + DH.STYLES.indexOf(st) * 17);   // cada estilo, su groove con la misma semilla
      if (o.useGrooves && DH.grooves.list.length && !o.grooveSong && !st.own) { const gs = DH.grooves.song(o.bpm || st.bpm, R); if (gs) { o = Object.assign({}, o, { grooveSong: gs.song, bpm: gs.bpm }); scenes.grooveSong = gs; } }
      const progMain = o.prog != null ? o.prog : st.progs[0], progB = st.progs[1] != null ? st.progs[1] : progMain, progBr = st.progs[2] != null ? st.progs[2] : progB;
      const kinds = o.tracks || ['drums', 'bass', 'synth', 'keys'], keyOf = (tr, i) => o.tracks ? 't' + i : tr, A = DH.ARRS[o.arr] || {};
      const make = (sec, prog, extra) => {
        const bars = sec === 'Intro' || sec === 'Final' ? 2 : 4, c = {}, base = Object.assign({}, o, { sec, bars, prog, seed: (o.seed || 1) + Math.floor(R() * 1000) }, extra || {}), seen = {};
        // pistas: lista de instrumentos (la clave del clip es la posición: t0, t1…); una pista repetida lleva otra semilla
        kinds.forEach((tr, i) => {
          const key = keyOf(tr, i), rep = seen[tr] = (seen[tr] || 0) + 1;
          if (tr === 'loop') return;
          if (sec === 'Intro' && tr === 'synth' && rep === 1 && !(o.roleSet && o.roleSet(i, sec))) { c[key] = null; return; }
          const op = Object.assign({}, base, { seed: base.seed + (rep > 1 ? rep * 7919 : 0) + ((o.tseed || [])[i] || 0), role: o.roleAt ? o.roleAt(i, sec) : (o.roles || [])[i] || '' }); if (op.role === '-') { c[key] = null; return; } const g = DH.gen.clip(tr, op); c[key] = g.notes.length ? Object.assign({ notes: g.notes, bars, src: g.src }, g.steps ? { steps: g.steps } : {}) : null; if (c[key]) c[key].g = DH.gen.mark(op, extra, prog);
          if (tr === 'drums') base.kicks = g.notes.filter(n => n.p === 36).map(n => n.t); if (tr === 'synth' && g.notes.length && st.synth && /lead|linea/.test(st.synth[0])) base.lead = g.notes;
        });
        return c;
      };
      if (A.plan) {   // vamp, dub y capas: la misma música, y las pistas entran y salen
        const a = make('Verso', progMain, { noFill: true }), b = A.two ? make('Estribillo', progB) : a, cp = x => x ? JSON.parse(JSON.stringify(x)) : null;
        const slot = { d: 0, b: kinds.indexOf('bass') }, rest = kinds.map((k, i) => i).filter(i => i && i !== slot.b && kinds[i] !== 'loop');
        A.plan.forEach(([name, on, reps, two]) => { const src = two ? b : a, c = {}; kinds.forEach((tr, i) => { if (tr === 'loop') return; const tag = i === 0 ? 'd' : i === slot.b ? 'b' : String(rest.indexOf(i) + 1); c[keyOf(tr, i)] = on.includes(tag) ? cp(src[keyOf(tr, i)]) : null; }); if (Object.values(c).some(Boolean)) scenes.push({ name, clips: c, reps }); });
        return sign(scenes);
      }
      for (const sec of A.secs || secs) {
        const prog = /Estribillo/.test(sec) ? progB : sec === 'Puente' ? progBr : progMain, sub = sec === 'Subida', c = make(sub ? 'Verso 2' : sec, prog, A.up ? { noHat: /Verso/.test(sec), kickOnly: sub } : null);
        if (sub) kinds.forEach((tr, i) => { if (i && tr !== 'bass') c[keyOf(tr, i)] = null; });
        if (A.stop && sec !== 'Intro' && sec !== 'Final') for (const k in c) { const x = c[k]; if (!x || x.steps) continue; x.notes = DH.gen.stop(x.notes, x.bars * 4, k === keyOf('drums', 0)); if (x.g) x.g.stop = 1; }   // parada: el último compás solo tiene el primer golpe
        scenes.push({ name: sec, clips: c });
      }
      return sign(scenes);
    },
    // otra versión de una parte que siempre sale igual (corcheas fijas, acordes largos…): se mueven, se quitan o saltan de octava algunas notas. Los compases pares e impares se responden
    mutate(track, notes, bars, o) {
      const by = new Map(), out = [], bass = track === 'bass', lim = bass ? [28, 55] : track === 'gtr' ? [40, 84] : [36, 96], sn = scaleNotes(o.scale, o.root, lim[0], lim[1]);
      for (const n of notes) { const b = Math.floor(n.t / 4 + 1e-6); if (!by.has(b)) by.set(b, []); by.get(b).push(Object.assign({}, n)); }
      for (let b = 0; b < bars; b++) {
        const L = by.get(b) || [], last = b === bars - 1, R = DH.rng((o.seed || 1) * 613 + (b % 2) * 7 + (last ? 3 : 0)), on = [...new Set(L.map(n => Math.round(n.t * 8) / 8))].sort((x, y) => x - y), at = k => L.filter(n => Math.abs(n.t - on[k]) < 0.07);
        if (on.length && on.length <= 2) {   // notas o acordes largos: otro ritmo y otra inversión
          const cut = [2, 2.5, 3, 1.5][Math.floor(R() * 4)]; for (const n of L) { const e = n.t + n.d, c = b * 4 + cut; if (n.t < c - 0.4 && e > c + 0.4) { const d = n.d; n.d = c - n.t - 0.08; out.push(Object.assign({}, n, { t: c, d: d - (c - n.t), v: n.v * 0.92 })); } }
          if (!bass && L.length > 2 && R() < 0.6) { const g = L.slice().sort((x, y) => x.p - y.p)[0], p0 = g.p; if (p0 + 12 <= lim[1]) for (const n of L.concat(out.filter(x => x.t >= b * 4 && x.t < b * 4 + 4))) if (n.p === p0) n.p += 12; }
        } else if (on.length) {
          const N = on.length, up = 1 + Math.floor(R() * Math.min(3, N / 3)); for (let i = 0; i < up; i++) { const k = 1 + Math.floor(R() * (N - 1)), s = R() < 0.75 ? 12 : -12; for (const n of at(k)) if (n.p + s >= lim[0] && n.p + s <= lim[1]) n.p += s; }
          if (R() < 0.7 && N > 4) { const k = 1 + Math.floor(R() * (N - 2)), A = at(k), B = at(k + 1); if (A.length === B.length) A.forEach((n, i) => { const p = n.p; n.p = B[i].p; B[i].p = p; }); }
          if (R() < 0.6 && N > 4) { const k = 1 + Math.floor(R() * (N - 2)), prev = at(k - 1), gone = at(k); if (R() < 0.5) prev.forEach(n => { n.d = Math.max(n.d, on[k] - n.t + (gone[0] ? gone[0].d : 0)); }); gone.forEach(n => { n.x = 1; }); }
          if (bass && R() < 0.75) { const z = at(N - 1)[0], nx = (by.get((b + 1) % bars) || [])[0]; if (z && nx) { const i = sn.findIndex(p => p >= nx.p), q = sn[i + (R() < 0.5 ? 1 : -1)]; if (q != null && Math.abs(q - z.p) < 13) z.p = q; } }
        }
        out.push(...L.filter(n => !n.x));
      }
      return out.sort((x, y) => x.t - y.t || x.p - y.p);
    },
    // de dónde sale un clip (semilla, sección, acordes…): con esto se puede rehacer una sola pista sin tocar las demás. h: huella de las notas, para saber si se han editado a mano
    mark: (op, x, pr) => Object.assign({ sd: op.seed, sec: op.sec, pr: pr == null ? op.prog : pr, r: op.root, k: op.scale }, x && Object.keys(x).length ? { x } : {}, op.chords ? { ch: op.chords } : {}, op.grooveSong ? { gs: op.grooveSong } : {}),
    hash: notes => { let h = 7; for (const n of notes) h = (Math.imul(h, 31) + n.p * 97 + Math.round(n.t * 48) * 7 + Math.round(n.d * 24) + Math.round((n.v || 0) * 50) * 13) | 0; return h; },
    stop: (notes, L, dr) => notes.filter(n => n.t < L - 3 + 0.01 || n.t >= L - 0.5).map(n => n.t < L - 3 ? Object.assign(n, { d: Math.min(n.d, L - 3 - n.t + 0.25) }) : n).filter(n => dr || n.t < L - 0.5),
    chordOf, scaleNotes
  };
})(typeof window !== 'undefined' ? window : globalThis);
