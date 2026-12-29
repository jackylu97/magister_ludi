import { allyBy } from './pacts';
import { markAgeTally, settleCardPayouts } from './cardPayouts';
import { GREAT_WORK } from './greatWorkData';
import { greatWorkProjectError } from './greatWork';
import { greatWorkOpen } from './greatWorkGate';
import { addWagerCount } from './wagerMilestoneData';
/**
 * Research: what a player knows, what that lets them build, and what happens the
 * moment a technology lands.
 *
 * Pure logic over `GameState`, exactly like `cities.ts`. The `advanceResearch`
 * phase in `turn.ts` is one call into this module, the `chooseResearch` command
 * validates with `researchError` and then writes one field, and the tech screen
 * reads the same functions the reducer decides by — so a node the interface
 * offers is a node the reducer will accept, and a "~7 turns" the screen promises
 * is the arithmetic the turn pipeline will actually perform.
 *
 * The research model: progress is kept with the technology
 * --------------------------------------------------------
 * `Player.sciencePool` accumulates every turn exactly as it did in Milestone 3.
 * `Player.researching` names the tech that pool is aimed at, and since schema
 * 111 the pool *is that technology's bucket*: every other technology the empire
 * has ever put beakers into keeps its own in `Player.techProgress`. When the
 * pool covers the current tech's cost, `advanceResearch` pays it, banks the
 * tech, keeps the remainder as overflow and clears `researching` so the player
 * chooses again.
 *
 * Two consequences, both deliberate:
 *
 *   · **Switching keeps, and does not carry.** Changing your mind mid-research
 *     leaves the beakers with the node they were spent on and aims at the new
 *     one from whatever *it* had banked; come back and they are still there.
 *     Civ V and Civ VI read it this way and the user ruled for it (`docs/flags.md`
 *     (www), 2026-09-10: *"kept and not lost is what i was thinking too"*). The
 *     older reading — the pool follows the aim, so switching is free — made a
 *     beeline a suggestion rather than a commitment, which is the thing a
 *     *simultaneous-turn* game most needs a plan to be. Nothing is confiscated
 *     either way: the alternative to keeping was losing, and losing would punish
 *     a player for reacting to something another seat did inside the same turn
 *     window.
 *   · **Banking is real.** A player with no current research still accumulates,
 *     so forgetting to choose costs a decision, not a turn's science. Those
 *     beakers have no technology's name on them yet, so they join whatever is
 *     chosen next rather than being parked. The interface nags (see the tech
 *     screen); the simulation does not confiscate.
 *
 * An empire completes as many technologies in one settlement as its pool pays
 * for (the ruling of 2026-11-23, `docs/flags.md`). When a technology lands, the
 * next one in the research queue becomes the aim and the remainder pays toward
 * it at once. The chain stops when the pool cannot pay or the queue is empty.
 * With nothing aimed at, the remainder stays in the pool for the next choice.
 * See `settleResearchQueue`.
 *
 * The queue (playtest batch two)
 * ------------------------------
 * `researching` is still the aim and still the whole of the research model;
 * `Player.researchQueue` is only what stands **behind** it. `researchPlan` is
 * the two read as one list, and every function here that means "what this empire
 * is set to learn" asks that rather than the fields.
 *
 * The queue changes no arithmetic at all. Nothing is spent by planning, the pool
 * is still the current node's progress, and the overflow from a
 * completion still pays for whatever comes up next — the difference is only that
 * "whatever comes up next" can now have been decided in advance instead of
 * asked for at the top of a turn. Two writers touch the field, and between them
 * they are the invariant the End Turn blocker leans on (a non-empty queue always
 * has a head): `writeResearchPlan`, for the two commands, and
 * `promoteResearchQueue`, inside the one completion routine.
 *
 * Unlocks and auto-upgrade
 * ------------------------
 * Gating is one question — `isUnlocked` — asked by the reducer's production
 * validation and by the city panel's buildable list, so a button the panel
 * offers is a queue the reducer takes. The auto-upgrade rule (Entry V) runs in
 * the same breath as the unlock: when a tech completes, every existing unit
 * whose `upgradesTo` chain has just become available becomes the better unit in
 * place, keeping its id, its tile and its *fraction* of health — a warrior at
 * half health is a half-health swordsman, not a fresh one, because upgrading
 * must never be a way to heal.
 *
 * Pricing: a column *is* a cost (the user, 2026-09-02)
 * ----------------------------------------------------
 * **No cost in `data/techs.json` is hand-tuned any more.** A node's price is
 * read off one table indexed by its `techColumn`, so two technologies the chart
 * draws in the same column cost the same thing and the chart reads left to
 * right as a schedule. The table itself lives in `tech.test.ts`'s
 * `COLUMN_COSTS`, which is the witness that the data still agrees with it.
 *
 * Since Scientific batch S0 the row's `cost` is the first line of a price list
 * rather than the whole price. `explainTechCost` adds the cards' percentages,
 * and `foldTechCost` is the figure every reader charges and quotes. A
 * technology with no card on it costs exactly its column. Since batch DS9 a
 * charter technology does too: the charter premium it paid above its column is
 * gone (`docs/flags.md` item (hhhhhhh)).
 *
 * One fitted curve, 5 to 8000 (the user, 2026-09-09)
 * --------------------------------------------------
 * *"Could you fit a curve that fits roughly the shape, starting at 5 and ending
 * around 8000?"* (`docs/flags.md` item (hhh)). The ladder this replaces was four
 * rulings deep — a taper for the middle of it, an authored figure at each end,
 * the late seven scaled twice — and what the ruling asks for is the whole of it
 * re-fitted as **one curve through both endpoints**:
 *
 *     ln cost(n) = ln 5 + 0.8084·n − 0.01613·n²
 *
 * `n` is the chart column and the root is 0. It is a **log-quadratic**, fitted
 * least-squares to the user's own thirteen figures and pinned at cost(0) = 5 and
 * cost(12) = 8000, which means the *ratio* between two columns is itself a
 * decaying exponential — `e^(0.8084 − 0.01613·(2n + 1))`, 2.2× at the opening
 * and 1.55× at the close. So the shape the chart has always had survives the
 * re-fit (an exponential opening flattening toward the end); what changes is
 * that one line of arithmetic now produces the whole table instead of a formula
 * plus seven exceptions to it.
 *
 * `friendly` rounds the fit — to the nearest **1** below thirty, the nearest
 * **5** below three hundred, the nearest **10** below two thousand and the
 * nearest **50** above it — and the thirteen columns are
 *
 *     5 · 11 · 24 · 50 · 100 · 190 · 360 · 650 · 1150 · 1960 · 3250 · 5150 · 8000
 *
 * **Every column is the curve's**, and that is what the ruling buys back: there
 * is no authored figure left anywhere in the table and no column priced by a
 * different argument from its neighbours. Retuning the chart is re-fitting two
 * constants and re-rounding rather than editing seven rows and a pin — which is
 * why the formula and its rounding rule are written here and beside the table in
 * `docs/tech-tree.md`, so the next edit re-fits instead of retyping.
 *
 * The four ages now cost **269 / 1350 / 10440 / 56550** — 68609 for the whole
 * tree, of which 68604 is payable (column 0's nominal 5 is nobody's price). Æra
 * IV is more than four fifths of the chart, so the 2026-09-03 ruling that the
 * closing age is the game survives the re-fit intact. What does not survive is
 * the **cliff** the two scaling passes built at the Æra III → IV seam: it comes
 * down from 3.1× to 1.70×, the same size of step as every other column, so the
 * last age is dear because it sits at the far end of a curve rather than
 * because a multiplier was laid on top of it. Æra III is the age that moves
 * most (5940 → 10440, ×1.76), which is the arithmetic of the ask rather than a
 * second opinion about the middle game: a chart that climbs from 5 to 8000 in
 * twelve steps cannot be as flat through its middle as one that climbed to 2550.
 *
 * Batch TT2 (2026-11-11) removed Divine Right and moved Castellany from column
 * 10 to column 9, so Æra IV now costs 53300 and the whole tree 65359 (65354
 * payable). The table of column prices did not change.
 *
 * Measured, as every figure in this docblock is. On the leanest harness the
 * suite plays — the one-city seat of `endgame.slow.test.ts` — the Magnum Opus
 * opens on **t4833** against t2667 before the re-fit, and the scripted seat of
 * `beads.slow.test.ts` opens the Æra III table on t220 against t211: nine turns
 * at the front of the game, two thousand at the back, which is the shape of the
 * ruling read off the two ends of the suite.
 *
 * On the bot bench at t100 (eight seeds, sixteen seats) **technologies held is
 * the one reading that moves past a standard error**: 23.9 against 25.6, a fall
 * of 1.7 nodes a seat at two pooled SE. Cities, citizens, buildings and every
 * per-turn voice are inside one SE of where they were, which is the honest
 * reading of a ruling that left Æra I and Æra II within a beaker a rung: a
 * hundred turns is the opening and the opening did not move. What moved is what
 * a hundred turns *buys*, and even that only by the sixth column onward.
 *
 * Everything below this paragraph is the history of the tables this replaced; it
 * is kept because it is the record of what the science economy was measured to
 * bear, and every ladder above was tuned against exactly that.
 *
 * The late columns are authored above the taper (the user, 2026-09-03)
 * -------------------------------------------------------------------
 * "Technologies should keep the same scaling they had in age 1-2. Technologies
 * should be extremely expensive in age 4-5." So the ladder below is **no longer
 * the whole of the table**. Columns 0–5 — the whole of Æra I and Æra II — are
 * still the formula's own figures, untouched to the beaker, because the ruling
 * says in as many words that the scaling a player learns the game on is right.
 * Æra III's three columns lift a little over the taper (335/450/565 →
 * 400/540/680) and Æra IV's four lift hard (665/750/820/875 →
 * 1450/1700/1950/2200), which is roughly 2.3× the closing age.
 *
 * The four ages now cost **345 / 1665 / 7700 / 26000** — 35710 for the whole
 * tree, against 19725 for the tapered ladder that priced every column. Æra IV
 * alone is nearly three quarters of the chart, which is the ruling read
 * literally: the last age is the game, not its formality. The scripted empire's
 * closes move from 44 / 84 / 175 / 236 to **58 / 91 / 207 / 443**, and only the
 * last two of those are this ruling's doing — see the pin in
 * `tech.slow.test.ts`, which says what moved the other two.
 *
 * A late column is therefore a **ruling** rather than a value of the decay
 * constant, and retuning one is editing two numbers (the row's data and the
 * pin) rather than re-running a formula. The early columns keep the property
 * the formula gave them, and that is the point: the two halves of the chart are
 * priced by two different arguments on purpose.
 *
 * The first paid column is authored below it (the user, 2026-09-06)
 * -----------------------------------------------------------------
 * "The first column of technologies slightly cheaper" (`docs/flags.md`, rulings
 * of 2026-09-06 late, item x): column 1 — Fletching, Husbandry, Mining,
 * Pottery, the four nodes every empire buys first — is **10** rather than the
 * formula's 13. Nothing else moved: the root's nominal 5 stands, and columns 2
 * upward are still the figures they were.
 *
 * So the taper now has an authored figure at each end of it, and both are the
 * same kind of statement. The late columns say the last age is the game; this
 * one says the *first four purchases* are the tutorial, and three beakers each
 * is what a first empire needs off them to reach its second decision sooner. It
 * is deliberately small — the second playtest's verdict was that the science cut
 * had landed, so the opening is nudged rather than re-cut, and the lull the
 * proposal actually names (`docs/early-pacing.md` §1: the Æra I → II price step)
 * is left for a later reading.
 *
 * The four ages therefore cost **333 / 1665 / 7700 / 26000** — 35698 for the
 * whole tree.
 *
 * Re-anchored at 10 (the user, 2026-09-08)
 * ----------------------------------------
 * "Adjust the science tree costs according to the decreased cost from the first
 * tech … let's go with A for now" (`docs/flags.md`, item (vv)). The paragraph
 * above cut the first paid column and left the ladder standing on it: every
 * column from the second up was still the figure the *13* had produced, so the
 * chart had an anchor it no longer used. Reading A moves the whole of it.
 *
 * The formula's own columns are the same taper re-run from **cost(1) = 10** —
 * 30 · 69 · 135 · 225 become **23 · 53 · 105 · 175** — and the seven authored
 * late columns are scaled by the same 10/13 and rounded the same way: Æra III's
 * 400 · 540 · 680 become **310 · 415 · 525**, Æra IV's 1450 · 1700 · 1950 · 2200
 * become **1100 · 1300 · 1500 · 1700**. Scaling them rather than re-deriving
 * them is the point: a late column is a ruling about how dear the closing age
 * should feel *relative to the opening*, so when the opening moves the ruling
 * moves with it and the shape of the chart — the flat 2.3× first steps, the
 * decaying middle, the hard lift at the end — is untouched to the proportion.
 *
 * Reading B was the other half of the offer: re-run the formula's columns alone
 * and leave the authored ones where they were, which would have widened the
 * Æra II → III step to something like 5.6×. It is kept in the ruling as the
 * retune — its figures are the ones above this paragraph for columns 6–12 — so
 * choosing between them later is editing a column, not re-deriving a table.
 *
 * The four ages now cost **266 / 1295 / 5940 / 19900** — 27401 for the whole
 * tree, of which 27396 is payable (column 0's nominal 5 is nobody's price; the
 * ruling counts the tree without it). Æra IV is still nearly three quarters of
 * the chart, which is the earlier ruling surviving this one intact. The scripted
 * empire closes its ages on **67 / 119 / 374 / 752**, against 75 / 142 / 470 /
 * 950 for the same tree with the old ladder — every age eight to twenty per cent
 * sooner and the proportions between them untouched, which is what scaling the
 * whole chart rather than part of it buys. Measured, like every figure above it;
 * `tech.slow.test.ts`'s pin works the two causes apart.
 *
 * Æra IV ×1.5 (the user, 2026-09-09)
 * ----------------------------------
 * "Science costs for age 4 need to be scaled up significantly, does it follow
 * the exponential curve currently? if so it needs to be tuned up so that age 4
 * is ~50% more expensive" (`docs/flags.md` item (hhh), clause 1).
 *
 * **The question first: it is not an exponential.** A geometric ladder grows by
 * one constant ratio, and this one does not — the *ratio* itself decays (`r(n)
 * = 1 + 1.3 × 0.72 ^ max(0, n − 3)`), so the chart opens at 2.3× a step and
 * closes at about 1.09×. That is a **taper**: an exponential opening that flattens
 * into something nearly linear at the end. And the last seven columns are not
 * even the taper's — they are authored above it by the ruling of 2026-09-03 and
 * scaled with the anchor since. So Æra IV's own step was, before this ruling,
 * **1100 → 1300 → 1500 → 1700**: a *flat* +200 a column, 1.18× then 1.15× then
 * 1.13×, the flattest stretch of the whole chart. A closing age that costs a
 * fifth more a column than the one before it is what "not expensive enough"
 * looked like arithmetically.
 *
 * The ruling scales the four Æra IV columns by 3/2 — **1650 · 1950 · 2250 ·
 * 2550** — and touches nothing before them. Æra I–III are byte-identical, so
 * the opening a player learns the game on and the middle they earn their empire
 * in are exactly where the last ruling left them; this is a statement about the
 * *closing* age alone. Each figure is already `friendly`-rounded (a multiple of
 * fifty above a thousand), so the rounding rule changes nothing and the ×1.5 is
 * exact — which also means the step *inside* the age keeps its shape: a flat
 * lift a column (+200 becomes +300) at the same 1.18/1.15/1.13, the whole age
 * raised rather than re-curved. Steepening the step inside Æra IV is a
 * different ruling and would be four different numbers.
 *
 * The four ages now cost **266 / 1295 / 5940 / 29850** — 37351 for the whole
 * tree, of which 37346 is payable. Æra IV is four fifths of the chart, against
 * roughly three quarters before; the Æra III → IV step at the seam widens from
 * 2.1× to 3.1×, which is the "significantly" the ruling asks for read as the
 * one place a player feels it. Measured on the leanest harness the suite plays
 * — the one-city seat of `endgame.slow.test.ts` — the Magnum Opus opens on
 * **t2667** against t2169 before the ruling: a tenth added to the whole chart at
 * the *end* of it costs a lone capital about a quarter of its remaining game.
 *
 * (Superseded the same day by the fitted curve above, which re-prices every
 * column rather than four of them.)
 *
 *     cost(1) = 13
 *     cost(n) = friendly(cost(n - 1) × r(n))
 *     r(n)    = 1 + 1.3 × 0.72 ^ max(0, n - 3)
 *
 * `friendly` **as this table used it** rounds to the nearest 1 below a hundred,
 * the nearest 5 below a thousand and the nearest 50 above; the fitted curve at
 * the top of this docblock rounds on its own four bands, which are stated
 * there. Two rules, two tables, and nothing reads either at runtime — the
 * columns are figures in a list. The first two steps are flat at 2.3×,
 * which is the user's own anchor (13 → 30 → 69, "and on and on"), and the ratio
 * then decays geometrically toward 1, reaching 1.09 by the last column. **Tree
 * revision 4 (2026-09-02) shortened the chart from fourteen columns to twelve**,
 * and the ladder was *truncated* rather than re-fitted — the formula is
 * unchanged, so every column keeps the price it already carried and the top two
 * figures (875, 920) simply fall off the end, exactly as 950 fell off it when
 * (Revision 4.1, 2026-09-03: the arrow revision deepened the late game and
 * the chart is fourteen columns again — 875 and 920 back on the end of the
 * same table; tree 18980, ages 345/1890/7865/8880.)
 * the anchor moved. The twelve figures are
 *
 *     5 · 13 · 30 · 69 · 135 · 225 · 335 · 450 · 565 · 665 · 750 · 820
 *
 * Truncation rather than a re-fit is the ruling that keeps the taper honest: the
 * decay is a statement about how fast a *step* should grow, and re-fitting the
 * same fourteen figures into twelve columns would silently steepen every one of
 * them because the chart got shorter. A thirteenth column, if Æra V ever adds
 * one, takes 875 back off the formula without anything else moving.
 *
 * **The first tier is the first *paid* tier — the root is not a tier** (the
 * user, 2026-09-02). The table above used to be anchored one column to the
 * left, with cost(0) = 13 at the root; but column 0 holds Agriculture alone and
 * Agriculture is pre-granted (`RULES.research.startingTechs`), so that anchor
 * priced the first tier a player ever *buys* — Fletching, Mining, Earthenware,
 * Husbandry — at 30 rather than 13, and the whole ladder stood one rung too
 * high. The formula therefore re-anchors at column **1**, every column takes
 * the price the column before it used to carry, and the old top figure of 950
 * falls off the end. The ruling is a shift, not a retune: 13 → 30 → 69 is still
 * the user's 2.3× opening, it just starts where the spending starts.
 *
 * Column 0's **5** is nominal and is never paid by anybody. It exists so that
 * "costs rise along every edge" stays an honest pin (a root priced at or above
 * its children would make the monotone claim a lie rather than an untested
 * invariant); no seat ever spends it, because the only node in that column is
 * in every empire's hand on turn one.
 *
 * The shift priced the four ages at **384 / 2310 / 9435 / 10415** — 22544 for
 * the whole tree, against 26089 for the one-column-higher ladder and 20354 for
 * the hand-tuned table before that.
 *
 * **Tree revision 4 re-prices them again, and only by re-shaping the graph**
 * (the user's own redraw, 2026-09-02). Nothing about the ladder moved; what
 * moved is which column each node sits in, because almost every prerequisite
 * did. The four ages now cost **345 / 1890 / 7650 / 8035** — 17920 for the whole
 * tree — and the populations are 1·4·5·2 / 4·6 / 6·5·6 / 5·3·3 across twelve
 * columns. Æra III is the age that grew (seventeen nodes over three columns),
 * and Æra IV shrank to eleven over three; the two late ages together are a fifth
 * cheaper than they were, which is the whole of why the finale arrives.
 *
 * The shape of the change from the hand-tuned table is still the point rather
 * than the total: Æra I costs more than twice what it did, Æra II nearly twice,
 * and the two late ages are within a fifth of where they were. So the opening is
 * a real ramp instead of four techs a player sweeps before their second city.
 * The scripted empire's closes move from 34 / 71 / 177 / 265 (hand-tuned)
 * through 74 / 128 / 252 / 334 (the mis-anchored ladder) and 46 / 91 / 200 / 273
 * (the re-anchored one) to **the figures pinned in `tech.slow.test.ts`** for the
 * revision-4 tree — measured, as every one of these was.
 *
 * **The taper is decaying rather than linear, and that was a measurement.** A
 * linear taper from 2.3 to 1.5 over the thirteen steps — the shape this pass
 * was briefed with — ends at 48350 and prices the tree at 490931; played out on
 * `tech.slow.test.ts`'s own harness that empire researched **43 of the 50 nodes
 * in two thousand turns** and never reached Æra IV, because this science
 * economy tops out in the low hundreds of beakers a turn. Fourteen columns of
 * compounding cannot stay inside that budget at a ratio that is still 1.5 at
 * the end; a decaying one holds the anchors the linear one was chosen for and
 * lands the tree where the economy can pay for it. Making the game harder or
 * easier is one number: 0.72 → 0.75 prices the tree at 33779, 0.70 at 21994.
 *
 * Retuning it is therefore not a pass over fifty rows. It is that one decay
 * constant, re-run over `techColumn`, and the shape of the tree is untouched.
 *
 * Pacing (Quick speed, standard map, the science economy exactly as it stands)
 * ---------------------------------------------------------------------------
 * The ages cost 169 / 1655 / 4420 beakers; the two starting techs are free, so a
 * whole game pays 6229. Those figures are *measured*, not guessed. The science
 * economy is pop-based, so it is really a measurement of how fast the empire
 * gets its cities: a scripted empire — `test/tech.test.ts`'s harness, which
 * founds five cities and always builds what it can — banks roughly 120 beakers
 * by turn 40, 1400 by turn 90 and 3800 by turn 130. Against that curve the three
 * ages close on turns 42, 90 and 132.
 *
 * The three ages are scaled *differently* on purpose: early science is a single
 * city of one or two citizens, so an age-I node priced off the late curve would
 * stall the opening for twenty turns, while age III has to grow more slowly than
 * the beakers a five-city empire is banking or the finale drags — Entry V's "the
 * endgame accelerates", read off the measured curve rather than assumed.
 *
 * Within each age the table is a *scale*: if growth, settler cost or science per
 * pop are retuned, multiply `cost` across `data/techs.json` by the change in
 * beakers-per-game and the shape survives untouched. That is exactly what the
 * escalating-settler pass did (×0.50 / ×0.85 / ×0.95 by age, holding the same
 * three closing turns): settlers went from 12 flat hammers to 20 + 8 per settler
 * already built, the scripted empire's five cities now arrive on turns
 * 1/19/28/40/50 rather than 1/17/20/24/28, and twenty turns of citizens the
 * empire no longer has by turn 40 is twenty turns of beakers it no longer banks.
 * Expansion is the science economy; pricing expansion re-prices the tree.
 *
 * **The later ages were scaled up on 2026-08-28** (user, playtest: "science
 * costs need to scale harder"): Age II ×1.3 and Age III ×1.8, each cost rounded
 * to the nearest five, Age I untouched. That is the paragraph above used
 * deliberately rather than as a repair — the *shape* inside each age is
 * preserved exactly, and only the band each age sits in moved. The three ages
 * now cost 169 / 1655 / 4420 against 169 / 1272 / 2456, and the scripted
 * empire's closes went 32 / 62 / 97 → 30 / 67 / 122 (Age I *earlier*, because
 * the growth curve came down in the same pass and science here is pop-based).
 * The point of the change is the finale: an age III that used to be swept in
 * thirty-five turns is now sixty, so the last age is a stretch of the game
 * rather than a formality.
 */

