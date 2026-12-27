# Splash art, second batch (2026-12-27)

The user, 2026-12-27: *"ok i've added the new splash art. please prepare the next round"*

The first batch is `docs/plans/splash-art-batch-1-2026-12-27.md`. All 45 of its paintings are in the game.

## Ground colours

- Blue with one object is for religion alone: beliefs and rites. This is the ruling of the user on 2026-12-27 (`docs/flags.md`).
- Saffron is for discoveries, gold dawn is for triumphs, and wine red is for the Great Work. Claude chose the last two.
- Wide scenes (wonders, governments, towns, the census) keep their blue sky.

## When the pictures arrive

- `scripts/splashArt.py` needs the kinds `triumphs` and `census` (16:9), and `rites` and `greatWork` (1:1).
- Triumphs: give each row its picture through `art` in `src/ui/triumphModal.ts`. The caller does not set it yet.
- Rites: `src/ui/riteEmblems.ts`. Great Work: `src/court/work.js`. Census: `src/ui/censusPaintings.ts`.

## Priority

| When | Group | Paintings | Why | Status |
|---|---|---|---|---|
| Now | Triumphs | 18 | Every game gives several. The space for the picture is hidden today, so each new one shows up at once. | Make these first |
| Now | Rites | 8 | A Devotion player sees them all game. | Second |
| Now | Great Work | 8 | Six boons and two stages. Only the end of a game shows them. | Third |
| Now | Census | 15 | The wonder paintings that stand in look fine, so these can wait. | Last |
| Later | Wagers | 13 | The window is about 56 by 68 pixels. Their old prompts use blue, so they need a new ground first. | Prompts need a change |
| Later | Empire buildings | 19 | The Cabinet shows a print or initials. | 17 prompts exist |
| Later | Leader abilities | 32 | The Cabinet shows initials. A leader’s portrait could cover both abilities. | No painting needed |
| Later | Title and world | 2 | The 3D opening has replaced both on most screens. | Prompts exist |
| Done | Great people, fifth age, The Nine Muses | 8 | All great people now have a portrait. | First batch |
| Done | Discoveries | 11 | On saffron. | First batch |
| Done | Independent towns | 26 | Every town has its own view. | First batch |

## Triumphs (18, 16:9)

The award window hides an empty space today. These have a gold dawn sky, so a triumph looks different from everything else.

#### The Third Hearth

You found your third city. Save as: `art-masters/triumphs/thirdHearth.png`.

```text
three thin columns of hearth smoke rising from three small new villages on a green plain, one near and two far, joined by a single pale road, a settler with a loaded ox in the foreground looking toward them, green and cream lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### First Light of the Æra

You are the first empire to enter a new era. Save as: `art-masters/triumphs/firstLight.png`.

```text
a single figure with a tall staff standing on a high bare ridge at the first moment of sunrise, the whole land below still in blue-violet shadow, one long bright beam of light reaching only that ridge, violet and gold lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### A Marvel Raised

You complete a wonder. Save as: `art-masters/triumphs/marvelRaised.png`.

```text
wooden scaffolding being pulled away from a colossal new white stone monument, a plain smooth tower with one gilded cap, tiny workers below throwing their caps in the air, cream and gold lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### Against the Odds

You win a battle against a stronger defender. Save as: `art-masters/triumphs/againstTheOdds.png`.

```text
one tired spearman with a dented round shield standing alone on a small rise, a wide field of dropped shields and broken spears in front of him, a much larger army walking away in the distance, bronze and vermilion lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Camp Burned

You clear a barbarian camp. Save as: `art-masters/triumphs/campBurned.png`.

```text
a ring of sharpened wooden stakes around burnt tents, thick dark smoke leaning in the wind, two soldiers walking away from it down an empty road, charcoal and orange lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### A Ruin Read

You claim a ruin or a village. Save as: `art-masters/triumphs/ruinRead.png`.

```text
a traveller holding a lamp up to a huge fallen stone face half covered in ivy, a broken arch behind, stone grey and leaf green lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Writ Extends

You adopt a government. Save as: `art-masters/triumphs/writExtends.png`.

```text
a ruler in a plain vermilion robe on wide palace steps holding up a large blank scroll with a hanging red wax seal, a crowd of small figures below looking up, vermilion and cream lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### A God Named

You consecrate a god into your pantheon. Save as: `art-masters/triumphs/godNamed.png`.

```text
a tall new statue of a calm unknown god with a plain face, being uncovered as a long white cloth falls away from it, a few people kneeling at its base with raised arms, cream and saffron lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Great City

One of your cities reaches ten citizens. Save as: `art-masters/triumphs/greatCity.png`.

```text
a great walled city that fills a whole hillside, hundreds of small stacked roofs, smoke from many chimneys, a stream of tiny carts and people at its open gate, terracotta and cream lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Far Shore

You found a city on another landmass. Save as: `art-masters/triumphs/farShore.png`.

```text
a beached ship on an empty white shore, settlers carrying bundles up the sand toward an unknown green forest and tall strange mountains, sea green and cream lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Taken

