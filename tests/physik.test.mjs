// Abgleich des Modells mit veröffentlichten Werten und Korrelationen (Quellen und Zahlen in KONZEPT.md, Abschnitt 2)
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';

const nahe = (ist, soll, tol, name) => assert.ok(Math.abs(ist - soll) <= tol, `${name}: ${ist.toFixed(3)} statt ${soll} ± ${tol}`);
const lauf = (id, aend = {}, bisH = 8, wahl) => {
  const L = CM.szenarien.LEVEL.find(l => l.id === id), def = CM.anlagen.baue(L.anlage, wahl || L.referenzWahl || {});
  const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.referenz), aend));
  sim.lauf(sim.tStart + bisH * 3600);
  return sim;
};

test('NH₃: Dampfdruck und Verdampfungsenthalpie wie in Tabellenwerken', () => {
  const S = CM.stoff('R717');
  nahe(S.pTau(-33.33), 1.013, 0.01, 'Siedepunkt bei Normaldruck');
  nahe(S.pTau(-10), 2.91, 0.02, 'p(−10 °C)');
  nahe(S.pTau(35), 13.5, 0.05, 'p(35 °C)');
  nahe(S.hv(S.pTau(-10)) - S.hl(S.pTau(-10)), 1296, 5, 'r(−10 °C)');
  const hfkw = CM.stoff('R448A'), r = m => m.hv(m.pTau(-10)) - m.hl(m.pTau(-10));
  assert.ok(r(S) / r(hfkw) > 5 && r(S) / r(hfkw) < 8, 'rund 6-mal so viel wie HFKW');
});

test('Umkehrung der Gastabelle ist exakt (Temperatur aus Enthalpie)', () => {
  for (const m of ['R744', 'R513A', 'R448A', 'R290', 'R717']) {
    const S = CM.stoff(m);
    for (let t0 = -40; t0 <= 0; t0 += 8) for (const sh of [1, 7, 22]) { const p = S.pTau(t0); nahe(S.tDampfVonH(p, S.hDampf(p, t0 + sh)), t0 + sh, 1e-6, `${m} ${t0} °C + ${sh} K`); }
  }
});

test('Feuchtkugeltemperatur wie im h,x-Diagramm', () => {
  const f = CM.szenarien.feuchtkugel;
  nahe(f(20, 0.5), 13.8, 0.6, '20 °C, 50 %'); nahe(f(32, 0.4), 21.7, 0.7, '32 °C, 40 %'); nahe(f(35, 0.3), 21.4, 0.8, '35 °C, 30 %');
  nahe(f(10, 0.99), 10, 0.3, 'gesättigt'); assert.ok(f(-5, 0.8) <= -5);
});

test('Optimaler CO₂-Hochdruck folgt der Korrelation von Liao (± 5 bar)', () => {
  // p_opt = (2,778 − 0,0157·t0)·tGK + (0,381·t0 − 9,34)
  const sim = lauf('L7', {}, 12), gefunden = [];
  for (let i = 0; i < 30; i++) { sim.lauf(sim.t + 600); const z = sim.zustand(), t0 = z.kreise[0].t0, tGK = z.hd.tGK; if (z.hd.pOpt && tGK > 32) gefunden.push([z.hd.pOpt, (2.778 - 0.0157 * t0) * tGK + (0.381 * t0 - 9.34)]); }
  assert.ok(gefunden.length > 5, 'transkritischer Betrieb erreicht');
  for (const [ist, liao] of gefunden) nahe(ist, liao, 5, 'p_opt');
});

test('Leistungszahlen im üblichen Bereich', () => {
  const cop = (id, h, aend) => { const s = lauf(id, aend, h); return CM.bewertung.kennzahlen(s).cop; };
  const nh3 = cop('L14', 14), zwei = cop('L15', 14), winter = cop('L6', 10);
  assert.ok(nh3 > 3.5 && nh3 < 6, `NH₃ −8/25 °C: ${nh3.toFixed(2)}`);
  assert.ok(zwei > 2.4 && zwei < 4, `NH₃ zweistufig: ${zwei.toFixed(2)}`);
  assert.ok(winter > 2.8 && winter < 5.5, `CO₂-Booster im Winter: ${winter.toFixed(2)}`);
});

test('NH₃-Schraube: Öleinspritzung hält das Druckgas unter 100 °C, zu wenig Umlauf kostet Verdampferleistung', () => {
  const s = lauf('L14', {}, 14); assert.ok(s.zustand().kreise[0].t2 < 100);
  const q = n => { const x = lauf('L14', { kreise: { NK: { umlauf: n } } }, 0.2), k = x.zustand().ks.find(k => k.F > 0.05); for (let i = 0; i < 40; i++) x.lauf(x.t + 60); return Math.max(...x.zustand().ks.map(k => k.F)); };
  assert.ok(q(1.25) < 0.7, 'Benetzung bei 1,25-fachem Umlauf'); assert.ok(q(3.5) > 0.93, 'Benetzung bei 3,5-fachem Umlauf');
});

test('Hochdruckentlastung verhindert HD-Abschaltungen beim Wasserausfall', () => {
  const ohne = lauf('L16', { hd: { entlast: 0 } }, 12.5), mit = lauf('L16', {}, 12.5);
  assert.ok((ohne.st.alarme.hd || 0) > 0, 'ohne Entlastung schaltet die Anlage ab'); assert.equal(mit.st.alarme.hd || 0, 0);
});

test('Saugdruckschiebung hebt den Sollwert nur, solange die Kühlstellen ihre Temperatur halten', () => {
  const s = lauf('L12', {}, 14); let max = 0;
  for (let i = 0; i < 20; i++) { s.lauf(s.t + 1200); max = Math.max(max, s.zustand().kreise[0].schOff); }
  assert.ok(max > 0.5 && max <= 3, `Anhebung ${max.toFixed(2)} K`);
  for (const k of CM.bewertung.kennzahlen(s).ks) assert.ok(k.kritH === 0, k.name);
});
