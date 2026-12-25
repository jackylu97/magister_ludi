# Building the deck rework, Tiers 0 to II

**Built on 2026-12-24** (save version 293): 229 Order rows and 30 Doctrine rows. Tiers III and IV wait for the user's playtest.

The user approved this build on 2026-12-24: *"ok the rest of these seem very fun. Let's add these in and playtest!!"* They want to play Tiers I and II before they judge Tiers III and IV: *"I'd like to playtest the tier 1/2 changes first before making judgements on 3/4"*.

- **The spec** is `docs/plans/deck-rework-2026-12-24.md`. `docs/plans/deck-rework-build-rows.json` holds the rows to build, copied from it. If the two disagree, the spec wins.
- **In scope:** each Order row whose old or new tier is 0, I or II, and each Doctrine row in section 10 that is not "Keep".
- **Out of scope:** Tiers III and IV, and Great Work commissions. They stay as they are in the game today. The Rites Commonwealth moves to Tier III, because its row starts in Tier II.

## Rules for every stage

- Follow `CLAUDE.md`: plain English, no em dashes, data rows for cards, one evaluator, no floating numbers in code, commands validated in full.
- The text on the card must be the text in the spec. If a rule in the code does not match the text, change the rule and not the text. If you cannot, stop on that card and report it. Do not bend a card into a near fit.
- *(placeholder)* and *(your proposal)* are notes for the user. Leave them out of the card.
- Cards of the small set: a new Order goes in `data/smallSet.json`. A live Order with new text is a new row there with `replaces`, and the old row loses `small`. A change of only tier, rarity, deck, type or name edits the row in the way earlier small-set edits did. A cut Order loses `small`, or gets `retired: true` if it is a row of `smallSet.json` itself.
- A changed Doctrine edits its row in `data/decks/<deck>.json`. A cut Doctrine gets `retired: true`. Keep the row for saves.
- Give each new card a short flavour line, a type, a tier (`band`) and a rarity.
- A new shape needs its words in `describers.ts`, its entry in the register tests and a test of what it pays. The bots must be able to price it without a crash; a plain estimate is enough.
- Raise `SCHEMA_VERSION` once for the whole build and add one line to the schema changelog.

## Stages

They edit the same files, so they run one after another.

1. **Orders that fit today's code:** cuts, moves, changes of tier, rarity, number and name, and new cards marked `existing`.
2. **Orders that need a new shape,** and any card that stage 1 could not fit.
3. **Doctrines.**

Then the orchestrator records the test games, refreshes the card text snapshot, runs the full check, commits on `decks` and updates the play server.

## Readings

Claude's readings. The user can change any of them after the playtest.

**Orders**
- *A Symposium or a Festival is held* when a town finishes the project, or when a great person's act holds it there. Each town counts once.
- *A celebrating town* has the ten-turn effect of any finished project.
- *Pays twice its science (culture)*: the one-time burst of the project doubles. The ten-turn effect does not.
- *The Crowned Poets*: "its cost" is the production cost of a Symposium in that town.
- *Ranks*: a unit's rank is 0 when new, and rises by one with each promotion level that the game already names (Veteran, Elite and so on).
- *The Proxenoi*: the envoy that is first by order counts as two toward being patron, and for cards that count envoys.
- *The Client Levies*: each unit is the best melee unit you can train, placed in your capital. It costs the usual upkeep. The count of 15 turns starts when the card takes its chair, or when you become the patron if that is later. Store absolute turns.
- *The Scouts' Reports*: the camp's hex is shown even in the fog. It does not reveal the hexes around it. The rule changes only what the seat sees, so it must not change the turn for other players.
- *The Caravan Escorts*: a caravan that an enemy unit attacks is not plundered, as `tradersUnplunderable` works today. The game measures trade range in turns of travel, so the text says "40% further", which is 4 of the 10 turns. The spec said "4 hexes further" until stage 1.
- *The Field Surgeons*: every hex that is not yours counts, unowned ground too.
- *The Edict of Thessalonica*: it stops pressure from every other religion on your towns, from every source. Your own religion is not changed. A seat with no religion gets the same protection.
- *The Palisades*: +10 on the town's city strength line.
- *The Work Gangs*: only workers gained while the card is seated.
- *A bought unit* (The Army Contractors): the mark is lasting. The movement reads the mark only while the card is seated.
- *Blood Brothers*: the chance comes from the game's own seeded random numbers.

