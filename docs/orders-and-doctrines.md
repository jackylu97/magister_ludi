# Orders and Doctrines — the master list

Every Order, government and Doctrine in one place, tables only. The tables ARE the balance
worksheet: edit a cell here, edit the matching field in `data/statecraft.json`, and
`test/sim/statecraftDocSync.test.ts` fails the build if the two ever disagree — every live
row appears in its own deck's table and every table row names a live row, retired rows
excluded from both sides. Every Effect cell — and every government's Signature cell — is
the row's own ratified `text`; bands, chairs, tiers and rarities are the data's. The
reasoning behind each pass lives in `docs/history/orders-and-doctrines-as-built.md`; the
pre-rework shelves, every row of them retired, are `docs/history/orders-and-doctrines-retired.md`.

**The decks rework** (branch `decks`, batch D1a — `docs/plans/decks-rework.md`, ruled
`docs/flags.md` (iiiiii); the design of record is `docs/six-decks-first-cut.md`, whose
structure paragraphs are sync-tested where they state a number):

- **Six decks.** Every Order row carries `decks` — one deck for a single-type card, two for
  a cross-type card (one row, one effect, either membership grants access), none for a
  generic card that belongs to every seat — and a `band`. A leader's row carries its two
  decks; Ibn Battuta's says `rainbow`; a seat under nobody holds all six. A seat's pool is
  its decks' single-type rows, the cross-types naming either, and the commons
  (`deckPoolOf`).
- **Six bands, opened by a Reform** (the user, 2026-12-23,
  `docs/plans/draft-reform-2026-12-23.md`). A seat has a **tier** (`PlayerStatecraft.tier`),
  and its hands are dealt from the band of that tier and no other (`dealtBandOf`,
  `eligibleFor`). The seat answers an Order hand in one of two ways: it takes a card, or it
  **Reforms** (`reformAt`). A Reform gives up the hand, opens the next tier's
  choice of government, and moves the seat's hands and prices to that tier. The earlier band
  is not dealt again. Cards already held keep their chairs. The new
  tier may be at most one above the seat's research age (`meter.tiersAboveAge`, the user,
  2026-12-26). The age plays no other part. Tiers III, IV and V also
  have a price in culture (`meter.upgradePrice`: 1,200, 4,800 and 12,000), and culture buys
  no hand while the seat pays it. The interface calls a Reform a deck upgrade.
  Leaving Tier IV opens Tier V, which has no government and keeps the Tier IV price.
- **The price of a draft** (`draftCost`, the `meter` block of `data/statecraft.json`):
  `start × step^tier × (100 + growthPercent × picks) / 100`, rounded, with 15, 4 and 10.
  `picks` counts the hands bought in this tier, so a pass counts and a free hand does not. The
  first hand costs 15, 60, 240, 960 and 3,840 in Tiers 0 to IV.
- **An exhausted tier.** If the seat already holds every card of its tier, no hand is dealt
  and nothing is charged (`draftExhausted`). The seat can then Reform from the Council for the
  price of a draft. A row may name a **last band** (`OrderDef.lastBand`, Dominion batch D7): it
  is dealt in every band from its own to that one. The Second Reading is the one dealt row
  with a last band: it is dealt in bands 0 and 1, and its Band column below is its first band.
- **Universal chairs.** A government supplies a chair count: 3 / 5 / 6 / 8 / 11 by its
  tier (the user's ruling, `docs/decks/deck-design.md` "More chairs", and batch G1's six chairs
  at tier 2), written on each row as `chairs`. A leader's extra chair and a card's are
  additive.
- **The draw is rarity-first.** A hand is three positions — one card from each of the
  seat's two decks, and a third by the regular-draft cadence *generic → cross → generic →
  single* (the single alternating between the two decks; a rainbow seat samples two distinct
  decks a hand, and a third deck on the single turn). In each position a rarity rung is
  drawn at the table's odds (`rarityOdds`, renormalised over the rungs present), then a card
  uniformly within it. Every position excludes the held and the hand; an empty category falls
  back to the eligible union; fewer eligible cards deal a smaller hand; a rider's extra cards
  come after the base hand from the union. Passing moves `skipPity` points out of common into
  uncommon and rare for the next hand; taking a card zeroes it. Two Doctrines change the draw.
  The Hospitium fills the third position from a deck the seat does not hold, or from the
  eligible union if those decks have nothing left; a rainbow seat keeps its ordinary third
  card. The Jinshi doubles the rare rung's points after the pass has moved them, before the
  odds are renormalised, and it reaches The Hospitium's third card. The faith reroll keeps the
  hand's positions.
- **No reward hands.** D1a banked a rare-only hand at draft counts 4, 18 and 29. Batch C3
  removed them (the user, 2026-10-16): a new government brings only its Doctrine offer
  (see Doctrines below). Schema 131.
- **Charters.** A row with `charter` grants on the pick — a technology made researchable, a
  building made buildable, rites made learnable — and never sits in a chair. It grants no
  free technology and no free building.
- **Keywords** (batch DS8). Four kinds of Order print a keyword on the card face, read from
  the row's data by `orderKeyword`: **Commission** (a `commission` goal and reward),
  **Charter** (a `charter` grant), **Scaler** (a `pays` line with `count: 'tally'`) and
  **Boon** (an `onDraft` grant and no effects). The keyword is the card's first clause, and
  its tooltip is the first paragraph of its Concepts page in the Compendium
  (`concept:commission` and so on). So the Ability column below does not start with the
  keyword. A Scaler's face shows its current value. A Boon, like a charter, never sits in a
  chair. Doctrines and governments carry no keyword.
- **Nothing deleted.** Every pre-rework Order and Doctrine row is `retired: true`: in the data
  and the Compendium, in no pool. The live Doctrines are the decks' own, written in batch C3
  (see Doctrines below). A row whose text needs a shape the vocabulary lacks is `deferred` in
  plain words, with no effects, and is in no pool either. Schema 119; a pre-rework save is
  refused.

**Rarity** — the mark in an Order's Rarity column **is** `OrderDef.rarity`: ● common ·
◆ uncommon · ○ rare, blank reads as common. The draw takes it as a *probability target,
never a per-card weight* — 60 · 30 · 10 (`rarityOdds`) — drawn first, then a card within the
rung. Passing a draft moves `skipPity` points out of common until a card is taken. Orders
are never upgraded: a card is what it prints, held once, and a draft is take one or pass.

**Role** — **E** an *engine*, a row whose subject is the deck or the board's *kind* (a
count of the chairs, an amplifier over what your other Orders pay, a share on a class of
buildings, a "hexes that already supply this" test, a shortener of the calendar). **P** a
*payoff*, a row that scales with what the empire has built, holds, worked or slotted (a
count, a conversion, a doubler taken last, a tally). **S** a *standalone*, everything
else (a flat, a rule, an occasion, a charter, a boon on the calendar). The mark is
**derived from the row's own effects** and pinned against that derivation, so a row that
changes shape changes its letter or fails the build.

**Band** — the number in an Order's Band column **is** `OrderDef.band`: 0 Early · 1 Middle ·
2 Late · 3 Advanced · 4 Final · 5 Great Work, the seat's tier.

A row with a struck half carries **†** in its line under Notes, where the words after the
dagger are what the row does *not* do.

When the fifth age opens, every new Order offer uses Tier V. This adds no chairs or government.

## The ladder

| Tier | Band | Price of the first draft | Chairs |
|---|---|---|---|
| Chiefdom | 0 | 15 | 3 |
| Government I | 1 | 60 | 5 |
| Government II | 2 | 240 | 6 |
| Government III | 3 | 960 | 8 |
| Government IV | 4 | 3840 | 11 |
| Great Work | 5 | 3840 | 11 |

A Reform opens the next tier and offers its three governments. Adopting one opens a Doctrine
offer of the same tier (see Doctrines below). Until 2026-12-23 a tier opened at a draft count:
4, 10, 18, 26 and 34.

## Governments

| Tier | Government | Military | Economic | Civic | Wildcard | Chairs | Signature |
|---|---|---|---|---|---|---|---|
| 0 | Chiefdom | 0 | 0 | 0 | 3 | 3 | Grants nothing of its own. |
| 1 | Council of Elders | 1 | 2 | 1 | 1 | 5 | Every town gains +2 food and +1 renown. |
|  | Priest-King | 1 | 1 | 2 | 1 | 5 | Every town gains +1 science and +1 faith. |
|  | War Chief | 2 | 1 | 1 | 1 | 5 | Units gain +4 strength. Kills grant 10 science and 10 culture. |
| 2 | Aristocracy | 1 | 1 | 3 | 1 | 6 | Every town gains +2 science. Gain 15% more renown each turn. |
|  | Republic | 1 | 3 | 1 | 1 | 6 | +1 trade route. Towns gain +1 culture for every 5 citizens. |
|  | Tyranny | 3 | 1 | 1 | 1 | 6 | +5 authority. Units cost 30% less upkeep. |
| 3 | Divine Mandate | 2 | 1 | 3 | 2 | 8 | Every town with a wonder gains +20% culture and +20% faith. |
|  | Imperium | 3 | 2 | 1 | 2 | 8 | Units gain +1 movement. Towns you captured gain +10% science and culture. |
|  | Merchant League | 1 | 3 | 2 | 2 | 8 | +1 trade route. Your trade routes pay 50% more. |
| 4 | The Curia | 2 | 2 | 4 | 3 | 11 | Your Civic cards pay 30% more. |
|  | The Estates | 2 | 4 | 2 | 3 | 11 | Your Economic cards pay 30% more. |
|  | The Sultanate | 4 | 2 | 2 | 3 | 11 | Your Military cards are 30% stronger. |

- **The twelve signatures are batch G1's** (the user's ruling of 2026-11-10, `docs/flags.md`
  (hhhhhhh); the spec is `docs/plans/deck-simplification-2026-11-10.md`, "Governments").
- **Chairs have types** (batch C2; the mixes are `docs/plans/doctrines-governments-chairs.md`
  section 4, and batch G1 set the tier-2 mixes). The four type columns add up to Chairs,
  which is the tier's count.
- **Which chair a card fits:** a Military, Economic or Civic chair takes a card of its own
  type or an unsorted card; a Wildcard chair takes any card; a Wildcard card fits only a
  Wildcard chair. A card from a deck not sorted yet is unsorted.
- **Military Orders** include recruitment, defence, scouting, border claims,
  logistics and foreign policy. The printed type decides which chair a card fits
  even when it pays a different yield. The [Order review](plans/military-order-proposal.md)
  lists the changes and the Dominion exceptions for save version 304.
- **Every chair beyond a government's mix** (a leader's, a card's) is a Wildcard chair.
- **Adopting a government re-seats the seated cards** and keeps as many as possible in the
  same chair: a card whose chair still exists and still fits it stays there. The rest move
  to the free chairs: Wildcard cards first, then typed cards in chairs of their own type,
  then typed cards in the Wildcard chairs left, then unsorted cards, typed chairs before
  Wildcard ones. A card that fits no chair left goes back to the collection.
- **Each tier-4 signature raises seated Orders of one type** (`cardTypeAmplifier`).
  It increases eligible positive amounts by 30%. The increase appears beside the
  original line and rounds to the nearest whole number. If the original amount
  is at least 1, the increase is at least 1. Eligible amounts include yields,
  production bonuses, combat strength, town defence, happiness, authority and
  renown. The increase also applies to eligible amounts in one-time and periodic
  rewards. An unsorted Order counts as the type of its chair.
- **The Personal Union** raises the same kinds of amounts by 50% on seated Orders
  that belong to two decks. If a government also raises the same amount, add both
  percentages before rounding.
- **Aristocracy** adds 15% to the empire's recurring renown each turn.
- **Theocracy is retired** (batch G1): the Aristocracy takes its place at tier 2, and its row
  is kept as it was, with its five chairs.
- **The tier-38 governments are retired** (The Commonwealth, The Empire and The
  Magisterium): their rows are kept for saves and nobody is offered them. Since 2026-10-17
  the ladder has no rung at 38 either: Tier IV opens at 26.

## Doctrines

- **What a Doctrine is.** A card held for the whole game. It takes no chair, is never given
  up, and its effects apply from the turn it is taken (`liveEffects`' second source,
  `PlayerStatecraft.doctrines`).
- **Where the rows live.** In the deck files, beside the Orders: each `data/decks/<deck>.json`
  has a `doctrines` map, folded into the one Doctrine table with the same id-collision check
  the Orders get. A row carries its `decks` (one or two), its sheet tier as `band` (Tier I to
  IV, written 1 to 4), its `text` and its `effects`. The pre-rework rows in
  `data/statecraft.json` stay retired.
- **Which government offers it.** Each Doctrine tier pairs with one government tier, in
  order: tier 1 offers the Tier I Doctrines, tier 2 Tier II, tier 3 Tier III and tier 4
  Tier IV. A row's `tier` field is that government tier, derived from `band` when the tables
  are folded (`governmentTierForDoctrineBand`), never written on a deck row.
- **The offer.** Adopting a government opens a Doctrine offer of its tier, drawn from the
  seat's two decks: one Doctrine from each deck, then a third from either (`drawDoctrineOffer`,
  `drawDoctrinePositions`; the interim rule until the user rules the mix). A rainbow seat
  samples two of its decks. A deck with no Doctrine left gives its place to the rest of the
  bag; a rider that widens Doctrine offers adds cards from the whole bag. A Doctrine the seat
  holds is never offered again. An empty bag opens no offer and spends no randomness.
- **The answer.** Take one (`chooseDoctrine`) or pass (`skipDoctrineOffer`). A pass costs
  nothing and banks nothing; a Doctrine passed on is not held, so it can be offered again.
  The offer blocks End Turn until it is answered, and a waiting offer must be answered before
  another government is adopted (`governmentChoiceError`), so an adoption never writes over
  it. The faith reroll may redeal it. The bots take the best-scoring Doctrine when it scores
  above nothing, and pass otherwise.
- **The spec of record** is each deck's sheet (`docs/decks/<deck>.md`), whose Doctrine tables
  list a deck's Doctrines across the four tiers. A Doctrine with a data row matches its sheet
  row in name, tier and text (`test/sim/decks/<deck>.test.ts`). The table below mirrors the
  live rows (`statecraftDocSync.test.ts`).
- **A retired Doctrine** keeps its row in the deck file, so a save that holds it reads the
  same, and is on no sheet, in no offer and not in the table below. Dominion has three, which
  the user removed from the sheet: The Servian Reforms (Dominion batch D9), and Weight of
  Numbers and Total Mobilisation (batch DT1). Expansionist has five, retired by the build of
  2026-12-18: The Highland Clans, The Censors, The Contented City, The Curator of Waters and
  Human Sacrifice. The deck rework of 2026-12-24 retired six more: The Hippodamian Plan, The
  Citizen Phalanx, Centurions, The Capitulary of Herstal, The Stele of Deeds and The Barmakids. The
  Tier III build of 2026-12-27 retired four more: The New Exchange, All Roads Lead to Rome, The
  Bourgs and The Carroccio. The Tier IV build of the same day retired eight: The Opera del Duomo,
  The Two Capitals, The Physiocrats, The Fortress Empire, The Saint Peter's Indulgence, The Union of
  Lublin, The Kitabkhana and The Gobelins.