You take a city by force. Save as: `art-masters/triumphs/theTaken.png`.

```text
broken city gates standing open, a rider on a dark horse entering at the head of a line of soldiers with plain red banners, townspeople watching from a wall in silence, vermilion and dark brown lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Fallen Become Verse

You win a battle after losing a unit in it. Save as: `art-masters/triumphs/fallenBecomeVerse.png`.

```text
an old singer with a lyre seated beside a tall burial mound, one spear planted upright on top with a red cloth tied to it, a few soldiers standing with bowed heads, moss green and vermilion lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Long Road

You connect a city other than your capital. Save as: `art-masters/triumphs/longRoad.png`.

```text
a new pale paved road running straight over hill after hill from the foreground to a small distant town, a road mender resting on his shovel beside a plain milestone, one cart far ahead, cream and green lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Eight Luxuries

You hold eight different luxuries. Save as: `art-masters/triumphs/eightLuxuries.png`.

```text
a long low table outdoors piled with rolled silk, a bowl of pearls, blocks of incense, a wine jar, ivory white combs, a heap of saffron, a gold cup and a purple cloth, no people, saffron, purple and gold lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The Ten Hearths

You hold ten cities. Save as: `art-masters/triumphs/tenHearths.png`.

```text
a wide river valley seen from a high hill with many small walled towns spread across it to the horizon, each with one thin line of smoke, pale roads between them, a rider on the hill looking out, green, cream and terracotta lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The First Keel

You build your first naval unit. Save as: `art-masters/triumphs/firstKeel.png`.

```text
a small new wooden ship sliding down a log ramp into calm sea-green water, the first splash at its bow, shipbuilders with ropes leaning back, timber brown and sea green lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### The City of Marvels

One of your cities holds seven wonders. Save as: `art-masters/triumphs/cityOfMarvels.png`.

```text
one city skyline made of seven great monuments side by side, a stepped pyramid, a tall lighthouse, a domed temple, a colossal seated statue, a slender tower, a terraced garden and an obelisk, small houses at their feet, cream, gold and vermilion lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

#### First in the Census

You led the world on what the census measured. Save as: `art-masters/triumphs/censusLeader.png`.

```text
a clerk at a high desk in an open square closing a very large blank book, a long line of tiny people passing in front of him, a ruler under a red parasol receiving a green laurel, cream, green and vermilion lead, one clear subject in the middle of the picture, small simple figures, wide plain sky, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low sun just risen on the left, long blue-violet shadows, pale gold and rose dawn sky with no deep blue in it, soft salmon clouds near the horizon, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, dark blue sky
```

## Rites (8, 1:1)

A belief’s painting stands in for each of these. They keep the plain blue ground, because blue belongs to religion.

#### Rite of the Harvest

Hexes that give food give +1 more. Save as: `art-masters/rites/riteOfTheHarvest.png`.

```text
a sheaf of wheat tied with a red cord, standing on a plain stone step, gold and vermilion lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Omen Reading

+1 science for each building in this town. Save as: `art-masters/rites/omenReading.png`.

```text
a shallow bronze bowl with one pale feather laid across it, on a plain stone ledge, bronze and cream lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Blessing of Arms

+10 defence. Save as: `art-masters/rites/blessingOfArms.png`.

```text
a plain sword standing upright in a stone step with a white cloth over the hilt, cream and steel blue lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Rite of Plenty

This town gains +1 gold for each citizen. Save as: `art-masters/rites/riteOfPlenty.png`.

```text
a round loaf and a clay jug on a red cloth, on a plain stone table, terracotta and vermilion lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Vigil of Arms

Your units near this town gain +4 strength. Save as: `art-masters/rites/vigilOfArms.png`.

```text
a round shield and a spear laid across three plain stone steps, bronze and salmon-orange lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### The Night Watch

This city gains +1 science for each citizen. Save as: `art-masters/rites/nightWatch.png`.

```text
a small oil lamp with one flame on a tower parapet under one four-pointed star, dusk, orange and deep violet lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Rite of Fasting

This town does not grow, and gains +1 science and +1 culture for each citizen. Save as: `art-masters/rites/riteOfFasting.png`.

```text
an empty clay bowl on a bare wooden table, a folded plain cloth beside it, cream and pale blue lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Rite of the Sabbath

This town builds nothing, and gains its production as culture. Save as: `art-masters/rites/riteOfTheSabbath.png`.

```text
a cold forge of plain stone with the tongs hung on a peg and a closed wooden door, cream and blue-violet lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

## The Great Work (8, 1:1)

Beliefs stand in today. These have a dark wine red ground, so they do not look like beliefs.

#### Earth

One of the six boons. Save as: `art-masters/greatWork/earth.png`.

```text
a rough cube of dark rock split open to show bright golden crystals inside, umber and gold lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Water

One of the six boons. Save as: `art-masters/greatWork/water.png`.

