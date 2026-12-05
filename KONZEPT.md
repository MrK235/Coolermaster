# Coolermaster – Konzept

**Inbetriebnahme-Simulator und Lernspiel für Kältetechnik.** Zielgruppe sind Monteure, Servicetechniker und
Inbetriebnahme-Experten, die das Einregeln von Kälteanlagen ohne Risiko für Ware und Anlage üben wollen – von der
einzelnen Kühlzelle bis zum transkritischen CO₂-Booster mit Parallelverdichtung und Wärmerückgewinnung.

Läuft als **PWA** (offline, installierbar) und als **Android-App** (WebView-Hülle, ohne Gradle gebaut).
Optimiert für Smartphones im Hoch- und Querformat.

---

## 1. Spielidee

Jeder Einsatz ist eine Inbetriebnahme: Die Anlage steht in **Werkseinstellung** und läuft schlecht – sie taktet,
die Überhitzung pendelt, die Druckgastemperatur steigt, im Winter fehlt das Druckgefälle oder die Heizung bleibt kalt.
Der Spieler liest das Briefing (Anlage, Kühlstellen, Ziele, angekündigte Ereignisse), wählt ggf. die Komponenten aus,
stellt die Regler ein und lässt dann einen **simulierten Betriebstag (24 h)** ablaufen – im Zeitraffer bis 1200×.
Während des Laufs darf jederzeit nachgeregelt werden, so wie bei einer echten Inbetriebnahme.

Am Ende erstellt das Spiel ein **Abnahmeprotokoll**: Punkte, Sterne, Kennzahlen im Vergleich zum „Planungsbüro“
(eine Referenzeinstellung, die im Hintergrund mit demselben Zufallsstartwert gerechnet wird), Alarme,
Komponentenwahl und eine Gegenüberstellung *Werk – Du – Planer* für jeden geänderten Parameter.
Das Protokoll lässt sich kopieren bzw. in der Android-App über das Teilen-Menü weitergeben.

### Kampagne

| Nr. | Einsatz | Anlage | Lernziel |
|---|---|---|---|
| 1 | Die erste Kühlzelle | Verflüssigungssatz (Scroll am FU), R513A, eine Kühlzelle | t₀, t꜀ gleitend, Überhitzung, Takten |
| 2 | Ventil-Flüsterer | Verflüssigungssatz, R513A, eine Kühlzelle mit übergroßem EEV | EEV-PI-Regler, MSS, Umluftabtauung |
| 3 | Tiefkühlzelle im Hochsommer | TK, R448A | Druckgastemperatur, Verflüssiger, elektr. Abtauung, Druckgasbegrenzung |
| 4 | Der Verbund taktet | NK-Verbund mit FU | neutrale Zone, Stufenverzögerung, FU-Grundlast, Abtausturm |
| 5 | Kaltwassersatz Molkerei | KWS mit Plattenverdampfer | Vorlaufregelung, Frostschutz, Kälteträgerwahl, Ventilgröße |
| 6 | CO₂-Booster im Winter | Booster NK/TK | subkritischer Betrieb, Unterkühlung, Mitteldruck |
| 7 | Transkritisch bei 36 °C | Booster | Hochdruck-Kennlinie, Gaskühler, optimaler Hochdruck |
| 8 | Parallelverdichtung | Booster + PB | PB-Freigabe, MD-Ventil als Reserve, Flashgas |
| 9 | Wärme aus der Kälte | Booster + WRG + IWT | Hochdruckanhebung gegen Gaskosten, Unterkühler vs. Druckgastemperatur |
| 10 | Meisterprüfung | großer Booster | Komponentenauswahl + Hitzetag + Stromausfall + Abtausturm |

Einsätze werden nacheinander freigeschaltet (bestanden = ≥ 70 Punkte ohne Abbruch).
Zusätzlich gibt es das **freie Szenario**: Anlagentyp (Einzelanlage, TK, Verbund, KWS, CO₂-Booster), Jahreszeit,
Schwierigkeit und Startwert wählbar; Ereignisse werden zufällig erzeugt, alle Komponenten sind wählbar.
Anlage, Werkseinstellung und Referenz stammen aus dem passenden Kampagnen-Einsatz (Einzelanlage = 1, TK = 3,
Verbund = 4, KWS = 5, CO₂-Booster = 8, also mit Parallelverdichter); der Betriebstag dauert immer 24 h ab 0 Uhr.

