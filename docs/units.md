# Units — the roster and what it fights at

Every live row of `data/units.json`, printed at the figures the game charges.
Ruled 2026-09-09 (`docs/flags.md` item (ppp), batch D2 — the user: *"Could you
also create a doc with every unit and their combat strengths?"*).

Everything below the roster heading is **generated** from the data through the
sim's own readers — `unitDef`, `unitMaxHp`, `unitRosterCost`, `UNIT_UNLOCK_TECH`,
`RULES`. Regenerate it with

    UNITS_DOC_WRITE=1 npx vitest run test/sim/unitsDocSync.test.ts

and a run *without* the variable asserts the same region byte for byte
(`test/sim/unitsDocSync.test.ts`, core tier), so a row retuned in the data and
not regenerated here fails core rather than leaving the user reading last week's
chart.

**The Notes column is yours.** Write in it; every regeneration reads it back and
prints it into the row of the same name. (A *renamed* row loses its note — the
note was about a name that no longer exists.)

A **retired** row (`UnitDef.retired`) is left out: it stays in the data because a
save may name it, and it leaves the reference because nobody can raise one.

## The columns

- **Class** — `modelClass`, the silhouette the board carves. Art, with two
  stated exceptions: a mirrored row reads it to find the line it shadows, and
  the naval classes name the triangle's corners.
- **Str** — `combatStrength`, what the piece is worth closing or holding.
  A zero is not "very weak": it is how a row declares itself a civilian
  (`isCombatant`), never killed, only captured. A piece that has earned a rank
  in combat (batch WC3) adds one flat line on top of this figure in every fight;
  the thresholds and strengths are the `ranks.*` rows of `rules.combat` at the
  foot of this doc.
- **Ranged** · **Range** — `rangedStrength` and `range`, present or absent as a
  pair. The pair *is* the declaration that a row shoots (`isRanged`); a row
  without it can only close.
- **Move** · **Sight** — the allowance refilled each turn, and how far the piece
  reveals before the hills bonus. Two fields on purpose: a scout that saw as far
  as it moved would have made the horse the explorer by accident.
- **HP** — `unitMaxHp` at the roster's reading (no stamp). A stamped piece
  carries more, and nothing anywhere compares a bar against the printed figure.
- **Size** · **Cost** — the size band the row carries, and `unitRosterCost`: the
  hammers before any empire touches the price. A row never carries a figure.
- **Escalation** — hammers this type gets dearer by per one of *this same type*
  already built or bought (`Player.unitsBuilt`, counted per type).
- **Unlocked by** — the node whose `unlocks` names the row (`UNIT_UNLOCK_TECH`).
  A dash means no node names it: read the marks, which say whether the row awaits
  its node, is opened by a card, or is called rather than trained.
- **Upgrades to** — `upgradesTo`: what a standing piece becomes the moment the
  successor's technology lands. No command, no gold, no obsolete pieces.
- **Marks** — every marker the row carries that changes what the piece is for.
  Markers, never names: a second caravan or a second bombard joins this column by
  carrying the field.

## How a strength is folded

`planCombat` (`src/sim/combat.ts`) is the one evaluator; the forecast and the
blow read the same plan.

- **The card compares as well as it orders** (ruled 2026-09-15). With a piece
  selected, hovering any enemy piece or town **in sight** prices the fight as if
  the piece were already standing where it would have to stand: a sword takes the
  strongest hex beside the target it could stand on, a bow the nearest hex in
  range it could shoot from, and the card says so ("out of reach — a comparison")
  and tints itself. It is the same evaluator with one more argument — a
  `CombatStance`, which moves only where the piece stands and whether its turn is
  spent — so the two readings cannot drift. The order is refused exactly as
  before; the fog is the one refusal a comparison does not get past; and where no
  hex beside the target is standable the card says that instead. The reading is
  `combatForecast` and the hex is chosen by `standToStrike` beside it, both in
  `src/ui/controls.ts`.

- **Damage is an exponential in the *difference* of two effective strengths**,
  times a roll drawn from `state.rng` — `rules.combat.baseDamage`,
  `strengthExponent`, `rollBand`. It has no scale: a fixed edge is worth the same
  multiplier at any rung of the roster.
- **Everything on the defender's side is flat points on one ledger** (ruled
  2026-08-28), never a percentage: terrain, the trench, a citadel, a card, a
  wall — one column a player can add up.
