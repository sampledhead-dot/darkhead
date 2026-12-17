# DarkHead — hoja de proyecto

App de Sampled Head para crear canciones de **post-punk, dark wave, cold wave, goth, EBM y punk** por **escenas y clips**
(como Ableton Live / Koala / MPC Sample / SP-404MK2), con pads, generadores de batería, bajo, sinte y teclas, grabación de
loops (bajo o guitarra con el Pocket Master) y paso a Ableton. Hoja de definición completa en el proyecto «Beatmaking» de
claude.ai: `claude/DarkHead_HOJA_DE_PROYECTO.md` (decisiones, investigación, recursos).

- Web: https://sampledhead-dot.github.io/darkhead/ · repositorio **sampledhead-dot/darkhead** (público) · tarjeta en el portal y
  apps de Windows, Mac y Android de la plataforma (entrada `darkhead` en `SH-apps/desktop/apps.json`). La dirección antigua
  `SH-apps/darkhead/` redirige aquí.
- Versión: la común de Sampled Head (`const VERSION` en `darkhead.js`; la cambia `scripts/version.py`).

## Arquitectura
- `index.html`: página, estilo (tema oscuro, pestañas grandes abajo: Escenas · Pads · Editar · Generar · Mezcla · Sonidos) y botones
  ocultos que usa el menú común.
- `dh-core.js` (`DH`): lector de zip sobre un Blob sin cargarlo entero (STORED, DEFLATE con `DecompressionStream`, ZIP64), CSV,
  MIDI (leer/escribir tipo 1, 480 PPQ), WAV 24 bits, zip STORED para exportar; **batería** (`DH.Drums`): sintética incluida
  (generada al arrancar) o **Bedroom Drummer incluida en la app** (`sonidos/bd/`, ver abajo; `DH.indexEmbedded`, se pide con `fetch`
  a la misma carpeta y, si falla —versión de un archivo—, a la web) o desde los zips FLAC del usuario (`DH.indexPack`: lee los `indice_*.csv` de cada zip;
  las muestras se descodifican a demanda con `decodeAudioData`, con capas de velocidad reducidas según la calidad: ligera 3 capas
  × 1 alternancia, normal 6 × 2, completa todas); kit por pieza como los 8 desplegables del plugin, micro Close + RVRB (sala),
  volumen/tono/pan por pieza, choke de hats y platos; **sinte polifónico** (`DH.Synth`, 15 presets de la investigación: Cuerdas Omni,
  Solina, Pad Disintegration, Juno, leads, secuencias MS-20/SH-101, Campana DX (FM), Órgano Frío, Piano Casete, Coro, Arpegio,
  Ruido); **efectos** (`DH.fx`): chorus/flanger, drive, delay ping-pong al tempo, reverb por convolución generada.
- `dh-gen.js`: escalas (menor, frigio, dórico, menor armónica, pentatónica), progresiones, **12 estilos** (Post-punk Manchester,
  The Cure oscuro, Gothic rock, Dub gótico, Cold wave, Darkwave ruso, Darkwave club, EBM, Siniestro 82/Movida, Deathrock, Punk,
  Dub punk) con su patrón de batería, de bajo (Hook, Gallup, Adams, Molchat, EBM, dub, cold wave, siniestro, deathrock, one drop,
  darkwave club) y el papel de sinte y teclas; canción por secciones (Intro, Verso, Estribillo, Verso 2, Puente, Estribillo 2,
  Final); **grooves del paquete**: los 496 MIDIs de Bedroom Drummer (solo 4/4 y por partes; se elige una canción y se usan sus
  partes, y su tempo).
- `darkhead.js`: estado, transporte (lookahead de 160 ms; los cambios de escena/clip entran al compás siguiente; modo canción
  con vueltas por escena), vistas, pads (teclado y MIDI), editor (canvas con pellizco y Ctrl+rueda), mezcla (volumen, pan, M/S,
  delay, reverb, drive, chorus, presets de efecto por pista; máster con compresor, casete y limitador), sonidos, grabación de
  loops (AudioWorklet, compensación de latencia), proyectos (IndexedDB `darkhead` sin versión fija: `projects`, `packs`),
  exportar (MIDI, WAV, pistas sueltas + MIDI en zip para Ableton) y menú común de sh-core.
- **Bajo**: el motor de BassHead (`basshead/basshead.js` + `basshead-bajos.js`): 4 sintes y 9 bajos eléctricos reales (OMB2),
  34 presets (los «Post punk» por defecto en los estilos). En modo Gate; nota a nota con `node.on/off`; al exportar, `BH.render`.
- **Sonidos incluidos** (`sonidos/`, 26.12.71): `bd/indice.json` + 2163 archivos Ogg Opus 128k (62 MB): las 84 combinaciones
  kit × pieza × micro (Close y RVRB) con 6 capas de fuerza × 2 alternancias por nota (las capas elegidas cubren 0–127) y los 195
  one-shots; `grooves.json` (2 MB): los 496 MIDIs ya leídos ([t, d, nota, vel 0–127]). Ogg Opus porque en Chrome descodifica
  con el ataque en su sitio (WebM/Opus adelanta 0,5 ms). Se regeneran con `tools/empaquetar_sonidos.py` (desde los FLAC del
  repositorio privado sampledhead-recursos) y `node tools/grooves.js`. La calidad «Completa» sigue necesitando los zips FLAC.