import { type BuildingId, buildingDef, isBuildingId, isWonder } from './buildingData';
import {
  type QueueReplacement,
  canSpareAnyOf,
  controlsAnyOf,
  emptyCityYields,
  isCoastalCity,
  payOccasionRiders,
  refreshCityDerived,
  resourceCopies,
  settleGrowthWindfall,
  settleProductionWindfall,
  turnsToFill,
  type CityYields,
  stampProjectEffect,
} from './cities';
import {
  foldCity,
} from './yields/town';
import type { Tile } from './map';
import {
  CITY_YIELD_KEYS,
  type ResourceId,
  resourceDef,
  resourceIsVisibleTo,
} from './resourceData';
import { improvementDef } from './improvementData';
import { payImmediateGrants } from './cities';
// The figure's own sheet, a leaf (`leaderData.ts`'s docblock), so the unique's
// gate below costs this module no edge it did not already have.
import { leaderOpensBuilding, leaderOpensUnit, seatName } from './leaderData';

/**
 * **Has this empire reached this column of the chart?** — the gate a row the
 * tree does not name is opened by (batch L6a).
 *
 * Every ordinary row is opened by a node, and a node is a *position* on the
 * chart. A figure's unique has no node: it is opened by the figure, and what
 * dates it is its own `column`, which is already the field that **prices** it
 * (`docs/production-costs.md` — "a column IS a price"). Without this, a row the
 * tree never names would be buildable from turn one for the seat whose sheet
 * holds it, which would put an Æra IV lance in the opening build list.
 *
 * "Reached" is read off the seat's own research and nothing else: it has learnt
 * something standing at this column or deeper. A column rather than an age,
 * deliberately — the second cut retired every per-age mechanism it had, and a
 * column is the finer statement of the same fact. Column 1 is the root's and is
 * reached by every empire that has researched anything at all.
 */
function columnReached(state: GameState, playerId: number, column: number): boolean {
  if (column <= 1) return true;
  const player = playerById(state, playerId);
  if (!player) return false;
  for (const id of player.techsResearched) {
    // A charter technology dates nothing (reading 1): it sits one column past
    // its parent, and a seat that drafted it would otherwise reach a unique's
    // column one step early by a path no other seat may take.
    if (isCharterTech(id)) continue;
    if (techColumn(id) >= column) return true;
  }
  return false;
}
import { RULES } from './rulesData';
import type { CityScope, FirstKind } from './statecraftData';
// Value imports from two runtime leaves (the JSON tables and their readers):
// the charter gate asks the card rows which technologies a charter opens, and
// the ability fold asks the rite table which ability a chartered rite is.
import { DOCTRINE_IDS, doctrineDef, isOrderId } from './statecraftData';
import { riteAbility } from './religionData';
import {
  cardHoldingRule,
  secondBuildingCopyOpen,
  cardLimitLifts,
  cardResearchGoldPerScience,
  cardRulePercent,
  cardUnlockScopes,
  cardUnlocksBuilding,
  cardUnlocksUnit,
  charterOpensUnit,
  cityScopeAdmits,
  payWindfallGrants,
  spendableGold,
  windfallPayout,
  townsUnderRule,
} from './statecraft/evaluator';
import {
  cityScopeWords,
  // The article rule, borrowed rather than rewritten: "needs **a** Library" and
  // "in **an** Altar" must agree, and a second vowel test in this file is
  // exactly how the two would come apart. See `indefinite`.
  indefinite,
  stripRefs,
} from './statecraft/describers';
import { recordScalingOccasion, settleCultureWindfall } from './statecraft/draft';
import { cardBehaviorRule, faithPaysForGold } from './statecraft/evaluator';
// Scientific batch S9, from the evaluator for the same reason: the piece's
// own rules on an upgrade (The Field Refits, The Model Army), and the figures
// of the Opus and prototype rules.
import {
  cardBehaviorRuleFor,
  cardUpgradeStrength,
  cardClosedBookTurns,
  cardOpusEarlyPercent,
  cardPrototypePercent,
  collectionHoldsRule,
} from './statecraft/evaluator';
// Scientific batch S6, from the evaluator for the same reason: how many times
// the Orders count a technology (The Age of Reason), and whether a payout
// holds anything at all.
import { techCountsFor, windfallPayoutIsEmpty } from './statecraft/evaluator';
// Batch DT8, for the same reason: The Court of Rudolf II's lines on a price.
import { alliancePayTimes, cardPartnerScience, cardTechPriceLines } from './statecraft/evaluator';
import {
  type City,
  type GameState,
  type Player,
  type QueueKind,
  type Unit,
  aimResearchAt,
  bankTowardTech,
  bankedTowardTech,
  buyWithFaith,
  buyWithGold,
  cityById,
  cityReligion,
  frontKey,
  reaimProduction,
  clearTechProgress,
  markFirst,
  playerById,
  allTurnsEnded,
  realPlayers,
  wonderClaim,
} from './state';
import {
  type AbilityId,
  ALL_TECH_IDS,
  CHARTER_TECH_IDS,
  BUILDING_UNLOCK_TECH,
  type TechId,
  LAST_TECH_AGE,
  PROJECT_UNLOCK_TECH,
  UNIT_UNLOCK_TECH,
  highestAge,
  isCharterTech,
  isTechId,
  techColumn,
  techDef,
  compareResearchOrder,
  techsGrant,
  traitsReaching,
} from './techData';
import { awardOccasion } from './triumphs';
import { BEAD_RULES } from './beadData';
import { awardBeadGrant } from './beads';
import { isProjectId, projectDef } from './projectData';
import {
  type UnitTypeId,
  isNaval,
  isUnitTypeId,
  requiredResourcesOf,
  unitDef,
  unitHp,
  unitMaxHp,
} from './unitData';
import { bumpEconomy } from './slate';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from './resourceEffects';
// The gap (Scientific batch S3, The Translation Movement). A leaf, so no cycle.
import { techGap } from './rivals';

const RESEARCH = RULES.research;

// --- what a player knows ----------------------------------------------------

/** Has this player researched this technology? */
export function hasTech(state: GameState, playerId: number, techId: TechId): boolean {
  const player = playerById(state, playerId);
  if (!player) return false;
  return player.techsResearched.includes(techId);
}

/**
 * Does this player hold the verb `ability` names?
 *
 * `hasTech`'s sibling, and the one every surface that is *not* the movement
 * evaluator asks: the unit sheet greying an order, the tech card saying what
 * Sailing hands over. It is `techsGrant` with a player looked up, because the
 * gate itself is a fact about the tree and belongs in `techData.ts` (see that
 * function for why `pathfind.ts` cannot come through here).
 *
 * **And a second clause, since B1: the empire's own law may open the same
 * door.** The Muses' Call says *"great people may be called before the
 * technology that opens them"*, and the great-person gate is an ability — so
 * the honest place for the card is beside the tree rather than at the one seam
 * that happens to read the gate today. The ability union is a list of *verbs*
 * precisely so that a rule can ask "may this empire do that" without knowing
 * which node teaches it; a Doctrine asking the same question is asking the same
 * question, and the answer belongs in the same function.
 *
 * That makes this the **one reader** of `cardGrantsAbility`
 * (`statecraft/evaluator.ts`) and the one place the two answers are folded. A
 * seam that asked `techsGrant` directly would be a gate the cards cannot open,
 * which is exactly what `renown.ts` and the renown card in the top bar were
 * before this pass — both come through here now.
 */
export function hasAbility(state: GameState, playerId: number, ability: AbilityId): boolean {
  const player = playerById(state, playerId);
  if (!player) return false;
  if (techsGrant(player.techsResearched, ability)) return true;
  // **A chartered rite is known** (the decks rework, D1a; `CharterSpec`): the
  // seat's `charteredRites` is read through each rite's own ability id, so a
  // rite a charter opened is known on exactly the terms a technology's rite is
  // — the third clause of the one fold, beside the tree and the cards.
  for (const rite of player.charteredRites) {
    if (riteAbility(rite) === ability) return true;
  }
  return false;
}

/**
 * Has **anybody in the world** completed this technology?
 *
 * The world's half of `hasTech`, and the only reading of
 * `BuildingDef.worldUnlockTech`. It is a sweep of `realPlayers` — the wild keeps
 * no research and wins nothing — and it is **derived every time it is asked**
 * rather than stored: a flag saying "the Opus is open" would be a second answer
 * to a question the technology lists already answer, and a second answer is how
 * a loaded save comes to disagree with the board it was loaded from.
 *
 * Availability that a *rival* opens is new, and it only ever moves one way (a
 * technology is never un-researched), so it keeps `isUnlocked`'s promise that
 * availability never goes backwards.
 *
 * **Not the world's clock**, and the distinction survived batch G1 deliberately
 * (`docs/wager.md` §1: the clock "does not move the Opus door"). This asks *has
 * anybody anywhere reached this node* — a first-seat reading, and the right one
 * for a finish line that "announces itself to all contestants at once".
 * `worldClock.ts` asks what age the world is **in**, which is the mean and is
 * the calendar's business alone: the deed tables, the age-entry moments and the
 * wager. Two questions with two answers; a row that wants the door asks this
 * one, a table that wants the age asks that one.
 */
export function worldTechReached(state: GameState, tech: TechId): boolean {
  for (const player of realPlayers(state)) {
    if (player.techsResearched.includes(tech)) return true;
  }
  return false;
}

/**
 * Is the Magnum Opus open to the world yet?
 *
 * A **named reading of the marker**, never of a name: the row is whichever one
 * carries `BuildingDef.endsTheGame`, exactly as nothing in `src/sim/` compares a
 * unit type against `"augur"`. Answers `false` when no row is the finish line at
 * all, which is the honest reading of a table that has not shipped one.
 *
 * Its two readers are surfaces rather than rules — the beads screen's status
 * line and the one announcement the reducer rides out (`CommandResult
 * .opusOpened`) — because the *rule* is `isUnlocked`'s and is asked of the row.
 */
/** Compatibility name for callers being migrated to the Great Work. */
export function opusOpen(state: GameState): boolean { return greatWorkOpen(state); }

/** Are every one of a technology's prerequisites already in hand? */
export function prereqsMet(state: GameState, playerId: number, techId: TechId): boolean {
  return techDef(techId).prereqs.every((prereq) => hasTech(state, playerId, prereq));
}

/**
 * May this player build this unit type / building yet?
 *
 * The single source of truth for availability, in the spirit of
 * `foundingErrorAt`: the `setCityProduction` validation and the city panel's
 * buildable list both ask *this*, so a disabled button and a rejected command
 * cannot drift apart. Content no tech names is available from turn one (see the
 * `techData.ts` docblock), which is what makes the gate additive rather than a
 * second place every new unit has to be registered.
 *
 * **Two cards open rows the world has not reached yet** (Scientific batch S9).
 * The Prototype Works opens the rows of the technology this empire is
 * researching (`prototypeArm`), and The Foundation Stone opens the Magnum Opus
 * before any empire knows its technology (`opusDoorOpen`). The first makes
 * this answer able to go backwards, because research moves on, so the upgrade
 * walk asks `unlockedFor` without that arm.
 */
export function isUnlocked(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  /**
   * The town the row is asked for (Scientific batch S8, The Forward Plans).
   * Only a card that opens a building in some towns reads it: with a town in
   * hand the card is asked of that town, and with none it is asked of every
   * town the empire holds, so the build list shows the row while any town
   * qualifies. `buildError` hands its town in.
   */
  city?: City,
): boolean {
  return unlockedFor(state, playerId, kind, id, city, true);
}

/**
 * **The row of the current research, opened by The Prototype Works**
 * (Scientific batch S9; the triage's reading 48): a building or a unit whose
 * gating technology is the one `Player.researching` names, never a wonder,
 * never a project, while the empire's law holds the `prototypes` rule.
 */
function prototypeArm(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  gate: TechId,
): boolean {
  if (kind === 'project') return false;
  if (kind === 'building' && isBuildingId(id) && isWonder(id)) return false;
  if (playerById(state, playerId)?.researching !== gate) return false;
  return cardPrototypePercent(state, playerId) !== null;
}

/**
 * **The Foundation Stone's door** (Scientific batch S9; the triage's reading
 * 49): the empire's law holds the `opusEarly` rule, and it has banked at least
 * the row's share of the folded cost of the technology that opens the Opus
 * toward it (`bankedTowardTech`). Only the row that ends the game.
 */
function opusDoorOpen(state: GameState, playerId: number, id: BuildingId): boolean {
  const def = buildingDef(id);
  const world = def.worldUnlockTech;
  if (def.endsTheGame !== true || world === undefined) return false;
  const share = cardOpusEarlyPercent(state, playerId);
  if (share === null) return false;
  const player = playerById(state, playerId);
  if (!player) return false;
  const cost = foldTechCost(explainTechCost(state, player, world));
  return bankedTowardTech(player, world) * 100 >= cost * share;
}

/**
 * **`isUnlocked`, with or without The Prototype Works' arm.** The one body of
 * the availability question. `prototypes` is false only for the readings that
 * must not move when research does: the upgrade walk, and the two questions
 * below that ask whether a row is open by any other way.
 */