| Doctrine | Decks | Tier | Offered with | Effect |
|---|---|---|---|---|
| The Steppe Confederacy | Dominion | I | tier 1 | +50% production toward mounted units. Mounted units gain +3 strength when attacking a wounded unit. |
| The Marian Reforms | Dominion | I | tier 1 | Your military units cost no upkeep, but your towns build them 25% more slowly. Buying them is unaffected. |
| The Soldiers' Share | Dominion | I | tier 1 | Melee units gain +1 movement and +3 strength. |
| The Legion Workshops | Dominion | I | tier 1 | Each garrisoned unit gives its town production equal to a quarter of its strength. |
| The Cursus Honorum | Dominion | I | tier 1 | Your Order hands hold a fourth card: a commission of your tier, if one is left. |
| The Laws of Lord Shang | Dominion | II | tier 2 | While a town builds a military unit, its surplus food goes into the unit instead of into growth. |
| The Plunder Economy | Dominion | II | tier 2 | Pillaging a hex yields production equal to 50% of your unit's strength in every city. Your units lose 4 strength when attacking cities. |
| The Consular Roads | Dominion | II | tier 2 | Connected cities holding a garrison gain +5 science and +5 culture, and are pacified at once. |
| The Magistri Militum | Dominion | II | tier 2 | Fulfilling a commission lets you choose a great general. |
| The Akritai | Dominion | II | tier 2 | Your units within one hex of your town count as its garrison for your cards. |
| The Universal Monarchy | Dominion | III | tier 3 | Towns you capture cost no authority, including those you already hold. Towns you found from now on cost twice as much authority. |
| Combined Arms | Dominion | III | tier 3 | Your units gain +3 strength, doubled beside one of your siege units. Siege units beside one of your melee units cannot be attacked in melee. |
| The Strategoi | Dominion | III | tier 3 | +30% renown. Citadel yields and your great generals' strength aura are doubled. |
| The Akinji | Dominion | III | tier 3 | Your units pillage every enemy hex they enter, at no cost in movement. |
| The Prorogation | Dominion | III | tier 3 | A commission you fulfil comes back with the number in its goal doubled. Each time you fulfil it, you gain its reward again. |
| The Landsturm | Dominion | IV | tier 4 | Every eight turns, gain a melee unit in each of your four largest towns. They cost no upkeep. |
| The Pax Ottomana | Dominion | IV | tier 4 | While you are at war with nobody, towns you captured gain +50% to every yield. |
| The Marshals of the Empire | Dominion | IV | tier 4 | Your great generals' aura gives +4 more strength and reaches one hex further. |
| The Devshirme | Dominion | IV | tier 4 | When you capture a town of 12 or more citizens, gain a random card from the decks of the empire that held it. |
| The Scourge of God | Dominion | IV | tier 4 | Units that have pillaged in the last five turns gain +3 strength. Pillaging gives your four largest towns +50% production for five turns, which does not stack. |
| Bound to the Soil | Expansionist | I | tier 1 | Workers gain +1 charge. Unique improvements gain +2 food and +3 production. |
| The Gift of the River | Expansionist | I | tier 1 | Worked tiles beside a river gain +1 food and +1 production. |
| The Commanderies | Expansionist | I | tier 1 | Each of your towns costs 1 less authority, minimum one. Your borders grow 30% more slowly. |
| The Ministry of Works | Expansionist | I | tier 1 | The first time you hold each kind of public work, gain 100 renown toward great engineers. Public works give twice their renown. |
| The Georgics | Expansionist | II | tier 2 | Every improved tile gains +1 food and +1 gold. |
| Synoecism | Expansionist | II | tier 2 | While you hold six or fewer towns, they grow twice as fast. |
| Empire Without End | Expansionist | II | tier 2 | Abilities that count towns within a range reach 3 hexes further. Towns within six hexes of your capital gain +3 production and +2 culture. |
| The Royal Road | Expansionist | II | tier 2 | Connected towns gain +1 production for each public work in your capital. |
| The Corvée | Expansionist | II | tier 2 | A levy in one town also pays every connected town within six hexes half as much. |
| Crop Rotation | Expansionist | III | tier 3 | Worked improvements yield twice their own bonus. Worked unimproved tiles yield nothing. |
| The Builder Kings | Expansionist | III | tier 3 | When a great engineer rushes a build, every connected town within six hexes gains the same production. |
| The Planted Towns | Expansionist | III | tier 3 | Your towns of 9 or fewer citizens cost no authority. |
| The Free Imperial Cities | Expansionist | III | tier 3 | Your towns of 12 or more citizens gain production equal to half their spare food. |
| The Hydraulic Empire | Expansionist | IV | tier 4 | Worked tiles with fresh water gain +1 food and +1 production for each public work in their town. |
| The Cathedral Lodges | Expansionist | IV | tier 4 | Manufactories and the hexes beside them pay twice their yields. |
| The High Towns | Expansionist | IV | tier 4 | Your towns may work mountains. Each mountain pays the yields of a manufactory. |
| The Mandarinate | Expansionist | IV | tier 4 | You have one more Wildcard chair for each town of 25 or more citizens. |
| The Inward Roads | Expansionist | IV | tier 4 | When your capital finishes a building, every connected town of 9 or fewer citizens gains that building. |
| The Karum of Kanesh | Commerce | I | tier 1 | For every two trading posts you hold, you may run one more trade route. |
| The Apoikia | Commerce | I | tier 1 | Your other towns gain +100% production toward gold buildings your capital holds. |
| The Trapezitai | Commerce | I | tier 1 | You may spend gold you do not have, up to 100 gold for each gold building you hold. Your income pays the debt first. |
| The Laurion Leases | Commerce | I | tier 1 | Improved luxury hexes gain +1 gold, and every bonus your cards give to Markets or gold buildings. |
| The Forbidden Silks | Commerce | II | tier 2 | You keep the happiness and the bonus of luxuries you trade away. |
| The Treasury of Persepolis | Commerce | II | tier 2 | Every town gains +1 production for every 100 gold in your treasury. |
| The Flying Money | Commerce | II | tier 2 | In towns with a gold building, your gold buys 40% more when buying units and buildings. Your other towns cannot buy them with gold. |
| The Sogdian Colonies | Commerce | II | tier 2 | You also hold every luxury of a foreign town that holds your trading post. You cannot trade these copies. |
| The Grand Canal | Commerce | II | tier 2 | The first domestic trade route from each of your towns does not count toward your limit. |
| The Colleganza | Commerce | III | tier 3 | Each of your trade routes counts as a gold building of its origin town for your cards. |
| The Muda | Commerce | III | tier 3 | Your trade routes to other empires pay +4 science and +4 culture, and cannot be plundered. |
| The Casa de Contratación | Commerce | III | tier 3 | Your capital also gains the yields of your best improved hex of each different luxury. |
| The Levant Company | Commerce | III | tier 3 | When one of your great merchants acts, you gain a trading post in every town within ten hexes of them. |
| The Bardi and Peruzzi | Commerce | III | tier 3 | Gain science and culture equal to 15% of your gold income. |
| The Estado da Índia | Commerce | IV | tier 4 | A trade route establishes your trading post in each town it passes. For every three trading posts you hold, you may run one more trade route. |
| The Longitude Prize | Commerce | IV | tier 4 | You may pay gold to finish the technology you are researching, at 4 gold for each science still needed. |
| The Haciendas | Commerce | IV | tier 4 | An improved luxury hex also gains the yields of the best hex beside it. |
| The Sea Ban | Commerce | IV | tier 4 | Your domestic routes pay twice as much. You cannot send trade routes to other empires. |
| The Welser House | Commerce | IV | tier 4 | Each time you have spent 5,000 gold, gain a great merchant. |
| The Pythagorean Brotherhood | Scientific | I | tier 1 | The first time you complete each different building, gain science equal to its production cost. |
| The Removal to Xianyang | Scientific | I | tier 1 | Your towns grow 30% faster. Settlers cost twice as much. |
| The Workshops of Syracuse | Scientific | I | tier 1 | Your military units gain +5 combat strength. They cost 50% more to build and to buy. |
| The Pinakes | Scientific | I | tier 1 | Completing a charter technology deals you a free Order hand. |
| The Grove of Academus | Scientific | I | tier 1 | Towns hold Symposiums 100% faster. |
| The Peripatetic School | Scientific | II | tier 2 | Your great artists, merchants, engineers and generals also hold a Symposium in every town when they act. |
| The Jixian Academy | Scientific | II | tier 2 | Completing a technology grants culture equal to a fifth of its cost. |
| The Academy of Gondishapur | Scientific | II | tier 2 | The first time you complete each empire building, you also complete the technology you are researching. |
| The Pandidakterion | Scientific | II | tier 2 | Hexes with an Academy have double yields, applied after every other change to the hex. |
| The Greek Fire | Scientific | II | tier 2 | The first time you learn each technology that unlocks a military unit, gain that unit. It costs no upkeep. |
| The Directorate of Arms | Scientific | III | tier 3 | Your units gain +5 strength while no empire you have met knows the technology that unlocks them. |
| The Universitas | Scientific | III | tier 3 | Science buildings in your towns of twelve or more citizens produce twice their yields. In your smaller towns they produce half. |
| The Volley Fire | Scientific | III | tier 3 | Your archer line may attack twice a turn. These units take twice as much damage when they defend. |
| The Court of Rudolf II | Scientific | IV | tier 4 | When you complete a technology, every town that works an Academy celebrates a Symposium. |
| The House of Salomon | Scientific | IV | tier 4 | Unlocks three wonders that only you can build: The Athanor of Prague, The Gallery of Inventors and The Deep Caves. |
| The Platonic Academy | Scientific | III | tier 3 | Your great people of every family found an Academy as their work, in place of their own. |
| The Statute of Monopolies | Scientific | III | tier 3 | +100% production toward Symposiums and toward buildings that your charters unlock. |
| The Arthashastra | Magisterial | I | tier 1 | You have one more Wildcard chair. The card seated in it counts twice. |
| The Hospitium | Magisterial | I | tier 1 | The third card in each of your Order hands comes from a deck you do not hold. |
| The Choregia | Magisterial | I | tier 1 | Your towns may buy Festivals with gold. |
| The Periclean Works | Magisterial | I | tier 1 | Each wonder in your capital gives your capital +3 production and +3 culture. |
| The Amphictyony | Magisterial | I | tier 1 | Each quest you complete for an independent town gives your capital +3 culture and +3 production. |
| The Attalid Bequest | Magisterial | I | tier 1 | When you complete a quest for an independent town you are the patron of, the town and its units join your empire. |
| The Magnaura | Magisterial | II | tier 2 | Each town gains +2 science for each Civic card you have seated. |
| The Jinshi | Magisterial | II | tier 2 | You have two more Civic chairs. |
| The Peregrini | Magisterial | II | tier 2 | Your great-person works count as wonders for your cards. |
| The New Rome | Magisterial | II | tier 2 | Culture buildings in your capital count twice for your cards. |
| The Heqin | Magisterial | II | tier 2 | You have one more Wildcard chair for each alliance you hold. |
| The Council of Ten | Magisterial | III | tier 3 | You have two more Wildcard chairs. |
| Scutage | Magisterial | III | tier 3 | Orders you hold but have not seated pay half their yields. You have one fewer Wildcard chair. |
| The Joyous Entries | Magisterial | III | tier 3 | Your towns that work a great-person work always celebrate a Festival. |
| The Bâtiments du Roi | Magisterial | III | tier 3 | Your capital also builds the second item in its queue, at half speed. |
| The Bureau of Tributaries | Magisterial | III | tier 3 | When you complete a quest for an independent town, one other independent town you have met also gives you an envoy. The town is random. |
| The Escorial | Magisterial | IV | tier 4 | Completing a wonder gives you a free great-person draft. |
| The Peace of Westphalia | Magisterial | IV | tier 4 | Your capital gains +2% to every yield for each envoy you have. |
| The Concert of Europe | Magisterial | IV | tier 4 | You also gain the patron bonus of every independent town whose patron is your ally. |
| The Estates General | Magisterial | IV | tier 4 | Take two cards from each Order hand. |
| The Immortals | Magisterial | IV | tier 4 | The legacies of your great people count twice. |
| The Rites of Zhou | Devotion | I | tier 1 | When your capital completes a rite, gain 3 free rerolls. Each time one of your towns completes a rite, gain 10 renown. |
| The Serapeum | Devotion | I | tier 1 | Each of your gods gives twice its effects. |
| The Paean | Devotion | I | tier 1 | Your military units gain +1 strength for every god and belief you hold. |
| The Seven Councils | Devotion | II | tier 2 | Your religion may hold one more follower belief and one more enhancer belief. |
| The Patrimony of Peter | Devotion | II | tier 2 | Your holy city's citizens demand no happiness. |
| The Ribats | Devotion | II | tier 2 | Military units created in a town following your religion gain +3 strength for good. Conquering a town converts it to your religion. |
| The Inexhaustible Treasury | Devotion | II | tier 2 | Spending faith grants gold equal to half of it. |
| The Nestorian Missions | Devotion | II | tier 2 | When one of your missions opens in a foreign town, gain 15 science and 15 culture for each citizen of that town. |
| The Imarets | Devotion | III | tier 3 | Your devout towns with three or more faith buildings demand 30% less happiness. |
| Canossa | Devotion | IV | tier 4 | An empire whose capital follows your religion cannot declare war on you, and you gain 15% of its science and culture. |
| The Canons of the Holy Sepulchre | Devotion | III | tier 3 | Buildings you buy with faith count as faith buildings for your cards. |
| The Martyr's Crown | Devotion | III | tier 3 | Each of your units that dies in battle presses your religion on every town within three hexes. |
| The House of Worship | Devotion | III | tier 3 | Your devout towns may hold all four faith houses: the Mosque, the Wat, the Gurdwara and the Dar-e Mehr. Each is bought with faith. Buildings that supply faith give +1 science and +1 culture. |
| The Stational Masses | Devotion | III | tier 3 | When a town starts a rite, it gains one citizen. |
| The Apostolic Camera | Devotion | IV | tier 4 | Your religion presses with twice the strength, and your missions take half as long to build. |
| The Holy See | Devotion | IV | tier 4 | Your beliefs pay their yields twice. |
| The Commendams | Devotion | IV | tier 4 | You may buy with faith anything that you may buy with gold. |
| The Two Sanctuaries | Devotion | IV | tier 4 | Hexes with a holy site have double yields, applied after every other change to the hex. |
| The Mandate of Heaven | Devotion | IV | tier 4 | Gain +1% science and +1% culture for each point of spare happiness and each point of spare authority. |
| The Temenos | Devotion | I | tier 1 | You may buy hexes with faith. Each hex you buy with faith gains +1 faith. |
| The Eanna | Devotion | I | tier 1 | Towns with a Shrine may buy production and gold buildings with faith. |
| The Trace Italienne | Scientific | IV | tier 4 | Your towns gain +10 defence. Your units gain +4 strength inside your borders. |
| The Mustansiriya | Scientific | IV | tier 4 | You may build more than one copy of an empire building, in a city with an Academy. +50% production toward empire buildings, except buildings that grant beads. |

