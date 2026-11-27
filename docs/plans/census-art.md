# Census paintings: the fifteen prompts

The census scroll (`src/ui/censusSheet.ts`) shows one painting for each kind of census in its painted head. The user asked for "a splash for each type of census" on 2026-11-27 (`docs/flags.md`, "The Ledger and the Census: the user's comments on the mock-ups (2026-11-27)"). No painting exists yet. Until one does, each kind shows the wonder painting the approved design chose for it.

## How a painting gets into the game

1. Make the painting at 16:9, at most 1600 pixels wide, as a JPEG of about 85 quality.
2. Put it in `public/art/splash/census/`, named by the kind's id from the table below, for example `science.jpg`.
3. In `src/ui/censusPaintings.ts`, change that kind's row to `{ file: 'science.jpg', position: 'center 38%', standIn: false }`. Change `position` if the subject sits higher or lower.
4. `test/ui/censusPaintings.test.ts` fails if the table and the folder do not agree.

## How the picture is cut

- The scroll's head shows a wide band, about 16 by 4.3, cut from the middle of the 16:9 painting.
- Keep the subject in the middle band. The top third should be calm sky and the bottom fifth plain ground.
- The title and the taker's line sit over the lower part of the band, on a dark fade. The title is at the left and the taker's line is at the right.

## The shared part of each prompt

```
Painted gouache illustration in the style of an animation background. Warm low evening sun, deep ultramarine sky with large soft clouds, soft edges, broad brush shapes, no outlines. A wide scene with small figures, seen from a little above. The subject sits in the middle band of the picture; the top third is calm sky and the bottom fifth is plain ground. No text, no lettering, no borders. --ar 16:9
```

Add the subject of the kind before the shared part.

## The fifteen kinds

The user's review of 2026-11-27 (`docs/flags.md`, "The census kinds") removed the Beads census and added the last three rows. Those three have no design yet, so their stand-ins are wonder paintings near the subject.

| Kind (id) | What it measures | Stand-in today | Subject for the prompt |
|---|---|---|---|
| `technologies` | Technologies learned | `greatLibrary.jpg` | A great library hall open to the evening: shelves of scrolls, scholars at long tables, an armillary sphere in the middle. |
| `science` | Science a turn | `houseOfWisdom.jpg` | An observatory on a hill at dusk: astronomers with a great brass instrument, the first stars above them. |
| `culture` | Culture a turn | `theatreOfDionysus.jpg` | An open stone theatre cut into a hillside, full of people, with players and a chorus on the stage. |
| `food` | Food a turn | `hangingGardens.jpg` | Terraced fields and orchards at harvest beside a river: carts of grain, a granary, people at work. |
| `production` | Production a turn | `pyramids.jpg` | A great building site: a half-raised monument in wooden scaffolds, cranes and ramps, teams hauling stone. |
| `gold` | Gold a turn | `colossus.jpg` | A rich harbour market: ships unloading, stalls of cloth and spice, a money-changer's table with scales and coins. |
| `faith` | Faith a turn | `hagiaSophia.jpg` | A procession with banners and lamps climbing wide steps to a domed temple at sunset. |
| `drafts` | Card drafts taken | `forbiddenCity.jpg` | A council in an open colonnade: ministers round a long table with maps and sealed documents, a ruler's empty chair at the head. |
| `followers` | Followers of the empire's own religion, drawn from world age III on | `notreDame.jpg` | A great crowd of pilgrims on a road toward a distant shrine on a hill, seen from behind. |
| `cities` | Towns held | `wallsOfUruk.jpg` | A wide land seen from a height with several walled towns joined by roads, smoke rising from each. |
| `citizens` | Citizens in all towns | `circusMaximus.jpg` | A crowded city square on a feast day: thousands of small figures, awnings, balconies full of people. |
| `armyStrength` | Strength of the standing army | `terracottaArmy.jpg` | An army drawn up in ranks on a plain at dawn: spears, shields and banners in long lines, a general on a low hill. |
| `cardYields` | Yields a turn from the empire's cards: its government, Doctrines and Orders | `weiyangPalace.jpg` | A royal court in a great open hall: a ruler on a raised seat, ministers reading decrees from scrolls, clerks writing at low desks, and carts of grain and chests of coin brought in through the doors. |
| `landHeld` | Hexes the empire's towns own | `greatWall.jpg` | Surveyors marking a border across wide green hills: a long line of boundary stones and small flags running to the horizon, a mapmaker with a measuring chain, a watchtower on a far ridge. |
| `wondersHeld` | Wonders standing in the empire's towns | `statueOfZeus.jpg` | Travellers on a hilltop looking out over a wide valley that holds several great monuments at once: a giant seated statue, a tall lighthouse, a stepped pyramid and a domed temple, each catching the sun. |