- **Terrain** — the ground's own defence, summed from terrain, feature and hills;
  `src/sim/terrainData.ts` itemises it. A city takes none: the walls are the
  terrain.
- **Fortification**: a flat `rules.combat.fortifyBonus` (+4) from the first
  turn a unit is fortified, and it does not grow (`fortifyBonus`; ruled
  2026-11-23, `docs/flags.md`, "Eight simpler rules"). `Unit.fortified` is
  present or absent, and presence *is* the state.
- **A dug-in unit wakes** (ruled 2026-11-21, `docs/flags.md`, "Rulings
  before the beta"; schema 255). A fortified unit, plain or not, asks for
  orders again when a foreign soldier comes into its own sight
  (`foreignSoldierInSight`, in `wakeSleepers`) or when it is attacked
  (`applyCombat`). It stays dug in with its bonus; `Unit.dugIn` becomes
  `'awake'` and `unitAwaitsOrders` asks for it.
  - One alert per threat: the enemy wake fires only when the unit's sight
    held no foreign soldier the last time it looked (`Unit.enemyInSight`).
    The mark is deleted at the end of a turn on which the sight is clear.
  - To quiet it, give it Fortify again: the trench and bonus stay. An order
    given while an enemy is in sight writes the mark, so the unit stays quiet
    until its sight is clear and an enemy next enters it. A sleeper keeps the
    older rule and wakes every turn an enemy is in sight.
  - Any other order clears `dugIn` (`applyCommand`'s seam); `breakFortify`
    clears both marks with the trench. The wild's pieces are never marked.
  - The bots pass their awake pieces to `firstBlocker` as skipped
    (`awakeTrenches`, `src/ai/bot.ts`), so the rule changes no bot decision.
- **Fortify until healed** (ruled 2026-11-21; schema 253) — the `fortify`
  command with `untilHealed: true`, offered to a hurt unit that may fortify
  (`fortifyUntilHealedError`). The unit is quiet while `Unit.dugIn` is
  `'untilHealed'`, and also wakes when its health is full.
  - The unit sheet: `U` is its key, and the dug-in Fortify button shows
    "+X HP", the fold of `explainUnitHeal`.
- **Healing** — one labelled list, `explainUnitHeal` (`src/sim/healing.ts`),
  and its fold `foldUnitHeal`. A unit heals only if it spent no movement and
  did not attack this turn, below its maximum, and not abroad under the
  `noHealAbroad` law; it heals `rules.healing.perTurnIfRested`, plus a line
  per card (`explainCardUnitStat`) and per friendly Keep in reach, capped at
  full health as a line of its own. `unitHealRefusal` says why a unit heals
  nothing. The `healUnits` phase adds the fold, and the unit sheet prints it.
- **The general's aura** — `rules.greatPeople.generalAuraStrength` to every
  soldier of the same side within `generalAuraRange`, on both sides of a fight,
  naming the general (`generalAuraLines`). It does **not** stack: the sweep
  returns at the first general in reach. A standing inquisitor's aura is its twin.
- **The naval triangle is data rows and two folds**, with no branch anywhere in
  the damage curve: the rows' own lines (the table below) and the water, on the
  defender only. There is no line of battle: the bonus for each friendly heavy
  hull beside a heavy hull was removed on 2026-11-23 (`docs/flags.md`, "Eight
  simpler rules").
- **At sea** — a land piece caught on water defends at
  −`rules.naval.atSeaPenalty` (−15 since 2026-11-23), unless a friendly light
  hull shares the hex, in
  which case it defends at the hull's strength instead (`seaDefenceLines`, read
  off the `hitAndRun` marker). Exactly one of the two lines, never both, and
  never anything for a hull.
- **Hit and run** — a `hitAndRun` row pays `rules.naval.hitAndRunCost` out of its
  allowance instead of ending its turn. It still strikes only once a turn.
- **Across a river** — a melee attack across a river edge costs the attacker
  `rules.combat.riverAttackPenaltyPoints` strength points, as one flat line
  on its side (ruled 2026-11-21, `docs/flags.md`). A ranged attack pays nothing.
- **Against a hull** — a land bow or horse-bow that shoots a ship gains
  `rules.naval.landRangedVsShipPoints` (a negative figure), and a land siege
  engine gains `rules.naval.landSiegeVsShipPoints`, as one flat line on the
  attacker's side (`landVsShipPoints`; ruled 2026-11-21, `docs/flags.md`, "The
  naval rulings").
- **No counter from an embarked unit** — a ship that attacks an embarked unit
  takes no damage back (`boardsAtSea`, a clause of the counter in `planCombat`;
  the same ruling).
- The Volley Fire gives the archer line a second attack. Its archers lose four
  strength when defending against a melee attack. The preview shows the loss
  as a line on the defender’s side.
- **A town defends with the strongest unit its owner could train right now**
  (`cityBaseStrength`, floored at `rules.combat.cityMinStrength`) plus its walls,
  cards and buildings; its health is `cityMaxHp`, never `cityBaseHp`.
- **The naval rules** — what may strike what at sea, and the taking of a town:
  `docs/war-diplomacy.md`.

## The cost standard

- A unit's price rides the buildings' own curve: `unitSizeHammers[size] ×
  columnRate ^ (column − 1)`, floored once, then the escalation ladder.
  `docs/production-costs.md` is the reference; the Cost column below is the fold
  before any empire touches it (`unitRosterCost`).
- **The column is the tree's** — the column of the node that unlocks the row,
  floored at 1. A row no node names is priced at its own `column`.
- **Escalation is per type**: a settler and a worker each climb their own ladder,
  keyed by row in `Player.unitsBuilt`, and a free unit never raises it.
- **A row naming a bank sells only there** (`UnitDef.purchase`); everything else
  sells for gold at `goldPerHammer` × the full production cost. A city buys one
  unit per class per turn.

## The roster

Generated — do not hand-edit anything below this line except the **Notes**
column, which is carried through every regeneration.

### Military — 47 rows

| Unit | Class | Str | Ranged | Range | Move | HP | Sight | Size | Cost | Escalation | Unlocked by | Upgrades to | Marks | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Warrior | melee | 20 | — | — | 2 | 100 | 2 | light | 18 | — | Agriculture | Swordsman | — |  |
| Scout | scout | 10 | — | — | 2 | 100 | 3 | light | 18 | — | Agriculture | — | ignores terrain |  |
| Archer | ranged | 15 | 20 | 2 | 2 | 100 | 2 | light | 23 | — | Fletching | Bowman | — |  |
| Bowman | ranged | 20 | 28 | 2 | 2 | 100 | 2 | line | 73 | — | Siegecraft | Composite Bowman | — |  |
| Spearman | melee | 25 | — | — | 2 | 100 | 2 | line | 32 | — | Bronzeworking | Phalanx | — |  |
| Horseman | mounted | 48 | — | — | 4 | 100 | 2 | heavy | 181 | — | The Saddle | Knight | needs improved Horses or Camels |  |
| War Chariot | mounted | 33 | — | — | 4 | 100 | 2 | heavy | 61 | — | The Wheel | Horseman | needs improved Horses or Camels |  |
| Chariot Archer | mountedRanged | 20 | 26 | 2 | 3 | 100 | 2 | heavy | 61 | — | The Wheel | Horse Archer | needs improved Horses or Camels |  |
| Swordsman | melee | 35 | — | — | 2 | 100 | 2 | line | 55 | — | Bronze Panoply | Legionary | needs improved Obsidian or Copper |  |
| Conscript | melee | 30 | — | — | 2 | 70 | 2 | light | 39 | — | — | — | opened by a card |  |
| Catapult | siege | 35 | 42 | 2 | 1 | 100 | 2 | engine | 208 | — | Mathematics | Trebuchet | — |  |
| Composite Bowman | ranged | 30 | 39 | 2 | 2 | 100 | 2 | line | 126 | — | Mathematics | Crossbowman | — |  |
| Pikeman | melee | 52 | — | — | 2 | 120 | 2 | line | 217 | — | Castellany | — | — |  |
| Crossbowman | ranged | 45 | 50 | 2 | 2 | 110 | 2 | line | 217 | — | Machinery | — | — |  |
| Knight | mounted | 60 | — | — | 4 | 120 | 2 | heavy | 534 | — | Militant Orders | — | needs improved Horses or Camels |  |
| Longswordsman | melee | 55 | — | — | 2 | 120 | 2 | heavy | 408 | — | Steel | — | needs improved Iron |  |
| Trebuchet | siege | 40 | 48 | 2 | 1 | 110 | 2 | engine | 469 | — | Natural Philosophy | — | — |  |
| Phalanx | melee | 30 | — | — | 2 | 110 | 2 | line | 55 | — | Bronze Panoply | Spear Wall | needs improved Obsidian or Copper |  |
| Legionary | melee | 45 | — | — | 2 | 110 | 2 | line | 97 | — | Iron Working | Longswordsman | needs improved Iron |  |
| Horse Archer | mountedRanged | 32 | 42 | 2 | 4 | 100 | 2 | heavy | 181 | — | The Saddle | — | needs improved Horses or Camels |  |
| Cataphract | mounted | 42 | — | — | 4 | 120 | 2 | heavy | 181 | — | — | Knight | — |  |
| Spear Wall | melee | 42 | — | — | 2 | 110 | 2 | line | 97 | — | Iron Working | Pikeman | — |  |
| War Elephant | mounted | 50 | — | — | 3 | 130 | 2 | heavy | 181 | — | The Saddle | — | needs improved Ivory |  |
| The Fire Lance | melee | 80 | — | — | 2 | 120 | 2 | heavy | 700 | — | Alchemy | — | needs improved Niter |  |
| Knights Templar | mounted | 60 | — | — | 4 | 120 | 2 | heavy | 534 | — | — | — | opened by a card · bought with faith only · mirrors the best mounted |  |
| Numidian Cavalry | mounted | 48 | — | — | 4 | 100 | 2 | heavy | 181 | — | — | Knight | opened by a card |  |
| Company Guard | melee | 66 | — | — | 2 | 120 | 2 | heavy | 534 | — | — | — | opened by a card · bought with gold only |  |
| Slinger | ranged | 20 | 30 | 2 | 2 | 100 | 2 | line | 73 | — | — | Composite Bowman | unslowed by hills |  |
| Fubing | melee | 27 | — | — | 2 | 110 | 2 | light | 23 | — | — | Spear Wall | — |  |
| Tang Heavy Cavalry | mounted | 50 | — | — | 4 | 110 | 2 | heavy | 181 | — | — | Knight | — |  |
| The Whistling Arrow | mountedRanged | 20 | 26 | 3 | 3 | 100 | 2 | heavy | 61 | — | — | Horse Archer | — |  |
| Keshig | mountedRanged | 32 | 42 | 2 | 5 | 100 | 2 | heavy | 181 | — | — | — | — |  |
| The Chanyu's Guard | mounted | 66 | — | — | 5 | 130 | 2 | heavy | 534 | — | — | — | — |  |
| The Khopesh | melee | 35 | — | — | 2 | 110 | 2 | line | 55 | — | — | Legionary | — |  |
| Camel Archer | mountedRanged | 32 | 46 | 2 | 4 | 100 | 2 | heavy | 181 | — | — | — | — |  |
| The Pontic Peltast | melee | 26 | — | — | 2 | 110 | 2 | line | 32 | — | — | Spear Wall | — |  |
| The Scythed Chariot | mounted | 46 | — | — | 4 | 110 | 2 | heavy | 237 | — | — | — | — |  |
| The Gendarme | mounted | 66 | — | — | 4 | 130 | 2 | heavy | 534 | — | — | — | — |  |
| The Mandekalu | mounted | 50 | — | — | 4 | 110 | 2 | heavy | 181 | — | — | Knight | — |  |
| The Eagle Warrior | melee | 36 | — | — | 2 | 110 | 2 | line | 73 | — | — | Longswordsman | — |  |
| Hypaspist | melee | 35 | — | — | 3 | 100 | 2 | line | 55 | — | — | Legionary | — |  |
| Janissary | melee | 55 | — | — | 2 | 120 | 2 | heavy | 408 | — | — | — | — |  |
| Qin Crossbowman | ranged | 20 | 31 | 2 | 2 | 100 | 2 | light | 39 | — | — | Composite Bowman | — |  |
| Ballista Elephant | mounted | 50 | 50 | 2 | 3 | 130 | 2 | heavy | 181 | — | — | — | — |  |
| Sparabara | melee | 30 | — | — | 2 | 110 | 2 | line | 55 | — | — | Spear Wall | — |  |
| Condottiere | melee | 55 | — | — | 2 | 120 | 2 | heavy | 408 | — | — | — | — |  |
| Hwacha | siege | 40 | 48 | 2 | 1 | 110 | 2 | engine | 469 | — | — | — | — |  |

### Naval — 14 rows

| Unit | Class | Str | Ranged | Range | Move | HP | Sight | Size | Cost | Escalation | Unlocked by | Upgrades to | Marks | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Trireme | navalLight | 36 | — | — | 4 | 100 | 2 | line | 25 | — | Sailing | Bireme | hit and run |  |
| Bireme | navalLight | 40 | — | — | 5 | 100 | 2 | line | 73 | — | Wayfinding | Galley | hit and run |  |
| Galley | navalLight | 52 | — | — | 5 | 100 | 2 | line | 126 | — | Shipwrights | Caravel | hit and run |  |
| Caravel | navalLight | 65 | — | — | 6 | 100 | 2 | heavy | 534 | — | The Astrolabe | Corvette | hit and run |  |
| Corvette | navalLight | 78 | — | — | 6 | 100 | 2 | heavy | 534 | — | — | — | awaits its node · hit and run |  |
| War Galley | navalHeavy | 45 | — | — | 3 | 100 | 2 | heavy | 104 | — | Wayfinding | Tower Ship | blockades |  |
| Tower Ship | navalHeavy | 58 | — | — | 3 | 100 | 2 | engine | 208 | — | Shipwrights | Carrack | blockades |  |
| Carrack | navalHeavy | 72 | — | — | 3 | 100 | 2 | engine | 615 | — | The Astrolabe | Ship of the Line | blockades |  |
| Ship of the Line | navalHeavy | 88 | — | — | 3 | 100 | 2 | engine | 806 | — | — | — | awaits its node · blockades |  |
| Fire Ship | navalRanged | 40 | 50 | 2 | 4 | 100 | 2 | heavy | 181 | — | Shipwrights | Gun Galley | — |  |
| Gun Galley | navalRanged | 52 | 62 | 2 | 4 | 100 | 2 | engine | 615 | — | The Astrolabe | Frigate | — |  |
| Frigate | navalRanged | 66 | 80 | 2 | 4 | 100 | 2 | engine | 806 | — | — | — | awaits its node · bombards |  |
| The Treasure Ship | navalHeavy | 76 | — | — | 4 | 120 | 3 | engine | 273 | — | — | — | blockades |  |
| The Alexandrian Galley | navalLight | 54 | — | — | 5 | 100 | 3 | line | 73 | — | — | Caravel | hit and run |  |

### Civilian — 7 rows

| Unit | Class | Str | Ranged | Range | Move | HP | Sight | Size | Cost | Escalation | Unlocked by | Upgrades to | Marks | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Settler | settler | 0 | — | — | 2 | 100 | 2 | settler | 36 | 9 | Agriculture | — | founds cities · halts growth · needs 2 citizens |  |
| Worker | worker | 0 | — | — | 2 | 100 | 2 | line | 14 | 4 | Agriculture | — | 3 charges |  |
| Prophet | worker | 0 | — | — | 2 | 100 | 2 | free | 0 | — | The High Temple | — | bought with faith only · 2 charges |  |
| Apostle | worker | 0 | — | — | 4 | 100 | 2 | free | 0 | — | Theology | — | bought with faith only · 2 charges |  |
| Inquisitor | worker | 0 | — | — | 2 | 100 | 2 | free | 0 | — | The Holy Office | — | bought with faith only · 1 charge |  |
| Great Person | settler | 0 | — | — | 2 | 100 | 2 | free | 0 | — | — | — | great person · 1 charge |  |
| The Canoness | worker | 0 | — | — | 4 | 100 | 2 | free | 0 | — | — | — | bought with faith only · 2 charges |  |

### Trader — 2 rows

| Unit | Class | Str | Ranged | Range | Move | HP | Sight | Size | Cost | Escalation | Unlocked by | Upgrades to | Marks | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Trader | worker | 0 | — | — | 2 | 100 | 1 | engine | 51 | — | Currency | — | route only |  |
| The Rihla Caravan | worker | 0 | — | — | 3 | 100 | 2 | engine | 67 | — | — | — | route only |  |

### The rows' own strength lines

Flat labelled points a **type** carries into every fight it is in
(`UnitDef.combatLines`, folded by `planCombat` beside the ground and the
trench). This is the whole of the naval triangle in the simulation.

| Unit | Line | Points | When |
|---|---|---|---|
| Spearman | Against mounted | +10 | always · vs mounted |
| Catapult | Against cities | +15 | attacking · vs cities |
| Pikeman | Against mounted | +10 | always · vs mounted |
| Trebuchet | Against cities | +20 | attacking · vs cities |
| Trireme | Against ranged ships | +10 | always · vs navalRanged |
| Bireme | Against ranged ships | +10 | always · vs navalRanged |
| Galley | Against ranged ships | +10 | always · vs navalRanged |
| Caravel | Against ranged ships | +10 | always · vs navalRanged |
| Corvette | Against ranged ships | +10 | always · vs navalRanged |
| Fire Ship | Fragile hull | −10 | defending · melee only |
| Gun Galley | Fragile hull | −10 | defending · melee only |
| Frigate | Fragile hull | −10 | defending · melee only |
| Frigate | Bombardment | +20 | attacking · vs cities |
| Phalanx | Against mounted | +10 | always · vs mounted |
| Cataphract | Against ranged | +5 | always · ranged only |
| Spear Wall | Against mounted | +10 | always · vs mounted |
| War Elephant | Against cities | +8 | attacking · vs cities |
| Fubing | Against mounted | +10 | always · vs mounted |
| The Pontic Peltast | Against mounted | +10 | always · vs mounted |
| The Scythed Chariot | Against foot | +3 | always · vs melee |
| The Gendarme | Against cities | +10 | attacking · vs cities |
| The Alexandrian Galley | Against ranged ships | +10 | always · vs navalRanged |
| Hypaspist | Against cities | +5 | attacking · vs cities |
| Ballista Elephant | Against cities | +8 | attacking · vs cities |
| Sparabara | Against mounted | +10 | always · vs mounted |
| Sparabara | When defending | +5 | defending |
| Hwacha | Against units | +10 | attacking · vs pieces · ranged only |

### The figures (`data/rules.json`)

`rules.combat`

| Figure | Value |
|---|---|
| `baseDamage` | 30 |
| `strengthExponent` | 0.04 |
| `rollBand` | 0.2 |
| `fortifyBonus` | 4 |
| `riverAttackPenaltyPoints` | 3 |
| `flankingBonus` | 0 |
| `cityBaseHp` | 100 |
| `cityMinStrength` | 20 |
| `cityStrengthPerPop` | 0 |
| `cityHealPerTurn` | 20 |
| `cityCaptureHpFraction` | 0.25 |
| `siegeDamagePerTurn` | 5 |
| `captureCivilians` | true |
| `ranks.survive` | 1 |
| `ranks.kill` | 2 |
| `ranks.barbarianCap` | veteran |
| `ranks.ladder.veteran.experience` | 4 |
| `ranks.ladder.veteran.strength` | 3 |
| `ranks.ladder.elite.experience` | 10 |
| `ranks.ladder.elite.strength` | 6 |

`rules.naval`

| Figure | Value |
|---|---|
| `hitAndRunCost` | 1 |
| `atSeaPenalty` | 15 |
| `landRangedVsShipPoints` | -6 |
| `landSiegeVsShipPoints` | 6 |
