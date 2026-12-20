// CK WIRE LAB — confirmed author rules, read from the core registry (single source: legacy core docs/registry/rules.json).
// Never copied into the studio: the core is the owner. Same applicability as corrections.py `applicable` (tags), plus the
// rule's biomechanical `scope`: a rule applies to the mechanics it was made for, outside it the film's QA marks it N/A + reason.
//   node engines/wire-lab/rules.mjs [--tags wire,brackets] [--require CR-…,CR-…] [--json]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REGISTRY = path.resolve(HERE, '../../legacy/ck-biomechanics-3d/docs/registry/rules.json');
export const WIRE_TAGS = ['wire', 'brackets'];

export function loadRules({ tags = WIRE_TAGS, registry = REGISTRY } = {}) {
  if (!fs.existsSync(registry)) throw new Error(`core rules registry missing: ${registry} (git submodule update --init legacy/ck-biomechanics-3d)`);
  const reg = JSON.parse(fs.readFileSync(registry, 'utf8')), want = new Set(tags);
  return reg.entries.filter(e => e.status === 'confirmed' && (e.applies_to.includes('all') || e.applies_to.some(t => want.has(t))))
    .map(e => ({ id: e.id, skill: e.skill, rule: e.rule, scope: e.scope || null, check: e.check || null, applies_to: e.applies_to }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const rules = loadRules({ tags: (arg('--tags') || WIRE_TAGS.join(',')).split(',') });
  const need = (arg('--require') || '').split(',').filter(Boolean), have = new Set(rules.map(r => r.id));
  const miss = need.filter(id => !have.has(id));
  if (process.argv.includes('--json')) console.log(JSON.stringify(rules, null, 1));
  else for (const r of rules) console.log(`${r.id} [${r.skill}; ${r.applies_to.join(', ')}] ${r.rule}${r.scope ? `\n    applies when: ${r.scope}` : ''}`);
  console.log(`${rules.length} confirmed rule(s) for WIRE LAB${miss.length ? ` · MISSING: ${miss.join(', ')}` : ''}`);
  process.exit(miss.length ? 1 : 0);
}
