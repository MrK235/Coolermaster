# Coolermaster – Konzept

**Inbetriebnahme-Simulator und Lernspiel für Kältetechnik.** Zielgruppe sind Monteure, Servicetechniker und
Inbetriebnahme-Experten, die das Einregeln von Kälteanlagen ohne Risiko für Ware und Anlage üben wollen – von der
einzelnen Kühlzelle bis zum transkritischen CO₂-Booster mit Ejektor und zur zweistufigen NH₃-Pumpenanlage.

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

### Geschichte

Brandt Kältetechnik ist zu dritt und fast pleite. Krahl KälteExpress baut Anlagen in drei Tagen, lässt alles auf
Werkseinstellung und ist weg. Der Spieler fährt hinterher, gewinnt mit Frischmarkt den ersten großen Kunden, lernt CO₂ und
übernimmt am Ende das Frischezentrum Nord, während jemand nachts über offene Fernzugänge Parameter verstellt.
Figuren: Ilse Brandt (Meisterin), Jojo (Azubi), Dr. Falk (Planungsbüro, rechnet die Referenz), Mira Aydin (Frischmarkt),
Wanda (Leitstelle), Ruben Krahl. Kurze Szenen stehen vor und nach den Einsätzen, lassen sich überspringen, in den
Einstellungen abschalten und im Logbuch nachlesen. Punkte, Bonusziele und gelöste Störungen ergeben die **Laufbahn**
(Probezeit bis „Name auf dem Firmenschild“).

### Kampagne

Vier Akte: *Werkseinstellung* (1–3), *Frischmarkt* (4–5), *Unter Hochdruck* (6–10), *Frischezentrum Nord* (11–16).

| Nr. | Einsatz | Anlage | Lernziel |
|---|---|---|---|
| 1 | Die erste Kühlzelle | Verflüssigungssatz (Scroll am FU), R513A, eine Kühlzelle | t₀, t꜀ gleitend, Überhitzung, Takten |
| 2 | Ventil-Flüsterer | Verflüssigungssatz, R513A, eine Kühlzelle mit übergroßem EEV | EEV-PI-Regler, MSS, Umluftabtauung |
| 3 | Tiefkühlzelle im Hochsommer | TK, R448A | Druckgastemperatur, Verflüssiger, elektr. Abtauung, Druckgasbegrenzung |
| 4 | Der Verbund taktet | NK-Verbund mit FU | neutrale Zone, Stufenverzögerung, FU-Grundlast, Abtausturm |
| 5 | Kaltwassersatz Molkerei | KWS mit Plattenverdampfer | Vorlaufregelung, Frostschutz, Kälteträgerwahl, Ventilgröße |
| 6 | CO₂-Booster im Winter | Booster NK/TK | subkritischer Betrieb, Unterkühlung, Mitteldruck |
| 7 | Transkritisch bei 36 °C | Booster | Hochdruck-Kennlinie, Gaskühler, optimaler Hochdruck |
| 8 | Parallelverdichtung | Booster + PV | PV-Freigabe, MD-Ventil als Reserve, Flashgas |
| 9 | Wärme aus der Kälte | Booster + WRG | Hochdruckanhebung gegen Gaskosten, Druckgastemperatur |
| 10 | Meisterprüfung | großer Booster | Komponentenauswahl + Hitzetag + Stromausfall + Abtausturm |
| 11 | Vierzig Grad im Schatten | Booster + PV + Befeuchtungsmatten | adiabatische Vorkühlung, Wasser gegen Strom |
| 12 | Fremde Hände | NK-Verbund, 7 Kühlstellen | Fernzugang sperren, Saugdruckschiebung, Bedarfsabtauung |
| 13 | Der Ejektor | Booster + PV + Ejektor | Freigabe, Mitteldruck und PV auf den Ejektor abstimmen |
| 14 | Stechende Luft | NH₃ einstufig, 240 kW | Umlaufzahl, Abscheiderniveau, Verflüssigung gegen die Feuchtkugel, Heißgasabtauung |
| 15 | Minus 24 im Hochregal | NH₃ zweistufig, NK + TK | Booster, Zwischenkühlung, zwei gekoppelte Abscheider |
| 16 | Frischezentrum Nord | NH₃ zweistufig, Vollausbau | Komponentenauswahl + Hitze + Wasserausfall + Stromausfall + Fernzugriff |

Jeder Einsatz hat **drei Bonusziele** (Schneekristalle), zum Beispiel ohne Störmeldung, mit wenigen Parametern, alles vor dem
Start eingestellt, unter einer Lastspitze oder günstiger als das Planungsbüro. Sie zählen nur bei bestandener Abnahme und
werden einzeln gesammelt.