## Decks

One table a deck, then the cross-types and the generic pool. **Filled in D1b**: every
pre-rework row is retired and the six decks' rows are D1b's, one agent a deck, entered
from the design doc's deck tables. A row whose text needs a shape the vocabulary lacks
is `deferred` — in the data, in the Compendium, in no pool and in no table below; its
sentence is under Notes, after the dagger. **A live Order lives in its deck's own file**
— `data/decks/<deck>.json`, with the cross-type and generic rows in
`data/decks/common.json` — and the retired shelf stays in `data/statecraft.json`; the
eight fold into one registry with an id-collision check, and a deck's table here mirrors
that deck's file. A row lands here in the same edit that lands it in its file, or the
sync test fails.

An id that collided with a retired row takes its **deck file's name as a prefix**
(`dominionBloodedSpears`, `commerceSaltTithes`, `commonBoundaryStones`) — one convention
across the seven files. Ids are internal; the names in these tables are the card's.

### Dominion

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| Blooded Spears | 0 | ● | S | Military units gain +2 strength. |
| Blood Brothers | 0 | ○ | S | A barbarian unit you kill joins your side. |
| Commission: Clear the Frontier | 1 | ● | S | Goal: clear 2 barbarian camps. Reward: choose a great general. |
| The Horse Herds | 0 | ● | S | Worked pastures and camps give +1 food and +1 production. |
| Sword and Plough | 0 | ● | P | Each city with a garrison gains +1 culture and +2 production. |
| The Grain Tribute | 0 | ● | S | +1 food and +1 production in every city. |
| The Bards' Praise | 0 | ● | S | Killing a unit grants culture equal to its strength. |
| The Outriders | 0 | ● | S | Clearing a barbarian camp grants 20 production to every town. |
| The Captured Arms | 0 | ● | P | +1 science for every unit you have killed this game, no cap. |
| The Gathering Host | 1 | ◆ | P | Gains +1 science and +1 culture each time you gain a military unit. |
| The Training Cadre | 1 | ● | S | Units gained in a town with a Barracks start as Veterans. |
| The Quartermasters | 1 | ● | S | Worked strategic resources gain +3 food and +3 production. |
| Honours of the Legion | 1 | ◆ | S | Each time one of your units earns a rank, gain science and culture equal to its strength. |
| The Pacified Marches | 1 | ◆ | P | +1 authority and +5 culture for each barbarian camp you have cleared, at most +8 and +40. |
| War Foundries | 1 | ○ | P | Towns with a Barracks gain gold equal to 30% of their production. |
| Songs of the Fallen | 1 | ○ | S | Killing or losing a unit grants science and culture equal to twice its strength. |
| Horse Lords | 1 | ○ | S | Mounted units gain +3 strength and +1 movement. |
| The General Staff | 1 | ● | P | Each Barracks gives +5 production and +2 general renown. |
| Martial Law | 1 | ● | P | Each garrisoned unit grants its city +2 happiness and +4 food. |
| The Swift Riders | 1 | ◆ | S | Mounted units may move after attacking, and pillage without spending movement. |
| The Captive Craftsmen | 1 | ◆ | P | Gains +2 science and +2 production each time you pillage a hex. |
| Siege Works | 2 | ● | S | Siege units gain +1 movement and +4 strength against towns. |
| Conquered Archives | 2 | ● | P | Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold. |
| Stockpiles | 2 | ● | P | Cities gain +4 food and +1 happiness per defensive building. |
| Spoils of War | 2 | ◆ | P | Gains +3 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time. |
| Hegemony | 2 | ○ | S | Towns you captured cost 1 less authority. |
| Master Bowyers | 2 | ○ | S | Ranged and siege units gain +1 range. |
| Commission: The Citadel Works | 2 | ● | S | Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown. |
| Commission: Take the City | 2 | ◆ | S | Goal: capture a city of 8 or more citizens. Reward: each city you capture grants 250 science and 250 culture per age. |
| The Serried Ranks | 2 | ○ | S | Melee units beside another melee unit gain +10 strength when defending. |
| The Veterans' Roll | 2 | ◆ | P | +1% science and culture for every rank your units have earned this game, at most +30%. |
| The Tactica | 2 | ◆ | S | Great generals give 1 experience each turn to units beside them. |
| Spear-won Land | 2 | ◆ | P | +3% production and science for each town you have captured. |
| The Longbowmen | 2 | ● | S | Ranged units gain +4 strength. |
| Standing Garrisons | 3 | ● | P | Per garrisoned unit, the city gains +12% production and +12% culture. |
| Total War | 3 | ○ | S | While you are at war and your happiness is not below zero: your military units gain +3 strength and +1 movement. |
| Commission: A Victor's Peace | 3 | ○ | S | Goal: take two cities from an empire, then make peace with it or destroy it. Reward: one more Wildcard chair. |
| Commission: The Victory Mint | 3 | ● | S | Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population. |
| The Drill Masters | 2 | ● | S | Garrisoned units gain 1 experience each turn. |
| Up Through the Ranks | 3 | ◆ | S | Each time one of your units becomes an Elite, gain 250 renown, favouring great generals. |
| The Regimental Schools | 3 | ● | P | Each garrisoned unit gives its town +6 science and +6 production. |
| The Tagmata | 3 | ● | S | Veteran and Elite units gain +5 strength. |
| The Bakufu | 3 | ◆ | P | A town with a citadel gains +25% production, science and culture. |
| The Sacred Band | 3 | ○ | S | When one of your Elite units dies, gain a melee unit in your capital. It starts as a Veteran. |
| The Huscarls | 4 | ○ | S | Elite units pay your garrison bonuses twice. |
| Pax Romana | 3 | ○ | S | Towns you capture are pacified at once, and each gains +5 food and +5 production for good. |
| The Mural Crown | 3 | ◆ | S | Gaining a great person grants 200 science and culture for each great general you have gained. |
| Valhalla | 3 | ○ | S | When one of your units dies, gain 15 culture for each Monument and each Shrine in your empire. |
| Commission: Hold the Capital | 4 | ○ | S | Goal: hold a rival capital. Reward: a great general, and +25% production in every town for twenty turns. |
| The Grand Army | 4 | ○ | P | Your capital gains +6 science and +6 culture for each military unit you have. |
| The Annexed Provinces | 4 | ○ | P | Each captured city you hold gives +5% science and +5% culture in every city, at most +25%. |
| The Marshalate | 4 | ○ | P | Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5. |
| Circumvallation | 4 | ◆ | S | A rival city under siege by your units makes no production. A city under siege by your units takes 100% more siege damage. |
| Commission: The Proconsuls | 4 | ◆ | S | Goal: hold five captured towns. Reward: captured towns gain +20% production and +20% gold. |
| Commission: The Grand Campaign | 4 | ◆ | S | Goal: capture three cities. Reward: a great general, and science and culture equal to forty times their population. |
| The Varangian Guard | 4 | ○ | S | Elite units may attack twice a turn. |
| The Great Bombards | 4 | ○ | S | Your siege units break a town's walls in one blow. |
| The Horde | 3 | ○ | S | Pillaging a hex also pillages every enemy improvement beside it. |
| Vae Victis | 4 | ○ | P | Your capture rewards are paid twice. |
| The Spear Makers | 0 | ● | S | +40% production toward military units. Your gold buys 40% more military units. |
| War Feeds Itself | 2 | ○ | S | At the end of your turn, each of your units in enemy territory yields you its hex's yields. |
| The Glorious Dead | 4 | ○ | S | Losing a unit grants production equal to half its cost in your capital. |
| The Castle Demesne | 1 | ◆ | S | Citadels give +5 food and +5 production. |
| Commission: The First Province | 1 | ◆ | S | Goal: capture a town. Reward: towns you captured gain +6 gold and +3 happiness. |
| The Naadam | 1 | ● | S | Pastures and camps gain +2 culture. |
| The Taker of Cities | 2 | ◆ | S | Your units beside one of your great generals gain +5 strength against towns. |
| The Tributary Kings | 3 | ◆ | P | Your capital gains +1 production and +1 gold for each citizen in towns you captured. |
| Commission: The Border Fortress | 2 | ◆ | S | Goal: plant a citadel. Reward: choose a great general. |
| Commission: The Chosen Men | 3 | ● | S | Goal: have three units become Elite. Reward: your Elite units gain +1 movement and ignore enemy zone of control. |
| The Limitanei | 3 | ○ | S | A garrisoned town works one more hex. |
| The Upstarts | 1 | ◆ | S | Your units gain +5 strength against an empire that knows more technologies than you. |
| The Ver Sacrum | 0 | ○ | S | On draft: gain a Settler and a melee unit. |
| The Amabutho | 2 | ◆ | S | On draft: every town with a Barracks gains a melee unit. |
| The Field of Mars | 2 | ◆ | S | Each time you complete a technology, every military unit you have gains 2 experience. |
| The Grass Crown | 2 | ◆ | S | Capturing a city grants 200 renown, favouring great generals, doubled if the city holds a wonder. |
| The Melted Arms | 2 | ● | S | Killing a unit grants production equal to twice its strength in your capital. |
| The Auxilia | 2 | ● | S | Capturing a city grants a melee unit in that city. It costs no upkeep. |
| The Foederati | 1 | ◆ | S | Clearing a barbarian camp adds 2 citizens to your capital. |
| Commission: The Decisive Battle | 2 | ◆ | S | Goal: kill 10 units. Reward: your military units gain +3 strength. |
| The Mesta | 3 | ◆ | S | Worked pastures and camps give +4 food, +4 production and +4 gold. |
| The Master of Soldiers | 3 | ◆ | S | On draft: choose a great general. |
| The Companion Cavalry | 4 | ○ | S | A unit of yours that kills a unit regains its movement and may attack again. |
| The Castellans | 3 | ◆ | P | Towns gain +6 production for each military and defensive building. |
| The Ovation | 2 | ◆ | S | Completing a commission gives every town +30% production for ten turns. Completing another restarts the ten turns. |
| The Loyal Provinces | 2 | ◆ | S | Your units gain +1 strength for every two points of spare authority, at most +5. |
| The Muster Charter | 1 | ◆ | S | Unlocks the Conscript, a light melee unit with 30 strength and 70 health. |
| The Soldiers' Households | 1 | ◆ | S | Needs a levy. After a town spends a citizen, it gains +3 happiness for ten turns. |
| The Victor's Works | 2 | ◆ | S | In towns you captured, your gold buys 100% more. |
| Commission: Solve et Coagula | 5 | ● | S | Goal: capture 2 cities. Reward: a bead, and all your units heal fully. |

