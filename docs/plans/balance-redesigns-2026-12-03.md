# Balance redesigns: a second reading of Astra's sheet

This page answers Astra's two documents of 3 December 2026: the audit of eight bot games (48 starts) and the proposal of 91 changes. Both are on branch `codex/bot-impact-evaluation`. Nothing here is built. Every figure for a current card is from the game data on `decks`.

## My reading in short

- **The evidence is good.** The audit is careful and its main findings hold: three cards carry most of the largest economies, the Magisterial deck is far ahead, and one opening card decides too much.
- **The tool is the problem.** About 30 of the 46 proposed nerfs are a cap ("count at most 30", "at most +30%") or a cooldown. You ruled: no caps unless asked, fun before balance, and keep a few broken combinations. A cap also tells the player "your build stops here", which is a plain penalty.
- **Most nerfs have no measurement.** Astra marks each candidate M (measured), A (seen in strong games) or R (rules analysis only). Of the 22 large nerfs, 17 are R or mostly R. I would not cut a card that no game has shown to be a problem.
- **My proposal:** redesign the measured outliers so that they cannot run away by their shape, add two small rules, and leave the rest alone until new games are measured. That is about 10 changes in place of 46 nerfs.

## Why the outliers run away: three patterns

The largest incomes in the audit (108,182 at turn 100, against a target of 800) come from three shapes of card. A redesign changes the shape. A cap leaves the shape and stops it at a number.

**Pattern 1. A number from the whole empire is paid again in every town.**
The card reads one empire figure, such as spare happiness, and pays it to each town. Ten towns pay it ten times. More towns also raise the figure. So the pay grows with the square of the empire.
Cards with this shape: The Kermis, The Festival Calendar, Money at Work, The Barmakids, The Magnaura.

**Pattern 2. A card pays the same currency that feeds its own count.**
Culture buys Orders. A card that pays culture for each Order held buys the next Order sooner, which raises its own pay.
Cards with this shape: The Twelve Tables, The Changing Council, The Encyclopedia, The Boule, The Revised Edition. All five are Magisterial. This is the main reason that deck is ahead.

**Pattern 3. A count that other cards can make larger.**
A card counts "unique luxuries", "wonders completed" or "times a great person acts". Another card then makes copies count as unique, buildings count as wonders, or one person act many times.
Cards with this shape: The Casa da Índia, The National Exhibition, The Symposium, The Changing Council.

## The redesigns

Each row shows the card today, Astra's proposal, and mine. Tiers are the data's bands (T0 to T5).

### Group 1: the measured outliers

| # | Card and what it does today | Astra proposes | I propose | Why |
|---|---|---|---|---|
| R1 | **The Kermis** (Expansionist, T2). "Each town gains +1 food and +1 production for each point of spare happiness." | Count at most 10 spare happiness. | "Each point of spare happiness gives one of your towns +1 food and +1 production. The points are dealt out evenly, starting from your capital." | Pattern 1. Today 40 spare happiness in 10 towns pays 400 food. Dealt out, it pays 40. The pay follows your happiness and not happiness times towns. No cap: more happiness always pays more. If it is now too small, raise it to +2 and +2 for each point. |
| R2 | **The Festival Calendar** (Devotion and Magisterial, T2). "Cities keeping a rite gain +3% culture and +3% faith for each point of spare happiness." | Count at most 30 spare happiness. | "Your spare happiness is dealt out evenly among the towns keeping a rite. Each gains +3% culture and +3% faith for each point it holds." | The same fix as R1, so both happiness cards work one way. One town keeping a rite holds every point and becomes a great festival town. Ten towns hold a tenth each. A real choice, and no cap. |
| R3 | **Money at Work** (Commerce, T4). "Every town gains +1 science for every 20 gold you make each turn." | Each town gains science equal to 5% of its own gold. | Agree with the shape: "Each town gains +1 science for every 10 gold it makes." | Pattern 1. Astra's fix is a redesign, not a cap, and it is right. At 1 for 20 a town's own gold pays little for a T4 rare card, so I start at 1 for 10. |
| R4 | **The Twelve Tables** (Magisterial, T0). "Your capital gains +2 production and +2 culture for each card you have seated." | +1 production and +1 culture for each. | "Your capital gains +3 production for each card you have seated." | Pattern 2. All six bots offered it took it, and all six finished in the top group. Halving both numbers keeps the loop. Taking the culture out breaks the loop and leaves a strong opening card for building. |
| R5 | **The Casa da Índia** (Commerce, T4). Extra copies of a luxury pay their benefits again, and they also raise every count of "unique luxuries" on other cards. | Copies pay their own benefits. Counts of unique luxuries count each kind once. | Agree. | Pattern 3. A rule fix with no cap. |

