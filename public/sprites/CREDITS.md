# Sprite credits

Most artwork in this directory is by **Kenney** (<https://kenney.nl>) and is released under
**CC0 1.0 Universal** (public domain dedication). No attribution is required; it is given
here alongside the project owner's unit illustrations and the UI artwork.

Source packs:

- **Hexagon Pack** — <https://kenney.nl/assets/hexagon-pack> (terrain hexes, standing objects)
- **Boardgame Pack** — <https://kenney.nl/assets/boardgame-pack> (playing pieces)

Only the files Magister Ludi actually draws are vendored here.

## `terrain/` — 120 x 140 pointy-top hex faces

| File | Source | Change |
| --- | --- | --- |
| `grassland.png` | `Tiles/Terrain/Grass/grass_05.png` | none |
| `desert.png` | `Tiles/Terrain/Sand/sand_07.png` | none |
| `tundra.png` | `Tiles/Terrain/Stone/stone_07.png` | none |
| `plains.png` | `Tiles/Terrain/Grass/grass_05.png` | recoloured to khaki `#a89b52` |
| `snow.png` | `Tiles/Terrain/Stone/stone_07.png` | recoloured to `#e4eaec` |
| `mountain.png` | `Tiles/Terrain/Stone/stone_07.png` | recoloured to `#8b9393` |

The pack ships five terrain palettes (grass / sand / dirt / stone / mars) and the game has
eight terrains, so three faces are per-pixel recolours of a plain source tile: every pixel is
scaled by `target / dominantSourceColour`, which preserves the tile's speckle texture and its
antialiased rim. `ocean` and `coast` have no sprite at all — the pack has no water hex, so the
renderer fills those hexes with a flat colour (see `data/view.json`).

Every terrain sprite is a *plain*, undecorated variant. Baked-in decorations (the `_10`…`_18`
variants with trees and rocks painted onto the hex) are deliberately unused: this renderer
squashes the ground plane vertically, and anything painted into the ground squashes with it.
Trees and rocks come from `objects/` instead and are drawn upright.

## `objects/` — standing decoration, drawn unsquashed

From `PNG/Objects/`, unmodified: `treePine_small`, `treePine_large`, `treeRound_small`,
`treeRound_large`, `rockGrey_large`, `rockGrey_medium1`, `rockGrey_small1`, `rockBrown_small`.

## `pieces/<colour>/<silhouette>.png` — 64 x 64 playing pieces

From `PNG/Pieces (<Colour>)/piece<Colour>_border<NN>.png`, unmodified but **renamed**.

The pack's numbering is not consistent between colour folders — `pieceRed_border00` is a pawn
while `pieceBlue_border00` is a flag (Blue is offset by +1, Yellow by −1, the rest match Red).
Renaming to a silhouette name is what makes "same unit type, other player's colour" a lookup
instead of a per-colour table. The six silhouettes vendored, by their *Red* index:

| Name | Red index | Looks like |
| --- | --- | --- |
| `pawn` | 00 | chess pawn |
| `person` | 06 | gingerbread figure |
| `house` | 08 | gabled house |
| `tower` | 10 | rook / keep |
| `boat` | 14 | sailboat |
| `flag` | 18 | pennant |

`data/view.json` maps unit type to silhouette (`pieces.byUnitType`) and player colour to piece
colour (`pieces.byPlayerColor`). Only the silhouettes listed above exist on disk — pointing
`byUnitType` at a name that is not in the table is a hard load error, not a blank piece.

## `units/<type>.png` — 1024 x 1024 illustrated unit billboards

**Not Kenney, and not CC0.** These are the project owner's own Midjourney illustrations,
dropped into `assets/units/` (the source folder, which ships nothing) and vendored here
because Vite serves `public/` and only `public/`. `assets/` stays the drop folder: replacing
a sprite means dropping a new PNG there and copying it across, so the original art is never
edited in place by the build.

They arrive as opaque illustrations on a **white ground with no alpha channel**. Nothing
pre-processes them; the transparency is made at load time by keying near-white pixels out
with a feathered edge — see `src/render3d/sprites3d.ts`, tuned by `units.sprite` in
`data/view3d.json`.

| File | Unit type |
| --- | --- |
| `warrior.png` | `warrior` |
| `scout.png` | `scout` |

A unit type with no file here falls back to its procedural game piece, which is why the
settler still stands as a piece while these two are billboards.

## Resource silhouettes in `src/art/resourceMarks.ts`

The 45 resource silhouettes are original artwork for Magister Ludi. Each uses a
24-unit square with solid ink and cutouts. The table records a description and
credit for each drawing. The resource gallery in `flair.html` reads both fields.

The board draws the same paths as the interface. The marker frame identifies
the class. Bonus resources have a circle, strategic resources a shield and
luxuries a scalloped edge. The UI uses SVG masks to pick up the text colour.

The previous outline set included Tabler icons. The credits and licence below
cover the remaining Tabler artwork in the yields, meters and naval fallback marks.

## The six yield voices — `src/art/yieldMarks.ts`

**Not our work, and the only vendored drawings in the project.** The six most-read marks in the
game — they are on the top bar, on every build button and on every tile of the board with the
yields switch up — are taken from two open icon sets rather than drawn here, because a set drawn
by people who draw icon sets for a living reads better at twelve pixels than anything this
project would author for itself.

- **Lucide** — <https://lucide.dev> · <https://github.com/lucide-icons/lucide> — **ISC licence**
- **Tabler Icons** — <https://tabler.io/icons> · <https://github.com/tabler/tabler-icons> — **MIT licence**

Both licences are permissive and neither requires attribution in a running build. It is given
because the work deserves it, which is the same sentence this file makes about Kenney at the top.

| Yield | Upstream icon | Set | Mark |
| --- | --- | --- | --- |
| food | `carrot` | Lucide (ISC) | a carrot, pulled, with its two leaves |
| production | `settings` | Lucide (ISC) | a cogwheel, eight teeth around a hub |
| gold | none: drawn for this project (batch SS1) | Magister Ludi | a plain coin, its face and its edge |
| science | `flask-conical` | Lucide (ISC) | a conical flask, filled to its line |
| culture | `music` | Lucide (ISC) | a beamed pair of notes |
| faith | none: drawn for this project (batch SS1) | Magister Ludi | a candle on its foot, its flame leaning like a leaf |

They are **path data, not files**, and live in `src/art/yieldMarks.ts` beside the resource marks
rather than under `public/` — the six SVGs that used to sit in `icons/yields/` are gone. A file
can only be one colour, and these marks are printed on a coloured disc in the board's atlas *and*
as `currentColor` in a dozen DOM surfaces set in four different inks. As data they are traced by
`Path2D` into the atlas cell and emitted as a `data:` URI CSS mask by `src/ui/yieldMark.ts`, from
one source, with nothing to fetch and nothing to 404 at boot.

Two edits were made to the upstream drawings and no others: three `<circle>` elements became path
data (every member of a mark in this project is a `d` string, because both printers take exactly
one kind of thing), and the stroke was weighted from upstream's 2 to **2.75** on the same 24-unit
grid. Upstream draws for a 24-pixel toolbar icon; a board pip here is about ten pixels across and
a 2/24 stroke goes spidery at that size. The chosen weight lands almost exactly where the
hand-drawn set it replaces was printed — ten pixels at the shipped atlas cell, against the old
files' ten and a half — so the set did not get heavier, it stopped being drawn by us. No path was
re-fitted, no shape re-centred; `test/render/yieldMarks.test.ts` pins the data against the
vendored strings so a tidy-up of a curve is a failing test rather than a silent redraw of somebody
else's icon.

They are rasterised onto a disc of their own voice's colour — food green, production orange, gold
gilt, and so on through all six — because the colour as a mass is what survives being ten pixels
across, and a thin green stroke on green grass does not. The ink is `icons.yieldInkColor` from
`data/view3d.json`, so it stays a data decision.

The six yield marks use 2.75-unit lines on a 24-unit grid.
Resource and unit silhouettes use the same grid with solid fills. Heraldry, discovery
sites, card lines and marginalia use a 64-unit grid.

## The three meter marks — `src/art/meterMarks.ts`

The same bargain as the six yields, one family over: path data rather than files, on upstream's
24-unit grid at the yield set's own 2.75, printed by the same emitter and pinned by
`test/render/meterMarks.test.ts`. They are read at chip size on the top bar and in hover cards,
which is the size the vendored sets are drawn for and the size a hand-drawn mark loses at.

| Mark | Upstream icon | Set | Drawing |
| --- | --- | --- | --- |
| happiness | `smile` | Lucide (ISC) | a smiling face: two eyes, a curved mouth, a ringed outline |
| authority | `stamp` | Lucide (ISC) | a hand stamp: the head and its handle, set on the page it marks |
| renown | `laurel-wreath` | Tabler (MIT) | a laurel wreath: two sprays closing under a tied crown |

The renown meter keeps the Tabler wreath. The Great Person badge adds a star framed by solid laurel leaves.

Edits to upstream: the stroke weighted 2 → 2.75, and `smile`'s `<circle>` face converted to path
data (every member of a mark in this project is a `d` string). Nothing re-fitted, nothing
re-centred.

## Inline unit marks

The 52 drawings in `src/art/unitBadgeMarks.ts` are original work for this game.
The board, garrison banners, Compendium and Faith screen share these silhouettes. Each fits a 24-unit square.

## Naval marks

In `src/art/navalMarks.ts`, five original rigs show the age. Three original hulls
show the role. Light ships have a curved hull, heavy ships have a deep hull,
and ranged ships have three ports. The Alexandrian Galley has its own badge.

The fallback marks for ships without a rig are **Tabler Icons** (MIT, license above).
The stroke width changes from 2 to 2.2. The paths retain the original geometry.

| Canton | Upstream | What it says |
| --- | --- | --- |
| `chevrons` | Tabler `chevrons-right` | the light line — forward, fast, and gone |
| `rook` | Tabler `chess-rook` | the heavy line — the tower ship's castle, and the line of battle |
| `crosshair` | Tabler `crosshair` | the ranged line — it strikes at a distance |

## Marginalia (`icons/marginalia/`)

**Original work for this project**, CC0 1.0. The serpent uses a 64 × 64 grid and round caps.

| File | Where it appears |
| --- | --- |
| `serpent.svg` | scattered sparsely over large unexplored regions — *hic svnt dracones* |

The serpent is the only mark in this project that is *decoration*. Everything else on the
board answers a question a player asked; this one exists because the chart-table fiction
(design-notes Entry VII, Entry X) says an unfinished chart has monsters drawn in the empty
quarters, and because a blank vellum hex with nothing on it reads as a rendering failure while
a blank vellum hex with a small ink serpent on it reads as *unexplored*. It is hash-placed and
deliberately rare — see `fog.serpentChance` in `data/view3d.json`.
