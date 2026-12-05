# Coolermaster

Inbetriebnahme-Simulator und Lernspiel für Kältetechnik: Kälteanlagen einregeln – von der Kühlzelle über Verbund
und Kaltwassersatz bis zum transkritischen CO₂-Booster mit Parallelverdichtung, Unterkühler und Wärmerückgewinnung.
Mobile-optimierte PWA und Android-App. Das ausführliche Konzept steht in [KONZEPT.md](KONZEPT.md).

## Starten

```bash
npm run serve          # http://localhost:4180 – im Handy-Browser „Zum Startbildschirm hinzufügen“ für die PWA
npm test               # Stoffdaten-, Simulations- und Bewertungstests (~1 min)
```

Keine Abhängigkeiten, kein Build-Schritt. `index.html` lädt die Skripte aus `data/` und `src/` direkt.

## Android-App

```bash
# Ubuntu/Debian: apt install aapt zipalign apksigner dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
npm run apk            # → dist/Coolermaster-<version>.apk
```

Ohne `CM_KEYSTORE`/`CM_KS_PASS` wird mit dem öffentlichen Debug-Schlüssel (`android/debug.keystore`) signiert – nur zum Testen.
Die Web-App wird per GitHub Actions auf GitHub Pages veröffentlicht (`.github/workflows/pages.yml`), die jeweils neueste APK
aus `dist/` liegt dort als `Coolermaster.apk` zum Herunterladen.

## Aufbau

| Datei | Inhalt |
|---|---|
| `data/stoffdaten.js` | CoolProp-Tabellen (R744, R448A, R513A, R290), erzeugt mit `npm run stoffdaten` aus dem RohrRunner-Checkout |
| `src/stoff.js` | Interpolation: Sättigung, Dampf, Flüssigkeit, Verdichtung, Zustand aus p,h |
| `src/anlagen.js` | Komponentenkatalog, Anlagenaufbau, Reglerparameter und Werkseinstellungen, Komponentenauswahl |
| `src/szenarien.js` | Außenklima, Lastprofile, Ereignisse, die 10 Einsätze und das freie Szenario |
| `src/sim.js` | dynamische Anlagensimulation (0,5 s), Regler, Sicherheitsketten, Trends |
| `src/bewertung.js` | Kennzahlen, Kosten, Punkte gegenüber dem Referenzlauf |
| `src/trend.js`, `src/fliessbild.js`, `src/diagramm.js` | Live-Trends, Fließbild, log p,h-Diagramm |
| `src/app.js`, `src/style.css`, `index.html` | Oberfläche |
| `android/` | WebView-Hülle (Java), Ressourcen |
| `tools/` | Stoffdaten-Generator, Icons, lokaler Server, APK-Build |