```text
a round glass flask on a bronze stand filled with bright sea-green water, one large drop falling into it, sea green and bronze lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Air

One of the six boons. Save as: `art-masters/greatWork/air.png`.

```text
a tall clear glass bell jar with a small curl of pale cloud and one white feather floating inside, cream and pale rose lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Metal

One of the six boons. Save as: `art-masters/greatWork/metal.png`.

```text
a stone crucible tipped over a mould, a thick bright stream of molten metal pouring out, orange and steel grey lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Fire

One of the six boons. Save as: `art-masters/greatWork/fire.png`.

```text
a small round brick furnace with an arched mouth, one tall steady flame inside it, brick red and bright orange lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Wood

One of the six boons. Save as: `art-masters/greatWork/wood.png`.

```text
a cut tree stump with one straight young green shoot growing from its centre, leaf green and timber brown lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### The fifth age, still locked

Shown before anybody opens the Great Work. Save as: `art-masters/greatWork/locked.png`.

```text
a tall closed iron door in a plain stone arch, a round seal of red wax across the middle, a thin line of golden light under the door, iron black, vermilion and gold lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Defend the city

Shown while you hold the city at the end. Save as: `art-masters/greatWork/projection.png`.

```text
a small walled city on a hill with a brilliant red stone shining above its highest tower, rings of light spreading from the stone over the walls, vermilion, gold and cream lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, lit from the left by a warm furnace glow, blue-violet shadow, plain deep wine red and dark plum background, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

## The census (15, 16:9)

A wonder’s painting stands in for each kind. The game cuts a wide band from the middle, so the subject sits there.

#### Technologies learned

Census page and Ledger. Save as: `art-masters/census/technologies.png`.

```text
a great library hall open to the evening, tall shelves of scrolls, scholars at long tables, a large armillary sphere in the middle, timber brown and bronze lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Science

Census page and Ledger. Save as: `art-masters/census/science.png`.

```text
an observatory on a hill at dusk, astronomers beside a very large brass quadrant, the first few stars above them, bronze and violet lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Culture

Census page and Ledger. Save as: `art-masters/census/culture.png`.

```text
an open stone theatre cut into a hillside, full of people, masked players and a chorus on the stage, cream and vermilion lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Food

Census page and Ledger. Save as: `art-masters/census/food.png`.

```text
terraced fields and orchards at harvest beside a river, carts of grain, a round granary, people at work, wheat gold and green lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Production

Census page and Ledger. Save as: `art-masters/census/production.png`.

```text
a great building site, a half-raised stone monument in wooden scaffolds, cranes and ramps, teams hauling a block, cream and timber brown lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Gold

Census page and Ledger. Save as: `art-masters/census/gold.png`.

```text
a rich harbour market, ships unloading, stalls of coloured cloth and spice, a money changer at a table with scales and coins, saffron and vermilion lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Faith

Census page and Ledger. Save as: `art-masters/census/faith.png`.

```text
a procession with plain banners and lamps climbing wide steps to a domed temple at sunset, white and orange lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Card drafts taken

Census page and Ledger. Save as: `art-masters/census/drafts.png`.

```text
a council in an open colonnade, ministers round a long table with blank sealed documents, an empty high chair at the head, cream and crimson lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Followers of your religion

Census page and Ledger. Save as: `art-masters/census/followers.png`.

```text
a great crowd of pilgrims with staffs on a road toward a distant shrine on a hill, seen from behind, cream and brown lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Towns held

Census page and Ledger. Save as: `art-masters/census/cities.png`.

```text
a wide land seen from a height with several walled towns joined by pale roads, smoke rising from each, green and terracotta lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Citizens

Census page and Ledger. Save as: `art-masters/census/citizens.png`.

```text
a crowded city square on a feast day, hundreds of small figures, striped awnings, balconies full of people, vermilion and cream lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Strength of the army

Census page and Ledger. Save as: `art-masters/census/armyStrength.png`.

```text
an army drawn up in ranks on a plain, long lines of round shields, spears and plain red banners, a general on a low hill, bronze and vermilion lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Yields from cards

Census page and Ledger. Save as: `art-masters/census/cardYields.png`.

```text
a royal court in a great open hall, a ruler on a raised seat, ministers reading from blank scrolls, chests of coin and sacks of grain carried in between the pillars, crimson and gold lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Land held

Census page and Ledger. Save as: `art-masters/census/landHeld.png`.

```text
surveyors marking a border across wide green hills, a long line of small boundary stones and red flags running to the horizon, a watchtower on a far ridge, green and vermilion lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Wonders held

Census page and Ledger. Save as: `art-masters/census/wondersHeld.png`.

```text
travellers on a hilltop looking out over a wide valley with a giant seated statue, a tall lighthouse, a stepped pyramid and a domed temple, each catching the sun, cream and gold lead, a wide scene seen from a little above, small simple figures, the subject in the middle band of the picture, the top third calm sky and the bottom fifth plain ground, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, apricot-lit cumulus clouds, matte, very little fine detail --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```
