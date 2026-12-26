# Trade — caravans, roads, connections — reference

Shipped (Entry XXXV + later rulings). Sources of truth: `data/rules.json`
(`rules.trade`, `rules.movement`), `src/sim/roads.ts` (leaf — `layRoad`),
`src/sim/routes.ts` (`connectedCities`, the dates and pay of trading posts),
`src/sim/posts.ts` (a post established at once), `src/sim/routeYields.ts` (leaf — the route fold),
`src/sim/empireGold.ts` (connections + maintenance fold), `src/sim/trade.ts`.
History and the original proposal: `docs/history/design-history.md`.

## The trader

- Own stacking-free `UnitCategory`; the row is opened at Currency; civilian.
- **A marker on the ground, not a piece in the way** (ruled 2026-09-17,
  `docs/flags.md` (kkkkkk)). A caravan takes no stacking slot
  (`hasStackingRoom`), blocks nobody (`pieceBits` gives it no bit — so a hex
  holding only carts is open ground at war and at peace, to a mover of any
  kind), is stopped by nobody at peace (`canStopOn` excuses a trader *mover*
  from the stranger clause — overlap is allowed), and exerts no zone of
  control (it never did: `zocField` sweeps armed pieces). All three readings
  ask `stacksFreely` and nothing compares a category against a name. An enemy
  soldier is still a wall to a caravan — war is `canTransit`'s business. The
  renderer hides a cart a piece is standing on (`coveredTraders`,
  `render3d/pieces.ts`) and draws it again when the hex is its own.
- **Neither built nor bought** (ruled 2026-09-09, schema 100). The row
  carries `UnitDef.routeOnly` and both doors refuse it in one voice —
  `buildError` and `purchaseError`, "…are not built — a caravan is hired on
  the trade sheet". A caravan exists only because a route was hired.
- **`Unit.trade` presence IS the route** — no route register. One route per
  city pair *per direction* (ruled 2026-09-03: A→B does not preclude B→A;
  at most two caravans join a pair, one each way). A route has no term (see
  "A route runs until something ends it" below). A cart whose route ended
  keeps standing: see R4 below.
- **Never asked for orders.** `unitAwaitsOrders`/`unitOfferedForOrders` answer
  false for any `routeOnly` piece, routed or idle (R4).
- The trader walks the road it lays; **a melee blow on a trading unit
  PLUNDERS** (bounty to the attacker's nearest city) — never captures. Coming
  to rest on its hex plunders it the same way (`arriveOnTile`): one rule, two
  sentences. An **unladen** trader is an ordinary civilian and is captured.
  **Both want a war**, and since 2026-09-17 `arriveOnTile` asks for it itself:
  one guard at the head of the loop, covering the plunder and the capture
  together, because the board no longer refuses a peaceful neighbour the hex.
  A neighbour at peace walking over a cart takes neither the cargo nor the
  merchant.
- **One law suspends it** (`tradersUnplunderable`, batch GP2): a laden cart of
  an empire holding it is not a target at all — `attackTargetAt` skips it, so
  the tint, the forecast and the reducer refuse the blow as one, sword and shot
  alike, and a winner arriving on its hex leaves it standing rather than taking
  it. The rule is read at exactly those two seams.
- **The Muda narrows the same law to routes abroad** (`foreignTradersUnplunderable`,
  batch DT6): it covers a laden cart whose route ends in another empire's town.
  `cardTraderShielded` answers both rules at both seams. If the sender goes to war
  with the destination's owner, the route ends, and the cover ends with it.
- **The Sea Ban and The Inward Roads refuse routes abroad** (`noForeignRoutes`,
  batch DT7). `foreignRouteBan` (`trade.ts`) holds the one sentence, and `gateRoute`
  asks it first in the foreign half, before war and meeting. So `startRoute`,
  `buyRoute` and the Trade screen's row all print it.
  - **Adopting either one ends the seat's routes abroad at once** (batch TR2, a
    reading taken without a ruling, `docs/flags.md` (ggggggg)). A route has no
    term, so a route already abroad would otherwise run for ever.
    `applyChooseDoctrine` calls `endRoutesBannedAbroad` after the law is
    forgotten. Each cart stays where it stands, idle, and the owner hears it on
    `CommandResult.routesEnded` with `ended: 'ban'`.
  - The march ends a route that comes to run abroad later under the ban, for
    example when its far town passes to another empire at peace
    (`routeBannedAbroad`, asked first in `marchOneTrader`).
  - A route whose far end comes into the seat's own hands is domestic, and the
    ban does not touch it.
  - `hasSendablePair` asks the ban too, so End Turn does not prompt for a partner
    the seat may never send to.