- `basshead/` (copia de `SH-apps/basshead/basshead.js` + `basshead-bajos.js`) y `sh-core.js` (copia; `SH-apps/sh-core/sync.js`
  ya incluye `darkhead`): así la app funciona sola en escritorio y Android, sin la web.
- `darkhead-standalone.html`: todo en un archivo menos la batería (`python3 tools/build_standalone.py`; la cambia también
  `scripts/version.py`). No entra en las apps de escritorio/Android (`exclude`).
- Iconos: `icon-*.png` (generador común `android/scripts/iconos-logo-gen.py`, entrada `darkhead`) y `../icons/darkhead.png`.

## Reglas permanentes
- **Los sonidos van dentro de la app** (decisión del usuario, 17-12-2026: «que los sonidos vayan dentro de la app, no tener que
  descargarlos»). El repositorio es público y se le avisó de que así cualquiera puede descargarlos (Bedroom Drummer es de
  IOF Sounds y no da permiso de redistribución); la app es para su uso personal. Los FLAC completos siguen solo en el
  repositorio privado sampledhead-recursos.
- **Mapa de notas de Bedroom Drummer** dentro de la app (36 bombo, 38 caja, 57 hat cerrado…), no General MIDI: así el MIDI exportado
  va directo al plugin en Ableton (requisito del usuario: cambiar la batería por el VST en Live conservando lo hecho).
- Informe de error .txt automático y botón visible (sh-core `SH.report`). Probar en Chrome sin pantalla a 360, 412 y escritorio.
- Regla común de móvil: pestañas grandes abajo, botones ≥ 44 px, textos ≥ 12 px, pellizco en el editor, sin desplazamiento horizontal.

## Historial
- **26.12.70 (17-12-2026): primera versión de pruebas** (petición del usuario: «una primera versión de la app en la plataforma para
  ir testeando»). Escenas y clips, pads, editor, 12 estilos con canción completa, batería sintética o Bedroom Drummer (zips del
  usuario) con sus grooves MIDI, bajo con el motor de BassHead, sinte y teclas, mezcla con efectos, grabar loops, proyectos,
  exportar MIDI/WAV/pistas.
  Probado en Chrome sin pantalla (escritorio, 360×800, 412×915 y la versión de un archivo desde el disco): generar los 12 estilos,
  reproducir (las 4 pistas suenan en directo), cargar zips reales (FAT, Snappy y MIDIs: 10 mapas, 496 MIDIs, 96 muestras preparadas),
  grooves de una misma canción del paquete, exportar MIDI, WAV y pistas (sin recortes: pico ≤ −2 dB), grabar un loop con un micro
  simulado, pellizco en el editor (amplía sin tocar notas), toque que añade nota, guardar y recargar.

- **26.12.71 (17-12-2026): Windows, Mac y Android, con los sonidos dentro** (petición del usuario: «que la app esté ya en
  versión Mac, Windows y android, dentro de sh apps. También quiero que los sonidos vayan dentro de la app»). Repositorio propio
  `darkhead`; batería Bedroom Drummer incluida (Ogg Opus, calidad normal) y sus 496 grooves; por defecto suena Bedroom Drummer
  (los proyectos guardados con la sintética pasan a Bedroom Drummer al abrirlos una vez); los zips FLAC pasan a ser opcionales.
  Probado en Chrome sin pantalla (412×915 y 360×800): carga sola los sonidos (84 mapas, 195 one-shots, 496 MIDIs, 339 grooves
  útiles), canción «The Cure oscuro» con grooves de una sola canción del paquete, kit entero preparado (720 muestras en ~10 s),
  la escena suena y se exporta (batería: pico −7,9 dB), sin errores ni desplazamiento horizontal.

## Límites conocidos y pendiente
- Las apps de Windows, Mac y Android salen de la compilación de GitHub de SH-apps: sin probar todavía en un ordenador o móvil reales.
- La primera vez que se toca cada escena, las muestras se descargan y descodifican (en la web puede tardar unos segundos).
- Sin probar con oídos, en un móvil real, con el Pocket Master real ni con todos los zips de Bedroom Drummer a la vez (unos 430 MB
  en el dispositivo; en móvil, mejor cargar solo los kits que se usen).
- Notas 81 y 82 de los MIDIs de Bedroom Drummer: suenan como ride (83) y campana (86) hasta confirmarlas de oído.
- Solo 4/4. Sin automatizaciones. Grabar notas desde los pads cuantiza a semicorcheas.
- Pendiente: exportar a Ableton `.als` con el VST de Bedroom Drummer cargado y su estado (faltan dos sets de Live del usuario),
  abrir/exportar proyectos de Koala, MPC Sample y SP-404MK2, bajos sintéticos propios de DarkHead (`dhsynth`), efectos que faltan
  (flanger con resonancia, ADT, gated reverb, Time Modulator), DarkHead en sh-core («Enviar a…» desde otras apps), app de escritorio
  y Android (necesita su repositorio).
