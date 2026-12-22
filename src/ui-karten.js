// HTML der Übersichten: Laufbahn, Kampagne mit Akten, Notrufliste, Diagnose-Reiter, Wettervorschau, Abnahme-Kopf.
// Reine Funktionen ohne DOM-Zugriff; Ereignisse und Zustand verwaltet src/app.js.
(function (root) {
  const CM = root.CM = root.CM || {};
  const esc = s => CM.esc(s), ic = (n, k) => CM.icon(n, k);
  const TYPNAME = { einzel: 'Verflüssigungssatz', verbund: 'Verbundanlage', kws: 'Kaltwassersatz', booster: 'CO₂-Booster', nh3: 'NH₃-Pumpenanlage' };
  const art = a => a.typ === 'nh3' ? 'nh3' : a.medium === 'R744' ? 'co2' : a.typ === 'kws' ? 'kws' : 'hfkw';
  const sterne = n => `<span class="sterne" aria-label="${n} von 3 Sternen">${[0, 1, 2].map(i => `<i class="${i < n ? 'an' : ''}">★</i>`).join('')}</span>`;
  const kristalle = l => `<span class="kristalle" aria-label="${l.filter(Boolean).length} von ${l.length} Bonuszielen">${l.map(o => ic('kristall', o ? 'an' : '')).join('')}</span>`;

  function laufbahnHtml(l) {
    return `<div class="laufbahn"><div class="lb-kopf"><span>${ic('stern')}<b>${esc(l.titel)}</b></span><small>${l.punkte} Punkte</small></div>
      <div class="lb-spur"><i style="width:${(l.anteil * 100).toFixed(0)}%"></i></div>${l.naechste ? `<small class="lb-ziel">Nächste Stufe: ${esc(l.naechste)} ab ${l.bis} Punkten</small>` : '<small class="lb-ziel">Höchste Stufe erreicht</small>'}</div>`;
  }

  /** Kampagne: Akte als Abschnitte, Einsätze als Stationen auf einem Weg */
  function kampagneHtml(level, profil, frei) {
    let naechster = level.findIndex((l, i) => frei(i) && !(profil.level[l.id] && profil.level[l.id].bestanden));
    return CM.story.AKTE.map(a => {
      const liste = a.level.map(id => level.findIndex(l => l.id === id)).filter(i => i >= 0), offen = liste.some(frei);
      const fertig = liste.filter(i => (profil.level[level[i].id] || {}).bestanden).length;
      return `<section class="akt akt${a.nr}${offen ? '' : ' zu'}"><header><span class="akt-nr">Akt ${a.nr}</span><h3>${esc(a.titel)}</h3><p>${esc(a.text)}</p><span class="akt-stand">${fertig}/${liste.length}</span></header>
        <div class="weg">${liste.map(i => {
          const l = level[i], e = profil.level[l.id], f = frei(i);
          return `<button class="karte ${art(l.anlage)}${f ? '' : ' gesperrt'}${i === naechster ? ' naechste' : ''}${e && e.bestanden ? ' fertig' : ''}" data-level="${i}" ${f ? '' : 'disabled'}>
            <span class="nr">${e && e.bestanden ? ic('haken') : f ? l.kapitel : ic('schloss')}</span>
            <span class="kt"><span class="typ">${TYPNAME[l.anlage.typ]} · ${l.anlage.medium}</span><span class="t">${esc(l.titel)}</span><span class="u">${esc(l.untertitel)}</span></span>
            <span class="st">${e ? `${sterne(e.sterne)}<b>${e.punkte} P</b>${kristalle((l.bonus || []).map((_, k) => !!(e.bonus && e.bonus[k])))}` : i === naechster ? '<em>Nächster Einsatz</em>' : ''}</span></button>`;
        }).join('')}</div></section>`;
    }).join('');
  }

  /** Notrufliste des Störungsdienstes */
  function notrufeHtml(profil, frei) {
    const ST = CM.stoerungen;
    return `<div class="figurzeile">${CM.story.portrait('wanda')}<div><b>Wanda, Leitstelle</b><p>Eine Anlage, ein versteckter Fehler. Miss nach, stell die Diagnose und repariere, bevor die Ware verdirbt.</p></div></div>
      <button class="karte ruf" data-ruf><span class="nr">${ic('telefon')}</span><span class="kt"><span class="typ">Endlos · zufälliger Fehler</span><span class="t">Rufbereitschaft</span><span class="u">Mit jeder gelösten Störung werden Anlagen und Fehler schwieriger.</span></span>
        <span class="st"><b>Serie ${profil.serie || 0}</b><small>Rekord ${profil.serieRekord || 0}</small></span></button>` +
      ST.SCHICHTEN.map((s, si) => `<section class="akt schicht${si}"><header><h3>${esc(s.titel)}</h3><p>${esc(s.text)}</p></header><div class="weg">${ST.FAELLE.map((f, i) => [f, i]).filter(([f]) => f.schicht === si).map(([f, i]) => {
        const e = (profil.faelle || {})[f.id], fr = frei(i), b = CM.szenarien.LEVEL.find(l => l.id === f.basis);
        return `<button class="karte ${art(b.anlage)}${fr ? '' : ' gesperrt'}${e && e.geloest ? ' fertig' : ''}" data-fall="${i}" ${fr ? '' : 'disabled'}><span class="nr">${e && e.geloest ? ic('haken') : fr ? ic('telefon') : ic('schloss')}</span>
          <span class="kt"><span class="typ">${esc(f.wer)} · ${b.anlage.medium}</span><span class="t">${fr ? esc(f.titel) : 'Noch gesperrt'}</span><span class="u">${e && e.geloest ? esc(ST.fehlerName(f.fehler, b.anlage)) : fr ? 'Ursache unbekannt' : 'Löse erst frühere Notrufe'}</span></span>
          <span class="st">${e ? `${sterne(e.sterne)}<b>${e.punkte} P</b>` : ''}</span></button>`;
      }).join('')}</div></section>`).join('');
  }

  const fmtMin = m => m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')} h`;
  /** Reiter „Diagnose“: Anruf, Messwerkzeuge, Befunde */
  function diagnoseHtml(f, ksWahl) {
    const ST = CM.stoerungen, fall = f.level.fall, rest = (f.fristEnde - f.sim.t) / 60;
    const gemessen = new Set(f.protokoll.filter(p => p.art === 'messung').map(p => p.id + (p.ks || '')));
    const knopf = w => `<button class="werkzeug${gemessen.has(w.id + (w.ks ? ksWahl : '')) ? ' benutzt' : ''}" data-werkzeug="${w.id}"><span class="wz-i">${ic(w.icon)}</span><span>${esc(w.name)}</span><small>${w.min} min</small></button>`;
    const wz = ST.werkzeuge(f.def), ks = f.def.kuehlstellen, amKs = wz.filter(w => w.ks), anlage = wz.filter(w => !w.ks);
    return `<div class="anruf">${CM.story.portrait('wanda')}<div><small>${esc(fall.wer)} · Anruf ${CM.szenarien.fmtH(f.anruf / 3600)}</small><p>${esc(fall.anruf)}</p></div></div>
      <div class="fristzeile"><span>${ic('uhr')} vor Ort seit <b>${fmtMin((f.sim.t - f.ankunft) / 60)}</b></span><span>Schichtende in <b class="${rest < 90 ? 'st-warn' : ''}">${fmtMin(Math.max(0, rest))}</b></span></div>
      <h3>Messen an der Anlage</h3><div class="werkzeuge">${anlage.map(knopf).join('')}</div>
      <h3>Messen an der Kühlstelle</h3>${ks.length > 1 ? `<div class="chips">${ks.map(k => `<button class="chip${k.id === ksWahl ? ' aktiv' : ''}" data-diagks="${k.id}">${k.id} ${esc(k.name)}</button>`).join('')}</div>` : ''}<div class="werkzeuge">${amKs.map(knopf).join('')}</div>
      <h3>Befunde</h3>${f.protokoll.length ? `<div class="befunde">${[...f.protokoll].reverse().map(p => `<div class="befund${p.auff ? ' auff' : ''}"><time>${CM.szenarien.fmtH(p.t / 3600)}</time><span class="bf-i">${ic(p.icon)}</span><p><b>${esc(p.name)}</b><br>${esc(p.text)}</p></div>`).join('')}</div>` : '<p class="info">Noch nichts gemessen. Die Reiter Trends, Anlage und log p,h zeigen, was der Regler sieht. Ob das stimmt, zeigen nur eigene Messungen.</p>'}
      <div class="diagaktion"><button class="btn" data-ilse ${f.hinweis ? 'disabled' : ''}>${f.hinweis ? 'Ilse hat schon geholfen' : 'Ilse fragen (−10 Punkte)'}</button><button class="btn primary" data-diagnose>Diagnose stellen</button></div>`;
  }
  /** Auswahlblatt der Diagnose */
  function diagnoseWahlHtml(f) {
    return `<h3>Was ist die Ursache?</h3><p class="info">Mit der Diagnose beginnt die Reparatur. Eine falsche Diagnose kostet Zeit, Material und Punkte.</p><div class="kandidaten">${CM.stoerungen.kandidaten(f.def).map(k => `<button data-kandidat="${k.id}" ${f.falsch.includes(k.id) ? 'disabled' : ''}><span>${esc(k.name)}</span><small>${k.dauer} min · ${k.kosten} €</small></button>`).join('')}</div><button class="btn" data-zu>Weiter messen</button>`;
  }

  /** Punktering mit Sternen für Abnahme und Störungsdienst */
  function ringHtml(punkte, st, ok, text) {
    const u = 2 * Math.PI * 52;
    return `<div class="ring${ok ? ' ok' : ''}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="r-spur"/><circle cx="60" cy="60" r="52" class="r-wert" stroke-dasharray="${u.toFixed(1)}" style="--ziel:${(u * (1 - punkte / 100)).toFixed(1)};--voll:${u.toFixed(1)}"/>${CM.bewertung.STERNE.map(s => { const w = (s / 100 * 360 - 90) * Math.PI / 180; return `<circle cx="${(60 + 52 * Math.cos(w)).toFixed(1)}" cy="${(60 + 52 * Math.sin(w)).toFixed(1)}" r="1.800" class="r-marke"/>`; }).join('')}</svg>
      <div class="r-mitte"><span class="zahl" data-zahl="${punkte}">${punkte}</span><small>Punkte</small></div></div>
      <div class="grossSterne">${[0, 1, 2].map(i => `<i class="${i < st ? 'an' : ''}" style="animation-delay:${0.5 + i * 0.22}s">★</i>`).join('')}</div>
      <div class="status ${ok ? 'ok' : 'nok'}">${esc(text)}</div>`;
  }
  const sprechblase = ([wer, text]) => `<div class="sprechblase">${CM.story.portrait(wer)}<div><b>${esc(CM.story.FIGUREN[wer].name)}</b><p>${esc(text)}</p></div></div>`;
  const balken = t => `<div class="balken"><div class="kopf"><span>${esc(t.titel)}</span><b>${(t.anteil * t.max).toFixed(0)} / ${t.max}</b></div><div class="spur"><i style="width:${(t.anteil * 100).toFixed(0)}%"></i></div></div>`;

  /** Abnahme eines Störungseinsatzes */
  function stoerungErgebnisHtml(f, e) {
    const F = CM.stoerungen.FEHLER[f.level.fall.fehler], eur = v => CM.zahl(v, 0) + ' €';
    return `<p class="info">${esc(f.level.titel)} · ${esc(f.level.fall.wer)}</p>
      <div class="punkte">${ringHtml(e.punkte, e.sterne, e.bestanden, e.bestanden ? 'Störung behoben' : f.geloest ? 'Behoben, aber zu spät oder zu teuer' : 'Störung nicht behoben')}</div>
      ${sprechblase(CM.story.kommentarStoerung(e))}
      ${e.teile.map(balken).join('')}
      <h3>Die Ursache</h3><div class="hinweis lob"><b>${esc(CM.stoerungen.fehlerName(f.level.fall.fehler, f.def))}</b>${f.level.fall.ziel ? ` (${esc(f.def.kuehlstellen.find(k => k.id === f.level.fall.ziel).name)})` : ''}<br>${esc(F.erklaerung)}</div>
      <h3>Rechnung an den Kunden</h3><table class="tabelle"><tr><td>Anfahrt bis Übergabe, ${CM.zahl(e.rechnung.arbeit / 96, 1)} h</td><td class="r">${eur(e.rechnung.arbeit)}</td></tr><tr><td>Material${f.falsch.length ? ` (davon ${f.falsch.length}× auf Verdacht getauscht)` : ''}</td><td class="r">${eur(e.rechnung.material)}</td></tr><tr class="summe"><td>Summe</td><td class="r">${eur(e.rechnung.summe)}</td></tr></table>
      <h3>Einsatzbericht</h3><div class="befunde">${f.protokoll.map(p => `<div class="befund${p.auff ? ' auff' : ''}"><time>${CM.szenarien.fmtH(p.t / 3600)}</time><span class="bf-i">${ic(p.icon)}</span><p><b>${esc(p.name)}</b><br>${esc(p.text)}</p></div>`).join('') || '<p class="info">Keine Messung, keine Reparatur.</p>'}</div>`;
  }

  // ---------- Wettervorschau ----------
  const W = 340, H = 128, L = 30, R = 10, T = 26, B = 20;
  /** Verlauf der Außentemperatur (und Feuchtkugel, wo sie zählt) mit angekündigten Ereignissen */
  function wetterHtml(level) {
    const sz = level.szenario, U = CM.szenarien.umgebung(sz, {}), a = sz.startH, b = a + sz.dauerH, n = 72;
    const feucht = level.anlage.typ === 'nh3' || (level.anlage.booster && level.anlage.booster.adiabatik === 'matten');
    const h = i => a + (b - a) * i / n, ta = [], tf = [];
    for (let i = 0; i <= n; i++) { ta.push(U.tAussen(h(i) * 3600)); tf.push(U.tFeucht(h(i) * 3600)); }
    const alle = feucht ? [...ta, ...tf] : ta, s = 5, lo = Math.floor((Math.min(...alle) - 1) / s) * s, hi = Math.ceil((Math.max(...alle) + 1) / s) * s;
    const x = v => L + (v - a) / (b - a) * (W - L - R), y = v => H - B - (v - lo) / (hi - lo) * (H - T - B);
    const linie = l => l.map((v, i) => `${i ? 'L' : 'M'}${x(h(i)).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const ticks = []; for (let v = lo; v <= hi; v += (hi - lo > 20 ? 10 : 5)) ticks.push(v);
    const max = ta.indexOf(Math.max(...ta));
    const ev = (sz.ereignisse || []).filter(e => !e.geheim).sort((p, q) => p.startH - q.startH); let letzt = -99;
    const marken = ev.map(e => { const E = CM.szenarien.EREIGNISSE[e.typ]; let ex = x(e.startH); const breit = e.dauerH ? Math.max(1.5, x(Math.min(b, e.startH + e.dauerH)) - ex) : 1.5; const ix = Math.max(ex, letzt + 17); letzt = ix; return `<rect x="${ex.toFixed(1)}" y="${T}" width="${breit.toFixed(1)}" height="${H - T - B}" class="w-ev"/><text x="${ix.toFixed(1)}" y="17" font-size="13" text-anchor="middle">${E.icon}</text>`; }).join('');
    const stunden = []; for (let v = Math.ceil(a / 6) * 6; v <= b; v += 6) stunden.push(v);
    return `<div class="wetter" data-wetter><div class="w-kopf"><span><i style="background:var(--s1)"></i>Außenluft</span>${feucht ? '<span><i style="background:var(--s3)"></i>Feuchtkugel</span>' : ''}<b data-wert>max. ${CM.zahl(ta[max], 0)} °C</b></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Außentemperatur von ${CM.zahl(Math.min(...ta), 0)} bis ${CM.zahl(ta[max], 0)} °C">
      ${ticks.map(v => `<path d="M${L} ${y(v).toFixed(1)}H${W - R}" class="w-raster"/><text x="${L - 5}" y="${(y(v) + 3).toFixed(1)}" class="w-achse" text-anchor="end">${v}°</text>`).join('')}
      ${stunden.map(v => `<text x="${x(v).toFixed(1)}" y="${H - 5}" class="w-achse" text-anchor="${x(v) > W - 24 ? 'end' : x(v) < 24 ? 'start' : 'middle'}">${String(v % 24).padStart(2, '0')} Uhr</text>`).join('')}
      ${marken}${feucht ? `<path d="${linie(tf)}" class="w-linie" stroke="var(--s3)"/>` : ''}<path d="${linie(ta)}" class="w-linie" stroke="var(--s1)"/>
      <circle cx="${x(h(max)).toFixed(1)}" cy="${y(ta[max]).toFixed(1)}" r="4" fill="var(--s1)" stroke="var(--panel-2)" stroke-width="2"/><path d="M0 ${T}V${H - B}" class="w-cursor" visibility="hidden"/></svg></div>`;
  }
  /** Werte zur Zeigerposition (Anteil 0…1 der SVG-Breite) */
  function wetterWert(level, anteil) {
    const sz = level.szenario, U = CM.szenarien.umgebung(sz, {}), px = Math.max(L, Math.min(W - R, anteil * W)), h = sz.startH + (px - L) / (W - L - R) * sz.dauerH;
    const feucht = level.anlage.typ === 'nh3' || (level.anlage.booster && level.anlage.booster.adiabatik === 'matten');
    return { px, text: `${CM.szenarien.fmtH(h)} · ${CM.zahl(U.tAussen(h * 3600), 1)} °C${feucht ? ` · Feuchtkugel ${CM.zahl(U.tFeucht(h * 3600), 1)} °C` : ''}` };
  }

  CM.uiKarten = { TYPNAME, art, sterne, kristalle, laufbahnHtml, kampagneHtml, notrufeHtml, diagnoseHtml, diagnoseWahlHtml, stoerungErgebnisHtml, ringHtml, sprechblase, balken, wetterHtml, wetterWert, fmtMin };
})(typeof globalThis !== 'undefined' ? globalThis : this);
