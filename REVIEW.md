# Code-Review Coolermaster 0.1.1 (Behebungen in 0.1.2)

Stand: 05.12.2026, Commit `e231e82`. Geprüft wurden alle Quellen in `src/`, `data/`-Lader, `tests/`, `tools/`,
`android/`, `sw.js`, `manifest.webmanifest` und der GitHub-Workflow. Dazu kamen ein Testlauf (`npm test`)
und ein UI/UX-Test im Browser (Handy hoch 375 × 812, Handy quer 915 × 412) mit L1, L5 und L6.

**Ergebnis in Kürze:** Die Simulation ist solide und gut getestet: alle 18 Tests sind grün und laufen in rund 45 s.
Gefunden wurden zwei sichtbare Bedienfehler (Zurück-Schleife, abgeschnittene 1200×-Taste), mehrere kleinere
Logik- und Anzeigefehler und einige Unstimmigkeiten in der Doku. Die Doku ist in README und KONZEPT korrigiert,
der Code ist unverändert.

Die Schwere ist **hoch** (stört die Bedienung spürbar oder verfälscht das Ergebnis), **mittel** (falsche Anzeige
oder falsches Verhalten in Randfällen) oder **gering** (Kosmetik, Wartbarkeit).

---

## Stand der Abarbeitung

Alle Fehler (F1–F15), alle UI/UX-Befunde (U1–U9) und alle Verbesserungsvorschläge (V1–V9) sind erledigt.
Alle 24 Tests sind grün, die ganze Suite läuft in rund 12 s statt 45 s. Der Browser-Rauchtest lief auf dem
GitHub-Runner erfolgreich (Release 0.1.2) und ist dort jetzt blockierend (`CM_BROWSER_PFLICHT=1`, fehlender Firefox = Fehler).

### Restliche Kleinfehler (dritter Nachtrag)

| Nr. | Behebung |
|---|---|
| F8 | `esc()` maskiert auch `'` (zentral als `CM.esc` in `format.js`, ebenso im Fließbild). |
| F9 | toter Code entfernt (mit F3) |
| F10 | `aktualisiere()` wird ohne Argument aufgerufen. |
| F11 | doppelter Kommentar entfernt |
| F12 | `icon-maskable-512.png` und alle neuen Module stehen in der Offline-Liste, Cache-Version `v6`. |
| F13 | siehe V7 |
| F14 | log p,h zeigt im Stillstand „⏸ Verdichter stehen – letzter Kreisprozess“. |
| neu | Der kopierte Protokolltext enthielt HTML-Entitäten (`&amp;`), weil `zeigeWert` maskiert hat. Klartext und HTML sind jetzt getrennt (`wertText` + `esc`). |

### Verbesserungsvorschläge V1–V9

| Nr. | Umsetzung |
|---|---|
| V1 Navigation | mit F1 erledigt; zusätzlich führt Zurück aus dem Abnahmeprotokoll zur Übersicht (U6) |
| V2 Zeitraffer | mit F4 erledigt |
| V3 Meldesperre | mit F5 erledigt |
| V4 Formatierung | `src/format.js` bündelt `CM.zahl`, `CM.de`, `CM.esc`, `CM.sterneText`; `fmtH` rundet korrekt |
| V5 Version | mit F7 erledigt (`src/version.js` + Test) |
| V6 UI-Tests | `tests/ui.test.mjs` prüft Format, Reglermaske und Protokoll ohne Browser. `tests/browser.test.mjs` startet Firefox headless ohne zusätzliche Abhängigkeiten und lässt `tests/smoke.html` die App in 360 px Breite durchspielen: 25 Prüfungen zu Navigation, Pausenhinweis, Tempoleiste, Zeitraffer, Reitern, Stepper, Abnahme, Zurück und Bestätigungsblatt, dazu keine Skriptfehler. Gegenprobe: Mit wieder eingebautem F1 schlägt der Test fehl. |
| V7 Release-Signatur | Der Workflow nutzt die Secrets `CM_KEYSTORE_B64`, `CM_KS_PASS` und `CM_KS_ALIAS`, falls vorhanden, und legt `apk-info.json` ab. Die Einstellungsseite kennzeichnet eine debug-signierte APK als Test-APK. Die APK in `dist/` habe ich nicht gelöscht: Ob sie im Repo bleiben soll, entscheidest du. |
| V8 Testlaufzeit | Je Einsatz eine Datei `tests/kampagne-L*.test.mjs` (gemeinsame Prüfung in `kampagne.mjs`). `node --test` rechnet die Tagesläufe parallel: 45 s → 12 s bei 24 Kernen, auf 4 Kernen entsprechend weniger Gewinn. |
| V9 app.js aufteilen | Reglermaske nach `src/ui-regler.js`, Abnahmeprotokoll nach `src/ui-protokoll.js`, beides reine Funktionen und dadurch testbar. `app.js` behält Navigation, Zustand, Hauptschleife und Ereignisse (660 → 602 Zeilen). |

