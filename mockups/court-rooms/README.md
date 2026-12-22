# Rooms of the court

Compare [Research](./astra.html#research) or [Council](./astra.html#orders) on the local Vite server.
Current and Trial use the same new game in memory. In Research, Strip and Floating let you
compare the header separately. These switches only affect this page.

These studies on the local Vite server share the Wager table’s pigments and dry wooden click. They run separately from the playtest and never read or write player saves.

## Reskin checklist

- [x] Prototype Wagers and Abacus, Caravans, Reliquary, Council and In Play.
- [x] Prototype Faith with the altar, pressure chart and belief panels.
- [x] Prototype one-time card payouts, including the reveal, counting plate, flying yields and completion notice.
- [x] Prototype Title, World Setup and Leader Choice.
- [x] Prototype Standings, Victory and Chronicle.
- [x] Prototype Diplomacy in the audience chamber.
- [x] Prototype war declarations and leader details over the board.
- [x] Prototype the Research star chart and the illustrated Compendium.
- [x] Share the illustrated draft overlay across Orders, government, Doctrines, Great People, beliefs and discoveries.
- [x] Prototype the Ledger in the counting room and Census over the board.
- [x] Prototype the Great Work panel on the Abacus.
- [x] Integrate the approved designs in [live play](../../src/court/live.js). In Play uses the Cabinet. The galleries here retain the other designs for comparison.

## Card payouts and the Great Work

[Card payouts](http://127.0.0.1:5372/mockups/court-rooms/#payouts) opens partway through a three-card payout. **Play** starts it from the beginning. Drag the timeline to inspect a frame or select **½ speed**. The examples follow the payout demo on `decks`, using the Council's illustrated cards over a still of the board. Select any example to play it. Click the map to replay a single event at that spot. Turn start always uses the centre of the board. Reduced motion shows the final figures without flying tokens.

[The Great Work](http://127.0.0.1:5372/mockups/court-rooms/#work) opens 960 points short of the second boon. Select a town's yield to contribute it, then select it again to resume building. Buy the remaining points with gold or faith. The Air boon opens a Doctrine draft. **All courts** compares points, beads and active Projections.

The [Abacus](http://127.0.0.1:5372/mockups/hermes-table/#abacus) links to this separate Six Courts example. The selector jumps between [before Alchemy](http://127.0.0.1:5372/mockups/court-rooms/?work=closed#work), [a first boon](http://127.0.0.1:5372/mockups/court-rooms/?work=boon#work), funding, [choosing a city](http://127.0.0.1:5372/mockups/court-rooms/?work=projection#work) and [defending it](http://127.0.0.1:5372/mockups/court-rooms/?work=hold#work). The first and last positions are recorded turns 81 and 127. Intermediate examples stage the missing steps on copies of turns 101 and 127. Choices use the game’s command handlers. Reset restores the selected example. Time does not advance.

## War declarations and leader details

[War declarations](http://127.0.0.1:5372/mockups/court-rooms/#war) presents three letters over the board. The Six Courts recording lists three new wars on turn 126 without naming the aggressors. This preview stages them as incoming declarations. **Acknowledge** or Escape advances to the next letter. **Review diplomacy** opens peace talks with that rival on turn 127, the next recorded position.

[Leader details](http://127.0.0.1:5372/mockups/court-rooms/#leader) shows Cleopatra on turn 81. Use the arrows to compare all sixteen leaders on the same position. Each one gets a fresh copy of the recording and the game's own readings for ability income and unlocks. Try [Ibn Battuta](http://127.0.0.1:5372/mockups/court-rooms/?leader=ibnBattutaOfTangier#leader) for the full set of suits. Select a unique unit, building or improvement to read its Compendium entry. Closing the entry returns to the portrait. **L** or Escape closes the portrait.

Both previews use a still of the board, the Wonder ribbon and [3D portrait mounts](./portraitMount.js). Reduced motion shows the final pose immediately.

## Ledger and Census

[The Ledger](http://127.0.0.1:5372/mockups/court-rooms/#ledger) opens on gold at turn 81. Choose a yield or use the left and right arrows to switch accounts. Each account changes the object on the plinth and the view through the window. Try [food on turn 101](http://127.0.0.1:5372/mockups/court-rooms/?turn=101&yield=food#ledger). Opening the Ledger from an In Play breakdown uses that Council position, including any changes made there.

[Census](http://127.0.0.1:5372/mockups/court-rooms/#census) unrolls a [3D scroll](./censusScroll.js) over the Wonder ribbon and a still of the board. The historian adds [one remark](./censusWit.js) about your result. Use the left and right arrows to browse the nine recorded reports, including [a narrow lead](http://127.0.0.1:5372/mockups/court-rooms/?book=3#census) and [a tie for third](http://127.0.0.1:5372/mockups/court-rooms/?book=6#census). Continue returns to the Ledger. Both rooms use the game's screen controllers. Browsing past and future reports is a preview feature.

## Drafts

[Try the draft gallery](http://127.0.0.1:5372/mockups/court-rooms/#drafts). Use the selector to compare twelve hands, including [Great People](http://127.0.0.1:5372/mockups/court-rooms/?draft=greatPerson#drafts), [follower beliefs](http://127.0.0.1:5372/mockups/court-rooms/?draft=follower#drafts) and [government followed by a Doctrine](http://127.0.0.1:5372/mockups/court-rooms/?draft=government#drafts). Click a card or press its number to select it, then confirm with the button or Enter. Escape puts the same hand aside.

- In [Council](http://127.0.0.1:5372/mockups/court-rooms/?turn=21&demo=1#orders), **Next draft** grants a free draft on the example turn. Use **•••** to reopen the controls. Turns 21 and 81 reach a government milestone. Turn 41 deals Orders.
- In [Faith](http://127.0.0.1:5372/mockups/court-rooms/?turn=61#faith), open **•••** and choose the pending belief. In the [Reliquary](http://127.0.0.1:5372/mockups/court-rooms/?turn=131#reliquary), open **Renown** and recruit a Great Person. Each room keeps the resulting changes until reset.
- Live games use the same [offer controller](../../src/ui/offerCard.ts), [illustrated faces](../../src/ui/draftFaces.ts) and [overlay](../../src/ui/draftTable.css). Wagers and the Abacus have their own interactions. At draft counts 4, 10, 18 and 26 a charter replaces the Order hand. You may save it for later. Adopting a government opens a single Doctrine hand when eligible Doctrines remain.

The [room recordings](./recordings) contain only local scene snapshots from the version 280 Six Courts and coastal examples. Keeping them separate from the regenerated version 281 test games preserves the reviewed layouts. They never enter the player save loader.

## Opening a game

[Visit the title page](http://127.0.0.1:5372/mockups/court-rooms/#title). Drag the [island](./island.js) or use the left and right arrow keys to turn it. **Start** opens World setup with a fresh seed. **Load Game** takes you to the full game's save list at `/?load=1`.

- [World setup](http://127.0.0.1:5372/mockups/court-rooms/#setup) keeps the [celestial globe](./firmament.js) the same size for every map. Each seat adds a jewel and the seed turns the stars. The world stays hidden until generation.
- **Challenge** switches between Normal and the last tier you selected. Use the arrows to step through tiers or pick a diamond to jump. With the track focused, Home and End select the first and last settings. Each tier shows its new rule. **View rules** lists all active rules.
- [Leader choice](http://127.0.0.1:5372/mockups/court-rooms/#leaders) starts with six playstyles and no leader selected. Choose two to reveal a leader. Try **Trade** and **Science** for Cleopatra. Select either lit playstyle again to remove it and keep the other. Choosing a third playstyle starts a fresh pair.
- **All decks** below the wheel selects Ibn Battuta. Select it again to clear the choice. The shortcuts beside the wheel let you browse **All leaders** or draw a **Random** leader. Once you have a leader, use the arrows to browse or **Generate world** to see the starting positions. **World** returns to your settings.

Only **Generate world** starts the [worker](./worldWorker.js). Once it finishes, the study shows the roster and a painted map of the starting positions. It ends there without launching a match or touching a save.

## Diplomacy

The default [Leader portrait](http://127.0.0.1:5372/mockups/court-rooms/?chamber=portrait#diplomacy) sets the visiting leader on a gilded stand above the treaty. The trade cases start off. [Grand scales](http://127.0.0.1:5372/mockups/court-rooms/?chamber=balance#diplomacy) brings the balance forward. [Banner and portrait](http://127.0.0.1:5372/mockups/court-rooms/?chamber=banner&cases=1#diplomacy) places the stand opposite your writing desk.

Use **••• → Audience chamber** to switch views without losing your draft. **3D trade cases** puts the goods in angled, hinged cases in every view except Original. The cases appear when you can edit a proposal. Incoming letters keep their wax seals.

[Open the audience chamber](http://127.0.0.1:5372/mockups/court-rooms/#diplomacy). Choose a banner to meet another court. Press a good on either side or drag it onto the treaty. The brass scales move when terms change. The weights show which side has offered something. Use **What would make this work?** to ask the other court to value the deal and suggest terms. **Deals in force** opens the list of current agreements.

The **•••** menu resets the turn or opens [early contacts](http://127.0.0.1:5372/mockups/court-rooms/?turn=41#diplomacy), [an incoming offer](http://127.0.0.1:5372/mockups/court-rooms/?turn=101#diplomacy) or [peace negotiations](http://127.0.0.1:5372/mockups/court-rooms/?turn=127#diplomacy). The six numbered seats wear the same portraits as Standings. The [game’s diplomacy screen](../../src/ui/diplomacyScreen.ts), simulation and bot run on a private copy of the recorded turn. On turn 101 both sides originally proposed the same exchange. The study withdraws your duplicate so you can edit the incoming offer immediately. Leaving the room discards changes.

Focus a banner and use the arrow keys to move between courts, then Enter to choose. **P** proposes, **A** accepts and **D** declines. Escape closes the current panel or returns from Diplomacy to Standings.

## Research and the Compendium

[Open Research](http://127.0.0.1:5372/mockups/court-rooms/#research) on turn 41 of Six Courts. Drag to pan between the ages labeled on the chart. Gold stars show completed discoveries. Gold outlines mark available technologies, lapis marks your current research, and blue numbers show the queue. Hover or focus a technology to see its unlocks and costs. Select it to begin research or Shift-click to append it to your plan. The progress dial on the desk returns you to your current research. Try [turn 81](http://127.0.0.1:5372/mockups/court-rooms/?turn=81#research) for a longer queue and the charter shelf.

**Compendium** from the chart opens the technology you are researching. Use **×** in the upper right to return to your plan. The chart uses the [game’s research controls](../../src/ui/techTree.ts) and a private copy of the recording. Choose a different turn from the ••• menu or reload to reset the plan.

[Open the Compendium](http://127.0.0.1:5372/mockups/court-rooms/#compendium) on the walnut lectern in the Magister’s study. Pull the **Index** bookmark to browse the [game’s reference entries](../../src/ui/compendium.ts), or press **/** to search. **Enter** opens the first result and **Escape** dismisses the Index. Select the chapter heading on the right to see its other entries. On narrow screens the two pages form one scrolling article. Use the arrows to turn pages and **Back** to retrace your selections. Each entry has its own link, including [Proclamation](http://127.0.0.1:5372/mockups/court-rooms/?entry=concept:proclamation#compendium) and [Cleopatra](http://127.0.0.1:5372/mockups/court-rooms/?entry=leader:cleopatra#compendium).

## Standings

[Visit the Hall of Standards](http://127.0.0.1:5372/mockups/court-rooms/?setting=hall#standings). Hover over a standard or its hanging score plaque to see the score gap and largest source of points. The wreath marks first place and the red seal marks your seat. Use the turn selector to move between eight snapshots of Six Courts. The recording has anonymous seats, so each seat keeps the same stand-in portrait and heraldry through changes of rank.

Select a standard to bring it forward beside the [score breakdown](http://127.0.0.1:5372/mockups/court-rooms/?setting=scores#standings). Compare a rival with your empire, or your empire with its highest-scoring rival. The foot of the board identifies the largest difference in points. Press a portrait to switch empires. Press a category or a bar segment to line up that contribution first. **Isolate** scales the bars to the largest contribution in the category. **Cards in play** shows points by yield and meter. Hover or focus one of those figures to see the count and weight.

On a narrow screen, scroll across the room. Left and right move between standards. Enter opens the board, up and down select an empire, and left and right step through scoring categories with points. Escape returns to the Hall. A second Escape returns to Faith. With reduced motion the scene changes immediately.

The Hall uses [the game’s scoring functions](../../src/ui/victoryScreen.ts) and [the earlier Imperial Gallery](http://127.0.0.1:5372/mockups/court-rooms/?setting=gallery#standings) supplies the lanterns, carpet and gilded trim. Choose **Ending** to see the last recorded position.

## The ending and the Chronicle

[Victory and defeat](http://127.0.0.1:5372/mockups/court-rooms/#victory) show how the six seats would place by score on turn 131. Six Courts has no declared winner at this point. Select a different portrait under **View as** to see the margin from its perspective. **Score breakdown** opens the turn 131 comparison.

[The Chronicle](http://127.0.0.1:5372/mockups/court-rooms/#chronicle) uses the [game’s chart](../../src/ui/chronicleScreen.ts) and all 130 completed turns. Change the measure, move across the plot or use the turn slider. Selecting a portrait emphasizes its line, wonders and beads. Select it again to restore the others. **Scale to rivals** fits the second-highest series and marks a line that ends above the chart with an arrow. A dash means there is no reading for that seat on that turn.

## The Council

[Take a seat on turn 81](http://127.0.0.1:5372/mockups/court-rooms/#orders). Pick up **The Seed Grain** and compare the Economic chair with the Wildcard chair. The brass needle points to the valid chair under the pointer when there’s room for the compass. The figures at the top show the projected change. Revert clears the proposal. Confirm or leaving the Council signs it for this copy of the turn. Reset turn restores the recording.

The [Council](../../src/ui/statecraftScreen.ts) and [In Play](../../src/ui/inPlayScreen.ts) use the game’s card faces, rules and controls. Press **H** for your hand, **D** for the draft pile, **I** for In Play and **C** to return from In Play. Open a yield to inspect its sources or follow a Legacy to the same Great Person in the Reliquary. Each room keeps its own copy of the recording. Towns, Faith and the leader open read-only summaries.

[Open the In Play book](http://127.0.0.1:5372/mockups/court-rooms/?view=archive#orders). Hover or focus an entry to read it. Open a section heading to see the entire stack. Charters and Commissions keep a place on the page even when the sections above them fill up. The pages, binding, bookmark and six miniatures are Three.js models. The game draws the text, previews and trays over them.

Compare three alternate In Play studies using the buttons beside **Council**. The [cabinet](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet#orders) and [atlas](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=atlas#orders) show up to three leading figures per stack. The [tapestry](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=tapestry#orders) shows sample names. Select a category to open its contents. In the Atlas overview, each constellation represents one category and lights up when it has entries. Switching studies keeps the current turn.

In the [open Council drawer](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet&stack=council#orders), each compartment shows its own In Play figures. The Cabinet uses the square root of the sum of absolute yield amounts to vary shelf heights and widths within each group of eight. This leaves space for rules and combat effects with no resource payout. Scroll through the [turn 131 collection](http://127.0.0.1:5372/mockups/court-rooms/?turn=131&view=archive&theme=cabinet&stack=wonders#orders). Escape steps back to the same scroll position.

The Cabinet uses [physical cards](./cabinetCards.js) in slotted wooden stands. Try [the Temple of Thoth](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet&stack=wonders&focus=templeOfThoth#orders) to see three formats side by side on the [reading table](./cabinetTable.js). Wonders sit in miniature porticos. Beliefs have scalloped enamel surrounds. Both [mounts](./cabinetFrames.js) preserve the full painting at its original aspect ratio. Orders and portraits keep the upright card shape. Council cards share the illustrated printing blocks from the hand. Entries without an illustration fall back to an initial or monogram.

Hover or keyboard-focus a piece on a Cabinet shelf to raise an inscription with its effect. Its current figures remain under its name. On the reading table the inscription appears on the front rail. The heading counts sample synergies. Hover a companion to light matching turquoise rings beneath that piece and the central card. Moving away clears both. The shelf and the desk use [short Wonder effects](./wonderNote.js), omitting the shared completion bonus. Use Page Up or Page Down for longer rules.

**Paid this game** appears only when inspecting the central card on the Cabinet table. It covers the six recorded yields, summed by source and rounded once. [The study](./cardPayments.js) includes the Ledger’s other classes for Wonders, Beliefs, Legacies and cards that also paid outside the deck. It can therefore show more than the Council on `decks`. The four recordings predate one-time grant tracking. Grants count when present. A temporary effect repeated across several cities shows the empire total for its source. A current figure can include indirect effects that were never credited directly to that card. Meters and combat conditions stay on the current line only.

The [showcase](./cabinetShowcase.js) uses one renderer and shares the card stock and stands. Its cache holds the most recent 32 card faces and always keeps visible faces. Compare [the miniature collection](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet&stack=council&cases=figures#orders) or [the original prints and opening drawers](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet&stack=council&cases=prints#orders). The [miniatures](./cabinetFigures.js) cover the 18 distinct Orders seated across the four recordings.

Try [Hypatia in the Cabinet](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=cabinet&stack=legacies&focus=hypatia#orders) or [in the Atlas](http://127.0.0.1:5372/mockups/court-rooms/?view=archive&theme=atlas&stack=legacies&focus=hypatia#orders). Hover or focus to inspect a piece. Click to bring it forward and browse its companions. The Cabinet shows up to six beside the central piece. The Atlas groups stars by category and traces the path on hover.

The [example pairings](./synergyExamples.js) suggest build ideas. The numbers come from the recording’s individual In Play readings. They can include downstream effects, so summing cards may double-count a bonus. Charters show reference values. A dash means no figure is available. **The Encyclopedia** shows its recorded tally and science before modifiers alongside the current reading. Acquiring an Order while it is seated can advance the tally regardless of which Order it is. Book and Tapestry retain the game’s original links to other screens.

Click the crossed blades to see which cards contribute combat strength. The Council counts Orders, Doctrines and government. In Play covers the empire. On [turn 131](http://127.0.0.1:5372/mockups/court-rooms/?turn=131&view=archive#orders), **+6 (16)** means +6 in every fight and 16 points tied to particular conditions. The same rite counts once across all its recipients. A bonus whose value depends on a specific tile, nearby units or a target appears as **Varies** in the breakdown and stays out of the sum. These figures exclude unit base stats and promotions.

Compare [five chairs](http://127.0.0.1:5372/mockups/court-rooms/?turn=41#orders) and [fourteen chairs](http://127.0.0.1:5372/mockups/court-rooms/?turn=131#orders). The Three.js table fits its woodwork, candle and compass to the space left by the cards. Narrow windows can scroll across the table. The cards remain HTML so their text, previews, drag targets and keyboard controls stay together. [Perspective](./councilDepth.css) tilts the spread toward the front rail. Hover or keyboard-focus a seated card to turn it toward you. Press **H** to spread out the larger hand on its own.

[Court tarot](http://127.0.0.1:5372/mockups/court-rooms/?cards=ink#orders) gives Military Orders a vermilion binding, Economic ochre, Civic blue and Wildcard violet. The chair keeps its own color. Common cards have a simple rule, uncommon cards have gilt corners, and rare cards have a double arch and full engravings. Look for the ochre Farming Garrisons in the sixth chair on turn 81. At rest, each seated Order shows its two largest positive figures and any costs. An ellipsis signals more. Hover or keyboard-focus an Order, Doctrine or government to see its rules and full figures. Picking up an Order brings back the chair labels. Crowded Councils try taller rows to keep the art legible.

On [turn 131](http://127.0.0.1:5372/mockups/court-rooms/?turn=131&cards=ink#orders), compare three blue Civic Orders. The Regimental Schools has a plain window, The Encyclopedia has clipped corners with gilt leaves, and Bought and Paid For has a double arch and hanging stars. One, two or three diamonds repeat the rarity in the fan. The Roman numeral indicates tier.

[The prints](../../src/ui/orderPrints.ts) pair a landscape with a central symbol, then [the card surface](./gouache.css) applies the board's gouache grain. [Court tarot](./courtTarot.css) adds dusk inks and engraved linework. Orders without a recipe use their existing suit over their deck's landscape. The government keeps its existing splash painting.

Open **•••** beside In play for the recording and design controls. Compare [Gouache](http://127.0.0.1:5372/mockups/court-rooms/?cards=gouache#orders), [Living ink](http://127.0.0.1:5372/mockups/court-rooms/?cards=living#orders), Illuminated, Woodcut, Enamel and Original. The earlier illustrated designs use temporary crops from the game's splash paintings.

Lift raises the card under your pointer or keyboard focus. Toggle it independently to compare the [original faces and preview](http://127.0.0.1:5372/mockups/court-rooms/?cards=original&lift=off#orders). With reduced motion the raised card appears immediately.

## Board marks

[Compare the banners](http://127.0.0.1:5372/mockups/field-signs/?style=pennons) at the same zoom. Try Mansa Musa, then Sejong. Check the worker beside the warrior, the cattle under Qin’s unit, and the spent units after orders. **All leaders** puts the home and rival forms next to each other.

**I’d choose Pennons.** The most useful decision is to give the two layers different places in the scene. Tall marks belong to pieces. Ground marks belong to places.

- The leader’s primary color fills the field and their secondary color fills the hem. Barbarians wear black with a red device, red edging and three torn points. Compare them with Qin and Mehmed on the same board. A fork and ivory piping identify your company even if the neighboring leader has a similar hue. Enemy colors can still be close, particularly the violet courts.
- Ivory tokens sit flat beside the yields. The near edge shows their thickness, and the printed symbols compensate for the board’s viewing angle. Green circles mark bonus resources, russet octagons mark strategic resources and plum scallops mark luxuries. Each token sits at the foot of its hex, including under a piece or a farm. Four to six yield types form two short columns above it. Choose **Dense sample** to preview extra yields, or **Signposts** to compare the same pennons with standing medallions.
- The board is a controlled fixture rendered with the game renderer. The projected marks are a review layer. For production, use the existing atlas, fog, lens and stacking paths. Test dense late-game cities, coasts, overlapping units and wrap seams before enabling it.

[Civilization VI’s UI artist](https://www.robsugama.com/project/civilization-vi-3ae64) describes carrying civilization colors across flags, banners and models. That is why the whole field uses the same color as the player’s pieces. [Old World’s resource overlay](https://mohawkgames.com/2026/02/18/old-world-update-143/) inspired the optional **Unimproved only** filter. It hides improved sites while a pillaged site remains relevant to a worker.

## The Magister’s Tarot

[Open the study](http://127.0.0.1:5372/mockups/court-rooms/#reliquary). The deck opens to the newest earned Legacy on turn 81 of Six Courts. Click or swipe the portrait, use the arrow keys or pick a name. Family filters show counts and remember the last card. Expand the page for the full inscription and the person’s deed.

- **Legacy** uses the [game’s own roll and impact reading](../../src/ui/reliquaryScreen.ts). Only the visible card needs a calculation. It compares the current empire with the same position without that Legacy. Conditional rewards stay separate from standing yields.
- **Renown** opens the odds of the next offer and this turn’s sources. Expand a town for its individual lines. The turn 131 recording has a pending offer you can resolve in memory. The turn 1 recording has an empty deck.
- **All Great People** keeps the original portrait gallery. Unowned cards show their projected impact on the turn 81 position. Returning to a recording reloads it from disk. Each room has its own copy.

The tarot, reading stand and enclosed library are modeled in Three.js. An HTML page maps to the stand’s perspective so the figures, buttons and ledger remain usable. On narrow screens it sits beneath the deck. Reduced motion skips the deal.

## Caravans and Roads

[Open the route book](http://127.0.0.1:5372/mockups/court-rooms/#trade). The selector loads a turn from one of two [recorded matches](./recordings) on generated worlds. Reset turn restores the original position. Switching worlds discards changes. Commands run in memory on the selected turn. There is no turn advance or underlying game camera here.

The camera looks down on the Magister’s writing desk. Each empire’s ink colors its borders, roofs and flags. The parchment stays on the table as you turn the pages of the wooden route book. For comparison, the [earlier relief map](http://127.0.0.1:5372/mockups/court-rooms/?table=relief#trade) is still available.

- **Send a caravan** opens with a route highlighted. Try changing Hollowmere to Westmarch between land and sea. Compare the payouts, paving and price. Select an origin on the map or use any of the six ranking buttons.
- **[Running](http://127.0.0.1:5372/mockups/court-rooms/?tab=running#trade)** tallies land and sea routes and the gold they earn each turn. Focus a route, check its progress and cancel an eligible caravan. Return to Send to use the idle caravan without paying again.
- **[Posts](http://127.0.0.1:5372/mockups/court-rooms/?tab=posts#trade)** clears the route lines and marks trading posts. Pick a seal to find its entry in the book or a town name to locate its seal. Return to Send to review your unsent proposal.

The prototype uses the game’s [Trade controller](../../src/ui/tradeScreen.ts), command handlers and [interactive chart](../../src/ui/caravanChart.ts). The same chart positions the labels, hit targets, paths, explored coastline and 3D miniatures. The little boat follows the highlighted sea line for illustration. It does not track turn progress. The table and the relief share a WebGL renderer.

## Faith

[Visit the sanctuary](http://127.0.0.1:5372/mockups/court-rooms/#faith). Epoptai starts on turn 81 with seven towns and 61 faith. Open **•••** beside the religion’s name to change recordings, reset the turn or switch rooms. Changes stay in a private copy of the recording until you reset or leave.

[Practice the Great Rite](http://127.0.0.1:5372/mockups/court-rooms/?turn=practice#faith). Practice gives the same empire 300 extra faith and names its five numbered towns. Press **1**, then hover the bowl. The plaque on the bowl gives the price for all towns. Its left side previews replacements or a shortfall and the right side shows the total benefit. Click the bowl to spend 175 faith and light all seven towns. Reset the turn to try another choice.

- **Rites**. Drag a painted tablet to one town, or pick it up with a click or **1–9**. The top right shows your faith reserve alongside the standard price per town. Hover a town to see its own price, including local discounts. A green plus marks an opening. An amber arrow marks a replacement. Hover to preview the old rite and the price, then drop or click to spend the full cost without a refund. In Practice, press **1** and choose Fenwick to replace Omen Reading with Harvest for 50 faith. The Double Feast fills an opening first and replaces the oldest rite when full. **B** lights only the suggested open places. **Escape** releases the tablet before closing the room. The sparks leave the bowl only when the game accepts a rite.
- [**Spread**](http://127.0.0.1:5372/mockups/court-rooms/?tab=spread#faith). Hover a town or focus it with the keyboard to see only the visible sources feeding it. Select it to keep its totals and actions at the right after the sources fade. The scroll follows the recording’s explored coastline and shares the chart’s pan, zoom and fog. The glow around each town takes the colour of its prevailing faith and blends with neighbouring towns. Points of light follow the incoming threads toward the town being inspected. Knights Templar appear on the rail once Holy Order unlocks them. In Practice, select a Prophet and an eligible town to call one there.
- [**Bonuses**](http://127.0.0.1:5372/mockups/court-rooms/?tab=bonuses#faith). Round portraits of the gods stand on a raised altar. Beliefs form an arc on the cloth in front. Empty settings show what unlocks each spot. Move across the table to shift the view, then hover or focus a portrait to tilt it forward and read its effects. Try [turn 61](http://127.0.0.1:5372/mockups/court-rooms/?turn=61&tab=bonuses#faith) for an incomplete shrine or [turn 131](http://127.0.0.1:5372/mockups/court-rooms/?turn=131&tab=bonuses#faith) for all ten portraits.

The [Faith controller](../../src/ui/religionScreen.ts) handles the tabs, input and previews. Commands use the game’s simulation. Three.js draws the bowl, towns, scroll relief and candlelit shrine. The shrine projects the game’s illustrated buttons and labels onto their stands using the same perspective camera as the table. Eight rites borrow [belief paintings](../../src/ui/riteEmblems.ts). Consecration of the Bounds has its own asset. Reduced motion skips the opening and flight animations.
