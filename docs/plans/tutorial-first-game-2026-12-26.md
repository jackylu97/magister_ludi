# Magister Ludi | The first game

Interaction plan for review · 26 December 2026 · Single player

**A player should finish the opening able to run a turn, put a card to work and tell how to win.** Build the tutorial into the game they will keep playing. Let them choose their leader, their site, their builds and their cards. Keep the normal map generator, hand size and odds.

The [clarity audit](tutorial-audit-2026-12-26.md) records what happens today. This plan updates the [earlier design](tutorial.md), especially its November revision. It proposes interface work only.

## The opening at a glance

| Moment | What the player sees | What they do |
| --- | --- | --- |
| World setup | One guidance choice alongside the game options | Pick **Guide me**, **Just the new rules** or **Explore on my own**. Remember the choice. |
| Age I | The existing opening illustration, then a short visual introduction they can skip | See a city appear, a Scout move, an Order take effect and a bead speed up the Great Work. |
| First turn | A small direction beside the next useful control | Found a capital, give it work, choose research, move a unit and resolve the turn. Any legal order counts. |
| Next turn | Their city banner has changed | See what the city produced. Inspect one number if curious. Then play freely. |
| First real hand | A short hint in the hand, followed by a cue on the board | Choose a card or upgrade. Follow that choice to its actual result. |
| Later | One hint at the first relevant decision | Learn systems as they appear. Reopen a topic from **?** at any time. |

The first turn teaches control. **The first Order teaches strategy.** Leave the intervening turns quiet. Never make a player wait for a draft to dismiss the walkthrough.

## 1. Before the first move

Keep Start, Continue and Load as they are. Put the guidance choice in the visible World setup footer, with a short explanation on focus. Default to Guide me for a new browser. A prior opt-out stays off. Keep difficulty, Small decks and Suggestions independent. Offer **First game** as an optional preset using a small map, two rivals and the gentlest available difficulty. Show the settings it changes, allow edits and leave the seed random.

| Guidance | What appears automatically |
| --- | --- |
| Guide me | All three visual panels, opening actions and relevant first encounters. |
| Just the new rules | Cards and victory, one movement reminder, the first Order, meters and game-specific decisions. Skip basic city and unit instruction. |
| Explore on my own | No automatic tutorial. Keep the help library, normal turn prompts and rule explanations available. |

### Replace the long pamphlet with three small demonstrations

Use one skippable sheet after the age illustration, with three short scenes. Each scene shows the final state even if the player skips the motion. **Play** is always available. Back and Next belong only to this introduction. Avoid a second Welcome dialog.

| Scene | What moves | Proposed caption |
| --- | --- | --- |
| 1. Build and explore | The Settler flag becomes a city banner. A cursor selects the Scout, marks a right-click on a nearby tile and reveals land. Show **M**, then click, for trackpads. | “Found a city. Select a unit, then right-click to move.” |
| 2. Put an Order to work | Culture fills the draft meter. One card moves from a hand into a compatible chair. Confirm lights, the seal appears and a matching yield changes. | “Culture earns cards. Place an Order in Council and confirm it to use its effect.” |
| 3. Win the game | A wager mark sends a bead onto the Abacus. Compare equal funding with and without the bead. Show the Great Work stages, then a city holding Projection. Show the last surviving empire alongside it. | “Complete the Great Work and defend its city through Projection, or be the last empire standing. Beads speed up the work.” |

Use the current game art and components in miniature. Use example values only in the illustrations and derive them from the rules. The illustrations never act on the player's game. With reduced motion, show paired before and after states. Repeat these scenes at the front of the Compendium.

## 2. The first turn

These are opportunities in the expected order. At every screen change, choose a useful unfinished action **on that screen**. Keep the player's current selection. Never move the camera for a lesson. The game's normal focus and turn events still work.

