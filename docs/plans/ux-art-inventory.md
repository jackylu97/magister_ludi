# Interface art inventory

**v302 review snapshot** based on `4b0c643a`, including the new Tier III cards and the payout rendering fix in the tutorial worktree. This is a review of what players see, including the small decks, standard decks and the separate Compendium page. The [3D model inventory](model-inventory.md) covers the pieces on the board.

**Start with the small decks.** The game has paintings for 46 beliefs, but 14 replacement IDs miss the picture lookup. Thirteen can use an existing image of the same subject. The Nine Muses needs a new image. Next, commission the four missing Great People and the three fifth-age paintings. Those omissions show up at moments when players expect a reveal.

## Finding an item

| Inventory | What to look for |
| --- | --- |
| [Art needs](ux-art-inventory/art-needs.csv) | Each missing image, borrowed illustration, temporary mark and optional replacement by screen and ID. The same rite can have different art in Faith and the Cabinet. |
| [Paintings](ux-art-inventory/paintings.csv) | All 278 JPEGs under `public/art/splash/`, dimensions, file hashes and other subjects using each one. Filter by secondary uses to find the most repeated art. |
| [Card illustrations](ux-art-inventory/cards.csv) | All 1,102 Orders and Doctrines, including withdrawn entries. Filter `Pool` to `eligible` and group by `Draft SVG hash` to see identical illustrations across different cards. |
| [Payouts](ux-art-inventory/payouts.csv) | Every direct yield grant on a `windfallRider` effect, with the occasion and image path used when the payout appears as a card. |
| [Unit portraits](ux-art-inventory/units.csv) | All 64 units, their badges, drawing hashes and any old sprite files. |
| [Compendium](ux-art-inventory/compendium.csv) | All 1,455 entries. Compare the in-game picture or stamp with the mark used on `compendium.html`. |

A row in these lists is a place to review. Several places can share a single fix. A full-size portrait, its face crop and its cutout are one illustration of the same person. The paintings list counts secondary uses when **another subject** borrows that illustration.

## Missing art and lookup fixes