Einsätze werden nacheinander freigeschaltet (bestanden = ≥ 70 Punkte ohne Abbruch).
Zusätzlich gibt es das **freie Szenario**: Anlagentyp (Einzelanlage, TK, Verbund, KWS, CO₂-Booster, NH₃), Jahreszeit,
Schwierigkeit und Startwert wählbar; Ereignisse werden zufällig erzeugt, alle Komponenten sind wählbar.
Anlage, Werkseinstellung und Referenz stammen aus dem passenden Kampagnen-Einsatz (Einzelanlage = 1, TK = 3,
Verbund = 4, KWS = 5, CO₂-Booster = 8, also mit Parallelverdichter, NH₃ = 15); der Betriebstag dauert immer 24 h ab 0 Uhr.
Der **Tagesauftrag** ist ein freies Szenario, das aus dem Datum entsteht und damit für alle gleich ist.

### Störungsdienst

Der zweite Spielmodus. Ein Kunde ruft an und weiß nur, was warm ist. Die Anlage ist gut eingeregelt, hat aber **einen
versteckten Fehler**. Der Spieler sieht Trends, Fließbild und log p,h, also das, was der Regler sieht, und hat dazu
Messwerkzeuge, die die Wirklichkeit zeigen. Jede Messung und jede Reparatur kostet Anlagenzeit, in der die Ware wärmer wird.

| Fehler | Erkennbar an | Beweis |
|---|---|---|
| Verflüssiger/Gaskühler verschmutzt, Lüfter defekt | Hochdruck hoch, Lüfter 100 %, Unterkühlung normal | hinsehen |
| Kältemittelmangel | Überhitzung hoch, Unterkühlung gegen 0, Blasen | Lecksuche |
| Filtertrockner verstopft | Überhitzung hoch, Unterkühlung **hoch**, Blasen | Temperatursprung am Trockner |
| Fremdgas | Hochdruck und scheinbare Unterkühlung hoch | Stillstandsdruck über der Sättigung |
| Arbeitsventile undicht | Saugdruck zu hoch, Druckgas heiß | Stromaufnahme unter der Tabelle |
| Expansionsventil klemmt zu / offen | eine Kühlstelle: Überhitzung hoch / null | Hubprobe von Hand |
| Überhitzungsfühler lose | Anzeige normal, Flüssigkeit am Verdichter | eigene Überhitzungsmessung |
| Raumfühler falsch | Anzeige auf Soll, Ware warm | eigenes Thermometer |
| Verdampferlüfter defekt | Ventil fast zu, Raum warm | Verdampfer öffnen |
| Abtauheizung defekt | Eis wächst, Abtauung endet über die Zeit | Widerstand messen |
| Tür schließt nicht | alle Kältewerte normal, Last hoch | Tür ansehen |
| Hochdruckventil klemmt | Hochdruck über Soll, Gaskühleraustritt normal | Hubprobe |
| Mitteldruckventil offen | Mitteldruck fällt, MT-Verdichter laufen alle | Hubprobe |

15 feste Notrufe in drei Schichten und die endlose **Rufbereitschaft** mit steigender Schwierigkeit und Serie.
Bewertung: Diagnose 50, Zeit bis zur Reparatur 25, Ware 25. Ein Tipp der Meisterin kostet 10 Punkte, die erste falsche
Diagnose 20. Die Tests prüfen für jeden Fall, dass das Beweiswerkzeug anschlägt, kein unbeteiligtes Werkzeug
falschen Alarm gibt und zweimal Raten nicht zum Bestehen reicht.

### Ereignisse (Lastwechsel)

Hitzewelle, Kaltfront, Warenanlieferung (warme Ware), Tür offen / Einräumen, Lastsprung, Lüfterausfall am
Verflüssiger/Gaskühler, Stromausfall (Stillstand, Sammlerdruck steigt, Wiederanlauf), Wasserausfall (Verdunstungsverflüssiger
läuft trocken) und der nicht angekündigte Fernzugriff, der bei offenem Fernzugang Parameter verstellt. Dazu kommen der Tagesgang
der Außentemperatur, das Lastprofil des Marktes (Öffnungszeiten, Nachtabdeckung) und die zeitgesteuerten Abtauungen.

---

## 2. Physikalisches Modell

Die Simulation (`src/sim.js`) ist ein dynamisches, konzentriertes Modell mit Zeitschritt 0,5 s; sie ist
deterministisch über den Seed, damit Spieler- und Referenzlauf exakt dieselben Störungen sehen.