### Expansionist

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| Smallholdings | 0 | ● | S | Worked farms and pastures gain +1 food and +1 gold. |
| Granary Levies | 0 | ● | S | When a city grows in population, gain 15 production |
| The Patient Harvest | 0 | ○ | S | Towns keep 30% of their food when they grow. |
| The Gathering Grounds | 0 | ◆ | S | Workers may build one fish weir in each town, on a coast or lake tile beside a sea resource (+3 food, +1 production, and +1 food more for each water tile beside it), and one orchard in each town, in forest or jungle (+2 food, +2 gold, and +1 gold more for each forest or jungle hex beside it). |
| Sweet Water | 0 | ● | S | Tiles beside a river or lake gain +1 food. |
| The Seed Grain | 0 | ◆ | S | Towns you found start with one extra citizen. |
| The Rope Stretchers | 0 | ● | P | Each town gains +1 science for every three improved tiles in its borders. |
| The Road Home | 0 | ● | S | Each town you found is joined to your nearest town by road and gains a trading post. |
| The Woodland Bands | 0 | ● | S | Your units ignore the movement cost of forest, jungle and hills. |
| The Founding Furrow | 0 | ● | S | Founding or capturing a town grants culture equal to five times the number of towns you hold. |
| The Horrea | 0 | ◆ | P | Each Granary you hold gives +1 authority. |
| The Beacons | 1 | ● | S | Your units gain +1 movement inside your borders. |
| The Timber Yards | 1 | ● | S | Lumber mills gain +1 production for each forest or jungle hex beside them. |
| The Totem Poles | 1 | ◆ | S | Workers may raise one totem pole in each town, in a forest or jungle: +3 culture, and each forest or jungle hex beside it gains +1 culture and +1 production. |
| The Makers of Land | 1 | ◆ | P | Gains +1 science and +1 culture for every 3 improvements you build. |
| The Desert and the Snow | 1 | ◆ | S | Workers may draw Nazca lines on flat desert (+2 faith, +2 culture, and +2 faith more for each Nazca line beside it) and raise inuksuit on tundra and snow (+1 food, +2 culture, and +1 culture more for each inuksuk beside it). |
| Levy of the Land | 1 | ● | S | A town may spend a citizen for production equal to the food it took to grow. Once every five turns. |
| The Local Census | 1 | ● | S | A town working four improved tiles costs 1 less authority. |
| Dark Earth | 1 | ◆ | S | Farms that have stood 20 turns gain +2 food. |
| The Three Sisters | 1 | ● | S | Farms beside a plantation or pasture gain +2 food and +2 production. |
| The Hard Country | 1 | ● | S | Worked desert and tundra tiles gain +1 food and +1 production. |
| Outposts | 1 | ◆ | S | Workers may plant one outpost for each town, on an unowned hex within three hexes of its border. It claims its hex and the ring around it. |
| The Road Towns | 1 | ● | P | Connected towns gain +4 production and +1 happiness. |
| The Grain Census | 1 | ◆ | P | Gains +1 production and +1 gold each time a town grows past its largest size. |
| Commission: Break the Sod | 1 | ● | S | Goal: work 12 improved tiles. Reward: farms gain +1 food. |
| The Land Hunger | 1 | ● | S | Towns build settlers 50% faster. Your gold buys 50% more settlers. |
| The Aediles | 1 | ◆ | P | Gains +1 production and +1 culture each time you finish a public work. |
| The Staked Claims | 2 | ○ | S | Each town you found claims every unowned hex within two hexes of it. |
| The Fyrd | 2 | ● | S | Military units gain +1 combat strength in your territory for every 2 yields on the tile they occupy, up to +6 strength. |
| The Stepwells | 2 | ◆ | S | Workers may dig one stepwell in each town, on flat land with no fresh water: +2 food and +1 renown toward great engineers, and the hexes beside it have fresh water. |
| The Mansiones | 2 | ● | P | Connected towns gain +2 culture for each public work. |
| Commission: Bread and Water | 2 | ◆ | S | Goal: hold 12 public works. Reward: each public work gives its town +1 food and +1 production. |
| Commission: The Reclaimed Lands | 2 | ◆ | S | Goal: build 8 unique improvements. Reward: unique improvements gain +1 food and +1 production. |
| The Seven Fat Years | 2 | ◆ | S | On draft: each of your towns gains a citizen. |
| The Thermae | 2 | ◆ | P | Each public work gives its town +2 science. |
| The Watercourses | 2 | ◆ | S | Irrigated farms gain +2 production. |
| The Highlands | 2 | ● | S | Mines and quarries on hills gain +2 science and +1 production. |
| The Coast | 2 | ● | S | Worked fishing boats gain +3 food and +3 culture. |
| Provincial Councils | 2 | ● | S | Connected towns cost 1 less authority. |
| The Grain Dole | 2 | ● | S | Towns of 10 or more citizens gain +4 happiness. |
| The Waterworks | 2 | ● | S | Aqueducts give +3 happiness. |
| The Breadbasket | 2 | ◆ | S | A town told to stop growing adds its food surplus to its production. |
| Veteran Colonies | 2 | ◆ | S | A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds. |
| The Hedgerows | 2 | ● | S | Farms beside a forest or jungle gain +3 food. |
| The Great Households | 2 | ● | P | Each town gains +1 production for every 2 citizens. |
| The Harbour Cities | 2 | ● | P | Coastal towns gain +1 culture for every two citizens. |
| The Terraces of Moray | 2 | ◆ | S | A levy also grants science equal to half its production. |
| The Colonists | 2 | ◆ | S | Towns of at least six citizens may spend a citizen to raise a settler. |
| The Book of Settlements | 2 | ◆ | P | +2% production and gold for every town you have founded this game. |
| The Great Colonies | 2 | ○ | S | Towns you found start with a fourth of the citizens of your largest town. |
| The Mountain Sluices | 3 | ◆ | S | Mines and quarries gain +1 production for each mountain, mine or quarry beside them. |
| The Cadastre | 3 | ◆ | P | Unique improvements gain +2 science, and +1 more for each charter you hold. |
| The Barays | 3 | ◆ | S | Workers may dig one baray in each town, on flat land beside a river: +2 food, and +2 production for each farm beside it. |
| Commission: The Engineers' Yards | 3 | ● | S | Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production. |
| Seasonal Levies | 3 | ● | S | After a town levies a citizen, it gains +60% food for ten turns. |
| The Polders | 3 | ◆ | S | Workers may build one polder in each town, on a coast tile beside two of your land tiles: +3 food and +2 production, and +1 food more for each improved hex beside it. |
| A Court of Engineers | 3 | ◆ | S | Gain +50% renown, but great-person offers contain only great engineers. |
| Old Workings | 3 | ● | S | Mines, quarries and lumber mills gain +3 production. |
| The Megalopolis | 3 | ○ | P | Each town gains +2 science and +2 production for each citizen above ten. |
| Plenty | 3 | ● | S | When a town grows, it gains production equal to five times its new population. |
| The Mill Wheels | 3 | ● | P | Towns with a Watermill gain +15% production. |
| The Quitrents | 3 | ● | P | +1 gold for every two hexes you own. |
| The Mit'a | 3 | ◆ | S | Needs a levy. A citizen spent on a levy returns to its town twenty turns later. |
| Commission: The Freedom of the City | 3 | ● | S | Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population. |
| The Age of Improvement | 4 | ○ | E | The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people. |
| The Mountain Terraces | 3 | ◆ | S | Your towns may work the mountains in their borders. A worked mountain yields 4 science and 2 production. |
| The Sovereign Writ | 3 | ○ | S | Spare authority's bonus has no ceiling. |
| The Imperial Roads | 3 | ○ | S | Connected towns cost no authority. |
| The Capitolia | 3 | ● | P | Each empire building you hold gives each of your towns +1 culture. |
| The General Levy | 3 | ◆ | S | Your towns may spend a citizen to raise a melee unit. At war, they may do it every 2 turns. |
| The Thousand Villages | 3 | ● | P | +1 culture for every two citizens in your empire. |
| The Water Boards | 4 | ◆ | E | Your public works yield twice as much. |
| The Corvée | 3 | ◆ | S | A town may spend one citizen for production equal to the food it took to grow that citizen, paid to your nearest other town building a world wonder (once every 5 turns). |
| The Philosophers' Peaks | 3 | ● | P | Each town gains +4 science for every mountain in its borders, at most +12. |
| Commission: The Measure of the Land | 4 | ◆ | S | Goal: own 120 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns. |
| The Mother City | 4 | ○ | P | Your capital gains +1 production and +1 culture for each citizen in your connected towns. |
| The Domesday Survey | 4 | ◆ | S | Goal: own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works. |
| The Imperial Highways | 4 | ● | S | +3% to Great Work points sent by your towns per connected town (at most +45%). |
| The Keeps | 4 | ◆ | S | Workers may build one Keep in each town. A Keep gains the yields of every tile around it. |
| The Kermis | 2 | ● | P | Each town gains +1 food and +1 production for every three points of spare happiness. |
| The Centuriation | 1 | ◆ | S | Your gold buys 100% more hexes. |
| Commission: The Green Lion | 5 | ● | S | Goal: hold 3 towns of 25 or more citizens. Reward: a bead, and +2 citizens in every town. |

### Commerce

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| The Open Market | 0 | ○ | S | Your gold buys 25% more. |
| Salt Tithes | 0 | ● | P | +3 gold for each different luxury you have improved. |
| Travellers' Letters | 0 | ● | P | Your capital gains +2 science and +2 culture for each empire you have met. |
| The Pathfinders' Company | 0 | ◆ | S | Scouts gain +1 sight and +1 movement. |
| The Mineral Trade | 0 | ● | S | Mines and quarries gain +2 gold. |
| Land Speculation | 0 | ◆ | S | Claiming a hex by purchase, by an outpost or by founding a town grants 5 culture. |
| Private Patronage | 2 | ◆ | P | Towns gain +25% gold. |
| Civic Receipts | 1 | ◆ | S | Buying a building grants culture equal to 25% of the gold or faith paid. |
| Provisioning Contracts | 1 | ● | S | Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison. |
| The Common Road | 2 | ● | S | Your foreign routes give +3 gold, +3 science and +3 culture. |
| The Kontor | 2 | ◆ | S | Your capital may spend a citizen. For ten turns, your gold buys 100% more there. |
| The Factors' Houses | 2 | ● | P | Each town holding your trading post, at home or abroad, gives you +2 gold and +4 culture. |
| The Planters' Charter | 1 | ◆ | S | Unlocks the Plantation House, a building you buy with gold. The building gives +2 gold on each luxury resource its town owns, and lets you run one more trade route. |
| The Market Writ | 1 | ◆ | P | +2 happiness and +1 authority for every two Markets in your empire. |
| Commercial Education | 1 | ● | P | Gold buildings provide +3 science. |
| Financed Industry | 1 | ○ | P | Towns gain production equal to 20% of their gold. |
| The Home Market | 2 | ● | P | Towns that receive two domestic routes gain +30% food and production. |
| The Money Lenders | 4 | ○ | P | Earn interest equal to 4% of your treasury each turn, with no cap. |
| The Exchange | 2 | ◆ | P | +5% science and culture for each empire you trade with. |
| The Scholars' Roads | 3 | ● | P | Your routes pay twice their science and culture. |
| Commission: The Customs Houses | 2 | ◆ | S | Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture. |
| The Endowment | 3 | ● | S | Buying a building grants science equal to 25% of the gold or faith paid. |
| Merchant Princes | 3 | ○ | S | You may buy great-person drafts with gold. |
| The World's Exchange | 4 | ◆ | S | +20% to Great Work points sent by your towns per empire you trade with. |
| The Chartered Metropolis | 3 | ◆ | P | Towns that send three trade routes gain +50% food, production and culture. |
| The Gilded Scaffold | 3 | ○ | S | You may buy world wonders with gold. |
| A Court of Merchants | 3 | ○ | S | Gain +50% renown, but great-person offers contain only Great Merchants. |
| Corner the Market | 2 | ◆ | S | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. |
| The Strongroom | 3 | ◆ | S | Goal: hold 1,500 gold. Reward: a great merchant, and culture equal to a fifth of your treasury. |
| The Nest Egg | 0 | ● | P | Your capital gains +1 culture for every 4 gold you make each turn. |
| The First Caravan | 0 | ◆ | S | On draft: gain a caravan, and room for one more trade route. |
| The Staple Right | 1 | ● | P | Gain +4 gold and +3 culture for each luxury you hold two or more copies of. |
| Numidian Cavalry | 3 | ◆ | S | Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold. |
| Houses of Account | 2 | ● | S | Gold buildings provide +2 renown. |
| A Guild Commission | 3 | ◆ | S | Goal: buy five buildings with gold or faith. Reward: a free great-person draft. |
| The Monopoly | 3 | ○ | P | For each luxury that only you hold, every town gains +5 gold and +3 culture. |
| The Spice Exchange | 2 | ○ | P | Every city gains +2% science and +2% culture for each different luxury you hold. |
| Money at Work | 4 | ○ | P | Each town gains +1 science for every 4 gold it makes each turn. |
| Bought and Paid For | 4 | ○ | P | +2% production and culture for each building you have bought with gold or faith, at most +30%. |
| The World's Fair | 4 | ○ | S | Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much. |
| The Great Loan | 4 | ○ | S | On draft: gain twenty turns of gold income. Your towns make 25% less gold for forty turns. |
| Market Day | 0 | ● | P | Your capital gains +1 gold for every citizen. |
| The Emporia | 0 | ● | S | Improved luxury hexes gain +1 food and +1 production. |
| The Grain Banks | 1 | ◆ | S | When a town with a Granary grows, gain 15 gold. |
| The Market Halls | 1 | ● | P | Towns with a Market or a Lighthouse gain +1 food and +1 production, plus +1 food and +1 production for every three citizens. |
| Names in Stone | 2 | ○ | P | +1% science and culture for every 400 gold you have spent buying this game. |
| The Grain Barges | 3 | ◆ | P | Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin. |
| The Return Leg | 3 | ○ | S | Your trade routes between your own towns also pay their origin everything they pay their destination. |
| Export Guilds | 1 | ◆ | P | Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production. |
| The Treaty Ports | 2 | ◆ | P | +8% production for each empire you trade with, at most +40%. |
| The Capitulations | 3 | ◆ | S | Each foreign town with your trading post lends you a luxury you lack. |
| The Casa da Índia | 4 | ○ | P | Your cards count every copy of a luxury you hold. Extra copies pay the luxury's yields but give no extra innate happiness. |
| Letters of Credit | 1 | ○ | S | On draft: gain 400 gold. Your towns make 30% less gold for fifteen turns. |
| The Strongbox | 1 | ◆ | P | Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15. |
| The Fishing Fleets | 0 | ● | S | Fishing boats gain +1 production and +1 faith. |
| The Provision Trade | 0 | ● | S | Improved bonus resources gain +1 food and +1 production. |
| The Periplus | 0 | ◆ | P | Coastal towns gain +1 science and +1 culture. |
| The Palace Stores | 0 | ○ | P | Your capital gains +2 production and +2 culture for each different luxury you hold. |
| The Estate Lands | 1 | ● | S | Hexes beside an improved luxury gain +1 food and +1 gold. |
| The Salt Pans | 1 | ● | S | Water hexes gain +1 food and +1 production in towns with a Lighthouse. |
| The Dye Works | 1 | ● | S | Improved luxury hexes gain +2 culture. |
| The Slipways | 1 | ● | S | +50% production toward ships, Lighthouses and Harbours. |
| The Garum Works | 1 | ◆ | P | +1 happiness for each fishing boat in your borders. |
| The Tea Horse Road | 2 | ● | P | Your trade routes give +1 gold and +1 culture for every six hexes they travel. |
| The Tiraz | 2 | ◆ | P | Every town gains +1 production for each different luxury you hold. |
| The Bonded Warehouses | 2 | ◆ | S | Hexes on or beside a customs house gain +2 production and +2 gold. |
| The Merchant Consuls | 2 | ◆ | S | On draft: choose a great merchant. |
| The Cloth Halls | 3 | ● | P | Gold buildings provide +3 production. |
| The Latifundia | 3 | ○ | S | Improved luxury hexes pay twice their yields. |
| The Stato da Mar | 3 | ◆ | S | Water hexes pay twice their yields. |
| Commission: The Harbour League | 3 | ◆ | S | Goal: hold five towns with a Harbour. Reward: water hexes gain +1 science and +1 culture. |
| The Free Ports | 3 | ● | P | Towns with a Harbour gain +20% production and culture. |
| The Company of the Staple | 3 | ○ | P | Your great merchants may act twice. |
| The Herring Fleets | 3 | ◆ | S | Coast hexes gain +2 culture and +1 production. |
| The Wooden Walls | 3 | ◆ | S | Your ships gain +4 strength and +1 movement. |
| The Potters' Quarter | 0 | ◆ | S | The hexes beside your capital gain +1 production and +1 science. |
| The Ten Thousand | 1 | ◆ | S | Military units you buy with gold start as Veterans. |
| Commission: The Trade Mission | 1 | ◆ | S | Goal: trade with two empires at once. Reward: a great merchant. |
| The Weigh House | 2 | ◆ | S | A customs house gains +3 gold and +3 production for each improved resource beside it. |
| Commission: The Stipendium | 3 | ● | S | Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8. |
| The Feitorias | 3 | ◆ | P | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens. |
| The Sea Lords | 2 | ○ | S | Coastal towns work water hexes one ring further out. |
| The Double Entry | 4 | ○ | E | Cards that pay when you buy something pay twice. |
| The Mint Charter | 2 | ◆ | S | Unlocks the Coinworks. It gives +2 gold and +1 merchant renown a turn. Its town gains culture equal to 10% of its gold. |
| The Goldsmiths' Charter | 3 | ◆ | S | Unlocks the Gilded Hall, a building you buy with gold. It gives +6 gold, +2 culture and +1 merchant renown a turn. |
| Commission: The Emperor's Alchemists | 5 | ● | S | Goal: spend 5000 gold buying. Reward: a bead. |

