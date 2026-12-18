# Reference prompts for 3D environments (2026-12-18)

The user, 2026-12-17: *"i'd like to make reference photos for astra to create 3d environments for the game in a similar style as our splash art, could you create some reference prompts that cover things like ornate cabinets, the magisters desk, an arcane landscape with the ocean in view, a hall of flag standards, and some general splash of 3d items, a holy reliquary"*.

- This page has Midjourney prompts for reference pictures. Astra models the 3D environments from the pictures.
- It changes no game data and no code.
- The style is the splash art's, as in the age paintings (`docs/splash-art-brief-2026-11-19.md`, section 5): flat gouache, hard-edged planes, grained paper, a low warm sun from the left, blue-violet shadows, a deep ultramarine sky.
- The user, 2026-12-18: *"can you redo the prompts, use the style keywords: gouache painting, illustrated tarot instead of the 3d style keywords. Lets just make them in the style of our splash art (like for the age splashes) and see what astra is able to do with the reference"*. So the tails say "gouache painting, illustrated tarot", and nothing in them asks for a 3D look.
- Add the same `--sref` and other values that made the splash art.

## The two tails

Each prompt is a subject part, then one of these tails, word for word.

**Object tail (one thing, 1:1)**

```text
gouache painting, illustrated tarot, the subject in the centre with wide plain space around it, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm sun from the left, blue-violet shadow, plain deep ultramarine sky, lapis blue, cream, vermilion and gold, matte, very little fine detail --ar 1:1 --no text, lettering, writing, people, border, frame, black bars, letterbox, signature, watermark, numerals, glyphs, symbols, runes
```

**Room tail (a place, 16:9)**

```text
gouache painting, illustrated tarot, flat gouache on grained paper, simplified hard-edged planes of colour, no outlines, low warm late-afternoon sun from the left, cream and salmon-orange stone, blue-violet shadows, deep ultramarine sky, towering apricot-lit cumulus clouds, lapis blue, vermilion and gold accents, matte, very little fine detail --ar 16:9 --no text, lettering, writing, people, border, frame, black bars, letterbox, signature, watermark, numerals, glyphs, symbols, runes
```

## Rules for the subject part

- Name the materials and the two or three colours that lead.
- A thing that could carry writing is "blank", "plain" or "smooth" (a page, a banner, a scroll, a plaque).
- No symbol of a living religion. A reliquary is a shape of gold, glass and enamel with nothing drawn on it.
- Keep these words out: poster, print, cover, cinematic, detailed, intricate, realistic, photo, map, chart, diagram, symbol, inscription.
- For a second view of the same thing, add "seen from the front" or "seen from the side" to the subject.

## 1. Ornate cabinets

**1a. The cabinet of curiosities** (object tail)

```text
A tall Renaissance cabinet of curiosities in dark walnut with gilded edges, two doors standing open, rows of small square drawers with round gold knobs, open shelves holding a brass armillary sphere, a white shell, a red coral branch, three glass vials and a small bronze figure, turned ball feet, a carved arch on top,
```

**1b. The map chest** (object tail)

```text
A wide low cabinet of pale oak with many shallow flat drawers and brass ring pulls, one drawer pulled open with blank rolled parchments inside, a lapis blue cloth runner on top, a brass globe on a stand and a stack of three plain leather books on the runner, short square legs,
```

**1c. The apothecary wall** (room tail)

```text
The end wall of a magister's study filled from floor to ceiling with one great carved cabinet, a grid of small drawers below and arched glass-fronted shelves above, the shelves holding coloured glass flasks, brass instruments and blank scrolls, a rolling ladder leaning on it, a tall arched window on the left wall, a red and cream tiled floor,
```

## 2. The magister's desk

**2a. The desk alone** (object tail)

```text
A heavy Renaissance writing desk of dark walnut with gold inlay lines and carved lion feet, a sloped writing surface with a blank open book on it, a brass oil lamp, a quill in a red glass inkwell, a small set of brass scales, a round game board with coloured glass beads, a high-backed chair with a vermilion cushion drawn up to it,
```

**2b. The desk in its room** (room tail)

```text
A magister's study with a great walnut desk in the middle on a lapis blue rug, a blank open book and a round game board of glass beads on the desk, a tall arched window on the left with the sea far below, bookshelves on the far wall, a brass orrery on a stand in one corner, a hanging brass lamp, a red and cream tiled floor,
```

**2c. The desk from above** (object tail)