**Stoffdaten** kommen ausschließlich aus CoolProp-Tabellen (`data/stoffdaten.js`), erzeugt mit
`tools/generate-stoffdaten.mjs` aus dem bereits im Repo **RohrRunner** vorhandenen CoolProp-Werkzeug bzw.
`tools/generate-stoffdaten.py` (CoolProp aus PyPI, Abweichung zu den vorhandenen Tabellen unter 5·10⁻⁶).
Enthalten sind R744 (CO₂), R448A, R513A, R290 und R717 (Ammoniak). Zeotrope Gemische (R448A) werden mit Siede- und Taupunkt (Glide) gerechnet; Sollwerte beziehen sich auf den Taupunkt.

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
| Parallelverdichter (PV) | saugt auf Mitteldruck, Freigabe ab Gaskühleraustrittstemperatur, eigener PI-Regler |
| WRG | Wärme aus dem Druckgas, Hochdruckanhebung im Heizbetrieb, Restwärme per Gaskessel (Kosten) |
| Befeuchtung | Zuluft des Gaskühlers zu 80 % in Richtung Feuchtkugel; Wassermenge aus Luftstrom und Abkühlung, 50 % Aufschlag für Abschlämmung, 10 % mehr Lüfterleistung |
| Ejektor | Saugverhältnis = Wirkungsgrad (bis 27 %, fällt mit dem Hub) × isentrope Expansionsarbeit (CoolProp) / isentrope Verdichtungsarbeit von MT auf MD; angesaugtes Gas landet im Sammler |
| NH₃-Abscheider | Flüssigkeitsbilanz, Druck über die Wärmekapazität des Inhalts, Aufschwellen bei Druckabfall, Niveauregler, Höchststandsabschaltung 90 %, Pumpenkavitation unter 10 % |
| Überfluteter Verdampfer | Benetzung aus der Umlaufzahl (1-fach 50 %, 2-fach 85 %, 3-fach 95 %), Druckverlust der nassen Rücklaufleitung |
| Schraubenverdichter | Leistungsschieber 25–100 % (halbe Leistung = 65 % Strom) oder FU, Öleinspritzung begrenzt das Druckgas, Bestpunkt bei Druckverhältnis 4 |
| Verdunstungsverflüssiger | kühlt gegen die Feuchtkugel, trocken noch 40 % Leistung gegen die Außenluft, Wasserverbrauch |
| Saugdruckschiebung | hebt den Sollwert um 2,5 K/h, solange die kritischste Kühlstelle nachkommt, und nimmt ihn mit 6 K/h zurück |
| Hochdruckentlastung | begrenzt die Verdichterleistung kurz vor der HD-Abschaltung |
| Notkühlung | hält bei Stromausfall den Sammlerdruck unter dem SV-Ansprechdruck – wenn sie ausgewählt wurde |
| Sicherheit | HD-/ND-Pressostat, Druckgastemperaturabschaltung, Frostschutz, SV, Flüssigkeitsschlag – mit Sperrzeiten und Meldungen |

Alle Größen beeinflussen sich gegenseitig über die gemeinsamen Drücke: Eine höhere Verdampfung erhöht den Liefergrad
und senkt die Druckgastemperatur, aber die Kühlstellen verlieren ΔT; eine tiefere Verflüssigung spart Verdichterleistung,
kostet Lüfterstrom und kann den Expansionsventilen das Druckgefälle nehmen; ein zu großes Ventil macht den Überhitzungsregler
instabil; ein zu kleines HD-Ventil begrenzt den Massenstrom im Hochsommer usw.

### Abgleich mit der Realität

Die Modellwerte sind gegen veröffentlichte Zahlen geprüft (`tests/physik.test.mjs`):

