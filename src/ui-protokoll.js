// Abnahmeprotokoll: Parametervergleich Werk – Spieler – Planer, HTML der Ergebnisseite und Text zum Teilen.
// Reine Funktionen ohne DOM-Zugriff; Ereignisse und Zustand verwaltet src/app.js.
(function (root) {
  const CM = root.CM = root.CM || {};
  const esc = s => CM.esc(s), de = s => CM.de(s);
  const lies = (P, k) => CM.anlagen.lies(P, k);
  const f0 = v => CM.zahl(v, 0), f1 = v => CM.zahl(v, 1);
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /**
   * Alle Parameter, die der Spieler oder der Planer gegenüber der Werkseinstellung geändert hat.
   * @returns [{ g: Gruppenkürzel, f: Felddefinition, v: Spieler, w: Werk, r: Planer|undefined }]
   */
  function aenderungen(gruppen, P, werkP, refP) {
    const liste = [];
    for (const g of gruppen) for (const f of g.felder) {
      if (f.typ === 'info') continue;
      const v = lies(P, f.key), w = lies(werkP, f.key), r = refP ? lies(refP, f.key) : undefined;
      if (!gleich(v, w) || (r !== undefined && !gleich(r, w))) liste.push({ g: g.kurz || g.titel, f, v, w, r });
    }
    return liste;
  }

  /** Parameterwert als Klartext (ohne HTML-Maskierung) */
  const wertText = v => typeof v === 'number' ? de(+v.toFixed(2)) : v === true ? 'ein' : v === false ? 'aus' : String(v);

  /** Inhalt der Ergebnisseite. a = { e: Bewertung, level, def, wahl, aend } */
  function ergebnisHtml({ e, level: L, def, wahl, aend }) {
    const k = e.kennzahlen, r = e.referenz;
    const teile = e.teile.map(CM.uiKarten.balken).join('');
    const zeile = (l, a, b) => `<tr><td>${l}</td><td class="r">${a}</td><td class="r">${b ?? ''}</td></tr>`;
    const tab = `<table class="tabelle"><tr><th>Kennzahl</th><th class="r">Du</th><th class="r">Planungsbüro</th></tr>
      ${zeile('Strom gesamt', f1(k.energie) + ' kWh', r && f1(r.energie) + ' kWh')}
      ${zeile('davon Verdichter', f1(k.eVerdichter) + ' kWh', r && f1(r.eVerdichter) + ' kWh')}
      ${zeile('davon Lüfter', f1(k.eLuefter) + ' kWh', r && f1(r.eLuefter) + ' kWh')}
      ${k.ePumpen > 0 ? zeile('davon Pumpen', f1(k.ePumpen) + ' kWh', r && f1(r.ePumpen) + ' kWh') : ''}
      ${zeile('davon Abtauung', f1(k.eAbtau) + ' kWh', r && f1(r.eAbtau) + ' kWh')}
      ${k.wasser > 0 || (r && r.wasser > 0) ? zeile('Wasser', CM.zahl(k.wasser, 2) + ' m³', r && CM.zahl(r.wasser, 2) + ' m³') : ''}
      ${k.gas > 0 || (r && r.gas > 0) ? zeile('Gaskessel', f0(k.gas) + ' kWh', r && f0(r.gas) + ' kWh') : ''}
      ${k.waerme > 0 || (r && r.waerme > 0) ? zeile('Wärme aus WRG', f0(k.waerme) + ' kWh', r && f0(r.waerme) + ' kWh') : ''}
      ${zeile('Kälte', f0(k.q0) + ' kWh', r && f0(r.q0) + ' kWh')}
      ${zeile('Ø COP', k.cop ? CM.zahl(k.cop, 2) : '–', r && r.cop ? CM.zahl(r.cop, 2) : '–')}
      ${zeile('Betriebskosten', CM.zahl(k.kosten, 2) + ' €', r && CM.zahl(r.kosten, 2) + ' €')}
      ${zeile('Lastspitze (15 min)', f1(k.pelSpitze) + ' kW', r && f1(r.pelSpitze) + ' kW')}
      ${k.hdGuete != null ? zeile('Hochdruck-Güte (COP/COP opt.)', CM.zahl(k.hdGuete * 100, 1) + ' %', r && r.hdGuete != null ? CM.zahl(r.hdGuete * 100, 1) + ' %' : '') : ''}
      ${k.kreise.map((kr, i) => zeile(`Starts ${esc(kr.id)}`, kr.starts, r && r.kreise[i] ? r.kreise[i].starts : '')).join('')}
      ${k.ks.map((s, i) => zeile(`${esc(s.id)} ${esc(s.name)} ${s.art === 'wasser' ? 'Vorlauf' : 'Ware'}`, `${f1(s.tMin)} … ${f1(s.tMax)} °C`, r && r.ks[i] ? `${f1(r.ks[i].tMin)} … ${f1(r.ks[i].tMax)} °C` : '')).join('')}
      ${k.ks.filter(s => s.shMittel != null).map(s => { const q = r && r.ks.find(x => x.id === s.id); return zeile(`${esc(s.id)} Überhitzung Ø`, `${f1(s.shMittel)} ± ${f1(s.shStreu)} K`, q && q.shMittel != null ? `${f1(q.shMittel)} ± ${f1(q.shStreu)} K` : ''); }).join('')}
    </table>`;
    const alarme = Object.entries(k.alarme).filter(([, n]) => n > 0);
    const aendTab = aend.length ? `<table class="tabelle"><tr><th>Parameter</th><th class="r">Werk</th><th class="r">Du</th><th class="r">Planer</th></tr>${aend.map(a => `<tr><td>${esc(a.g)}: ${esc(a.f.label)}</td><td class="r">${esc(wertText(a.w))}</td><td class="r">${esc(wertText(a.v))}</td><td class="r">${a.r !== undefined ? esc(wertText(a.r)) : ''}</td></tr>`).join('')}</table>` : '<p class="info">Keine Parameter geändert.</p>';
    const komp = Object.keys(wahl).length ? `<h3>Gewählte Komponenten</h3><p>${Object.entries(wahl).map(([key, v]) => `${esc(CM.anlagen.auswahlOptionen(L.anlage, key).titel)}: <b>${esc(String(v))}</b>${L.referenzWahl && L.referenzWahl[key] != null && L.referenzWahl[key] !== v ? ` <span class="info">(Planer: ${esc(String(L.referenzWahl[key]))})</span>` : ''}`).join('<br>')}</p>` : '';
    return `
      <p class="info">${esc(L.titel)} · ${esc(def.name)} · ${esc(def.medium)}</p>
      <div class="punkte">${CM.uiKarten.ringHtml(e.punkte, e.sterne, e.bestanden, e.bestanden ? 'Abnahme bestanden' : 'Abnahme nicht bestanden')}</div>
      ${CM.uiKarten.sprechblase(CM.story.kommentar(e))}
      ${e.bonus && e.bonus.length ? `<ul class="bonus ergebnis">${e.bonus.map((b, i) => `<li class="${b.ok ? 'ok' : ''}${e.neuBonus && e.neuBonus[i] ? ' neu' : ''}">${CM.icon('kristall')}${esc(b.text)}${e.neuBonus && e.neuBonus[i] ? '<em>neu</em>' : ''}</li>`).join('')}</ul>` : ''}
      ${teile}
      ${e.lob.map(t => `<div class="hinweis lob">✓ ${esc(t)}</div>`).join('')}
      ${e.hinweise.map(t => `<div class="hinweis">▲ ${esc(t)}</div>`).join('')}
      <h3>Messwerte</h3>${tab}
      <h3>Störmeldungen</h3>${alarme.length ? `<p>${alarme.map(([c, n]) => `${esc(c)} × ${n}`).join(' · ')}</p>` : '<p class="info">Keine.</p>'}
      ${komp}
      <h3>Einstellungen im Vergleich</h3>${aendTab}`;
  }

  /** Protokoll als Klartext zum Kopieren/Teilen (deutsche Zahlen, keine HTML-Entitäten) */
  function protokollText({ e, level: L, def, aend }) {
    const k = e.kennzahlen;
    return [`Coolermaster – Abnahmeprotokoll`, `${L.titel} (${def.name}, ${def.medium})`, `Punkte: ${e.punkte} ${CM.sterneText(e.sterne)} – ${e.bestanden ? 'bestanden' : 'nicht bestanden'}`,
      ...e.teile.map(t => `${t.titel}: ${(t.anteil * t.max).toFixed(0)}/${t.max}`),
      `Strom ${f1(k.energie)} kWh, Kosten ${CM.zahl(k.kosten, 2)} €, COP ${k.cop ? CM.zahl(k.cop, 2) : '–'}`,
      ...k.ks.map(s => `${s.id} ${s.name}: ${f1(s.tMin)} … ${f1(s.tMax)} °C, Überhitzung Ø ${s.shMittel != null ? f1(s.shMittel) : '–'} K`),
      'Einstellungen:', ...aend.filter(a => !gleich(a.v, a.w)).map(a => `  ${a.g} ${a.f.label}: ${wertText(a.w)} → ${wertText(a.v)}`),
      ...e.hinweise.map(h => '▲ ' + h)].map(de).join('\n');
  }

  CM.uiProtokoll = { aenderungen, wertText, ergebnisHtml, protokollText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