```text
The top of a magister's walnut desk seen from directly above, laid out with care, a blank open book in the middle, a round game board with coloured glass beads on the right, a brass compass and dividers, a red wax seal and a candle on the left, a quill, a small hourglass, three gold coins,
```

## 3. An arcane landscape with the ocean in view

**3a. The observatory headland** (room tail)

```text
A high stone terrace on a headland above a calm ocean, a ring of tall pale standing stones on the terrace with a great brass armillary sphere in the middle, a round domed observatory tower at the back, stone steps going down the cliff, dark cypress trees at the lower left, small rocky islands in the sea, towering apricot-lit cumulus clouds on the horizon,
```

**3b. The floating stones** (room tail)

```text
A green coastal plateau with a winding white path leading to a tall narrow stone gate, six great faceted stones hanging in the air above the gate in a slow spiral, a thin beam of pale gold light rising from the gate, the open ocean beyond and below, cliffs falling to a salmon-coloured beach, dark pines at the lower right, tall apricot-lit clouds,
```

**3c. The tidal sanctum** (room tail)

```text
A small round temple of cream stone with a lapis blue dome on a rock in a shallow bay, a causeway of stepping stones leading to it across still water, brass spheres on tall poles along the causeway, the open ocean behind with one distant white sail, terraced cliffs with cypress on the left, tall apricot-lit clouds,
```

## 4. A hall of flag standards

**4a. The long hall** (room tail)

```text
A long vaulted hall of cream stone with a row of tall standards down each side, each standard a gilded pole with a plain coloured banner hanging from a crossbar, the banners in lapis blue, vermilion, saffron, emerald, white and deep violet with no device on them, tall arched windows on the left throwing bars of warm light across a red and cream tiled floor, a raised dais with an empty carved chair at the far end,
```

**4b. One standard** (object tail)

```text
A single tall flag standard on a round stone base, a gilded pole topped with a gold finial in the shape of a sphere in a ring, a plain vermilion swallow-tailed banner hanging from a crossbar with gold tassels at its corners, a lapis blue cord wound round the pole,
```

**4c. The rack of standards** (object tail)

```text
Six flag standards standing in a carved walnut rack, gilded poles with different gold finials, a sphere, a spearhead, a crescent of horn, a flame, a bird and a hand, each with a plain banner in a different colour, lapis blue, vermilion, saffron, emerald, white and violet, the banners hanging still,
```

## 5. A general spread of 3D items

**5a. The magister's instruments** (object tail)

```text
Twelve small objects set out in three neat rows on a plain cream surface, each apart from the others, a brass astrolabe, an hourglass, a closed leather book with gold corners, a blank rolled scroll with a red ribbon, a glass flask of blue liquid, a brass key, a candle in a holder, a pair of dividers, a small chest with a domed lid, a red wax seal stamp, a lapis blue glass bead on a cord, a gold coin,
```

**5b. The treasures** (object tail)

```text
Nine objects set out in three neat rows on a plain cream surface, each apart from the others, a gold crown with red stones, a sceptre, an orb, a jewelled goblet, a small ivory casket, a bronze oil lamp, a string of pearls on a blue cushion, a silver hand mirror, a stack of gold coins,
```

**5c. The trade goods** (object tail)

```text
Nine objects set out in three neat rows on a plain cream surface, each apart from the others, a bolt of red silk, a sack of grain, a clay amphora, a small wooden crate of oranges, a coil of rope, an ingot of iron, a basket of blue dye cakes, a barrel, a bundle of furs,
```

## 6. A holy reliquary

**6a. The reliquary casket** (object tail)

```text
A holy reliquary in the form of a small gold house with a steep roof, the walls set with panels of lapis blue and vermilion enamel and rows of round clear crystals, a rock crystal window in the front with a soft glow inside, a gold knob at each end of the roof ridge, standing on four small lion feet on a plain cream stone plinth,
```

**6b. The reliquary on its altar** (room tail)

```text
A small domed chapel of cream stone with a gold reliquary casket on a plain stone altar in the middle, a round opening in the dome sending one shaft of warm light onto the casket, two tall brass candle stands beside the altar, a lapis blue cloth over the altar front, niches in the curved wall holding smaller gold vessels, a red and cream tiled floor,
```

**6c. The reliquary tower** (object tail)

```text
A tall holy reliquary in the form of a slender gold tower on a round foot, a clear rock crystal cylinder in the middle held by four thin gold columns, a small pointed roof of lapis blue enamel with a gold ball on top, bands of red stones round the foot and under the roof, a soft glow inside the crystal,
```
