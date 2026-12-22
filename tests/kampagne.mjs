// Gemeinsame Kampagnen-Prüfung, verteilt auf mehrere Testdateien (kampagne-*.test.mjs),
// damit node --test die zehn 24-h-Läufe parallel in eigenen Prozessen rechnet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';

export const LEVEL = CM.szenarien.LEVEL;
export { CM };
const refs = new Map();
/** Referenzlauf (Planungsbüro) eines Levels, je Prozess nur einmal gerechnet */
export function referenz(L) {
  if (!refs.has(L.id)) { const r = CM.bewertung.referenzSim(L); r.lauf(r.tEnde); refs.set(L.id, r); }
  return refs.get(L.id);
}

/** Referenz muss stabil bestehen, die Werkseinstellung muss durchfallen */
export function pruefeLevel(id) {
  const L = LEVEL.find(l => l.id === id);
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

/** Falsche Komponenten lassen sich auch mit den Referenzeinstellungen nicht wegregeln */
export function pruefeFalscheKomponenten(id, titel, wahl) {
  const L = LEVEL.find(l => l.id === id);
  test(`${id}: ${titel}`, () => {
    const def = CM.anlagen.baue(L.anlage, wahl(L));
    const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.referenz));
    sim.lauf(sim.tEnde);
    const b = CM.bewertung.bewerte(sim, referenz(L));
    assert.ok(!b.bestanden, `bestanden mit ${b.punkte} P`);
  });
}

/** Eine abweichende Einstellung gegenüber der Referenz verteuert den Betrieb um mindestens den Faktor von (und höchstens bis) */
export function pruefeSchlechter(id, titel, aenderung, von, bis = Infinity) {
  const L = LEVEL.find(l => l.id === id);
  test(`${id}: ${titel}`, () => {
    const def = CM.anlagen.baue(L.anlage, L.referenzWahl || {});
    const sim = CM.sim.erstelle(def, L.szenario, CM.anlagen.mische(CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L.referenz), aenderung));
    sim.lauf(sim.tEnde);
    const v = CM.bewertung.bewerte(sim, referenz(L)).verhaeltnis;
    assert.ok(v >= von && v <= bis, `Kostenverhältnis ${v.toFixed(3)}`);
  });
}