### Devotion

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| First Rites | 1 | ● | P | Shrines give +2 faith and +1 culture. |
| Lay Offerings | 0 | ● | S | Pastures, camps and plantations gain +1 faith and +1 food. |
| The Founding Vows | 1 | ◆ | S | Goal: start three rites. Reward: 250 faith. |
| The Calling | 0 | ● | P | Your capital gains +2 faith, and +1 faith more for each point of spare authority. |
| Consecrated Labor | 1 | ● | S | Towns with a Shrine may buy settlers and workers with faith. |
| The Octave | 1 | ◆ | P | Your rites last twice as long. |
| The Fast | 1 | ◆ | S | Unlocks the Rite of Fasting: for ten turns a town does not grow, and gains science and culture equal to its population. |
| The Patriarchate | 2 | ◆ | P | Your holy city gains +2 production and +2 science for each point of spare authority. |
| The Living Hymnal | 2 | ◆ | P | Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap. |
| The Mission | 2 | ◆ | S | Goal: convert two foreign towns. Reward: an Apostle and 300 culture. |
| The Second Prophet | 2 | ◆ | S | Prophets and apostles you buy start with one extra charge. |
| The Creed | 1 | ◆ | P | Your capital gains +3 faith and +3 culture for every god and belief you hold. |
| The Rites Commonwealth | 1 | ○ | S | A rite your capital starts is kept by every town you hold. |
| The Cathedral Works | 3 | ● | P | Cathedrals give +8 science and +2 happiness. |
| The Old Holy Places | 2 | ◆ | S | Holy sites gain +1 faith and +1 culture for every ten turns they have stood. |
| Temple Estates | 2 | ● | S | A holy site gains +2 food and +2 production for each improved hex beside it. |
| The Votive Gifts | 1 | ● | P | Towns keeping a rite gain production equal to half their faith. |
| The Pilgrim Staff | 1 | ● | S | Spending faith grants culture equal to a fourth of it. |
| The Spiritual Host | 2 | ● | S | Military units gain +4 strength in land that follows your religion. |
| Mission Houses | 2 | ● | S | Your missions open in five turns instead of ten, and press 50% harder in foreign towns. |
| The Settled Faith | 2 | ◆ | P | Devout towns gain +15% science and culture. |
| The Holy Inquisition | 3 | ◆ | S | Rival religions press your towns 80% less. |
| The Offered Stones | 3 | ◆ | P | +4 culture for each building you have bought with faith. |
| The Doctors of the Church | 4 | ○ | E | Follower beliefs pay 150% more in your towns. |
| The Last Offering | 4 | ● | S | Your faith buys 50% more Great Work points. |
| The Great Commission | 4 | ○ | S | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture. |
| The Chapter Houses | 3 | ● | P | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. |
| The Conversion of Kings | 3 | ○ | S | Goal: convert a rival's capital. Reward: a Prophet and 1,000 culture. |
| The Pious Masons | 3 | ○ | S | Towns with a Cathedral may buy a half-built wonder with faith. |
| Commission: The Host Restored | 4 | ● | S | Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns. |
| The Deaconries | 2 | ● | P | Devout towns gain +1 happiness for every three citizens. |
| The Martyrology | 1 | ◆ | P | Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen. |
| The Consecration Feast | 3 | ● | S | Finishing or buying a faith building grants its town food and culture equal to ten times its population. |
| The Pilgrim Towns | 3 | ○ | P | Holy sites gain +1 production and +1 culture for each town in the world that follows your religion. |
| The Gifts of the Faithful | 1 | ◆ | S | Towns with a Shrine may buy culture and faith buildings with faith. |
| The Book of Life | 2 | ◆ | P | +1% science and culture for every 300 faith you have spent this game. |
| The Offering Chests | 2 | ○ | S | Your faith buys 25% more. |
| The Rogations | 1 | ◆ | P | Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one. |
| The Sabbath Laws | 2 | ◆ | S | Unlocks the Rite of the Sabbath: for ten turns a town builds nothing, and gains culture equal to its production. |
| The Psalter | 3 | ◆ | S | Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite. |
| Commission: The Parishes | 2 | ● | S | Goal: hold four devout towns. Reward: each town you found starts out devout. |
| Commission: The State Church | 2 | ◆ | S | Goal: hold six towns, all devout. Reward: +1 happiness for every devout town. |
| Pentecost | 2 | ○ | S | When a foreign town turns to your religion, your religion presses every town within four hexes of it. |
| Commission: The Mass Baptisms | 3 | ◆ | S | Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion. |
| The Anchorites | 2 | ● | S | Your prophets raise a further holy site for one charge instead of two. |
| The Caliphate | 3 | ○ | S | Devout towns cost 1 authority. |
| The Interdict | 4 | ○ | S | A rival city that follows your religion sends no points from its Great Work project. |
| The Turning of Swords | 3 | ○ | S | An enemy unit you kill on land that follows your religion joins your side instead, at most once a turn. |
| The Double Feast | 2 | ○ | S | Your towns may keep two rites at once. |
| The Tithe Barns | 0 | ● | P | Cities with a Granary gain +1 faith and +1 production. |
| The Royal Cult | 0 | ◆ | P | Your capital gains +1 faith for each citizen. |
| The Temple Storehouses | 1 | ● | P | Altars give +2 food and +2 happiness. |
| The Household Gods | 0 | ● | S | +2 faith in every town. |
| The First Offering | 0 | ● | S | On draft: gain 20 faith and three free rerolls. |
| Commission: The Anointing | 3 | ◆ | S | Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production. |
| The Healer-Priests | 0 | ● | S | Your units gain +10 healing per turn in your own territory. |
| The Defenders of the Faith | 3 | ● | S | Your units gain +1 strength for every three towns in the world that follow your religion. |
| The Zealots | 1 | ● | S | Your units gain +1 strength for every 10 faith you make each turn, at most +5. |
| The Prince-Bishops | 4 | ◆ | E | Your faith buildings yield twice as much. |
| The Year of Release | 4 | ◆ | S | On draft: gain faith equal to ten turns of your faith. |
| The Poor Tables | 3 | ● | P | +1 happiness for every 20 faith you make each turn. |
| The Two Swords | 3 | ● | P | +1 happiness for each point of spare authority. |
| The Soldiers of God | 3 | ● | S | Military units you buy with faith gain +6 strength. |
| The Temple Herds | 2 | ● | P | Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town, at most +3 of each. |
| The Commander of the Faithful | 3 | ◆ | P | +3 faith and +3 culture for each point of spare authority. |
| The Fetials | 2 | ◆ | S | Military units you gain in a town keeping a rite start as Veterans. |
| The Call to Prayer | 3 | ● | S | Opens Liturgy: your holy sites press your religion 6 hexes further. |
| The Naming Feasts | 3 | ◆ | P | Towns keeping a rite gain +1 food for each citizen. |
| The Vigil of Arms | 2 | ◆ | S | Unlocks the Vigil of Arms, a rite: all your units within three hexes of the town gain +4 strength, and keep it while the rite lasts. |
| The Cliff Monasteries | 2 | ◆ | S | Workers may build one cliff monastery in each town, on a hex beside a mountain: +3 faith and +3 science, and +1 of each more for each mountain beside it. |
| The Hallowed Ground | 1 | ◆ | S | Towns keeping a rite gain +1 faith on each improved hex. |
| The Chantries | 1 | ◆ | S | Unlocks the Chapel: +2 faith and +2 culture, and rites in its town last 50% longer. |
| The Megaliths | 0 | ◆ | S | Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it. |
| The Temple Workshops | 1 | ● | P | Faith buildings give +1 food and +1 production each. |
| The Fabric Fund | 3 | ● | S | Buying a building with faith grants its town production equal to a quarter of the faith paid. |
| The Oblates | 1 | ◆ | S | Your holy city may spend a citizen for faith equal to ten times its citizens. |
| The Almoners' Charter | 3 | ◆ | S | Unlocks the Almshouse. It gives +1 culture and lets its town buy civilian units with faith. |
| Commission: The Emerald Tablet | 5 | ● | S | Goal: have 10 foreign towns follow your religion. Reward: a bead, and a Prophet, trained in your capital free of upkeep. |

### Scientific

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| The Reading Rooms | 1 | ● | P | Towns with a Library gain +1 happiness for every four citizens. |
| The Garden of Epicurus | 3 | ○ | S | The bonus from spare happiness has no upper limit. |
| The Almanac | 1 | ● | P | Libraries give +3 production. |
| The Bronze-Founders' Charter | 1 | ● | S | Opens Casting: your spear and chariot lines gain +2 strength for good. |
| The Prospectors' Notes | 0 | ◆ | S | Building a mine or a quarry grants its town 25 production. |
| The Royal Workshops | 0 | ● | S | Completing a technology grants 8 production in each of your towns. |
| The Royal Tutors | 1 | ● | S | +2 scholar renown each turn for each science building. |
| The War Manuals | 0 | ● | S | Your ranged units gain +2 strength. |
| The Curators of Works | 0 | ● | P | Public works give +1 science and +1 happiness. |
| The Old Academy | 2 | ● | S | Academies gain +3 food and +3 production. |
| The Secret Arts | 1 | ○ | P | Each town gains +1 production for each technology you know that no empire you have met knows, charter technologies included, at most +5. |
| The Edge of the Sword | 1 | ● | S | Your units gain +3 strength against the units of an empire that knows fewer technologies than you. |
| The Glassmakers' Charter | 1 | ◆ | S | Opens Glassmaking, which unlocks the Glasshouse: +3 food, and +1 science for each farm its town works. |
| The Surveyors' Charter | 1 | ● | S | Opens Surveying: workers may dig one qanat in each town, on flat land beside a hill or a mountain: +2 food and +2 production, and +1 food more for each hill or mountain beside it. The hexes within one hex of a qanat have fresh water. |
| The Librarians' Charter | 1 | ◆ | S | Opens Cataloguing, which unlocks the Mouseion: +4 scholar renown, and +2 culture for each empire building you hold. |
| The Astronomical Diaries | 1 | ◆ | P | Gains +1 science and +1 culture in your capital each time one of your towns grows past eight citizens. |
| The Scholars' Fame | 1 | ● | S | Completing a technology grants scholar renown equal to a twentieth of its cost. |
| The Royal Estates | 1 | ● | P | Each empire building gives its town +3 food and +3 production. +50% production towards empire buildings. |
| The Free Cities | 1 | ◆ | S | Your towns of eight or more citizens build buildings and wonders 20% faster. |
| The Dedications | 1 | ◆ | S | Gaining a science building or an empire building grants culture equal to its production cost. |
| The Scribes' Hall | 1 | ● | P | Libraries give +3 science. |
| The Sky Watchers | 1 | ● | S | Completing a technology grants faith equal to a tenth of its cost. |
| The Mechanists' Charter | 2 | ◆ | S | Opens Mechanics: catapults gain +1 range, and your archer line may move after it shoots. |
| The Translation Movement | 2 | ◆ | S | Technologies of an age before your newest cost you a third less research. |
| The Paper-Makers' Charter | 2 | ● | S | Opens Papermaking, which unlocks the Scriptorium: +3 science and +2 scholar renown, and +4 science more if its town has an Academy. |
| The Printers' Charter | 2 | ◆ | S | Opens Printing: +2 trade routes, and you may build the Aldine Press, one in your empire: +1 culture for every two technologies you know. |
| The Latin Quarter | 2 | ◆ | S | Hexes on or beside an Academy gain +2 science and +1 culture. |
| The Charter Rolls | 1 | ◆ | S | Your drafts contain an additional charter if one is available. |
| The Royal Charter Commission | 2 | ◆ | S | Goal: complete a charter technology. Reward: a great scholar and 100 culture. |
| The Roll of Scholars | 2 | ● | P | +4% production and culture for each great scholar you have gained this game, at most +28%. |
| The Palace Schools | 2 | ● | S | Units gained in a town with an empire building start with +4 strength. |
| The Round City | 2 | ◆ | P | +1% production and culture for every two citizens in your capital. |
| The City Architects | 2 | ● | S | +30% production towards buildings and wonders of your current age. Your gold buys 30% more buildings of your current age. |
| The Invitations | 2 | ○ | S | The first time you complete each empire building, gain a great scholar. |
| The Strategikon | 2 | ● | S | Your units gain +4 strength within two hexes of an Academy. |
| The Armoury Patterns | 2 | ● | S | Killing a unit of an empire that knows fewer technologies than you grants science equal to twice its strength. |
| The Gunfounders' Charter | 3 | ◆ | S | Opens Gunfounding, which unlocks the Tophane: its town builds military units 50% faster, with +4 strength. |
| The Alchemists' Charter | 3 | ◆ | S | Opens Chemistry: your warrior line gains +1 strength for each charter you hold. |
| The Nizamiyya | 3 | ● | S | Academies yield 50% more. |
| The Journeymen | 3 | ● | S | Completing a technology grants each town production equal to three times its population. |
| The Second Seat | 3 | ○ | S | You may build a second copy of all empire buildings, while this is active. |
| The Doctorate | 3 | ● | S | Gaining a great scholar grants culture equal to eight turns of your culture. |
| The Royal Academies | 3 | ○ | P | +5% production and culture for each empire building you hold. |
| The Queen of Cities | 4 | ○ | P | Towns of at least 15 citizens produce 50% more food and production. |
| The Humanists | 3 | ● | P | Towns with a Library gain culture equal to a quarter of their science. |
| The Wandering Scholars | 2 | ◆ | S | Towns of twelve or more citizens may send a citizen away for science equal to five times their citizens and scholar renown equal to two times their citizens. The citizen returns ten turns later. |
| Commission: The Sum of Knowledge | 4 | ◆ | S | Goal: research every technology of the first three ages except charter technologies. Reward: +2 production in your capital per technology you know. |
| The Great Catalogue | 4 | ● | S | +10% to Great Work points sent by your towns per charter you hold. |
| The Lynx-Eyed Academy | 3 | ◆ | S | Goal: hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture. |
| The Closed Book | 3 | ○ | S | Opens Ciphers for you to research. With Ciphers, if you complete Alchemy before any other empire, empires that do not know Alchemy may not begin Projection for 10 turns. |
| The Sappers' Charter | 4 | ◆ | S | Opens Sapping for you to research. With Sapping, each hit your siege units land on a city funding the Great Work removes 5% of its owner's unfinished stage. |
| The Scribes | 0 | ● | S | +1 science in every town and +1 science in your capital. |
| The Apprentices | 0 | ● | S | Gaining a building grants science equal to a fifth of its production cost. Wonders do not count. |
| Commission: The Old Learning | 1 | ◆ | S | Goal: know every technology of the first age. Reward: choose a great scholar. |
| The Clay Map | 0 | ◆ | S | Scouts gain +1 sight and receive double bonuses from discoveries. |
| The Laboratories | 3 | ● | P | Science buildings give +10% production. |
| The Barber-Surgeons | 2 | ◆ | S | Your units gain +10 health after killing a unit. |
| The Invisible College | 4 | ◆ | S | On draft: choose two great scholars. |
| The House of Life | 0 | ○ | P | Your capital gains science equal to half its production. |
| The Collected Works | 4 | ○ | P | Your great scholars may act twice. |
| The Alfonsine Tables | 2 | ○ | S | On draft: complete the technology you are researching. −30% gold for fifteen turns. |
| The Ordinance Companies | 2 | ◆ | S | Entering a new age grants a melee unit, a ranged unit and a siege unit in your capital. They cost no upkeep. |
| The Reform of the Calendar | 1 | ○ | S | Entering a new age opens an Order draft at once. |
| The Archivists' Charter | 2 | ◆ | S | Opens Record-Keeping, which unlocks the Great Archive, one in your empire: +5 science for each charter you hold. |
| The Smelters' Charter | 0 | ◆ | S | Opens Smelting: workers may build one smelter in each town: +1 production, and +1 production and +1 science more for each mine or quarry beside it. |
| The Lecture Halls | 2 | ◆ | P | An Academy gains +2 science for each science building in its town. |
| The City Benefactors | 2 | ◆ | S | In towns of ten or more citizens, your gold buys 50% more when buying buildings. |
| The Instrument-Makers' Charter | 3 | ● | S | Opens Instrument-Making, which unlocks the Orrery. |
| The Book of Secrets | 5 | ● | S | On draft: choose a technology of age 5 to learn, excluding repeatable technologies. |