function unlockedFor(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  city: City | undefined,
  prototypes: boolean,
): boolean {
  // **A row a card opens is asked of the cards**, before the tree, because it
  // has no gate in the tree to be asked about: a building no technology names is
  // otherwise available from turn one, which is the right default for content
  // and exactly wrong for content a doctrine is meant to hand over (the Gilded
  // Hall). One clause of the one availability question rather than a second gate
  // beside it — see `BuildingDef.unlockedByCard`.
  // The roster's half of the same clause (batch B2): the Knights Templar are a
  // row no node names, handed over by an enhancer belief. Read exactly as the
  // building's is, and it falls through to the tree the same way — a card is a
  // way in **early**, never in place of a gate the tree happens to carry.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).unlockedByCard === true) {
    // **A charter's unit** (`CharterSpec.unlocks.unit`, Numidian Cavalry): the
    // seat's collection holds the charter, and the unit then arrives when its
    // column is reached, as a leader's unique does, so the charter opens the
    // row without skipping the age it belongs to.
    if (charterOpensUnit(state, playerId, id)) {
      return columnReached(state, playerId, unitDef(id).column ?? 1);
    }
    if (cardUnlocksUnit(state, playerId, id)) return true;
    if (gatingTech(kind, id) === null) return false;
  }
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).unlockedByCard === true) {
    // A row that needs a technology as well (`BuildingDef.cardTech`) waits for it.
    if (cardUnlocksBuilding(state, playerId, id, city)) {
      const needs = buildingDef(id).cardTech;
      return needs === undefined || hasTech(state, playerId, needs);
    }
    // **A card stands in front of the tree's gate, never in place of it**
    // (2026-09-04): should a row ever be named by a node *and* handed over by a
    // card, the card is a way in **early** and the node still opens it in its
    // own age, so unslotting the card leaves the ordinary gate exactly where it
    // was. No row stands in both places today.
    // A row no node names at all — the Gilded Hall, the charters' eleven — has
    // nothing to fall through to and is shut, the clause as originally written.
    if (gatingTech(kind, id) === null) return false;
  }
  // **A placed row is never available**, to anybody, ever: a relic has no gate
  // in the tree, no card that hands it over and no bank that sells it — it
  // arrives by an act (`BuildingDef.placed`). Asked here rather than left to
  // fall through the tree's silence for `unlockedByCard`'s stated reason: a
  // building no technology names is otherwise buildable from turn one.
  // **A row a figure opens is asked of the figure, and then of the tree** (batch
  // L2a; re-aimed at the second cut in L6a, `docs/flags.md` (xxxx)).
  //
  // Two questions and *both* must answer yes, which is the whole of the second
  // cut's unlock rule: the seat's sheet has to name this row, and the row's own
  // technology has to have come. A unique is not an age-gated grant and not a
  // card — it is an ordinary row of the roster that one figure alone may raise,
  // and it arrives when its technology does, exactly as a swordsman does. So
  // there is no age machinery here and none anywhere else.
  //
  // A row **nobody** names is a bench: `leaderOpensUnit` answers `false` for
  // every seat, so the Tambo and the Qollqa and the rest of the first cut's
  // pieces keep their rules and their prices and wait for a figure to claim
  // them. That is why the refusal is `return false` rather than a fall through
  // to the tree — the tree's silence about these rows would otherwise read as
  // "buildable from turn one", which is the same trap `unlockedByCard` avoids
  // one clause up.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).unlockedByLeader === true) {
    const seat = playerById(state, playerId);
    if (!leaderOpensUnit(seat?.leader, id)) return false;
    if (gatingTech(kind, id) === null) {
      return columnReached(state, playerId, unitDef(id).column ?? 1);
    }
  }
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).unlockedByLeader === true) {
    const seat = playerById(state, playerId);
    if (!leaderOpensBuilding(seat?.leader, id)) return false;
    if (gatingTech(kind, id) === null) {
      return columnReached(state, playerId, buildingDef(id).column ?? 1);
    }
  }
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).placed === true) return false;
  // **A row the *world* opens is asked of the world** (Entry LVIII, the finish
  // line). The Magnum Opus has no gate in the tree — no node names it — so
  // without this it would be buildable from turn one, `unlockedByCard`'s failure
  // exactly one clause up. What opens it is any empire anywhere reaching the
  // closing technology, which is the whole of "the finish line announces itself
  // to all contestants at once": a seat that has not researched Alchemy itself
  // may still raise the Opus.
  //
  // **The Foundation Stone opens it to one empire early** (Scientific batch
  // S9): see `opusDoorOpen`.
  if (kind === 'building' && isBuildingId(id)) {
    const world = buildingDef(id).worldUnlockTech;
    if (world !== undefined && !worldTechReached(state, world) && !opusDoorOpen(state, playerId, id)) {
      return false;
    }
  }
  const gate = gatingTech(kind, id);
  // Retired buildings can still have an explicit unlock in older games.
  // Removing their technology must not give everyone access from turn one.
  if (gate === null) return !(kind === 'building' && isBuildingId(id) && buildingDef(id).retired === true);
  if (hasTech(state, playerId, gate)) return true;
  // The Prototype Works (Scientific batch S9): the rows of the current
  // research, last, so every gate above still refuses first.
  return prototypes && prototypeArm(state, playerId, kind, id, gate);
}

/**
 * **This row is priced as a prototype** (Scientific batch S9, The Prototype
 * Works; the triage's reading 48): the empire's law holds the `prototypes`
 * rule, the row is a building or a unit and not a wonder, its technology is
 * not known yet, and nothing but the card opens it. Research moving on does
 * not change the answer, so a row queued under the card keeps its price.
 * `explainBuildingCost` and `explainUnitCost` (`cities.ts`) add the card's
 * line when this is true.
 *
 * A row a different card opens early (the University under The Forward Plans,
 * in a town that card reaches) is not a prototype and costs what it always
 * did.
 */
export function prototypePriced(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  city?: City,
): boolean {
  if (kind === 'project') return false;
  if (kind === 'building' && isBuildingId(id) && isWonder(id)) return false;
  const gate = gatingTech(kind, id);
  if (gate === null || hasTech(state, playerId, gate)) return false;
  if (cardPrototypePercent(state, playerId) === null) return false;
  return !unlockedFor(state, playerId, kind, id, city, false);
}

/**
 * **The technology a queued row waits for before it may finish**, or `null`
 * (Scientific batch S9). Asked by the completion (`planQueueItem` and
 * `payableUnitAt`, `cities.ts`), so the row keeps its place and its hammers and
 * simply does not complete. Two holds, each only for a seat whose collection
 * holds the card that could have queued the row (`collectionHoldsRule`), so a
 * seat that never drafted either card is never held:
 *
 *   - **a row whose technology is not known and that nothing opens now**,
 *     under The Prototype Works: a prototype whose research moved on, or whose
 *     card has left its chair (the triage's reading 48). It finishes once the
 *     technology is known;
 *   - **the Magnum Opus**, under The Foundation Stone: while no empire knows
 *     the technology that opens it, or while the card is seated and this
 *     empire does not know that technology itself (reading 49: "it cannot be
 *     finished until you know Alchemy").
 */
export function completionHeldFor(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  city?: City,
): TechId | null {
  if (kind === 'project') return null;
  if (kind === 'building' && isBuildingId(id)) {
    const def = buildingDef(id);
    const world = def.worldUnlockTech;
    if (
      def.endsTheGame === true &&
      world !== undefined &&
      !hasTech(state, playerId, world) &&
      collectionHoldsRule(state, playerId, 'opusEarly')
    ) {
      if (!worldTechReached(state, world) || cardOpusEarlyPercent(state, playerId) !== null) return world;
    }
  }
  const gate = gatingTech(kind, id);
  if (gate === null || hasTech(state, playerId, gate)) return null;
  if (!collectionHoldsRule(state, playerId, 'prototypes')) return null;
  return unlockedFor(state, playerId, kind, id, city, true) ? null : gate;
}

/**
 * **Writes The Closed Book's record** (Scientific batch S9; the triage's
 * reading 50), when `tech` is the technology that opens the Magnum Opus, this
 * empire has just completed it before any other empire (the caller has marked
 * the world first), and its law holds the `closedBook` rule now. The turns
 * start on this turn. A record already written is kept: a world first is
 * marked once, so a second writer cannot arise.
 */
function closeTheBook(state: GameState, player: Player, tech: TechId): void {
  if (state.closedBook !== undefined) return;
  if (tech !== GREAT_WORK.openingTech) return;
  const turns = cardClosedBookTurns(state, player.id);
  if (turns === null || turns <= 0) return;
  state.closedBook = { playerId: player.id, turn: state.turn, until: state.turn + turns };
}

/**
 * The technology that gates a queue item, or `null` when nothing does.
 *
 * One lookup per kind and `isUnlocked` is now this plus `hasTech`, which is
 * what keeps "what gates this" and "may I build this" from being two tables
 * that can disagree about a third kind of row.
 */
export function gatingTech(kind: QueueKind, id: string): TechId | null {
  if (kind === 'unit') return (isUnitTypeId(id) && UNIT_UNLOCK_TECH.get(id)) || null;
  if (kind === 'project') return (isProjectId(id) && PROJECT_UNLOCK_TECH.get(id)) || null;
  return (isBuildingId(id) && BUILDING_UNLOCK_TECH.get(id)) || null;
}

/** The display name of a queue item's id, or the raw id if it is unknown. */
function itemName(kind: QueueKind, id: string): string {
  if (kind === 'unit') return isUnitTypeId(id) ? unitDef(id).name : id;
  if (kind === 'project') return isProjectId(id) ? projectDef(id).name : id;
  return isBuildingId(id) ? buildingDef(id).name : id;
}

/**
 * A building's name with the article a sentence wants in front of it: "a
 * Library", "an Armoury", "a University" (the row's own `article` where the
 * vowel rule gets it wrong), and the name alone when it already carries its
 * own, so a refusal never reads "wants a The Alchemical Society". Words only:
 * nothing decides anything by it.
 */
function buildingWithArticle(id: BuildingId): string {
  const def = buildingDef(id);
  if (/^the /i.test(def.name)) return def.name;
  return `${def.article ?? indefinite(def.name)} ${def.name}`;
}

/**
 * What a site requirement asks for, **named as a place** — "a harbour", "a
 * mountain within reach" — rather than as the flag that encodes it.
 *
 * `scopeWords` (`statecraft.ts`) is the sibling that reads a scope inside a
 * sentence about *where an effect lands*, and it says "every coastal city",
 * which is the wrong half of the sentence here: this one completes "The Colossus
 * wants …". A player told "requires coastal" has been told the name of a field.
 *
 * A composite names each of its parts, which is the only reading that stays
 * honest when a future row asks for two things at once.
 */
function siteWords(site: CityScope): string {
  switch (site.test) {
    case 'coastal':
      return 'a harbour';
    case 'freshwater':
      return 'fresh water';
    case 'mountainAdjacent':
      return 'a mountain within reach';
    case 'capital':
    case 'trueCapital':
      // The Assembly Hall's. Named as the *place* like every arm here, so the
      // refusal reads "wants the seat of your government; Lagash is not it"
      // rather than naming a flag.
      return 'the seat of your government';
    case 'onTerrain':
      return `${site.terrain} to stand on`;
    case 'terrainBeside':
      // Petra's. Named as the place the refusal completes — "wants desert to
      // stand on or beside; Lagash has none" — which says both halves of the
      // rule in the order a player would check them.
      return `${site.terrain} to stand on or beside`;
    case 'holding':
      return `${site.resources.map((id) => resourceDef(id).name).join(' or ')}`;
    case 'holdingCategory':
      return `an improved ${site.category} resource`;
    case 'populationAtLeast':
      return `a population of ${site.value}`;
    case 'hasBuilding':
      return buildingWithArticle(site.building);
    case 'all':
      return site.of.map((inner) => siteWords(inner)).join(' and ');
    case 'any':
      // The refusal reads "the Stable wants a pasture or a camp; Lagash has
      // none", which is both halves of the rule in the order a player checks
      // them — the composite's own word, exactly as `all`'s is.
      return site.of.map((inner) => siteWords(inner)).join(' or ');
    case 'hasImprovement':
      // Named as the *place* like every arm here: what the town wants is the
      // work standing somewhere inside its borders.
      return `${indefinite(improvementDef(site.improvement).name)} ${improvementDef(
        site.improvement,
      ).name.toLowerCase()} inside its borders`;
    default:
      // Every other scope is a fact about the *empire's* arrangement rather than
      // about the ground — a capital, a conquest, a frontier — and no row asks
      // for one as a site. The honest fallback is the scope's own word.
      return `a ${site.test} site`;
  }
}

/**
 * The strategic resources a queue item accepts — **any one of them will do** —
 * and an empty list when it needs none.
 *
 * Buildings and projects never need one today; the signature takes the kind
 * anyway so the gate below can ask one question about all three, and so the day
 * a stable needs horses this is the only line that changes.
 *
 * A list rather than one id since batch R1, because a row may name a pair (see
 * `UnitDef.requiresResource`). Every caller reads the list form, so a row that
 * grows a second id changes no code.
 */
export function requiredResource(kind: QueueKind, id: string): readonly ResourceId[] {
  if (kind !== 'unit' || !isUnitTypeId(id)) return NO_REQUIRED_RESOURCES;
  return requiredResourcesOf(unitDef(id));
}

/** Shared so the common answer allocates nothing. */
const NO_REQUIRED_RESOURCES: readonly ResourceId[] = [];

/**
 * The two things a caller may tell the build gate about the copies model.
 *
 * Both are exceptions, both are argued, and both are pinned by source in
 * `test/sim/resourceCopies.test.ts` — a third caller that wants one has to
 * decide to want it.
 */
interface BuildGateOptions {
  /** A purchase uses every building gate except the requirement to buy it. */
  purchasing?: boolean;
  /**
   * The queue this town is about to be given, when the caller is validating a
   * replacement rather than asking about one more row. See `QueueReplacement`
   * in `cities.ts`; only `validateQueue` passes it.
   */
  replacing?: QueueReplacement;
  /**
   * **Ask only whether the empire controls the resource, never whether a copy
   * is free.**
   *
   * For the two readings that price *what this empire could field* rather than
   * *what this town may raise now*, and each has its own reason:
   *
   *   · `bestOfClassFor` (`cities.ts`) picks the row a free grant hands over —
   *     the Statue of Zeus' sword, an Order's levy. Ruling 6 says a free unit
   *     needs no copy and is refused by nothing, so a grant that quietly
   *     downgraded from swordsman to warrior because the empire's iron was all
   *     in the field would be exactly the refusal the ruling forbids;
   *   · `strongestTrainable` (`combat.ts`) is a city's own defence strength. It
   *     is meant to follow the *ground* — "an empire that loses its iron to a
   *     pillage defends its towns with spearmen again the same turn" — and
   *     nothing about the model says a town's walls should soften every time its
   *     empire trains a swordsman somewhere else.
   */
  ignoreCommitments?: boolean;
  /**
   * **Do not ask for the strategic resource at all** — Foreign Procurement's
   * licence, handed down by the till (batch C2).
   *
   * `ignoreCommitments` waives the *second* of the two resource refusals (every
   * copy is spoken for) and leaves the first (the empire has none); this waives
   * both, which is what "ignore strategic resource requirements" says. It is a
   * parameter rather than a clause inside `buildError` because the rule is
   * about **buying**: production asks the same gate and must go on refusing, so
   * only the caller that knows a purchase is being priced may set it. The one
   * caller is `purchaseError`, which reads `cardActionRule` for it.
   */
  ignoreResourceRequirement?: boolean;
}

/**
 * **The one-to-a-realm clause of `buildError`**, for a row marked
 * `oncePerEmpire`: why this empire may not raise another copy of it here, or
 * `null`.
 *
 * Without a card, a copy standing in any town of the empire, or a copy being
 * built in another town, refuses it. A card may lift the limit
 * (`buildsEverywhere`, read through `cardLimitLifts`) in two ways:
 *
 *   - outright, with no count and no towns: Caravanserai Cities' yards;
 *   - for additional copies of each eligible building, in the towns its scope admits.
 *
 * A copy is **extra** when the empire already holds or is building another
 * copy of the same row. The count includes completed and queued copies of that building. A town is
 * needed to ask a counted lift at all, so a caller with none gets the
 * stricter reading.
 *
 * The queue of the town in hand is left out for this row (it is the row
 * being asked about). While a replacement queue is validated
 * (`options.replacing`), that town's standing queue is replaced by the
 * replacement's earlier rows, so a player cannot queue two second copies in
 * one command.
 */
function oneToARealmError(
  state: GameState,
  playerId: number,
  id: BuildingId,
  city: City | undefined,
  options: BuildGateOptions | undefined,
): string | null {
  const lifts = cardLimitLifts(state, playerId, id);
  if (lifts.some((lift) => lift.max === undefined && lift.scope === undefined)) return null;
  const name = itemName('building', id);
  // A town never holds two copies of one row, whatever a card lifts.
  if (city !== undefined && city.ownerId === playerId && city.buildings.includes(id)) {
    return `${name} already stands in ${city.name}`;
  }
  const standing = state.cities.find((other) => other.ownerId === playerId && other.buildings.includes(id));
  const building = state.cities.find(
    (other) =>
      other.ownerId === playerId &&
      other.id !== city?.id &&
      other.queue.some((item) => item.kind === 'building' && item.id === id),
  );
  const plain =
    standing !== undefined
      ? `${name} already stands in ${standing.name}`
      : building !== undefined
        ? `${building.name} is already building ${name}`
        : null;
  if (plain === null) return null;
  if (lifts.length === 0 || city === undefined) return plain;
  const here = lifts.filter((lift) => lift.scope === undefined || cityScopeAdmits(state, city, lift.scope, playerId));
  if (here.length === 0) {
    const where = lifts
      .map((lift) => stripRefs(cityScopeWords(lift.scope)).replace(/^every /, 'a '))
      .join(' or ');
    // The lift may be a Doctrine's (The Külliye, batch DT6), so the word follows it.
    const whose = lifts.some((lift) => isOrderId(lift.card)) ? 'Order' : 'Doctrine';
    return `${plain}; your ${whose} allows another copy only in ${where}`;
  }
  if (here.some((lift) => lift.max === undefined)) return null;
  const allowed = here.reduce((sum, lift) => sum + (lift.max ?? 0), 0);
  if (extraCopiesWith(state, playerId, id, city, options) <= allowed) return null;
  const copies = allowed === 1 ? "your Order's one extra copy is" : `your Order's ${allowed} extra copies are`;
  return `${plain}, and ${copies} already standing or being built`;
}

