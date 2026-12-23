// node src-maquinas/build.js [carpeta de sp-live-head]  → maquinas.js
const fs = require('fs'), path = require('path'), here = __dirname, S = process.argv[2] || path.join(here, '../../sp-live-head'), rd = f => fs.readFileSync(f, 'utf8');
const out = [rd(path.join(here, 'cabeza.js'))].concat(['model', 'koala', 'mpc', 'melodee', 'sp404'].map(f => '/* ===== ' + f + '.js (SP Live Head / MPC-Head) ===== */\n' + rd(path.join(S, 'js', f + '.js'))), [rd(path.join(here, 'dh-maq.js'))]).join('\n');
fs.writeFileSync(path.join(here, '../maquinas.js'), out); console.log('maquinas.js', (out.length / 1024).toFixed(0), 'KB');
