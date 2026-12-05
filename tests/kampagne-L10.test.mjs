// Kampagne L10 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten } from './kampagne.mjs';
pruefeLevel('L10');
pruefeFalscheKomponenten('L10', 'Standardkomponenten mit Referenzeinstellungen bestehen nicht', () => ({}));