/** Other towns can reserve a copy by building it or by putting it in their queue. */
function extraCopiesWith(
  state: GameState,
  playerId: number,
  adding: BuildingId,
  city: City,
  options: BuildGateOptions | undefined,
): number {
  let copies = 0;
  for (const town of state.cities) {
    if (town.ownerId !== playerId) continue;
    if (town.buildings.includes(adding)) copies++;
    if (town.id === city.id) continue;
    const replacing = options?.replacing;
    const queued = replacing?.cityId === town.id
      ? replacing.buildings?.includes(adding)
      : town.queue.some(item => item.kind === 'building' && item.id === adding);
    if (queued) copies++;
  }
  return copies;
}

/** Council changes may remove the right to build another copy. Completed copies stay. */
export function pruneExtraBuildingQueues(state: GameState, playerId: number): void {
  const reserved = new Map<BuildingId, number>();
  const towns = state.cities.filter(town => town.ownerId === playerId);
  // **A second copy whose card has gone** (The New Exchange): a queued row for
  // a building the town already holds leaves the queue, and its hammers stay
  // with it, as a manual queue edit keeps them. Otherwise every later edit of
  // the queue would be refused for the row.
  for (const town of towns) {
    if (!town.queue.some(item => item.kind === 'building' && isBuildingId(item.id) && town.buildings.includes(item.id))) continue;
    const before = frontKey(town);
    town.queue = town.queue.filter(item =>
      item.kind !== 'building' ||
      !isBuildingId(item.id) ||
      !town.buildings.includes(item.id) ||
      secondBuildingCopyOpen(state, town, item.id));
    reaimProduction(town, before, true);
  }
  if (!towns.some(town => town.queue.some(item => item.kind === 'building' && isBuildingId(item.id) && buildingDef(item.id).oncePerEmpire))) return;
  for (const town of towns) {
    for (const id of town.buildings) {
      if (buildingDef(id).oncePerEmpire) reserved.set(id, (reserved.get(id) ?? 0) + 1);
    }
  }
  for (const town of towns) {
    const before = frontKey(town);
    town.queue = town.queue.filter(item => {
      if (item.kind !== 'building' || !isBuildingId(item.id) || !buildingDef(item.id).oncePerEmpire) return true;
      const id = item.id;
      const copies = reserved.get(id) ?? 0;
      if (copies > 0) {
        const lifts = cardLimitLifts(state, playerId, id)
          .filter(lift => !lift.scope || cityScopeAdmits(state, town, lift.scope, playerId));
        const maximum = 1 + lifts.reduce((sum, lift) => sum + (lift.max ?? Infinity), 0);
        if (copies >= maximum) return false;
      }
      reserved.set(id, copies + 1);
      return true;
    });
    // Preserve the investment in a cancelled copy just as a manual queue edit does.
    reaimProduction(town, before, true);
  }
}

/**
 * Why this player cannot build this thing, or `null` when they can.
 *
 * **The** production gate: `validateQueue` in `commands.ts` refuses with this
 * sentence and the city panel disables its button with it, so a row the panel
 * offers is a queue the reducer takes and the *reason* the player reads is the
 * reducer's own. It is `isUnlocked` grown a second clause rather than a second
 * function beside it, for exactly the reason `foundingError` swallowed
 * `foundingErrorAt`: two gates asked in two places is two gates that disagree.
 *
 * The order is technology first, then obsolescence, then resource, and that is
 * a message-quality decision. A player without Iron Working looking at a
 * swordsman should be told about the technology — the resource is not their
 * problem yet — a player who *has* the technology should be told about the
 * iron, and a player looking at a row a better one has replaced should be told
 * that before either, because neither of the other two is their problem any
 * more.
 *
 * It is deliberately not folded into `isUnlocked` itself. `isUnlocked` answers
 * "does this exist for me yet", which is a fact about the tree that only ever
 * improves, and `upgradeTargetFor` leans on exactly that when it marches a
 * warrior up its chain. Controlling a resource can be *lost* — a captured city
 * takes its iron with it — so a gate that could go backwards has no business
 * deciding what a unit already on the board is.
 *
 * The wonder clauses, and why they need a city
 * --------------------------------------------
 * A wonder is refused twice over (the wonders framework, 2026-08-27): once
 * because **somebody in the world has already built it**, in a sentence that
 * names the town and the empire holding it, and once because **this empire is
 * already building it somewhere else** — a second copy in one realm is a queue
 * that can never complete, which is exactly the failure this gate exists to
 * refuse before a hundred turns of hammers go into it.
 *
 * `city` is the town being asked *on behalf of*, and it is optional for the
 * oldest reason in this file: without it the second clause would refuse a player
 * re-sending the very queue that legitimately holds the wonder, because
 * `validateQueue` re-validates every row of the new queue against the empire the
 * old one is still standing in. So the caller that has a town hands it over and
 * that town is excluded from the sweep; the caller that has none (a purchase, a
 * report) gets the stricter reading, which is the honest answer to "could this
 * empire start one anywhere".
 *
 * `options` is batch R1's and carries the two things the copies model needs.
 * See `BuildGateOptions`.
 */
export function buildError(
  state: GameState,
  playerId: number,
  kind: QueueKind,
  id: string,
  city?: City,
  options?: BuildGateOptions,
): string | null {
  // **The world's own gate, before the tree's**, and the order is the message:
  // a player told "The Magnum Opus needs a technology you do not have" has been
  // told something false — they need nobody's technology, they need *somebody's*
  // (Entry LVIII). See `BuildingDef.worldUnlockTech`.
  //
  // **The Foundation Stone opens it to one empire early** (Scientific batch
  // S9; `opusDoorOpen`), and its holder is told how far it has to go. An Opus
  // this town is already building and that waits for its technology
  // (`completionHeldFor`) is excused, the obsolescence clause's reason below:
  // a door that shut behind a begun Opus (the card left) must not make every
  // later edit of the queue illegal.
  const standing = city?.queue.some((item) => item.kind === kind && item.id === id) === true;
  // **A row this town is already building waits rather than being refused**
  // (Scientific batch S9): a prototype whose research moved on, or an Opus
  // begun early, holds its hammers and its place until the technology is
  // known. Refusing it here would make every later edit of the queue illegal.
  const waits = standing && completionHeldFor(state, playerId, kind, id, city) !== null;
  if (kind === 'building' && isBuildingId(id) && !waits) {
    const world = buildingDef(id).worldUnlockTech;
    if (world !== undefined && !worldTechReached(state, world) && !opusDoorOpen(state, playerId, id)) {
      const share = buildingDef(id).endsTheGame === true ? cardOpusEarlyPercent(state, playerId) : null;
      const early =
        share === null
          ? ''
          : `; your Order opens it once you have put ${share}% of ${techDef(world).name}'s cost into researching it`;
      return `${itemName(kind, id)} waits until some empire in the world reaches ${techDef(world).name}${early}`;
    }
  }
  // **The Closed Book** (Scientific batch S9; the triage's reading 50): while
  // its record stands, an empire that does not know the Opus's technology may
  // not begin the Opus. Its holder knows it, so it is never refused, and a
  // row this town already builds is excused, because the card shuts the door
  // to a beginning and nothing else.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).endsTheGame === true && !standing) {
    const book = state.closedBook;
    const world = buildingDef(id).worldUnlockTech;
    if (
      book !== undefined &&
      book.playerId !== playerId &&
      state.turn < book.until &&
      world !== undefined &&
      !hasTech(state, playerId, world)
    ) {
      // The seat's leader, never its palette colour (2026-11-18), so no "the".
      const holder = seatName(state, book.playerId);
      return `${itemName(kind, id)} is closed by ${holder}'s Closed Book to empires that do not know ${techDef(world).name}, until turn ${book.until}`;
    }
  }
  // **A row that is placed, and a row that is withdrawn, before the tree's
  // sentence.** Both answer `false` from `isUnlocked`, and "needs a technology
  // you do not have" is not a vaguer sentence than the truth — it is a false
  // one, and it sends a player to the tree for a relic an apostle leaves and for
  // an augur nobody may call again.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).placed === true) {
    return `${itemName(kind, id)} is neither built nor bought — it is placed`;
  }
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).retired === true) {
    return `${itemName(kind, id)}s are no longer called`;
  }
  // **The Soldiers' Share** (Dominion batch D8; the triage's reading 17): an
  // empire whose law forbids founding cities may neither build nor buy a unit
  // that founds them. A purchase asks this function too, so one refusal
  // covers both.
  if (
    kind === 'unit' &&
    isUnitTypeId(id) &&
    unitDef(id).foundsCity === true &&
    cardBehaviorRule(state, playerId, 'noFounding')
  ) {
    return `Your laws forbid founding new cities, so ${itemName(kind, id)}s are not raised`;
  }
  // **And a building may have left the buildable set for good** — the ordinary
  // rows the fewer-things pass cut (`BuildingDef.retired`), and the hall a
  // figure traded for a field (batch L8). Beside the roster's own withdrawal
  // and **ahead of the unlock gate** for that clause's reason: "never again" is
  // the strongest thing there is to say about a row, and a withdrawn hall that
  // fell through to the gate would be refused as *another realm's leader's* —
  // true of nobody and confusing to everybody. The row itself stays in the
  // table so a save that raised one still replays, and a copy already standing
  // keeps paying — this refuses the *decision*, not the stones.
  if (kind === 'project' && isProjectId(id) && projectDef(id).greatWork === true) {
    const blocked = greatWorkProjectError(state, playerId);
    if (blocked) return blocked;
  }
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).retired === true) {
    return `${itemName(kind, id)} is no longer built`;
  }
  if (!waits && !isUnlocked(state, playerId, kind, id, options?.purchasing ? undefined : city)) {
    const gate = gatingTech(kind, id);
    // **A card that opens the row early in some towns, and not in this one**
    // (Scientific batch S8, The Forward Plans): the sentence names the tree's
    // gate and the towns the card reaches, so the player knows what would
    // change the answer.
    if (kind === 'building' && isBuildingId(id) && city !== undefined && gate !== null) {
      const scopes = cardUnlockScopes(state, playerId, id);
      if (scopes.length > 0) {
        const where = scopes.map((scope) => stripRefs(cityScopeWords(scope)).replace(/^every /, 'a ')).join(' or ');
        return `${itemName(kind, id)} needs ${techDef(gate).name}; until then your Order opens it only in ${where}`;
      }
    }
    // **A row an Order opens says so** (the charters, 2026-09-04). Every
    // charter building stands on no node at all, and "needs a technology you do
    // not have" is not a vaguer sentence than the truth — it is a false one,
    // and it sends a player to the tree for something the deck holds. Read off
    // `unlockedByCard`, so a twelfth charter building says it without anybody
    // remembering to type it again.
    //
    // A row a node names as well (`isUnlocked`'s early arm: the Aqueduct,
    // which Surveying opens early, and the University, which The Forward
    // Plans opens early) falls through to the tree's own sentence. Its early
    // way in is a technology or a card most seats never hold, and the clause
    // above has already named the towns when the seat holds the card.
    if (
      kind === 'building' &&
      isBuildingId(id) &&
      buildingDef(id).unlockedByCard === true &&
      gate === null
    ) {
      const needs = buildingDef(id).cardTech;
      if (needs !== undefined && cardUnlocksBuilding(state, playerId, id, city)) {
        return `${itemName(kind, id)} needs ${techDef(needs).name}`;
      }
      const opener = DOCTRINE_IDS.find((card) =>
        doctrineDef(card).effects.some((effect) => effect.kind === 'unlocksBuilding' && effect.building === id));
      if (opener !== undefined) return `${itemName(kind, id)} needs the Doctrine ${doctrineDef(opener).name}`;
      return `${itemName(kind, id)} needs the Order that opens it in one of your slots`;
    }
    // **A row a figure opens says so too** (batch L2a; L6a's words), and this one
    // covers both kinds where the charters' clause covers only buildings: half
    // the uniques are soldiers, and a player told a slinger "needs a technology
    // you do not have" has been sent to the tree for something only Pachacuti
    // may raise. Two sentences, because the two refusals are different facts: a
    // seat whose figure names the row is merely waiting on the tree, and a seat
    // whose figure does not will never build it at all.
    const figureRow =
      (kind === 'unit' && isUnitTypeId(id) && unitDef(id).unlockedByLeader === true) ||
      (kind === 'building' && isBuildingId(id) && buildingDef(id).unlockedByLeader === true);
    if (figureRow) {
      const seat = playerById(state, playerId);
      const mine =
        kind === 'unit' && isUnitTypeId(id)
          ? leaderOpensUnit(seat?.leader, id)
          : isBuildingId(id) && leaderOpensBuilding(seat?.leader, id);
      if (!mine) return `${itemName(kind, id)} belongs to another realm's leader`;
      const needs = gate ? techDef(gate).name : 'a technology you do not have';
      return `${itemName(kind, id)} needs ${needs}`;
    }
    const needs = gate ? techDef(gate).name : 'a technology you do not have';
    return `${itemName(kind, id)} needs ${needs}`;
  }
  // **A building may be in the data ahead of the age that opens it** — the
  // cathedral, the mint and the armoury shipped with the Æra IV endeavours that
  // race toward them and no technology names them yet. Refused here and in
  // `purchaseError`, beside the unit clause and for its reason: without the
  // marker "no tech names it" reads as "available from turn one", which would
  // put a cathedral in the opening build list. See `BuildingDef.awaitsTech`.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).awaitsTech === true) {
    return `${itemName(kind, id)} waits on a technology this age has not reached`;
  }
  // Some things are **bought or not at all** (ledger Entry XXVIII): the augur is
  // faith-purchased, and a city that could also hammer one out would make the
  // faith price a suggestion. Third in the order for the same message-quality
  // reason the resource is second — a player without Divination should be told
  // about Divination, and one who has it should be told where augurs come from.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).purchase?.exclusive === true) {
    const spec = unitDef(id).purchase!;
    return `${itemName(kind, id)}s are not built — they are bought with ${spec.currency}`;
  }
  // A **building** may be bought-or-not-at-all too, and the sentence is the
  // augur's with the bank left unnamed: the Gilded Hall is sold by the treasury
  // like every other building, so what the refusal is about is the *queue*, not
  // the coin. Beside the unit clause rather than folded into it because the two
  // fields are on two tables (`UnitDef.purchase.exclusive`, `BuildingDef
  // .purchaseOnly`) and a row that named both would be a row of nothing.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).purchaseOnly === true && options?.purchasing !== true) {
    return `${itemName(kind, id)} is not built — it is bought`;
  }
  // And a row may be **granted and nothing else**: the Town Charter, which a
  // city founded under Daughter Cities is founded holding (`BuildingDef
  // .grantedOnly`). The fourth marker of the same family, beside its three
  // siblings; the sentence names no giver, because more than one law may hand a
  // row over and the row's own note is where a player is told which.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).grantedOnly === true) {
    return `${itemName(kind, id)} is not built or bought — it is granted`;
  }
  // And some things are **neither built nor bought**: a great person is
  // *recruited*, by a renown bucket that filled and an offer that was answered
  // (`docs/great-people.md`). Refused here — and in `purchaseError`, for the same
  // sentence — because the row has no `purchase` block and would otherwise be
  // sold by the treasury at `goldPerHammer × 0`, which is to say given away.
  // Asked of `UnitDef.greatWork`, so nothing here compares a type against
  // `"greatPerson"`, exactly as nothing compares against `"augur"`.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).greatWork === true) {
    return `${itemName(kind, id)}s are neither built nor bought — they are called`;
  }
  // And a caravan is **hired with the route it carries** (ruled 2026-09-09,
  // `docs/flags.md` item (iii)): the Trade screen sells a pair of towns, the
  // coin buys the wagon and the route together, and a queue row that produced a
  // wagon with nowhere to go would be a route slot spent on nothing. Refused
  // here and in `purchaseError`, beside its four siblings and for their reason
  // exactly. Asked of `UnitDef.routeOnly`, so nothing here names a trader.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).routeOnly === true) {
    return `${itemName(kind, id)}s are not built — a caravan is hired on the trade sheet`;
  }
  // And some rows are **in the data ahead of the age that opens them**: the Æra
  // V hulls shipped with the rest of the naval line so the twelve could be
  // balanced against each other, and no technology names them yet. Refused here
  // and in `purchaseError` — see `UnitDef.awaitsTech`, which is temporary by
  // construction — because "no tech names it" otherwise reads as "available from
  // turn one" (`isUnlocked`), which would put a Ship of the Line in the opening
  // build list.
  if (kind === 'unit' && isUnitTypeId(id) && unitDef(id).awaitsTech === true) {
    return `${itemName(kind, id)} waits on a technology this age has not reached`;
  }
  /**
   * **A ship needs the sea**, and the sentence names the town (the naval line,
   * 2026-08-29).
   *
   * Asked of the *city* rather than of the empire, which is why it is here with
   * the wonder's site clause rather than beside the strategic resource: "can I
   * ever build a trireme" is a question about the tree and this is a question
   * about a harbour. A caller with no town in hand — the Compendium, the tech
   * chart — is asking the first one and is deliberately told nothing.
   *
   * `isCoastalCity` is the same test a harbour's site and `navalPorts` ask, so a
   * town that may build a hull is a town a hull may be launched into and the two
   * cannot drift. Nothing here compares a type against `"trireme"`: `isNaval`
   * reads the row's own category, which is the marker.
   */
  if (kind === 'unit' && isUnitTypeId(id) && city !== undefined && isNaval(unitDef(id))) {
    if (!isCoastalCity(state, city)) {
      return `${city.name} is not on the coast`;
    }
  }
  // The two wonder clauses, after the technology and before the resource, in the
  // order a player needs to hear them: a wonder that already stands somewhere is
  // gone for good, and one this empire is already raising is a decision it has
  // made. Neither can ever fire for an ordinary building.
  if (kind === 'building' && isBuildingId(id) && isWonder(id)) {
    const claim = wonderClaim(state, id);
    if (claim) {
      const where = cityById(state, claim.cityId);
      const town = where?.name ?? `city ${claim.cityId}`;
      const empire = seatName(state, claim.playerId);
      return `${itemName(kind, id)} already stands in ${town} (${empire})`;
    }
    for (const other of state.cities) {
      if (other.ownerId !== playerId || other.id === city?.id) continue;
      if (!other.queue.some((item) => item.kind === 'building' && item.id === id)) continue;
      return `${other.name} is already building ${itemName(kind, id)}`;
    }
  }
  // **One per realm** (`BuildingDef.oncePerEmpire` — the Opus and the three great
  // works of the Observatory). The wonder clauses' shape one scale in, and the
  // two sentences say which scale: a wonder that already stands names the empire
  // holding it because it is gone from the world, and this one names only the
  // town, because every other empire may still raise theirs. The second clause
  // is the wonder's word for word and for its reason: a second copy in one realm
  // is a queue that can never complete.
  //
  // **And a card may lift it** (batch C7, Caravanserai Cities —
  // `ActionRuleId`'s `buildsEverywhere`). This is the *limit* and the only place
  // it is read; what class the row belongs to is `BuildingDef.empireBuilding`
  // and is not touched here, so a realm under the card holds several yards and
  // every one of them is still one of its great houses. Every other clause of
  // this gate still runs: the technology, the site, and the town's own "already
  // built it" check above are all asked exactly as they were.
  //
  // **And a card may lift it for a counted number of copies, in some towns**
  // (Scientific batch S8, The Second Seat: one second copy of an empire
  // building, in a town with a University). See `oneToARealmError`.
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).oncePerEmpire === true) {
    const why = oneToARealmError(state, playerId, id, city, options);
    if (why !== null) return why;
  }
  /**
   * **The finish line asks for a full rod** (ruled 2026-09-04, `docs/flags.md`:
   * *"the Magnum Opus opens at 20 beads"*; schema 64). An empire may begin the
   * great work only while it holds `BEAD_RULES.threshold` beads.
   *
   * Asked of the marker `BuildingDef.endsTheGame`, never of a name, exactly as
   * `opusOpen` asks it — a second capstone would be gated by the same line
   * without anybody remembering to type it again.
   *
   * It is the **race's own number**, not a second one: `rules.threshold` in
   * `data/beads.json` used to name the seat that won outright, and that reading
   * never once decided a game (`docs/beads.md`). It decides one now, one step
   * earlier: the rod fills, the Opus opens, and the Opus is still what closes
   * the age and counts the beads.
   *
   * **After** "already stands in your realm" and before the site, because that
   * is the order a player needs to hear them in: a work already raised is not a
   * work they are short of beads for.
   *
   * It can go **backwards** only in the sense that nothing takes a bead away —
   * `Player.beads` is append-only — so unlike the obsolescence clause below,
   * this gate closes once and never reopens.
   */
  if (kind === 'building' && isBuildingId(id) && buildingDef(id).endsTheGame === true) {
    const player = playerById(state, playerId);
    const held = player?.beads.length ?? 0;
    if (held < BEAD_RULES.threshold) {
      const who = seatName(state, playerId);
      return `${itemName(kind, id)} asks for ${BEAD_RULES.threshold} beads; ${who} holds ${held}`;
    }
  }
  /**
   * **A row that needs a town that follows a religion** (`BuildingDef
   * .requiresReligion`, the Cathedral; the user, 2026-12-21). Any religion
   * counts, whoever founded it. Asked only with a town in hand, as the site
   * clause below is: a caller with no town is asking the tree's question.
   *
   * A row this town already has in its queue is excused when the queue is
   * sent again (`options.replacing`). Without that, a town that stopped
   * following a religion could not edit its queue at all. That row still
   * finishes, as an obsolete unit does. Buying it is refused, because a
   * purchase is a new decision.
   */
  if (
    kind === 'building' &&
    isBuildingId(id) &&
    city !== undefined &&
    buildingDef(id).requiresReligion === true &&
    cityReligion(city) === null &&
    !(standing && options?.replacing !== undefined)
  ) {
    return `${itemName(kind, id)} can be built only in a town that follows a religion, and ${city.name} follows none`;
  }
  // **The site**, last of the building clauses and only when a town is in hand:
  // the ground under a city is a question about *that* city, and a caller with
  // none is asking the tree's question ("could I ever build this") rather than
  // the queue's. Evaluated by `cityScopeAdmits`, the one scope evaluator, so a
  // wonder cannot be refused a coast it would then have paid.
  if (kind === 'building' && isBuildingId(id) && city !== undefined) {
    const site = buildingDef(id).requiresSite;
    if (site !== undefined && !cityScopeAdmits(state, city, site)) {
      return `${itemName(kind, id)} wants ${siteWords(site)}; ${city.name} has none`;
    }
  }

  /**
   * **A row this empire has already outgrown** (user, 2026-09-03 — "once a unit
   * is obsolete, please remove it from the build queue"). Asked of
   * `upgradeTargetForType`, which is the same walk `upgradeUnits` marches the
   * army up, so a piece a town could hammer out and then immediately retool is
   * a piece the town is not offered: the barracks and the parade ground agree
   * about which spear an age is owed, because they ask one function.
   *
   * It is deliberately **before** the resource clause, and the order is the
   * message. A refusal a player can act on ("needs improved Iron") is worth
   * printing; a refusal that has replaced the row entirely is worth printing
   * *first*, because a player told to go and mine iron for a warrior has been
   * sent after something that would not help.
   *
   * This is the one gate here that can go **backwards**: the successor's own
   * strategic resource can be lost with the city that held it, and the warrior
   * comes back the moment the swordsman is out of reach again — which is the
   * whole of the ruling's exception ("only show the antiquated unit if the
   * empire doesn't have access to a prerequisite strategic resource"). So it
   * lives here rather than in `isUnlocked`, whose answer only ever improves.
   *
   * **A row this very town is already building is excused**, which is the
   * wonder clause's `city` argument doing the same job one kind over: without
   * it, a warrior that went obsolete while it stood in a queue would make every
   * later edit of that queue illegal — `validateQueue` re-validates every row of
   * the new queue, so a player adding a granary would be refused because of a
   * warrior they were not touching, and the bot's own "put the conversion in
   * front" command would be refused for ever. The hammers already in it are
   * real: that row builds out (`planQueueItem` never asks this question), and it
   * may still be hurried with coin, exactly as it may still be finished with
   * hammers. What it may not be is *started again*.
   */
  if (kind === 'unit' && isUnitTypeId(id)) {
    const better = standing ? null : upgradeTargetForType(state, playerId, id);
    if (better !== null) {
      return `${itemName(kind, id)} has been replaced by the ${unitDef(better).name}`;
    }
  }

  const wants = requiredResource(kind, id);
  if (wants.length > 0 && options?.ignoreResourceRequirement !== true) {
    // **Two refusals, because they are two different problems.** Before batch R1
    // there was one boolean and one sentence; now an empire can hold the seam
    // and still be unable to build, and "needs improved Iron" said to a player
    // who has iron and has spent it is a lie that sends them prospecting.
    //
    // "improved", since M7. Owning the seam stopped being enough the day workers
    // landed (`hasResource`, design ledger Entry IX's correction), and a refusal
    // that said only "needs Iron" to a player whose borders already contain an
    // unmined iron hill would be sending them to war over something they have.
    // One word, in the one place the sentence is written.
    const names = eitherResourceWords(wants);
    if (!controlsAnyOf(state, playerId, wants)) {
      return `${itemName(kind, id)} needs improved ${names}`;
    }
    if (
      options?.ignoreCommitments !== true &&
      !canSpareAnyOf(state, playerId, wants, options?.replacing)
    ) {
      // How many the empire actually holds across everything the row accepts,
      // because that is the number the player is looking at on their own map and
      // cannot square with a refusal. All of them are spoken for, or this clause
      // would not have been reached.
      let held = 0;
      for (const resource of wants) held += resourceCopies(state, playerId, resource);
      const spent =
        held === 1
          ? 'your empire has one and it is already spoken for'
          : `your empire has ${held} and every one is already spoken for`;
      return `${itemName(kind, id)} needs improved ${names} (${spent})`;
    }
  }
  return null;
}

