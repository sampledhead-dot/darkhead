/* DarkHead — rack de efectos por pista (26.12.88). El mismo archivo sirve en la página (definiciones y mandos: DH.RK) y en el
 * AudioWorklet (procesador «dh-rack»: una cadena de efectos en el orden elegido). Todo en JavaScript propio, sin dependencias.
 * Un efecto = {t: tipo, on: 1|0, p: {mandos}}. Mandos: [clave, nombre, mín, máx, paso, inicial, unidad | [opciones]]. */
(function (G) {
  'use strict';
  const D = {
    dual: { n: 'Dos amplis (bajo + octavado)', d: 'La pedalera de bajo de Tus Hermanas: una entrada, dos caminos. Uno sigue siendo bajo (GR Bass Cube); el otro sube una octava y suena a guitarra (Roland Cube 60 de los 80). Los altavoces son aproximados.', p: [
      ['drop', 'Drop', 0, 12, 1, 0, 'st'],
      ['am', 'Bajo · fuzz', 0, 1, 0.01, 0.6, '%'], ['af', 'Bajo · sustain', 0, 1, 0.01, 0.87, '%'], ['at', 'Bajo · tono', 0, 1, 0.01, 0.7, '%'], ['ac', 'Bajo · chorus', 0, 1, 0.01, 0.75, '%'], ['ad', 'Chorus · prof.', 0, 1, 0.01, 0.5, '%'], ['ar', 'Chorus · vel.', 0.1, 8, 0.1, 0.8, 'Hz'], ['av', 'Bajo · volumen', -30, 6, 0.5, 0, 'dB'],
      ['up', '+OCT', 0, 1, 0.01, 0.95, '%'], ['dry', 'DRY', 0, 1, 0.01, 0.07, '%'], ['sub', '−OCT', 0, 1, 0.01, 0, '%'], ['det', 'Detune', 0, 2, 1, 1, ['Clean', 'Shallow', 'Deep']], ['tone', 'Tone', 0, 1, 0.01, 0.1, '%'], ['tm', 'Filtro', 0, 2, 1, 0, ['LP', 'TILT', 'HP']],
      ['bm', 'Oct. · fuzz', 0, 1, 0.01, 1, '%'], ['bf', 'Oct. · sustain', 0, 1, 0.01, 0.2, '%'], ['bt', 'Oct. · tono', 0, 1, 0.01, 0.6, '%'], ['bv', 'Oct. · volumen', -30, 6, 0.5, -4, 'dB'], ['bp', 'Oct. · lado', -1, 1, 0.05, 0.3, ''], ['amp', 'Amplis', 0, 2, 1, 2, ['No', '4x10 y 4x12', 'GR Cube y Roland 60']]] },
    oct: { n: 'Octavador', d: 'Octava arriba, seco y octava abajo, con desafinado y filtro, como un POG pequeño.', p: [['up', '+OCT', 0, 1, 0.01, 0.6, '%'], ['dry', 'DRY', 0, 1, 0.01, 0.8, '%'], ['sub', '−OCT', 0, 1, 0.01, 0, '%'], ['det', 'Detune', 0, 2, 1, 1, ['Clean', 'Shallow', 'Deep']], ['tone', 'Tone', 0, 1, 0.01, 0.5, '%'], ['tm', 'Filtro', 0, 2, 1, 0, ['LP', 'TILT', 'HP']], ['fz', 'Congelar', 0, 1, 1, 0, ['No', 'Sí']]] },
    muff: { n: 'Muff (fuzz)', d: 'Dos etapas de recorte y tono con hueco en medios.', p: [['sus', 'Sustain', 0, 1, 0.01, 0.6, '%'], ['tone', 'Tono', 0, 1, 0.01, 0.5, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 1, '%'], ['low', 'Graves limpios', 0, 300, 10, 0, 'Hz'], ['vol', 'Volumen', -24, 6, 0.5, -6, 'dB']] },
    amp: { n: 'Ampli y altavoz', d: 'Ampli de bajo o guitarra, transistor, teléfono o altavoz en una sala, con la distancia del micro.', p: [['k', 'Tipo', 0, 8, 1, 1, ['Bajo 4x10', 'Guitarra 4x12', 'Combo 1x12', 'Transistor', 'Teléfono', 'Radio', 'Altavoz en sala', 'Bajo · GR Cube 1x12', 'Roland Cube 60 (80s)']], ['g', 'Saturación', 0, 1, 0.01, 0.25, '%'], ['mic', 'Micro cerca', 0, 1, 0.01, 0.4, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 1, '%'], ['vol', 'Volumen', -18, 12, 0.5, 0, 'dB']] },
    dbl: { n: 'Doblador AMS', d: 'Una copia a cada lado con retardo y tono distintos.', p: [['tl', 'Izquierda', 1, 500, 1, 12, 'ms'], ['tr', 'Derecha', 1, 500, 1, 17, 'ms'], ['c', 'Desafinado', 0, 30, 1, 7, '¢'], ['fb', 'Repetición', 0, 0.8, 0.01, 0, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 0.45, '%'], ['low', 'Graves limpios', 0, 400, 10, 120, 'Hz']] },
    flan: { n: 'Flanger', d: 'El barrido lo mueve un ciclo, la fuerza de lo que tocas o tu dedo.', p: [['m', 'Barrido', 0, 2, 1, 0, ['Ciclo', 'Por la fuerza', 'A mano']], ['r', 'Velocidad', 0.02, 8, 0.02, 0.2, 'Hz'], ['dep', 'Profundidad', 0, 1, 0.01, 0.7, '%'], ['pos', 'Posición', 0, 1, 0.01, 0.5, '%'], ['fb', 'Resonancia', -0.95, 0.95, 0.01, 0.6, ''], ['mix', 'Mezcla', 0, 1, 0.01, 0.5, '%'], ['low', 'Graves limpios', 0, 400, 10, 150, 'Hz']] },
    gate: { n: 'Puerta por patrón', d: 'Un patrón de 16 pasos abre y cierra la pista.', p: [['pat', 'Patrón', 0, 7, 1, 0, ['Semicorcheas', 'Corcheas', 'Contratiempo', 'EBM 1', 'EBM 2', '3+3+2', 'Tresillo', 'Galope']], ['len', 'Abierto', 0.05, 1, 0.01, 0.5, '%'], ['dep', 'Cierre', 0, 1, 0.01, 1, '%'], ['a', 'Ataque', 0.5, 40, 0.5, 2, 'ms'], ['r', 'Caída', 2, 300, 1, 30, 'ms']] },
    trem: { n: 'Trémolo', d: 'A tempo o libre; con «Lados» cruza de izquierda a derecha.', p: [['s', 'Ritmo', 0, 6, 1, 3, ['Libre', 'Negra', 'Corchea con puntillo', 'Corchea', 'Tresillo', 'Semicorchea', 'Fusa']], ['r', 'Libre', 0.1, 20, 0.1, 5, 'Hz'], ['dep', 'Profundidad', 0, 1, 0.01, 0.7, '%'], ['sq', 'Forma', 0, 1, 0.01, 0.2, '%'], ['w', 'Lados', 0, 1, 0.01, 0, '%']] },
    spi: { n: 'Armonizador en espiral', d: 'Eco que cambia de tono en cada vuelta. Con «Azar», cada repetición sube o baja distinto.', p: [['t', 'Tiempo', 10, 900, 1, 280, 'ms'], ['st', 'Tono', -12, 12, 1, 1, 'st'], ['c', 'Fino', -50, 50, 1, 0, '¢'], ['rnd', 'Azar', 0, 7, 1, 0, 'st'], ['fb', 'Repetición', 0, 0.95, 0.01, 0.6, '%'], ['lp', 'Agudos', 500, 12000, 100, 4500, 'Hz'], ['mix', 'Mezcla', 0, 1, 0.01, 0.35, '%']] },
    taps: { n: 'Tomas cortas (multi-tap)', d: 'De una a seis repeticiones repartidas a los lados, sin realimentación.', p: [['n', 'Tomas', 1, 6, 1, 4, ''], ['t', 'Primera', 1, 400, 1, 11, 'ms'], ['g', 'Separación', 1, 2, 0.01, 1.4, '×'], ['w', 'Ancho', 0, 1, 0.01, 0.9, '%'], ['dec', 'Caída', 0, 1, 0.01, 0.2, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 0.4, '%']] },
    nolin: { n: 'Reverb con puerta o invertida', d: 'La caja de los 80 y la guitarra al revés de My Bloody Valentine.', p: [['m', 'Forma', 0, 1, 1, 0, ['Puerta', 'Invertida']], ['t', 'Duración', 40, 900, 5, 280, 'ms'], ['pre', 'Antes', 0, 150, 1, 5, 'ms'], ['lp', 'Agudos', 800, 14000, 100, 7000, 'Hz'], ['hp', 'Graves', 20, 600, 10, 150, 'Hz'], ['mix', 'Mezcla', 0, 1, 0.01, 0.4, '%']] },
    inf: { n: 'Reverb infinita', d: 'Con la cola al máximo no se apaga. «Mantener» deja sonando lo que ya hay y no deja entrar más.', p: [['dec', 'Cola', 0.3, 20, 0.1, 6, 's'], ['sz', 'Tamaño', 0.3, 1.6, 0.05, 1, '×'], ['lp', 'Agudos', 800, 12000, 100, 5000, 'Hz'], ['hold', 'Mantener', 0, 1, 1, 0, ['No', 'Sí']], ['mix', 'Mezcla', 0, 1, 0.01, 0.35, '%']] },
    lofi: { n: 'Digital viejo', d: 'Menos bits y menos muestras. Con «Bajar» suena a muestra estirada, como en «Pretty Hate Machine».', p: [['b', 'Bits', 3, 16, 1, 12, ''], ['sr', 'Muestreo', 1000, 44100, 100, 26000, 'Hz'], ['dn', 'Bajar', 0, 24, 1, 0, 'st'], ['j', 'Temblor', 0, 1, 0.01, 0, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 1, '%']] },
    ring: { n: 'Gristleizer / anillo', d: 'El volumen, el filtro o un anillo movidos por un oscilador.', p: [['m', 'Modo', 0, 2, 1, 0, ['Volumen', 'Filtro', 'Anillo']], ['f', 'Frecuencia', 0.1, 1500, 0.1, 5, 'Hz'], ['w', 'Onda', 0, 3, 1, 1, ['Seno', 'Cuadrada', 'Sierra', 'Azar']], ['dep', 'Profundidad', 0, 1, 0.01, 0.8, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 0.8, '%']] },
    tape: { n: 'Maqueta de casete', d: 'Cada copia pierde agudos, se satura y tiembla un poco más.', p: [['n', 'Copias', 1, 6, 1, 2, ''], ['wow', 'Lloro', 0, 1, 0.01, 0.25, '%'], ['sat', 'Saturación', 0, 1, 0.01, 0.3, '%'], ['his', 'Soplido', 0, 1, 0.01, 0.1, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 1, '%']] },
    comp3: { n: 'Compresores en serie', d: 'De uno a tres seguidos. Con la mezcla a medias, compresión en paralelo.', p: [['n', 'Compresores', 1, 3, 1, 3, ''], ['th', 'Umbral', -50, 0, 1, -26, 'dB'], ['ra', 'Ratio', 1.5, 20, 0.5, 8, ':1'], ['a', 'Ataque', 0.1, 50, 0.1, 1, 'ms'], ['r', 'Caída', 20, 1000, 5, 250, 'ms'], ['mk', 'Ganancia', 0, 30, 0.5, 8, 'dB'], ['mix', 'Mezcla', 0, 1, 0.01, 1, '%']] },
    desk: { n: 'Realimentación de mesa', d: 'El canal vuelve a entrar en sí mismo, con filtro y limitador. Cuidado con el volumen.', p: [['f', 'Nota', 40, 4000, 1, 420, 'Hz'], ['fb', 'Realimentación', 0, 1.2, 0.01, 0.85, '%'], ['q', 'Estrechez', 0.5, 20, 0.1, 5, ''], ['mix', 'Mezcla', 0, 1, 0.01, 0.35, '%']] },
    fzh: { n: 'FuzzHead', d: 'El FuzzHead entero: escucha la nota que tocas y la toca con un sinte, con distorsión, bits, anillo y reverb con puerta. De una en una: con acordes sigue la nota que más suena.', p: [
      ['e', 'Sinte', 0, 5, 1, 1, ['Deep', 'Vintage', 'Solo', 'Strings', 'Harmony', 'Sin sinte']], ['r', 'Escucha', 0, 1, 1, 0, ['Guitarra', 'Bajo']], ['i1', 'Harmony · 1.ª', -24, 24, 1, 7, 'st'], ['i2', 'Harmony · 2.ª', -24, 24, 1, 12, 'st'], ['sm', 'Sinte', 0, 1, 0.01, 1, '%'], ['mo', 'Modulación', 0, 1, 0.01, 0, '%'],
      ['dm', 'Distorsión', 0, 4, 1, 0, ['Suave', 'Dura', 'Rica', 'Plegada', 'Muff']], ['d', 'Cantidad', 0, 1, 0.01, 0.35, '%'], ['dp', 'Dónde', 0, 1, 1, 0, ['Antes de los efectos', 'Al final']], ['b', 'Bits', 3, 24, 1, 24, ''], ['cr', 'Muestreo', 1000, 44100, 100, 44100, 'Hz'], ['rf', 'Anillo · nota', 20, 2000, 1, 440, 'Hz'], ['rm', 'Anillo', 0, 1, 0.01, 0, '%'], ['gt', 'Puerta · tiempo', 40, 900, 5, 300, 'ms'], ['gm', 'Puerta', 0, 1, 0.01, 0, '%'], ['mix', 'Mezcla', 0, 1, 0.01, 0.8, '%'], ['vol', 'Volumen', -24, 12, 0.5, 0, 'dB']] },
    dees: { n: 'De-esser', d: 'Baja las eses antes de la reverb y el delay.', p: [['f', 'Frecuencia', 3000, 10000, 100, 6000, 'Hz'], ['th', 'Umbral', -50, -5, 1, -30, 'dB'], ['am', 'Cantidad', 0, 1, 0.01, 0.6, '%']] }
  };
  const def = t => { const o = {}; for (const q of D[t].p) o[q[0]] = q[5]; return o; };
  const PATS = [0xFFFF, 0x5555, 0x4444, 0xB6DB, 0xEDB7, 0x4949, 0xFFFF, 0xDDDD];   // bit 0 = primer paso
  const TREM = [0, 1, 4 / 3, 2, 3, 4, 8];

  /* ---------------- piezas ---------------- */
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lin = d => Math.pow(10, d / 20), TAU = Math.PI * 2;
  class BQ {   // biquad RBJ
    constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.x1 = this.x2 = this.y1 = this.y2 = 0; }
    set(t, f, sr, q, g) {
      f = clamp(f, 10, sr * 0.47); const w = TAU * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * (q || 0.7071)); let b0, b1, b2, a0, a1, a2; const A = Math.pow(10, (g || 0) / 40);
      if (t === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (t === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (t === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (t === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
      else { const r = 2 * Math.sqrt(A) * al, h = t === 'hs' ? -1 : 1; b0 = A * ((A + 1) - h * (A - 1) * c + r); b1 = h * 2 * A * ((A - 1) - h * (A + 1) * c); b2 = A * ((A + 1) - h * (A - 1) * c - r); a0 = (A + 1) + h * (A - 1) * c + r; a1 = -h * 2 * ((A - 1) + h * (A + 1) * c); a2 = (A + 1) + h * (A - 1) * c - r; }
      this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
    }
    p(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y > 1e-15 || y < -1e-15 ? y : 0; return this.y1; }
  }
  class Dly {
    constructor(n) { let s = 1; while (s < n + 4) s <<= 1; this.b = new Float32Array(s); this.m = s - 1; this.w = 0; }
    push(x) { this.b[this.w] = x; this.w = (this.w + 1) & this.m; }
    at(d) { const p = this.w - 1 - d, i = Math.floor(p), f = p - i; const a = this.b[i & this.m]; return a + (this.b[(i + 1) & this.m] - a) * f; }   // d = 0: la última muestra
  }
  /* cambio de tono por empalme: la cabeza lee más deprisa o más despacio y, al llegar al límite, salta al punto que más se parece
   * (correlación), con un fundido corto. Limpio en notas sueltas y bastante bueno en acordes. */
  class Shift {
    constructor(sr) { this.sr = sr; this.D = new Dly(Math.ceil(sr * 0.16)); this.d = sr * 0.02; this.r = 1; this.d2 = 0; this.xf = 0; this.xn = Math.round(sr * 0.007); this.lo = this.xn + 8; this.t = 0; }
    ratio(st) { this.r = Math.pow(2, st / 12); }
    jump(dir) {   // dir +1: salta hacia atrás (más retardo)
      const b = this.D.b, m = this.D.m, w = this.D.w - 1, sr = this.sr, seg = Math.round(sr * 0.012), l0 = Math.round(sr * 0.006), l1 = Math.round(sr * 0.034), p = Math.floor(w - this.d); let best = -2, bl = l1;
      const span = dir > 0 ? this.xn * Math.max(0, this.r - 1) : 0;
      for (let l = l0; l <= l1; l += 6) { let c = 0, e = 1e-9, e0 = 1e-9; for (let k = -seg; k < (span | 0) + 8; k += 9) { const x = b[(p + k) & m], y = b[(p + k - dir * l) & m]; c += x * y; e += y * y; e0 += x * x; } c /= Math.sqrt(e * e0); if (c > best + 0.002) { best = c; bl = l; } }
      const cc = l => { let c = 0, e = 1e-9, e0 = 1e-9; for (let k = -seg; k < (span | 0) + 8; k += 5) { const x = b[(p + k) & m], y = b[(p + k - dir * l) & m]; c += x * y; e += y * y; e0 += x * x; } return c / Math.sqrt(e * e0); };
      const c0 = bl; for (let l = c0 - 5; l <= c0 + 5; l++) { const c = cc(l); if (c > best) { best = c; bl = l; } }
      const cm = cc(bl - 1), cp = cc(bl + 1), cz = cc(bl), dn = cm - 2 * cz + cp; if (dn < -1e-9) bl += clamp(0.5 * (cm - cp) / dn, -0.5, 0.5);   // ajuste fino entre muestras: sin él la nota se desvía
      this.d2 = this.d; this.d = this.d + dir * bl; this.xf = this.xn;
    }
    p(x) {
      this.D.push(x); const k = 1 - this.r; if (Math.abs(k) < 1e-7) { if (this.xf) this.xf--; return this.D.at(this.d); }
      this.d += k; if (this.xf) this.d2 += k;
      if (!this.xf) { if (k < 0 && this.d < this.lo + this.xn * -k) this.jump(1); else if (k > 0 && this.d > this.sr * 0.055) this.jump(-1); }
      let y = this.D.at(this.d < 0 ? 0 : this.d); if (this.xf) { const g = this.xf / this.xn, z = this.D.at(this.d2 < 0 ? 0 : this.d2); y = y * (1 - g) + z * g; this.xf--; } return y;
    }
  }
  class HB {   // medio de banda por dos cadenas de pasa-todo (para subir y bajar ×2)
    constructor() { this.a = [0.07986642623635751, 0.5453536510711322, 0.28382934487410993, 0.8344118914807379]; this.s = new Float64Array(8); }
    ap(x, k, i) { const s = this.s, y = s[i] + k * (x - s[i + 1]); s[i] = x; s[i + 1] = y; return y; }
    up(x, o) { const a = this.a; o[0] = this.ap(this.ap(x, a[0], 0), a[1], 2); o[1] = this.ap(this.ap(x, a[2], 4), a[3], 6); }
    dn(x0, x1) { const a = this.a; return 0.5 * (this.ap(this.ap(x1, a[0], 0), a[1], 2) + this.ap(this.ap(x0, a[2], 4), a[3], 6)); }
  }
  class OS4 {   // aplica f a 4 veces la frecuencia: la distorsión no ensucia los agudos
    constructor() { this.u1 = new HB(); this.u2 = new HB(); this.d1 = new HB(); this.d2 = new HB(); this.o = [0, 0]; this.q = [0, 0]; }
    p(x, f) { const o = this.o, q = this.q; this.u1.up(x, o); const o1 = o[1]; this.u2.up(o[0], q); const a = this.d2.dn(f(q[0]), f(q[1])); this.u2.up(o1, q); const b = this.d2.dn(f(q[0]), f(q[1])); return this.d1.dn(a, b); }
  }
  const soft = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x);
  class Muff {   // dos etapas de recorte con filtro entre ellas y tono con hueco en medios
    constructor(sr) { this.sr = sr; this.h = new BQ().set('hp', 45, sr); this.l1 = new BQ().set('lp', 5200, sr, 0.6); this.h2 = new BQ().set('hp', 60, sr); this.o1 = new OS4(); this.o2 = new OS4(); this.tl = new BQ().set('lp', 420, sr, 0.5); this.th = new BQ().set('hp', 1700, sr, 0.5); this.set(0.6, 0.5); }
    set(s, t) { this.g1 = 4 + 70 * s * s; this.g2 = 2 + 14 * s; this.t = t; this.f1 = v => soft(v * this.g1); this.f2 = v => soft(v * this.g2); }
    p(x) { let y = this.o1.p(this.h.p(x), this.f1); y = this.o2.p(this.h2.p(this.l1.p(y)), this.f2); return 0.62 * ((1 - this.t) * 1.5 * this.tl.p(y) + this.t * 1.3 * this.th.p(y) + 0.12 * y); }
  }
  class Chor {   // chorus BBD, una voz por lado en contrafase
    constructor(sr) { this.sr = sr; this.D = new Dly(sr * 0.03); this.ph = 0; this.lp = new BQ().set('lp', 6500, sr); this.hp = new BQ().set('hp', 140, sr); }
    p(x, r, d, m, o) { this.ph += r / this.sr; if (this.ph >= 1) this.ph -= 1; this.D.push(this.lp.p(this.hp.p(x))); const s = Math.sin(TAU * this.ph) * d * 0.0024, b = 0.0062; const dry = 1 - 0.35 * m; o[0] = x * dry + m * 0.75 * this.D.at((b + s) * this.sr); o[1] = x * dry + m * 0.75 * this.D.at((b - s) * this.sr); }
  }
  class Cab {   // altavoces: curva aproximada con filtros
    constructor(sr) { this.sr = sr; this.f = [new BQ(), new BQ(), new BQ(), new BQ(), new BQ()]; this.k = -1; }
    set(k, mic) { const key = k + mic * 10; if (key === this.k) return; this.k = key; const s = this.sr, f = this.f, prox = (mic - 0.4) * 8;
      const C = [['hp', 45, 0.8, 90, 2.5, 700, -3, 2600, 3, 5200], ['hp', 80, 0.8, 120, 3, 450, -4, 2800, 5, 5000], ['hp', 95, 0.8, 180, 2, 600, -2, 3400, 4, 5600], ['hp', 260, 0.9, 700, 3, 1500, 3, 3000, 6, 5200], ['hp', 380, 1, 900, 4, 1800, 5, 2400, 2, 3300], ['hp', 220, 0.8, 600, 2, 1200, 4, 2500, 3, 4200], ['hp', 70, 0.7, 150, 1, 500, -1, 2200, 1, 4300], ['hp', 38, 0.75, 90, 1, 650, -1.5, 2800, 2, 9000], ['hp', 82, 0.75, 140, 1.5, 500, -2, 2700, 4.5, 4800]][k] || null;
      f[0].set('hp', C[1], s, C[2]); f[1].set('ls', C[3], s, 0.7, C[4] + prox); f[2].set('pk', C[5], s, 0.9, C[6]); f[3].set('pk', C[7], s, 0.9, C[8] - (1 - mic) * 1.5); f[4].set('lp', C[9], s, 0.75); }
    p(x) { const f = this.f; return f[4].p(f[3].p(f[2].p(f[1].p(f[0].p(x))))); }
  }
  class Xo {   // cruce para dejar los graves limpios (Linkwitz-Riley 4.º)
    constructor(sr) { this.sr = sr; this.l = [new BQ(), new BQ()]; this.h = [new BQ(), new BQ()]; this.f = 0; this.lo = 0; this.hi = 0; }
    set(f) { if (f === this.f) return; this.f = f; if (f > 0) for (const b of this.l) b.set('lp', f, this.sr); if (f > 0) for (const b of this.h) b.set('hp', f, this.sr); }
    p(x) { if (!(this.f > 0)) { this.lo = 0; this.hi = x; return; } this.lo = this.l[1].p(this.l[0].p(x)); this.hi = this.h[1].p(this.h[0].p(x)); }
  }
  class Env { constructor(sr, a, r) { this.sr = sr; this.e = 0; this.set(a, r); } set(a, r) { this.a = Math.exp(-1000 / (this.sr * a)); this.r = Math.exp(-1000 / (this.sr * r)); } p(x) { x = Math.abs(x); const k = x > this.e ? this.a : this.r; return this.e = x + (this.e - x) * k; } }
  const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  class Leap {   // octavador con desafinado, filtro y congelado
    constructor(sr) { this.sr = sr; this.u = new Shift(sr); this.u2 = new Shift(sr); this.s = new Shift(sr); this.d = new Shift(sr); this.lp = new BQ(); this.hp = new BQ(); this.tl = new BQ(); this.th = new BQ(); this.k = ''; this.lfo = 0; this.fb = null; this.fz = 0; }
    set(q, drop) { const k = [q.up, q.dry, q.sub, q.det, q.tone, q.tm, drop, q.fz].join(); if (k === this.k) return; this.k = k; this.q = q; const c = q.det === 2 ? 0.16 : q.det === 1 ? 0.07 : 0; this.c = c; this.u.ratio(12 - drop + c); this.u2.ratio(12 - drop - c); this.s.ratio(-12 - drop); this.d.ratio(-drop); const t = clamp(q.tone, 0, 1);
      this.lp.set('lp', 900 * Math.pow(15.5, t), this.sr, 0.6); this.hp.set('hp', 30 * Math.pow(12, t), this.sr, 0.7); const g = (t - 0.5) * 18; this.tl.set('ls', 500, this.sr, 0.6, -g); this.th.set('hs', 1200, this.sr, 0.6, g); }
    p(x) {
      const q = this.q; let u = 0, s = 0, d = 0; if (q.up > 0) { u = this.u.p(x); if (this.c) u = 0.62 * (u + this.u2.p(x)); u *= q.up; } if (q.sub > 0) s = this.s.p(x) * q.sub; if (q.dry > 0) d = (this.d.r === 1 ? x : this.d.p(x)) * q.dry;
      let y; if (q.tm === 0) y = this.lp.p(u) + s + d; else if (q.tm === 2) y = u + this.hp.p(s) + d; else y = this.th.p(this.tl.p(u + s + d));
      if (q.fz !== undefined) { if (!this.fb) { this.fb = new Float32Array(Math.round(this.sr * 0.5)); this.fi = 0; this.fg = 0; } const n = this.fb.length, H = n >> 1; if (!(q.fz > 0)) { this.fb[this.fi] = y; this.fi = (this.fi + 1) % n; this.fp = 0; if (this.fg > 0.001) this.fg *= 0.9995; } else { this.fg += (1 - this.fg) * 0.0008; const a = this.fp % H, w = 0.5 - 0.5 * Math.cos(TAU * a / H * 0.5 * 2), z = this.fb[(this.fi + a) % n] * w + this.fb[(this.fi + a + H) % n] * (1 - w); this.fp++; y += z * this.fg; } }
      return y;
    }
  }

  /* ---------------- efectos: p(L, R, n, q, ctx) escribe en L y R ---------------- */
  const GA = 1.15, GB = 0.9;   // GR Bass Cube y Roland Cube 60: a transistores, más limpios; igualados en volumen con los amplis genéricos
  const wetDry = m => [Math.cos(m * Math.PI / 2), Math.sin(m * Math.PI / 2)];
  const FX = {
    dual: class { constructor(sr) { this.d = new Shift(sr); this.m1 = new Muff(sr); this.ch = new Chor(sr); this.c1 = new Cab(sr); this.c1b = new Cab(sr); this.leap = new Leap(sr); this.m2 = new Muff(sr); this.c2 = new Cab(sr); this.hp = new BQ().set('hp', 150, sr); this.o = [0, 0]; this.a1 = new OS4(); this.a2 = new OS4(); this.lowk = new Xo(sr); this.lowk.set(110); }
      p(L, R, n, q) { this.d.ratio(-q.drop); this.m1.set(q.af, q.at); this.m2.set(q.bf, q.bt); this.leap.set({ up: q.up, dry: q.dry, sub: q.sub, det: q.det, tone: q.tone, tm: q.tm }, q.drop); const br = q.amp > 1; this.c1.set(br ? 7 : 0, 0.5); this.c1b.set(br ? 7 : 0, 0.5); this.c2.set(br ? 8 : 1, 0.4);
        const va = q.av <= -30 ? 0 : lin(q.av), vb = q.bv <= -30 ? 0 : lin(q.bv), pl = Math.cos((q.bp + 1) * Math.PI / 4) * 1.414, pr = Math.sin((q.bp + 1) * Math.PI / 4) * 1.414, o = this.o, amp = q.amp > 0, fa = br ? v => soft(v * 1.1) * GA : v => soft(v * 1.6) / 1.35, fb = br ? v => soft(v * 1.5) * GB : v => soft(v * 2.4) / 1.8;
        for (let i = 0; i < n; i++) { const x = 0.5 * (L[i] + R[i]); let al = 0, ar = 0, b = 0; if (va) { let a = q.drop ? this.d.p(x) : x; if (q.am > 0) { this.lowk.p(a); a = a * (1 - q.am) + q.am * (this.lowk.lo * 0.9 + 0.42 * this.m1.p(a)); } if (q.ac > 0) this.ch.p(a, q.ar, q.ad, q.ac, o); else o[0] = o[1] = a; al = o[0]; ar = o[1]; if (amp) { al = this.c1.p(this.a1.p(al, fa)); ar = q.ac > 0 ? this.c1b.p(ar) : al; } }
          if (vb) { b = this.leap.p(x); if (q.bm > 0) b = b * (1 - q.bm) + q.bm * 0.42 * this.m2.p(b * 1.5); b = this.hp.p(b); if (amp) b = this.c2.p(this.a2.p(b, fb)) * 1.3; } L[i] = al * va + b * vb * pl; R[i] = ar * va + b * vb * pr; } } },
    oct: class { constructor(sr) { this.l = new Leap(sr); } p(L, R, n, q) { this.l.set(q, 0); for (let i = 0; i < n; i++) { const x = 0.5 * (L[i] + R[i]), s = 0.5 * (L[i] - R[i]) * q.dry, y = this.l.p(x); L[i] = y + s; R[i] = y - s; } } },
    muff: class { constructor(sr) { this.a = new Muff(sr); this.b = new Muff(sr); this.x = new Xo(sr); this.y = new Xo(sr); } p(L, R, n, q, c) { this.a.set(q.sus, q.tone); this.b.set(q.sus, q.tone); this.x.set(q.low); this.y.set(q.low); const g = lin(q.vol) * q.mix, d = 1 - q.mix; for (let i = 0; i < n; i++) { this.x.p(L[i]); const l = L[i] * d + (this.x.lo * 0.7 * q.mix) + this.a.p(this.x.hi) * g; if (c.mono) { L[i] = R[i] = l; continue; } this.y.p(R[i]); R[i] = R[i] * d + this.y.lo * 0.7 * q.mix + this.b.p(this.y.hi) * g; L[i] = l; } } },
    amp: class { constructor(sr) { this.a = new Cab(sr); this.b = new Cab(sr); this.oa = new OS4(); this.ob = new OS4(); this.D = new Dly(sr * 0.09); this.sr = sr; this.lp = new BQ().set('lp', 3200, sr); } p(L, R, n, q) { this.a.set(q.k, q.mic); this.b.set(q.k, q.mic); const g = 1 + 14 * q.g * q.g, f = v => soft(v * g) / Math.pow(g, 0.72), v = lin(q.vol) * q.mix, d = 1 - q.mix, room = q.k === 6 ? (1 - q.mic) * 0.8 : 0, S = this.sr;
        for (let i = 0; i < n; i++) { let a = this.a.p(this.oa.p(L[i], f)), b = this.b.p(this.ob.p(R[i], f)); if (room) { const z = this.D; z.push(this.lp.p(0.5 * (a + b))); const r1 = z.at(0.0113 * S) - 0.8 * z.at(0.0191 * S) + 0.7 * z.at(0.0317 * S) - 0.5 * z.at(0.0533 * S), r2 = z.at(0.0137 * S) - 0.8 * z.at(0.0233 * S) + 0.6 * z.at(0.0411 * S) - 0.5 * z.at(0.0677 * S); a = a * (1 - room * 0.6) + r1 * room; b = b * (1 - room * 0.6) + r2 * room; } L[i] = L[i] * d + a * v; R[i] = R[i] * d + b * v; } } },
    dbl: class { constructor(sr) { this.sr = sr; this.a = new Dly(sr * 0.52); this.b = new Dly(sr * 0.52); this.sa = new Shift(sr); this.sb = new Shift(sr); this.x = new Xo(sr); } p(L, R, n, q) { this.x.set(q.low); this.sa.ratio(q.c / 100); this.sb.ratio(-q.c / 100); const tl = Math.max(0, q.tl * this.sr / 1000 - (q.c ? 900 : 0)), tr = Math.max(0, q.tr * this.sr / 1000 - (q.c ? 900 : 0)), m = q.mix, d = 1 - m * 0.4;
        for (let i = 0; i < n; i++) { this.x.p(0.5 * (L[i] + R[i])); const x = this.x.hi, ya = this.a.at(tl), yb = this.b.at(tr); this.a.push(x + ya * q.fb); this.b.push(x + yb * q.fb); const za = q.c ? this.sa.p(ya) : ya, zb = q.c ? this.sb.p(yb) : yb; L[i] = L[i] * d + za * m; R[i] = R[i] * d + zb * m; } } },
    flan: class { constructor(sr) { this.sr = sr; this.a = new Dly(sr * 0.02); this.b = new Dly(sr * 0.02); this.ph = 0; this.e = new Env(sr, 6, 180); this.pk = 0.05; this.x = new Xo(sr); this.y = new Xo(sr); this.s = 0.5; this.fa = this.fb = 0; } p(L, R, n, q) { this.x.set(q.low); this.y.set(q.low); const S = this.sr, m = q.mix;
        for (let i = 0; i < n; i++) { this.x.p(L[i]); this.y.p(R[i]); let pa, pb; if (q.m === 0) { this.ph += q.r / S; if (this.ph >= 1) this.ph -= 1; pa = 0.5 + 0.5 * Math.sin(TAU * this.ph); pb = 0.5 + 0.5 * Math.sin(TAU * (this.ph + 0.12)); } else { let t; if (q.m === 1) { const e = this.e.p(0.5 * (L[i] + R[i])); this.pk = Math.max(this.pk * 0.99999, e, 0.02); t = 1 - e / this.pk; } else t = 1 - q.pos; this.s += (t - this.s) * 0.002; pa = pb = this.s; } const T = p => (0.0003 + 0.0075 * (0.5 + (p - 0.5) * q.dep) ** 2) * S;
          const ya = this.a.at(T(pa)), yb = this.b.at(T(pb)); this.a.push(this.x.hi + soft(ya * q.fb)); this.b.push(this.y.hi + soft(yb * q.fb)); L[i] = this.x.lo + this.x.hi * (1 - m * 0.5) + ya * m * 0.9; R[i] = this.y.lo + this.y.hi * (1 - m * 0.5) + yb * m * 0.9; } } },
    gate: class { constructor(sr) { this.sr = sr; this.g = 1; } p(L, R, n, q, c) { const up = Math.exp(-1000 / (this.sr * q.a)), dn = Math.exp(-1000 / (this.sr * q.r * 0.4)), tri = q.pat === 6, pat = PATS[q.pat | 0], step = tri ? 3 : 4, db = c.bps / this.sr; let b = c.beat;
        for (let i = 0; i < n; i++) { const s = b * step, k = Math.floor(s + 1e-6), f = s - k, on = (pat >> (((k % 16) + 16) % 16)) & 1 && f < q.len, t = on ? 1 : 1 - q.dep, e = t > this.g ? up : dn; this.g = t + (this.g - t) * e; L[i] *= this.g; R[i] *= this.g; b += db; } } },
    trem: class { constructor(sr) { this.sr = sr; this.ph = 0; } p(L, R, n, q, c) { const syn = q.s > 0, inc = (syn ? c.bps * TREM[q.s | 0] : q.r) / this.sr; if (syn) this.ph = c.beat * TREM[q.s | 0]; const k = 1 + q.sq * 12, nm = Math.tanh(k);
        for (let i = 0; i < n; i++) { const f = o => 0.5 + 0.5 * Math.tanh(k * Math.cos(TAU * (this.ph + o))) / nm; L[i] *= 1 - q.dep * (1 - f(0)); R[i] *= 1 - q.dep * (1 - f(q.w * 0.5)); this.ph += inc; } if (!syn) this.ph -= Math.floor(this.ph); } },
    spi: class { constructor(sr) { this.sr = sr; this.a = new Dly(sr); this.b = new Dly(sr); this.sa = new Shift(sr); this.sb = new Shift(sr); this.l = new BQ(); this.r = new BQ(); this.k = 0; this.rn = rng(7); this.cnt = 0; this.ex = 0; this.hp = new BQ().set('hp', 120, sr); this.hq = new BQ().set('hp', 120, sr); } p(L, R, n, q) { if (this.k !== q.lp) { this.k = q.lp; this.l.set('lp', q.lp, this.sr); this.r.set('lp', q.lp, this.sr); } const T = Math.max(1, q.t * this.sr / 1000 - 900), m = wetDry(q.mix * 0.8);
        for (let i = 0; i < n; i++) { if (q.rnd > 0) { if (--this.cnt <= 0) { this.cnt = Math.round(q.t * this.sr / 1000); this.ex = Math.round((this.rn() * 2 - 1) * q.rnd); } } else this.ex = 0; if (!(i & 31)) { this.sa.ratio(q.st + this.ex + q.c / 100); this.sb.ratio(q.st + this.ex - q.c / 100); } const ya = this.l.p(this.hp.p(this.sa.p(this.a.at(T)))), yb = this.r.p(this.hq.p(this.sb.p(this.b.at(T * 1.03)))); this.a.push(soft(L[i] + yb * q.fb)); this.b.push(soft(R[i] + ya * q.fb)); L[i] = L[i] * m[0] + ya * m[1]; R[i] = R[i] * m[0] + yb * m[1]; } } },
    taps: class { constructor(sr) { this.sr = sr; this.D = new Dly(sr * 2.6); } p(L, R, n, q) { const N = q.n | 0, T = [], gl = [], gr = []; let t = q.t, g = 1, e = 0; for (let k = 0; k < N; k++) { T.push(Math.min(2.5, t / 1000) * this.sr); const pan = N === 1 ? 0 : (k & 1 ? 1 : -1) * q.w; gl.push(g * Math.cos((pan + 1) * Math.PI / 4)); gr.push(g * Math.sin((pan + 1) * Math.PI / 4)); e += g * g; t = t * q.g + 1; g *= 1 - q.dec * 0.5; } const m = q.mix * 1.4 / Math.sqrt(e), d = 1 - q.mix * 0.4;
        for (let i = 0; i < n; i++) { this.D.push(0.5 * (L[i] + R[i])); let a = 0, b = 0; for (let k = 0; k < N; k++) { const y = this.D.at(T[k]); a += y * gl[k]; b += y * gr[k]; } L[i] = L[i] * d + a * m; R[i] = R[i] * d + b * m; } } },
    nolin: class { constructor(sr) { this.sr = sr; this.D = new Dly(sr * 1.1); this.k = ''; this.lp = new BQ(); this.lq = new BQ(); this.hp = new BQ(); this.pa = new Float32Array(4); this.ap = [new Dly(700), new Dly(1100), new Dly(500), new Dly(900)]; }
      set(q) { const k = [q.m, q.t, q.pre, q.lp, q.hp].join(); if (k === this.k) return; this.k = k; this.lp.set('lp', q.lp, this.sr, 0.6); this.lq.set('lp', q.lp, this.sr, 0.6); this.hp.set('hp', q.hp, this.sr); const N = this.N = clamp(Math.round(q.t * 0.42), 40, 150), r = rng(11), T = q.t * this.sr / 1000, P = q.pre * this.sr / 1000; this.t = [new Int32Array(N), new Int32Array(N)]; this.g = [new Float32Array(N), new Float32Array(N)];
        for (let c = 0; c < 2; c++) { let e = 0; for (let i = 0; i < N; i++) { const u = (i + r()) / N; this.t[c][i] = Math.round(P + u * T); const a = q.m === 1 ? Math.pow(u, 1.7) : 1 - 0.35 * u, g = a * (r() < 0.5 ? -1 : 1); this.g[c][i] = g; e += g * g; } e = 1.1 / Math.sqrt(e); for (let i = 0; i < N; i++) this.g[c][i] *= e; } }
      ax(i, x, d, g) { const z = this.ap[i], y = z.at(d); const v = x + y * g; z.push(v); return y - v * g; }
      p(L, R, n, q) { this.set(q); const b = this.D.b, m = this.D.m, [ta, tb] = this.t, [ga, gb] = this.g, N = this.N, w = q.mix, d = 1 - w * 0.35; for (let i = 0; i < n; i++) { this.D.push(this.hp.p(0.5 * (L[i] + R[i]))); const W = this.D.w - 1; let x = 0, y = 0; for (let k = 0; k < N; k++) { x += b[(W - ta[k]) & m] * ga[k]; y += b[(W - tb[k]) & m] * gb[k]; } x = this.ax(1, this.ax(0, x, 431, 0.55), 887, 0.5); y = this.ax(3, this.ax(2, y, 389, 0.55), 811, 0.5); L[i] = L[i] * d + this.lp.p(x) * w; R[i] = R[i] * d + this.lq.p(y) * w; } } },
    inf: class { constructor(sr) { this.sr = sr; this.T = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0709, 0.0797]; this.d = this.T.map(t => new Dly(sr * t * 1.7)); this.z = new Float32Array(8); this.ig = 1; this.ph = 0; }
      p(L, R, n, q) { const S = this.sr, hold = q.hold > 0, a = hold ? 1 : 1 - Math.exp(-TAU * q.lp / S), g = this.T.map(t => hold || q.dec >= 19.95 ? 0.99995 : Math.pow(10, -3 * t * q.sz / q.dec)), y = new Float32Array(8), w = q.mix, d = 1 - w * 0.3; const len = this.T.map(t => t * q.sz * S);
        for (let i = 0; i < n; i++) { this.ig += ((hold ? 0 : 1) - this.ig) * 0.0005; this.ph += 0.35 / S; const mo = Math.sin(TAU * this.ph) * 6; let s = 0; for (let k = 0; k < 8; k++) { const v = this.d[k].at(len[k] - 1 + (k < 2 && !hold ? mo + 6 : 0)); this.z[k] += (v - this.z[k]) * a; y[k] = this.z[k] * g[k]; s += y[k]; } s *= 0.25; const xl = L[i] * this.ig * 0.35, xr = R[i] * this.ig * 0.35; for (let k = 0; k < 8; k++) { const v = y[k] - s + (k & 1 ? xr : xl); this.d[k].push(v > 2 ? 2 : v < -2 ? -2 : v); } L[i] = L[i] * d + (y[0] - y[2] + y[4] - y[6]) * w; R[i] = R[i] * d + (y[1] - y[3] + y[5] - y[7]) * w; } this.ph -= Math.floor(this.ph); } },
    lofi: class { constructor(sr) { this.sr = sr; this.c = 0; this.a = this.b = 0; this.r = rng(3); this.sa = new Shift(sr); this.sb = new Shift(sr); } p(L, R, n, q) { const k = Math.pow(2, q.b - 1), m = q.mix; this.sa.ratio(-q.dn); this.sb.ratio(-q.dn); for (let i = 0; i < n; i++) { const x = q.dn ? this.sa.p(L[i]) : L[i], y = q.dn ? this.sb.p(R[i]) : R[i]; this.c += (q.dn ? q.sr * Math.pow(2, -q.dn / 12) : q.sr) / this.sr * (1 + (this.r() - 0.5) * q.j); if (this.c >= 1) { this.c -= Math.floor(this.c); this.a = Math.round(clamp(x, -1, 1) * k) / k; this.b = Math.round(clamp(y, -1, 1) * k) / k; } L[i] += (this.a - L[i]) * m; R[i] += (this.b - R[i]) * m; } } },
    ring: class { constructor(sr) { this.sr = sr; this.ph = 0; this.r = rng(5); this.h = 0; this.a = new Float32Array(4); this.s = 0; } p(L, R, n, q) { const m = q.mix; for (let i = 0; i < n; i++) { this.ph += q.f / this.sr; if (this.ph >= 1) { this.ph -= Math.floor(this.ph); this.h = this.r() * 2 - 1; } const p = this.ph, t = q.w === 0 ? Math.sin(TAU * p) : q.w === 1 ? (p < 0.5 ? 1 : -1) : q.w === 2 ? 1 - 2 * p : this.h; this.s += (t - this.s) * (q.m === 2 ? 0.6 : 0.03); const o = this.s; let a, b; if (q.m === 0) { const g = 1 - q.dep * (0.5 - 0.5 * o); a = L[i] * g; b = R[i] * g; } else if (q.m === 2) { a = L[i] * (1 - q.dep + q.dep * o); b = R[i] * (1 - q.dep + q.dep * o); } else { const f = 250 * Math.pow(16, 0.5 + 0.5 * o * q.dep), k = 2 * Math.sin(Math.PI * Math.min(f, this.sr / 7) / this.sr), z = this.a; z[0] += k * z[1]; z[1] += k * (L[i] - z[0] - 0.35 * z[1]); z[2] += k * z[3]; z[3] += k * (R[i] - z[2] - 0.35 * z[3]); a = z[0]; b = z[2]; } L[i] += (a - L[i]) * m; R[i] += (b - R[i]) * m; } } },
    tape: class { constructor(sr) { this.sr = sr; this.a = new Dly(sr * 0.05); this.b = new Dly(sr * 0.05); this.p1 = this.p2 = 0; this.r = rng(9); this.k = ''; this.f = [new BQ(), new BQ(), new BQ(), new BQ(), new BQ(), new BQ()]; this.oa = new OS4(); this.ob = new OS4(); this.w = 0; } p(L, R, n, q) { const k = q.n + '|'; if (k !== this.k) { this.k = k; const f = 15000 * Math.pow(0.78, q.n - 1); this.f[0].set('lp', f, this.sr, 0.6); this.f[1].set('lp', f, this.sr, 0.6); this.f[2].set('pk', 90, this.sr, 0.8, 1.2 * q.n * 0.6); this.f[3].set('pk', 90, this.sr, 0.8, 1.2 * q.n * 0.6); this.f[4].set('hp', 28 + 6 * q.n, this.sr); this.f[5].set('hp', 28 + 6 * q.n, this.sr); } const g = 1 + q.sat * 1.4 * q.n, fn = v => soft(v * g) / Math.pow(g, 0.8), dep = q.wow * Math.sqrt(q.n) * 0.0011 * this.sr, hs = q.his * q.n * 0.0016, m = q.mix, F = this.f;
        for (let i = 0; i < n; i++) { this.p1 += 0.7 / this.sr; this.p2 += 7.3 / this.sr; if (this.p1 > 1) this.p1 -= 1; if (this.p2 > 1) this.p2 -= 1; this.w += ((this.r() - 0.5) - this.w) * 0.0004; const d = 2 + dep * (1.35 + Math.sin(TAU * this.p1) + 0.12 * Math.sin(TAU * this.p2) + this.w * 8); this.a.push(L[i]); this.b.push(R[i]); const h = hs * (this.r() - 0.5) * 2, x = F[0].p(F[2].p(F[4].p(this.oa.p(this.a.at(Math.max(0, d)), fn)))) + h, y = F[1].p(F[3].p(F[5].p(this.ob.p(this.b.at(Math.max(0, d)), fn)))) + hs * (this.r() - 0.5) * 2; L[i] += (x - L[i]) * m; R[i] += (y - R[i]) * m; } } },
    comp3: class { constructor(sr) { this.sr = sr; this.g = [0, 0, 0]; } p(L, R, n, q) { const a = Math.exp(-1000 / (this.sr * q.a)), r = Math.exp(-1000 / (this.sr * q.r)), N = q.n | 0, sl = 1 - 1 / q.ra, mk = lin(q.mk), m = q.mix; for (let i = 0; i < n; i++) { let x = L[i], y = R[i]; for (let k = 0; k < N; k++) { const p = Math.max(Math.abs(x), Math.abs(y)), o = p > 1e-6 ? 8.685889638 * Math.log(p) - q.th : -100, t = o > 0 ? o * sl : 0, c = t > this.g[k] ? a : r; this.g[k] = t + (this.g[k] - t) * c; const v = Math.exp(-this.g[k] * 0.11512925); x *= v; y *= v; } x *= mk; y *= mk; L[i] += (x - L[i]) * m; R[i] += (y - R[i]) * m; } } },
    desk: class { constructor(sr) { this.sr = sr; this.f = new BQ(); this.D = new Dly(sr * 0.05); this.k = ''; this.z = 0; } p(L, R, n, q) { const k = q.f + '|' + q.q; if (k !== this.k) { this.k = k; this.f.set('bp', q.f, this.sr, q.q); } const T = Math.max(1, this.sr / q.f * 2), m = q.mix; for (let i = 0; i < n; i++) { const x = 0.5 * (L[i] + R[i]), y = this.f.p(this.D.at(T)); this.z = soft((x * 0.6 + y * q.fb * 2) * 1.2) * 0.8; this.D.push(this.z); L[i] += (this.z * 0.7 - L[i] * 0.3) * m; R[i] += (this.z * 0.7 - R[i] * 0.3) * m; } } },
    dees: class { constructor(sr) { this.sr = sr; this.a = [new BQ(), new BQ()]; this.b = [new BQ(), new BQ()]; this.k = 0; this.e = new Env(sr, 0.5, 60); this.g = 1; } p(L, R, n, q) { if (this.k !== q.f) { this.k = q.f; this.a[0].set('hp', q.f, this.sr); this.b[0].set('hp', q.f, this.sr); } const th = lin(q.th); for (let i = 0; i < n; i++) { const x = this.a[0].p(L[i]), y = this.b[0].p(R[i]), e = this.e.p(Math.max(Math.abs(x), Math.abs(y))), g = e > th ? Math.pow(th / e, q.am) : 1; L[i] += x * (g - 1); R[i] += y * (g - 1); } } }
  };
  /* ---------------- FuzzHead en directo: el mismo sinte y los mismos efectos que la app, con un detector de nota que cabe en el tiempo real ---------------- */
  const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }, sawB = (p, dt) => 2 * p - 1 - blep(p, dt), pulB = (p, dt, w) => { let q = p - w; if (q < 0) q += 1; return (p < w ? 1 : -1) + blep(p, dt) - blep(q, dt); };
  class Pitch {   // YIN directo sobre la señal reducida (÷2 guitarra, ÷4 bajo)
    constructor(sr) { this.sr = sr; this.mode = -1; }
    set(m) { if (m === this.mode) return; this.mode = m; this.dec = (m ? 4 : 2) * (this.sr > 70000 ? 2 : 1); this.fs = this.sr / this.dec; this.tmin = Math.max(2, Math.floor(this.fs / (m ? 700 : 1400))); this.tmax = Math.ceil(this.fs / (m ? 28 : 70)); this.W = m ? 420 : 400; this.N = 1024; while (this.N < this.W + this.tmax + 4) this.N <<= 1; this.b = new Float32Array(this.N); this.w = 0; this.c = 0; this.hop = m ? 96 : 128; this.h = 0; this.cm = new Float64Array(this.tmax + 2); this.l1 = new BQ().set('lp', this.fs * 0.36, this.sr); this.l2 = new BQ().set('lp', this.fs * 0.36, this.sr); this.f = 0; this.hist = []; }
    push(x) { x = this.l2.p(this.l1.p(x)); if (++this.c < this.dec) return false; this.c = 0; this.b[this.w] = x; this.w = (this.w + 1) & (this.N - 1); if (++this.h < this.hop) return false; this.h = 0; this.find(); return true; }
    find() {
      const b = this.b, m = this.N - 1, W = this.W, e = this.w - 1, cm = this.cm; let en = 0; for (let i = 0; i < W; i++) { const v = b[(e - i) & m]; en += v * v; } if (Math.sqrt(en / W) < 0.0025) { this.f = 0; this.hist.length = 0; return; }
      let run = 0, best = -1; cm[0] = 1; for (let t = 1; t <= this.tmax + 1; t++) { let d = 0; for (let i = 0; i < W; i += 2) { const v = b[(e - i) & m] - b[(e - i - t) & m]; d += v * v; } run += d; cm[t] = run > 0 ? d * t / run : 1; }
      for (let t = this.tmin; t <= this.tmax; t++) if (cm[t] < 0.15) { while (t + 1 <= this.tmax && cm[t + 1] < cm[t]) t++; best = t; break; } if (best < 0) { let mn = 0.35; for (let t = this.tmin; t <= this.tmax; t++) if (cm[t] < mn && cm[t] <= cm[t - 1] && cm[t] <= cm[t + 1]) { mn = cm[t]; best = t; } } if (best < 0) { this.f = 0; return; }
      const a = cm[best - 1], c = cm[best + 1], q = a - 2 * cm[best] + c, tf = best + (Math.abs(q) > 1e-9 ? clamp(0.5 * (a - c) / q, -0.5, 0.5) : 0); this.hist.push(Math.log2(this.fs / tf)); if (this.hist.length > 3) this.hist.shift(); const s = this.hist.slice().sort((x, y) => x - y); this.f = s[(s.length - 1) >> 1];
    }
  }
  class FVoice {
    constructor(sr, ratio) { this.sr = sr; this.ratio = ratio; const r = rng(Math.round(ratio * 1000) + 3); this.p = [r(), r(), r(), r()]; this.i1 = this.i2 = 0; this.fc = -1; this.g = 0; }
    lp(v, fc, q) { fc = clamp(fc, 20, this.sr * 0.45); if (Math.abs(fc - this.fc) > fc * 0.002) { this.fc = fc; this.g = Math.tan(Math.PI * fc / this.sr); } const g = this.g, a1 = 1 / (1 + g * (g + 1 / q)), a2 = g * a1, v3 = v - this.i2, v1 = a1 * this.i1 + a2 * v3, v2 = this.i2 + a2 * this.i1 + g * a2 * v3; this.i1 = 2 * v1 - this.i1; this.i2 = 2 * v2 - this.i2; return v2; }
    t(e, freq, an) { const f = freq * this.ratio, dt = Math.min(0.45, f / this.sr), p = this.p, ad = (i, d) => { p[i] += d; if (p[i] >= 1) p[i] -= 1; }; let v;
      if (e === 0) { ad(0, dt); ad(1, dt * 0.5); v = 0.65 * Math.sin(TAU * p[0]) + 0.55 * Math.sin(TAU * p[1]) + 0.2 * sawB(p[0], dt); return Math.tanh(1.6 * this.lp(v, Math.min(f * 3 + 150, 1500), 0.7)) / 0.9217; }
      if (e === 2) { const d3 = dt * 1.003; ad(0, dt); ad(2, d3); v = 0.6 * sawB(p[0], dt) + 0.5 * pulB(p[2], d3, 0.3); return Math.tanh(2 * this.lp(v, clamp(f * 8 * (0.6 + 0.8 * an), 500, 10000), 2.2)) * 0.6; }
      if (e === 3) { const d1 = dt * 0.9954, d3 = dt * 1.0046, d4 = Math.min(0.45, dt * 2); ad(0, d1); ad(1, dt); ad(2, d3); ad(3, d4); v = sawB(p[0], d1) + sawB(p[1], dt) + sawB(p[2], d3) + 0.25 * sawB(p[3], d4); return this.lp(v, clamp(f * 5, 400, 6000), 0.6) * 0.4; }
      ad(0, dt); v = 0.55 * sawB(p[0], dt) + 0.45 * pulB(p[0], dt, 0.5); return this.lp(v, clamp(f * (e === 4 ? 6 : 4.5), 250, 5000), 0.8) * 0.9; }
  }
  const FENV = [[0.005, 0.12], [0.006, 0.15], [0.003, 0.10], [0.12, 0.45], [0.006, 0.18]], FGAIN = [0.74, 2.5, 1.23, 1.4, 2.5], FSH = [u => Math.tanh(u), u => clamp(1.2 * u, -1, 1), u => Math.tanh(u + 0.35 * u * u / (1 + u * u)), u => Math.sin(Math.PI / 2 * u)];
  FX.fzh = class {
    constructor(sr) { this.sr = sr; this.pt = new Pitch(sr); this.k = ''; this.env = 0; this.amp = 0; this.lf = 7; this.have = false; this.since = 1e9; this.oa = new OS4(); this.ob = new OS4(); this.ma = new Muff(sr); this.mb = new Muff(sr); this.la = this.lb = 0; this.dc = [0, 0, 0, 0]; this.ph = 0; this.h = [0, 0]; this.c = 1; this.gr = new FX.nolin(sr); this.dL = new Float32Array(128); this.dR = new Float32Array(128); this.q = {}; }
    dist(L, R, n, q) {
      if (q.dm === 4) { this.ma.set(q.d, 0.5); this.mb.set(q.d, 0.5); for (let i = 0; i < n; i++) { L[i] = this.ma.p(L[i]) * 0.6; R[i] = this.mb.p(R[i]) * 0.6; } return; }
      const w = q.dm === 3, dr = w ? 1 + q.d * 12 : lin(q.d * 40), sh = FSH[q.dm | 0], cp = w ? 0.7 : 0.3 / Math.max(1e-3, Math.abs(sh(0.3 * dr))), f = u => sh(u * dr) * cp, hz = q.dm === 0 ? 7000 : q.dm === 2 ? 5000 : 0, c = hz ? 1 - Math.exp(-TAU * hz / this.sr) : 1, r = 1 - TAU * 20 / this.sr, z = this.dc;
      for (let i = 0; i < n; i++) { this.la += (this.oa.p(L[i], f) - this.la) * c; this.lb += (this.ob.p(R[i], f) - this.lb) * c; const a = this.la - z[0] + r * z[1], b = this.lb - z[2] + r * z[3]; z[0] = this.la; z[1] = a; z[2] = this.lb; z[3] = b; L[i] = a; R[i] = b; }
    }
    p(L, R, n, q) {
      const S = this.sr, e = q.e | 0, on = e < 5, k = [e, q.i1, q.i2, q.mo].join(); if (this.dL.length < n) { this.dL = new Float32Array(n); this.dR = new Float32Array(n); } this.dL.set(L.subarray ? L.subarray(0, n) : L); this.dR.set(R.subarray ? R.subarray(0, n) : R);
      if (on) {
        this.pt.set(q.r | 0); if (k !== this.k) { this.k = k; const rs = e === 4 ? [1, Math.pow(2, q.i1 / 12), Math.pow(2, q.i2 / 12)] : [1], ce = Math.pow(2, q.mo * 30 / 1200); this.v = rs.map(r => new FVoice(S, r)); this.fl = q.mo > 0 ? rs.map(r => new FVoice(S, r / ce)) : null; this.sh = q.mo > 0 ? rs.map(r => new FVoice(S, r * ce)) : null; }
        const [at, rl] = FENV[e], eA = 1 - Math.exp(-1 / (0.002 * S)), eR = 1 - Math.exp(-1 / (0.08 * S)), sA = 1 - Math.exp(-1 / (at * S)), sR = 1 - Math.exp(-1 / (rl * S)), gl = 1 - Math.exp(-1 / (0.004 * S)), hold = 0.08 * S, nm = FGAIN[e] / Math.sqrt(this.v.length), md = this.fl ? 0.55 : 0, mn = this.fl ? 1 / 1.33 : 1, m = q.sm;
        let fr = Math.pow(2, this.lf); for (let i = 0; i < n; i++) { const x = 0.5 * (L[i] + R[i]); this.pt.push(x); const tp = this.pt.f; if (tp > 0) { if (!this.have || this.since > hold) this.lf = tp; this.have = true; this.since = 0; this.lf += (tp - this.lf) * gl; } else this.since++; if (!(i & 7)) fr = Math.pow(2, this.lf);
          const a = Math.abs(x); this.env += (a - this.env) * (a > this.env ? eA : eR); const op = this.have && this.since <= hold, tg = op ? this.env * 1.5 : 0; this.amp += (tg - this.amp) * (tg > this.amp ? sA : sR); let l = 0, r = 0;
          if (this.amp > 1e-6 || op) { const an = Math.min(1, this.amp * 3); let y = 0; for (const v of this.v) y += v.t(e, fr, an); y *= nm * this.amp; l = r = y; if (this.fl) { let f1 = 0, f2 = 0; for (const v of this.fl) f1 += v.t(e, fr, an); for (const v of this.sh) f2 += v.t(e, fr, an); f1 *= nm * this.amp * md; f2 *= nm * this.amp * md; l = (y + 0.9 * f1 + 0.1 * f2) * mn; r = (y + 0.1 * f1 + 0.9 * f2) * mn; } }
          L[i] = L[i] * (1 - m) + l * m; R[i] = R[i] * (1 - m) + r * m; }
      }
      if (q.d > 0 && !(q.dp > 0)) this.dist(L, R, n, q);
      if (q.b < 24 || q.cr < 44100) { const st = q.cr / S, b = Math.pow(2, q.b - 1); for (let i = 0; i < n; i++) { this.c += st; if (this.c >= 1) { this.c -= Math.floor(this.c); this.h[0] = q.b < 24 ? Math.round(L[i] * b) / b : L[i]; this.h[1] = q.b < 24 ? Math.round(R[i] * b) / b : R[i]; } L[i] = this.h[0]; R[i] = this.h[1]; } }
      if (q.rm > 0) for (let i = 0; i < n; i++) { this.ph += q.rf / S; if (this.ph >= 1) this.ph -= 1; const g = 1 - q.rm + q.rm * Math.sin(TAU * this.ph); L[i] *= g; R[i] *= g; }
      if (q.gm > 0) { const g = this.q; g.m = 0; g.t = q.gt; g.pre = 0; g.lp = 6500; g.hp = 200; g.mix = q.gm; this.gr.p(L, R, n, g); }
      if (q.d > 0 && q.dp > 0) this.dist(L, R, n, q);
      const g = lin(q.vol), w = q.mix; for (let i = 0; i < n; i++) { L[i] = (this.dL[i] * (1 - w) + L[i] * w) * g; R[i] = (this.dR[i] * (1 - w) + R[i] * w) * g; }
    }
  };
  class Chain {   // cadena de una pista
    constructor(sr) { this.sr = sr; this.list = []; this.c = { bps: 2, beat: 0, mono: false }; }
    set(list) { const old = this.list; this.list = (list || []).filter(e => e && D[e.t] && e.on !== 0).map((e, i) => { const q = Object.assign(def(e.t), e.p), o = old.find((z, j) => z.t === e.t && !z.used && (z.id === (e.id || i))) || old.find(z => z.t === e.t && !z.used); if (o) { o.used = true; return { t: e.t, id: e.id || i, q, f: o.f }; } return { t: e.t, id: e.id || i, q, f: new FX[e.t](this.sr) }; }); }
    // a prueba de fallos: un valor imposible (NaN, infinito) no deja muda la pista; un efecto que falla se rehace una vez y, si vuelve a fallar, se quita
    p(L, R, n) {
      for (let i = 0; i < n; i++) { if (!(L[i] < 8 && L[i] > -8)) L[i] = 0; if (!(R[i] < 8 && R[i] > -8)) R[i] = 0; }
      for (const e of this.list) {
        if (e.bad > 1) continue; if (!this.bl || this.bl.length < n) { this.bl = new Float32Array(n); this.br = new Float32Array(n); } this.bl.set(L.length === n ? L : L.subarray(0, n)); this.br.set(R.length === n ? R : R.subarray(0, n));
        let why = ''; try { e.f.p(L, R, n, e.q, this.c); const v = L[n - 1] + R[n - 1] + L[n >> 1] + R[n >> 1]; if (v - v !== 0) why = 'valor no válido'; } catch (x) { why = String(x && x.message || x); }
        if (why) { e.bad = (e.bad || 0) + 1; L.set(this.bl.subarray(0, n)); R.set(this.br.subarray(0, n)); if (e.bad < 2) try { e.f = new FX[e.t](this.sr); } catch (x) { e.bad = 2; } if (this.onbad) this.onbad(e.t, why, e.bad); }
      }
      for (let i = 0; i < n; i++) { if (!(L[i] < 8 && L[i] > -8)) L[i] = 0; if (!(R[i] < 8 && R[i] > -8)) R[i] = 0; }
    }
  }
  const RK = { DEFS: D, def, Chain, order: Object.keys(D) };
  if (typeof registerProcessor === 'function') {
    // chorus o flanger con realimentación para bloques de más de 128 muestras: con nodos normales, un retardo dentro de un bucle no puede bajar de un bloque y el flanger se rompe
    registerProcessor('dh-flan', class extends AudioWorkletProcessor {
      constructor(o) { super(); this.v = o.processorOptions; this.port.onmessage = e => { this.v = e.data; }; this.b = [new Float32Array(8192), new Float32Array(8192)]; this.h = [new Float32Array(128), new Float32Array(128)]; this.w = 0; }   // h: la realimentación llega un bloque de 128 más tarde, como en Chrome
      process(I, O) { const x = I[0], o = O[0], n = o[0].length, v = this.v, a = x && x[0], c = x && (x[1] || x[0]), S = sampleRate, B = this.b, dp = v.d * S, d0 = v.b * S, d1 = d0 * 1.13; let w = this.w, ph = (currentTime * v.r + 0.7956) % 1; const st = v.r / S;
        for (let i = 0; i < n; i++) { const m = a ? 0.5 * (a[i] + c[i]) : 0, l = Math.sin(6.283185307179586 * ph) * dp; ph += st; if (ph >= 1) ph -= 1;
          for (let k = 0; k < 2; k++) { const b = B[k]; const d = k ? d1 - l : d0 + l, h = this.h[k]; b[w] = m + v.f * h[w & 127]; const p = w - (d > 0 ? d : 0) + 8192, j = Math.floor(p), f = p - j, y = b[j & 8191] * (1 - f) + b[(j + 1) & 8191] * f; h[w & 127] = y; o[k][i] = y; } w = (w + 1) & 8191; }
        this.w = w; return true; }
    });
    registerProcessor('dh-rack', class extends AudioWorkletProcessor {
      constructor(o) { super(); this.k = new Chain(sampleRate); this.k.onbad = (t, why, n) => this.port.postMessage({ bad: t, why, n }); this.t0 = 0; this.bpm = 120; const s = d => { if (d.rack) this.k.set(d.rack); if (d.bpm) this.bpm = d.bpm; if (d.t0 != null) this.t0 = d.t0; }; if (o.processorOptions) s(o.processorOptions); this.port.onmessage = e => s(e.data); this.L = new Float32Array(128); this.R = new Float32Array(128); }
      process(I, O) { const x = I[0], o = O[0], N = o[0].length, L = this.L, R = this.R, c = this.k.c, x0 = x && x[0], x1 = x && (x[1] || x[0]); c.bps = this.bpm / 60;
        for (let p = 0; p < N; p += 128) {   // siempre de 128 en 128, aunque el navegador trabaje con bloques más grandes
          if (x0) { L.set(x0.subarray(p, p + 128)); R.set(x1.subarray(p, p + 128)); } else { L.fill(0); R.fill(0); } c.beat = (currentTime + p / sampleRate - this.t0) * c.bps; this.k.p(L, R, 128); o[0].set(L, p); if (o[1]) o[1].set(R, p);
        } return true; }
    });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = RK;
  if (G.DH) G.DH.RK = RK; else if (typeof window !== 'undefined') window.DH = Object.assign(window.DH || {}, { RK });
})(typeof globalThis !== 'undefined' ? globalThis : this);
