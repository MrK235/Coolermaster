// Reglermaske: HTML der Parameterfelder und -gruppen sowie die Live-Werte im Gruppenkopf.
// Reine Funktionen ohne DOM-Zugriff; Ereignisse und Zustand verwaltet src/app.js.
(function (root) {
  const CM = root.CM = root.CM || {};
  const esc = s => CM.esc(s), de = s => CM.de(s);
  const lies = (P, k) => CM.anlagen.lies(P, k);
  const f0 = v => CM.zahl(v, 0), f1 = v => CM.zahl(v, 1);

  /** Ein Parameterfeld. P = aktuelle Parameter, werkP = Werkseinstellung */
  function feldHtml(f, P, werkP) {
    const v = lies(P, f.key), w = lies(werkP, f.key);
    const geaendert = JSON.stringify(v) !== JSON.stringify(w);
    const hilfe = f.hilfe ? `<button class="hilfeBtn" data-hilfe aria-label="Erklärung">i</button>` : '';
    if (f.typ === 'info') return `<div class="feld"><div class="info">${esc(f.text)}</div></div>`;
    let ein;
    if (f.typ === 'zahl') {
      const einheit = f.einheit === 'bar' ? 'bar (abs.)' : f.einheit;
      // Eingabefeld type=number braucht den Dezimalpunkt
      ein = `<div class="stepper"><button data-schritt="-1" aria-label="weniger">−</button><input type="number" inputmode="decimal" step="${f.schritt}" min="${f.min}" max="${f.max}" value="${+(+v).toFixed(3)}" aria-label="${esc(f.label)}"><button data-schritt="1" aria-label="mehr">+</button><span class="einheit">${esc(einheit)}</span></div>`;
    } else if (f.typ === 'schalter') {
      ein = `<div class="schalter"><button data-wert="true" class="${v ? 'aktiv' : ''}">ein</button><button data-wert="false" class="${!v ? 'aktiv' : ''}">aus</button></div>`;
    } else if (f.typ === 'wahl') {
      ein = `<div class="schalter">${f.optionen.map(([id, t]) => `<button data-wert="${esc(id)}" class="${v === id ? 'aktiv' : ''}">${esc(t)}</button>`).join('')}</div>`;
    }
    return `<div class="feld${geaendert ? ' geaendert' : ''}" data-key="${esc(f.key)}"><div class="kopf"><label>${esc(f.label)}</label>${hilfe}</div>${ein}<div class="hilfe hidden">${esc(f.hilfe || '')}${geaendert ? ` <i>(Werk: ${typeof w === 'number' ? de(+w.toFixed(2)) : esc(w)})</i>` : ''}</div></div>`;
  }

  /** Kühlstellen derselben Art (Kreis und Ventiltyp), auf die Parameter übertragen werden können */
  const gleichartige = (def, ks) => def.kuehlstellen.filter(k => k.id !== ks.id && k.kreis === ks.kreis && k.ventil.typ === ks.ventil.typ);

  /** Eine aufklappbare Gruppe mit Werkseinstellungs- und Übertragen-Knopf */
  function gruppeHtml(g, offen, fokus, def, P, werkP) {
    const ks = g.kuehlstelle ? def.kuehlstellen.find(k => k.id === g.kuehlstelle) : null;
    const uebertragen = ks && gleichartige(def, ks).length;
    return `<details class="gruppe" data-gruppe="${esc(g.id)}"${offen ? ' open' : ''}><summary>${fokus ? '<span class="fokus">Fokus</span>' : ''}${esc(g.titel)} <span class="live" data-live="${esc(g.id)}"></span></summary>
      ${g.felder.map(f => feldHtml(f, P, werkP)).join('')}
      <div class="gruppenAktion"><button class="btn klein" data-werk="${esc(g.id)}">↺ Werkseinstellung</button>${uebertragen ? `<button class="btn klein" data-uebertrage="${esc(ks.id)}">⇉ auf ${uebertragen} gleichartige übertragen</button>` : ''}</div></details>`;
  }

  /** Gruppen sortiert: Fokusgruppen des Einsatzes zuerst (in ihrer Reihenfolge), dann der Rest */
  function sortiere(gs, fokus = []) {
    return [...gs.filter(g => fokus.includes(g.id)).sort((a, b) => fokus.indexOf(a.id) - fokus.indexOf(b.id)), ...gs.filter(g => !fokus.includes(g.id))];
  }

  /** Kurztext mit Live-Werten im Kopf einer Gruppe */
  function liveText(id, z, fmtP) {
    const kr = id.startsWith('kreis-') ? z.kreise.find(k => 'kreis-' + k.id === id) : null;
    if (kr) return kr.regelung === 'pmd' ? `${f0(kr.y)} % · MD ${fmtP(z.hd.pMD)}` : `t₀ ${f1(kr.t0)} °C${kr.schOff > 0.05 ? ` (+${f1(kr.schOff)} K)` : ''} · ${f0(kr.y)} %${kr.ab ? ` · Niveau ${f0(kr.ab.lvl * 100)} %` : ''}`;
    if (id.startsWith('ks-')) { const k = z.ks.find(x => 'ks-' + x.id === id); if (z.kreise.find(x => x.id === k.kreis).ab) return `Luft ${f1(k.tLuft)} °C · ${k.abtau ? 'Abtauung' : k.anf ? f0(k.q) + ' kW' : 'aus'}`; return k.art === 'wasser' ? `Vorlauf ${f1(k.tVor)} °C · Üh ${f1(k.sh)} K` : `Luft ${f1(k.tLuft)} °C · Üh ${k.anf && !k.abtau ? f1(k.sh) + ' K' : '–'}`; }
    if (id === 'hd') return `t꜀ ${f1(z.hd.tc)} °C · Soll ${f1(z.hd.tcSoll)} °C`;
    if (id === 'gk') return `${f1(z.hd.tGK)} °C · Lüfter ${f0(z.hd.n)} %${z.hd.adia ? ` · Matten nass, ${f0(z.wasser)} l/h` : ''}`;
    if (id === 'ej') return z.hd.ejAn ? `saugt ${f0(z.hd.omega * 100)} % des Treibstroms an` : 'aus';
    if (id === 'system') return z.fernOffen === false ? 'gesperrt' : 'offen';
    if (id === 'hpv') return `${fmtP(z.hd.pHD)} · Soll ${fmtP(z.hd.pSoll)}`;
    if (id === 'mdv') return `${fmtP(z.hd.pMD)} · MDV ${f0(z.hd.uMDV)} %`;
    if (id === 'wrg') return `${f0(z.hd.qWRG)} von ${f0(z.hd.qHeiz)} kW`;
    return '';
  }

  /** Auf eine Zahl im zulässigen Bereich und Raster bringen; null bei ungültiger Eingabe */
  function rasterWert(f, roh) {
    if (f.typ !== 'zahl') return roh;
    const v = +(Math.round(Math.min(f.max, Math.max(f.min, +roh)) / f.schritt) * f.schritt).toFixed(4);
    return Number.isFinite(v) ? v : null;
  }

  CM.uiRegler = { feldHtml, gruppeHtml, sortiere, liveText, rasterWert, gleichartige };
})(typeof globalThis !== 'undefined' ? globalThis : this);
