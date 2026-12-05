// Simulation und Bewertung: Referenz (Planungsbüro) muss sauber laufen, Werkseinstellung darf nicht bestehen,
// falsche Komponenten verhindern ein sinnvolles Einregeln.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';

const { LEVEL } = CM.szenarien;
const refs = new Map();
function referenz(L) {
  if (!refs.has(L.id)) { const r = CM.bewertung.referenzSim(L); r.lauf(r.tEnde); refs.set(L.id, r); }
  return refs.get(L.id);
}

for (const L of LEVEL) {
  test(`${L.id} ${L.titel}: Referenz stabil, Werkseinstellung fällt durch`, () => {
    const ref = referenz(L);
    assert.ok(ref.fertig, 'Referenzlauf beendet');
    const br = CM.bewertung.bewerte(ref, ref);
    assert.equal(br.kennzahlen.fatal, null, 'Referenz ohne Abbruch');
    assert.ok(br.punkte >= 85, `Referenz ${br.punkte} P`);

    const def = CM.anlagen.baue(L.anlage, {});
    const w = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.werk));
    w.lauf(w.tEnde);
    const bw = CM.bewertung.bewerte(w, ref);
    assert.ok(!bw.bestanden, `Werkseinstellung ${bw.punkte} P darf nicht bestehen`);
    assert.ok(bw.punkte < br.punkte, 'Referenz besser als Werk');
    for (const t of bw.teile) assert.ok(t.anteil >= 0 && t.anteil <= 1, t.id);
  });
}

test('L5: reines Wasser statt Glykol – der Verdampfer friert, trotz Referenzeinstellungen', () => {
  const L = LEVEL.find(l => l.id === 'L5');
  const def = CM.anlagen.baue(L.anlage, { ...L.referenzWahl, kaelteTraeger: 'wasser' });
  const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.referenz));
  sim.lauf(sim.tEnde);
  const b = CM.bewertung.bewerte(sim, referenz(L));
  assert.ok(!b.bestanden, `bestanden mit ${b.punkte} P`);
});

test('L10: Standardkomponenten mit Referenzeinstellungen bestehen nicht', () => {
  const L = LEVEL.find(l => l.id === 'L10');
  const def = CM.anlagen.baue(L.anlage, {});
  const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.referenz));
  sim.lauf(sim.tEnde);
  const b = CM.bewertung.bewerte(sim, referenz(L));
  assert.ok(!b.bestanden, `bestanden mit ${b.punkte} P`);
});

test('Simulation: Zustand und Trends sind endlich, Parameter wirken sofort', () => {
  const L = LEVEL[0];
  const def = CM.anlagen.baue(L.anlage, {});
  const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.werk));
  sim.lauf(sim.t + 3600);
  const z = sim.zustand();
  for (const k of z.kreise) assert.ok(Number.isFinite(k.t0) && Number.isFinite(k.p0), 'Kreis endlich');
  const t0Vorher = z.kreise[0].t0;
  sim.setParam(`kreise.${z.kreise[0].id}.t0Soll`, -5);
  sim.lauf(sim.t + 3 * 3600);
  assert.ok(sim.zustand().kreise[0].t0 > t0Vorher - 1, 'höherer Sollwert hebt t₀');
  assert.ok(sim.trend.n > 100, 'Trendpunkte aufgezeichnet');
});

test('L6 Werkseinstellung: el. Leistung nie negativ, Hochdruck über dem MT-Saugdruck (F15)', () => {
  const L = LEVEL.find(l => l.id === 'L6');
  const def = CM.anlagen.baue(L.anlage, {});
  const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.werk));
  sim.lauf(sim.t);   // Startzustand nach dem Vorlauf
  for (let i = 0; i < 6 * 60 && !sim.fertig; i++) {
    sim.lauf(sim.t + 60);
    const z = sim.zustand(), mt = z.kreise.find(k => k.id === 'MT');
    assert.ok(z.pel >= 0, `el. Leistung ${z.pel.toFixed(2)} kW um ${(sim.t / 3600).toFixed(2)} h`);
    for (const k of z.kreise) assert.ok(k.pel >= 0, `${k.id}: ${k.pel.toFixed(2)} kW`);
    assert.ok(z.hd.pHD > mt.p0, `Hochdruck ${z.hd.pHD.toFixed(1)} bar nicht über Saugdruck ${mt.p0.toFixed(1)} bar`);
  }
});

test('Freies Szenario: alle Anlagentypen laufen eine Stunde ohne NaN', () => {
  for (const typ of ['einzel', 'tk', 'verbund', 'kws', 'booster']) {
    const L = CM.szenarien.freiesSzenario({ typ, jahreszeit: 'sommer', schwierig: 2, seed: 7 });
    const def = CM.anlagen.baue(L.anlage, {});
    const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.werkseinstellung(def));
    sim.lauf(sim.t + 3600);
    for (const k of sim.zustand().kreise) assert.ok(Number.isFinite(k.p0) && (k.t0 == null || Number.isFinite(k.t0)), `${typ} ${k.id}`);
  }
});
