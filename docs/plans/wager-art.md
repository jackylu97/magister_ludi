# Wager paintings: Hermes and the thirteen prompts

The wager pages (`src/ui/wagerOffer.ts` and `src/ui/abacusScreen.ts`) show two kinds of painting. The user approved the design on 2026-11-27 (`docs/flags.md`, "Victory page and wagers: approved for the build"). The design page is `~/code/webciv-review/victory-mock/victory-final.html`, section "Art and prompts".

- **Hermes**: one wide picture across the top of the offer page. The user's draft stands in until the final painting arrives (`public/art/splash/wagers/hermes.jpg`).
- **One painting for each wager**, in the arched window at the left of the wager's panel. None exists yet. Until one does, each wager shows a belief's vignette (the table below).
- The frames, the ribbon, the stars, the sun and the moon are drawn by the game. They need no painting.

## How a painting gets into the game

1. Make the painting at the shape and size below, as a JPEG of about 85 quality.
2. Put it in `public/art/splash/wagers/`. Name Hermes `hermes.jpg`. Name a wager's painting by the wager's id from the table, for example `armyStrength.jpg`.
3. For a wager, change its row in `src/ui/wagerPaintings.ts` to `{ file: 'armyStrength.jpg', standIn: false }`. Hermes needs no change.
4. `test/ui/wagerPaintings.test.ts` fails if the table and the folder do not agree.

## Hermes, the wide picture

- 2:1, at least 2800 pixels wide for the master. The game file is about 1600 pixels wide.
- The page shows the picture at its full width, with no frame. It shows the upper part, about the upper 45%, and fades it to black at its foot. The wager panels lie over the faded foot.
- Keep clear for the words: the band from 61% to 85% of the width holds his line and the player's reply. Put only stars and flowers there.
- Keep his head, the raised hand and the orb in the upper 42% of the height.

```
a young man with dark curly hair and pale blue eyes faces the viewer exactly from the front, still and calm, head and shoulders in the upper half of a wide picture, his right hand is raised beside his face with the palm toward the viewer and a clear glass orb floats just above the fingertips, a very large gold leaf starburst of many points behind his head like a halo, a field of deep cobalt blue broken into angular shards and scattered with small gold stars, he wears a black robe with a white drape flecked with gold across the chest, at the far left and the far right one ornate painted column with a gilded capital, masses of vermilion and orange flowers at the foot of each column, the lower half of the picture is only his robe, cut-paper collage and gouache, every flat shape broken into many small angular facets like torn paper or mosaic, real gold leaf with a rough broken edge, deep cobalt blue and near-black, vermilion and orange, white flecked with gold, no outlines, flat even light with no cast shadows, hieratic and symmetrical like an icon or a tarot trump, richly ornamental, matte --ar 2:1 --no text, lettering, writing, border, frame, black bars, letterbox, signature, watermark, photograph, 3d render
```

## A wager's painting

- 1:1, 480 by 480 pixels.
- It shows in an arched window of 56 by 68 pixels (40 by 48 on a small panel), so paint one object only, in the centre.
- Put the object from the table in place of `{object}`.

```
one {object} in the centre, seen from the front, on a field of deep cobalt blue broken into angular shards and scattered with a few small gold stars, the object in white, gold leaf and vermilion, cut-paper collage and gouache, every flat shape broken into many small angular facets like torn paper or mosaic, real gold leaf with a rough broken edge, deep cobalt blue and near-black, vermilion and orange, white flecked with gold, no outlines, flat even light with no cast shadows, hieratic and symmetrical like an icon or a tarot trump, richly ornamental, matte --ar 1:1 --no text, lettering, writing, border, frame, black bars, letterbox, signature, watermark, photograph, 3d render, person, face
```

## The thirteen wagers

| Wager (id) | Name in the game | Stand-in today | The object for the prompt |
|---|---|---|---|
| `score` | Empire score | `cathedralsOfTheSky.jpg` | a stone stele with a laurel wreath |
| `sixYields` | Total yields | `goddessOfTheHarvest.jpg` | six clay jars in a row |
| `scienceCulture` | Science and culture gained | `starReaders.jpg` | a glass flask and a lyre |
| `faithGold` | Faith and gold gained | `theAlmsBox.jpg` | an oil lamp beside a stack of coins |
| `purchases` | Gold and faith spent on purchases | `patronOfMerchants.jpg` | a pair of merchant's scales |
| `population` | Total population | `congregation.jpg` | a hill town of many small houses |
| `cityProduction` | Highest town production | `godOfTheForge.jpg` | an anvil and a hammer |
| `buildings` | Buildings finished | `templeSpires.jpg` | a stone arch with a wooden scaffold |
| `improvements` | Improved hexes | `harvestBlessing.jpg` | terraced fields on a hillside |
| `luxuries` | Different luxuries held | `lordOfTheHoard.jpg` | an open chest of cloth and pearls |
| `routeYields` | Trade route yields | `theLongRoad.jpg` | a loaded camel |
| `peopleYields` | Great person yields | `cultOfHeroes.jpg` | a marble bust on a plinth |
| `armyStrength` | Total army strength | `warriorMonks.jpg` | spears and shields |
