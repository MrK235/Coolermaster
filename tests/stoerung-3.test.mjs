// Störungsdienst, Teil 3 (Prüfung in stoerung.mjs)
import { ST, pruefeFall } from './stoerung.mjs';
for (const [i, f] of ST.FAELLE.entries()) if (i % 3 === 2) pruefeFall(f);
