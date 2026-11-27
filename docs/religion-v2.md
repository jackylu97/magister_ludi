# Religion — reference

The shipped system (v2 + the clergy rework, Entries XXVIII/XL and
the Themes Build P2, with the prophet's charge prices of batch F2 and its
second holy site of batch F3). Sources of truth: `data/religion.json` (pools, names,
trickle), `rules.religion` in `data/rules.json` (the tide's numbers),
`src/sim/religion.ts` (the phase and the verbs), `statecraft.ts` (the one
effect evaluator). Draft history and superseded designs: git and
`docs/history/design-history.md`. Every belief, rite and consecration as a row — the
balance worksheet, sync-tested against the data — is `docs/beliefs.md`.

## Principles

- **Religion is a tide, not a verb**: no missionaries, no theological combat.
  What a city follows is recomputed from pressure; the levers are things a
  player already does, plus the clergy's one-shot acts.
- The founder's pantheon defines the religion. At founding, one draw from
  `names.roster` picks an unused name on any of the pantheon's axes. If none
  are available, it picks from all unused names. Players can rename a faith.
  A later founding skips names already in use, including player-chosen names.
- Cap: `maxReligions` = ⌈2/3 × real players⌉.

## The clergy (schema 74)

| Unit | Called with | Acts |
|---|---|---|
| **Augur** | — | **Retired** (`UnitDef.retired`, row kept for replay). Its rites are a town's verbs and its consecration the faith ladder's; `buildError`, `purchaseError` and `consecrateError` all refuse it. |
| **Prophet** (The High Temple) | faith ladder 120 +60, own ladder | **TWO charges**, priced per act (see below). Both charges: `plantHolySite` (with no faith, founds the religion, raises the site, opens the founding drafts; with a faith, raises a **further** site — see Founding) · `gainBelief` (one belief rung, pool by `nextBeliefPool` — followers to 3, then enhancers to 2, enhancers gated on Theology). One charge: `proclaim`. (The rite over every town left the prophet on 2026-11-26: it is the great rite, see Rites.) |
| **Apostle** (Theology) | faith ladder 90 +40 | **TWO charges**, movement 4, marker `proclaims`. One charge each: `proclaim` at half a prophet's lump within 10 hexes · `healAdjacent` (25 to every friendly piece on its hex and the six touching it) · `placeRelic` (one per town holding a cathedral). `rules.religion.missionCharges` (1): `buildMission`, a mission on land no empire owns (see Missions). |
| **Inquisitor** (The Holy Office) | flat 200 faith | Purge: a negative lump vs rival pressure (range 5, `purgeLump` 60; unconverted go to **nobody**) + a standing +2 adjacency aura (the general-aura twin). |

`plantingHandOf` says who may plant what (worker → improvements, great person →
its family's work, prophet → the holy site, augur and apostle → nothing).

### A prophet's charges (schema 112)

Every act costs its own number of charges — `rules.religion.prophetCosts`, the
user's ruling of 2026-09-10 (`docs/flags.md` (bbbb)). The table is the spec of
record and is sync-tested against the data.

| Act | Charges |
|---|---|
| `foundReligion` | 2 |
| `plantHolySite` | 2 |
| `gainBelief` | 2 |
| `proclaim` | 1 |

- Read in ONE place: `chargeCostOf(state, playerId, verb)` (`religion.ts`). It
  takes the empire because a card may set an act's price for its holder (the
  `chargePrice` rule, Devotion batch DV7: under The Anchorites a further holy
  site costs one charge). Spent in ONE:
  `spendCharge(state, unit, verb)` — which removes the piece when the act empties
  it and takes its day (`movesLeft = 0`) when it does not. There is no
  `spendProphet` any more: the split between "spends the piece" and "spends a
  charge" *was* the price ladder, and it is a figure now.
- Refused in ONE: `agentProblem`, so the verb's own `…Error` carries the
  sentence — "A prophet with one charge left cannot found a faith" — and the
  reducer, the greyed row and the bots' feed all say it.
- `foundReligion` vs `plantHolySite`: one verb, two acts, and `plantingCost`
  (exported) picks the key by whether the empire holds a faith — the founding's
  price with none, the later planting's with one. The founding refusals are
  asked on the founding arm only. Both are live figures.
- The apostle (2 charges) and the inquisitor (1) are unchanged: their acts are
  one charge each, by construction rather than by a data row. The one
  exception is the apostle's mission (2026-11-27), whose price is
  `rules.religion.missionCharges`, read by `chargeCostOf`. Under The Abbeys
  (Devotion batch DV7, the `apostlesPlantHolySites` rule) an apostle may also
  raise a further holy site, for an empire that has founded a religion, and it
  pays the planting price, as a prophet does.
- So a prophet either founds a faith **or** draws a belief and is spent, or it
  proclaims **twice**.
- Printed by ONE formatter, `chargeCostWords(state, playerId, verb)` → "2
  charges" / "1 charge", on the unit sheet's rows and on the city panel's card
  for a clergy row. The
  Compendium's religion shelf says the rule in words and carries no figures.

## Rites (schema 74)

A rite is a **city's verb**: `performRite {cityId, rite}`, checked by `riteError`.

- **The gate.** The empire must know the rite (`hasAbility`). No building opens
  the verb; a Chapel only adds culture when a rite is said in its town. The town
  must not already be keeping a rite (`cityRite`, derived off `City.timed`: the
  running rite is the lock). The bank must cover the rite price, `riteCostFor`.
  Votive Offering also needs something other than a wonder at the front of the
  town's queue.
- **The price** (the user's ruling of 2026-11-26, `docs/flags.md`, "Rite
  prices"). A rite costs a flat price for the empire's age (`highestAge`):
  `rite.costByAge` (**15 · 30 · 50 · 120**) faith in ages I to IV. An age past
  the list pays the last entry. Starting a rite does not raise the next price,
  and `Player.ritesStarted` is gone (schema 270). `riteCostFor` is the one
  reading (the rite button, the refusal, the charge, the great rite's lines and
  the bots); `ritesAffordable` is the bank over that price for the faith
  sheet's "enough for N" lines. A `riteCost` card (The Capitulary of Herstal,
  half; the Great Ziggurat, 30% less in its own town) applies inside
  `riteCostFor`, floored once.
- **The great rite** (the same ruling). An empire that holds a holy city (any
  religion in `heldReligions`, so a captured holy city counts for its new
  owner) may start one known rite in every town it owns at once, with no
  prophet: the command `greatRite {rite}`. It costs
  `rite.greatRitePercentPerTown` (**50**) percent of a rite's price for each
  town, summed and floored once: `explainGreatRiteCost` is one line a town
  (the town's own `riteCostFor` before its floor), `foldGreatRiteCost` the
  sum. The gate is `greatRiteGate` (`greatRiteError`, `greatRiteShortfall`),
  in this order: `greatRiteUnavailable` (the seat, the holy city, a town),
  `realmRiteError` (the rite is real, known, not withdrawn, not one that acts
  at once, and the capital is not still keeping a rite said over the realm
  that this one would take off), then the bank. `greatRiteAt` pays once and
  calls `sayRiteOverRealm`, so it replaces what each town keeps: with one
  place the town's rite, and under The Double Feast a free place first, then
  the older rite (`ritesDisplacedBy`). Every town uses the capital's duration.
  It replaced the prophet's `empireRite` act and command.
- **Readings for a screen.** `riteCostFor` (the price now), `foldGreatRiteCost`
  and `greatRiteGate` (the great rite's price and whether it is open),
  `explainRitePreview` and `riteVoicesByGain` (what a rite would give a town,
  and the ranking), `keptRitesByTown` (which rites each town keeps and the turn
  each ends) and `ritesDisplacedBy` (what the great rite would take off).
- **Short of the bank.** The bank is the gate's last clause. `riteGate` returns
  the refusal and, when the bank is the only clause that refused, how much
  faith is missing (`riteShortfall`), from one pass. The Faith sheet's "short N"
  and the bot's want book read that figure, never the sentence. The great rite
  has the same pair (`greatRiteGate`, `greatRiteShortfall`).
- **Taught by the tree (five rows).** Each is an ability in its node's
  `unlocks.abilities` (`ABILITY_TECH`): Rite of the Harvest and Omen Reading
  (Divination), Consecration of the Bounds (Stonecraft), Blessing of Arms
  (Bronzeworking), Rite of Plenty (Currency).
- **Taught by a Devotion Order (`RiteDef.byCard`).** Rite of Fasting
  by The Fast's charter and Rite of the Sabbath by The Sabbath Laws' charter,
  each written to `Player.charteredRites` when the card is drafted. These rows' `tech` only
  dates them for the Compendium.
- **Naming the teacher.** `riteTeachingCard(rite)` (`religion.ts`) finds the
  Order in the data tables, asking the evaluator whether a row's clauses hand
  over the verb (`effectsGrantAbility`, `statecraft/evaluator.ts`).
  `riteTeacherName` (`riteWords.ts`) is the name both the Faith sheet
  ("needs …") and the city screen ("Taught by …") print, and the Compendium's
  rite entry names the same Order: the Order for a card-taught rite, the
  technology for the others.
- **How long.** The row's `duration` is the base: ten turns for the five tree
  rites, Rite of Fasting and Rite of the Sabbath, five for Restoring of the
  Host, one for Votive
  Offering (so a city may offer it once a turn). `riteDuration` amplifiers
  lengthen it: The Octave (while seated) and Chichen Itza (while held) add 50%
  each, summed before they apply. `riteTurnsFor(state, seat, rite)` is the
  result, floored once and never below one turn.
- **One figure for the stamp and the screen.** `stampRite` hangs
  `riteTimedEntries` (one entry per lasting effect, expiring on the turn
  `riteTurnsFor` gives), and the faith screen prints the same figure, once.
  Losing an amplifier later does not shorten a rite that is already running.
- **Before it is said.** `explainRitePreview(state, seat, cityId, rite)`
  (`cardImpact.ts`) is what saying the rite in that town would change, read on a
  copy of the board whose one town wears the rite (`cityTimedWithRite`) and
  diffed by `explainCardImpact`'s method, so pay that lands elsewhere (The
  Priest-Astronomers' capital, The Consolation's happiness) is counted.
  `foldCardImpact` is the change a turn; the offering's production
  (`riteOfferingHammers`) is a one-time `occasion` line. `riteVoicesByGain`
  orders the voices a set of previews adds, largest first: while a rite is
  held, the Rites tab shows each free town the figure of the first and rings
  the three best towns in gilt. The great rite's altar sums the same previews
  over every town for its total gain.
- **What they pay.** The tree rites are lasting effects with nothing paid at
  once: food (+1🌾 on every hex that yields food) · science (+1🔬 per building
  in the town) · culture (+1🎵 on luxuries, +30% border growth) · defence (+10
  city defence) · gold (+1💰 on every hex with a resource). Rite of Fasting stops
  the town storing food toward growth and pays one science and one culture per
  citizen. Rite of the Sabbath moves all of the town's production into culture
  (`productionToCulture`, the second line of step 14 of `docs/yields.md`), so
  the town builds nothing while it runs; a purchase or a production windfall
  still lands in the basket. The Votive Gifts and The Host Restored now apply during any rite in the town.
- **A rite started is a season** (Devotion batch DV4). `performRiteAt` raises
  the `riteStarted` tally and pays the `rite` occasion (`payRiteRiders`) only
  for a rite with no `atOnce`, so the offering and the restoring raise
  neither. `sayRiteOverRealm` (the great rite, a levy, The Rites
  Commonwealth) raises and pays both once in each town it reaches,
  in `state.cities` order, and counts the faith as spent once. The occasion
  carries the town (`townId`) and its citizens (`population`): The Psalter
  pays in a devout town by its size, and The Rogations and The Founding Vows
  count the tally.
- Recasting the Omens and The Preaching are `retired: true`: the rows are kept,
  their abilities are gone from the tree, and no screen lists them.

## The relic

A **building** (`BuildingDef.placed`): never built, never bought, left by an
apostle in a town that has topped out a cathedral, one per town. Pays
`religion.relicFaith` (3🕯) a turn through the ordinary building fold, and
follows the stones on a capture.

## The faith ladder (schema 71)

A consecration is **automatic**: no unit, no errand. `RELIGION.ladder`
(`costBase` 40 · `costLinear` 15 · `costExponent` 1.5) prices rung *n* as
`floor(40 + 15n + n^1.5)` — 40 · 56 · 72 — and `openFaithLadder`, inside the
`religion` phase, deals the ordinary belief hand the moment `Player.faithPool`
covers the next rung, **spending the rung at the deal** (the user, 2026-09-06,
evening) and climbing `PlayerPantheon.rungs` then; the pick charges nothing.
`rungs` counts rungs climbed, never gods held: a wonder's god (Stonehenge's
free rung) is not a rung. The offer carries the price it paid
(`BeliefOffer.rungCost`) as its record. Three rungs, because the pantheon has
three slots and the third opens at The High Temple — the ladder never learns
the number.

The hand is drawn from `beliefPool`: every live pantheon god **this empire**
does not hold. Two empires may hold the same god (batch R2a; the user,
2026-10-28). Follower and enhancer beliefs keep their own bags, per religion
(`religionBeliefPool`).

## The reroll (schema 71; the belief ladder the same evening; the heavy hands at 85)

`rerollOffer` deals the current hand again. Each new draft starts at its own base price.

- An Order costs 25 faith, a Doctrine 100 faith, and a great person 50 faith. The age multipliers are 1, 1, 1.6 and 2.2. Each paid reroll of the same hand doubles its next price.
- Beliefs have a free first reroll. Further rerolls start at 35 faith, use the same age multipliers, and increase by a factor of 1.35 per paid reroll.
- A free first reroll takes precedence over the player's stock of free rerolls. The stock pays before either bank. A free reroll leaves the next paid price unchanged.
- The Brokers' Redraw allows the player to spend gold on any hand at three times its price before faith discounts. A paid gold reroll counts as a gold purchase. A paid faith reroll counts as faith spent.
- Each Order reroll raises `rerollsSeen` on each seated Order. A Doctrine redeal keeps its government tier. A great-person redeal keeps its family restriction.

`rerollKindFor` decides which hand the verb answers when a seat holds several:
Order · Doctrine · belief · name, which is `firstBlocker`'s order — the order the
interface raises them in — so the free hand is behind every hand that charges the
bank and no button spends on a hand that is off screen.

The skip's pity, the culture meter and the tier are untouched by any of them.

## Founding

- `plantHolySite` on a prophet with no religion: founds it, raises the site
  (+2🕯 +1🎵, one hex, `WorkFamily 'prophet'`), and drafts the first two rungs
  of the belief ladder. Refusals are player-plain ("You have no gods…",
  "The world has all the religions it will hold").
- `plantHolySite` on a prophet of an empire that **already holds a faith**
  (batch F3, `docs/flags.md` (kkkk)): raises a further site on any own hex the
  ground rules take, off the city centre, for `prophetCosts.plantHolySite`. It
  founds nothing, drafts nothing and moves nothing — `HolySitePlanting.founded`
  is `false` and `offer` is `null`. The ground's half is `improvementErrorAt`'s
  whole, so a hex that already carries a site is refused there.
- `Religion.holySite` is written once (`??=`) — a later site extends the tide
  but never moves the seat of the faith.
- The tide's sources are **every holy site on the board**, derived each sweep by
  `holySites(state)` walking the improvement; `siteStrength` is counted once per
  site in range. There is no register, so a second site presses the instant the
  stones are written and a captured one changes sides with its hex.
- A finished religion: pantheon (2–4, empire-native) + up to 3 followers + up
  to 2 enhancers. `pools: { followerSlots, enhancerSlots }` is the dial. The Seven
  Councils (batch DT15) adds one to each, through `poolSlotsFor`, for the religion
  the holder founded, whoever holds its holy city (batch DT19c).

## Who is paid

- **Pantheon** → the empire that consecrated it (never moves).
- **Founder side** → the owner of the holy city, derived
  (`religionFounder`; falls back to `founderId` only when no stones stand on
  owned ground). Pays the enhancers' empire lines + the **founder trickle**
  (+1🕯 per foreign following city, +1💰 per two). Capture moves it. The Apostles belief gives the founder 42.86% more buying power when buying apostles with faith.
- **The founder's share is its own source.** Its live entries and lines carry
  `founderShare: ReligionId` (`LiveCardEffect`, `CardYieldLine`,
  `EmpireYieldLine`); the Ledger files the line under religion by that field
  and `explainReligionLedger` credits it to the religion, never to the belief
  whose id fills the line's `card`. Its label ends in words ("founder's share
  from 3 foreign cities") instead of a multiplier. The amounts are unchanged.
  Interface code finds the share by this field, never by its label
  (`religionReading` in `src/ui/faithReading.ts`).
- **Follower beliefs** → city-local, to whoever OWNS each following city
  (a rival's faith in your town is a gift). A follower row that pays an
  empire fails `religionDataProblems`.
  - The Alms Box lets a following town buy food and production buildings with faith.
- **Enhancers** → the tide itself: `{ kind: 'pressureRule', rule, delta }`
  over `rules.religion`, read only in `explainPressure`. Some also pay the
  founder: Ecclesia adds pressure when a rite starts. Congregation adds a citizen to the capital when a town first converts.

## What the religion pays, by source (batch UX8b)

The readings the faith screen's Bonuses tab draws (`docs/plans/faith-screen-f1.md`).

- `explainReligionLedger(state, seat)` (`ledgerFold.ts`) splits the Ledger's
  Religion class by source: each god, follower and enhancer belief, each rite
  a town keeps and each consecration under its card, and each founder's share
  under its religion. Its six sums are `explainLedger`'s religion figures.
- `explainFaithLedger(state, seat)` is the headline: the Ledger's faith row
  with the Religion class opened into those sources and every other class kept
  whole. Order cards stay inside the one deck slice (the user's ruling,
  `docs/flags.md` (ssssss) 4.3). It folds to the top bar's faith figure.
- A meter line carries the card that paid it (`MeterContribution.card`, or
  `cards` on a building's line for the cards standing on it, such as Feast Days
  on a temple); `meterCardShares` reads either, so happiness and authority can
  be split by source too.
- `explainReligionLedgerByPlace(state, seat)` (batch UX10) is
  `explainReligionLedger` with each source's figure split by where it was paid:
  one part per town, and one for the empire's own lines (a founder's share, a
  card's empire payout). The parts add up to the source's figure. The Bonuses
  tab's tablets read their figures from it.
- `religionLinesOfCity(state, city)` is one town's part: the town's Religion
  slice split by card. The Rites tab says what a kept rite pays from it when
  the pointer or the keyboard is on that town, so a town shows the same
  figure on the Rites and Bonuses tabs.

## The Faith sheet's Spread and Bonuses tabs (the final design, 2026-11-26)

The ruling is "Faith sheet, final design: approved with changes (2026-11-26)"
in `docs/flags.md`. The sheet's tabs are Rites, Spread, Bonuses. Every tab is
the dark table, full screen, with the same head.

- **Spread** (`src/ui/spreadTab.ts`): a chart of religious pressure.
  - Towns are rings at their map places, sized by citizens; your towns have a
    thick ring in your banner's colour. The star inside is the majority
    religion, in its founder's colour (`faithWorld.ts`). A holy city has eight
    points.
  - A line runs from the town the pressure comes from to the town it presses,
    thicker for more pressure. Its parts are `explainPressureBySource`, the
    tide's own walk split by source town; for each town and religion the parts
    fold to what `spreadReligion` banks.
  - The fog is the board's rule for towns (`townKnownTo`): every town on
    explored ground shows everything, in sight or not, new towns included
    (the user's ruling of 2026-11-27, `docs/flags.md` part F). A line is
    drawn where both its ends are on the chart. A religion the seat has not
    met is not named; a religion a known town follows counts as met.
  - The rail lists every unit row faith buys. Press a portrait, then a town of
    yours, to send `purchaseItem`. Every refusal is `purchaseError`'s sentence.
    Units already in the field are not drawn.
- **Bonuses** (`src/ui/bonusesTab.ts`): four figures (towns that follow,
  followers, what your gods and beliefs pay each turn, and where the religion
  stands by towns over the whole world), then your gods and your religion's
  beliefs as tablets, each with its Ledger figure on In play's foot plate.
  - The next belief is a lit place with one button: "Draw it" sends the
    prophet's `gainBelief` when a prophet has both charges, and "Call a
    prophet" buys one in the capital otherwise. With no religion the place
    says "Found your religion".
  - Rites are on their own tab and the founder's share is not shown (the user
    wants it removed from the game later). Neither is in "paid each turn".
  - "Where it stands" counts every town in the world and names no religion the
    seat has not met.

## The tide

`spreadReligion` runs before `collectYields`; measures every town against one
board, then moves every town. `bankPressure` (the one converter — division,
carry, cap) has exactly two callers: the phase and `pressLump`;
`purgePressure` is its negative sibling over the shared `writeBank`. Pinned by
source test.

Pressure sources (`explainPressure`, rule-5 list; numbers in
`rules.religion`), in the order the list prints them. The ruling of 2026-11-23
(`docs/flags.md`, "Eight simpler rules") cut the sources to three. The ruling
of 2026-11-27 (`docs/flags.md`, "Playtest notes and rulings of 2026-11-27",
part A) added three more:

1. "Holy site": each holy site in reach.
2. "Nearby city": each town in reach that follows the religion.
3. "Capital": a following town in reach that is its owner's capital presses at
   `capitalStrengthPercent` (200) of a town's strength, so twice. It is this
   line in place of "Nearby city". Every empire's capital counts.
4. "Road": every following town joined to this town by road presses
   `roadStrengthPercent` (25) of a town's strength, at any distance: 0.5 at
   `cityStrength` 2 (the user's ruling of 2026-11-27: "roads press at 1/4th
   the strength of cities, and long road makes it 1:1"). The belief The Long
   Road adds 75, so a road presses at a town's full strength. "Joined by
   road" is a fill over paved hexes, any empire's, through any land; it
   reaches a town and goes on through it only when the town's own hex is paved
   (`roadJoinedCities`). A following town both in reach and joined by road
   presses on both lines.
5. "Trade route": each caravan from a following town.
6. "Mission": each mission of the religion within `missionRange` presses
   `missionStrengthPercent` of a town's strength (see Missions).

A wonder can add a line. The town's own share changes the total last, in two
lines: "Resisted", then "Temple".

`explainPressureBySource` is the same walk split by the town each part comes
from (a holy site's town, a following town, a road's far town, a route's far
end, a mission's town, a building's town), each with its hex in `from`; a
mission's `from` is the mission's own hex, and its town is `null` while the hex
is no empire's. "Resisted" and "Temple" have no source town. `foldPressureBySource` is
its one sum, equal to `pressureTotals` for each religion
(`test/sim/pressureBySource.test.ts`). The Spread tab reads it; the tide does
not.

| Source | Key | Default |
|---|---|---|
| Holy site in range | `siteRange`/`siteStrength` | 10 / 6 |
| Following city | `cityRange`/`cityStrength` | 6 / 2 |
| Following capital, percent of a town's strength | `capitalStrengthPercent` | 200 |
| Following city joined by road (any distance), percent of a town's strength | `roadStrengthPercent` | 25 |
| Trade route from a following city | `routeStrength` | 3 |
| Mission in range, percent of a town's strength | `missionRange`/`missionStrengthPercent` | 12 / 50 |
| The town owner's cards on a rival religion ("Resisted") | `rivalPressurePercent` (card rule only; `sources` names the lines it cuts) | 0 |
| Temple in the city (own faith only) | `templeOwnPercent` | 200 |
| Wonders | `{ kind: 'pressure', amount, range }` rows | per row |

- A Temple doubles the pressure of the faith its city already follows. Other
  religions press a city with a Temple at full strength: the user removed the
  rival half of the rule on 2026-11-23 ("lets remove the temples' 75% to rival
  strength").
- A rival religion is one the town's owner is not paid by (`heldReligions`).
  The owner's cards can lower its pressure in all of the owner's towns, with or
  without a Temple (`rivalShare`, the "Resisted" line). The percentages add:
  the enhancer belief Inquisition says −30% (rivals press at 70% strength), and
  the Order The Holy Inquisition says −80%. The same share applies to the tide
  and to every lump (`templeShare`).
- **The Consistory** (an age IV empire building, opened by The Holy Office):
  rival pressure along roads, along trade routes and from missions is 50% less
  (`rivalPressurePercent` −50 with `sources: road, route, mission`,
  `cardRivalPressureBySource`). It does not touch the other lines or a lump,
  and an empire with no religion can build it. Its −50 adds to the all-line
  figure for those three lines only: with Inquisition they press at 20%, and
  with The Holy Inquisition at nothing (each line's figure is floored at
  nothing). The "Resisted" line is still one line, floored to a whole point
  once.
- **Quarters.** A road's figure is floored to a quarter of a point
  (`quarterShareOf`), not to a whole point, so one road presses 0.5. Quarters
  are exact in a JavaScript number, so the lines, the bank and the convert
  arithmetic stay exact, and a save holds them exactly. "Resisted" and
  "Temple" still floor to a whole point.

- `pressurePerConvert` 10; one citizen converts per full bank.
- `cityReligion(city)` is DERIVED: the faith more than half the citizens
  follow, else null. `City.followers`/`City.pressureBank` are the stored
  halves.
- Conversion order: unconverted first, then smallest congregation, ties by
  founding order. Growth adds an unconverted citizen; starvation shrinks the
  largest congregation.
- Taking a belief refreshes the whole empire (`refreshBeliefDerived` —
  register entry).

## Missions (ruled 2026-11-27)

The ruling is `docs/flags.md`, "Playtest notes and rulings of 2026-11-27",
part A.

- **The act.** An apostle raises a mission on the hex it stands on: the command
  `buildMission`, gated by `buildMissionError` and done by `buildMissionAt`. It
  costs `rules.religion.missionCharges` (1) charge.
- **Where.** On land that no empire owns, not water, not a mountain, with no
  improvement and no barbarian camp on it (`missionGroundError`). A pillaged
  work on the hex does not refuse it. A resource does not refuse it either: the
  mission opens nothing, because it is not a great person's work.
- **The row.** `mission` in `data/improvements.json`, marked
  `greatPerson: 'apostle'` so no worker builds it (`isApostleWork`). It pays no
  yields and is not a great person's work (`isGreatPersonWork`).
- **Whose religion.** The builder's, stored on the hex as `Tile.missionFaith`
  and written and cleared only beside `Tile.improvement` by `raiseImprovement`
  and `razeImprovement`. It cannot be derived: a holy site presses for its
  hex's owner, but a mission's hex has no owner.
- **What it presses.** `missionStrengthPercent` (50) of a following town's
  strength, so 1 at `cityStrength` 2, on every town within `missionRange` (12)
  hexes, as the "Mission" line (`missionStrength`, `missionSites`). Each
  mission's figure is floored once; today's figures divide exactly.
- **What ends it.** A pillage razes it, and no worker can repair it
  (`repairGroundError`); an apostle can raise a new one. Only a unit of an
  empire at war with the religion's founder (`religionFounder`), or a
  barbarian, may pillage it (`missionPillageError`, the user's ruling of
  2026-11-27: "A civilization at war with you should also be able to pillage
  the missions"). The founder's own units and an empire at peace with the
  founder may not. If an empire's borders grow over it, it stays and keeps
  pressing its builder's religion; a pillage then also needs a war with that
  empire, and that empire's worker can take it out or build over it. The
  row's `note` says so in the Compendium.
- **On the Spread chart.** Each mission on ground the seat has explored is a
  small cross in its religion's colour at its hex, with its own lines to the
  towns it presses (`SpreadWorld.missions`, `src/ui/spreadTab.ts`).
- **The bots** raise one when the apostle stands on ground that takes it, the
  mission would reach more citizens still to win than a proclamation from the
  same hex would turn, and some town in reach has citizens to win. An apostle
  with no relic to leave walks to the best such hex near it.

## Lumps (instant, nothing lingers)

- **Proclaim** (prophet charge): `bombRange` 15, `bombLump` 60, temple share
  taken on the way in (same `templeShare` as the tide), banked then converted
  on the spot. Reports `CommandResult.proclaimed`; previews via
  `proclaimPreview`. A bomb converts; a holy site keeps.
- **Proclaim** (apostle charge): the same act at `apostle.proclaimRange` 10 and
  `apostle.proclaimPercent` 50 — a *share* of whatever a prophet's lump is worth
  today, so a retune moves both together.
- **Purge** (inquisitor): the negative lump; converts to nobody.

## A town turns (the conversion moment, Devotion batch DV6)

A foreign town **turns** to a religion when that religion becomes the one more
than half its citizens follow. Cards can pay on that moment (`townConverted`,
feature F of `docs/plans/devotion-themes-triage.md`).

- **Who is paid:** the religion's founder (`religionFounder`, the empire that
  holds the holy site) at the moment the town turns. "Foreign" means a town
  the founder does not own at that moment. A founder's own towns never count.
- **When it is paid:** `noteFirstConversion` (`religion.ts`) puts the town on
  a queue and does not pay it at once, because it runs inside a pressing, and
  a lump paid at once would change towns the pressing has not reached yet.
  The pressing pays its queue when it ends (`drainConversions`): at the end of
  the tide (`spreadReligion`), and at the end of a lump that is a pressing of
  its own (`pressLump`).
- **What it carries:** the town, its citizens when it turned, and whether this
  was the first time the town turned to that religion. That first is the
  founder's own record (`markFirst`, kind `conversion`), not the world's.
- **A chain:** a lump a card pays at the moment presses with the same queue,
  so a town that lump turns joins the end of the queue and is paid in its turn.
- **The limit:** a town queues the moment at most once a turn for each
  religion. `City.convertedOn` holds the turn as an absolute stamp, compared
  with `state.turn` and never counted down. So every chain ends.
- **The cards:** Pentecost presses your religion around the town that turned,
  as hard as a proclamation (cards that change a proclamation do not change
  it). The Mass Baptisms pays science and culture the first time a town turns.
  The Lives of the Saints counts the towns that have turned at least once. The
  Mission's commission counts towns turned while it is seated (the
  `foreignCityConverted` tally).

## Buildings & wonders

- Temple: doubles the pressure of the faith its city follows. Other religions
  press at full strength (since 2026-11-23).
- The High Temple (tech): prophet + Temple + third pantheon slot. (The great-person offer gate, `ancestorRites`, moved to Epic
  Poetry on 2026-09-05 — renown answered too early, and the poets read better.)
- Cathedral: 340⚙, contributions, five consecrations (`docs/design-notes.md`).
  The Green Cathedral, a sixth, is withdrawn from the roll (batch B1,
  `LIVE_CONSECRATION_IDS`); a town that already holds it keeps it.
- Reliquary (The Holy Office): opens faith purchases for units
  (`faithPurchases`).
- Hagia Sophia grants a real prophet; pressure rows on wonders are one JSON
  line each (Djenné/Angkor still carry none — open).
- **The four faith houses** (batch B3, schema 97): the Mosque (Minarets), the
  Wat (Temple Spires), the Gurdwara (The Open Kitchen) and the Dar-e Mehr (The
  Eternal Flame). One follower belief apiece opens each row
  (`unlocksBuilding` + `BuildingDef.unlockedByCard`); no node names any of them,
  so each carries the Temple's column (5, medium — 117⚙) and prices off it.
  - **What they pay** (batch B1): the Mosque +3🕯 +2⚙ +1 authority; the Wat +3
    happiness and +1🕯 for every 2 citizens; the Gurdwara +3🌾 +3🕯 and +1
    science for every 3 citizens (the Wat's counted shape); the Dar-e Mehr
    +25% faith in its town and no flat faith.
  - **The Faith house keyword** (batch B1). The four beliefs print *Faith house*
    as their first clause, read off their data (`beliefKeyword`: an effect that
    unlocks a building `isFaithHouse` answers yes for). The keyword has a
    tooltip and a Concepts page (`concept:faithHouse`), and the belief's
    sentence then says only "unlocks the Mosque: …", without the two sentences
    about the bank and the town.
  - **Bought with faith and never built.** `BuildingDef.purchaseOnly` keeps them
    out of every queue and `BuildingDef.purchase.currency` names the bank —
    `rosterBank`'s rule for a unit read of a building: *a row that names its own
    bank is sold out of that bank and no other*, so gold is refused in
    `purchaseError`'s own sentence. The price is the ordinary one converted at
    `production.faithPerHammer` (234🕯 today), a line of `explainPurchaseCost`'s
    list, so the age band and the column ride in for free.
  - **Only in a city that follows.** `BuildingDef.followingOnly`, read in
    `purchaseError` and nowhere else, answered by `cityBeliefUnlocksBuilding` —
    do the follower beliefs of the faith *this town keeps* open the row. A town
    that turns loses the offer; a captured one carries it. The House of Worship
    (batch DT15) opens all four in a devout town through a scoped `unlocksBuilding`
    row, which `cardScopeOpensBuilding` reads beside it.
  - **Whoever owns a following city may have the row.** A follower belief is
    never in `liveEffects`, so `cardUnlocksBuilding` walks the empire's own
    towns' beliefs after its law. Availability is the empire's question; where it
    may stand is the town's.
- Stonehenge: a pantheon slot, and a **free rung** on completion
  (`CompletionGrant` `{ grant: 'faithRung' }` → `openFreeRung`) — the ordinary
  consecration hand, with no `BeliefOffer.rungCost`, so the pick spends nothing
  and `PlayerPantheon.rungs` does not move (a wonder's god is not a rung). It
  granted an augur until 2026-09-06.

## Deferred

Sanctuary (never written into the table). See `docs/flags.md`. Theocratic
Mandate, which waited on diplomacy, is withdrawn (batch B1); the row is kept.
Feast Days' batch B1 text ("Rites in a town that follows last 5 turns
longer") is held: a rite's length can be changed only by a percentage over the
empire (`riteTurnsFor`), and no shape adds a flat number of turns in one town.

**Holy Order is built** (batch B2, 2026-09-08). It opens the **Knights Templar**
— a roster row no technology names (`UnitDef.unlockedByCard`, handed over by the
belief's `unlocksUnit`), bought out of the faith bank and never queued
(`UnitPurchaseSpec.exclusive`). Its strength and its price are both the best
mounted row the empire's tree has taught it (`UnitDef.mirrors`, read once by
`mirrorRowFor`): the difference from its own floor is stamped on the piece at
`realiseItem`, and the price is that row's production cost taken at the mirror's
`costPercent`, in faith, as a line of `explainPurchaseCost`'s list. The belief's
second clause is an ordinary `combatLine` narrowed to the row, paid inside any
city that follows the religion.
