// log p,h-Diagramm mit Nassdampfgebiet aus den CoolProp-Tabellen, Isothermen und dem aktuellen Kreisprozess.
(function (root) {
  const CM = root.CM = root.CM || {};
  const FL = '#0c171c', RASTER = '#1f333c', ACHSE = '#64808a', TEXT = '#e8f0f2', TEXT2 = '#93a9b0';
  const FARBE = { MT: '#338ced', NK: '#338ced', TK: '#338ced', KW: '#338ced', LT: '#9887ef', PV: '#00a888' };

  function erstelle(canvas, info, opt) {
    const ctx = canvas.getContext('2d');
    let S = null, kreis = null, pOpt = null, auswahl = null, W = 0, H = 0, achsen = null, iso = null;

    function setzeStoff(stoff) { S = stoff; iso = null; achsen = null; }
    function setze(k, extra = {}) { kreis = k; pOpt = extra.pOpt ?? null; zeichne(); }

    function bereiche() {
      const g = S.glocke();
      const hMin = Math.min(...g.map(r => r.hl)) - 15;
      const co2 = S.name === 'R744';
      const nh3 = S.name === 'R717';
      const pMin = co2 ? 6 : nh3 ? 0.5 : Math.max(0.4, g[0].pl * 0.9), pMax = co2 ? 130 : nh3 ? 40 : S.pKrit * 0.75;
      const hMax = co2 ? 540 : Math.max(...g.map(r => r.hv)) + (nh3 ? 330 : 90);
      return { g, hMin, hMax, pMin, pMax, co2 };
    }

    function isothermen(a) {
      const linien = [];
      const liste = a.co2 ? [-40, -20, 0, 20, 40, 60, 80, 100, 120] : [-40, -20, 0, 20, 40, 60, 80, 100];
      for (const t of liste) {
        const pts = [];
        for (let i = 0; i <= 60; i++) {
          const p = a.pMin * Math.pow(a.pMax / a.pMin, i / 60);
          let h;
          if (t < S.tKrit - 0.3 && t >= S.tMinSat) {
            const ps = S.pTau(t), pb = S.pSiede(t);
            if (p > pb) h = S.hFl(p, t); else if (p < ps) h = S.hDampf(p, t); else continue;
          } else if (t >= S.tKrit) {
            h = p >= S.pKrit && t <= 60 ? S.hFl(p, t) : S.hDampf(p, t);
          } else continue;
          if (Number.isFinite(h)) pts.push([h, p]);
        }
        if (t < S.tKrit - 0.3 && t >= S.tMinSat) { // waagerechter Abschnitt im Nassdampfgebiet
          const ps = S.pTau(t), pb = S.pSiede(t);
          pts.push([S.hl(pb), pb], [S.hv(ps), ps]);
          pts.sort((x, y) => y[1] - x[1] || x[0] - y[0]);
        }
        linien.push({ t, pts });
      }
      return linien;
    }

    function groesse() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const r = canvas.getBoundingClientRect();
      W = r.width || 360; H = r.height || 400;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function zeichne() {
      if (!S) return;
      const r = canvas.getBoundingClientRect();
      if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) groesse();
      if (W < 50 || H < 50) return;
      const a = achsen || (achsen = bereiche());
      if (!iso) iso = isothermen(a);
      const L = 46, R = 12, T = 12, B = 30;
      const x = h => L + (h - a.hMin) / (a.hMax - a.hMin) * (W - L - R);
      const y = p => T + (1 - Math.log(p / a.pMin) / Math.log(a.pMax / a.pMin)) * (H - T - B);
      ctx.fillStyle = FL; ctx.fillRect(0, 0, W, H);
      // Raster: Druck (logarithmisch) und Enthalpie
      ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = ACHSE; ctx.strokeStyle = RASTER; ctx.lineWidth = 1;
      const pTicks = [0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 70, 100, 130].filter(p => p >= a.pMin && p <= a.pMax);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (const p of pTicks) { const yy = Math.round(y(p)) + .5; ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(W - R, yy); ctx.stroke(); ctx.fillText(CM.de(opt.fmtPAchse(p)), L - 4, yy); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const hs = a.hMax - a.hMin > 900 ? 250 : 50;
      for (let h = Math.ceil(a.hMin / hs) * hs; h <= a.hMax; h += hs) { const xx = Math.round(x(h)) + .5; ctx.beginPath(); ctx.moveTo(xx, T); ctx.lineTo(xx, H - B); ctx.stroke(); ctx.fillText(h, xx, H - B + 4); }
      ctx.fillStyle = TEXT2; ctx.fillText('h in kJ/kg', (L + W - R) / 2, H - 13);
      ctx.save(); ctx.translate(11, (T + H - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(opt.druckEinheit(), 0, -5); ctx.restore();

      ctx.save(); ctx.beginPath(); ctx.rect(L, T, W - L - R, H - T - B); ctx.clip();
      // Isothermen
      ctx.strokeStyle = '#2b4650'; ctx.lineWidth = 1; ctx.fillStyle = '#4e6a73'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.font = '9.5px system-ui, sans-serif';
      for (const l of iso) {
        if (l.pts.length < 2) continue;
        ctx.beginPath(); l.pts.forEach(([h, p], i) => i ? ctx.lineTo(x(h), y(p)) : ctx.moveTo(x(h), y(p))); ctx.stroke();
        // Beschriftung am Taupunkt (unterkritisch) bzw. am oberen Ende (überkritisch) – so liegen die Texte nicht übereinander
        let lx, ly;
        if (l.t < S.tKrit - 0.3 && l.t >= S.tMinSat) { const ps = S.pTau(l.t); lx = x(S.hv(ps)) + 3; ly = y(ps) - 2; }
        else { const top = l.pts.reduce((m, q) => q[1] > m[1] ? q : m, l.pts[0]); lx = x(top[0]) + 3; ly = y(top[1]) + 11; }
        if (lx < W - R - 30 && ly > T + 10 && ly < H - B - 2) ctx.fillText(`${l.t} °C`, lx, ly);
      }
      // Nassdampfgebiet
      ctx.beginPath();
      a.g.forEach((q, i) => i ? ctx.lineTo(x(q.hl), y(q.pl)) : ctx.moveTo(x(q.hl), y(q.pl)));
      for (let i = a.g.length - 1; i >= 0; i--) ctx.lineTo(x(a.g[i].hv), y(a.g[i].pv));
      ctx.closePath(); ctx.fillStyle = 'rgba(56,191,224,.07)'; ctx.fill(); ctx.strokeStyle = '#93a9b0'; ctx.lineWidth = 1.6; ctx.stroke();
      // Kritischer Punkt
      const top = a.g[a.g.length - 1];
      const kx = x((top.hl + top.hv) / 2), ky = y(S.pKrit);
      ctx.fillStyle = TEXT; ctx.beginPath(); ctx.arc(kx, ky, 3, 0, 7); ctx.fill();
      ctx.fillStyle = TEXT2; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(`K ${CM.zahl(S.tKrit, 1)} °C`, kx + 5, ky - 2);
      // optimaler Hochdruck
      if (pOpt) {
        ctx.strokeStyle = '#d28e05'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(L, y(pOpt)); ctx.lineTo(W - R, y(pOpt)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#d28e05'; ctx.textAlign = 'right'; ctx.fillText('HD optimal', W - R - 3, y(pOpt) - 3);
      }
      // Kreisprozess
      if (kreis) {
        const P = Object.fromEntries(kreis.punkte.map(q => [q.id, q]));
        const farbe = id => FARBE[id.slice(0, 2)] || (id.startsWith('PV') ? FARBE.PV : FARBE.MT);
        for (const [a1, b1, name] of kreis.linien) {
          const p1 = P[a1], p2 = P[b1]; if (!p1 || !p2) continue;
          const c = /LT/.test(name) || a1.startsWith('LT') ? FARBE.LT : /PV|Parallel/.test(name) ? FARBE.PV : /Verdichter|Druckgas/.test(name) ? '#e76624' : FARBE.MT;
          ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x(p1.h), y(p1.p)); ctx.lineTo(x(p2.h), y(p2.p)); ctx.stroke();
        }
        for (const q of kreis.punkte) {
          if (!Number.isFinite(q.h) || !Number.isFinite(q.p)) continue;
          const xx = x(q.h), yy = y(q.p);
          ctx.fillStyle = FL; ctx.beginPath(); ctx.arc(xx, yy, 6, 0, 7); ctx.fill();
          ctx.fillStyle = q.id === auswahl ? '#fff' : farbe(q.id); ctx.beginPath(); ctx.arc(xx, yy, 4, 0, 7); ctx.fill();
        }
      }
      ctx.restore();
      if (auswahl && kreis) { const q = kreis.punkte.find(p => p.id === auswahl); if (q) zeigeInfo(q); }
    }

    function zeigeInfo(q) {
      const z = S.ph(q.p, q.h);
      const zus = z.x != null && z.x > 0 && z.x < 1 ? `Dampfgehalt ${(z.x * 100).toFixed(0)} %` : z.ueberhitzung != null ? `Überhitzung ${z.ueberhitzung.toFixed(1)} K` : z.unterkuehlung != null ? `Unterkühlung ${z.unterkuehlung.toFixed(1)} K` : z.ueberkritisch ? 'überkritisch' : '';
      info.innerHTML = CM.de(`<b>${q.name}</b> · ${opt.fmtP(q.p)} · h ${q.h.toFixed(0)} kJ/kg · t ${z.t.toFixed(1)} °C ${zus ? '· ' + zus : ''}`);
    }

    canvas.addEventListener('pointerdown', e => {
      if (!kreis || !achsen) return;
      const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const a = achsen, L = 46, R = 12, T = 12, B = 30;
      const x = h => L + (h - a.hMin) / (a.hMax - a.hMin) * (W - L - R);
      const y = p => T + (1 - Math.log(p / a.pMin) / Math.log(a.pMax / a.pMin)) * (H - T - B);
      let best = null, d = 30;
      for (const q of kreis.punkte) { const dd = Math.hypot(x(q.h) - mx, y(q.p) - my); if (dd < d) { d = dd; best = q; } }
      auswahl = best ? best.id : null; if (!best) info.innerHTML = opt.hinweis || ''; zeichne();
    });
    window.addEventListener('resize', () => { W = 0; zeichne(); });

    return { setzeStoff, setze, zeichne, neu: () => { auswahl = null; achsen = null; iso = null; } };
  }

  CM.diagramm = { erstelle };
})(typeof globalThis !== 'undefined' ? globalThis : this);
