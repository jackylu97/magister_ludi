# Magister Ludi | Where players need help

Clarity audit · 26 December 2026 · Companion to the [first-game interaction plan](tutorial-first-game-2026-12-26.md)

**The biggest gap is between taking an Order and putting it to work.** The guide ends on turn two. In the game I played, the first hand arrived on turn seven. I could take a perfectly good card, land back on a Worker and have no visible improvement to the empire. The other urgent fixes are the guide pointing through the city screen and the contradictory explanations of how to win.

## Scope and evidence

I played a fresh single-player game through the first confirmed Order, then tried replaying the guide and searching the in-game Compendium. I used Cleopatra, Normal difficulty, Duel, Small decks on, at 1280 × 720. I also traced the live interface, guide definitions, reference entries and simulation rules on `decks` at `45aa7b51`. File references below use that revision.

**Played** means observed in that run. **Reviewed** means the interface or rules were inspected in source. Later ages, exceptional hands and other leaders still need playtesting. These are design findings from one walkthrough, with no player study yet.

### Which kind of help belongs where

| Player's question | Best response | Example |
| --- | --- | --- |
| “Where do I click?” | Guide the first action once, in the current screen. | Highlight the card and a compatible chair. |
| “Why this number? Why can't I do this?” | Show the current cause, time or cost on hover and keyboard focus. Include a remedy if one exists. | “Sealed for 3 more turns.” |
| “What will I lose?” | Put the consequence beside the action **before** commitment. | Starting Projection ends friendships. |
| “How does this work in general?” | Give the short definition here and link to the relevant Compendium entry. | Explain what counts as a connected town. |
| “Why did that happen?” | Use the receipt, city banner or Chronicle. Link back to the source. | A project finished, paid once and started a celebration. |

Fix misleading names, missing feedback and incorrect rules first. A tooltip cannot rescue a button the player cannot see.

## P0 · Correct before writing final tutorial copy

| Finding | Change | How to verify |
| --- | --- | --- |
| **Played · The player starts three times.** Age introduction, 14-page pamphlet, then Welcome and an 11-step walkthrough. Skip wraps. The visible World setup has Small decks but no guidance choice. | Put the choice on the live setup screen. Use the three skippable demonstrations in the plan and start directly on the board. Keep the longer explanations available by topic. | Fresh browser, previous opt-out and Skip this game all lead to the expected next game. No duplicate Welcome or Begin. |
| **Played · The first target is ambiguous.** One outline catches two stacked flags. The guide describes a wagon and the reference opening assumes a Warrior. | Anchor to the actual Settler flag. Name the unit the player really has for movement. | Select the Scout first, or move the Settler before founding. Neither path leaves the old pointer on screen. |
| **Played · Founding hides the next target.** Alexandria opened automatically. Step 4 asked me to open research behind it. The guide did correctly credit a Worker I queued early. | Teach the visible queue first. Combine opening the chart, choosing research and returning into one goal. Preserve credit for doing either first. | Test production first, research first and buying without queuing. Every instruction points to a visible, usable target. |
| **Reviewed · A valid alternative can strand the movement step.** The step waits for `moveUnit`. | Teach right-click and M, then click. Accept other legitimate orders as a reason to move on. Retain a manual movement example in Help. | Use Auto-explore, Skip Turn, a multi-turn path and a blocked unit. Never force a move to dismiss help. |
| **Played · A draft note covers the middle card.** A dealt hand and the estimate for the next hand compete. | Replace the centered Got it note with one line in the hand. While a choice is due, lead with **A card awaits**. Put the next estimate on focus. | All cards and actions remain visible. Selecting a card and taking it are clearly different. |
| **Played · Taking a card can look like playing it.** After The Palace School I saw **In play 0** and **Unit needs orders**. The End Turn check can remind me later. | Give an immediate, optional **Open Council** cue for a chair card. Explain the actual outcome of every other kind. Combine with the existing reminder so the player sees the advice once. | An ordinary Order, a Commission, a Charter, a Boon and an upgrade each lead to the right place. An unplayed Order can be left for later. |
| **Played and reviewed · Placement looks final before it pays.** The pending chair had a dashed border. Totals were unchanged. Closing with valid changes also commits them. | Beside Confirm, preview a real delta or condition, lock length and what closing does. Label Revert as the way to discard. Opening a reference must leave the edit intact. | Confirm, Revert and close separately. Once applied, show the real result. The example game changed Calendar from 2 turns to 1 and the draft from 9 to 5. |
| **Played · Replay expects a Settler that no longer exists.** Show the tutorial again on turn seven went back to the opening. | Open a topic list with **Now** first. Replay an illustration for a past action. Only offer a live pointer for something still possible. | Reload a mature game and replay founding. No missing targets, repeated introductions or changed orders. |

### Rules that currently disagree

