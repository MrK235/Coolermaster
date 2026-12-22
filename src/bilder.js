// Grafiken der Oberfläche als SVG-Text: Symbole, Startszene, Kopfbilder je Anlagentyp. Keine externen Dateien, kein DOM-Zugriff.
(function (root) {
  const CM = root.CM = root.CM || {};

  // ---------- Symbole (24 × 24, Strichstärke 1,8) ----------
  const S = {
    trends: '<path d="M3 20h18M4 15l5-5 4 3 7-8"/><path d="M20 9V5h-4"/>',
    anlage: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h6a3 3 0 0 1 3 3v6M15 18H9a3 3 0 0 1-3-3V9"/>',
    ph: '<path d="M4 3v18h17"/><path d="M6 19C8 8 11 6 13 6s4 3 5 13"/><path d="M8.500 13h8"/>',
    regler: '<path d="M5 4v7M5 15v5M12 4v3M12 11v9M19 4v9M19 17v3"/><circle cx="5" cy="13" r="2"/><circle cx="12" cy="9" r="2"/><circle cx="19" cy="15" r="2"/>',
    glocke: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    diagnose: '<path d="M14.500 6.500a4 4 0 0 0-5.300 5.200L3.500 17.400a2 2 0 0 0 3 3l5.800-5.700a4 4 0 0 0 5.200-5.300l-2.600 2.500-2.800-.7-.7-2.800z"/>',
    karte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    wuerfel: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
    buch: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 8h6"/>',
    zahnrad: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>',
    logbuch: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    telefon: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1.500 1.500 0 0 1-1.500 1.500C11 20.500 3.500 13 3.500 5.500A1.500 1.500 0 0 1 5 4z"/>',
    kalender: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="M12 13v4M10 15h4"/>',
    schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    haken: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    kristall: '<path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7"/><path d="M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500M3.600 10.300L7 9.900 5.700 6.700M20.400 13.700l-3.400.4 1.300 3.200M3.600 13.700l3.400.4-1.300 3.200M20.400 10.300L17 9.900l1.300-3.200"/>',
    stern: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z" fill="currentColor"/>',
    uhr: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    auge: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    thermo: '<path d="M9.500 14V5a2.500 2.500 0 0 1 5 0v9a4.500 4.500 0 1 1-5 0z"/><path d="M12 9v8M17.500 6H20M17.500 10H20"/>',
    lupe: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/><circle cx="9" cy="11.500" r="1"/><circle cx="12" cy="9" r="1"/>',
    trockner: '<path d="M2 12h4M18 12h4"/><rect x="6" y="7.500" width="12" height="9" rx="4.500"/><path d="M10 7.500v9M14 7.500v9"/>',
    pause: '<circle cx="12" cy="12" r="8.500"/><path d="M10 9v6M14 9v6"/>',
    leck: '<path d="M3 8h10a2.500 2.500 0 1 0-2.500-2.500M3 12h15a2.500 2.500 0 1 1-2.500 2.500M3 16h7a2.500 2.500 0 1 1-2.500 2.500"/>',
    tank: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M7 13q2.500-2 5 0t5 0"/>',
    blitz: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>',
    ventil: '<path d="M4 9v10l16-10v10zM12 14V7M8 4.500h8"/>',
    fuehler: '<path d="M3 17h18M3 20.500h18"/><path d="M14 17l-3-5 6-8"/><circle cx="11" cy="12" r="1.500"/>',
    heizung: '<path d="M4 20h16M6 16V6a2 2 0 0 1 4 0v8a2 2 0 0 0 4 0V6a2 2 0 0 1 4 0v10"/>',
    tuer: '<path d="M5 21V3h11v18M3 21h18M16 6l4 1.500V21"/><path d="M12.500 12v1.500"/>',
    frage: '<path d="M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .6-1.500 1.200-1.500 2.300M12 18v.5"/>'
  };
  const icon = (n, kl = '') => `<svg class="ic ${kl}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S[n] || ''}</svg>`;

  // ---------- Bausteine ----------
  let nr = 0;
  const rad = (cx, cy, r, dauer = 3, farbe = '#5d7c88') => `<g transform="translate(${cx} ${cy})"><circle r="${r}" fill="#0b161b" stroke="#36545f"/><g class="dreh" style="animation-duration:${dauer}s">${[0, 72, 144, 216, 288].map(w => `<path d="M0 0q${r * .5}-${r * .55} ${r * .85}-${r * .1}q-${r * .3} ${r * .35} -${r * .85} ${r * .1}z" transform="rotate(${w})" fill="${farbe}"/>`).join('')}</g><circle r="${r * .18}" fill="#c4d3d8"/></g>`;
  const fenster = (x, y, n, w = 7, h = 9, dx = 11, farbe = '#f5c96b') => Array.from({ length: n }, (_, i) => `<rect x="${x + i * dx}" y="${y}" width="${w}" height="${h}" rx="1" fill="${farbe}" opacity="${0.55 + 0.4 * ((i * 7) % 3) / 2}"/>`).join('');
  const wagen = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 22V4q0-4 4-4h30l12 11 10 2q3 1 3 4v5z" fill="#e8f0f2"/><path d="M35 3l9 8.500H33V3z" fill="#1f3a46"/><path d="M0 13h59v3H0z" fill="#38bfe0"/><text x="4" y="11" font-size="6.500" font-weight="800" fill="#145a73" font-family="system-ui,sans-serif">BRANDT</text><circle cx="12" cy="23" r="5" fill="#0a1317" stroke="#93a9b0" stroke-width="1.500"/><circle cx="46" cy="23" r="5" fill="#0a1317" stroke="#93a9b0" stroke-width="1.500"/><path d="M59 17l12 4-12 1z" fill="#f5d98a" opacity=".5"/></g>`;
  /** Schneefall: feste, gleichmäßig verteilte Flocken (kein Zufall, damit Bilder reproduzierbar bleiben) */
  const schnee = (w, h, n = 26) => `<g class="schnee">${Array.from({ length: n }, (_, i) => `<circle cx="${(i * 61.8) % w}" cy="${-6 - (i * 37) % 30}" r="${0.8 + (i % 4) * 0.35}" style="animation-duration:${7 + (i * 13) % 8}s;animation-delay:${-((i * 29) % 15)}s;--fall:${h + 40}px;--drift:${(i % 2 ? 1 : -1) * (6 + i % 9)}px"/>`).join('')}</g>`;

  /** Startszene: Werkstatt am Hafen bei Nacht */
  function start() {
    const g = 'st' + (++nr);
    return `<svg class="szenebild" viewBox="0 0 400 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="${g}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050d14"/><stop offset=".55" stop-color="#0c2433"/><stop offset="1" stop-color="#17475a"/></linearGradient>
      <linearGradient id="${g}p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#00a888" stop-opacity="0"/><stop offset=".4" stop-color="#2fe0b5" stop-opacity=".5"/><stop offset="1" stop-color="#38bfe0" stop-opacity="0"/></linearGradient>
      <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5c96b" stop-opacity=".5"/><stop offset="1" stop-color="#f5c96b" stop-opacity="0"/></linearGradient></defs>
      <rect width="400" height="210" fill="url(#${g}h)"/>
      ${[[24, 22], [66, 48], [98, 16], [150, 34], [196, 14], [238, 42], [286, 20], [330, 50], [372, 26], [354, 12], [128, 60], [264, 66]].map(([x, y], i) => `<circle class="funkel" cx="${x}" cy="${y}" r="${0.7 + (i % 3) * 0.3}" fill="#e8f6fb" style="animation-delay:${-i * 0.7}s"/>`).join('')}
      <path class="polar" d="M-20 70q90-50 190-18t250-30v26q-120 40-240 14t-200 34z" fill="url(#${g}p)"/>
      <path class="polar zwei" d="M-20 48q110-34 210-6t230-22v14q-130 30-230 6t-210 24z" fill="url(#${g}p)" opacity=".7"/>
      <g fill="#0a1a23"><path d="M0 150h60v-26h14v-10h8v10h20v26h30v-40h26v40h242v60H0z"/><path d="M340 150V84l6-4 6 4v66zM300 88h70l4-8h-8l-20-14-44 16z"/></g>
      <path d="M346 76v-16" stroke="#0a1a23" stroke-width="2"/><circle class="funkel" cx="346" cy="58" r="2" fill="#dc3c3d"/>
      <rect y="168" width="400" height="42" fill="#cfe3ea"/><path d="M0 172q60-10 130-4t150-3 120 2v43H0z" fill="#e8f3f7"/><path d="M0 190q90-8 200-2t200-3v25H0z" fill="#f7fcfe"/>
      <g><path d="M120 176v-62h150v62z" fill="#20353f"/><path d="M114 114h162l-8-12H122z" fill="#e8f3f7"/><path d="M120 118h150v4H120z" fill="#152831"/>
        <rect x="132" y="138" width="54" height="38" fill="#101f27"/><path d="M132 144h54M132 150h54M132 156h54M132 162h54M132 168h54" stroke="#1d3540" stroke-width="1.200"/>
        ${fenster(200, 140, 5, 9, 12, 13)}<path d="M198 154h66l10 22h-86z" fill="url(#${g}f)"/>
        <rect x="128" y="124" width="134" height="11" rx="2" fill="#0d181d"/><text x="195" y="132.500" text-anchor="middle" font-size="8.500" font-weight="800" letter-spacing="1.100" fill="#38bfe0" font-family="system-ui,sans-serif">BRANDT KÄLTETECHNIK</text>
        <rect x="206" y="88" width="50" height="14" rx="2" fill="#2d4652"/>${rad(219, 95, 5.5, 2.4)}${rad(231, 95, 5.5, 3.1)}${rad(243, 95, 5.5, 2.7)}</g>
      ${wagen(46, 160, 0.95)}
      ${schnee(400, 210, 34)}<path d="M0 211v-9q60 7 130 1t140 3 130-6v11z" fill="#0c171c"/>
    </svg>`;
  }

  /** Kopfbild für das Briefing: Gebäude je Anlagentyp, Himmel nach Klima */
  function anlage(a, klima) {
    const g = 'an' + (++nr), t = klima ? klima.tMittel : 15, heiss = t >= 21, kalt = t <= 6;
    const himmel = heiss ? ['#4a1d14', '#a3461f', '#e9a04a'] : kalt ? ['#07131b', '#12384a', '#2f7f98'] : ['#0b1c28', '#1b4a60', '#5a93a3'];
    const boden = kalt ? '#dcebf1' : heiss ? '#2b2018' : '#14262d';
    const fan = (x, y, r = 5) => rad(x, y, r, heiss ? 1.4 : 3);
    const haus = {
      einzel: `<path d="M96 100V58l44-18 44 18v42z" fill="#253c47"/><path d="M90 60l50-21 50 21" fill="none" stroke="${kalt ? '#eaf5f9' : '#3a5966'}" stroke-width="4"/><rect x="122" y="70" width="26" height="30" fill="#c4d3d8"/><rect x="125" y="73" width="20" height="27" fill="#93a9b0"/><rect x="142" y="85" width="2" height="6" fill="#24343b"/>${fenster(158, 72, 2)}<rect x="190" y="80" width="24" height="20" rx="2" fill="#2d4652"/>${fan(202, 90, 7)}`,
      verbund: `<path d="M60 100V54h184v46z" fill="#253c47"/><rect x="60" y="54" width="184" height="10" fill="#0e7a66"/><text x="152" y="62" text-anchor="middle" font-size="7.500" font-weight="800" letter-spacing="1.500" fill="#fff" font-family="system-ui,sans-serif">FRISCHMARKT</text>${fenster(70, 72, 12, 10, 16, 14)}<rect x="128" y="70" width="30" height="30" fill="#0d181d"/><path d="M143 70v30" stroke="#38bfe0"/><rect x="176" y="40" width="46" height="14" rx="2" fill="#2d4652"/>${fan(188, 47)}${fan(210, 47)}`,
      kws: `<path d="M66 100V58h92v42z" fill="#253c47"/><path d="M62 58h100l-10-10H72z" fill="#3a5966"/>${fenster(76, 68, 5)}<rect x="168" y="44" width="24" height="56" rx="10" fill="#c4d3d8"/><rect x="196" y="52" width="22" height="48" rx="9" fill="#93a9b0"/><path d="M174 60h12M174 70h12" stroke="#5d7c88"/><path d="M158 88h10M192 80h4" stroke="#4fb3c9" stroke-width="3"/><rect x="224" y="80" width="30" height="20" rx="2" fill="#2d4652"/>${fan(232, 90)}${fan(246, 90)}`,
      booster: `<path d="M50 100V52h204v48z" fill="#21363f"/><rect x="50" y="52" width="204" height="10" fill="#0e7a66"/><text x="152" y="60" text-anchor="middle" font-size="7.500" font-weight="800" letter-spacing="1.500" fill="#fff" font-family="system-ui,sans-serif">FRISCHMARKT</text>${fenster(60, 70, 13, 10, 18, 14)}<rect x="134" y="68" width="34" height="32" fill="#0d181d"/><path d="M151 68v32" stroke="#38bfe0"/><rect x="92" y="34" width="76" height="18" rx="2" fill="#2d4652"/>${fan(106, 43, 6)}${fan(124, 43, 6)}${fan(142, 43, 6)}<path d="M168 44h30v8" stroke="#e76624" stroke-width="2.500" fill="none"/><text x="214" y="48" font-size="9" font-weight="800" fill="#8ff0d8" font-family="system-ui,sans-serif">CO₂</text>`,
      nh3: `<path d="M34 100V34h150v66z" fill="#25404c"/><path d="M34 34h150v5H34z" fill="${kalt ? '#eaf5f9' : '#38bfe0'}"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${44 + i * 16} 42v58" stroke="#1b303a"/>`).join('')}<text x="109" y="58" text-anchor="middle" font-size="8" font-weight="800" letter-spacing=".8" fill="#e8f0f2" font-family="system-ui,sans-serif">FRISCHEZENTRUM NORD</text>${[0, 1, 2, 3, 4].map(i => `<rect x="${44 + i * 28}" y="82" width="18" height="18" fill="#0d181d"/><path d="M${44 + i * 28} 86h18M${44 + i * 28} 91h18" stroke="#2a434d"/>`).join('')}<path d="M184 100V56h86v44z" fill="#1d313a"/>${fenster(192, 72, 6, 8, 10, 12)}<rect x="196" y="26" width="26" height="30" rx="2" fill="#93a9b0"/><rect x="228" y="26" width="26" height="30" rx="2" fill="#93a9b0"/>${fan(209, 32, 5)}${fan(241, 32, 5)}<g class="dampf"><path d="M206 24q-6-8 2-14M214 24q6-8 0-15M238 24q-6-8 2-14M246 24q6-8 0-15" stroke="#e8f6fb" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/></g>`
    }[a.typ] || '';
    return `<svg class="kopfbild" viewBox="0 0 300 118" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${himmel[0]}"/><stop offset=".6" stop-color="${himmel[1]}"/><stop offset="1" stop-color="${himmel[2]}"/></linearGradient></defs>
      <rect width="300" height="118" fill="url(#${g})"/>${heiss ? '<circle cx="262" cy="34" r="15" fill="#ffd27a"/><circle cx="262" cy="34" r="24" fill="#ffd27a" opacity=".18"/>' : kalt ? '<circle cx="262" cy="26" r="9" fill="#e8f6fb" opacity=".85"/><circle cx="258" cy="23" r="8" fill="#12384a"/>' : '<g fill="#e8f0f2" opacity=".18"><ellipse cx="60" cy="24" rx="34" ry="7"/><ellipse cx="84" cy="19" rx="20" ry="7"/><ellipse cx="240" cy="30" rx="30" ry="6"/></g>'}
      ${haus}<rect y="98" width="300" height="20" fill="${boden}"/>${wagen(a.typ === 'nh3' ? 4 : 8, 88, 0.55)}${kalt ? schnee(300, 118, 20) : ''}</svg>`;
  }

  CM.bilder = { icon, start, anlage };
  CM.icon = icon;
})(typeof globalThis !== 'undefined' ? globalThis : this);