/**
 * "Horses", or "Horses or Camels" — a row's resource list in the words a refusal
 * and a card both print.
 *
 * One phrase builder so the gate, the panel and the Compendium cannot describe a
 * pair three ways. The list order is the row's, which is also the order the copy
 * is taken in (`resolveCommitments`), so a player reading "Horses or Camels"
 * is reading the preference as well as the choice.
 */
export function eitherResourceWords(wants: readonly ResourceId[]): string {
  const names = wants.map((id) => resourceDef(id).name);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]!}`;
}

// --- what a player can see --------------------------------------------------

/**
 * May this player be *told* about this resource?
 *
 * True for everything without a `requiresTech`, which is every bonus and every
 * luxury and most strategics; iron waits for Bronze Working.
 *
 * The gate is no longer only about the label. An unrevealed seam is invisible
 * (here), unusable (`openedResource` in `cities.ts`) and **worth nothing** — its
 * line is left out of `explainTileYield` for an owner who cannot name it, which
 * is Civ's own reading and the one the design ratified. So a technology that
 * reveals a resource is a technology that makes ground better, all at once and
 * with no bookkeeping: the label, the prop, the citizen's score and the city
 * panel's total all move on the turn it lands, because all four are derived from
 * this one question.
 */
export function isResourceVisible(
  state: GameState,
  playerId: number,
  resourceId: ResourceId,
): boolean {
  const player = playerById(state, playerId);
  // Delegated rather than reimplemented: `openedResource` in `cities.ts` asks
  // the *same* question — access is gated on the reveal, since the ratified
  // luxury pass — and this module cannot be imported from there without a
  // top-level cycle. So the rule lives beside the table it reads
  // (`resourceIsVisibleTo`) and both callers ask it.
  return player ? resourceIsVisibleTo(resourceId, player.techsResearched) : false;
}

/**
 * The resource this player may see on this tile, or `null`.
 *
 * The single accessor every *information* surface reads: the hover readout, the
 * resource lens, and anything later that wants to name what is on a hex.
 *
 * The board's diorama props read it too, as of the per-seat reveal pass
 * (`reveal3d.ts`) — which closes the v1 tradeoff this docblock used to record.
 * The props are baked into the board's instance buffers, which are built once
 * per game and shared by every seat, so culling them at bake time would have
 * forked the board per seat and re-baked it on a technology. It is instead the
 * same trick fog already plays: the props are baked lit, and a per-instance bit
 * takes the unrevealed ones down for the seat being drawn. Marker, prop and
 * yield therefore appear together, on the turn the tech lands, from this one
 * question.
 */
export function visibleResourceAt(
  state: GameState,
  playerId: number,
  tile: Tile,
): ResourceId | null {
  const id = tile.resource;
  if (id === undefined) return null;
  return isResourceVisible(state, playerId, id) ? id : null;
}

// --- choosing ---------------------------------------------------------------

/**
 * How a `chooseResearch` treats what is already lined up: blow it away, or add
 * to the end of it. `'replace'` is the default and is what every command that
 * predates the queue means (see `ChooseResearchCommand`).
 */
export type ResearchQueueMode = 'replace' | 'append';

/**
 * What this empire is set to learn, current research first: `researching`,
 * then everything in `Player.researchQueue`.
 *
 * **The** reading of the plan, and the one place `researchQueue`'s absence turns
 * into an empty list — so a state from before the field, or a hand-edited one
 * missing the key, is a plan of at most one entry rather than a crash. Every
 * other function in this file asks *this* rather than the two fields.
 */
export function researchPlan(player: Player): TechId[] {
  const queue = player.researchQueue ?? [];
  return player.researching === null ? [...queue] : [player.researching, ...queue];
}

/**
 * Writes a plan back onto a player: the head becomes the current research and
 * everything behind it becomes the queue.
 *
 * One of the two writers of `Player.researchQueue`, and between them they are
 * the whole of the invariant that field's docblock promises — a queue is never
 * non-empty while nothing is being researched, because the head is always taken
 * off the front of the same list the tail comes from. The key is **deleted**
 * rather than emptied, which is `Unit.path`'s convention: an empire that emptied
 * its queue and one that never had one must serialise identically.
 *
 * It spends nothing and it confiscates nothing. Since schema 111 the pool is the
 * *current node's* progress (see the module docblock), so re-planning parks what
 * is banked under the node it was spent on and picks up whatever the new head
 * had — through `aimResearchAt`, which is the one seam the aim may move at.
 */
function writeResearchPlan(player: Player, plan: readonly TechId[]): void {
  aimResearchAt(player, plan[0] ?? null);
  const rest = plan.slice(1);
  if (rest.length > 0) player.researchQueue = [...rest];
  else delete player.researchQueue;
}

/**
 * Every technology this player must still learn to hold `techId`, ending with
 * `techId` itself, in an order that never puts a node before its prerequisites.
 *
 * This is the whole of "clicking a locked node queues what it needs". The
 * closure is walked over `prereqs`, technologies already held are simply not in
 * it, and the result is sorted by **`techDepth` then `TECH_IDS` order** —
 * prerequisite depth, then the roster.
 *
 * `techDepth` is the chart column: the length of the longest chain of
 * prerequisites behind a node, over the *whole* tree rather than over what this
 * player is missing. That makes it a valid topological key for free (a
 * prerequisite is always in a strictly earlier column — the drawing code leans
 * on the same guarantee), and it makes the order a fact about the **tree**
 * rather than about the moment the offer was made: two empires that queue Iron
 * Working from different starting knowledge queue the shared part of it in the
 * same order. `TECH_IDS` breaks the ties, because a sort that fell back on
 * `Map` iteration order would be a sort a replay could disagree with.
 */
export function researchExpansion(
  state: GameState,
  playerId: number,
  techId: TechId,
): TechId[] {
  const needed = new Set<TechId>();
  const walk = (id: TechId): void => {
    if (needed.has(id) || (hasTech(state, playerId, id) && !(id === techId && techDef(id).repeatCostMultiplier !== undefined))) return;
    needed.add(id);
    for (const prereq of techDef(id).prereqs) walk(prereq);
  };
  walk(techId);
  return [...needed].sort(compareResearchOrder);
}

/**
 * The plan a `chooseResearch` for `techId` would install, given the mode.
 *
 * `'replace'` *is* the expansion: the player pointed at a node, and what it
 * takes to get there is the whole of what they asked for. `'append'` keeps the
 * plan and adds only what is not in it already — the shift-click, which is a
 * second destination rather than a second mind.
 *
 * Pure, so the tech screen can show what a click would do before it is made.
 */
function plannedResearch(
  state: GameState,
  playerId: number,
  techId: TechId,
  mode: ResearchQueueMode,
): TechId[] {
  const expansion = researchExpansion(state, playerId, techId);
  const player = playerById(state, playerId);
  if (mode === 'replace' || !player) return expansion;
  const plan = researchPlan(player);
  return [...plan, ...expansion.filter((id) => !plan.includes(id))];
}

/** True when two plans are the same list in the same order. */
function samePlan(a: readonly TechId[], b: readonly TechId[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * Why this player cannot aim at this technology, or `null` when they can.
 *
 * The rule the `chooseResearch` command validates with and the tech screen
 * enables its nodes by — one implementation, so a node the screen lets you click
 * is a node the reducer accepts. It asks nothing about the *turn*: whether a
 * seat has already finished is a question about the actor and belongs to the
 * command, exactly as `foundingError` leaves it there.
 *
 * **A missing prerequisite stopped being a refusal** the day the queue landed
 * (playtest batch two). Pointing at a locked node now means "and everything it
 * needs", so the clause that used to name the missing nodes would be refusing
 * exactly the click the feature exists for. What is left is the honest set:
 * a node this build does not have, one already held, and — the oldest of the
 * three — a command that would change nothing.
 *
 * That last clause is now a comparison of *plans* rather than of one field, and
 * it has to be: re-choosing the current research with an empty queue and
 * re-choosing it with a queue behind it are different commands, and only the
 * first changes nothing. An accepted no-op would put a log entry in the save
 * that says nothing, which is the same refusal `fortify` and `cancelOrder` make.
 */
export function researchError(
  state: GameState,
  playerId: number,
  techId: unknown,
  mode: ResearchQueueMode = 'replace',
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (!isTechId(techId)) return `Unknown technology "${String(techId)}"`;

  const def = techDef(techId);
  if (player.techsResearched.includes(techId) && def.repeatCostMultiplier === undefined) {
    return `${player.name} has already researched ${def.name}`;
  }
  // A withdrawn charter still locks its technology for new empires.
  if (isCharterTech(techId) && !player.charteredTechs.includes(techId)) {
    return `${def.name} is opened by a charter ${player.name} has not drafted`;
  }

  const next = plannedResearch(state, playerId, techId, mode);
  if (samePlan(next, researchPlan(player))) {
    // Two sentences for one clause, because the player is in two different
    // situations: the beakers are already pointed at it, or it is simply further
    // down a list they have already drawn up.
    return player.researching === techId
      ? `${def.name} is already being researched`
      : `${def.name} is already in ${player.name}'s research plan`;
  }
  return null;
}

/**
 * Installs the plan a `chooseResearch` asked for. Validate with `researchError`
 * first; this writes.
 */
export function chooseResearchFor(
  state: GameState,
  playerId: number,
  techId: TechId,
  mode: ResearchQueueMode,
): void {
  const player = playerById(state, playerId);
  if (!player) return;
  writeResearchPlan(player, plannedResearch(state, playerId, techId, mode));
}

/**
 * The plan with `techId` — and everything behind it that only made sense
 * *because* of it — taken out.
 *
 * "Depended on it" is transitive and is asked of the tree, not of the list: a
 * later entry goes too when any of its prerequisites has already been dropped.
 * That is the only reading that leaves a plan a player can actually follow — a
 * queue holding Iron Working with Bronzeworking pulled out from under it is a
 * row `promoteResearchQueue` would have to skip anyway, and a queue that
 * silently skips things is a queue that lies about what it will learn.
 *
 * A technology the player already holds is never dropped by the cascade, because
 * it is not in the plan to begin with — this walks the plan, and the plan is
 * only ever unresearched nodes.
 */
export function researchPlanWithout(plan: readonly TechId[], techId: TechId): TechId[] {
  const dropped = new Set<TechId>([techId]);
  const kept: TechId[] = [];
  for (const id of plan) {
    if (dropped.has(id)) continue;
    if (techDef(id).prereqs.some((prereq) => dropped.has(prereq))) {
      dropped.add(id);
      continue;
    }
    kept.push(id);
  }
  return kept;
}

/**
 * Why this player cannot take this technology out of their plan, or `null`.
 *
 * `researchError`'s mirror, and it makes the same refusal for the same reason:
 * dropping something that is not there changes nothing, and an accepted no-op is
 * a log entry that says nothing.
 */
export function dequeueResearchError(
  state: GameState,
  playerId: number,
  techId: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (!isTechId(techId)) return `Unknown technology "${String(techId)}"`;
  if (!researchPlan(player).includes(techId)) {
    return `${techDef(techId).name} is not in ${player.name}'s research plan`;
  }
  return null;
}

/**
 * Takes a technology out of a plan. Validate with `dequeueResearchError` first;
 * this writes.
 */
export function dequeueResearchFor(
  state: GameState,
  playerId: number,
  techId: TechId,
): void {
  const player = playerById(state, playerId);
  if (!player) return;
  writeResearchPlan(player, researchPlanWithout(researchPlan(player), techId));
}

