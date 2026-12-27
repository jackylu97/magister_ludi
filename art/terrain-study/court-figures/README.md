# Court figures

## Ranged pieces

The Ancient Slinger now uses `foot/archer.glb`, the Bronze Age Archer uses `foot/bowman.glb` and Pachacuti’s Highland Slinger uses `foot/slinger.glb`. These file names follow the existing unit IDs. The studio sheets and saved scenes below show the earlier study. Rebuild from `foot_figures.py` for the current pieces.

## Land roster

[Browse all 56 figures](roster.html) · [Infantry board review](infantry.html)

The four collections cover all 52 non-naval entries in [the unit data](../../../data/units.json). The Scholar uses `greatPerson.glb`. The Artist, Engineer, Merchant and General have separate sculpts under that same game ID. Five of the seven figures from the seventh pass retain their original meshes and colours. The Worker and Warrior have revised poses. The remaining 49 figures are new.

Compare the previous poses (top) with the revised poses (bottom) from the [board angle](stance/board-angle.png) or [front](stance/front.png). The [four related infantry variants](stance/variants.png) use the same updated wrist and elbow poses.

| Collection | Models | Studio | Back | Overhead | Alternate colours | Editable scene |
| --- | ---: | --- | --- | --- | --- | --- |
| Infantry | 13 | [Front](infantry/lineup.png) | [Back](infantry/reverse.png) | [50°](infantry/above.png) | [Pachacuti](infantry/pachacuti.png) | [Blender](infantry/court.blend) |
| Anti-cavalry, ranged and Scout | 12 | [Front](foot/lineup.png) | [Back](foot/reverse.png) | [50°](foot/above.png) | [Pachacuti](foot/pachacuti.png) | [Blender](foot/court.blend) |
| Mounted and chariots | 15 | [Front](mounted/lineup.png) | [Back](mounted/reverse.png) | [50°](mounted/above.png) | [Pachacuti](mounted/pachacuti.png) | [Blender](mounted/court.blend) |
| Civilians, religion, Great People and siege | 16 | [Front](court/lineup.png) | [Back](court/reverse.png) | [50°](court/above.png) | [Pachacuti](court/pachacuti.png) | [Blender](court/court.blend) |

Open `roster.html` offline to switch views and download individual GLBs. The exports are static, with a centred ground pivot, vertex colours and a `_TINT` attribute for player colours. Only the infantry review includes the entire group on staged terrain. The painted board uses the new land roster. Ships and embarked units keep their existing hulls.

The [Naffatun](infantry/naffatun.glb) wears a wrapped helmet and carries a burning oil jar and round shield. The studio sheets and saved scene show the original twelve infantry. From this directory, run `blender -b --factory-startup --python-exit-code 1 -P build.py -- infantry naffatun export` to rebuild just this figure.

After exporting models, run `node scripts/terrain-study/build_court_bundle.mjs` from the repository root. The command bakes player colours, contact points, the pose and badge clearance at the game camera angle. It also writes the compressed file that the game loads. Run it with `--check` to verify the file. Rebuild after changing camera elevation or badge dimensions. If the file cannot load, the game uses the previous pieces.

To rebuild a collection, run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- foot deliver` in this directory with Blender 4.5. The four sets of arguments after `--` are `infantry deliver`, `foot deliver`, `mounted album` and `court album`. Use `export` instead of `deliver` or `album` to save just the models and scene.

## Infantry · The full branch

[Review every piece](infantry.html) · [Warrior upgrades](infantry/line.png) · [Specialists](infantry/variants.png) · [Late infantry](infantry/late.png) · [Blender scene](infantry/court.blend)

![The twelve infantry models in Cleopatra’s colours](infantry/lineup.png)

The front lineup and the editable scene place the two upgrade paths on the top row. Read Warrior, Swordsman, Heavy Swordsman and Man-at-Arms first, then Fire Lance and Arquebusier. The bottom row shows Conscript, Hypaspist, Eagle Warrior, Condottiere, Janissary and Company Guard. The [unit catalogue](../../../src/terrainStudy/unitCatalog.js) puts the Spearman family under anti-cavalry.

The 12 figures share the seventh study’s pivot, base, scale and paint channels. Each export is a single mesh. The [painted board](infantry/board.png) uses three rows of four to match the named groups in the review. [Pachacuti’s colours](infantry/alternate.png) provide a second check on team visibility. The [small view](infantry/scale.png) keeps the pixels per hex of the [full starting view](infantry/start.png).

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- infantry deliver` from here. Replace `deliver` with `sheet` to preview all twelve, or `swordsman legionary test angles` to check two figures. The included review opens offline. To regenerate its board photographs use `/art/terrain-study/court-figures/infantry.html?render` on a Vite development server.