### Group 2: one rule for the Magisterial deck

| # | Card and what it does today | Astra proposes | I propose | Why |
|---|---|---|---|---|
| R6 | **The Changing Council** (T3). "Each Order you seat while this is active adds +2 culture and +2 production in your capital. Orders are locked for two turns." | Pay only the first seating of each Order. | Agree, and change the pay: "+2 production and +2 science in your capital for each different Order you seat while this is active." | Patterns 2 and 3. Today the best play is to move the same cards between chairs every two turns. That is a chore, not a choice. |
| R7 | **The Encyclopedia** (T1). Starts at +3 science and +3 culture. Each Order gained, wonder completed or commission met adds +3 of each. | Cap at +30 of each. | "Starts at +4 science. Each Order gained, wonder completed or commission met adds +4 science." | Pattern 2. Science only, and no cap. |
| R8 | **The Boule** (T3). Every seated Order adds +2% science and +2% culture in every town. | Cap at +20% each. | "Every seated Order adds +3% science." | Pattern 2. One yield, a larger number, no cap. |
| R9 | **The Revised Edition** (T2). Each reroll banks +2 culture and +2 gold. Faith rerolls cost less. | Cap at +30 of each. | "Each reroll banks +3 gold." The faith clause stays. | Pattern 2. |

The rule behind R4 and R6 to R9: **a Magisterial card that counts Orders does not pay culture.** The deck still makes culture from its culture buildings (The Choregia: culture buildings give +3 culture and +2 renown each), its wonders (The Seven Sights: +3% science and culture for each wonder) and Garden Cities (Monument towns gain culture for worked hexes).

### Group 3: two small rules and three card texts

| # | Today | Astra proposes | I propose | Why |
|---|---|---|---|---|
| R10 | **Doubling.** The Arthashastra (Doctrine, stage 4: one more Wildcard chair, and the card in it counts twice), The Privy Council (T4: cards in Wildcard chairs pay their yields twice) and The Builders' Lodge (T1: doubles what Orders add to buildings) can land on one card. | The Arthashastra gives +50% to flat yields only. The Privy Council and The Builders' Lodge give +50%. | Keep all three as they are. Add one rule: **a card never counts more than twice.** | Doubling a card is one of the best build-around effects in the game. Three half-doublers are three dull cards. The danger is only where they multiply each other. I have not checked if they do today; the builder checks first. |
| R11 | **The National Exhibition** (Scientific and Magisterial, T3). Completing an empire building counts as completing a wonder for cards. | Only the first copy of each kind of empire building counts. | Agree. Then leave these two alone: The Lodge Books (T2: each completed wonder finishes your current technology) and The Unveiling (T1: each completed wonder deals a free Order hand). | Pattern 3. Astra wants The Lodge Books cut to 40% of a technology, and The Unveiling on a cooldown. With the Exhibition fixed, a wonder is a real cost each time, and a whole technology or a free hand is a fair and exciting prize. |
| R12 | **The Symposium** (Magisterial, T2). "Each time one of your great people acts, you are dealt a free Order hand." | A cooldown of five turns, shared with The Unveiling. | "The first time each of your great people acts, you are dealt a free Order hand." | Pattern 3. A person with several actions deals one hand. No timer to track. |
| R13 | **Veteran Colonies** (Expansionist, T2). Retiring a military unit in a town gives two citizens and a lasting +4 food and production for each rank. | Only Veteran or Elite units, and three retirements for each town. | Only units with a rank. No limit for each town. | Today the best play is to train the cheapest unit and retire it at once. That is the fault. A unit that earned a rank in battle is a real cost. |

## What I would leave alone

**Until a game shows a problem.** These nerfs in Astra's sheet rest on rules analysis only:

- Scutage (Doctrine, stage 18: Orders you hold but have not seated pay half their flat yields, and you lose one Wildcard chair).
- The Doctorate (T3: gaining a Great Scholar grants eight turns of culture).
- The Kitabkhana (Doctrine, stage 26: spending a great person grants 200 renown for each age reached).
- The Mural Crown (T3: each great person gained pays 200 science and culture for each Great General gained this game).
- All the caps on percentages in the small nerfs (The Book of Life, Names in Stone, World Church, The Seven Sights and the Great Work bonuses).
- The three leader nerfs (Lorenzo, Sejong, Justinian). Astra also holds these.

