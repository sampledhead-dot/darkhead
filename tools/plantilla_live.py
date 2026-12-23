#!/usr/bin/env python3
"""Genera dh-live-tpl.js: trozos XML de Live 12.3.2 para el exportador .als (dh-live.js).
Uso: python3 tools/plantilla_live.py <carpeta con s1.xml s3.xml s4.xml ps.xml>
Los sets de referencia se guardaron con el Live 12.3.2 del usuario (repositorio privado sampledhead-recursos/ableton-sets)."""
import sys, re, json, gzip, base64, copy, os
import xml.etree.ElementTree as ET
D = sys.argv[1]
rd = lambda n: ET.parse(os.path.join(D, n + '.xml')).getroot()
def strip(e):
    for x in e.iter():
        if x.tag not in ('ProcessorState', 'ControllerState', 'Buffer', 'Data'):
            if x.text is not None and not x.text.strip(): x.text = None
        x.tail = None
    return e
S = lambda e: ET.tostring(strip(copy.deepcopy(e)), encoding='unicode')
def sub(e, p):
    r = e.find(p)
    if r is None: raise SystemExit('falta ' + p + ' en ' + e.tag)
    return r
def empty(e):
    for c in list(e): e.remove(c)
s1, s3, s4, ps = rd('s1'), rd('s3'), rd('s4'), rd('ps')
F = {}
ls = s4[0]; tr = ls.find('Tracks')
midiT, audioT = copy.deepcopy(tr[1]), copy.deepcopy(tr[3])
sampler = copy.deepcopy(next(tr[0].iter('MultiSampler')))
F['clipMidi'] = S(next(tr[0].iter('MidiClip'))); F['clipAudio'] = S(next(tr[2].iter('AudioClip')))
slot = copy.deepcopy(tr[1].find('DeviceChain/MainSequencer/ClipSlotList')[0]); F['slot'] = S(slot)
for t in (midiT, audioT):
    for l in t.iter('ClipSlotList'): empty(l)
    empty(sub(t, 'DeviceChain/DeviceChain/Devices'))
F['midiTrack'], F['audioTrack'] = S(midiT), S(audioT)
empty(sub(sampler, 'Player/MultiSampleMap/SampleParts')); F['sampler'] = S(sampler)
# Simpler limpio (muestra suelta, One-Shot) y rack de batería
simp = copy.deepcopy(next(ps.iter('OriginalSimpler'))); part = copy.deepcopy(next(simp.iter('MultiSamplePart')))
sc = part.find('SampleRef/SourceContext'); empty(sc)
empty(sub(simp, 'Player/MultiSampleMap/SampleParts')); F['simpler'], F['part'] = S(simp), S(part)
rack = copy.deepcopy(next(s3.iter('DrumGroupDevice'))); br = copy.deepcopy(rack.find('Branches')[0])
empty(sub(rack, 'Branches')); empty(sub(rack, 'ReturnBranches')); empty(sub(br, 'DeviceChain/MidiToAudioDeviceChain/Devices')); empty(sub(br, 'MixerDevice/SendInfos'))
for x in (rack, br):
    for p in x.iter('LastPresetRef'):
        empty(p); ET.SubElement(p, 'Value')
    for p in x.iter('SourceContext'):
        empty(p); ET.SubElement(p, 'Value')
mv = rack.find('MacroVariations/MacroSnapshots')
if mv is not None: empty(mv)
for i in range(16):
    sub(rack, 'MacroControls.%d/Manual' % i).set('Value', '0'); n = rack.find('MacroDisplayNames.%d' % i)
    if n is not None: n.set('Value', 'Macro %d' % (i + 1))
F['rack'], F['branch'] = S(rack), S(br)
# efectos de fábrica con sus valores por defecto y el plugin de batería
for t in s1[0].find('Tracks'):
    for d in t.find('DeviceChain/DeviceChain/Devices') if t.find('DeviceChain/DeviceChain/Devices') is not None else []:
        if d.tag in ('Gate', 'Compressor2', 'Eq8', 'PhaserNew', 'Chorus2', 'Saturator', 'Redux2', 'StereoGain', 'PluginDevice', 'Shifter', 'Pedal', 'Amp', 'Cabinet', 'AutoPan2', 'Delay', 'Reverb', 'Echo') and d.tag not in F: F[d.tag] = S(d)
for d in s1[0].find('MainTrack/DeviceChain/DeviceChain/Devices'):
    if d.tag in ('Limiter', 'GlueCompressor'): F[d.tag] = S(d)
# rack de efectos de audio vacío y una cadena vacía (pedalera de dos caminos)
fr = copy.deepcopy(next(s1.iter('AudioEffectGroupDevice'))); fb = copy.deepcopy(fr.find('Branches')[0])
empty(sub(fr, 'Branches')); empty(sub(fr, 'ReturnBranches')); empty(sub(fb, 'DeviceChain/AudioToAudioDeviceChain/Devices')); empty(sub(fb, 'MixerDevice/SendInfos'))
for x in (fr, fb):
    for p in list(x.iter('LastPresetRef')) + list(x.iter('SourceContext')):
        empty(p); ET.SubElement(p, 'Value')
mv = fr.find('MacroVariations/MacroSnapshots')
if mv is not None: empty(mv)
for m in list(fr.iter('KeyMidi')):   # sin mandos asignados de la plantilla
    for q in fr.iter():
        if m in list(q): q.remove(m); break
F['fxrack'], F['fxbranch'] = S(fr), S(fb)
# documento base: sin pistas normales (quedan los dos retornos), sin escenas ni marcadores
sc = ls.find('Scenes'); F['scene'] = S(sc[0]); empty(sc)
lo = ls.find('Locators/Locators'); F['locator'] = S(lo[0]); empty(lo)
for t in list(tr):
    if t.tag != 'ReturnTrack': tr.remove(t)
for l in ls.iter('ClipSlotList'): empty(l)
F['base'] = S(s4)
F = {k: re.sub(r'Value="[^"]*(?:[A-Z]:/|/Users/|\.\./)[^"]*"', 'Value=""', v) for k, v in F.items()}   # sin rutas del ordenador
j = json.dumps(F, ensure_ascii=False, separators=(',', ':')).encode()
z = base64.b64encode(gzip.compress(j, 9, mtime=0)).decode()
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dh-live-tpl.js')
open(o, 'w').write("/* DarkHead: trozos de un set de Live 12.3.2 para exportar .als. Generado con tools/plantilla_live.py: no editar a mano. */\n(function(G){G.DH.LIVE_TPL='" + z + "'})(typeof window!=='undefined'?window:globalThis);\n")
print({k: len(v) for k, v in F.items()}, len(z))
