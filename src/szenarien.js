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
    luefterausfall: { name: 'Lüfterausfall', icon: '🌀', text: () => 'Hälfte der Verflüssiger-/Gaskühlerlüfter ausgefallen' }
  };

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
    const trifft = (e, ks) => !e.ziel || e.ziel === 'alle' || e.ziel === ks.id || e.ziel === ks.d.name || e.ziel === ks.d.art;
    function last(ks, t) {
      const h = ((t / 3600) % 24 + 24) % 24, art = ks.d.art;
      let f;
      if (art === 'wasser') f = (szen.lastprofil === 'prozess') ? (h >= 6 && h < 22 ? 1 : 0.55) : (h >= 8 && h < 18 ? 1 : 0.4);
      else if (art === 'zelle' || art === 'tkzelle') f = h >= 6 && h < 20 ? 1 : 0.75;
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
      return ks.d.art === 'zelle' || ks.d.art === 'tkzelle' ? u + 0.4 * Math.max(0, ta - 22) : u + 0.25 * Math.max(0, ta - 26);
    }
    return {
      tAussen, last, extra, ware, tUmgebung,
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
      wissen: ['co2sub', 'md', 'flash']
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
      wissen: ['co2trans', 'kennlinie']
    },
    {
      id: 'L8', kapitel: 8, titel: 'Parallelverdichtung', untertitel: 'PB, Mitteldruck und MD-Ventil',
      briefing: 'Der Booster hat einen Parallelverdichter (PB) bekommen. Er saugt das Flashgas direkt auf Mitteldruck ab, statt es über das MD-Ventil zum MT-Verdichter zu drosseln. Lege fest, ab welcher Gaskühler-Austrittstemperatur der PB freigegeben wird, und wie MD-Ventil und PB zusammenspielen, ohne dass der PB taktet.',
      ziele: ['PB taktet nicht', 'Energie besser als Booster ohne PB', 'Mitteldruck stabil'],
      anlage: boosterAnlage({ hpv: 'HPV80', pb: true }),
      szenario: { seed: 808, startH: 0, dauerH: 24, klima: { tMittel: 21, amplitude: 8 }, ereignisse: [] },
      fokus: ['kreis-PB', 'mdv', 'hpv', 'kreis-MT'],
      werk: boosterWerk({ pb: { freigabe: 8, offset: 0 }, kreise: { PB: { nz: 0.2, kp: 40, tn: 30, verzAuf: 10, verzAb: 10, minAus: 60 } } }),
      referenz: boosterRef({ pb: { freigabe: 24, offset: 1.5 }, kreise: { PB: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } } }),
      wissen: ['pb', 'flash']
    },
    {
      id: 'L9', kapitel: 9, titel: 'Wärme aus der Kälte', untertitel: 'Wärmerückgewinnung und Unterkühler',
      briefing: 'Winter im Markt: Die Heizung soll aus der Kälteanlage versorgt werden (Heizungsrücklauf 30 °C). Dafür muss der Hochdruck angehoben werden, das kostet Verdichterstrom. Finde den Punkt, an dem Strom plus Gaskessel am günstigsten sind. Der Unterkühler (IWT) senkt den Flashgasanteil, treibt aber die Druckgastemperatur.',
      ziele: ['Gesamtkosten Strom + Gas minimal', 'Druckgastemperatur unter 140 °C', 'Kühlstellen im Sollbereich'],
      anlage: boosterAnlage({ hpv: 'HPV80', wrg: 'WRG80', unterkuehler: 'IWT40', qHeiz: 55 }),
      szenario: { seed: 909, startH: 0, dauerH: 24, klima: { tMittel: 1, amplitude: 4 }, ereignisse: [{ typ: 'kaltfront', startH: 14, dauerH: 8, dT: 6 }] },
      fokus: ['wrg', 'uk', 'hpv', 'gk', 'mdv'],
      werk: boosterWerk({ kreise: { MT: { t0Soll: -12 } }, wrg: { aktiv: false, hdSoll: 95 }, uk: { aktiv: true, freigabe: 0, maxSaug: 30 } }),
      referenz: boosterRef({ wrg: { aktiv: true, hdSoll: 78 }, uk: { aktiv: true, freigabe: 18, maxSaug: 12 } }),
      wissen: ['wrg', 'uk']
    },
    {
      id: 'L10', kapitel: 10, titel: 'Meisterprüfung', untertitel: 'Komponenten wählen und in Betrieb nehmen',
      briefing: 'Ein kompletter CO₂-Booster für einen großen Markt, Standort mit heißen Sommern. Wähle Gaskühler, Hochdruckventil, MD-Ventil, Sammler, Parallelverdichter und Notkühlung. Danach Inbetriebnahme über 24 h: Hitzetag, Abtausturm-Gefahr und ein Stromausfall am Abend. Ohne passende Komponenten lässt sich die Anlage nicht sinnvoll einregeln.',
      ziele: ['Anlage stabil durch Hitze und Stromausfall', 'kein Sicherheitsventil, keine Warenverluste', 'Energie nahe am Planungsbüro'],
      anlage: boosterAnlage({ hpv: 'HPV50', gaskuehler: 'GK90', mdv: 'MDV10', sammler: 'S200', pb: true, notkuehlung: 'keine', mtGross: true }),
      auswahl: ['gaskuehler', 'hpv', 'mdv', 'sammler', 'notkuehlung', 'kreis.PB.v0'],
      szenario: { seed: 1010, startH: 6, dauerH: 24, klima: { tMittel: 26, amplitude: 7 }, ereignisse: [{ typ: 'hitzewelle', startH: 10, dauerH: 7, dT: 6 }, { typ: 'stromausfall', startH: 21, dauerH: 1 }, { typ: 'luefterausfall', startH: 14, dauerH: 2 }] },
      fokus: null,
      werk: boosterWerk({}),
      referenz: boosterRef({ hpv: { steigung: 2.7, offset: -3, hdMax: 105 }, gk: { delta: 3 }, pb: { freigabe: 24, offset: 1.5 }, nk: { soll: 38 }, kreise: { PB: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } } }),
      referenzWahl: { gaskuehler: 'GK180', hpv: 'HPV120', mdv: 'MDV35', sammler: 'S500', notkuehlung: 'NK4', 'kreis.PB.v0': 'CT8' },
      wissen: ['auslegung', 'stillstand']
    }
  ];

  function boosterAnlage(o) {
    const gross = !!o.mtGross;
    const f = gross ? 1.5 : 1;
    const ev = e => gross ? ({ E7: 'E12', E12: 'E20' }[e] || e) : e;
    const mt = [ks('M1', 'Molkereiregal', 'regal', 7 * f, 3, ev('E12'), { kreis: 'MT' }), ks('M2', 'Obst & Gemüse', 'regal', 6 * f, 5, ev('E7'), { kreis: 'MT' }), ks('M3', 'Fleischtheke', 'theke', 5 * f, 1, ev('E7'), { kreis: 'MT' }),
      ks('M4', 'Wurst & Käse SB', 'regal', 8 * f, 2, ev('E12'), { kreis: 'MT' }), ks('M5', 'Getränke', 'regal', 6 * f, 6, ev('E7'), { kreis: 'MT' }), ks('M6', 'Kühlzelle', 'zelle', 6 * f, 2, ev('E12'), { kreis: 'MT' })];
    const lt = [ks('L1', 'TK-Truhen', 'truhe', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 }), ks('L2', 'TK-Schränke', 'truhe', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 }), ks('L3', 'TK-Zelle', 'tkzelle', 4 * f, -22, ev('E7'), { kreis: 'LT', tWareMax: -15 })];
    const kreise = [
      { id: 'MT', name: 'Normalkühlung (MT)', t0Design: -8, saugleitungK: 6, verdichter: gross ? [{ typ: 'CT14', fu: true }, { typ: 'CT14' }, { typ: 'CT11' }] : [{ typ: 'CT11', fu: true }, { typ: 'CT11' }, { typ: 'CT8' }] },
      { id: 'LT', name: 'Tiefkühlung (LT)', t0Design: -32, saugleitungK: 8, verdichter: gross ? [{ typ: 'CL7', fu: true }, { typ: 'CL7' }] : [{ typ: 'CL5', fu: true }, { typ: 'CL5' }] }
    ];
    if (o.pb) kreise.push({ id: 'PB', name: 'Parallelverdichter', t0Design: null, regelung: 'pmd', saugleitungK: 3, verdichter: [{ typ: gross ? 'CT4' : 'CT6', fu: true }] });
    return { typ: 'booster', medium: 'R744', name: 'CO₂-Booster Supermarkt', kreise, kuehlstellen: [...mt, ...lt],
      hd: { gaskuehler: o.gaskuehler || 'GK130' },
      booster: { hpv: o.hpv || 'HPV80', mdv: o.mdv || 'MDV35', sammler: o.sammler || 'S350', unterkuehler: o.unterkuehler || 'keiner', wrg: o.wrg || 'keine', notkuehlung: o.notkuehlung || 'keine', qHeiz: o.qHeiz || 0 } };
  }
  function ksParam(werte) {
    return Object.fromEntries(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'L1', 'L2', 'L3'].map((k, i) => [k, { ...werte(i, k) }]));
  }
  function boosterWerk(o) {
    return CM.anlagen ? CM.anlagen.mische({
      kreise: { MT: { t0Soll: -9, nz: 1, kp: 20, tn: 120, ndAus: -20 }, LT: { t0Soll: -33, nz: 1, kp: 20, tn: 120, ndAus: -45 }, PB: { nz: 0.5, kp: 20, tn: 120, verzAuf: 60, verzAb: 30, minAus: 180 } },
      ks: ksParam((i) => ({ shSoll: 6, kp: 3, tn: 90, abtauIntervall: i >= 6 ? 8 : 6, abtauStart: 0, abtauEnde: 10 }))
    }, o) : o;
  }
  function boosterRef(o) {
    return CM.anlagen ? CM.anlagen.mische({
      kreise: { MT: { t0Soll: -7, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -18 }, LT: { t0Soll: -31, nz: 1.5, kp: 15, tn: 180, verzAuf: 90, verzAb: 60, minAus: 300, ndAus: -42 }, PB: { nz: 0.6, kp: 20, tn: 90, verzAuf: 60, verzAb: 60, minAus: 240 } },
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
    const n = 1 + schwierig;
    const ereignisse = [];
    for (let i = 0; i < n && pool.length; i++) { const e = pool.splice(Math.floor(r() * pool.length), 1)[0]; ereignisse.push({ ...e, startH: Math.round((2 + r() * 18) * 2) / 2 }); }
    let basis;
    if (typ === 'einzel') basis = LEVEL[0]; else if (typ === 'tk') basis = LEVEL[2]; else if (typ === 'verbund') basis = LEVEL[3]; else if (typ === 'kws') basis = LEVEL[4];
    else basis = LEVEL[7];
    const ziele = basis.anlage.kuehlstellen.map(k => k.id);
    for (const e of ereignisse) if (['anlieferung', 'tuer', 'lastsprung'].includes(e.typ)) e.ziel = ziele[Math.floor(r() * ziele.length)];
    return {
      ...basis, id: 'FREI', kapitel: null, titel: `Freies Szenario: ${basis.anlage.name}`, untertitel: `${{ winter: 'Winter', uebergang: 'Übergang', sommer: 'Sommer', hitze: 'Hitze' }[jahreszeit]}, Stufe ${schwierig}`,
      briefing: 'Zufällig erzeugter Betriebstag. Alle Regler sind frei einstellbar. Ereignisse: ' + ereignisse.map(e => `${EREIGNISSE[e.typ].icon} ${EREIGNISSE[e.typ].name} um ${fmtH(e.startH)}`).join(', ') + '.',
      szenario: { seed, startH: 0, dauerH: 24, klima, ereignisse, lastprofil: basis.szenario.lastprofil },
      fokus: null, auswahl: basis.auswahl || []
    };
  }
  const fmtH = h => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  CM.szenarien = { umgebung, LEVEL, EREIGNISSE, freiesSzenario, fmtH };
})(typeof globalThis !== 'undefined' ? globalThis : this);
