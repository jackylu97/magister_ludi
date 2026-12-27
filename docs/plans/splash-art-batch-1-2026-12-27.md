# Splash art, first batch (2026-12-27)

The user, 2026-12-27: *"i want to start filling in all the splash art that needs to be made. Assess the priority of each bucket of splash arts, and make me some prompts for the highest priority of these, in the same style that we had previously (gauche painting, illustrated tarot, plus your base style prompt)"*

- The list of gaps comes from `docs/plans/ux-art-inventory.md`.
- The style tails are those of `docs/plans/splash-art-prompts-2026-11-21.md`, with the user's words "gouache painting, illustrated tarot" added.
- Use the same `--sref` and style values as for the earlier paintings. No file records them.
- `scripts/splashArt.py` does not know the kinds `discoveries` and `towns` yet, and the game does not look for them. Add both when the first pictures arrive.
- Older prompts for the later groups: `docs/plans/splash-art-prompts-2026-11-21.md`, `docs/plans/census-art.md`, `docs/plans/wager-art.md`.

## Priority

| When | Group | Paintings | Why | Prompts |
|---|---|---|---|---|
| Now | Missing pictures | 8 | Four great people, three paintings for the fifth age, and The Nine Muses. | On this page |
| Now | Discoveries | 11 | Seen in the first turns of every game. All are borrowed from beliefs. | On this page |
| Now | Independent towns | 26 | Seen each time you open the independent towns. The view can be a different city in each game. | On this page |
| Next | Triumphs | 18 | The award window has a space for a picture, and it is hidden. Nothing looks broken. This is the best next batch. | No prompts yet |
| Next | Rites | 8 | A belief’s painting stands in. A Devotion player sees them all game. | Prompts exist |
| Next | Census | 15 | Wonder paintings stand in, and they fit well. | Prompts exist |
| Next | Great Work | 8 | Six elements and two stages. Only a late game shows them. | Six prompts exist |
| Later | Wagers | 13 | The window is about 56 by 68 pixels, so a borrowed picture does little harm. | Prompts exist |
| Later | Empire buildings | 19 | The Cabinet shows a print or initials. | 17 prompts exist |
| Later | Leader abilities | 32 | The Cabinet shows initials. One portrait for each leader could cover both abilities. | No painting needed |
| Later | Title and world | 2 | The 3D opening has replaced both on most screens. | Prompts exist |

## Great people (4, 5:6)

These four have no portrait. The draft shows an emblem in its place.

#### Bashō

Artist, age V. Japanese poet and traveller. Save as: `art-masters/people/basho.png`.

```text
Basho, a wandering Japanese poet of the seventeenth century, a thin man of about fifty with a shaved head, a plain dark robe like a monk's, a wide woven hat hung on his back, a walking staff held low in one hand, low behind him a narrow road through pines and a broad-leafed banana plant, ink grey and leaf green lead, half-length portrait, three-quarter view, seen from slightly below, calm and dignified, head in the middle of the frame with open plain sky above it and in the upper corners, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, face built from a few clear planes of light and shadow, low warm late-afternoon sun from the left, blue-violet shadows, plain deep ultramarine sky behind the head, apricot-lit cumulus clouds low in the frame, matte, very little fine detail --ar 5:6 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Sor Juana

Artist, age V. Poet and scholar of Mexico City. Save as: `art-masters/people/sor_juana.png`.

```text
Sor Juana, a nun and scholar of seventeenth-century Mexico City, a woman of about forty in a white habit with a black veil and a large plain round medallion on her chest, a quill in her hand over a blank page, low behind her tall shelves of plain books, white and black lead with one vermilion book, half-length portrait, three-quarter view, seen from slightly below, calm and dignified, head in the middle of the frame with open plain sky above it and in the upper corners, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, face built from a few clear planes of light and shadow, low warm late-afternoon sun from the left, blue-violet shadows, plain deep ultramarine sky behind the head, apricot-lit cumulus clouds low in the frame, matte, very little fine detail --ar 5:6 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Vaucanson

Engineer, age V. French maker of automata. Save as: `art-masters/people/vaucanson.png`.

