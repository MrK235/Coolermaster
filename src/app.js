// Coolermaster – Oberfläche: Kampagne, Briefing, Komponentenwahl, Inbetriebnahme (Trends, Fließbild, log p,h, Regler), Abnahme.
(function () {
  'use strict';
  const CM = window.CM;
  const $ = id => document.getElementById(id);
  const esc = CM.esc;
  const f1 = v => CM.zahl(v, 1);
  const f0 = v => CM.zahl(v, 0);
  const de = CM.de;
  const fmtH = CM.szenarien.fmtH;
  const P_ATM = 1.013;
  const SPEICHER = 'coolermaster.v1';
  const TEMPI = [0, 1, 10, 60, 300, 1200];
  const UK = CM.uiKarten, ST = CM.stoerungen, TYPNAME = UK.TYPNAME;

  // ---------- Profil ----------
  const LEER = { level: {}, faelle: {}, gesehen: {}, serie: 0, serieRekord: 0, tage: {}, geschichte: true, druck: 'ue', alleFrei: false };
  const profil = (() => { const leer = JSON.parse(JSON.stringify(LEER)); try { return { ...leer, ...JSON.parse(localStorage.getItem(SPEICHER) || '{}') }; } catch { return leer; } })();
  const speichere = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(profil)); } catch { /* privat */ } };

  // Druckanzeige: Simulation rechnet absolut, angezeigt wird standardmäßig Überdruck
  const pAnz = p => profil.druck === 'ue' ? p - P_ATM : p;
  const fmtP = p => Number.isFinite(p) ? `${CM.zahl(pAnz(p), 1)} bar${profil.druck === 'ue' ? '(ü)' : '(a)'}` : '–';

  // ---------- Zustand ----------
  const S = { level: null, wahl: {}, def: null, sim: null, ref: null, werkP: null, tempo: 60, tab: 'tTrends', ksWahl: null, verlauf: [], meldGesehen: 0, letzteAlarme: 0, ergebnis: null, ende: false, fall: null, paramStand: 0 };
  let trend = null, fliess = null, ph = null, rafId = null;

  // ---------- Navigation ----------
  const SCREENS = { start: 'sStart', kampagne: 'sKampagne', frei: 'sFrei', briefing: 'sBriefing', auswahl: 'sAuswahl', spiel: 'sSpiel', ergebnis: 'sErgebnis', stoerung: 'sStoerung', logbuch: 'sLogbuch', wissen: 'sWissen', einstellungen: 'sEinstellungen' };
  let aktuell = 'start';
  function zeige(name, merken = true) {
    if (merken && name !== aktuell) { S.verlauf.push(aktuell); history.pushState({ s: name }, ''); }
    for (const [k, id] of Object.entries(SCREENS)) $(id).classList.toggle('hidden', k !== name);
    aktuell = name;
    if (name === 'start') zeichneStart();
    if (name === 'kampagne') { zeichneKampagne(); szene('prolog'); }
    if (name === 'stoerung') { zeichneStoerung(); szene('stoerung'); }
    if (name === 'logbuch') zeichneLogbuch();
    if (name === 'frei') zeichneFrei();
    if (name === 'wissen') zeichneWissen();
    if (name === 'einstellungen') zeichneEinstellungen();
  }
  function zurueck() {
    if (!$('szene').classList.contains('hidden')) { szeneEnde(); return; }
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
  // Inhalt in einem eigenen Element je Aufruf: So verschwinden die Ereignisse des alten Blatts mit seinem Inhalt
  function oeffneBlatt(html, nachher) { const el = document.createElement('div'); el.innerHTML = html; $('blattInhalt').replaceChildren(el); $('blattInhalt').scrollTop = 0; $('blatt').classList.remove('hidden'); if (nachher) nachher(el); }
  function schliesseBlatt() { $('blatt').classList.add('hidden'); $('blattInhalt').innerHTML = ''; }
  $('blatt').addEventListener('click', e => { if (e.target === $('blatt')) schliesseBlatt(); });

  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = CM.icon(el.dataset.icon);

  // ---------- Szenen (Storyline) ----------
  const sz = { zeilen: [], i: 0, nachher: null, timer: null };
  const geschichte = id => id && CM.story.SZENEN[id];
  /** Szene zeigen, wenn sie noch nicht gesehen wurde; danach geht es mit nachher() weiter */
  function szene(id, nachher, nochmal = false) {
    const s = geschichte(id);
    if (!s || (!nochmal && (!profil.geschichte || profil.gesehen[id]))) { if (nachher) nachher(); return; }
    profil.gesehen[id] = true; speichere();
    sz.zeilen = s.zeilen; sz.i = 0; sz.nachher = nachher || null; sz.titel = s.titel;
    // Hintergrund einmal je Szene aufbauen, danach wechselt nur die Sprechbox
    $('szene').innerHTML = `<div class="sz-bild">${CM.bilder.start()}</div><button class="sz-weg" data-szene="ende">Überspringen</button><div class="sz-box" data-szene="weiter"></div>`;
    $('szene').classList.remove('hidden');
    zeichneSzene();
  }
  function zeichneSzene() {
    const [wer, text] = sz.zeilen[sz.i], f = CM.story.FIGUREN[wer];
    $('szene').querySelector('.sz-box').innerHTML = `<div class="sz-figur" style="--fig:${f.farbe}">${CM.story.portrait(wer)}<div><small class="sz-ort">${esc(sz.titel)}</small><b>${esc(f.name)}</b><small>${esc(f.rolle)}</small></div></div>
      <p class="sz-text" aria-live="polite"></p><div class="sz-fuss"><span>${sz.zeilen.map((_, k) => `<i class="${k <= sz.i ? 'an' : ''}"></i>`).join('')}</span><button class="btn klein" data-szene="weiter">${sz.i + 1 < sz.zeilen.length ? 'Weiter ›' : 'Los geht’s'}</button></div>`;
    const el = $('szene').querySelector('.sz-text'), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearInterval(sz.timer); let n = 0; sz.fertig = ruhig;
    if (ruhig) { el.textContent = text; return; }
    // Platz für den ganzen Text sofort freihalten, damit die Box beim Tippen nicht wächst
    el.innerHTML = `<span></span><span class="unsichtbar">${esc(text)}</span>`;
    sz.timer = setInterval(() => { n += 2; el.firstChild.textContent = text.slice(0, n); el.lastChild.textContent = text.slice(n); if (n >= text.length) { clearInterval(sz.timer); sz.fertig = true; } }, 22);
    sz.ganz = () => { clearInterval(sz.timer); el.textContent = text; sz.fertig = true; };
  }
  function szeneEnde() { clearInterval(sz.timer); $('szene').classList.add('hidden'); $('szene').innerHTML = ''; const n = sz.nachher; sz.nachher = null; if (n) n(); }
  $('szene').addEventListener('click', e => {
    const b = e.target.closest('[data-szene]'); if (!b) return;
    if (b.dataset.szene === 'ende') { szeneEnde(); return; }
    if (!sz.fertig) { sz.ganz(); return; }
    if (++sz.i < sz.zeilen.length) zeichneSzene(); else szeneEnde();
  });
  function zeichneLogbuch() {
    const S0 = CM.story.SZENEN, da = Object.keys(S0).filter(id => profil.gesehen[id]);
    const zeile = id => `<button class="logzeile" data-log="${id}">${CM.story.portrait(S0[id].zeilen[0][0])}<span><b>${esc(S0[id].titel)}</b><small>${esc(S0[id].zeilen[0][1].slice(0, 74))} …</small></span></button>`;
    const akte = CM.story.AKTE.map(a => { const l = da.filter(id => a.level.includes(id.split('.')[0]) || (a.nr === 1 && id === 'prolog')); return l.length ? `<h3>Akt ${a.nr}: ${esc(a.titel)}</h3>${l.map(zeile).join('')}` : ''; }).join('');
    $('logbuchInhalt').innerHTML = `<div class="figuren">${Object.keys(CM.story.FIGUREN).filter(f => da.some(id => S0[id].zeilen.some(z => z[0] === f))).map(f => `<div>${CM.story.portrait(f)}<b>${esc(CM.story.FIGUREN[f].name)}</b><small>${esc(CM.story.FIGUREN[f].rolle)}</small></div>`).join('')}</div>${akte}${da.includes('stoerung') ? '<h3>Störungsdienst</h3>' + zeile('stoerung') : ''}` || '';
    if (!da.length) $('logbuchInhalt').innerHTML = '<div class="leer">Noch leer. Die Geschichte beginnt mit dem ersten Einsatz der Kampagne.</div>';
  }
  $('logbuchInhalt').addEventListener('click', e => { const b = e.target.closest('[data-log]'); if (b) szene(b.dataset.log, null, true); });

  // ---------- Start ----------
  function naechsterEinsatz() { const L = CM.szenarien.LEVEL; return L.findIndex((l, i) => freigeschaltet(i) && !(profil.level[l.id] && profil.level[l.id].bestanden)); }
  function zeichneStart() {
    const L = CM.szenarien.LEVEL, i = naechsterEinsatz(), best = L.filter(l => (profil.level[l.id] || {}).bestanden).length, gel = ST.FAELLE.filter(f => (profil.faelle[f.id] || {}).geloest).length;
    if (!$('startBild').firstChild) $('startBild').innerHTML = CM.bilder.start();
    $('startLaufbahn').innerHTML = UK.laufbahnHtml(CM.story.laufbahn(profil));
    $('btnWeiter').innerHTML = i >= 0 ? `${CM.icon('play')}<span>${best ? 'Weiter' : 'Loslegen'}<small>Einsatz ${L[i].kapitel}: ${esc(L[i].titel)}</small></span>` : `${CM.icon('telefon')}<span>Ans Telefon gehen<small>Rufbereitschaft, Serie ${profil.serie}</small></span>`;
    $('kKampagne').textContent = `${best} von ${L.length} gelöst`;
    $('kStoerung').textContent = `${gel} von ${ST.FAELLE.length} gelöst`;
    $('kEinst').textContent = 'Version ' + CM.VERSION;
  }
  $('btnWeiter').addEventListener('click', () => { const i = naechsterEinsatz(); if (i >= 0) { szene('prolog', () => oeffneBriefing(CM.szenarien.LEVEL[i])); } else starteRuf(); });

  // ---------- Störungsdienst ----------
  const fallFrei = i => profil.alleFrei || i < 3 || ST.FAELLE.filter(f => (profil.faelle[f.id] || {}).geloest).length >= i - 2;
  function zeichneStoerung() {
    $('fallListe').innerHTML = UK.notrufeHtml(profil, fallFrei);
    $('fallSumme').textContent = `★ ${ST.FAELLE.reduce((s, f) => s + ((profil.faelle[f.id] || {}).sterne || 0), 0)}/${ST.FAELLE.length * 3}`;
  }
  $('fallListe').addEventListener('click', e => {
    if (e.target.closest('[data-ruf]')) { starteRuf(); return; }
    const b = e.target.closest('[data-fall]'); if (b && !b.disabled) oeffneNotruf(ST.FAELLE[+b.dataset.fall]);
  });
  const starteRuf = () => oeffneNotruf(ST.zufallsFall(Math.floor(Math.random() * 1e6) + 1, profil.serie || 0));
  function oeffneNotruf(fall) {
    const L = ST.einsatz(fall), a = L.anlage;
    oeffneBlatt(`<div class="anruf gross">${CM.story.portrait('wanda')}<div><small>${esc(fall.wer)}</small><p>${esc(fall.anruf)}</p></div></div>
      <h3>${TYPNAME[a.typ]} · ${a.medium}</h3><p class="info">${a.kuehlstellen.length === 1 ? `Eine Kühlstelle: ${esc(a.kuehlstellen[0].name)}, Soll ${a.kuehlstellen[0].tSoll} °C.` : `${a.kuehlstellen.length} Kühlstellen: ${a.kuehlstellen.map(k => esc(k.name)).join(', ')}.`} Die Regler waren gut eingestellt. Wenn du ankommst, läuft die Anlage noch. Messungen und Reparaturen kosten Anlagenzeit.</p>
      <button class="btn primary" data-los>Hinfahren</button><button class="btn" data-zu>Zurück</button>`, el => {
      el.querySelector('[data-los]').addEventListener('click', () => { schliesseBlatt(); starteStoerung(L); });
      el.querySelector('[data-zu]').addEventListener('click', schliesseBlatt);
    });
  }
  function starteStoerung(L) {
    stoppe(); S.level = L; S.wahl = {};
    oeffneBlatt('<h3>Unterwegs …</h3><p class="info">Die Anlage läuft weiter, während du fährst.</p>');
    setTimeout(() => {
      const f = ST.starte(L); schliesseBlatt();
      Object.assign(S, { def: f.def, sim: f.sim, fall: f, werkP: JSON.parse(JSON.stringify(f.P)), ref: null, ergebnis: null, ende: false, meldGesehen: 0, letzteAlarme: f.sim.meldungen.length, ksWahl: f.ks, tempo: 0, paramStand: 0 });
      if (f.def.kuehlstellen.length > 1) S.ksWahl = f.def.kuehlstellen[0].id;
      aufbauSpiel(); zeige('spiel'); setzeTab('tDiagnose'); schleife();
    }, 60);
  }
  function zeichneDiagnose() { if (S.fall) $('diagnoseFlaeche').innerHTML = UK.diagnoseHtml(S.fall, S.ksWahl); }
  $('diagnoseFlaeche').addEventListener('click', e => {
    const f = S.fall; if (!f || S.ende) return;
    const k = e.target.closest('[data-diagks]'); if (k) { S.ksWahl = k.dataset.diagks; zeichneDiagnose(); setzeTrendPanels(); zeichneTrendKopf(); return; }
    const w = e.target.closest('[data-werkzeug]');
    if (w) { S.tempo = 0; markiereTempo(); const r = ST.messe(f, w.dataset.werkzeug, S.ksWahl); zeichneDiagnose(); aktualisiere(); toast(r.text, r.auff ? 'alarm' : ''); pruefeFrist(); return; }
    if (e.target.closest('[data-ilse]') && !f.hinweis) {
      const t = ST.hinweis(f); zeichneDiagnose();
      oeffneBlatt(`${UK.sprechblase(['ilse', t])}<button class="btn" data-zu>Danke</button>`, el => el.querySelector('[data-zu]').addEventListener('click', schliesseBlatt)); return;
    }
    if (e.target.closest('[data-diagnose]')) {
      S.tempo = 0; markiereTempo();
      oeffneBlatt(UK.diagnoseWahlHtml(f), el => el.addEventListener('click', ev => {
        if (ev.target.closest('[data-zu]')) { schliesseBlatt(); return; }
        const b = ev.target.closest('[data-kandidat]'); if (!b || b.disabled) return;
        oeffneBlatt(`<h3>Reparatur läuft …</h3><p class="info">${esc(ST.fehlerName(b.dataset.kandidat, f.def))}</p>`);
        setTimeout(() => {
          const r = ST.diagnose(f, b.dataset.kandidat); schliesseBlatt(); if (!r) return;
          zeichneDiagnose(); aktualisiere(); trend.zeichne();
          if (f.geloest) { toast('✓ ' + r.text); setTimeout(beendeStoerung, 500); } else { toast('✖ ' + r.text, 'alarm'); pruefeFrist(); }
        }, 60);
      }, { once: false }));
    }
  });
  function pruefeFrist() { if (S.fall && !S.ende && (S.sim.fertig || S.sim.t >= S.fall.fristEnde)) beendeStoerung(); }
  function beendeStoerung() {
    if (S.ende || !S.fall) return;
    S.ende = true; S.tempo = 0; markiereTempo();
    const f = S.fall, e = ST.bewerte(f), id = f.level.id; S.ergebnis = e;
    if (id === 'RB') { profil.serie = e.bestanden ? (profil.serie || 0) + 1 : 0; profil.serieRekord = Math.max(profil.serieRekord || 0, profil.serie); }
    else { const alt = profil.faelle[id]; if (!alt || e.punkte > alt.punkte) profil.faelle[id] = { punkte: e.punkte, sterne: e.sterne, geloest: e.bestanden || !!(alt && alt.geloest) }; }
    speichere();
    $('ergTitel').textContent = 'Einsatzbericht';
    $('ergebnisInhalt').innerHTML = UK.stoerungErgebnisHtml(f, e) + (id === 'RB' ? `<p class="info">Serie ${profil.serie}, Rekord ${profil.serieRekord}.</p>` : '');
    const i = ST.FAELLE.findIndex(x => x.id === id), n = id === 'RB' ? null : ST.FAELLE.findIndex((x, k) => k > i && fallFrei(k) && !(profil.faelle[x.id] || {}).geloest);
    $('ergebnisAktion').innerHTML = `<button class="btn" id="eUebersicht">Übersicht</button>` + (id !== 'RB' ? '<button class="btn" id="eNochmal">↺ Nochmal</button>' : '') +
      (id === 'RB' ? '<button class="btn primary" id="eRuf">Nächster Anruf ›</button>' : n >= 0 ? `<button class="btn primary" id="eFall" data-fall="${n}">Nächster Notruf ›</button>` : '');
    zeige('ergebnis'); feiere(e.bestanden);
  }

  /** Abnahme: Punkte hochzählen, bei Erfolg Schneeflocken */
  function feiere(ok) {
    $('ergebnisInhalt').scrollTop = 0;
    const z = $('ergebnisInhalt').querySelector('[data-zahl]'); if (!z || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ziel = +z.dataset.zahl, t0 = performance.now();
    (function tick(t) { const a = Math.min(1, (t - t0) / 900); z.textContent = Math.round(ziel * (1 - Math.pow(1 - a, 3))); if (a < 1 && z.isConnected) requestAnimationFrame(tick); })(t0);
    if (ok) $('ergebnisInhalt').querySelector('.punkte').insertAdjacentHTML('beforeend', `<div class="flocken" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 61.8) % 100}%;animation-delay:${0.35 + (i % 7) * 0.13}s;font-size:${11 + (i * 5) % 12}px">❄</i>`).join('')}</div>`);
  }

  // ---------- Kampagne ----------
  function freigeschaltet(i) {
    if (profil.alleFrei || i === 0) return true;
    const vor = CM.szenarien.LEVEL[i - 1];
    return !!(profil.level[vor.id] && profil.level[vor.id].bestanden);
  }
  const sterneText = CM.sterneText;
  function zeichneKampagne() {
    const L = CM.szenarien.LEVEL;
    $('levelListe').innerHTML = UK.kampagneHtml(L, profil, freigeschaltet);
    $('sterneSumme').textContent = `★ ${L.reduce((s, l) => s + ((profil.level[l.id] || {}).sterne || 0), 0)}/${L.length * 3}`;
    const n = $('levelListe').querySelector('.naechste'); if (n) requestAnimationFrame(() => n.scrollIntoView({ block: 'center' }));
  }
  $('levelListe').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b && !b.disabled) oeffneBriefing(CM.szenarien.LEVEL[+b.dataset.level]); });

  // ---------- Freies Szenario ----------
  const frei = { typ: 'verbund', jahreszeit: 'sommer', schwierig: 2, seed: Math.floor(Math.random() * 90000) + 1000 };
  function chipReihe(name, optionen, wert) {
    return `<div class="chips" data-feld="${name}">${optionen.map(([v, t]) => `<button class="chip${String(v) === String(wert) ? ' aktiv' : ''}" data-wert="${v}">${t}</button>`).join('')}</div>`;
  }
  // Tagesauftrag: aus dem Datum abgeleitet, für alle gleich
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function tagesauftrag() {
    const n = [...heute()].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 99991, 7), w = (l, k) => l[Math.floor(n / k) % l.length];
    const f = { typ: w(['verbund', 'booster', 'kws', 'nh3', 'tk', 'booster', 'einzel'], 1), jahreszeit: w(['winter', 'uebergang', 'sommer', 'hitze'], 7), schwierig: w([2, 3], 29), seed: n };
    const l = CM.szenarien.freiesSzenario(f);
    return { ...l, titel: 'Tagesauftrag: ' + l.anlage.name, tag: heute(), auswahl: [], referenzWahl: l.referenzWahl, vorgabeWahl: l.referenzWahl || {} };
  }
  function zeichneFrei() {
    const T = tagesauftrag(), best = profil.tage[T.tag];
    $('freiForm').innerHTML = `
      <button class="karte ruf tages" id="tagLos"><span class="nr">${CM.icon('kalender')}</span><span class="kt"><span class="typ">Heute für alle gleich · ${T.untertitel}</span><span class="t">Tagesauftrag</span><span class="u">${esc(T.anlage.name)}, Komponenten vom Planungsbüro</span></span><span class="st">${best ? `<b>${best} P</b><small>heute</small>` : ''}</span></button>
      <h3>Eigenes Szenario</h3>
      <p class="info">Ein zufälliger Betriebstag mit Ereignissen. Alle Komponenten sind frei wählbar – eine falsch ausgelegte Anlage lässt sich nicht sinnvoll einregeln.</p>
      <div class="formzeile"><label>Anlage</label>${chipReihe('typ', [['einzel', 'Kühlzelle R513A'], ['tk', 'TK-Zelle R448A'], ['verbund', 'Verbund R513A'], ['kws', 'Kaltwassersatz R290'], ['booster', 'CO₂-Booster'], ['nh3', 'NH₃-Anlage']], frei.typ)}</div>
      <div class="formzeile"><label>Jahreszeit</label>${chipReihe('jahreszeit', [['winter', 'Winter'], ['uebergang', 'Übergang'], ['sommer', 'Sommer'], ['hitze', 'Hitze']], frei.jahreszeit)}</div>
      <div class="formzeile"><label>Schwierigkeit (Anzahl und Art der Störungen)</label>${chipReihe('schwierig', [[1, 'leicht'], [2, 'mittel'], [3, 'schwer']], frei.schwierig)}</div>
      <div class="formzeile"><label>Szenario-Nummer</label><div class="stepper"><input id="freiSeed" type="number" inputmode="numeric" value="${frei.seed}"><button id="freiWuerfel" aria-label="Zufällig">🎲</button></div></div>
      <button class="btn primary big" id="freiLos">Weiter zum Briefing</button>`;
  }
  $('freiForm').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) { const f = c.parentElement.dataset.feld; frei[f] = f === 'schwierig' ? +c.dataset.wert : c.dataset.wert; zeichneFrei(); return; }
    if (e.target.id === 'freiWuerfel') { frei.seed = Math.floor(Math.random() * 90000) + 1000; zeichneFrei(); return; }
    if (e.target.closest('#tagLos')) { oeffneBriefing(tagesauftrag()); return; }
    if (e.target.closest('#freiLos')) {
      frei.seed = +$('freiSeed').value || 1;
      const l = CM.szenarien.freiesSzenario(frei);
      l.auswahl = CM.anlagen.auswahlFelder(l.anlage);
      oeffneBriefing(l);
    }
  });

  // ---------- Briefing ----------
  function oeffneBriefing(level) {
    S.level = level; S.wahl = { ...(level.vorgabeWahl || {}) }; S.fall = null;
    $('briefTitel').textContent = level.kapitel ? `${level.kapitel}. ${level.titel}` : level.titel;
    const a = level.anlage, sz = level.szenario;
    const ev = (sz.ereignisse || []).filter(e => !e.geheim).map(e => { const E = CM.szenarien.EREIGNISSE[e.typ]; return `<li>${E.icon} <b>${fmtH(e.startH)}</b> ${E.name}: ${esc(E.text(e))}</li>`; }).join('');
    const ks = a.kuehlstellen.map(k => `<tr><td>${k.id} ${esc(k.name)}</td><td class="r">${k.last} kW</td><td class="r">${k.tSoll} °C</td><td class="r">${k.ventil}</td></tr>`).join('');
    const kreise = a.kreise.map(k => `<li><b>${esc(k.name)}</b>: ${k.verdichter.map(v => CM.anlagen.KATALOG.verdichter[v.typ].name + (v.fu ? (a.typ === 'nh3' ? ' (führt)' : ' (FU)') : '')).join(' + ')}${k.t0Design != null ? ` · Auslegung t₀ ${k.t0Design} °C` : ''}</li>`).join('');
    const hd = a.typ === 'booster' ? `Gaskühler ${a.hd.gaskuehler}, HD-Ventil ${a.booster.hpv}, MD-Ventil ${a.booster.mdv}, ${CM.anlagen.KATALOG.sammler[a.booster.sammler].name}${a.booster.ejektor && a.booster.ejektor !== 'keiner' ? `, Ejektor ${a.booster.ejektor}` : ''}${a.booster.adiabatik === 'matten' ? ', Befeuchtungsmatten' : ''}`
      : a.typ === 'nh3' ? `Verdunstungsverflüssiger ${CM.anlagen.KATALOG.verdunster[a.hd.verdunster].name}, ${a.kreise.map(k => `${CM.anlagen.KATALOG.abscheider[k.abscheider].name} (${k.id})`).join(', ')}` : `Verflüssiger ${CM.anlagen.KATALOG.verfluessiger[a.hd.verfluessiger].name}`;
    const best = profil.level[level.id];
    const wissen = (level.wissen || []).map(w => CM.WISSEN[w]).filter(Boolean).map(w => `<details class="wissen"><summary>📘 ${esc(w.titel)}</summary><p>${esc(w.text)}</p></details>`).join('');
    const bonus = (level.bonus || []).map((b, i) => `<li class="${best && best.bonus && best.bonus[i] ? 'ok' : ''}">${CM.icon('kristall')}${esc(CM.bewertung.bonusText(b))}</li>`).join('');
    $('briefInhalt').innerHTML = `
      <div class="briefkopf">${CM.bilder.anlage(a, sz.klima)}<div><span class="typ">${TYPNAME[a.typ]} · ${a.medium}</span><b>${esc(level.untertitel)}</b>${best ? `<small>Bestleistung ${best.punkte} P ${sterneText(best.sterne)}</small>` : ''}</div></div>
      <p class="lead">${esc(level.briefing)}</p>
      <h3>Ziele</h3><ul class="ziele">${level.ziele.map(z => `<li>${esc(z)}</li>`).join('')}</ul>
      ${bonus ? `<h3>Bonusziele</h3><ul class="bonus">${bonus}</ul>` : ''}
      <h3>Betriebstag · ${fmtH(sz.startH)} Uhr, ${sz.dauerH} h</h3>${UK.wetterHtml(level)}
      ${ev ? `<ul class="ziele">${ev}</ul>` : '<p class="info">Keine besonderen Ereignisse angekündigt.</p>'}
      <h3>Anlage · ${TYPNAME[a.typ]} · ${a.medium}</h3>
      <ul class="ziele">${kreise}<li>${esc(hd)}</li></ul>
      <table class="tabelle" style="margin-top:8px"><tr><th>Kühlstelle</th><th class="r">Last</th><th class="r">Soll</th><th class="r">Ventil</th></tr>${ks}</table>
      ${wissen ? `<h3>Fachwissen</h3>${wissen}` : ''}
      <h3>Bewertung</h3><p class="info">Ware/Temperaturen 35 %, Energie gegen den Referenzlauf des Planungsbüros 30 %, Regelgüte 15 %, Sicherheit 20 %. ★ ab ${CM.bewertung.STERNE.join(' / ')} Punkten. Bonusziele zählen nur bei bestandener Abnahme. Warenverlust oder Sicherheitsventil beenden den Einsatz.</p>`;
    const hatAuswahl = level.auswahl && level.auswahl.length;
    $('briefAktion').innerHTML = hatAuswahl ? '<button class="btn primary" id="btnZurAuswahl">Komponenten prüfen</button>' : '<button class="btn primary" id="btnStart">Inbetriebnahme starten</button>';
    zeige('briefing');
    $('briefInhalt').scrollTop = 0;
    szene(level.id + '.vor');
  }
  $('briefInhalt').addEventListener('pointermove', wetterZeiger); $('briefInhalt').addEventListener('pointerdown', wetterZeiger);
  function wetterZeiger(e) {
    const w = e.target.closest('[data-wetter] svg'); if (!w) return;
    const r = w.getBoundingClientRect(), v = UK.wetterWert(S.level, (e.clientX - r.left) / r.width), c = w.querySelector('.w-cursor');
    c.setAttribute('transform', `translate(${v.px} 0)`); c.setAttribute('visibility', 'visible'); w.parentElement.querySelector('[data-wert]').textContent = v.text;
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
        `<button class="option${String(op.id) === String(akt) ? ' aktiv' : ''}" data-id="${op.id}">${esc(op.name)}<small>${esc(de(op.info))}</small>${String(op.id) === String(o.std) ? '<span class="vorschlag">Vorschlag</span>' : ''}</button>`).join('')}</div></div>`;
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
    S.ref = null; S.ergebnis = null; S.ende = false; S.meldGesehen = 0; S.letzteAlarme = 0; S.fall = null; S.paramStand = 0;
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
    $('tabs').querySelector('[data-tab=tDiagnose]').classList.toggle('hidden', !S.fall);
    $('tabs').classList.toggle('sechs', !!S.fall);
    if (S.fall) zeichneDiagnose();
    // Trends
    if (!trend) trend = CM.trend.erstelle($('trendCanvas'), $('trendFlaeche'), $('cursorInfo'));
    zeichneTrendKopf();
    setzeTrendPanels();
    // Fließbild
    fliess = CM.fliessbild.erstelle($('fliessFlaeche'), S.def, { fmtP, tippe: g => zeigeGruppeImBlatt(g), laeuft: () => S.tempo > 0 && !S.ende });
    // log p,h
    if (!ph) ph = CM.diagramm.erstelle($('phCanvas'), $('phInfo'), { fmtP, fmtPAchse: p => +pAnz(p).toFixed(1), druckEinheit: () => profil.druck === 'ue' ? 'p in bar(ü)' : 'p in bar (abs.)', hinweis: 'Punkt antippen für Zustandsgrößen.' });
    ph.setzeStoff(S.sim.S); ph.neu();
    $('phInfo').textContent = 'Punkt antippen für Zustandsgrößen.';
    // Regler, Meldungen
    zeichneRegler();
    zeichneMeldungen();
    aktualisiere();
  }

  function markiereTempo() {
    for (const b of $('tempo').children) b.classList.toggle('aktiv', +b.dataset.tempo === S.tempo);
    // Noch nie gestartet: Tempotasten pulsieren als Hinweis
    $('tempo').classList.toggle('pulsiert', !!S.sim && !S.fall && S.tempo === 0 && !S.ende && S.sim.t <= S.sim.tStart + 1);
  }
  $('tempo').addEventListener('click', e => { const b = e.target.closest('[data-tempo]'); if (!b || S.ende) return; S.tempo = +b.dataset.tempo; markiereTempo(); });

  // ---------- Tabs ----------
  function setzeTab(id) {
    S.tab = id;
    for (const b of $('tabs').children) b.classList.toggle('aktiv', b.dataset.tab === id);
    for (const t of ['tDiagnose', 'tTrends', 'tAnlage', 'tPh', 'tRegler', 'tMeldungen']) $(t).classList.toggle('hidden', t !== id);
    const breit = breitesQuerformat();
    document.querySelector('.spielflaeche').classList.toggle('zweiteilig', breit);
    document.querySelector('.spielflaeche').classList.toggle('nurTrends', breit && id === 'tTrends');
    if (breit && id !== 'tTrends') requestAnimationFrame(() => trend.zeichne());
    if (id === 'tAnlage' && S.sim) fliess.aktualisiere(S.sim.zustand());
    if (id === 'tTrends') trend.zeichne();
    if (id === 'tPh') zeichnePh();
    if (id === 'tMeldungen') { S.meldGesehen = S.sim.meldungen.length; zeichneMeldungen(); }
    if (id === 'tRegler') aktualisiereReglerLive();
    if (id === 'tDiagnose') zeichneDiagnose();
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
    const def = S.def, sim = S.sim, P = () => sim.P, co2 = def.typ === 'booster', nh3 = def.typ === 'nh3';
    const panels = [];
    const reihe = (kanal, label, art, slot) => ({ kanal, label, art, slot });
    panels.push({ titel: 'Leistung', einheit: 'kW', reihen: [reihe('pel', 'el.', null, 0), reihe('q0', 'Kälte', null, 1), ...(co2 && def.booster.wrg.q > 0 ? [reihe('qWRG', 'WRG', null, 2)] : [])] });
    for (const kr of def.kreise) {
      if (kr.regelung === 't0') panels.push({ titel: `Verdampfung ${kr.id}`, einheit: '°C', reihen: [reihe(`t0.${kr.id}`, 't₀', null, kr.id === 'LT' || kr.id === 'TK' && nh3 ? 1 : 0), reihe(`t0s.${kr.id}`, 'Soll', 'soll')], grenzen: [{ get wert() { return P().kreise[kr.id].ndAus; }, label: 'ND-Abschaltung', zeigen: false }] });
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
    if (nh3) for (const [i, k] of def.kreise.entries()) panels.push({ titel: `Abscheider ${k.id}`, einheit: '%', fest: [0, 105], dez: 0, reihen: [reihe(`lvl.${k.id}`, 'Niveau', null, i ? 1 : 0), reihe(`uf.${k.id}`, 'Nachspeisung', null, 2)],
      grenzen: [{ get wert() { return P().kreise[k.id].niveau; }, label: 'Soll', farbe: '#a9bcc2' }, { wert: 90, label: 'Höchststand' }] });
    if (co2) {
      panels.push({ titel: 'Hochdruck', einheit: 'bar', reihen: [reihe('pHD', 'Ist', null, 1), reihe('pHDs', 'Soll', 'soll'), reihe('pOpt', 'Optimum', 'punkt', 3)], grenzen: [{ wert: def.grenzen.hdMax, label: 'HD-Pressostat' }] });
      panels.push({ titel: 'Gaskühler', einheit: '°C', reihen: [reihe('tGK', 'Austritt', null, 1), reihe('tA', 'Außen', null, 0), ...(def.booster.adia.eta > 0 ? [reihe('tEin', 'Zuluft', null, 2)] : [])], grenzen: [{ wert: 31, label: 'kritisch 31 °C', farbe: '#64808a', zeigen: false }] });
      panels.push({ titel: 'Mitteldruck', einheit: 'bar', reihen: [reihe('pMD', 'Sammler', null, 2)], grenzen: [{ get wert() { return P().mdv.soll; }, label: 'Soll', farbe: '#a9bcc2' }, { wert: def.grenzen.psMD, label: 'Sicherheitsventil' }] });
      if (def.booster.ej.m > 0) panels.push({ titel: 'Ejektor', einheit: '%', fest: [0, 60], dez: 0, reihen: [reihe('omega', 'Saugverhältnis', null, 2)] });
      panels.push({ titel: 'Ventile & Sammler', einheit: '%', fest: [0, 105], dez: 0, reihen: [reihe('uHPV', 'HPV', null, 1), reihe('uMDV', 'MDV', null, 2), reihe('lvl', 'Stand', null, 3), reihe('lu', 'Lüfter', null, 0)] });
    } else {
      panels.push({ titel: 'Verflüssigung', einheit: '°C', einheit2: '%', fest2: [0, 105], dez2: 0, reihen: [reihe('tc', 't꜀', null, 1), reihe('tcs', 'Soll', 'soll'), reihe('tA', 'Außen', null, 0), ...(nh3 ? [reihe('tF', 'Feuchtkugel', null, 3)] : []), { ...reihe('lu', 'Lüfter', null, 2), achse2: true }], grenzen: [{ wert: def.grenzen.tcMax, label: 'HD-Abschaltung', zeigen: false }] });
    }
    panels.push({ titel: 'Druckgas', einheit: '°C', dez: 0, reihen: def.kreise.map((k, i) => reihe(`td.${k.id}`, k.id, null, i)), grenzen: [{ wert: def.grenzen.tdMax, label: 'td max' }] });
    const ks = def.kuehlstellen.find(k => k.id === S.ksWahl) || def.kuehlstellen[0];
    if (ks.art !== 'wasser') {
      panels.push({ titel: `${ks.id} ${ks.name}`, einheit: '°C', reihen: [reihe(`tl.${ks.id}`, 'Luft', null, 0), reihe(`tw.${ks.id}`, 'Ware', null, 1)],
        grenzen: [{ get wert() { return P().ks[ks.id].tSoll; }, label: 'Soll', farbe: '#a9bcc2' }, { wert: ks.tWareMax, label: 'Ware kritisch', zeigen: false }] });
    }
    if (!nh3) panels.push({ titel: `Überhitzung ${ks.id}`, einheit: 'K', reihen: [reihe(`sh.${ks.id}`, 'Ist', null, 2)], grenzen: [{ get wert() { return ks.ventil.typ === 'eev' ? P().ks[ks.id].shSoll : P().ks[ks.id].shStat; }, label: ks.ventil.typ === 'eev' ? 'Soll' : 'Feder', farbe: '#a9bcc2' }, { wert: ks.mss, label: 'MSS', farbe: '#64808a', zeigen: false }] });
    if (!nh3) panels.push({ titel: `Ventil ${ks.id}`, einheit: '%', fest: [0, 105], dez: 0, reihen: [reihe(`u.${ks.id}`, ks.ventil.id, null, 3)] });
    trend.setze(sim, panels, { wandleDruck: pAnz });
  }

  // ---------- log p,h ----------
  function zeichnePh() {
    const z = S.sim.zustand();
    const pOpt = z.hd.art === 'gaskuehler' ? z.hd.pOpt : null;
    $('phKopf').innerHTML = `<span><b>${esc(S.sim.S.anzeige)}</b></span><span>COP ${z.cop ? CM.zahl(z.cop, 2) : '–'}</span>` +
      (z.hd.art === 'gaskuehler' ? `<span>HD ${fmtP(z.hd.pHD)}${pOpt ? ` · optimal ${fmtP(pOpt)}` : ''}</span><span>Flashgas ${f0(z.hd.xFlash * 100)} %</span>` : `<span>t꜀ ${f1(z.hd.tc)} °C</span>`) +
      z.kreise.filter(k => k.regelung !== 'pmd').map(k => `<span>t₀ ${k.id} ${f1(k.t0)} °C</span>`).join('') +
      // Im Stillstand zeigt das Diagramm den zuletzt gerechneten Kreisprozess – das kenntlich machen
      (z.kreise.every(k => k.verd.every(v => !v.an)) ? '<span class="st-warn">⏸ Verdichter stehen – letzter Kreisprozess</span>' : '');
    ph.setze(S.sim.kreislauf(), { pOpt });
  }

  // ---------- Regler ----------
  const lies = (P, k) => CM.anlagen.lies(P, k);
  function gruppen() { return CM.anlagen.parameterGruppen(S.def); }
  const RG = CM.uiRegler;
  const feldHtml = f => RG.feldHtml(f, S.sim.P, S.werkP);
  const gruppeHtml = (g, offen, fokus) => RG.gruppeHtml(g, offen, fokus, S.def, S.sim.P, S.werkP);
  function zeichneRegler() {
    const fokus = S.level.fokus || [];
    $('reglerFlaeche').innerHTML = `<p class="info">Änderungen wirken sofort, auch im laufenden Betrieb. Geänderte Werte sind blau umrandet. „i“ erklärt den Parameter.</p>` +
      RG.sortiere(gruppen(), fokus).map((g, i) => gruppeHtml(g, i === 0, fokus.includes(g.id))).join('');
    aktualisiereReglerLive();
  }
  function setzeWert(feldEl, f, roh) {
    const v = RG.rasterWert(f, roh);
    if (v === null) return;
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
      const ziele = RG.gleichartige(S.def, quelle);
      const felder = ['shSoll', 'kp', 'tn', 'start', 'shStat', 'hyst', 'abtauIntervall', 'abtauEnde', 'abtauMax', 'abtauBedarf'];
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

  function aktualisiereReglerLive() {
    if (!S.sim) return;
    const z = S.sim.zustand();
    for (const el of document.querySelectorAll('[data-live]')) el.textContent = RG.liveText(el.dataset.live, z, fmtP);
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
    if (jetzt - uiZeit > 250) { uiZeit = jetzt; aktualisiere(); }
    if ((S.tab === 'tTrends' || breitesQuerformat()) && jetzt - trendZeit > (S.tempo >= 300 ? 400 : 1000)) { trendZeit = jetzt; trend.zeichne(); }
    if (S.tab === 'tPh' && jetzt - phZeit > 600) { phZeit = jetzt; zeichnePh(); }
    if (jetzt - reglerZeit > 1000) { reglerZeit = jetzt; if (S.tab === 'tRegler' || !$('blatt').classList.contains('hidden')) aktualisiereReglerLive(); }
    if (S.fall) { if (S.tab === 'tDiagnose' && jetzt - (S.diagZeit || 0) > 1000 && S.tempo > 0) { S.diagZeit = jetzt; const f = $('diagnoseFlaeche').querySelector('.fristzeile'); if (f) { const d = document.createElement('div'); d.innerHTML = UK.diagnoseHtml(S.fall, S.ksWahl); f.replaceWith(d.querySelector('.fristzeile')); } } pruefeFrist(); return; }
    if (sim.fertig && !S.ende) beende();
  }
  function stoppe() { if (rafId) cancelAnimationFrame(rafId); rafId = null; }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.sim && S.tempo > 0 && !S.ende) { S.tempo = 0; markiereTempo(); } });

  function aktualisiere() {
    const sim = S.sim, z = sim.zustand();
    const t = sim.t, tag = Math.floor(t / 86400) + 1;
    $('kUhr').textContent = CM.trend.fmtZeit(t);
    const anteil = (t - sim.tStart) / (sim.tEnde - sim.tStart);
    $('kTag').textContent = S.fall ? 'Störungsdienst' : `Tag ${tag} · ${Math.round(anteil * 100)} %`;
    $('tagBalken').style.width = (anteil * 100).toFixed(1) + '%';
    // Von außen (Fernzugriff) geänderte Werte in der Reglermaske nachziehen
    if (z.paramStand !== S.paramStand) { S.paramStand = z.paramStand; neuZeichnenGruppen(); }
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
      ['Außen', f1(z.tA) + ' °C'], ['el. Leistung', (z.pel < 100 ? f1 : f0)(z.pel) + ' kW'], ['Kälte', (z.q0 < 100 ? f1 : f0)(z.q0) + ' kW'], ['Ware', `<span class="${wareStatus}">${wareText}</span>`],
      ['Alarme', `<span class="${alarme ? 'st-crit' : 'st-ok'}">${alarme ? '⚠ ' + alarme : '✓ 0'}</span>`],
      ['COP', z.cop ? CM.zahl(z.cop, 2) : '–', 1], [k0.regelung === 'vorlauf' ? 'Vorlauf' : 't₀ ' + k0.id, k0.regelung === 'vorlauf' ? f1(z.ks[0].tVor) + ' °C' : f1(k0.t0) + ' °C', 1], [hk[0], hk[1], 1],
      ['Energie', f0(CM.bewertung.energieKWh(st)) + ' kWh', 1], ['Kosten', CM.zahl(kosten, 2) + ' €', 1]
    ].map(([l, v, q]) => `<div${q ? ' class="q"' : ''}><small>${l}</small><b>${v}</b></div>`).join('');
    // Ereignisse
    const sz = S.level.szenario, h = t / 3600;
    let banner = null;
    for (const e of sz.ereignisse || []) {
      if (e.geheim) continue;
      const E = CM.szenarien.EREIGNISSE[e.typ], start = e.startH, ende = e.startH + (e.dauerH || 0);
      if (h >= start && h < ende) { banner = { jetzt: true, text: `${E.icon} Jetzt: ${E.name} – ${E.text(e)} (bis ${fmtH(ende)})` }; break; }
      if (start > h && start - h < 2 && !banner) {
        const min = Math.ceil((start - h) * 60);   // erst auf ganze Minuten runden, dann teilen (nie „0:60“)
        banner = { jetzt: false, text: `${E.icon} In ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h: ${E.name}` };
      }
    }
    if (S.fall) banner = null;
    if (!banner && S.tempo === 0 && !S.ende && !S.fall) {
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
      const neueAlarme = m.slice(S.letzteAlarme).filter(x => x.art === 'alarm' || x.code.startsWith('fern'));
      if (neueAlarme.length) toast('⚠ ' + de(neueAlarme[neueAlarme.length - 1].text), 'alarm');
      S.letzteAlarme = m.length;
    }
  }

  // ---------- Menü während des Spiels ----------
  function verlasse() { S.sim = null; S.ref = null; S.fall = null; zeige('start'); S.verlauf = []; }
  function spielMenu() {
    if (S.fall) {
      oeffneBlatt(`<h3>${esc(S.level.titel)}</h3><button class="btn" data-m="anruf">Anruf noch einmal lesen</button><button class="btn" data-m="abbruch">Einsatz abbrechen</button><button class="btn primary" data-m="zu">Weiter</button>`, el => el.addEventListener('click', e => {
        const b = e.target.closest('[data-m]'); if (!b) return; schliesseBlatt();
        if (b.dataset.m === 'anruf') oeffneBlatt(`${UK.sprechblase(['wanda', S.level.fall.anruf])}<button class="btn" data-zu>Schließen</button>`, x => x.querySelector('[data-zu]').addEventListener('click', schliesseBlatt));
        if (b.dataset.m === 'abbruch') verlasse();
      }));
      return;
    }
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
      if (m === 'abbruch') verlasse();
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
      const L = S.level, E = S.ergebnis;
      E.bonus = CM.bewertung.bonus(L, E, S.sim, aenderungen().filter(a => JSON.stringify(a.v) !== JSON.stringify(a.w)).length);
      if (L.id !== 'FREI') {
        const alt = profil.level[L.id];
        // Bonusziele einzeln sammeln: einmal erreicht bleibt erreicht
        const bonus = E.bonus.map((b, i) => b.ok || !!(alt && alt.bonus && alt.bonus[i]));
        E.neuBonus = E.bonus.map((b, i) => b.ok && !(alt && alt.bonus && alt.bonus[i]));
        profil.level[L.id] = !alt || E.punkte > alt.punkte ? { punkte: E.punkte, sterne: E.sterne, bestanden: E.bestanden || !!(alt && alt.bestanden), bonus } : { ...alt, bestanden: alt.bestanden || E.bestanden, bonus };
        speichere();
      } else if (L.tag) { profil.tage = { [L.tag]: Math.max(profil.tage[L.tag] || 0, E.punkte) }; speichere(); }
      zeichneErgebnis();
      zeige('ergebnis'); feiere(E.bestanden);
    })();
  }

  const PR = CM.uiProtokoll;
  const aenderungen = () => PR.aenderungen(gruppen(), S.sim.P, S.werkP, S.ref ? S.ref.P : null);
  function zeichneErgebnis() {
    const e = S.ergebnis, L = S.level;
    $('ergTitel').textContent = 'Abnahmeprotokoll';
    $('ergebnisInhalt').innerHTML = PR.ergebnisHtml({ e, level: L, def: S.def, wahl: S.wahl, aend: aenderungen() });
    const naechster = L.id !== 'FREI' ? CM.szenarien.LEVEL[CM.szenarien.LEVEL.findIndex(x => x.id === L.id) + 1] : null;
    $('ergebnisAktion').innerHTML = `<button class="btn" id="eNochmal">↺ Nochmal</button><button class="btn" id="eProtokoll">⧉ Protokoll</button>` +
      (naechster && e.bestanden ? `<button class="btn primary" id="eWeiter">Weiter ›</button>` : `<button class="btn primary" id="eUebersicht">Übersicht</button>`);
  }
  $('ergebnisAktion').addEventListener('click', e => {
    const id = e.target.id;
    if (id === 'eNochmal') { if (S.fall) oeffneNotruf(S.fall.level.fall); else oeffneBriefing(S.level); }
    if (id === 'eRuf') starteRuf();
    if (id === 'eFall') oeffneNotruf(ST.FAELLE[+e.target.dataset.fall]);
    if (id === 'eWeiter') nachSzene(() => { const i = CM.szenarien.LEVEL.findIndex(x => x.id === S.level.id); oeffneBriefing(CM.szenarien.LEVEL[i + 1]); });
    if (id === 'eUebersicht') zurUebersicht();
    if (id === 'eProtokoll') kopiereProtokoll();
  });
  /** Nachspiel eines bestandenen Einsatzes, danach weiter */
  function nachSzene(weiter) {
    const L = S.level, offen = S.sim && S.sim.meldungen.some(m => m.code === 'fern') && CM.story.SZENEN[L.id + '.nach.offen'] && !profil.gesehen[L.id + '.nach'];
    if (S.ergebnis && S.ergebnis.bestanden && !S.fall && !(offen ? false : profil.gesehen[L.id + '.nach.offen'])) szene(L.id + (offen ? '.nach.offen' : '.nach'), weiter); else weiter();
  }
  function zurUebersicht() { nachSzene(() => { S.verlauf = ['start']; zeige(S.fall ? 'stoerung' : S.level && S.level.id === 'FREI' ? 'frei' : 'kampagne', false); }); }
  $('btnErgZurueck').addEventListener('click', zurUebersicht);
  function kopiereProtokoll() {
    const text = PR.protokollText({ e: S.ergebnis, level: S.level, def: S.def, aend: aenderungen() });
    if (window.CMNative && window.CMNative.share) { window.CMNative.share(text); return; }
    const ok = () => toast('Protokoll in die Zwischenablage kopiert');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => oeffneBlatt(`<h3>Protokoll</h3><pre style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`));
    else oeffneBlatt(`<h3>Protokoll</h3><pre style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`);
  }

  // ---------- Wissen, Einstellungen ----------
  function zeichneWissen() {
    $('wissenInhalt').innerHTML = Object.values(CM.WISSEN).map(w => `<details class="wissen"><summary>${esc(w.titel)}</summary><p>${esc(w.text)}</p></details>`).join('') +
      `<h3>Annahmen der Simulation</h3><p class="info">Stoffwerte aus CoolProp-Tabellen (R513A, R448A, R290, R744, R717). Konzentrierte Modelle für Verdampfer (Füllgrad, Totzeit), Saugseite (Massenbilanz), Verdichter (Liefergrad, isentroper Gütegrad), Verflüssiger/Gaskühler (Energiebilanz), Sammler (Mitteldruck-Massenbilanz). Kosten: Strom ${CM.zahl(CM.bewertung.KOSTEN.strom, 2)} €/kWh, Gas ${CM.zahl(CM.bewertung.KOSTEN.gas, 2)} €/kWh, Wasser ${CM.zahl(CM.bewertung.KOSTEN.wasser, 2)} €/m³. Komponenten sind fiktiv, Kennwerte plausibel.</p>`;
  }
  function zeichneEinstellungen() {
    $('einstInhalt').innerHTML = `
      <div class="formzeile"><label>Druckanzeige</label>${chipReihe('druck', [['ue', 'Überdruck bar(ü)'], ['abs', 'absolut bar(a)']], profil.druck)}<p class="info">Reglerparameter für Hoch- und Mitteldruck sind immer absolut angegeben.</p></div>
      <div class="formzeile"><label>Kampagne</label>${chipReihe('alleFrei', [['false', 'Einsätze nacheinander freischalten'], ['true', 'alle Einsätze frei']], String(profil.alleFrei))}</div>
      <div class="formzeile"><label>Geschichte</label>${chipReihe('geschichte', [['true', 'Szenen zeigen'], ['false', 'ohne Szenen']], String(profil.geschichte))}</div>
      <div class="formzeile"><button class="btn" id="resetProfil">Fortschritt zurücksetzen</button></div>
      ${/^https?:/.test(location.protocol) && !window.CMNative ? '<div class="formzeile hidden" id="apkZeile"><label>Android-App</label><a class="btn" href="Coolermaster.apk" download>APK herunterladen</a><p class="info" id="apkSignatur"></p><p class="info">Alternativ im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen (PWA, läuft offline).</p></div>' : ''}
      <p class="info">Coolermaster ${esc(CM.VERSION || '')} · läuft offline als PWA bzw. Android-App.</p>`;
    // Die Pages-Veröffentlichung legt apk-info.json ab; nur dann gibt es eine APK. Bei Debug-Signatur als Test-APK kennzeichnen
    if ($('apkSignatur')) fetch('apk-info.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(i => {
      const el = $('apkSignatur'); if (!el || !i) return;
      $('apkZeile').classList.remove('hidden');
      el.textContent = i.signatur === 'release' ? 'Signiert mit dem Release-Schlüssel.' : '⚠ Test-APK mit öffentlicher Debug-Signatur – nur zum Ausprobieren, nicht für den Dauereinsatz.';
    }).catch(() => { });
  }
  $('einstInhalt').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) { const f = c.parentElement.dataset.feld; profil[f] = f === 'alleFrei' || f === 'geschichte' ? c.dataset.wert === 'true' : c.dataset.wert; speichere(); zeichneEinstellungen(); }
    if (e.target.id === 'resetProfil') {
      oeffneBlatt(`<h3>Fortschritt zurücksetzen?</h3><p>Alle Punkte, Sterne, gelösten Störungen und gesehenen Szenen werden gelöscht. Das lässt sich nicht rückgängig machen.</p>
        <button class="btn primary" data-ja style="border-color:var(--crit);background:#5a1d1d">Fortschritt löschen</button><button class="btn" data-nein>Abbrechen</button>`, el => {
        el.querySelector('[data-ja]').addEventListener('click', () => { Object.assign(profil, { level: {}, faelle: {}, gesehen: {}, tage: {}, serie: 0, serieRekord: 0 }); speichere(); schliesseBlatt(); toast('Fortschritt gelöscht'); });
        el.querySelector('[data-nein]').addEventListener('click', schliesseBlatt);
      });
    }
  });

  // Service Worker (nur über http/https, nicht in der Android-Hülle)
  // In abgeschotteten Rahmen (sandbox) wirft schon der Zugriff auf navigator.serviceWorker einen Fehler
  try { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch { /* ohne Offline-Cache weiter */ }
  // Testzugang für automatisierte Prüfungen
  // Android-Hülle: Zurück-Taste und Pausieren beim Verlassen der App
  window.CMBack = () => { if (aktuell === 'start' && $('blatt').classList.contains('hidden') && $('szene').classList.contains('hidden')) return false; zurueck(); return true; };
  window.CMPause = () => { if (S.sim && S.tempo > 0 && !S.ende) { S.tempo = 0; markiereTempo(); } };
  window.CMApp = { S, profil, starte, oeffneBriefing, oeffneNotruf, starteStoerung, setzeTab, vorspulen, zeige, szene, szeneEnde };
  zeichneStart();
})();
