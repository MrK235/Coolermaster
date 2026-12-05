# Coolermaster

Inbetriebnahme-Simulator und Lernspiel für Kältetechnik: Kälteanlagen einregeln – von der Kühlzelle über Verbund
und Kaltwassersatz bis zum transkritischen CO₂-Booster mit Parallelverdichtung, Unterkühler und Wärmerückgewinnung.
Mobile-optimierte PWA und Android-App. Das ausführliche Konzept steht in [KONZEPT.md](KONZEPT.md).

## Starten

```bash
npm run serve          # http://localhost:4180 – im Handy-Browser „Zum Startbildschirm hinzufügen“ für die PWA
npm test               # alle Tests (~15 s auf einem Mehrkern-Rechner), inkl. Browser-Rauchtest mit Firefox headless
```

Keine Abhängigkeiten, kein Build-Schritt. `index.html` lädt die Skripte aus `data/` und `src/` direkt.

Der Browser-Rauchtest (`tests/browser.test.mjs`) startet Firefox headless, steuert die App über `tests/smoke.html`
in einem 360 px breiten Rahmen und prüft Navigation, Spielstart, Zeitraffer, Reiter, Regler und Abnahme.
Ohne Firefox wird er übersprungen, mit `CM_KEIN_BROWSER=1` lässt er sich abschalten. In CI ist `CM_BROWSER_PFLICHT=1`
gesetzt: Dort blockiert ein Fehler die Veröffentlichung, und ein fehlender Firefox zählt als Fehler. `tests/smoke.html` kann man auch
von Hand öffnen (`npm run serve`, dann `http://localhost:4180/tests/smoke.html`).

## Android-App

```bash
# Ubuntu/Debian: apt install aapt zipalign apksigner dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
npm run apk            # → dist/Coolermaster-<version>.apk
```

Ohne `CM_KEYSTORE`/`CM_KS_PASS` wird mit dem öffentlichen Debug-Schlüssel (`android/debug.keystore`) signiert – nur zum Testen.
Die Web-App wird per GitHub Actions bei jedem Push auf den Standard-Branch auf GitHub Pages veröffentlicht
(`.github/workflows/pages.yml`, erst nach grünen Tests). Der Workflow baut dabei die APK neu und legt sie als
`Coolermaster.apk` zum Herunterladen ab. Für eine Release-Signatur im Workflow diese Repository-Secrets anlegen:
`CM_KEYSTORE_B64` (Keystore, `base64 -w0 release.jks`), `CM_KS_PASS` und optional `CM_KS_ALIAS` (Standard `coolermaster`).
Fehlen sie, wird mit dem öffentlichen Debug-Schlüssel signiert, und die Einstellungsseite kennzeichnet die APK als
Test-APK (über `apk-info.json`). Die APK in `dist/` ist ein lokal gebauter Stand und wird für Pages nicht verwendet.

## Aufbau

| Datei | Inhalt |
|---|---|
| `data/stoffdaten.js` | CoolProp-Tabellen (R744, R448A, R513A, R290), erzeugt mit `npm run stoffdaten` aus dem RohrRunner-Checkout |
| `src/stoff.js` | Interpolation: Sättigung, Dampf, Flüssigkeit, Verdichtung, Zustand aus p,h |
| `src/anlagen.js` | Komponentenkatalog, Anlagenaufbau, Reglerparameter und Werkseinstellungen, Komponentenauswahl |
| `src/szenarien.js` | Außenklima, Lastprofile, Ereignisse, die 10 Einsätze und das freie Szenario |
| `src/sim.js` | dynamische Anlagensimulation (0,5 s), Regler, Sicherheitsketten, Trends |
| `src/bewertung.js` | Kennzahlen, Kosten, Punkte gegenüber dem Referenzlauf |
| `src/version.js` | App-Version (muss zu `package.json` und `AndroidManifest.xml` passen, wird getestet) |
| `src/format.js` | deutsche Zahlendarstellung und HTML-Maskierung (`CM.zahl`, `CM.de`, `CM.esc`) |
| `src/wissen.js` | Fachwissen-Kurzreferenz (Briefing und Menü „Fachwissen“) |
| `src/trend.js`, `src/fliessbild.js`, `src/diagramm.js` | Live-Trends, Fließbild, log p,h-Diagramm |
| `src/ui-regler.js` | Reglermaske: Felder, Gruppen, Live-Werte (reine Funktionen) |
| `src/ui-protokoll.js` | Abnahmeprotokoll: Parametervergleich, Ergebnisseite, Text zum Teilen (reine Funktionen) |
| `src/app.js`, `src/style.css`, `index.html` | Oberfläche: Navigation, Zustand, Hauptschleife, Ereignisse |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA: Service Worker (Netz zuerst, Cache als Rückfall), Manifest, Icons |
| `tests/` | `node:test`-Tests: Stoffdaten, Simulation, je Einsatz eine Kampagnendatei (`kampagne-L*.test.mjs`, laufen parallel), Oberflächenbausteine, Version, Browser-Rauchtest (`lade.mjs` lädt die Skripte ohne Browser) |
| `android/` | WebView-Hülle (Java), Ressourcen, öffentlicher Debug-Schlüssel |
| `tools/` | Stoffdaten-Generator, Icons, lokaler Server, APK-Build |
| `dist/` | lokal gebaute APK |
| `.github/workflows/pages.yml` | Tests, APK-Build und Veröffentlichung auf GitHub Pages |

Bekannte Fehler und Verbesserungsvorschläge aus dem Code-Review stehen in [REVIEW.md](REVIEW.md).