### Magisterial

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| The Changing Council | 3 | ○ | P | Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns. |
| The Revised Edition | 2 | ◆ | P | Each draft you reroll while this is seated adds +3 gold. Rerolls cost 50% less faith. |
| The Anteroom | 1 | ◆ | E | Your capital gains +3 culture for each Order you hold but have not seated. |
| The Panegyric | 1 | ◆ | S | When one of your great people acts, you gain one free reroll. |
| The Second Summons | 4 | ○ | P | Your great people may act twice. |
| Civic Granaries | 1 | ● | P | Culture buildings give +1 food and +2 production each. |
| The Temple of the Muses | 0 | ● | P | Culture buildings give +2 faith each. |
| The Prytaneion | 0 | ◆ | E | Each town gains +1 food for each card you have seated. |
| The Polemarch | 0 | ● | E | Your units gain +2 strength for each Military card you have seated. |
| The Cornerstone | 0 | ● | S | Towns build wonders, culture buildings and public works 25% faster. Your gold buys 25% more culture buildings. |
| The Second Reading | 0 | ◆ | S | The first reroll of each hand is free. |
| Commission: The Eighth Wonder | 1 | ◆ | S | Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture. |
| The Laureate | 1 | ◆ | P | Towns working a great-person work gain +5 culture and +3 science. |
| The Working Court | 1 | ○ | P | Towns with a Monument gain production equal to 20% of their culture. |
| The Nomarchs | 1 | ◆ | P | +2 authority. Your capital gains +1 culture for each point of authority you have to spare. |
| The Workshop at Olympia | 1 | ● | S | +3 renown a turn for each wonder you hold. |
| The Overseers of Works | 1 | ◆ | S | Each time you gain a great person, your capital gains 100 production for each age you have reached. |
| The Keepers of Wonders | 1 | ● | P | Each wonder you hold gives +2 happiness and +1 authority. |
| The Ceremonial Guard | 1 | ● | S | Completing a wonder grants a melee unit and a ranged unit in its town. They cost no upkeep. |
| The Unveiling | 1 | ◆ | S | Completing a wonder deals you a free Order hand. |
| The Encyclopedia | 1 | ◆ | P | Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission. |
| Commission: The Roll of the Senate | 1 | ◆ | S | Goal: hold eight Orders. Reward: one more Wildcard chair. |
| The Wandering Muse | 1 | ◆ | S | On draft: gain a free great-person draft. |
| The Landmark Bounds | 1 | ◆ | S | Laying a great-person work claims every unowned hex beside it. |
| The Learned Patron | 2 | ● | P | Towns with a Festival Court gain science equal to 30% of their culture. |
| The Senate Charter | 2 | ◆ | S | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. |
| The Honoured Dead | 2 | ◆ | P | Gains +5 science and +5 production in your capital each time you gain a great person. |
| The Prefects | 2 | ◆ | E | +5% production for each Economic card you have seated. |
| The Symposium | 2 | ◆ | S | Each time one of your great people acts, you are dealt a free Order hand. |
| Letters Patent | 2 | ◆ | P | Your great people's acts pay double. |
| The Quarter of Masters | 2 | ● | S | A great-person work beside another great-person work gives +4 culture and +4 production. |
| The Seven Sights | 2 | ◆ | P | +3% culture and science for each wonder you hold. |
| The Golden Age | 2 | ○ | S | Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns. |
| The Accessions Register | 2 | ◆ | S | Each card you draft grants your capital production equal to half the culture its hand cost. |
| The Sed Festival | 2 | ◆ | S | On draft: gain a free great-person draft. |
| Commission: The Patron's Gallery | 2 | ◆ | S | Goal: hold three great-person works. Reward: a free great-person draft and 200 culture. |
| Commission: The Envious Eye | 2 | ◆ | S | Goal: complete two wonders. Reward: when a rival finishes a wonder you were building, your production is not lost and applied to the next item. |
| The Grand Vizier | 2 | ○ | E | The card in your first Economic chair pays its yields twice. |
| The Masters' Domain | 3 | ● | S | Worked great-person works give +6 food and +6 production. |
| The Wonder Commonwealth | 3 | ○ | P | Towns holding a wonder gain +35% production and food. |
| The Boule | 3 | ◆ | E | +3% science for each card you have seated. |
| Commission: The Wonder of the Age | 3 | ● | S | Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair. |
| Officials by Merit | 3 | ○ | S | Order hands deal two extra cards. You cannot reroll Order hands. |
| The Pandects | 2 | ◆ | P | +5% science and production for each Doctrine you hold. |
| Commission: The Golden Bull | 2 | ◆ | S | Goal: hold 12 Orders. Reward: a Doctrine offer. |
| The Divine Proportion | 4 | ○ | E | The bonuses your cards give great-person works are doubled. |
| Magnificence | 3 | ○ | S | You may buy a wonder you are building with culture, one culture for each hammer it still needs. |
| The Mixed Constitution | 2 | ○ | S | Your cards fit any chair. |
| The Universal Genius | 3 | ○ | S | Your great people may act, and then still lay their work. Each leaves one legacy. |
| The Cabinet of Curiosities | 3 | ● | S | On draft: gain a random card of your tier from a deck you do not hold. |
| Commission: The Paradise Garden | 3 | ◆ | S | Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town. |
| The Privy Council | 4 | ○ | E | The cards in your Wildcard chairs pay their yields twice. |
| The Universal Library | 4 | ○ | S | +2% to Great Work points sent by your towns per Order you hold, seated or not (at most +40%). |
| The Polymath's Study | 4 | ○ | E | Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%. |
| The Last Commission | 4 | ○ | S | Spending a great person (at most once a turn, only while a city funds the Great Work) adds 150 Great Work points for each age you have reached. |
| The Immortals | 4 | ○ | S | The legacies of your great people count twice. |
| Commission: The Ideal City | 4 | ○ | S | Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled. |
| The Grand Retrospective | 4 | ○ | S | On draft: gain 40 culture, science and production for each wonder, great-person work and Order you hold. |
| The Processional Way | 4 | ◆ | S | Hexes beside two or more great-person works give +10 culture and +10 science. |
| The Pull of the Masters | 4 | ○ | S | Each turn, each great-person work takes one unworked hex beside it from a rival town. |
| The Heralds | 0 | ● | S | Founding a town grants 30 culture. |
| The Quarry Gangs | 0 | ● | S | Quarries give +1 production and +1 culture. |
| The Nine Jewels | 4 | ○ | S | On draft: gain two free great-person drafts. |
| The Divan | 3 | ◆ | S | You have one more Economic chair and one more Military chair. |
| The Hall of Heroes | 2 | ● | S | Your units gain +2 strength for each family of great person you have gained. |
| The Lawgiver | 2 | ○ | S | On draft: gain a Doctrine offer. |
| The Spirit Way | 2 | ◆ | S | Your wonders count as great-person works. |
| The Friends of Khufu | 1 | ◆ | S | A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns. |
| The Twelve Tables | 0 | ○ | E | Your capital gains +1 production and +1 culture for each card you have seated. |
| The Workers' Town | 2 | ◆ | S | Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens. |
| The Justices' Charter | 3 | ◆ | S | Unlocks the Assize Court. Its town asks 15% less happiness. |
| The Vizierate | 2 | ◆ | S | Unlocks The Vizier's Hall. It gives +1 engineer renown a turn and +30% production while its town queues two or more items. |
| Commission: The Theatre of the World | 5 | ● | S | Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call. |

### Cross-type

| Order | Decks | Band | Rarity | Role | Effect |
|---|---|---|---|---|---|
| The Hanlin Academy | Scientific · Magisterial | 2 | ◆ | S | +20% renown toward scholars. Great-person works give +2 science. |
| The Frontier Militia | Dominion · Expansionist | 0 | ● | S | Each town you found starts with a melee unit. |
| Field Academies | Dominion · Scientific | 1 | ◆ | S | Your first kill each turn grants 25 science for each age you have reached. |
| Examinations of State | Dominion · Magisterial | 2 | ○ | P | Garrisoned towns gain +1 science and +1 culture for every three citizens. |
| Market Gardens | Expansionist · Commerce | 2 | ● | S | Hexes with a road gain +1 gold. |
| The Country Fair | Expansionist · Commerce | 0 | ● | S | Luxury resources gain +1 gold. |
| The Provincial Fair | Expansionist · Commerce | 2 | ◆ | S | Towns with a Market gain +2 gold on plantations, camps and pastures. |
| Sacred Groves | Expansionist · Devotion | 0 | ◆ | S | Worked forests gain +1 food and +1 faith. |
| The Assay | Expansionist · Scientific | 1 | ● | S | Hexes with a strategic resource gain +2 science. |
| The Mountain Observatories | Expansionist · Scientific | 0 | ● | P | Cities with a mountain in their borders gain +3 science. |
| The Sculpted Landscape | Expansionist · Magisterial | 3 | ◆ | S | Farms beside a great-person work gain +2 food and +2 culture. |
| The Tithe | Commerce · Devotion | 2 | ○ | P | Towns with an Altar gain gold equal to 25% of their faith. |
| The Cloister | Devotion · Scientific | 2 | ○ | P | Towns with an Altar gain science equal to 30% of their faith. |
| Sacred Commissions | Devotion · Magisterial | 2 | ◆ | S | Towns with a Holy Site build wonders 30% faster. |
| Illuminated Treatises | Scientific · Magisterial | 0 | ● | S | Completing a technology grants culture equal to a tenth of its cost. |
| The House of Wisdom | Scientific · Magisterial | 3 | ◆ | S | Towns working an Academy build wonders 30% faster. |
| The Merchant Navigators | Commerce · Scientific | 2 | ● | S | A town's fishing boats gain +2 science for its Lighthouse and +2 science for its Harbour. |
| Letters of Marque | Dominion · Commerce | 3 | ○ | S | A ship you defeat has a 50% chance to join your side. |
| The Exchange of Discoveries | Commerce · Scientific | 1 | ◆ | S | Mines and quarries on a resource gain +2 science. |
| Garden Provinces | Expansionist · Magisterial | 2 | ● | P | Connected cities with a Monument gain +3 food and +3 culture. |
| Garden Cities | Expansionist · Magisterial | 1 | ◆ | P | Towns with a Monument gain +1 culture for every three improved tiles they work. |
| Pilgrim Markets | Commerce · Devotion | 2 | ◆ | S | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. |
| Rites of Passage | Dominion · Devotion | 0 | ● | S | Gaining a military unit grants 12 faith. |
| The Sacred Host | Dominion · Devotion | 1 | ◆ | S | Kills grant faith equal to the strength of the unit you killed. |
| The Crusader Orders | Dominion · Devotion | 2 | ◆ | S | Military units gain +3 strength in land that does not follow your religion. |
| The Barbarian Frontier | Dominion · Expansionist | 1 | ◆ | S | Clearing a barbarian camp claims its hex and the unowned hexes around it. |
| The Oriflamme | Dominion · Devotion | 1 | ◆ | S | Military units beside one of your religious units gain +4 strength. |
| Professional Soldiers | Dominion · Commerce | 3 | ◆ | S | Units you purchase gain +3 combat strength. |
| The Chartered Company | Dominion · Commerce | 3 | ◆ | S | Unlocks the Company Guard, a melee unit you buy with gold. |
| The Muster of the Fields | Dominion · Expansionist | 1 | ◆ | S | Towns of 5 or more citizens may spend a citizen to raise a melee unit. |
| Carried-Off Scholars | Dominion · Scientific | 3 | ◆ | S | Capturing a city grants a technology that its owner knows and you do not. If there is none, it grants science equal to thirty times its population. |
| The Soldier-Scholars | Dominion · Scientific | 2 | ◆ | P | Each military unit in your towns gives +2 science. |
| The Sword of State | Dominion · Magisterial | 1 | ● | S | On draft: gain a melee unit. It costs no upkeep. |
| The New Code | Dominion · Magisterial | 3 | ○ | S | Capturing a city deals you a free Order hand, at most once every ten turns. |
| Looted Art | Dominion · Magisterial | 2 | ◆ | S | Capturing a city grants 50 culture for each wonder and great-person work you hold. |
| The Missi Dominici | Dominion · Expansionist | 2 | ◆ | P | Each of your towns gains +1 science and +1 culture for each point of spare authority. |
| The Hillforts | Expansionist · Dominion | 2 | ◆ | S | Workers may build one hillfort in each town, on a hill: +2 production, and +1 production more for each farm, pasture or camp beside it. A unit on it gains +5 strength when it defends. |
| The Farming Garrisons | Dominion · Expansionist | 1 | ● | S | Hexes with a fortified unit gain +1 food and +1 production. |
| The Merchant Shrines | Commerce · Devotion | 0 | ● | P | Towns working an improved luxury gain +2 faith. |
| The Brokers' Redraw | Commerce · Magisterial | 2 | ○ | S | You may reroll any hand with gold. |
| The Standing Army | Dominion · Commerce | 1 | ◆ | S | Garrisoned units cost no upkeep. |
| The Art Dealers | Commerce · Magisterial | 1 | ● | E | +3 gold for each card seated in your government. |
| Mercenary Contracts | Dominion · Commerce | 3 | ◆ | S | Military units you buy cost no upkeep for twenty turns. |
| The Holy Spring | Expansionist · Devotion | 0 | ● | P | Towns beside a mountain or a lake gain +2 faith and +1 culture. |
| The Priest-Astronomers | Devotion · Scientific | 1 | ● | P | Your capital gains +2 science and +2 faith for each town keeping a rite. |
| The Monastic University | Devotion · Scientific | 3 | ○ | S | Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites. |
| The Painted Chapels | Devotion · Magisterial | 1 | ◆ | S | Finishing or buying a faith building gives you one free reroll. |
| The Casting of Lots | Devotion · Magisterial | 2 | ◆ | S | When you reroll a hand, gain 25 renown. |
| Commission: The Apocrypha | Devotion · Magisterial | 2 | ◆ | S | Goal: reroll six times. Reward: a hand you reroll deals one extra card. |
| The Festival Calendar | Devotion · Magisterial | 2 | ◆ | P | Cities keeping a rite gain +3% culture and +3% faith for every three points of spare happiness. |
| The Ambarvalia | Expansionist · Devotion | 0 | ● | P | Each town gains +1 faith for every two improved tiles. |
| The Monastery Libraries | Devotion · Scientific | 1 | ● | P | Towns with a Shrine may buy science buildings with faith. Altars give +2 science. |
| The Shrine Guards | Dominion · Devotion | 1 | ● | S | Towns with a Shrine may buy melee units with faith. |
| The Blessed Forges | Devotion · Scientific | 1 | ◆ | S | Improved strategic resources gain +1 faith and +1 production. |
| The Schoolmen's Charter | Devotion · Scientific | 2 | ◆ | S | Opens Scholasticism, which unlocks the Cathedral School: +2 science for each faith building in its town, doubled while the town keeps a rite. |
| Sacred Patronage | Devotion · Magisterial | 3 | ○ | S | You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs. |
| The Sutlers | Dominion · Commerce | 2 | ◆ | P | Garrisoned towns gain +1 gold for each citizen. |
| The Army Contractors | Dominion · Commerce | 2 | ◆ | S | Buying a military unit grants its town production equal to a quarter of the gold paid. |
| The Founders' Stores | Expansionist · Commerce | 1 | ◆ | S | Towns you found start with a Granary. |
| The Grain Merchants | Expansionist · Commerce | 2 | ◆ | P | Towns gain gold equal to 20% of their food. |
| The Incense Road | Commerce · Devotion | 1 | ● | P | +2 faith for each different luxury you hold. |
| The League of Cities | Commerce · Magisterial | 2 | ○ | S | Orders, Doctrines and beliefs that pay your capital also pay your second-largest town. |
| The Patrons' Ledger | Commerce · Magisterial | 2 | ◆ | S | Buying anything with gold grants renown equal to 10% of the gold paid. |
| The Royal Patents | Commerce · Scientific | 3 | ◆ | S | Researching a technology grants 100 gold for each age you have reached. |
| The Patrons' Quarter | Commerce · Magisterial | 2 | ◆ | P | Great-person works gain +2 production and +2 culture for each gold building in their town. |
| The Votive Accounts | Commerce · Devotion | 1 | ◆ | P | Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20. |
| The Field Mass | Devotion · Dominion | 3 | ◆ | S | Capturing a town turns it to your religion. |
| The Temple Baths | Devotion · Expansionist | 2 | ● | P | Each public work gives its town +2 faith and +1 happiness. |
| The Hearth Fire | Devotion · Expansionist | 1 | ◆ | S | Towns you found start with a Shrine. |
| The Lodge Books | Magisterial · Scientific | 2 | ○ | S | Completing a wonder completes the technology you are researching. |
| The Observers' Charter | Devotion · Scientific | 1 | ◆ | S | Opens Astronomy: your towns may keep the Night Watch, a rite: for ten turns the city gains +1 science for each citizen. |
| The Founders' Schools | Expansionist · Scientific | 1 | ◆ | S | Towns you found start with a Library. |
| The Herbalists' Charter | Expansionist · Scientific | 0 | ● | S | Opens Herbals: workers may plant one Physic Garden in each town, on flat land with fresh water: +2 science and +2 happiness, and +1 science more for each forest or jungle hex beside it. |
| The Provincial Caravans | Dominion · Commerce | 3 | ◆ | S | Your trade routes to towns you captured pay twice as much. |
| The Patent Trade | Commerce · Scientific | 1 | ◆ | P | Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows. |
| The University Roads | Commerce · Scientific | 2 | ● | P | Your trade routes pay their origin +1 science for every four citizens of the origin. |
| The National Exhibition | Scientific · Magisterial | 3 | ○ | S | Completing an empire building counts as completing a wonder for your cards. |