### Ereignisse (Lastwechsel)

Hitzewelle, Kaltfront, Warenanlieferung (warme Ware), Tür offen / Einräumen, Lastsprung, Lüfterausfall am
Verflüssiger/Gaskühler, Stromausfall (Stillstand, Sammlerdruck steigt, Wiederanlauf). Dazu kommen der Tagesgang
der Außentemperatur, das Lastprofil des Marktes (Öffnungszeiten, Nachtabdeckung) und die zeitgesteuerten Abtauungen.

---

## 2. Physikalisches Modell

Die Simulation (`src/sim.js`) ist ein dynamisches, konzentriertes Modell mit Zeitschritt 0,5 s; sie ist
deterministisch über den Seed, damit Spieler- und Referenzlauf exakt dieselben Störungen sehen.

**Stoffdaten** kommen ausschließlich aus CoolProp-Tabellen (`data/stoffdaten.js`), erzeugt mit
`tools/generate-stoffdaten.mjs` aus dem bereits im Repo **RohrRunner** vorhandenen CoolProp-Werkzeug.
Enthalten sind R744 (CO₂), R448A, R513A und R290. Zeotrope Gemische (R448A) werden mit Siede- und Taupunkt (Glide) gerechnet; Sollwerte beziehen sich auf den Taupunkt.

| Teilmodell | Umsetzung |
|---|---|
| Kühlstelle | Luft- und Warentemperatur als Speicher, Wärmeeinfall abhängig von Außen-/Raumtemperatur, Lastprofil und Ereignissen; Thermostat mit Hysterese |
| Verdampfer | UA-Wert × (t_Luft − t₀), Füllungsdynamik, Reifbildung (Feuchte je Kühlstellenart) senkt UA |
| Expansionsventil | EEV mit PI-Regler, Startöffnung, Fühlertotzeit und -verzögerung; TEV mit statischer Überhitzung/Öffnungsüberhitzung; Kapazität abhängig vom Druckgefälle |
| MSS | Unterhalb der minimal stabilen Überhitzung wird das Signal verrauscht, Flüssigkeit erreicht den Verdichter |
| Verdichter | Hubvolumen, Liefergrad (Schadraum), polytrope Verdichtung, η-Kennfeld mit Druckverhältnis, FU mit Mindestdrehzahl, Mindestlauf/-stillstand, Startzähler |
| Verbundregler | Saugdruck als t₀, PI mit neutraler Zone, Stufenverzögerung auf/ab, Saugdruck-Minimum, ND-Pressostat, Druckgasbegrenzung (verschiebt den t₀-Sollwert) |
| Verflüssiger (HFKW) | gleitende Verflüssigung (Außen + Abstand, min/max), Lüfter-PI, Sammler mit Unterkühlung |
| Kaltwassersatz | Plattenverdampfer, Vorlaufregelung, Frostschutzthermostat, Kälteträger (Wasser/Glykol) mit Gefrierpunkt, cp und Wärmeübergang |
| Gaskühler (CO₂) | Grädigkeit abhängig von Belastung und Lüfterdrehzahl, subkritisch/transkritisch |
| Hochdruckventil | Kennlinie (bar/K × Gaskühleraustritt), Unterkühlungsregelung subkritisch, Min/Max-Grenzen; Anzeige des COP-optimalen Hochdrucks |
| Mitteldruck | Sammlerbilanz (Flüssigkeitsstand, Flashgas), MD-Ventil (Flashgas-Bypass), Sicherheitsventil 45 bar |
| Parallelverdichter (PB) | saugt auf Mitteldruck, Freigabe ab Gaskühleraustrittstemperatur, eigener PI-Regler |
| Unterkühler (IWT) | ε-Modell, MT-Sauggas erwärmt sich, Bypass begrenzt die Sauggastemperatur |
| WRG | Wärme aus dem Druckgas, Hochdruckanhebung im Heizbetrieb, Restwärme per Gaskessel (Kosten) |
| Notkühlung | hält bei Stromausfall den Sammlerdruck unter dem SV-Ansprechdruck – wenn sie ausgewählt wurde |
| Sicherheit | HD-/ND-Pressostat, Druckgastemperaturabschaltung, Frostschutz, SV, Flüssigkeitsschlag – mit Sperrzeiten und Meldungen |

