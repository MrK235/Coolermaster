// Erzeugt die Stoffwerttabellen data/stoffdaten.js mit CoolProp aus dem RohrRunner-Checkout.
// Aufruf:  node tools/generate-stoffdaten.mjs [Pfad zu RohrRunner]      (alle Kältemittel parallel)
// Einzeln: node tools/generate-stoffdaten.mjs [Pfad] --medium R744 --aus teil.json
//
// Tabellen (Einheiten: bar absolut, °C, kJ/kg, kJ/(kg·K), kg/m³):
//   sat  Sättigung je Temperatur: [t, p_Siede, p_Tau, h', h'', rho', rho'', s'']
//        (zeotrope Gemische: Siedelinie für Flüssigkeit, Taulinie für Dampf)
//   dampf  überhitzter Dampf / überkritisches Gas auf einem Gitter (ln p, t): h, s, rho
//          Punkte unterhalb der Taulinie werden auf die Taulinie geklemmt (Interpolation bleibt stetig)
//   fl     unterkühlte Flüssigkeit bzw. überkritisches Fluid (Gaskühleraustritt): h, rho
//          Punkte oberhalb der Siedelinie werden auf die Siedelinie geklemmt
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const hier = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(hier), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const rr = path.resolve(args.find(a => !a.startsWith('--') && a !== opt('--medium') && a !== opt('--aus')) || path.join(root, '..', 'RohrRunner'));

const MEDIEN = {
  R744: { cp: 'R744', name: 'R744 (CO₂)', gwp: 1, tMin: -55, tMaxSat: 30.9, pMin: 4.5, pMax: 140, dampfT: [-55, 180, 2.5], flT: [-55, 60, 1],
    pListe: () => [...logListe(4.5, 60, 34), ...bereich(61, 100, 1), ...bereich(102.5, 140, 2.5)] },
  R513A: { cp: 'R513A.mix', name: 'R513A', gwp: 631, tKrit: 94.9, pKrit: 36.5, tMin: -50, tMaxSat: 80, pMin: 0.3, pMax: 30, dampfT: [-50, 150, 2.5], flT: [-50, 70, 2], pListe: () => logListe(0.3, 30, 44) },
  R448A: { cp: 'R448A.mix', name: 'R448A', gwp: 1387, tKrit: 83.7, pKrit: 46.6, tMin: -55, tMaxSat: 75, pMin: 0.3, pMax: 35, dampfT: [-55, 160, 2.5], flT: [-55, 70, 2], pListe: () => logListe(0.3, 35, 44) },
  R290: { cp: 'R290', name: 'R290 (Propan)', gwp: 3, tMin: -50, tMaxSat: 85, pMin: 0.5, pMax: 35, dampfT: [-50, 150, 2.5], flT: [-50, 70, 2], pListe: () => logListe(0.5, 35, 44) }
};
function logListe(a, b, n) { const r = []; for (let i = 0; i < n; i++) r.push(a * Math.pow(b / a, i / (n - 1))); return r; }
function bereich(a, b, s) { const r = []; for (let x = a; x <= b + 1e-9; x += s) r.push(x); return r; }
const r5 = v => v == null || !Number.isFinite(v) ? null : +v.toPrecision(6);
const K = 273.15, BAR = 1e5;

async function coolprop() {
  const ctx = { console, WebAssembly, Uint8Array, ArrayBuffer, URL, TextDecoder, TextEncoder, atob, crypto: webcrypto, setTimeout, clearTimeout,
    location: { href: 'file://' + rr + '/index.html' } };
  ctx.window = ctx;
  ctx.document = { currentScript: { src: 'file://' + rr + '/src/stoffdaten.js' }, baseURI: 'file://' + rr + '/index.html' };
  const vm = createContext(ctx);
  runInContext(readFileSync(path.join(rr, 'vendor/coolprop/coolprop-local.js'), 'utf8'), vm);
  return ctx.CoolPropFactory({ wasmBinary: new Uint8Array(Buffer.from(ctx.CoolPropWasmBase64, 'base64')) });
}