### Generic

| Order | Band | Rarity | Role | Effect |
|---|---|---|---|---|
| The Palace School | 0 | ● | S | Your capital gains +2 science and +2 culture. |
| The Royal Household | 0 | ● | S | Your capital gains +3 culture and +2 happiness. |
| The Home Fields | 0 | ● | S | Resource tiles in your capital gain +1 food. |
| First Fruits Feasts | 0 | ● | S | Improving a resource tile grants 5 culture. |
| The Marchmen | 0 | ● | S | Your units gain +3 strength against barbarians. |
| Far Runners | 0 | ● | S | All your units gain +1 sight. |
| The Threshing Floor | 0 | ● | P | Your capital gains +1 production, and +1 production more for every two citizens. |
| Light Kit | 0 | ○ | S | All your units gain +1 movement and +1 sight, and -2 combat strength. |
| The Wagon Trains | 0 | ● | S | Settlers and workers gain +1 movement. |
| Common Festivals | 1 | ● | S | Every town gains +2 happiness. |
| The Capital's Example | 1 | ● | S | Your other towns build buildings your capital already has 25% faster. |
| The Hall of Fame | 1 | ● | S | +30% renown in your capital. |
| The Gilded Country | 1 | ● | E | Every tile that makes at least 1 gold gains 1 more. |
| Cistern Works | 1 | ● | S | Unlocks the Cistern: +2 food, and its town counts as standing on fresh water. |
| The Brick Kilns | 1 | ◆ | P | Gains +1 science and +1 gold for your empire each time you finish a building, at most +20. |
| Commission: The Land Register | 1 | ◆ | S | Goal: have 30 citizens. Reward: every town gains +2 food and +2 production. |
| The Liturgies | 1 | ● | S | On draft: every town gains production equal to ten times its citizens. |
| The Builders' Lodge | 1 | ○ | E | Orders that add yields to buildings pay double. |
| The Founders' Rights | 1 | ○ | S | +3 authority. Cities you found start with one extra citizen. |
| Local Clerks | 2 | ● | S | Gain +3 authority. Your capital gains +2 culture. |
| The Public Peace | 2 | ● | S | While you are at peace, every town gains +2 food and +1 happiness. |
| The Town Watch | 2 | ● | S | Your units gain +5 strength when defending in your territory. |
| The Learned Embassy | 2 | ● | S | On draft: gain science equal to eight turns of your science. |
| The Royal Annals | 2 | ◆ | P | +4% production and gold for each commission you have fulfilled this game, at most +28%. |
| Commission: The Building Programme | 2 | ◆ | S | Goal: finish 12 buildings. Reward: every town gains +10% production. |
| The Summer Palace | 2 | ○ | E | Cards that pay your capital pay 50% more. |
| The Personal Union | 2 | ○ | E | Cards that belong to two decks pay 50% more. |
| The Good Years | 4 | ○ | S | Your bonus from spare happiness is doubled. |
| City Watches | 3 | ● | S | Your towns gain +8 defence. |
| Commission: The Master Plan | 3 | ◆ | S | Goal: hold 4 towns of 20 or more citizens. Reward: +40% to Great Work points sent by your towns. |
| The General Summons | 3 | ◆ | S | On draft: your capital raises up to three melee units. They cost no upkeep. |
| The Old Patterns | 3 | ● | S | Towns build buildings of earlier ages 40% faster. Your gold buys 40% more buildings of earlier ages. |
| The Old Foundations | 3 | ● | S | Buildings of the first two ages cost no gold upkeep. |
| The Long Memory | 4 | ◆ | S | Your scalers gain twice as much each time. |
| The Office of Works | 3 | ● | S | On draft: gain a great engineer draft. |
| The Grand Design | 4 | ◆ | P | +1 production in your capital per 2 citizens in your empire. |
| The Last Walls | 4 | ● | S | Every city holding your Projection: +15 city defence. |
| The Great Raising | 4 | ○ | S | On draft: every town finishes what it is building. Not wonders. |
| The Settled Realm | 3 | ● | S | Every town gains +2 happiness. |
| Commission: The Royal Art | 5 | ● | S | Goal: choose the same element at 2 Great Work stages. Reward: a bead. |
| The Peacock's Tail | 5 | ● | S | On draft: gain 8 turns of your strongest yield. |
| The Black Sun | 5 | ● | S | On draft: +10 combat strength when attacking cities for 15 turns. |

### Notes and deferred halves (from the data rows)