/**
 * Moves the front of the queue into `researching`, dropping anything that has
 * stopped making sense on the way.
 *
 * The second of `Player.researchQueue`'s two writers, and the one that runs
 * inside `settleResearch` — so the queue advances by exactly the same code
 * whether a turn's beakers finished the node or a ruin's star tablets did.
 *
 * Two things are dropped rather than researched, and both are states only a
 * *history* can produce: a technology the player has since come by another way
 * (a Great Library grant, a discovery), and one whose prerequisites are no
 * longer met — which today means somebody dequeued the node underneath it in a
 * build where that cascade did not exist, or hand-edited the save. Skipping and
 * keeping would leave a row the queue can never reach; dropping is the reading
 * that keeps "the plan is what will be learnt" true.
 */
function promoteResearchQueue(state: GameState, player: Player): void {
  const queue = player.researchQueue;
  if (!queue) return;
  while (queue.length > 0) {
    const next = queue.shift()!;
    if (player.techsResearched.includes(next) && techDef(next).repeatCostMultiplier === undefined) continue;
    if (!prereqsMet(state, player.id, next)) continue;
    // Through the one seam, with the aim already cleared by `settleResearch` —
    // so what is in the pool is overflow, it carries into the promoted node, and
    // it lands on top of whatever that node had banked from an earlier visit.
    aimResearchAt(player, next);
    break;
  }
  if (queue.length === 0) delete player.researchQueue;
}

/**
 * **The charter technologies this seat may not research**: every technology a
 * charter opens, less the ones its own drafted charters opened (Scientific
 * batch S0).
 *
 * The same reading `researchError` refuses by, asked once for a whole list, so
 * a walk over the tree can leave these out without asking the card rows once a
 * node. `availableTechs` and the bots' research goal search read it, so neither
 * offers or plans a node the reducer would refuse.
 */
export function techsShutByCharter(player: Player): TechId[] {
  return CHARTER_TECH_IDS.filter(id => !player.charteredTechs.includes(id));
}

/**
 * Every technology this player could start on right now, in the tree's own
 * order — so the screen's columns and this list can never disagree.
 *
 * Every row, the charter rows included, less the charter technologies this
 * seat has not drafted (`techsShutByCharter`): a node this list offers is a
 * node `researchError` accepts.
 */
export function availableTechs(state: GameState, playerId: number): TechId[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  const shut = techsShutByCharter(player);
  return ALL_TECH_IDS.filter(
    (id) =>
      (!player.techsResearched.includes(id) || techDef(id).repeatCostMultiplier !== undefined) && !shut.includes(id) && prereqsMet(state, playerId, id),
  );
}

// --- the turn phase ---------------------------------------------------------

/**
 * `advanceResearch`: spend each player's pool on the technology it is aimed at.
 *
 * Players are walked in `state.players` order and units in `state.units` order,
 * so two empires completing the same tech in the same resolution always resolve
 * identically — the phase is a pure function of the state, like every other one.
 *
 * A tech that cannot be paid for holds, keeping the pool: research is never
 * lost, only postponed. A completed tech is pushed onto `techsResearched` in
 * completion order (the array is the record of *when*, not just *what*), the
 * remainder stays in the pool as overflow, and `researching` is cleared so the
 * next choice is the player's. If the research queue names a next technology,
 * the remainder pays for it in the same turn (`settleResearchQueue`). Each
 * player finishes its whole chain before the next player in the sweep.
 */
export function advanceResearch(state: GameState): void {
  for (const player of state.players) {
    // The wild does not learn. It has no science, no aim and no tree of its own
    // — what it can field is read off the *real* empires every time it musters
    // (`barbarianTier` in `barbarians.ts`), so a barbarian seat in this sweep
    // would be a no-op that invited somebody to give it a starting kit.
    if (player.barbarian) continue;
    settleResearchQueue(state, player);
    // The retooling sweep runs **every** turn, not only on the turn a technology
    // lands, because since 2026-08-29 an upgrade can also be waiting on a
    // resource (`upgradeTargetFor`): the warriors an empire held at Iron
    // Working become swordsmen the resolution after its first iron is mined,
    // bought, or captured — whichever verb connected it. A sweep with nothing
    // to retool writes nothing, so a game without a gated line is untouched.
    upgradeUnits(state, player);
  }
}

/**
 * What spending this player's pool would complete, given a pool of `science`.
 *
 * The pure half of "would the current technology land", and the first of Entry
 * XVIII's three shapes one bucket over from production (plan · settle · windfall
 * wrapper). `science` defaults to the real pool; a caller weighing a boon that
 * has not landed yet — star tablets in a ruin — passes what the pool *would*
 * hold, which is what lets a choice card promise a completion before it is taken.
 *
 * `null` when there is nothing aimed at, when the aim names a technology this
 * build does not have, or when the beakers do not cover it.
 */
interface ResearchPlan {
  techId: TechId;
  /** Beakers the pool must give up. What is left is the overflow. */
  cost: number;
}

function planResearch(
  state: GameState,
  player: Player,
  science: number = player.sciencePool,
): ResearchPlan | null {
  const id = player.researching;
  if (id === null || !isTechId(id)) return null;
  const cost = foldTechCost(explainTechCost(state, player, id));
  if (science < cost) return null;
  return { techId: id, cost };
}

// --- the price ---------------------------------------------------------------

/** The walks `techChainOf` has made. The data never changes, and this is never iterated. */
const TECH_CHAINS = new Map<TechId, readonly TechId[]>();

/**
 * **A technology and the rows of its own age that lead to it**, the technology
 * first (batch DT8, The Court of Rudolf II). The walk follows `prereqs` and stops
 * at a parent of an earlier age. A row can never need a later age
 * (`techDataProblems` refuses one), so no row of this age lies behind that parent.
 *
 * It is made the first time it is asked, not when the module loads, because
 * `tech.ts` sits on function-level import cycles and must call nothing at load.
 */
export function techChainOf(id: TechId): readonly TechId[] {
  const held = TECH_CHAINS.get(id);
  if (held !== undefined) return held;
  const age = techDef(id).age;
  const chain: TechId[] = [id];
  for (let index = 0; index < chain.length; index++) {
    for (const parent of techDef(chain[index]!).prereqs) {
      if (techDef(parent).age === age && !chain.includes(parent)) chain.push(parent);
    }
  }
  TECH_CHAINS.set(id, chain);
  return chain;
}

/** One line of a technology's price. `foldTechCost` is the sum. */
export interface TechCostLine {
  /** What the line is, as the price list prints it ("Column 7"). */
  source: string;
  /** Beakers this line adds to the running price. Signed, and a whole number. */
  amount: number;
}

/**
 * **What a technology costs this empire**, as the ordered list the price is the
 * fold of (hard rule 5, said about a price; Scientific batch S0).
 *
 * Cost lines apply in this order:
 *
 *   1. **the column price**, which is the row's own `cost`. Every row, a
 *      charter row too, stores its column's price, so "a column is a price"
 *      holds across the whole table (`test/sim/tech.test.ts` pins it);
 *   2. The base discount for a charter technology.
 *   3. **one line for each card percentage** that reaches this technology:
 *      the retired The Commonplace Book's `charterTechCost` for a charter row,
 *      and The Translation Movement's `gapTechCost` for an ordinary row in the
 *      gap, one an empire this seat has met already knows (`techGap`,
 *      `rivals.ts`; Scientific batch S3). The gap holds no charter technology,
 *      so the two rules never reach the same row (the triage's readings 2 and
 *      15). An ordinary row also takes The Court of Rudolf II's `techPrice`
 *      lines (`cardTechPriceLines`, batch DT8), which a charter row never does.
 *      The percentages are added together and applied once, to the base
 *      price. They never compound.
 *
 * Charter research starts at the configured share of its column price. The
 * price list shows that reduction separately. Card changes still add together
 * and apply to this base once, so the interface and every payer use one price.
 *
 * **Floored once.** The total is one floor of the exact product, computed in
 * whole numbers. Each line carries the difference it makes to the running
 * figure, so the lines are whole numbers and still sum to the total:
 * `explainBuildingCost`'s bargain, for its reason (a price list a surface
 * prints must add up). A card line is the change its percentage makes when it
 * joins the sum of the ones before it.
 *
 * A technology with no card on it is one line, its column price. The price
 * never falls below one beaker: a free node would complete the turn it was
 * chosen, every turn.
 */
export function explainTechCost(
  state: GameState,
  player: Player,
  tech: TechId,
  // A proposal can compare a specific partner with no alliance before either side signs.
  learningPartner: number | null = allyBy(state, player.id, 'learning') ?? null,
): TechCostLine[] {
  const def = techDef(tech);
  const repeats = player.researchRepeats?.[tech] ?? 0;
  const column = def.cost * (def.repeatCostMultiplier ?? 1) ** repeats;
  const source = def.repeatCostMultiplier === undefined ? `Column ${techColumn(tech)}` : `${def.name} · completion ${repeats + 1}`;
  const lines: TechCostLine[] = [{ source, amount: column }];
  const charter = def.charter === true;
  let running = column;
  const basePrice = charter ? column * RULES.research.charterCostPercent / 100 : column;
  if (charter) {
    running = Math.max(1, Math.floor(basePrice));
    lines.push({ source: `Charter technology ${RULES.research.charterCostPercent}% of column price`, amount: running - column });
  }

  // The cards that reach this row: the charter rule for a charter row. For an
  // ordinary row, the gap rule if an empire this seat has met already knows it,
  // then the `techPrice` rows that name it. The gap is asked only when a gap card
  // is seated, because it walks the met empires' research.
  let cards = charter ? cardRulePercent(state, player.id, 'charterTechCost') : [];
  if (!charter) {
    const gapCards = cardRulePercent(state, player.id, 'gapTechCost');
    if (gapCards.length > 0 && techGap(state, player.id).includes(tech)) cards = gapCards;
  }
  const priced = cardTechPriceLines(state, player.id, tech);
  if (priced.length > 0) cards = [...cards, ...priced];

  // The cards, added together and applied once to the column price.
  let percent = 0;
  for (const card of cards) {
    percent += card.percent;
    const factor = Math.max(0, 100 + percent);
    const scaled = (basePrice * factor) / 100;
    const total = Math.max(1, Math.floor(scaled + Number.EPSILON * scaled));
    const sign = card.percent > 0 ? '+' : '';
    const label = card.percent === -100 / 3 ? '−33⅓' : sign + String(card.percent);
    lines.push({ source: `${card.source} ${label}%`, amount: total - running });
    running = total;
  }
  // **More science toward a technology another empire knows**: the learning
  // alliance, and The Foreign Correspondents for an empire this one trades with.
  // The pool is one figure for every technology, so the extra science is counted
  // here, as less science still to pay. The percentages are added before the one
  // division, and each line shows what its own percentage takes off.
  const helps = cardPartnerScience(state, player.id, tech);
  if (learningPartner !== null && playerById(state, learningPartner)?.techsResearched.includes(tech) === true) {
    helps.unshift({
      source: 'Learning alliance',
      percent: RULES.pacts.learningSciencePercent * alliancePayTimes(state, player.id),
    });
  }
  const unhelped = running;
  let science = 0;
  for (const help of helps) {
    science += help.percent;
    const total = Math.max(1, Math.ceil((unhelped * 100) / (100 + science)));
    lines.push({ source: `${help.source}: +${help.percent}% science`, amount: total - running });
    running = total;
  }
  return lines;
}

/**
 * What a technology costs this empire: the fold of `explainTechCost`, and the
 * only sum of one. The lines are whole numbers, so the one floor here changes
 * nothing today; it is the floor reading 13 asks for, said where the sum is.
 *
 * Every reader of a technology's price in the simulation reads this:
 * `planResearch` (so `settleResearch` charges it), `turnsToTech`,
 * `queueTurns`, the Great Library's shortfall (`cities.ts`) and Copying the
 * Enemy's share (`statecraft/evaluator.ts`).
 */
export function foldTechCost(lines: readonly TechCostLine[]): number {
  let total = 0;
  for (const line of lines) total += line.amount;
  return Math.floor(total);
}

/** What a research settlement did, for the caller that has to say so out loud. */
interface ResearchCompletion {
  player: Player;
  techId: TechId;
  /** The display name of what landed — "Bronzeworking". */
  name: string;
  /** Beakers taken out of the pool. What is left is the overflow. */
  cost: number;
}

/**
 * Completes **one** technology for this player, if the pool covers it. The one
 * research-completion routine in the game. `settleResearchQueue` calls it
 * again and again until the pool or the queue runs out, so a settlement can
 * finish several technologies. This function still settles one.
 *
 * Entry XVIII's deliberately-unbuilt seam, built (Entry XX) on the day a windfall
 * existed to serve it: a ruin's star tablets pay a flat 15🔬, and a boon that
 * covers the current technology has to finish it *that instant* by exactly the
 * code the phase finishes one with — or the two paths drift about the overflow,
 * about the auto-upgrade sweep, or about whether `researching` is cleared.
 *
 * Everything the phase used to do inline happens here and in this order, and each
 * line is a rule: the pool pays (**keeping the remainder** as overflow, which is
 * what makes a windfall behave like a very good turn's science), the aim is
 * cleared so the *next* choice is the player's — which is what the End Turn
 * research blocker then asks for — the technology is pushed onto
 * `techsResearched` in completion order, and the army marches up its upgrade
 * chains so it is never a turn behind the tree.
 *
 * A hand-edited save can name a technology that no longer exists; the aim is
 * dropped rather than blocking the player's research forever.
 */
export function settleResearch(state: GameState, player: Player): ResearchCompletion | null {
  const id = player.researching;
  if (id === null) return null;
  if (!isTechId(id)) {
    player.researching = null;
    return null;
  }
  const plan = planResearch(state, player);
  if (!plan) return null;

  // The era **before** the node lands, so "did this technology open a new age"
  // is a comparison rather than a flag anybody has to maintain. It is the whole
  // of First Light of the Æra, and it is asked here — inside the one research
  // completion routine — so a boon that finished the tech earns it exactly as a
  // turn's beakers would.
  const eraBefore = highestAge(player.techsResearched);
  player.sciencePool -= plan.cost;
  // The banks are a line of the meters too — see `collectYields` (batch M3).
  bumpEconomy(state);
  // **The one excused write of `researching`** (schema 111). Every other move of
  // the aim goes through `aimResearchAt` so the beakers stay with the node they
  // were spent on; this one must not, because the node was *paid for* and what
  // is left in the pool is overflow. Parking it under the technology that just
  // landed would bury it in a bucket nobody can ever spend.
  player.researching = null;
  // And the bucket that node may have had from an earlier visit goes with it —
  // a technology arrived at by a grant while beakers sat under its name must not
  // hand them back as a windfall.
  clearTechProgress(player, plan.techId);
  if (!player.techsResearched.includes(plan.techId)) player.techsResearched.push(plan.techId);
  // The War Academies ask whether a technology was completed this turn. Every
  // seat has ended its turn only while the end of a turn resolves, and then the
  // next turn is the first in which the player can act on it.
  player.technologyTurn = allTurnsEnded(state) ? state.turn + 1 : state.turn;
  if (player.techOffers !== undefined) {
    player.techOffers = player.techOffers.map(offer => ({ ...offer,
      options: offer.options.filter(id => !player.techsResearched.includes(id)),
    })).filter(offer => offer.options.length > 0);
    if (player.techOffers.length === 0) delete player.techOffers;
  }
  if (techDef(plan.techId).repeatCostMultiplier !== undefined) {
    const repeats = player.researchRepeats ??= {};
    repeats[plan.techId] = (repeats[plan.techId] ?? 0) + 1;
  }
  // **A technology is `liveEffects`' tenth source and a reveal for the ground**
  // (batch M3, `slate.ts`): a node's gift can be a rule the meters fold, and
  // `resourceIsVisibleTo` gates what `controlledHoldings` may even name. The age
  // it advances is read by `explainAuthority` on the same line. Announced at the
  // push, so the promotion and the era clause below read the empire that holds
  // it.
  bumpEconomy(state);
  // The queue advances **here**, inside the one completion routine, and *after*
  // the push — so the promoted node's prerequisites are read against the tree
  // the player holds now rather than the one they held a line ago. It is the
  // whole reason a windfall and a turn's beakers cannot disagree about what is
  // researched next: `settleResearchWindfall` is this function with a refresh
  // around it. The overflow is untouched and pays for whatever came up, exactly
  // as it paid for whatever the player chose by hand before a queue existed.
  promoteResearchQueue(state, player);
  if (highestAge(player.techsResearched) > eraBefore) {
    // The one moment in the game that knows an empire has *entered* an age
    // rather than merely standing in one. The Long Count used to pay a die of
    // the Magister here; the dice went with schema 71 (`docs/history/fewer-things.md`
    // §1) and what the node pays now is the reroll's door, which is a gate a
    // verb asks about and never a payout.
    awardOccasion(state, player.id, 'ageEntered');
    payWindfallGrants(state, player, windfallPayout(state, player.id, 'ageEntered', 0, 0));
    // What every card has paid so far, written down under the new age, so the
    // best cards of the age that just ended can be read (`cardPayouts.ts`).
    markAgeTally(player, highestAge(player.techsResearched));
  }
  // Completion grants use the same path for ordinary research and windfalls.
  // The grant row decides whether a repeated technology can pay another bead.
  const bead = techDef(plan.techId).paysBead;
  if (bead !== undefined) awardBeadGrant(state, player.id, bead);
  const grants = techDef(plan.techId).onComplete;
  if (grants) payImmediateGrants(state, player, plan.techId, grants);
  // **The Great Enquiry's**, beside it and on the same principle: a node of the
  // *last* age of the chart is the deed, the running tally is a read of the list
  // the line above just pushed to, and the card decides whether that tally is
  // worth a bead. `TECH_AGES` says which age is last rather than a numeral here,
  // so a fifth age with nodes in it moves this with the chart.
  // A charter row of the last age is not one of its nodes (reading 1), so it
  // is no deed and its count would not move.
  if (techDef(plan.techId).age === LAST_TECH_AGE && !isCharterTech(plan.techId)) {
  }
  upgradeUnits(state, player);
  // The Lyceum's fifteen. Inside the one completion routine (Entry XVIII.1), so
  // a technology finished by star tablets pays the same verse as one finished by
  // a turn's beakers — and the culture it pays settles its own bucket at once,
  // which can hand the empire a draft on the turn it learnt something.
  //
  // **The guard reads every half of the payout, not only the coin** (batch GP1,
  // 2026-09-09). Roger Bacon hangs three turns of grain and hammers on a
  // technology and hands over no yield at all, so a test for `grants` alone read
  // the whole rider as empty and dropped a legacy on the floor. It is
  // `purchase.ts`' own widened guard — the one Crassus' timed bill earned at its
  // own seam — said here for its reason exactly: a rider is a *payout*, and
  // asking whether one of its five lists is full is asking the wrong question.
  // **The patent roll** — The Patent Rolls, and the one ledger in this game
  // whose key is the *world's*: being first here means being before everybody,
  // so the second empire to finish a node writes nothing and is told so
  // (`markFirst`, `WORLD_FIRST_KINDS`). Marked before the payout is composed,
  // because a rider asks the world what was first and never decides it.
  //
  // The contention is settled by the order this phase already walks —
  // `realPlayers` order within the research sweep, log order within a turn — and
  // that is stated on `markFirst` rather than re-argued here.
  //
  // **A charter technology is never a world first** (Scientific batch S0,
  // reading 16). Only its charter's holders may research it, so "before any
  // other empire" would be a race most of the world may not enter. It marks
  // nothing, and every reading of a first (The Prize Essay among them) leaves
  // it out.
  const firsts: FirstKind[] = [];
  if (!isCharterTech(plan.techId) && markFirst(state, player.id, 'techWorld', plan.techId)) {
    firsts.push('techWorld');
    closeTheBook(state, player, plan.techId);
  }
  // **The research record** (Scientific batch S6): the moment written down
  // for every seated Order that counts technologies (The Astronomical
  // Diaries) or charter technologies (The Royal Charter Commission). It
  // carries the technology for a commission's `tech` floor. Under The Age of
  // Reason each completion counts twice (`techCountsFor`).
  const counts = techCountsFor(state, player.id);
  const record = { tech: plan.techId };
  recordScalingOccasion(state, player.id, 'techCompleted', counts, record);
  if (isCharterTech(plan.techId)) {
    recordScalingOccasion(state, player.id, 'charterTechCompleted', counts, record);
  }
  // The technology itself travels with the occasion since Dominion batch D5:
  // The Armourers' Secret raises the units it unlocks. Since Scientific batch
  // S6 its price travels too: The Scholars' Fame pays a share of what the seat
  // paid (`techCost`, the triage's reading 39).
  const rider = windfallPayout(state, player.id, 'tech', 0, 0, {
    firsts,
    tech: plan.techId,
    techCost: plan.cost,
  });
  // The evaluator's own emptiness test since Scientific batch S6: the old
  // guard read four of the payout's lists and dropped a rider that paid
  // renown alone (The Scholars' Fame).
  if (!windfallPayoutIsEmpty(rider)) {
    const touched = payWindfallGrants(state, player, rider);
    // Food and production a rider paid settle at once, as a cleared camp's do
    // (The Royal Workshops' and The Journeymen's production).
    for (const town of touched) {
      if (!settleGrowthWindfall(state, town)) settleProductionWindfall(state, town);
    }
    settleCultureWindfall(state, player);
  }
  // **The Court of Rudolf II** (`techStartsSymposium`): a Symposium's effect in
  // each town the rule reaches. Last, so the towns are read as the technology
  // and its riders left them. Entry 41 of `refreshCityDerived`'s register.
  const celebrating = townsUnderRule(state, player.id, 'techStartsSymposium');
  for (const town of celebrating) stampProjectEffect(state, town, 'symposium');
  for (const town of celebrating) refreshCityDerived(state, town);
  return { player, techId: plan.techId, name: techDef(plan.techId).name, cost: plan.cost };
}

