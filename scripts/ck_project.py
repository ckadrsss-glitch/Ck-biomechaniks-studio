#!/usr/bin/env python3
"""CK BIOMECHANICS STUDIO — production adapter (Phase 1 §11). Thin layer over the legacy core; no duplicate system.

    python3 -I scripts/ck_project.py new "<тема автора>" --series aligner-science --slug ep01-... --title "<Название>"
    python3 -I scripts/ck_project.py preflight projects/<series>/<date>-<slug> [--stage post --mp4 export/x.mp4]
    python3 -I scripts/ck_project.py retention projects/<series>/<date>-<slug>
    python3 -I scripts/ck_project.py restore projects/<series>/<date>-<slug>   # fresh clone: template files back
    python3 -I scripts/ck_project.py export <frames_dir> <out.mp4>          # legacy reels preset via ck_export

What comes from the legacy core (legacy/ck-biomechanics-3d, READ-ONLY, imported, never copied or written):
  route.py (topic -> topics, appliances, skills, teeth, confirmed author rules), films/_template (documents),
  preflight.py (science / biomechanics / anatomy / appliances / retention / QA gates), retention.py, brand.js and
  kinetic.js (through engines/typography/compositor.js), ck_export presets.
What differs from legacy start_film.py: the film folder is created under projects/<series>/ in THIS repository, and the
legacy CONTENT_REGISTRY is NOT written (the core is read-only from the studio); the row is appended to
projects/CONTENT_REGISTRY_STUDIO.md instead, to be moved into the core registry by the owner.
The studio repository is public and the core is private: a film folder commits only what the studio writes (film.json and
the film's own docs, see KEEP); template files copied from the core are git-ignored in the film folder and re-created
from the core by `restore` (never overwriting). Standard library only (like the legacy scripts), so it runs with `python3 -I` on a fresh clone.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True       # never write __pycache__ into the read-only core
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'  # also for the preflight subprocess
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
CORE = os.path.join(ROOT, 'legacy', 'ck-biomechanics-3d')
SK = os.path.join(CORE, '.claude', 'skills')
for d in ('ck-project-manager', 'ck-quality-control', 'ck-scientific-validation', 'ck-correction-memory',
          'ck-audience-retention'):
    sys.path.insert(0, os.path.join(SK, d, 'scripts'))
REGISTRY = os.path.join(ROOT, 'projects', 'CONTENT_REGISTRY_STUDIO.md')
# written for the film by the studio -> committed; everything else in the folder comes from the core template
KEEP = ('film.json', 'docs/SCRIPT.md', 'docs/STORYBOARD.md', 'docs/MECHANICS.md', 'docs/scientific_review.md',
        'docs/evidence.md')


def _write_gitignore(dst):
    with open(os.path.join(dst, '.gitignore'), 'w', encoding='utf-8') as f:
        f.write('# core template files (private core, re-created by: python3 -I scripts/ck_project.py restore <film>)\n*\n'
                '!.gitignore\n!docs/\n' + ''.join(f'!{k}\n' for k in KEEP))


def _core_ok():
    if not os.path.exists(os.path.join(SK, 'ck-quality-control', 'scripts', 'preflight.py')):
        sys.exit('legacy core missing: git submodule update --init legacy/ck-biomechanics-3d (see scripts/setup_env.sh)')


def _fill(path, title, name):
    """Same placeholder substitution as legacy new_film.sh."""
    s = open(path, encoding='utf-8').read()
    s = s.replace('<Название ролика>', title).replace('<ролик>', title)
    lines = s.split('\n')
    if lines and lines[0].startswith('# ') and title not in lines[0]:
        lines[0] += f' — {title}'
    open(path, 'w', encoding='utf-8').write('\n'.join(lines))


def cmd_new(a):
    _core_ok()
    import route
    import start_film
    import preflight
    r = route.route(a.topic)
    slug = a.slug or start_film.slugify(a.topic)
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', slug):
        sys.exit('slug must be kebab-case (a-z, 0-9, -)')
    title = a.title or a.topic.strip()
    name = f'{a.date or datetime.date.today().isoformat()}-{slug}'
    dst = os.path.join(ROOT, 'projects', a.series, name)
    if os.path.exists(dst):
        sys.exit(f'{os.path.relpath(dst, ROOT)} already exists - not overwritten')
    if a.dry_run:
        print(route.plan_md(r)); print(f'\n(dry run: would create {os.path.relpath(dst, ROOT)})'); return 0
    shutil.copytree(os.path.join(CORE, 'films', '_template'), dst)
    for f in [os.path.join(dst, 'README.md'), os.path.join(dst, 'film.json')] + \
             [os.path.join(dst, 'docs', x) for x in os.listdir(os.path.join(dst, 'docs')) if x.endswith('.md')]:
        _fill(f, title, name)
    fj = os.path.join(dst, 'film.json')
    meta = json.load(open(fj, encoding='utf-8'))
    meta.update(title=title, topic=a.topic, topics=sorted(set(r['topics'])), appliances=r['appliances'],
                teeth=[t['fdi'] for t in r['teeth']], studio={'series': a.series, 'core': 'legacy/ck-biomechanics-3d',
                                                              'adapter': 'scripts/ck_project.py'})
    with open(fj, 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1); f.write('\n')
    with open(os.path.join(dst, 'docs', 'PLAN.md'), 'w', encoding='utf-8') as f:
        f.write(route.plan_md(r))
    rules = [e for e in preflight.corrections.applicable(preflight.corrections.load(), r['tags']) if e.get('check')]
    n = preflight.write_checklist(dst, rules)
    _write_gitignore(dst)
    if not os.path.exists(REGISTRY):
        with open(REGISTRY, 'w', encoding='utf-8') as f:
            f.write('# CONTENT_REGISTRY (studio side)\n\nСтроки для переноса владельцем в '
                    '`legacy/ck-biomechanics-3d/docs/registry/CONTENT_REGISTRY.md` (ядро из студии не пишется).\n\n'
                    '| Ролик | Тема | Папка | Статус | Формула хука |\n| --- | --- | --- | --- | --- |\n')
    with open(REGISTRY, 'a', encoding='utf-8') as f:
        f.write(f'| {title} | {a.topic} | {os.path.relpath(dst, ROOT)} | в работе (без рендера) | — |\n')
    rel = os.path.relpath(dst, ROOT)
    print(f'created {rel}: topics {", ".join(meta["topics"]) or "—"}; appliances {", ".join(meta["appliances"]) or "—"}; '
          f'{len(r["skills"])} skills; {len(r["rules"])} confirmed rule(s), {n} added to QA.md')
    for g in r['gaps']:
        print('GAP', g)
    if r['unmatched']:
        print('WARN topic not recognised by the legacy topic_map.json: edit film.json topics by hand')
    return 0


def cmd_restore(a):
    """Fresh clone: copy the core template files that are missing (never overwrite), redo PLAN.md and the QA lines."""
    _core_ok()
    import route
    import preflight
    dst = os.path.abspath(a.project)
    meta = json.load(open(os.path.join(dst, 'film.json'), encoding='utf-8'))
    tpl = os.path.join(CORE, 'films', '_template')
    added = []
    for base, _, files in os.walk(tpl):
        for fn in files:
            src = os.path.join(base, fn); rel = os.path.relpath(src, tpl); out = os.path.join(dst, rel)
            if not os.path.exists(out):
                os.makedirs(os.path.dirname(out), exist_ok=True); shutil.copy2(src, out); added.append(rel)
                if rel.endswith('.md') or rel == 'README.md':
                    _fill(out, meta['title'], os.path.basename(dst))
    tl = os.path.join(dst, 'src', 'timeline.js')       # film timing lives in film.json (committed)
    if meta.get('duration_s') and os.path.exists(tl):
        t = open(tl, encoding='utf-8').read()
        t = re.sub(r'export const DURATION = [\d.]+;', f"export const DURATION = {meta['duration_s']};", t)
        if meta.get('outro_t0'):
            t = re.sub(r'export const OUTRO_T0 = [\d.]+;', f"export const OUTRO_T0 = {meta['outro_t0']};", t)
        open(tl, 'w', encoding='utf-8').write(t)
    r = route.route(meta.get('topic', meta['title']))
    if not os.path.exists(os.path.join(dst, 'docs', 'PLAN.md')):
        open(os.path.join(dst, 'docs', 'PLAN.md'), 'w', encoding='utf-8').write(route.plan_md(r))
    rules = [e for e in preflight.corrections.applicable(preflight.corrections.load(), r['tags']) if e.get('check')]
    preflight.write_checklist(dst, rules)
    _write_gitignore(dst)
    print(f'restored {len(added)} template file(s) into {os.path.relpath(dst, ROOT)}')
    return 0


def cmd_preflight(a):
    _core_ok()
    args = [sys.executable, '-I', '-B', os.path.join(SK, 'ck-quality-control', 'scripts', 'preflight.py'),
            os.path.abspath(a.project), '--stage', a.stage]
    if a.mp4:
        args += ['--mp4', a.mp4]
    return subprocess.run(args).returncode


def cmd_retention(a):
    _core_ok()
    import retention
    errs, warns, _ = retention.check(os.path.abspath(a.project))
    for e in errs:
        print('FAIL', e)
    for w in warns:
        print('WARN', w)
    print('retention:', 'PASS' if not errs else 'FAIL')
    return 1 if errs else 0


def cmd_export(a):
    venv = os.path.join(ROOT, '.venv-ck', 'bin', 'python')
    code = ('import sys; sys.path.insert(0, "engines/video-production"); import ck_export as EX, json; '
            f'r = EX.encode({a.frames!r}, {a.out!r}, preset="reels"); print(json.dumps(r.get("checks")), r.get("size_mb"), "MB")')
    return subprocess.run([venv, '-c', code], cwd=ROOT).returncode


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    n = sub.add_parser('new'); n.add_argument('topic'); n.add_argument('--series', required=True)
    n.add_argument('--slug'); n.add_argument('--title'); n.add_argument('--date'); n.add_argument('--dry-run', action='store_true')
    p = sub.add_parser('preflight'); p.add_argument('project'); p.add_argument('--stage', default='pre', choices=('pre', 'post'))
    p.add_argument('--mp4')
    r = sub.add_parser('retention'); r.add_argument('project')
    e = sub.add_parser('export'); e.add_argument('frames'); e.add_argument('out')
    rs = sub.add_parser('restore'); rs.add_argument('project')
    a = ap.parse_args(argv)
    return {'new': cmd_new, 'preflight': cmd_preflight, 'retention': cmd_retention, 'export': cmd_export, 'restore': cmd_restore}[a.cmd](a)


if __name__ == '__main__':
    sys.exit(main())