Keep recommendations separate from instructions. The guide can point to the build list while **Suggested** marks one useful choice. On focus, give a reason grounded in this city, such as “A Worker can improve the wheat nearby.” Use the same convention for research and cards where a recommendation is available. If the player turns Suggestions off, remove the recommendation and keep the gesture.

| When | Where to point and what to say | What counts, and what to do if the player goes another way |
| --- | --- | --- |
| The board is ready | Mark the Settler's own flag above the shared tile. **Select your Settler.** | Selecting the founder counts. If the Scout is selected, teach movement there first. Show the founder flag again when appropriate. |
| The Settler is selected | Mark **Found City** in its actions. **Found your capital here.** Let the existing water lens and site hover explain the site. | The first owned city exists. If the player moves away, follow the Settler. If founding is illegal, show the actual reason and a legal visible alternative if one exists. |
| Founding opens the city | Mark **Add to queue**. **Choose what the city builds.** A single example can explain “A Worker improves tiles.” Show the production cost and estimate. | A real queue item counts, including a choice made early. Buying outright can leave the queue empty. Keep the prompt if it does. No required Worker. |
| The queue fills | Point at the build name and time. **Production shortens the wait.** Then mark **Leave city** with the Esc key. | The player can add more items, inspect growth or leave. If they leave without a build, rely on **Choose production** to take them back. No separate close task. |
| Research is unset and the map is visible | Mark **Choose research**. In the chart, mark a reachable choice. **Pick a technology.** Show one concrete unlock on hover or focus. | A current research target or valid plan counts, including queued prerequisites. Show the resulting time and a small return cue. If they close without choosing, keep the goal available. |
| A mobile unit is free | Mark the unit badge, then a reachable tile. **Right-click to move.** Offer “Or press M, then click.” Show a short path and remaining moves. | A move to another tile counts. A route can continue over several turns. Auto-explore, Skip Turn and other valid orders release the prompt. Offer the manual gesture later if still useful. |
| A job remains | Outline the existing bottom-right button. **Follow the next action.** On hover or focus, show the outstanding list and explain the count. | The actual pending action decides where the button leads. A click that only opens production, a choice or a unit is navigation. Teach the difference between skipping a unit and ending the turn. |
| The button reads End Turn | **End your turn** · Enter. | Wait for the world turn to advance. If a reminder intervenes, explain its options. Never teach force-end as the normal route. |
| First quiet moment after resolution | Mark the first city's banner. **Your city made progress.** Compare the queue or completed item with last turn. Offer **See why** on food or production. | Fade with the next action. No compulsory visit. If the city is open, show the worked tile and its contribution. If a choice is due, let it go first. |

The next useful cue is the draft meter. **Culture earns your next draft.** Show the real estimate. If no culture is coming in, link to the breakdown. A discovery, combat forecast or Worker action may happen first. Let it.

## 3. The first hand is the key lesson

**Worked example from the playtest.** Cleopatra took The Palace School. Back on the board, Calendar still needed two turns and the next draft needed nine. The player selected the card in Council, chose a Wildcard chair and confirmed. The seal showed five turns. Calendar now needed one turn and the draft needed five. That change is the best explanation of why a chair matters.

| State | Proposed direction | Evidence to show |
| --- | --- | --- |
| The game has dealt a hand | **Choose your first card.** Point to **A card awaits**. Give the pending hand priority on the Statecraft line. | Distinguish the hand that is ready from the cost and estimate for the following one. |
| The hand opens | **Select a card, then Take.** Put this in the existing hand, clear of all faces. | Make selection distinct from taking. For each card show the immediate benefit, trigger or requirement. Leave the upgrade action visible. |
| The player chooses **Take** | For a chair card, **Open Statecraft to play it.** Offer **Open Council** beside the board's Statecraft line. Let the player defer. | Name the card. After another mandatory hand, return to the same unplayed card if still relevant. Avoid a second reminder when the usual End Turn pause fires. |
| Council opens | **Select the card, then a lit chair.** Use light on that card and compatible chairs. Accept drag or click. | Keep the existing rising faces readable. Show a mismatched type, sealed chair or displaced Order at the point of choice. If no chair fits, show what must change and let the player continue. |
| An arrangement is pending | At the existing actions, **Confirm to apply. Revert to undo. Closing also applies changes.** | Compare the current and proposed outcome. Warn about the lock before commitment. An invalid arrangement keeps its real error. Revert returns to placement. |
| The change takes effect | Briefly accent the seal and **one** affected number. Offer **In play** to inspect the source. | Count an accepted placement in the live chairs, including a valid close. If the player is back on the board, show the result there. End the lesson without a completion dialog. |