| Topic and evidence | Rule to teach and where to change it |
| --- | --- |
| **Winning · Reviewed.** Welcome, `intro:goal` and the bead counter's accessible text still imply a full rod unlocks the Magnum Opus. The bead rules already describe a different system. | Use **Great Work** consistently. Age V opens for everyone when any empire learns Alchemy or takes a Tier V Order. No bead minimum. Each bead currently adds 5% to points earned. Complete three stages, choose their boons, then hold the Projection city for seven turns. Conquest also wins when yours is the last empire left. Update the opening, Abacus, search, accessible labels and Compendium together. |
| **Great Work · Played and reviewed.** The Age I city list showed a disabled 1-production, 1-turn project. Its hover cited the fifth age. The generated entry says it is available from the start and never finishes. | Replace the dummy estimate with **Opens in Age V**. Explain how a city contributes, what pauses and how to stop. Link directly to the Abacus controls. Show actual points and the next threshold once unlocked. |
| **Projection · Reviewed.** The friendship rule mentions the loss of friends. The decisive city choice lacks that warning. | Show **Starting Projection ends all your friendships** before choosing the city. Show the exact end turn, interruption on change of ownership, retained stage progress and any current restriction. Link the rival's progress and interruption event to the same rule. |
| **Wager · Reviewed.** The note asks players to choose a goal in each age. | Age I uses automatic score milestones. Teach picking a goal when a choice appears in Ages II–IV. Explain grants at the source. Score sets rank and can earn marks. It does not decide the winner. |
| **Projects · Reviewed.** `project:about` describes a perpetual loop. | Ordinary projects complete and leave the queue. Show the payout, renown where applicable and timed city effect. Repeating the same project renews the effect. Link the celebration badge to the specific project. Explain Great Work funding separately. |
| **Routes · Reviewed.** Guide and book imply every route lays roads, only the destination earns income, or a route runs out. | Use the route preview's actual recipients. Only land paves. No fixed expiry. Explain the first-arrival cancellation restriction and the difference between an opening and an established post. A capital or an owned town with an established post counts as connected. |
| **Diplomacy · Reviewed.** The book sends players to “Foreign courts” and a combined friendship button. | Use **Diplomacy → Trade** and the live **Declare friendship**, **View alliances** or **Manage alliance** action. Show eligibility, notice, renewal and the effect on movement before commitment. |
| **Government · Reviewed.** A pending government can be called a charter. The general Order shelf also needs checking against current hand actions. | Use **Choose a government**. Keep Charter for the keyword. Describe Take, Upgrade decks and eligible redraws on ordinary hands. Show Pass where it really exists, including the single Doctrine hand after adoption. |

Read changing numbers and eligibility from the same rules as the game. The figures here describe this revision. They should never become a second set of constants in the guide.

## P1 · Where to add help across the game

Each row assigns a first point of contact and a deeper destination. **Guide** means one optional encounter. **Inline** stays visible at the decision. **Hover** also works on focus. **Link** opens a reference on request. Entry IDs refer to existing destinations unless marked **new**.

### Setup, map and cities

| Where | Question and recommended treatment | Reference |
| --- | --- | --- |
| World setup | **Hover** Small decks. “Fewer different cards can appear. Your hand size stays the same.” Explain changes in challenge rules beside their selector. | `order:about`, add Small decks paragraph |
| Choose leader | **Inline** once. “Choose two styles. Select one again to remove it.” Pair the style and deck names, e.g. Trade → Commerce. Explain Ibn Battuta's all-decks option there. | `leader:about`, chosen leader and decks |
| Top bar and empire panel | **Hover** each number with stock, change per turn, sources, spending and projected threshold where meaningful. **Guide** only the first meter under pressure. Link a deficit to a practical remedy. | `concept:yields`, `concept:meters`, `concept:supplies` |
| End Turn and Controls | **Guide** the first outstanding job. **Hover** the count with the real ordered list. Identify reminders that can be deferred. Keep Enter, right-click and M in Controls. | `intro:aTurn`, `intro:howToPlay` |
| Map tile and city growth | **Hover** distinguishes yield available from yield collected. Name the worker assignment, road, resource, improvement and damage where visible. Link a long breakdown through **See all sources**. | `concept:cities`, `concept:resources`, specific improvement |
| Citizens and specialists | **Inline** at the first pin. “Click again to release.” Show the previous assignment that moved and the food or production difference. Explain a stalled growth estimate on the growth bar. | `concept:cities`, `concept:yields` |
| Production and buying | **Hover** distinguishes adding to the queue, purchasing now and changing the active item. Include affordability and missing resources. Keep the useful existing Compendium entry link. | `unit:about`, `building:about`, `project:about`, `concept:wonders`, `concept:empireBuilding` |
| City banner | **Hover** the badge. Celebration shows source, effect and turns left. Siege shows the current consequence and remedy. Keep both sections readable in their shared label. Post shows establishment progress. | Specific project, `concept:siege`, `concept:connected` |
| Research | **Guide** the first choice. **Hover** the unlocked item and its requirements. Explain Shift-click planning and any prerequisites added to the queue. Differentiate a known tech from an available one in words. | `concept:technology`, specific technology and unlock |
| Worker | **Guide** the first eligible improvement. **Hover** gives the exact change, charges, prerequisites and repair options. When unavailable, name the missing condition in plain language. | `improvement:about`, `resource:about`, `unit:worker` |
| Exploration, battle and capture | **Guide** a forecast once. **Hover** explains path cost, visibility, retaliation, terrain or why a target is illegal. **Inline** before a declaration or capture choice. Never reveal unseen units. | `concept:fog`, `concept:combat`, `concept:ranks`, `concept:siege`, `concept:unrest` |

