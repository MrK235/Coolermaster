// R&I-Fließbild (vereinfacht) mit Live-Werten und Animationen.
// Aufbau nach R&I-Konvention: Hochdruck (Verflüssiger/Gaskühler) oben, Verdichter mit Druck- und Saugsammler in der Mitte,
// Kühlstellen unten. Flüssigkeit läuft rechts nach unten zu den Expansionsventilen, die Saugleitungen links nach oben.
// Linienfarben: Druckgas/Hochdruck orange, Flüssigkeit gelb, Saugleitung NK/MT blau, TK/LT violett, Mitteldruck-Gas grün.
// Die Struktur wird einmal gebaut; Werte werden je Takt aktualisiert, Bewegungen laufen in einer eigenen Animationsschleife
// (Lüfter, Kolben, Scroll, Pumpe, Strömungspunkte) und stehen still, solange die Simulation pausiert.
(function (root) {
  const CM = root.CM = root.CM || {};
  const f1 = v => CM.zahl(v, 1);
  const f0 = v => CM.zahl(v, 0);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r1 = v => Math.round(v * 10) / 10;
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

  // Anzahl Lüfter auf dem Verflüssiger/Gaskühler nach Nennleistung
  const anzahlLuefter = q => q <= 15 ? 1 : q <= 40 ? 2 : q <= 130 ? 3 : 4;
  // Strömungsgeschwindigkeit der Punkte (Zyklen/s) aus einem Anteil 0…1
  const fluss = a => a > 0.01 ? 0.35 + 1.6 * Math.min(1, a) : 0;

  let instanz = 0;   // eindeutige IDs je Fließbild (Clip-Pfade, Verläufe)

  function erstelle(container, def, opt) {
    const pre = 'fb' + (++instanz) + '_';
    const fmtP = opt.fmtP, tippe = opt.tippe, laeuft = opt.laeuft || (() => true);
    const upd = [];             // [element-id, fn(z) -> {text?, klasse?, attr?}]
    const anim = [];            // { id, art, ziel(z), v, phase, … }
    let n = 0;
    const id = () => pre + (++n);
    const teile = [];
    const add = s => teile.push(s);
    const pts = p => p.map(q => q.map(r1).join(',')).join(' ');

    // ---------- Grundelemente ----------
    const text = (x, y, s, kl = 'fb-txt', anker = 'start') => add(`<text x="${r1(x)}" y="${r1(y)}" class="${kl}" text-anchor="${anker}">${esc(s)}</text>`);
    const wert = (x, y, fn, kl = 'fb-wert', anker = 'start') => { const i = id(); add(`<text id="${i}" x="${r1(x)}" y="${r1(y)}" class="${kl}" text-anchor="${anker}"></text>`); upd.push([i, z => ({ text: fn(z) })]); };
    const gruppe = (g, fn) => { add(`<g class="tap" data-gruppe="${g}">`); fn(); add('</g>'); };
    /** Rahmen einer Baugruppe; zustandFn liefert '', 'warn' oder 'alarm' */
    const rahmen = (x, y, w, h, zustandFn, kl = 'fb-box') => {
      const i = id(); add(`<rect id="${i}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${kl}"/>`);
      if (zustandFn) upd.push([i, z => ({ klasse: kl + ' ' + (zustandFn(z) || '') })]);
    };
    /** Rohrleitung mit Mantel, Farbkern und (optional) laufenden Strömungspunkten in Zeichenrichtung */
    const rohr = (p, kl, zielFn) => {
      add(`<polyline class="fb-mantel" points="${pts(p)}"/><polyline class="fb-linie ${kl}" points="${pts(p)}"/>`);
      if (zielFn) { const i = id(); add(`<polyline id="${i}" class="fb-fluss" points="${pts(p)}"/>`); anim.push({ id: i, art: 'fluss', ziel: zielFn }); }
    };
    const knoten = (x, y, kl) => add(`<circle cx="${x}" cy="${y}" r="2.6" class="fb-knoten ${kl}"/>`);

    /** Axiallüfter in Draufsicht (Verflüssiger, Gaskühler, Verdampfer) */
    const luefter = (cx, cy, r, zielFn, fluegel = 5) => {
      const i = id();
      const b = `M0,0 C${r1(r * .3)},${r1(-r * .18)} ${r1(r * .72)},${r1(-r * .42)} ${r1(r * .86)},${r1(-r * .1)} C${r1(r * .64)},${r1(r * .22)} ${r1(r * .3)},${r1(r * .16)} 0,0Z`;
      add(`<circle cx="${cx}" cy="${cy}" r="${r}" class="fb-lf-ring"/><g transform="translate(${cx} ${cy})"><g id="${i}">`);
      for (let k = 0; k < fluegel; k++) add(`<path d="${b}" transform="rotate(${k * 360 / fluegel})" class="fb-lf-blatt"/>`);
      add(`</g><circle r="${r1(r * .2)}" class="fb-lf-nabe"/></g>`);
      anim.push({ id: i, art: 'dreh', ziel: zielFn, phase: Math.random() });
    };

    /** Verdichter: Hubkolben mit Kurbeltrieb oder Scroll mit kreisender Spirale */
    const verdichter = (cx, cy, art, krIdx, i) => {
      const gi = id();
      add(`<g id="${gi}" class="fb-vd"><circle cx="${cx}" cy="${cy}" r="13" class="fb-vd-geh"/>`);
      upd.push([gi, z => { const vd = z.kreise[krIdx].verd[i]; return { klasse: 'fb-vd' + (vd.gesperrt ? ' gesperrt' : vd.an ? ' an' : '') }; }]);
      const ziel = z => { const vd = z.kreise[krIdx].verd[i]; return vd.an && !vd.gesperrt ? 1.7 * (vd.fu ? vd.f / 50 : 1) : 0; };
      if (art === 'Scroll') {
        const spirale = (dreh) => {
          const p = [];
          for (let k = 0; k <= 40; k++) { const phi = 0.6 + k / 40 * 3.1 * Math.PI, rr = 0.95 * phi; p.push([cx + rr * Math.cos(phi + dreh), cy + rr * Math.sin(phi + dreh)]); }
          return 'M' + p.map(q => q.map(r1).join(',')).join(' L');
        };
        add(`<path d="${spirale(0)}" class="fb-vd-fix"/>`);
        const si = id(); add(`<path id="${si}" d="${spirale(Math.PI)}" class="fb-vd-mov"/>`);
        anim.push({ id: si, art: 'orbit', ziel, phase: Math.random() });
      } else {
        const pi = id(), ri = id(), ki = id();
        add(`<rect x="${cx - 5}" y="${cy - 11.5}" width="10" height="12" rx="1.5" class="fb-vd-zyl"/>`);
        add(`<line id="${ri}" class="fb-vd-pleuel"/><rect id="${pi}" x="${cx - 4}" width="8" height="4.2" rx="1" class="fb-vd-kolben"/>`);
        add(`<circle cx="${cx}" cy="${cy + 5.2}" r="3.8" class="fb-vd-kurbel"/><circle id="${ki}" r="1.4" class="fb-vd-zapfen"/>`);
        anim.push({ id: pi, art: 'kolben', ri, ki, cx, cy, ziel, phase: Math.random() });
      }
      add('</g>');
    };

    /** Expansionsventil (Kühlstelle) waagerecht: EEV mit Stellmotor, TEV mit Membrankopf; Füllung zeigt den Öffnungsgrad */
    const expVentil = (x, y, typ, uFn) => {
      const s = 6.5, vi = id();
      add(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 10}" class="fb-stiel"/>`);
      if (typ === 'eev') add(`<rect x="${x - 6}" y="${y - 19}" width="12" height="10" rx="2" class="fb-antrieb"/><text x="${x}" y="${y - 11.4}" class="fb-m" text-anchor="middle">M</text>`);
      else add(`<path d="M${x - 7},${y - 10} A7,6 0 0 1 ${x + 7},${y - 10} Z" class="fb-antrieb"/>`);
      add(`<polygon points="${x - s},${y - s} ${x - s},${y + s} ${x + s},${y - s} ${x + s},${y + s}" class="fb-ventil"/>`);
      add(`<polygon id="${vi}" points="${x - s + 1.6},${y - s + 2.6} ${x - s + 1.6},${y + s - 2.6} ${x + s - 1.6},${y - s + 2.6} ${x + s - 1.6},${y + s - 2.6}" class="fb-ventil-auf"/>`);
      upd.push([vi, z => ({ attr: { 'fill-opacity': r1(0.08 + 0.9 * klemme(uFn(z) / 100, 0, 1)) } })]);
    };
    /** Regelventil senkrecht (HD-Ventil, MD-Ventil) mit Stellmotor links */
    const regelVentil = (x, y, uFn, kl) => {
      const s = 6.5, vi = id();
      add(`<line x1="${x}" y1="${y}" x2="${x - 11}" y2="${y}" class="fb-stiel"/><rect x="${x - 21}" y="${y - 6}" width="11" height="12" rx="2" class="fb-antrieb"/><text x="${x - 15.5}" y="${y + 2.6}" class="fb-m" text-anchor="middle">M</text>`);
      add(`<polygon points="${x - s},${y - s} ${x + s},${y - s} ${x - s},${y + s} ${x + s},${y + s}" class="fb-ventil"/>`);
      add(`<polygon id="${vi}" points="${x - s + 2.6},${y - s + 1.6} ${x + s - 2.6},${y - s + 1.6} ${x - s + 2.6},${y + s - 1.6} ${x + s - 2.6},${y + s - 1.6}" class="fb-ventil-auf ${kl}"/>`);
      upd.push([vi, z => ({ attr: { 'fill-opacity': r1(0.08 + 0.9 * klemme(uFn(z) / 100, 0, 1)) } })]);
    };
    /** Regelventil waagerecht mit Stellmotor unten (HD-Ventil vor dem Sammler bei IWT) */
    const regelVentilW = (x, y, uFn, kl) => {
      const s = 6.5, vi = id();
      add(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 10}" class="fb-stiel"/><rect x="${x - 6}" y="${y + 9}" width="12" height="10" rx="2" class="fb-antrieb"/><text x="${x}" y="${y + 16.6}" class="fb-m" text-anchor="middle">M</text>`);
      add(`<polygon points="${x - s},${y - s} ${x - s},${y + s} ${x + s},${y - s} ${x + s},${y + s}" class="fb-ventil"/>`);
      add(`<polygon id="${vi}" points="${x - s + 1.6},${y - s + 2.6} ${x - s + 1.6},${y + s - 2.6} ${x + s - 1.6},${y - s + 2.6} ${x + s - 1.6},${y + s - 2.6}" class="fb-ventil-auf ${kl}"/>`);
      upd.push([vi, z => ({ attr: { 'fill-opacity': r1(0.08 + 0.9 * klemme(uFn(z) / 100, 0, 1)) } })]);
    };
    /** Leitungsbrücke: unterbricht eine darunterliegende Leitung, die danach gezeichnete läuft durch */
    const bruecke = (x, y, senkrecht) => add(senkrecht ? `<rect x="${x - 4.5}" y="${y - 3.5}" width="9" height="7" class="fb-bruecke"/>` : `<rect x="${x - 3.5}" y="${y - 4.5}" width="7" height="9" class="fb-bruecke"/>`);
    const schauglas = (x, y) => add(`<circle cx="${x}" cy="${y}" r="5.5" class="fb-schau"/><circle cx="${x}" cy="${y}" r="3" class="fb-schau-in"/><path d="M${x - 2},${y - 1.6} a2.4,2.4 0 0 1 2.6,-1" class="fb-glanz"/>`);
    const trockner = (x, y) => add(`<rect x="${x - 4.5}" y="${y - 8}" width="9" height="16" rx="4.5" class="fb-trockner"/><line x1="${x - 4.5}" y1="${y}" x2="${x + 4.5}" y2="${y}" class="fb-trockner-l"/>`);

    /** Flüssigkeitsstand mit Welle in einem Behälter (Clip-Pfad), levelFn 0…1 */
    const pegel = (x, y, w, h, rx, levelFn, extra) => {
      const ci = id(), gi = id();
      add(`<clipPath id="${ci}"><rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${h - 3}" rx="${rx - 1}"/></clipPath><g clip-path="url(#${ci})">`);
      let d = `M${x - 32},0`;
      for (let xx = x - 32; xx < x + w + 16; xx += 16) d += ` q4,-2.2 8,0 q4,2.2 8,0`;
      d += ` V${h + 4} H${x - 32} Z`;
      add(`<g id="${gi}" transform="translate(0 ${y + h * 0.6})"><path d="${d}" class="fb-welle"/></g>`);
      if (extra) extra();
      add('</g>');
      upd.push([gi, z => ({ attr: { transform: `translate(0 ${r1(y + h - 2 - klemme(levelFn(z), 0.03, 0.97) * (h - 4))})` } })]);
    };

    // ---------- Baugruppen ----------
    /** Verflüssiger/Gaskühler mit Lamellenblock und Lüfterreihe */
    const hdEinheit = (x, y, w, h, g, titel, zeile1, zeile2, zustandFn, warmFn) => gruppe(g, () => {
      rahmen(x, y, w, h, zustandFn);
      text(x + 9, y + 13, titel, 'fb-titel');
      const wi = id(); add(`<rect id="${wi}" x="${x + 7}" y="${y + 20}" width="${w - 14}" height="32" rx="4" class="fb-lamellen"/>`);
      if (warmFn) upd.push([wi, z => ({ klasse: 'fb-lamellen ' + warmFn(z) })]);
      const nL = anzahlLuefter(def.hd.q), sp = (w - 14) / nL;
      for (let i = 0; i < nL; i++) luefter(x + 7 + sp * (i + 0.5), y + 36, 13, z => z.hd.gesperrt ? 0 : 1.9 * z.hd.n / 100);
      wert(x + 9, y + 65, zeile1);
      wert(x + 9, y + 76, zeile2, 'fb-klein');
    });

    /** Verdichtergruppe (Verbund, Verflüssigungssatz, Kaltwassersatz): Druckgas-Sammler oben, Saugsammler unten */
    const VD_DX = 44;
    const verbund = (kr, krIdx, x, y, w, titel, vdX0, dhKl = 'fb-hd') => {
      const dh = y + 50, cy = y + 72, sh = y + 94;
      const xs = kr.verdichter.map((v, i) => vdX0 + i * VD_DX);
      gruppe('kreis-' + kr.id, () => {
        rahmen(x, y, w, 112, z => { const k = z.kreise[krIdx]; return k.nd || k.verd.some(v => v.gesperrt) ? 'alarm' : k.wet ? 'warn' : ''; }, 'fb-gestell');
        text(x + 18, y + 13, titel, 'fb-titel');
        wert(x + 18, y + 27, z => { const k = z.kreise[krIdx]; return `t₀ ${f1(k.t0)} °C · ${fmtP(k.p0)}`; });
        wert(x + 18, y + 39, z => { const k = z.kreise[krIdx]; return `${f0(k.y)} % · td ${f0(k.t2)} °C · Üh ${f1(k.sh1)} K`; }, 'fb-klein');
        kr.verdichter.forEach((v, i) => {
          rohr([[xs[i], cy - 13], [xs[i], dh]], dhKl);
          rohr([[xs[i], sh], [xs[i], cy + 13]], kr.id === 'LT' ? 'fb-saugLT' : 'fb-saug');
          knoten(xs[i], dh, dhKl); knoten(xs[i], sh, kr.id === 'LT' ? 'fb-saugLT' : 'fb-saug');
          verdichter(xs[i], cy, v.art, krIdx, i);
          const ti = id(); add(`<text id="${ti}" x="${xs[i]}" y="${y + 107}" class="fb-klein" text-anchor="middle"></text>`);
          upd.push([ti, z => { const vd = z.kreise[krIdx].verd[i]; return { text: vd.gesperrt ? 'Störung' : vd.an ? (vd.fu ? f0(vd.f) + ' Hz' : 'ein') : 'aus' }; }]);
        });
      });
      return { dh, sh, xs, xEnde: xs[xs.length - 1] };
    };

    /** Kühlstelle mit Verdampfer-Symbol (Luftkühler mit Lüfter bzw. Plattenwärmeübertrager mit Pumpe) */
    const KS_H = 46;
    const kuehlstelle = (ks, ki, x, y, w) => gruppe('ks-' + ks.id, () => {
      rahmen(x, y, w, KS_H, z => z.ks[ki].nass ? 'warn' : '');
      const ix = x + 6, iy = y + 6;
      if (ks.art === 'wasser') {
        // Plattenwärmeübertrager mit Kaltwasserpumpe
        add(`<rect x="${ix}" y="${iy}" width="14" height="34" rx="2" class="fb-platten"/>`);
        for (let k = 0; k < 5; k++) add(`<path d="M${ix + 2},${iy + 5 + k * 6} l5,3 l5,-3" class="fb-platten-l"/>`);
        add(`<path d="M${ix + 14},${iy + 8} H${ix + 30} M${ix + 30},${iy + 26} H${ix + 14}" class="fb-wasser-l"/>`);
        add(`<circle cx="${ix + 30}" cy="${iy + 17}" r="9" class="fb-pumpe"/>`);
        const pi = id();
        add(`<g transform="translate(${ix + 30} ${iy + 17})"><g id="${pi}">`);
        for (let k = 0; k < 4; k++) add(`<path d="M0,0 Q3,-2 6.5,-1" transform="rotate(${k * 90})" class="fb-laufrad"/>`);
        add(`</g></g>`);
        anim.push({ id: pi, art: 'dreh', ziel: () => 2.4, phase: 0 });
      } else {
        // Luftkühler: Lamellenblock, Reif, Heizstab, Lüfter, Tropfen
        const li = id(), fi = id(), hi = id(), ti = id();
        add(`<rect id="${li}" x="${ix}" y="${iy}" width="34" height="34" rx="3" class="fb-verdampfer"/>`);
        for (let k = 1; k < 8; k++) add(`<line x1="${ix + k * 4.25}" y1="${iy + 2}" x2="${ix + k * 4.25}" y2="${iy + 32}" class="fb-finne"/>`);
        add(`<rect id="${fi}" x="${ix}" y="${iy}" width="34" height="34" rx="3" class="fb-reif" fill-opacity="0"/>`);
        add(`<path id="${hi}" d="M${ix + 3},${iy + 30} h28" class="fb-heizstab"/>`);
        luefter(ix + 17, iy + 16, 10.5, z => { const k = z.ks[ki]; return (k.anf && !k.abtau) || (k.abtau && ks.abtauArt === 'umluft') ? 1.3 : 0; }, 4);
        add(`<g id="${ti}" class="fb-tropfen aus">`);
        for (let k = 0; k < 3; k++) add(`<path d="M${ix + 8 + k * 9},${iy + 36} q-1.6,2.4 0,3.4 q1.6,-1 0,-3.4Z" style="animation-delay:${k * 0.35}s"/>`);
        add('</g>');
        upd.push([li, z => ({ klasse: 'fb-verdampfer' + (z.ks[ki].abtau === 'heizen' ? ' heizen' : '') })]);
        upd.push([fi, z => ({ attr: { 'fill-opacity': r1(klemme((z.ks[ki].eis || 0) * 0.55, 0, 0.75)) } })]);
        upd.push([hi, z => ({ klasse: 'fb-heizstab' + (z.ks[ki].abtau === 'heizen' && ks.abtauArt === 'elektrisch' ? ' an' : '') })]);
        upd.push([ti, z => ({ klasse: 'fb-tropfen' + (z.ks[ki].abtau ? '' : ' aus') })]);
      }
      const tx = x + 50;
      text(tx, y + 13, `${ks.id} ${ks.name}`, 'fb-txt');
      const st = id(); add(`<text id="${st}" x="${x + w - 7}" y="${y + 13}" class="fb-status" text-anchor="end"></text>`);
      upd.push([st, z => { const k = z.ks[ki]; return k.abtau ? { text: k.abtau === 'heizen' ? 'Abtauen' : 'Abtropfen', klasse: 'fb-status abtau' } : k.anf ? { text: 'kühlt', klasse: 'fb-status kuehlt' } : { text: 'Soll erreicht', klasse: 'fb-status' }; }]);
      if (ks.art === 'wasser') wert(tx, y + 27, z => { const k = z.ks[ki]; return `Vorlauf ${f1(k.tVor)} °C · Rücklauf ${f1(k.tRueck)} °C`; });
      else wert(tx, y + 27, z => { const k = z.ks[ki]; return `Luft ${f1(k.tLuft)} °C · Ware ${f1(k.tWare)} °C`; });
      wert(tx, y + 40, z => { const k = z.ks[ki]; return `Üh ${k.anf && !k.abtau ? f1(k.sh) + ' K' : '–'} · ${ks.ventil.typ === 'eev' ? 'EEV' : 'TEV'} ${f0(k.u)} % · ${f1(k.q)} kW`; }, 'fb-klein');
    });
    const ksFluss = ki => z => { const k = z.ks[ki]; return z.strom === false || k.abtau ? 0 : fluss(k.u / 100); };

    // ---------- Gemeinsame Definitionen ----------
    add(`<defs>
      <linearGradient id="${pre}fbBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2d35"/><stop offset="1" stop-color="#132229"/></linearGradient>
      <linearGradient id="${pre}fbBeh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22363f"/><stop offset=".45" stop-color="#2d4652"/><stop offset="1" stop-color="#1a2b33"/></linearGradient>
      <pattern id="${pre}fbLam" width="3" height="6" patternUnits="userSpaceOnUse"><rect width="3" height="6" fill="#18282f"/><line x1="1.5" y1="0" x2="1.5" y2="6" stroke="#2c4651" stroke-width="1"/></pattern>
    </defs>`);

    const W = 360;
    const co2 = def.typ === 'booster';
    let H;
    const kreisIdx = Object.fromEntries(def.kreise.map((k, i) => [k.id, i]));
    const ksIdx = Object.fromEntries(def.kuehlstellen.map((k, i) => [k.id, i]));
    const ROW = KS_H + 8;
    const yAnteil = i => z => z.strom === false ? 0 : fluss(z.kreise[i].y / 100);

    if (!co2) {
      // ---------- HFKW/HFO/R290: Verflüssigungssatz, Verbund, Kaltwassersatz ----------
      const kr = def.kreise[0];
      const titel = def.typ === 'kws' ? 'Kaltwassersatz' : def.typ === 'verbund' ? `Verbund ${kr.id}` : `Verflüssigungssatz ${kr.id}`;
      hdEinheit(96, 8, 208, 80, 'hd', `Verflüssiger ${def.hd.name}`, z => `t꜀ ${f1(z.hd.tc)} °C · ${fmtP(z.hd.pc)}`, z => `Lüfter ${f0(z.hd.n)} % · Soll ${f1(z.hd.tcSoll)} °C`, z => z.hd.gesperrt ? 'alarm' : '');
      // Verdichter
      const v = verbund(kr, 0, 18, 104, 214, titel, kr.verdichter.length === 1 ? 110 : 88);
      const yFluss = yAnteil(0);
      // Druckgas: Sammler → Steigleitung links → Verflüssiger
      rohr([[v.xEnde, v.dh], [26, v.dh], [26, 48], [96, 48]], 'fb-hd', yFluss);
      // Verflüssiger → Sammler (liegend, rechts)
      rohr([[304, 48], [334, 48], [334, 108]], 'fb-hd', yFluss);
      gruppe('hd', () => {
        add(`<rect x="246" y="106" width="102" height="34" rx="17" class="fb-behaelter"/>`);
        pegel(246, 106, 102, 34, 17, () => 0.42);
        text(297, 120, 'Sammler', 'fb-klein', 'middle');
        add(`<rect x="246" y="106" width="102" height="34" rx="17" class="fb-behaelter-glanz"/>`);
      });
      // Kühlstellen
      const yKs = v.sh + 44;
      text(16, yKs - 9, 'Saugleitung', 'fb-klein');
      text(328, yKs - 9, 'Flüssigkeit', 'fb-klein', 'end');
      const yLetzt = yKs + (def.kuehlstellen.length - 1) * ROW + KS_H / 2;
      rohr([[334, 140], [334, yLetzt]], 'fb-fl', yFluss);
      trockner(334, 156); schauglas(334, 176);
      rohr([[10, yLetzt], [10, v.sh], [v.xEnde, v.sh]], 'fb-saug', yFluss);
      def.kuehlstellen.forEach((ks, i) => {
        const y = yKs + i * ROW, yc = y + KS_H / 2;
        kuehlstelle(ks, i, 36, y, 264);
        rohr([[334, yc], [300, yc]], 'fb-fl', ksFluss(i));
        rohr([[36, yc], [10, yc]], 'fb-saug', ksFluss(i));
        knoten(334, yc, 'fb-fl'); knoten(10, yc, 'fb-saug');
        gruppe('ks-' + ks.id, () => { expVentil(317, yc, ks.ventil.typ, z => z.ks[i].u); add(`<rect x="303" y="${yc - 22}" width="28" height="32" class="fb-tap"/>`); });
      });
      H = yKs + def.kuehlstellen.length * ROW + 4;
      if (def.kws) {
        text(36, H + 6, `Kälteträger: ${def.kws.traeger.name} (Gefrierpunkt ${def.kws.traeger.tFrost} °C)`, 'fb-klein');
        H += 16;
      }
    } else {
      // ---------- CO₂-Booster ----------
      const b = def.booster, wrg = b.wrg.q > 0, uk = b.uk.eps > 0, pb = def.kreise.find(k => k.id === 'PB');
      const iMT = kreisIdx.MT, iLT = kreisIdx.LT, iPB = kreisIdx.PB;
      const mtFluss = yAnteil(iMT);
      // Gaskühler
      hdEinheit(98, 8, 206, 80, 'gk', `Gaskühler ${def.hd.name}`, z => `${fmtP(z.hd.pHD)} · ${f1(z.hd.tGK)} °C ${z.hd.transkritisch ? 'transkrit.' : 'subkrit.'}`,
        z => `Lüfter ${f0(z.hd.n)} % · Soll ${fmtP(z.hd.pSoll)}`, z => z.hd.gesperrt ? 'alarm' : '', z => z.hd.transkritisch ? 'heiss' : '');
      // Wärmerückgewinnung: Druckgas durchströmt den Plattenwärmeübertrager, Heizungswasser links
      const xEin = wrg ? 80 : 49;
      const wrgFluss = z => z.strom === false || !(z.hd.qWRG > 0.1) ? 0 : fluss(z.hd.qWRG / Math.max(1, def.booster.wrg.q));
      if (wrg) gruppe('wrg', () => {
        rahmen(8, 8, 82, 80);
        text(15, 20, 'WRG', 'fb-titel');
        add(`<rect x="40" y="28" width="30" height="36" rx="3" class="fb-platten"/>`);
        for (let k = 0; k < 5; k++) add(`<path d="M43,${32 + k * 6.5} l12,3.2 l12,-3.2" class="fb-platten-l"/>`);
        rohr([[16, 54], [40, 54]], 'fb-heizR', wrgFluss);
        rohr([[40, 38], [16, 38]], 'fb-heizV', wrgFluss);
        text(15, 33, 'VL', 'fb-mini'); text(15, 50, 'RL', 'fb-mini');
        wert(15, 76, z => `${f0(z.hd.qWRG)} / ${f0(z.hd.qHeiz)} kW`);
        text(15, 85, 'Heizung 30 °C', 'fb-mini');
      });
      // MT-Verbund und Druckgas
      const mt = verbund(def.kreise[iMT], iMT, 18, 110, 176, 'MT-Verbund', 80);
      const sh = mt.sh;
      rohr([[mt.xEnde, mt.dh], [26, mt.dh], [26, 96], [xEin, 96], [xEin, wrg ? 56 : 48]].concat(wrg ? [[70, 56]] : [[98, 48]]), 'fb-hd', mtFluss);
      if (wrg) rohr([[70, 40], [98, 40]], 'fb-hd', mtFluss);
      // Parallelverdichter: saugt Flashgas aus dem Sammler, drückt auf Hochdruck
      if (pb) {
        gruppe('kreis-PB', () => {
          rahmen(204, 108, 54, 66, z => { const k = z.kreise[iPB]; return k.verd.some(v => v.gesperrt) ? 'alarm' : ''; }, 'fb-gestell');
          text(211, 120, 'PB', 'fb-titel');
          verdichter(233, 146, pb.verdichter[0]?.art || '', iPB, 0);
          const ti = id(); add(`<text id="${ti}" x="233" y="169" class="fb-klein" text-anchor="middle"></text>`);
          upd.push([ti, z => { const vd = z.kreise[iPB].verd[0]; return { text: !vd ? '' : vd.gesperrt ? 'Störung' : vd.an ? (vd.fu ? f0(vd.f) + ' Hz' : 'ein') : 'aus' }; }]);
        });
        const pbFluss = yAnteil(iPB);
        rohr([[220, 146], [210, 146], [210, 96], [xEin, 96]], 'fb-hd', pbFluss);
        knoten(xEin, 96, 'fb-hd');
        rohr([[280, 104], [233, 104], [233, 133]], 'fb-md', pbFluss);
      }
      const hpvFluss = z => z.strom === false ? 0 : fluss(z.hd.uHPV / 100);
      const mdvFluss = z => z.strom === false ? 0 : fluss(z.hd.uMDV / 100);
      // Flashgas aus dem Sammler zum MD-Ventil (und zum PB)
      rohr([[306, 114], [306, 104], [280, 104], [280, 150]], 'fb-md', z => Math.max(mdvFluss(z), pb ? yAnteil(iPB)(z) : 0));
      knoten(280, 104, 'fb-md');
      const yKanal = sh + 28;   // Sammelleitung MT-Sauggas unter dem MT-Verbund (nur mit IWT)
      if (!uk) {
        // Hochdruckleitung: Gaskühler → HD-Ventil → MD-Sammler (von oben)
        rohr([[304, 48], [334, 48], [334, 116]], 'fb-hd', hpvFluss);
        gruppe('hpv', () => {
          regelVentil(334, 92, z => z.hd.uHPV, 'hd');
          wert(311, 95, z => `HPV ${f0(z.hd.uHPV)} %`, 'fb-klein', 'end');
          add(`<rect x="270" y="80" width="76" height="24" class="fb-tap"/>`);
        });
        rohr([[280, 162], [280, sh], [mt.xEnde, sh]], 'fb-saug', mdvFluss);
      } else {
        // Mit IWT: Gaskühler → IWT (Hochdruckseite) → HD-Ventil → Sammler (seitlich).
        // Das gesamte MT-Sauggas (Kühlstellen, LT-Druckgas, Flashgas) durchströmt die Saugseite des IWT und geht dann zu den MT-Verdichtern.
        const ix = 214, iy = sh - 14, iw = 48, ih = 26, icx = ix + iw / 2;
        if (pb) {
          // links am Parallelverdichter vorbei, über die Druckgasleitung des PB hinweg
          bruecke(198, 96, true);
          rohr([[198, 88], [198, sh - 22], [icx, sh - 22], [icx, iy]], 'fb-hd', hpvFluss);
        } else rohr([[icx, 88], [icx, iy]], 'fb-hd', hpvFluss);
        rohr([[ix + iw, sh + 4], [292, sh + 4]], 'fb-hd', hpvFluss);
        rohr([[280, 162], [280, sh - 8], [ix + iw, sh - 8]], 'fb-saug', mdvFluss);
        rohr([[ix, sh], [mt.xs[0], sh]], 'fb-saug', mtFluss);
        gruppe('uk', () => {
          const ui = id();
          add(`<rect id="${ui}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="3" class="fb-platten"/>`);
          upd.push([ui, z => ({ klasse: 'fb-platten' + (z.hd.qUK > 0.05 ? ' aktiv' : '') })]);
          for (let k = 0; k < 6; k++) add(`<path d="M${ix + 4 + k * 7},${iy + 4} l3.5,9 l3.5,-9 M${ix + 4 + k * 7},${iy + ih - 4} l3.5,-5 l3.5,5" class="fb-platten-l"/>`);
          add(`<line x1="${ix + 2}" y1="${iy + ih / 2 + 2}" x2="${ix + iw - 2}" y2="${iy + ih / 2 + 2}" class="fb-platten-l"/>`);
          text(ix - 4, sh - 5, 'IWT', 'fb-titel', 'end');
          add(`<rect x="${ix - 22}" y="${iy - 4}" width="${iw + 26}" height="${ih + 8}" class="fb-tap"/>`);
        });
        gruppe('hpv', () => {
          regelVentilW(277, sh + 4, z => z.hd.uHPV, 'hd');
          wert(272, sh + 34, z => `HPV ${f0(z.hd.uHPV)} %`, 'fb-klein', 'middle');
          add(`<rect x="264" y="${sh - 6}" width="26" height="32" class="fb-tap"/>`);
        });
      }
      // MD-Sammler (stehend) mit Füllstand und Flashgas-Blasen
      gruppe('mdv', () => {
        const bx = 292, by = 114, bw = 54, bh = 124;
        const ri = id(); add(`<rect id="${ri}" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="18" class="fb-behaelter"/>`);
        upd.push([ri, z => ({ klasse: 'fb-behaelter' + (z.hd.pMD > 42 ? ' alarm' : '') })]);
        pegel(bx, by, bw, bh, 18, z => z.hd.level, () => {
          const bi = id();
          add(`<g id="${bi}" class="fb-blasen">`);
          for (let k = 0; k < 5; k++) add(`<circle cx="${bx + 10 + k * 8.5}" cy="${by + bh - 8}" r="${1.4 + (k % 2) * 0.7}" style="animation-delay:${(k * 0.43).toFixed(2)}s"/>`);
          add('</g>');
          upd.push([bi, z => ({ attr: { opacity: r1(klemme(z.hd.xFlash * 3, 0.15, 1)) } })]);
        });
        add(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="18" class="fb-behaelter-glanz"/>`);
        text(bx + bw / 2, by + 20, 'Sammler', 'fb-titel', 'middle');
        wert(bx + bw / 2, by + 34, z => fmtP(z.hd.pMD), 'fb-wert fb-eng', 'middle');
        wert(bx + bw / 2, by + 47, z => `Stand ${f0(z.hd.level * 100)} %`, 'fb-klein', 'middle');
        wert(bx + bw / 2, by + 59, z => `Flash ${f0(z.hd.xFlash * 100)} %`, 'fb-klein', 'middle');
        if (b.nk.q > 0) wert(bx + bw / 2, by + bh - 8, z => `NK ${z.hd.nk ? 'EIN' : 'bereit'}`, 'fb-klein', 'middle');
      });
      // MD-Ventil: Flashgas zur MT-Saugseite
      gruppe('mdv', () => {
        regelVentil(280, 156, z => z.hd.uMDV, 'md');
        if (!uk) wert(290, sh + 13, z => `MDV ${f0(z.hd.uMDV)} %`, 'fb-klein', 'end');
        else if (!pb) wert(257, 159, z => `MDV ${f0(z.hd.uMDV)} %`, 'fb-klein', 'end');
        else wert(272, sh + 45, z => `MDV ${f0(z.hd.uMDV)} %`, 'fb-klein', 'middle');
        add(`<rect x="258" y="140" width="30" height="32" class="fb-tap"/>`);
      });
      // LT-Verbund: Druckgas auf die MT-Saugseite
      const yLT = sh + (uk ? 40 : 34);
      let lt = null;
      if (iLT != null) {
        lt = verbund(def.kreise[iLT], iLT, 32, yLT, 162, 'LT-Verbund', 94, 'fb-saug');
        const yZiel = uk ? yKanal : sh;
        rohr([[lt.xs[0], lt.dh], [198, lt.dh], [198, yZiel]], 'fb-saug', yAnteil(iLT));
        knoten(198, yZiel, 'fb-saug');
      }
      // Kühlstellen: zuerst LT (innerer Saugstrang), dann MT (äußerer Saugstrang)
      const ltKs = def.kuehlstellen.filter(k => k.kreis === 'LT'), mtKs = def.kuehlstellen.filter(k => k.kreis !== 'LT');
      let y = (lt ? lt.sh + 18 : sh + 18) + 30;
      const liste = [...ltKs, ...mtKs];
      text(30, y - 9, 'Saugleitungen', 'fb-klein');
      text(320, y - 9, 'Flüssigkeit vom Sammler', 'fb-klein', 'end');
      const yLetzt = y + (liste.length - 1) * ROW + KS_H / 2;
      rohr([[326, 238], [326, yLetzt]], 'fb-fl', mtFluss);
      let yLTletzt = null, yMTletzt = null;
      const stuecke = [];
      for (const ks of liste) {
        const yc = y + KS_H / 2, ki = ksIdx[ks.id];
        kuehlstelle(ks, ki, 40, y, 256);
        rohr([[326, yc], [296, yc]], 'fb-fl', ksFluss(ki));
        knoten(326, yc, 'fb-fl');
        gruppe('ks-' + ks.id, () => { expVentil(311, yc, ks.ventil.typ, z => z.ks[ki].u); add(`<rect x="297" y="${yc - 22}" width="28" height="32" class="fb-tap"/>`); });
        if (ks.kreis === 'LT') { stuecke.push([[[40, yc], [24, yc]], 'fb-saugLT', ksFluss(ki), 24]); yLTletzt = yc; }
        else { stuecke.push([[[40, yc], [10, yc]], 'fb-saug', ksFluss(ki), 10]); yMTletzt = yc; }
        y += ROW;
      }
      if (yLTletzt != null && lt) rohr([[24, yLTletzt], [24, lt.sh], [lt.xEnde, lt.sh]], 'fb-saugLT', yAnteil(iLT));
      if (yMTletzt != null) {
        if (uk) rohr([[10, yMTletzt], [10, yKanal], [214 + 24, yKanal], [214 + 24, sh + 12]], 'fb-saug', mtFluss);
        else rohr([[10, yMTletzt], [10, sh], [mt.xEnde, sh]], 'fb-saug', mtFluss);
      }
      for (const [p, kl, fn, xk] of stuecke) { rohr(p, kl, fn); knoten(xk, p[0][1], kl); }
      H = y + 2;
    }

    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="--fb-box:url(#${pre}fbBox);--fb-beh:url(#${pre}fbBeh);--fb-lam:url(#${pre}fbLam)" role="img" aria-label="Fließbild ${esc(def.name)}">${teile.join('')}</svg>` +
      `<div class="fb-legende">${co2 ? '<span><i style="background:#e76624"></i>Hochdruck</span><span><i style="background:#00a888"></i>Mitteldruck-Gas</span><span><i style="background:#c9a227"></i>Flüssigkeit</span><span><i style="background:#338ced"></i>Saugleitung MT</span><span><i style="background:#9887ef"></i>Saugleitung LT</span>'
        : '<span><i style="background:#e76624"></i>Druckgas</span><span><i style="background:#c9a227"></i>Flüssigkeit</span><span><i style="background:#338ced"></i>Saugleitung</span>'}<span class="fb-hinweis">Punkte zeigen die Strömung · Antippen öffnet die Regler</span></div>`;
    const svg = container.querySelector('svg');
    svg.addEventListener('click', e => { const g = e.target.closest('[data-gruppe]'); if (g) tippe(g.dataset.gruppe); });
    const hole = i => svg.getElementById ? svg.getElementById(i) : container.querySelector('#' + i);
    const els = upd.map(([i, fn]) => [hole(i), fn]);
    for (const a of anim) {
      a.el = hole(a.id); a.v = 0; a.soll = 0; a.phase = a.phase || 0;
      if (a.art === 'kolben') { a.rod = hole(a.ri); a.pin = hole(a.ki); }
    }

    // ---------- Animationsschleife ----------
    const ruhig = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const zeichne = a => {
      const p = a.phase;
      if (a.art === 'dreh') a.el.setAttribute('transform', `rotate(${r1((p % 1) * 360)})`);
      else if (a.art === 'orbit') { const w = p * 2 * Math.PI; a.el.setAttribute('transform', `translate(${r1(1.6 * Math.cos(w))} ${r1(1.6 * Math.sin(w))})`); }
      else if (a.art === 'kolben') {
        const w = p * 2 * Math.PI, px = a.cx + 2.7 * Math.sin(w), py = a.cy + 5.2 - 2.7 * Math.cos(w);
        const ky = py - Math.sqrt(8.6 * 8.6 - (px - a.cx) ** 2);
        a.el.setAttribute('y', r1(ky - 2.1));
        a.rod.setAttribute('x1', a.cx); a.rod.setAttribute('y1', r1(ky)); a.rod.setAttribute('x2', r1(px)); a.rod.setAttribute('y2', r1(py));
        a.pin.setAttribute('cx', r1(px)); a.pin.setAttribute('cy', r1(py));
      } else if (a.art === 'fluss') {
        a.el.style.strokeDashoffset = r1(-(p % 1) * 14);
        a.el.style.opacity = r1(klemme(a.v * 2.5, 0, 1));
      }
    };
    let raf = null, tAlt = 0;
    const sichtbar = () => container.isConnected && container.offsetParent !== null;
    function schritt(jetzt) {
      raf = null;
      if (!sichtbar()) return;
      const dt = tAlt ? Math.min(0.1, (jetzt - tAlt) / 1000) : 0;
      tAlt = jetzt;
      const lauf = laeuft();
      container.classList.toggle('fb-pause', !lauf);
      if (lauf && dt > 0) {
        const k = 1 - Math.exp(-dt / 0.45);   // Hochlauf/Auslauf der Antriebe
        for (const a of anim) { a.v += (a.soll - a.v) * k; if (Math.abs(a.v) < 0.003) a.v = 0; a.phase += a.v * dt; zeichne(a); }
      }
      raf = requestAnimationFrame(schritt);
    }
    const starte = () => { if (!ruhig && raf == null && typeof requestAnimationFrame === 'function' && sichtbar()) { tAlt = 0; raf = requestAnimationFrame(schritt); } };
    for (const a of anim) zeichne(a);

    function aktualisiere(z) {
      for (const [el, fn] of els) {
        if (!el) continue;
        const r = fn(z);
        if (r.text != null && el.textContent !== r.text) el.textContent = r.text;
        if (r.klasse != null && el.getAttribute('class') !== r.klasse) el.setAttribute('class', r.klasse);
        if (r.attr) for (const [k, v] of Object.entries(r.attr)) if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v);
      }
      for (const a of anim) {
        a.soll = a.ziel(z) || 0;
        if (ruhig) { a.v = a.soll; if (a.art === 'fluss') zeichne(a); }
      }
      if (ruhig) container.classList.add('fb-pause');
      starte();
    }
    return { aktualisiere };
  }

  CM.fliessbild = { erstelle };
})(typeof globalThis !== 'undefined' ? globalThis : this);
