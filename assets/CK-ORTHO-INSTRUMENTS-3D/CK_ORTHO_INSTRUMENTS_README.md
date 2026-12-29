# CK ORTHO INSTRUMENTS 3D · v0.1

Twelve original, lightweight, editable 3D instrument visualization assets for CK Biomechanics Studio.
**Status: modeled / ILLUSTRATIVE, clinical visual review pending.** These are not scans or manufacturer CAD, and not suitable for manufacturing, clinical use or numerical mechanical simulation.

![Full collection](previews/01_full_collection.jpg)
![Working-end geometry](previews/02_working_ends.jpg)

## Files and workflow

- `glb/`: 12 separate glTF 2.0 binary files, PBR stainless steel and named moving arms; one illustrative open/close clip (two animated controls). These are preferred for Claude/Blender/Three.js animation.
- `stl/`: 12 separate binary STL assemblies in millimeter numeric coordinates, near-closed pose. STL stores neither material nor pivot hierarchy. Each is an assembly of closed overlapping components, not a Boolean-unioned print-ready solid.
- `CK_Ortho_Instrument_Library.blend`: editable gallery with 12 named collections, parented arm components and pivot controls. Append one collection and set its top-level root location to zero when needed.
- `scripts/build_library.py`: original procedural generator (Blender 4.3.2).
- `scripts/validate_exports.py`: repeatable checks; `qa.json` and `validation.json`: actual test results.
- `previews/`: neutral workbench-rendered overview and enlarged heads.

The separate GLBs are origin-centered in Blender world units (meters); imported glTF Y-up is standardized by the importer. STEM/axis convention: in native Blender and STL the working end points toward +Y, hinge is approximately at origin, +Z is face-up. STL values use mm. In Blender, explicitly set STL import scale to 0.001 when matching GLB or real-world dental assets. Do not scale twice.
For Tweed torque, duplicate the single model as a pair. For all clinical demonstrations, check placement and wire diameter against the specific instrument reference. Opening/closing cycles are simple visual motion; no collision constraints, force calibration, spring-flex or clinical animation are included.

## Model inventory and reference review

| Asset | Distinguishing modeled geometry | Function supported by source | Reference |
|---|---|---|---|
| 01_weingart | Tapered curved beaks, grip ridges | Guide/remove archwire | [HuFriedy 678-201](https://www.hufriedygroup.com/en/orthodontic-pliers/weingart-pliers) |
| 02_distal_end_cutter | Short offset cutting head, visual carbide insert, retention pad/shelf | Cut distal wire and hold fragment in compatible design | [HuFriedy 678-101](https://www.hufriedygroup.com/en/orthodontic-cutters/universal-cut-and-hold-distal-end-cutter) |
| 03_ligature_cutter | Fine pointed cutter with distinct narrow cutting faces | Cut soft ligature wire, not heavy archwire | [HuFriedy 678-105](https://www.hufriedygroup.com/en/orthodontic-cutters/pin-ligature-cutter) |
| 04_bird_beak_139 | One conical and one pyramidal beak | Bend / form loops in compatible wire | [HuFriedy 678-304](https://www.hufriedygroup.com/en/orthodontic-pliers/bird-beak-pliers), [Philmed instrument descriptions](https://www.philmedsupply.com/products/dental-orthodontic-instruments) |
| 05_tweed_torque | Broad parallel rectangular blades | Torque rectangular wire with two tools | [ATS Coricama Tweed torquing](https://www.ats-ortho.com/en/Pliers/by-manufacturer/CORICAMA/Wire-Bending/Tweed-Plier-Torquing.html) |
| 06_nance_loop | Four graduated forming stations; closing-groove visual | Form loops of 3, 4, 5, 6 mm with corresponding real instrument | [HuFriedy 678-319](https://www.hufriedygroup.com/en/orthodontic-pliers/nance-loop-forming-pliers) |
| 07_three_prong | One central active prong and two offset fork supports | Contour / adjust archwire | [HuFriedy 678-302](https://www.hufriedygroup.com/en/orthodontic-pliers/three-jaw-pliers) |
| 08_omega_loop | Three graduated cylindrical mandrel sections, concave anvil | Form omega loops; real reference diameters 1.14/1.52/1.91 mm (converted from 0.045/0.060/0.075 inches) | [HuFriedy 678-303](https://www.hufriedygroup.com/en/orthodontic-pliers/omega-loop-forming-pliers) |
| 09_bracket_holder | Reverse-action cross spring arms | Hold/position bracket | [HuFriedy 678-212](https://www.hufriedygroup.com/en/orthodontic-tweezers/direct-bond-bracket-tweezers) |
| 10_mathieu | Slim jaws, spring handle and simplified ratchet | Handle elastomeric ligatures | [Philmed Mathieu](https://www.philmedsupply.com/products/dental-orthodontic-instruments) |
| 11_crimping_pliers | Short broad jaw, channel and rails | Secure compatible crimpable hooks | [US Ortho](https://usortho.com/shop/product/hook-crimping-pliers-angled/), [SinoDental description](https://www.sinodentalgroup.com/product/en/Orthodontic-Plier-Crimpable-Hooks-Pliers.html) |
| 12_bracket_remover | Angled wedge-shaped opposing jaws | Debond compatible brackets | [HuFriedy 678-220L](https://www.hufriedygroup.com/en/orthodontic-pliers/angulated-bracket-removing-pliers-long-handle) |

Only functional descriptions and public reference characteristics were used; no third-party meshes or vendor photos are embedded. Dimensions and variant-specific details are approximate except explicitly sourced nominal design features. All generated geometry is original to this project. No third-party license is needed for the generated geometry; no blanket license is asserted for any existing CK project files. Earlier existing CK Tweed STL is not included or overwritten; this is a fresh generic modeled version.

### Visual review before educational publication

All models remain REVIEW for precise manufacturer-specific fidelity. In close-ups, especially confirm the exact distal cutter retention geometry, cutters' carbide blade configuration, Tweed parallel tips, Nance closing groove, omega anvil profile, Mathieu ratchet, crimp channel, and debonding contacts against your selected instruments. Do not portray this kit as medical-grade equipment. Current wire-cutting/deformation interactions have not been implemented. Camera previews only show geometry. No exact clinical use validation or manufacturing tolerances are claimed.

## Rebuild / validate

From this folder, with Blender 4.3.2 or compatible:

```bash
blender -b -t 4 --python scripts/build_library.py -- "$PWD"
blender -b -t 4 --python scripts/validate_exports.py -- "$PWD"
```

Verified: each individual mesh had manifold edges; all 12 STL binary triangle counts and dimensions matched their source mesh, all 12 GLBs successfully reimported with matching triangle counts, separate mesh objects and two-channel demonstration animation; the native Blender library reopened with all 12 collections. These checks do not certify collision-free mechanics or clinical accuracy.