```text
Jacques de Vaucanson, a French inventor of the eighteenth century, a man of about forty in a powdered wig and a plain blue coat, one hand resting on a life-size mechanical duck of gilded copper, low behind him a workbench with a few large gears, blue and gilded copper lead, half-length portrait, three-quarter view, seen from slightly below, calm and dignified, head in the middle of the frame with open plain sky above it and in the upper corners, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, face built from a few clear planes of light and shadow, low warm late-afternoon sun from the left, blue-violet shadows, plain deep ultramarine sky behind the head, apricot-lit cumulus clouds low in the frame, matte, very little fine detail --ar 5:6 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Gustavus Adolphus

General, age V. King of Sweden. Save as: `art-masters/people/gustavus_adolphus.png`.

```text
Gustavus Adolphus, a warrior king of Sweden in the seventeenth century, a large fair man of about thirty-five with a pointed blond beard, a pale leather coat with a wide lace collar and a blue sash, one hand on the barrel of a light bronze cannon, low behind him a northern plain with tiny ranks of soldiers, pale leather and blue lead, half-length portrait, three-quarter view, seen from slightly below, calm and dignified, head in the middle of the frame with open plain sky above it and in the upper corners, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, face built from a few clear planes of light and shadow, low warm late-afternoon sun from the left, blue-violet shadows, plain deep ultramarine sky behind the head, apricot-lit cumulus clouds low in the frame, matte, very little fine detail --ar 5:6 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

## The fifth age (3, 16:9)

The age change shows a plain blue page. A game uses one of the three sets, so all three are needed.

#### Age V, the form set

Follows the standing stone, the gate, the tower and the great sphere. The sphere opens and shows the stone. Save as: `art-masters/ages/age5form.png`.

```text
a colossal golden sphere split open into two halves on top of a dark stepped stone tower, a small brilliant red stone floating in the gap between the halves and lighting them from inside, the tower on a low hill above a calm sea, dark round bushes at the lower right, tall cumulus clouds lit red-gold on the side that faces the stone, gold and vermilion lead, the lower third of the picture dark and simple, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, matte, very little fine detail, deep ultramarine and violet sky with a band of orange at the horizon --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Age V, the still set

Follows the jar and wheat, the helmet and scales, the gears, and the furnace and flask. Save as: `art-masters/ages/age5still.png`.

```text
a still life on a great block of dark blue stone, a round glass vessel in the centre holding one glowing red stone, seven small metal beads in a row before it, a gold crown lying on its side, a cold brass furnace with its door open and a closed plain book behind, everything lit from the red stone, tall violet clouds behind, gold, vermilion and glass blue lead, the lower third of the picture dark and simple, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, matte, very little fine detail, deep ultramarine and violet sky with a band of orange at the horizon --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Age V, the abstract set

Follows the pillar, the cubes, the stepped city and the ringed planet. Black, white, yellow and red are the four colours of the Great Work. Save as: `art-masters/ages/age5abstract.png`.

```text
an abstract composition of large plain solids, a black cube, a white pyramid and a yellow cylinder in rising steps, a great red sphere above them all with a thin gold ring around it, a wide pale beam of light that rises from the steps to the sphere, two four-pointed cream stars, soft grainy shading on each solid, black, cream, gold and vermilion lead, the lower third of the picture dark and simple, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, matte, very little fine detail, deep ultramarine and violet sky with a band of orange at the horizon --ar 16:9 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

## The Nine Muses (1, 1:1)

“Your capital gains +2 faith and +2 culture for each wonder and great-person work you hold.” It is the only belief with no painting that fits.

#### The Nine Muses

One lyre for the arts and nine columns for the nine Muses. Save as: `art-masters/beliefs/the_nine_muses.png`.

```text
a golden lyre standing on a round stone step, a half circle of nine slim cream columns low behind it, a vermilion cloth hung over one arm of the lyre, gold, cream and vermilion lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

## Discoveries (11, 1:1)

Every game opens with these choices. All eleven borrow a belief’s painting, so a grain cache and a belief look the same. These have a warm saffron ground, because blue belongs to religion.

#### Grain cache

