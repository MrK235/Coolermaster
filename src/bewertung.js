// Bewertung eines Inbetriebnahme-Laufs: Ware, Energie (gegen den Referenzlauf des Planungsbüros), Regelgüte, Sicherheit.
(function (root) {
  const CM = root.CM = root.CM || {};
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));

  const KOSTEN = { strom: 0.25, gas: 0.10, wasser: 4 };   // €/kWh, Wasser mit Abwasser €/m³
  const GEWICHT = { ware: 35, energie: 30, regel: 15, sicherheit: 20 };
  const STERNE = [70, 80, 88];
  // Gewicht je Alarmauslösung (Abzug in "Sicherheit", 5 Punkte Abzug = 0 %)
  const ALARM = { nd: 1, hd: 1.5, td: 1, sv: 3, nass: 0.5, takt: 0.25, frost: 2, abtau: 0.3, strom: 0, ware: 0, niveau: 1.5, pumpe: 0.75 };

  const energieKWh = st => st.e.verdichter + st.e.luefter + st.e.abtau + st.e.nk + (st.e.pumpen || 0);
  const kosten = st => energieKWh(st) * KOSTEN.strom + st.gas * KOSTEN.gas + (st.wasser || 0) * KOSTEN.wasser;
  const mittel = (s, q, n) => { if (!n) return { m: null, sd: null }; const m = s / n; return { m, sd: Math.sqrt(Math.max(0, q / n - m * m)) }; };
  const alarmArt = code => code.split('-')[0];

  /** Kennzahlen eines Laufs (auch für das Abnahmeprotokoll) */
  function kennzahlen(sim) {
    const st = sim.st, dauerH = Math.max(1e-6, st.dauer / 3600), E = energieKWh(st);
    const ks = sim.def.kuehlstellen.map(kd => {
      const s = st.ks[kd.id], sh = mittel(s.shSum, s.shSq, s.shN);
      return { id: kd.id, name: kd.name, art: kd.art, tSoll: kd.tSoll, tol: kd.tol, abwKh: s.abwKh, kritH: s.kritH, shMittel: sh.m, shStreu: sh.sd, shNiedrigH: s.shNiedrigH, nass: s.nass, tMin: s.tMin, tMax: s.tMax, abtauUnvollst: s.abtauUnvollst };
    });
    const kreise = sim.def.kreise.map(kd => {
      const s = st.kr[kd.id], e = mittel(s.sum, s.sq, s.n);
      return { id: kd.id, name: kd.name, regelung: kd.regelung, t0Abw: e.m, t0Streu: e.sd, rms: e.m == null ? null : Math.sqrt(e.m * e.m + e.sd * e.sd), starts: s.starts, startsProH: s.starts / Math.max(1, kd.verdichter.length) / dauerH, taktWarn: s.taktWarn };
    });
    return {
      dauerH, energie: E, eVerdichter: st.e.verdichter, eLuefter: st.e.luefter, eAbtau: st.e.abtau, eNK: st.e.nk, ePumpen: st.e.pumpen || 0, wasser: st.wasser || 0, gas: st.gas, waerme: st.waerme,
      q0: st.q0, cop: E > 0 ? st.q0 / E : null, kosten: kosten(st), pelSpitze: st.pelSpitze,
      hdGuete: st.hdGuete.n ? st.hdGuete.sum / st.hdGuete.n : null, ks, kreise, alarme: { ...st.alarme }, fatal: st.fatal
    };
  }

  /**
   * Bewertung gegen den Referenzlauf.
   * @param sim  fertiger Spielerlauf   @param ref  fertiger Referenzlauf (gleiches Szenario) oder null
   */
  function bewerte(sim, ref) {
    const k = kennzahlen(sim), r = ref ? kennzahlen(ref) : null;
    const hinweise = [], lob = [];
    const teile = [];

    // --- Ware / Vorlauf ---
    const wareTeile = k.ks.map(s => {
      const mAbw = s.abwKh / k.dauerH;          // mittlere Abweichung außerhalb des Toleranzbands in K
      let w = 1 - mAbw / 1.5 - s.kritH * 0.6;
      if (s.kritH > 0) hinweise.push(`${s.name}: ${s.art === 'wasser' ? 'Vorlauf' : 'Ware'} ${(s.kritH * 60).toFixed(0)} min über der kritischen Grenze (max. ${s.tMax.toFixed(1)} °C).`);
      else if (mAbw > 0.3) {
        const band = s.art === 'wasser' ? '' : `, Sollband ${(s.tSoll - s.tol).toFixed(1)} … ${(s.tSoll + s.tol).toFixed(1)} °C`;
        hinweise.push(`${s.name}: Temperatur im Mittel ${mAbw.toFixed(1)} K außerhalb des Sollbands (${s.art === 'wasser' ? 'Vorlauf' : 'Ware'} ${s.tMin.toFixed(1)} … ${s.tMax.toFixed(1)} °C${band}).`);
      }
      return klemm(w, 0, 1);
    });
    const ware = wareTeile.length ? wareTeile.reduce((a, b) => a + b, 0) / wareTeile.length : 1;
    teile.push({ id: 'ware', titel: 'Ware & Temperaturen', anteil: ware, max: GEWICHT.ware });
    if (ware > 0.97) lob.push('Alle Kühlstellen sicher im Sollbereich.');

    // --- Energie (spezifische Kosten je kWh Kälte gegen die Referenz) ---
    let energie = 0.6, verhaeltnis = null;
    if (r && r.q0 > 0 && k.q0 > 0) {
      const spez = k.kosten / k.q0, spezRef = r.kosten / r.q0;
      verhaeltnis = spez / spezRef;
      energie = klemm(1 - (verhaeltnis - 1) * 2.5, 0, 1);
      if (verhaeltnis < 0.98) lob.push(`Betriebskosten ${((1 - verhaeltnis) * 100).toFixed(0)} % unter dem Planungsbüro – stark!`);
      else if (verhaeltnis > 1.08) hinweise.push(`Spezifische Betriebskosten ${((verhaeltnis - 1) * 100).toFixed(0)} % über der Referenz: Saugdruck so hoch wie möglich, Verflüssigung/Hochdruck so tief wie sinnvoll, Überhitzung klein.`);
    }
    energie *= Math.min(1, ware / 0.8);   // wer die Ware nicht kühlt, spart keine Energie
    teile.push({ id: 'energie', titel: 'Energie & Kosten', anteil: energie, max: GEWICHT.energie, verhaeltnis });

    // --- Regelgüte ---
    const rg = [];
    for (const s of k.ks) {
      if (s.shMittel == null) continue;
      let g = 1 - Math.max(0, s.shMittel - 8) / 8 - Math.max(0, 3 - s.shMittel) / 3 - Math.max(0, s.shStreu - 1.5) / 6 - Math.max(0, s.nass / k.dauerH - 0.25) * 0.4;
      rg.push(klemm(g, 0, 1));
      if (s.shMittel > 9) hinweise.push(`${s.name}: Überhitzung im Mittel ${s.shMittel.toFixed(1)} K – der Verdampfer wird schlecht ausgenutzt, t₀ sinkt unnötig.`);
      else if (s.shMittel < 3 || s.nass / k.dauerH > 0.5) hinweise.push(`${s.name}: Überhitzung zu klein bzw. instabil (${s.shMittel.toFixed(1)} K, ${s.nass}× nass) – Gefahr von Flüssigkeitsschlägen.`);
      else if (s.shStreu > 2.5) hinweise.push(`${s.name}: Überhitzung schwingt (±${s.shStreu.toFixed(1)} K) – Verstärkung kleiner oder Nachstellzeit größer.`);
    }
    for (const kr of k.kreise) {
      if (kr.rms != null) { rg.push(klemm(1 - Math.max(0, kr.rms - 1) / 4, 0, 1)); if (kr.rms > 3) hinweise.push(`Verbund ${kr.id}: Saugdruck weicht im Mittel ${kr.rms.toFixed(1)} K vom Sollwert ab.`); }
      if (kr.regelung !== 'pmd' || kr.starts > 0) {
        rg.push(klemm(1 - Math.max(0, kr.startsProH - 4) / 8, 0, 1));
        if (kr.startsProH > 6) hinweise.push(`Verbund ${kr.id}: ${kr.startsProH.toFixed(1)} Starts je Verdichter und Stunde – neutrale Zone, Verzögerungen oder Mindeststillstandszeit erhöhen.`);
      }
    }
    if (k.hdGuete != null) {
      rg.push(klemm((k.hdGuete - 0.9) / 0.09, 0, 1));
      if (k.hdGuete < 0.96) hinweise.push(`Hochdruck im Mittel bei ${(k.hdGuete * 100).toFixed(0)} % des optimalen COP – Kennlinie des HD-Ventils prüfen.`);
      else lob.push('Hochdruck nahe am COP-Optimum geführt.');
    }
    const regel = rg.length ? rg.reduce((a, b) => a + b, 0) / rg.length : 1;
    teile.push({ id: 'regel', titel: 'Regelgüte', anteil: regel, max: GEWICHT.regel });

    // --- Sicherheit ---
    let abzug = 0;
    const alarmListe = [];
    for (const [code, n] of Object.entries(k.alarme)) {
      const art = alarmArt(code), g = ALARM[art] ?? 1;
      abzug += g * n;
      if (g > 0) alarmListe.push({ code, n, art });
    }
    const sicherheit = klemm(1 - abzug / 5, 0, 1);
    teile.push({ id: 'sicherheit', titel: 'Sicherheit & Störungen', anteil: sicherheit, max: GEWICHT.sicherheit, alarme: alarmListe });
    const texte = { nd: 'ND-Abschaltungen: Saugdruck fällt bis zur Sicherheitskette – Regler zu aggressiv oder Sollwert zu nah an der ND-Grenze.',
      hd: 'HD-Abschaltungen: Verflüssigung/Gaskühler überlastet oder Hochdruck-Sollwert zu hoch.', td: 'Druckgastemperatur zu hoch: Überhitzung senken, Saugdruck anheben oder Druckgasbegrenzung nutzen.',
      sv: 'Sicherheitsventil hat abgeblasen – Kältemittelverlust!', nass: 'Flüssigkeit am Verdichter: Überhitzung zu klein oder Ventile instabil.',
      takt: 'Verdichter taktet zu häufig.',
      niveau: 'Niveau-Höchststand im Abscheider: Sollniveau senken, Niveauregler ruhiger einstellen und den Saugdruck nicht schlagartig fallen lassen.',
      pumpe: 'Die Kältemittelpumpe hat kavitiert: Das Abscheiderniveau war zu niedrig oder die Nachspeisung zu träge.', frost: 'Plattenverdampfer friert – Kälteträger, Frostschutz und Vorlauf prüfen.', abtau: 'Abtauungen enden über die Sicherheitszeit: Intervall oder Abtauende anpassen.' };
    for (const art of new Set(alarmListe.map(a => a.art))) if (texte[art]) hinweise.push(texte[art]);

    let punkte = teile.reduce((s, x) => s + x.anteil * x.max, 0);
    const fatal = k.fatal;
    if (fatal) { punkte = Math.min(punkte, 40); hinweise.unshift('Abbruch: ' + fatal.text); }
    punkte = Math.round(punkte);
    const sterne = fatal ? 0 : STERNE.filter(g => punkte >= g).length;
    const de = root.CM.de || (s => s);
    return { punkte, sterne, bestanden: !fatal && punkte >= STERNE[0], teile, hinweise: hinweise.map(de), lob: lob.map(de), kennzahlen: k, referenz: r, verhaeltnis };
  }

  // ---------- Bonusziele (Schneekristalle) ----------
  // Jedes Bonusziel eines Einsatzes: [Art, Grenzwert]. ctx = { k: Kennzahlen, v: Kostenverhältnis, sim, aend: Zahl geänderter Parameter }
  const BONUS = {
    alarmfrei: { text: () => 'Keine einzige Störmeldung', pruefe: c => Object.entries(c.k.alarme).every(([code, n]) => !n || (ALARM[alarmArt(code)] ?? 1) === 0) },
    kosten: { text: g => g >= 1 ? 'Betriebskosten höchstens wie das Planungsbüro' : `Betriebskosten mindestens ${Math.round((1 - g) * 100)} % unter dem Planungsbüro`, pruefe: (c, g) => c.v != null && c.v <= g + 1e-9 },
    wasser: { text: g => `Höchstens ${CM.zahl(g, 1)} m³ Wasser verbraucht`, pruefe: (c, g) => c.k.wasser <= g },
    starts: { text: g => `Höchstens ${CM.zahl(g, 1)} Starts je Verdichter und Stunde`, pruefe: (c, g) => c.k.kreise.every(k => k.startsProH <= g) },
    spitze: { text: g => `15-min-Lastspitze höchstens ${CM.zahl(g, 1)} kW`, pruefe: (c, g) => c.k.pelSpitze <= g },
    band: { text: g => `Jede Kühlstelle höchstens ${CM.zahl(g, 1)} Kelvinstunden außerhalb des Sollbands`, pruefe: (c, g) => c.k.ks.every(s => s.abwKh <= g) },
    parameter: { text: g => `Mit höchstens ${g} geänderten Parametern`, pruefe: (c, g) => c.aend <= g },
    einmal: { text: () => 'Alles vor dem Start eingestellt, im Betrieb kein Eingriff mehr', pruefe: c => !c.sim.st.nachSpiel },
    fern: { text: () => 'Fernzugang gesperrt, bevor jemand zugreift', pruefe: c => !c.sim.meldungen.some(m => m.code === 'fern') }
  };
  const bonusText = ([art, g]) => BONUS[art].text(g);
  /** Liste [{ text, ok }]; Bonusziele zählen nur bei bestandener Abnahme */
  function bonus(level, erg, sim, anzahlAend) {
    const c = { k: erg.kennzahlen, v: erg.verhaeltnis, sim, aend: anzahlAend };
    return (level.bonus || []).map(b => ({ text: bonusText(b), ok: erg.bestanden && BONUS[b[0]].pruefe(c, b[1]) }));
  }

  /** Simulation des Referenzlaufs (Planungsbüro) für einen Level bzw. ein Szenario */
  function referenzSim(level) {
    const def = CM.anlagen.baue(level.anlage, level.referenzWahl || {});
    const P = CM.anlagen.mische(CM.anlagen.werkseinstellung(def), level.referenz);
    return CM.sim.erstelle(def, level.szenario, P, { vorlaufMin: 60 });
  }

  CM.bewertung = { bewerte, bonus, bonusText, BONUS, kennzahlen, kosten, energieKWh, referenzSim, KOSTEN, GEWICHT, STERNE };
})(typeof globalThis !== 'undefined' ? globalThis : this);
