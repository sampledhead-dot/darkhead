// node tests/huella.js        compara lo que genera cada estilo con tests/huellas.json (idea de la guía de GEN-1, de Bruno)
// node tests/huella.js --ok   guarda las huellas nuevas: solo a propósito y diciéndolo en el commit
const fs = require('fs'), path = require('path'), crypto = require('crypto'); process.chdir(path.join(__dirname, '..')); globalThis.window = globalThis;
for (const f of ['dh-core.js', 'dh-gen.js']) (0, eval)(fs.readFileSync(f, 'utf8'));
const now = {}, F = 'tests/huellas.json'; for (const st of DH.STYLES) for (const seed of [1, 7, 42]) now[st.id + '/' + seed] = crypto.createHash('sha1').update(JSON.stringify(DH.gen.song({ style: st.id, seed, root: 9, scale: st.scale, bpm: st.bpm, dens: 0.5, tracks: ['drums', 'bass', 'synth', 'keys'] }), (k, v) => k === 'g' ? undefined : v)).digest('hex').slice(0, 12);
if (process.argv.includes('--ok') || !fs.existsSync(F)) { fs.writeFileSync(F, JSON.stringify(now, null, 1)); console.log('Guardadas', Object.keys(now).length); }
else { const old = JSON.parse(fs.readFileSync(F, 'utf8')), bad = Object.keys(old).filter(k => old[k] !== now[k]); console.log(bad.length ? 'Han cambiado: ' + bad.join(', ') : 'Todo igual'); process.exit(bad.length ? 1 : 0); }
