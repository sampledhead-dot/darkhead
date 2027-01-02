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
- `dh-mix.js` (26.12.72): **mezclador**. Canal por pista (corte de graves, EQ de 3 bandas con frecuencia de medios, compresor,
  saturación, chorus/flanger/ensemble, volumen, panorama, envíos a delay y reverb); los módulos apagados no se conectan (no gastan
  CPU). Bus de delay ping-pong y bus de reverb por tipos (`DH.REVERBS`: sala, placa, hall, gated de los 80, catedral; en el móvil
  como mucho 1,8 s). Máster con la cadena de **SampledHead Editor** (`master-dsp.js`, `MasterDSP` copiado tal cual, procesador
  «master-fx» en un AudioWorklet): en directo «completo», «ligero» (sin dinámica multibanda ni exciter; por defecto en el móvil) o
  «apagado»; al exportar, siempre completo; detrás, un recorte suave de seguridad. Presets: `DH.FXPRESETS` por instrumento (11 de
  batería, 10 de bajo, 12 de sinte/teclas, 9 de loop), `DH.MIXPRESETS` (13 mezclas completas, una por estilo, `DH.STYLE_MIX`).
- `dh-master-presets.js`: 190 presets de máster (3 propios + 21 de estilo + 58 de géneros + 108 generales, de los 391 de Ozone 9
  convertidos en SampledHead Editor). Generado: no editar a mano.
- `dh-loop.js` (26.12.72): **loops**. Edición (recortar, normalizar, fundidos, invertir), warp con WSOLA (mantiene el tono) o
  re-pitch, primer golpe, tempo por autocorrelación, compases probables (admite doble/mitad de tempo), cromagrama (FFT),
  tonalidad (Krumhansl) con la escala de DarkHead, acorde de cada compás y afinador YIN.
- **4 pistas** (26.12.73, como el Move): la 1 es siempre la batería; las otras 3 llevan el instrumento que se elija (bajo, sinte,
  teclas o loop) y se pueden repetir. Cada pista guarda `inst`, su sonido (`snd`: preset de BassHead con sus valores, o preset y
  mandos del sinte) y sus efectos; los clips van en `scene.clips.t0…t3`; un motor por pista (`ENG[t]`: Drums, BassHead propio,
  DH.Synth propio o nada para el loop). El generador recibe la lista de instrumentos (`o.tracks`); una pista repetida usa otra
  semilla. Las mezclas por estilo se aplican por instrumento (`DH.MIX_KIND`; la repetida, 1,5 dB más baja y abierta al lado contrario).
- `dh-move.js` (26.12.73): **exportar a Ableton Move** (`.ablbundle`). Plantilla, tipos numéricos y reglas copiados de CrazyHead
  1.9.4 (validados en un Move real). Pista 1: Drum Rack con las muestras de Bedroom Drummer (cerca + sala, fuerza 0,85) de las notas
  que se usan (máx. 16, por frecuencia; afinación, panorama y volumen de cada pieza; hats en grupo de choke) y los clips con sus
  notas (editables en el Move). **Bajo, sinte y teclas** (26.12.74, idea del usuario a partir de TonoPad): banco afinado, una
  celda por nota que usa la pista (en orden de grave a agudo; los pads libres siguen la escala hacia arriba, como los bancos de
  TonoPad), grabada con el sonido y los efectos de la pista sin envíos; los clips llevan sus notas → MIDI editable en el Move.
  Monofónicas (bajo y presets mono): cada pad dura lo que su nota más larga (máx. 3 s) + cola y van en grupo de choke (la nota
  siguiente corta la anterior); polifónicas: la duración típica (máx. 4 s) + cola de 1,6 s, sin choke. Con más de 16 notas, las
  menos usadas van a la misma nota en otra octava (se avisa). **Loop**: el audio de cada escena en una celda; el clip la dispara. Una escena del Move por escena con clips (máx. 8). Volumen y panorama de pista (±50).
