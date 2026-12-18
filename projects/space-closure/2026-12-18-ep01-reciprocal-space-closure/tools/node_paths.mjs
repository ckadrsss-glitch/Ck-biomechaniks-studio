// Node resolve hook: maps the browser absolute paths (/engines/..., /legacy/..., /projects/...) to the studio root,
// so tools run the SAME modules as the film (src/mech.js, engines/wire-lab/*).
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '../../../..');
const code = `export async function resolve(s, c, n) { if (/^\\/(engines|legacy|projects)\\//.test(s)) return n(${JSON.stringify(pathToFileURL(ROOT).href)} + s, c); return n(s, c); }`;
register('data:text/javascript,' + encodeURIComponent(code));
