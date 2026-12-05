// Deutsche Zahlendarstellung für Anzeige und Texte (Dezimalkomma). Eingabefelder (type=number) bleiben unberührt.
(function (root) {
  const CM = root.CM = root.CM || {};
  /** Zahl mit festen Nachkommastellen und Komma, '–' für ungültige Werte */
  CM.zahl = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–';
  /** Fertigen Anzeigetext umstellen: jeder Dezimalpunkt zwischen zwei Ziffern wird zum Komma */
  CM.de = s => String(s).replace(/(\d)\.(\d)/g, '$1,$2');
  /** HTML-Sonderzeichen maskieren (für innerHTML und Attribute) */
  CM.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** Sterne als Text: ★★☆ */
  CM.sterneText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
})(typeof globalThis !== 'undefined' ? globalThis : this);
