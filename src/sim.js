// Dynamische Anlagensimulation: Kühlstellen, Verdampfer mit EEV/TEV, Verbundregler, Verflüssiger,
// CO₂-Booster (Gaskühler mit Befeuchtung, Hochdruckventil, Ejektor, Mitteldruck, Parallelverdichter, WRG),
// NH₃-Pumpenanlage (Abscheider, Verdunstungsverflüssiger, Schraubenverdichter, ein- und zweistufig), Abtauung,
// Sicherheitsketten, versteckte Fehler für den Störungsdienst. Zeitschritt 0,5 s, deterministisch über den Seed.
// Stoffwerte ausschließlich aus CM.stoff (CoolProp-Tabellen). Einheiten: bar abs., °C, kJ/kg, kg/s, kW.
(function (root) {
  const CM = root.CM = root.CM || {};
  const DT = 0.5;
  const klemm = (x, a, b) => x < a ? a : x > b ? b : x;
  const pt1 = (y, x, tau, dt) => y + (x - y) * Math.min(1, dt / tau);
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  const ANNAHMEN = {
    minLauf: 120,           // s Mindestlaufzeit Verdichter
    lambdaC: 0.045,         // Schadraumanteil (Liefergrad)
    polytrop: 1.1,
    etaMech: 0.9, etaFU: 0.97,
    tauSaug: 25,            // s Zeitkonstante Saugseite bei Auslegung
    tauFuellung: 30,        // s Füllzeit Verdampfer
    shTotzeit: 8, shTau: 12, fuehlerTau: 6,
    mssAmp: 2.0, mssBreite: 1.0,
    unterkuehlungVF: 2,     // K nach Verflüssiger/Sammler (HFKW)
    sprungAbtropfen: 180,   // s Abtropfzeit
    nassLeitungK: 0.4,      // K Druckverlust der nassen Rücklaufleitung bei 3-fachem Umlauf (NK), TK das 2,5-Fache
    niveauMax: 0.9, niveauMin: 0.1,
    wasserAbschlaemm: 1.5,  // Frischwasser je verdunstetem Wasser (Abschlämmung)
    eisFeuchte: { regal: 1, theke: 0.8, zelle: 0.6, truhe: 0.5, tkzelle: 0.7, lager: 0.5, tklager: 0.6, wasser: 0 },
    tdSperre: 600, hdSperre: 300, ndSperre: 60,
    taktGrenze: 12          // Starts je Stunde je Verdichter, ab dann Warnung
  };

  function erstelle(def, szen, P0, opts = {}) {
    const S = CM.stoff(def.medium), G = def.grenzen, A = ANNAHMEN;
    const co2 = def.typ === 'booster', kws = def.typ === 'kws', nh3 = def.typ === 'nh3';
    const P = JSON.parse(JSON.stringify(P0));
    const U = CM.szenarien.umgebung(szen, def);
    const rnd = mulberry((szen.seed || 1) * 2654435761 >>> 0);
    const dt = DT;
    let t = (szen.startH || 0) * 3600 - (opts.vorlaufMin ?? 60) * 60;
    const tStart = (szen.startH || 0) * 3600, tEnde = tStart + szen.dauerH * 3600;

    // ---------- versteckter Fehler (Störungsdienst) ----------
    // szen.stoerung = { typ, ziel?, staerke, startH, rampeH }; behebe() entfernt ihn
    const X = szen.stoerung || null;
    let xWeg = false;
    /** Stärke eines Fehlers im Moment, 0 = nicht vorhanden */
    const fehler = (typ, ziel) => X && !xWeg && X.typ === typ && (ziel == null || X.ziel == null || X.ziel === ziel)
      ? klemm((t - X.startH * 3600) / Math.max(1, (X.rampeH ?? 0.5) * 3600), 0, 1) * (X.staerke ?? 1) : 0;

    // ---------- Auslegung ----------
    const pFlDesign = co2 ? G.mdAusleg : S.pTau(G.tcAusleg);
    const hFlDesign = co2 ? S.hl(G.mdAusleg) : S.hFl(pFlDesign, S.tSiede(pFlDesign) - A.unterkuehlungVF);
    const kreise = {}, kreisListe = [];
    for (const kd of def.kreise) {
      const kr = { d: kd, id: kd.id, t0: kd.regelung === 'pmd' ? null : kd.t0Design, t0Mess: kd.t0Design, ks: [], y: 30, I: 30 / 20, timerAuf: 0, timerAb: 0,
        ndSperreBis: -1, nass: 0, m: 0, h1: 0, h2: 0, t1: kd.t0Design, t2: 60, sh1: 10, pel: 0, wetSeit: 0, schOff: 0,
        ab: kd.abscheider ? { v: kd.abscheider.v, pp: kd.abscheider.pp, lvl: 0.5, lvlMess: 0.5, u: 20, I: 5, kavBis: -1, pumpe: true, pel: 0, mFeed: 0, mFlash: 0, dT0: 0, tief: false } : null,
        verd: kd.verdichter.map(v => ({ ...v, an: false, f: v.fu ? v.fMin : 50, seit: -1e9, starts: [], startsGesamt: 0, laufzeit: 0, sperreBis: -1, m: 0, pel: 0 })) };
      kreise[kd.id] = kr; kreisListe.push(kr);
    }
    const kMT = kreise.MT, kLT = kreise.LT, kPV = kreise.PV, kNK3 = nh3 ? kreise.NK : null, kTK3 = nh3 ? kreise.TK : null;
    const ksListe = def.kuehlstellen.map((kd, i) => {
      const kr = kreise[kd.kreis];
      const p0d = S.pTau(kr.d.t0Design), dh = S.hv(p0d) - (kr.ab ? S.hl(p0d) : hFlDesign);
      const UA = kd.qVerd / kd.dtNenn;
      const mDesign = kd.qVerd / dh;
      const ks = { d: kd, id: kd.id, kr, UA, mDesign, mKap: kd.ventil.kap / dh, dpNenn: Math.max(2, pFlDesign - p0d), mFill: A.tauFuellung * mDesign,
        tLuft: kd.tSoll, tWare: kd.tSoll, tMed: kd.tSoll, F: 0.5, sh: 6, shWahr: 6, shMess: 6, shBulb: 6, rausch: 0, u: 30, I: 0, anf: true, delay: new Float32Array(Math.round(A.shTotzeit / dt)), dIdx: 0,
        eis: 0, eisRef: Math.max(1e-6, 0.12 * kd.last * 8 * 3600 / 2830 * (A.eisFeuchte[kd.art] || 0.5)), tCoil: kd.tSoll - kd.dtNenn,
        abtau: null, naechsteAbtau: null, mV: 0, mVap: 0, mLiq: 0, hVap: 0, q: 0, qLast: 0, nassEreignisse: 0, warNass: false, cWare: 0, cLuft: 0, kLW: 0,
        tVor: null, tRueck: null, eisPlatte: 0 };
      if (kd.art === 'wasser') {
        const tr = def.kws.traeger;
        ks.cTank = def.kws.volumen * 1000 * tr.cp; ks.mW = def.kws.mWasser; ks.cpW = tr.cp; ks.UA *= tr.ua;
        ks.tMed = def.kws.vorlaufDesign + 5; ks.tVor = def.kws.vorlaufDesign; ks.tRueck = ks.tMed;
      } else {
        ks.cLuft = UA * 150; ks.kLW = UA * 0.35; ks.cWare = ks.kLW * 3600 * 2.5;
      }
      kr.ks.push(ks);
      return ks;
    });
    // Saugseite: wirksames Volumen so, dass die Zeitkonstante bei Auslegung ~25 s beträgt
    for (const kr of kreisListe) {
      if (kr.d.regelung === 'pmd') continue;
      const p0d = S.pTau(kr.d.t0Design);
      let m = kr.ks.reduce((s, k) => s + k.d.last / (S.hv(p0d) - hFlDesign), 0);
      if (kr === kMT && kLT) m *= 1.5;
      if (kr === kNK3 && kTK3) m *= 1 + 1.3 * kTK3.ks.reduce((s, k) => s + k.d.last, 0) / Math.max(1, kr.ks.reduce((s, k) => s + k.d.last, 0));
      kr.mDesign = Math.max(1e-3, m);
      kr.vEff = A.tauSaug * kr.mDesign / S.rhoV(p0d);
    }
    if (kPV) kPV.mDesign = 0.3 * kMT.mDesign;

    // ---------- Hochdruckseite ----------
    const HD = { tc: 35, n: 50, I: 50 / 15, pel: 0, q: 0, sperreBis: -1 };
    if (!co2) { HD.UA = def.hd.q / 10; HD.C = HD.UA * (nh3 ? 110 : 45); HD.tc = 30; }   // Verdunstungsverflüssiger: Sprühwasserwanne speichert Wärme
    const B = co2 ? {
      pHD: 60, tGK: 15, qGK: def.hd.q * 0.4, uHPV: 40, IH: 40 / 5, pMD: 35, uMDV: 10, IM: 0, level: 0.4, charge: 0, vHP: def.hd.v, tLuftEin: 20, adiaAn: false, mTreib: 0, mSaugEj: 0, omega: 0, pSv: 0,
      hVorHPV: 250, hGK: 250, xFlash: 0.2, mHPV: 0, mFlash: 0, mMDV: 0, qWRG: 0, qHeiz: 0, sv: 0, pvFrei: false, pSoll: 60, pOpt: null, copOpt: null, cop: null, tOpt: -1e9, mNK: 0
    } : null;
    if (nh3) { HD.sammler = 0.4; HD.vSammler = 0.6 * ksListe.reduce((s, k) => s + k.d.last, 0) / 100; HD.tc = 28; }

    // ---------- Statistik ----------
    const st = {
      e: { verdichter: 0, luefter: 0, abtau: 0, nk: 0, pumpen: 0 }, waerme: 0, gas: 0, q0: 0, wasser: 0, nachSpiel: 0, letzteAenderung: null,
      pel15: [], pelSpitze: 0, pel15Sum: 0, alarme: {}, fatal: null,
      ks: Object.fromEntries(ksListe.map(k => [k.id, { abwKh: 0, kritH: 0, shSum: 0, shSq: 0, shN: 0, shNiedrigH: 0, nass: 0, tMax: -99, tMin: 99, abtauUnvollst: 0 }])),
      kr: Object.fromEntries(kreisListe.map(k => [k.id, { sum: 0, sq: 0, n: 0, starts: 0, taktWarn: 0 }])),
      hdGuete: { sum: 0, n: 0 }, dauer: 0
    };
    const meldungen = [];
    const aktiv = {};
    function melde(code, text, art = 'warn', fatal = false) {
      const jetzt = t;
      // Im Vorlauf (vor tStart) wird nichts gemeldet und keine Sperre gesetzt – sonst fehlten echte Alarme kurz nach dem Start
      if (jetzt < tStart) return;
      if (aktiv[code] != null && jetzt - aktiv[code] < 600) return;
      aktiv[code] = jetzt;
      if (jetzt >= tStart) {
        meldungen.push({ t: jetzt, code, text, art });
        if (art === 'alarm') st.alarme[code] = (st.alarme[code] || 0) + 1;
        if (fatal && !st.fatal) st.fatal = { t: jetzt, code, text };
      }
    }

    // ---------- Trends ----------
    const TREND_DT = 10;
    const nTrend = Math.ceil((tEnde - tStart) / TREND_DT) + 2;
    const kanaele = [];
    const kanal = (id, label, einheit, gruppe, quelle) => kanaele.push({ id, label, einheit, gruppe, quelle, daten: new Float32Array(nTrend).fill(NaN) });
    kanal('tA', 'Außentemperatur', '°C', 'umgebung', () => U.tAussen(t));
    kanal('pel', 'el. Leistung gesamt', 'kW', 'energie', () => pelGesamt);
    kanal('q0', 'Kälteleistung', 'kW', 'energie', () => q0Gesamt);
    for (const kr of kreisListe) {
      if (kr.d.regelung !== 'pmd') {
        kanal(`t0.${kr.id}`, `t₀ ${kr.id}`, '°C', 'saug', () => kr.t0);
        kanal(`t0s.${kr.id}`, `t₀ Soll ${kr.id}`, '°C', 'saug', () => kr.d.regelung === 'vorlauf' ? NaN : P.kreise[kr.id].t0Soll + (kr.tdOff || 0) + kr.schOff);
      }
      kanal(`y.${kr.id}`, `Leistung ${kr.id}`, '%', 'stufen', () => kr.y);
      kanal(`st.${kr.id}`, `Stufen ${kr.id}`, '', 'stufen', () => kr.verd.filter(v => v.an).length);
      const fuV = kr.verd.find(v => v.fu);
      if (fuV) kanal(`fu.${kr.id}`, `FU-Stellsignal ${kr.id}`, '%', 'stufen', () => fuV.an ? 100 * (fuV.f - fuV.fMin) / Math.max(1e-6, fuV.fMax - fuV.fMin) : 0);
      kanal(`td.${kr.id}`, `Druckgas ${kr.id}`, '°C', 'druckgas', () => kr.verd.some(v => v.an) ? kr.tdMess : NaN);
      if (kr.ab) { kanal(`lvl.${kr.id}`, `Niveau ${kr.id}`, '%', 'md', () => kr.ab.lvlMess * 100); kanal(`uf.${kr.id}`, `Nachspeisung ${kr.id}`, '%', 'ventile', () => kr.ab.u); }
      kanal(`sh1.${kr.id}`, `Sauggasüberhitzung ${kr.id}`, 'K', 'druckgas', () => kr.verd.some(v => v.an) ? kr.sh1 : NaN);
    }
    if (co2) {
      kanal('pHD', 'Hochdruck', 'bar', 'hd', () => B.pHD);
      kanal('pHDs', 'Hochdruck Soll', 'bar', 'hd', () => B.pSoll);
      kanal('pOpt', 'Hochdruck optimal', 'bar', 'hd', () => B.pOpt ?? NaN);
      kanal('pMD', 'Mitteldruck', 'bar', 'md', () => B.pMD);
      kanal('tGK', 'Gaskühleraustritt', '°C', 'gk', () => B.tGK);
      kanal('uHPV', 'HD-Ventil', '%', 'ventile', () => B.uHPV);
      kanal('uMDV', 'MD-Ventil', '%', 'ventile', () => B.uMDV);
      kanal('lvl', 'Sammlerstand', '%', 'md', () => B.level * 100);
      if (def.booster.adia.eta > 0) kanal('tEin', 'Zuluft Gaskühler', '°C', 'gk', () => B.tLuftEin);
      if (def.booster.ej.m > 0) kanal('omega', 'Ejektor Saugverhältnis', '%', 'ventile', () => B.omega * 100);
      if (def.booster.wrg.q > 0) kanal('qWRG', 'WRG-Leistung', 'kW', 'energie', () => B.qWRG);
    } else {
      kanal('tc', 'Verflüssigung t_c', '°C', 'hd', () => HD.tc);
      kanal('tcs', 't_c Soll', '°C', 'hd', () => tcSoll());
      if (nh3) kanal('tF', 'Feuchtkugel', '°C', 'umgebung', () => U.tFeucht(t));
    }
    kanal('lu', 'Lüfter Verflüssiger/GK', '%', 'ventile', () => HD.n);
    for (const ks of ksListe) {
      if (ks.d.art === 'wasser') {
        kanal(`tv.${ks.id}`, `Vorlauf ${ks.id}`, '°C', 'ks', () => ks.tVor);
        kanal(`tr.${ks.id}`, `Rücklauf ${ks.id}`, '°C', 'ks', () => ks.tRueck);
      } else {
        kanal(`tl.${ks.id}`, `Luft ${ks.id}`, '°C', 'ks', () => luftMess(ks));
        kanal(`tw.${ks.id}`, `Ware ${ks.id}`, '°C', 'ks', () => ks.tWare);
      }
      if (!ks.kr.ab) kanal(`sh.${ks.id}`, `Überhitzung ${ks.id}`, 'K', 'sh', () => ks.anf && !ks.abtau ? ks.shMess : NaN);
      kanal(`u.${ks.id}`, `Ventil ${ks.id}`, '%', 'sh', () => ks.u);
    }
    const zeit = new Float32Array(nTrend).fill(NaN);
    let nT = 0;
    function trendSchreiben() {
      if (t < tStart || nT >= nTrend) return;
      zeit[nT] = t;
      for (const k of kanaele) { const v = k.quelle(); k.daten[nT] = Number.isFinite(v) ? v : NaN; }
      nT++;
    }

    // ---------- Hilfsfunktionen ----------
    let pelGesamt = 0, q0Gesamt = 0, stromAn = true, mtLaeuft = false;
    const tcSoll = () => P.hd.modus === 'gleitend' ? Math.max(P.hd.tcMin, (nh3 ? U.tFeucht(t) : U.tAussen(t)) + P.hd.delta) : P.hd.tcFest;
    // Raumfühler: ein verstellter Fühler (Störungsdienst) zeigt zu kalt an
    const luftMess = ks => ks.tLuft - fehler('fuehlerRaum', ks.id) * 4.5;
    // Enthalpie bei p, t für CO₂ in beiden Gebieten
    const hPT = (p, tt) => p >= S.pKrit ? (tt <= 58 ? S.hFl(p, tt) : S.hDampf(p, tt)) : (tt >= S.tTau(p) ? S.hDampf(p, tt) : S.hFl(p, Math.min(tt, S.tSiede(p))));

    function naechsteAbtauung(ks) {
      const p = P.ks[ks.id];
      if (!(p.abtauIntervall > 0) || ks.d.abtauArt === 'keine') return null;
      const iv = p.abtauIntervall * 3600, s0 = p.abtauStart * 3600;
      let n = Math.ceil((t - s0) / iv);
      let tn = s0 + n * iv;
      if (tn <= t) tn += iv;
      return tn;
    }
    for (const ks of ksListe) ks.naechsteAbtau = naechsteAbtauung(ks);

    // ---------- Kühlstelle ----------
    function kuehlstelle(ks, versorg) {
      const kd = ks.d, kr = ks.kr, p = P.ks[ks.id];
      const p0 = S.pTau(kr.t0), t0 = kr.t0;
      const wasser = kd.art === 'wasser';
      // Thermostat bzw. Freigabe
      if (wasser) ks.anf = kr.verd.some(v => v.an) && stromAn;
      else {
        const tl = luftMess(ks);
        if (tl >= p.tSoll + p.hyst / 2) ks.anf = true;
        else if (tl <= p.tSoll - p.hyst / 2) ks.anf = false;
        if (!stromAn) ks.anf = false;
      }
      // Freigabe durch den Verbund (Sicherheitskette): bei ND-/HD-Störung schließen die Ventile
      const kreisFrei = stromAn && kr.ndSperreBis <= t && HD.sperreBis <= t;
      // Abtauung
      if (!wasser && stromAn && ks.naechsteAbtau != null && t >= ks.naechsteAbtau && !ks.abtau) {
        // Bedarfsabtauung: kaum Reif → fällige Abtauung überspringen
        if (!(p.abtauBedarf && ks.eis < 0.3 * ks.eisRef)) ks.abtau = { phase: 'heizen', seit: t };
        ks.naechsteAbtau = naechsteAbtauung(ks);
      }
      const heissgas = kd.abtauArt === 'heissgas', elektrisch = kd.abtauArt === 'elektrisch' || heissgas;
      const xLuefter = fehler('verdLuefter', ks.id);
      let pHeiz = 0, luefter = stromAn ? 1 : 0;
      if (ks.abtau) {
        const a = ks.abtau, dauer = t - a.seit;
        if (a.phase === 'heizen') {
          if (elektrisch && stromAn) pHeiz = kd.abtauLeistung * (1 - fehler('abtauheizung', ks.id));
          // Heißgas: Heizleistung fällt, wenn die Verflüssigung (und damit das Druckgas) zu kalt ist
          if (heissgas) pHeiz = kNK3.verd.some(v => v.an) ? kd.abtauLeistung * klemm((HD.tc - 12) / 14, 0.05, 1) : 0;
          if (elektrisch) luefter = 0;
          const ende = elektrisch ? ks.tCoil >= p.abtauEnde : ks.eis <= 1e-6 && ks.tCoil >= 1;
          if (ende || dauer >= p.abtauMax * 60) {
            if (ks.eis > 0.05 * ks.eisRef && t >= tStart) { st.ks[ks.id].abtauUnvollst++; melde('abtau-' + ks.id, `${kd.name}: Abtauung nach Sicherheitszeit beendet, Verdampfer nicht eisfrei`, 'warn'); }
            a.phase = 'abtropfen'; a.seit = t;
          }
        } else {
          if (elektrisch) luefter = 0;
          if (dauer >= A.sprungAbtropfen) { ks.abtau = null; ks.abtauEnde = t; }
        }
      }
      const kuehlen = ks.anf && !ks.abtau && kreisFrei;
      const laeuft = kr.verd.some(v => v.an);
      // Medium am Verdampfer
      const tMedEin = wasser ? ks.tMed : (ks.abtau ? ks.tCoil : ks.tLuft);
      // Eintrittszustand (Gleitung zeotroper Gemische)
      const hIn = versorg.h;
      const xIn = klemm((hIn - S.hl(p0)) / Math.max(1, S.hv(p0) - S.hl(p0)), 0, 1);
      const tIn = S.tSiede(p0) + (t0 - S.tSiede(p0)) * xIn;
      const tMittel = (tIn + t0) / 2;
      const frostF = 1 / (1 + 0.6 * Math.pow(ks.eis / ks.eisRef, 2));
      const uaEff = ks.UA * frostF * (wasser ? 1 : (luefter ? 1 - 0.75 * xLuefter : 0.15));
      if (kr.ab) return flutVerdampfer(ks, kuehlen, uaEff, p0, pHeiz, luefter, heissgas);
      let dT;
      if (wasser) {
        // Plattenverdampfer: mittlere Wassertemperatur hängt von der Leistung ab
        const k = uaEff / (2 * ks.mW * ks.cpW);
        dT = Math.max(0, (tMedEin - tMittel) / (1 + k * ks.F));
      } else dT = Math.max(0, tMedEin - tMittel);
      const dhLat = Math.max(20, S.hv(p0) - hIn);
      // Ventil
      if (kuehlen) {
        if (kd.ventil.typ === 'eev') {
          const e = ks.shMess - p.shSoll;
          const Ineu = ks.I + e * dt / p.tn;
          const u = p.kp * (e + Ineu);
          if (u > 100 && e > 0 || u < 0 && e < 0) { /* Anti-Windup */ } else ks.I = Ineu;
          ks.u = klemm(p.kp * (e + ks.I), 0, 100);
        } else {
          ks.shBulb = pt1(ks.shBulb, ks.shWahr, 30, dt);
          ks.u = klemm((ks.shBulb - p.shStat) / 4, 0, 1) * 100;
        }
      } else { ks.u = 0; ks.I = p.start / Math.max(0.1, p.kp); }
      const dp = Math.max(0, versorg.p - p0);
      const flashF = klemm(1 - 1.5 * versorg.x, 0.15, 1);
      let uIst = kuehlen ? ks.u * (1 - 0.8 * fehler('eevZu', ks.id)) : 0;
      // Ventil klemmt offen: Es speist auch bei geschlossenem Thermostat weiter ein
      const xOffen = fehler('eevOffen', ks.id);
      if (xOffen > 0 && kreisFrei && laeuft && !ks.abtau) uIst = Math.max(uIst, 85 * xOffen);
      ks.uIst = uIst;
      ks.mV = uIst / 100 * ks.mKap * Math.sqrt(dp / ks.dpNenn) * flashF;
      // Verdampfung und Füllgrad
      const qNass = uaEff * dT * ks.F;
      const mBoil = qNass / dhLat;
      let F = ks.F + (ks.mV - mBoil) * dt / ks.mFill;
      let mLiq = 0;
      if (F > 1) { mLiq = (F - 1) * ks.mFill / dt; F = 1; }
      ks.F = klemm(F, 0, 1);
      // Überhitzung: stationär aus dem überhitzten Anteil, dann Totzeit + Verzögerung
      const shSS = ks.F >= 0.999 ? 0 : Math.max(0, tMedEin - t0) * (1 - Math.exp(-3.2 * (1 - ks.F)));
      const verz = ks.delay[ks.dIdx]; ks.delay[ks.dIdx] = shSS; ks.dIdx = (ks.dIdx + 1) % ks.delay.length;
      ks.shWahr = pt1(ks.shWahr, verz, A.shTau, dt);
      // Instabilität unterhalb der minimal stabilen Überhitzung (MSS)
      ks.rausch += -ks.rausch * dt / 6 + Math.sqrt(2 * dt / 6) * gauss(rnd);
      const amp = kuehlen && ks.F > 0.5 ? A.mssAmp * Math.exp(-Math.max(0, ks.shWahr - kd.mss) / A.mssBreite) : 0;
      let shEff = ks.shWahr + amp * ks.rausch;
      if (shEff < 0) { mLiq += mBoil * Math.min(0.3, -shEff * 0.06); shEff = 0; }
      ks.sh = shEff;
      // Loser Überhitzungsfühler misst Umgebungsluft mit: Der Regler sieht zu viel Überhitzung und öffnet zu weit
      ks.shMess = pt1(ks.shMess, shEff + 6 * fehler('fuehlerSH', ks.id), A.fuehlerTau, dt) + 0.02 * gauss(rnd);
      // nasser Verdampferaustritt: zählt, wenn er länger als 10 s anhält
      if (kuehlen && laeuft && shEff < 0.5) { ks.nassSeit = (ks.nassSeit || 0) + dt; if (ks.nassSeit >= 10 && !ks.warNass) { ks.warNass = true; ks.nassEreignisse++; if (t >= tStart) st.ks[ks.id].nass++; } }
      else { ks.nassSeit = 0; if (!kuehlen || !laeuft || shEff > 2) ks.warNass = false; }
      ks.hVap = shEff > 0.05 ? S.hDampf(p0, t0 + shEff) : S.hv(p0);
      ks.mVap = mBoil; ks.mLiq = mLiq;
      const q = mBoil * (ks.hVap - hIn) + mLiq * 0;   // an das Medium abgegebene Kälte
      ks.q = q;
      // Eisbildung (nur Luftkühler unter 0 °C)
      if (!wasser) reifUndAbtau(ks, kuehlen || uIst > 0, q, tMittel, dT, pHeiz, luefter * (1 - 0.8 * xLuefter));
      raumBilanz(ks, q, pHeiz, luefter * (1 - 0.8 * xLuefter), elektrisch, kuehlen, tMittel);
      return heissgas ? 0 : pHeiz;
    }

    /** Reif am Verdampfer und Temperatur des Registers bei der Abtauung */
    function reifUndAbtau(ks, kuehlen, q, tMittel, dT, pHeiz, luefter) {
      const kd = ks.d;
      const tWand = ks.abtau ? ks.tCoil : tMittel + 0.25 * dT;
      if (kuehlen && tWand < 0) ks.eis += 0.12 * q / 2830 * (A.eisFeuchte[kd.art] || 0.5) * (1 + 3 * fehler('tuer', ks.id)) * dt;
      if (!ks.abtau) ks.tCoil = tMittel + 0.3 * dT;
      else {
        const cCoil = 4 * kd.qVerd;
        const uaCoil = ks.UA * (luefter ? 1 : 0.15);
        let qZu = pHeiz * 0.75 + (luefter ? uaCoil * (ks.tLuft - ks.tCoil) : 0);
        if (ks.tCoil < 0 || ks.eis <= 0) {
          ks.tCoil += (qZu - (luefter ? 0 : uaCoil * (ks.tCoil - ks.tLuft))) * dt / cCoil;
          if (ks.tCoil > 0 && ks.eis > 0) ks.tCoil = 0;
        } else {
          ks.eis = Math.max(0, ks.eis - Math.max(0, qZu) * dt / 334);
          ks.tCoil = 0;
        }
      }
    }

    /** Energiebilanz von Raumluft und Ware bzw. Kälteträger */
    function raumBilanz(ks, q, pHeiz, luefter, elektrisch, kuehlen, tMittel) {
      const kd = ks.d, wasser = kd.art === 'wasser';
      const lastF = U.last(ks, t);
      if (wasser) {
        const qVerbr = kd.last * lastF + U.extra(ks, t);
        ks.qLast = qVerbr;
        ks.tRueck = ks.tMed;
        ks.tVor = ks.tMed - q / (ks.mW * ks.cpW);
        ks.tMed += (qVerbr - q) * dt / ks.cTank;
        // Frost im Plattenverdampfer
        const tWand = tMittel + 0.3 * (ks.tVor - tMittel);
        if (kuehlen && tWand < def.kws.traeger.tFrost - 1) {
          ks.eisPlatte += dt;
          if (ks.eisPlatte > 30) melde('frost-' + ks.id, `${kd.name}: Plattenverdampfer friert ein (Wand ${tWand.toFixed(1)} °C)`, 'alarm', ks.eisPlatte > 120);
        } else ks.eisPlatte = Math.max(0, ks.eisPlatte - dt * 0.2);
      } else {
        const tUmg = U.tUmgebung(ks, t);
        const qLast = kd.last * lastF * (tUmg - ks.tLuft) / (kd.tUmg - kd.tSoll) + U.extra(ks, t) + 0.55 * kd.last * fehler('tuer', ks.id);
        ks.qLast = qLast;
        const qLuefter = luefter ? kd.luefter * kd.qVerd : 0;
        const qAbtauLuft = ks.abtau ? pHeiz * 0.25 + (luefter ? ks.UA * (ks.tCoil - ks.tLuft) * 0 : ks.UA * 0.15 * (ks.tCoil - ks.tLuft)) : 0;
        const qVerdLuft = ks.abtau && luefter ? ks.UA * (ks.tLuft - ks.tCoil) : 0;
        ks.tLuft += (qLast - q - qVerdLuft + qLuefter + qAbtauLuft + ks.kLW * (ks.tWare - ks.tLuft)) * dt / ks.cLuft;
        ks.tWare += (ks.kLW * (ks.tLuft - ks.tWare) + U.ware(ks, t)) * dt / ks.cWare;
        ks.tMed = ks.tLuft;
      }
    }

    /** Überfluteter Verdampfer (NH₃-Pumpenbetrieb): keine Überhitzungsregelung, Leistung hängt an der Umlaufzahl */
    function flutVerdampfer(ks, kuehlen, uaEff, p0, pHeiz, luefter, heissgas) {
      const kr = ks.kr, ab = kr.ab, n = ab.pumpe ? P.kreise[kr.id].umlauf : 0;
      const offen = kuehlen && n > 0;
      // Benetzung: 1-fach ≈ 50 %, 2-fach ≈ 85 %, 3-fach ≈ 95 % der Nennleistung
      ks.F = pt1(ks.F, offen ? 1 - 0.5 * Math.exp(-1.2 * (n - 1)) : 0, 60, dt);
      // Druckverlust der nassen Rücklaufleitung hebt die Verdampfungstemperatur im Verdampfer an
      const dtNass = A.nassLeitungK * Math.pow(n / 3, 1.6) * (kr === kTK3 ? 2.5 : 1);
      const tV = kr.t0 + dtNass, dT = Math.max(0, ks.tLuft - tV);
      const q = uaEff * dT * ks.F;
      ks.u = offen ? 100 : 0; ks.uIst = ks.u; ks.mV = 0; ks.mLiq = 0;
      ks.hVap = S.hv(p0); ks.mVap = q / (S.hv(p0) - S.hl(p0)); ks.q = q; ks.sh = ks.shWahr = ks.shMess = 0;
      reifUndAbtau(ks, offen, q, tV, dT, pHeiz, luefter);
      raumBilanz(ks, q, pHeiz, luefter, true, kuehlen, tV);
      ks.qHG = heissgas ? pHeiz : 0;
      return 0;
    }

    // ---------- Verdichter einer Gruppe ----------
    function verdichterRechnen(kr, p1, hEin, p2) {
      // Saugleitung bringt Wärme ein, dann Verdichtereintritt
      const h1 = hEin + (kr.d.regelung === 'pmd' ? 3 : kr.d.saugleitungK) * 1.0;
      const hv1 = S.hv(p1);
      let t1, wet = false;
      if (h1 < hv1) { wet = true; t1 = S.tTau(p1); kr.sh1 = -(hv1 - h1) / 2; }
      else { t1 = S.tDampfVonH(p1, h1); kr.sh1 = t1 - S.tTau(p1); }
      const pi = Math.max(1.01, p2 / p1);
      const lam = klemm(1 - A.lambdaC * (Math.pow(pi, 1 / A.polytrop) - 1), 0, 1);
      const schraube = kr.ab != null, xVent = fehler('verdVentil');
      // Schraube: kaum Schadraum, Liefergrad fällt nur leicht mit dem Druckverhältnis; Bestpunkt um pi ≈ 4
      const eta = schraube ? klemm(0.78 - 0.0035 * Math.pow(pi - 4, 2), 0.58, 0.78) : klemm(0.70 - 0.004 * Math.pow(pi - 3, 2), 0.56, 0.70);
      const lamV = schraube ? klemm(0.95 - 0.01 * pi, 0.7, 0.95) : lam;
      const rho1 = wet ? S.rhoV(p1) : S.rhoDampf(p1, t1);
      // Liegt der Enddruck (kurzzeitig) nicht über dem Saugdruck, rechnet der Verdichter mit dem Mindest-Druckverhältnis
      // statt mit negativer Arbeit (sonst würde die el. Leistung negativ)
      const v = S.verdichte(p1, Math.max(t1, S.tTau(p1) + 0.05), Math.max(p2, p1 * 1.01), eta);
      // Verdichtergehäuse gibt rund 8 % der Verdichtungsarbeit an die Umgebung ab
      const h1e = wet ? h1 : v.h1, w = Math.max(0, v.h2 - v.h1);
      // Undichte Arbeitsventile: Heißgas strömt zurück und wird erneut verdichtet – weniger Förderstrom, heißeres Druckgas
      const h2 = h1e + 0.92 * w * (1 + 0.45 * xVent);
      kr.t1 = t1; kr.h1 = h1; kr.h2 = h2; kr.t2 = S.ph(p2, h2).t; kr.wet = wet; kr.w = w;
      // Öleinspritzung kühlt die Schraube: Die Druckgastemperatur bleibt niedrig, die Wärme geht über den Ölkühler (Thermosiphon) in den Verflüssiger
      if (schraube) kr.t2 = Math.min(kr.t2, S.tTau(p2) + 38);
      // Druckgasfühler am Rohr: thermische Trägheit von Rohr, Fühler und Verdichterkopf (τ ≈ 45 s, im Stillstand langsames Abkühlen)
      const laeuft = kr.verd.some(v => v.an);
      kr.tdMess = (kr.tdMess ?? kr.t2) + (laeuft ? (kr.t2 - (kr.tdMess ?? kr.t2)) * Math.min(1, dt / 45) : (45 - (kr.tdMess ?? 45)) * dt / 900);
      let m = 0, pel = 0;
      for (const vd of kr.verd) {
        if (!vd.an) { vd.m = 0; vd.pel = 0; continue; }
        const c = vd.f / 50;
        vd.m = vd.vh / 3600 * c * lamV * rho1 * (vd === kr.verd[0] ? 1 - 0.5 * xVent : 1);
        // Teillast der Schraube: Schieber 50 % Leistung ≈ 65 % Strom, mit FU deutlich besser
        const teil = !schraube || c >= 1 ? 1 : vd.schieber ? (0.3 + 0.7 * c) / c : (0.08 + 0.92 * c) / c;
        vd.pel = vd.m * w * teil / A.etaMech / (vd.fu && !vd.schieber ? A.etaFU : 1);
        m += vd.m; pel += vd.pel;
      }
      kr.m = m; kr.pel = pel;
      return m;
    }

    /** Saugdruckschiebung: Sollwert langsam anheben, solange die kritischste Kühlstelle ihre Temperatur hält */
    function schiebe(kr, p) {
      if (!(p.schiebung > 0)) { kr.schOff = Math.max(0, kr.schOff - 0.01 * dt); return; }
      let kritisch = false, last = 0;
      for (const ks of kr.ks) {
        ks.duty = pt1(ks.duty ?? 0.7, ks.anf && !ks.abtau ? 1 : 0, 2400, dt);
        if (ks.abtau || t - (ks.abtauEnde ?? -1e9) < 2700) continue;
        const q = P.ks[ks.id];
        if (luftMess(ks) > q.tSoll + q.hyst / 2 + 0.6) kritisch = true;
        last = Math.max(last, ks.duty);
      }
      if (kritisch) kr.schOff -= 6 / 3600 * dt; else if (last < 0.88) kr.schOff += 2.5 / 3600 * dt; else if (last > 0.95) kr.schOff -= 1.5 / 3600 * dt;
      kr.schOff = klemm(kr.schOff, 0, p.schiebung);
    }

    // ---------- Verbundregler (PI mit neutraler Zone, Stufenschaltung mit FU) ----------
    function regler(kr, freigabe) {
      const p = P.kreise[kr.id];
      let e;
      if (kr.d.regelung === 'vorlauf') e = kr.ks[0].tVor - p.vorlaufSoll;
      else if (kr.d.regelung === 'pmd') e = B.pMD - P.mdv.soll;
      else {
        // Druckgasbegrenzung: Saugdruck-Sollwert anheben, solange td nahe an der Grenze liegt
        const lauf = kr.verd.some(v => v.an);
        if (p.tdBegr > 0 && lauf && kr.tdMess > G.tdMax - p.tdBegr) kr.tdOff = Math.min(8, (kr.tdOff || 0) + 0.02 * dt);
        else if (!lauf || kr.tdMess < G.tdMax - p.tdBegr - 8) kr.tdOff = Math.max(0, (kr.tdOff || 0) - 0.004 * dt);
        schiebe(kr, p);
        e = kr.t0Mess - (p.t0Soll + (kr.tdOff || 0) + kr.schOff);
      }
      const halb = p.nz / 2;
      const eEff = e > halb ? e - halb : e < -halb ? e + halb : 0;
      const Ineu = kr.I + eEff * dt / p.tn;
      const yRoh = p.kp * (eEff + Ineu);
      if (!(yRoh > 100 && eEff > 0) && !(yRoh < 0 && eEff < 0)) kr.I = Ineu;
      kr.y = freigabe ? klemm(p.kp * (eEff + kr.I), 0, 100) : 0;
      // Hochdruckentlastung: kurz vor der HD-Abschaltung Leistung zurücknehmen statt abzuschalten
      if (!co2 && P.hd.entlast > 0 && kr.d.ziel === 'hd') {
        const lim = 100 * klemm((G.tcMax - 0.5 - HD.tc) / P.hd.entlast, 0, 1);
        if (kr.y > lim) { kr.y = lim; kr.I = Math.min(kr.I, lim / Math.max(1, p.kp)); if (lim < 60) { kr.timerAb += 3 * dt; melde('entlast', 'Hochdruckentlastung aktiv: Verdichterleistung begrenzt', 'warn'); } }
      }
      if (!freigabe) kr.I = Math.min(kr.I, 0);
      // Stufen zuteilen
      const fu = kr.verd.find(v => v.fu), fest = kr.verd.filter(v => !v.fu);
      const cMax = kr.verd.reduce((s, v) => s + v.vh * v.fMax / 50, 0);
      const ziel = kr.y / 100 * cMax;
      const darfAn = v => !v.an && t - v.seit >= p.minAus && t >= v.sperreBis && freigabe;
      const darfAus = v => v.an && t - v.seit >= A.minLauf;
      const schalte = (v, an) => {
        v.an = an; v.seit = t;
        if (an) { v.starts.push(t); v.startsGesamt++; if (t >= tStart) st.kr[kr.id].starts++; v.starts = v.starts.filter(s => t - s < 3600); if (v.starts.length > A.taktGrenze) { melde('takt-' + v.id, `${v.name} (${kr.id}) taktet: ${v.starts.length} Starts in der letzten Stunde`, 'alarm'); st.kr[kr.id].taktWarn++; } }
      };
      if (!freigabe) { for (const v of kr.verd) if (v.an) schalte(v, false); kr.timerAuf = kr.timerAb = 0; return; }
      // Saugdruck-Minimum des Reglers: 5 K unter der neutralen Zone fällt alle 10 s eine Stufe ab (FU zuletzt),
      // nach Ablauf der Mindestlaufzeit bzw. sofort, wenn t₀ mehr als 9 K unter die Zone fällt
      if (kr.d.regelung === 't0' && e < -(halb + 5)) {
        kr.I = Math.min(kr.I, 0); kr.y = 0; kr.timerAuf = kr.timerAb = 0;
        if (t - (kr.minAbSeit ?? -1e9) >= 10) { const v = kr.verd.filter(x => x.an && (darfAus(x) || e < -(halb + 9))).sort((a, b) => (a.fu ? 1 : 0) - (b.fu ? 1 : 0))[0]; if (v) { schalte(v, false); kr.minAbSeit = t; } }
        return;
      }
      const festAn = fest.filter(v => v.an), cFest = festAn.reduce((s, v) => s + v.vh, 0);
      const bedarf = ziel - cFest;
      if (fu) {
        const fuMin = fu.vh * fu.fMin / 50, fuMax = fu.vh * fu.fMax / 50;
        if (bedarf > fuMax * 0.98 && fest.some(v => !v.an)) kr.timerAuf += dt; else kr.timerAuf = 0;
        if (bedarf < fuMin && festAn.length) kr.timerAb += dt; else kr.timerAb = 0;
        if (kr.timerAuf >= p.verzAuf) {
          const k = fest.filter(darfAn).sort((a, b) => a.laufzeit - b.laufzeit)[0];
          if (k) { schalte(k, true); kr.timerAuf = 0; }
        }
        if (kr.timerAb >= p.verzAb) {
          const k = festAn.filter(darfAus).sort((a, b) => b.laufzeit - a.laufzeit)[0];
          if (k) { schalte(k, false); kr.timerAb = 0; }
        }
        const festLaeuft = fest.some(v => v.an);
        const rest = ziel - fest.filter(v => v.an).reduce((s, v) => s + v.vh, 0);
        // Der FU-Verdichter läuft als Grundlast, solange eine Feststufe läuft; er schaltet als letzter ab
        if (!fu.an) { if ((rest >= fuMin * 0.9 || festLaeuft) && darfAn(fu)) schalte(fu, true); }
        else if (rest < fuMin * 0.5 && !festLaeuft) { fu.unterSeit = fu.unterSeit ?? t; if (t - fu.unterSeit >= p.verzAb && darfAus(fu)) schalte(fu, false); }
        if (rest >= fuMin * 0.5 || festLaeuft) fu.unterSeit = null;
        // Frequenzumrichter mit Rampe (1 Hz/s)
        const fZiel = klemm(rest / fu.vh * 50, fu.fMin, fu.fMax);
        fu.f = fu.an ? klemm(fZiel, fu.f - dt, fu.f + dt) : fu.fMin;
      } else {
        const naechster = fest.filter(darfAn).sort((a, b) => a.laufzeit - b.laufzeit)[0];
        if (naechster && bedarf > 0.15 * naechster.vh) kr.timerAuf += dt; else kr.timerAuf = 0;
        const letzter = festAn.filter(darfAus).sort((a, b) => b.laufzeit - a.laufzeit)[0];
        if (letzter && bedarf < -0.6 * letzter.vh) kr.timerAb += dt; else kr.timerAb = 0;
        if (kr.timerAuf >= p.verzAuf && naechster) { schalte(naechster, true); kr.timerAuf = 0; }
        if (kr.timerAb >= p.verzAb && letzter) { schalte(letzter, false); kr.timerAb = 0; }
      }
    }

    // ---------- CO₂: optimaler Hochdruck (stationäre Betrachtung des MT-Kreislaufs) ----------
    function optimum() {
      const p1 = S.pTau(kMT.t0), t1 = S.tTau(p1) + 10, pmd = B.pMD;
      if (B.tGK < 26) { B.pOpt = null; return; }
      const cop = p => { const v = S.verdichte(p1, t1, p, 0.65); const h3 = S.hFl(p, B.tGK); const x = klemm((h3 - S.hl(pmd)) / (S.hv(pmd) - S.hl(pmd)), 0, 1); return (1 - x) * (v.h1 - S.hl(pmd)) / (v.h2 - v.h1); };
      let a = 74, b = 115;
      for (let i = 0; i < 18; i++) { const m1 = a + (b - a) * 0.382, m2 = a + (b - a) * 0.618; if (cop(m1) < cop(m2)) a = m1; else b = m2; }
      B.pOpt = (a + b) / 2; B.copOpt = cop(B.pOpt); B.copIst = cop(Math.max(74, B.pHD));
    }

    // ---------- ein Zeitschritt ----------
    function schritt() {
      const tA = U.tAussen(t);
      stromAn = U.strom(t);
      fernzugriff();
      if (!stromAn) melde('strom', 'Stromausfall: alle Verdichter, Lüfter und Ventile aus', 'alarm');
      // Versorgung der Expansionsventile
      let versorg;
      if (co2) {
        const lv = B.level;
        const x = lv < 0.05 ? 0.12 * (0.05 - lv) / 0.05 : 0;
        versorg = { p: B.pMD, h: S.hl(B.pMD) + x * (S.hv(B.pMD) - S.hl(B.pMD)), x };
      } else {
        versorg = fluessigkeit();
      }
      // Kühlstellen
      let pAbtau = 0; q0Gesamt = 0;
      for (const ks of ksListe) { pAbtau += kuehlstelle(ks, versorg); q0Gesamt += ks.q; }

      // Sicherheitsketten und Freigaben
      for (const kr of kreisListe) {
        if (kr.d.regelung === 'pmd') continue;
        const p = P.kreise[kr.id];
        kr.t0Mess = pt1(kr.t0Mess, kr.t0, 2, dt);
        if (kr.t0 < p.ndAus && kr.verd.some(v => v.an)) {
          kr.ndSperreBis = t + A.ndSperre;
          melde('nd-' + kr.id, `ND-Sicherheitsabschaltung ${kr.id}: t₀ ${kr.t0.toFixed(1)} °C unter ${p.ndAus} °C`, 'alarm');
        }
        if (kr.ndSperreBis > t && kr.t0 < p.ndAus + 3) kr.ndSperreBis = t + 5;
        if (kr.d.regelung === 'vorlauf') {
          const ks = kr.ks[0];
          if (ks.tVor < p.frostAus && kr.verd.some(v => v.an)) { kr.ndSperreBis = t + 300; melde('frostaus-' + kr.id, `Frostschutz: Vorlauf ${ks.tVor.toFixed(1)} °C unter ${p.frostAus} °C, Verdichter aus`, 'alarm'); }
        }
      }
      // Hochdruck-Sicherheit
      if (!co2 && HD.tc > G.tcMax) { HD.sperreBis = t + A.hdSperre; melde('hd', `HD-Störabschaltung: Verflüssigung ${HD.tc.toFixed(1)} °C über ${G.tcMax} °C`, 'alarm'); }
      if (co2 && B.pHD > G.hdMax) { HD.sperreBis = t + A.hdSperre; melde('hd', `HD-Störabschaltung: Hochdruck ${B.pHD.toFixed(1)} bar über ${G.hdMax} bar`, 'alarm'); }
      const hdFrei = t >= HD.sperreBis;
      mtLaeuft = kMT ? kMT.verd.some(v => v.an) : true;
      for (const kr of kreisListe) {
        let frei = stromAn && hdFrei && t >= kr.ndSperreBis;
        if (kr === kLT) frei = frei && mtLaeuft;
        if (kr === kTK3) frei = frei && kNK3.verd.some(v => v.an);
        // Ohne kühlende Kühlstelle (Thermostat zu, Abtauung) gibt der Regler die Verdichter nicht frei (Abpumpschaltung)
        if (kr.d.regelung === 't0' && !kr.ks.some(k => k.anf && !k.abtau) && !(kr === kNK3 && kTK3 && kTK3.ks.some(k => k.anf))) frei = false;
        if (kr === kPV) {
          if (B.tGK > P.pv.freigabe + 1) B.pvFrei = true; else if (B.tGK < P.pv.freigabe - 1) B.pvFrei = false;
          frei = frei && B.pvFrei && mtLaeuft;
        }
        regler(kr, frei);
      }
      // Druckgastemperatur-Grenze je Verdichter (aus dem letzten Schritt)
      for (const kr of kreisListe) for (const v of kr.verd) if (v.an && kr.tdMess > G.tdMax) {
        v.an = false; v.seit = t; v.sperreBis = t + A.tdSperre;
        melde('td-' + v.id, `${v.name} (${kr.id}): Druckgastemperatur ${kr.tdMess.toFixed(0)} °C über ${G.tdMax} °C – Abschaltung`, 'alarm');
      }

      // Saugseiten und Verdichter
      let pelV = 0, nassJetzt = false;
      // Flüssigkeit aus übergefluteten Verdampfern: erreicht nur bei laufendem Verdichter die Saugseite als Nassdampf,
      // im Stillstand sammelt sie sich in der Saugleitung (zählt nicht als Dampfmasse für den Saugdruck)
      const sammle = kr => { const an = kr.verd.some(v => v.an); let m = 0, H = 0; const hl0 = S.hl(S.pTau(kr.t0)); for (const ks of kr.ks) { const ml = an ? ks.mLiq : 0; m += ks.mVap + ml; H += ks.mVap * ks.hVap + ml * hl0; } return [m, H]; };
      if (co2) {
        const pMT = S.pTau(kMT.t0);
        // LT: Druckgas in die MT-Saugseite
        let mLT = 0, HLT = 0;
        if (kLT) {
          const pLT = S.pTau(kLT.t0);
          const [mE, HE] = sammle(kLT);
          const hE = mE > 1e-6 ? HE / mE : S.hv(pLT) + 5;
          mLT = verdichterRechnen(kLT, pLT, hE, pMT); HLT = mLT * kLT.h2; pelV += kLT.pel;
          saugBilanz(kLT, mE, mLT);
          if (kLT.wet && mLT > 0) nassJetzt = true;
        }
        const [mE, HE] = sammle(kMT);
        // Mitteldruckventil (Flashgas) in die MT-Saugseite
        const mMDV = B.mMDV, hMDV = S.hv(B.pMD);
        let mIn = mE + mLT + mMDV, HIn = HE + HLT + mMDV * hMDV;
        const hMix = mIn > 1e-6 ? HIn / mIn : S.hv(pMT) + 5;
        B.hSaugMT = hMix;
        const mMTv = verdichterRechnen(kMT, pMT, hMix, B.pHD); pelV += kMT.pel;
        // Der Ejektor saugt einen Teil des MT-Sauggases ab und fördert ihn in den Sammler
        saugBilanz(kMT, mIn - B.mSaugEj, mMTv);
        if (kMT.wet && mMTv > 0) nassJetzt = true;
        let mPV = 0;
        if (kPV) { mPV = verdichterRechnen(kPV, B.pMD, S.hv(B.pMD), B.pHD); pelV += kPV.pel; }
        hochdruckCO2(tA, mMTv, mPV, pMT);
      } else if (nh3) {
        pelV += nh3Kreislauf(tA);
      } else {
        const pc = S.pTau(HD.tc);
        let qRej = 0;
        for (const kr of kreisListe) {
          const p1 = S.pTau(kr.t0);
          const [mE, HE] = sammle(kr);
          const hE = mE > 1e-6 ? HE / mE : S.hv(p1) + 5;
          const m = verdichterRechnen(kr, p1, hE, pc); pelV += kr.pel;
          saugBilanz(kr, mE, m);
          if (kr.wet && m > 0) nassJetzt = true;
          qRej += m * (kr.h2 - versorg.h);
        }
        verfluessiger(tA, qRej);
      }
      for (const kr of kreisListe) {
        if (kr.wet && kr.m > 0) { kr.wetSeit += dt; if (kr.wetSeit > 20) melde('nass-' + kr.id, `Flüssigkeit am Verdichter ${kr.id}: Sauggas nicht überhitzt (Flüssigkeitsschlag-Gefahr)`, 'alarm'); }
        else kr.wetSeit = Math.max(0, kr.wetSeit - dt);
        for (const v of kr.verd) if (v.an) v.laufzeit += dt;
      }

      // Energie und Statistik
      const pelPumpen = nh3 ? kreisListe.reduce((s, k) => s + k.ab.pel, 0) + (HD.sprueh ? def.hd.pp : 0) : 0;
      pelGesamt = pelV + HD.pel + pelPumpen + pAbtau + (co2 ? B.mNK > 0 ? def.booster.nk.q / 2 : 0 : 0);
      if (t >= tStart) {
        const h = dt / 3600;
        st.e.pumpen += pelPumpen * h; st.wasser += (HD.mWasser || 0) * dt / 1000;
        st.e.verdichter += pelV * h; st.e.luefter += HD.pel * h; st.e.abtau += pAbtau * h; st.q0 += q0Gesamt * h;
        if (co2) { st.waerme += B.qWRG * h; st.gas += Math.max(0, B.qHeiz - B.qWRG) / 0.95 * h; if (B.mNK > 0) st.e.nk += def.booster.nk.q / 2 * h; }
        st.pel15Sum += pelGesamt * dt; st.pel15.push(pelGesamt * dt);
        if (st.pel15.length > 900 / dt) st.pel15Sum -= st.pel15.shift();
        if (st.pel15.length >= 900 / dt) st.pelSpitze = Math.max(st.pelSpitze, st.pel15Sum / 900);
        for (const ks of ksListe) {
          const s = st.ks[ks.id], kd = ks.d;
          if (kd.art === 'wasser') {
            const abw = Math.abs(ks.tVor - kd.tSoll) - 1;   // gegen den bestellten Vorlauf, nicht gegen den eingestellten Sollwert
            if (abw > 0) s.abwKh += abw * h;
            if (ks.tVor > kd.tWareMax) s.kritH += h;
            s.tMax = Math.max(s.tMax, ks.tVor); s.tMin = Math.min(s.tMin, ks.tVor);
          } else {
            const abw = Math.max(ks.tWare - (kd.tSoll + kd.tol), (kd.tSoll - kd.tol) - ks.tWare);
            if (abw > 0) s.abwKh += abw * h;
            if (ks.tWare > kd.tWareMax) { s.kritH += h; if (s.kritH > 0.5) melde('ware-' + ks.id, `${kd.name}: Ware über ${kd.tWareMax} °C – Warenverlust`, 'alarm', s.kritH > (szen.wareFatalH ?? 1)); }
            s.tMax = Math.max(s.tMax, ks.tWare); s.tMin = Math.min(s.tMin, ks.tWare);
          }
          if (!ks.kr.ab && ks.anf && !ks.abtau && t - (ks.abtauEnde || -1e9) > 600) {
            s.shSum += ks.shMess; s.shSq += ks.shMess * ks.shMess; s.shN++;
            if (ks.shMess < 1) s.shNiedrigH += h;
          }
        }
        for (const kr of kreisListe) {
          if (kr.d.regelung !== 't0' || !kr.verd.some(v => v.an)) continue;
          const e = kr.t0 - P.kreise[kr.id].t0Soll - (kr.tdOff || 0) - kr.schOff, s = st.kr[kr.id];
          s.sum += e; s.sq += e * e; s.n++;
        }
        if (co2 && B.pOpt != null && B.copIst != null) { st.hdGuete.sum += klemm(B.copIst / B.copOpt, 0, 1); st.hdGuete.n++; }
        st.dauer += dt;
      }
      t += dt;
      if (Math.round(t / dt) % Math.round(TREND_DT / dt) === 0) trendSchreiben();
      if (co2 && t - B.tOpt >= 60) { B.tOpt = t; optimum(); }
    }

    /** Fernzugriff von außen: Bei offenem Fernzugang werden Parameter verstellt (einmal je Ereignis) */
    const fernErledigt = new Set();
    let paramStand = 0;
    function fernzugriff() {
      for (const e of U.ereignisse) if (e.typ === 'fernzugriff' && t >= e.a && t >= tStart && !fernErledigt.has(e)) {
        fernErledigt.add(e);
        if (P.system.fernzugang === false) { melde('fern-ab', 'Anmeldeversuch über den Fernzugang abgewiesen: Zugang gesperrt', 'info'); continue; }
        for (const [k, v] of Object.entries(e.aender)) CM.anlagen.setze(P, k, v);
        paramStand++;
        melde('fern', `Fernzugriff: ${Object.keys(e.aender).length} Parameter wurden von außen geändert`, 'warn');
      }
    }

    /** Zustand der Flüssigkeit vor den Expansionsventilen (HFKW/R290), samt Fehlern auf der Flüssigkeitsseite */
    function fluessigkeit() {
      const pc = S.pTau(HD.tc), xM = fehler('kmangel'), xT = fehler('trockner'), xG = fehler('ngas');
      // Unterkühlung: weniger bei Kältemittelmangel, mehr bei verstopftem Trockner (Rückstau im Verflüssiger)
      const uk = A.unterkuehlungVF * (1 - xM) + 5 * xT;
      const tFl = S.tSiede(pc) - uk - 7 * xG;       // Fremdgas: Druck zu hoch, das Kältemittel selbst ist kälter
      let h = S.hFl(pc, tFl);
      if (xM > 0) h += 0.32 * xM * (S.hv(pc) - S.hl(pc));
      const p = pc * (1 - 0.5 * xT);
      const x = klemm((h - S.hl(p)) / (S.hv(p) - S.hl(p)), 0, 0.5);
      HD.tFl = tFl; HD.uk = S.tSiede(pc) - tFl; HD.pNachTr = p; HD.tNachTr = Math.min(tFl, S.tSiede(p)); HD.xFl = x;
      return { p, h, x };
    }

    // ---------- NH₃-Pumpenanlage: Abscheider, ein- oder zweistufig (TK-Booster fördert in den NK-Abscheider) ----------
    function niveauRegler(kr, hZu, pZu, pZuNenn, mMax) {
      const ab = kr.ab, p = P.kreise[kr.id], p0 = S.pTau(kr.t0), hl = S.hl(p0), dhv = S.hv(p0) - hl;
      if (stromAn) {
        const e = p.niveau - ab.lvlMess * 100;
        const Ineu = ab.I + e * dt / 240, yR = p.niveauKp * (e + Ineu);
        if (!(yR > 100 && e > 0) && !(yR < 0 && e < 0)) ab.I = Ineu;
        ab.u = klemm(p.niveauKp * (e + ab.I), 0, 100);
      } else ab.u = 0;
      ab.mFeed = Math.min(mMax, ab.u / 100 * 2.5 * kr.mDesign * Math.sqrt(Math.max(0, pZu - p0) / Math.max(0.5, pZuNenn - S.pTau(kr.d.t0Design))));
      const x = klemm((hZu - hl) / dhv, 0, 1);
      ab.mFlash = ab.mFeed * x;
      return ab.mFeed * (1 - x);
    }
    function abscheiderBilanz(kr, mFl, mVerdampft) {
      const ab = kr.ab, p0 = S.pTau(kr.t0);
      ab.lvl = klemm(ab.lvl + (mFl - mVerdampft) * dt / (ab.v * S.rhoL(p0)), 0, 1);
      // Aufschwellen: fällt der Druck schnell, sieden Blasen im Inhalt und das Niveau steigt scheinbar an
      const dT0 = (kr.t0 - (ab.t0Alt ?? kr.t0)) / dt * 60; ab.t0Alt = kr.t0;
      ab.dT0 = pt1(ab.dT0, dT0, 40, dt);
      ab.lvlMess = klemm(ab.lvl + klemm(-ab.dT0 * 0.05, -0.06, 0.2) * Math.min(1, ab.lvl * 2), 0, 1);
      if (ab.lvlMess > A.niveauMax && kr.verd.some(v => v.an)) { kr.ndSperreBis = t + 300; melde('niveau-' + kr.id, `Niveau-Höchststand im Abscheider ${kr.id}: Verdichter aus (Schutz vor Flüssigkeitsschlag)`, 'alarm'); }
      if (ab.lvl < A.niveauMin && ab.kavBis <= t) { ab.kavBis = t + 240; melde('pumpe-' + kr.id, `Kältemittelpumpe ${kr.id} kavitiert: Niveau im Abscheider ${(ab.lvl * 100).toFixed(0)} %`, 'alarm'); }
      ab.pumpe = stromAn && ab.kavBis <= t;
      const an = ab.pumpe && kr.ks.some(k => k.u > 0);
      ab.pel = an ? ab.pp * Math.pow(P.kreise[kr.id].umlauf / 4, 1.5) : 0;
    }
    function nh3Kreislauf(tA) {
      const pc = S.pTau(HD.tc), hFl = S.hFl(pc, S.tSiede(pc) - 1), pN = S.pTau(kNK3.t0);
      let pelV = 0, mT = 0, mUeber = 0, mTFeed = 0;
      const hgAb = kr => kr.ks.reduce((s, k) => s + (k.qHG || 0), 0);
      const mE = kr => kr.ks.reduce((s, k) => s + k.mVap, 0);
      if (kTK3) {
        const pT = S.pTau(kTK3.t0), dhT = S.hv(pT) - S.hl(pT);
        const mFl = niveauRegler(kTK3, S.hl(pN), pN, S.pTau(kNK3.d.t0Design), kNK3.ab.lvl > 0.05 ? 1e9 : 0);
        mTFeed = kTK3.ab.mFeed;
        // Heißgasabtauung: Kondensat und Restgas laufen in den Abscheider und belasten die Verdichter
        const mHG = 0.2 * hgAb(kTK3) / dhT, mV = mE(kTK3);
        mT = verdichterRechnen(kTK3, pT, S.hv(pT), pN); pelV += kTK3.pel;
        saugBilanz(kTK3, mV + kTK3.ab.mFlash + mHG, mT);
        abscheiderBilanz(kTK3, mFl, mV + mHG * 0.5);
        // Zwischenkühlung: Das Druckgas der Booster enthitzt sich im NK-Abscheider und verdampft dort Flüssigkeit
        mUeber = mT * Math.max(0, kTK3.h2 - S.hv(pN)) / (S.hv(pN) - S.hl(pN));
      }
      const dhN = S.hv(pN) - S.hl(pN);
      const mFlN = niveauRegler(kNK3, hFl, pc, S.pTau(35), HD.sammler > 0.02 ? 1e9 : kNK3.m);
      const mHG = 0.2 * hgAb(kNK3) / dhN, mV = mE(kNK3);
      const m = verdichterRechnen(kNK3, pN, S.hv(pN), pc); pelV += kNK3.pel;
      saugBilanz(kNK3, mV + kNK3.ab.mFlash + mHG + mT + mUeber, m);
      abscheiderBilanz(kNK3, mFlN, mV + mHG * 0.5 + mUeber + mTFeed);
      HD.sammler = klemm(HD.sammler + (m - kNK3.ab.mFeed) * dt / (HD.vSammler * S.rhoL(pc)), 0, 1);
      if (HD.sammler < 0.03 && t >= tStart) melde('hds', 'Hochdrucksammler fast leer: Die Abscheider halten zu viel Flüssigkeit', 'warn');
      verfluessiger(tA, Math.max(0, m * (kNK3.h2 - hFl) - hgAb(kNK3) - (kTK3 ? hgAb(kTK3) : 0)));
      return pelV;
    }

    function saugBilanz(kr, mIn, mOut) {
      const t0 = kr.t0;
      const dRho = (S.rhoV(S.pTau(t0 + 0.5)) - S.rhoV(S.pTau(t0 - 0.5)));
      if (kr.ab) {
        // Abscheider: Der Druck folgt der Temperatur des Flüssigkeitsinhalts (Wärmespeicher), dazu Rohrnetz und Pumpenvorlagen (+30 %)
        const p0 = S.pTau(t0), C = 1.3 * kr.ab.v * (0.15 + kr.ab.lvl) * S.rhoL(p0) * 4.6;
        kr.t0 += (mIn - mOut) * (S.hv(p0) - S.hl(p0)) * dt / C;
      } else kr.t0 += (mIn - mOut) * dt / (kr.vEff * Math.max(1e-3, dRho));
      if (mOut <= 0 && !kr.ab) {
        // Stillstand: Druckausgleich über die Saugleitung zur wärmsten Kühlstelle hin
        const tEq = Math.min(...kr.ks.map(k => k.tMed));
        kr.t0 += (tEq - kr.t0) * dt / 900;
      }
      kr.t0 = klemm(kr.t0, S.tMinSat + 1, Math.min(S.tMaxSat - 2, 25));
    }

    function verfluessiger(tA, qRej) {
      const lf = U.luefterFaktor(t);
      const soll = tcSoll();
      // Lüfter-PI
      if (stromAn) {
        const e = HD.tc - soll;
        const Ineu = HD.I + e * dt / 60;
        const yR = P.hd.kp * (e + Ineu);
        if (!(yR > 100 && e > 0) && !(yR < 0 && e < 0)) HD.I = Ineu;
        HD.n = klemm(P.hd.kp * (e + HD.I), 0, 100);
        if (HD.n < 5) HD.n = 0;
      } else HD.n = 0;
      const fanEff = (0.08 + 0.92 * Math.pow(HD.n / 100, 0.8)) * lf * (1 - 0.6 * fehler('luefterVF')) * (1 - 0.68 * fehler('vschmutz')) * (1 + 0.1 * fehler('kmangel'));
      const pc = S.pTau(HD.tc);
      const tcM = HD.tc - 0.5 * S.glide(pc) - 7 * fehler('ngas');
      let tSenke = tA, uaF = 1;
      if (nh3) {
        // Verdunstungsverflüssiger: kühlt gegen die Feuchtkugel; ohne Wasser oder bei Frost trocken gegen die Außenluft
        HD.sprueh = stromAn && U.wasser(t) && tA > 2 && HD.n > 0;
        if (HD.sprueh) tSenke = U.tFeucht(t); else uaF = 0.4;
        if (!U.wasser(t)) melde('wasser', 'Kein Sprühwasser: Der Verdunstungsverflüssiger läuft trocken', 'warn');
      }
      const qAb = HD.UA * fanEff * uaF * Math.max(0, tcM - tSenke);
      HD.mWasser = nh3 && HD.sprueh ? qAb * 0.9 / 2450 * A.wasserAbschlaemm : 0;
      HD.q = qAb;
      HD.tc += (qRej - qAb) * dt / HD.C;
      HD.tc = klemm(HD.tc, Math.max((nh3 ? U.tFeucht(t) : tA) - 2, S.tMinSat + 2), S.tMaxSat - 1);
      HD.pel = def.hd.pl * Math.pow(HD.n / 100, 3);
    }

    function hochdruckCO2(tA, mMT, mPV, pMT) {
      const bo = def.booster;
      const mIn = mMT + mPV;
      const hIn = mIn > 1e-6 ? (mMT * kMT.h2 + mPV * (kPV ? kPV.h2 : 0)) / mIn : hPT(B.pHD, Math.max(tA + 5, 40));
      // Wärmerückgewinnung
      const anf = klemm((16 - tA) / 28, 0, 1);
      B.qHeiz = bo.qHeiz > 0 ? bo.qHeiz * (0.1 + 0.9 * anf) : 0;
      B.qWRG = 0;
      if (bo.wrg.q > 0 && P.wrg.aktiv && mIn > 1e-4 && stromAn) {
        const hR = hPT(B.pHD, 33);
        B.qWRG = klemm(Math.min(B.qHeiz, bo.wrg.q, mIn * (hIn - hR)), 0, 1e9);
      }
      const hNachWRG = mIn > 1e-6 ? hIn - B.qWRG / mIn : hIn;
      // Gaskühler-Lüfter: Austritt = Außenluft + Abstand (mindestens Minimum)
      const lf = U.luefterFaktor(t) * (1 - 0.6 * fehler('luefterVF')) * (1 - 0.6 * fehler('vschmutz'));
      // Adiabatische Vorkühlung: Matten kühlen die Zuluft in Richtung Feuchtkugel (Hysterese 1 K)
      if (bo.adia.eta > 0) {
        if (tA >= P.gk.adiaEin) B.adiaAn = true; else if (tA < P.gk.adiaEin - 1) B.adiaAn = false;
        B.adiaWirkt = B.adiaAn && stromAn && U.wasser(t);
      }
      const tEin = B.adiaWirkt ? tA - bo.adia.eta * (tA - U.tFeucht(t)) : tA;
      B.tLuftEin = pt1(B.tLuftEin ?? tA, tEin, 120, dt);
      const tZu = bo.adia.eta > 0 ? B.tLuftEin : tA;
      const sollGK = Math.max(P.gk.tMin, tZu + P.gk.delta);
      if (stromAn) {
        const e = B.tGK - sollGK;
        const Ineu = HD.I + e * dt / 60;
        const yR = P.gk.kp * (e + Ineu);
        if (!(yR > 100 && e > 0) && !(yR < 0 && e < 0)) HD.I = Ineu;
        HD.n = klemm(P.gk.kp * (e + HD.I), 0, 100);
        if (HD.n < 5) HD.n = 0;
      } else HD.n = 0;
      HD.pel = def.hd.pl * Math.pow(HD.n / 100, 3) * (bo.adia.eta > 0 ? 1.1 : 1);   // Matten: rund 10 % mehr Druckverlust
      // Wasser: Luftstrom (Nennleistung bei 12 K Lufterwärmung) × Abkühlung / Verdampfungswärme, mit Abschlämmung
      HD.mWasser = B.adiaWirkt ? def.hd.q / 12 * HD.n / 100 * Math.max(0, tA - B.tLuftEin) / 2450 * A.wasserAbschlaemm : 0;
      const fanEff = (0.06 + 0.94 * Math.pow(HD.n / 100, 0.7)) * lf;
      const tEinGK = S.ph(B.pHD, hNachWRG).t;
      const ziel = Math.min(tEinGK, tZu + Math.max(0.3, 4 * (B.qGK / def.hd.q) / Math.max(0.03, fanEff)));
      B.tGK = pt1(B.tGK, ziel, 40, dt);
      // Austrittszustand
      let hGK, rhoGK;
      if (B.pHD >= S.pKrit) { hGK = S.hFl(B.pHD, B.tGK); rhoGK = S.rhoFl(B.pHD, B.tGK); B.sc = null; }
      else {
        const ts = S.tSiede(B.pHD);
        if (B.tGK < ts - 0.2) { hGK = S.hFl(B.pHD, B.tGK); rhoGK = S.rhoFl(B.pHD, B.tGK); B.sc = ts - B.tGK; }
        else { const x = klemm((B.tGK - ts + 0.2) / 3, 0, 0.8); hGK = S.hl(B.pHD) + x * (S.hv(B.pHD) - S.hl(B.pHD)); rhoGK = 1 / ((1 - x) / S.rhoL(B.pHD) + x / S.rhoV(B.pHD)); B.sc = 0; }
      }
      B.hGK = hGK;
      B.qGK = Math.max(0, mIn * (hNachWRG - hGK));
      const hVor = hGK;
      B.hVorHPV = hVor;
      // Hochdruck-Sollwert
      const pTrans = P.hpv.steigung * B.tGK + P.hpv.offset;
      const pSub = S.pSiede(Math.min(B.tGK + P.hpv.sc, 30.5));
      const w = klemm((B.tGK - 25) / 4, 0, 1);
      let pSoll = (1 - w) * pSub + w * Math.max(pSub, pTrans);
      if (bo.wrg.q > 0 && P.wrg.aktiv && B.qHeiz > 0) pSoll = Math.max(pSoll, pSoll + (P.wrg.hdSoll - pSoll) * anf);
      B.pSoll = pSoll = klemm(pSoll, P.hpv.hdMin, P.hpv.hdMax);
      // HD-Ventil (PI auf den Hochdruck)
      if (stromAn) {
        const e = B.pHD - pSoll;
        const Ineu = B.IH + e * dt / P.hpv.tn;
        const yR = P.hpv.kp * (e + Ineu);
        if (!(yR > 100 && e > 0) && !(yR < 0 && e < 0)) B.IH = Ineu;
        B.uHPV = klemm(P.hpv.kp * (e + B.IH), 0, 100);
      } else B.uHPV = 0;
      const dpH = Math.max(0, B.pHD - B.pMD);
      const xKl = fehler('hpvKlemmt');
      B.uHPVist = B.uHPV * (1 - xKl) + Math.min(B.uHPV, 27) * xKl;
      B.mHPV = B.uHPVist / 100 * bo.hpv.m * Math.sqrt(dpH / 55) * Math.sqrt(Math.max(30, rhoGK) / 662);
      // Ejektor: übernimmt einen Teil des Hochdruckstroms und saugt damit MT-Sauggas auf Mitteldruck.
      // Saugverhältnis ω = η · isentrope Expansionsarbeit / isentrope Verdichtungsarbeit (MT → MD), η bis 27 % (typisch 20–30 %)
      B.mTreib = 0; B.mSaugEj = 0; B.omega = 0;
      if (bo.ej.m > 0 && stromAn && mtLaeuft) {
        if (B.tGK > P.ej.freigabe + 1) B.ejFrei = true; else if (B.tGK < P.ej.freigabe - 1) B.ejFrei = false;
        const hub = B.pMD - pMT;
        if (B.ejFrei && hub > 0.5 && dpH > 10) {
          B.mTreib = Math.min(B.mHPV * P.ej.anteil / 100, bo.ej.m * Math.sqrt(dpH / 55) * Math.sqrt(Math.max(30, rhoGK) / 662));
          const v = S.verdichte(pMT, S.tTau(pMT) + 12, B.pMD, 1), eta = 0.27 * klemm(1 - Math.pow((hub - 7) / 8, 2), 0, 1);
          B.omega = klemm(eta * S.expArbeit(B.pHD, B.tGK, B.pMD) / Math.max(1, v.h2s - v.h1), 0, 0.9);
          B.mSaugEj = Math.min(B.omega * B.mTreib, 0.6 * kMT.m);
        }
      }
      // Kompressibilität der Hochdruckseite
      const tD = kMT.t2 || 80;
      let dRho = 0.5 * (B.pHD >= S.pKrit || B.tGK >= S.tSiede(B.pHD) ? (S.rhoFl(B.pHD + 1, B.tGK) - S.rhoFl(B.pHD - 1, B.tGK)) / 2 : 15)
        + 0.5 * (S.rhoDampf(B.pHD + 1, tD) - S.rhoDampf(B.pHD - 1, tD)) / 2;
      dRho = klemm(dRho, 1.5, 60);
      B.pHD += (mIn - B.mHPV) * dt / (B.vHP * dRho);
      // Hochdruck kann weder unter den Mitteldruck noch unter den MT-Saugdruck fallen (Druckausgleich über die Verdichter)
      B.pHD = klemm(B.pHD, Math.max(B.pMD + 0.5, pMT + 1), 130);
      if (B.pHD > G.psHD) melde('sv-hd', `Sicherheitsventil Hochdruck spricht an (${B.pHD.toFixed(0)} bar)`, 'alarm', true);
      // Sammler / Mitteldruck
      const hl = S.hl(B.pMD), hv = S.hv(B.pMD);
      B.xFlash = klemm((hVor - hl) / (hv - hl), 0, 1);
      const mFlEj = B.mSaugEj * ((B.hSaugMT || hv) - hl) / (hv - hl);   // angesaugtes Gas (mit Überhitzung) landet als Dampf im Sammler
      B.mFlash = B.xFlash * B.mHPV + mFlEj;
      if (stromAn) {
        const sollMDV = P.mdv.soll + (kPV && B.pvFrei ? P.pv.offset : 0);
        const e = B.pMD - sollMDV;
        const Ineu = B.IM + e * dt / P.mdv.tn;
        const yR = P.mdv.kp * (e + Ineu);
        if (!(yR > 100 && e > 0) && !(yR < 0 && e < 0)) B.IM = Ineu;
        B.uMDV = klemm(P.mdv.kp * (e + B.IM), 0, 100);
        if (!mtLaeuft) B.uMDV = 0;
      } else B.uMDV = 0;
      B.uMDVist = Math.max(B.uMDV, 32 * fehler('mdvOffen'));
      B.mMDV = B.uMDVist / 100 * bo.mdv.m * Math.sqrt(Math.max(0, B.pMD - pMT) / 8) * Math.sqrt(S.rhoV(B.pMD) / S.rhoV(35));
      const mPVist = kPV ? kPV.m : 0;
      // Wärmeeinfall in den Sammler (vor allem im Stillstand) und Notkühlung
      const tRaum = U.tMaschinenraum(t);
      // Sammler ~8 W/K je 100 l; im Stillstand erwärmen sich zusätzlich Flüssigkeitsleitungen, Gaskühler und Rohrnetz
      const qEin = Math.max(0, 0.08 * bo.sammler.v * 1000 / 1000 * (tRaum - S.tTau(B.pMD))) + (stromAn ? 0 : 1.6);
      B.mNK = bo.nk.q > 0 && B.pMD > P.nk.soll ? bo.nk.q / (hv - hl) : 0;
      if (B.mNK > 0 && !stromAn) melde('nk', 'Notkühlung hält den Sammlerdruck', 'info');
      const mLiq = B.level * bo.sammler.v * S.rhoL(B.pMD);
      const dTdp = (S.tTau(B.pMD + 0.5) - S.tTau(B.pMD - 0.5));
      const C = bo.sammler.v * (1 - B.level) * (S.rhoV(B.pMD + 0.5) - S.rhoV(B.pMD - 0.5)) + mLiq * 2.5 * dTdp / (hv - hl);
      B.pMD += (B.mFlash + qEin / (hv - hl) - B.mMDV - mPVist - B.mNK) * dt / Math.max(0.2, C);
      if (B.pMD >= G.psMD) {
        B.pMD = G.psMD; B.sv += dt;
        melde('sv-md', `Sicherheitsventil Sammler bläst ab (${G.psMD} bar) – Kältemittelverlust`, 'alarm', B.sv > 30);
        B.charge -= 0.05 * dt;
      }
      B.pMD = Math.max(B.pMD, 6);
      // Füllstand aus der Kältemittelverteilung
      const mHP = B.vHP * (0.5 * rhoGK + 0.5 * S.rhoDampf(B.pHD, tD));
      const mEvap = ksListe.reduce((s, k) => s + k.F * k.mFill, 0);
      if (!B.charge) B.charge = mHP + mEvap + 0.4 * bo.sammler.v * S.rhoL(B.pMD) * (szen.fuellung ?? 1);
      const fuell = B.charge * (1 - 0.72 * fehler('kmangel'));
      B.level = klemm((fuell - mHP - mEvap) / (bo.sammler.v * S.rhoL(B.pMD)), 0, 1);
      if (B.level < 0.05 && t >= tStart) melde('lvl', 'Sammler fast leer: Flashgas an den Expansionsventilen', 'warn');
      if (B.level > 0.92 && t >= tStart) melde('lvl-hoch', 'Sammler fast voll', 'warn');
    }

    // ---------- Vorlauf (Anlage einschwingen lassen) ----------
    function lauf(bis) { while (t < bis && t < tEnde) schritt(); }
    function initZustand() {
      // Startzustand: Kühlstellen auf Sollwert, Drücke grob im Betriebspunkt
      const tA = U.tAussen(t);
      if (nh3) { HD.tc = Math.max(U.tFeucht(t) + 8, 22); for (const kr of kreisListe) kr.ab.lvl = kr.ab.lvlMess = P.kreise[kr.id].niveau / 100; }
      else if (!co2) HD.tc = Math.max(tA + 8, 25);
      else { B.tGK = Math.max(tA + 3, P.gk.tMin); B.pHD = B.tGK > 27 ? klemm(P.hpv.steigung * B.tGK + P.hpv.offset, 75, 100) : S.pSiede(Math.min(B.tGK + 3, 30)); B.pMD = P.mdv.soll; }
      for (const kr of kreisListe) if (kr.d.regelung === 't0') { kr.t0 = P.kreise[kr.id].t0Soll; kr.t0Mess = kr.t0; }
      for (const kr of kreisListe) if (kr.d.regelung === 'vorlauf') { kr.t0 = P.kreise[kr.id].vorlaufSoll - 6; kr.t0Mess = kr.t0; }
      for (const ks of ksListe) { ks.u = P.ks[ks.id].start ?? 30; ks.I = ks.u / Math.max(0.1, P.ks[ks.id].kp ?? 1); }
      // Verdichter so zuschalten, dass sie die Auslegungslast grob decken (Anlage war schon in Betrieb)
      for (const kr of kreisListe) {
        if (kr.d.regelung === 'pmd') continue;
        const t0 = kr.t0, p1 = S.pTau(t0), rho = S.rhoDampf(p1, t0 + 15);
        const ziel = (kr.mDesign || 0.05) * 0.8;
        let m = 0, cap = 0;
        const reihe = [...kr.verd].sort((a, b) => (b.fu ? 1 : 0) - (a.fu ? 1 : 0));
        for (const v of reihe) { if (m >= ziel) break; v.an = true; v.f = 50; v.seit = t - 1e4; m += v.vh / 3600 * 0.9 * rho; }
        cap = kr.verd.reduce((s, v) => s + v.vh * v.fMax / 50, 0);
        kr.y = klemm(100 * kr.verd.filter(v => v.an).reduce((s, v) => s + v.vh, 0) / cap, 0, 100);
        kr.I = kr.y / Math.max(1, P.kreise[kr.id].kp);
      }
    }
    initZustand();
    lauf(tStart);

    // ---------- Schnittstelle ----------
    function setParam(key, wert) {
      CM.anlagen.setze(P, key, wert);
      if (key.startsWith('ks.') && /abtau/.test(key)) { const id = key.split('.')[1]; const ks = ksListe.find(k => k.id === id); if (ks) ks.naechsteAbtau = naechsteAbtauung(ks); }
      if (t > tStart + 60) { st.nachSpiel++; st.letzteAenderung = t; }
      if (t >= tStart) meldungen.push({ t, code: 'param', text: `${key} = ${typeof wert === 'number' ? +wert.toFixed(2) : wert}`, art: 'param' });
    }

    function zustand() {
      const pc = co2 ? null : S.pTau(HD.tc);
      return {
        t, tStart, tEnde, tA: U.tAussen(t), tFeucht: U.tFeucht(t), rF: U.relFeuchte(t), fernOffen: P.system.fernzugang !== false, wasser: (HD.mWasser || 0) * 3600, paramStand, tRaum: U.tMaschinenraum(t), strom: stromAn, pel: pelGesamt, q0: q0Gesamt,
        cop: pelGesamt > 0.05 ? q0Gesamt / pelGesamt : null,
        kreise: kreisListe.map(kr => ({ id: kr.id, name: kr.d.name, regelung: kr.d.regelung, t0: kr.t0, p0: kr.t0 != null ? S.pTau(kr.t0) : B.pMD, y: kr.y, m: kr.m, pel: kr.pel,
          t1: kr.t1, sh1: kr.sh1, t2: kr.tdMess ?? kr.t2, t2Ist: kr.t2, wet: kr.wet, nd: kr.ndSperreBis > t, schOff: kr.schOff,
          ab: kr.ab ? { lvl: kr.ab.lvlMess, u: kr.ab.u, pumpe: kr.ab.pumpe, laeuft: kr.ab.pel > 0, n: P.kreise[kr.id].umlauf, v: kr.ab.v } : null,
          verd: kr.verd.map(v => ({ id: v.id, name: v.name, an: v.an, f: v.f, fu: v.fu, schieber: v.schieber, gesperrt: v.sperreBis > t, starts: v.starts.filter(s => t - s < 3600).length, laufzeitH: v.laufzeit / 3600 })) })),
        hd: co2 ? { art: 'gaskuehler', pHD: B.pHD, pSoll: B.pSoll, pOpt: B.pOpt, tGK: B.tGK, n: HD.n, uHPV: B.uHPV, pMD: B.pMD, uMDV: B.uMDV, level: B.level, xFlash: B.xFlash,
          mHPV: B.mHPV, mMDV: B.mMDV, qGK: B.qGK, qWRG: B.qWRG, qHeiz: B.qHeiz, sc: B.sc, transkritisch: B.pHD >= S.pKrit, gesperrt: HD.sperreBis > t, pel: HD.pel, nk: B.mNK > 0,
          adia: !!B.adiaWirkt, tLuftEin: B.tLuftEin, ejAn: B.mTreib > 0, omega: B.omega, mSaugEj: B.mSaugEj }
          : { art: nh3 ? 'verdunster' : 'verfluessiger', spruehen: !!HD.sprueh, sammler: HD.sammler, xFl: HD.xFl || 0, tc: HD.tc, pc, tcSoll: tcSoll(), n: HD.n, q: HD.q, gesperrt: HD.sperreBis > t, pel: HD.pel, tFl: S.tSiede(pc) - A.unterkuehlungVF },
        ks: ksListe.map(ks => ({ id: ks.id, name: ks.d.name, art: ks.d.art, kreis: ks.kr.id, tLuft: ks.art === 'wasser' ? ks.tLuft : luftMess(ks), tWare: ks.tWare, tVor: ks.tVor, tRueck: ks.tRueck, tSoll: P.ks[ks.id].tSoll,
          sh: ks.shMess, u: ks.u, anf: ks.anf, abtau: ks.abtau ? ks.abtau.phase : null, eis: ks.eis / ks.eisRef, q: ks.q, qLast: ks.qLast, F: ks.F, nass: ks.warNass, ventil: ks.d.ventil })),
        alarme: { ...st.alarme }, fatal: st.fatal
      };
    }

    /** Punkte des Kreisprozesses für das log p,h-Diagramm */
    function kreislauf() {
      const pts = [], lin = [];
      const pkt = (id, name, p, h) => { pts.push({ id, name, p, h }); return id; };
      if (nh3) {
        const pc = S.pTau(HD.tc), hFl = S.hFl(pc, S.tSiede(pc) - 1), pN = S.pTau(kNK3.t0);
        pkt('NK1', 'NK-Verdichtereintritt', pN, kNK3.h1); pkt('NK2', 'NK-Druckgas (vor Ölkühlung)', pc, kNK3.h2); pkt('K3', 'Verflüssigeraustritt', pc, hFl);
        pkt('NK4', 'nach Nachspeiseventil NK', pN, hFl); pkt('NKF', 'Abscheider NK Flüssigkeit', pN, S.hl(pN)); pkt('NKG', 'Abscheider NK Dampf', pN, S.hv(pN));
        lin.push(['NK1', 'NK2', 'Verdichter'], ['NK2', 'K3', 'Verflüssiger'], ['K3', 'NK4', 'Expansion'], ['NK4', 'NKF', 'Abscheider'], ['NKF', 'NKG', 'Verdampfer (überflutet)'], ['NKG', 'NK1', 'Saugleitung']);
        if (kTK3) {
          const pT = S.pTau(kTK3.t0);
          pkt('LT1', 'TK-Verdichtereintritt', pT, kTK3.h1); pkt('LT2', 'TK-Druckgas (Booster)', pN, kTK3.h2); pkt('LT4', 'nach Nachspeiseventil TK', pT, S.hl(pN));
          pkt('LTF', 'Abscheider TK Flüssigkeit', pT, S.hl(pT)); pkt('LTG', 'Abscheider TK Dampf', pT, S.hv(pT));
          lin.push(['LT1', 'LT2', 'LT-Verdichter'], ['LT2', 'NKG', 'LT-Zwischenkühlung'], ['NKF', 'LT4', 'LT-Expansion'], ['LT4', 'LTF', 'LT-Abscheider'], ['LTF', 'LTG', 'LT-Verdampfer'], ['LTG', 'LT1', 'LT-Saugleitung']);
        }
      } else if (!co2) {
        const pc = S.pTau(HD.tc), hFl = fluessigkeit().h;
        for (const kr of kreisListe) {
          const p0 = S.pTau(kr.t0);
          const ksA = kr.ks.filter(k => k.mVap > 1e-6);
          const hA = ksA.length ? ksA.reduce((s, k) => s + k.mVap * k.hVap, 0) / ksA.reduce((s, k) => s + k.mVap, 0) : S.hv(p0) + 5;
          const n = kr.id;
          pkt(n + '1', `Verdichtereintritt ${n}`, p0, kr.h1); pkt(n + '2', `Druckgas ${n}`, pc, kr.h2);
          pkt(n + '4', `nach Expansionsventil ${n}`, p0, hFl); pkt(n + '5', `Verdampferaustritt ${n}`, p0, hA);
          lin.push([n + '4', n + '5', 'Verdampfer'], [n + '5', n + '1', 'Saugleitung'], [n + '1', n + '2', 'Verdichter'], [n + '2', 'K3', 'Verflüssiger'], ['K3', n + '4', 'Expansion']);
        }
        pkt('K3', 'Verflüssigeraustritt', pc, hFl);
      } else {
        const pMT = S.pTau(kMT.t0);
        pkt('HD2', 'MT-Druckgas', B.pHD, kMT.h2); pkt('GK', 'Gaskühleraustritt', B.pHD, B.hGK);
        pkt('HPV', 'nach HD-Ventil', B.pMD, B.hVorHPV); pkt('FL', 'Sammler Flüssigkeit', B.pMD, S.hl(B.pMD)); pkt('GAS', 'Sammler Dampf', B.pMD, S.hv(B.pMD));
        pkt('MT4', 'nach EEV MT', pMT, S.hl(B.pMD)); pkt('MT1', 'MT-Verdichtereintritt', pMT, kMT.h1);
        const mtA = kMT.ks.filter(k => k.mVap > 1e-6);
        pkt('MT5', 'MT-Verdampferaustritt', pMT, mtA.length ? mtA.reduce((s, k) => s + k.mVap * k.hVap, 0) / mtA.reduce((s, k) => s + k.mVap, 0) : S.hv(pMT));
        lin.push(['MT1', 'HD2', 'MT-Verdichter']);
        if (B.qWRG > 0.1) { const hW = kMT.h2 - B.qWRG / Math.max(1e-3, kMT.m + (kPV ? kPV.m : 0)); pkt('WRG', 'nach WRG', B.pHD, hW); lin.push(['HD2', 'WRG', 'WRG'], ['WRG', 'GK', 'Gaskühler']); }
        else lin.push(['HD2', 'GK', 'Gaskühler']);
        lin.push(['GK', 'HPV', 'HD-Ventil']);
        lin.push(['HPV', 'FL', 'Sammler'], ['HPV', 'GAS', 'Sammler'], ['FL', 'MT4', 'Expansion MT'], ['MT4', 'MT5', 'MT-Verdampfer'], ['MT5', 'MT1', 'Mischung']);
        if (B.mMDV > 1e-4) { pkt('MDV', 'nach MD-Ventil', pMT, S.hv(B.pMD)); lin.push(['GAS', 'MDV', 'MD-Ventil'], ['MDV', 'MT1', 'Mischung']); }
        if (kLT) {
          const pLT = S.pTau(kLT.t0);
          pkt('LT4', 'nach EEV LT', pLT, S.hl(B.pMD)); pkt('LT1', 'LT-Verdichtereintritt', pLT, kLT.h1); pkt('LT2', 'LT-Druckgas', pMT, kLT.h2);
          const ltA = kLT.ks.filter(k => k.mVap > 1e-6);
          pkt('LT5', 'LT-Verdampferaustritt', pLT, ltA.length ? ltA.reduce((s, k) => s + k.mVap * k.hVap, 0) / ltA.reduce((s, k) => s + k.mVap, 0) : S.hv(pLT));
          lin.push(['FL', 'LT4', 'Expansion LT'], ['LT4', 'LT5', 'LT-Verdampfer'], ['LT5', 'LT1', 'LT-Saugleitung'], ['LT1', 'LT2', 'LT-Verdichter'], ['LT2', 'MT1', 'Mischung']);
        }
        if (kPV && kPV.verd.some(v => v.an)) { pkt('PV2', 'PV-Druckgas', B.pHD, kPV.h2); pkt('PV1', 'PV-Eintritt', B.pMD, kPV.h1); lin.push(['GAS', 'PV1', 'Saugleitung PV'], ['PV1', 'PV2', 'Parallelverdichter'], ['PV2', 'HD2', 'Mischung']); }
      }
      return { punkte: pts, linien: lin };
    }

    /** Störungsdienst: Fehler beheben (Bauteil getauscht, gereinigt, nachgefüllt …) */
    function behebe() { xWeg = true; for (const kr of kreisListe) { kr.ndSperreBis = -1; for (const v of kr.verd) v.sperreBis = -1; } HD.sperreBis = -1; }
    /** Wahre Größen, wie man sie mit eigenen Messgeräten findet (die Reglerwerte können falsch sein) */
    function messwerte(ksId) {
      const ks = ksListe.find(k => k.id === ksId) || ksListe[0], kr = ks.kr;
      const laeuft = kr.verd.some(v => v.an), v0 = kr.verd[0];   // der Führungsverdichter wird gemessen
      if (!co2 && !nh3) fluessigkeit();
      return { t, tA: U.tAussen(t), laeuft, co2, ks: { id: ks.id, name: ks.d.name, art: ks.d.art, tLuft: ks.tLuft, tLuftMess: luftMess(ks), tWare: ks.tWare, sh: ks.sh, shWahr: ks.shWahr, shMess: ks.shMess, u: ks.u, uIst: ks.uIst ?? ks.u,
        // Hubprobe von Hand: 80 % bzw. 0 % vorgeben und nachsehen
        hub80: Math.max(80 * (1 - 0.8 * fehler('eevZu', ks.id)), 85 * fehler('eevOffen', ks.id)), hub0: 85 * fehler('eevOffen', ks.id),
        eis: ks.eis / ks.eisRef, luefter: 1 - 0.75 * fehler('verdLuefter', ks.id), heizung: 1 - fehler('abtauheizung', ks.id), tuer: fehler('tuer', ks.id), abtau: !!ks.abtau, abtauArt: ks.d.abtauArt, anf: ks.anf },
        t0: kr.t0, tc: HD.tc, uk: HD.uk, tFl: HD.tFl, tNachTr: HD.tNachTr, xFl: HD.xFl, nLuefter: HD.n, lamellen: 1 - fehler('vschmutz'), luefterDefekt: fehler('luefterVF'), ngas: fehler('ngas'), leck: fehler('kmangel'), ventilplatte: fehler('verdVentil'),
        pelIst: v0.an ? v0.pel : 0, foerder: 1 - 0.5 * fehler('verdVentil'), td: kr.tdMess, level: B ? B.level : null, pHD: B ? B.pHD : null, pSoll: B ? B.pSoll : null, pMD: B ? B.pMD : null, sc: B ? B.sc : null, tGK: B ? B.tGK : null,
        hpv80: 80 - 53 * fehler('hpvKlemmt'), mdv0: 32 * fehler('mdvOffen'), name: v0.name };
    }

    return {
      behebe, messwerte, get fehlerAktiv() { return !!X && !xWeg && t >= X.startH * 3600; }, get paramStand() { return paramStand; },
      def, P, S, szen, get t() { return t; }, tStart, tEnde, dt, schritt, lauf, setParam, zustand, kreislauf, meldungen, st,
      trend: { zeit, kanaele, get n() { return nT; } },
      get fertig() { return t >= tEnde || !!st.fatal; }
    };
  }

  CM.sim = { erstelle, DT, ANNAHMEN };
})(typeof globalThis !== 'undefined' ? globalThis : this);
