// Inhalte: Geschichte, Akte, Bonusziele, Fachwissen, Fehlerkatalog, Übersichten, Offline-Liste
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CM } from './lade.mjs';

const { LEVEL } = CM.szenarien, ST = CM.stoerungen, SY = CM.story;

test('Akte enthalten jeden Einsatz genau einmal und in Reihenfolge', () => {
  assert.deepEqual(SY.AKTE.flatMap(a => a.level), LEVEL.map(l => l.id));
  LEVEL.forEach((l, i) => assert.equal(l.kapitel, i + 1));
});

test('Szenen: gültige Figuren, jeder Einsatz hat ein Nachspiel, jede Figur ein Porträt', () => {
  for (const [id, s] of Object.entries(SY.SZENEN)) { assert.ok(s.titel && s.zeilen.length, id); for (const [wer, text] of s.zeilen) assert.ok(SY.FIGUREN[wer] && text.length < 260, `${id}: ${wer} ${text.length} Zeichen`); }
  for (const l of LEVEL) assert.ok(SY.SZENEN[l.id + '.nach'], l.id);
  for (const f of Object.keys(SY.FIGUREN)) assert.match(SY.portrait(f), /^<svg.*<\/svg>$/s);
});

test('Einsätze: Fachwissen, Bonusziele und Referenzschlüssel sind gültig', () => {
  for (const l of LEVEL) {
    for (const w of l.wissen) assert.ok(CM.WISSEN[w], `${l.id}: ${w}`);
    assert.equal(l.bonus.length, 3, l.id); for (const b of l.bonus) assert.ok(CM.bewertung.bonusText(b).length > 10);
    // Referenz und Werk dürfen nur Parameter setzen, die der Regler auch anbietet
    const def = CM.anlagen.baue(l.anlage, l.referenzWahl || {}), keys = new Set(CM.anlagen.parameterGruppen(def).flatMap(g => g.felder).map(f => f.key));
    const pruefe = (o, pre) => { for (const [k, v] of Object.entries(o)) { if (v && typeof v === 'object') pruefe(v, pre + k + '.'); else if (/^(kreise|ks|ej|system)\./.test(pre + k) && !/PV\./.test(pre)) assert.ok(keys.has(pre + k) || /abtauEnde|start|tdBegr/.test(k), `${l.id}: ${pre + k}`); } };
    pruefe(l.referenz, ''); pruefe(l.werk, '');
    for (const e of l.szenario.ereignisse) { assert.ok(CM.szenarien.EREIGNISSE[e.typ], e.typ); for (const k of Object.keys(e.aender || {})) assert.ok(keys.has(k), `${l.id}: Fernzugriff ändert ${k}`); }
  }
});

test('Bonusziele zählen nur bei bestandener Abnahme', () => {
  const erg = { bestanden: true, verhaeltnis: 0.9, kennzahlen: { alarme: { strom: 2 }, wasser: 1, kreise: [], pelSpitze: 1, ks: [] } }, sim = { st: { nachSpiel: 0 }, meldungen: [] };
  const L = { bonus: [['alarmfrei'], ['kosten', 0.95], ['parameter', 3]] };
  assert.deepEqual(CM.bewertung.bonus(L, erg, sim, 5).map(b => b.ok), [true, true, false]);
  assert.deepEqual(CM.bewertung.bonus(L, { ...erg, bestanden: false }, sim, 1).map(b => b.ok), [false, false, false]);
});

test('Fehlerkatalog: Beweiswerkzeuge gibt es für jede betroffene Anlage, Zufallsfälle sind gültig', () => {
  for (const [id, f] of Object.entries(ST.FEHLER)) for (const typ of f.typen) for (const w of f.beweis) assert.ok(ST.WERKZEUGE[w].typen.includes(typ), `${id}: ${w} fehlt für ${typ}`);
  assert.equal(new Set(ST.FAELLE.map(f => f.fehler)).size, 14 + 0, 'die Fälle decken 14 verschiedene Fehler ab');
  for (let s = 1; s < 200; s++) { const f = ST.zufallsFall(s * 31, s % 9), L = ST.einsatz(f), def = CM.anlagen.baue(L.anlage, {}); assert.ok(ST.kandidaten(def).some(k => k.id === f.fehler), f.fehler); assert.equal(!!f.ziel, !!ST.FEHLER[f.fehler].ks, f.fehler); assert.deepEqual(ST.zufallsFall(s * 31, s % 9), f, 'wiederholbar'); }
});

test('Übersichten: Kampagne, Notrufe, Wetter und Laufbahn als HTML', () => {
  const profil = { level: { L1: { punkte: 90, sterne: 3, bestanden: true, bonus: [true, false, true] } }, faelle: { S1: { punkte: 88, sterne: 3, geloest: true } }, serieRekord: 2 };
  const k = CM.uiKarten.kampagneHtml(LEVEL, profil, i => i < 2);
  assert.equal((k.match(/data-level=/g) || []).length, 16); assert.equal((k.match(/ disabled/g) || []).length, 14); assert.match(k, /Nächster Einsatz/);
  assert.match(CM.uiKarten.notrufeHtml(profil, () => true), /Verflüssiger verschmutzt/);
  assert.match(CM.uiKarten.wetterHtml(LEVEL[13]), /Feuchtkugel/); assert.doesNotMatch(CM.uiKarten.wetterHtml(LEVEL[0]), /Feuchtkugel/);
  assert.doesNotMatch(CM.uiKarten.wetterHtml(LEVEL[11]), /🛰/, 'geheime Ereignisse werden nicht verraten');
  const l = SY.laufbahn(profil); assert.equal(l.punkte, 90 + 88 + 20 + 20); assert.equal(l.titel, 'Gesellenbrief');
});

test('Service Worker kennt alle Skripte der App', () => {
  const lies = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), sw = lies('sw.js');
  for (const [, s] of lies('index.html').matchAll(/<script src="([^"]+)"/g)) assert.ok(sw.includes(`'${s}'`), `${s} fehlt in sw.js`);
});
