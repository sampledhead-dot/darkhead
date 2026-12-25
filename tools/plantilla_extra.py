#!/usr/bin/env python3
"""Añade a dh-live-tpl.js trozos de Live 12.3.2 que no estaban en los sets de referencia (26.12.101).
Uso: python3 tools/plantilla_extra.py <AutoFilter2.xml.gz> <set.als con un Channel EQ> <set.als con un Drift> <set.als con un Drum Buss>
Son solo los dispositivos vacíos (sus mandos por defecto), sin nombres, rutas ni presets de nadie."""
import sys, re, json, gzip, base64, copy, os
import xml.etree.ElementTree as ET
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dh-live-tpl.js'); src = open(o).read()
b = max(re.findall(r"[A-Za-z0-9+/=]{1000,}", src), key=len); F = json.loads(gzip.decompress(base64.b64decode(b)))
def clean(e, dflt):
    e = copy.deepcopy(e)
    for x in e.iter():
        if x.text is not None and not x.text.strip(): x.text = None
        x.tail = None
    for p in list(e.iter('LastPresetRef')) + list(e.iter('SourceContext')):
        for c in list(p): p.remove(c)
        ET.SubElement(p, 'Value')
    for p in e.iter():
        for k in list(p):
            if k.tag == 'KeyMidi': p.remove(k)
    for k in ('UserName', 'Annotation'): e.find(k).set('Value', '')
    for k, v in dflt.items(): e.find(k + '/Manual').set('Value', v)
    e.set('Id', '0'); return ET.tostring(e, encoding='unicode')
F['AutoFilter2'] = clean(ET.fromstring(gzip.open(sys.argv[1]).read()), {'On': 'true', 'Filter_Frequency': '10000', 'Filter_Resonance': '0', 'Lfo_Amount': '0', 'Lfo_Frequency': '1', 'Lfo_Time': '1', 'Lfo_Phase': '0', 'DryWet': '1'})
F['ChannelEq'] = clean(next(ET.fromstring(gzip.open(sys.argv[2]).read()).iter('ChannelEq')), {'On': 'true', 'HighpassOn': 'false', 'LowShelfGain': '1', 'MidGain': '1', 'MidFrequency': '1500', 'HighShelfGain': '1', 'Gain': '1'})
F['Drift'] = clean(next(ET.fromstring(gzip.open(sys.argv[3]).read()).iter('Drift')), {'On': 'true'})
if len(sys.argv) > 4: F['DrumBuss'] = clean(next(ET.fromstring(gzip.open(sys.argv[4]).read()).iter('DrumBuss')), {'On': 'true', 'EnableCompression': 'false', 'DriveAmount': '0', 'DriveType': '1', 'CrunchAmount': '0', 'DampingFrequency': '20000', 'TransientShaping': '0', 'BoomFrequency': '50', 'BoomAmount': '0', 'BoomDecay': '0.5', 'BoomAudition': 'false', 'InputTrim': '1', 'OutputGain': '1', 'DryWet': '1'})
z = base64.b64encode(gzip.compress(json.dumps(F, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0)).decode(); open(o, 'w').write(src.replace(b, z)); print({k: len(F[k]) for k in ('AutoFilter2', 'ChannelEq', 'Drift')}, len(b), len(z))