**How to choose the payoff.** Prefer one changed estimate the player has already seen, such as Calendar or the next draft. Only show a before and after comparison when it describes this action. Otherwise use the actual yield or rule. For a conditional effect show the next trigger, such as “Improve a luxury to earn gold and culture.” For zero eligible tiles, say why. Avoid a generic “+0” or a made-up gain.

### Follow the actual choice

| What happened | Next cue | When to stop |
| --- | --- | --- |
| A Scaler | Place it like an Order. On its current value, name what increases it while seated. | Mark the first real gain in its normal payout or card detail. |
| A Commission | Point to its progress and reward in **Commissions**. **This goal starts now.** | Track from the draft. Show payment at resolution when eligible. No chair prompt. |
| A Charter | Show the unlocked item and the place to research, build or use it. Include any remaining requirement. | End at the unlock. It can still cost time or resources to use. |
| A Boon | Name the one-time result where it lands. | End on the receipt. No chair prompt. |
| **Upgrade decks** | Before commitment, show the lost hand, new draft cost, any culture payment and delay, and government availability. | On acceptance, show the new tier or its progress. If an upgrade is blocked, name the real requirement. A player may still need their first seatable Order lesson later. |
| Government available | Show chair types, which cards move or return, and the effect of adoption on seals. Allow deferral. | After adoption, guide the single Doctrine hand if offered. Explain permanence and **Pass** there. Ordinary Order hands have Take or Upgrade, with a redraw only when available. |
| Player redraws, closes, defers or skips the guide | Re-evaluate the actual hand and the current selection. Keep required decisions reachable from the turn button. | A redraw or dismissal never counts as a pick. Leave an optional reminder for an unplayed card. Never block the game to force a placement. |

## 4. Later lessons

Most of the game needs a good explanation in place. Reserve automatic teaching for a new gesture, a consequential choice or an unfamiliar dependency. Display each row only in the relevant context. Leave the full set available through **? → Guide**.

| First occasion | Show one interaction | Then let the player continue |
| --- | --- | --- |
| Worker with a useful site | Point at an eligible owned tile, show the change, move there and choose an improvement. | Show charges left. Explain a missing technology or ownership at the tile. No need to spend a charge to dismiss help. |
| Second settlement or stressed meter | Compare the site forecast with the top bar. Open the relevant meter for sources and current consequences. | Show one remedy. Explain population and city count separately. |
| Discovery, camp or possible fight | Name the decision in the offer. On a hostile target show forecast, retaliation and terrain before right-click. | Preview suffices. Never require an attack. Explain a siege or capture when it actually happens. |
| First other empire | Open **Diplomacy → Relations** from the contact. Show how to select a leader and read a connection. | Let the player inspect terms under Trade. Keep war, pact and expiry consequences on their buttons. |
| First independent town | Mark its banner. Open **Independent towns**, inspect a quest and compare envoy sources with the current patron. | On the first change, name the source and any patron change. No required envoy placement or quest. |
| First available route | Compare two route candidates or the two travel modes. Show who receives what, hiring cost and when a post matures. | On sending, point to Running and Posts. Preview alone suffices if the player saves the gold. |
| Pantheon, rites and religion | At each actual offer explain who benefits. At the first rite show target, cost and duration. At founding show where to inspect spread. | Keep permanent beliefs, temporary rites and followers distinct. A Prophet or mission gets its own action help when relevant. |
| Renown fills | Compare the person's act, lasting work and legacy. Link the recruit to the unit's actions or the actual reward. | Let the player save the unit for later. Explain individual abilities in the Compendium. |
| First wager progress or bead | Show the goal in the empire panel and its mark on the Abacus. Age I uses score. Later offers ask the player to choose a metric. | Name the actual source, including a direct grant. Show the point bonus. The standings total measures rank. |
| Age V opens | From **Abacus → Great Work**, show one city's funding options, what production pauses and what the empire gains. | Mark the next stage and its boon. Explain how to stop funding. Avoid a forced purchase. |
| Projection becomes available or a rival begins it | Show the city, deadline and effect on friendships. Show what capture interrupts. | Keep the deadline visible as game information. Only mark a rival's city on the map if it is visible to the player. |