/**
 * **Settles this player's research as far as the pool pays** (the ruling of
 * 2026-11-23, `docs/flags.md`). This is the loop around `settleResearch`, which
 * completes one technology. The end-of-turn phase and every windfall reach the
 * research through here.
 *
 * `settleResearch` promotes the next node of the research queue when a
 * technology lands, and the remainder of the pool carries into it. Each step
 * prices the new aim again. The chain stops:
 *   - when the pool cannot pay for the aim;
 *   - when the queue is empty, so nothing is aimed at. The remainder stays in
 *     the pool for the next choice, as before the ruling;
 *   - after as many steps as the plan had nodes at the start. Every step that
 *     goes on completes the aim and takes the next node off the queue, so an
 *     ordinary game never reaches this limit. It is the guard that stops the
 *     loop if a completion ever adds a node to the plan.
 *
 * Returns every technology that landed, in order. The list is empty when none
 * did.
 */
export function settleResearchQueue(state: GameState, player: Player): ResearchCompletion[] {
  const done: ResearchCompletion[] = [];
  const steps = researchPlan(player).length;
  for (let step = 0; step < steps; step++) {
    const landed = settleResearch(state, player);
    if (landed === null) break;
    done.push(landed);
  }
  return done;
}

/** Preserve research already put into the current plan when a captured city supplies another technology. */
export function grantCapturedTechnology(state: GameState, player: Player, tech: TechId): void {
  if (player.techsResearched.includes(tech)) return;
  if (player.researching !== tech) {
    if (player.researching === null) {
      // A free technology leaves unassigned science available for the next research order.
      const cost = foldTechCost(explainTechCost(state, player, tech));
      bankTowardTech(state, player, tech, Math.max(0, cost - (player.techProgress?.[tech] ?? 0)));
    }
    const remaining = researchPlan(player).filter(id => id !== tech);
    writeResearchPlan(player, [tech, ...remaining]);
  }
  completeCurrentResearch(state, player);
}

/**
 * Cover only the remaining cost. The usual settlement advances the queue and
 * pays its rewards. The first completion in the list is the current
 * technology. Any after it are the queue, paid for by what was left in the
 * pool. The list is empty when nothing was aimed at.
 */
export function completeCurrentResearch(state: GameState, player: Player): ResearchCompletion[] {
  const id = player.researching;
  if (!id || !isTechId(id)) return [];
  const cost = foldTechCost(explainTechCost(state, player, id));
  if (player.sciencePool < cost) {
    addWagerCount(state, player.id, 'scienceCulture', cost - player.sciencePool);
    player.sciencePool = cost;
    bumpEconomy(state);
  }
  return settleResearchWindfall(state, player);
}

/**
 * **What it costs this empire to finish its current research with gold**,
 * under the `goldBuysResearch` rule (The Longitude Prize, the Commerce
 * Doctrines of 2026-12-16), or `null` when it has no such rule or is
 * researching nothing.
 *
 * `science` is what the node still needs: its cost (`explainTechCost`) less
 * what the pool holds. `gold` is that times the card's gold per science
 * (`cardResearchGoldPerScience`), rounded up once, so a fraction of a coin is
 * never given away. The purchase riders that change a town's purchase price
 * are not read here: the card names its own price.
 *
 * The one reading of the price. `researchPurchaseError` gates on it,
 * `buyResearchAt` charges it, and the star chart's button prints it.
 */
export function explainResearchPurchase(
  state: GameState,
  player: Player,
): { techId: TechId; science: number; gold: number; card: string } | null {
  const rate = cardResearchGoldPerScience(state, player.id);
  if (rate === null) return null;
  const card = cardHoldingRule(state, player.id, 'goldBuysResearch');
  if (card === null) return null;
  const id = player.researching;
  if (!id || !isTechId(id)) return null;
  const cost = foldTechCost(explainTechCost(state, player, id));
  const science = Math.max(0, cost - player.sciencePool);
  return { techId: id, science, gold: Math.ceil(science * rate), card };
}

/**
 * **Why this empire may not buy its current research now**, or `null` when it
 * may. Asked by the `buyResearch` command before anything moves, and by the
 * star chart before it offers the button, so the two cannot disagree.
 *
 * The treasury test is `spendableGold`, the one every purchase asks, so The
 * Trapezitai's credit lets the treasury go below zero here as it does at a
 * town's counter.
 */
export function researchPurchaseError(
  state: GameState,
  playerId: number,
  /** Faith pays the same figure under The Commendams. */
  currency: 'gold' | 'faith' = 'gold',
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (cardHoldingRule(state, playerId, 'goldBuysResearch') === null) {
    return `${player.name} holds no card that lets gold buy research`;
  }
  if (currency !== 'gold' && !(currency === 'faith' && faithPaysForGold(state, playerId, 'goldBuysResearch'))) {
    return `Research is bought with gold, not ${String(currency)}`;
  }
  const price = explainResearchPurchase(state, player);
  if (price === null) return `${player.name} is not researching anything`;
  const name = techDef(price.techId).name;
  if (price.science <= 0) return `${name} needs no more science`;
  const purse = currency === 'faith' ? Math.floor(player.faithPool) : spendableGold(state, playerId);
  if (purse < price.gold) {
    return `Finishing ${name} costs ${price.gold} ${currency}, and ${player.name} can spend ${Math.max(0, purse)}`;
  }
  return null;
}

/**
 * **Buys the rest of this empire's current research with gold** and settles
 * it. The caller has asked `researchPurchaseError`.
 *
 * The gold goes through `buyWithGold`, as a town's purchase does, so the
 * wager on purchases counts it and the cards that pay on a purchase pay
 * (`payOccasionRiders`). The pool is then raised to the node's cost and the
 * research settles through `settleResearchWindfall`, the mid-turn entry point
 * that re-seats every town. The science is bought, not earned, so the wager
 * on science and culture does not count it. Returns the technologies that
 * landed.
 */
export function buyResearchAt(
  state: GameState,
  player: Player,
  currency: 'gold' | 'faith' = 'gold',
): ResearchCompletion[] {
  const price = explainResearchPurchase(state, player);
  if (price === null || price.science <= 0) return [];
  if (currency === 'faith') buyWithFaith(state, player, price.gold);
  else buyWithGold(state, player, price.gold);
  payOccasionRiders(state, player, 'purchase', undefined, currency === 'faith' ? { faith: price.gold } : { gold: price.gold });
  // The riders may have paid science and settled the node already.
  if (player.researching !== price.techId) return [];
  const cost = foldTechCost(explainTechCost(state, player, price.techId));
  if (player.sciencePool < cost) {
    player.sciencePool = cost;
    bumpEconomy(state);
  }
  return settleResearchWindfall(state, player);
}

/**
 * The mid-turn entry point: settle, then refresh what the open panels read.
 *
 * `settleProductionWindfall`'s twin two buckets over, and the **widest** of the
 * three: a technology is an empire-wide fact about what ground is worth. A
 * completed node can add a renewal to every farm on a river and can reveal a
 * resource that was paying nothing an hour ago (Entry XIX.A — the reveal gate
 * binds the label, the access *and* the yield), and the citizen who should move
 * is in whichever town happens to stand on the seam. So every one of this
 * player's cities is re-seated rather than one, through the one helper the
 * register in `refreshCityDerived` is the docblock of.
 *
 * It is still one call per city with no allocation, and it is still safe for the
 * reason every entry in that register is safe: assignment is idempotent and
 * derived, and `collectYields` reaches the same answer next turn.
 *
 * Every future windfall that pays beakers calls **this**, never `settleResearch`
 * directly.
 *
 * A windfall settles the research as far as the pool pays, as the end-of-turn
 * phase does (`settleResearchQueue`). It returns every technology that landed,
 * in order, and an empty list when none did. The cities are re-seated once,
 * after the whole chain.
 */
export function settleResearchWindfall(
  state: GameState,
  player: Player,
): ResearchCompletion[] {
  const done = settleResearchQueue(state, player);
  // The science a card paid has been settled (`cardPayouts.ts`).
  settleCardPayouts(player, 'science', undefined, done.length === 0 ? null : { kind: 'tech', name: techDef(done[0]!.techId).name });
  if (done.length === 0) return done;
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    refreshCityDerived(state, city);
  }
  return done;
}

/**
 * A one-time boon of `grant` beakers would complete *this* — or `null`.
 *
 * `productionSettledBy`'s sibling, and the reason a choice card does no
 * arithmetic of its own: "+15🔬 · completes Mining!" asks `planResearch` with the
 * pool the boon would leave, so the promise on the button is made by the function
 * that will keep it.
 */
export function researchSettledBy(
  state: GameState,
  player: Player,
  grant: number,
): string | null {
  const plan = planResearch(state, player, player.sciencePool + grant);
  return plan === null ? null : techDef(plan.techId).name;
}

/**
 * Marches every one of this player's units as far up its upgrade chain as their
 * technologies now allow, in place.
 *
 * Called the instant a tech completes, so the army is never a turn behind the
 * tree. Five things are preserved and each is a rule:
 *
 *   · the unit's **id**, so a selection, a standing order and an animation all
 *     survive the upgrade — this is the same piece, better armed.
 *   · its **tile**, because an upgrade is not a movement.
 *   · its **fraction** of health, not its hit points: a warrior at 60% is a
 *     swordsman at 60%. Upgrading is not a way to heal, and a unit whose type
 *     gained maximum hit points does not arrive already wounded either.
 *   · its **movement left**, clamped to the new type's allowance — a chariot
 *     that becomes something slower cannot keep the difference.
 *   · its **experience** (batch WC3), and so its rank: a Veteran warrior is a
 *     Veteran swordsman. Nothing here touches `Unit.experience`, because only
 *     the type changes; `test/sim/ranks.test.ts` pins it.
 *
 * The chain is walked rather than stepped, so a unit that missed a generation
 * (a hand-built state, a scenario, or a save from before its line existed)
 * catches all the way up rather than one rung per tech.
 *
 * `retoolCost` is charged per unit from the owner's treasury, in `state.units`
 * order; at the v0 setting of 0 nothing is charged. A player who runs out
 * mid-sweep simply stops upgrading — the units that did not upgrade are not
 * lost, and the next completed tech will try again.
 */
export function upgradeUnits(state: GameState, player: Player): void {
  for (const unit of state.units) {
    if (unit.ownerId === player.id) upgradeOne(state, player, unit);
  }
}

/** One piece that a sweep upgraded: what it was, what it is, and what that took. */
export interface UnitUpgrade {
  unitId: number;
  from: UnitTypeId;
  to: UnitTypeId;
  /** Health after the upgrade less health before it. */
  healthGained: number;
  /** The highest health of the old type and of the new one, for this piece. */
  maxHealth: { before: number; after: number };
  /** Gold charged (`RESEARCH.retoolCost`). */
  gold: number;
  /** It needs a strategic resource that its old type did not need, and holds a copy now. */
  takesCopy: boolean;
}

/** Upgrades one piece as far as its owner can take it, or answers `null` and changes nothing. */
function upgradeOne(state: GameState, player: Player, unit: Unit): UnitUpgrade | null {
  const cost = RESEARCH.retoolCost;
  const climb = upgradeClimb(state, unit.ownerId, unit.type, liftsResourceGate(state, unit));
  if (climb === null) return null;
  if (cost > 0) {
    if (player.gold < cost) return null;
    player.gold -= cost;
    // The banks are a line of the meters too — see `collectYields` (batch M3).
    bumpEconomy(state);
  }
  const empireHp = unitHealthBonus(state, unit.ownerId);
  const from = unit.type;
  const health = unitHp(unit, empireHp);
  const before = unitMaxHp(unit, empireHp);
  applyUpgrade(unit, climb.target, empireHp);
  // **The Model Army** (Scientific batch S9; the triage's reading 42): a
  // piece that climbed past a resource gate the law lifted holds no copy,
  // now or later. `resolveCommitments` (`cities.ts`) skips it.
  if (climb.lifted) unit.unsupplied = true;
  // **The Field Refits** (Scientific batch S9; the triage's reading 41): the
  // upgrade heals the piece fully, asked of the piece as it now is, so a row
  // narrowed by `class` reads the new type. This is the one exception to
  // "upgrading is not a way to heal" above, and only while the card is held.
  if (cardBehaviorRuleFor(state, unit, 'upgradeHeals')) unit.hp = unitMaxHp(unit, empireHp);
  // **The Nassau Reforms** (batch DT14; S16 and reading 32): one climb adds the
  // figure once, however many rungs it crossed. It goes on the stamp, which adds
  // to whatever the piece was born with and stays when the card is gone.
  const drilled = cardUpgradeStrength(state, unit);
  if (drilled !== 0) {
    unit.stamp = { ...unit.stamp, strength: (unit.stamp?.strength ?? 0) + drilled };
  }
  const held = requiredResourcesOf(unitDef(from));
  const wants = requiredResourcesOf(unitDef(unit.type));
  return {
    unitId: unit.id,
    from,
    to: unit.type,
    healthGained: unitHp(unit, empireHp) - health,
    maxHealth: { before, after: unitMaxHp(unit, empireHp) },
    gold: cost,
    takesCopy: !climb.lifted && wants.length > 0 && !wants.some((id) => held.includes(id)),
  };
}

/**
 * **What the army would become on the turn these technologies are known**, and the
 * board it would stand on.
 *
 * It runs the sweep itself (`upgradeOne`, in `state.units` order), so each upgrade
 * takes its copy of a resource before the next piece asks for one. The board it runs
 * on shares the map and the towns with the real one and has its own units and its
 * own record of this player. So nothing real changes, and a preview costs one walk
 * of the army and not a copy of the map. A board that an earlier preview returned
 * may be handed in again, to carry the army along a road of several technologies.
 */
export function previewUpgrades(
  state: GameState,
  playerId: number,
  techs: readonly TechId[],
): { board: GameState; upgrades: UnitUpgrade[] } {
  const board: GameState = {
    ...state,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, techsResearched: [...player.techsResearched, ...techs] } : player,
    ),
    units: state.units.map((unit) => (unit.ownerId === playerId ? { ...unit } : unit)),
  };
  const player = playerById(board, playerId);
  const upgrades: UnitUpgrade[] = [];
  if (player === undefined) return { board, upgrades };
  for (const unit of board.units) {
    if (unit.ownerId !== playerId) continue;
    const upgrade = upgradeOne(board, player, unit);
    if (upgrade !== null) upgrades.push(upgrade);
  }
  return { board, upgrades };
}

/**
 * The best type a unit could become right now, or `null` when it is already
 * there. Pure: the tech screen can ask what an upgrade *would* be.
 *
 * **The piece's own reading** since Scientific batch S9: under The Model Army
 * (`upgradeIgnoresResource`) the strategic resource does not stop the climb,
 * for a piece on the board only. A new unit still needs the resource, which
 * is why `upgradeTargetForType`, the build list's reading, keeps the gate.
 */
export function upgradeTargetFor(state: GameState, unit: Unit): UnitTypeId | null {
  return upgradeClimb(state, unit.ownerId, unit.type, liftsResourceGate(state, unit))?.target ?? null;
}