async function medium(key) {
  const M = await coolprop();
  const d = MEDIEN[key], f = d.cp;
  const P = (out, k1, v1, k2, v2) => { const v = M.PropsSI(out, k1, v1, k2, v2, f); return Number.isFinite(v) && Math.abs(v) < 1e30 ? v : null; };
  // Kritischer Punkt: Reinstoffe aus CoolProp, Gemische (Pseudo-Kritisch) aus den Herstellerangaben
  const tKrit = d.tKrit ?? (P('Tcrit', 'T', 280, 'P', 1e6) - K), pKrit = d.pKrit ?? (P('pcrit', 'T', 280, 'P', 1e6) / BAR);
  // Sättigung
  const sat = [];
  const ts = bereich(d.tMin, Math.min(d.tMaxSat, tKrit - 0.3), 1);
  if (key === 'R744') ts.push(30.5, 30.8);
  for (const t of ts) {
    const T = t + K;
    sat.push([t, P('P', 'T', T, 'Q', 0) / BAR, P('P', 'T', T, 'Q', 1) / BAR, P('H', 'T', T, 'Q', 0) / 1000, P('H', 'T', T, 'Q', 1) / 1000,
      P('D', 'T', T, 'Q', 0), P('D', 'T', T, 'Q', 1), P('S', 'T', T, 'Q', 1) / 1000].map(r5));
  }
  // Zeilen ohne gültigen Sättigungszustand verwerfen (Gemische nahe am pseudokritischen Punkt)
  for (let i = sat.length - 1; i >= 0; i--) if (sat[i].some(v => v == null || Number.isNaN(v))) sat.splice(i, 1);
  const tTau = p => { // Taupunkt zum Druck (lineare Suche in der Sättigungstabelle)
    if (p >= pKrit) return null;
    for (let i = 0; i < sat.length - 1; i++) if (sat[i + 1][2] >= p) return sat[i][0] + (p - sat[i][2]) / (sat[i + 1][2] - sat[i][2]) * (sat[i + 1][0] - sat[i][0]);
    return null;
  };
  const tSiede = p => {
    if (p >= pKrit) return null;
    for (let i = 0; i < sat.length - 1; i++) if (sat[i + 1][1] >= p) return sat[i][0] + (p - sat[i][1]) / (sat[i + 1][1] - sat[i][1]) * (sat[i + 1][0] - sat[i][0]);
    return null;
  };
  const pl = d.pListe().map(r5);
  const dT = bereich(...d.dampfT), fT = bereich(...d.flT);
  const dampf = { h: [], s: [], rho: [] }, fl = { h: [], rho: [] };
  // Zustände über Druck + Temperatur; nahe der Sättigung die Phase vorgeben (schneller und eindeutig bei Gemischen)
  const zustand = (out, p, T, phase) => {
    let v = null;
    try { v = M.PropsSI(out, 'P|' + phase, p, 'T', T, f); } catch { v = null; }
    if (!Number.isFinite(v) || Math.abs(v) > 1e30) { try { v = M.PropsSI(out, 'P', p, 'T', T, f); } catch { v = null; } }
    return Number.isFinite(v) && Math.abs(v) < 1e30 ? v : null;
  };
  for (const p of pl) {
    const tau = tTau(p), siede = tSiede(p), ueberkritisch = tau == null;
    const zh = [], zs = [], zr = [];
    for (const t of dT) {
      const tt = ueberkritisch ? t : Math.max(t, tau + 0.02);
      const T = tt + K, ph = ueberkritisch ? 'supercritical_gas' : 'gas';
      zh.push(r5(zustand('H', p * BAR, T, ph) / 1000)); zs.push(r5(zustand('S', p * BAR, T, ph) / 1000)); zr.push(r5(zustand('D', p * BAR, T, ph)));
    }
    dampf.h.push(zh); dampf.s.push(zs); dampf.rho.push(zr);
    const lh = [], lr = [];
    for (const t of fT) {
      const tt = ueberkritisch ? t : Math.min(t, siede - 0.02);
      const T = tt + K, ph = ueberkritisch ? (t + K > tKrit + K ? 'supercritical' : 'supercritical_liquid') : 'liquid';
      lh.push(r5(zustand('H', p * BAR, T, ph) / 1000)); lr.push(r5(zustand('D', p * BAR, T, ph)));
    }
    fl.h.push(lh); fl.rho.push(lr);
  }
  return { name: d.name, gwp: d.gwp, tKrit: r5(tKrit), pKrit: r5(pKrit), sat, p: pl, dampfT: d.dampfT, flT: d.flT, dampf, fl };
}

if (opt('--medium')) {
  const t0 = Date.now();
  const erg = await medium(opt('--medium'));
  writeFileSync(opt('--aus'), JSON.stringify(erg));
  console.error(`${opt('--medium')} fertig in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(0);
}

const tmp = mkdtempSync(path.join(os.tmpdir(), 'stoff-'));
const teile = await Promise.all(Object.keys(MEDIEN).map(k => new Promise((res, rej) => {
  const aus = path.join(tmp, k + '.json');
  const c = fork(hier, [rr, '--medium', k, '--aus', aus], { stdio: 'inherit' });
  c.on('exit', code => code === 0 ? res([k, JSON.parse(readFileSync(aus, 'utf8'))]) : rej(new Error(k + ' fehlgeschlagen')));
})));
const daten = { quelle: 'CoolProp 8 (lokal aus RohrRunner, vendor/coolprop)', erzeugt: new Date().toISOString().slice(0, 10), medien: Object.fromEntries(teile) };
const js = '// Automatisch erzeugt mit tools/generate-stoffdaten.mjs – nicht von Hand bearbeiten.\n' +
  '// Stoffwerte aus CoolProp: bar (abs.), °C, kJ/kg, kJ/(kg·K), kg/m³.\n' +
  '(function (root) { (root.CM = root.CM || {}).STOFFDATEN = ' + JSON.stringify(daten) + '; })(typeof globalThis !== \'undefined\' ? globalThis : this);\n';
writeFileSync(path.join(root, 'data', 'stoffdaten.js'), js);
console.log('data/stoffdaten.js', (js.length / 1024).toFixed(0), 'kB');
