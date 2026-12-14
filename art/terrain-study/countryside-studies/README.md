# Countryside models and shading study

[Blender sheet](review.jpg) · [Editable scene](improvements.blend) · [Game lighting](current-light.webp) · [Soft light](on-board.webp)

These are review assets. The daytime board screenshots use the same camera, models and terrain palette. The softer treatment adds shadows in recesses, a soft shadow against the ground and broader illumination on the sides of the models. The game catalog is unchanged.

| Model | Visual cue at play zoom |
| --- | --- |
| [Wine plantation](vineyard.glb) | High trellises with hanging purple fruit |
| [Cotton plantation](cotton.glb) | Low hedges dotted with pale bolls |
| [Hunting camp](camp.glb) | Ochre canvas, drying rack and cold fire ring. The game supplies the deer. |
| [Mine](mine.glb) | Dark timber entrance with warm ore against cool slate |
| [Quarry](quarry.glb) | Pale stepped cut crossed by a timber hoist |
| [Mountain](mountain.glb) | Offset snowy summit over lower shoulders and mossy foothills |

The shots show one mountain silhouette, two plantation crops and one intact model per other work. A gameplay rollout would need checks against ridgeline placement, the other plantation crops, resource silhouettes, age changes, damage and fog.

## Rebuild

Run at the repository root with Blender 4.5, Pillow and the installed game dependencies. The models use the same unit hex and Y-up export as the charter studies.

```sh
blender --background --factory-startup -t 2 --python-exit-code 1 \
  --python scripts/terrain-study/build_settlement_assets.py -- \
  --improvement-study --countryside-studies --pictures --proof
python3 scripts/terrain-study/charter_review_sheet.py --countryside
node scripts/terrain-study/bake_study_light.mjs /tmp/countryside-light \
  art/terrain-study/countryside-studies art/terrain-study/charter-studies
```

Use `--source-scene` in place of `--pictures --proof` to regenerate the editable scene. Use `--pictures-only` to update the renders while preserving the GLBs. Omitting `--proof` raises the resolution and sample count.

## Lighting experiment

The offline bake reads each model through the game’s settlement loader. It rasterizes depth from 152 directions, then writes a sidecar named after the model. Its first N bytes are occlusion values in the loader’s welded vertex order. The remaining 96 × 96 bytes describe a contact shadow over 2.1 local units in X and Z. Both use 0 for open light and 255 for maximum occlusion. Regenerate these files if a mesh or the welding order changes.

The temporary review renderer scales linear vertex colors by `1 − 0.62 × occlusion^1.06`. It projects the shadow onto the terrain with the same yaw and scale as the model, using a shared atlas and a maximum opacity of 0.60. The flat Nazca drawing skips this step. Soft light adds a gentle secondary light to the painted shading. These approximations do not simulate full light transport. Measure frame cost on a populated board before integrating them into gameplay.
