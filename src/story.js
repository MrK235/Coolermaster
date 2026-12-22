// Storyline: Figuren mit Porträts (SVG), Akte der Kampagne, Szenen vor und nach den Einsätzen, Laufbahn.
// Reine Daten und Funktionen ohne DOM-Zugriff; die Anzeige übernimmt src/app.js.
(function (root) {
  const CM = root.CM = root.CM || {};

  // ---------- Figuren ----------
  const FIGUREN = {
    ilse: { name: 'Ilse Brandt', rolle: 'Kältemeisterin, Brandt Kältetechnik', farbe: '#38bfe0' },
    jojo: { name: 'Jojo', rolle: 'Azubi, zweites Lehrjahr', farbe: '#d28e05' },
    falk: { name: 'Dr. Henrik Falk', rolle: 'Planungsbüro Falk & Partner', farbe: '#9887ef' },
    aydin: { name: 'Mira Aydin', rolle: 'Technikchefin, Frischmarkt', farbe: '#00a888' },
    wanda: { name: 'Wanda', rolle: 'Leitstelle Störungsdienst', farbe: '#e76624' },
    krahl: { name: 'Ruben Krahl', rolle: 'Krahl KälteExpress', farbe: '#dc3c3d' }
  };

  let nr = 0;
  /** Porträt als SVG-Text (viewBox 80 × 80) */
  function portrait(id) {
    const f = FIGUREN[id]; if (!f) return '';
    const g = 'pt' + (++nr);
    const kopf = (haut, o = {}) => `<path d="M33 46h14v12h-14z" fill="${haut}"/><path d="M33 51q7 6 14 0v3q-7 6-14 0z" fill="#000" opacity=".16"/><ellipse cx="40" cy="35" rx="${o.rx || 12.5}" ry="15" fill="${haut}"/><circle cx="${40 - (o.rx || 12.5)}" cy="36" r="2.6" fill="${haut}"/><circle cx="${40 + (o.rx || 12.5)}" cy="36" r="2.6" fill="${haut}"/>`;
    const augen = (y = 35, braue = '#3b2a20', d = 0) => `<circle cx="35" cy="${y}" r="1.5" fill="#1a1412"/><circle cx="45" cy="${y}" r="1.5" fill="#1a1412"/><path d="M32 ${y - 4 + d}q3-${1.6 - d} 6 ${-d}M42 ${y - 4}q3-${1.6 - d} 6 ${d}" stroke="${braue}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    const mund = (p, c = '#8b4a3c') => `<path d="${p}" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    const nase = '<path d="M40 36.5l-1.6 4h2.6" stroke="#000" stroke-opacity=".25" stroke-width="1.1" fill="none" stroke-linecap="round"/>';
    const jacke = (c, c2, extra = '') => `<path d="M12 82q1-22 21-25l7 6 7-6q20 3 21 25z" fill="${c}"/><path d="M33 57l7 6 7-6 2 3-9 10-9-10z" fill="${c2}"/>${extra}`;
    const T = {
      ilse: () => jacke('#1f5f78', '#d9e6ea', '<path d="M20 70h10v5h-10z" fill="#d28e05"/><path d="M52 62l3 20" stroke="#174a5e" stroke-width="1.6"/>') + '<path d="M26 34q-3-19 14-20 17 1 14 20 2 6-1 9l-2-12q-11-1-15-8-3 7-7 8l-2 12q-3-4-1-9z" fill="#c9ced1"/>' + kopf('#eec3a2') + '<path d="M27 34q-1-17 13-17.500t13 17.500q-4-9-9-11-7 6-17 11z" fill="#d7dcde"/>' + augen(35, '#8d9499') + '<circle cx="35" cy="35" r="4.300" fill="none" stroke="#24343b" stroke-width="1.300"/><circle cx="45" cy="35" r="4.300" fill="none" stroke="#24343b" stroke-width="1.300"/><path d="M39.300 35h1.400" stroke="#24343b" stroke-width="1.300"/>' + nase + mund('M35.500 44q4.500 2.500 9-.5'),
      jojo: () => jacke('#c67a06', '#22343c', '<path d="M31 60v22M49 60v22" stroke="#8a5503" stroke-width="3"/>') + kopf('#d9a47c', { rx: 12 }) + '<path d="M27 32q-2-16 13-16t13 16l-2.500 1q0-6-3-8-9 3-18 0-2 3-2 8z" fill="#3a2416"/><path d="M25 26q2-14 15-14t15 14z" fill="#22343c"/><path d="M24 26h33q4 .5 5 3-12-1.500-38-.5z" fill="#1a2930"/><path d="M36 17h8v4h-8z" fill="#d28e05"/>' + augen(35, '#3a2416') + nase + mund('M34.500 43q5.500 5.500 11 0') + '<circle cx="32" cy="40" r="1.700" fill="#c4744d" opacity=".5"/><circle cx="48" cy="40" r="1.700" fill="#c4744d" opacity=".5"/>',
      falk: () => jacke('#3b3557', '#e8e6f2', '<path d="M38.500 63h3l1.500 12-3 5-3-5z" fill="#9887ef"/>') + kopf('#f0cdb0', { rx: 11.5 }) + '<path d="M28 31q0-14 12-14t12.500 14q-2-7-6-8.500-8 2-13-1.500-4 3-5.500 10z" fill="#5b4a3a"/><path d="M29 41q1 10 11 10.500 10-.5 11-10.500-2 3-5 3.200-6-3.500-12 0-3-.2-5-3.200z" fill="#5b4a3a"/>' + augen(34.5, '#4a3b2d', 0.6) + '<path d="M30.500 32h8.500v5h-8.500zM41 32h8.500v5h-8.500zM39 33.500h2" fill="none" stroke="#1c1a2b" stroke-width="1.200"/>' + nase + mund('M37 45.500h6', '#6d3b30'),
      aydin: () => '<path d="M23 60q-3-46 17-46t17 46q-5 4-9 2v-20h-16v20q-4 2-9-2z" fill="#241a1c"/>' + jacke('#0e7a66', '#f3efe6', '<circle cx="54" cy="68" r="3.500" fill="#fff"/><path d="M52.500 68l1.200 1.200 2-2.200" stroke="#0e7a66" stroke-width="1.100" fill="none"/>') + kopf('#d3a07a', { rx: 11.5 }) + '<path d="M28 36q-1-18 12-18 14 0 12.500 18-1-9-5-12-7 6-14 5-4 1-5.500 7z" fill="#2b1f21"/>' + augen(35, '#241a1c') + nase + mund('M35.500 43.500q4.500 3 9 0', '#a13c3c') + '<circle cx="28.300" cy="40.500" r="1.300" fill="#f5d267"/><circle cx="51.700" cy="40.500" r="1.300" fill="#f5d267"/>',
      wanda: () => jacke('#8c3a12', '#2a1b14') + '<path d="M24 44q-5-29 16-29t16 29q-3 6-6 3l-1-12h-18l-1 12q-3 3-6-3z" fill="#a83e1c"/>' + kopf('#f2cdb4') + '<path d="M27.500 35q-1-17 12.500-17t12.500 17q-3-7-7-9-10 1-13 2-4 2-5 7z" fill="#bf4a22"/>' + augen(35, '#8a3315') + nase + mund('M35 43.500q5 3.500 10 0', '#b0413a') + '<path d="M26 34q0-20 14-20t14 20" fill="none" stroke="#2a3a42" stroke-width="2.600"/><rect x="23" y="32" width="6" height="10" rx="3" fill="#2a3a42"/><rect x="51" y="32" width="6" height="10" rx="3" fill="#2a3a42"/><path d="M26 42q1 8 10 7" fill="none" stroke="#2a3a42" stroke-width="1.600"/><circle cx="37" cy="48.500" r="1.900" fill="#e76624"/>',
      krahl: () => jacke('#7a1d22', '#f1f1f1', '<path d="M38.500 63h3l2 14-3.500 4-3.500-4z" fill="#1d1d22"/><path d="M33 57l-6 6 9 10zM47 57l6 6-9 10z" fill="#5c1418"/>') + kopf('#eebf9c', { rx: 12.8 }) + '<path d="M27 32q-2-17 14-17 15 1 12 17-1.500-7-4-9-10 1-16-2-4 4-6 11z" fill="#1b1b1f"/><path d="M30 20q8-7 20-1-10-1-20 1z" fill="#3a3a42"/>' + augen(35, '#1b1b1f', -0.6) + nase + mund('M35 43.500q6 1.500 10-1.800') + '<path d="M37 43.900q4 .6 6-.6" stroke="#fff" stroke-width="1.400"/>'
    };
    return `<svg viewBox="0 0 80 80" class="portrait" role="img" aria-label="${f.name}"><defs><radialGradient id="${g}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${f.farbe}" stop-opacity=".55"/><stop offset="1" stop-color="${f.farbe}" stop-opacity=".12"/></radialGradient><clipPath id="${g}c"><rect width="80" height="80" rx="18"/></clipPath></defs><g clip-path="url(#${g}c)"><rect width="80" height="80" fill="#13232b"/><rect width="80" height="80" fill="url(#${g})"/>${T[id]()}</g><rect x="1" y="1" width="78" height="78" rx="17" fill="none" stroke="${f.farbe}" stroke-opacity=".6" stroke-width="2"/></svg>`;
  }

  // ---------- Akte ----------
  const AKTE = [
    { nr: 1, titel: 'Werkseinstellung', text: 'Drei kleine Anlagen, drei Aufkleber derselben Firma. Und überall dieselben falschen Zahlen.', level: ['L1', 'L2', 'L3'] },
    { nr: 2, titel: 'Frischmarkt', text: 'Eine Supermarktkette verliert die Geduld mit ihren Verdichtern. Und Brandt Kältetechnik fast den Betrieb.', level: ['L4', 'L5'] },
    { nr: 3, titel: 'Unter Hochdruck', text: 'CO₂ verzeiht nichts. Falk rechnet, Krahl unterbietet, und du unterschreibst am Ende selbst.', level: ['L6', 'L7', 'L8', 'L9', 'L10'] },
    { nr: 4, titel: 'Frischezentrum Nord', text: 'Der größte Auftrag der Stadt. Jemand möchte sehr gern, dass er schiefgeht.', level: ['L11', 'L12', 'L13', 'L14', 'L15', 'L16'] }
  ];

  // ---------- Szenen: [Figur, Text] ----------
  const SZENEN = {
    prolog: { titel: 'Brandt Kältetechnik, Montag, 6:40 Uhr', zeilen: [
      ['ilse', 'Pünktlich. Gut. Ilse Brandt, Kältemeisterin. Der Laden gehört mir, die Schulden auch.'],
      ['jojo', 'Jonas, aber alle sagen Jojo. Zweites Lehrjahr. Ich halte die Taschenlampe.'],
      ['ilse', 'Wir sind zu dritt. Krahl KälteExpress am anderen Ende der Stadt hat vierzig Leute. Die bauen eine Anlage in drei Tagen, lassen alles auf Werkseinstellung und sind weg. Wir fahren hinterher.'],
      ['ilse', 'Im Herbst wird das Frischezentrum Nord vergeben. Wer das bekommt, hat zehn Jahre Arbeit. Wer es nicht bekommt, sperrt zu. Ich rede von uns.'],
      ['ilse', 'Aber fang klein an. Eine Kühlzelle, ein Käser, der gleich weint. Los.']] },
    'L1.nach': { titel: 'Im Servicewagen', zeilen: [
      ['jojo', 'Er hat geweint. Vor Freude, glaube ich. Wir haben einen Käse bekommen.'],
      ['ilse', 'Saugdruck auf minus sechzehn, feste Verflüssigung auf 42. Und am Schaltschrank ein Aufkleber von Krahl. Merk dir das Muster.']] },
    'L2.vor': { titel: 'Fleischerei Voss', zeilen: [
      ['ilse', 'Das Ventil ist fast dreimal so groß wie nötig. War gerade im Angebot, sagt die Rechnung.'],
      ['jojo', 'Warum klappert der Verdichter so?'],
      ['ilse', 'Weil er Flüssigkeit bekommt. Gas kann man zusammendrücken, Flüssigkeit nicht. Probier es mit einer Luftpumpe und einem Glas Wasser. Aber nicht mit meiner.']] },
    'L2.nach': { titel: 'Fleischerei Voss', zeilen: [['ilse', 'Hört ihr das?'], ['jojo', 'Ich höre nichts.'], ['ilse', 'Genau.']] },
    'L3.vor': { titel: 'Fischhandel Petersen, 36 °C', zeilen: [
      ['ilse', 'Petersen hat eine TK-Zelle voll Seelachs, und draußen schmilzt der Asphalt. R448A wird am Druckgas heiß. Wenn der Verdichter abschaltet, kochen wir Fischsuppe.'],
      ['falk', 'Falk, Planungsbüro Falk & Partner. Ich habe die Anlage gerechnet. Meine Werte stehen im Protokoll. Ich erwarte nicht, dass Sie sie erreichen.'],
      ['jojo', 'Ist der immer so?'],
      ['ilse', 'Nein. Manchmal hat er schlechte Laune.']] },
    'L3.nach': { titel: 'Anruf vom Planungsbüro', zeilen: [
      ['falk', 'Die Druckgastemperatur blieb unter der Grenze. Ich korrigiere mich: Sie waren nahe dran.'],
      ['ilse', 'Das war ein Kompliment. Schreib es dir auf, davon gibt es im Jahr zwei.']] },
    'L4.vor': { titel: 'Frischmarkt, Zentrale', zeilen: [
      ['aydin', 'Mira Aydin, Technik Frischmarkt. Ich habe zwölf Filialen, und in dreien klackern nachts die Verdichter. Die Nachbarn schreiben mir. Handschriftlich.'],
      ['aydin', 'Krahl sagt, das muss so.'],
      ['jojo', 'Muss das so?'],
      ['ilse', 'Nein.']] },
    'L4.nach': { titel: 'Frischmarkt, Zentrale', zeilen: [
      ['aydin', 'Heute Nacht hat sich ein Nachbar beschwert. Es sei so still, er könne nicht schlafen.'],
      ['aydin', 'Frau Brandt, ich möchte mit Ihnen über die anderen Filialen reden.']] },
    'L5.vor': { titel: 'Hofkäserei Lüders', zeilen: [
      ['ilse', 'Der Käser hat vergrößert und braucht Prozesskälte. Propan, ein Grad Vorlauf. Jemand aus dem Betrieb hat reines Wasser vorgeschlagen.'],
      ['jojo', 'Das war ich.'],
      ['ilse', 'Ich weiß. Deshalb lernst du heute, was ein Plattenverdampfer kostet. Prüft die Komponenten, bevor ihr einschaltet.']] },
    'L5.nach': { titel: 'Werkstatt', zeilen: [
      ['jojo', 'Glykol. Ich habe es mir auf den Handschuh geschrieben.'],
      ['ilse', 'Post von der Vergabestelle. Wir sind in der engeren Auswahl für das Frischezentrum. Krahl auch.'],
      ['ilse', 'Sie verlangen Referenzen mit CO₂. Wir haben keine. Noch nicht.']] },
    'L6.vor': { titel: 'Frischmarkt am Hafen, Rohbau', zeilen: [
      ['aydin', 'Neue Märkte bauen wir nur noch mit CO₂. Für große Verbundanlagen lässt die EU-Verordnung kaum etwas anderes zu. Können Sie das?'],
      ['ilse', 'Natürlich.'],
      ['jojo', 'Können wir das?'],
      ['ilse', 'Bis morgen früh schon.'],
      ['falk', 'Ein Hinweis: Bei zwei Grad außen ist nicht die Hitze Ihr Problem, sondern ein zu kalter Gaskühler. Lassen Sie ihn nicht auskühlen.']] },
    'L6.nach': { titel: 'Parkplatz, 5:10 Uhr', zeilen: [['ilse', 'Läuft. Ich habe zum ersten Mal seit Wochen geschlafen. Im Auto, aber immerhin.']] },
    'L7.vor': { titel: 'Frischmarkt am Hafen, Hochsommer', zeilen: [
      ['jojo', 'Über 31 Grad wird CO₂ nicht mehr flüssig, egal wie fest man drückt. Das ist doch Magie.'],
      ['falk', 'Das ist Thermodynamik. Für jede Austrittstemperatur gibt es genau einen besten Druck. Finden Sie die Gerade.']] },
    'L7.nach': { titel: 'Unbekannte Nummer', zeilen: [
      ['falk', 'Ihre Kennlinie liegt auf meiner. Ich habe nachgemessen. Zweimal.'],
      ['krahl', 'Ruben Krahl, KälteExpress. Schöne Arbeit am Hafen. Sagen Sie, was zahlt Ihnen die Brandt? Ich lege die Hälfte drauf.'],
      ['jojo', 'Und, was hast du gesagt?'],
      ['ilse', 'Aufgelegt. Ich habe es bis hierher klicken gehört.']] },
    'L8.vor': { titel: 'Frischmarkt, Filiale 9', zeilen: [
      ['aydin', 'Krahl hat hier einen Parallelverdichter eingebaut, eingeschaltet und die Rechnung geschickt. Er startet alle paar Minuten.'],
      ['ilse', 'Weil er schon bei acht Grad freigegeben ist. Da gibt es noch kein Flashgas zu holen. Der Verdichter ist gut. Die Einstellung ist eine Frechheit.']] },
    'L8.nach': { titel: 'Frischmarkt, Filiale 9', zeilen: [
      ['jojo', 'Er läuft jetzt seit vier Stunden am Stück. Ich habe danebengesessen.'],
      ['ilse', 'Vier Stunden?'], ['jojo', 'Es war warm dort.']] },
    'L9.vor': { titel: 'Frischmarkt, Zentrale, Januar', zeilen: [
      ['aydin', 'Der Gaspreis frisst meine Marge. Und Sie blasen mir hinten am Gaskühler die Wärme in den Himmel.'],
      ['falk', 'Man kann sie nutzen. Aber jedes Bar Hochdruck kostet Strom. Irgendwo dazwischen liegt das Minimum. Viel Vergnügen.']] },
    'L9.nach': { titel: 'Frischmarkt, Zentrale', zeilen: [
      ['aydin', 'An den Kassen haben sie die Heizlüfter zurückgegeben. Alle acht.'],
      ['ilse', 'Fehlt noch eine Referenz: groß, heiß, mit Stromausfall. Rate, wer die fährt.']] },
    'L10.vor': { titel: 'Großmarkt Süd', zeilen: [
      ['ilse', 'Das ist deine Meisterprüfung. Großer Markt, heißer Standort. Die Komponentenliste stammt aus Krahls Angebot, und Frau Aydin will wissen, ob sie taugt.'],
      ['ilse', 'Heute Abend schaltet der Netzbetreiber eine Stunde ab. Denk an den Sammler. Ich halte mich raus. Es wird mir schwerfallen.']] },
    'L10.nach': { titel: 'Großmarkt Süd, Abnahme', zeilen: [
      ['falk', 'Ich war heute auf der Baustelle und habe nach Fehlern gesucht. Drei Stunden. Ich habe keinen gefunden.'],
      ['aydin', 'Dann unterschreibe ich jetzt auch etwas: Wartungsvertrag, alle zwölf Filialen.'],
      ['ilse', 'Und ab heute unterschreibst du deine Protokolle selbst.']] },
    'L11.vor': { titel: 'Frischmarkt, Filiale 3, 41 °C', zeilen: [
      ['jojo', 'Vor dem Gaskühler hängen so Matten. Da ist noch die Schutzfolie drauf.'],
      ['ilse', 'Krahl hat die Befeuchtung verkauft und nie in Betrieb genommen. Nasse Matten, kühle Luft. Das Prinzip ist älter als jeder Verdichter.'],
      ['falk', 'Der Kubikmeter Wasser kostet vier Euro. Schwitzen ist nicht umsonst. Rechnen Sie.']] },
    'L11.nach': { titel: 'Frischmarkt, Filiale 3', zeilen: [['aydin', 'Am heißesten Tag des Jahres waren bei drei Mitbewerbern die Kühlregale leer. Bei mir gab es Eis.']] },
    'L12.vor': { titel: 'Leitstelle, 7:05 Uhr', zeilen: [
      ['wanda', 'Leitstelle, Wanda. Markt am Hafen, schon wieder. Nachts um halb zwei ändern sich Werte in der Steuerung. Da ist niemand im Haus.'],
      ['jojo', 'Geister?'],
      ['ilse', 'Schlimmer. Ein offener Fernzugang. Wer die Anlage gebaut hat, kennt das Passwort noch. Ratet, wer sie gebaut hat.']] },
    'L12.nach': { titel: 'Leitstelle, 6:30 Uhr', zeilen: [
      ['wanda', 'Anmeldeversuch um 1:30 Uhr, abgewiesen. Die Adresse gehört zu einem Büro am anderen Ende der Stadt.'],
      ['ilse', 'Protokoll sichern. Und kein Wort zu niemandem. Noch nicht.']] },
    'L12.nach.offen': { titel: 'Leitstelle, 6:30 Uhr', zeilen: [
      ['wanda', 'Um 1:30 Uhr war wieder jemand drin. Du hast es zurückgestellt, aber die Tür stand offen. Jetzt ist sie zu, ich habe den Zugang gerade gesperrt.'],
      ['ilse', 'Nächstes Mal vorher. Aber das Zugriffsprotokoll haben wir. Kein Wort zu niemandem. Noch nicht.']] },
    'L13.vor': { titel: 'Planungsbüro Falk & Partner', zeilen: [
      ['falk', 'Ich habe etwas für Sie. Einen Ejektor. Keine beweglichen Teile, außer dem Kältemittel.'],
      ['jojo', 'Er saugt, weil er bläst?'],
      ['falk', 'Im Grunde … ja. Ich hätte zwei Seiten dafür gebraucht.']] },
    'L13.nach': { titel: 'Planungsbüro Falk & Partner', zeilen: [
      ['falk', 'Rund sechs Prozent weniger Strom über den Tag. Ich werde das veröffentlichen. Mit Ihrem Namen. An zweiter Stelle.'],
      ['ilse', 'Und ich habe Post. Frischezentrum Nord, erster Bauabschnitt. Auf Bewährung. Wenn wir patzen, übernimmt Krahl.']] },
    'L14.vor': { titel: 'Frischezentrum Nord, Bauabschnitt 1', zeilen: [
      ['ilse', 'Ammoniak. Du riechst es, lange bevor es gefährlich wird. Dann gehst du. Zügig und ohne Heldentaten.'],
      ['jojo', 'Wo sind die Expansionsventile?'],
      ['ilse', 'Gibt es an den Kühlern nicht. Hier wird gepumpt. Willkommen bei den Großen.']] },
    'L14.nach': { titel: 'Frischezentrum Nord, Maschinenraum', zeilen: [['ilse', 'Abscheider ruhig, Pumpe ruhig, ich ruhig. Bauabschnitt eins ist abgenommen.'], ['jojo', 'Es riecht nach gar nichts.'], ['ilse', 'Das ist das Schönste, was du über eine Ammoniakanlage sagen kannst.']] },
    'L15.vor': { titel: 'Frischezentrum Nord, Bauabschnitt 2', zeilen: [
      ['krahl', 'Den zweiten Bauabschnitt also auch noch. Minus 24 im Hochregal, zweistufig. Das hat in dieser Stadt von Ihnen noch keiner gebaut. Ich drücke die Daumen.'],
      ['falk', 'Er hat recht. Deshalb habe ich dreimal gerechnet. Der NK-Abscheider ist zugleich Ihr Zwischenkühler. Wenn er schwankt, schwankt alles.']] },
    'L15.nach': { titel: 'Frischezentrum Nord, Hochregal', zeilen: [
      ['jojo', 'Minus 24. Ich war zehn Minuten drin, meine Wimpern sind gefroren. Großartig.'],
      ['wanda', 'Ich habe die Zugriffsprotokolle verglichen. Immer dieselbe Adresse, immer nachts, immer Anlagen, die ihr übernommen habt. Es sollte nach euch aussehen.'],
      ['ilse', 'Dann wird die Abnahme ja interessant.']] },
    'L16.vor': { titel: 'Frischezentrum Nord, Tag der Abnahme', zeilen: [
      ['ilse', '35 Grad, Presse, Bürgermeisterin. Und die Komponentenliste stammt noch aus Krahls Angebot, die Vergabestelle hat sie einfach übernommen. Prüf sie, bevor du einschaltest.'],
      ['wanda', 'Sperr den Fernzugang. Ich glaube nicht, dass er heute Nacht schläft.'],
      ['falk', 'Meine Referenz läuft mit. Diesmal hoffe ich, dass Sie sie schlagen.']] },
    'L16.nach': { titel: 'Frischezentrum Nord, 23:41 Uhr', zeilen: [
      ['wanda', '23:30 Uhr, Anmeldeversuch am Frischezentrum. Abgewiesen und aufgezeichnet. Die Aufzeichnung liegt bei der Polizei, zusammen mit den anderen.'],
      ['aydin', 'Krahl hat heute seine Wartungsverträge zurückgegeben. Alle. Zweihundert Anlagen, und jede einzelne steht auf Werkseinstellung.'],
      ['jojo', 'Zweihundert. Ich hole die Taschenlampe.'],
      ['ilse', 'Nein. Du bekommst einen eigenen Wagen.'],
      ['ilse', 'Und du: Auf dem Schild draußen ist unter meinem Namen noch Platz. Überleg es dir. Aber geh erst mal ans Telefon, es klingelt.']] },
    'L16.nach.offen': { titel: 'Frischezentrum Nord, 23:58 Uhr', zeilen: [
      ['wanda', '23:30 Uhr hat jemand im Frischezentrum gedreht. Du hast die Anlage trotzdem gehalten, und ich habe jeden Klick aufgezeichnet. Das liegt jetzt bei der Polizei.'],
      ['aydin', 'Krahl hat heute seine Wartungsverträge zurückgegeben. Alle. Zweihundert Anlagen, und jede einzelne steht auf Werkseinstellung.'],
      ['jojo', 'Zweihundert. Ich hole die Taschenlampe.'],
      ['ilse', 'Nein. Du bekommst einen eigenen Wagen.'],
      ['ilse', 'Und du: Auf dem Schild draußen ist unter meinem Namen noch Platz. Überleg es dir. Aber geh erst mal ans Telefon, es klingelt.']] },
    stoerung: { titel: 'Leitstelle, Nachtschicht', zeilen: [
      ['wanda', 'Ich bin Wanda, die Leitstelle. Drei Telefone, ein kalter Kaffee. Wenn es klingelt, fährst du.'],
      ['wanda', 'Der Kunde weiß nie, was kaputt ist. Er weiß nur, was warm ist. Jede Messung kostet Zeit, und die Ware wartet nicht.'],
      ['ilse', 'Erst messen, dann schrauben. Wer auf Verdacht Teile tauscht, arbeitet bei Krahl.']] }
  };

  // Kommentar von Ilse, wenn es nicht gereicht hat
  const FEHLSCHLAG = {
    ware: 'Die Ware ist hin. Das passiert allen einmal. Einmal.',
    sv: 'Das Sicherheitsventil hat geblasen. Es hat getan, wofür es da ist. Sorg dafür, dass es sich beim nächsten Mal langweilt.',
    frost: 'Der Plattenverdampfer ist eingefroren. Hör dir das Geräusch gut an, es kostet viertausend Euro.',
    punkte: 'Sie läuft. Aber so würde Krahl sie auch übergeben. Schau ins Protokoll und fahr noch mal hin.'
  };
  const LOB = ['Solide. Weitermachen.', 'Sauber eingeregelt. Da gibt es nichts zu meckern, und ich habe gesucht.', 'So eine Übergabe hängt man sich gerahmt an die Wand.'];
  /** Kommentar zur Abnahme: Figur und Text */
  function kommentar(erg) {
    if (erg.bestanden) return erg.verhaeltnis != null && erg.verhaeltnis < 0.97 ? ['falk', 'Günstiger als meine Referenz. Ich rechne das nach. Und dann rechne ich es noch einmal nach.'] : ['ilse', LOB[Math.max(0, erg.sterne - 1)]];
    const code = erg.kennzahlen && erg.kennzahlen.fatal ? erg.kennzahlen.fatal.code.split('-')[0] : 'punkte';
    return ['ilse', FEHLSCHLAG[code] || FEHLSCHLAG.punkte];
  }
  const kommentarStoerung = e => !e.bestanden ? ['wanda', e.fatal ? 'Der Kunde hat noch mal angerufen. Er war nicht freundlich. Die Ware ist hin.' : 'Er läuft wieder, aber das hat gedauert. Nächstes Mal erst messen.'] : [['wanda', 'Kunde zufrieden. Der Nächste, bitte.'], ['wanda', 'Schnell und sauber. Ich trage dich für die guten Schichten ein.'], ['ilse', 'Ein Griff, ein Treffer. So sieht das aus, wenn man vorher nachdenkt.']][Math.max(0, e.sterne - 1)];

  // ---------- Laufbahn ----------
  const LAUFBAHN = [[0, 'Probezeit'], [150, 'Gesellenbrief'], [450, 'Eigener Servicewagen'], [900, 'Inbetriebnahme-Profi'], [1500, 'Meisterbrief'], [2200, 'Name auf dem Firmenschild']];
  /** Laufbahn aus dem Profil: Punkte aus Kampagne und Störungsdienst, dazu je Schneekristall 10 */
  function laufbahn(profil) {
    const summe = o => Object.values(o || {}).reduce((s, e) => s + (e.punkte || 0), 0);
    const kristalle = Object.values(profil.level || {}).reduce((s, e) => s + (e.bonus || []).filter(Boolean).length, 0);
    const p = summe(profil.level) + summe(profil.faelle) + kristalle * 10 + 10 * (profil.serieRekord || 0);
    let i = 0; while (i + 1 < LAUFBAHN.length && p >= LAUFBAHN[i + 1][0]) i++;
    const naechste = LAUFBAHN[i + 1];
    return { punkte: p, stufe: i, titel: LAUFBAHN[i][1], naechste: naechste ? naechste[1] : null, bis: naechste ? naechste[0] : null, anteil: naechste ? (p - LAUFBAHN[i][0]) / (naechste[0] - LAUFBAHN[i][0]) : 1, kristalle };
  }

  const akt = id => AKTE.find(a => a.level.includes(id)) || null;
  CM.story = { FIGUREN, AKTE, SZENEN, LAUFBAHN, portrait, kommentar, kommentarStoerung, laufbahn, akt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