- `darkhead.js`: estado, transporte (reloj en un **Worker** cada 25 ms; anticipación 0,16 s, 0,3 s en el móvil; si el reloj llega
  tarde, lo atrasado se salta en vez de sonar de golpe, y los loops arrancan con su desfase; todo se prepara ANTES de sonar y durante
  la reproducción no se descodifica nada; los cambios de escena/clip entran al compás siguiente; modo canción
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
- `dh-move.js` va también en la versión de un archivo.
- `darkhead-standalone.html`: todo en un archivo menos la batería (el código del máster va como texto `#masterdsp` y se carga
  como blob o, desde el disco, como `data:`) (`python3 tools/build_standalone.py`; la cambia también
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
- **Estética de SampledHead App** (petición del usuario, 18-12-2026): colores y tipos de letra de la app (Barlow / Barlow Condensed,
  fondo `#101216`), secciones plegables con título en versalitas y color por apartado, faders verticales como su Mixer, pads como
  los suyos, poco texto, desplegables en vez de explicaciones. Cada pestaña tiene su color.
- **Audio en el móvil**: nada de descodificar ni redibujar todo en cada fotograma mientras suena; límite de voces (batería 24 en
  el móvil / 48; sinte 8 / 16); reverb corta; máster ligero en directo; latencia «estable» (`latencyHint: 'playback'`).

## Historial
- **27.01.12 (02-01-2027)**: tablaturas y acordes de lo que se graba o se sube, y sonido nativo en Android. Peticiones del usuario del 02-01-2027.
  - **Riff grabado → tablatura** (`dh-oido.js`, `DH.oido`): «Loops › Sacar tablatura» y «Generar › Tablatura de un riff grabado». `onsets` (ataques por la púa: agudos y medios altos, sin los graves, que con distorsión laten), `line`/`mono` (YIN), `poly` (Basic Pitch por golpe, sin armónicos ni la octava fantasma de las quintas distorsionadas), `grid` (16, 8 o 12 pasos; quita el desfase de la latencia), `fitTempo` (archivos con cola), `chords`/`third` (sin tercera → `q`, «La5»). Se abre en el editor (`edit({M, orig})`): 🎧 toca la grabación, las dudosas (`e.u`) van en ámbar y «⚙ › En el mástil» la cambia de zona.
  - **Pistas de una canción**: en la ventana de «Desde un audio», «Ver tablatura y acordes» (`songTabs`): bajo y guitarra por partes y **hoja de acordes** (`DH.tabout.sheet`), en PDF y texto, sin crear la canción. La hoja también está en «Tablatura › Qué».
  - Medido con riffs conocidos tocados por los instrumentos de la app (80 riffs, dos tandas): nota y sitio exactos, precisión/cobertura: bajo 0,88–0,94 / 0,94–0,97; guitarra de una nota 0,92–0,95 / 0,94; quintas 0,98–1 / 0,98–1; acordes abiertos 0,97–0,99 / 0,87–0,89. **Con fuzz y ampli saturado baja mucho**: 0,70 / 0,88 una nota, 0,74 / 0,65 quintas, 0,55 / 0,45 acordes. En 30 trozos de bajos reales de Tus Hermanas: 83–92 % de las semicorcheas iguales (88–96 % sin contar la octava).
  - **Sonido nativo** (preparado por el otro chat; `claude/DarkHead_audio_nativo_preparado.md`): todo sale por un solo nodo (`actx._out`) y, en la app de Android, la canción va por `SHNat.bridge` (`brUp`/`brOff`): se abre al darle a play y se cierra 2,5 s después de parar. No se usa al grabar, con Link ni con reloj MIDI, ni en segundo plano. Cursor y notas grabadas con lo que se oye (`heardT`, `outLat`). Ajuste en «Sonidos › Audio del dispositivo». Los cortes se cuentan en el puente. `latencyHint` del móvil: 0 (antes 0,12 s). Probado con una salida de Android simulada; **sin probar en un teléfono**.
  - Afinador (`L.yin`) por FFT: mismas notas en 120 señales, más de tres veces más rápido.
- **27.01.10 (02-01-2027)**: «Canción desde un audio» rehecha para **bandas grabadas en vivo y zips con muchas pistas** (informe del usuario: «bastante malo» con las 11 pistas de «No somos amigos»). Qué fallaba:
  tempo 126 en vez de 191 (confusión 3:2), `kick/snare/cymbals.wav` tomados por mezcla, voz sumada tres veces, caja que no se oía, bajo saltando de octava, 14 escenas de una vuelta, guitarra y teclas con las mismas notas y la guitarra
  inventada donde calla. Ahora (`dh-song.js`):
  - **Pistas** (`SG.roleOf`, `SG.subOf`, `readParts`): bombo, caja, platos, toms, voz principal, coros, guitarra, teclas y resto se reconocen por el nombre; no se suman dos veces con la batería o la voz enteras; las que no suenan (< −62 dB) no cuentan; un archivo sin nombre claro es la mezcla solo si se parece a la suma de los demás.
  - **Tempo** (`SG.meter`): entre los tempos emparentados (×1, 1½, ⅔, 4/3, ¾, 2, ½) gana el que deja la caja en su sitio. Bien en 9 de 9 temas de la banda.
  - **Aire del batería** (`SG.feel`): cada pulso del compás se mueve a donde se toca de verdad (en este tema la caja va unos 45 ms adelantada y caía en la semicorchea de al lado).
  - **Batería**: con piezas sueltas, sus golpes (umbral contra lo que se cuela de las demás); la vuelta más típica en vez de un promedio; charles por patrón (negras, corcheas o contratiempo).
  - **Bajo y guitarra** a 150 o más: notas a su corchea, púa a corcheas si la pista ataca así (`picks`, `strum`), sin los armónicos de la distorsión (`noHarm`), octava del bajo por armónicos impares (`octaves`), menor si el bajo toca la tercera menor.
  - **Partes**: la misma parte se lee juntando todas sus vueltas (`pool`); nombres según dónde se canta.
  - **Ventana**: cada pista con su fuente («La guitarra», «Las teclas», «El resto»), aviso si dos van a tocar lo mismo y estilo del tempo más cercano.
  Medido contra las pistas: bombo 0,87 de precisión y 0,87 de cobertura, caja 0,98 y 0,85 en la canción acabada; bajo igual al de la pista en el 84 % de las semicorcheas (93 % sin contar la octava). Lo de tempo fijo (Suno, cajas de ritmos) sigue por el camino de antes.
  Límites: la guitarra es aproximada (fundamental y quinta); los remates de una sola vuelta, también.
- **26.12.106 (30-12-2026)**: grooves de bajista y de estilo para un riff ya escrito (petición del usuario: «añadirle grooves predefinidos una vez escritos, grooves de bajistas y estilos que ya tengamos categorizados. Y algunos más»).
  - `dh-groove.js` (`DH.groove`): 86 grooves: 28 bajistas (10 post-punk y oscuros, 6 punk y noise, 12 de soul, funk, reggae, jazz y latino), los 27 papeles de bajo del generador (`DH.bassBar`) y los 31 géneros de `dh-ritmos.js`. Patrones propios; no se copian líneas de canciones. Sin grabaciones para compararlos.
  - Tres formas. **Toque** (`feel`): acentos, duración, swing y retraso; se guarda en `M.g` y se aplica en `DH.riff.compile`, así la tablatura sigue en la rejilla. **Ritmo** (`apply` + `align`): programación dinámica que reparte las notas en su orden sobre los golpes del patrón, cada una cerca de donde estaba. **Adornos**: solo donde una nota se repite o hay hueco; la primera de cada nota del riff no cambia nunca.
  - «Cantidad»: el toque se suaviza y, en ritmo, cambian menos pulsos (el uno, el último). Si la canción va mucho más rápida que el patrón, se estira al doble, salvo que así se pierda más de una quinta parte del riff.
  - `M.g.ev0` guarda el riff de antes: se puede cambiar de groove o quitarlo mientras no se toque el resultado.
  - Comprobado: 9 792 combinaciones (tiempos, compases de 3/4, 7/8 y 5/4, cantidades) sin notas fuera de sitio; las mismas notas en el .als y en el set del Move; en el motor real del Move los retrasos de unos 30 ms se conservan.
- **26.12.105 (30-12-2026)**, segunda parte (petición del usuario del 30-12: «haz las cuatro primeras, la 6, la 8, la 9, la 10 y la 11»).
  - **Canción desde un riff** (`dh-cancion.js`): tonalidad y acorde de cada compás a partir de las notas (o de los nombres leídos en la captura, `clip.tab.ch`), partes y duración; el riff no se toca. `makeTab` admite `kinds` y `fix`.
  - **Más lectura en capturas** (`dh-letras.js` + pesos `dh-car.js`, 85 KB; dentro del mismo Worker que `dh-foto.js`): nombres de acorde encima de la tablatura, hojas de letra con acordes (solo acordes y títulos), partituras de batería (5 líneas) y tablaturas escritas con texto. Medido con láminas no usadas para ajustar: hojas de acordes 99,1 %; acordes sobre tablatura 85 % (fallan los de menos de 9 píxeles); batería 97 % de los golpes en su tiempo y 94 % de los compases perfectos; texto 99,8 % de los caracteres. Un pentagrama de cinco líneas es batería si como tablatura de 5 cuerdas la confianza media baja de 0,86.
  - `dh-batab.js`: tablatura de batería en texto (HH|x-x-|…) → compases; también si se pega en «Desde acordes o tablatura». `drumDialog` pone los compases en las escenas elegidas o repartidos por la canción.
  - **Apagadas y palm mute en el bajo**: bancos aparte del motor de BassHead (púa corta y apagada) y, en guitarras con muestras, filtro y caída rápida. Al exportar son notas cortas.
  - **Movimientos** (`dh-mov.js`, `clip.mv`): filtro, volumen, reverb y eco. En Live, envolventes de clip y automatización de pista (XML comprobado, sin abrir en Live); en el Move, envolventes de clip (comprobado con el motor).
  - **Repertorio y biblioteca** (`dh-bib.js`, `darkhead.rep` y `darkhead.lib`, incluidos en la copia de Drive): listas con tono, tempo y duración, todos los sets del Move en un zip, y riffs y sonidos favoritos.
  - **Pantalla encendida** (`awake`): `wakeLock` en la web y `SHExtra.keepScreen` en Android.
  - **Compartir con DarkHead**: en Android, `Extra.java` deja las imágenes en `/__compartido__/` y avisa con `sh-compartido`; en la web instalada, `share_target` y `sw.js`, que solo atiende ese envío.
- **26.12.105 (30-12-2026)**, primera parte: editor de tablatura y riffs desde una captura (petición del usuario, 29-12-2026: «bajo y guitarra a la vez, y lo más completo que se pueda… a partir de una imagen o captura de pantalla la aplicación capture el riff»).
  - **Editor** (`dh-riff.js`: datos, operaciones y lo que suena; `dh-riff-ui.js`: pantalla). 48 ticks por negra: puntillos y tresillos exactos. Hasta 16 compases y 2/4, 3/4, 4/4, 5/4, 7/4 y 7/8. Mástil de 20 trastes, afinaciones de `DH.tabout` y cejilla, acordes, quintas, ritmo marcado con el dedo, repetir, copiar, mover de cuerda o de traste, bucle con clic y batería de la escena.
  - Las técnicas se traducen a notas corrientes (`compile`): palm mute y corta acortan; ligado baja la fuerza; deslizar mete notas de paso; bend cambia a un tono más; apagada, golpe breve. Sin muestras propias de esas técnicas.
  - Cada nota escrita lleva `tb: [cuerda, traste, técnicas]` (`tb: 0` en las de paso) y el clip, `tab` con el riff y una huella: si las notas cambian por otro lado, se recalcula la digitación. «Ver tablatura» y el PDF respetan las cuerdas elegidas.
  - **Lector de imágenes** (`dh-foto.js` en un Worker; pesos en `dh-num.js`, 34 KB): red propia entrenada con 480 000 números dibujados con tipos de letra; no lleva imágenes de nadie. Endereza, invierte las oscuras, busca cuerdas y compases, lee números y saca el ritmo de plicas, barras, puntillos y treses con programación dinámica (que el compás sume).
  - Medido con láminas no usadas para ajustar (alphaTab, 187 compases): 99,9 % de las notas, 96 % en su tiempo y 92,5 % de los compases perfectos. Sin ritmo dibujado: 99,8 %, 90 % y 80 %. Fotos torcidas simuladas: 96,6 %, 89 % y 83 %. En dos capturas reales de Songsterr, bien todos los compases que se veían enteros. Sin probar: fotos de papel reales y tablaturas a mano.
  - Fuera a propósito: descargar o recorrer canciones de Songsterr. Se lee solo la imagen que da el usuario.
  - Las afinaciones ya no cuentan como paso de deshacer.
- **26.12.104 (29-12-2026)**: música escrita, géneros libres, deshacer y arranque sin esperas (lista del usuario del 29-12).
  - **Abrir canciones escritas** (`dh-import.js`): MIDI tipos 0, 1 y 2, Guitar Pro (.gp3 a .gp) y MusicXML, con cada instrumento por separado, ▶ para oírlos y destino a elegir: canción nueva, un instrumento (repartido por las escenas) o un clip. alphaTab 1.10 (MPL 2.0) en `vendor/`, solo se carga al usarlo; desenrolla repeticiones y casillas. Tempo por escena, compases que no son 4/4 con `steps`, mapa General MIDI → batería (y detecta el mapa de Bedroom Drummer). Escenas «tal cual» o «resumidas».
  - **PDF y fotos** (`dh-pdf.js`, PDF.js 3.11): acordes sobre letra (también a dos columnas), tablaturas con guiones y tablaturas dibujadas (busca cuerdas y barras en la imagen de la página y encaja los números; duraciones según la separación, probando varias leyes hasta que suman un compás). Prueba propia: 38 de 38 notas en una tablatura dibujada con huecos no proporcionales, y las de DarkHead vuelven iguales. Pentagramas y fotos: con la IA y solo si se pide; con un servicio simulado, sin probar con Gemini de verdad.
  - **Songsterr**: el enlace se reconoce y explica cómo exportar. No se sacan notas de la web: exportar es de su plan de pago.
  - **Acordes o tablatura en un solo instrumento o clip** (`applyTab`), con transporte al tono de la canción. Sin títulos, las partes se buscan solas.
  - **Partes de la canción** (`sections` en `dh-song.js`, nuevo): matriz de parecido, cimas de novedad con prominencia, bloques de 4 con remates de 1 a 3 y agrupación por media. En 42 pruebas hechas con canciones propias (7 estilos, mezcla y pistas): cortes acertados del 25 al 72 %, compases emparejados del 61 al 86 %, nombres del 42 al 77 %. Selector «Partes» para juntar o separar más.
  - **Audio a notas**: Basic Pitch (Apache 2.0) en un Worker con WASM, unas 8 veces más rápido que el tiempo real en el equipo de pruebas. Armonía: del 42 al 54 % con pistas sueltas y del 41 al 49 % en mezcla (4 estilos). El bajo sigue con el método propio, que acierta más (83 frente a 77 %).
  - **Otros géneros** (`dh-ritmos.js`): 31 ritmos por instrumento que se mezclan con cualquier estilo y se estiran si el tempo va muy por encima. Ocho estilos nuevos: cumbia siniestra, cumbia rebajada gótica, neoperreo oscuro, dark disco, witch house, trap gótico, techno frío y flamenco oscuro, con volúmenes medidos.
  - **IA más libre** (`dh-ia.js`): entiende qué género pide cada instrumento, le da a la IA la figura rítmica escrita, comprueba que se parece y, si no, lo pide otra vez o lo toca el generador. «Solo esta pista». Sin clave, «un bajo de cumbia sobre la batería» también sale.
  - **Deshacer y rehacer** todo (↶ ↷, Ctrl+Z): historial del proyecto entero, hasta 80 pasos.
  - **Play sin recargar**: muestras y clips preparados se quedan en memoria y, en 16 bits, en el aparato (almacén `clips` de IndexedDB). Antes, una canción larga no cabía en los 70 MB del móvil y se recalculaba en cada play. Arreglado también un fallo al pedir el audio dos veces a la vez.
- **26.12.103 (25-12-2026)**: volúmenes del proyecto de Ableton Live, comprobados en Live 12.4.17 con tres bandas (Depeche Mode, Siouxsie, Bunnymen con escobillas).
  - `DH.racks.DIF`: diferencia de volumen entre cada cadena de DarkHead y la de Live (sobre todo guitarras con ampli, de −10 a +11 dB). La iguala una Utility, «Nivel de DarkHead», al final de la pista. No se pone si la pista lleva efectos del Move.
  - Las cajas por síntesis (`@`) salían 4 dB altas en Live: faltaba el 0,63 de la app. La caja con ruido (90) y las escobillas (91) bajan 6 y 12 dB cuando el bombo es grabado.
  - Medido pista a pista, sin envíos: Live queda entre −3 y +1 dB de la app (antes, de −14 a +8). En batería solo se han medido esos tres kits.
- **26.12.102 (25-12-2026)**: diez cambios de bandas a partir de los 197 vídeos transcritos (tabla en `claude/DarkHead_bandas_videos_y_equivalencias.md`).
  - Tres variantes de banda al final de `DH.BANDS` (`V(de, id, cambios)`): `tabcat` (Mi catedral), `bunnybrush` (escobillas), `columpiosint` (sintes). 265 presets de Live en 25 carpetas.
  - Sonidos sintetizados nuevos en `MACH`: 90 (caja con ruido y puerta, `ng`) y 91 (escobillas, `br`); kits «Sinte 1990», «Máquina Iron, caja con ruido» y «Seco con escobillas». Sinte «Supersierra» (al final de la lista). Tiempo «Muy suelto (sin clic)».
  - Bajo `modular`: cada paso con su fuerza, que es lo que abre el filtro en la app, el Move y Live.
  - `g2v` en una banda: volumen de la segunda guitarra respecto a la primera. `lv` en un preset de efectos: Drum Buss, solo en los racks «Completo» de Live (plantilla nueva `DrumBuss`).
  - Medido: 8 cadenas nuevas del Move, 0,6 dB como mucho contra el motor 2.1.6; 10 cadenas «Completo» igualadas en Live 12.3.2.
- **26.12.101 (25-12-2026)**: bandas ajustadas con 78 vídeos transcritos y presets sueltos para Ableton Live 12.
  - `dh-racks.js` (`DH.racks`) y `DH.live.adg`: 230 racks `.adg` (menú › «Presets para Ableton Live 12»). De una sola receta salen la app, el Move y Live:
    «Move» (los dos mismos efectos), «Completo» (toda la cadena) y «Drift» (bajo o sinte con el mismo Drift del Move).
  - Medido en Live 12.3.2 contra el motor del Move 2.1.6: 10 cadenas «Move», volumen a 0,5 dB como mucho. Las 96 «Completo», igualadas en volumen (`CAL`).
  - **Fallo arreglado en el proyecto .als**: la curva del Saturator iba corrida (en Live 12 el número 2 es Bass Shaper): «Hard Curve» salía «Medium Curve».
  - El .als usa ya Channel EQ, Compressor con su mezcla y Auto Filter de verdad (antes el filtro con ciclo o envolvente se perdía), color del Saturator y de-esser.
  - 20 cadenas nuevas del Move y dos corregidas; `mv` admite una sexta cadena para la segunda guitarra. 10 presets de efectos y 6 racks nuevos.
  - Plantillas nuevas (`tools/plantilla_extra.py`): AutoFilter2, ChannelEq y Drift. En un .adg, no añadir `Id` a etiquetas que no lo tienen: Live lo rechaza.
- **26.12.100 (25-12-2026)** — Estilos «Al estilo de una banda» (petición del 25-12-2026, con 21 bandas y una guía de cadenas hecha con Gemini, contrastada con entrevistas).
  - `dh-bandas.js`: 22 bandas (tempo, escala, batería, bajo, pistas, mezcla, máster, voz y cadenas del Move), 9 sintes, 78 presets de efectos por instrumento, 32 cadenas de rack, 10 másteres, 20 cadenas y 4 másteres del Move. Sin muestras ni melodías de las bandas. Los sintes van siempre al final de `DH.SYNTH_PRESETS`: los proyectos guardan su número.
  - `dh-gen.js`: 37 ritmos, papeles de bajo (severin, frio, pisada, rockabilly, punteo, modular) y de guitarra (tension, sotano, solista, deslizada, coros).
  - Generar: el estilo se elige en dos grupos; ficha de la banda y botón «Poner sus pistas». Mezcla: presets en «Estilos» y «Bandas», y sonido propio para una segunda guitarra (`gtr2`).
  - `dh-ia.js`: el nombre de la banda se busca como palabra entera («química» ya no elige Mica).
  - **Arreglado al volver a abrir un proyecto propio de Live** (`dh-open.js`): con una caja de ritmos sintetizada (808, DR-55…) la batería volvía como pads y sin efectos; y si las teclas iban antes que la guitarra o el sinte, las pistas se cambiaban de sitio y perdían sus efectos; también si un sinte se reconocía como teclas (órgano, colchón) o al revés.
  - Comprobado: volúmenes medidos en canción (bajo, guitarra y teclas a pocos dB de la batería), cadenas nuevas del Move contra el motor real (menos de 2 dB; una, 2,5 dB en una banda), exportar a Live y volver a abrir, y pantalla de 360 px. **Sin oír y sin comparar con las grabaciones**: no hay audio de estas bandas.
- **26.12.99 (24-12-2026)** — Los 12 efectos del Move en DarkHead, con presets propios y el máster (petición del 24-12-2026: «crear nuestros propios presets, pensados en los estilos que tenemos… aprovechar todas sus prestaciones. Lo mismo con el máster»).
  - **Motor**: `rack-dsp.js` gana 12 tipos `m_…` (Dynamics, Channel EQ, Saturator, Auto Filter, Chorus-Ensemble, Phaser-Flanger, Auto Pan-Tremolo, Redux, Erosion, Auto Shift, Delay, Reverb) con los mismos mandos y unidades que el Move. Código propio, ajustado a medidas del sistema 2.1.6 (curvas del saturador, resonancia, rueda DJ, escala de umbral y caída del Dynamics, ley de mezcla, cola de la reverb según su duración; el detector del compresor casi no oye por debajo de 200 Hz). Frente al motor: volumen y tono en ±1 dB en casi todos; se apartan más el Flanger muy resonante, el Phaser con mucha resonancia y Auto Shift (otro método de cambio de tono).
  - **Datos**: `fx.mvs` = [efecto|null, efecto|null] (en batería y pads, uno, y `fx.mv` dice a qué se manda cada golpe); `fx.mvc` = efectos de DarkHead que dejan de sonar; `fx.mvd` = dB sumados a la pista para que no cambie de volumen (se quitan al volver a automático). `master.mvs` igual, con `push` como nivel de entrada. Sin `mvs`, todo sigue como antes: las canciones guardadas no cambian.
  - **`dh-mvfx.js`** (nuevo): paso a los dispositivos del Move (`TO`), 90 presets de efecto (`PRE`), 41 cadenas de dos efectos por instrumento (`COMBO`), 13 másteres (`MASTER`), qué va con cada mezcla (`STY`), adaptación de lo que ya hay (`adapt`) y máster sacado midiendo la mezcla antes y después (`masterFit`). Nada copiado de los presets de Ableton.
  - **Pantalla** (Mezcla, Modo Move): «Adaptar mi mezcla», «Cadenas de «estilo»» y «Todo en automático»; en cada pista, cadenas preparadas y los dos huecos con sus mandos; en el máster, lo mismo. Al cambiar de efectos se mide la pista antes y después y se iguala el volumen.
  - **Set de Move**: con los huecos a mano la señal llega a los efectos con el nivel de la app (fader = volumen de la pista), porque compresión y saturación dependen de él. El máster en automático ya no es solo un ecualizador: Dynamics (EQ y compresor) y Saturator sacados del preset, y el limitador.
  - **Corregido**: el eco insertado en una pista salía unos 6 dB más bajo en el Move (su mando Dry/Wet no es lineal: seco = cos², eco = sen²).
  - **Live**: los mismos efectos con sus dispositivos (Channel EQ y Dynamics, con EQ Eight y Compressor); Erosion y el Auto Filter en movimiento no están en la plantilla y se avisa.
  - **Límites**: probado en el motor real del Move sin la máquina; falta oírlo en un Move de verdad y en MoveLab en el PC.
- **26.12.98 (24-12-2026)** — DarkHead pensada para tocar en directo con el Ableton Move (petición del 24-12-2026: «lo que move no
  tiene lo ocultamos», las cuatro pistas para la música y la voz cantada en vivo). Medido con el motor del Move 2.1.6 en privado.
  - **Modo Move** (Mezcla, encendido de serie): cada pista elige sus **dos efectos del Move** (`fx.mv`; automático o a mano) y quedan vivos en la
    máquina: Saturator, Chorus-Ensemble, Phaser-Flanger, Auto Pan-Tremolo, Redux, Delay y Reverb. Lo demás va grabado en la muestra y queda
    plegado en «Lo que se graba en la muestra». `DH.move.LIVE`, `fxPlan`, `fxDevice`, `fxGain`, `fxCut`.
  - **Loops en pistas de audio**: un clip por parte, enteros y al tempo del set (`kind:'audio'`, marca `tempoAfterLastMarker`). La opción antigua (en pads)
    sigue para un Move sin actualizar. DarkHead vuelve a abrir esos sets, conserva el orden de las pistas y las que están en silencio.
  - **Comprobador** (`DH.move.check`) antes de crear el archivo: notas pisadas, dos clips sonando, muestras que faltan, más de 4 pistas, tempo,
    800 MB de memoria… Si hay un fallo no exporta y dice cuál. Muestras a 44,1 kHz, como el Move.
  - Batería: la compresión y la saturación de la pista entera se reparten por golpe (`adj`): los platos salían hasta 5 dB fuertes.
  - El cruce de «graves limpios» realza unos 6 dB alrededor del corte (en Web Audio la Q de esos filtros va en dB). Se deja porque es el sonido
    de siempre, pero se graba en la muestra (`fx.xoKeep`): sin eso el bajo con chorus salía 4 dB flojo en el Move.
  - Al abrir, «Equilibrar volúmenes» ya no toca las pistas grabadas.
  - Niveles medidos en el motor: el ajuste por pista (`C.fix`) tenía un tope de −14 dB que dejaba las teclas con acordes hasta 6 dB fuertes, y encender
    la modulación sube la pista unos 3 dB en la app al pasar de mono a estéreo (`C.mg`). Mezcla completa a 1 dB o menos en tres estilos.
  - **El filtro de los sintes de siempre se cierra** (aprobado por el usuario el 24-12-2026, sabiendo que cambia el sonido de las canciones ya hechas).
    `Synth.noteOn`: `setTargetAtTime` empezaba 1 ms antes de acabar la rampa y esta lo pisaba. Lo que más cambia: Secuencia MS-20 (mucho más oscura y
    percutiva), Secuencia SH-101, Arpegio Frío y Juno Brass; los pads, poco. El volumen cambia menos de 1 dB (`DH.TRIM`: MS-20 −0,5, Ruido Industrial +1).
    `fromCore` lleva la envolvente de verdad y `FIT` está repetido para los 11 que van con Drift (`tools/drift/fit3.py`).
  - **Batería por golpe**: bombo, caja y toms salen con el Punch del Move puesto a cero en su celda, listo en las ruedas; en la ventana del set se puede
    pedir ya con pegada (0,35, con el volumen compensado). Los golpes flojos se oscurecen con el filtro de la celda según la fuerza, medido en la app
    con un golpe flojo y otro fuerte de cada pieza (`DH.move.darker`). A cero, los efectos de celda no cambian el sonido. Sub Osc apenas se nota.
  - **Drift con las 8 ruedas**: Filtro, Resonancia, Env filtro, Pulso (si lo hay), Cola, y Ataque, Vibrato, Ruido, Deriva, Portamento o Caída hasta
    llenar. Las añadidas empiezan a cero en el valor del preset y solo suben. Nuevo: el bajo Moog de BassHead. Siguen con muestras, porque no se parecen
    ni con el ajuste ampliado (`tools/drift/fit5.py`): Pedal profundo, Cuerdas heladas y Reese; Coro, Barrido, Pad Disintegration y Zumbido, sin repetir.
  - **«Probar en el Move»** en la ventana final (`SH.move.probar`, común): con MoveLab abierto en el ordenador, el motor de verdad toca la parte elegida
    y «Comparar con la app» da la diferencia de volumen, graves, medios y agudos de cada pista. Si el set no vale, dice por qué.
  - Unido con la 26.12.97: con Drift, los dos efectos son los elegidos en el Modo Move; el chorus propio del sinte entra solo si no hay otro. Primero
    repasa y arregla `SH.move.check`, y después `DH.move.check` bloquea lo que quede mal.
- **26.12.97 (24-12-2026): sintes del Move en el set y repaso común** (petición suya: «añade todo lo aprendido de Move a las otras apps»)
  - **«Sintes del Move (Drift)»** en la ventana de Move: el bajo, el sinte y las teclas van como instrumento Drift del propio Move, no como muestra. Sus mandos mueven filtro, resonancia, envolvente del filtro, pulso y cola. `dh-movesint.js` (`DH.moveSint`) calcula los parámetros desde nuestros presets; no se copia ninguno de Ableton.
    - 35 presets ajustados uno a uno (`FIT`: ganancia, corte, envolvente y tipo de filtro) comparando el Drift con el sonido de la app en el motor 2.1.6. Los demás van con muestras, como antes, y se avisa: FM, órgano, coro, ruido, BassHead, guitarras y «Pedal profundo», «Cuerdas heladas», «Coro sintético», «Barrido oscuro», «Pad Disintegration» y «Zumbido fijo».
    - La distorsión, la compresión y el ampli de la pista no van con Drift. El Move deja dos efectos por pista: van los dos que más pesan entre chorus, eco y reverb.
  - Antes de guardar, `SH.move.check` repasa el set y la ventana final dice lo que ha arreglado.
  - Herramientas del ajuste: `tools/drift/`.
- **26.12.96 (24-12-2026)** — a partir de «Bluebird» (24-12-2026: «bastante diferente a lo original»)
  - **Batería desde pistas separadas** (`stemHits` en `dh-song.js`): se lee por niveles y no por subida relativa. Antes, el chasquido del bombo contaba como caja y charles: en «Bluebird» había una caja en cada bombo. Caja: de 0,61 a 0,97 de acierto; bombo, de 0,96 a 1. Ajustado con 11 estilos de DarkHead y «Bluebird»; el charles acierta algo menos que antes en algunos estilos y más en otros.
  - **Dónde está el uno**: cuentan también las entradas y los cortes de batería y bajo, y la caja en 2 y 4. En «Bluebird» estaba dos pulsos desplazado.
  - **Abrir lo exportado desde DarkHead** (`setNote`, `setFind`): al exportar a Live o al Move se apunta la mezcla en el aparato («set:<nombre>») y al abrirlo vuelven efectos, volúmenes, envíos, máster y vueltas. Antes se ponían los efectos del estilo que hubiera abierto. Sin mezcla apuntada, «Sin efectos».
  - **Revisión contra las grabaciones de «Six Feet» y «Turno nocturno»**, y lo que salió de ella:
    - La rejilla de «Desde audio» iba entre 5 y 25 ms por delante de la banda (la FFT adelanta los golpes): `lagOf` mide en el audio cuándo empiezan de verdad y la corrige. Así las notas y los trozos de audio caen juntos.
    - Caja por lo que dura su ruido (55 ms después del golpe), no solo por el pico: con batería de verdad el bombo seguía contando como caja. «Turno nocturno»: de 107 a 175 cajas bien puestas (de 236) y de 138 a 29 falsas. Charles de «Bluebird»: de 0,84 a 0,96.
    - Move: los pads de más de 20 s se cortaban al exportar; ahora llegan a 90 s.
    - Al abrir un set de Move se tiene en cuenta que allí la fuerza cambia el volumen de la celda, y los audios en mono recuperan los 3 dB del panorama (la voz quedaba 5 dB baja).
    - Al abrir un proyecto de Live «sin efectos» se conserva su mezcla: antes se reequilibraban las pistas, la voz entraba con los efectos de la casa (7 dB más alta) y quedaba puesto un máster. Los pads en mono se exportan a Live con sus 3 dB de panorama.
  - Una tablatura exacta de DarkHead conserva su ritmo al combinarla con el audio.

- **26.12.95 (24-12-2026): abrir proyectos de Ableton, tablaturas y audio con acordes a la vez**
  - **Abrir Ableton Live y Ableton Move** (petición suya: «Es vital»). Menú › Importar › «Proyecto de Ableton Live o Move…». `dh-open.js` (`DH.open`) lee `.als` (Live 12 y anteriores), la carpeta o el `.zip` del proyecto, `.ablbundle` y `.abl`; `abOpen`, `abDialog`, `abBuild` y `abKnown` en `darkhead.js`.
    - Notas, tempo y sus cambios, escenas (por marcadores o por cambios del Arrangement; o Session), volúmenes, silencios de grupo, warp, Simpler, Sampler, Drum Rack y rebanadas. Sus sonidos van a pads (hasta 64) y el audio, a loops; la pista de voz, a «Voz». Un rack de pads que no es una batería va en su propia pista.
    - Los proyectos exportados desde DarkHead vuelven con sus propios sonidos, kit y tonalidad. Ida y vuelta por Live y por los dos modos de Move: 100 % de las notas iguales.
    - No se traen efectos, automatizaciones ni máster. Sin los audios del proyecto, suena con los sonidos de DarkHead y se pueden añadir después.
  - **Tablaturas** (petición suya). «Editar › Tablatura» y Menú › Exportar. `dh-tabout.js` (`DH.tabout`): bajo de 4 y 5 cuerdas y guitarra, 15 afinaciones (Re abierto, Sol abierto, DADGAD, Drop D…) o la que se escriba, cejilla y zona del mástil; digitación con el menor movimiento de mano (Viterbi). Clip o canción; bajo y guitarra juntos; copiar, texto o PDF propio.
    - El texto se puede volver a pegar en «Desde acordes o tablatura» y da las mismas notas (`dh-tab.js` conserva el ritmo de nuestra rejilla, las vueltas «(x2)», «igual que «Verso»» y la cejilla). Comprobado al 100 % en 10 estilos.
  - **Audio y acordes o tablatura a la vez** (petición suya, 24-12-2026: «que puedan complementarse»). `dh-fuse.js` (`SG.fuse`, `SG.tabNotes`): busca con Viterbi en qué compases del audio va cada parte escrita. El audio pone tempo, partes, batería, ritmo y fuerza; el texto, acordes, tono y notas. Prueba 12 transportes (cejilla u otra afinación), descarta lo que es de otra canción y, si no cuadra, prueba otros tempos (`tabTempo`).
    - Con la demo real de «Plaza de los punkis» (mezcla) y la tablatura del bajo: 104 de 105 compases, 81 acordes corregidos y el tono, que se leía mal (Fa), pasa a Do menor. Con canciones propias: el bajo pasa del 45–89 % de notas acertadas al 100 %.
    - Se llega desde los dos sitios: «Desde un audio › Añadir los acordes o la tablatura» y «Desde acordes › Añadir también el audio».
  - **Corregido:** las notas más cortas que el ataque de un pad (Coro Vocal, Juno Pad Frío, Cuerdas Omni…) no sonaban (`Synth.release`). Las canciones que las llevaban sonarán con más teclas que antes.
  - **Corregido:** en el móvil, con bloques de 1024, el eco se iba de tempo (Chrome alarga cada vuelta un bloque: 23 ms). Se resta en `DH.fx.delay`.
- **26.12.94 (24-12-2026): Google Drive y voz sin efectos en el proyecto de Live**
  - **Guardar y seguir en otro dispositivo** (petición suya): Menú › Proyecto › «Guardar en Google Drive…». Suben los proyectos con su voz y su audio de referencia; los sonidos descargados no, cada dispositivo baja los suyos. Detalle en la hoja de SH-apps (`sh-cloud.js`).
  - **Exportar a Live:** si la voz lleva efectos en el rack, el set trae además la pista silenciada «Audio DarkHead · Voz» con el sonido de la app.
- **26.12.93 (24-12-2026): canción desde acordes o tablatura, set de Move para directo y acordes más fieles**
  - **Set de Move pensado para tocar en directo** (petición suya, 24-12-2026: «tener en cuenta el límite de 8 clips por pista… los clips que se repiten sin variación, procurar no repetirlos»). Antes iban las 8 primeras escenas y el resto se perdía (a «Puntualidad», con 13, le faltaba el final y llevaba dos veces el estribillo y la estrofa).
    - `DH.move.layout` (`dh-move.js`): junta primero lo que es igual (mismas notas, aunque cambie la fuerza o la longitud del clip) y, si pasan de 8, lo que menos cambia y menos rato suena; se queda la versión que más dura.
    - Dos repartos: **por partes** (una columna = una parte entera; en el Move se lanza deslizando el dedo por la columna) y **clip a clip** (cada pista guarda sus clips distintos, sin ninguno repetido; se lanzan pista a pista).
    - El diálogo enseña la guía para tocarla (columnas y orden), qué partes comparten clip y qué cambia, y deja elegir la columna de cada parte o dejarla fuera.
    - Al abrir el set solo quedan lanzados los clips de la primera parte (antes, también el primero de cada pista aunque entrara más tarde). Falta comprobarlo en el Move.
  - **Canción desde acordes o tablatura** (petición suya, 24-12-2026: «crear pegando acordes o tablaturas de bajo y guitarra»). `dh-tab.js` (`DH.tab`) y «Generar › Desde acordes o tablatura…» (`tabDialog`, `makeTab`).
    - Lee nombres de acordes (Am o Lam), partes con título, [Am]letra, posiciones de seis números, riffs de bajo (4 y 5 cuerdas) y de guitarra (6). Se elige cuánto dura cada acorde, la forma, el estilo, el tempo y el tono.
    - Los riffs se quedan tal cual en su pista; el resto lo compone el estilo sobre esos acordes. Si el nombre y los dedos no coinciden, avisa y usa los dedos (su «Gm» de «I'm a Monster» era un Sol mayor).
  - **Fallos encontrados al comparar su versión de «I'm a Monster» con la original** (petición suya) y arreglados:
    - Acordes: las vueltas parecidas se votaban juntas y ganaba la mayoría (18 de 105 compases mal). Ahora, si dos vueltas tienen acordes claramente distintos, son escenas distintas, pero solo cuando la lectura es de fiar (`T.agree` ≥ 0,82: con mezclas confusas salían 20 escenas). Queda en 95 de 105.
    - Si el bajo aguanta una nota que no es del acorde leído, manda el bajo. Las partes empiezan donde de verdad cambia algo, y el fundido del final ya no cuenta como una parte.
    - «Ver y corregir los acordes» en el diálogo: se cambian por escena antes de crear.
    - Notas de paso del bajo fuera de la escala (70 de 868): `fitN` las lleva a la escala o al acorde. «riff» y «deathrock» se quedan cromáticos a propósito.
    - Volúmenes: el 303 quedaba unos 18 dB por encima del arpegio y las cuerdas. `autoLevel` mide cada pista con sus efectos al crear una canción desde audio o acordes, y hay un botón «Equilibrar volúmenes» en Mezcla.
    - Exportar canciones largas tardaba cada vez más por compás: `render` programa las notas de 4 en 4 segundos (111 compases, de varios minutos a unos 90 s). Los proyectos antiguos suenan idénticos (correlación 1,0000).
  - **Límites que siguen**: desde una sola mezcla, las teclas «lo que suena» recogen notas de la voz (mejor «adaptar al estilo») y la voz no se puede conservar (hacen falta las pistas sueltas; el diálogo lo dice).
  - Exportar a Live: cada clip MIDI lleva la tonalidad de la canción. Antes solo la llevaba el set, y al elegir un clip Live enseñaba Do mayor.
- **26.12.92: canción desde un enlace** (petición suya: «que no solo se pueda subir audio para crear una canción, también un enlace de YouTube»)
  - «Generar › Desde un audio o enlace…» abre un diálogo con las dos vías: archivos (como antes) o un enlace. El enlace usa `SH.media` de `sh-core.js`, igual que SampledHead App y el Transcriptor: yt-dlp en el programa de escritorio, NewPipeExtractor en la app de Android y, en la web, solo enlaces directos a un archivo (YouTube no deja leer su audio desde otra página; el diálogo lo dice).
  - Vale pegar el texto entero que copia «Compartir»: se queda con el primer https://. El nombre de la canción sale del título del vídeo. Si algo falla, el motivo sale en el propio diálogo y se puede reintentar. Máximo, 15 minutos de audio.
  - Es una mezcla: para que salga más parecida hacen falta las pistas sueltas (SampledHead App › Extractor).
- **26.12.91: el set de Move, probado por el usuario en su Move, y rehacer una sola pista** (peticiones suyas)
  - Lo que vio en el Move: el archivo salía con «.zip», la batería casi no se oía y los sonidos llegaban crudos. Causas: el tipo «application/zip» (Android añade .zip); las celdas de batería a −12 dB con la
    muestra del kit sin la mezcla de la app; y los envíos a delay y reverb, que no iban a ningún sitio.
  - **Muestras**: todo lo que da carácter va grabado (EQ, compresor, saturación, chorus, rack, kit, sala, capas y afinación de cada pieza), en estéreo si lo es. Se graba con 24 dB de margen (`opts.pad`)
    para no tocar el recorte de seguridad. La reverb con puerta (tipo «gated») de la batería también va grabada: el Move no tiene puerta.
  - **Efectos del Move** (`MV.reverb`, `MV.delay`; claves y tipos copiados de sets reales): una pista de Drum Rack admite dos, un retorno con envío por pad y uno para toda la pista. Reverb en el retorno
    y delay en la pista; si alguna pieza lleva su propio eco, al revés.
  - **Medido en Live 12.3.2**, que abre los .ablbundle tal cual (Archivo › Abrir): fuerza → volumen = 0,4 dB × `Voice_VelocityToVolume` por unidad, con el cero en la fuerza 70; envolvente A-S-R: cae 84 dB en
    «Decay» segundos; delay ping-pong: la realimentación actúa cada dos ecos; reverbs ajustadas por energía y caída. Una escena con cuatro reverbs grabada pista a pista: nivel y timbre a unos 2 dB de la app.
  - Volumen por fuerza de cada celda medido en la app; bajo, sinte, teclas y guitarra se sueltan con la nota (A-S-R). Los niveles se corrigen tocando el clip como lo hará el Move (`play`) y comparando con la app:
    equilibrio entre pistas a 1 dB, picos de la mezcla en torno a −2 dB. El set lleva tonalidad y escala.
  - **Segunda vuelta, tras otra escucha suya** («las baterías siguen flojas y todo demasiado sintético»; quiere la escala puesta y que la batería sea la de la app, que ya lo era):
    - Volumen: el Move se iguala a la app **con su máster** (entre −14 y −10,5 dB de media), con recorte suave en las muestras (+5,5 dB la batería, +2,5 las demás) y picos de hasta +5,5 dB antes del limitador del Move;
      la batería, 1,5 dB por encima. El color del máster (graves y agudos) pasa al ecualizador del máster del Move. Grabado en Live con «Demo Manchester»: −10,4 LUFS (la app, −10,1). «Puntualidad» pasa de −16,6 a −12,6 (simulado).
    - Naturalidad: las celdas libres llevan un golpe suave y otra toma de caja, bombo, rim, toms y charles, y las notas se reparten entre ellas. La reverb de bombo, caja, rim y toms va grabada; platos y charles usan la del Move.
    - **Dos modos** (`moveDialog`, `exportMove({name, mode})`): `inst`, bajo, sinte, teclas y guitarra como `melodicSampler` (una muestra, notas reales, se puede cambiar de instrumento); `pads`, una muestra por nota.
      Las pistas melódicas vacías llevan ya su sonido. Comprobado en Live: afinación, soltado y nivel del bajo, a menos de 0,1 dB de lo calculado; la guitarra, unos 2 dB más alta (seguramente por su eco y su reverb, que el cálculo no suma).
    - Tono y escala (petición expresa del usuario): el set lleva los elegidos en la app (`rootNote`, `scale`, `melodicLayout: inKey`), y se pueden cambiar al exportar. Si las notas encajan mejor en otra tonalidad (`moveKey`), solo avisa. `presetUri` vacío y el nombre real del kit y de cada sonido (antes ponía «Caption Kit»).
  - **Canción en bucle** (petición del usuario): botón ↻ junto a «▶ Canción» (`S.loopSong`, se guarda con el proyecto). `nextSongScene` vuelve a la primera escena con clips; tempo, voz y posición siguen el salto. No afecta a lo exportado ni a la grabación de voz.
  - **Lanzar al acabar** (petición del usuario, porque el Move no lo tiene): «Al lanzar, entra: en el siguiente compás / al acabar lo que suena» (`WAIT`, `launchAt`; se guarda en el aparato, `dh_wait`). Escena: espera al final de la vuelta del clip más largo; clip suelto: al del clip de su pista. Otro toque a lo que espera lo adelanta al compás siguiente. Parar una pista sigue siendo al compás. Un loop de audio lanzado muy justo ya no se queda una vuelta en silencio.
  - **Cortes de audio en el móvil** (vídeo e informes del usuario: Redmi con Android 16, 83 cortes en 32 s). No era saturación: el hilo de audio no llegaba a tiempo. `AudioContext` se crea con `audCfg()`: en móvil, 120 ms y
    `renderSizeHint: 1024` (Chrome 152 o posterior; un tercio menos de carga, medido). Cortes contados con `playbackStats` (`cutWatch`); si se repiten, `ease()` prepara los clips y después quita voces y acorta la reverb. `resetAudio()` rehace el audio sin salir.
    «Buscar el mejor ajuste» (`audTest`) prueba seis configuraciones. **Los procesadores deben trabajar de 128 en 128** aunque el bloque sea mayor (rack y dh-sinte fallaban: sin sonido uno, señal a 9,8 el otro) y un retardo
    dentro de un bucle no puede bajar de un bloque: el flanger pasa a `dh-flan`. Con todo esto, en su móvil: 1 corte (post-punk). Con sintes `dhs` tuvo 23 antes de arreglar el fallo.
  - **Instrumentos y partes** (`renderGenTracks`, petición suya): instrumento, sonido (`tr.keep`, `S.drums.keep`: el estilo no lo cambia) y papel por pista o por partes (`tr.roles`; «-» = no suena; `roleOf(t, sección)`). En «Editar», `edRemake`: papel propio del clip (`g.ro`).
  - **Canción desde un audio**: guitarra y sonidos a elegir. `SG.notes`: energía por nota y semicorchea, mediana entre las vueltas (la voz se va, lo repetido se queda): «Lo que suena» y «La melodía principal». Las partes se cortan también por energía de bandas.
    `demoLoop`: trozos de la demo como pista de loop. Por defecto, batería, bajo, melodía y lo que suena de la demo (antes, casi todo del estilo).
  - **Amplis de Bruno** (dato suyo, 23-12-2026: GR Bass Cube y Roland Cube 60 de los 80): opción nueva y de serie en «Dos amplis», y dos tipos más en «Ampli y altavoz» (`Cab` 7 y 8). Curvas aproximadas a partir de
    las fichas (1x12 con trompeta, 38 Hz–18 kHz; transistores, 1x12), no medidas en los aparatos. Los proyectos guardados siguen con los genéricos. En Live, Saturator + EQ Eight con la misma curva (`L.cabDevices`); nivel medido.
  - No pasa: bajar con el bombo (el Move no lo tiene por pista), el resto del máster y la voz.
  - **Rehacer una pista** (`regen`): cada clip generado guarda su origen (`clip.g`: semilla, sección, acordes, tono y huella). «Lo que toca» en todas las pistas (`S.tracks[t].role`; la batería, el ritmo de otro
    estilo) se aplica al momento, y 🎲 da otra versión en toda la canción o en una escena, con los acordes que ya suenan. Las partes que siempre salían igual cambian con `DH.gen.mutate`. ↶ deshace.
    En «Generar», las opciones se aplican al tocarlas a los clips sin editar; tono y escala transportan la canción.
  - **Bajo real que a veces no cargaba**: había un solo intento y, si fallaba o el aparato iba lento, el vigilante lo daba por roto y dejaba un sinte de reserva hasta cambiar de sonido. Ahora: tres intentos por
    archivo, como mucho 6 a la vez, copia en el dispositivo en la web (`DH.fetchKeep`), reintentos en segundo plano (`loadBajos`), la muestra más cercana si falta una, y el vigilante no cuenta mientras se carga.
    Simulado cortando las descargas; en el aparato del usuario, sin confirmar la causa exacta.
- **26.12.90: todo lo pendiente** (petición del usuario: «añade todo lo pendiente a DarkHead», más la guía de GEN-1 de Bruno)
  - **Pistas**: guitarra (`gtr`: muestras `sonidos/inst/`, 8 papeles en `DH.GTR_ROLES`) y **pads** en la pista 1 (`DH.PadKit`, 16 pads con audio propio). `dh-inst.js`: catálogo de
    muestras y `DH.Sampler`. `dh-sinte.js`: sintes nuevos (303, FM, cuadrada, sub…). Cinco cajas por síntesis (`DH.MACHINES`: 808, 909, 606, CR-78, DR-55; sin muestras). Niveles igualados en `LIBGAIN`.
  - **Trocear en pads** (Loops): por golpes o en partes iguales → 16 pads y su patrón.
  - **Tempo por escena** (`sc.bpm`; `T.tm` y `tempoMap`): directo, WAV, MIDI y Live (automatización y tempo de escena). El Move solo admite uno: se avisa.
  - **Voz**: tomas por escena o canción (`S.voces`, `sc.v=[compás, vueltas, id]`), canal con 14 presets y rack. Sale en WAV, pistas y Live; en el Move no. La voz de los proyectos viejos entra silenciada.
  - **FuzzHead completo** como efecto de rack (`fzh` en `rack-dsp.js`): YIN, octavas, ondas, distorsión, bits, anillo y puerta. En Live no tiene equivalente (se avisa en el LÉEME).
  - **Koala, MPC Sample y SP-404MK2**: abrir y exportar. `src-maquinas/` reúne los lectores de SP Live Head y MPC-Head; `node src-maquinas/build.js` → `maquinas.js` (se carga solo al usarlo).
  - **Sincronía** (`dh-sync.js`): reloj MIDI de entrada y salida, y **Ableton Link** con código propio del protocolo (sin la biblioteca de Ableton, GPL). Necesita `SHSync` (Android,
    `Sync.java`) o `shDesktop.udp` (escritorio); en el navegador, solo MIDI. Contra la biblioteca oficial: 0,02 ms; dentro de la app, 0,05 ms. Reloj MIDI con 1,5 ms de temblor: menos de 1,5 ms.
  - **Escribir con IA** (`dh-ia.js`): Gemini o Claude con la clave del usuario (la de PocketHead si ya la puso) decide estilo, plan y patrones; todo se valida. Sin clave, reglas propias. Probado solo con respuestas simuladas.
  - **Clips preparados** (`FZ`): pista calculada antes de sonar; automático en móviles justos. Al cambiar algo vuelve a tocarse en vivo.
  - **Ritmo (ideas de la guía de Bruno; ni una línea de GEN-1, que es GPL)**: azar por semilla y posición (`DH.azar`), charles con dinámica y curva por compás, densidad que añade sin quitar, «Variar en cada compás»,
    «Hueco para la melodía», «Polimetría», tiempo propio de bajo y teclas, Dilla y Soulquarians con la caja adelantada; estilos halfdrop, steppers, new wave y Planet Rock (al final de la lista). **Redoble**
    en Pads (`rollN`) y notas con condición (`n.c=[vuelta, de cada]`). `flat(c)` escribe las vueltas seguidas al exportar a Live y Move (hasta 16 compases).
  - `tests/huella.js`: huella de lo que genera cada estilo; si cambia sin querer, avisa (`--ok` para aceptar). Las canciones nuevas no salen iguales que en la 26.12.89 con la misma semilla; las guardadas, sí:
    «Plaza de los punkis» y «Puntualidad» suenan idénticas (correlación 1,0000, 0,00 dB).
  - Sin probar: un Move real, máquinas MIDI y Link reales, Gemini de verdad, los archivos en una Koala, MPC o SP reales, y de oído.
- **26.12.90: exportación a Live corregida con dos canciones reales** («Plaza de los punkis» y «Puntualidad», grabadas en Live 12.3.2 y medidas)
  - «Dos amplis»: el altavoz de bajo (Cabinet) sale apagado, medios del ampli al máximo y los dos fuzz con salida a 0 dB. Antes el camino del bajo perdía 7–15 dB por
    encima de 500 Hz; ahora queda a pocos dB de DarkHead. Lo mismo en el efecto suelto «Ampli y altavoz» con tipo bajo (sin medir en Live).
  - La carpeta lleva «Ableton Project Info»: sin ella, Live se negaba a guardar («ubicado fuera de una carpeta del Proyecto») y pedía otra ruta. Comprobado: ya guarda.
  - El set lleva la tonalidad y la escala de la canción (antes, siempre Do mayor).
  - Comprobado: marcadores de warp por compás de la voz, a tiempo con batería y bajo (diferencias de unos 20 ms o menos, el margen de la medida).
- **26.12.89: pistas mudas en el móvil, cambiar de estilo y canción desde un audio**
  - Fallo: en un Android real, con la 26.12.88, los dos bajos de «Plaza de los punkis» no sonaban (batería sí). No se ha podido reproducir en
    Chrome con la app publicada; sí al quitar las muestras de bajo real (modelos 4–12 mudos sin aviso) y al hacer fallar el rack. Causa exacta sin confirmar.
  - Arreglo: (a) `basshead.js` lee las muestras como texto si falla el `<script>` y no guarda el fallo; sin muestras suena el modelo 0 y se avisa;
    (b) `Chain.p` aísla cada efecto: un NaN o una excepción lo rehace y, a la segunda, lo quita; (c) vigilante (`watchSound`, `heal` en `darkhead.js`,
    `Strip.probe`): si hay notas y no sale sonido, rehace el motor o el rack y después usa el de reserva; (d) el informe lleva `bajoReal`, `rack`,
    `niveles` (entrada y salida por pista) y `arreglos`.
  - «Dos amplis»: un camino con el volumen a −30 dB queda mudo y no gasta CPU.
  - Generar › «Cambiar de estilo…» (`restyle`): por pista, igual, adaptar o nueva; conserva escenas y vueltas. «Desde un audio…» (`dh-song.js`): mezcla
    o pistas sueltas/zip → tempo, tono, acordes, escenas, batería y bajo. Con pistas sueltas sale mejor. La demo se guarda en IndexedDB (`ref:<id>`) y va al set de Live.
- **26.12.88 (23-12-2026): rack de efectos, dos amplis, 6 estilos, formas de canción y vueltas**
  (petición: «actualiza Dark Head… con toda la información que tenemos hasta ahora y todas las ideas pendientes»).
  - **Rack por pista** (`rack-dsp.js`: definiciones `DH.RK` y procesador `dh-rack` de AudioWorklet; en la versión de un archivo va como texto
    `#rackdsp`). Hasta 6 efectos en el orden elegido (`fx.rack = [{id,t,on,p}]`, `fx.rackPos` = `post` | `pre`) y 29 cadenas preparadas
    (`DH.RACKPRESETS`). 18 efectos: dos amplis, octavador, Muff, ampli y altavoz, doblador AMS, flanger (ciclo, fuerza o mano), puerta por patrón,
    trémolo, armonizador en espiral, tomas cortas, reverb con puerta o invertida, reverb infinita, digital viejo, Gristleizer/anillo, casete,
    compresores en serie, realimentación de mesa y de-esser. Un nodo por pista; sin rack no se crea.
  - **Dos amplis**: una entrada y dos caminos (fuzz de bajo y chorus · octavador y fuzz de guitarra), la pedalera de Tus Hermanas. Preset de bajo y
    mezcla completa con el mismo nombre.
  - **Bajar con la batería** (`fx.duck`, `duckBy`, `duckT`): ganancia programada con cada bombo o caja, en directo y al exportar.
  - **Saturación con sobremuestreo ×4**: retrasa 192 muestras; `Strip.pd` y el camino de graves limpios retrasan igual lo demás, así que las pistas
    siguen juntas. Comparado con la 26.12.87: proyectos antiguos al mismo nivel; la diferencia queda entre −42 y −240 dB.
  - **Batería**: capa de sinte por debajo de cada pieza con su retraso (`lay`, `layT`) y golpe al revés al acabar una escena (`sc.sw`, `Drums.swell`).
  - **Escenas**: mantener un clip abre sus opciones (copiar, mover, pegar, repetir, a la mitad, al doble y **vueltas en las que suena**: `clip.laps`,
    `lapOn`, `lapSpans`). La escena entera también va a la mitad o al doble.
  - **Generar**: Punk a 180, Stoner a medio tiempo, Rap metal, Noise con caja de ritmos, Post-hardcore y Líneas cruzadas sin acordes; escala mixolidia con
    sexta menor; swing de la MPC60 (54–71 %, en 1/96 de negra); **formas** (`DH.ARRS`): verso sin hat y subida, con paradas, vamp, dub por bloques y por capas;
    bajo con el bombo, hats en semicorcheas y sin acentos. Post-punk Manchester pasa de 140 a 148 BPM.
  - **Sonidos nuevos**: Bajo VI, Marimba, Metal industrial, Zumbido fijo y Tecla electrónica húmeda.
  - **Escucha** en mono o como altavoz pequeño (no cambia lo exportado) y **volumen al exportar** a −14 o −10 LUFS (`renderMix`: mide y repite).
  - **Live**: el rack se traduce a dispositivos (`L.rackDevices`), con los dos caminos en un Audio Effect Rack; la bajada va como compresor con entrada
    lateral desde la batería que suena y las vueltas, como tramos en Arrangement. Lo que no tiene equivalente sale en el LEEME (`liveMiss`).
    **Abierto en Live 12.3.2**: sin avisos de formato, 5 pistas con señal, tramos y entrada lateral en su sitio. Al comprobarlo se vio que el filtro lateral
    era un corte de graves; corregido a corte de agudos (3) para el bombo y banda (4) para la caja, sin volver a abrirlo.
  - Move: el rack va dentro de las muestras, menos los efectos a tempo (puerta y trémolo sincronizado). Las vueltas, la bajada y el golpe al revés no van.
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

- **26.12.72 (18-12-2026): sonido estable, estética de SampledHead App, mezclador, máster y loops** (petición del usuario: «falla
  mucho el sonido y el tempo… cambios de tempo repentinos, aceleraciones… se pone más lento y crashea el audio»; «inspirarnos más en
  sampled Head app… menos texto y menos desplazamiento y más desplegables»; grabar/cargar audio, editarlo, afinador y detector de
  notas, acordes y escalas para los generadores, región y warp, varios loops y elegir cuál suena en cada escena; mezclador como el de
  SampledHead App con desplegables de efectos y presets por instrumento; presets de máster y de mezcla con los de iZotope y lo que
  sabemos de post-punk, noise rock, dark wave, punk y gótico).
  - Audio: reloj en un Worker, notas atrasadas descartadas (antes salían de golpe: las «aceleraciones»), preparar antes de tocar,
    límites de voces, «parar» corta de verdad los pads del sinte, reverb por tipos y corta en el móvil, máster ligero en directo,
    latencia estable en el móvil (Sonidos › Audio del dispositivo), módulos apagados sin conectar, pantalla a menos fotogramas.
  - Pantallas nuevas: Pads (pistas en pestañas de color, octava, ● Notas), Mezcla (faders con medidores, mezcla completa, efectos
    por instrumento, delay y reverb, máster con medidor de pico, LUFS y reducción), Loops (lista, forma de onda con región y
    rejilla de compases, pellizco, recortar/normalizar/fundidos/invertir/deshacer, compases, warp/re-pitch/sin ajustar, volumen,
    «Suena en» por escena, afinador, análisis y aplicar a los generadores), Generar con interruptores (grooves, sonidos y mezcla,
    acordes del loop) y estilo nuevo «Noise rock»; escalas Mayor y Mixolidio.
  - Proyectos de 26.12.70/71: se convierten solos (efectos por pista, envíos, máster y loops a la biblioteca).
  - Probado en Chrome sin pantalla (360×800, 412×915, 1280×860, archivo único desde el disco): sin errores ni desplazamiento
    horizontal; canción «The Cure oscuro» con su mezcla y máster (worklet cargado, −9,7 LUFS, pico −4 dB); móvil simulado (Android,
    CPU 6 veces más lenta) tocando 17 s y cambiando de pantalla: **0 notas perdidas**, máster ligero; loop sintético Lam-Fa-Do-Sol:
    tonalidad y acordes bien con la región exacta, warp de 120 a 100 BPM exacto (9,6 s) y con el tono intacto (110 → 110,02 Hz),
    los generadores siguen los acordes; exportar la escena a −1 dB; proyecto antiguo convertido y sonando.

- **26.12.73 (18-12-2026): 4 pistas con instrumento a elegir y exportar a Ableton Move** (petición del usuario: «Vamos a limitarlo
  a 4 pistas, para añadir la exportación a Ableton move. En cada pista podremos seleccionar que instrumento es, salvo la batería,
  pudiendo tener pistas repetidas»). Se elige tocando el nombre de la pista en Escenas o en Sonidos (pistas 2–4). Pasar de notas
  a loop o al revés quita los clips de esa pista (se pregunta). Proyectos anteriores: batería, bajo, sinte y la 4.ª es el loop si
  había loops (los clips de teclas se quitan y se avisa) o las teclas si no. Menú ☰ › Exportar › «Set de Ableton Move».
  Probado en Chrome sin pantalla: dos pistas de sinte con partes distintas, pista de loop sonando, set de Move de 28 archivos
  (13 celdas de batería, audio por escena en las otras pistas, `isPlaying`, ninguna nota del mismo tono que se toque, rutas de
  BundleInfo presentes, orden Samples → Song.abl → BundleInfo.json), proyectos antiguos convertidos, móvil simulado sin notas
  perdidas, 360 y 1280 px sin desbordes. **Sin abrir en un Move real.**

- **26.12.74 (18-12-2026): Move — bajo, sinte y teclas como bancos afinados con MIDI** (petición del usuario: «En tono pad no
  teníamos ya la forma de generar bancos para move? … generando los sonidos de la escala exportándolos y ahí genere el banco y la
  pista midi para el Move»). Probado: set de «Darkwave ruso» (batería 7 celdas; bajo, sinte y teclas 16 celdas cada uno); tono de
  cada celda medido = su nota (Fa1 = MIDI 29, Re2 = 38, La5 = 440 Hz); clips con las notas en sus pads. Sin abrir en un Move real.

- **26.12.75 (18-12-2026): cambiar el tono sin volver a generar** (petición del usuario: «poder cambiar el tono completo de la
  canción generada, o de la secuencia generada, sin tener que volver a generar una nueva»). Botón «♯ Tono» en Escenas (y en Editar
  para el clip): ámbito canción / escena elegida / clip elegido; tono nuevo (por el camino más corto, −6…+5 semitonos), ± semitono,
  ± octava y escala nueva (cada nota va al mismo grado; con la pentatónica, a la nota más cercana). Se parte de la tonalidad del
  proyecto; con «Canción» el proyecto pasa a la nueva (generadores y pads la siguen). La batería y los loops de audio no cambian
  (se avisa). Un paso de deshacer. Probado: La menor → Do menor (+3 en todas las notas, batería igual), Do menor → Do frigio
  (Re → Re♭), deshacer, solo la escena Verso (+2) sin tocar las demás; 360 px sin desbordes.

- **26.12.76 (18-12-2026): tono de los loops de audio** (petición del usuario: «también podemos aplicar el cambio de tono en los
  loops de audio grabado si los hay»). `DH.loop.shift`: WSOLA por 2^(st/12) + remuestreo, la duración no cambia; cada loop guarda
  `pitch` (semitonos) y `cents` (afinación fina) y `DH.loop.render` los aplica junto al warp (en re-pitch se suman al cambio del
  tempo). «♯ Tono» cambia también los loops del ámbito (botón «Cambiar también los loops», activado); si un loop suena además en
  escenas fuera del ámbito, se hace una copia (mismo audio) para esas escenas; con «Canción» y acordes del loop, estos se
  transportan igual. Al audio solo se le cambia el tono, no la escala. En Loops: selector «Tono» (±12), «Llevar al tono de la
  canción» (detecta la tonalidad del loop y lo mueve por el camino más corto) y «Corregir afinación (La 440)» (`DH.loop.tuning`:
  mediana en cents de YIN). La etiqueta del clip muestra el tono. Probado: seno de 110 Hz +3 → 131 Hz y −5 → 82,5 Hz con la misma
  duración; La desafinado +20 ¢ → corregido; canción La → Do con el loop (+3 en las dos escenas), solo Verso +2 (copia del loop,
  la otra escena igual), deshacer, reproducción sin notas perdidas.

- **26.12.86 (23-12-2026): fallos vistos al probarla en Windows**
  - Al tocar la canción, la marca «▶» se quedaba en la primera escena; ahora sigue a la que suena (`playSig`, sin repintar mientras se pulsa la rejilla).
  - Con la misma semilla, varios estilos cogían la misma canción de grooves: la semilla lleva también el estilo.
  - Mezcla de cada pieza: cada mando enseña su valor (dB, semitonos, %, ms).
  - Probado en Windows: 8 estilos nuevos a la vista, kits, exportación a Live desde la app (96 archivos, se abre en Live 12.3.2 sin avisos) y set de Move bien formado (sin probar en un Move).
- **26.12.85 (23-12-2026): proyecto de Ableton Live, 8 estilos nuevos, kits de máquina, vueltas cortas y exportación arreglada**
  (petición del usuario: «Haz la nueva versión de las apps… en Dark Head puedes ya incluir algunas de las novedades»).
  - **Exportar › Proyecto de Ableton Live 12 (.als, .zip)**: `dh-live.js` (generador) y `dh-live-tpl.js` (trozos XML de sets
    guardados con el Live 12.3.2 del usuario; se regenera con `tools/plantilla_live.py`). Pistas: batería con el plugin
    **Bedroom Drummer** (estado con el kit de bombo, caja, tom, goliat y charles: `soundSelect1–5`), la misma batería en Drum Rack con
    las muestras y sus capas de fuerza (suena una de las dos: con sonidos sueltos, la de muestras), bajo/sinte/teclas en Sampler (una
    muestra cruda por nota) con EQ Eight, Compressor, Saturator, Chorus o Flanger, loops como audio, pista «Voz» preparada, retornos de
    reverb y delay y el audio de DarkHead de cada pista silenciado. Session con una escena por escena, Arrangement con la canción y marcadores.
    Las muestras van con `RelativePathType 1`: con 3 Live no las encuentra si falta la carpeta «Ableton Project Info».
    **Abierto en Live 12.3.2 (Windows)**: sin avisos, plugin con el kit correcto, notas y efectos en su sitio. Grabado y comparado con
    DarkHead («Disco-punk», estribillo): mismo reparto de frecuencias (±3 dB por banda hasta 6 kHz) y nivel corregido con `L.CAL`.
  - **Estilos nuevos**: Secuencias 83, Disco-punk, Tribal gótico, Industrial, Shoegaze, Dream pop, Pop ruidoso y Revival 2000, con sus
    patrones (algunos de 2 compases, y otro para el estribillo: `drumC`), bajos, mezcla, kit y tiempo humano. `own`: la batería sale siempre
    del patrón del estilo, no de los grooves.
  - **Vueltas cortas**: un clip puede durar 3, 5, 6, 7, 10 o 12 semicorcheas (`clip.steps`) y gira sobre el compás. ◂ ▸ mueven el clip un paso.
  - **Tiempo humano** (`S.feel`, `DH.feelOff`): caja atrás o adelante, suelto y swing; no cambia las notas y va también a lo exportado.
  - **Kits completos** (`DH.KITSETS`), sonidos sueltos en cada pieza (`kit = '1:nombre'`) y, por pieza, envío a reverb y a delay y retraso en ms.
  - **Graves limpios** en saturación y modulación (`fx.xo`, Linkwitz-Riley de 4.º orden); en los presets de bajo, a 150 Hz.
  - **Volumen equilibrado**: `DH.TRIM` (por sonido) y `DH.FXTRIM` (por preset de efectos), medidos en LUFS. El bajo salía 8–12 dB por encima.
    Solo al aplicar una mezcla o generar con «Sonidos y mezcla»: los proyectos guardados no cambian.
  - **Arreglado**: las pistas sueltas y el WAV empezaban 50 ms tarde; exportar monta solo la pista que hace falta y enseña una barra con el
    tiempo que queda; los zips llevan fecha válida; en el set de Move solo un clip por pista va marcado como sonando (era lo más
    probable de que Live y Move Manager lo rechazaran; **sin comprobar en un Move**).
  - Probado en Chrome sin pantalla a 360, 412 y 1280 px: sin errores ni desbordes, 0 notas perdidas.

## Límites conocidos y pendiente
- Pendiente tras la 26.12.88: tempo distinto por escena, bajos libres CC0 dentro de la app, guitarra con muestras, clips preparados de antemano para
  móviles lentos, pista de voz grabable en la app (hoy solo va vacía a Live), reloj MIDI y Ableton Link.
- **Canal de voz: programado y apagado** (`const VOZ = false` en `darkhead.js`; decisión de Aukan del 23-12-2026: de momento fuera, más adelante un canal
  de voz completo con lo aprendido en la guía). Al ponerlo en `true` aparecen la caja «Voz» en Escenas y su fader: la voz se encaja al tempo
  (`DH.song.warp`), sigue las escenas (`sc.v`) y va al WAV y a las pistas. Probado con «Plaza de los punkis».
- El rack está medido (nivel, afinación, ruido y CPU), no escuchado. En un móvil lento, varias pistas con rack pueden cortar el sonido.
- Proyecto de Live: no se copian el máster, los envíos por pieza, los volúmenes por pieza en el plugin ni el kit de platos (`soundSelect6–8` sin
  identificar). Los efectos son equivalencias. Sin abrir en Mac.
- Tono de los loops: con WSOLA (como el warp); a partir de ±5 semitonos se nota el procesado, sobre todo en voces y guitarras con
  mucho ataque. Sin formantes ni modos de stretch como los de Koala/Live.
- Move: las celdas son muestras en mono (el Drum Sampler no tiene modo gate en la plantilla: una nota larga suena lo que dura
  su muestra); el loop va como audio por escena. Para tener los sintes del propio Move (Drift, Wavetable…) haría falta un set del
  Move con una pista de sinte. Como mucho 8 escenas, 16 piezas de batería y 16 notas por pista.
- 26.12.72 sin oír en un móvil real ni con el Pocket Master: el arreglo del audio está medido en un móvil simulado. Si sigue
  fallando, mandar el informe .txt (anota las notas perdidas, la latencia y el modo del máster).
- Detección de acordes: aproximada (tríadas mayores y menores); necesita la región bien ajustada a los compases. El tempo de un
  audio importado puede salir mal con acordes largos: se toma el archivo entero desde el primer golpe y se ajusta a mano.
- Un loop importado no se corta solo por transitorios (no hay «chop» a pads todavía).
- Las apps de Windows, Mac y Android salen de la compilación de GitHub de SH-apps: sin probar todavía en un ordenador o móvil reales.
- Antes de sonar se preparan las muestras de la canción (en la web y en el móvil puede tardar unos segundos la primera vez).
- Sin probar con oídos, en un móvil real, con el Pocket Master real ni con todos los zips de Bedroom Drummer a la vez (unos 430 MB
  en el dispositivo; en móvil, mejor cargar solo los kits que se usen).
- Notas 81 y 82 de los MIDIs de Bedroom Drummer: suenan como ride (83) y campana (86) hasta confirmarlas de oído.
- Solo 4/4. Sin automatizaciones. Grabar notas desde los pads cuantiza a semicorcheas.
- Pendiente: calcular los clips en segundo plano para que Android no se sature, mover y copiar clips en Escenas, voz dentro de la app,
  abrir/exportar proyectos de Koala, MPC Sample y SP-404MK2, bajos sintéticos propios de DarkHead (`dhsynth`), efectos que faltan
  (flanger con resonancia, ADT, gated reverb, Time Modulator), DarkHead en sh-core («Enviar a…» desde otras apps), app de escritorio
  y Android (necesita su repositorio).
