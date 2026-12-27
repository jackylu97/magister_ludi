# Charter improvements

[On the board](on-board.webp) · [Original 16 studies](review.jpg) · [Five new models](new-models.jpg) · [Editable Blender scene](improvements.blend)

These alternate meshes use the game's painted settlement pipeline. They are separate from the approved `improvement-studies` files. Each GLB contains only the work itself. The hex bases, ambient light and shadows in the Blender proofs are part of the review stage.

The board screenshot shows the game renderer in daylight with Lapis water. The review map groups the works by terrain. The Hillfort follows the hillside, and the Polder and Fish Traps sit at water level. The painted board uses 18 charter models and the Paradise Garden. The original review sheet and saved scene predate the Mill Pond and Waystation. After exporting changes, run `node scripts/terrain-study/bake_study_light.mjs` from the project root to refresh the shared contact data.

The first two rows of the sheet cover the eight improvements found in the small deck lists. The bottom two rows cover the remaining eight across the full deck files. The audit follows both direct grants and charter technologies in the December 14 decks checkout. It excludes leader grants and retired content.

| Model | Source | Distinctive details |
|---|---|---|
| [Mill Pond](mill-pond.glb) | The Mill Ponds | Spoked waterwheel, tiled millhouse and a reed-fringed pool |
| [Waystation](waystation.glb) | The Waystations | Open stable with a striped awning and a saddled horse at the rail |
| [Keep](town-keep.glb) | The Keeps | Limestone tower, open crenellations and a red gatehouse |
| [Outpost](outpost.glb) | Outposts | Open timber frame, palisade, ladder and ember ring |
| [Physic Garden](physic-garden.glb) | The Herbalists’ Charter via Herbals | Four beds around a green glasshouse |
| [Qanat](qanat.glb) | The Surveyors’ Charter via Surveying | Three aligned shafts and an arched spring |
| [Stone Circle](stone-circle.glb) | The Megaliths | Paired lintels over weathered standing stones |
| [Smelter](smelter.glb) | The Smelters’ Charter via Smelting | Two terracotta furnaces with bright fireboxes |
| [Hillfort](hillfort.glb) | The Hillforts | Roofed palisade gate over a stepped entrance |
| [Baray](baray.glb) | The Barays | Teal gate and lily pads on the edge of a broad reservoir |
| [Polder](polder.glb) | The Polders | Drainage mill and raised crop strips inside a timber dike |
| [Stepwell](stepwell.glb) | The Stepwells | Four corner caps and a tiled canopy above a stepped basin |
| [Cliff Monastery](cliff-monastery.glb) | The Cliff Monasteries | Bell, cypresses and a stair returning to the doorway |
| [Fish Traps](fish-traps.glb) | The Gathering Grounds | Reed floats, collection basket and end posts |
| [Totem Pole](totem-pole.glb) | The Totem Poles | Carved red cedar with painted wing relief |
| [Wild Orchard](wild-orchard.glb) | The Gathering Grounds | Softer foliage, larger fruit and a gathering ladder |
| [Inuksuk](inuksuk.glb) | The Desert and the Snow | Snow caught on the horizontal stone shelves |
| [Nazca Lines](nazca-lines.glb) | The Desert and the Snow | Approved hummingbird outline with warm chalk and darker gravel |

Fish Traps and Polder use the water surface. The Nazca Lines should lie flush with the terrain.

## Rebuild

Run from the repository root using Blender 4.5 and Python with Pillow.

```sh
blender --background --factory-startup -t 2 --python-exit-code 1 \
  --python scripts/terrain-study/build_settlement_assets.py -- \
  --improvement-study --charter-studies --pictures --proof
python3 scripts/terrain-study/charter_review_sheet.py
```

Omit `--proof` for higher sample counts. Omit `--pictures` to export geometry alone. Use `--only=mill-pond,waystation` to rebuild a subset. Use `--source-scene` instead of `--pictures --proof` to create an editable Blender scene with the full set in separate collections. The sheet script reads all sixteen PNGs from the temporary `magister-charter-review` directory.

The model recipes are in [build_charter_studies.py](../../../scripts/terrain-study/build_charter_studies.py). To compare an approved asset, use its matching slug in [improvement-studies](../improvement-studies/).
