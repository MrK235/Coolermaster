// Störungsdienst, Teil 2 (Prüfung in stoerung.mjs)
import { ST, pruefeFall } from './stoerung.mjs';
for (const [i, f] of ST.FAELLE.entries()) if (i % 3 === 1) pruefeFall(f);
