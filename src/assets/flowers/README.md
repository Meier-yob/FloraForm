# Flower models

The editor uses complete stems and sprays from the five supplied Blender files. The [catalog](catalog.json) records the available colors and their original Blender objects.

| Flower | Blender source | Default color |
| --- | --- | --- |
| `rose` | `Rose Color Collection.blend` | Soft Pink |
| `gerbera` | `Gerbera Color Collection.blend` | Pink |
| `lily` | `Stargazer Lily.blend` | Stargazer |
| `carnation` | `Carnation Color Collection.blend` | Blush |
| `statice` | `Statice Color Collection - Matched.blend` | Deep Purple / Violet |

The Meshopt-compressed GLBs include the original flower geometry, simplified for the browser, and embedded color textures. The PNGs are Blender renders of the same models. Models are normalized to one unit in height with the cut stem at the origin for use in the bouquet scene.

To regenerate both files for each color, run the export script from the workspace folder. Append a flower ID such as `rose` to regenerate only that flower's colors.

```powershell
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/export-flower-models.py -- '<folder with the five blend files>' src/assets/flowers
```

After changing a GLB, run `node scripts/build-flower-collision.mjs` to rebuild the geometry bounds used for wrapper clearance. Run `node scripts/verify-wrapper-fit.mjs` to check the fit and rendered paper meshes.