## Behoben (Nachtrag)

F1 bis F7 sind behoben, alle 19 Tests sind grün (neu: `tests/version.test.mjs`).

| Nr. | Behebung |
|---|---|
| F1 | Zurück-Knopf der Komponentenauswahl nutzt `data-nav="zurueck"` (`index.html`). Im Browser bestätigt: Auswahl → Briefing → Kampagne. |
| F2 | Unter 420 px Breite dürfen die Tempotasten schrumpfen (`style.css`). Bei 360 px endet die 1200×-Taste bei 352 px und der Text passt hinein. |
| F3 | Der Countdown rundet erst auf ganze Minuten und teilt dann. Dasselbe gilt für `fmtH`. „0:60“ kann nicht mehr entstehen. |
| F4 | Je Bild werden bis 0,5 s Echtzeit nachgeholt, das Rechenbudget wächst mit dem Bildabstand (14–60 ms). |
| F5 | `melde()` ignoriert den Vorlauf vollständig und setzt dort keine Sperre mehr. |
| F6 | Der Hinweis nennt jetzt den Messbereich der Ware und das Sollband getrennt. |
| F7 | Neue `src/version.js` (`CM.VERSION`) ist die einzige Quelle für die Anzeige. Ein Test prüft die Übereinstimmung mit `package.json` und `AndroidManifest.xml`. Die Service-Worker-Cache-Version ist auf `v3` erhöht. |

### UI/UX U1–U9 (zweiter Nachtrag)

| Nr. | Behebung |
|---|---|
| U1 | mit F2 erledigt |
| U2 | Neue `src/format.js` mit `CM.zahl(v, d)` (feste Stellen, Komma) und `CM.de(text)` (Dezimalpunkt zwischen Ziffern → Komma). Umgestellt sind KPI-Leiste, Fließbild, log p,h, Trend-Achsen und -Legende, Meldungen, Toasts, Abnahmeprotokoll und kopierter Protokolltext. Eingabefelder bleiben bei `type=number`. |
| U3 | Der „i“-Knopf bleibt optisch 24 px groß, hat aber über `::before` eine Tippfläche von 44 × 44 px. |
| U4 | Der Toast ist schmaler, sitzt direkt über der Tab-Leiste und schließt beim Antippen. Der Start-Toast ist entfallen (siehe U7). |
| U5 | Handy quer (Höhe ≤ 500 px): Kopf, KPI-Leiste, Banner und Tab-Leiste sind kompakt, die Tabs zeigen nur Icons. Die Inhaltsfläche wächst bei 915 × 412 von etwa 170 auf 289 px. |
| U6 | Das Abnahmeprotokoll hat ‹ im Kopf. Zurück (auch Android/Browser) führt zur Kampagne bzw. zum freien Szenario. |
| U7 | Beim Start steht im Ereignisbanner „⏸ Anlage in Werkseinstellung, Simulation pausiert – …“, und die Tempotasten pulsieren, bis ein Tempo gewählt ist (mit `prefers-reduced-motion` ohne Animation). Später zeigt eine Pause „⏸ Simulation pausiert“. |
| U8 | mit F6 erledigt |
| U9 | Eigenes Bestätigungsblatt statt `confirm()`. „Abbrechen“ behält den Fortschritt (im Browser geprüft). |

### Neu gefunden beim Test