## 5. How help behaves

- On the map use a short floating label and one outline. In a 3D room use the room's existing type, material and controls. In Council use chair highlights and the action strip. No separate hover label on the cards and no permanent caption.
- Aim for about 150 words of guided reading through the first 25 turns on the basic path. A concrete action comes first. Put explanations behind **Why?** or on a number. Show one prompt at a time. Keep the map, destination, buttons and existing hovers clear.
- A mandatory offer, age illustration, payout or confirmation takes priority. Pause the old cue, then check the state again. Next, help with the player's current action, then a pending decision, then an optional discovery. If a Worker finishes while a hand opens, save its lesson until the player selects the Worker. Drop stale prompts. Screen changes, panning and zooming must never strand a pointer.
- **Show me** points to a control that exists now. **Why?** opens a short explanation with a full entry. Keep keyboard focus and an explicit route back. Inside a clickable card, put the reference on a separate control. Opening help must never take the card, close Council or apply a pending change.
- Keep **?** concise with Controls, Guide and Compendium. The Guide lists **Now**, then topics. A lesson replay shows its example and offers a live target only if relevant. Put **Skip this game** apart from the primary action. It ends this walkthrough only. Resume unfinished topics next game. Let players change opening guidance, later tips, warnings and suggestions independently. Ordinary game notices remain available.
- Remember preferences and completed lessons locally. Credit accepted local actions and observed facts, including actions done early. On load, use the current board as the starting point. Never replay old tips or count a bot's move. Keep tutorial state out of saves and the simulation.

## 6. Build and review order

1. **Correct the conflicting rules and search results** in the [audit](tutorial-audit-2026-12-26.md). Resolve an entry once and reuse it for the short definition and full page.
2. **Prototype one complete opening** with the three illustrations, city-first path and the first Order. Include the upgrade and chairless paths before sign-off. Keep all advice optional.
3. **Wire first encounters** to the same guide and add links at the decision points. Check the HUD, rooms, keyboard, trackpad, reduced motion and loaded games.
4. **Playtest without coaching.** Watch a newcomer and an experienced strategy player. Give them a normal game and ask them to think aloud. Revise the first point of confusion before adding another lesson.

| Review task | Evidence the design works |
| --- | --- |
| Finish two turns without help from a person | The player can move, feed a queue, set research, find a pending action and explain what changed. |
| Use the first real hand | The player can say when the card works, show the effect or trigger, and explain what an upgrade gives up. Check a chairless hand separately. |
| Find an answer independently | They can trace a yield, find an envoy source, or learn why a chair is locked, and return without losing their selection. |
| Explain victory | They distinguish score, beads and Projection, name conquest, and can find a rival's progress. |
| Recover from interruptions | Test research first, a moved Settler, no legal target, an early ruin, a full Council, Revert, closing Council, deferral, skip, replay and reload. Verify an identical command log produces identical state with help on or off. |
