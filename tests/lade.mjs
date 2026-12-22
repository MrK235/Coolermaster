// Lädt die klassischen Skripte der App in den globalen Kontext (für Tests und Werkzeuge)
import { readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
export const DATEIEN = ['src/format.js', 'data/stoffdaten.js', 'src/stoff.js', 'src/anlagen.js', 'src/szenarien.js', 'src/sim.js', 'src/bewertung.js', 'src/stoerungen.js', 'src/wissen.js', 'src/story.js', 'src/bilder.js', 'src/ui-regler.js', 'src/ui-karten.js', 'src/ui-protokoll.js'];
for (const f of DATEIEN) { try { (0, eval)(readFileSync(new URL(f, root), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
export const CM = globalThis.CM;