| Nr. | Schwere | Stelle | Fehler |
|---|---|---|---|
| F15 | mittel | `src/sim.js` (`hochdruckCO2`, `verdichterRechnen`) | **Negative elektrische Leistung im CO₂-Booster.** In L6 mit Werkseinstellung (Gaskühler-Minimum −5 °C, HD-Minimum 33 bar) fällt der Hochdruck unter den MT-Saugdruck (36 gegen 43,7 bar abs., t₀ MT +8,8 °C). Die Verdichtungsarbeit wird dann negativ, und die KPI zeigt „el. Leistung −1,5 kW“. Energie und Kosten werden dadurch zu niedrig bewertet. **Behoben:** Der Hochdruck wird mindestens auf MT-Saugdruck + 1 bar begrenzt (Druckausgleich über die Verdichter). Der Verdichter rechnet mit mindestens 1 % Druckanstieg, und die Verdichtungsarbeit wird nie negativ. Über den ganzen L6-Tag mit Werkseinstellung liegt die el. Leistung jetzt bei mindestens 0,2 kW. Ein neuer Test in `tests/sim.test.mjs` schlägt ohne die Behebung fehl. Alle 20 Tests sind grün, und alle Referenzläufe bestehen weiter. |

## 1. Fehler

| Nr. | Schwere | Stelle | Fehler | Nachweis |
|---|---|---|---|---|
| F1 | hoch | `index.html:58`, `src/app.js:30–50` | **Zurück-Schleife Briefing ↔ Komponenten.** Der Zurück-Knopf der Komponentenauswahl nutzt `data-nav="briefing"`, also `zeige('briefing')` mit `merken = true`. Dadurch landet „auswahl“ im Verlauf, und der Zurück-Knopf im Briefing führt wieder zur Auswahl. Man kommt aus L5/L10 und dem freien Szenario nur über den Android-Zurück-Knopf oder einen Neustart heraus. `S.verlauf` und `history` wachsen bei jedem Wechsel. | Im Browser nachgestellt: Kampagne → Briefing L5 → Komponenten → ‹ → ‹ → wieder Komponenten (Endlosschleife). |
| F2 | hoch | `src/style.css` (Spielkopf), `src/app.js:193` | **1200×-Taste auf dem Handy nicht erreichbar.** Bei 375 px Breite ragt die Tempoleiste 21 px über den Rand, bei 360 px noch weiter. Die Taste ist abgeschnitten und nicht antippbar. | `.spielkopf` ist 396 px breit, rechte Kante der Taste bei 396 px, Viewport 375 px. |
| F3 | mittel | `src/app.js:484` | **Countdown zeigt „In 0:60 h“.** `Math.floor` für die Stunden und `Math.round` für die Minuten passen nicht zusammen. Zwischen 59,5 und 60 min vor einem Ereignis steht „0:60“. Dasselbe Muster steckt in `fmtH` (`szenarien.js:262`), dort wirkt es aber nur bei krummen Startzeiten. | Bei L1 und 08:00:18 Uhr zeigt das Banner „🚚 In 0:60 h: Warenanlieferung“. |
| F4 | mittel | `src/app.js:431–436` | **Zeitraffer bei niedriger Bildrate zu langsam.** `dtReal` ist je Bild auf 0,1 s begrenzt. Unter 10 fps (schwaches Handy, Stromsparmodus, verdeckter Tab) läuft die Simulation langsamer als angezeigt. | Bei 2,3 fps im Test-Browser kam 300× real nur auf etwa 57×. |
| F5 | mittel | `src/sim.js:99–107` | **Meldungen aus dem Vorlauf unterdrücken echte Alarme.** `melde()` setzt die 600-s-Sperre `aktiv[code]` auch während des 60-min-Vorlaufs vor `tStart`, wo nichts gemeldet und gezählt wird. Ein Alarm, der kurz vor dem Start ausgelöst hat, fehlt danach bis zu 10 min in Meldungen und Bewertung. | Code-Analyse. |
| F6 | mittel | `src/bewertung.js:49` | **Irreführender Hinweistext.** „Temperatur im Mittel 0.4 K außerhalb des Sollbands (2.9 … 5.0 °C)“: In der Klammer steht der gemessene Min/Max-Bereich der Ware, nicht das Sollband. | Abnahmeprotokoll L1 mit Werkseinstellung. |
| F7 | gering | `src/app.js:644` | Die Versionsanzeige in den Einstellungen ist fest auf „0.1.0“ gesetzt, Paket und APK sind aber 0.1.1. | Code. |
| F8 | gering | `src/app.js:6` | `esc()` maskiert kein `'`. Heute ohne Folgen, weil alle Attribute doppelte Anführungszeichen haben. Es ist aber eine Stolperfalle. | Code. |
| F9 | gering | `src/app.js:482, 485` | Toter Code: `hRel` wird berechnet und mit `void hRel;` verworfen. | Code. |
| F10 | gering | `src/app.js:208, 454` | `aktualisiere(true/false)` wird mit einem Argument aufgerufen, die Funktion nimmt aber keins. | Code. |
| F11 | gering | `src/sim.js:270–271` | Doppelter Kommentar „nasser Verdampferaustritt“. | Code. |
| F12 | gering | `sw.js:3` | `icons/icon-maskable-512.png` fehlt in der Offline-Liste. Die Cache-Version (`coolermaster-v2`) hängt nicht an der App-Version, deshalb muss sie bei jeder Änderung von Hand erhöht werden. Wegen „Netz zuerst“ ist das unkritisch. | Code. |
| F13 | gering | `.github/workflows/pages.yml` | Der Workflow baut die APK ohne `CM_KEYSTORE`. Die APK auf GitHub Pages ist damit **immer mit dem öffentlichen Debug-Schlüssel signiert**, und jeder kann eine „Update“-APK mit derselben Signatur bauen. Die README behauptete außerdem, die APK komme aus `dist/`. | Workflow und `build-apk.sh`. |
| F14 | gering | `src/app.js:288` / `src/diagramm.js` | Das log p,h-Diagramm zeigt im Verdichterstillstand den letzten Kreisprozess weiter an, ohne Hinweis auf „Stillstand“. | L1 um 08:00, el. Leistung 0 kW, Kreisprozess sichtbar. |

