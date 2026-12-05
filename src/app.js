// Coolermaster – Oberfläche: Kampagne, Briefing, Komponentenwahl, Inbetriebnahme (Trends, Fließbild, log p,h, Regler), Abnahme.
(function () {
  'use strict';
  const CM = window.CM;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f1 = v => CM.zahl(v, 1);
  const f0 = v => CM.zahl(v, 0);
  const de = CM.de;
  const fmtH = CM.szenarien.fmtH;
  const P_ATM = 1.013;
  const SPEICHER = 'coolermaster.v1';
  const TEMPI = [0, 1, 10, 60, 300, 1200];
  const TYPNAME = { einzel: 'Verflüssigungssatz', verbund: 'Verbundanlage', kws: 'Kaltwassersatz', booster: 'CO₂-Booster' };

  // ---------- Profil ----------
  const profil = (() => { try { return { level: {}, druck: 'ue', alleFrei: false, ...JSON.parse(localStorage.getItem(SPEICHER) || '{}') }; } catch { return { level: {}, druck: 'ue', alleFrei: false }; } })();
  const speichere = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(profil)); } catch { /* privat */ } };

  // Druckanzeige: Simulation rechnet absolut, angezeigt wird standardmäßig Überdruck
  const pAnz = p => profil.druck === 'ue' ? p - P_ATM : p;
  const fmtP = p => Number.isFinite(p) ? `${CM.zahl(pAnz(p), 1)} bar${profil.druck === 'ue' ? '(ü)' : '(a)'}` : '–';

  // ---------- Zustand ----------
  const S = { level: null, wahl: {}, def: null, sim: null, ref: null, werkP: null, tempo: 60, tab: 'tTrends', ksWahl: null, verlauf: [], meldGesehen: 0, letzteAlarme: 0, ergebnis: null, ende: false };
  let trend = null, fliess = null, ph = null, rafId = null;

  // ---------- Navigation ----------
  const SCREENS = { start: 'sStart', kampagne: 'sKampagne', frei: 'sFrei', briefing: 'sBriefing', auswahl: 'sAuswahl', spiel: 'sSpiel', ergebnis: 'sErgebnis', wissen: 'sWissen', einstellungen: 'sEinstellungen' };
  let aktuell = 'start';
  function zeige(name, merken = true) {
    if (merken && name !== aktuell) { S.verlauf.push(aktuell); history.pushState({ s: name }, ''); }
    for (const [k, id] of Object.entries(SCREENS)) $(id).classList.toggle('hidden', k !== name);
    aktuell = name;
    if (name === 'kampagne') zeichneKampagne();
    if (name === 'frei') zeichneFrei();
    if (name === 'wissen') zeichneWissen();
    if (name === 'einstellungen') zeichneEinstellungen();
  }
  function zurueck() {
    if (!$('blatt').classList.contains('hidden')) { schliesseBlatt(); return; }
    if (aktuell === 'spiel') { spielMenu(); return; }
    if (aktuell === 'ergebnis') { zurUebersicht(); return; }
    const z = S.verlauf.pop() || 'start';
    zeige(z === 'spiel' ? 'start' : z, false);
  }
  history.replaceState({ s: 'start' }, '');
  window.addEventListener('popstate', () => { zurueck(); if (aktuell !== 'start') history.pushState({ s: aktuell }, ''); });
  document.addEventListener('click', e => {
    const n = e.target.closest('[data-nav]'); if (!n) return;
    const z = n.dataset.nav;
    if (z === 'zurueck') zurueck(); else if (z === 'briefing') zeige('briefing'); else zeige(z);
  });

  function toast(text, art = '') {
    const t = $('toast'); t.textContent = text; t.className = 'toast ' + art;
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3200);
  }
  $('toast').addEventListener('click', () => { clearTimeout(toast.t); $('toast').classList.add('hidden'); });
  function oeffneBlatt(html, nachher) { $('blattInhalt').innerHTML = html; $('blatt').classList.remove('hidden'); if (nachher) nachher($('blattInhalt')); }
  function schliesseBlatt() { $('blatt').classList.add('hidden'); $('blattInhalt').innerHTML = ''; }
  $('blatt').addEventListener('click', e => { if (e.target === $('blatt')) schliesseBlatt(); });

  // ---------- Kampagne ----------
  function freigeschaltet(i) {
    if (profil.alleFrei || i === 0) return true;
    const vor = CM.szenarien.LEVEL[i - 1];
    return !!(profil.level[vor.id] && profil.level[vor.id].bestanden);
  }
  const sterneText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  function zeichneKampagne() {
    const L = CM.szenarien.LEVEL;
    let summe = 0;
    $('levelListe').innerHTML = L.map((l, i) => {
      const e = profil.level[l.id], frei = freigeschaltet(i);
      if (e) summe += e.sterne;
      const art = l.anlage.medium === 'R744' ? 'co2' : l.anlage.typ === 'kws' ? 'kws' : 'hfkw';
      return `<button class="karte ${art}${frei ? '' : ' gesperrt'}" data-level="${i}" ${frei ? '' : 'disabled'}>
        <span class="nr">${l.kapitel}</span><span><span class="typ">${TYPNAME[l.anlage.typ]} · ${l.anlage.medium}</span><br><span class="t">${esc(l.titel)}</span></span>
        <span class="st">${frei ? (e ? sterneText(e.sterne) : '') : '🔒'}</span><span class="u">${esc(l.untertitel)}${e ? ` · ${e.punkte} P` : ''}</span></button>`;
    }).join('');
    $('sterneSumme').textContent = `★ ${summe}/${L.length * 3}`;
  }
  $('levelListe').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b && !b.disabled) oeffneBriefing(CM.szenarien.LEVEL[+b.dataset.level]); });

  // ---------- Freies Szenario ----------
  const frei = { typ: 'verbund', jahreszeit: 'sommer', schwierig: 2, seed: Math.floor(Math.random() * 90000) + 1000 };
  function chipReihe(name, optionen, wert) {
    return `<div class="chips" data-feld="${name}">${optionen.map(([v, t]) => `<button class="chip${String(v) === String(wert) ? ' aktiv' : ''}" data-wert="${v}">${t}</button>`).join('')}</div>`;
  }
  function zeichneFrei() {
    $('freiForm').innerHTML = `
      <p class="info">Ein zufälliger Betriebstag mit Ereignissen. Alle Komponenten sind frei wählbar – eine falsch ausgelegte Anlage lässt sich nicht sinnvoll einregeln.</p>
      <div class="formzeile"><label>Anlage</label>${chipReihe('typ', [['einzel', 'Kühlzelle R513A'], ['tk', 'TK-Zelle R448A'], ['verbund', 'Verbund R513A'], ['kws', 'Kaltwassersatz R290'], ['booster', 'CO₂-Booster']], frei.typ)}</div>
      <div class="formzeile"><label>Jahreszeit</label>${chipReihe('jahreszeit', [['winter', 'Winter'], ['uebergang', 'Übergang'], ['sommer', 'Sommer'], ['hitze', 'Hitze']], frei.jahreszeit)}</div>
      <div class="formzeile"><label>Schwierigkeit (Anzahl und Art der Störungen)</label>${chipReihe('schwierig', [[1, 'leicht'], [2, 'mittel'], [3, 'schwer']], frei.schwierig)}</div>
      <div class="formzeile"><label>Szenario-Nummer</label><div class="stepper"><input id="freiSeed" type="number" inputmode="numeric" value="${frei.seed}"><button id="freiWuerfel" aria-label="Zufällig">🎲</button></div></div>
      <button class="btn primary big" id="freiLos">Weiter zum Briefing</button>`;
  }
  $('freiForm').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) { const f = c.parentElement.dataset.feld; frei[f] = f === 'schwierig' ? +c.dataset.wert : c.dataset.wert; zeichneFrei(); return; }
    if (e.target.id === 'freiWuerfel') { frei.seed = Math.floor(Math.random() * 90000) + 1000; zeichneFrei(); return; }
    if (e.target.closest('#freiLos')) {
      frei.seed = +$('freiSeed').value || 1;
      const l = CM.szenarien.freiesSzenario(frei);
      l.auswahl = CM.anlagen.auswahlFelder(l.anlage);
      oeffneBriefing(l);
    }
  });

  // ---------- Briefing ----------
  function oeffneBriefing(level) {
    S.level = level; S.wahl = {};
    $('briefTitel').textContent = level.kapitel ? `${level.kapitel}. ${level.titel}` : level.titel;
    const a = level.anlage, sz = level.szenario;
    const ev = (sz.ereignisse || []).map(e => { const E = CM.szenarien.EREIGNISSE[e.typ]; return `<li>${E.icon} <b>${fmtH(e.startH)}</b> ${E.name}: ${esc(E.text(e))}</li>`; }).join('');
    const ks = a.kuehlstellen.map(k => `<tr><td>${k.id} ${esc(k.name)}</td><td class="r">${k.last} kW</td><td class="r">${k.tSoll} °C</td><td class="r">${k.ventil}</td></tr>`).join('');
    const kreise = a.kreise.map(k => `<li><b>${esc(k.name)}</b>: ${k.verdichter.map(v => CM.anlagen.KATALOG.verdichter[v.typ].name + (v.fu ? ' (FU)' : '')).join(' + ')}${k.t0Design != null ? ` · Auslegung t₀ ${k.t0Design} °C` : ''}</li>`).join('');
    const hd = a.typ === 'booster' ? `Gaskühler ${a.hd.gaskuehler}, HD-Ventil ${a.booster.hpv}, MD-Ventil ${a.booster.mdv}, ${CM.anlagen.KATALOG.sammler[a.booster.sammler].name}` : `Verflüssiger ${CM.anlagen.KATALOG.verfluessiger[a.hd.verfluessiger].name}`;
    const best = profil.level[level.id];
    const wissen = (level.wissen || []).map(w => CM.WISSEN[w]).filter(Boolean).map(w => `<details class="wissen"><summary>📘 ${esc(w.titel)}</summary><p>${esc(w.text)}</p></details>`).join('');
    $('briefInhalt').innerHTML = `
      <p class="info">${esc(level.untertitel)}${best ? ` · Bestleistung ${best.punkte} P ${sterneText(best.sterne)}` : ''}</p>
      <p class="lead">${esc(level.briefing)}</p>
      <h3>Ziele</h3><ul class="ziele">${level.ziele.map(z => `<li>${esc(z)}</li>`).join('')}</ul>
      <h3>Betriebstag</h3><p>Start ${fmtH(sz.startH)} Uhr, Dauer ${sz.dauerH} h, Außentemperatur im Mittel ${sz.klima.tMittel} °C (± ${sz.klima.amplitude} K)</p>
      ${ev ? `<ul class="ziele">${ev}</ul>` : '<p class="info">Keine besonderen Ereignisse angekündigt.</p>'}
      <h3>Anlage · ${TYPNAME[a.typ]} · ${a.medium}</h3>
      <ul class="ziele">${kreise}<li>${esc(hd)}</li></ul>
      <table class="tabelle" style="margin-top:8px"><tr><th>Kühlstelle</th><th class="r">Last</th><th class="r">Soll</th><th class="r">Ventil</th></tr>${ks}</table>
      ${wissen ? `<h3>Fachwissen</h3>${wissen}` : ''}
      <h3>Bewertung</h3><p class="info">Ware/Temperaturen 35 %, Energie gegen den Referenzlauf des Planungsbüros 30 %, Regelgüte 15 %, Sicherheit 20 %. ★ ab ${CM.bewertung.STERNE.join(' / ')} Punkten. Warenverlust oder Sicherheitsventil beenden den Einsatz.</p>`;
    const hatAuswahl = level.auswahl && level.auswahl.length;
    $('briefAktion').innerHTML = hatAuswahl ? '<button class="btn primary" id="btnZurAuswahl">Komponenten prüfen</button>' : '<button class="btn primary" id="btnStart">Inbetriebnahme starten</button>';
    zeige('briefing');
  }
  $('briefAktion').addEventListener('click', e => {
    if (e.target.id === 'btnZurAuswahl') { zeichneAuswahl(); zeige('auswahl'); }
    if (e.target.id === 'btnStart') starte();
  });

  // ---------- Komponentenauswahl ----------
  function zeichneAuswahl() {
    const a = S.level.anlage;
    const html = S.level.auswahl.map(key => {
      const o = CM.anlagen.auswahlOptionen(a, key);
      const akt = S.wahl[key] ?? o.std;
      return `<div class="auswahl"><h4>${esc(o.titel)}</h4><div class="optionen" data-key="${key}">${o.optionen.map(op =>
        `<button class="option${String(op.id) === String(akt) ? ' aktiv' : ''}" data-id="${op.id}">${esc(op.name)}<small>${esc(op.info)}</small>${String(op.id) === String(o.std) ? '<span class="vorschlag">Vorschlag</span>' : ''}</button>`).join('')}</div></div>`;
    }).join('');
    const last = a.kuehlstellen.reduce((s, k) => s + k.last, 0);
    $('auswahlInhalt').innerHTML = `<p class="info">Summe Kühlstellenlast ${last.toFixed(0)} kW${a.typ === 'booster' ? ` (davon LT ${a.kuehlstellen.filter(k => k.kreis === 'LT').reduce((s, k) => s + k.last, 0).toFixed(0)} kW)` : ''}. Gelb markiert ist der Vorschlag des Kollegen – er muss nicht stimmen.</p>${html}`;
  }
  $('auswahlInhalt').addEventListener('click', e => {
    const b = e.target.closest('.option'); if (!b) return;
    const key = b.parentElement.dataset.key; let v = b.dataset.id;
    if (v === 'true') v = true; else if (v === 'false') v = false;
    S.wahl[key] = v; zeichneAuswahl();
  });
  $('btnAuswahlFertig').addEventListener('click', () => starte());

  // ---------- Spielstart ----------
  function starte() {
    stoppe();
    const L = S.level;
    S.def = CM.anlagen.baue(L.anlage, S.wahl);
    const P = CM.anlagen.mische(CM.anlagen.werkseinstellung(S.def), L.werk || {});
    S.werkP = JSON.parse(JSON.stringify(P));
    S.sim = CM.sim.erstelle(S.def, L.szenario, P);
    S.ref = null; S.ergebnis = null; S.ende = false; S.meldGesehen = 0; S.letzteAlarme = 0;
    S.ksWahl = S.def.kuehlstellen[0].id;
    S.tempo = 0;
    aufbauSpiel();
    zeige('spiel');
    setzeTab('tRegler');   // Hinweis „pausiert“ steht im Ereignisbanner, die Tempotasten pulsieren
    setTimeout(starteReferenz, 800);
    schleife();
  }

  // Referenzlauf (Planungsbüro) läuft stückweise im Hintergrund
  function starteReferenz() {
    if (!S.sim || S.ref) return;
    try { S.ref = CM.bewertung.referenzSim(S.level); } catch (e) { console.warn('Referenz', e); S.ref = null; return; }
    const sim = S.sim, ref = S.ref;
    (function stueck() {
      if (S.sim !== sim || S.ref !== ref || ref.fertig) return;
      ref.lauf(Math.min(ref.tEnde, ref.t + 900));
      setTimeout(stueck, 40);
    })();
  }

  function aufbauSpiel() {
    // Tempo-Knöpfe
    $('tempo').innerHTML = TEMPI.map(t => `<button data-tempo="${t}" class="${t === 0 ? 'pause' : ''}">${t === 0 ? '<svg viewBox="0 0 12 12" width="12" height="12" aria-label="Pause"><rect x="2" y="1" width="3" height="10" rx="1" fill="currentColor"/><rect x="7" y="1" width="3" height="10" rx="1" fill="currentColor"/></svg>' : t + '×'}</button>`).join('');
    markiereTempo();
    // Trends
    if (!trend) trend = CM.trend.erstelle($('trendCanvas'), $('trendFlaeche'), $('cursorInfo'));
    zeichneTrendKopf();
    setzeTrendPanels();
    // Fließbild
    fliess = CM.fliessbild.erstelle($('fliessFlaeche'), S.def, { fmtP, tippe: g => zeigeGruppeImBlatt(g) });
    // log p,h
    if (!ph) ph = CM.diagramm.erstelle($('phCanvas'), $('phInfo'), { fmtP, fmtPAchse: p => +pAnz(p).toFixed(1), druckEinheit: () => profil.druck === 'ue' ? 'p in bar(ü)' : 'p in bar (abs.)', hinweis: 'Punkt antippen für Zustandsgrößen.' });
    ph.setzeStoff(S.sim.S); ph.neu();
    $('phInfo').textContent = 'Punkt antippen für Zustandsgrößen.';
    // Regler, Meldungen
    zeichneRegler();
    zeichneMeldungen();
    aktualisiere(true);
  }

  function markiereTempo() {
    for (const b of $('tempo').children) b.classList.toggle('aktiv', +b.dataset.tempo === S.tempo);
    // Noch nie gestartet: Tempotasten pulsieren als Hinweis
    $('tempo').classList.toggle('pulsiert', !!S.sim && S.tempo === 0 && !S.ende && S.sim.t <= S.sim.tStart + 1);
  }
  $('tempo').addEventListener('click', e => { const b = e.target.closest('[data-tempo]'); if (!b || S.ende) return; S.tempo = +b.dataset.tempo; markiereTempo(); });

  // ---------- Tabs ----------
  function setzeTab(id) {
    S.tab = id;
    for (const b of $('tabs').children) b.classList.toggle('aktiv', b.dataset.tab === id);
    for (const t of ['tTrends', 'tAnlage', 'tPh', 'tRegler', 'tMeldungen']) $(t).classList.toggle('hidden', t !== id);
    const breit = breitesQuerformat();
    document.querySelector('.spielflaeche').classList.toggle('zweiteilig', breit);
    document.querySelector('.spielflaeche').classList.toggle('nurTrends', breit && id === 'tTrends');
    if (breit && id !== 'tTrends') requestAnimationFrame(() => trend.zeichne());
    if (id === 'tAnlage' && S.sim) fliess.aktualisiere(S.sim.zustand());
    if (id === 'tTrends') trend.zeichne();
    if (id === 'tPh') zeichnePh();
    if (id === 'tMeldungen') { S.meldGesehen = S.sim.meldungen.length; zeichneMeldungen(); }
    if (id === 'tRegler') aktualisiereReglerLive();
  }
  const breitesQuerformat = () => window.matchMedia('(orientation: landscape) and (min-width: 900px)').matches;
  window.addEventListener('resize', () => { if (S.sim && aktuell === 'spiel') setzeTab(S.tab); });
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setzeTab(b.dataset.tab); });

  // ---------- Trends ----------
  function zeichneTrendKopf() {
    const ks = S.def.kuehlstellen;
    $('trendKopf').innerHTML = `<button class="chip${trend && trend.fenster === '2h' ? '' : ' aktiv'}" data-fenster="tag">Tag</button><button class="chip${trend && trend.fenster === '2h' ? ' aktiv' : ''}" data-fenster="2h">2 h</button>` +
      (ks.length > 1 ? ks.map(k => `<button class="chip${k.id === S.ksWahl ? ' aktiv' : ''}" data-ks="${k.id}">${k.id} ${esc(k.name)}</button>`).join('') : '');
  }
  $('trendKopf').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fenster) trend.setzeFenster(b.dataset.fenster);
    if (b.dataset.ks) { S.ksWahl = b.dataset.ks; setzeTrendPanels(); }
    zeichneTrendKopf();
  });

  function setzeTrendPanels() {
    const def = S.def, sim = S.sim, P = () => sim.P, co2 = def.typ === 'booster';
    const panels = [];
    const reihe = (kanal, label, art, slot) => ({ kanal, label, art, slot });
    panels.push({ titel: 'Leistung', einheit: 'kW', reihen: [reihe('pel', 'el.', null, 0), reihe('q0', 'Kälte', null, 1), ...(co2 && def.booster.wrg.q > 0 ? [reihe('qWRG', 'WRG', null, 2)] : [])] });
    for (const kr of def.kreise) {
      if (kr.regelung === 't0') panels.push({ titel: `Verdampfung ${kr.id}`, einheit: '°C', reihen: [reihe(`t0.${kr.id}`, 't₀', null, kr.id === 'LT' ? 1 : 0), reihe(`t0s.${kr.id}`, 'Soll', 'soll')], grenzen: [{ get wert() { return P().kreise[kr.id].ndAus; }, label: 'ND-Abschaltung', zeigen: false }] });
      if (kr.regelung === 'vorlauf') {
        const w = def.kuehlstellen.find(k => k.kreis === kr.id);
        panels.push({ titel: 'Kaltwasser', einheit: '°C', reihen: [reihe(`tv.${w.id}`, 'Vorlauf', null, 0), reihe(`tr.${w.id}`, 'Rücklauf', null, 1)],
          grenzen: [{ get wert() { return P().kreise[kr.id].vorlaufSoll; }, label: 'Vorlauf Soll', farbe: '#a9bcc2' }, { get wert() { return P().kreise[kr.id].frostAus; }, label: 'Frostschutz', zeigen: false }] });
        panels.push({ titel: `Verdampfung ${kr.id}`, einheit: '°C', reihen: [reihe(`t0.${kr.id}`, 't₀', null, 0)], grenzen: [{ wert: def.kws.traeger.tFrost, label: 'Gefrierpunkt Kälteträger' }] });
      }
    }
    for (const [i, k] of def.kreise.entries()) {
      const nV = k.verdichter.length, hatFU = k.verdichter.some(v => v.fu);
      panels.push({ titel: `Verdichter ${k.id}`, einheit: '%', fest: [0, 105], dez: 0, einheit2: 'Stufen', fest2: [0, nV + 0.25], dez2: 0,
        reihen: [reihe(`y.${k.id}`, 'Leistung', null, i ? 1 : 0), ...(hatFU ? [reihe(`fu.${k.id}`, 'FU', null, 2)] : []), { ...reihe(`st.${k.id}`, 'Stufen', 'stufe', 3), achse2: true }] });
    }
    if (co2) {
      panels.push({ titel: 'Hochdruck', einheit: 'bar', reihen: [reihe('pHD', 'Ist', null, 1), reihe('pHDs', 'Soll', 'soll'), reihe('pOpt', 'Optimum', 'punkt', 3)], grenzen: [{ wert: def.grenzen.hdMax, label: 'HD-Pressostat' }] });
      panels.push({ titel: 'Gaskühler', einheit: '°C', reihen: [reihe('tGK', 'Austritt', null, 1), reihe('tA', 'Außen', null, 0)], grenzen: [{ wert: 31, label: 'kritisch 31 °C', farbe: '#64808a', zeigen: false }] });
      panels.push({ titel: 'Mitteldruck', einheit: 'bar', reihen: [reihe('pMD', 'Sammler', null, 2)], grenzen: [{ get wert() { return P().mdv.soll; }, label: 'Soll', farbe: '#a9bcc2' }, { wert: def.grenzen.psMD, label: 'Sicherheitsventil' }] });
      panels.push({ titel: 'Ventile & Sammler', einheit: '%', fest: [0, 105], dez: 0, reihen: [reihe('uHPV', 'HPV', null, 1), reihe('uMDV', 'MDV', null, 2), reihe('lvl', 'Stand', null, 3), reihe('lu', 'Lüfter', null, 0)] });
    } else {
      panels.push({ titel: 'Verflüssigung', einheit: '°C', einheit2: '%', fest2: [0, 105], dez2: 0, reihen: [reihe('tc', 't꜀', null, 1), reihe('tcs', 'Soll', 'soll'), reihe('tA', 'Außen', null, 0), { ...reihe('lu', 'Lüfter', null, 2), achse2: true }], grenzen: [{ wert: def.grenzen.tcMax, label: 'HD-Abschaltung', zeigen: false }] });
    }
    panels.push({ titel: 'Druckgas', einheit: '°C', dez: 0, reihen: def.kreise.map((k, i) => reihe(`td.${k.id}`, k.id, null, i)), grenzen: [{ wert: def.grenzen.tdMax, label: 'td max' }] });
    const ks = def.kuehlstellen.find(k => k.id === S.ksWahl) || def.kuehlstellen[0];
    if (ks.art !== 'wasser') {
      panels.push({ titel: `${ks.id} ${ks.name}`, einheit: '°C', reihen: [reihe(`tl.${ks.id}`, 'Luft', null, 0), reihe(`tw.${ks.id}`, 'Ware', null, 1)],
        grenzen: [{ get wert() { return P().ks[ks.id].tSoll; }, label: 'Soll', farbe: '#a9bcc2' }, { wert: ks.tWareMax, label: 'Ware kritisch', zeigen: false }] });
    }
    panels.push({ titel: `Überhitzung ${ks.id}`, einheit: 'K', reihen: [reihe(`sh.${ks.id}`, 'Ist', null, 2)], grenzen: [{ get wert() { return ks.ventil.typ === 'eev' ? P().ks[ks.id].shSoll : P().ks[ks.id].shStat; }, label: ks.ventil.typ === 'eev' ? 'Soll' : 'Feder', farbe: '#a9bcc2' }, { wert: ks.mss, label: 'MSS', farbe: '#64808a', zeigen: false }] });
    panels.push({ titel: `Ventil ${ks.id}`, einheit: '%', fest: [0, 105], dez: 0, reihen: [reihe(`u.${ks.id}`, ks.ventil.id, null, 3)] });
    trend.setze(sim, panels, { wandleDruck: pAnz });
  }

  // ---------- log p,h ----------
  function zeichnePh() {
    const z = S.sim.zustand();
    const pOpt = z.hd.art === 'gaskuehler' ? z.hd.pOpt : null;
    $('phKopf').innerHTML = `<span><b>${esc(S.sim.S.anzeige)}</b></span><span>COP ${z.cop ? CM.zahl(z.cop, 2) : '–'}</span>` +
      (z.hd.art === 'gaskuehler' ? `<span>HD ${fmtP(z.hd.pHD)}${pOpt ? ` · optimal ${fmtP(pOpt)}` : ''}</span><span>Flashgas ${f0(z.hd.xFlash * 100)} %</span>` : `<span>t꜀ ${f1(z.hd.tc)} °C</span>`) +
      z.kreise.filter(k => k.regelung !== 'pmd').map(k => `<span>t₀ ${k.id} ${f1(k.t0)} °C</span>`).join('');
    ph.setze(S.sim.kreislauf(), { pOpt });
  }

  // ---------- Regler ----------
  const lies = (P, k) => CM.anlagen.lies(P, k);
  function gruppen() { return CM.anlagen.parameterGruppen(S.def); }
  function feldHtml(f) {
    const v = lies(S.sim.P, f.key), w = lies(S.werkP, f.key);
    const geaendert = JSON.stringify(v) !== JSON.stringify(w);
    const hilfe = f.hilfe ? `<button class="hilfeBtn" data-hilfe aria-label="Erklärung">i</button>` : '';
    if (f.typ === 'info') return `<div class="feld"><div class="info">${esc(f.text)}</div></div>`;
    let ein;
    if (f.typ === 'zahl') {
      const einheit = f.einheit === 'bar' ? 'bar (abs.)' : f.einheit;
      ein = `<div class="stepper"><button data-schritt="-1" aria-label="weniger">−</button><input type="number" inputmode="decimal" step="${f.schritt}" min="${f.min}" max="${f.max}" value="${+(+v).toFixed(3)}"><button data-schritt="1" aria-label="mehr">+</button><span class="einheit">${esc(einheit)}</span></div>`;
    } else if (f.typ === 'schalter') {
      ein = `<div class="schalter"><button data-wert="true" class="${v ? 'aktiv' : ''}">ein</button><button data-wert="false" class="${!v ? 'aktiv' : ''}">aus</button></div>`;
    } else if (f.typ === 'wahl') {
      ein = `<div class="schalter">${f.optionen.map(([id, t]) => `<button data-wert="${id}" class="${v === id ? 'aktiv' : ''}">${esc(t)}</button>`).join('')}</div>`;
    }
    return `<div class="feld${geaendert ? ' geaendert' : ''}" data-key="${f.key}"><div class="kopf"><label>${esc(f.label)}</label>${hilfe}</div>${ein}<div class="hilfe hidden">${esc(f.hilfe || '')}${geaendert ? ` <i>(Werk: ${typeof w === 'number' ? de(+w.toFixed(2)) : esc(w)})</i>` : ''}</div></div>`;
  }
  function gruppeHtml(g, offen, fokus) {
    const ks = g.kuehlstelle ? S.def.kuehlstellen.find(k => k.id === g.kuehlstelle) : null;
    const uebertragen = ks && S.def.kuehlstellen.filter(k => k.id !== ks.id && k.kreis === ks.kreis && k.ventil.typ === ks.ventil.typ).length;
    return `<details class="gruppe" data-gruppe="${g.id}"${offen ? ' open' : ''}><summary>${fokus ? '<span class="fokus">Fokus</span>' : ''}${esc(g.titel)} <span class="live" data-live="${g.id}"></span></summary>
      ${g.felder.map(feldHtml).join('')}
      <div class="gruppenAktion"><button class="btn klein" data-werk="${g.id}">↺ Werkseinstellung</button>${uebertragen ? `<button class="btn klein" data-uebertrage="${ks.id}">⇉ auf ${uebertragen} gleichartige übertragen</button>` : ''}</div></details>`;
  }
  function zeichneRegler() {
    const gs = gruppen(), fokus = S.level.fokus || [];
    const sortiert = [...gs.filter(g => fokus.includes(g.id)).sort((a, b) => fokus.indexOf(a.id) - fokus.indexOf(b.id)), ...gs.filter(g => !fokus.includes(g.id))];
    $('reglerFlaeche').innerHTML = `<p class="info">Änderungen wirken sofort, auch im laufenden Betrieb. Geänderte Werte sind blau umrandet. „i“ erklärt den Parameter.</p>` +
      sortiert.map((g, i) => gruppeHtml(g, i === 0, fokus.includes(g.id))).join('');
    aktualisiereReglerLive();
  }
  function setzeWert(feldEl, f, roh) {
    let v = roh;
    if (f.typ === 'zahl') {
      v = Math.round(Math.min(f.max, Math.max(f.min, +roh)) / f.schritt) * f.schritt;
      v = +v.toFixed(4);
      if (!Number.isFinite(v)) return;
    }
    S.sim.setParam(f.key, v);
    const neu = document.createElement('div'); neu.innerHTML = feldHtml(f);
    const offen = !feldEl.querySelector('.hilfe').classList.contains('hidden');
    feldEl.replaceWith(neu.firstElementChild);
    if (offen) document.querySelector(`.feld[data-key="${CSS.escape(f.key)}"] .hilfe`)?.classList.remove('hidden');
    if (S.tab === 'tTrends') trend.zeichne();
  }
  function feldDef(key) { for (const g of gruppen()) for (const f of g.felder) if (f.key === key) return f; return null; }
  function reglerKlick(e) {
    const feld = e.target.closest('.feld');
    if (e.target.closest('[data-hilfe]')) { feld.querySelector('.hilfe').classList.toggle('hidden'); return; }
    const werk = e.target.closest('[data-werk]');
    if (werk) {
      const g = gruppen().find(x => x.id === werk.dataset.werk);
      for (const f of g.felder) if (f.typ !== 'info') S.sim.setParam(f.key, lies(S.werkP, f.key));
      neuZeichnenGruppen(); toast(`${g.titel}: Werkseinstellung geladen`); return;
    }
    const ue = e.target.closest('[data-uebertrage]');
    if (ue) {
      const quelle = S.def.kuehlstellen.find(k => k.id === ue.dataset.uebertrage);
      const ziele = S.def.kuehlstellen.filter(k => k.id !== quelle.id && k.kreis === quelle.kreis && k.ventil.typ === quelle.ventil.typ);
      const felder = ['shSoll', 'kp', 'tn', 'start', 'shStat', 'hyst', 'abtauIntervall', 'abtauEnde', 'abtauMax'];
      for (const z of ziele) for (const f of felder) { const v = lies(S.sim.P, `ks.${quelle.id}.${f}`); if (v != null && lies(S.sim.P, `ks.${z.id}.${f}`) != null && (f !== 'abtauEnde' || z.abtauArt === quelle.abtauArt)) S.sim.setParam(`ks.${z.id}.${f}`, v); }
      neuZeichnenGruppen(); toast(`Ventil- und Abtauparameter von ${quelle.id} auf ${ziele.map(z => z.id).join(', ')} übertragen (Sollwerte und Abtaustart bleiben).`); return;
    }
    if (!feld) return;
    const f = feldDef(feld.dataset.key); if (!f) return;
    const s = e.target.closest('[data-schritt]');
    if (s) { setzeWert(feld, f, +lies(S.sim.P, f.key) + (+s.dataset.schritt) * f.schritt); return; }
    const w = e.target.closest('[data-wert]');
    if (w) { let v = w.dataset.wert; if (v === 'true') v = true; else if (v === 'false') v = false; setzeWert(feld, f, v); }
  }
  function reglerAenderung(e) {
    if (e.target.tagName !== 'INPUT') return;
    const feld = e.target.closest('.feld'), f = feldDef(feld.dataset.key);
    if (f && e.target.value !== '') setzeWert(feld, f, +e.target.value.replace(',', '.'));
  }
  // Gedrückt halten wiederholt den Schritt
  function halteWiederholung(container) {
    let timer = null, intervall = null;
    container.addEventListener('pointerdown', e => {
      const s = e.target.closest('[data-schritt]'); if (!s) return;
      timer = setTimeout(() => { intervall = setInterval(() => { const feld = container.querySelector(`.feld[data-key="${CSS.escape(s.closest('.feld')?.dataset.key || '')}"]`); const knopf = feld && feld.querySelector(`[data-schritt="${s.dataset.schritt}"]`); if (knopf) reglerKlick({ target: knopf }); }, 90); }, 450);
    });
    const stop = () => { clearTimeout(timer); clearInterval(intervall); };
    container.addEventListener('pointerup', stop); container.addEventListener('pointercancel', stop); container.addEventListener('pointerleave', stop);
  }
  for (const c of [$('reglerFlaeche'), $('blattInhalt')]) { c.addEventListener('click', reglerKlick); c.addEventListener('change', reglerAenderung); halteWiederholung(c); }

  function neuZeichnenGruppen() {
    const offen = [...document.querySelectorAll('#reglerFlaeche details[open]')].map(d => d.dataset.gruppe);
    zeichneRegler();
    for (const d of document.querySelectorAll('#reglerFlaeche details')) d.open = offen.includes(d.dataset.gruppe);
    const blattG = $('blattInhalt').querySelector('details');
    if (blattG) zeigeGruppeImBlatt(blattG.dataset.gruppe);
  }
  function zeigeGruppeImBlatt(id) {
    const g = gruppen().find(x => x.id === id);
    if (!g) { setzeTab('tRegler'); return; }
    oeffneBlatt(gruppeHtml(g, true, false) + '<button class="btn" data-schliessen>Schließen</button>', el => {
      el.querySelector('[data-schliessen]').addEventListener('click', schliesseBlatt);
      aktualisiereReglerLive();
    });
  }

  function liveText(id, z) {
    const kr = id.startsWith('kreis-') ? z.kreise.find(k => 'kreis-' + k.id === id) : null;
    if (kr) return kr.regelung === 'pmd' ? `${f0(kr.y)} % · MD ${fmtP(z.hd.pMD)}` : `t₀ ${f1(kr.t0)} °C · ${f0(kr.y)} %`;
    if (id.startsWith('ks-')) { const k = z.ks.find(x => 'ks-' + x.id === id); return k.art === 'wasser' ? `Vorlauf ${f1(k.tVor)} °C · Üh ${f1(k.sh)} K` : `Luft ${f1(k.tLuft)} °C · Üh ${k.anf && !k.abtau ? f1(k.sh) + ' K' : '–'}`; }
    if (id === 'hd') return `t꜀ ${f1(z.hd.tc)} °C · Soll ${f1(z.hd.tcSoll)} °C`;
    if (id === 'gk') return `${f1(z.hd.tGK)} °C · Lüfter ${f0(z.hd.n)} %`;
    if (id === 'hpv') return `${fmtP(z.hd.pHD)} · Soll ${fmtP(z.hd.pSoll)}`;
    if (id === 'mdv') return `${fmtP(z.hd.pMD)} · MDV ${f0(z.hd.uMDV)} %`;
    if (id === 'uk') return `${f1(z.hd.qUK)} kW`;
    if (id === 'wrg') return `${f0(z.hd.qWRG)} von ${f0(z.hd.qHeiz)} kW`;
    return '';
  }
  function aktualisiereReglerLive() {
    if (!S.sim) return;
    const z = S.sim.zustand();
    for (const el of document.querySelectorAll('[data-live]')) el.textContent = liveText(el.dataset.live, z);
  }

  // ---------- Meldungen ----------
  const MELD_ICON = { alarm: '⚠️', warn: '⚡', info: 'ℹ️', param: '✎' };
  function zeichneMeldungen() {
    const m = S.sim.meldungen.filter(x => x.t >= S.sim.tStart);
    $('meldungFlaeche').innerHTML = m.length ? m.slice(-300).reverse().map(x => `<div class="meldung ${x.art}"><time>${CM.trend.fmtZeit(x.t)}</time><span>${MELD_ICON[x.art] || '•'}</span><span>${esc(de(x.text))}</span></div>`).join('')
      : '<div class="leer">Noch keine Meldungen. Störungen, Warnungen und deine Parameteränderungen erscheinen hier.</div>';
  }

  // ---------- Hauptschleife ----------
  let letzteZeit = 0, simRest = 0, uiZeit = 0, trendZeit = 0, phZeit = 0, reglerZeit = 0;
  function schleife(jetzt) {
    rafId = requestAnimationFrame(schleife);
    if (!S.sim || aktuell !== 'spiel') return;
    jetzt = jetzt || performance.now();
    // bis 0,5 s je Bild nachholen, damit das Tempo auch bei niedriger Bildrate stimmt (längere Pausen werden nicht nachgeholt)
    const dtReal = Math.min(0.5, (jetzt - (letzteZeit || jetzt)) / 1000); letzteZeit = jetzt;
    const sim = S.sim;
    if (S.tempo > 0 && !sim.fertig) {
      // Simulationszeit läuft genau mit Tempo × Echtzeit: angefangene Rechenschritte (dt) werden aufgespart,
      // statt in jedem Bild mindestens einen ganzen Schritt zu rechnen
      simRest = Math.min(simRest + S.tempo * dtReal, Math.max(2 * sim.dt, S.tempo * 0.5));
      const ziel = Math.min(sim.tEnde, sim.t + simRest);
      // Rechenbudget wächst mit dem Bildabstand (60 fps: 14 ms, langsame Geräte bis 60 ms je Bild)
      const budget = performance.now() + Math.min(60, Math.max(14, dtReal * 600));
      while (ziel - sim.t >= sim.dt - 1e-9 && !sim.fertig && performance.now() < budget) {
        const t0 = sim.t;
        sim.lauf(t0 + Math.min(20, Math.floor((ziel - t0) / sim.dt + 1e-9)) * sim.dt - 1e-9);
        simRest -= sim.t - t0;
      }
    } else simRest = 0;
    if (jetzt - uiZeit > 250) { uiZeit = jetzt; aktualisiere(false); }
    if ((S.tab === 'tTrends' || breitesQuerformat()) && jetzt - trendZeit > (S.tempo >= 300 ? 400 : 1000)) { trendZeit = jetzt; trend.zeichne(); }
    if (S.tab === 'tPh' && jetzt - phZeit > 600) { phZeit = jetzt; zeichnePh(); }
    if (jetzt - reglerZeit > 1000) { reglerZeit = jetzt; if (S.tab === 'tRegler' || !$('blatt').classList.contains('hidden')) aktualisiereReglerLive(); }
    if (sim.fertig && !S.ende) beende();
  }
  function stoppe() { if (rafId) cancelAnimationFrame(rafId); rafId = null; }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.sim && S.tempo > 0 && !S.ende) { S.tempo = 0; markiereTempo(); } });

  function aktualisiere() {
    const sim = S.sim, z = sim.zustand();
    const t = sim.t, tag = Math.floor(t / 86400) + 1;
    $('kUhr').textContent = CM.trend.fmtZeit(t);
    $('kTag').textContent = `Tag ${tag} · ${Math.round((t - sim.tStart) / (sim.tEnde - sim.tStart) * 100)} %`;
    // Kennzahlen
    const st = sim.st, kosten = CM.bewertung.kosten(st);
    const alarme = Object.entries(st.alarme).filter(([k]) => !k.startsWith('strom')).reduce((s, [, n]) => s + n, 0);
    let wareStatus = 'st-ok', wareText = 'OK';
    for (const k of z.ks) {
      const kd = S.def.kuehlstellen.find(x => x.id === k.id);
      const tw = k.art === 'wasser' ? k.tVor : k.tWare;
      if (tw > kd.tWareMax) { wareStatus = 'st-crit'; wareText = '✖ kritisch'; break; }
      if (k.art !== 'wasser' && Math.abs(tw - kd.tSoll) > kd.tol) { wareStatus = 'st-warn'; wareText = '▲ Band'; }
    }
    const hk = S.def.typ === 'booster' ? ['HD', fmtP(z.hd.pHD).replace('bar', ' bar')] : ['t꜀', f1(z.hd.tc) + ' °C'];
    const k0 = z.kreise.find(k => k.regelung !== 'pmd');
    $('kpi').innerHTML = [
      ['Außen', f1(z.tA) + ' °C'], ['el. Leistung', f1(z.pel) + ' kW'], ['Kälte', f1(z.q0) + ' kW'], ['Ware', `<span class="${wareStatus}">${wareText}</span>`],
      ['Alarme', `<span class="${alarme ? 'st-crit' : 'st-ok'}">${alarme ? '⚠ ' + alarme : '✓ 0'}</span>`],
      ['COP', z.cop ? CM.zahl(z.cop, 2) : '–', 1], [k0.regelung === 'vorlauf' ? 'Vorlauf' : 't₀ ' + k0.id, k0.regelung === 'vorlauf' ? f1(z.ks[0].tVor) + ' °C' : f1(k0.t0) + ' °C', 1], [hk[0], hk[1], 1],
      ['Energie', f0(CM.bewertung.energieKWh(st)) + ' kWh', 1], ['Kosten', CM.zahl(kosten, 2) + ' €', 1]
    ].map(([l, v, q]) => `<div${q ? ' class="q"' : ''}><small>${l}</small><b>${v}</b></div>`).join('');
    // Ereignisse
    const sz = S.level.szenario, h = t / 3600;
    let banner = null;
    for (const e of sz.ereignisse || []) {
      const E = CM.szenarien.EREIGNISSE[e.typ], start = e.startH, ende = e.startH + (e.dauerH || 0);
      if (h >= start && h < ende) { banner = { jetzt: true, text: `${E.icon} Jetzt: ${E.name} – ${E.text(e)} (bis ${fmtH(ende)})` }; break; }
      if (start > h && start - h < 2 && !banner) {
        const min = Math.ceil((start - h) * 60);   // erst auf ganze Minuten runden, dann teilen (nie „0:60“)
        banner = { jetzt: false, text: `${E.icon} In ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h: ${E.name}` };
      }
    }
    if (!banner && S.tempo === 0 && !S.ende) {
      banner = { jetzt: false, text: t <= sim.tStart + 1 ? '⏸ Anlage in Werkseinstellung, Simulation pausiert – Regler prüfen, dann oben ein Tempo wählen.' : '⏸ Simulation pausiert – oben ein Tempo wählen.' };
    }
    const eb = $('ereignis');
    if (banner) { eb.textContent = banner.text; eb.className = 'ereignis' + (banner.jetzt ? ' jetzt' : ''); } else eb.className = 'ereignis hidden';
    // Anlage
    if (S.tab === 'tAnlage') fliess.aktualisiere(z);
    // Meldungen
    const m = sim.meldungen, neu = m.length - S.meldGesehen;
    const zahl = $('meldZahl');
    if (S.tab === 'tMeldungen') { if (neu > 0) { S.meldGesehen = m.length; zeichneMeldungen(); } zahl.classList.add('hidden'); }
    else { const a = m.slice(S.meldGesehen).filter(x => x.art === 'alarm' || x.art === 'warn').length; zahl.textContent = a; zahl.classList.toggle('hidden', !a); }
    if (m.length > S.letzteAlarme) {
      const neueAlarme = m.slice(S.letzteAlarme).filter(x => x.art === 'alarm');
      if (neueAlarme.length) toast('⚠ ' + de(neueAlarme[neueAlarme.length - 1].text), 'alarm');
      S.letzteAlarme = m.length;
    }
  }

  // ---------- Menü während des Spiels ----------
  function spielMenu() {
    oeffneBlatt(`<h3>Inbetriebnahme</h3>
      <button class="btn primary" data-m="ende">⏭ Zum Ende vorspulen und abnehmen</button>
      <button class="btn" data-m="briefing">📋 Briefing ansehen</button>
      <button class="btn" data-m="neu">↺ Einsatz neu starten</button>
      <button class="btn" data-m="druck">Druckanzeige: ${profil.druck === 'ue' ? 'bar(ü) → auf absolut umstellen' : 'absolut → auf bar(ü) umstellen'}</button>
      <button class="btn" data-m="abbruch">✖ Einsatz abbrechen</button>
      <button class="btn" data-m="zu">Weiter</button>`, el => el.addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const m = b.dataset.m; schliesseBlatt();
      if (m === 'ende') vorspulen();
      if (m === 'briefing') zeigeBriefingBlatt();
      if (m === 'neu') starte();
      if (m === 'druck') { profil.druck = profil.druck === 'ue' ? 'abs' : 'ue'; speichere(); aufbauSpiel(); }
      if (m === 'abbruch') { S.sim = null; S.ref = null; zeige('start'); S.verlauf = []; }
    }));
  }
  $('btnSpielMenu').addEventListener('click', spielMenu);
  function zeigeBriefingBlatt() {
    const l = S.level;
    oeffneBlatt(`<h3>${esc(l.titel)}</h3><p>${esc(l.briefing)}</p><ul class="ziele">${l.ziele.map(z => `<li>${esc(z)}</li>`).join('')}</ul><button class="btn" data-zu>Schließen</button>`, el => el.querySelector('[data-zu]').addEventListener('click', schliesseBlatt));
  }
  function vorspulen() {
    S.tempo = 0; markiereTempo();
    const sim = S.sim;
    oeffneBlatt('<h3>Vorspulen …</h3><p id="spulInfo" class="info">Simulation läuft bis zum Ende des Betriebstags.</p>');
    (function stueck() {
      if (S.sim !== sim) return;
      sim.lauf(Math.min(sim.tEnde, sim.t + 1800));
      const el = $('spulInfo'); if (el) el.textContent = `Simulation ${CM.trend.fmtZeit(sim.t)} Uhr · ${Math.round((sim.t - sim.tStart) / (sim.tEnde - sim.tStart) * 100)} %`;
      if (!sim.fertig) setTimeout(stueck, 0); else { schliesseBlatt(); beende(); }
    })();
  }

  // ---------- Abnahme ----------
  function beende() {
    if (S.ende) return;
    S.ende = true; S.tempo = 0; markiereTempo();
    aktualisiere(); trend.zeichne();
    oeffneBlatt('<h3>Abnahme</h3><p id="abnInfo" class="info">Das Planungsbüro rechnet den Referenzlauf …</p>');
    if (!S.ref) { try { S.ref = CM.bewertung.referenzSim(S.level); } catch (e) { console.warn(e); } }
    const ref = S.ref;
    (function stueck() {
      if (ref && !ref.fertig) { ref.lauf(Math.min(ref.tEnde, ref.t + 3600)); const el = $('abnInfo'); if (el) el.textContent = `Referenzlauf ${Math.round((ref.t - ref.tStart) / (ref.tEnde - ref.tStart) * 100)} %`; setTimeout(stueck, 0); return; }
      schliesseBlatt();
      S.ergebnis = CM.bewertung.bewerte(S.sim, ref);
      const L = S.level;
      if (L.id !== 'FREI') {
        const alt = profil.level[L.id];
        if (!alt || S.ergebnis.punkte > alt.punkte) profil.level[L.id] = { punkte: S.ergebnis.punkte, sterne: S.ergebnis.sterne, bestanden: S.ergebnis.bestanden || (alt && alt.bestanden) };
        else if (S.ergebnis.bestanden) alt.bestanden = true;
        speichere();
      }
      zeichneErgebnis();
      zeige('ergebnis');
    })();
  }

  function aenderungen() {
    const liste = [];
    for (const g of gruppen()) for (const f of g.felder) {
      if (f.typ === 'info') continue;
      const v = lies(S.sim.P, f.key), w = lies(S.werkP, f.key);
      const r = S.ref ? lies(S.ref.P, f.key) : undefined;
      if (JSON.stringify(v) !== JSON.stringify(w) || (r !== undefined && JSON.stringify(r) !== JSON.stringify(w))) liste.push({ g: g.kurz || g.titel, f, v, w, r });
    }
    return liste;
  }
  const zeigeWert = v => typeof v === 'number' ? de(+v.toFixed(2)) : v === true ? 'ein' : v === false ? 'aus' : esc(v);

  function zeichneErgebnis() {
    const e = S.ergebnis, k = e.kennzahlen, r = e.referenz, L = S.level;
    const teile = e.teile.map(t => `<div class="balken"><div class="kopf"><span>${t.titel}</span><b>${(t.anteil * t.max).toFixed(0)} / ${t.max}</b></div><div class="spur"><i style="width:${(t.anteil * 100).toFixed(0)}%"></i></div></div>`).join('');
    const zeile = (l, a, b) => `<tr><td>${l}</td><td class="r">${a}</td><td class="r">${b ?? ''}</td></tr>`;
    const tab = `<table class="tabelle"><tr><th>Kennzahl</th><th class="r">Du</th><th class="r">Planungsbüro</th></tr>
      ${zeile('Strom gesamt', f1(k.energie) + ' kWh', r && f1(r.energie) + ' kWh')}
      ${zeile('davon Verdichter', f1(k.eVerdichter) + ' kWh', r && f1(r.eVerdichter) + ' kWh')}
      ${zeile('davon Lüfter', f1(k.eLuefter) + ' kWh', r && f1(r.eLuefter) + ' kWh')}
      ${zeile('davon Abtauung', f1(k.eAbtau) + ' kWh', r && f1(r.eAbtau) + ' kWh')}
      ${k.gas > 0 || (r && r.gas > 0) ? zeile('Gaskessel', f0(k.gas) + ' kWh', r && f0(r.gas) + ' kWh') : ''}
      ${k.waerme > 0 || (r && r.waerme > 0) ? zeile('Wärme aus WRG', f0(k.waerme) + ' kWh', r && f0(r.waerme) + ' kWh') : ''}
      ${zeile('Kälte', f0(k.q0) + ' kWh', r && f0(r.q0) + ' kWh')}
      ${zeile('Ø COP', k.cop ? CM.zahl(k.cop, 2) : '–', r && r.cop ? CM.zahl(r.cop, 2) : '–')}
      ${zeile('Betriebskosten', CM.zahl(k.kosten, 2) + ' €', r && CM.zahl(r.kosten, 2) + ' €')}
      ${zeile('Lastspitze (15 min)', f1(k.pelSpitze) + ' kW', r && f1(r.pelSpitze) + ' kW')}
      ${k.hdGuete != null ? zeile('Hochdruck-Güte (COP/COP opt.)', CM.zahl(k.hdGuete * 100, 1) + ' %', r && r.hdGuete != null ? CM.zahl(r.hdGuete * 100, 1) + ' %' : '') : ''}
      ${k.kreise.map((kr, i) => zeile(`Starts ${kr.id}`, kr.starts, r && r.kreise[i] ? r.kreise[i].starts : '')).join('')}
      ${k.ks.map((s, i) => zeile(`${s.id} ${esc(s.name)} ${s.art === 'wasser' ? 'Vorlauf' : 'Ware'}`, `${f1(s.tMin)} … ${f1(s.tMax)} °C`, r && r.ks[i] ? `${f1(r.ks[i].tMin)} … ${f1(r.ks[i].tMax)} °C` : '')).join('')}
      ${k.ks.map((s, i) => zeile(`${s.id} Überhitzung Ø`, s.shMittel != null ? `${f1(s.shMittel)} ± ${f1(s.shStreu)} K` : '–', r && r.ks[i] && r.ks[i].shMittel != null ? `${f1(r.ks[i].shMittel)} ± ${f1(r.ks[i].shStreu)} K` : '')).join('')}
    </table>`;
    const alarme = Object.entries(k.alarme).filter(([, n]) => n > 0);
    const aend = aenderungen();
    const aendTab = aend.length ? `<table class="tabelle"><tr><th>Parameter</th><th class="r">Werk</th><th class="r">Du</th><th class="r">Planer</th></tr>${aend.map(a => `<tr><td>${esc(a.g)}: ${esc(a.f.label)}</td><td class="r">${zeigeWert(a.w)}</td><td class="r">${zeigeWert(a.v)}</td><td class="r">${a.r !== undefined ? zeigeWert(a.r) : ''}</td></tr>`).join('')}</table>` : '<p class="info">Keine Parameter geändert.</p>';
    const komp = Object.keys(S.wahl).length ? `<h3>Gewählte Komponenten</h3><p>${Object.entries(S.wahl).map(([key, v]) => `${esc(CM.anlagen.auswahlOptionen(L.anlage, key).titel)}: <b>${esc(String(v))}</b>${L.referenzWahl && L.referenzWahl[key] != null && L.referenzWahl[key] !== v ? ` <span class="info">(Planer: ${esc(String(L.referenzWahl[key]))})</span>` : ''}`).join('<br>')}</p>` : '';
    $('ergebnisInhalt').innerHTML = `
      <p class="info">${esc(L.titel)} · ${esc(S.def.name)} · ${S.def.medium}</p>
      <div class="punkte"><div class="sterne">${sterneText(e.sterne)}</div><div class="zahl">${e.punkte}</div><div class="status" style="color:${e.bestanden ? 'var(--good)' : 'var(--crit)'}">${e.bestanden ? '✓ Abnahme bestanden' : '✖ Abnahme nicht bestanden'}</div></div>
      ${teile}
      ${e.lob.map(t => `<div class="hinweis lob">✓ ${esc(t)}</div>`).join('')}
      ${e.hinweise.map(t => `<div class="hinweis">▲ ${esc(t)}</div>`).join('')}
      <h3>Messwerte</h3>${tab}
      <h3>Störmeldungen</h3>${alarme.length ? `<p>${alarme.map(([c, n]) => `${esc(c)} × ${n}`).join(' · ')}</p>` : '<p class="info">Keine.</p>'}
      ${komp}
      <h3>Einstellungen im Vergleich</h3>${aendTab}`;
    const naechster = L.id !== 'FREI' ? CM.szenarien.LEVEL[CM.szenarien.LEVEL.findIndex(x => x.id === L.id) + 1] : null;
    $('ergebnisAktion').innerHTML = `<button class="btn" id="eNochmal">↺ Nochmal</button><button class="btn" id="eProtokoll">⧉ Protokoll</button>` +
      (naechster && e.bestanden ? `<button class="btn primary" id="eWeiter">Weiter ›</button>` : `<button class="btn primary" id="eUebersicht">Übersicht</button>`);
  }
  $('ergebnisAktion').addEventListener('click', e => {
    const id = e.target.id;
    if (id === 'eNochmal') { oeffneBriefing(S.level); }
    if (id === 'eWeiter') { const i = CM.szenarien.LEVEL.findIndex(x => x.id === S.level.id); oeffneBriefing(CM.szenarien.LEVEL[i + 1]); }
    if (id === 'eUebersicht') zurUebersicht();
    if (id === 'eProtokoll') kopiereProtokoll();
  });
  function zurUebersicht() { S.verlauf = ['start']; zeige(S.level && S.level.id === 'FREI' ? 'frei' : 'kampagne', false); }
  $('btnErgZurueck').addEventListener('click', zurUebersicht);
  function kopiereProtokoll() {
    const e = S.ergebnis, k = e.kennzahlen;
    const text = [`Coolermaster – Abnahmeprotokoll`, `${S.level.titel} (${S.def.name}, ${S.def.medium})`, `Punkte: ${e.punkte} ${sterneText(e.sterne)} – ${e.bestanden ? 'bestanden' : 'nicht bestanden'}`,
      ...e.teile.map(t => `${t.titel}: ${(t.anteil * t.max).toFixed(0)}/${t.max}`),
      `Strom ${k.energie.toFixed(1)} kWh, Kosten ${k.kosten.toFixed(2)} €, COP ${k.cop ? k.cop.toFixed(2) : '–'}`,
      ...k.ks.map(s => `${s.id} ${s.name}: ${s.tMin.toFixed(1)} … ${s.tMax.toFixed(1)} °C, Überhitzung Ø ${s.shMittel != null ? s.shMittel.toFixed(1) : '–'} K`),
      'Einstellungen:', ...aenderungen().filter(a => JSON.stringify(a.v) !== JSON.stringify(a.w)).map(a => `  ${a.g} ${a.f.label}: ${zeigeWert(a.w)} → ${zeigeWert(a.v)}`),
      ...e.hinweise.map(h => '▲ ' + h)].map(de).join('\n');
    if (window.CMNative && window.CMNative.share) { window.CMNative.share(text); return; }
    const ok = () => toast('Protokoll in die Zwischenablage kopiert');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => oeffneBlatt(`<h3>Protokoll</h3><pre style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`));
    else oeffneBlatt(`<h3>Protokoll</h3><pre style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`);
  }

  // ---------- Wissen, Einstellungen ----------
  function zeichneWissen() {
    $('wissenInhalt').innerHTML = Object.values(CM.WISSEN).map(w => `<details class="wissen"><summary>${esc(w.titel)}</summary><p>${esc(w.text)}</p></details>`).join('') +
      `<h3>Annahmen der Simulation</h3><p class="info">Stoffwerte aus CoolProp-Tabellen (R513A, R448A, R290, R744). Konzentrierte Modelle für Verdampfer (Füllgrad, Totzeit), Saugseite (Massenbilanz), Verdichter (Liefergrad, isentroper Gütegrad), Verflüssiger/Gaskühler (Energiebilanz), Sammler (Mitteldruck-Massenbilanz). Kosten: Strom ${CM.zahl(CM.bewertung.KOSTEN.strom, 2)} €/kWh, Gas ${CM.zahl(CM.bewertung.KOSTEN.gas, 2)} €/kWh. Komponenten sind fiktiv, Kennwerte plausibel.</p>`;
  }
  function zeichneEinstellungen() {
    $('einstInhalt').innerHTML = `
      <div class="formzeile"><label>Druckanzeige</label>${chipReihe('druck', [['ue', 'Überdruck bar(ü)'], ['abs', 'absolut bar(a)']], profil.druck)}<p class="info">Reglerparameter für Hoch- und Mitteldruck sind immer absolut angegeben.</p></div>
      <div class="formzeile"><label>Kampagne</label>${chipReihe('alleFrei', [['false', 'Einsätze nacheinander freischalten'], ['true', 'alle Einsätze frei']], String(profil.alleFrei))}</div>
      <div class="formzeile"><button class="btn" id="resetProfil">Fortschritt zurücksetzen</button></div>
      ${/^https?:/.test(location.protocol) && !window.CMNative ? '<div class="formzeile"><label>Android-App</label><a class="btn" href="Coolermaster.apk" download>APK herunterladen</a><p class="info">Alternativ im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen (PWA, läuft offline).</p></div>' : ''}
      <p class="info">Coolermaster ${esc(CM.VERSION || '')} · läuft offline als PWA bzw. Android-App.</p>`;
  }
  $('einstInhalt').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) { const f = c.parentElement.dataset.feld; profil[f] = f === 'alleFrei' ? c.dataset.wert === 'true' : c.dataset.wert; speichere(); zeichneEinstellungen(); }
    if (e.target.id === 'resetProfil') {
      oeffneBlatt(`<h3>Fortschritt zurücksetzen?</h3><p>Alle Punkte, Sterne und freigeschalteten Einsätze werden gelöscht. Das lässt sich nicht rückgängig machen.</p>
        <button class="btn primary" data-ja style="border-color:var(--crit);background:#5a1d1d">Fortschritt löschen</button><button class="btn" data-nein>Abbrechen</button>`, el => {
        el.querySelector('[data-ja]').addEventListener('click', () => { profil.level = {}; speichere(); schliesseBlatt(); toast('Fortschritt gelöscht'); });
        el.querySelector('[data-nein]').addEventListener('click', schliesseBlatt);
      });
    }
  });

  // Service Worker (nur über http/https, nicht in der Android-Hülle)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  // Testzugang für automatisierte Prüfungen
  // Android-Hülle: Zurück-Taste und Pausieren beim Verlassen der App
  window.CMBack = () => { if (aktuell === 'start' && $('blatt').classList.contains('hidden')) return false; zurueck(); return true; };
  window.CMPause = () => { if (S.sim && S.tempo > 0 && !S.ende) { S.tempo = 0; markiereTempo(); } };
  window.CMApp = { S, starte, oeffneBriefing, setzeTab, vorspulen, zeige };
})();
