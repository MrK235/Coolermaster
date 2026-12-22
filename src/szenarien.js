// Umgebung (Außentemperatur, Lastprofile, Ereignisse), Kampagnen-Level und Szenario-Generator.
(function (root) {
  const CM = root.CM = root.CM || {};
  const klemm = (x, a, b) => x < a ? a : x > b ? b : x;

  // Ereignistypen: Anzeige und Wirkung
  const EREIGNISSE = {
    hitzewelle: { name: 'Hitzewelle', icon: '🔥', text: d => `Außentemperatur steigt um ${d.dT} K` },
    kaltfront: { name: 'Kaltfront', icon: '❄️', text: d => `Außentemperatur fällt um ${d.dT} K` },
    anlieferung: { name: 'Warenanlieferung', icon: '🚚', text: d => `${Math.round(d.anteil * 100)} % warme Ware (+${d.dT} K) in ${d.ziel}` },
    tuer: { name: 'Tür offen / Einräumen', icon: '🚪', text: d => `+${d.kW} kW Last an ${d.ziel}` },
    lastsprung: { name: 'Lastsprung', icon: '📈', text: d => `Last × ${d.faktor} an ${d.ziel}` },
    stromausfall: { name: 'Stromausfall', icon: '⚡', text: d => `${Math.round(d.dauerH * 60)} min ohne Strom` },
    luefterausfall: { name: 'Lüfterausfall', icon: '🌀', text: () => 'Hälfte der Verflüssiger-/Gaskühlerlüfter ausgefallen' },
    wasserausfall: { name: 'Wasserausfall', icon: '🚱', text: () => 'kein Wasser für Verdunstungsverflüssiger bzw. Befeuchtung' },
    fernzugriff: { name: 'Fernzugriff', icon: '🛰️', text: () => 'jemand greift über den offenen Fernzugang zu' }
  };

  // Feuchte Luft: Sättigungsdampfdruck (Magnus, hPa) und Feuchtkugeltemperatur (Näherung nach Stull 2011, ±0,5 K)
  const pSatt = t => 6.112 * Math.exp(17.62 * t / (243.12 + t));
  function feuchtkugel(t, rF) {
    const r = klemm(rF * 100, 5, 99);
    const w = t * Math.atan(0.151977 * Math.sqrt(r + 8.313659)) + Math.atan(t + r) - Math.atan(r - 1.676331) + 0.00391838 * Math.pow(r, 1.5) * Math.atan(0.023101 * r) - 4.686035;
    return Math.min(t, w);
  }

  function umgebung(szen, def) {
    const ev = (szen.ereignisse || []).map(e => ({ ...e, a: e.startH * 3600, b: (e.startH + (e.dauerH || 0)) * 3600 }));
    const aktiv = (typ, t) => ev.filter(e => e.typ === typ && t >= e.a && t < e.b);
    const rampe = (e, t, r = 2 * 3600) => klemm(Math.min((t - e.a) / r, (e.b - t) / r), 0, 1);
    const k = szen.klima;
    function tAussen(t) {
      const h = t / 3600;
      let ta = k.tMittel + k.amplitude * Math.sin(2 * Math.PI * (h - 9) / 24);
      for (const e of ev) if ((e.typ === 'hitzewelle' || e.typ === 'kaltfront') && t >= e.a - 7200 && t < e.b + 7200) {
        const f = klemm(Math.min((t - e.a + 7200) / 7200, (e.b + 7200 - t) / 7200), 0, 1);
        ta += (e.typ === 'hitzewelle' ? 1 : -1) * e.dT * f;
      }
      return ta;
    }
    // Der Wassergehalt der Luft bleibt über den Tag gleich, die relative Feuchte sinkt mit steigender Temperatur
    const dampfdruck = (k.rF ?? 0.65) * pSatt(k.tMittel);
    const relFeuchte = t => klemm(dampfdruck / pSatt(tAussen(t)), 0.05, 1);
    const tFeucht = t => { const ta = tAussen(t); return feuchtkugel(ta, dampfdruck / pSatt(ta)); };
    const trifft = (e, ks) => !e.ziel || e.ziel === 'alle' || e.ziel === ks.id || e.ziel === ks.d.name || e.ziel === ks.d.art;
    function last(ks, t) {
      const h = ((t / 3600) % 24 + 24) % 24, art = ks.d.art;
      let f;
      if (art === 'wasser') f = (szen.lastprofil === 'prozess') ? (h >= 6 && h < 22 ? 1 : 0.55) : (h >= 8 && h < 18 ? 1 : 0.4);
      else if (art === 'zelle' || art === 'tkzelle' || art === 'lager' || art === 'tklager') f = h >= 6 && h < 20 ? 1 : 0.75;
      else f = h >= 7 && h < 9 ? 1.1 : h >= 9 && h < 20 ? 1 : h >= 20 && h < 21 ? 0.85 : 0.6;   // Nachtabdeckung
      for (const e of ev) if (e.typ === 'lastsprung' && t >= e.a && t < e.b && trifft(e, ks)) f *= e.faktor;
      return f;
    }
    function extra(ks, t) {
      let q = 0;
      for (const e of aktiv('tuer', t)) if (trifft(e, ks)) q += e.kW;
      return q;
    }
    function ware(ks, t) {
      let q = 0;
      for (const e of aktiv('anlieferung', t)) if (trifft(e, ks)) q += ks.cWare * e.dT * e.anteil / (e.b - e.a);
      return q;
    }
    function tUmgebung(ks, t) {
      const ta = tAussen(t), u = ks.d.tUmg;
      return /zelle|lager/.test(ks.d.art) ? u + 0.4 * Math.max(0, ta - 22) : u + 0.25 * Math.max(0, ta - 26);
    }
    return {
      tAussen, tFeucht, relFeuchte, last, extra, ware, tUmgebung,
      wasser: t => !aktiv('wasserausfall', t).length,
      strom: t => !aktiv('stromausfall', t).length,
      luefterFaktor: t => aktiv('luefterausfall', t).length ? 0.5 : 1,
      tMaschinenraum: t => klemm(tAussen(t) + 8, 12, 42),
      ereignisse: ev
    };
  }

  // ---------- Kampagne „Vom Monteur zum Inbetriebnahme-Experten“ ----------
  const ks = (id, name, art, last, tSoll, ventil, extra = {}) => ({ id, name, art, last, tSoll, tol: extra.tol ?? 2, tWareMax: extra.tWareMax ?? (tSoll + 5), ventil, kreis: extra.kreis || 'NK', ...extra });

  const LEVEL = [
    {
      id: 'L1', kapitel: 1, titel: 'Die erste Kühlzelle', untertitel: 'Verdampfung, Verflüssigung, Überhitzung',
      briefing: 'Eine Molkerei-Kühlzelle mit Inverter-Verflüssigungssatz wurde gerade befüllt. Der Monteur hat alles auf Werkseinstellung gelassen: Saugdruck viel zu tief, feste Verflüssigung, hohe Überhitzung. Regle die Anlage so ein, dass die Ware sicher bei 2 °C bleibt und möglichst wenig Strom verbraucht wird. Um 9 Uhr kommt eine Lieferung.',
      ziele: ['Ware zwischen 0 und 4 °C', 'Energie mindestens so gut wie das Planungsbüro', 'keine Störabschaltung'],
      anlage: { typ: 'einzel', medium: 'R513A', name: 'Kühlzelle Molkerei',
        kreise: [{ id: 'NK', name: 'Normalkühlung', t0Design: -8, saugleitungK: 5, verdichter: [{ typ: 'SC12', fu: true }] }],
        kuehlstellen: [ks('K1', 'Kühlzelle Molkerei', 'zelle', 3.2, 2, 'E4')],
        hd: { verfluessiger: 'VF8' } },
      szenario: { seed: 101, startH: 6, dauerH: 12, klima: { tMittel: 14, amplitude: 6 },
        ereignisse: [{ typ: 'anlieferung', startH: 9, dauerH: 0.5, ziel: 'K1', anteil: 0.25, dT: 6 }, { typ: 'tuer', startH: 9, dauerH: 0.5, ziel: 'K1', kW: 1.2 }] },
      fokus: ['kreis-NK', 'hd', 'ks-K1'],
      werk: { kreise: { NK: { t0Soll: -16, nz: 1, kp: 20, tn: 120, ndAus: -30 } }, hd: { modus: 'fest', tcFest: 42 }, ks: { K1: { shSoll: 10, kp: 3, tn: 90, abtauIntervall: 6, abtauStart: 4 } } },
      referenz: { kreise: { NK: { t0Soll: -7, nz: 1.5, kp: 15, tn: 180, minAus: 240, ndAus: -25 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 }, ks: { K1: { shSoll: 5.5, kp: 3, tn: 90, abtauIntervall: 6, abtauStart: 4 } } },
      bonus: [['alarmfrei'], ['parameter', 6], ['kosten', 1.0]],
      wissen: ['t0', 'tc', 'sh']
    },
    {
      id: 'L2', kapitel: 2, titel: 'Ventil-Flüsterer', untertitel: 'EEV-Regler, MSS und Abtauung',
      briefing: 'Fleisch-Kühlzelle mit großem Expansionsventil. Die Überhitzung pendelt, der Verdichter hört man klappern. Finde Kp, Tn und einen Sollwert knapp über der minimal stabilen Überhitzung (MSS). Die Umluftabtauung muss den Verdampfer eisfrei halten.',
      ziele: ['Überhitzung ruhig, keine nassen Austritte', 'Ware 0–4 °C', 'Verdampfer bleibt eisfrei'],
      anlage: { typ: 'einzel', medium: 'R513A', name: 'Kühlzelle Fleisch',
        kreise: [{ id: 'NK', name: 'Normalkühlung', t0Design: -8, saugleitungK: 5, verdichter: [{ typ: 'SC12', fu: true }] }],
        kuehlstellen: [ks('K1', 'Kühlzelle Fleisch', 'zelle', 4.5, 1, 'E12', { mss: 3.2 })],
        hd: { verfluessiger: 'VF15' } },
      szenario: { seed: 202, startH: 0, dauerH: 24, klima: { tMittel: 16, amplitude: 7 },
        ereignisse: [{ typ: 'tuer', startH: 7, dauerH: 1, ziel: 'K1', kW: 1.5 }, { typ: 'anlieferung', startH: 14, dauerH: 0.5, ziel: 'K1', anteil: 0.2, dT: 5 }] },
      fokus: ['ks-K1', 'kreis-NK', 'hd'],
      werk: { kreise: { NK: { t0Soll: -8, ndAus: -25 } }, hd: { modus: 'gleitend', delta: 10, tcMin: 25 }, ks: { K1: { shSoll: 3, kp: 12, tn: 20, start: 50, abtauIntervall: 12, abtauStart: 2, abtauMax: 20 } } },
      referenz: { kreise: { NK: { t0Soll: -7, ndAus: -25 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 }, ks: { K1: { shSoll: 5, kp: 2, tn: 120, start: 15, abtauIntervall: 6, abtauStart: 2, abtauMax: 45 } } },
      bonus: [['alarmfrei'], ['einmal'], ['kosten', 0.94]],
      wissen: ['eev', 'mss', 'abtau']
    },
    {
      id: 'L3', kapitel: 3, titel: 'Tiefkühlzelle im Hochsommer', untertitel: 'Druckgastemperatur, Verflüssiger, elektrische Abtauung',
      briefing: 'TK-Zelle mit R448A bei 36 °C Außentemperatur. R448A hat hohe Druckgastemperaturen. Zu hohe Überhitzung und eine zu hohe Verflüssigung schalten den Verdichter über die Druckgastemperatur ab. Stelle die elektrische Abtauung so ein, dass sie eisfrei endet, ohne die Ware anzuwärmen.',
      ziele: ['Ware −18 °C oder kälter', 'keine Abschaltung über Druckgastemperatur oder Hochdruck', 'Abtauung beendet sich über den Fühler'],
      anlage: { typ: 'einzel', medium: 'R448A', name: 'TK-Zelle',
        kreise: [{ id: 'TK', name: 'Tiefkühlung', t0Design: -30, saugleitungK: 6, verdichter: [{ typ: 'HK23', fu: true }] }],
        kuehlstellen: [ks('K1', 'TK-Zelle', 'tkzelle', 3.5, -21, 'E4', { kreis: 'TK', tol: 3, tWareMax: -15 })],
        hd: { verfluessiger: 'VF15' } },
      szenario: { seed: 303, startH: 6, dauerH: 18, klima: { tMittel: 27, amplitude: 7 }, ereignisse: [{ typ: 'hitzewelle', startH: 11, dauerH: 6, dT: 4 }, { typ: 'tuer', startH: 10, dauerH: 0.5, ziel: 'K1', kW: 1 }] },
      fokus: ['kreis-TK', 'hd', 'ks-K1'],
      werk: { kreise: { TK: { t0Soll: -34, ndAus: -45 } }, hd: { modus: 'fest', tcFest: 48 }, ks: { K1: { shSoll: 12, kp: 3, tn: 90, abtauIntervall: 8, abtauStart: 6, abtauEnde: 22, abtauMax: 60 } } },
      referenz: { kreise: { TK: { t0Soll: -30, kp: 8, tn: 240, minAus: 360, ndAus: -42, tdBegr: 12 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 }, ks: { K1: { shSoll: 6, kp: 3, tn: 90, start: 50, abtauIntervall: 8, abtauStart: 6, abtauEnde: 10, abtauMax: 40 } } },
      bonus: [['alarmfrei'], ['spitze', 4.5], ['kosten', 0.98]],
      wissen: ['td', 'tc', 'abtau']
    },
    {
      id: 'L4', kapitel: 4, titel: 'Der Verbund taktet', untertitel: 'Neutrale Zone, Stufen, Frequenzumrichter, Abtausturm',
      briefing: 'Supermarkt mit sechs Kühlstellen an einem R513A-Verbund (drei Hubkolbenverdichter, einer am FU). Mit der Werkseinstellung takten die Verdichter, nachts schaltet der Niederdruck ab und alle Kühlstellen tauen gleichzeitig ab. Bring Ruhe in den Verbund.',
      ziele: ['höchstens 6 Starts je Verdichter und Stunde', 'keine ND-Abschaltung', 'alle Kühlstellen im Sollbereich'],
      anlage: { typ: 'verbund', medium: 'R513A', name: 'NK-Verbund Supermarkt',
        kreise: [{ id: 'NK', name: 'Normalkühlung', t0Design: -10, saugleitungK: 6, verdichter: [{ typ: 'HK30', fu: true }, { typ: 'HK30' }, { typ: 'HK30' }] }],
        kuehlstellen: [ks('K1', 'Molkereiregal', 'regal', 4.5, 3, 'E7'), ks('K2', 'Obst & Gemüse', 'regal', 3.5, 5, 'E4'), ks('K3', 'Fleischtheke', 'theke', 3, 1, 'E4'),
          ks('K4', 'Wurst SB', 'regal', 4, 2, 'E7'), ks('K5', 'Getränke', 'regal', 3, 6, 'E4'), ks('K6', 'Kühlzelle Molkerei', 'zelle', 3.5, 2, 'E7')],
        hd: { verfluessiger: 'VF40' } },
      szenario: { seed: 404, startH: 0, dauerH: 24, klima: { tMittel: 18, amplitude: 7 }, ereignisse: [{ typ: 'anlieferung', startH: 6, dauerH: 0.5, ziel: 'K6', anteil: 0.3, dT: 6 }] },
      fokus: ['kreis-NK', 'hd', 'ks-K1', 'ks-K2', 'ks-K3', 'ks-K4', 'ks-K5', 'ks-K6'],
      werk: { kreise: { NK: { t0Soll: -12, nz: 0.3, kp: 60, tn: 30, verzAuf: 10, verzAb: 10, minAus: 60, ndAus: -20 } }, hd: { modus: 'gleitend', delta: 10, tcMin: 25 },
        ks: Object.fromEntries(['K1', 'K2', 'K3', 'K4', 'K5', 'K6'].map(k => [k, { shSoll: 6, kp: 3, tn: 90, abtauIntervall: 6, abtauStart: 0 }])) },
      referenz: { kreise: { NK: { t0Soll: -9, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -25 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 },
        ks: Object.fromEntries(['K1', 'K2', 'K3', 'K4', 'K5', 'K6'].map((k, i) => [k, { shSoll: 5.5, kp: 3, tn: 90, abtauIntervall: 6, abtauStart: i }])) },
      bonus: [['starts', 1.5], ['alarmfrei'], ['kosten', 0.95]],
      wissen: ['nz', 'fu', 'takt', 'abtausturm']
    },
    {
      id: 'L5', kapitel: 5, titel: 'Kaltwassersatz Molkerei', untertitel: 'Vorlaufregelung, Frostschutz, Kälteträger',
      briefing: 'Die Molkerei braucht Prozesskaltwasser mit 1 °C Vorlauf. Der Kollege hat einen R290-Kaltwassersatz mit reinem Wasser vorgeschlagen. Prüfe die Komponenten, stelle Vorlauf, Frostschutz und Überhitzung ein. Ein eingefrorener Plattenverdampfer ist ein Totalschaden.',
      ziele: ['Vorlauf 1 °C ± 1 K', 'Plattenverdampfer friert nicht ein', 'Frostschutz löst nicht aus'],
      anlage: { typ: 'kws', medium: 'R290', name: 'Kaltwassersatz Prozesskühlung',
        kreise: [{ id: 'KW', name: 'Kaltwasser', t0Design: -5, regelung: 'vorlauf', saugleitungK: 3, verdichter: [{ typ: 'SC24', fu: true }, { typ: 'SC24' }, { typ: 'SC24' }] }],
        kuehlstellen: [ks('W1', 'Plattenverdampfer', 'wasser', 38, 1, 'E35', { kreis: 'KW', tWareMax: 4, mss: 2.5 })],
        hd: { verfluessiger: 'VF60' }, kws: { kaelteTraeger: 'wasser', volumen: 2, mWasser: 1.8, vorlaufDesign: 1 } },
      auswahl: ['kaelteTraeger', 'verfluessiger', 'ks.W1.ventil'],
      szenario: { seed: 505, startH: 4, dauerH: 20, klima: { tMittel: 22, amplitude: 6 }, lastprofil: 'prozess', ereignisse: [{ typ: 'lastsprung', startH: 12, dauerH: 1, ziel: 'W1', faktor: 0.3 }] },
      fokus: ['kreis-KW', 'hd', 'ks-W1'],
      werk: { kreise: { KW: { vorlaufSoll: 1, frostAus: -3, nz: 1, kp: 20, tn: 120, ndAus: -20 } }, hd: { modus: 'fest', tcFest: 45 }, ks: { W1: { shSoll: 6, kp: 2, tn: 60, start: 30 } } },
      referenz: { kreise: { KW: { vorlaufSoll: 1, frostAus: -3, nz: 1, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -16 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 }, ks: { W1: { shSoll: 5, kp: 1.5, tn: 90, start: 30 } } },
      referenzWahl: { kaelteTraeger: 'eg30', 'ks.W1.ventil': 'E60' },
      bonus: [['alarmfrei'], ['einmal'], ['kosten', 0.98]],
      wissen: ['kws', 'frost']
    },
    {
      id: 'L6', kapitel: 6, titel: 'CO₂-Booster im Winter', untertitel: 'Subkritisch: Unterkühlung, Mitteldruck, NK/TK',
      briefing: 'Ein neuer CO₂-Booster (NK = MT, TK = LT) bei 2 °C Außentemperatur. Subkritisch regelt das Hochdruckventil auf Unterkühlung. Der Gaskühler darf nicht zu kalt werden, sonst fehlt den Ventilen das Druckgefälle. Stelle Mitteldruck, Hochdruck-Grenzen und die Verbundregler NK und TK ein.',
      ziele: ['MT- und LT-Kühlstellen im Sollbereich', 'Flashgasanteil gering', 'Mitteldruck stabil, kein Sicherheitsventil'],
      anlage: boosterAnlage({ hpv: 'HPV80' }),
      szenario: { seed: 606, startH: 0, dauerH: 24, klima: { tMittel: 2, amplitude: 4 }, ereignisse: [] },
      fokus: ['kreis-MT', 'kreis-LT', 'gk', 'hpv', 'mdv'],
      werk: boosterWerk({ kreise: { MT: { t0Soll: -12 }, LT: { t0Soll: -36 } }, gk: { delta: 1, tMin: -5 }, hpv: { sc: 0, hdMin: 33 }, mdv: { soll: 31 }, ks: ksParam(() => ({ shSoll: 9 })) }),
      referenz: boosterRef({ gk: { delta: 4, tMin: 8 }, hpv: { sc: 3, hdMin: 45 }, mdv: { soll: 35 } }),
      bonus: [['starts', 1], ['spitze', 13], ['kosten', 0.96]],
      wissen: ['co2sub', 'md', 'flash', 'fgase']
    },
    {
      id: 'L7', kapitel: 7, titel: 'Transkritisch bei 36 °C', untertitel: 'Hochdruck-Kennlinie und Gaskühler',
      briefing: 'Hitzewelle: Der Booster läuft transkritisch. Die Hochdruck-Kennlinie ist ab Werk viel zu flach eingestellt, der COP bricht ein und am Nachmittag droht die HD-Abschaltung. Finde die COP-optimale Kennlinie. Das Diagramm zeigt dir zum Vergleich den optimalen Hochdruck.',
      ziele: ['Hochdruck nahe am Optimum', 'keine HD-Störabschaltung', 'alle Kühlstellen im Sollbereich'],
      anlage: boosterAnlage({ hpv: 'HPV80' }),
      szenario: { seed: 707, startH: 6, dauerH: 18, klima: { tMittel: 27, amplitude: 6 }, ereignisse: [{ typ: 'hitzewelle', startH: 11, dauerH: 7, dT: 5 }] },
      fokus: ['hpv', 'gk', 'kreis-MT', 'mdv'],
      werk: boosterWerk({ hpv: { steigung: 2.0, offset: 22, hdMax: 108 }, gk: { delta: 6 } }),
      referenz: boosterRef({ hpv: { steigung: 2.7, offset: -3, hdMax: 105 }, gk: { delta: 3 } }),
      bonus: [['spitze', 57], ['einmal'], ['kosten', 0.98]],
      wissen: ['co2trans', 'kennlinie']
    },
    {
      id: 'L8', kapitel: 8, titel: 'Parallelverdichtung', untertitel: 'PV, Mitteldruck und MD-Ventil',
      briefing: 'Der Booster hat einen Parallelverdichter (PV) bekommen. Er saugt das Flashgas direkt auf Mitteldruck ab, statt es über das MD-Ventil zum MT-Verdichter zu drosseln. Lege fest, ab welcher Gaskühler-Austrittstemperatur der PV freigegeben wird, und wie MD-Ventil und PV zusammenspielen, ohne dass der PV taktet.',
      ziele: ['PV taktet nicht', 'Energie besser als Booster ohne PV', 'Mitteldruck stabil'],
      anlage: boosterAnlage({ hpv: 'HPV80', pv: true }),
      szenario: { seed: 808, startH: 0, dauerH: 24, klima: { tMittel: 21, amplitude: 8 }, ereignisse: [] },
      fokus: ['kreis-PV', 'mdv', 'hpv', 'kreis-MT'],
      werk: boosterWerk({ pv: { freigabe: 8, offset: 0 }, kreise: { PV: { nz: 0.2, kp: 40, tn: 30, verzAuf: 10, verzAb: 10, minAus: 60 } } }),
      referenz: boosterRef({ pv: { freigabe: 24, offset: 1.5 }, kreise: { PV: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } } }),
      bonus: [['starts', 1], ['spitze', 33], ['kosten', 0.98]],
      wissen: ['pv', 'flash']
    },
    {
      id: 'L9', kapitel: 9, titel: 'Wärme aus der Kälte', untertitel: 'Wärmerückgewinnung und Hochdruckanhebung',
      briefing: 'Winter im Markt: Die Heizung soll aus der Kälteanlage versorgt werden (Heizungsrücklauf 30 °C). Dafür muss der Hochdruck angehoben werden, das kostet Verdichterstrom. Finde den Punkt, an dem Strom plus Gaskessel am günstigsten sind. Achte dabei auf die Druckgastemperatur.',
      ziele: ['Gesamtkosten Strom + Gas minimal', 'Druckgastemperatur unter 140 °C', 'Kühlstellen im Sollbereich'],
      anlage: boosterAnlage({ hpv: 'HPV80', wrg: 'WRG80', qHeiz: 55 }),
      szenario: { seed: 909, startH: 0, dauerH: 24, klima: { tMittel: 1, amplitude: 4 }, ereignisse: [{ typ: 'kaltfront', startH: 14, dauerH: 8, dT: 6 }] },
      fokus: ['wrg', 'hpv', 'gk', 'mdv'],
      werk: boosterWerk({ kreise: { MT: { t0Soll: -12 } }, wrg: { aktiv: false, hdSoll: 95 } }),
      referenz: boosterRef({ wrg: { aktiv: true, hdSoll: 78 } }),
      bonus: [['einmal'], ['starts', 1], ['kosten', 1.0]],
      wissen: ['wrg', 'kennlinie']
    },
    {
      id: 'L10', kapitel: 10, titel: 'Meisterprüfung', untertitel: 'Komponenten wählen und in Betrieb nehmen',
      briefing: 'Ein kompletter CO₂-Booster für einen großen Markt, Standort mit heißen Sommern. Wähle Gaskühler, Hochdruckventil, MD-Ventil, Sammler, Parallelverdichter und Notkühlung. Danach Inbetriebnahme über 24 h: Hitzetag, Abtausturm-Gefahr und ein Stromausfall am Abend. Ohne passende Komponenten lässt sich die Anlage nicht sinnvoll einregeln.',
      ziele: ['Anlage stabil durch Hitze und Stromausfall', 'kein Sicherheitsventil, keine Warenverluste', 'Energie nahe am Planungsbüro'],
      anlage: boosterAnlage({ hpv: 'HPV50', gaskuehler: 'GK90', mdv: 'MDV10', sammler: 'S200', pv: true, notkuehlung: 'keine', mtGross: true }),
      auswahl: ['gaskuehler', 'hpv', 'mdv', 'sammler', 'notkuehlung', 'kreis.PV.v0'],
      szenario: { seed: 1010, startH: 6, dauerH: 24, klima: { tMittel: 26, amplitude: 7 }, ereignisse: [{ typ: 'hitzewelle', startH: 10, dauerH: 7, dT: 6 }, { typ: 'stromausfall', startH: 21, dauerH: 1 }, { typ: 'luefterausfall', startH: 14, dauerH: 2 }] },
      fokus: null,
      werk: boosterWerk({}),
      referenz: boosterRef({ hpv: { steigung: 2.7, offset: -3, hdMax: 105 }, gk: { delta: 3 }, pv: { freigabe: 24, offset: 1.5 }, nk: { soll: 38 }, kreise: { PV: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } } }),
      referenzWahl: { gaskuehler: 'GK180', hpv: 'HPV120', mdv: 'MDV35', sammler: 'S500', notkuehlung: 'NK4', 'kreis.PV.v0': 'CT8' },
      bonus: [['starts', 1], ['spitze', 96], ['kosten', 1.0]],
      wissen: ['auslegung', 'stillstand']
    },
    // ---------- Akt 4: Frischezentrum Nord ----------
    {
      id: 'L11', kapitel: 11, titel: 'Vierzig Grad im Schatten', untertitel: 'Adiabatische Vorkühlung, Wasser gegen Strom',
      briefing: 'Rekordsommer. Der CO₂-Booster hat Befeuchtungsmatten vor dem Gaskühler bekommen, aber niemand hat sie in Betrieb genommen. Benetzte Matten kühlen die Zuluft bis nahe an die Feuchtkugel. Das spart viel Verdichterstrom, kostet aber Wasser. Finde den richtigen Einschaltpunkt und führe Hochdruck und Parallelverdichter durch den heißesten Tag des Jahres.',
      ziele: ['keine HD-Abschaltung bei über 40 °C', 'Strom plus Wasser günstiger als das Planungsbüro', 'alle Kühlstellen im Sollbereich'],
      anlage: boosterAnlage({ hpv: 'HPV80', gaskuehler: 'GK90', pv: true, adiabatik: 'matten' }),
      szenario: { seed: 1111, startH: 6, dauerH: 24, klima: { tMittel: 28, amplitude: 9, rF: 0.48 }, ereignisse: [{ typ: 'hitzewelle', startH: 12, dauerH: 6, dT: 5 }, { typ: 'anlieferung', startH: 7, dauerH: 0.5, ziel: 'M6', anteil: 0.25, dT: 6 }] },
      fokus: ['gk', 'hpv', 'mdv', 'kreis-PV', 'kreis-MT'],
      werk: boosterWerk({ gk: { delta: 6, adiaEin: 45 }, hpv: { steigung: 2.3, offset: 0, hdMax: 108 }, pv: { freigabe: 30, offset: 0.5 } }),
      referenz: boosterRef({ gk: { delta: 3, adiaEin: 24 }, hpv: { steigung: 2.7, offset: -3, hdMax: 105 }, pv: { freigabe: 22, offset: 1.5 } }),
      bonus: [['alarmfrei'], ['kosten', 1.0], ['wasser', 2.4]],
      wissen: ['adiabatik', 'co2trans', 'kennlinie']
    },
    {
      id: 'L12', kapitel: 12, titel: 'Fremde Hände', untertitel: 'Fernzugang, Saugdruckschiebung, Bedarfsabtauung',
      briefing: 'Der Verbund im Markt am Hafen lief nach der Inbetriebnahme sauber. Seitdem steht jeden Morgen etwas anderes in der Steuerung. Der Fernzugang des Errichters ist noch offen. Nutze außerdem, was die Steuerung kann: Saugdruckschiebung für die Nachtstunden und Bedarfsabtauung statt starrer Uhrzeiten.',
      ziele: ['niemand außer dir verstellt die Anlage', 'Saugdruck nachts angehoben', 'alle Kühlstellen im Sollbereich'],
      anlage: { typ: 'verbund', medium: 'R513A', name: 'NK-Verbund Markt am Hafen', fernzugang: true,
        kreise: [{ id: 'NK', name: 'Normalkühlung', t0Design: -10, saugleitungK: 6, verdichter: [{ typ: 'HK30', fu: true }, { typ: 'HK30' }, { typ: 'HK30' }] }],
        kuehlstellen: [ks('K1', 'Molkereiregal', 'regal', 4.5, 3, 'E7'), ks('K2', 'Salatbar', 'theke', 2.5, 4, 'E4'), ks('K3', 'Fischtheke', 'theke', 3, 1, 'E4'),
          ks('K4', 'Wurst SB', 'regal', 4, 2, 'E7'), ks('K5', 'Getränke', 'regal', 3, 6, 'E4'), ks('K6', 'Kühlzelle Fisch', 'zelle', 3, 1, 'E4'), ks('K7', 'Kühlzelle Obst', 'zelle', 3, 5, 'E4')],
        hd: { verfluessiger: 'VF40' } },
      szenario: { seed: 1212, startH: 12, dauerH: 24, klima: { tMittel: 13, amplitude: 5 }, ereignisse: [
        { typ: 'anlieferung', startH: 15, dauerH: 0.5, ziel: 'K6', anteil: 0.3, dT: 5 },
        { typ: 'fernzugriff', geheim: true, startH: 25.5, aender: { 'kreise.NK.t0Soll': -18, 'kreise.NK.nz': 0.3, 'kreise.NK.kp': 60, 'kreise.NK.schiebung': 0, 'hd.modus': 'fest', 'hd.tcFest': 45, 'ks.K1.abtauStart': 2, 'ks.K2.abtauStart': 2, 'ks.K3.abtauStart': 2, 'ks.K4.abtauStart': 2 } }] },
      fokus: ['system', 'kreis-NK', 'hd', 'ks-K1', 'ks-K2', 'ks-K3', 'ks-K4', 'ks-K5', 'ks-K6', 'ks-K7'],
      werk: { kreise: { NK: { t0Soll: -13, nz: 0.8, kp: 25, tn: 120, verzAuf: 60, verzAb: 30, minAus: 180, ndAus: -25 } }, hd: { modus: 'fest', tcFest: 38 }, system: { fernzugang: true },
        ks: ksListe(7, i => ({ shSoll: 8, kp: 3, tn: 90, abtauIntervall: 4, abtauStart: i % 2 })) },
      referenz: { kreise: { NK: { t0Soll: -9.5, schiebung: 3, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -25 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 20 }, system: { fernzugang: false },
        ks: ksListe(7, i => ({ shSoll: 6.5, kp: 2.5, tn: 90, abtauIntervall: 6, abtauStart: i * 0.8, abtauBedarf: true })) },
      bonus: [['fern'], ['kosten', 0.94], ['alarmfrei']],
      wissen: ['schiebung', 'bedarf', 'fernzugang']
    },
    {
      id: 'L13', kapitel: 13, titel: 'Der Ejektor', untertitel: 'Entspannungsarbeit zurückgewinnen',
      briefing: 'Bisher ging die Energie beim Entspannen im Hochdruckventil verloren. Der Ejektor nutzt sie: Der schnelle Treibstrahl reißt Sauggas mit und hebt es auf Mitteldruck, wo der Parallelverdichter mit kleinerem Druckverhältnis übernimmt. Er funktioniert nur, wenn Mitteldruck, Freigabe und PV zusammenpassen: Je höher der Mitteldruck, desto weniger saugt er an.',
      ziele: ['Ejektor läuft über den Tag mit', 'PV nimmt das zusätzliche Gas ohne MD-Ventil auf', 'Energie besser als mit Hochdruckventil allein'],
      anlage: boosterAnlage({ hpv: 'HPV80', pv: true, pvTyp: 'CT11', ejektor: 'EJ45' }),
      szenario: { seed: 1313, startH: 0, dauerH: 24, klima: { tMittel: 26, amplitude: 7 }, ereignisse: [{ typ: 'lastsprung', startH: 16, dauerH: 2, ziel: 'M4', faktor: 1.3 }] },
      fokus: ['ej', 'mdv', 'kreis-PV', 'hpv', 'gk'],
      werk: boosterWerk({ ej: { freigabe: 45, anteil: 40 }, mdv: { soll: 38.5 }, pv: { freigabe: 32, offset: 0.5 }, gk: { delta: 6 }, hpv: { steigung: 2.4, offset: 4 }, kreise: { MT: { t0Soll: -11 }, PV: { nz: 0.2, kp: 40, tn: 30, verzAuf: 10, verzAb: 10, minAus: 60 } } }),
      referenz: boosterRef({ ej: { freigabe: 27, anteil: 90 }, mdv: { soll: 35 }, hpv: { steigung: 2.7, offset: -3, hdMax: 105 }, pv: { freigabe: 20, offset: 1.5 } }),
      bonus: [['alarmfrei'], ['kosten', 0.99], ['starts', 3.5]],
      wissen: ['ejektor', 'pv', 'md']
    },
    {
      id: 'L14', kapitel: 14, titel: 'Stechende Luft', untertitel: 'Ammoniak, Abscheider, Pumpenbetrieb',
      briefing: 'Erster Bauabschnitt im Frischezentrum: 240 kW Normalkühlung mit Ammoniak. Keine Überhitzung, keine Expansionsventile an den Kühlstellen. Eine Pumpe schickt Flüssigkeit aus dem Abscheider durch die Verdampfer, das nasse Gemisch kommt zurück. Entscheidend sind Umlaufzahl, Abscheiderniveau und die Verflüssigung gegen die Feuchtkugel. Die Heißgasabtauung braucht warmes Druckgas.',
      ziele: ['Pumpe kavitiert nicht, Niveau-Höchststand löst nicht aus', 'Verflüssigung folgt der Feuchtkugel', 'alle Lagerbereiche im Sollbereich'],
      anlage: nh3Anlage({}),
      szenario: { seed: 1414, startH: 0, dauerH: 24, klima: { tMittel: 21, amplitude: 7, rF: 0.62 }, ereignisse: [{ typ: 'anlieferung', startH: 5, dauerH: 1, ziel: 'K2', anteil: 0.25, dT: 6 }, { typ: 'tuer', startH: 13, dauerH: 2, ziel: 'K5', kW: 20 }] },
      fokus: ['kreis-NK', 'hd', 'ks-K1', 'ks-K2', 'ks-K3', 'ks-K4', 'ks-K5'],
      werk: { kreise: { NK: { t0Soll: -13, nz: 0.6, kp: 40, tn: 60, umlauf: 1.25, niveau: 74, niveauKp: 15, verzAuf: 30, verzAb: 20, ndAus: -24 } }, hd: { modus: 'fest', tcFest: 36 },
        ks: ksListe(5, () => ({ hyst: 2, abtauIntervall: 6, abtauStart: 2, abtauMax: 20, abtauEnde: 10 })) },
      referenz: { kreise: { NK: { t0Soll: -7.5, nz: 1.2, kp: 12, tn: 240, umlauf: 3.25, niveau: 45, niveauKp: 3, verzAuf: 120, verzAb: 120, minAus: 300, ndAus: -20 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 22 },
        ks: ksListe(5, i => ({ hyst: 2, abtauIntervall: 8, abtauStart: i * 1.5, abtauMax: 40, abtauEnde: 8 })) },
      bonus: [['alarmfrei'], ['kosten', 0.96], ['starts', 1.5]],
      wissen: ['nh3', 'umlauf', 'niveau', 'feuchtkugel']
    },
    {
      id: 'L15', kapitel: 15, titel: 'Minus 24 im Hochregal', untertitel: 'Zweistufig: Booster, Zwischenkühlung, Heißgas',
      briefing: 'Zweiter Bauabschnitt: das TK-Hochregal. Booster-Schrauben verdichten vom TK-Abscheider auf den NK-Abscheider, der gleichzeitig Zwischenkühler ist. Alles hängt zusammen: Eine tiefere NK-Verdampfung entlastet die Booster und belastet die Hochdruckstufe. Um 4 Uhr früh wird der Schockfroster beschickt, das reißt an beiden Abscheidern.',
      ziele: ['TK-Ware −18 °C oder kälter', 'beide Abscheider stabil, keine Niveauabschaltung', 'Abtauungen mit Heißgas werden eisfrei'],
      anlage: nh3Anlage({ tk: true }),
      szenario: { seed: 1515, startH: 0, dauerH: 24, klima: { tMittel: 17, amplitude: 7, rF: 0.65 }, ereignisse: [{ typ: 'anlieferung', startH: 4, dauerH: 1.5, ziel: 'T3', anteil: 0.25, dT: 10 }, { typ: 'anlieferung', startH: 14, dauerH: 1, ziel: 'K2', anteil: 0.2, dT: 6 }] },
      fokus: ['kreis-TK', 'kreis-NK', 'hd', 'ks-T1', 'ks-T2', 'ks-T3'],
      werk: { kreise: { NK: { t0Soll: -13, nz: 0.6, kp: 30, tn: 90, umlauf: 6, niveau: 82, niveauKp: 12, ndAus: -26 }, TK: { t0Soll: -40, nz: 0.6, kp: 30, tn: 90, umlauf: 1.25, niveau: 20, niveauKp: 1, ndAus: -46 } }, hd: { modus: 'fest', tcFest: 36 },
        ks: { ...ksListe(3, () => ({ abtauIntervall: 6, abtauStart: 2, abtauMax: 20 })), ...ksListe(3, () => ({ abtauIntervall: 6, abtauStart: 2, abtauMax: 20 }), 'T') } },
      referenz: { kreise: { NK: { t0Soll: -7.5, nz: 1.2, kp: 12, tn: 240, umlauf: 3.25, niveau: 45, niveauKp: 3, verzAuf: 120, verzAb: 120, minAus: 300, ndAus: -20 }, TK: { t0Soll: -33, nz: 1.4, kp: 12, tn: 240, umlauf: 3.25, niveau: 45, niveauKp: 3, verzAuf: 120, verzAb: 120, minAus: 300, ndAus: -42 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 23 },
        ks: { ...ksListe(3, i => ({ abtauIntervall: 8, abtauStart: i * 1.3, abtauMax: 40, abtauEnde: 8 })), ...ksListe(3, i => ({ abtauIntervall: 12, abtauStart: 5 + i * 2, abtauMax: 45, abtauEnde: 8 }), 'T') } },
      bonus: [['alarmfrei'], ['band', 1.5], ['kosten', 0.96]],
      wissen: ['zweistufig', 'heissgas', 'niveau']
    },
    {
      id: 'L16', kapitel: 16, titel: 'Frischezentrum Nord', untertitel: 'Das Finale: Vollausbau und Abnahme',
      briefing: 'Tag der Abnahme. Beide Bauabschnitte laufen zum ersten Mal zusammen, draußen sind 35 °C, und die Presse steht vor dem Tor. Die Komponentenliste stammt noch aus dem Angebot von Krahl. Prüfe Verdunstungsverflüssiger, Verdichter und Abscheider, bevor du einschaltest. Rechne damit, dass an diesem Tag alles auf einmal passiert.',
      ziele: ['Anlage übersteht Hitze, Wasserausfall und Stromausfall', 'keine Warenverluste, kein Fremdzugriff', 'Kosten nahe am Planungsbüro'],
      anlage: nh3Anlage({ tk: true, gross: true, fernzugang: true }),
      auswahl: ['verdunster', 'kreis.NK.v0', 'kreis.TK.v0', 'kreis.NK.abscheider', 'kreis.TK.abscheider'],
      szenario: { seed: 1616, startH: 4, dauerH: 24, klima: { tMittel: 25, amplitude: 7, rF: 0.6 }, ereignisse: [{ typ: 'anlieferung', startH: 6, dauerH: 1.5, ziel: 'T3', anteil: 0.25, dT: 8 }, { typ: 'hitzewelle', startH: 12, dauerH: 6, dT: 3 }, { typ: 'wasserausfall', startH: 15, dauerH: 0.75 }, { typ: 'stromausfall', startH: 21, dauerH: 0.5 },
        { typ: 'fernzugriff', geheim: true, startH: 23.5, aender: { 'kreise.NK.niveau': 84, 'kreise.TK.niveau': 84, 'kreise.TK.t0Soll': -44, 'hd.modus': 'fest', 'hd.tcFest': 40, 'kreise.NK.umlauf': 1 } }] },
      fokus: null,
      werk: { kreise: { NK: { t0Soll: -12, nz: 0.8, kp: 25, tn: 90, umlauf: 5, niveau: 68, niveauKp: 10, ndAus: -26 }, TK: { t0Soll: -38, nz: 0.8, kp: 25, tn: 90, umlauf: 2, niveau: 68, niveauKp: 10, ndAus: -46 } }, hd: { modus: 'fest', tcFest: 37 },
        ks: { ...ksListe(4, () => ({ abtauIntervall: 6, abtauStart: 2, abtauMax: 25 })), ...ksListe(4, () => ({ abtauIntervall: 6, abtauStart: 2, abtauMax: 25 }), 'T') } },
      referenz: { kreise: { NK: { t0Soll: -7.5, nz: 1.2, kp: 12, tn: 240, umlauf: 3.25, niveau: 45, niveauKp: 3, verzAuf: 120, verzAb: 120, minAus: 300, ndAus: -20 }, TK: { t0Soll: -33, nz: 1.4, kp: 12, tn: 240, umlauf: 3.25, niveau: 45, niveauKp: 3, verzAuf: 120, verzAb: 120, minAus: 300, ndAus: -42 } }, hd: { modus: 'gleitend', delta: 8, tcMin: 23, entlast: 4 }, system: { fernzugang: false },
        ks: { ...ksListe(4, i => ({ abtauIntervall: 8, abtauStart: i * 1.3, abtauMax: 40, abtauEnde: 8 })), ...ksListe(4, i => ({ abtauIntervall: 12, abtauStart: 5 + i * 1.6, abtauMax: 45, abtauEnde: 8 }), 'T') } },
      referenzWahl: { verdunster: 'VK950', 'kreis.NK.v0': 'SF400', 'kreis.TK.v0': 'SF400', 'kreis.NK.abscheider': 'AB25', 'kreis.TK.abscheider': 'AB15' },
      bonus: [['fern'], ['band', 8], ['kosten', 0.99]],
      wissen: ['entlastung', 'feuchtkugel', 'fernzugang', 'auslegung']
    }
  ];

  function ksListe(n, werte, pre = 'K') { return Object.fromEntries(Array.from({ length: n }, (_, i) => [pre + (i + 1), { ...werte(i) }])); }

  /** NH₃-Pumpenanlage: einstufige Normalkühlung, mit tk: zweistufig mit Booster-Verdichtern, gross: Vollausbau */
  function nh3Anlage(o) {
    const l = (id, name, last, tSoll, extra) => ks(id, name, 'lager', last, tSoll, 'MV', { kreis: 'NK', ...extra });
    const t = (id, name, last, tSoll, extra) => ks(id, name, 'tklager', last, tSoll, 'MV', { kreis: 'TK', tol: 3, tWareMax: -15, ...extra });
    const nk = o.gross ? [l('K1', 'Obst & Gemüse', 60, 4), l('K2', 'Fleischlager', 45, 1), l('K3', 'Molkereilager', 55, 3), l('K4', 'Kommissionierung', 50, 6)]
      : o.tk ? [l('K1', 'Obst & Gemüse', 60, 4), l('K2', 'Fleischlager', 45, 1), l('K3', 'Kommissionierung', 45, 6)]
        : [l('K1', 'Obst & Gemüse', 60, 4), l('K2', 'Fleischlager', 45, 1), l('K3', 'Molkereilager', 55, 3), l('K4', 'Kommissionierung', 45, 6), l('K5', 'Verladezone', 35, 8)];
    const tk = !o.tk ? [] : [t('T1', 'TK-Hochregal', 60, -24), t('T2', 'TK-Kommissionierung', 30, -22), t('T3', 'Schockfroster', 40, -24), ...(o.gross ? [t('T4', 'Eiscremelager', 25, -25)] : [])];
    const kreise = [{ id: 'NK', name: 'Normalkühlung', t0Design: -9, saugleitungK: 8, abscheider: o.gross ? 'AB08' : 'AB15', verdichter: o.tk ? [{ typ: 'SV400', fu: true }, { typ: 'SV250' }] : [{ typ: 'SV250', fu: true }, { typ: 'SV250' }] }];
    if (o.tk) kreise.push({ id: 'TK', name: 'Tiefkühlung (Booster)', t0Design: -34, saugleitungK: 8, ziel: 'NK', abscheider: o.gross ? 'AB08' : 'AB15', verdichter: o.gross ? [{ typ: 'SV250', fu: true }, { typ: 'SV250' }] : [{ typ: 'SV400', fu: true }, { typ: 'SV250' }] });
    return { typ: 'nh3', medium: 'R717', name: o.gross ? 'NH₃-Anlage Frischezentrum Nord' : o.tk ? 'NH₃-Anlage zweistufig' : 'NH₃-Anlage Normalkühlung', kreise, kuehlstellen: [...nk, ...tk],
      hd: { verdunster: o.gross ? 'VK350' : o.tk ? 'VK700' : 'VK500' }, fernzugang: !!o.fernzugang };
  }

  function boosterAnlage(o) {
    const gross = !!o.mtGross;
    const f = gross ? 1.5 : 1;
    const ev = e => gross ? ({ E7: 'E12', E12: 'E20' }[e] || e) : e;
    const mt = [ks('M1', 'Molkereiregal', 'regal', 7 * f, 3, ev('E12'), { kreis: 'MT' }), ks('M2', 'Obst & Gemüse', 'regal', 6 * f, 5, ev('E7'), { kreis: 'MT' }), ks('M3', 'Fleischtheke', 'theke', 5 * f, 1, ev('E7'), { kreis: 'MT' }),
      ks('M4', 'Wurst & Käse SB', 'regal', 8 * f, 2, ev('E12'), { kreis: 'MT' }), ks('M5', 'Getränke', 'regal', 6 * f, 6, ev('E7'), { kreis: 'MT' }), ks('M6', 'Kühlzelle', 'zelle', 6 * f, 2, ev('E12'), { kreis: 'MT' })];
    const lt = [ks('L1', 'TK-Truhen', 'truhe', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 }), ks('L2', 'TK-Schränke', 'truhe', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 }), ks('L3', 'TK-Zelle', 'tkzelle', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 })];
    const kreise = [
      { id: 'MT', name: 'Normalkühlung (MT)', t0Design: -8, saugleitungK: 6, verdichter: gross ? [{ typ: 'CT14', fu: true }, { typ: 'CT14' }, { typ: 'CT11' }] : o.ejektor ? [{ typ: 'CT8', fu: true }, { typ: 'CT8' }, { typ: 'CT8' }] : [{ typ: 'CT11', fu: true }, { typ: 'CT11' }, { typ: 'CT8' }] },
      { id: 'LT', name: 'Tiefkühlung (LT)', t0Design: -32, saugleitungK: 8, verdichter: gross ? [{ typ: 'CL7', fu: true }, { typ: 'CL7' }] : [{ typ: 'CL5', fu: true }, { typ: 'CL5' }] }
    ];
    if (o.pv) kreise.push({ id: 'PV', name: 'Parallelverdichter', t0Design: null, regelung: 'pmd', saugleitungK: 3, verdichter: [{ typ: o.pvTyp || (gross ? 'CT4' : 'CT6'), fu: true }] });
    return { typ: 'booster', medium: 'R744', name: 'CO₂-Booster Supermarkt', kreise, kuehlstellen: [...mt, ...lt],
      hd: { gaskuehler: o.gaskuehler || 'GK130' },
      booster: { hpv: o.hpv || 'HPV80', mdv: o.mdv || 'MDV35', sammler: o.sammler || 'S350', wrg: o.wrg || 'keine', notkuehlung: o.notkuehlung || 'keine', adiabatik: o.adiabatik || 'keine', ejektor: o.ejektor || 'keiner', qHeiz: o.qHeiz || 0 } };
  }
  function ksParam(werte) {
    return Object.fromEntries(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'L1', 'L2', 'L3'].map((k, i) => [k, { ...werte(i, k) }]));
  }
  function boosterWerk(o) {
    return CM.anlagen ? CM.anlagen.mische({
      kreise: { MT: { t0Soll: -9, nz: 1, kp: 20, tn: 120, ndAus: -20 }, LT: { t0Soll: -33, nz: 1, kp: 20, tn: 120, ndAus: -45 }, PV: { nz: 0.5, kp: 20, tn: 120, verzAuf: 60, verzAb: 30, minAus: 180 } },
      ks: ksParam((i) => ({ shSoll: 6, kp: 3, tn: 90, abtauIntervall: i >= 6 ? 8 : 6, abtauStart: 0, abtauEnde: 10 }))
    }, o) : o;
  }
  function boosterRef(o) {
    return CM.anlagen ? CM.anlagen.mische({
      kreise: { MT: { t0Soll: -7, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -18 }, LT: { t0Soll: -31, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -42 }, PV: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } },
      gk: { delta: 3, tMin: 8 }, hpv: { steigung: 2.7, offset: -3, sc: 3, hdMin: 45, hdMax: 100 }, mdv: { soll: 35 },
      ks: ksParam((i) => ({ shSoll: 5.5, kp: 3, tn: 90, abtauIntervall: i >= 6 ? 8 : 6, abtauStart: (i % 6) * 0.5 + (i >= 6 ? 3 : 0), abtauEnde: 10 }))
    }, o) : o;
  }

  // ---------- Freies Szenario ----------
  function freiesSzenario({ typ = 'verbund', jahreszeit = 'sommer', schwierig = 2, seed = Date.now() % 100000 }) {
    const r = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(seed + 7);
    const klima = { winter: { tMittel: 1, amplitude: 4 }, uebergang: { tMittel: 12, amplitude: 6 }, sommer: { tMittel: 22, amplitude: 7 }, hitze: { tMittel: 28, amplitude: 7 } }[jahreszeit];
    const pool = [];
    if (jahreszeit === 'sommer' || jahreszeit === 'hitze') pool.push({ typ: 'hitzewelle', dauerH: 5 + Math.round(r() * 3), dT: 3 + Math.round(r() * 4) });
    if (jahreszeit === 'winter') pool.push({ typ: 'kaltfront', dauerH: 6, dT: 5 });
    pool.push({ typ: 'anlieferung', dauerH: 0.5, anteil: 0.25, dT: 6 }, { typ: 'tuer', dauerH: 0.5, kW: 1.5 }, { typ: 'lastsprung', dauerH: 2, faktor: 1.3 });
    if (schwierig >= 2) pool.push({ typ: 'luefterausfall', dauerH: 2 });
    if (schwierig >= 3) pool.push({ typ: 'stromausfall', dauerH: 0.75 + r() });
    if (schwierig >= 2 && typ === 'nh3') pool.push({ typ: 'wasserausfall', dauerH: 0.5 });
    const n = 1 + schwierig;
    const ereignisse = [];
    for (let i = 0; i < n && pool.length; i++) { const e = pool.splice(Math.floor(r() * pool.length), 1)[0]; ereignisse.push({ ...e, startH: Math.round((2 + r() * 18) * 2) / 2 }); }
    let basis;
    if (typ === 'einzel') basis = LEVEL[0]; else if (typ === 'tk') basis = LEVEL[2]; else if (typ === 'verbund') basis = LEVEL[3]; else if (typ === 'kws') basis = LEVEL[4];
    else if (typ === 'nh3') basis = LEVEL[14]; else basis = LEVEL[7];
    const ziele = basis.anlage.kuehlstellen.map(k => k.id);
    for (const e of ereignisse) if (['anlieferung', 'tuer', 'lastsprung'].includes(e.typ)) e.ziel = ziele[Math.floor(r() * ziele.length)];
    return {
      ...basis, id: 'FREI', kapitel: null, titel: `Freies Szenario: ${basis.anlage.name}`, untertitel: `${{ winter: 'Winter', uebergang: 'Übergang', sommer: 'Sommer', hitze: 'Hitze' }[jahreszeit]}, Stufe ${schwierig}`,
      briefing: 'Zufällig erzeugter Betriebstag. Alle Regler sind frei einstellbar. Ereignisse: ' + ereignisse.map(e => `${EREIGNISSE[e.typ].icon} ${EREIGNISSE[e.typ].name} um ${fmtH(e.startH)}`).join(', ') + '.',
      szenario: { seed, startH: 0, dauerH: 24, klima, ereignisse, lastprofil: basis.szenario.lastprofil },
      fokus: null, bonus: null, auswahl: basis.auswahl || []
    };
  }
  const fmtH = h => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  CM.szenarien = { umgebung, feuchtkugel, LEVEL, EREIGNISSE, freiesSzenario, fmtH };
})(typeof globalThis !== 'undefined' ? globalThis : this);
