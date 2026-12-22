#!/usr/bin/env python3
"""Ergänzt data/stoffdaten.js um weitere Tabellen mit CoolProp aus PyPI (kein RohrRunner-Checkout nötig).

Aufruf:   pip install CoolProp && python3 tools/generate-stoffdaten.py [R717 ...]
Format und Einheiten wie tools/generate-stoffdaten.mjs (bar abs., °C, kJ/kg, kJ/(kg·K), kg/m³).
Vorhandene Medien bleiben unverändert, solange sie nicht ausdrücklich genannt werden.

Zusätzlich entsteht für R744 die Tabelle "exp": isentrope Expansionsarbeit (kJ/kg) vom Gaskühleraustritt
(p, t) auf den Mitteldruck – die Energie, die ein Ejektor teilweise zurückgewinnt.
"""
import json
import math
import pathlib
import sys
import CoolProp.CoolProp as CP

ROOT = pathlib.Path(__file__).resolve().parent.parent
ZIEL = ROOT / 'data' / 'stoffdaten.js'
K, BAR = 273.15, 1e5


def log_liste(a, b, n):
    return [a * (b / a) ** (i / (n - 1)) for i in range(n)]


MEDIEN = {
    'R717': dict(cp='R717', name='R717 (Ammoniak)', gwp=0, tMin=-55, tMaxSat=80, dampfT=[-55, 200, 2.5], flT=[-55, 60, 2.5], p=log_liste(0.3, 40, 44)),
}


def r6(v):
    return None if v is None or not math.isfinite(v) else float(f'{v:.6g}')


def bereich(a, b, s):
    n = int(round((b - a) / s)) + 1
    return [a + i * s for i in range(n)]


def medium(d):
    f = d['cp']
    CP.set_reference_state(f, 'IIR')     # h' = 200 kJ/kg bei 0 °C wie bei den übrigen Medien
    P = lambda out, k1, v1, k2, v2: CP.PropsSI(out, k1, v1, k2, v2, f)
    t_krit, p_krit = CP.PropsSI('Tcrit', f) - K, CP.PropsSI('pcrit', f) / BAR
    sat = []
    for t in bereich(d['tMin'], min(d['tMaxSat'], t_krit - 0.3), 1):
        T = t + K
        sat.append([r6(x) for x in (t, P('P', 'T', T, 'Q', 0) / BAR, P('P', 'T', T, 'Q', 1) / BAR, P('H', 'T', T, 'Q', 0) / 1e3,
                                    P('H', 'T', T, 'Q', 1) / 1e3, P('D', 'T', T, 'Q', 0), P('D', 'T', T, 'Q', 1), P('S', 'T', T, 'Q', 1) / 1e3)])
    ps = [r6(p) for p in d['p']]
    dampf, fl = dict(h=[], s=[], rho=[]), dict(h=[], rho=[])
    for p in ps:
        ts = CP.PropsSI('T', 'P', p * BAR, 'Q', 1, f) - K if p < p_krit else None
        zeile = dict(h=[], s=[], rho=[])
        for t in bereich(*d['dampfT']):
            if ts is not None and t <= ts + 1e-6:       # unterhalb der Taulinie klemmen
                w = [P(o, 'P', p * BAR, 'Q', 1) for o in 'HSD']
            else:
                w = [P(o, 'P', p * BAR, 'T', t + K) for o in 'HSD']
            zeile['h'].append(r6(w[0] / 1e3)); zeile['s'].append(r6(w[1] / 1e3)); zeile['rho'].append(r6(w[2]))
        for k in zeile:
            dampf[k].append(zeile[k])
        lh, lr = [], []
        for t in bereich(*d['flT']):
            if ts is not None and t >= ts - 1e-6:       # oberhalb der Siedelinie klemmen
                w = [P(o, 'P', p * BAR, 'Q', 0) for o in 'HD']
            else:
                w = [P(o, 'P', p * BAR, 'T', t + K) for o in 'HD']
            lh.append(r6(w[0] / 1e3)); lr.append(r6(w[1]))
        fl['h'].append(lh); fl['rho'].append(lr)
    return dict(name=d['name'], gwp=d['gwp'], tKrit=r6(t_krit), pKrit=r6(p_krit), sat=sat, p=ps, dampfT=d['dampfT'], flT=d['flT'], dampf=dampf, fl=fl)


def expansionsarbeit():
    """w = h(pHD, t) − h(pMD, s) für R744; unterkritisch oberhalb der Siedelinie auf die Siedelinie geklemmt"""
    f, p_hd, t_gk, p_md = 'R744', [60, 66, 72, 76, 80, 85, 90, 95, 100, 105, 110, 115], bereich(10, 46, 2), [28, 32, 36, 40, 44]
    w = []
    for p in p_hd:
        reihe = []
        for t in t_gk:
            T = t + K
            if p < 73.7:
                T = min(T, CP.PropsSI('T', 'P', p * BAR, 'Q', 0, f) - 0.01)
            h, s = CP.PropsSI('H', 'P', p * BAR, 'T', T, f), CP.PropsSI('S', 'P', p * BAR, 'T', T, f)
            reihe.append([round((h - CP.PropsSI('H', 'P', q * BAR, 'S', s, f)) / 1e3, 2) for q in p_md])
        w.append(reihe)
    return dict(p=p_hd, t=t_gk, pm=p_md, w=w)


def main():
    text = ZIEL.read_text(encoding='utf8')
    a = text.index('STOFFDATEN = ') + len('STOFFDATEN = ')
    daten, ende = json.JSONDecoder().raw_decode(text[a:])
    for k in (sys.argv[1:] or [m for m in MEDIEN]):
        daten['medien'][k] = medium(MEDIEN[k])
        print(k, 'fertig')
    daten['medien']['R744']['exp'] = expansionsarbeit()
    daten['ergaenzt'] = f'CoolProp {CP.get_global_param_string("version")} (PyPI): R717, Expansionsarbeit R744'
    ZIEL.write_text(text[:a] + json.dumps(daten, ensure_ascii=False, separators=(',', ':')) + text[a + ende:], encoding='utf8')
    print(ZIEL, round(ZIEL.stat().st_size / 1024), 'kB')


main()
