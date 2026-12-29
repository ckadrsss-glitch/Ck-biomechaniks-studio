"""Collects docs/qa/contacts_*.json into docs/qa/geometry_report.json (CK report format read by preflight).
Tolerance: the deepest computed overlap may not exceed TOL mm. Geometry of the scenes only, not clinical correctness."""
import json, sys
from pathlib import Path
Q = Path(__file__).resolve().parents[1]/'docs/qa'; TOL = .15; C = []
for p in sorted(Q.glob('contacts_*.json')):
    d = json.loads(p.read_text()); w = max(d['pairs'].items(), key=lambda q: q[1]['max_mm'], default=(None, dict(max_mm=0, frame=None)))
    C.append({'name': f"{d['shot']}: deepest overlap <= {TOL} mm (every 3rd frame)", 'method': 'computed', 'evidence': p.name, 'max_mm': w[1]['max_mm'], 'pair': w[0], 'frame': w[1]['frame'], 'pass': w[1]['max_mm'] <= TOL})
ok = len(C) == 16 and all(c['pass'] for c in C)
(Q/'geometry_report.json').write_text(json.dumps({'appliances': ['bracket', 'archwire', 'molar_tube'], 'tolerance_mm': TOL, 'not_checked': ['bracket x tooth, gingiva x tooth, ligature x ligature and other pairs of the static display models', 'frames between the sampled ones', 'agreement of the jaws with a specific manufacturer model'], 'checks': C, 'pass': ok}, indent=1, ensure_ascii=False))
[print('PASS' if c['pass'] else 'FAIL', c['max_mm'], c['name'], c['pair'] or '') for c in C]; print('OVERALL', ok, len(C)); sys.exit(not ok)