Food. “Jars sunk in cool earth, sealed against a winter nobody survived.” Save as: `art-masters/discoveries/grainCache.png`.

```text
three large sealed clay jars half buried in dark earth at the bottom of a shallow square pit, one jar broken open with golden grain spilling out, terracotta, dark umber and wheat gold lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Masons’ hoard

Production. “Dressed stone, stacked and numbered, for a wall never raised.” Save as: `art-masters/discoveries/masonsHoard.png`.

```text
a neat stepped stack of squared cream stone blocks standing alone in dry grass, a bronze mallet and a wooden set square left on the top block, cream and salmon-orange lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Star tablets

Science. “Clay ruled into a sky, and the sky has not moved since.” Save as: `art-masters/discoveries/starTablets.png`.

```text
a thick upright clay tablet covered only with small round pits like stars, leaning against a dark rock, two broken tablets at its foot, dark violet clay and cream lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Forgotten hymns

Culture. “The words are gone; the shape of the singing is not.” Save as: `art-masters/discoveries/forgottenHymns.png`.

```text
a broken stone harp frame with three gold strings left, standing in an empty curved stone niche, one string catching the sun, cream and gold lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Relics of the old faith

Faith. “Somebody knelt here for a long time, and wore the stone.” Save as: `art-masters/discoveries/relicsOfTheOldFaith.png`.

```text
a worn stone step with two smooth hollows made by knees before a small empty shrine arch, a cracked bronze bowl on the sill, cream and bronze lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### A guide offers service

A free scout. “She knows the passes, and asks only to be going somewhere.” Save as: `art-masters/discoveries/aGuideOffersService.png`.

```text
a woman guide in a striped wool cloak seen from behind on a rock ledge, a walking staff in one hand, she points toward a narrow mountain pass, vermilion and cream cloak against dusty violet mountains, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Laborers join you

A free worker. “A dozen hands, and the tools they were holding when they came.” Save as: `art-masters/discoveries/laborersJoinYou.png`.

```text
four broad labourers seen from below walking shoulder to shoulder over a hill, plain tunics, a mattock, a shovel and a coil of rope on their shoulders, terracotta and cream lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### Traders’ hoard

Gold. “A caravan’s whole season, buried the night before it was needed.” Save as: `art-masters/discoveries/tradersHoard.png`.

```text
an open wooden chest half buried in a sand dune, plain gold coins and a roll of vermilion cloth spilling over its edge, one brass lamp beside it, gold, vermilion and dark brown lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### A derelict hull

Gold, found at sea. “Sails long gone, the hold still dry.” Save as: `art-masters/discoveries/derelictHull.png`.

```text
the wooden hull of an old trading ship aground on a sandbar, tilted to one side, bare broken mast, a hole in its side showing clay jars in the hold, still sea-green water around it, warm brown and sea green lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### A drowned temple

Faith, found at sea. “Columns standing in green light.” Save as: `art-masters/discoveries/drownedTemple.png`.

```text
a small temple half sunk in a still sea-green lagoon, four standing columns and a broken pediment above the water, their pale shapes visible below the surface, sea green and cream lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

#### A dead pilot’s charts

Science, found at sea. “A hand that knew the currents better than it knew the coast.” Save as: `art-masters/discoveries/pilotsCharts.png`.

```text
a bundle of blank rolled parchments tied with a red cord and a brass compass, washed up in an open leather case on wet sand, one parchment unrolled with only a few curved green lines on it, cream, brass and vermilion lead, one simple subject in the centre and lower two thirds with wide plain space around it, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain warm saffron and ochre evening sky with no blue in it, matte, very little detail --ar 1:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark, blue sky, blue background
```

## Independent towns in the game now (6, 3:1)

A town borrows a government’s painting, and the choice depends on its seat. So Malacca can look different in each game, and two towns can share one view.

#### Malacca

Gold. Harbours give gold and food. Save as: `art-masters/towns/malacca.png`.