/** Does this piece's owner's law lift the resource gate on its upgrades? The Model Army. */
function liftsResourceGate(state: GameState, unit: Unit): boolean {
  return cardBehaviorRuleFor(state, unit, 'upgradeIgnoresResource');
}

/**
 * The same walk asked of a **type** rather than of a piece: how far up its
 * chain could this empire march one of these today, or `null` when this is
 * already the best it could field.
 *
 * Two readings of one question, which is why there is one function. The piece's
 * reading is `upgradeTargetFor` — *what does this warrior become*. The type's
 * reading is **obsolescence** (user, 2026-09-03 — "once a unit is obsolete,
 * please remove it from the build queue"): a row this empire could already
 * replace has no business on a build list, and the answer is not "is there a
 * better row in the data" but "would a piece of this type upgrade the moment it
 * left the barracks". A town that hammered out a warrior it would immediately
 * retool spent ten hammers on the retooling.
 *
 * The exception the ruling names is therefore not a clause of its own: the walk
 * already stops at a rung the empire cannot field, so a warrior stays on the
 * list exactly as long as the swordsman above it is out of reach — *"only show
 * the antiquated unit if the empire doesn't have access to a prerequisite
 * strategic resource"*. One walk, so the list and the army can never disagree
 * about which piece an age is owed.
 *
 * The three ways the climb stops are the three `buildError` refuses on, asked
 * of the **successor**: no technology names it yet (`isUnlocked`), no
 * technology names it *at all* in this build of the data (`awaitsTech`, the
 * Æra V hulls — a row nobody can reach is not a replacement for anything), and
 * a strategic resource the empire does not control. It stops rather than skips,
 * because a chain is a chain — nobody becomes a longswordsman without having
 * been a swordsman.
 */
export function upgradeTargetForType(
  state: GameState,
  playerId: number,
  type: UnitTypeId,
): UnitTypeId | null {
  return upgradeClimb(state, playerId, type, false)?.target ?? null;
}

/**
 * **The climb itself**, for both readings: the best rung reached, and whether
 * a resource gate was lifted on the way (`lift`, The Model Army), or `null`
 * when the type climbs nowhere.
 *
 * The technology gate is the tree's (`unlockedFor` without The Prototype
 * Works' arm, Scientific batch S9): a rung of the research under way is not
 * yet a rung the army has, and an answer that went backwards when research
 * moved on would be no answer to "what does this warrior become".
 */
function upgradeClimb(
  state: GameState,
  playerId: number,
  type: UnitTypeId,
  lift: boolean,
): { target: UnitTypeId; lifted: boolean } | null {
  let current = type;
  let lifted = false;
  for (;;) {
    const next = unitDef(current).upgradesTo;
    if (next === undefined) break;
    if (!unlockedFor(state, playerId, 'unit', next, undefined, false)) break;
    if (unitDef(next).awaitsTech === true) break;
    // The gate `buildError` keeps at the queue: a rung that needs iron is not
    // climbed until the empire controls iron (user, 2026-08-29 — "iron working
    // should only upgrade warriors when iron is available").
    //
    // **Since batch R1 the copy has to be free as well, and the climb may carry
    // one up with it.** Two arms, and the second is the subtlety:
    //
    //   · a rung that shares a resource with the one below it costs no new copy.
    //     A swordsman becoming a longswordsman was already holding an iron and
    //     goes on holding the same one — the piece changes type, the ledger does
    //     not move — so asking for a spare here would refuse every piece its own
    //     copy and freeze the whole sword line at the first rung;
    //   · a rung that needs something the rung below did not needs a copy
    //     nobody is using. A warrior climbing to a swordsman is a *new* claim on
    //     the empire's iron, so **an upgrade can be blocked by your own army**:
    //     three swordsmen on three iron means the fourth warrior stays a
    //     warrior. That surprises a player, and it is Civ 5's behaviour and the
    //     honest reading of ruling 5 — a copy already spent is spent.
    //
    // Sharing is asked of the whole list on both sides, so a pair inherits it:
    // a chariot that accepts horses or camels climbing to a horseman that
    // accepts the same two carries whichever copy it holds.
    //
    // **Under The Model Army the gate does not stop a piece** (Scientific batch
    // S9): the rung is climbed anyway, and the climb says so, so the piece is
    // marked as holding no copy.
    const wants = requiredResourcesOf(unitDef(next));
    if (wants.length > 0) {
      const holds = requiredResourcesOf(unitDef(current));
      const carried = wants.some((resource) => holds.includes(resource));
      const refused = carried
        ? !controlsAnyOf(state, playerId, wants)
        : !canSpareAnyOf(state, playerId, wants);
      if (refused) {
        if (!lift) break;
        lifted = true;
      }
    }
    current = next;
  }
  return current === type ? null : { target: current, lifted };
}

/** Retypes a unit, keeping its health fraction and capping its movement. */
function applyUpgrade(unit: Unit, target: UnitTypeId, empireHp: number): void {
  // Both maxima are the **piece's** (`unitMaxHp`), which is what keeps a stamp
  // whole across an upgrade: a warrior at 110 of 110 becomes a swordsman at
  // full health rather than at ten points over a sheet that never knew about
  // The Muster Roll. The stamp travels with the piece; only the type changes.
  //
  // The empire's own share is handed in and used on **both** sides for the same
  // reason (batch R2): a fraction taken against a maximum that included iron's
  // ten points and then applied to one that did not would quietly wound every
  // piece an empire upgraded. `unitMaxHp` decides for itself whether the piece
  // may spend it, so a civilian is unaffected on either side.
  const beforeMax = unitMaxHp(unit, empireHp);
  const after = unitDef(target);
  // `unitHp` and not the raw field: a piece standing above a maximum that shrank
  // under it upgrades from the health it actually has.
  const fraction = beforeMax > 0 ? unitHp(unit, empireHp) / beforeMax : 1;
  unit.type = target;
  const afterMax = unitMaxHp(unit, empireHp);
  // Rounded, floored at one hit point: a unit that survived its upgrade is
  // alive, however unkind the arithmetic.
  unit.hp = Math.max(1, Math.min(afterMax, Math.round(afterMax * fraction)));
  unit.movesLeft = Math.min(unit.movesLeft, after.movement);
}

// --- glanceable numbers -----------------------------------------------------

/**
 * Beakers this player's cities make in a turn.
 *
 * The same `foldCity` the pipeline banks, summed — so the "~N turns" on the
 * tech screen is the rate the next resolution will actually add.
 */
export function playerScience(state: GameState, playerId: number): number {
  let total = 0;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    total += foldCity(state, city).science;
  }
  return total;
}

/**
 * Turns until this player could complete a technology at their current rate, or
 * `null` when they never would (no science at all).
 *
 * Every tech is measured against **its own bucket** since schema 111, because
 * that is what the model is: beakers stay with the node they were spent on, so
 * a node three columns away is quoted at full price unless the empire has
 * already put something into it, and the number it shows is the honest answer to
 * "and if I went for that one instead?".
 *
 * `rate` is the empire's beakers a turn, and it is a parameter only because the
 * star chart asks this question twenty-seven times in a row about one empire —
 * `playerScience` sums `foldCity` over every city, so a chart that let each
 * node fetch it again priced a forty-city empire forty times a node. Handed in
 * or fetched, the arithmetic is this one line: there is no second reading of the
 * schedule anywhere, only one caller that already knows the rate.
 */
export function turnsToTech(
  state: GameState,
  playerId: number,
  techId: TechId,
  rate?: number,
): number | null {
  const player = playerById(state, playerId);
  if (!player) return null;
  return turnsToFill(
    foldTechCost(explainTechCost(state, player, techId)) - bankedTowardTech(player, techId),
    rate ?? playerScience(state, playerId),
  );
}

/** One row of a queue schedule: a technology and when it would land. */
interface ResearchQueueStep {
  techId: TechId;
  /** Turns from now, or `null` when the empire makes no science at all. */
  turns: number | null;
}

/**
 * When each technology in this player's plan would land, at the current rate.
 *
 * `turnsToTech` for a list, and the *same* `turnsToFill` the production panel
 * quotes — so the schedule the queue prints is arithmetic the turn pipeline will
 * actually perform, and there is no second copy of it in the interface.
 *
 * Two things make it more than a map over `turnsToTech`, and both are rules the
 * pipeline really has:
 *
 *   · **what is owed accumulates.** Beakers are made at one rate and spent one
 *     node at a time, so the third entry is paid for by what is left after the
 *     first two — a per-node reading would promise the whole queue arriving at
 *     once. Since schema 111 each node's own bucket comes off its own price
 *     before the running total takes it, which is the same sum said honestly for
 *     a plan whose middle node has been visited before.
 *   · **nothing lands before the end of this turn.** A full pool can finish
 *     several entries in one settlement (`settleResearchQueue`, the ruling of
 *     2026-11-23), so several entries can say one turn. None says less than
 *     one, because research settles at the end of the turn.
 *
 * `rate` is `turnsToTech`'s parameter and it is here for its reason: the star
 * chart draws the strip along its foot in the same breath as the nodes above
 * it, and the two must be quoting one rate anyway.
 */
export function queueTurns(
  state: GameState,
  playerId: number,
  rate?: number,
): ResearchQueueStep[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  const at = rate ?? playerScience(state, playerId);
  const steps: ResearchQueueStep[] = [];
  let owed = 0;
  for (const techId of researchPlan(player)) {
    owed += foldTechCost(explainTechCost(state, player, techId)) - bankedTowardTech(player, techId);
    const turns = turnsToFill(owed, at);
    steps.push({ techId, turns: turns === null ? null : Math.max(1, turns) });
  }
  return steps;
}

/**
 * Each of this player's cities as things stand, by city id.
 *
 * The half of `buildingYieldDelta` that is not about the building. A delta is
 * `foldCity` asked twice — once as things stand, once with the candidate
 * counted — and the first of those two readings does not depend on the
 * candidate at all. A caller asking about one building never notices; the star
 * chart asked about **every** building the tree unlocks and was taking that
 * same reading forty-two times per city, which was most of what it cost to draw
 * (user, 2026-08-29: "it gets laggier as the game goes on").
 *
 * **The chart no longer asks at all** (the ruling of 2026-09-09,
 * `docs/flags.md` (mmm)): a building's row on the star chart prints its price
 * and nothing else, so the hoist has no caller in `src/` today. It is kept
 * beside the delta it belongs to — the pair is the honest way to answer "what
 * would this be worth", and the next surface that wants the answer wants the
 * hoist with it rather than a rediscovery of why forty buildings were slow.
 *
 * The map is deliberately the *whole* baseline and not a summary: it holds the
 * very `CityYields` `buildingYieldDelta` would have computed, from the same call
 * with the same arguments, so handing it in changes the arithmetic in no way at
 * all. It is a fact about one moment — build it inside the pass that uses it and
 * throw it away, exactly as `tileOwnerField` and `zocField` are built and thrown
 * away inside one sweep, for the same reason: a baseline that outlived its loop
 * would be pricing against a city the state had moved past.
 */
export type CityBaselines = ReadonlyMap<number, CityYields>;

export function cityBaselines(state: GameState, playerId: number): CityBaselines {
  const baselines = new Map<number, CityYields>();
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    baselines.set(city.id, foldCity(state, city, [], city.queue[0]));
  }
  return baselines;
}

/**
 * What building this thing everywhere it is legal would add to the empire's
 * per-turn yields, right now.
 *
 * Entry VIII's glanceable delta, computed the only honest way: `foldCity` is
 * asked twice per city — once as things stand, once with the candidate counted —
 * and the difference is reported. It is the same function the simulation banks
 * with, so the preview cannot promise a number the turn will not pay.
 *
 * "Right now" is the whole caveat, and it is why **no surface prints this
 * today**. The star chart did, labelled "now", until the user retired it
 * (2026-09-09, `docs/flags.md` (mmm)): *"The buildings don't need yield
 * previews, as they need to be built in your empire."* A preview on a screen
 * that cannot place the building was answering the wrong question. The figure
 * is present-state (a library is worth more to a bigger city, and this is what
 * it would be worth today), and cities that already have the building
 * contribute nothing — which is exactly the shape a *city* panel would want, so
 * the function stays, with its tests, for the surface that asks next.
 *
 * `baselines` is the first of the two readings, hoisted. It is a parameter
 * because a screen asking about forty buildings in a row gets the same "as
 * things stand" half every time — see `cityBaselines`. Handed in or taken here,
 * it is the same call with the same arguments: the delta is still the
 * subtraction of two folds of `foldCity`.
 */
export function buildingYieldDelta(
  state: GameState,
  playerId: number,
  id: BuildingId,
  baselines?: CityBaselines,
): CityYields {
  const total: CityYields = emptyCityYields();
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    if (city.buildings.includes(id)) continue;
    // Both readings are taken *toward whatever the city is building now*, so a
    // barracks is priced against the unit at the front of the queue rather than
    // reported as worth nothing. The pair is what makes it a delta: the same
    // question asked twice, with the candidate counted the second time.
    const toward = city.queue[0];
    const now = baselines?.get(city.id) ?? foldCity(state, city, [], toward);
    const after = foldCity(state, city, [id], toward);
    // Every voice, off the key list rather than by hand: the fifth reading was
    // missing the day faith became a thing a building could pay (the shrine and
    // the temple, 2026-08-26), which is exactly the drift a hand-written fold
    // invites.
    for (const key of CITY_YIELD_KEYS) total[key] += after[key] - now[key];
  }
  return total;
}

// --- what a resolution did --------------------------------------------------

/**
 * A player's research state at one instant: what they knew, and what their army
 * was made of.
 *
 * Captured before a turn resolves so the interface can say what changed — "Iron
 * Working mastered · 3 warriors became swordsmen" — without the simulation
 * having to keep a journal. It is plain data and a pure diff, which means the
 * announcement is reproducible from a replay rather than a side effect of having
 * been at the keyboard.
 */
export interface ResearchSnapshot {
  techs: TechId[];
  units: { id: number; type: UnitTypeId }[];
}

interface UnitUpgradeTally {
  from: UnitTypeId;
  to: UnitTypeId;
  count: number;
}

/**
 * **Pieces that gained a line trait** (Scientific batch S1): "3 catapults
 * gained Onager". `UnitUpgradeTally`'s sibling. A piece gains a trait when the
 * technology that carries it lands, or when it upgrades into the trait's line.
 */
interface UnitTraitTally {
  /** The pieces' type now. */
  type: UnitTypeId;
  /** The trait's name, as `TechTrait.name` prints it. */
  trait: string;
  /** The technology that carries the trait. */
  tech: TechId;
  count: number;
}

export interface ResearchReport {
  /** Techs completed since the snapshot, in completion order. */
  techs: TechId[];
  /** Units that changed type, grouped by (from, to) in `state.units` order. */
  upgrades: UnitUpgradeTally[];
  /**
   * Units that gained a line trait, grouped by (type, technology, trait) in
   * `state.units` order. A piece created since the snapshot is not counted:
   * it was made with the trait and gained nothing.
   */
  traits: UnitTraitTally[];
}

/**
 * **The names of the line traits that reach this piece** (Scientific batch
 * S1), in the order its owner learnt the technologies: "Onager" for a
 * Catapult whose owner knows Mechanics. For the unit card and the hover card
 * (batch S10).
 *
 * Read off the owner's technologies and the piece's type each time, so the
 * piece carries no field, a captured piece takes its captor's traits, and the
 * piece fingerprint does not change. The strength and the ability come through
 * `liveEffects`, which reads the same rows.
 */
export function unitTraits(state: GameState, unit: Unit): string[] {
  const owner = playerById(state, unit.ownerId);
  if (!owner) return [];
  return traitsReaching(owner.techsResearched, unit.type).map(({ trait }) => trait.name);
}

export function researchSnapshot(state: GameState, playerId: number): ResearchSnapshot {
  const player = playerById(state, playerId);
  return {
    techs: player ? [...player.techsResearched] : [],
    units: state.units
      .filter((unit) => unit.ownerId === playerId)
      .map((unit) => ({ id: unit.id, type: unit.type })),
  };
}

/** What happened to this player between a snapshot and now. */
export function researchSince(
  state: GameState,
  playerId: number,
  before: ResearchSnapshot,
): ResearchReport {
  const player = playerById(state, playerId);
  const known = new Set(before.techs);
  const techs = (player?.techsResearched ?? []).filter((id) => !known.has(id));

  const wasType = new Map(before.units.map((unit) => [unit.id, unit.type]));
  const upgrades: UnitUpgradeTally[] = [];
  const traits: UnitTraitTally[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const from = wasType.get(unit.id);
    if (from === undefined) continue;
    // **The traits it gained** (Scientific batch S1): the traits its type
    // holds now, less the ones its old type held under the snapshot's
    // technologies. Both readings are of the rows, so the snapshot needs no
    // record of traits. A trait is never lost: a technology is never unlearnt
    // and an upgrade stays inside a line.
    if (player !== undefined) {
      const had = traitsReaching(before.techs, from);
      for (const { tech, trait } of traitsReaching(player.techsResearched, unit.type)) {
        if (had.some((old) => old.tech === tech && old.trait.name === trait.name)) continue;
        const gained = traits.find(
          (entry) => entry.type === unit.type && entry.tech === tech && entry.trait === trait.name,
        );
        if (gained) gained.count += 1;
        else traits.push({ type: unit.type, trait: trait.name, tech, count: 1 });
      }
    }
    if (from === unit.type) continue;
    const tally = upgrades.find((entry) => entry.from === from && entry.to === unit.type);
    if (tally) tally.count += 1;
    else upgrades.push({ from, to: unit.type, count: 1 });
  }
  return { techs, upgrades, traits };
}

/** Read irregular plurals from the roster before applying the common suffixes. */
export function pluralUnitName(type: UnitTypeId, count: number): string {
  const { name, plural } = unitDef(type);
  if (count === 1) return name;
  if (plural) return plural;
  if (name.endsWith('man')) return `${name.slice(0, -3)}men`;
  if (/[^aeiou]y$/i.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}s`;
}

/** "3 warriors became swordsmen" — one plain sentence per upgrade group. */
export function describeUpgrade(tally: UnitUpgradeTally): string {
  const from = pluralUnitName(tally.from, tally.count).toLowerCase();
  const to = pluralUnitName(tally.to, tally.count).toLowerCase();
  return `${tally.count} ${from} became ${to}`;
}

/** "3 catapults gained Onager": one plain sentence per trait group (Scientific batch S1). */
export function describeTraitGain(tally: UnitTraitTally): string {
  const who = pluralUnitName(tally.type, tally.count).toLowerCase();
  return `${tally.count} ${who} gained ${tally.trait}`;
}