| Größe | Spiel | Literatur |
|---|---|---|
| Optimaler CO₂-Hochdruck | 91,0 bar bei 35,5 °C, 105,0 bar bei 40,2 °C | Korrelation von Liao: 90,4 / 103,9 bar |
| Ejektor zusätzlich zur Parallelverdichtung | 5 % Betriebskosten über einen 26-°C-Tag (Einsatz 13) | 8–10,7 % weniger Strom der Parallelverdichter im Versuch ([SINTEF](https://www.sintef.no/en/publications/publication/0198cc40677a-14aeda84-39fb-4f81-b1c2-4bf02df0b3be/)), bis 13,4 % laut Hersteller ([Danfoss](https://assets.danfoss.com/documents/567545/BE544965854530en-010101.pdf)) |
| Parallelverdichtung | 4 % an einem 21-°C-Tag (Einsatz 8) | 7–15 % bei 32 °C laut Hersteller ([Danfoss](https://assets.danfoss.com/documents/latest/57230/BE181686422051en-000101.pdf)); an milden Tagen weniger |
| Einschaltpunkt der Befeuchtung | Optimum bei 24 °C und tiefer | um 22 °C üblich, tiefer spart mehr ([Emerson](https://e360blog.emerson.com/co2-refrigeration-fundamentals-energy-efficiency-strategies/), [Feldstudie Minnesota](https://mn.gov/commerce-stat/energy/cards/187267/187267_factsheet_card_co2_refrigeration_fact_sheet_v1_ada_secure.pdf)) |
| Umlaufzahl NH₃ | ab 3-fach kaum noch Gewinn | 3:1 bis 4:1 üblich ([Evapco](https://evapco.com/media/129973), [ASHRAE Handbook, Liquid Overfeed Systems](https://handbook.ashrae.org/Handbooks/R18/IP/r18_ch04/r18_ch04_ip.aspx)) |
| COP NH₃ −8/25 °C, zweistufig −33/25 °C | 4,4 / 3,1 | gleiche Größenordnung wie ausgeführte Anlagen (Erfahrungswerte, keine Einzelquelle) |
| Fehlerbilder | siehe Störungsdienst | Diagnose über Überhitzung und Unterkühlung wie in der [Danfoss-Fehlersuche](https://www.danfoss.com/de-de/industries/food-and-beverage/dcs/cold-rooms/system-design-component-selection/application-vertical-market-sizing/troubleshooting-fault-diagnosis/) |

Teillast der Schraube, Leistungsabfall des trocken laufenden Verdunstungsverflüssigers und die Wirkung der Umlaufzahl sind
plausible Annahmen ohne Einzelnachweis. Die Angaben zur F-Gase-Verordnung (EU) 2024/573 im Fachwissen sind eine
Kurzfassung und ersetzen den Verordnungstext nicht.

**Bewusste Vereinfachungen:** keine Flüssigkeits-Ejektoren, keine Ölseite und keine Sicherheitstechnik des NH₃-Maschinenraums, kein Öl- und Kältemittelfüllungsmodell der Leitungen, keine Druckverluste außer
pauschaler Sauggasüberhitzung in der Saugleitung, Verdampfer ohne räumliche Auflösung, keine Feuchtebilanz des Raums.
Alle Komponentenwerte sind generisch und keine Herstellerdaten.

---

## 3. Komponentenauswahl

In Einsätzen mit Auswahl und im freien Szenario werden die Hauptkomponenten passend zur Aufgabe gewählt:
Verflüssiger bzw. Gaskühler, Hochdruckventil, MD-Ventil, Sammler, WRG, Notkühlung, Kälteträger,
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
| Energie & Kosten | 30 | spezifische Kosten (Strom 0,25 €/kWh, Gas 0,10 €/kWh, Wasser 4 €/m³) im Verhältnis zum Planungsbüro |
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
- **Regler**: gruppiert wie an einem Verbundregler (Verbund NK/TK/PV, Verflüssiger/Gaskühler, HD-Ventil, MD-Ventil,
  WRG, Kühlstellen), Fokusgruppen des Einsatzes zuerst, Stepper mit Halten-Wiederholung, „i“-Hilfe je Parameter,
  Werkseinstellung je Gruppe, Übertragen auf gleichartige Kühlstellen.
- **Diagnose** (nur im Störungsdienst): Anruf, Messwerkzeuge für Anlage und Kühlstelle, Befunde, Diagnose stellen.
- **Briefing**: Kopfbild je Anlagentyp, Bonusziele und Wettervorschau (Außenluft, bei NH₃ und Befeuchtung auch Feuchtkugel) mit den angekündigten Ereignissen.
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

1. **Mehr Anlagentypen:** Propan-Kaltwassersatz mit Sekundärkreis, Flüssigkeits-Ejektoren, CO₂-Pumpe, Kaskade CO₂/R290.
   *(Umgesetzt in 0.2.0: NH₃-Pumpenbetrieb, Gas-Ejektor, adiabatischer Gaskühler.)*
2. **Störungsdienst ausbauen:** Fehler an NH₃-Anlagen, zwei Fehler gleichzeitig, Verschleiß über Wochen.
   *(Umgesetzt in 0.2.0: Fehlersuche-Modus mit 15 Fehlern.)*
3. **Inbetriebnahme-Checkliste:** Dichtheitsprüfung, Evakuieren, Füllen und Pressostatprüfung als vorgeschaltete Mini-Aufgaben.
4. **Herstellerneutrale Reglermasken:** Parameter optional in den Bezeichnungen gängiger Verbundregler anzeigen.
5. **Bestenliste / Teamvergleich** und exportierbares Protokoll (PDF).
6. **Lehrgangsmodus:** Ausbilder legt Szenarien mit festen Startwerten an und teilt sie per Link (Szenario als URL-Parameter).