## Seventh pass · Cloth and silhouettes

[Compare with the previous pass](travellers.html) · [At starting scale](travellers/scale.png) · [Lineup](travellers/lineup.png) · [Backs](travellers/reverse.png) · [Blender scene](travellers/court.blend)

![The Worker with a raised pick, the Settler reading a map and the Chariot Archer in a gathered hood](travellers/focus.png)

Both archers have a folded hood that opens at the brow and gathers around the neck. The cloaks hang lower on one side, following the pose of each arm. The Worker has a shorter brim and holds the pick clear of the hat. The Settler holds a map in both hands, with a bedroll across the shoulders to give the piece a broad outline from above.

[On foot](travellers/infantry.png) · [Chariots](travellers/chariots.png) · [Cleopatra on the board](travellers/board.png) · [Pachacuti on the board](travellers/alternate.png) · [Full starting view](travellers/start.png)

The board previews use the game's renderer on staged terrain without badges or UI. The small view uses the same pixels per hex as the 1760 × 990 starting view. Each GLB has a single mesh with player colours. The study is separate from the playable roster.

| Model | GLB triangles |
| --- | ---: |
| [Warrior](travellers/warrior.glb) | 3,874 |
| [Archer](travellers/archer.glb) | 3,798 |
| [Spearman](travellers/spearman.glb) | 4,096 |
| [Worker](travellers/worker.glb) | 3,678 |
| [Settler](travellers/settler.glb) | 4,548 |
| [War Chariot](travellers/chariot.glb) | 8,388 |
| [Chariot Archer](travellers/chariotArcher.glb) | 7,726 |

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- travellers deliver` here to rebuild the scene, meshes and portraits. Use `travellers civil riders` in place of `travellers deliver` for quick pose checks. The comparison page works offline. Open `/art/terrain-study/court-figures/travellers.html?render` on a local Vite development server to regenerate the board views.

## Sixth pass · Shared Age I clothing

[Compare the two palettes and the previous cut](woven.html) · [Starting zoom](woven/start.png) · [On foot](woven/infantry.png) · [Chariots](woven/chariots.png) · [Backs](woven/reverse.png) · [Blender scene](woven/court.blend)

![The seven sculpts with Cleopatra’s colours](woven/lineup.png)

Short tunics, sandals and open bronze caps give the roster a common starting point. The Worker has a broad hat and leather apron, the Archer a soft hood and the Settler a long open wrap. The shoulders carry large fields of player colour that stay visible from above. Both chariot drivers wear the same cuts as their counterparts on foot. The poses and bases are shared with the fifth pass.

[Cleopatra on the board](woven/board.png) · [Pachacuti on the board](woven/alternate.png) · [Pachacuti in the studio](woven/pachacuti.png)

The studio and board views use the same seven sculpts in papyrus and deep lapis or maroon and sun gold. Only the player colours change. The GLBs and editable Blender scene open in Cleopatra’s palette.

| Model | GLB triangles |
| --- | ---: |
| [Warrior](woven/warrior.glb) | 3,614 |
| [Archer](woven/archer.glb) | 3,464 |
| [Spearman](woven/spearman.glb) | 3,836 |
| [Worker](woven/worker.glb) | 3,552 |
| [Settler](woven/settler.glb) | 4,206 |
| [War Chariot](woven/chariot.glb) | 8,128 |
| [Chariot Archer](woven/chariotArcher.glb) | 7,392 |

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- woven deliver` here to regenerate the scene, GLBs and studio views. The comparison sheet works offline. For fresh board views, open `/art/terrain-study/court-figures/woven.html?render` on a local Vite development server.

## Fifth pass · Old Kingdom Egypt

