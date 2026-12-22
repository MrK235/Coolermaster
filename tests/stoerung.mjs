// Gemeinsame Prüfung der Störungsfälle, verteilt auf stoerung-*.test.mjs (rechnet parallel)
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';
export { CM };
export const ST = CM.stoerungen;

/** Jeder Fall: Beweis-Werkzeug schlägt an, unbeteiligte Werkzeuge nicht; richtige Diagnose besteht, Raten fällt durch */
export function pruefeFall(fall) {
  test(`${fall.id} ${fall.titel}: ${fall.fehler} ist eindeutig messbar und lösbar`, () => {
    const L = ST.einsatz(fall), F = ST.FEHLER[fall.fehler], erlaubt = [...F.beweis, ...(F.neben || [])];
    const a = ST.starte(L);
    assert.equal(a.sim.st.fatal, null, 'bei der Ankunft ist noch nichts verloren');
    for (const id of F.beweis) assert.ok(ST.messe(a, id, a.ks).auff, `${id} zeigt den Fehler`);
    ST.diagnose(a, fall.fehler);
    const e = ST.bewerte(a);
    assert.ok(a.geloest && e.bestanden, `direkt gelöst: ${e.punkte} P`);
    assert.equal(ST.diagnose(a, fall.fehler), null, 'nach der Lösung keine weitere Diagnose');

    const b = ST.starte(L);
    for (const w of ST.werkzeuge(b.def)) if (!erlaubt.includes(w.id)) { const m = ST.messe(b, w.id, b.ks); assert.ok(!m.auff, `${w.id} schlägt fälschlich an: ${m.text}`); }

    const c = ST.starte(L), falsch = ST.kandidaten(c.def).map(k => k.id).filter(id => id !== fall.fehler);
    ST.diagnose(c, falsch[0]); ST.diagnose(c, falsch[1]); ST.diagnose(c, fall.fehler);
    assert.ok(!ST.bewerte(c).bestanden, 'zweimal raten besteht nicht');
  });
}