| Where | What happens | Suggested action |
| --- | --- | --- |
| Small-deck belief drafts, Faith bonuses and In Play | 14 of 45 small-deck beliefs miss `beliefPictureUrl`. Drafts use title matching or a sun. Ancestor Worship gets a beacon because “worship” ends in “ship”. Faith uses a belief mark. The Cabinet shows initials. | Resolve the 13 unchanged subjects via `replaces` in [smallSetBeliefs.json](../../data/smallSetBeliefs.json). Give `smallSpiritsOfTheWood`, now **The Nine Muses**, its own square painting. Keep Spirits of the Wood for the standard game. |
| Great People | Four of 157 people lack portraits. The draft and Cabinet use emblems. The 3D Reliquary shows initials, the flat card uses the family emblem, and the Compendium shows the Great Person badge. | Add 5:6 portraits for **Bashō** (`basho`), **Sor Juana** (`sorJuana`), **Vaucanson** (`vaucanson`) and **Gustavus Adolphus** (`gustavusAdolphus`). [Portrait briefs](splash-art-prompts-2026-11-21.md#bashō) already exist. |
| Age V opening | The three series end at IV. Opening the Great Work can announce V, so every series falls back to the lapis page at that point. | Add `ages/form5.jpg`, `ages/still5.jpg` and `ages/abstract5.jpg` in 16:9 and register them in [agePaintings.ts](../../src/ui/agePaintings.ts). |
| Triumphs | All 18 records omit `art`. The modal hides the reserved figure. First in the Census may also appear as text on the Census scroll. | Choose whether each award needs a full illustration or whether a few scenes can serve related awards. The [modal](../../src/ui/triumphModal.ts) already accepts URLs. |
| Research and Compendium | All 22 charter technologies share Wayfinding's stamp. All 56 regular technologies have dedicated drawings. The book also gives Wayfinding to the independent towns shelf and all 10 town entries because `stamps.town` is absent. | Add 22 stamp paths in [engravings.js](../../mockups/court-rooms/engravings.js) and a deliberate town mark in [library.js](../../mockups/court-rooms/library.js). |
| Map city banners | [cityMarks.ts](../../src/art/cityMarks.ts) explicitly calls the trading post's market stall a placeholder. | Replace the `post` path. The progress ring and existing badge placement can stay. |

The Great Person spend ceremony always uses a family emblem in [greatPersonCeremony.ts](../../src/ui/greatPersonCeremony.ts), including for people with portraits. The four missing portraits affect [recruitment](../../src/ui/draftFaces.ts), [the Reliquary](../../mockups/court-rooms/tarot.js), [legacy cards](../../mockups/court-rooms/synergy.js) and the book. For the age change, follow `beadAgeOpened = 5` in [commands.ts](../../src/sim/commands.ts) through `reportAgeOpened` and [agePlateReading](../../src/ui/agePlate.ts).

## Borrowed paintings

**Star Readers** is the clearest example. Besides the belief itself it illustrates a science and culture wager, Night Watch, Star Tablets, the locked Great Work and the Compendium's turn overview. **Harvest Blessing** also represents improved land, a grain cache, Earth and the yields overview. Replacing the source image changes every one of those uses.

| Screen | Current artwork and scope |
| --- | --- |
| Census and Ledger | All 15 [Census paintings](../../src/ui/censusPaintings.ts) explicitly borrow wonders. The [Ledger's window](../../mockups/court-rooms/countingRoom.js) uses the same lookup for food, production, gold, science, culture and faith. One set of replacements covers both. See the [Census briefs](census-art.md). |
| Wager and offer | All 13 [metrics](../../src/ui/wagerPaintings.ts) borrow belief art. [The 3D panels](../../src/court/milestones.js) use the same pictures. Hermes has a separate 2:1 file. The [brief](wager-art.md) calls it a draft, while `standIn: false` records that it is in the correct folder. Check final approval before replacing it. |
| Faith | Eight of nine [rite tablets](../../src/ui/riteEmblems.ts) explicitly borrow beliefs. Consecration of the Bounds retains a former belief's painting under its own ID. Its source belief has left the game. The Great Rite's flat fallback borrows The Eternal Flame, but [faith.css](../../mockups/court-rooms/faith.css) hides that image under the live 3D altar. |
| Discoveries | All 11 choices in [discoveryArt](../../src/ui/draftFaces.ts) use belief pictures. These range from Harvest Blessing for Grain Cache to Lord of the Sea for Derelict Hull. The inventory maps each one. |
| Great Work | [work.js](../../src/court/work.js) uses Star Readers for the locked state and Temple Spires for Projection. The six boon buttons borrow Harvest Blessing, River Mother, Cathedrals of the Sky, God of the Forge, Sacred Fire and Spirits of the Wood, respectively for earth, water, air, metal, fire and wood. |
| Independent towns | All 10 [towns](../../data/independents.json) draw from 12 government panoramas using `town.seat % 12` in [foreignCourts.ts](../../src/ui/foreignCourts.ts). The same town can change scenery across games. The detail header and list thumbnail share it. In 3D the thumbnail is transparent behind the miniature. The paintings CSV gives every seat remainder. Key a future skyline to town ID. |
| Compendium frontispieces | Four introductory and 11 concept entries intentionally borrow related images, eight beliefs and seven wonders. The book's first-steps spread repeats the introduction's three gameplay screenshots. Keep that continuity unless the introduction changes. |

## Orders, Doctrines and the Cabinet

The draft renderer composes a landscape and a central engraving. Some cards have an explicit illustration recipe. The rest are selected by a word in the title, then deck or type. Two cards can have distinct frames, costs and text while the entire illustration between them is identical.

| Eligible set | Cards | Explicit recipe | Title match | Deck or type | Distinct draft pictures | Cards sharing a picture within the set |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard Orders | 596 | 49 | 213 | 334 | 159 | 502 |
| Small-deck Orders | 329 | 0 | 137 | 192 | 96 | 280 |
| Doctrines | 105 | 12 | 32 | 61 | 32 | 86 |

Across the three pools, **1,030 eligible cards produce 210 draft pictures**. A single game draws from a subset. The list also preserves 54 retired small Orders and 18 retired Doctrines outside those totals. The largest repeat groups are the uncommon dome for 32 standard Orders, the uncommon scales for 22 small Orders and two groups of 15 Doctrines each using scales or a dome. “Rare” here describes engraving detail. Doctrines use that default detail regardless of tier.

**Tier III.** The 51 new small Orders use 33 draft pictures. Forty share their picture with another eligible small Order. The draft infers 19 subjects from titles and 32 from the deck or type. Filter the [cards list](ux-art-inventory/cards.csv) to Tier 3 and “yes” in the final column.

A practical first pass would assign one consistent subject per card in [orderPrints.ts](../../src/ui/orderPrints.ts), starting with the largest repeat groups. Reusing landscapes across related cards can work if the central subject identifies the card. At present the same card can lose its subject when the player leaves the draft.

| Where it appears | Without a chosen engraving |
| --- | --- |
| Draft | [draftFaces.ts](../../src/ui/draftFaces.ts) guesses a motif. Only this renderer supplies that guess. |
| Council and collection | [cardStudy.js](../../mockups/court-rooms/cardStudy.js) keeps a suit device on the deck landscape. A generic card can use the lozenge seal. |
| Cabinet | [synergy.js](../../mockups/court-rooms/synergy.js) gives [cabinetCards.js](../../mockups/court-rooms/cabinetCards.js) a landscape without a central emblem, so it paints initials. This includes the leader's 32 abilities across all 16 leaders, 11 of 19 additional buildings in the Wonders drawer and seven of nine timed rites. The other eight buildings and two rites have chosen prints. All 34 actual wonders are painted. |
| Compendium | The 547 standard Orders without recipes have the suit device. The 111 Doctrines without recipes have a landscape and no matching suit mark. Those counts include retired rows in the book. Small-deck-only IDs do not have separate pages. |
| One-time payouts | Of 76 Orders with direct yield-grant riders, 74 have only a landscape in [payoutShow.ts](../../src/ui/payoutShow.ts) because the [payout CSS](../../src/ui/payoutShow.css) hides the old device. The count covers potential sources. A given game shows only the payouts it triggers. |

**Payout check in the tutorial preview (`51441319`).** The updated [picture lookup](../../src/ui/payoutShow.ts) handled all 1,030 eligible card IDs and 13 government IDs. For the direct yield grants in the [payout list](ux-art-inventory/payouts.csv), War Chief now uses its own government banner. The Plunder Economy, The Inexhaustible Treasury, The Nestorian Missions, The Pythagorean Brotherhood and The Jixian Academy still share a default sun over their respective landscapes.

## Other screens and intentional reuse

- **Title, world setup and leader selection.** [The live opening](../../src/court/live.js) uses an island and globe. The fallback title still uses `frontispiece.jpg` in two sizes while `title/title.jpg` is absent. The flat [world step](../../src/ui/worldStep.ts) uses an engraving while `world/world.jpg` is absent. Neither missing file leaves a hole in the 3D opening.
- **Leaders, diplomacy and standings.** All 16 leaders resolve to portraits and 16 diplomatic outlines, including Ibn Battuta. Leader selection, leader sheets, relations, negotiation, declarations, Census, standings, history and the final result use those identities with different crops or mounts. The unidentified seat fallback and the empty audience hall do not require a portrait. The live standings hall hides the old flat [standings band](../../src/ui/screenBands.ts) that borrows `endings/win.jpg`.
- **Units, map and cities.** All 64 unit types have distinct SVG badges. The unit panel has zero painted unit portraits. The Compendium and Faith's unit purchase rail use the same badges. The Scout and Warrior PNGs are board sprites. Painted unit portraits would be a new art direction under the [existing brief](../splash-art.md). The city screen, production list, lenses, hover panels and map use game pieces, symbols and the map itself.
- **Government, wonders and victory.** All 13 governments have banners and all 34 wonders have completion art. Both ending images exist. The closing Great Work and the final summary reuse the appropriate victory or defeat scene. The Abacus and trade screens have physical scenes and rendered symbols. The road and sea controls reuse the trader and ship badges.
- **Other reference pages.** The [in-game book](../../mockups/court-rooms/library.js) uses category stamps on 262 entries, including all five consecrations, all nine rite entries and most ordinary buildings, improvements and projects. This is a design choice. Forty-five resource entries have resource marks. Five work entries have their own charter icons. The [standalone book](../../src/compendiumPage/main.ts) uses glyphs, suits or badges instead of the 3D book's frontispieces. The `concept:proclamation` illustration points to a page absent from this catalogue.
- **Tutorial, routine notices and menus.** The first three lessons in the tutorial preview use real screenshots (`src/ui/guideScenes.ts` in `51441319`). Ten older PNGs under `public/pamphlet` are outside this flow. Turn announcements, technology completion, common event notices, bead awards, notifications, options, controls, save/load, confirmations and problem reporting use type, symbols or rendered objects. No unfilled splash slot surfaced there. Capital capture and elimination scenes were ideas in the earlier art brief. Those events do not have Triumph-style reserved image fields.

## How this was checked

This is a code and asset audit. It does not certify framing or image loading on every device. The starting points were [the game](../../src/main.ts), [live room registration](../../src/court/rooms.js) and [the standalone book](../../src/compendiumPage/main.ts). Development galleries, design studies and spectator tooling are outside the player-facing inventory. The 39 trial photo crops in `cardStudy.js` are recorded in the cards CSV as inactive. The live Council uses the ink finish.

The audit ran the game's Compendium builder, card definitions, eligibility checks, print generator, badge renderer, technology stamps and picture lookups. It compared the resulting IDs and file paths with the local assets. The print hash uses the landscape and emblem SVGs together, before text and framing. Card and badge hashes show the first 16 hexadecimal characters of SHA-256.

All 278 splash JPEGs decoded. No byte-identical pair appeared among 402 image files in `public`, `src/ui` and `mockups/court-rooms`. A second comparison of 295 decoded images used a 32 × 32 average hash with a 5% difference threshold. Only the two title banner sizes matched. Differently cropped versions may escape that check. The repeated pictures in the inventories are primarily the same source assigned to several subjects.
