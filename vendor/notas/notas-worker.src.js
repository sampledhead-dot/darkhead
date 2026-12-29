/* Notas con Basic Pitch (Spotify, Apache 2.0) en el propio aparato. Recibe audio mono a 22 050 Hz y devuelve las notas. */
import * as tf from '@tensorflow/tfjs';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { BasicPitch, outputToNotesPoly, noteFramesToTime } from '@spotify/basic-pitch';
let bp = null;
// el relleno del modelo no dice de qué tipo es y el motor WASM se para: por defecto, float32
{ const k = tf.getKernel('Fill', 'wasm'), f = k && k.kernelFunc; if (f) { tf.unregisterKernel('Fill', 'wasm'); tf.registerKernel(Object.assign({}, k, { kernelFunc: a => f(Object.assign({}, a, { attrs: Object.assign({}, a.attrs, { dtype: a.attrs.dtype || 'float32' }) })) })); } }
self.onmessage = async e => {
  const m = e.data;
  try {
    if (!bp) {
      setWasmPaths(m.model.replace(/model\.json$/, ''));
      let ok = false; for (const b of m.backends || ['wasm', 'webgl', 'cpu']) { try { ok = await tf.setBackend(b); } catch (x) { ok = false; } if (ok) break; }
      await tf.ready(); bp = new BasicPitch(tf.loadGraphModel(m.model));
    }
    const F = [], O = [], C = [];
    await bp.evaluateModel(m.audio, (f, o, c) => { for (const x of f) F.push(x); for (const x of o) O.push(x); }, p => self.postMessage({ type: 'progress', id: m.id, p }));
    const ev = noteFramesToTime(outputToNotesPoly(F, O, m.onset ?? 0.5, m.frame ?? 0.3, m.min ?? 5, true, m.hi ?? null, m.lo ?? null, m.melodia ?? true));
    self.postMessage({ type: 'done', id: m.id, backend: tf.getBackend(), notes: ev.map(n => [n.startTimeSeconds, n.durationSeconds, n.pitchMidi, n.amplitude]) });
  } catch (err) { self.postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
};