### Cards, decisions and the 3D rooms

| Where | Question and recommended treatment | Reference |
| --- | --- | --- |
| Statecraft line, hand and Council | **Guide** the first real card. Use the same words along the route, **Statecraft → Council → In play**. **Hover** the draft estimate for culture earned, cost, remaining amount and any pause. | `concept:statecraft`, `order:about`, **new** Playing an Order |
| Chair, seal and payout | **Inline** compatible chairs, displaced card and preview. Show lock expiry on the seal. For a conditional payout name the next qualifying event and what already counts. | Playing an Order, specific Order, `concept:scaler` |
| Other draft outcomes | **Hover** a keyword. First line says if it needs a chair, when it pays or what it unlocks. **Link** to the actual goal, eligible building or item. | `concept:commission`, `concept:charter`, `concept:boon` |
| Upgrade, government and Doctrine | **Inline** hand forgone, cost, delay, new chairs, returned cards and cleared seals. Explain a blocked upgrade. **Guide** the first Doctrine as a permanent pick with no chair. | `concept:statecraft`, `doctrine:about` |
| In play, Ledger and Chronicle | **Link** ongoing sources to In play, economic breakdowns to the Ledger and past events to the Chronicle. Make a temporary bonus show when it ends. | `intro:readingTheSheet`, specific card or effect |
| Diplomacy and Relations | **Guide** the first contact. Select a leader to read the connections. **Hover** a string for both parties and relationship. Separate deals in Trade from hiring in Routes. Explain defence exceptions in the alliance detail. | `concept:friendship`, **new** Diplomacy and relations |
| Independent towns | **Guide** the first quest from the banner. **Link** each named requirement to its item. Show envoy sources from quests, posts, religion and any modifier. Explain why a tied patron stays and warn before war clears envoys. | `town:about`, specific town, quest target, `concept:mission` |
| Routes | **Guide** a comparison when hiring becomes possible. **Inline** cost, slot use and mode. **Hover** You and They for who earns each yield. Link a running route to its post and cancellation timing. | `concept:trade`, `trade:about`, `concept:connected` |
| Faith | **Inline** permanent god or belief versus a timed rite. **Hover** cost, affected towns and duration. Explain a blocked rite with the missing faith or condition. **Link** a follower count to pressure, founding and missions. | `belief:about`, `rite:about`, `concept:religion`, `concept:foundingReligion`, `concept:faithHouse` |
| Renown, recruitment and Reliquary | **Guide** the first offer. **Inline** the person's immediate act, lasting work and what remains either way. **Link** the person to their actual actions and any location requirement. | `concept:greatPeople`, `greatPerson:about`, specific person |
| Standings, Wager and Abacus | **Guide** the first mark. Keep the existing banner click for score detail. Show the next mark, current age, grant source and contribution bonus on their respective screens. | `wager:about`, `bead:about`, `bead:rules`, corrected `intro:goal` |
| Great Work and Projection | **Guide** the first funding opportunity. **Inline** what the selected city gives up, Stop funding, boons owed and the Projection warning. **Link** rival progress from the countdown. | Corrected `project:greatWork`, **new** Projection |

## P1 · Make the Compendium findable by a beginner

I opened **? → Open the Compendium → Index** and searched for visible interface words. These were the results before any changes.

| Search | Observed result | First result to offer |
| --- | --- | --- |
| Council | Five named cards | Playing an Order, then Statecraft |
| slot | Trade and roads, About units | Playing an Order. Keep the other meanings below it. |
| In play | No results | Statecraft, with an In play section |
| victory | The Victory Mint | How to win, the corrected `intro:goal` |
| Projection | Pamphlet, friendship and alliances, Projection interrupted | Projection with the city, deadline and interruption rules |
| great work | Finds the project | Keep the match. Correct its unlock and link to victory. |
| small decks | No results | About Orders, Small decks section |
| celebration | No results | About projects, then individual project effects |
| diplomacy | Pamphlet only | Diplomacy and relations with links to friendship, towns and routes |
| envoy, siege | About independent towns and Siege respectively | Preserve these successful matches. |