## Hiring a route (ruled 2026-09-09, schema 100)

- `buyRoute { fromCityId, toCityId, mode? }` charges the treasury, mints the
  caravan in the origin's gates through `arriveOnTile` (the one arrival
  seam), writes `Unit.trade` on it and sets it walking. It names **no unit**.
- **The gate is `routeStartable` plus the purse**, and neither half is
  re-implemented: the pair, the slot, the direction, the mode, the range, the
  war and the met-ness are `trade.ts`'s five clauses; the coin is
  `purchaseError`'s money clause for the **route subject**
  (`PurchasableRoute`, `purchase.ts`), which is the sentence every other
  refused purchase carries.
- **The price** is one figure for every pair — `routePrice(state, playerId)`,
  the fold of `explainRoutePrice` (batch TR2, the user's ruling of 2026-11-10:
  *"Let's have the hire price start lower (75 gold) but increase the more
  active trade routes you have (15 gold per)."*). Its lines:
  1. `rules.trade.routePriceBase`, 75 gold;
  2. `rules.trade.routePricePerRunningRoute`, 15 gold, for each route the seat
     has running (`usedRouteSlots`: a caravan carrying a route). An idle cart is
     not a running route. The line is left out while no route runs;
  3. the riders, as one line: a card that changes the hire price (The Turnpike
     Trusts, `purchaseRider` with `on: 'route'`, half off) and the origin
     town's own purchase discount.

  The price no longer follows the Trader row's production cost, the age or
  `goldPerHammer`. The UI, the bot and the reducer share the one reading, and
  the Trade screen's masthead prints the next hire with the ledger on hover.
- `startRoute { unitId, fromCityId, toCityId, mode? }` **stays**, and since R4
  it is the verb a Send reaches for first: a caravan already standing — a
  route cancelled or ended by a war, a lost town or a ban, which leaves its
  wagon idle, and the bot's re-send.
  Where the trader stands is not asked — it teleports to the origin.
  `routeStartable` greys a row before any wagon is chosen; `startRouteError`
  adds the piece-only clauses (yours, a trader, idle) and nothing about the
  pair, so **a re-send is legal exactly where a hire is**, foreign partner
  included. Both take the optional mode and answer for that mode alone.

## A route runs until something ends it (ruled 2026-11-10, batch TR2)

The user: *"let's remove the 20 turn term; routes can only be cancelled after
they've completed one trip to the destination city"*. `docs/flags.md`
(ggggggg) is the ruling of record.

- **No term.** `TradeRoute` carries no expiry and no auto-resend flag, and
  `rules.trade.routeTurns` is gone. There is nothing to renew. A route ends in
  these ways and no others:
  - its owner cancels it (`cancelRoute`);
  - a war between the two ends closes it (`cancelRoutesBetween`);
  - its caravan is plundered;
  - a town at one end is razed (`cancelRoutesAt`) or stops being this
    route's (`marchOneTrader`, `ended: 'partnerLost'`);
  - its owner holds The Sea Ban or The Inward Roads and it runs abroad
    (`ended: 'ban'`, see "The trader" above).
- **A cancel waits for the first arrival.** `cancelRouteError` (`trade.ts`) is
  the whole rule of `cancelRoute`: the piece is yours and carries a route, and
  the route has reached its destination once. Before that the refusal reads
  "This caravan has not reached ⟨town⟩ yet. You can cancel the route after it
  arrives there once." The Running tab greys its Cancel with the same sentence.
- **How "reached once" is known.** `TradeRoute.reached?: true`, presence is the
  state. `marchOneTrader` writes it on the resolution that turns the caravan
  round at the destination, and nothing clears it. `routeReached` is the one
  reading: the flag, or the caravan walking home (`outbound` false), or the
  caravan standing at the destination now (`routeArrived`), which covers the
  turn between the arrival in the walk and the turn round in the next march.
  The piece fingerprint (`signUnits`) hashes only whether a route is present, so
  the flag rebuilds nothing.
- **What reads the age.** `TradeRoute.startedTurn` stays, and `routeAge` reads
  it. Established Routes (retired) pays a route kept twenty turns; with no term
  every route that keeps running reaches that age.
- **Commercial posts keep their own term** (twenty turns then, ten since 2026-12-14), under their own knob,
  `rules.trade.postEstablishTurns` (`postTermTurns`, `routes.ts`).

## A bought cart is kept, not spent (ruled 2026-09-09, R4)

The user: *"once a trade route completes, there's no way to re-send it …
sending a trade route should first aim to re-use a route that's already been
purchased … never ask for orders on a trader unit"*. No schema change —
nothing new is stored.

- **The cart survives its route.** A route that ends (a cancel, a war, a lost
  town, a ban) deletes `Unit.trade` and leaves the wagon where it stopped; the
  slot comes back, the piece does not go with it. `idleTraders(state, playerId)`
  (`trade.ts`) is the reading — this seat's pieces whose row carries
  `UnitDef.routeOnly` and which carry no route, in `state.units` order, which is
  id order.
- **Send re-uses before it buys.** `sendCommandFor` (`tradeScreen.ts`, beside
  `buyCommandFor`) is the pure choice every Send on the sheet goes through —
  the cards and the All-routes rows alike: the first idle cart if there is one
  (`startRoute`, free), else `buyRoute` at the price.
  The **gold gate is the hire's alone**, so an empty purse still sends a cart.
  The button reads the difference — "Send · idle cart" against "Hire · N gold"
  — and the price stands beside it only where it would be paid.
- **The waiting state is on the sheet.** The masthead's purse line carries the
  count beside the slots, and an "Idle carts" line under it says what a Send
  will do with them.
- **A cart is never asked for orders.** `unitAwaitsOrders`' sixth clause is the
  whole class — `routeOnly`, routed or idle — so `unitOfferedForOrders` and the
  camera cycle go quiet with it. The unit sheet follows: a caravan's sheet is
  the trade link, plus Disband while it is idle, and nothing else.
- **End Turn prompts instead.** `firstBlocker`'s `idleTrader`
  (`turnBlockers.ts`) — a cart of this seat's standing idle and awake, and
  `hasSendablePair(state, playerId)` — says **"Send an idle trader"** and opens
  the Trade sheet. It is **passable**: the press writes the cart into
  `controls.ts`'s skip set, so the next press ends the turn. An idle cart with
  nothing to send blocks nothing. The prompt stays after batch TR2, because a
  cart still becomes idle through a cancel, a war, a lost town or a ban.
- **`hasSendablePair` is the cheap half of the gate on purpose** — the slot
  clause and the partner clause of `routeStartable`, no path and no range. The
  blocker fold is asked once a press by the interface and once an *ask* by the
  bot's driver, and `readRoutes` is a hundred pathfinding searches. It carries
  no fog clause either, for R3's stated reason the other way round: it is a
  rule the bot reads too, and the sheet's "unexplored partners are not offered"
  is a screen reading. So a seat whose only partners are out of range, or
  foreign towns it has met but never seen, can be prompted and find the sheet
  offering nothing — the prompt is passable, and the departure is written down
  here rather than paid for with a pathfind per press.
- **The bot** hears the cart through the same blocker: `answerBlocker`'s
  `idleTrader` arm is `unitCommand`, which is `traderCommand`, unchanged. It
  never hired beside an idle cart in the first place — `RouteOutlook.free` is
  `slots − used − idle`, so `explainCaravan` refuses the hire while one waits.
  It reads the hire price through `reachOf` like every other purchase, so the
  stepped price is the simulation's figure on its route row. It never renews
  (there is nothing to renew) and never cancels a route.
- **`readRoutes(state, playerId)`** (`readings.ts`, the third verb) is the
  Trade screen's whole subject, memoised on the revision: every ordered pair
  with its available modes, the fold per mode, the price, the hexes a land
  cart would pave, the turn count, the gate's own refusal, and the towns a
  trading post at the partner would bring into range. The screen's lag was
  re-pricing every pair through `routeStartable`/`findPath` on **every open and
  every redraw**.
- **`explainRouteGates(state, playerId, from, to)`** (`trade.ts`) is the gate
  asked of **every mode at once**, each line carrying the mode, `routeStartable`'s
  own sentence, the leg the survey walked and the turns it measured on a full
  purse. `routeStartable` is that line's `refusal` and `routeModesAvailable` the
  fold of the list, so there is still one implementation of the five clauses.
  It exists because `readRoutes` was buying one pair's answer three times —
  the modes, the refusal's sentence again, then the land leg again to count what
  a cart would pave (2026-09-15, `docs/flags.md` item (fffff)).
- **`findPathToFirst`** (`pathfind.ts`) is the other half of the same pass:
  `routeLegPath` aims at six doorsteps abroad, and a failed search has already
  settled every hex the mover can reach, so the five after it are answered by
  lookup instead of by five more flooded continents. The route it returns is the
  loop's, hex for hex — pinned in `test/sim/trade.test.ts`.
- **Measured, 2026-09-15** (`standard-t120-s1`, 41 towns, seat 0's seven, 56
  charted pairs): opening the sheet in the browser **553ms → 182ms**; the cold
  reading with the revision moved between asks **1.40s → 0.50s**; the
  pathfinding under it **793ms → ~230ms**, of which the doorstep proof took the
  seven unreachable foreign pairs from 450ms to 80ms. The sheet's whole DOM
  rebuild is **1.5ms** (reopen on an unmoved revision) and was left alone, and a
  command with the sheet shut costs **0.1ms** of the panel pass — `hidden` is
  the whole of the screen state. What is left is the searches themselves, and
  the two rows above them in the profile are `hasForeignUnit` (27%) and `cityAt`
  (6%) — linear walks of the roster and the towns, per edge, inside every A\* in
  the game. Hoisting those per search is `zocField`'s bargain again and is not
  this ruling's.
- **Measured** (a played thirteen-town board, 72 ordered pairs): the screen's
  own walk costs **342ms** with a route slot free and **0.9ms** with none —
  `routeStartable` refuses on the slot clause *before* it searches, so a
  capacity-bound board was never the slow case. `readRoutes` costs **619ms**
  fresh with a slot free (it carries more than the screen walked: the fold per
  mode, the paving count, the turn count, the post's reach) and **1.6ms** when
  every route is running; every ask after it in the same revision is
  **0.0004ms**. So the ranking, the filters, the tabs and the sort orders the
  mock asks for are free to redraw.
- **The leg surveys are kept across commands** (`src/sim/routeSurveys.ts`,
  2026-11-26). Each leg's path and turns are kept while nothing a caravan's
  search reads has changed, checked hex by hex (`freeStackerGround`,
  `pathfind.ts`) and against the caravan's profile at its town. The gate's
  other clauses and the pay are asked again at each revision. Surveys are kept
  only inside `withFieldsHeld` (the reading and each bot decision); the
  reducer and the turn's phases always measure, so a replay cannot depend on
  them. The gate asks its pair clauses once for both modes (`gatePair`), and
  land searches from one town share a failed search's proof (`SearchProof`).
  Measured on the late save (58 towns, seat 3's fifteen, Node): a cold reading
  ~470ms → ~290ms, and a reading after a command that moves only the seat's
  own pieces, or sends a caravan, ~470ms → ~25ms. Over a turn the ground
  changes (barbarians and the pieces of a seat at war move, caravans lay road),
  and the searches that read no changed hex were 2 to 4 per cent of the search
  work, so the first reading of a turn still runs the searches.
- **A town the seat has never found is not in the reading** (batch R3): the
  clause is `isExploredBy` on the partner's own **centre hex** — the seat's
  chart, not its sight, so a town seen once and now under fog stays a partner.
  It sits in the reading rather than on a surface because `readRoutes` takes a
  seat and answers for that seat: a row dropped on one pane and counted on the
  tab beside it is the disagreement the one reading exists to end. The bot never
  asks this verb — its trade arm sweeps `routeModesAvailable` over the true
  board (`src/ai/routes.ts`) — so no bot decision is narrowed by a fog rule
  written for a sheet.

## The sheet (batches R2, R3)

`src/ui/tradeScreen.ts`, the tenth on `modalShell.ts`. **A masthead, four cut
tabs, one leaf.** Gilt is its one accent and it lives on the inner edge of a tab
(the user, 2026-09-09: *"that fits the theme of 'trade routes are for
gold/economy'"*); the tab rule is ink alone, with no gilt hairline under it.

- **`readRoutes` is the whole subject and nothing else prices a pair.** No
  `routeStartable`, no `routeModesAvailable`, no `explainRouteYieldBetween`, no
  `findPath` anywhere in the file — a source pin in `test/ui/tradeScreen.test.ts`
  keeps it that way. `tradeContext` takes the reading once per paint and hands it
  down; the pairs of empires this seat has not met are dropped there (a screen
  reading, not a rule — the gate refuses them in words either way).
- **Recommended** (default): purpose groups in the ruling's priority — *Richest*
  (every voice of the fold summed, in the mode that pays most) · *Connects a
  town* (a cart by land or by sea with an end in a town of this seat's, not the
  capital, that holds no trading post of this seat's, ranked by what the
  connected town would pay) ·
  *Feeds a town* (ranked by the turns the cart takes off the next citizen, so no
  "small" threshold is invented — `growthThreshold` climbs and the biggest saving
  lands on the smallest town by the simulation's own arithmetic) · *Most science
  and culture* (the foreign carts). Three cards each, best first with the hard
  shadow and a hedera. **An empty group is not built at all.** A pair may appear
  in two groups; the ruling says the overlap out loud.
- **A card's facts, and where each is read from** (`routeFacts`' own table):
  paves N hexes (land) ← `RouteReadingRow.roadHexes` · connects ⟨town⟩ ←
  `postReading` and `trade.postEstablishTurns` · connection +G gold/t ← the
  town's people over `trade.connectionPerPop`, plus `postGold` · host keeps G gold/t ←
  `trade.international.hostGold` · ⟨town⟩ size S · F food/t ← `readCity` +
  `growthSurplus` · next citizen N turns (was M) ← `growthThreshold` against the
  basket through `turnsToFill`, with the cart's food and without · blockaded ←
  `cityBlockaded` · post at ⟨town⟩ +N range · K more towns in reach ←
  `postReach` and `trade.postRangeTurns`.
- **The mock's "warships on path" is deliberately not built.** `readRoutes` does
  not carry the path — carrying it would mean surveying every refused pair, which
  is the cost the reading exists to avoid — so the sheet cannot count hulls along
  one. What stands in its place is the rule that actually takes a route's pay
  back: a **blockade** at either end (`cityBlockaded`).
- **The Land | Sea control re-reads the card**, and a mode is never prose
  anywhere on the sheet (the user's final mark): the tables wear the same control
  or a single chip where one mode is all there is, with the road state as its own
  column. Pressing a side writes the choice down and repaints; `routeCard` is the
  one place that decides what a card says.
- **Running**: route · mode (a chip — a running route's mode is settled) · road ·
  pays a turn · Cancel. There is no turn count and no renewal (batch TR2). Cancel
  is greyed with `cancelRouteError`'s sentence until the caravan has reached its
  destination once (`RunningRoute.cancelBlock`). The unit sheet's route buttons
  became one link, so this row is the only cancel a player has.
- **All routes**: the old screen's content behind a tab — collapsible `<details>`
  by origin in founding order, filter chips (own · abroad · land · sea) and sort
  chips (pay · food · gold · science · road). The slot tally on a summary is the
  **empire's** ledger, so the same figure rides every fold; vermilion at nought.
- **Unavailable**: five headings, classified by re-asking the simulation's own
  clauses **in `routeStartable`'s order**, never by reading its prose. `ban` ·
  `war` · `slots` · `running` · `reach`. Two differences from the mock, both stated:
  there is no *blockaded* heading (a blockade is not a refusal; it is a fact on
  the card), and *Out of reach* covers both "no lane" and "too far", because the
  reading does not survey a pair the gate refused. Each row prints the gate's own
  sentence in the wanting voice; the slot group says `NO_ROUTE_CAPACITY` once
  over the group instead of forty times down it.
- **Every figure is in its voice's ink** (batch R3, the user: *"colorize the
  yields in the trade screen"*). A composed figure is cut into **one run per
  voice** by `tradeFigureRuns` (`tradeLines.ts`, the cut made where
  `splitYieldText` finds the marks, so no surface needs a second composer beside
  the string it already holds), and `setTradeFigures` writes each run into a
  `.trade-yield.is-⟨voice⟩` span. **The mark closes its run**, and a drawn mark
  is `currentColor`-masked, so the number and the drawing take one ink by
  construction rather than by two rules agreeing. The six are the specimen's
  parchment tokens — `--y-food` · `--y-prod` · `--y-gold` · `--y-sci` ·
  `--y-cul` · `--y-faith` — the same a tile's yields and a city panel's chips
  are set in.
- **The masthead prints the next hire** (batch TR2): "Next hire: N gold — each
  route running adds 15 gold", with the price's own lines on hover
  (`RoutesReading.priceLines`, from `explainRoutePrice`).
- **Every send and cancel lives here.** Send dispatches whichever command
  `sendCommandFor` names — `startRoute` through `controls.startRouteFrom` for a
  cart already owned, else `buyRoute` through `controls.buyRouteOf` (see
  "A bought cart is kept, not spent" above); the unit sheet's row is a link
  ("Open the trade sheet");
  the top bar's Trade tab opens the sheet, carries the routes figure (routes
  running over routes allowed, with the trade ledger on hover) and wears the
  drawn cart (`TRADE_MARK`, `src/art/dockMarks.ts` — a bale on two wheels, drawn
  rather than vendored, in the flair gallery's dock cabinet). `E` opens the
  sheet, beside `C`/`H`/`W`; its listener is in `gameDisposers`.

## Land or sea

- A route is **entirely a land route or entirely a sea route** — never mixed.
  `RouteMode = 'land' | 'sea'`; `ROUTE_MODES` is the array (order = the
  resolution order). `TradeRoute.sea?: true` is presence-is-state; absent is
  land, so a land route serialises as it always did.
- The mode is a **narrowing of the survey** (`routeProfile`, one place):
  land = the piece's profile with `embarks: false`; sea = its profile with
  `MoveProfile.ports` set to the route's two harbours, so every other dry hex
  is impassable. Both narrow, so `advanceAlongPath` can always walk what the
  survey found. A sea route needs the embark ability.
- `surveyRoute` is the one resolution of "which way, and can it". **Default
  when the command names no mode: land where a land path exists, else sea** —
  a fact about the path, not about legality. The interface always names the
  mode (`routeModesAvailable` → one button or two, "By land" / "By sea");
  the bot names it too (`bestRouteMode`, land preferred).
- `marchTraders` re-paths **every leg in the route's own mode** — the return
  leg has no command to read.
- A named mode with no path of that mode is a refusal; state byte-identical.

## Roads

- `Tile.road = builderId` — written only by `layRoad` (`roads.ts`), which
  **refuses water outright** — no occasion paves the sea. A **sea route lays
  no road at all**, harbours included (`layRoadUnder` reads `TradeRoute.sea`).
  A land trader's steps lay road; pillage removes it. Mapgen never writes one.
- A **road step** (both hexes paved) costs exact thirds inside `stepCost`
  and replaces the ground's price; rivers/embark/ZoC untouched. Anybody
  walks a road.
- A city center counts as paved for movement, including a step between
  adjacent cities. The movement profile holds the city tiles for the search.
  This does not write `Tile.road` or permit entry into a foreign city.
- **Maintenance**: charged only on roads this empire's traders laid
  (`roadsBuiltBy`), 1💰 per 4 hexes, one line in the empire fold.
  City centers cost nothing, including those with a trader's older road mark.
  `roadFree` marks decreed hexes (free for the count).
- Rendering: a per-hex dressing layer patched in place (`signRoadCells`).

## What a route pays

- Read off the **origin's buildings**, paid to the **destination**, derived
  fresh every turn (no snapshot): 1 food per **2** food/culture/science
  buildings, 1 production per **2** production/military/gold buildings, 1
  gold per **10** combined population (all floored; the 2026-09-03 half-cut
  hit the building rates, the coin kept its ten —
  knobs `trade.buildingsPerFood`/`buildingsPerProduction`/
  `goldPerCombinedPop`). A wonder counts by its yield category ("the
  Colossus is a gold building to a caravan").
- One fold (`explainRouteYieldBetween`, `routeYields.ts`): flats first
  (cards, furs' luxury line), then the **row shares** (`routeYield.share`, a
  percentage voice by voice — The Silk Exchange's doubled beakers and songs,
  floored per row and per voice off the fold as it stood), then the percent
  amplifiers (Merchant League, The Escorted Roads) — floored once, split by
  running difference.
- A card's route rows are read off the **origin's empire**, plus the **two
  towns' own shelves** (the destination's only on a domestic road, because a
  foreign host's presses are not the sender's to harvest). `routeYield.origin`
  and `.destination` are ordinary `CityScope`s asked of the two ends: the
  Caravanserai and the Printing House are hubs (`origin`). The Printing
  House was a terminus (`destination`) until the age IV build of 2026-11-27.
- **A sea route pays `rules.trade.seaYieldPercent` more** (50; ruled
  2026-09-09) — a labelled line of the same fold, taken after the flats, the
  cards' lines and their shares and **before** the percent amplifiers, so a
  law that doubles trade route yields doubles the premium too. It rides the
  sender's fold abroad on the same argument, and the blockade below still
  takes the lot back. The mode is read off `Unit.trade` for a running route
  (`routeMode`) and named by the caller for a preview; an absent mode is
  **land**, the mode that pays no premium.
- Route slots: fold over building `routeSlots` (+ card riders);
  `explainRouteSlots` is the list, one line per building standing on the board.
  Each figure is flat and does not grow with the town (batch TR1, ruled
  2026-11-10, `docs/flags.md` (ggggggg)):
  - the Market gives 1 (the land source) and the Lighthouse gives 1 (the sea
    source, coastal towns only);
  - the Caravanserai gives 3;
  - the Tambo, the Longjiang Dockyard and the Funduq give 1 each;
  - the three wonders about trade routes give 2 each: the Colossus, Machu
    Picchu and the Great Stelae of Aksum (the ruling of 2026-11-27,
    `docs/flags.md` part G);
  - Currency gives 1, through a `routeRider` on its row, as Printing does
    (the same ruling), and The Golden Roads gives 2 (the age IV build of
    2026-11-27);
  - the Harbour and the Shipyard give none.

## International routes (ruled 2026-09-03)

- A route may end in a **foreign** city when the two empires are at peace
  and have met (`routeStartable`: "You are at war with X" / "You have not met
  X"). No open-borders requirement (traders pass freely, the standing war
  ruling); a war between the two ends stops the route paying at once
  (`routeCities`) and `cancelRoutesBetween` ends it on the declaration;
  plunder unchanged. Met-ness gates only the *opening*; since 2026-09-04 a
  meeting is stored and permanent (`Player.metSeats`), so it cannot lapse
  under a running route either.
- Pays the **sender**: +1🔬, +1🎵, +2💰 flat, +1💰 per 10 combined pop
  (`trade.international` in rules.json), banked into the sender's own pools
  and treasury by `collectYields`, never into a city. **No building lines** —
  a foreign library is not yours to harvest, and the luxury lines
  (`resourceRouteYields`) stay domestic for the same reason.
- Pays the **host** (destination's owner): `international.hostGold` (1💰), a
  labelled line in their city's fold — `cityRouteYields` no longer asks who
  owns the caravan.
- Card `routeYields` amplifiers ride the sender's fold exactly as they ride a
  domestic one (flats, then the percent, floored once); a blockade at either
  end takes back both folds.
- **A caravan trades at the gates.** A foreign city hex is closed to a march
  (`canTransit`, and the garrison besides), so a leg ending abroad ends on the
  partner's **doorstep** — the neighbour nearest the origin that has a path
  (`routeGoals`, `trade.ts`), which is also the hex the range is priced to and
  the hex `routeArrived` turns the caravan around on. The road is laid up to
  the gates.
- Riders deliberately NOT built (flagged): science base 2 when the partner is
  an age ahead.
- **A route row may name the crossing** (`CardPaysEffect.crossing`, the user's
  tree pass of 2026-09-10): `'international'` rides the sender's fold alone,
  `'domestic'` the destination's alone, absent rides both. It is a fact about
  the *pair* and therefore not a `CityScope` — asked through
  `routeIsInternational`, the one reading of "foreign", and refused where no far
  end is in hand exactly as a `destination` clause is. The live rows are cards
  and leaders' buildings: The Common Road abroad, Provisioning Contracts at
  home, the Funduq abroad and the Tambo at home.
  The Silk Road's +3💰 abroad and Daughter Cities' +1🌾 +1⚙ at home were cut in
  batch TT1 (`docs/flags.md` (iiiiiii)).
- **A road abroad lends no luxury** (batch TT1). The Silk Road's loan
  (`routesImportLuxuries`) is gone, and so are the Trade screen's loan line on a
  card, the kind named on a running road's row and the "New luxuries" group.
  The Silk Road still opens the Caravanserai.
- **A foreign post lends a luxury** under The Capitulations (`postsLendLuxuries`,
  Commerce batch T5): each foreign town where this seat's post pays lends **one**
  kind it holds improved — never a kind the empire already controls, never the
  same kind twice. Derived every time it is asked (`luxuryLoans`,
  `importedLuxuries`, `resourceEffects.ts`), remembered on the revision clock,
  nothing stored. Every figure it pays is `trade.importedLuxuryPercent` of a
  dug seam's, because the share is read as the **copy count** (`copiesFor`) and
  not applied fold by fold; the flat contentment every unique luxury pays takes
  the same share beside it in `explainHappiness`. Every line says `· on loan`.
  The share is 100 since batch DS4, which dropped the card's "half value"
  clause, so a loan pays as one copy does.
- **No card pays the host of a route** since batch DS4. The Common Road's coin
  to the town its caravan reached, and The Exchange's science and culture to
  it, were the two rows that named `payee: 'host'` on a route. Both clauses
  went, and so did the route fold's host grant (`hostGrants`). A card still pays
  a foreign town through `where: 'city'` with that payee (The Foreign Factor, a
  retired row).

## Connected towns

- A connected town is one of your towns that holds your established trading post
  (the user's ruling of 2026-12-26, `connectedCities` in `routes.ts`). A land
  route and a sea route connect a town in the same way.
- Your capital is always connected, with or without a post. It pays no
  connection gold.
- Roads do not connect a town, and a pillaged road does not disconnect one. A war
  or a blockade stops the gold of the post, and the town stays connected.
- A captured town that already holds your established post is connected at once.
  A town founded under The Road Home gets an established post at once.
- `connectingCities` lists the towns whose post is not established yet. Only the
  date changes on the turn a post is established, so both lists are remembered on
  the `ground` clock, which the end of a turn moves.
- Each connected town except the capital pays one gold for every
  `trade.connectionPerPop` citizens. This gold and the gold of the posts at home
  are one line of `explainEmpireGold`, "Connected towns". Spices'
  `connectionPercent` and the card amplifiers raise only the connection gold.

## Trading posts

- A route opens a post of its owner's at both of its towns (`City.posts`). The
  post is established after `rules.trade.postEstablishTurns` turns (10 since
  2026-12-14) and then stays for good. A post that is not yet established is
  dropped when the empire's last route to that town ends.
- An established post pays its empire `postGold` (1) gold a turn plus
  `postConnectionPercent` (50) percent of the city connection gold of its
  town (`postGold`, `routes.ts`). A post at home pays in the "Connected towns"
  line of `explainEmpireGold`, and the posts abroad have one income line after
  it, "Trading posts abroad". A war with the host or a blockade stops the pay.
- The Caravans screen, a toast and the city panel show posts. `docs/README.md`
  lists the displays.

## Extension rules

- A new recurring cost joins `explainEmpireGold`'s fold — never a second.
- A new route bonus joins the route fold as a labelled line (flat before
  percent).
- Route safety ("cannot be pillaged") is deferred — nothing can say where a
  route is; see `docs/flags.md`.