## 2. UI/UX-Befunde

| Nr. | Bereich | Beobachtung | Vorschlag |
|---|---|---|---|
| U1 | Spielkopf | siehe F2 | Tempoleiste umbrechen oder Tasten verkleinern; alternativ 1200× nur im Querformat anzeigen oder die Leiste waagrecht scrollbar machen. |
| U2 | Zahlenformat | Alle Werte stehen mit Dezimalpunkt („2.26“, „9.8 °C“), obwohl die App komplett deutsch ist. | Zentrale Formatfunktion mit `toLocaleString('de-DE', …)` oder Komma-Ersatz. |
| U3 | Tippziele | Die „i“-Hilfeknöpfe sind 24 × 24 px groß, empfohlen sind mindestens 44 × 44 px. | Klickfläche per Padding vergrößern, Symbol klein lassen. |
| U4 | Toast | Der Start-Toast „Anlage steht in Werkseinstellung …“ liegt mitten über den Reglerfeldern und deckt den Stepper 3,2 s lang ab. Alarm-Toasts im Querformat liegen über den Trends. | Toast über der Tab-Leiste verankern, schmaler machen, antippbar zum Schließen. |
| U5 | Querformat Handy | Bei 412 px Höhe bleiben für Trends und Regler nur etwa 170 px Inhaltshöhe, weil KPI-Leiste, Banner und Tab-Leiste viel Platz belegen. | KPI-Leiste im Querformat einzeilig und kompakter, Tab-Leiste niedriger (nur Icons). |
| U6 | Abnahme | Der Bildschirm „Abnahmeprotokoll“ hat keinen Zurück-Knopf im Kopf. Der Browser-Zurück-Knopf führt zum Start. | Bewusst so? Dann reicht der Fußbereich. Sonst ‹ zur Übersicht ergänzen. |
| U7 | Start eines Einsatzes | Die Simulation startet pausiert, und als einziger Hinweis dient der Toast. Wer ihn übersieht, wartet vor einem stehenden Bild. | ▶-Taste beim Start hervorheben (Pulsieren) oder eine Zeile „Pausiert – ▶ zum Start“ im Ereignisbanner. |
| U8 | Hinweis im Protokoll | siehe F6 | „Ware 2,9 … 5,0 °C, Sollband 0 … 4 °C“ ausgeben. |
| U9 | Fortschritt zurücksetzen | `confirm()` ist in der WebView optisch ein Fremdkörper. | Eigenes Bestätigungsblatt (`oeffneBlatt`). |