**Doctrines**
- *The Pythagorean Brotherhood* counts from the day you take it, and not the buildings you already have. A building you already hold somewhere does not pay. A wonder is not a building here. A bought building counts. The science is a one-time grant.
- *The Academy of Gondishapur*: the first time per kind of empire building, from the day you take it. With no technology in research it does nothing.
- *The Peripatetic School*: an artist's act holds a Festival and a Symposium in each town. The burst of the Symposium uses the same rule as a scholar's act.
- *The Rites of Zhou*: a rite is complete when its ten turns end, and again for each ten turns more. A rite replaced early is not complete. A free reroll works on any hand. The capital's own rite pays both parts. A town with two rites counts each.
- *The Sogdian Colonies*: you hold one copy of each luxury that the foreign town has open, while it holds your trading post. The copies give happiness and the luxury's bonus, as an imported luxury does. A foreign town's owner loses nothing. The copies cannot be offered in a deal.
- *The Grand Canal*: a route between two towns of yours. One free route for each origin town.
- *Synoecism*: twice the growth surplus, as a +100% growth line. It stops while you hold seven towns or more.
- *The Temenos*: the hex costs as much faith as it would cost gold. The mark stays on the hex and is lost when another empire takes the hex. The price uses the same rule as gold, so the panel shows a second button beside the gold one.
- *The Choregia*: the price is the usual gold price for its production cost. The town still finishes it as a project, with its burst, its renown and its ten turns.
- *The Peregrini*: works count for cards that count wonders you hold. Laying a work is not "completing a wonder".
- *The Heqin*: the chair closes when the alliance ends. The card in it moves by the usual rule of `reseatCouncil`.
- *The New Rome*: each Order or Doctrine that pays for a culture building pays twice in the capital. The building's own yield does not double.
- *The Akritai*: a unit counts for the nearest of your towns within one hex, and for one town only. Combat and the capture of a town do not change.
- *The Legion Workshops*: a quarter of the unit's base strength, rounded down.
- *The Cursus Honorum*: the fourth card comes from the seat's own pool. If no commission is left, the hand has three cards.
- *The Magistri Militum*: the same offer that Commission: Clear the Frontier opens.
- *The Greek Fire*: the unit appears in the capital. Technologies you already know do not pay. A technology that unlocks two units gives both.
- *The Eanna*: "Towns with a Shrine" is the same test as The Gifts of the Faithful.
- *The Amphictyony* counts every quest completed in this game, those before the Doctrine too.
- *The Nestorian Missions*: the citizens at the turn the mission opens. Each mission pays once.

## Readings taken during the build

- **The Sogdian Colonies:** a copy is a loan. It gives the luxury's happiness and bonus only if you do not already hold that luxury. It cannot go in a deal, and "only you hold" does not count it. The copies stop in a war or a blockade.
- **The Academy of Gondishapur:** if no technology is in research, the empire building uses up its first time and gives nothing.
- **The Choregia:** a Festival bought with gold has no limit for each turn. The town still needs Code of Laws.
- **The Client Levies:** the 15 turns start again if the card leaves its chair. With no capital or no room, that unit is missed.
- **Pentecost:** it counts whole groups of 4 pressure.
- **The Scouts' Reports:** the camp shows on an unexplored hex, and the hex stays blank. Nothing in the simulation changes.
- **The Daughter Towns** does not pay the capital. **The Datini Ledgers** does not count rerolls. **The Bargain Tables** counts hired caravans.

## Not done

- The bots give no specific value to The Client Levies, The Proxenoi and The Scouts' Reports.
- `CLAUDE.md` does not list `Tile.boughtWithFaith` as a mutable tile field yet.
