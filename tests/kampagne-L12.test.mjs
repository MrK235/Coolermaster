// Kampagne L12 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten, pruefeSchlechter } from './kampagne.mjs';
pruefeLevel('L12');
pruefeSchlechter('L12', 'offener Fernzugang: verstellte Parameter treiben die Kosten', { system: { fernzugang: true } }, 1.2);
