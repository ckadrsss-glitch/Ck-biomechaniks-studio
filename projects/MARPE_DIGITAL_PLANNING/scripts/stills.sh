#!/usr/bin/env bash
# control stills at film times -> outputs/marpe/stills + contact sheet.  bash scripts/stills.sh t1 t2 ...
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
O=outputs/marpe/stills; rm -rf $O; timeout 1800 node legacy/ck-biomechanics-3d/ck-core/tools/frames.cjs projects/MARPE_DIGITAL_PLANNING $O "$@" --root . >/dev/null
.venv-ck/bin/python projects/MARPE_DIGITAL_PLANNING/scripts/contact_sheet.py outputs/marpe/sheet.jpg $O/*.jpg