**On purpose.** These are the broken combinations I would keep:

- **The Arthashastra** doubling one whole card from early in the game.
- **The Lodge Books** with a wonder economy.
- **The Companion Cavalry** (Dominion, T4: a unit that kills moves and attacks again). Astra proposes one more attack each turn. A chain of kills is the reason to take the card.
- **The Garden of Epicurus** (Scientific, T3: the bonus from spare happiness has no upper limit) and **The Sovereign Writ** (Expansionist, T3: the same for spare authority). Astra proposes a higher ceiling in place of none. "No limit" is the whole card.

**After R1 and R2 are measured.** In the largest game, spare happiness reached 247. Most of it came from four sources that pay for each building: Notre Dame (+1 happiness for each building that supplies faith), Jade (production buildings gain +1 happiness from the third age), Circus Maximus (+1 for each military building) and the belief The Quiet Hours. Astra proposes "the first three buildings in each town" on all four. With R1 and R2, 247 spare happiness is worth 247 food, not 64% of an empire's income, so these sources may need no change. One cause is worth a look later: Jade puts faith on production buildings, so Notre Dame then counts them too. That follows your rule of 28 October that a building supplies a yield when a card or luxury makes it pay that yield.

**Two more cards with pattern 1, not yet measured as a problem:**

- The Barmakids (Doctrine, stage 10: each great person gained gives every town +1 food and +1 production).
- The Magnaura (Doctrine, stage 10: every town gains +2 science for each seated civic Order).

If the next games show them at the top, the fix is the same as R1: deal the points out, or pay them in the capital.

## The buffs

Astra proposes 32 small buffs and 13 large ones. Numbers are cheap to change, so I would take most of the first nine (SB01 to SB06, SB09, SB10, SB16) with two notes.

1. **Four of them add a second effect to a card with one effect.** Our card rules say one effect for each card, and the bots' own figures showed cards with one effect paid more. I would raise the number the card has:
   - Common Festivals (T1: +1 happiness in each town). Astra adds +1 culture in each town. Mine: +2 happiness in each town.
   - Local Clerks (T2: +3 authority). Astra: +4 authority and +2 culture in the capital. Mine: +5 authority.
   - The Almanac (T1: Library towns gain +2 production). Astra adds +1 science. Mine: +3 production.
   - First Rites (T1: Shrine towns gain +2 faith). Astra adds +1 culture. Here I agree with Astra: Devotion has little early culture, and this is the simplest place to give it.
2. **Hold every buff that pays for each town or for land** until the bots' overexpansion is fixed. In the audit Pachacuti reached 13 towns with happiness and authority below zero. These would pay for more of that: Pachacuti's road ability (LB01), the government Priest-King at +2 science and +2 faith for each town (LB03), and the two land commissions (LB05, LB06).

Of the large buffs I would take these as written:

- The Dikes, Nezahualcoyotl's ability (LB02): Farms gain science with a Granary, not only with an Aqueduct.
- The Sum of Knowledge (LB07): the commission asks for the technologies of the first three ages only.
- The Anointing (LB08): a new goal and reward, because today it repeats an earlier card.
- The Host Restored (LB10): four towns keeping rites, not eight.
- The Orrery (LB12): no mountain condition.
- Hanging Gardens (LB13): the Farm food reaches the whole empire.

## How I would run it

1. **First:** R1 to R5. These are the five measured problems. Astra runs the same eight maps again and compares.
2. **Second:** R6 to R13 with the first nine buffs.
3. **Then measure before any more cuts.** The numbers to watch are the ones Astra names: the middle and the weakest quarter of economies at turns 80 and 100, and the turn of the first win. Three of eight games ended before turn 100. The target is Alchemy near turn 140.

## Questions for you

1. **R1 and R2, "dealt out".** Do you like spare happiness dealt out among towns, or do you prefer the simpler "in your capital only" for The Kermis?
2. **R4.** Is The Twelve Tables without culture acceptable, or do you want Astra's halving?
3. **The Magisterial rule.** A card that counts Orders does not pay culture. Agreed as a rule for this deck?
4. **Who builds.** These are card rows and two small rules. I can build them on `decks`, or Astra can take this page as the list.