```text
the port of Malacca on a tropical strait, wooden houses on stilts with steep curved palm-thatch roofs, a wide river mouth full of ships with ribbed sails, a low green hill behind with a timber palace, warm brown, palm green and vermilion sails, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Kilwa

Gold. Coral-stone city of the Swahili coast. Save as: `art-masters/towns/kilwa.png`.

```text
the island city of Kilwa on the East African coast, a white coral-stone palace with many small domes and arcades above a turquoise lagoon, sailing boats with one slanted sail, tall palms, white, turquoise and palm green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Khiva

Science. Oasis city on the caravan road. Save as: `art-masters/towns/khiva.png`.

```text
the oasis city of Khiva behind swelling mud-brick walls with round buttresses, one very wide short tower banded in turquoise tile, slender tapering towers and a turquoise dome behind, flat desert in front, sand and turquoise, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Siena

Culture. Hill city of brick. Save as: `art-masters/towns/siena.png`.

```text
the hill city of Siena, warm red-brown brick houses climbing three ridges, one very tall slim brick tower with a pale stone crown, dark cypress and vineyards on the slope below, burnt sienna and cream, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Kyoto

Culture. Wonders are built faster. Save as: `art-masters/towns/kyoto.png`.

```text
the old city of Kyoto below wooded hills, low grey tiled roofs in long rows, a five-storey wooden pagoda above them, a red wooden bridge over a shallow river, one cherry tree in flower, charcoal grey, vermilion and pale pink, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Toledo

Production. City of sword-makers. Save as: `art-masters/towns/toledo.png`.

```text
the city of Toledo on a steep granite hill inside a deep bend of a river, a square fortress with four corner towers on top, a high stone bridge with a gate tower, orange smoke from the forges below the walls, granite grey, ochre and forge orange, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

## The twenty new independent towns (20, 3:1)

These towns are new. They have no painting of their own.

#### Mohenjo-Daro

Production. All your towns count as having fresh water. Save as: `art-masters/towns/mohenjoDaro.png`.

```text
the ancient brick city of Mohenjo-Daro on the Indus plain, straight streets of flat-roofed red-brick houses, a large square brick pool with steps on a raised platform in the centre, brick channels of bright water, brick red and water blue, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Jingdezhen

Science. Porcelain. Save as: `art-masters/towns/jingdezhen.png`.

```text
the porcelain town of Jingdezhen in misty green hills, long brick kilns that climb the slope like sleeping dragons, white smoke from their chimneys, stacks of blue and white jars on a river quay, porcelain white, cobalt and jade green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Zürich

Production. Your units gain twice as much experience. Save as: `art-masters/towns/zurich.png`.

```text
the old town of Zurich where a green river leaves a long lake, tall guild houses with steep roofs on both banks, plain blue and white banners, a round tower in the water, snow mountains far behind, slate blue, white and green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Bruges

Gold. Interest on your treasury. Save as: `art-masters/towns/bruges.png`.

```text
the canal city of Bruges, brick houses with stepped gables along a still canal, one immense brick belfry with an eight-sided top, low stone bridges, flat cargo boats, brick red and canal green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Palmyra

Faith. Happiness from trade routes. Save as: `art-masters/towns/palmyra.png`.

```text
the desert city of Palmyra, a very long avenue of tall golden columns that leads to a triple arch, a walled temple court behind, a green line of date palms, a small caravan of camels far off, honey gold and palm green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Lalibela

Faith. Apostles gain one more charge. Save as: `art-masters/towns/lalibela.png`.

```text
the mountain town of Lalibela in Ethiopia, a great plain temple carved down into red rock so that its flat roof is level with the ground, a deep square trench around it, round thatched stone houses on green terraces above, deep red and highland green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Nalanda

Science. Completing a technology gives a free reroll. Save as: `art-masters/towns/nalanda.png`.

```text
the university of Nalanda in India, rows of high red-brick halls around open courts, a great stepped brick tower with corner turrets, ponds with pink lotus between them, mango trees, brick red, lotus pink and leaf green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Ife

Culture. Unique improvements and great-person works give culture. Save as: `art-masters/towns/ife.png`.

```text
the royal city of Ife in the West African forest, a wide palace of polished red earth with steep thatched roofs around open courts, carved wooden posts, a tall plain granite pillar before the gate, dense dark forest behind, red earth, bronze and forest green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Tlaxcala

