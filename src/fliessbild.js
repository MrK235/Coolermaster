// R&I-Fließbild (vereinfacht) mit Live-Werten. Struktur wird einmal gebaut, Werte werden je Takt aktualisiert.
// Linienfarben: Druckgas/Hochdruck orange, Flüssigkeit gelb, Saugleitung NK/MT blau, TK/LT violett, Mitteldruck grün.
(function (root) {
  const CM = root.CM = root.CM || {};
  const f1 = v => Number.isFinite(v) ? v.toFixed(1) : '–';
  const f0 = v => Number.isFinite(v) ? v.toFixed(0) : '–';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function erstelle(container, def, opt) {
    const fmtP = opt.fmtP, tippe = opt.tippe;
    const upd = [];             // [element-id, fn(z) -> {text?, klasse?, attr?}]
    let n = 0;
    const id = () => 'fb' + (++n);
    const teile = [];
    const add = s => teile.push(s);
    const linie = (pts, kl) => add(`<polyline class="fb-linie ${kl}" points="${pts.map(p => p.join(',')).join(' ')}"/>`);
    const text = (x, y, s, kl = 'fb-txt', anker = 'start') => add(`<text x="${x}" y="${y}" class="${kl}" text-anchor="${anker}">${esc(s)}</text>`);
    const wert = (x, y, fn, kl = 'fb-wert', anker = 'start') => { const i = id(); add(`<text id="${i}" x="${x}" y="${y}" class="${kl}" text-anchor="${anker}"></text>`); upd.push([i, z => ({ text: fn(z) })]); };
    const box = (x, y, w, h, gruppe, zustandFn) => {
      const i = id(); add(`<rect id="${i}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7" class="fb-box${gruppe ? ' tap' : ''}" ${gruppe ? `data-gruppe="${gruppe}"` : ''}/>`);
      if (zustandFn) upd.push([i, z => ({ klasse: 'fb-box tap ' + (zustandFn(z) || '') })]);
    };
    const tapFlaeche = (x, y, w, h, gruppe) => add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" class="fb-tap" data-gruppe="${gruppe}"/>`);
    const ventil = (x, y, senkrecht, gruppe) => {
      const s = 7;
      const pts = senkrecht ? `${x - s},${y - s} ${x + s},${y - s} ${x - s},${y + s} ${x + s},${y + s}` : `${x - s},${y - s} ${x - s},${y + s} ${x + s},${y - s} ${x + s},${y + s}`;
      add(`<polygon points="${pts}" class="fb-ventil"/>`);
      if (gruppe) tapFlaeche(x - 14, y - 14, 28, 28, gruppe);
    };
    const verdichterReihe = (kr, x, y, krIdx) => {
      kr.verdichter.forEach((v, i) => {
        const cx = x + i * 30, ci = id(), ti = id();
        add(`<circle id="${ci}" cx="${cx}" cy="${y}" r="10" class="fb-verd"/><path d="M${cx - 5},${y + 4} L${cx + 5},${y} L${cx - 5},${y - 4}" fill="none" stroke="#93a9b0" stroke-width="1.2"/>`);
        add(`<text id="${ti}" x="${cx}" y="${y + 21}" class="fb-klein" text-anchor="middle"></text>`);
        upd.push([ci, z => { const vd = z.kreise[krIdx].verd[i]; return { klasse: 'fb-verd' + (vd.gesperrt ? ' gesperrt' : vd.an ? ' an' : '') }; }]);
        upd.push([ti, z => { const vd = z.kreise[krIdx].verd[i]; return { text: vd.gesperrt ? 'Störung' : vd.an ? (vd.fu ? f0(vd.f) + ' Hz' : 'ein') : 'aus' }; }]);
      });
    };
    const kreisBox = (kr, krIdx, x, y, w, h) => {
      box(x, y, w, h, 'kreis-' + kr.id, z => { const k = z.kreise[krIdx]; return k.nd || k.verd.some(v => v.gesperrt) ? 'alarm' : k.wet ? 'warn' : ''; });
      text(x + 8, y + 13, kr.regelung === 'pmd' ? 'Parallel (PB)' : `Verbund ${kr.id}`, 'fb-titel');
      if (kr.regelung === 'pmd') {
        wert(x + 8, y + 27, z => `${f0(z.kreise[krIdx].y)} %`);
      } else {
        wert(x + 8, y + 27, z => { const k = z.kreise[krIdx]; return `t₀ ${f1(k.t0)} °C · ${fmtP(k.p0)}`; });
        wert(x + 8, y + 40, z => { const k = z.kreise[krIdx]; return `${f0(k.y)} % · td ${f0(k.t2)} °C · Üh ${f1(k.sh1)} K`; }, 'fb-klein');
      }
      verdichterReihe(kr, x + 18 + (kr.regelung === 'pmd' ? 0 : 0), y + h - 24, krIdx);
    };
    const kuehlstelle = (ks, ksIdx, x, y, w, h) => {
      box(x, y, w, h, 'ks-' + ks.id, z => { const k = z.ks[ksIdx]; return k.nass ? 'warn' : ''; });
      text(x + 8, y + 14, `${ks.id} ${ks.name}`, 'fb-txt');
      const iconId = id(); add(`<text id="${iconId}" x="${x + w - 8}" y="${y + 14}" class="fb-klein" text-anchor="end"></text>`);
      upd.push([iconId, z => { const k = z.ks[ksIdx]; return { text: k.abtau ? (k.abtau === 'heizen' ? '❄→💧 Abtauen' : '💧 Abtropfen') : k.anf ? 'kühlt' : 'Soll erreicht' }; }]);
      if (ks.art === 'wasser') {
        wert(x + 8, y + 29, z => { const k = z.ks[ksIdx]; return `Vorlauf ${f1(k.tVor)} °C · Rücklauf ${f1(k.tRueck)} °C`; });
      } else {
        wert(x + 8, y + 29, z => { const k = z.ks[ksIdx]; return `Luft ${f1(k.tLuft)} °C · Ware ${f1(k.tWare)} °C`; });
      }
      wert(x + 8, y + 42, z => { const k = z.ks[ksIdx]; return `Überhitzung ${k.anf && !k.abtau ? f1(k.sh) + ' K' : '–'} · ${ks.ventil.typ === 'eev' ? 'EEV' : 'TEV'} ${f0(k.u)} % · ${f1(k.q)} kW`; }, 'fb-klein');
    };

    const W = 360;
    const co2 = def.typ === 'booster';
    let H;
    const kreisIdx = Object.fromEntries(def.kreise.map((k, i) => [k.id, i]));
    const ksIdx = Object.fromEntries(def.kuehlstellen.map((k, i) => [k.id, i]));
    const ROW = 52;

    if (!co2) {
      // ---------- HFKW/HFO/R290: Verflüssigungssatz, Verbund, Kaltwassersatz ----------
      const kr = def.kreise[0], kl = def.kreise.length;
      box(120, 26, 170, 50, 'hd', z => z.hd.gesperrt ? 'alarm' : '');
      text(128, 40, `Verflüssiger ${def.hd.name}`, 'fb-titel');
      wert(128, 55, z => `t꜀ ${f1(z.hd.tc)} °C · ${fmtP(z.hd.pc)}`);
      wert(128, 68, z => `Lüfter ${f0(z.hd.n)} % · Soll ${f1(z.hd.tcSoll)} °C`, 'fb-klein');
      // Sammler
      add(`<rect x="306" y="92" width="22" height="54" rx="10" class="fb-box"/><rect x="308" y="124" width="18" height="20" rx="8" class="fb-level"/>`);
      text(317, 158, 'Sammler', 'fb-klein', 'middle');
      // Kreise
      const yKr = 100, hKr = 74;
      def.kreise.forEach((k, i) => kreisBox(k, i, 30, yKr + i * (hKr + 10), 200, hKr));
      const yKrEnde = yKr + kl * (hKr + 10) - 10;
      // Druckgas
      linie([[130, yKr], [130, 88], [100, 88], [100, 51], [120, 51]], 'fb-hd');
      linie([[290, 51], [317, 51], [317, 92]], 'fb-hd');
      // Kühlstellen
      const yKs = yKrEnde + 40;
      def.kuehlstellen.forEach((ks, i) => {
        const y = yKs + i * ROW, yc = y + 23;
        kuehlstelle(ks, i, 40, y, 238, ROW - 8);
        linie([[317, yc], [278, yc]], 'fb-fl');
        ventil(296, yc, false, 'ks-' + ks.id);
        linie([[40, yc], [16, yc]], 'fb-saug');
      });
      const yLetzt = yKs + (def.kuehlstellen.length - 1) * ROW + 23;
      linie([[317, 146], [317, yLetzt]], 'fb-fl');
      linie([[16, yLetzt], [16, yKr + 40], [30, yKr + 40]], 'fb-saug');
      text(8, yKs - 10, 'Saugleitung', 'fb-klein');
      text(352, yKs - 10, 'Flüssigkeit', 'fb-klein', 'end');
      H = yKs + def.kuehlstellen.length * ROW + 10;
      if (def.kws) {
        text(40, H + 4, `Kälteträger: ${def.kws.traeger.name} (Gefrierpunkt ${def.kws.traeger.tFrost} °C)`, 'fb-klein');
        H += 14;
      }
    } else {
      // ---------- CO₂-Booster ----------
      const b = def.booster, wrg = b.wrg.q > 0, uk = b.uk.eps > 0, pb = def.kreise.find(k => k.id === 'PB');
      const iMT = kreisIdx.MT, iLT = kreisIdx.LT;
      // Gaskühler
      box(120, 22, 176, 50, 'gk', z => z.hd.gesperrt ? 'alarm' : '');
      text(128, 36, `Gaskühler ${def.hd.name}`, 'fb-titel');
      wert(128, 51, z => `${fmtP(z.hd.pHD)} · ${f1(z.hd.tGK)} °C ${z.hd.transkritisch ? 'transkrit.' : 'subkrit.'}`);
      wert(128, 64, z => `Lüfter ${f0(z.hd.n)} % · Soll ${fmtP(z.hd.pSoll)}`, 'fb-klein');
      // WRG
      if (wrg) {
        box(14, 22, 92, 50, 'wrg');
        text(20, 36, 'WRG', 'fb-titel');
        wert(20, 51, z => `${f0(z.hd.qWRG)} / ${f0(z.hd.qHeiz)} kW`);
        text(20, 64, 'Heizung 30 °C', 'fb-klein');
      }
      // Hochdruck-Sammelleitung
      const xMT = 80;
      if (wrg) { linie([[xMT, 96], [xMT, 84], [60, 84], [60, 72]], 'fb-hd'); linie([[106, 47], [120, 47]], 'fb-hd'); }
      else linie([[xMT, 96], [xMT, 84], [110, 84], [110, 47], [120, 47]], 'fb-hd');
      if (pb) linie([[192, 96], [192, 84], [xMT, 84]], 'fb-hd');
      // HD-Ventil, IWT, Sammler
      linie([[296, 47], [334, 47], [334, 106]], 'fb-hd');
      if (uk) { add(`<rect x="322" y="52" width="24" height="16" rx="3" class="fb-box tap" data-gruppe="uk"/>`); text(334, 63, 'IWT', 'fb-klein', 'middle'); }
      ventil(334, 84, true, 'hpv');
      wert(326, 88, z => `HPV ${f0(z.hd.uHPV)} %`, 'fb-klein', 'end');
      box(262, 106, 84, 72, 'mdv', z => z.hd.pMD > 42 ? 'alarm' : '');
      const lvId = id(); add(`<rect id="${lvId}" x="264" y="150" width="80" height="26" rx="5" class="fb-level"/>`);
      upd.push([lvId, z => { const h = Math.max(1, Math.min(68, z.hd.level * 68)); return { attr: { y: 176 - h, height: h } }; }]);
      text(270, 120, 'Sammler (MD)', 'fb-titel');
      wert(270, 135, z => fmtP(z.hd.pMD));
      wert(270, 148, z => `Stand ${f0(z.hd.level * 100)} % · x ${f0(z.hd.xFlash * 100)} %`, 'fb-klein');
      if (b.nk.q > 0) wert(270, 172, z => `Notkühlung ${z.hd.nk ? 'EIN' : 'bereit'}`, 'fb-klein');
      // Parallelverdichter
      if (pb) {
        kreisBox(pb, kreisIdx.PB, 166, 96, 72, 66);
        linie([[262, 118], [238, 118]], 'fb-md');
      }
      // MD-Ventil zur MT-Saugseite
      linie([[262, 166], [249, 166]], 'fb-md'); linie([[235, 166], [222, 166], [222, 190], [16, 190]], 'fb-saug');
      ventil(242, 166, false, 'mdv');
      wert(242, 184, z => `MDV ${f0(z.hd.uMDV)} %`, 'fb-klein', 'middle');
      // MT-Verbund
      kreisBox(def.kreise[iMT], iMT, 30, 96, 130, 78);
      linie([[16, 190], [16, 150], [30, 150]], 'fb-saug');
      // LT-Verbund (Druckgas auf MT-Saugseite)
      const yLT = 206;
      if (iLT != null) {
        kreisBox(def.kreise[iLT], iLT, 40, yLT, 130, 78);
        linie([[170, yLT + 30], [196, yLT + 30], [196, 190]], 'fb-saug');
      }
      // Kühlstellen: zuerst LT (innerer Saugstrang), dann MT (äußerer Saugstrang)
      const lt = def.kuehlstellen.filter(k => k.kreis === 'LT'), mt = def.kuehlstellen.filter(k => k.kreis !== 'LT');
      let y = yLT + 78 + 34;
      const liste = [...lt, ...mt];
      text(352, y - 10, 'Flüssigkeit vom Sammler', 'fb-klein', 'end');
      let yLTletzt = null, yMTletzt = null;
      for (const ks of liste) {
        const yc = y + 23;
        kuehlstelle(ks, ksIdx[ks.id], 44, y, 234, ROW - 8);
        linie([[322, yc], [278, yc]], 'fb-fl');
        ventil(298, yc, false, 'ks-' + ks.id);
        if (ks.kreis === 'LT') { linie([[44, yc], [28, yc]], 'fb-saugLT'); yLTletzt = yc; }
        else { linie([[44, yc], [12, yc]], 'fb-saug'); yMTletzt = yc; }
        y += ROW;
      }
      linie([[322, 178], [322, y - ROW + 23]], 'fb-fl');
      if (yLTletzt != null) linie([[28, yLTletzt], [28, yLT + 50], [40, yLT + 50]], 'fb-saugLT');
      if (yMTletzt != null) linie([[12, yMTletzt], [12, 190], [16, 190]], 'fb-saug');
      H = y + 6;
    }

    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fließbild ${esc(def.name)}">${teile.join('')}</svg>` +
      `<div class="fb-legende">${co2 ? '<span><i style="background:#e76624"></i>Hochdruck</span><span><i style="background:#00a888"></i>Mitteldruck-Gas</span><span><i style="background:#c9a227"></i>Flüssigkeit</span><span><i style="background:#338ced"></i>Saugleitung MT</span><span><i style="background:#9887ef"></i>Saugleitung LT</span>'
        : '<span><i style="background:#e76624"></i>Druckgas</span><span><i style="background:#c9a227"></i>Flüssigkeit</span><span><i style="background:#338ced"></i>Saugleitung</span>'}<span>Antippen öffnet die Regler</span></div>`;
    const svg = container.querySelector('svg');
    svg.addEventListener('click', e => { const g = e.target.closest('[data-gruppe]'); if (g) tippe(g.dataset.gruppe); });
    const els = upd.map(([i, fn]) => [svg.getElementById ? svg.getElementById(i) : container.querySelector('#' + i), fn]);

    function aktualisiere(z) {
      for (const [el, fn] of els) {
        if (!el) continue;
        const r = fn(z);
        if (r.text != null && el.textContent !== r.text) el.textContent = r.text;
        if (r.klasse != null && el.getAttribute('class') !== r.klasse) el.setAttribute('class', r.klasse);
        if (r.attr) for (const [k, v] of Object.entries(r.attr)) el.setAttribute(k, v);
      }
    }
    return { aktualisiere };
  }

  CM.fliessbild = { erstelle };
})(typeof globalThis !== 'undefined' ? globalThis : this);