## 3. Verbesserungsvorschläge (Code)

1. **Navigation vereinfachen:** Statt `data-nav="briefing"` einen echten Zurück-Schritt (`zurueck()`) verwenden.
   `S.verlauf` als Stapel ohne Duplikate führen und `history` nur beim Wechsel in tiefere Ebenen erweitern (behebt F1).
2. **Zeitraffer-Taktgeber:** `dtReal` auf 0,25–0,5 s begrenzen und das Budget je Bild an die Bildrate anpassen,
   sonst das tatsächliche Tempo in der Uhrzeile anzeigen (F4).
3. **Meldesperre erst ab `tStart`:** In `melde()` den Zeitstempel `aktiv[code]` nur setzen, wenn `jetzt >= tStart` (F5).
4. **Formatierung bündeln:** `f0/f1/fmtP/fmtH/fmtZeit` in ein Modul mit deutscher Zahlendarstellung und
   korrekter Minutenrundung zusammenführen (F3, U2).
5. **Versionsnummer zentral:** Version aus einer Quelle lesen (z. B. `CM.VERSION` in einer kleinen `src/version.js`,
   die `build-apk.sh` und `package.json` gegenprüft) – behebt F7 und hilft beim Cache-Namen im Service Worker (F12).
6. **UI-Tests:** Es gibt nur Simulationstests. Ein kleiner Rauchtest (z. B. jsdom oder Playwright) für Navigation,
   Start, Vorspulen und Abnahme hätte F1 und F2 gefunden.
7. **Release-Signatur in CI:** `CM_KEYSTORE`/`CM_KS_PASS` als GitHub-Secrets hinterlegen und im Workflow übergeben,
   oder auf der Seite deutlich „Test-APK (Debug-Signatur)“ anzeigen (F13). `dist/*.apk` muss dann nicht mehr im Repo liegen.
8. **Testlaufzeit:** Die zehn Referenzläufe dominieren die 45 s. Die Ergebnisse ließen sich je Level cachen,
   oder ein schneller Teil der Tests könnte ohne volle 24 h auskommen.
9. **app.js aufteilen:** 660 Zeilen mit Navigation, Reglern, Hauptschleife und Protokoll sind schwer zu warten.
   Eine Aufteilung (z. B. `nav.js`, `regler.js`, `protokoll.js`) bleibt ohne Build-Schritt möglich.

## 4. Was gut ist

- Saubere Trennung von Simulation (`sim.js`, ohne DOM) und Oberfläche. Die Simulation ist deterministisch über
  den Seed und damit testbar.
- Die Tests prüfen die Spielidee: Die Referenz besteht, die Werkseinstellung fällt durch, falsche Komponenten lassen sich nicht wegregeln.
- Die Android-Hülle ist schlank und sicher konfiguriert (kein Universal-File-Zugriff, nur eigene Assets).
- Der lokale Server ist gegen Path-Traversal abgesichert und lauscht nur auf 127.0.0.1.
- Die Trends sind durchdacht: Min/Max-Verdichtung je Pixel, Soll gestrichelt, Fadenkreuz nur bei Tipp, eigene Achse für die Stufen.

## 5. Korrigierte Dokumentation

- **KONZEPT.md:** In der Kampagnentabelle stimmten die Anlagen von Einsatz 1 und 2 nicht. Beide sind
  Einzelanlagen mit Verflüssigungssatz und je einer Kühlzelle, kein Verbund. Ergänzt wurden die Basis des
  freien Booster-Szenarios (mit Parallelverdichter), die genauen Abbruchgründe, die Kopplung von Energie- und
  Warenteil, der Sicherheitsabzug und die Lage der Außentemperatur im Trend.
- **README.md:** Testdauer, vollständige Dateiliste (`wissen.js`, `sw.js`, `manifest.webmanifest`, `tests/`,
  `dist/`, Workflow), richtige Herkunft und Signatur der APK auf GitHub Pages, Verweis auf dieses Review.