Alle Größen beeinflussen sich gegenseitig über die gemeinsamen Drücke: Eine höhere Verdampfung erhöht den Liefergrad
und senkt die Druckgastemperatur, aber die Kühlstellen verlieren ΔT; eine tiefere Verflüssigung spart Verdichterleistung,
kostet Lüfterstrom und kann den Expansionsventilen das Druckgefälle nehmen; ein zu großes Ventil macht den Überhitzungsregler
instabil; ein zu kleines HD-Ventil begrenzt den Massenstrom im Hochsommer usw.

**Bewusste Vereinfachungen:** kein Öl- und Kältemittelfüllungsmodell der Leitungen, keine Druckverluste außer
pauschaler Sauggasüberhitzung in der Saugleitung, Verdampfer ohne räumliche Auflösung, keine Feuchtebilanz des Raums.
Alle Komponentenwerte sind generisch und keine Herstellerdaten.

---

## 3. Komponentenauswahl

In Einsätzen mit Auswahl und im freien Szenario werden die Hauptkomponenten passend zur Aufgabe gewählt:
Verflüssiger bzw. Gaskühler, Hochdruckventil, MD-Ventil, Sammler, Unterkühler, WRG, Notkühlung, Kälteträger,
Verdichter (Typ, FU ja/nein) je Kreis und Expansionsventile je Kühlstelle. Jede Option zeigt die Kenndaten; das Planungsbüro
macht einen Vorschlag, der aber nicht angezeigt werden muss. **Falsche Auslegung lässt sich nicht wegregeln:**
ein zu kleiner Gaskühler treibt den Hochdruck bis zum Pressostat, ein zu kleines HD-Ventil hungert die Kühlstellen aus,
Wasser statt Glykol friert im Plattenverdampfer ein, ohne Notkühlung bläst beim Stromausfall das Sicherheitsventil ab.
Die Tests (`tests/sim.test.mjs`) stellen sicher, dass diese Fälle auch mit den Referenz-Reglereinstellungen durchfallen.

---

## 4. Bewertung

| Teil | Gewicht | Was zählt |
|---|---|---|
| Ware & Temperaturen | 35 | Kelvinstunden außerhalb des Sollbands, kritische Zeiten, Warenverluste |
| Energie & Kosten | 30 | spezifische Kosten (Strom 0,25 €/kWh, Gas 0,10 €/kWh) im Verhältnis zum Planungsbüro |
| Regelgüte | 15 | Saugdruckabweichung und -streuung, Überhitzung (Mittel, Schwingung), Hochdruck nahe Optimum |
| Sicherheit & Störungen | 20 | Pressostat-, Druckgas-, Frostschutz-Abschaltungen, Flüssigkeitsschläge, Takten, SV |

Sterne ab 70 / 80 / 88 Punkten. Ein **Abbruch** beendet den Einsatz sofort, begrenzt auf 40 Punkte und gibt keine Sterne.
Abbruchgründe: Sicherheitsventil Hochdruck (über 120 bar), Sicherheitsventil Sammler bläst länger als 30 s ab,
Plattenverdampfer friert länger als 2 min, Ware länger als 1 h über der kritischen Temperatur.
Der Energieteil wird gekürzt, wenn der Warenteil unter 80 % liegt (wer nicht kühlt, spart keine Energie).
Im Teil Sicherheit kostet jede Alarmauslösung je nach Art 0,25 bis 3 Abzugspunkte; 5 Abzugspunkte = 0 %.
Hinweise im Protokoll erklären, *warum* Punkte fehlen, und verweisen auf das Fachwissen.

---

## 5. Bedienung und Darstellung