Culture. Units move further in war. Save as: `art-masters/towns/tlaxcala.png`.

```text
the mountain republic of Tlaxcala in Mexico, white terraced houses and a broad stepped platform on four steep hills, a long stone wall across the valley, red and white feather banners with no markings, a snow-topped volcano behind, white, vermilion and volcanic blue, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Valletta

Production. Towns heal faster and build defences faster. Save as: `art-masters/towns/valletta.png`.

```text
the fortress city of Valletta on a narrow point between two harbours, giant sloping honey-coloured bastions with sharp corners rising from the sea, a small round watch turret on the nearest corner, galleys below, honey stone and deep sea blue, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Antwerp

Gold. Gold buildings give more. Save as: `art-masters/towns/antwerp.png`.

```text
the river port of Antwerp, a row of tall narrow guild houses with gilded gables on a wide quay, one lace-like stone tower far above them, a treadwheel crane, broad ships with cream sails, gold, cream and river grey, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Bologna

Science. Science buildings give more. Save as: `art-masters/towns/bologna.png`.

```text
the brick city of Bologna, a dozen plain slender brick towers of different heights, two of them close together and leaning, long orange arcades at street level, green hills behind, burnt orange and terracotta, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Ferrara

Culture. Culture buildings give more. Save as: `art-masters/towns/ferrara.png`.

```text
the court city of Ferrara, a square red-brick castle with four heavy corner towers and white balconies standing in a wide moat, a drawbridge, a flat palace with a pale stone front of pointed blocks nearby, brick red, white and still blue water, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Armagh

Faith. Faith buildings give more. Save as: `art-masters/towns/armagh.png`.

```text
the hill town of Armagh in Ireland, low stone houses and round enclosing walls on a green hill, one very tall slender round tower with a cone roof, an old apple orchard on the slope, soft low clouds, wet green, grey stone and apple red, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Novgorod

Production. Production buildings give more. Save as: `art-masters/towns/novgorod.png`.

```text
the timber city of Novgorod on a wide northern river, long red-brick fortress walls with pointed wooden tower roofs, carved log houses, streets of split logs, a wooden bridge, birch trees, patches of snow, brick red, birch white and timber brown, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Visby

Production. Coast tiles give production. Save as: `art-masters/towns/visby.png`.

```text
the island port of Visby on the Baltic, a long grey limestone wall with many square towers that runs down to the sea, stepped merchant houses with orange roofs, wide round-bellied trading ships, drying nets, grey stone, orange and cold blue, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Kumasi

Gold. Routes to independent towns pay more. Save as: `art-masters/towns/kumasi.png`.

```text
the forest capital of Kumasi, broad courtyards with very steep thatched roofs and white walls on polished red clay bases, large silk umbrellas in gold and vermilion above a market square, tall forest trees, gold, vermilion and forest green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Hattusa

Science. A copy of each strategic resource you lack. Save as: `art-masters/towns/hattusa.png`.

```text
the mountain city of Hattusa in Anatolia, huge walls of rough stone and pale mud brick over bare rocky ridges, a massive gate with two carved stone lions, square towers with stepped tops, grey rock, pale clay and dry gold grass, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Akkad

Production. Melee units are stronger against towns. Save as: `art-masters/towns/akkad.png`.

```text
the river city of Akkad in Mesopotamia, high pale mud-brick walls with rows of buttresses, a stepped tower temple above them, a gate of blue glazed brick, date palms and a canal in front, reed boats, clay cream, lapis and palm green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```

#### Antananarivo

Culture. Culture for each great person you have gained. Save as: `art-masters/towns/antananarivo.png`.

```text
the hilltop city of Antananarivo in Madagascar, tall narrow wooden houses with very steep roofs on a long ridge, a great timber palace with a high pointed roof at the top, bright green rice terraces and a mirror-like lake below, red earth, timber brown and rice green, a wide view of the whole town from outside, the town in the centre and right of the frame, the lower left corner plain and quiet, no people, gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, matte, very little fine detail --ar 3:1 --no text, lettering, writing, numerals, symbols, border, frame, black bars, letterbox, signature, watermark
```