[Open the review sheet](bronze.html) · [Starting zoom](bronze/start.png) · [Lineup](bronze/lineup.png) · [On foot](bronze/infantry.png) · [Chariots](bronze/chariots.png) · [Backs](bronze/reverse.png) · [Blender scene](bronze/court.blend)

![Cleopatra’s colours on the painted board, enlarged at the game’s 50° viewing angle](bronze/board.png)

The seven figures keep the previous poses. Wrapped kilts, bare lower legs, short hair and broad collars draw on the Met’s [running troops](https://www.metmuseum.org/art/collection/search/543883) and [seated Mitry](https://www.metmuseum.org/art/collection/search/544162). The exaggerated collar bands carry the player colours above the waist where the camera can see them. The Worker wears a plain shoulder cloth and the Settler wears a long sheath. The two horse-drawn chariots follow the game's roster, an intentional exception to the period. [Lisa Sabbahy dates their arrival in Egypt to around 1600 BCE](https://fount.aucegypt.edu/faculty_book_chapters/1226/).

| Model | GLB triangles |
| --- | ---: |
| [Warrior](bronze/warrior.glb) | 3,284 |
| [Archer](bronze/archer.glb) | 3,632 |
| [Spearman](bronze/spearman.glb) | 3,586 |
| [Worker](bronze/worker.glb) | 3,526 |
| [Settler](bronze/settler.glb) | 3,874 |
| [War Chariot](bronze/chariot.glb) | 7,982 |
| [Chariot Archer](bronze/chariotArcher.glb) | 7,560 |

The palette comes from Cleopatra’s entry in [the leader roster](../../../data/leaders.json). The two inks are papyrus `#E8DCAE` and deep lapis `#1C3F7A`. The [board study](bronze_board.js) uses the game's painted terrain, unit material, contact sampling, daylight and camera elevation on a staged map. All seven pieces use the same scale, matched to the game Warrior's height. The seven bases have space reserved in the vegetation. Badges, UI and animation are omitted. The close view enlarges the scene past the normal zoom limit.

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- bronze deliver` here to regenerate the models and portraits. For new board views, open `/art/terrain-study/court-figures/bronze.html?render` on a local Vite development server and click either rendered image to save it. The review sheet also works offline with the saved images.

## Fourth pass

![Warrior, War Chariot and Chariot Archer](procession/trio.png)

[Seven-piece lineup](procession/lineup.png) · [Blender scene](procession/court.blend) · [Warrior comparison](procession/warrior-change.png) · [Chariot close-up](procession/chariots.png) · [Backs](procession/reverse.png) · [Camera check](procession/from-above.png) · [Small view](procession/small.png)

| Piece | Main change | GLB triangles |
| --- | --- | ---: |
| [Warrior](procession/warrior.glb) | Raised club, cloth sleeves and a thin linen edge | 3,382 |
| [War Chariot](procession/chariot.glb) | Chestnut horse, high sides, round shields and a helmeted driver | 7,960 |
| [Chariot Archer](procession/chariotArcher.glb) | Pale horse, open rails, hooded driver and upright bow | 7,188 |

The [Archer](procession/archer.glb), [Spearman](procession/spearman.glb), [Worker](procession/worker.glb) and [Settler](procession/settler.glb) keep their third-pass designs. The chariots use oval plinths roughly 0.63 wide by 1.01 long in the GLBs. The 50° camera study uses presentation hexes. The game still uses the live roster.

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- procession deliver` from this directory to regenerate the study. Use `procession check` to preview the new pieces alongside the earlier four and check the camera angle. Use `procession pair sides fronts rear` for alternate views.

## Third pass

[Compare passes two and three](tailored/comparison.png) · [Blender scene](tailored/court.blend) · [Lineup](tailored/lineup.png) · [View from above](tailored/from-above.png) · [Small view](tailored/small.png) · [Backs](tailored/reverse.png)

![Five figures with sloping shoulders, looser sleeves and lighter hands and feet](tailored/silhouettes.png)

The third pass keeps the blank faces and base size. The collars fit closer to the neck and the sleeves follow the bend of each arm. The comparison shows the previous pass on top and the new one below, with identical framing and lighting.

| Piece | Main change | GLB triangles |
| --- | --- | ---: |
| [Warrior](tailored/warrior.glb) | Stepped shoulders, short grey tunic and lowered arm | 3,810 |
| [Archer](tailored/archer.glb) | Short cape, separate sleeves and a long, overlapping skirt | 2,864 |
| [Spearman](tailored/spearman.glb) | Raised sleeve, cross belt and wrapped shins | 3,800 |
| [Worker](tailored/worker.glb) | Narrow bib, bent elbow and hanging pail | 3,648 |
| [Settler](tailored/settler.glb) | Folded scarf, open cuff and split coat over pale linen | 3,382 |

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- tailored deliver` from this directory to regenerate these files. Use `tailored compare` to regenerate the comparison alone.

## Second pass

[Compare the two sets](draped/comparison.png) · [Revised Blender scene](draped/court.blend) · [View from above](draped/from-above.png) · [Small view](draped/small.png) · [Backs](draped/reverse.png)

![Revised figures with draped clothing](draped/lineup.png)

The second pass keeps the plinths and camera fixed. Smaller heads and blank warm faces sit above wider, more loosely cut garments. The skin pigment stays fixed when applying a player tint. The original assets remain in this directory. The new set and its renders live in `draped/`.

| Model | Clothing | GLB triangles |
| --- | --- | ---: |
| [Warrior](draped/warrior.glb) | Broad tunic and a short asymmetric shoulder wrap | 3,850 |
| [Archer](draped/archer.glb) | Ankle-length linen robe and an overcape cut higher at the bow arm | 3,806 |
| [Spearman](draped/spearman.glb) | Flared tunic, turned cuffs and cross belt | 4,236 |
| [Worker](draped/worker.glb) | Loose sleeves and an apron with a low pocket | 3,656 |
| [Settler](draped/settler.glb) | Open bell sleeves, layered linen scarf and full travelling coat | 3,826 |

Run `blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- draped deliver` from this directory to regenerate the second pass. Use `draped compare` for just the comparison. The top row is the original set and the bottom row is the revision.

## First pass

Five new Age I sculpts in the painted tabletop style. Each has its own collection and a handle at the centre of its foot in [the Blender scene](court.blend). Select the handle in the Outliner to reposition a whole piece. The game still uses its existing units.

![Five painted pieces in studio light](lineup.png)

| Piece | Design cues | GLB triangles |
| --- | --- | ---: |
| [Warrior](warrior.glb) | Plain ivory dome, short cloak, angled club | 3,644 |
| [Archer](archer.glb) | Deep green hood, split hem, bow and quiver on opposite sides | 4,422 |
| [Spearman](spearman.glb) | Peaked cap and a turned shield with a four-point motif | 4,036 |
| [Worker](worker.glb) | Dipped straw brim, tied apron, mattock across the body | 3,398 |
| [Settler](settler.glb) | Wrapped linen hood, long open coat, standard and bedroll | 4,574 |

## Camera check

![The five units on presentation hexes](from-above.png)

[Small view](small.png) · [Reverse view](reverse.png)

The elevated renders use the 50° camera and terrain colours from [view3d.json](../../../data/view3d.json). These are Blender presentation tiles under studio lighting. Check the game’s badges, shadows, spacing and terrain occlusion separately before integration.

## Assets

- The editable meshes, pigments, camera and lighting are packed into the Blender scene. Each piece faces local −Y with Z up. The timber base is just under one Blender unit across.
- Each GLB has one static mesh and one material. The figures face +Z with +Y up. The round bases have a diameter of about 0.49, with the pivot at ground level.
- `COLOR_0` carries the default paint. The optional scalar `_TINT` records 0 for permanent colours, 1 for player colour, 2 for a shaded player colour and 3 for accent trim. The first four studies use vermilion. The last three use papyrus and deep lapis. The GLBs flatten the surface finishes into a single matte material.

## Rebuild

Blender 4.5 can regenerate the seven earlier studies and the infantry roster from the local Python files. The sets share mesh primitives and accessories. The builder reads no existing models. Run from this directory after saving any manual edits elsewhere.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P build.py -- deliver
```

Use `export` for the Blender scene and GLBs, `portraits` for the studio views or `tiles` for the elevated views. Use `proof high side back` for draft renders under `/private/tmp/court-check`. Add one or more unit IDs to focus those drafts on a subset.