Add a small curated vocabulary for these pages. Include **seat**, **play a card**, **lock**, **city state**, **patron**, **win** and **Magnum Opus**. Preserve exact matches for named items such as The Victory Mint. Give the three new entries one worked example each. Reuse the corrected rule pages for everything else.

### Example first lines for the new entries

- **Playing an Order** · “Taking an Order puts it in your hand. Open Statecraft, select the Order and choose a matching chair or a Wildcard. Confirm to put it to work.” Follow with the Palace School example and a link to cards that need no chair.
- **Diplomacy and relations** · “Select a leader in Relations to see their ties to the empires you know. To make an agreement, choose the leader under Trade.” Show one friendly pair and how to inspect their terms. Link to Independent towns and Routes.
- **Projection** · “After the last Great Work boon, choose a city to defend. Starting Projection ends your friendships. Keep the city until the deadline to win.” Show a capture that stops the countdown and what is kept for another attempt.

Keep the interaction familiar. An existing keyword card can open on hover or focus, pin on click or Enter and lead to **Full entry**. Preserve Back, scroll position and the originating selection. For a keyword inside a button, put the explicit link in a separate focusable detail area. In Council keep the rising card and chair feedback clear. Never require a player to chase a moving tooltip to reach the book.

## Implementation notes and checks

**Use one guide.** `src/main.ts` still mounts the 11-step tutorial. The separate guide model, scheduler, storage and 36 lesson definitions are a useful starting point. Running both would duplicate prompts. Reconcile the old triggers before connecting the scheduler.

| Old assumption | Replacement test |
| --- | --- |
| `firstCard` completes on `slotOrder` or `reform` | Track resolving a hand separately from applying the first chair card. Check accepted local results, including a valid close. Chairless picks conclude their own lesson. |
| `commissionsSeated` | A drafted Commission appears in progress without a chair. Show a real payment when it happens. |
| `newBand` | Separate paying for a tier, having a government choice, adopting it and receiving a Doctrine. Include a deferred choice and a tier without a government. |
| `caravan` watches a unit and `startRoute` | Handle a hired route through `buyRoute` as well as an existing trader. Previewing and leaving is safe. |
| `magnumOpus` and `opusBuildable` | Watch the shared Great Work opening, local funding, stages and Projection. Check a rival opening Age V while the player has zero beads. |

**Retire or repair the old illustrations.** The pamphlet references 13 images. I found 10 in `public/pamphlet`. The missing files are `move-attack.png`, `worker-improve.png` and `diplomacy.png`. I saw the second page fall back to text. Check the Compendium copy of the pamphlet too.

**Verify before release.** Exercise the opening and first hand at 1280 × 720 and 1230 × 827, with mouse, keyboard, trackpad and reduced motion. Repeat the search table. Test that teaching and reference links never issue a command, expose hidden information or alter a queued selection. Compare the same accepted game commands with guidance on and off. Put the copy and alias checks alongside the existing guide tests.

### Source trail for implementation

Paths are relative to the audited checkout. Line numbers are starting points for this revision.

| Area | Files |
| --- | --- |
| Entry, prompts, scheduling and help | `index.html:296`, `src/main.ts:921–989` and `:3771`, `src/ui/tutorial.ts:149–210` and `:285–418`, `src/ui/guideLessons.ts:184`, `src/ui/guideSchedule.ts`, `src/ui/guideStorage.ts`, `src/ui/keywordCards.ts:480` |
| Board and Council | `src/ui/endTurnList.ts:55`, `src/ui/turnBlockers.ts:253`, `src/ui/controls.ts:1486`, `src/ui/empireDrawer.ts:1065`, `src/ui/statecraftScreen.ts:700`, `:951` and `:2386`, `src/sim/statecraft/draft.ts:956` and `:1680` |
| Guide and book discrepancies | `src/ui/compendiumText.ts:70`, `:202`, `:338` and `:352`, `src/ui/compendiumShelves.ts:121` and `:227`, `src/ui/compendium.ts:1830`, `src/ui/topBar.ts:719` |
| Cities, diplomacy and towns | `src/sim/projectData.ts:1–31`, `src/ui/cityBanners.ts:1171`, `src/ui/diplomacyScreen.ts:2067` and `:2449`, `src/ui/townSheet.ts:35`, `src/sim/independents.ts:50`, `src/sim/trade.ts:1608–1661` |
| Wagers and victory | `src/sim/wagerMilestones.ts`, `data/greatWork.json`, `src/sim/greatWorkGate.ts`, `src/sim/greatWork.ts:204–258`, `src/ui/greatWorkPanel.ts:114–167` |
