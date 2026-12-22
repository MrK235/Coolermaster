// Kampagne L16 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten, pruefeSchlechter } from './kampagne.mjs';
pruefeLevel('L16');
pruefeFalscheKomponenten('L16', 'Komponenten aus dem Angebot bestehen auch mit Referenzeinstellungen nicht', () => ({}));
