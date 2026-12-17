// Übernimmt Ramys Logo-Dateien aus assets/brand/ in die App (src/config/logoSvg.ts).
// Aufruf: node scripts/logo-to-ts.mjs
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../assets/brand/${f}`, import.meta.url), 'utf8').replace(/<\?xml[^>]*>/, '').trim();
const out = `// Automatisch erzeugt aus assets/brand/*.svg (scripts/logo-to-ts.mjs). Nicht von Hand ändern.
export const LOGO_WHITE = ${JSON.stringify(read('RABYFIT_Logo_weiss.svg'))};
export const LOGO_BLACK = ${JSON.stringify(read('RABYFIT_Logo_schwarz.svg'))};
`;
fs.writeFileSync(new URL('../src/config/logoSvg.ts', import.meta.url), out);
console.log('src/config/logoSvg.ts geschrieben');
