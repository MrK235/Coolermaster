// Kampagne L13 (eigene Datei, damit die Tagesläufe parallel rechnen; Prüfung in kampagne.mjs)
import { pruefeLevel, pruefeFalscheKomponenten, pruefeSchlechter } from './kampagne.mjs';
pruefeLevel('L13');
pruefeSchlechter('L13', 'ohne Ejektor steigen die Kosten um einige Prozent (Literatur 5–13 %)', { ej: { freigabe: 45 } }, 1.03, 1.15);