- **Trends** (Small Multiples, je Diagramm eine Einheit, Soll gestrichelt, Grenzwerte als Linien):
  Leistung, Verdampfung je Kreis, Kaltwasser, Verdichterleistung, Hochdruck/Gaskühler/Mitteldruck, Ventile & Sammler
  bzw. Verflüssigung, Druckgastemperatur, gewählte Kühlstelle (Luft/Ware/Soll), Überhitzung, Ventilöffnung.
  Die Außentemperatur steht im Diagramm Verflüssigung bzw. Gaskühler.
  Fenster „Tag“ oder „2 h“, Fadenkreuz per Antippen mit allen Werten zum Zeitpunkt.
- **Anlage**: Fließbild mit Live-Werten (Kältemittelzustände farbcodiert: Druckgas, Flüssigkeit, Mitteldruck, Saugleitung);
  Antippen öffnet die passenden Regler.
- **log p,h**: Nassdampfgebiet und Isothermen aus den CoolProp-Tabellen, aktueller Kreisprozess je Kreis,
  beim CO₂ zusätzlich der COP-optimale Hochdruck; Punkte antippen für Zustandsgrößen.
- **Regler**: gruppiert wie an einem Verbundregler (Verbund NK/TK/PB, Verflüssiger/Gaskühler, HD-Ventil, MD-Ventil,
  WRG, Unterkühler, Kühlstellen), Fokusgruppen des Einsatzes zuerst, Stepper mit Halten-Wiederholung, „i“-Hilfe je Parameter,
  Werkseinstellung je Gruppe, Übertragen auf gleichartige Kühlstellen.
- **Meldungen**: Alarmliste mit Zeitpunkt und Ursache; neue Alarme zusätzlich als Toast.
- **KPI-Leiste**: Außen, el. Leistung, Kälteleistung, Warenstatus, Alarme; im Querformat zusätzlich COP, t₀, t꜀/Hochdruck, Energie, Kosten.
- **Querformat (Tablet/Phone quer)**: Trends links dauerhaft, rechts der gewählte Reiter.
- Druckanzeige wahlweise bar(ü) oder bar(a); Regelparameter für Hoch-/Mitteldruck immer absolut.
- Dunkles Farbschema, validierte Farbpalette für Datenreihen, Statusfarben nur für Zustände (immer mit Symbol/Text).

---

## 6. Wiederverwendung aus den bestehenden Repos

| Quelle | Übernommen |
|---|---|
| **RohrRunner** | die dort eingebundene CoolProp-Bibliothek (`vendor/coolprop`) – `tools/generate-stoffdaten.mjs` lädt sie aus dem RohrRunner-Checkout und erzeugt daraus die Tabellen in `data/stoffdaten.js`; Einheitenkonventionen (bar abs., °C, kJ/kg) |
| **RohrRunner_Game** | Architektur ohne Build-Schritt (klassische Skripte, globaler Namensraum), PWA-Aufbau (Manifest, Service Worker netzwerk-zuerst), Android-WebView-Hülle mit Zurück-Taste und Teilen-Brücke, APK-Build ohne Gradle (`tools/build-apk.sh`), GitHub-Pages-Workflow, Testaufbau mit `node:test` |

---

## 7. Ausbaustufen

1. **Mehr Anlagentypen:** NH₃-Pumpenumlauf, Propan-Kaltwassersatz mit Sekundärkreis, Ejektoren im CO₂-Booster,
   Flüssigkeitsüberflutete Verdampfer (CO₂-Pumpe), Kaskade CO₂/R290.
2. **Fehlersuche-Modus:** versteckte Fehler (verschmutzter Verflüssiger, Kältemittelmangel, falsch montierter Fühler,
   klemmendes Ventil) anhand der Trends finden – der zweite große Teil echter Inbetriebnahmen.
3. **Inbetriebnahme-Checkliste:** Dichtheitsprüfung, Evakuieren, Füllen und Pressostatprüfung als vorgeschaltete Mini-Aufgaben.
4. **Herstellerneutrale Reglermasken:** Parameter optional in den Bezeichnungen gängiger Verbundregler anzeigen.
5. **Bestenliste / Teamvergleich** und exportierbares Protokoll (PDF).
6. **Lehrgangsmodus:** Ausbilder legt Szenarien mit festen Startwerten an und teilt sie per Link (Szenario als URL-Parameter).
