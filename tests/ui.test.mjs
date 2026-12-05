// Oberflächen-Bausteine ohne Browser: Zahlenformat, Reglermaske, Abnahmeprotokoll
import test from 'node:test';
import assert from 'node:assert/strict';
import { CM } from './lade.mjs';

const L1 = CM.szenarien.LEVEL[0];
const def = CM.anlagen.baue(L1.anlage, {});
const werk = CM.anlagen.mische(CM.anlagen.werkseinstellung(def), L1.werk);

test('Format: Dezimalkomma, Minutenrundung, Maskierung', () => {
  assert.equal(CM.zahl(2.256, 2), '2,26');
  assert.equal(CM.zahl(NaN), '–');
  assert.equal(CM.de('t₀ -7.5 °C, ks.K1.shSoll = 5.5'), 't₀ -7,5 °C, ks.K1.shSoll = 5,5');
  assert.equal(CM.szenarien.fmtH(8.9999), '09:00');
  assert.equal(CM.szenarien.fmtH(23.5), '23:30');
  assert.equal(CM.esc(`<a href='x'>&"`), '&lt;a href=&#39;x&#39;&gt;&amp;&quot;');
});

test('Reglermaske: Fokusgruppen zuerst, geänderte Felder markiert, Raster und Grenzen', () => {
  const gs = CM.anlagen.parameterGruppen(def);
  const sortiert = CM.uiRegler.sortiere(gs, L1.fokus);
  assert.deepEqual(sortiert.slice(0, L1.fokus.length).map(g => g.id), L1.fokus);
  assert.equal(sortiert.length, gs.length);

  const P = CM.anlagen.mische(werk, { kreise: { NK: { t0Soll: -7 } } });
  const f = gs.flatMap(g => g.felder).find(x => x.key === 'kreise.NK.t0Soll');
  const html = CM.uiRegler.feldHtml(f, P, werk);
  assert.match(html, /class="feld geaendert"/);
  assert.match(html, /value="-7"/);           // Eingabefeld mit Dezimalpunkt
  assert.match(html, /\(Werk: -16\)/);
  assert.doesNotMatch(CM.uiRegler.feldHtml(f, werk, werk), /geaendert/);

  assert.equal(CM.uiRegler.rasterWert(f, -7.26), -7.5);  // Schritt 0,5
  assert.equal(CM.uiRegler.rasterWert(f, 99), f.max);
  assert.equal(CM.uiRegler.rasterWert(f, 'abc'), null);
});

test('Abnahmeprotokoll: Änderungen, HTML und Klartext ohne HTML-Entitäten', () => {
  const sim = CM.sim.erstelle(def, L1.szenario, werk);
  sim.setParam('kreise.NK.t0Soll', -7.5);
  sim.lauf(sim.tStart + 2 * 3600);
  const gs = CM.anlagen.parameterGruppen(def);
  const aend = CM.uiProtokoll.aenderungen(gs, sim.P, werk, null);
  assert.ok(aend.some(a => a.f.key === 'kreise.NK.t0Soll' && a.v === -7.5 && a.w === -16));

  const e = CM.bewertung.bewerte(sim, null);
  const html = CM.uiProtokoll.ergebnisHtml({ e, level: L1, def, wahl: {}, aend });
  assert.match(html, /Einstellungen im Vergleich/);
  assert.match(html, /-7,5/);

  const text = CM.uiProtokoll.protokollText({ e, level: L1, def, aend });
  assert.match(text, /^Coolermaster – Abnahmeprotokoll/);
  assert.match(text, /NK Verdampfungstemperatur Soll t₀: -16 → -7,5/);
  assert.doesNotMatch(text, /&amp;|&lt;|&#39;/);
  assert.doesNotMatch(text, /\d\.\d/, 'kein Dezimalpunkt im Protokolltext');
});
