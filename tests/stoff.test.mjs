// Stoffdaten (aus CoolProp vorberechnet) gegen bekannte Tabellenwerte prüfen
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';

const nahe = (ist, soll, tol, was) => assert.ok(Math.abs(ist - soll) <= tol, `${was}: ${ist} statt ${soll} ± ${tol}`);

test('CO₂: Sättigungsdruck und kritischer Punkt', () => {
  const S = CM.stoff('R744');
  nahe(S.pTau(-10), 26.49, 0.05, 'p(−10 °C)');
  nahe(S.pTau(-30), 14.28, 0.05, 'p(−30 °C)');
  nahe(S.tKrit, 30.98, 0.05, 'tKrit');
  nahe(S.pKrit, 73.77, 0.1, 'pKrit');
});

test('CO₂: überkritische Enthalpie (90 bar, 35 °C)', () => {
  nahe(CM.stoff('R744').hFl(90, 35), 299, 2, 'h');
});

test('R448A: Temperaturgleit bei 1 bar abs. etwa 6 K', () => {
  const g = CM.stoff('R448A').glide(1.013);
  assert.ok(g > 5 && g < 7.5, `Glide ${g}`);
});

test('Alle Kältemittel: Taupunktdruck steigt monoton mit der Temperatur', () => {
  for (const name of ['R744', 'R448A', 'R513A', 'R290', 'R134a', 'R404A'].filter(n => { try { return CM.stoff(n); } catch { return false; } })) {
    const S = CM.stoff(name);
    let p0 = 0;
    for (let t = Math.ceil(S.tMinSat); t < Math.min(S.tKrit - 1, 60); t += 5) { const p = S.pTau(t); assert.ok(p > p0, `${name} bei ${t} °C`); p0 = p; }
  }
});
