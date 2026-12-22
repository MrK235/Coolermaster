// Stoffwerte aus den CoolProp-Tabellen (data/stoffdaten.js): Interpolation, keine Faustformeln.
// Einheiten: bar absolut, °C, kJ/kg, kJ/(kg·K), kg/m³.
(function (root) {
  const CM = root.CM = root.CM || {};
  const cache = {};

  /** Index + Anteil in einer aufsteigenden Liste (binäre Suche, an den Rändern geklemmt) */
  function such(liste, x) {
    const n = liste.length;
    if (!(x > liste[0])) return [0, 0];
    if (x >= liste[n - 1]) return [n - 2, 1];
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (liste[m] <= x) a = m; else b = m; }
    return [a, (x - liste[a]) / (liste[b] - liste[a])];
  }

  function erstelle(name) {
    const D = CM.STOFFDATEN && CM.STOFFDATEN.medien[name];
    if (!D) throw new Error('Kältemittel unbekannt: ' + name);
    const sat = D.sat;
    const spalte = k => sat.map(r => r[k]);
    const T = spalte(0), PS = spalte(1), PT = spalte(2), HL = spalte(3), HV = spalte(4), RL = spalte(5), RV = spalte(6), SV = spalte(7);
    const lnP = D.p.map(Math.log);
    const [dt0, dt1, dts] = D.dampfT, [ft0, ft1, fts] = D.flT;
    const nD = Math.round((dt1 - dt0) / dts) + 1, nF = Math.round((ft1 - ft0) / fts) + 1;
    const tMinSat = T[0], tMaxSat = T[T.length - 1], pKrit = D.pKrit, tKrit = D.tKrit;

    const lin = (xs, ys, x) => { const [i, f] = such(xs, x); return ys[i] + (ys[i + 1] - ys[i]) * f; };
    // Sättigung über die Temperatur
    const pTau = t => lin(T, PT, t), pSiede = t => lin(T, PS, t);
    // Sättigung über den Druck (Taulinie für Dampf, Siedelinie für Flüssigkeit)
    const tTau = p => lin(PT, T, p), tSiede = p => lin(PS, T, p);
    const hv = p => lin(PT, HV, p), hl = p => lin(PS, HL, p);
    const rhoV = p => lin(PT, RV, p), rhoL = p => lin(PS, RL, p), sv = p => lin(PT, SV, p);

    function gitter(tab, t0, ts, n, p, t) {
      const [i, fp] = such(lnP, Math.log(Math.max(1e-3, p)));
      let x = (t - t0) / ts; x = Math.max(0, Math.min(n - 1.000001, x));
      const j = Math.floor(x), ft = x - j;
      const a = tab[i], b = tab[i + 1];
      const v00 = a[j], v01 = a[j + 1], v10 = b[j], v11 = b[j + 1];
      return (v00 * (1 - ft) + v01 * ft) * (1 - fp) + (v10 * (1 - ft) + v11 * ft) * fp;
    }
    /** Überhitzter Dampf bzw. überkritisches Gas: Temperatur unterhalb der Taulinie wird geklemmt */
    const hDampf = (p, t) => gitter(D.dampf.h, dt0, dts, nD, p, t);
    const sDampf = (p, t) => gitter(D.dampf.s, dt0, dts, nD, p, t);
    const rhoDampf = (p, t) => gitter(D.dampf.rho, dt0, dts, nD, p, t);
    /** Unterkühlte Flüssigkeit bzw. überkritisches Fluid (Gaskühleraustritt) */
    const hFl = (p, t) => gitter(D.fl.h, ft0, fts, nF, p, t);
    const rhoFl = (p, t) => gitter(D.fl.rho, ft0, fts, nF, p, t);

    /** Temperatur zu einer Enthalpie bzw. Entropie im Gasgebiet (Intervallhalbierung, Größe steigt mit t) */
    function tVon(fn, p, ziel, lo = dt0, hi = dt1) {
      if (fn(p, hi) < ziel) return hi;
      if (fn(p, lo) > ziel) return lo;
      for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (fn(p, m) < ziel) lo = m; else hi = m; if (hi - lo < 0.01) break; }
      return (lo + hi) / 2;
    }
    /**
     * Umkehrung der Gastabelle: Temperatur, bei der die Größe (h oder s) bei Druck p den Zielwert hat.
     * Sucht das Gitterintervall und interpoliert darin linear – das ist genau die Umkehrfunktion von gitter()
     * und ein Vielfaches schneller als eine Intervallhalbierung (wird je Zeitschritt mehrfach gebraucht).
     */
    function tGas(tab, p, ziel, lo) {
      const [i, f] = such(lnP, Math.log(Math.max(1e-3, p)));
      const a = tab[i], b = tab[i + 1], w = j => a[j] * (1 - f) + b[j] * f;
      if (w(nD - 1) <= ziel) return dt1;
      let u = Math.max(0, Math.floor((lo - dt0) / dts)), o = nD - 1;
      if (w(u) >= ziel) return lo;
      while (o - u > 1) { const m = (u + o) >> 1; if (w(m) < ziel) u = m; else o = m; }
      const wu = w(u), wo = w(o);
      return Math.max(lo, dt0 + (u + (ziel - wu) / Math.max(1e-9, wo - wu)) * dts);
    }
    const tDampfVonH = (p, h) => tGas(D.dampf.h, p, h, p < pKrit ? tTau(p) : dt0);

    /** Zustand bei Druck p und Enthalpie h: Temperatur, Dampfgehalt, Dichte */
    function ph(p, h) {
      if (p >= pKrit) {
        // überkritisch: Flüssigkeitsseite bis 60 °C, darüber Gastabelle
        const hGrenze = hFl(p, ft1);
        if (h <= hGrenze) { const t = tVon(hFl, p, h, ft0, ft1); return { t, x: null, rho: rhoFl(p, t), ueberkritisch: true }; }
        const t = tDampfVonH(p, h); return { t, x: null, rho: rhoDampf(p, t), ueberkritisch: true };
      }
      const l = hl(p), v = hv(p);
      if (h <= l) { const t = tVon(hFl, p, h, ft0, Math.min(ft1, tSiede(p))); return { t, x: 0, rho: rhoFl(p, t), unterkuehlung: tSiede(p) - t }; }
      if (h >= v) { const t = tDampfVonH(p, h); return { t, x: 1, rho: rhoDampf(p, t), ueberhitzung: t - tTau(p) }; }
      const x = (h - l) / (v - l), ts = tSiede(p), tt = tTau(p);
      const rho = 1 / ((1 - x) / rhoL(p) + x / rhoV(p));
      return { t: ts + (tt - ts) * x, x, rho };
    }

    /**
     * Verdichtung von (p1, t1) auf p2 mit isentropem Gütegrad eta.
     * Rückgabe: Enthalpien, Druckgastemperatur, isentrope Arbeit.
     */
    function verdichte(p1, t1, p2, eta) {
      const tt = p1 < pKrit ? Math.max(t1, tTau(p1)) : t1;
      const h1 = hDampf(p1, tt), s1 = sDampf(p1, tt);
      const t2s = tGas(D.dampf.s, p2, s1, p2 < pKrit ? tTau(p2) : dt0);
      const h2s = hDampf(p2, t2s);
      const h2 = h1 + (h2s - h1) / eta;
      return { h1, h2s, h2, t2: tDampfVonH(p2, h2) };
    }

    /** Isentrope Expansionsarbeit (kJ/kg) vom Gaskühleraustritt (p, t) auf den Druck pm – nur R744, für den Ejektor */
    function expArbeit(p, t, pm) {
      const E = D.exp; if (!E) return 0;
      const [i, a] = such(E.p, p), [j, b] = such(E.t, t), [k, c] = such(E.pm, pm);
      const q = (ii, jj) => E.w[ii][jj][k] * (1 - c) + E.w[ii][jj][k + 1] * c;
      return (q(i, j) * (1 - b) + q(i, j + 1) * b) * (1 - a) + (q(i + 1, j) * (1 - b) + q(i + 1, j + 1) * b) * a;
    }

    /** Verdampfungstemperatur am Taupunkt, Glide am Verdampfereintritt (zeotrope Gemische) */
    const glide = p => p < pKrit ? Math.max(0, tTau(p) - tSiede(p)) : 0;

    return { name, anzeige: D.name, gwp: D.gwp, tKrit, pKrit, tMinSat, tMaxSat,
      pTau, pSiede, tTau, tSiede, hv, hl, rhoV, rhoL, sv, hDampf, sDampf, rhoDampf, hFl, rhoFl, ph, verdichte, tDampfVonH, glide, expArbeit,
      glocke: () => sat.map(r => ({ t: r[0], pl: r[1], pv: r[2], hl: r[3], hv: r[4] })) };
  }

  CM.stoff = name => cache[name] || (cache[name] = erstelle(name));
})(typeof globalThis !== 'undefined' ? globalThis : this);
