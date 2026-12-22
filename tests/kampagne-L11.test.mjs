// Kampagne L11 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten, pruefeSchlechter } from './kampagne.mjs';
pruefeLevel('L11');
pruefeSchlechter('L11', 'ohne Befeuchtung kostet der Hitzetag deutlich mehr', { gk: { adiaEin: 45 } }, 1.2);
