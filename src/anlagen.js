// Komponentenkatalog (fiktive Hersteller, plausible Kennwerte), Aufbau der Anlagendefinition
// und die Parameterliste der Regler mit Grenzen, Einheiten und Erklärungen.
(function (root) {
  const CM = root.CM = root.CM || {};

  // ---------- Katalog ----------
  // Verdichter: geometrisches Fördervolumen bei 50 Hz in m³/h
  const KATALOG = {
    verdichter: {
      // Hubkolben halbhermetisch, HFKW/HFO
      HK5: { name: 'HK 5', vh: 5.5, art: 'Hubkolben' }, HK8: { name: 'HK 8', vh: 8.3, art: 'Hubkolben' }, HK12: { name: 'HK 12', vh: 12.4, art: 'Hubkolben' },
      HK17: { name: 'HK 17', vh: 17.2, art: 'Hubkolben' }, HK23: { name: 'HK 23', vh: 23, art: 'Hubkolben' }, HK30: { name: 'HK 30', vh: 30.5, art: 'Hubkolben' }, HK40: { name: 'HK 40', vh: 40, art: 'Hubkolben' },
      // Scroll (Verflüssigungssätze, Kaltwassersätze)
      SC3: { name: 'SC 3', vh: 3.2, art: 'Scroll' }, SC5: { name: 'SC 5', vh: 5.1, art: 'Scroll' }, SC8: { name: 'SC 8', vh: 8, art: 'Scroll' },
      SC12: { name: 'SC 12', vh: 12, art: 'Scroll' }, SC17: { name: 'SC 17', vh: 17, art: 'Scroll' }, SC24: { name: 'SC 24', vh: 24, art: 'Scroll' },
      // CO₂ transkritisch (MT und Parallel) und subkritisch (LT)
      CT3: { name: 'CT 3', vh: 3.0, art: 'CO₂ transkritisch' }, CT4: { name: 'CT 4', vh: 4.3, art: 'CO₂ transkritisch' }, CT6: { name: 'CT 6', vh: 6.1, art: 'CO₂ transkritisch' },
      CT8: { name: 'CT 8', vh: 8.4, art: 'CO₂ transkritisch' }, CT11: { name: 'CT 11', vh: 11, art: 'CO₂ transkritisch' }, CT14: { name: 'CT 14', vh: 14.2, art: 'CO₂ transkritisch' },
      CL1: { name: 'CL 1', vh: 1.4, art: 'CO₂ subkritisch' }, CL2: { name: 'CL 2', vh: 2.2, art: 'CO₂ subkritisch' }, CL3: { name: 'CL 3', vh: 3.3, art: 'CO₂ subkritisch' },
      CL5: { name: 'CL 5', vh: 4.8, art: 'CO₂ subkritisch' }, CL7: { name: 'CL 7', vh: 6.8, art: 'CO₂ subkritisch' },
      // NH₃-Schraubenverdichter, öleingespritzt: SV mit Leistungsschieber (25–100 %), SF zusätzlich mit Frequenzumrichter
      SV160: { name: 'SV 160', vh: 160, art: 'NH₃-Schraube' }, SV250: { name: 'SV 250', vh: 250, art: 'NH₃-Schraube' }, SV400: { name: 'SV 400', vh: 400, art: 'NH₃-Schraube' },
      SF250: { name: 'SF 250', vh: 250, art: 'NH₃-Schraube', umrichter: true }, SF400: { name: 'SF 400', vh: 400, art: 'NH₃-Schraube', umrichter: true }
    },
    // Verflüssiger: Nennleistung bei 10 K (Verflüssigung − Außenluft), Lüfter-Nennleistung
    verfluessiger: {
      VF8: { name: 'VF 8', q: 8, pl: 0.15 }, VF15: { name: 'VF 15', q: 15, pl: 0.25 }, VF25: { name: 'VF 25', q: 25, pl: 0.4 }, VF40: { name: 'VF 40', q: 40, pl: 0.6 },
      VF60: { name: 'VF 60', q: 60, pl: 0.9 }, VF90: { name: 'VF 90', q: 90, pl: 1.3 }, VF130: { name: 'VF 130', q: 130, pl: 1.9 }
    },
    // Verdunstungsverflüssiger (NH₃): Nennleistung bei 10 K (Verflüssigung − Feuchtkugel), Lüfter und Sprühwasserpumpe
    verdunster: {
      VK250: { name: 'VK 250', q: 250, pl: 3.7, pp: 0.8 }, VK350: { name: 'VK 350', q: 350, pl: 5.5, pp: 1.1 }, VK500: { name: 'VK 500', q: 500, pl: 7.5, pp: 1.5 },
      VK700: { name: 'VK 700', q: 700, pl: 11, pp: 2.2 }, VK950: { name: 'VK 950', q: 950, pl: 15, pp: 3 }
    },
    // Abscheider (NH₃-Pumpenbetrieb): Behältervolumen in m³, Nennleistung der Kältemittelpumpe
    abscheider: { AB08: { name: 'Abscheider 0,8 m³', v: 0.8, pp: 0.55 }, AB15: { name: 'Abscheider 1,5 m³', v: 1.5, pp: 0.75 }, AB25: { name: 'Abscheider 2,5 m³', v: 2.5, pp: 1.1 } },
    // Gaskühler: Nennleistung bei 4 K Grädigkeit (Austritt − Außenluft), Lüfter-Nennleistung, Volumen Hochdruckseite
    gaskuehler: {
      GK40: { name: 'GK 40', q: 40, pl: 0.8, v: 0.03 }, GK60: { name: 'GK 60', q: 60, pl: 1.1, v: 0.04 }, GK90: { name: 'GK 90', q: 90, pl: 1.6, v: 0.055 },
      GK130: { name: 'GK 130', q: 130, pl: 2.2, v: 0.075 }, GK180: { name: 'GK 180', q: 180, pl: 3.0, v: 0.1 }, GK240: { name: 'GK 240', q: 240, pl: 3.9, v: 0.13 }
    },
    // Elektronische Expansionsventile: Nennleistung in kW bei Auslegungs-Druckdifferenz
    eev: { E1: { name: 'EEV 1', kap: 1.2 }, E2: { name: 'EEV 2', kap: 2.5 }, E4: { name: 'EEV 4', kap: 4.5 }, E7: { name: 'EEV 7', kap: 7.5 }, E12: { name: 'EEV 12', kap: 12 },
      E20: { name: 'EEV 20', kap: 20 }, E35: { name: 'EEV 35', kap: 35 }, E60: { name: 'EEV 60', kap: 60 } },
    // Thermostatische Expansionsventile (Düseneinsatz)
    tev: { T05: { name: 'TEV Düse 0,5', kap: 1.0 }, T1: { name: 'TEV Düse 1', kap: 2.0 }, T2: { name: 'TEV Düse 2', kap: 3.6 }, T3: { name: 'TEV Düse 3', kap: 5.5 }, T4: { name: 'TEV Düse 4', kap: 8 } },
    // Hochdruckventil: Nennmassenstrom bei 90 → 35 bar, 35 °C
    hpv: { HPV15: { name: 'HPV 15', m: 0.15 }, HPV30: { name: 'HPV 30', m: 0.3 }, HPV50: { name: 'HPV 50', m: 0.5 }, HPV80: { name: 'HPV 80', m: 0.8 }, HPV120: { name: 'HPV 120', m: 1.2 } },
    // Mitteldruck-/Flashgas-Bypassventil: Nennmassenstrom Dampf bei 8 bar Druckdifferenz
    mdv: { MDV5: { name: 'MDV 5', m: 0.05 }, MDV10: { name: 'MDV 10', m: 0.1 }, MDV20: { name: 'MDV 20', m: 0.2 }, MDV35: { name: 'MDV 35', m: 0.35 } },
    sammler: { S100: { name: 'Sammler 100 l', v: 0.1 }, S200: { name: 'Sammler 200 l', v: 0.2 }, S350: { name: 'Sammler 350 l', v: 0.35 }, S500: { name: 'Sammler 500 l', v: 0.5 } },
    wrg: { keine: { name: 'keine WRG', q: 0 }, WRG40: { name: 'WRG 40 kW', q: 40 }, WRG80: { name: 'WRG 80 kW', q: 80 }, WRG120: { name: 'WRG 120 kW', q: 120 } },
    // Adiabatische Vorkühlung der Gaskühler-Zuluft über befeuchtete Matten (Sättigungsgrad)
    adiabatik: { keine: { name: 'trocken', eta: 0 }, matten: { name: 'Befeuchtungsmatten', eta: 0.8 } },
    // Gas-Ejektor parallel zum HD-Ventil: Treibmassenstrom bei 90 → 35 bar
    ejektor: { keiner: { name: 'kein Ejektor', m: 0 }, EJ25: { name: 'EJ 25', m: 0.25 }, EJ45: { name: 'EJ 45', m: 0.45 }, EJ70: { name: 'EJ 70', m: 0.7 } },
    notkuehlung: { keine: { name: 'keine Notkühlung', q: 0 }, NK2: { name: 'Notkühlung 2 kW', q: 2 }, NK4: { name: 'Notkühlung 4 kW', q: 4 } },
    kaelteTraeger: { wasser: { name: 'Wasser', tFrost: 0, cp: 4.19, ua: 1 }, eg30: { name: 'Ethylenglykol 30 %', tFrost: -15.5, cp: 3.75, ua: 0.85 } }
  };

  // Zulässige Drücke und Grenzwerte je Kältemittel (Spielannahmen, typische Werte)
  const GRENZEN = {
    R513A: { tcMax: 58, tdMax: 120, tcAusleg: 40 },
    R448A: { tcMax: 55, tdMax: 130, tcAusleg: 40 },
    R290: { tcMax: 60, tdMax: 120, tcAusleg: 40 },
    R717: { tcMax: 42, tdMax: 100, tcAusleg: 35 },
    R744: { hdMax: 110, psHD: 120, psMD: 45, tdMax: 140, mdAusleg: 35 }
  };

  // Art der Kühlstelle: Zeitkonstanten und Auslegungs-Temperaturdifferenz Luft − Verdampfung
  const KUEHLSTELLEN = {
    regal: { name: 'Kühlregal', dtNenn: 10, tUmg: 22, abtau: 'umluft', luefter: 0.03 },
    theke: { name: 'Bedientheke', dtNenn: 9, tUmg: 22, abtau: 'umluft', luefter: 0.02 },
    zelle: { name: 'Kühlzelle', dtNenn: 8, tUmg: 25, abtau: 'umluft', luefter: 0.04 },
    truhe: { name: 'TK-Truhe', dtNenn: 10, tUmg: 22, abtau: 'elektrisch', luefter: 0.03 },
    tkzelle: { name: 'TK-Zelle', dtNenn: 8, tUmg: 25, abtau: 'elektrisch', luefter: 0.05 },
    lager: { name: 'Kühllager', dtNenn: 8, tUmg: 25, abtau: 'heissgas', luefter: 0.03 },
    tklager: { name: 'TK-Lager', dtNenn: 7, tUmg: 25, abtau: 'heissgas', luefter: 0.03 },
    wasser: { name: 'Plattenverdampfer', dtNenn: 6, tUmg: null, abtau: 'keine', luefter: 0 }
  };

  /**
   * Baut aus einer Anlagenbeschreibung (Level oder freie Konfiguration) die vollständige Definition.
   * spec: { typ, medium, kreise:[{id,name,t0Design,regelung,verdichter:[{typ,fu}]}], kuehlstellen:[...], hd, booster, kws }
   * wahl: Komponentenauswahl des Spielers (überschreibt spec)
   */
  function baue(spec, wahl = {}) {
    const K = KATALOG;
    const w = (pfad, std) => wahl[pfad] != null ? wahl[pfad] : std;
    const def = { typ: spec.typ, medium: spec.medium, name: spec.name, grenzen: GRENZEN[spec.medium], kreise: [], kuehlstellen: [], komponenten: {} };
    for (const k of spec.kreise) {
      const verdichter = k.verdichter.map((v, i) => {
        const typ = w(`kreis.${k.id}.v${i}`, v.typ), fu = w(`kreis.${k.id}.fu${i}`, !!v.fu);
        if (typ === 'kein') return null;
        const kat = K.verdichter[typ];
        // Schraube: der Führungsverdichter regelt über Schieber (25–100 %) bzw. Drehzahl, die übrigen laufen Volllast
        const schraube = kat.art === 'NH₃-Schraube', regelbar = schraube ? (kat.umrichter ? { fMin: 18, fMax: 60 } : { fMin: 12.5, fMax: 50 }) : { fMin: 30, fMax: 70 };
        return { id: `${k.id}-V${i + 1}`, typ, name: kat.name, art: kat.art, vh: kat.vh, fu, schieber: schraube && fu && !kat.umrichter, umrichter: !!kat.umrichter, fMin: fu ? regelbar.fMin : 50, fMax: fu ? regelbar.fMax : 50 };
      }).filter(Boolean);
      def.kreise.push({ id: k.id, name: k.name, t0Design: k.t0Design, regelung: k.regelung || 't0', saugleitungK: k.saugleitungK ?? 6, ziel: k.ziel || 'hd', verdichter,
        abscheider: spec.typ === 'nh3' ? { id: w(`kreis.${k.id}.abscheider`, k.abscheider), ...K.abscheider[w(`kreis.${k.id}.abscheider`, k.abscheider)] } : null });
    }
    for (const ks of spec.kuehlstellen) {
      const art = KUEHLSTELLEN[ks.art];
      const vTyp = w(`ks.${ks.id}.ventil`, ks.ventil);
      const ventil = vTyp === 'MV' ? { typ: 'mv', id: 'MV', name: 'Magnetventil', kap: ks.last * 2 } : vTyp.startsWith('T') ? { typ: 'tev', id: vTyp, ...K.tev[vTyp] } : { typ: 'eev', id: vTyp, ...K.eev[vTyp] };
      def.kuehlstellen.push({ ...ks, artName: art.name, dtNenn: ks.dtNenn || art.dtNenn, tUmg: ks.tUmg ?? art.tUmg, abtauArt: ks.abtauArt || art.abtau, luefter: art.luefter,
        qVerd: ks.qVerd || +(ks.last * (spec.typ === 'nh3' ? 1.2 : 1.35)).toFixed(1), ventil, mss: ks.mss ?? (ks.art === 'wasser' ? 2.5 : 3), abtauLeistung: ks.abtauLeistung ?? +(ks.last * (art.abtau === 'heissgas' ? 1.6 : 0.8)).toFixed(1) });
    }
    if (spec.typ === 'booster') {
      const gk = K.gaskuehler[w('gaskuehler', spec.hd.gaskuehler)];
      def.hd = { art: 'gaskuehler', id: w('gaskuehler', spec.hd.gaskuehler), ...gk };
      const b = spec.booster;
      def.booster = {
        hpv: { id: w('hpv', b.hpv), ...K.hpv[w('hpv', b.hpv)] },
        mdv: { id: w('mdv', b.mdv), ...K.mdv[w('mdv', b.mdv)] },
        sammler: { id: w('sammler', b.sammler), ...K.sammler[w('sammler', b.sammler)] },
        wrg: { id: w('wrg', b.wrg || 'keine'), ...K.wrg[w('wrg', b.wrg || 'keine')] },
        nk: { id: w('notkuehlung', b.notkuehlung || 'keine'), ...K.notkuehlung[w('notkuehlung', b.notkuehlung || 'keine')] },
        adia: { id: w('adiabatik', b.adiabatik || 'keine'), ...K.adiabatik[w('adiabatik', b.adiabatik || 'keine')] },
        ej: { id: w('ejektor', b.ejektor || 'keiner'), ...K.ejektor[w('ejektor', b.ejektor || 'keiner')] },
        qHeiz: b.qHeiz || 0
      };
    } else if (spec.typ === 'nh3') {
      const vk = w('verdunster', spec.hd.verdunster);
      def.hd = { art: 'verdunster', id: vk, ...K.verdunster[vk] };
    } else {
      const vf = K.verfluessiger[w('verfluessiger', spec.hd.verfluessiger)];
      def.hd = { art: 'verfluessiger', id: w('verfluessiger', spec.hd.verfluessiger), ...vf };
    }
    if (spec.typ === 'kws') {
      const kt = w('kaelteTraeger', spec.kws.kaelteTraeger);
      def.kws = { ...spec.kws, kaelteTraeger: kt, traeger: K.kaelteTraeger[kt] };
    }
    def.fernzugang = !!spec.fernzugang;
    for (const [k, v] of Object.entries(wahl)) def.komponenten[k] = v;
    return def;
  }

  // ---------- Parameter ----------
  // Feldtypen: zahl (min, max, schritt), schalter (true/false), wahl (optionen)
  function z(key, label, einheit, min, max, schritt, hilfe, extra = {}) { return { key, typ: 'zahl', label, einheit, min, max, schritt, hilfe, ...extra }; }

  function parameterGruppen(def) {
    const g = [];
    const co2 = def.typ === 'booster', nh3 = def.typ === 'nh3';
    for (const k of def.kreise) {
      const p = `kreise.${k.id}.`;
      const hatFU = k.verdichter.some(v => v.fu);
      const felder = [];
      if (k.regelung === 'vorlauf') {
        felder.push(z(p + 'vorlaufSoll', 'Kaltwasser-Vorlauf Soll', '°C', -8, 15, 0.5, 'Regelgröße des Kaltwassersatzes. Die Verdichter folgen der Vorlauftemperatur, die Verdampfungstemperatur stellt sich über den Plattenverdampfer ein.'));
        felder.push(z(p + 'frostAus', 'Frostschutz Vorlauf (Abschaltung)', '°C', -12, 6, 0.5, 'Unterschreitet der Vorlauf diesen Wert, gehen alle Verdichter aus. Bei Wasser mindestens 3 bis 4 °C, sonst friert der Plattenverdampfer ein.'));
      } else if (k.regelung === 'pmd') {
        // Parallelverdichter: Sollwert ist der Mitteldruck (Gruppe Mitteldruck)
      } else {
        felder.push(z(p + 't0Soll', 'Verdampfungstemperatur Soll t₀', '°C', -45, 5, 0.5, 'Saugdruck-Sollwert als Sättigungstemperatur (Taupunkt). Jedes Kelvin höher spart etwa 3 % Verdichterenergie, die Kühlstellen brauchen aber genug Temperaturdifferenz.'));
      }
      const eh = k.regelung === 'pmd' ? 'bar' : 'K';
      if (k.regelung === 't0') felder.push(z(p + 'schiebung', 'Saugdruckschiebung (max. Anhebung)', 'K', 0, 6, 0.5, 'Der Regler hebt den Saugdruck-Sollwert langsam an, solange alle Kühlstellen ihre Temperatur halten, und nimmt ihn zurück, sobald die kritischste Kühlstelle nicht mehr nachkommt. Bringt vor allem nachts und im Winter Einsparung. 0 = aus.'));
      felder.push(z(p + 'nz', 'Neutrale Zone', eh, 0.2, 6, 0.1, 'Innerhalb der neutralen Zone schaltet der Regler keine Stufen. Zu schmal: Takten. Zu breit: Saugdruck pendelt weit.'));
      felder.push(z(p + 'kp', 'Verstärkung Kp', '%/' + eh, 2, 100, 1, 'Proportionalanteil der Leistungsanforderung je Kelvin Regelabweichung (außerhalb der neutralen Zone).'));
      felder.push(z(p + 'tn', 'Nachstellzeit Tn', 's', 10, 900, 10, 'Integralanteil. Kurze Nachstellzeit regelt schnell nach, neigt aber zum Überschwingen.'));
      felder.push(z(p + 'verzAuf', 'Stufenverzögerung zu', 's', 5, 600, 5, 'Wartezeit, bevor die nächste Verdichterstufe zuschaltet.'));
      felder.push(z(p + 'verzAb', 'Stufenverzögerung ab', 's', 5, 600, 5, 'Wartezeit, bevor eine Stufe abschaltet.'));
      felder.push(z(p + 'minAus', 'Mindeststillstandszeit', 's', 30, 900, 10, 'Herstellervorgabe für Hubkolbenverdichter: höchstens 6 bis 8 Starts pro Stunde. Zu kurze Stillstandszeiten erhöhen den Verschleiß.'));
      if (k.regelung === 't0' && !nh3) felder.push(z(p + 'tdBegr', 'Druckgasbegrenzung (Abstand zu td max)', 'K', 0, 25, 1, 'Nähert sich die Druckgastemperatur der Abschaltgrenze bis auf diesen Abstand, hebt der Verbundregler den Saugdruck-Sollwert schrittweise an (max. 8 K) und vermeidet so Störabschaltungen. 0 = aus.'));
      if (k.regelung !== 'pmd') felder.push(z(p + 'ndAus', k.regelung === 'vorlauf' ? 'ND-Abschaltung t₀' : 'ND-Sicherheitsabschaltung t₀', '°C', -55, 5, 0.5, 'Unterschreitet die Verdampfungstemperatur diesen Wert, schaltet die Sicherheitskette alle Verdichter des Kreises ab.'));
      if (nh3) {
        felder.push(z(p + 'umlauf', 'Umlaufzahl der Kältemittelpumpe', '-fach', 1, 6, 0.25, 'Verhältnis von umgepumpter zu verdampfender Flüssigkeit. Unter etwa 2,5 bleiben Rohre im Verdampfer trocken, die Leistung fällt. Darüber steigen Pumpenstrom und Druckverlust in der nassen Rücklaufleitung. Üblich sind 3 bis 4.'));
        felder.push(z(p + 'niveau', 'Abscheiderniveau Soll', '%', 15, 85, 1, 'Flüssigkeitsstand im Abscheider. Zu niedrig: Die Pumpe kavitiert. Zu hoch: Beim Druckabfall schwillt der Inhalt auf und die Niveau-Höchstabschaltung (90 %) stoppt die Verdichter.'));
        felder.push(z(p + 'niveauKp', 'Niveauregler Kp', '%/%', 0.5, 20, 0.5, 'Verstärkung des Nachspeiseventils. Zu groß: Das Ventil reißt auf und zu, das Niveau pendelt.'));
        if (hatFU) felder.push({ key: p + 'fuInfo', typ: 'info', label: 'Leistungsregelung', text: k.verdichter.find(v => v.fu).umrichter ? 'Führungsverdichter mit Frequenzumrichter (36–120 %), guter Teillastwirkungsgrad.' : 'Führungsverdichter mit Leistungsschieber (25–100 %). Teillast kostet Wirkungsgrad: Bei halber Leistung braucht die Schraube noch rund 65 % des Stroms.' });
      } else if (hatFU) felder.push({ key: p + 'fuInfo', typ: 'info', label: 'Frequenzumrichter', text: 'Der erste Verdichter läuft am FU (30–70 Hz) und füllt die Lücken zwischen den Stufen.' });
      g.push({ id: 'kreis-' + k.id, titel: k.regelung === 'pmd' ? 'Parallelverdichter (PV)' : (k.regelung === 'vorlauf' ? 'Kaltwassersatz' : `Verbundregler ${k.name}`), kurz: k.id, felder });
    }
    if (co2) {
      g.push({ id: 'gk', titel: 'Gaskühler', kurz: 'GK', felder: [
        z('gk.delta', 'Austritt über Außenluft', 'K', 1, 10, 0.5, 'Sollwert der Lüfterregelung: Gaskühleraustritt = Außentemperatur + Abstand. Kleiner Abstand senkt den Hochdruck, kostet aber Lüfterstrom (Leistung ~ Drehzahl³).'),
        z('gk.tMin', 'Austritt Minimum', '°C', 0, 25, 0.5, 'Untergrenze für den Gaskühleraustritt im Winter. Zu kalt: Hochdruck und Mitteldruck fallen, die Expansionsventile haben zu wenig Druckdifferenz.'),
        z('gk.kp', 'Lüfterregler Kp', '%/K', 2, 60, 1, 'Verstärkung der Lüfterregelung.'),
        ...(def.booster.adia.eta > 0 ? [z('gk.adiaEin', 'Befeuchtung ein ab Außenluft', '°C', 10, 45, 0.5, 'Ab dieser Außentemperatur werden die Matten vor dem Gaskühler benetzt. Die Zuluft kühlt sich zu etwa 80 % bis zur Feuchtkugeltemperatur ab. Früh einschalten spart mehr Strom, kostet aber Wasser (4 €/m³).')] : [])
      ] });
      if (def.booster.ej.m > 0) g.push({ id: 'ej', titel: 'Ejektor', kurz: 'EJ', felder: [
        z('ej.freigabe', 'Freigabe ab Gaskühleraustritt', '°C', 10, 45, 0.5, 'Der Ejektor nutzt die Entspannungsenergie aus dem Hochdruck, saugt Dampf von der MT-Saugseite an und hebt ihn auf Mitteldruck. Er lohnt sich, sobald der Hochdruck deutlich über dem Mitteldruck liegt (ab etwa 20–25 °C).'),
        z('ej.anteil', 'Anteil am Hochdruckstrom', '%', 0, 100, 5, 'Welcher Teil des Hochdruckstroms höchstens über den Ejektor statt über das HD-Ventil läuft. Ein Rest über das HD-Ventil hält die Regelung ruhig.')
      ] });
      g.push({ id: 'hpv', titel: 'Hochdruckventil', kurz: 'HD', felder: [
        z('hpv.steigung', 'Kennlinie Steigung', 'bar/K', 1.5, 3.5, 0.05, 'Transkritisch: Hochdruck-Soll = Steigung × Gaskühleraustritt + Versatz. Das Optimum liegt grob bei 2,5–2,9 bar/K.'),
        z('hpv.offset', 'Kennlinie Versatz', 'bar', -30, 20, 0.5, 'Versatz der Hochdruck-Kennlinie.'),
        z('hpv.sc', 'Unterkühlung subkritisch', 'K', 0, 10, 0.5, 'Subkritisch regelt das HD-Ventil auf Unterkühlung am Gaskühleraustritt. Ohne Unterkühlung strömt Dampf durchs Ventil, der Flashgasanteil steigt.'),
        z('hpv.hdMin', 'Hochdruck Minimum', 'bar', 35, 70, 0.5, 'Mindest-Hochdruck. Muss über dem Mitteldruck liegen, damit das HD-Ventil genug Druckgefälle hat.'),
        z('hpv.hdMax', 'Hochdruck Maximum', 'bar', 80, 115, 0.5, 'Obergrenze des Sollwerts, unterhalb des HD-Pressostats (110 bar) und des Sicherheitsventils (120 bar).'),
        z('hpv.kp', 'Ventilregler Kp', '%/bar', 0.5, 30, 0.5, 'Verstärkung des HD-Ventilreglers.'),
        z('hpv.tn', 'Ventilregler Tn', 's', 5, 300, 5, 'Nachstellzeit des HD-Ventilreglers.')
      ] });
      g.push({ id: 'mdv', titel: 'Mitteldruck', kurz: 'MD', felder: [
        z('mdv.soll', 'Mitteldruck Soll (Sammler)', 'bar', 28, 44, 0.5, 'Sammlerdruck (absolut). Höher: weniger Flashgas, aber näher am Sicherheitsventil (45 bar). Niedriger: kleineres Druckgefälle an den MT-Expansionsventilen.'),
        z('mdv.kp', 'MD-Ventil Kp', '%/bar', 1, 60, 1, 'Verstärkung des Mitteldruckventils (Flashgas-Bypass).'),
        z('mdv.tn', 'MD-Ventil Tn', 's', 5, 300, 5, 'Nachstellzeit des Mitteldruckventils.'),
        ...(def.kreise.some(k => k.regelung === 'pmd') ? [
          z('pv.freigabe', 'PV-Freigabe ab Gaskühleraustritt', '°C', 5, 35, 0.5, 'Der Parallelverdichter lohnt sich erst bei viel Flashgas (warmer Gaskühleraustritt). Darunter übernimmt das MD-Ventil.'),
          z('pv.offset', 'MD-Ventil öffnet über PV-Soll', 'bar', 0, 5, 0.1, 'Mit Parallelverdichter regelt dieser den Mitteldruck. Das MD-Ventil greift erst bei Mitteldruck-Soll + Versatz ein.')
        ] : []),
        ...(def.booster.nk.q > 0 ? [z('nk.soll', 'Notkühlung ein ab', 'bar', 30, 44, 0.5, 'Bei Stillstand hält das Notkühlaggregat den Sammlerdruck unter dem Sicherheitsventil.')] : [])
      ] });
      if (def.booster.wrg.q > 0) g.push({ id: 'wrg', titel: 'Wärmerückgewinnung', kurz: 'WRG', felder: [
        { key: 'wrg.aktiv', typ: 'schalter', label: 'WRG freigegeben', hilfe: 'Heizwärme aus dem Druckgas (Heizungsrücklauf 30 °C). Was die WRG nicht liefert, deckt der Gaskessel.' },
        z('wrg.hdSoll', 'Hochdruck bei voller Heizanforderung', 'bar', 60, 100, 0.5, 'Mit steigender Heizanforderung hebt der Regler den Hochdruck bis zu diesem Wert an. Mehr Wärme, aber mehr Verdichterstrom.')
      ] });
    } else {
      g.push({ id: 'hd', titel: 'Verflüssigungsregler', kurz: 'VF', felder: [
        { key: 'hd.modus', typ: 'wahl', label: 'Regelart', optionen: [['gleitend', nh3 ? 'gleitend (Feuchtkugel + Abstand)' : 'gleitend (Außenluft + Abstand)'], ['fest', 'fester Sollwert']], hilfe: 'Gleitende Verflüssigung folgt der Außentemperatur und spart Verdichterenergie.' },
        z('hd.tcFest', 'Verflüssigung fest', '°C', 20, 55, 0.5, 'Fester Sollwert der Verflüssigungstemperatur.'),
        nh3 ? z('hd.delta', 'Abstand zur Feuchtkugel', 'K', 4, 20, 0.5, 'Gleitender Sollwert = Feuchtkugeltemperatur + Abstand. Der Verdunstungsverflüssiger kühlt gegen die Feuchtkugel, nicht gegen die Außenluft – das spart im Sommer 8 bis 12 K Verflüssigung.')
          : z('hd.delta', 'Abstand zur Außenluft', 'K', 4, 20, 0.5, 'Gleitender Sollwert = Außenluft + Abstand.'),
        nh3 ? z('hd.tcMin', 'Verflüssigung Minimum', '°C', 10, 40, 0.5, 'Untergrenze. Die Heißgasabtauung braucht warmes Druckgas: Unter etwa 22 °C Verflüssigung taut sie zu langsam und die Verdampfer vereisen.')
          : z('hd.tcMin', 'Verflüssigung Minimum', '°C', 10, 40, 0.5, 'Untergrenze. Expansionsventile brauchen ein Mindest-Druckgefälle, sonst verhungern die Verdampfer.'),
        z('hd.kp', 'Lüfterregler Kp', '%/K', 2, 60, 1, 'Verstärkung der Lüfterregelung.'),
        z('hd.entlast', 'Hochdruckentlastung (Regelbereich)', 'K', 0, 10, 0.5, `Nähert sich die Verflüssigung der HD-Abschaltung (${def.grenzen.tcMax} °C) bis auf diesen Abstand, nimmt der Verbundregler schrittweise Leistung zurück. Die Kühlstellen werden etwas wärmer, aber die Anlage bleibt am Netz. 0 = aus.`)
      ] });
    }
    for (const ks of def.kuehlstellen) {
      const p = `ks.${ks.id}.`, felder = [];
      if (ks.art !== 'wasser') {
        felder.push(z(p + 'tSoll', 'Raumtemperatur Soll', '°C', -30, 12, 0.5, 'Thermostat am Rückluftfühler. Die Ware folgt träge der Lufttemperatur.'));
        felder.push(z(p + 'hyst', 'Schaltdifferenz', 'K', 0.5, 6, 0.1, 'Thermostat-Hysterese: das Magnetventil bzw. EEV schließt bei Soll − ½·Differenz, öffnet bei Soll + ½·Differenz.'));
      }
      if (ks.ventil.typ === 'eev') {
        felder.push(z(p + 'shSoll', 'Überhitzung Soll', 'K', 1, 15, 0.1, `Sollwert der Überhitzungsregelung am Verdampferaustritt. Unterhalb der minimal stabilen Überhitzung (hier etwa ${ks.mss.toFixed(1)} K) beginnt das Pendeln, Flüssigkeit kann zum Verdichter gelangen.`));
        felder.push(z(p + 'kp', 'EEV Kp', '%/K', 0.5, 30, 0.5, 'Verstärkung des Überhitzungsreglers. Großes Ventil = hohe Streckenverstärkung = kleineres Kp nötig.'));
        felder.push(z(p + 'tn', 'EEV Tn', 's', 10, 600, 5, 'Nachstellzeit des Überhitzungsreglers. Die Strecke hat Totzeit (Fühler, Verdampfer), zu kurze Tn führt zum Pendeln.'));
        felder.push(z(p + 'start', 'Startöffnung', '%', 0, 80, 1, 'Ventilöffnung beim Kühlbeginn, bevor der Regler übernimmt.'));
      } else if (ks.ventil.typ === 'tev') {
        felder.push(z(p + 'shStat', 'Statische Überhitzung (Feder)', 'K', 2, 12, 0.5, 'Federeinstellung des thermostatischen Expansionsventils. Das Ventil öffnet erst über dieser Überhitzung und hat einen Proportionalbereich von etwa 4 K.'));
      }
      if (ks.abtauArt !== 'keine') {
        felder.push(z(p + 'abtauIntervall', 'Abtauintervall', 'h', 0, 24, 1, '0 = keine Abtauung. Zu selten: Reif isoliert den Verdampfer. Zu oft: Energie und Temperaturspitzen.'));
        felder.push(z(p + 'abtauStart', 'Erste Abtauung um', 'h', 0, 23.5, 0.5, 'Uhrzeit der ersten Abtauung. Versetzte Startzeiten vermeiden den Abtausturm (alle Kühlstellen ziehen gleichzeitig herunter).'));
        if (ks.abtauArt !== 'umluft') felder.push(z(p + 'abtauEnde', 'Abtauende Fühler', '°C', 2, 25, 0.5, 'Abtauung endet, wenn der Verdampferfühler diese Temperatur erreicht.'));
        felder.push(z(p + 'abtauMax', 'Abtauung max. Dauer', 'min', 10, 90, 1, 'Sicherheitszeit, nach der die Abtauung immer endet.'));
        felder.push({ key: p + 'abtauBedarf', typ: 'schalter', label: 'Bedarfsabtauung', hilfe: 'Der Regler erkennt am Leistungsabfall, wie stark der Verdampfer bereift ist, und überspringt eine fällige Abtauung, wenn kaum Reif da ist (unter 30 %). Spart Energie und Temperaturspitzen, wenn das Intervall kurz gewählt ist.' });
      }
      g.push({ id: 'ks-' + ks.id, titel: ks.name, kurz: ks.id, kuehlstelle: ks.id, felder });
    }
    if (def.fernzugang) g.push({ id: 'system', titel: 'Anlagensteuerung', kurz: 'SYS', felder: [
      { key: 'system.fernzugang', typ: 'schalter', label: 'Fernzugang des Errichters', hilfe: 'Wartungszugang von außen. Solange er offen ist, kann jeder mit den alten Zugangsdaten Parameter ändern. Nach der Übergabe gehört er gesperrt oder auf den Betreiber umgestellt.' }
    ] });
    return g;
  }

  /** Werkseinstellung eines Reglers – absichtlich nicht optimal */
  function werkseinstellung(def) {
    const P = { kreise: {}, ks: {}, hd: {}, gk: {}, hpv: {}, mdv: {}, pv: {}, wrg: {}, nk: {}, ej: {}, system: {} };
    for (const k of def.kreise) {
      P.kreise[k.id] = { t0Soll: k.t0Design, vorlaufSoll: def.kws ? def.kws.vorlaufDesign : null, frostAus: 2, nz: 1, kp: 20, tn: 120, verzAuf: 60, verzAb: 30, minAus: 180, tdBegr: 0, ndAus: k.t0Design - 12, schiebung: 0, umlauf: 4, niveau: 50, niveauKp: 4 };
    }
    Object.assign(P.hd, { modus: 'fest', tcFest: 40, delta: 10, tcMin: 25, kp: 15, entlast: 0 });
    Object.assign(P.gk, { delta: 4, tMin: 10, kp: 10, adiaEin: 35 });
    Object.assign(P.ej, { freigabe: 35, anteil: 80 });
    Object.assign(P.system, { fernzugang: true });
    Object.assign(P.hpv, { steigung: 2.6, offset: 0, sc: 2, hdMin: 45, hdMax: 100, kp: 5, tn: 30 });
    Object.assign(P.mdv, { soll: 35, kp: 10, tn: 40 });
    Object.assign(P.pv, { freigabe: 20, offset: 1.5 });
    Object.assign(P.wrg, { aktiv: false, hdSoll: 80 });
    Object.assign(P.nk, { soll: 38 });
    for (const ks of def.kuehlstellen) {
      P.ks[ks.id] = { tSoll: ks.tSoll, hyst: 2, shSoll: 6, kp: 4, tn: 90, start: 30, shStat: 5, abtauIntervall: ks.abtauArt === 'keine' ? 0 : 6, abtauStart: 0, abtauEnde: 10, abtauMax: 45, abtauBedarf: false };
    }
    return P;
  }

  /** Wert über einen Pfad lesen/schreiben ("ks.K1.shSoll") */
  function lies(P, key) { return key.split('.').reduce((o, k) => o == null ? undefined : o[k], P); }
  function setze(P, key, wert) {
    const teile = key.split('.'); let o = P;
    for (let i = 0; i < teile.length - 1; i++) o = o[teile[i]] = o[teile[i]] || {};
    o[teile[teile.length - 1]] = wert;
  }
  /** Parameter tief zusammenführen (Level-Vorgaben über die Werkseinstellung) */
  function mische(basis, ueber) {
    const out = JSON.parse(JSON.stringify(basis));
    (function rek(z, q) { for (const [k, v] of Object.entries(q || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) { z[k] = z[k] || {}; rek(z[k], v); } else z[k] = v; } })(out, ueber);
    return out;
  }


  // ---------- Komponentenauswahl ----------
  /** Alle wählbaren Komponenten einer Anlage (Schlüssel wie in baue(spec, wahl)) */
  function auswahlFelder(spec) {
    const f = [];
    if (spec.typ === 'booster') f.push('gaskuehler', 'hpv', 'mdv', 'sammler', 'wrg', 'notkuehlung', 'adiabatik', 'ejektor');
    else f.push(spec.typ === 'nh3' ? 'verdunster' : 'verfluessiger');
    if (spec.typ === 'kws') f.push('kaelteTraeger');
    for (const k of spec.kreise) k.verdichter.forEach((v, i) => f.push(`kreis.${k.id}.v${i}`, `kreis.${k.id}.fu${i}`));
    if (spec.typ === 'nh3') for (const k of spec.kreise) f.push(`kreis.${k.id}.abscheider`);
    else for (const ks of spec.kuehlstellen) f.push(`ks.${ks.id}.ventil`);
    return f;
  }

  /** Titel, Optionen und Standardwert eines Auswahlfelds */
  function auswahlOptionen(spec, key) {
    const K = KATALOG, liste = (kat, info) => Object.entries(kat).map(([id, v]) => ({ id, name: v.name, info: info(v) }));
    const teile = key.split('.');
    if (teile[0] === 'kreis') {
      const kr = spec.kreise.find(k => k.id === teile[1]);
      if (teile[2] === 'abscheider') return { titel: `${kr.name}: Abscheider`, optionen: liste(K.abscheider, v => `Pumpe ${CM.zahl(v.pp, 2)} kW`), std: kr.abscheider };
      const i = +teile[2].replace(/\D/g, ''), v = kr.verdichter[i];
      if (spec.medium === 'R717' && teile[2].startsWith('fu')) return { titel: `${kr.name}: Verdichter ${i + 1} Leistungsregelung`, optionen: [{ id: true, name: 'Führungsverdichter', info: 'Schieber bzw. FU, stufenlos' }, { id: false, name: 'nur Volllast', info: 'ein / aus' }], std: !!v.fu };
      if (teile[2].startsWith('fu')) return { titel: `${kr.name}: Verdichter ${i + 1} Frequenzumrichter`, optionen: [{ id: true, name: 'mit FU', info: '30–70 Hz, stufenlose Grundlast' }, { id: false, name: 'ohne FU', info: 'fest 50 Hz' }], std: !!v.fu };
      const art = spec.medium === 'R717' ? 'NH₃-Schraube' : spec.medium === 'R744' ? (kr.id === 'LT' ? 'CO₂ subkritisch' : 'CO₂ transkritisch') : null;
      const opt = Object.entries(K.verdichter).filter(([, d]) => art ? d.art === art : !/^(CO₂|NH₃)/.test(d.art)).map(([id, d]) => ({ id, name: d.name, info: `${d.art}${d.umrichter ? ' mit FU' : ''}, ${d.vh} m³/h` }));
      if (i > 0) opt.unshift({ id: 'kein', name: 'kein Verdichter', info: 'Stufe entfällt' });
      return { titel: `${kr.name}: Verdichter ${i + 1}`, optionen: opt, std: v.typ };
    }
    if (teile[0] === 'ks') {
      const ks = spec.kuehlstellen.find(k => k.id === teile[1]);
      return { titel: `${ks.name}: Expansionsventil (Last ${ks.last} kW)`, optionen: [...liste(K.eev, v => `elektronisch, ${v.kap} kW`), ...liste(K.tev, v => `thermostatisch, ${v.kap} kW`)], std: ks.ventil };
    }
    const b = spec.booster || {};
    const tab = {
      verfluessiger: ['Verflüssiger', K.verfluessiger, v => `${v.q} kW bei 10 K, Lüfter ${v.pl} kW`, spec.hd && spec.hd.verfluessiger],
      verdunster: ['Verdunstungsverflüssiger', K.verdunster, v => `${v.q} kW bei 10 K zur Feuchtkugel, Lüfter ${v.pl} kW`, spec.hd && spec.hd.verdunster],
      adiabatik: ['Adiabatische Vorkühlung', K.adiabatik, v => v.eta ? 'Zuluft bis 80 % zur Feuchtkugel, braucht Wasser' : '—', b.adiabatik || 'keine'],
      ejektor: ['Ejektor', K.ejektor, v => v.m ? `Treibstrom ${v.m} kg/s bei 90 → 35 bar` : '—', b.ejektor || 'keiner'],
      gaskuehler: ['Gaskühler', K.gaskuehler, v => `${v.q} kW bei 4 K, Lüfter ${v.pl} kW`, spec.hd && spec.hd.gaskuehler],
      hpv: ['Hochdruckventil', K.hpv, v => `${v.m} kg/s bei 90 → 35 bar`, b.hpv],
      mdv: ['Mitteldruck-/Flashgasventil', K.mdv, v => `${v.m} kg/s Dampf bei 8 bar Δp`, b.mdv],
      sammler: ['Sammler', K.sammler, v => `${Math.round(v.v * 1000)} l`, b.sammler],
      wrg: ['Wärmerückgewinnung', K.wrg, v => v.q ? `${v.q} kW Heizleistung` : '—', b.wrg || 'keine'],
      notkuehlung: ['Notkühlung Sammler', K.notkuehlung, v => v.q ? `${v.q} kW, notstromversorgt` : '—', b.notkuehlung || 'keine'],
      kaelteTraeger: ['Kälteträger', K.kaelteTraeger, v => `Gefrierpunkt ${v.tFrost} °C, cp ${v.cp}`, spec.kws && spec.kws.kaelteTraeger]
    }[key];
    return { titel: tab[0], optionen: liste(tab[1], tab[2]), std: tab[3] };
  }

  CM.anlagen = { KATALOG, GRENZEN, KUEHLSTELLEN, baue, parameterGruppen, werkseinstellung, lies, setze, mische, auswahlFelder, auswahlOptionen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
