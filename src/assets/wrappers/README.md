# FloraForm wrapper models

Each material has an editable Blender source in `blender/` and a matching standalone GLB. The live studio generates paper procedurally so every wrapper fits its current bouquet. The Blender files remain available as editable models.

| File stem | Material |
| --- | --- |
| `kraft` | Warm kraft paper with overlapping creases |
| `korean` | Staggered Korean-style fan folds |
| `transparent` | Clear film with brighter cut edges and creases |
| `matte` | Stiff, muted matte paper with rolled folds |
| `tissue` | Semi-transparent tissue with irregular edges |

`Layer_01` through `Layer_04` are authored sheet groups used to build the overlapping folds. Their `Upper_01` through `Upper_04` children can scale about the waist. They are internal model structure, not a user-facing wrapper setting. The live studio's material presets and paper mesh are defined in `src/components/simulator/paperGeometry.ts`.

To export a hand-edited Blender file, enable all four sheet groups and their children, then export GLB with **Y Up** and **Custom Properties** enabled. Save the export next to this README with the matching file stem.

Use Blender's **Material Preview** to inspect the clear film and tissue opacity.

The models can also be regenerated from the original parametric profiles with `blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/build-wrapper-models.py`. Regenerating replaces the Blender files and GLBs.
