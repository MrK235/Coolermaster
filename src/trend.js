// Live-Trends als gestapelte Kleinbilder (eine Zeitachse, je Diagramm eine Einheit, max. 4 Reihen).
(function (root) {
  const CM = root.CM = root.CM || {};

  const FARBEN = ['#338ced', '#e76624', '#00a888', '#d28e05'];
  const SOLL = '#a9bcc2', GRENZE = '#dc3c3d';
  const RASTER = '#1f333c', ACHSE = '#64808a', TEXT = '#e8f0f2', TEXT2 = '#93a9b0', FLAECHE = '#0c171c';
  const H_PANEL = 118, KOPF = 22, LINKS = 40, RECHTS = 10, UNTEN = 22;
  const MIN_SPANNE = { '°C': 4, K: 4, bar: 2, kW: 2, '%': 100 };

  const fmtZeit = s => { const m = Math.round(s / 60), h = Math.floor(m / 60) % 24; return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  function schoeneTicks(lo, hi, n) {
    const roh = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(roh))), f = roh / p;
    const s = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
    const t = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) t.push(+v.toFixed(6));
    return { t, s };
  }

  function erstelle(canvas, flaeche, info) {
    const ctx = canvas.getContext('2d');
    let sim = null, panels = [], fenster = 'tag', cursorX = null, cursorTimer = null, wandle = (v) => v;
    let breite = 0;

    function setze(s, p, opt = {}) { sim = s; panels = p; if (opt.wandleDruck) wandle = opt.wandleDruck; groesse(); zeichne(); }
    function setzeFenster(f) { fenster = f; zeichne(); }

    function groesse() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      breite = flaeche.clientWidth || 360;
      const hoehe = panels.length * H_PANEL + UNTEN;
      canvas.style.height = hoehe + 'px';
      canvas.width = Math.round(breite * dpr); canvas.height = Math.round(hoehe * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function zeitBereich() {
      const z = sim.trend.zeit, n = sim.trend.n;
      const tEnde = fenster === 'tag' ? sim.tEnde : Math.max(sim.tStart + 7200, n ? z[n - 1] : sim.tStart);
      const tAnf = fenster === 'tag' ? sim.tStart : tEnde - 7200;
      return [tAnf, tEnde];
    }

    function wert(panel, reihe, i) {
      const k = reihe.k; if (!k) return NaN;
      const v = k.daten[i];
      return panel.einheit === 'bar' ? wandle(v) : v;
    }

    function zeichne() {
      if (!sim || !panels.length) return;
      if ((flaeche.clientWidth || 360) !== breite) groesse();
      const W = breite, z = sim.trend.zeit, n = sim.trend.n;
      const [tA, tE] = zeitBereich();
      const xVon = t => LINKS + (t - tA) / (tE - tA) * (W - LINKS - RECHTS);
      ctx.fillStyle = FLAECHE; ctx.fillRect(0, 0, W, panels.length * H_PANEL + UNTEN);
      // Indexbereich
      let i0 = 0; while (i0 < n && z[i0] < tA) i0++;
      const iC = cursorX != null ? indexBei(cursorX, xVon, i0, n) : null;

      panels.forEach((p, pi) => {
        const y0 = pi * H_PANEL, top = y0 + KOPF, bot = y0 + H_PANEL - 8;
        for (const r of p.reihen) r.k = r.k || sim.trend.kanaele.find(k => k.id === r.kanal);
        // Wertebereich
        let lo = Infinity, hi = -Infinity;
        for (const r of p.reihen) for (let i = i0; i < n; i++) { const v = wert(p, r, i); if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        for (const g of p.grenzen || []) { const v = p.einheit === 'bar' ? wandle(g.wert) : g.wert; if (g.zeigen !== false && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
        if (p.fest) { lo = p.fest[0]; hi = p.fest[1]; }
        if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
        const minS = MIN_SPANNE[p.einheit] ?? 1;
        if (!p.fest && hi - lo < minS) { const m = (hi + lo) / 2; lo = m - minS / 2; hi = m + minS / 2; }
        if (!p.fest) { const r = (hi - lo) * 0.08; lo -= r; hi += r; }
        const yVon = v => bot - (v - lo) / (hi - lo) * (bot - top);

        // Raster und Achse
        ctx.font = '10px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
        const { t: ticks } = schoeneTicks(lo, hi, 3);
        for (const v of ticks) {
          const y = yVon(v); if (y < top - 1 || y > bot + 1) continue;
          ctx.strokeStyle = RASTER; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(LINKS, Math.round(y) + .5); ctx.lineTo(W - RECHTS, Math.round(y) + .5); ctx.stroke();
          ctx.fillStyle = ACHSE; ctx.fillText(+v.toFixed(2), LINKS - 5, y);
        }
        // Kopf: Titel + Legende mit aktuellem Wert (Direktbeschriftung)
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = TEXT;
        const einh = p.einheit === 'bar' && wandle(2) !== 2 ? 'bar(ü)' : p.einheit;
        let x = 8; ctx.fillText(`${p.titel} [${einh}]`, x, y0 + 15); x += ctx.measureText(`${p.titel} [${einh}]`).width + 10;
        ctx.font = '11px system-ui, sans-serif';
        const iWert = iC != null ? iC : n - 1;
        p.reihen.forEach((r, ri) => {
          if (r.art === 'soll' && p.reihen.length > 3) return;
          const v = iWert >= 0 ? wert(p, r, iWert) : NaN;
          const txt = `${r.label} ${Number.isFinite(v) ? v.toFixed(p.dez ?? 1) : '–'}`;
          const w = ctx.measureText(txt).width + 18;
          if (x + w > W - 4) return;
          farbstrich(r, ri, x, y0 + 11);
          ctx.fillStyle = TEXT2; ctx.fillText(txt, x + 15, y0 + 15); x += w;
        });

        // Grenzen
        for (const g of p.grenzen || []) {
          const v = p.einheit === 'bar' ? wandle(g.wert) : g.wert; if (!Number.isFinite(v)) continue;
          const y = yVon(v); if (y < top || y > bot) continue;
          ctx.strokeStyle = g.farbe || GRENZE; ctx.setLineDash([2, 3]); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(LINKS, y); ctx.lineTo(W - RECHTS, y); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = g.farbe || GRENZE; ctx.font = '9.5px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(g.label, W - RECHTS - 2, y - 3); ctx.textAlign = 'left';
        }
        // Reihen
        ctx.save(); ctx.beginPath(); ctx.rect(LINKS, top - 2, W - LINKS - RECHTS, bot - top + 4); ctx.clip();
        p.reihen.forEach((r, ri) => {
          ctx.strokeStyle = r.art === 'soll' ? SOLL : r.farbe || FARBEN[r.slot ?? ri] ;
          ctx.lineWidth = r.art === 'soll' ? 1.3 : 2;
          ctx.setLineDash(r.art === 'soll' ? [5, 4] : r.art === 'punkt' ? [1.5, 3] : []);
          ctx.beginPath();
          let auf = false, px = -1, mn = 0, mx = 0, last = 0;
          const flush = () => { if (px < 0) return; const ya = yVon(mn), yb = yVon(mx); if (!auf) { ctx.moveTo(px, yVon(last)); auf = true; } ctx.lineTo(px, ya); if (yb !== ya) ctx.lineTo(px, yb); ctx.lineTo(px, yVon(last)); };
          for (let i = i0; i < n; i++) {
            const v = wert(p, r, i);
            if (!Number.isFinite(v)) { flush(); px = -1; auf = false; continue; }
            const xx = Math.round(xVon(z[i]));
            if (xx !== px) { flush(); px = xx; mn = mx = v; } else { mn = Math.min(mn, v); mx = Math.max(mx, v); }
            last = v;
          }
          flush(); ctx.stroke(); ctx.setLineDash([]);
        });
        ctx.restore();
        // Trennlinie
        ctx.strokeStyle = '#2a434d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y0 + H_PANEL - .5); ctx.lineTo(W, y0 + H_PANEL - .5); ctx.stroke();
      });

      // Zeitachse
      const yA = panels.length * H_PANEL;
      ctx.fillStyle = ACHSE; ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const schritt = fenster === 'tag' ? ((tE - tA) > 13 * 3600 ? 4 * 3600 : 2 * 3600) : 1800;
      for (let t = Math.ceil(tA / schritt) * schritt; t <= tE; t += schritt) {
        const xx = xVon(t);
        ctx.strokeStyle = RASTER; ctx.beginPath(); ctx.moveTo(Math.round(xx) + .5, 0); ctx.lineTo(Math.round(xx) + .5, yA); ctx.stroke();
        ctx.fillText(fmtZeit(t), xx, yA + 5);
      }
      // Jetzt-Marke
      if (n) { const xn = xVon(z[n - 1]); ctx.fillStyle = 'rgba(56,191,224,.08)'; ctx.fillRect(xn, 0, W - RECHTS - xn, yA); }
      // Cursor
      if (iC != null) {
        const xc = Math.round(xVon(z[iC])) + .5;
        ctx.strokeStyle = TEXT; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xc, 0); ctx.lineTo(xc, yA); ctx.stroke();
        zeigeInfo(iC);
      }
    }

    function farbstrich(r, ri, x, y) {
      ctx.strokeStyle = r.art === 'soll' ? SOLL : r.farbe || FARBEN[r.slot ?? ri]; ctx.lineWidth = 2.5;
      ctx.setLineDash(r.art === 'soll' ? [4, 2] : r.art === 'punkt' ? [1.5, 2] : []);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 11, y); ctx.stroke(); ctx.setLineDash([]);
    }

    function indexBei(cx, xVon, i0, n) {
      const z = sim.trend.zeit; let best = null, d = Infinity;
      for (let i = i0; i < n; i++) { const dd = Math.abs(xVon(z[i]) - cx); if (dd < d) { d = dd; best = i; } }
      return best;
    }

    function zeigeInfo(i) {
      const z = sim.trend.zeit;
      let html = `<div class="kopf">${fmtZeit(z[i])} Uhr</div>`;
      for (const p of panels) {
        const teile = p.reihen.map((r, ri) => { const v = wert(p, r, i); return Number.isFinite(v) ? `${r.label} <b>${v.toFixed(p.dez ?? 1)}</b>` : null; }).filter(Boolean);
        if (teile.length) html += `<div class="zeile"><span>${p.titel}</span>${teile.join(' · ')}</div>`;
      }
      info.innerHTML = html; info.classList.remove('hidden');
    }

    // Touch-Cursor
    const lage = e => { const r = canvas.getBoundingClientRect(); return e.clientX - r.left; };
    let ziehen = false, startX = 0, startY = 0;
    canvas.addEventListener('pointerdown', e => { ziehen = true; startX = e.clientX; startY = e.clientY; cursorX = lage(e); clearTimeout(cursorTimer); zeichne(); });
    canvas.addEventListener('pointermove', e => { if (!ziehen) return; if (Math.abs(e.clientY - startY) > 24 && Math.abs(e.clientX - startX) < 12) { ende(); return; } cursorX = lage(e); zeichne(); });
    const ende = () => { ziehen = false; clearTimeout(cursorTimer); cursorTimer = setTimeout(() => { cursorX = null; info.classList.add('hidden'); zeichne(); }, 2500); };
    canvas.addEventListener('pointerup', ende); canvas.addEventListener('pointercancel', ende);
    window.addEventListener('resize', () => { if (sim) { groesse(); zeichne(); } });

    return { setze, zeichne, setzeFenster, get fenster() { return fenster; } };
  }

  CM.trend = { erstelle, FARBEN, fmtZeit };
})(typeof globalThis !== 'undefined' ? globalThis : this);
