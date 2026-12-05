// Kampagne L5 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten } from './kampagne.mjs';
pruefeLevel('L5');
pruefeFalscheKomponenten('L5', 'reines Wasser statt Glykol – der Verdampfer friert, trotz Referenzeinstellungen', L => ({ ...L.referenzWahl, kaelteTraeger: 'wasser' }));