- **The Pilgrim Staff** — Faith paid for a reroll counts. A free reroll spends no faith.
- **Riders of the Steppe** — A raid costs a single point of movement, so a rider who is forgiven one is forgiven the raid.
- **The Old Songs** — Open water your people work counts as unbuilt ground here: the game tells works from wild, and not land from sea.
- **The Waterworks** — The saving on the aqueduct is paid as extra production toward it, which comes to the same price.
- **Travellers' Letters** — An empire you have met stays met, so the letters never stop arriving — a rival you have since destroyed is still a rival you once wrote to.
- **Civic Receipts** — Every building a town buys pays, however many it has bought before and whichever shelf it came off. What the card still does not pay for is a unit bought at the same counter, which is the whole of what the word building narrows. The share is taken of what actually left the treasury, so a discount at the till is a smaller rebate.
- **The Return Leg** — The town a trade route between your own cities leaves is paid what the town it reaches is paid, line for line: the route's own pay, every card's addition to it, and a blockade that stops it. The copy stays in the town it was paid to, and no card that raises what trade routes pay raises it a second time. A trade route to another empire is not copied.
- **The Planters' Charter** — The Plantation House is bought with gold and never built. Every plantation its city works gains a little food and a little gold.
- **The Treaty Ports** — An empire counts once, however many deals you hold with it. A deal that only hands over gold at once leaves nothing running, so it does not count, and a war ends every deal between the two empires.
- **Financed Industry** — The share is taken of the town's own flat coin as it stood before any conversion spoke, so a card that turns coin into hammers cannot feed a card that turns hammers into coin.
- **The Home Market** — A town counts while two or more trade routes from your other towns end there at once.
- **The Money Lenders** — The interest is counted on the treasury after your cities add their gold for the turn and before upkeep is paid. It is paid in whole steps, so the last few coins earn nothing, and a treasury in debt earns nothing.
- **Mining Districts** — The neighbours need not be worked and need not be yours; the mine being paid does have to be worked, which is true of every line that lands on a hex. Odd numbers round down, so a mine with three beside it is paid once.
- **Foreign Procurement** — The waiver is for the counter alone — a town still cannot put a knight in its queue without horses. A piece bought this way is an ordinary piece afterwards and still takes a copy, so an empire that buys past its iron finds the iron spoken for.
- **The League of Cities** — A town counts while one of your trade routes sets out from it. A route that has been cancelled or plundered does not count.
- **Export Guilds** — Each copy counts, so two copies of one luxury lent in two deals count twice. A copy counts while its deal runs, and a war ends every deal between the two empires.
- **The Exchange** — Each empire counts once, however many of your trade routes reach it.
- **The Customs Houses** — A customs house counts for the town whose borders hold it, whether or not anyone works it.
- **Strategic Exports** — The map does not change: the card doubles the copies that your own improved deposits supply. A copy another empire lends you is not doubled, and a copy you lend away comes off the doubled figure.
- **Caravanserai Cities** — Being one to a realm and being one of the realm's empire buildings were a single mark doing two jobs, and this card is what needed them apart. They are two marks now, and every building that carried the old one carries both, so nothing about any existing row moved. The card lifts the limit and leaves the class exactly where it was: a realm may raise a yard in every town, and every one of them is still an empire building — still priced against how many towns it will serve, still admitted wherever a card asks for an empire building, still counted as one of them, and still passed over by a discount written for the ordinary shelves. The card buys many of an expensive thing rather than turning it into a cheap one. One thing had to be made safe alongside it: the walk that gathers what a realm's empire buildings do used to read each town's shelf in turn, which was harmless while a realm could hold only one of each, so it now reads each row once however many copies stand.
- **The Endowment** — A town now writes down which bank paid for each of its roofs, beside the turn they went up. Either bank counts: a library bought with faith is as bought as one bought with gold. A roof completed in the yard, granted by a card or laid as a relic counts for nothing. A captured town brings its record with it, so a conqueror is paid for the roofs its last owner bought.
- **The World's Exchange** — An empire counts once, however many of your trade routes reach it, and only while one of those routes is running. The bonus goes to the Opus and to nothing else a city builds.
- **The Chartered Metropolis** — A town counts while three or more of your trade routes set out from it. A route that has been cancelled or plundered does not count.
- **The Admiralty of Trade** — Only the town the route goes to needs your trading post, and the post must be paying: a war or a blockade suspends the waiver as it suspends a post's income. Routes by land and by sea are treated alike. Nothing else about sending a route changes: a lane no caravan could use, a partner you have not met, a war, a full set of trade routes and a route already running that way are all still refused.
- **The Merchant Works** — Only the item at the front of the town's queue counts. The share is taken of the town's own gold before any other card converts it.
- **The Gilded Scaffold** — The treasury pays the wonder's full cost in hammers at the ordinary rate, and every other refusal at the counter still stands: a wonder another empire has already claimed, one whose technology is not in, and one whose site the ground does not hold are all refused as before. A wonder is still never bought by the faith bank, except in the one town whose own shelf opens it.
- **A Court of Merchants** — The share is taken of everything the realm earns in renown each turn, and never of a lump a triumph pays. The narrowing is a strong nudge and not a lock: when every great merchant in the world has been called, the draft goes back to showing the whole roster, so a court that has run out of merchants still deals a hand. A draft somebody bought narrowed to another family is dealt as what it was bought as.
- **Numidian Cavalry** — The rider can be built beside the Horseman rather than in place of it, once you reach the age of the Horseman's technology. Each kind of luxury you hold counts once, and a luxury you receive in a deal counts. A luxury that a trading post lends you does not count.
- **The Monopoly** — A luxury counts while you hold at least one copy of it, deals included, and no other empire holds any.
- **The World's Fair** — Each empire counts once, however many of your trade routes reach it. A capital that already holds your established trading post gains nothing more. The new posts pay as any other post does: not during a war, and not while the town is blockaded.
- **The Great Loan** — The loan is paid at the end of the turn you seat the card, as long as your gold income is above nothing.
- **Names in Stone** — Gold counts when you spend it on units, buildings, hexes, caravans and great people, and when you pour it into the Opus. Upgrades, gold given in a deal and gold spent to reroll a draft do not count.
- **The Fondaci** — A trading post is established after a full route term of unbroken trading with a town. A trade route leaves your trading post at both of its ends, so one route to a new town can establish two posts, and each pays by the size of its own town. A town that already holds your trading post does not establish it again. The moment comes whether or not the post is paying that turn.
- **The Champagne Fairs** — A fair counts each of your cities that one of your own trade routes reaches on the turn the fair is held, and pays for every citizen living there. The culture goes to your empire. The fairs are counted from the turn you seat the card.
- **Commission: The Great Fair** — A town counts while at least one of your trade routes from another of your towns ends there. The goal is checked at the end of each turn.
- **Land Speculation** — The culture is rounded down.
- **The Capitulations** — Only a trading post that is established and paying lends, so a post lends nothing during a war with the town's owner or while the town is blockaded. Each town lends the first luxury it has improved that you do not hold and that no other post already brings you. The towns are taken in the order they were founded. A borrowed luxury gives the same happiness and yields as one copy you hold.
- **The Casa da Índia** — Only the luxury's own food, production, gold, science, culture and faith are paid for each copy. Its happiness and every other effect still count once for each kind. Silver and gold already pay some lines for each copy, and those lines are not paid twice.
- **Letters of Credit** — Buildings, units, trade caravans, hexes and great-person drafts may all be bought on credit. Gold poured into a wonder or the Magnum Opus, and gold paid to redraw a hand of cards, must still come from gold you hold. Until your treasury falls below the card's floor, you lose no science or culture and no unit is disbanded.
- **The Strongbox** — A purchase with gold or faith counts once. Gold given toward a build does not count. The card keeps its count when it leaves its chair.
- **The Country Fair** — A hex with a luxury resource pays while one of your towns works it, whether it is improved or not.
- **The Terraces of Moray** — A levy that raises a unit, a worker or a settler, or performs a rite, pays no production, so it grants no science.
- **The Apprentices** — A world wonder and the Magnum Opus do not count.
- **The Merchant Guilds** — Merchants in the trades are counted in all of your cities together.
- **The Nest Egg** — Your gold income is read after upkeep. Gold that a card pays to your empire as a whole, and not to a town, does not count.
- **Bills of Exchange** — Your gold income is read after upkeep. Gold that a card pays to your empire as a whole, and not to a town, does not count.
- **Money at Work** — Your gold income is read after upkeep. Gold that a card pays to your empire as a whole, and not to a town, does not count.
- **The First Caravan** — The caravan waits in your capital until you send it on a trade route. You can send it once you have room for a route, which a Market gives.
- **The Golden Age** — A wonder completed while the bonus runs starts it again, and does not add a second bonus. The Magnum Opus is not a wonder.
- **The Last Commission** — A great person counts whether they act or lay a work. A city is building the Magnum Opus while it stands at the front of its queue. While none of your cities is building it, the card pays nothing, and nothing is kept for later.
- **The Prytaneion** — Only the Orders sitting in a chair count, this one included. A charter takes no chair, so it does not count, and neither does a Doctrine.
- **The Polemarch** — Every unit gains it, on land and at sea, attacking or defending. This card counts itself, and a Military card in a Wildcard chair counts too.
- **The Court Painter** — A card picked from a free hand counts. Passing on a hand does not, and neither does a Doctrine or a great person. This card pays nothing for drafting itself.
- **The Second Reading** — This covers hands of Orders, Doctrines and great people, and it lets you reroll before you know Chronology. A belief hand's first reroll is already free.
- **The Nomarchs** — Only the Orders sitting in a chair count, this one included. A charter takes no chair, so it does not count, and neither does a Doctrine.
- **The Workshop at Olympia** — A wonder you captured counts.
- **The Keepers of Wonders** — A wonder you captured counts.
- **The Unveiling** — No hand is dealt while an Order hand or a Doctrine offer is waiting for your answer. The free hand does not raise the price of your next hand.
- **The Encyclopedia** — Orders from free hands and other cards count. A captured wonder gives no gain.
- **The Prefects** — This card counts itself, and an Economic card in a Wildcard chair counts too.
- **The Symposium** — No hand is dealt while an Order hand or a Doctrine offer is waiting for your answer. The free hand does not raise the price of your next hand.
- **Letters Patent** — It raises the gold, production, science and culture an act pays. A general's act pays none of these, so it gains nothing.
- **The Quarter of Masters** — The work's own yield is paid again once, however many works stand beside it. What other cards pay on the work is not paid again.
- **The Seven Sights** — A wonder you captured counts.
- **The Boule** — Only the Orders sitting in a chair count, this one included. A charter takes no chair, so it does not count, and neither does a Doctrine.
- **The Roll of Masters** — A great person counts from the moment you gain it, spent or not. Great people gained before this card was seated count too.
- **The Privy Council** — Each town, hex or empire line counts on its own, so a card that pays production in many towns gains in each of them. A percentage is not raised, and this card does not raise itself.
- **Commission: The Eighth Wonder** — Only a wonder finished in one of your own cities after you draft this card meets the goal. A wonder you captured does not, and the Magnum Opus is not a wonder. After that, every wonder you hold pays each turn, those built before the goal and those you captured included.
- **Commission: The Roll of the Senate** — Every Order you hold counts, seated or not, this card included. Charters and finished commissions count. A Doctrine does not.
- **Commission: The Wonder of the Age** — Only the production a city makes each turn counts, while a wonder or the Magnum Opus is at the front of its queue. Production you buy, or gain all at once, does not.
- **The Universal Library** — Every Order you hold counts, seated or not, this card included. Charters and finished commissions count. A Doctrine does not.
- **The Polymath's Study** — Every Order you hold counts, seated or not. A card that two decks share counts for both decks. The cards that belong to no deck count together as one more deck.
- **The Open Door** — The price of each hand you buy with culture is cut, then rounded down. Cuts from more than one card add together first. The number of drafts you have taken, the tiers at which a government is offered, and the better odds a pass buys do not change.
- **The Accessions Register** — The production is rounded down. A charter counts. A card from a free hand pays nothing, because that hand cost no culture. A hand you reroll keeps the price of the hand it replaced. This card pays nothing for drafting itself.
- **The Unwritten Chapter** — The science is rounded down. Passing on a free hand pays nothing, because that hand cost no culture. A hand you reroll keeps the price of the hand it replaced.
- **The Wandering Muse** — If a great person is already waiting for your choice, or you cannot call great people yet, you gain the renown still needed for your next great person instead. A card picked from a free hand counts.
- **Officials by Merit** — Hands of Doctrines and great people may still be rerolled. A hand never holds more than five cards.
- **The Hall of Wonders** — A wonder you captured counts, and the Magnum Opus is not a wonder. The wonders are counted when the hand is dealt. A hand never holds more than five cards.
- **The Sed Festival** — The card pays only if it still has a chair once the new government seats your council. If a great person is already waiting for your choice, or you cannot call great people yet, you gain the renown still needed for your next great person instead.
- **The Pandects** — Every Doctrine you hold counts, whatever its deck.
- **Commission: The Golden Bull** — A chair held by a malice is left out. An empty Military, Economic or Civic chair is not in order. While no Doctrine of your government's tier is left to offer you, or a Doctrine offer is already waiting for your answer, the card stays in its chair and pays when an offer can be made.
- **Commission: The Patron's Gallery** — A work counts wherever it stands in your borders, whoever laid it, and whether or not a city works it. A Holy Site counts as a family of its own. If a great person is already waiting for your choice, or you cannot call great people yet, you gain the renown still needed for your next great person instead.
- **The Immortals** — A legacy you have lost counts for nothing. A legacy that only allows something gains nothing from counting twice. The cards that count your great people, or their families, still count each person once.
- **The Landmark Bounds** — The hexes join your nearest city. A hex that a city already owns, yours or a rival's, is left alone. A Holy Site that a prophet raises is not laid by a great person, so it claims nothing. A Citadel still takes the hexes around it, as it always does.
- **Commission: The Envious Eye** — It counts wherever the wonder stood in the queue. If the production covers the next item, that item is finished at once. A city with nothing else in its queue gets gold back, as it would without this card.
- **Commission: The Ideal City** — A wonder you captured counts, and the Magnum Opus is not a wonder. A great-person work counts when one of the city's citizens works it, whoever laid it. If more than one city meets the goal, the oldest of them gains the bonus.
- **The Grand Vizier** — While this card is seated, the council screen names each chair by its place, so you can see which Economic chair is first. Only the yields that card pays your cities and your empire count twice. Its bonuses on hexes, its percentages, the yields it pays as a share of another yield, and its rules do not. A loss of gold on that card counts twice too. If the chair is empty, or your government has no Economic chair, this card does nothing.
- **The Divine Proportion** — Every card you have seated that adds a yield to a great-person work adds it twice, a partner deck's cards included. A bonus paid for each hex beside the work is doubled for each such hex. A bonus a city gains for working a work, a share of a work's own yield, a bonus that depends on the city working the hex, and a leader's bonus are not doubled.
- **The Second Sitting** — Passing on a free hand deals nothing, because that hand cost no culture. A hand you reroll keeps the price of the hand it replaced. No hand is dealt while a Doctrine offer is waiting for your answer. The free hand does not raise the price of your next hand, and you keep the better odds the pass bought.
- **Magnificence** — Only the wonder at the front of a city's queue can be bought, and never the Magnum Opus. The production the city has already put into it counts toward the price and is used up. The culture comes from what you are saving for your next Order hand. Every other rule of buying still applies, and cards that make buying cheaper or dearer change this price too. Buying with culture does not count as spending gold or faith.
- **The Mixed Constitution** — This card itself goes in a Wildcard chair. While it is seated, any card you hold may sit in any chair, and when you adopt a government every seated card keeps a chair while chairs remain. When it leaves its chair, your council is seated again at once: a card that still fits its chair keeps it, the others move to free chairs that fit them, and a card that fits no free chair goes back to your collection. A card that had to move may be moved again at once. A card still counts as its own type wherever it sits.
- **The Universal Genius** — What counts is whether this card is seated when a great person acts. If it is, the act pays as usual and the person stays where they stand. They may then lay their work, even after this card has left its chair, but they cannot act again. Their legacy, and anything that pays when you spend a great person, comes once, when the work is laid. A great person who lays their work without acting is spent at once, as usual. Acting does not use their movement.
- **The Cabinet of Curiosities** — The card comes from the cards of your current tier in the decks you do not hold. A card two decks share can come only if you hold neither deck. A card you already hold, or a card that belongs to no deck, never comes. Common cards come more often than rare ones, as in an ordinary hand, and passing on hands does not change the odds. The card counts as drafted: a charter opens what it opens, a card that gives something when drafted gives it, and cards that pay when you draft a card pay for it. It came from no hand, so a card that pays a share of a hand's price pays nothing for it. If no such card is left, you gain nothing.
- **The Grand Retrospective** — Everything is counted once, at the moment you draft this card. Every Order you hold counts, seated or not, this card included; charters and finished commissions count, and a Doctrine does not. A wonder you captured counts, and the Magnum Opus is not a wonder. A great-person work counts wherever it stands in your borders, whoever laid it, and whether or not a city works it; a prophet's Holy Site counts too. The culture and science go to your empire, and the production goes to your capital.
- **The Spirit Way**. Each wonder counts as a work that its town works.
- **Commission: The Paradise Garden**. The reward lasts for the rest of the game. The Mausoleum and this reward each add the full yield of the work after its other bonuses.
- **The Processional Way** — A line runs straight along the hexes, in any direction, with each work beside the next and no gap. Every work of the line must be in your borders, and a prophet's Holy Site counts. A work on more than one line gains the bonus once. Like every bonus on a hex, a work pays it only while one of your cities works it.
- **The Pull of the Masters** — This happens at the end of each turn, after borders grow, and peace or war does not matter. Every great-person work in your borders pulls, whoever laid it, and a prophet's Holy Site counts. Each work tries the hexes beside it in turn and takes the first one it may. A hex that a citizen of its town is working stays, and so does a hex with a great-person work on it; anything else on the hex, such as a farm or a road, comes with it. The hex joins your nearest town, but only if it is close enough for that town's own borders to reach; otherwise the work tries its next hex. A hex taken this turn cannot be taken again in the same turn, so when works of two empires reach for the same hex, the empire listed first among the players takes it.
- **Letters of Marque** — The coin is for a kill made by one of your ships, wherever it happens.
- **Pilgrim Markets** — A route that qualifies at both ends receives the bonus once.
- **Sacred Patronage** — A great person bought with faith costs the same faith each time. What rises is the renown each later great person needs.
- **Professional Soldiers** — The strength is given when the unit is bought while this card is held, and the unit keeps it for life.
- **The Chartered Company** — Once the charter is drafted, the Company Guard can be hired from late in the last age of the technology tree.
- **Mercenary Contracts** — A military unit bought with gold or with faith while this card is seated is covered from the turn it is bought. It keeps the waiver for the whole term, even if the card leaves its chair. Ships are not covered.
- **The Brokers' Redraw** — The gold price is a multiple of the faith price, so faith stays the cheaper way to reroll. A reroll in either bank raises the same count, and a hand whose first reroll is free stays free in both. Gold may reroll any hand that faith may, not only an Order hand.
- **The Art Dealers** — Only the Orders sitting in a chair count, this one included. A charter takes no chair, so it does not count, and neither does a Doctrine.
- **The Consecration Feast** — A Cathedral bought with faith or gold is finished too, so it pays as one that was built.
- **The Creed** — Your gods count before you found a religion. Each religion you are paid by adds its follower and enhancer beliefs. A holy city you capture does not add the gods of the empire that founded it.
- **The Gifts of the Faithful** — Shrines, Temples, Cathedrals and the other religious buildings may be bought with faith in every town. Wonders keep their own rules.
- **The Book of Life** — Faith counts when you spend it on units, buildings, rites, rerolls, gods and great people, and when you pour it into a build.
- **The Offering Chests** — A unit bought with gold pays the full price. The discount adds to any other discount before it applies.
- **The Rogations** — Only a rite that lasts counts. The Votive Offering and the Restoring of the Host act at once, so they do not. A prophet's rite over the whole realm counts once in each town it reaches.
- **The Sabbath Laws** — Production the town buys, or is given at once, still goes into what it is building.
- **The Psalter** — Only a rite that lasts counts. The Votive Offering and the Restoring of the Host act at once, so they do not. A prophet's rite over the whole realm pays in each devout town it reaches.
- **Commission: The Parishes** — A town you found follows your religion from its first turn, however many citizens it starts with. If no religion pays you, nothing happens.
- **Commission: The State Church** — Every town you hold must be devout at once. The goal is checked at the end of each turn.
- **The Confessors** — A foreign town that follows your religion shows you what a town sees, but not what its owner's buildings and cards add. What you see from those towns is updated when one of your units moves and at the end of each turn.
- **Pentecost** — A town it turns presses the towns around it in turn. Each town counts at most once a turn for each religion, so a chain always ends. If more than one religion pays you, each one presses.
- **The Anchorites** — Founding a religion still costs both of a prophet's charges. Under The Abbeys, an apostle pays the same lower price.
- **The Caliphate** — A town that stops following your religion costs authority again. While this is seated, the reward of Commission: The State Church has nothing left to do.
- **The Abbeys** — An apostle can raise a holy site only once you have founded a religion, so it never founds one. It pays what a prophet pays for a further holy site.
- **The Interdict** — Only a town building the Magnum Opus is stopped, and only while it follows your religion. Your own towns are never stopped.
- **The Turning of Swords** — Only your own attack turns a unit, and only a land soldier of an empire you are at war with. A city's garrison and a barbarian never turn. The unit joins at full health and costs you no upkeep. It counts as a loss in its empire's war, but not as a kill or a death for your cards or theirs.
- **The Double Feast** — A town cannot keep the same rite twice. A prophet's rite over your whole realm takes a free place, or the place of the older rite. Cards that ask whether a town keeps a rite do not pay twice, but cards that count rites started count both.
- **The Capital's Example** uses the town with your palace.
- **The Great Raising** leaves puppet towns' queues in place. Units use the same placement rules as purchased units.
- **Common Tools** — † the hammers are for workers and buildings, and for nothing else
- **Road Crews** — † a worker that wakes on one of your roads travels further that day
- **Road Maintenance** — † the upkeep of your roads is reduced, up to a limit each turn
- **Emergency Stores** — † the hammers are for buildings, and for nothing else

## Themes (the archetype lines)

The `line` tag — presentation only, read by no draw; the decks are the card's home.

| Line | Playstyle | Ideas |
|---|---|---|
| 🏹 **The Wild Hunt** | barbarian economy |  |
| 🐫 **The Long Caravan** | luxuries, gold, duplicates |  |
| 🌱 **The Green Belt** | tall growth |  |
| ⚒ **The Forge Levy** | wide production, war |  |
| ✶ **The Star Chart** | science |  |
| 🕯 **The Procession** | faith engine |  |
| 🧭 **The Wayfarers** | exploration |  |
| 🏛 **The Marble Court** | wonders, renown, great people |  |
| ⚓ **The Tide** | trade routes, the sea, coastal empire |  |
| 🎖 **The Banner** | the *pace* of war — levies, muster, decisive battle |  |
| 🜍 **The Athanor** | the Magister's sciences — alchemy, automata, the Great Work |  |
| ☽ **The Cloister** | spiritualism — faith + science |  |
| 📜 **The Charter** | expansionist — wide cities → authority → more settling |  |
| 🌾 **The Ploughshare** | agrarian — stacking yields on farms |  |
| ⛰ **The Highlands** | mountains — hills and mountain bonuses |  |
