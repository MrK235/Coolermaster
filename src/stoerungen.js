// Spielmodus „Störungsdienst“: versteckte Fehler, Messwerkzeuge, Notruf-Fälle, Zufallsfälle und Bewertung.
// Die Wirkung der Fehler rechnet src/sim.js (szen.stoerung); hier stehen Katalog, Ablauf und Texte. Kein DOM-Zugriff.
(function (root) {
  const CM = root.CM = root.CM || {};
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
  const z1 = v => CM.zahl(v, 1), z0 = v => CM.zahl(v, 0);
  const KAELTE = ['einzel', 'verbund', 'kws'];   // Anlagen mit Verflüssiger und Flüssigkeitsleitung (HFKW, R290)

  // ---------- Fehlerkatalog ----------
  // typen: Anlagentypen · ks: Fehler sitzt an einer Kühlstelle · beweis: Werkzeuge, die ihn eindeutig zeigen
  // dauer: Reparaturzeit in min · kosten: Material in €
  const FEHLER = {
    vschmutz: { name: 'Verflüssiger/Gaskühler verschmutzt', typen: [...KAELTE, 'booster'], beweis: ['verfluessiger'], dauer: 40, kosten: 35, tun: 'Lamellen gereinigt',
      hinweis: 'Hochdruck zu hoch und der Lüfter läuft voll? Dann geh raus und schau dir das Gerät an, bevor du an der Regelung drehst.',
      erklaerung: 'Zugesetzte Lamellen lassen kaum Luft durch. Die Verflüssigung steigt weit über die Außentemperatur, die Lüfter laufen auf 100 %, die Unterkühlung bleibt normal. Reinigen, dann fällt der Hochdruck sofort.' },
    luefterVF: { name: 'Lüfter am Verflüssiger/Gaskühler defekt', typen: [...KAELTE, 'booster'], beweis: ['verfluessiger'], dauer: 50, kosten: 420, tun: 'Lüftermotor getauscht',
      hinweis: 'Der Regler schreibt 100 % Drehzahl. Das heißt nur, dass er es gern hätte. Ob sich draußen alles dreht, sieht man nur draußen.',
      erklaerung: 'Ein Lüfter steht, der Regler merkt es nicht und fordert 100 %. Die Wirkung ist fast dieselbe wie bei Schmutz. Unterscheiden kann man beides nur mit einem Blick auf das Gerät.' },
    kmangel: { name: 'Kältemittelmangel (Leck)', typen: [...KAELTE, 'booster'], beweis: ['lecksuche'], neben: ['unterkuehlung', 'schauglas', 'sammler'], dauer: 90, kosten: 380, tun: 'Leck abgedichtet, geprüft und nachgefüllt',
      hinweis: 'Überhitzung hoch, Unterkühlung weg, Blasen im Glas: Bevor du nachfüllst, such das Leck. Nachfüllen ohne Lecksuche ist verboten und dumm.',
      erklaerung: 'Es fehlt Flüssigkeit: Die Unterkühlung geht gegen null, im Schauglas stehen Blasen, die Ventile öffnen ganz und die Überhitzung steigt trotzdem. Bei einem verstopften Trockner ist die Unterkühlung dagegen hoch.' },
    ngas: { name: 'Fremdgas (Luft) im System', typen: KAELTE, beweis: ['stillstand'], neben: ['unterkuehlung'], dauer: 110, kosten: 260, tun: 'Füllung abgesaugt, evakuiert und neu gefüllt',
      hinweis: 'Unterkühlung auffällig hoch, aber am Trockner kein Temperatursprung? Dann stimmen Druck und Temperatur nicht zusammen. Schalt ab und warte, bis alles gleich warm ist.',
      erklaerung: 'Luft sammelt sich im Verflüssiger und addiert ihren Druck. Das Manometer täuscht eine hohe Verflüssigung und eine hohe Unterkühlung vor. Beweis: Im Stillstand liegt der Druck über dem Sättigungsdruck der Umgebungstemperatur.' },
    trockner: { name: 'Filtertrockner verstopft', typen: KAELTE, beweis: ['trockner'], neben: ['unterkuehlung', 'schauglas'], dauer: 60, kosten: 90, tun: 'Filtertrockner getauscht',
      hinweis: 'Blasen im Schauglas, aber reichlich Unterkühlung davor? Dann bleibt die Flüssigkeit irgendwo hängen. Fass die Leitung an, vor und hinter dem Trockner.',
      erklaerung: 'Der Trockner drosselt die Flüssigkeit: Dahinter fällt der Druck, ein Teil verdampft und die Leitung wird kalt. Vor dem Trockner staut sich Flüssigkeit, die Unterkühlung steigt. Genau das unterscheidet ihn vom Kältemittelmangel.' },
    verdVentil: { name: 'Arbeitsventile im Verdichter undicht', typen: ['einzel', 'verbund'], beweis: ['strom'], dauer: 100, kosten: 640, tun: 'Ventilplatte getauscht',
      hinweis: 'Saugdruck zu hoch, Druckgas heiß und trotzdem keine Leistung? Dann pumpt der Verdichter im Kreis. Die Stromzange verrät ihn.',
      erklaerung: 'Heißgas strömt durch gebrochene Lamellen zurück in den Zylinder. Der Verdichter fördert weniger, zieht weniger Strom als nach Tabelle, und das Druckgas wird heißer. Der Saugdruck fällt nicht mehr auf den Sollwert.' },
    eevZu: { name: 'Expansionsventil klemmt fast geschlossen', typen: [...KAELTE, 'booster'], ks: true, beweis: ['ventil'], dauer: 45, kosten: 290, tun: 'Ventileinsatz getauscht',
      hinweis: 'Nur eine Kühlstelle ist warm, der Regler fordert 100 % und die Überhitzung bleibt hoch? Dann ist nicht der Regler schuld.',
      erklaerung: 'Der Regler fährt auf 100 %, das Ventil bleibt mechanisch fast zu. Der Verdampfer verhungert, die Überhitzung bleibt hoch. Die übrigen Kühlstellen sind in Ordnung. Das spricht gegen Kältemittelmangel.' },
    eevOffen: { name: 'Expansionsventil klemmt offen', typen: ['einzel', 'verbund', 'booster'], ks: true, beweis: ['ventil'], dauer: 45, kosten: 290, tun: 'Ventileinsatz getauscht',
      hinweis: 'Überhitzung null, obwohl der Regler schon zufährt? Vergleiche, was er will, mit dem, was das Ventil macht.',
      erklaerung: 'Das Ventil schließt nicht mehr. Der Verdampfer läuft über, die Überhitzung geht gegen null, Flüssigkeit erreicht den Verdichter. Der Raum wird zu kalt, obwohl der Thermostat längst zu ist.' },
    fuehlerSH: { name: 'Überhitzungsfühler lose oder nicht isoliert', typen: [...KAELTE, 'booster'], ks: true, beweis: ['fuehlerSH'], dauer: 20, kosten: 15, tun: 'Fühler neu montiert und isoliert',
      hinweis: 'Der Regler zeigt eine schöne Überhitzung, aber der Verdichter bekommt Flüssigkeit? Dann glaub dem Regler nicht. Miss selbst.',
      erklaerung: 'Der Fühler misst Umgebungsluft mit und meldet zu viel Überhitzung. Der Regler öffnet das Ventil weiter, bis der Verdampfer überläuft. Auf dem Display sieht alles normal aus.' },
    fuehlerRaum: { name: 'Raumfühler misst falsch', typen: ['einzel', 'verbund', 'booster'], ks: true, beweis: ['fuehlerRaum'], dauer: 20, kosten: 28, tun: 'Raumfühler getauscht',
      hinweis: 'Laut Anzeige ist alles gut, nur die Ware sieht das anders? Leg dein eigenes Thermometer daneben.',
      erklaerung: 'Der Fühler zeigt zu kalt an. Der Thermostat schaltet zu früh ab, die Anzeige steht brav auf Sollwert, und die Ware wird warm. Der Verdichter läuft dabei auffällig wenig.' },
    verdLuefter: { name: 'Verdampferlüfter defekt', typen: ['einzel', 'verbund', 'booster'], ks: true, beweis: ['verdampfer'], dauer: 35, kosten: 145, tun: 'Verdampferlüfter getauscht',
      hinweis: 'Das Ventil ist fast zu, die Überhitzung klein, und trotzdem wird es warm? Kälte ohne Luft bleibt am Verdampfer.',
      erklaerung: 'Ohne Luft nimmt der Verdampfer kaum Wärme auf. Das Ventil schließt, weil wenig verdampft, die Kühlstelle wird warm und der Verdampfer vereist. Bei einem klemmenden Ventil wäre die Überhitzung hoch.' },
    abtauheizung: { name: 'Abtauheizung defekt', typen: ['einzel', 'booster'], ks: true, elektrisch: true, beweis: ['heizung'], neben: ['verdampfer'], dauer: 55, kosten: 180, tun: 'Heizstab getauscht, Verdampfer abgetaut',
      hinweis: 'Ein Eisblock ist kein Fehler, er ist die Folge. Frag dich, warum er nicht mehr abtaut.',
      erklaerung: 'Der Heizstab ist durchgebrannt. Jede Abtauung endet über die Sicherheitszeit, der Reif wächst Runde für Runde weiter, bis keine Luft mehr durchgeht. Das Eis abzuschlagen hilft nur bis zum nächsten Tag.' },
    tuer: { name: 'Tür schließt nicht (Dichtung/Türheizung)', typen: ['einzel', 'verbund', 'booster'], ks: true, beweis: ['tuer'], neben: ['verdampfer'], dauer: 30, kosten: 110, tun: 'Türdichtung ersetzt, Tür eingestellt',
      hinweis: 'Die Anlage gibt alles und kommt nicht hinterher, aber jeder Messwert ist sauber? Dann ist es nicht die Kälte, sondern die Wärme.',
      erklaerung: 'Durch den Spalt strömt warme, feuchte Luft. Die Last steigt, der Verdampfer bereift schneller, das Ventil steht weit offen, die Überhitzung ist normal. Die Kältetechnik ist gesund, das Gebäude nicht.' },
    hpvKlemmt: { name: 'Hochdruckventil klemmt', typen: ['booster'], beweis: ['regelventile'], dauer: 60, kosten: 780, tun: 'Hochdruckventil getauscht',
      hinweis: 'Hochdruck weit über Soll, aber der Gaskühleraustritt ist kühl? Dann liegt es nicht an der Luftseite. Wohin will das Gas?',
      erklaerung: 'Das Ventil bleibt bei etwa einem Viertel Öffnung hängen. Der Hochdruck steigt weit über den Sollwert, der Sammler bekommt zu wenig. Der Gaskühleraustritt bleibt normal, das schließt Schmutz und Lüfter aus.' },
    mdvOffen: { name: 'Mitteldruckventil schließt nicht', typen: ['booster'], beweis: ['regelventile'], dauer: 60, kosten: 560, tun: 'Mitteldruckventil getauscht',
      hinweis: 'Der Mitteldruck sackt weg und die MT-Verdichter schuften? Frag dich, wo das Gas hin verschwindet.',
      erklaerung: 'Das Flashgasventil steht offen, obwohl der Regler 0 % fordert. Der Sammlerdruck fällt, das Gas landet auf der MT-Saugseite und muss von ganz unten neu verdichtet werden. Der Stromverbrauch steigt.' }
  };

  // ---------- Messwerkzeuge ----------
  // messen(m) → { text, auff } mit den wahren Werten aus sim.messwerte(); minuten: so lange läuft die Anlage währenddessen weiter
  const steht = 'Der Verdichter steht gerade, der Wert ist nicht aussagekräftig.';
  const WERKZEUGE = {
    verfluessiger: { name: 'Verflüssiger/Gaskühler ansehen', icon: 'auge', min: 6, typen: [...KAELTE, 'booster'], messen: m =>
      m.luefterDefekt > 0.3 ? { auff: true, text: `Ein Lüfter steht still, obwohl der Regler ${z0(m.nLuefter)} % fordert. Die Lamellen sind sauber.` }
        : m.lamellen < 0.7 ? { auff: true, text: 'Die Lamellen sind mit Flaum und Staub zugesetzt, es kommt kaum Luft durch. Alle Lüfter drehen.' }
          : { text: 'Lamellen sauber, alle Lüfter drehen, Luft kommt gut durch.' } },
    unterkuehlung: { name: 'Unterkühlung messen', icon: 'thermo', min: 8, typen: KAELTE, laeuft: true, messen: m => !m.laeuft ? { text: steht }
      : { auff: m.uk < 1 || m.uk > 5, text: `Flüssigkeitsleitung ${z1(m.tFl)} °C, Sättigung nach Hochdruck ${z1(m.tFl + m.uk)} °C: Unterkühlung ${z1(m.uk)} K${m.uk < 1 ? ', viel zu wenig' : m.uk > 5 ? ', auffällig hoch' : ', in Ordnung'} (üblich 2 bis 5 K).` } },
    schauglas: { name: 'Schauglas ansehen', icon: 'lupe', min: 3, typen: KAELTE, laeuft: true, messen: m => !m.laeuft ? { text: steht }
      : m.xFl > 0.02 ? { auff: true, text: 'Dichte Blasen im Schauglas: Vor den Expansionsventilen kommt keine reine Flüssigkeit an.' } : { text: 'Schauglas klar, keine Blasen, Feuchteindikator grün.' } },
    trockner: { name: 'Temperatur am Filtertrockner', icon: 'trockner', min: 6, typen: KAELTE, laeuft: true, messen: m => { const d = m.tFl - m.tNachTr; return !m.laeuft ? { text: steht }
      : { auff: d > 1.5, text: `Vor dem Trockner ${z1(m.tFl)} °C, dahinter ${z1(m.tNachTr)} °C.${d > 1.5 ? ` ${z1(d)} K Sprung: Hier drosselt etwas.` : ' Kein Unterschied, der Trockner ist frei.'}` }; } },
    stillstand: { name: 'Stillstandsdruck prüfen', icon: 'pause', min: 25, typen: KAELTE, messen: m => { const t = m.tA + 0.4 + 7 * m.ngas; return { auff: m.ngas > 0.3, text: `Verdichter aus, 20 min gewartet. Der Druck entspricht ${z1(t)} °C Sättigung, der Verflüssiger hat ${z1(m.tA)} °C.${m.ngas > 0.3 ? ' Das passt nicht zusammen: Im System ist mehr als nur Kältemittel.' : ' Druck und Temperatur passen zusammen.'}` }; } },
    lecksuche: { name: 'Lecksuche', icon: 'leck', min: 20, typen: [...KAELTE, 'booster'], messen: m => m.leck > 0.3 ? { auff: true, text: 'Das Lecksuchgerät schlägt an einer Verschraubung an, darunter glänzt ein Ölfleck.' } : { text: 'Alle Verbindungen abgefahren, kein Ausschlag, keine Ölspuren.' } },
    sammler: { name: 'Sammlerstand prüfen', icon: 'tank', min: 3, typen: ['booster'], messen: m => ({ auff: m.level < 0.12, text: `Flüssigkeitsstand im Sammler ${z0(m.level * 100)} %.${m.level < 0.12 ? ' Praktisch leer, an den Ventilen kommt Gas an.' : ' Genug Vorrat.'}` }) },
    strom: { name: 'Stromaufnahme Verdichter', icon: 'blitz', min: 10, typen: ['einzel', 'verbund', 'booster'], laeuft: true, messen: m => !m.laeuft || !(m.pelIst > 0) ? { text: steht }
      : { auff: m.foerder < 0.8, text: `${m.name}: gemessen ${z1(m.pelIst)} kW, laut Tabelle für diesen Betriebspunkt ${z1(m.pelIst / m.foerder)} kW. Druckgas ${z0(m.td)} °C.${m.foerder < 0.8 ? ' Der Verdichter zieht viel zu wenig: Er fördert nicht.' : ' Passt zusammen.'}` } },
    regelventile: { name: 'HD- und MD-Ventil prüfen', icon: 'ventil', min: 12, typen: ['booster'], messen: m => { const h = m.hpv80 < 60, d = m.mdv0 > 10;
      return { auff: h || d, text: `Hubprobe von Hand. Hochdruckventil: 80 % vorgegeben, ${z0(m.hpv80)} % gemessen.${h ? ' Es hängt.' : ''} Mitteldruckventil: 0 % vorgegeben, ${z0(m.mdv0)} % gemessen.${d ? ' Es schließt nicht.' : ''}${h || d ? '' : ' Beide Ventile folgen sauber.'}` }; } },
    fuehlerRaum: { name: 'Eigenes Thermometer im Raum', icon: 'thermo', min: 10, ks: true, typen: ['einzel', 'verbund', 'booster'], messen: m => { const d = m.ks.tLuft - m.ks.tLuftMess; return { auff: Math.abs(d) > 1.5, text: `${m.ks.name}: Referenzthermometer ${z1(m.ks.tLuft)} °C, Regleranzeige ${z1(m.ks.tLuftMess)} °C.${Math.abs(d) > 1.5 ? ` Der Raumfühler lügt um ${z1(Math.abs(d))} K.` : ' Stimmt überein.'}` }; } },
    fuehlerSH: { name: 'Überhitzung selbst messen', icon: 'fuehler', min: 12, ks: true, typen: [...KAELTE, 'booster'], laeuft: true, messen: m => { const d = m.ks.shMess - m.ks.sh; return !m.laeuft || !m.ks.anf ? { text: `${m.ks.name}: Gerade kein Kühlbetrieb, der Wert ist nicht aussagekräftig.` }
      : { auff: d > 3, text: `${m.ks.name}: eigenes Messgerät ${z1(m.ks.sh)} K, Regleranzeige ${z1(m.ks.shMess)} K.${d > 3 ? ' Der Fühler hängt lose am Rohr, die Isolierung fehlt.' : ' Stimmt überein, der Fühler sitzt fest.'}` }; } },
    ventil: { name: 'Expansionsventil prüfen', icon: 'ventil', min: 14, ks: true, typen: [...KAELTE, 'booster'], messen: m => { const auf = m.ks.hub0 > 15, zu = !auf && m.ks.hub80 < 55; return { auff: zu || auf,
      text: `${m.ks.name}: Hubprobe von Hand, 80 % vorgegeben: ${z0(m.ks.hub80)} %, 0 % vorgegeben: ${z0(m.ks.hub0)} %.${zu ? ' Das Ventil hängt fast geschlossen.' : auf ? ' Das Ventil schließt nicht mehr.' : ' Das Ventil folgt dem Signal.'}` }; } },
    verdampfer: { name: 'Verdampfer öffnen', icon: 'kristall', min: 10, ks: true, typen: ['einzel', 'verbund', 'booster'], messen: m => { const l = m.ks.luefter < 0.6, e = m.ks.eis > 1.3; return { auff: l || e,
      text: `${m.ks.name}: Reif ${m.ks.eis > 1.3 ? 'als dicker Eispanzer über dem ganzen Block' : m.ks.eis > 0.5 ? 'gleichmäßig, noch im Rahmen' : 'nur dünn'}. ${l ? 'Der Lüftermotor steht.' : m.ks.abtau ? 'Abtauung läuft gerade.' : 'Die Lüfter drehen.'}` }; } },
    heizung: { name: 'Abtauheizung durchmessen', icon: 'heizung', min: 12, ks: true, elektrisch: true, typen: ['einzel', 'booster'], messen: m => m.ks.abtauArt !== 'elektrisch' ? { text: `${m.ks.name}: Umluftabtauung, hier gibt es keine Heizung.` }
      : m.ks.heizung < 0.5 ? { auff: true, text: `${m.ks.name}: Heizstab hat unendlichen Widerstand, also Drahtbruch.` } : { text: `${m.ks.name}: Widerstand wie auf dem Typenschild, die Heizung ist in Ordnung.` } },
    tuer: { name: 'Tür und Dichtung ansehen', icon: 'tuer', min: 3, ks: true, typen: ['einzel', 'verbund', 'booster'], messen: m => m.ks.tuer > 0.3 ? { auff: true, text: `${m.ks.name}: Handbreiter Spalt, die Dichtung ist vereist und verzogen. Es zieht warme Luft hinein.` } : { text: `${m.ks.name}: Schließt sauber, die Dichtung liegt an.` } }
  };

  const passt = (f, def) => f.typen.includes(def.typ) && (!f.elektrisch || def.kuehlstellen.some(k => k.abtauArt === 'elektrisch'));
  // „Verflüssiger/Gaskühler“ passend zur Anlage benennen
  const benenne = (name, def) => name.replace('Verflüssiger/Gaskühler', def.typ === 'booster' ? 'Gaskühler' : 'Verflüssiger');
  const fehlerName = (id, def) => benenne(FEHLER[id].name, def);
  const kandidaten = def => Object.entries(FEHLER).filter(([, f]) => passt(f, def)).map(([id, f]) => ({ ...f, id, name: benenne(f.name, def) }));
  const werkzeuge = def => Object.entries(WERKZEUGE).filter(([, w]) => passt(w, def)).map(([id, w]) => ({ ...w, id, name: benenne(w.name, def) }));

  // ---------- Notrufe ----------
  // basis: Kampagnen-Einsatz, dessen Anlage (gut eingeregelt) verwendet wird
  const SCHICHTEN = [
    { titel: 'Frühdienst', text: 'Einzelanlagen: ein Fehler, wenige Kandidaten' },
    { titel: 'Spätdienst', text: 'Verbund und Tiefkühlung: Welche Kühlstelle lügt?' },
    { titel: 'Nachtdienst', text: 'CO₂ und knifflige Fälle' }
  ];
  const FAELLE = [
    { id: 'S1', schicht: 0, titel: 'Die Milch wird warm', basis: 'L1', fehler: 'vschmutz', staerke: 1, klima: { tMittel: 25, amplitude: 6 }, ankunftH: 14, wer: 'Hofkäserei Lüders',
      anruf: '„Moin, hier ist die Käserei Lüders. Seit Mittag brummt der Kasten hinterm Haus wie verrückt und die Milch wird trotzdem warm. Ach ja, die Pappeln blühen gerade, alles ist weiß.“' },
    { id: 'S2', schicht: 0, titel: 'Es zischt nicht mehr', basis: 'L2', fehler: 'kmangel', staerke: 0.9, klima: { tMittel: 17, amplitude: 6 }, ankunftH: 11, wer: 'Fleischerei Voss',
      anruf: '„Voss hier. Die Zelle hält nicht mehr. Vorgestern war hier der Stapler zugange, seitdem riecht es am Rohr ein bisschen nach Öl. Hat aber bestimmt nichts zu sagen.“' },
    { id: 'S3', schicht: 0, titel: 'Die Anzeige lügt', basis: 'L1', fehler: 'fuehlerRaum', staerke: 0.9, ziel: 'K1', klima: { tMittel: 15, amplitude: 6 }, ankunftH: 10, wer: 'Hofkäserei Lüders',
      anruf: '„Schon wieder Lüders. Am Regler steht alles richtig, aber der Käse schwitzt. Meine Frau sagt, ich soll nicht auf den Käse hören, sondern auf die Anzeige. Ich höre auf den Käse.“' },
    { id: 'S4', schicht: 0, titel: 'Klopfzeichen', basis: 'L2', fehler: 'eevOffen', staerke: 0.9, ziel: 'K1', klima: { tMittel: 16, amplitude: 6 }, ankunftH: 9, wer: 'Fleischerei Voss',
      anruf: '„Voss. Der Verdichter klopft, die Saugleitung ist bis zum Gerät weiß bereift, und im Kühlraum wird es kälter und kälter. Das ist doch gut, oder?“' },
    { id: 'S5', schicht: 0, titel: 'Der Rohrabschneider', basis: 'L2', fehler: 'trockner', staerke: 0.95, klima: { tMittel: 19, amplitude: 6 }, ankunftH: 13, wer: 'Kantine Reederei Thomsen',
      anruf: '„Gestern war ein Monteur von Krahl da und hat an der Leitung gelötet, ohne Schutzgas, hat Ihr Azubi gesagt. Heute kühlt sie immer schlechter. Der Mann geht nicht ans Telefon.“' },
    { id: 'S6', schicht: 1, titel: 'Nur die Fleischtheke', basis: 'L4', fehler: 'eevZu', staerke: 0.95, ziel: 'K3', klima: { tMittel: 18, amplitude: 6 }, ankunftH: 11, wer: 'Frischmarkt, Filiale 12',
      anruf: '„Frischmarkt, Aydin. Alles läuft, nur die Fleischtheke wird warm. Eine von sechs. Ich habe in zwei Stunden das Veterinäramt im Haus.“' },
    { id: 'S7', schicht: 1, titel: 'Der Eisblock', basis: 'L3', fehler: 'abtauheizung', staerke: 1, ziel: 'K1', klima: { tMittel: 20, amplitude: 6 }, ankunftH: 21, vorlauf: 26, eis: true, wer: 'Fischhandel Petersen',
      anruf: '„Petersen, Fischhandel. Im TK-Raum hängt ein Eisblock, so groß wie meine Schwiegermutter. Gestern habe ich ihn abgeschlagen, heute ist er wieder da.“' },
    { id: 'S8', schicht: 1, titel: 'Luft gekauft', basis: 'L4', fehler: 'ngas', staerke: 1, klima: { tMittel: 23, amplitude: 6 }, ankunftH: 14, wer: 'Frischmarkt, Filiale 7',
      anruf: '„Aydin noch mal, andere Filiale. Letzte Woche hat hier jemand anders einen Verdichter getauscht, angeblich ging das ohne Vakuumpumpe ganz schnell. Seitdem ist die Stromrechnung zum Weinen.“' },
    { id: 'S9', schicht: 1, titel: 'Müder Kolben', basis: 'L3', fehler: 'verdVentil', staerke: 1, klima: { tMittel: 21, amplitude: 6 }, ankunftH: 13, wer: 'Fischhandel Petersen',
      anruf: '„Petersen. Der Verdichter läuft seit heute Morgen durch, ohne Pause, aber es wird nicht kälter. Er klingt auch so hohl.“' },
    { id: 'S10', schicht: 1, titel: 'Windstille', basis: 'L4', fehler: 'verdLuefter', staerke: 1, ziel: 'K6', klima: { tMittel: 17, amplitude: 6 }, ankunftH: 10, wer: 'Frischmarkt, Filiale 12',
      anruf: '„In der Kühlzelle ist es so schön ruhig heute, sagt mein Lagerist. Die Joghurts finden das weniger schön, die werden gerade warm.“' },
    { id: 'S11', schicht: 2, titel: 'Alles im grünen Bereich', basis: 'L4', fehler: 'fuehlerSH', staerke: 1, ziel: 'K4', klima: { tMittel: 16, amplitude: 6 }, ankunftH: 3, wer: 'Leitstelle, Filiale 3',
      anruf: '„Leitstelle, Wanda hier. Die Fernüberwachung meldet Flüssigkeit am Verdichter. Ich habe alle Reglerwerte durchgesehen, da ist nichts. Irgendwer sagt nicht die Wahrheit.“' },
    { id: 'S12', schicht: 2, titel: 'Der Druck steigt', basis: 'L7', fehler: 'hpvKlemmt', staerke: 1, klima: { tMittel: 24, amplitude: 6 }, ankunftH: 15, wer: 'Leitstelle, Markt am Hafen',
      anruf: '„Wanda. Markt am Hafen, CO₂-Booster, Hochdruckalarm. Gaskühler wurde letzte Woche gereinigt, ich habe die Rechnung vor mir liegen. Fahr bitte zügig.“' },
    { id: 'S13', schicht: 2, titel: 'Loch im Eimer', basis: 'L7', fehler: 'mdvOffen', staerke: 1, klima: { tMittel: 16, amplitude: 6 }, ankunftH: 2, wer: 'Leitstelle, Filiale 9',
      anruf: '„Wanda. Filiale 9: Der Mitteldruck ist im Keller und die MT-Verdichter laufen alle. Nachts um zwei. Da verdichtet jemand Gas im Kreis.“' },
    { id: 'S14', schicht: 2, titel: 'Der kalte Flur', basis: 'L7', fehler: 'tuer', staerke: 1, ziel: 'L3', klima: { tMittel: 18, amplitude: 6 }, ankunftH: 23, wer: 'Leitstelle, Markt am Hafen',
      anruf: '„Wanda. TK-Zelle am Hafen, Temperatur steigt seit Ladenschluss. Druck gut, Ventil gut, Überhitzung gut. Ich verstehe es nicht. Der Nachtwächter sagt nur, der Flur sei so kalt.“' },
    { id: 'S15', schicht: 2, titel: 'Der schleichende Verlust', basis: 'L7', fehler: 'kmangel', staerke: 0.95, klima: { tMittel: 22, amplitude: 6 }, ankunftH: 5, wer: 'Leitstelle, Filiale 9',
      anruf: '„Wanda. Filiale 9 schon wieder. Diesmal werden alle Regale gleichzeitig warm, langsam, seit Mitternacht. Die Verdichter laufen kaum. Das gefällt mir gar nicht.“' }
  ];

  // Aufzeichnung beginnt vor dem Fehler; der Anruf kommt, sobald die Ware das Sollband verlässt oder die Anlage Alarm schlägt,
  // spätestens nach „vor“ Stunden. Danach fährt man „anfahrt“ Minuten und hat „frist“ Stunden Zeit.
  const STUNDEN = { vor: 7, fehlerNach: 1.5, frist: 7, anfahrt: 20 };

  /** Fall in einen spielbaren Einsatz übersetzen (gleiche Form wie ein Kampagnen-Level) */
  function einsatz(fall) {
    const b = CM.szenarien.LEVEL.find(l => l.id === fall.basis);
    const vor = fall.vorlauf || STUNDEN.vor, roh = fall.ankunftH - STUNDEN.vor + (fall.vorlauf ? STUNDEN.vor - fall.vorlauf : 0), start = roh < 0 ? roh + 24 : roh;
    return {
      ...b, id: fall.id, kapitel: null, modus: 'stoerung', fall, titel: fall.titel, untertitel: `${fall.wer} · ${b.anlage.name}`, briefing: fall.anruf, ziele: [], bonus: null, auswahl: [],
      szenario: { seed: fall.seed || 5000 + [...fall.id].reduce((s, c) => s * 7 + c.charCodeAt(0), 0) % 9000, startH: start, dauerH: vor + STUNDEN.frist + 1, klima: { rF: 0.6, ...fall.klima }, ereignisse: [], lastprofil: b.szenario.lastprofil, wareFatalH: 2.5,
        stoerung: { typ: fall.fehler, ziel: fall.ziel, staerke: fall.staerke, startH: start + (fall.vorlauf ? 0 : STUNDEN.fehlerNach), rampeH: 0.6 } },
      spaetestens: (start + vor) * 3600, werk: b.referenz, fokus: [], wissen: []
    };
  }

  /** Neuen Störungseinsatz starten: Anlage bis zur Ankunft laufen lassen */
  function starte(level) {
    const def = CM.anlagen.baue(level.anlage, level.referenzWahl || {});
    const P = CM.anlagen.mische(CM.anlagen.werkseinstellung(def), level.referenz);
    const sim = CM.sim.erstelle(def, level.szenario, P);
    const zuWarm = () => sim.zustand().ks.some((z, i) => { const k = def.kuehlstellen[i]; return k.art !== 'wasser' && (z.tWare > k.tSoll + k.tol || z.tWare < k.tSoll - k.tol); });
    const alarm = () => Object.entries(sim.st.alarme).filter(([c]) => !c.startsWith('ware')).reduce((s, [, n]) => s + n, 0) >= 2;
    sim.lauf(level.szenario.stoerung.startH * 3600 + 1800);
    while (sim.t < level.spaetestens - 1 && !zuWarm() && !alarm()) sim.lauf(sim.t + 300);
    const anruf = sim.t;
    sim.lauf(sim.t + STUNDEN.anfahrt * 60);
    for (const k of Object.values(sim.st.ks)) k.kritH = 0;   // die Uhr für Warenverlust läuft erst ab der Ankunft
    const ks = level.fall.ziel || def.kuehlstellen[0].id;
    return { level, def, sim, P, anruf, ankunft: sim.t, fristEnde: sim.t + STUNDEN.frist * 3600, protokoll: [], falsch: [], geloest: false, hinweis: 0, reparatur: null, material: 0, ks,
      basis: Object.fromEntries(def.kuehlstellen.map(k => [k.id, { ...sim.st.ks[k.id] }])) };
  }

  /** Messung ausführen: Die Anlage läuft so lange weiter; braucht das Werkzeug einen laufenden Verdichter, wartet man bis zu 25 min */
  function messe(f, id, ksId) {
    const w = WERKZEUGE[id], sim = f.sim, t0 = sim.t;
    sim.lauf(sim.t + w.min * 60);
    if (w.laeuft) for (let i = 0; i < 25 && !sim.fertig; i++) {
      const m = sim.messwerte(ksId);
      if (m.laeuft && (!w.ks || (m.ks.anf && !m.ks.abtau && m.ks.uIst > 3)) && (id !== 'strom' || m.pelIst > 0)) break;   // Führungsverdichter muss laufen
      sim.lauf(sim.t + 60);
    }
    const r = w.messen(sim.messwerte(ksId));
    const e = { t: sim.t, art: 'messung', id, ks: w.ks ? ksId : null, name: benenne(w.name, f.def), icon: w.icon, text: r.text, auff: !!r.auff, min: Math.round((sim.t - t0) / 60) };
    f.protokoll.push(e);
    return e;
  }

  /** Diagnose stellen und reparieren. Falsch: Teil umsonst getauscht, Zeit weg. Richtig: Fehler behoben, Anlage läuft 60 min nach */
  function diagnose(f, id) {
    const F = FEHLER[id], sim = f.sim, richtig = id === f.level.fall.fehler;
    if (f.geloest || f.falsch.includes(id)) return null;
    if (richtig) f.reparatur = sim.t;
    f.material += F.kosten;
    sim.lauf(sim.t + F.dauer * 60);
    const e = { t: sim.t, art: 'diagnose', id, name: benenne(F.name, f.def), icon: richtig ? 'haken' : 'diagnose', auff: !richtig, min: F.dauer,
      text: richtig ? `${F.tun}. Die Anlage erholt sich.` : `${F.tun}. An den Werten ändert sich nichts, das war es nicht. ${F.dauer} min und ${F.kosten} € Material sind weg.` };
    f.protokoll.push(e);
    if (richtig && !sim.st.fatal) { sim.behebe(); f.geloest = true; sim.lauf(sim.t + 3600); }
    else if (!richtig) f.falsch.push(id);
    return e;
  }

  /** Tipp der Meisterin: kostet Punkte */
  function hinweis(f) { f.hinweis = 1; return FEHLER[f.level.fall.fehler].hinweis; }

  const TEILE = { diagnose: 50, zeit: 25, ware: 25 };
  /** Bewertung eines Störungseinsatzes (Punkte, Sterne wie in der Kampagne) */
  function bewerte(f) {
    const st = f.sim.st, fatal = st.fatal, tFertig = f.reparatur ?? f.sim.t, minuten = (tFertig - f.ankunft) / 60;
    const dia = f.geloest ? klemm(1 - (f.falsch.length ? 0.4 + 0.3 * (f.falsch.length - 1) : 0) - f.hinweis * 0.2, 0, 1) : 0;
    const zeit = f.geloest ? klemm(1 - (minuten - 40) / 160, 0, 1) : 0;
    // Ware: Abweichung nach der Ankunft (davor kann niemand etwas dafür)
    const dauerH = Math.max(0.5, (f.sim.t - f.ankunft) / 3600);
    const ware = Math.min(...f.def.kuehlstellen.map(k => { const s = st.ks[k.id], b = f.basis[k.id]; return klemm(1 - (s.abwKh - b.abwKh) / dauerH / 5 - (s.kritH - b.kritH) * 0.7, 0, 1); }));
    let punkte = Math.round(dia * TEILE.diagnose + zeit * TEILE.zeit + ware * TEILE.ware);
    if (fatal || !f.geloest) punkte = Math.min(punkte, 40);
    const S = CM.bewertung.STERNE;
    const arbeit = (f.sim.t - f.ankunft) / 3600 * 96;
    return { punkte, sterne: f.geloest && !fatal ? S.filter(g => punkte >= g).length : 0, bestanden: f.geloest && !fatal && punkte >= S[0], minuten, fatal,
      teile: [{ titel: 'Diagnose', anteil: dia, max: TEILE.diagnose }, { titel: 'Zeit bis zur Reparatur', anteil: zeit, max: TEILE.zeit }, { titel: 'Ware gerettet', anteil: ware, max: TEILE.ware }],
      rechnung: { arbeit, material: f.material, summe: arbeit + f.material }, messungen: f.protokoll.filter(p => p.art === 'messung').length };
  }

  /** Rufbereitschaft: zufälliger Fall, mit der Serie steigt die Schwierigkeit */
  const ANRUFE = ['„Wanda, Leitstelle. {wer} meldet Übertemperatur, mehr weiß ich nicht. Du bist am nächsten dran.“', '„Wanda. Alarm bei {wer}. Der Kunde sagt, gestern ging es noch. Das sagen sie immer.“', '„Leitstelle. {wer}, Temperatur läuft weg. Der Hausmeister hat schon mal alles aus- und wieder eingeschaltet.“', '„Wanda hier. {wer}. Es ist laut, sagt der eine. Es ist leise, sagt der andere. Schau bitte selbst.“'];
  const KUNDEN = { L1: ['Hofkäserei Lüders', 'Blumenhof Jansen'], L2: ['Fleischerei Voss', 'Kantine Reederei Thomsen'], L3: ['Fischhandel Petersen', 'Eisdiele Venezia'], L4: ['Frischmarkt, Filiale 12', 'Frischmarkt, Filiale 7'], L7: ['Markt am Hafen', 'Frischmarkt, Filiale 9'] };
  function zufallsFall(seed, serie = 0) {
    let s = (seed * 48271 + 11) % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) r();
    const w = l => l[Math.floor(r() * l.length)];
    const basis = w(serie < 2 ? ['L1', 'L2', 'L3'] : serie < 5 ? ['L2', 'L3', 'L4', 'L4'] : ['L3', 'L4', 'L7', 'L7']);
    const def = CM.anlagen.baue(CM.szenarien.LEVEL.find(l => l.id === basis).anlage, {});
    const fehler = w(kandidaten(def)), id = fehler.id;
    const zk = fehler.ks ? w(def.kuehlstellen.filter(k => !fehler.elektrisch || k.abtauArt === 'elektrisch')) : null, wer = w(KUNDEN[basis]);
    const lang = id === 'abtauheizung';
    return { id: 'RB', schicht: null, titel: `Rufbereitschaft: ${wer}`, basis, fehler: id, ziel: zk ? zk.id : undefined, staerke: (basis === 'L3' && id !== 'abtauheizung' ? (id === 'kmangel' ? 0.55 : 0.78) : basis === 'L1' ? 0.88 : 0.92) + 0.06 * r(), klima: { tMittel: Math.round((id === 'vschmutz' || id === 'luefterVF' || id === 'ngas' || id === 'hpvKlemmt' ? 21 : 15) + r() * 5), amplitude: 6 },
      ankunftH: lang ? 20 : Math.floor(r() * 24), vorlauf: lang ? 26 : undefined, wer, seed, anruf: w(ANRUFE).replace('{wer}', wer) };
  }

  CM.stoerungen = { fehlerName, FEHLER, WERKZEUGE, FAELLE, SCHICHTEN, TEILE, kandidaten, werkzeuge, einsatz, starte, messe, diagnose, hinweis, bewerte, zufallsFall };
})(typeof globalThis !== 'undefined' ? globalThis : this);
