# Card design

**In use since 2026-12-23, and still open to change.** This document says how we design Orders and Doctrines, and why. It joins two things: the user's rulings, and what we learned from other games. It replaces the general design rules in the documents listed in section 13.

How to read the marks:

- **(ruled)**: the user decided it. The user's words are in `docs/flags.md`.
- **(proposed)**: Claude recommends it. The user has not decided. Section 12 lists the open questions.
- No mark: a lesson from another game, or a fact about our code.

What this document does not hold:

- the text of each card: `docs/decks/<deck>.md`, `data/decks/*.json` and `data/smallSet.json`;
- what each deck and each pair of decks is for: `docs/decks/deck-design.md`;
- the price of a draft and the rules of Reform: `docs/plans/draft-reform-2026-12-23.md`.

---

## 1. The short version

**The goal.** By the end of a game, the player's empire does one or two odd things very well, and everything else fairly well. *(ruled)* The player did not plan it on turn 1, and can name the three or four cards that did it.

The goal has two halves, and the cards divide the work. Payoffs make the one or two odd things. Plain commons do "everything else fairly well". So a plain card is not a failed payoff.

1. **An uncommon or a rare must change what the player does next.** If the answer to "what do I do next turn because I hold this?" is "nothing", the card is only a number. A common may be only a number.
2. **A strong card asks for a direction.** It should be very good for one empire and poor for another.
3. **A payoff reads the map, not another card.** The player can build towards the map. The player cannot build towards a card that may never come.
4. **One effect, at most one condition, one line.** *(ruled)*
5. **Builds compete.** To go far into one build, the player gives up another. *(ruled)*
6. **Commons support a build. Uncommons point to it. Rares break the rules.** *(ruled for now)*
7. **The shape of a card stops it running away, not a cap.** *(ruled: no caps unless the user asks)*
8. **Fun comes before balance.** Keep strong combinations that are hard to assemble. *(ruled)*

## 2. What we take from other games

| Game | What it does | What we take | What we leave |
|---|---|---|---|
| **Balatro** | Every joker reads the same few things: hands, suits, ranks, chips, money. Five joker slots. | A short list of common objects that all cards read. Few chairs, so each seat is a choice. | Selling cards. A replaced Order stays in the collection. |
| **Slay the Spire** | Set-up cards work alone. Payoff cards reward commitment. Rewards roll a rarity first, then a card. | The same two roles, and the same roll. | Several copies of a card. An Order is held once, so a repeat is a dead card. |
| **Magic (draft sets)** | Commons support each strategy. Uncommons tell the drafter what a strategy wants. | The jobs of the three rarities (section 5). | Weak cards on purpose. |
| **Hearthstone Battlegrounds** | Spend now, or pay to reach a stronger tier. Rare minions double a whole category. | Reform. A few doublers. | Fewer tribes in each lobby. *(declined)* |
| **Teamfight Tactics** | One unit counts for two plans, so a player can change direction. | Bridge cards that serve two builds. | Labels that exist only to be counted. *(declined)* |
| **Hades** | A duo boon appears only when the player holds both gods. | A payoff should be useful when it is dealt. | Hiding cards until the player qualifies. Not needed if payoffs read the map. |
| **Against the Storm** | Each year, pick one large bonus that answers what the town already has. | A pick should answer the map of this game. | |
| **Monster Train** | Two clans in a run. They meet through general keywords. | Two decks meet through common objects, not through cards made for one pair. | |
| **Civilization IV** | Upkeep grows with the number of cities, which stopped the strategy of many tiny cities. | More of a thing must have a price. | |
| **Civilization V and VI** | Tradition gives its free aqueducts to the first four cities only. Rationalism asks for large or well placed cities. | Payoffs with a direction (section 3). | Percentage cards that every player must take. |
| **War factions in many games** | Players remember rules that break and things taken from an enemy. They treat percentages as compulsory. | Rule-breaking payoffs. Kills and captures that pay a currency. | Stacked combat percentages. |

Five lessons come from designers and not from one game:

- **Sid Meier: a choice is interesting when it has a trade-off and depends on the situation.** If players always choose A, remove the choice or give a reason to refuse A.
- **Soren Johnson: players will optimise the fun out of a game.** If one plan is best in every situation, the other plans are not choices. If a dull action pays, players will repeat it.
- **Mark Rosewater: a good card is simple to read and deep to use.** A new player sees what it does. An expert sees when to play it.
- **David Sirlin: remove options that nobody should take,** and avoid a long ending after the winner is clear.
- **Ernest Adams: a gain that makes the next gain easier will snowball.** This helps a game to end, but it must not start too early.

## 3. One card

### Four tests

| Test | Passes | Fails |
|---|---|---|
| **It changes what you do.** | The Estate Lands: improving a luxury hex claims the unowned hexes beside it. You choose a new hex for your worker. | The Hearth Tax: every town gains +2 gold. You do nothing new. |
| **It makes a promise you can chase.** | The World's Fair: trade with four empires, and routes to other empires then pay twice as much. | A bonus that is complete when you take it. |
| **You can see it pay.** | Songs of the Fallen: killing or losing a unit grants science and culture. It fires at one place, at one moment. | A percentage of an empire total. |
| **It is hard to choose.** | You want two of the three cards in the hand. | One card is always right. |

A common may be a plain number in any tier. *(ruled)* Such a card does not need to pass the four tests. An uncommon or a rare does.

### Payoffs with a direction

The most common fault in our strong cards is that they pay every empire. "Pays twice" with no condition is a bigger number, not a plan. These are the ways to give a payoff a direction. The rewritten cards are proposals and are not built.

| Way | Example in another game | A card of ours |
|---|---|---|
| **Ask for a size** | Rationalism (Civilization VI) asks for large cities | The Universitas (built): science buildings pay twice in towns of twelve or more citizens, and half in smaller towns |
| **Limit it to a few towns** | Tradition (Civilization V): the first four cities | The Lustrum. Today: your towns count as having twice their citizens for your cards. Proposed: only while you hold six or fewer towns |
| **Pay one place, not all places** | Civilization IV's cultural victory needs three great cities, not a total | The Arte di Calimala. Today: gold buildings count twice for your cards. Proposed: three times, in the town with the most |
| **Reward depth or variety, not both** | Balatro: one hand type played well | The Latifundia. Today: improved luxury hexes pay twice. Proposed: hexes of the luxury you have most of pay three times |
| **Take something away** | Ectoplasm (Slay the Spire): more energy, but no more gold | The Sea Ban (built): domestic routes pay twice, and you cannot send routes to other empires |
| **Double one kind of act** | Brann (Battlegrounds): one kind of effect fires twice | The Double Entry (built): cards that pay when you buy something pay twice |

### Challenging is not the same as difficult to pair

A card can be hard to use in two ways:

- **Hard to pair:** it needs another card. The draft decides, so the player can only hope. Avoid this.
- **Hard to earn:** it needs a certain kind of empire. The player decides, by where they settle and what they build. Prefer this.

So put the difficulty in the map and in the player's choices. Keep the text simple.

### Text

- One effect, and at most one condition, in one line. *(ruled)*
- No two narrow facts in one condition. "Garrisoned towns with a Monument beside a river" almost never happens.
- A card never names another card. *(ruled)*
- A common or uncommon Order has no drawback. A rare or a Doctrine may have one. *(ruled)* A condition is not a drawback.
- Do not read how long a thing has stood. *(ruled)*
- Write "+X% production toward" or "your gold buys X% more". Never write "costs X% less", because discounts stack. *(ruled)*
- Write "gain a unit", not "train a unit", so that every source counts. *(ruled)*
- A clever text is a cost. The Colleganza (each of your trade routes counts as a gold building of its origin town) needs a second reading. Keep such cards few and late.

### Attention

| | Small effect | Large effect |
|---|---|---|
| **Little attention** | Support | The best cards |
| **Much attention** | Cut it | Good for a rare, if the attention is the fun part |

- Reward a thing the player already does, or add one new choice. Do not add a chore.
- A unit is expensive, because it needs orders every turn. Prefer one good unit, or a payment.
- The game must show every count that a card uses. The player must never keep the count.
- If the best play is to repeat something dull, change the card. If the loop is a fun way to play, keep it: the user wants to support a player who feeds units to die. *(ruled)*

### Name and theme

- Use a real institution or practice, from any part of the world. The card does what that institution did.
- Put it in the tier of its era.
- No sea building or sea card in an inland town. Do not lean on farm cards. *(ruled)*

## 4. Builds

### Tension

A deck has about four builds. *(ruled)* Each build answers one of these questions in a different way from the other three:

1. Where does production go?
2. How many towns, and how large?
3. Which hexes do I want?
4. Do I save or spend?
5. Whom do I trade with or fight?

If two builds answer all five in the same way, a player can do both, and they are one build. Johnson's example is Civilization's many tiny cities: they won because each city paid a bonus and no city had a price.

The builds of all six decks, and what each gives up, are in `docs/plans/builds-2026-12-23.md`. They wait for the user's approval.

Tension must not make dead cards. Two builds may compete for production, but a card from one must still do something in the other.

### Synergy comes from common objects

A card reads a thing that every empire has. *(ruled)* The list:

improved hexes · great-person works · buildings by category · towns and citizens · units and ranks · purchases · trade routes · technologies · drafting · charters and commissions · religion · wonders

Three rules keep the decks different. *(proposed)*

1. A deck differs in what it does with an object, not in owning the object. Commerce pays gold on a luxury hex and Devotion pays faith on the same hex, so the two cards meet there.
2. Each deck keeps one or two private objects for its best payoffs. Commerce has trading posts and the treasury.
3. A card reads a common object unless it is one of those payoffs.

### Roles in a build

| Role | What it does | Example |
|---|---|---|
| **Supply** | makes more of the thing | The Estate Lands claims land beside a luxury |
| **Widen** | the thing pays something new | Salt Tithes: +2 gold and +2 science for each different luxury you have improved |
| **Act** | a choice or a moment about the thing | The Colonists: a town of six or more may spend a citizen to raise a settler |
| **Payoff** | rewards going far | The Latifundia, above |

- A supply card must be useful alone.
- A payoff needs at least three ways to raise what it reads. The map, a building and a normal order count as ways. Cards are not the only ones.
- A bridge card serves two builds. Give each build one or two.
- No build may depend on one card.

### What a payment can be

- A deck owns what it asks for. The payment can be anything. *(ruled)* No more than about a third of a deck's cards pay its own yield.
- Every deck needs a way to science, culture and production.
- In every tier, some cards must be good at peace. A war card must be strong enough to hold its chair until the war.

## 5. The draft

### How a hand is dealt

The user simplified the deal on 2026-12-23. *(ruled, built)*

- All cards that a player can be dealt in a tier are in one pool: both decks, the cards that they share, and the cards of no deck.
- Each of the three cards rolls a rarity first: 60 common, 30 uncommon, 10 rare. It then picks evenly among the cards of that rarity.
- If the pool has no card of a rarity, the other rarities take its share.
- A Reform closes the old tier for good.

The code is `drawOrderOptions` in `src/sim/statecraft/draft.ts`.

At four hands a tier, a player sees 12 cards. About 4 of them come from each deck. A hand can miss one of the decks.

**The chance of one card in one draw is the odds of its rarity, divided by the number of cards of that rarity in the pool.** So to cut rares does not make rares appear less often. It makes the same rares repeat. To add commons gives a player more variety.

### The size of a pool

The pool should look like the odds, with more commons and uncommons than now. *(ruled)* The exact numbers are proposed:

| Tier | Common / uncommon / rare, for one deck | A build gets |
|---|---|---|
| 0 to II | near 60 / 30 / 10; not yet reviewed | |
| III | 10 / 6 / 2 | two or three commons, one or two uncommons |
| IV | 6 / 4 / 2 | one or two commons, one uncommon |

- Count the whole pool of a pair of decks, with its shared cards and the cards of no deck.
- More cards give more variety between games, but each card is seen less often. With 10 / 6 / 2 in each deck and about ten shared or general cards, a player who buys four hands sees a given common in about one game in four, and a given uncommon or rare in about one game in six.
- So the player cannot wait for one card. A build must work with any two or three of its cards.
- In Slay the Spire a small pool of commons is fine, because a second copy helps. Ours must hold more different commons.

### The job of each rarity *(ruled for now)*

| Rarity | Job | Test |
|---|---|---|
| **Common** | Support a build, and work without it. A plain number is fine. | Would a player outside the build ever take it? |
| **Uncommon** | Point to a build and reward it | Does it tell the player what to do next? |
| **Rare** | Break a rule, or double one kind of thing | Does the player change the plan because of it? |

### The job of each tier

| Tier | Job |
|---|---|
| **0** | Plain yields on things the player already has. *(ruled)* One card in most hands should also suggest a direction. |
| **I and II** | Start builds: supply, widen and act cards. No card that adds a percentage to yields. *(ruled)* |
| **III** | Payoffs arrive. Each build must work without Tier IV, because some players never reach it. |
| **IV** | The largest payoffs and the rule-breakers. |

- A card must not need a building or a route that the tier does not have yet.
- A Reform ends the old tier, so a later tier may repeat an early job with a larger number. Two cards with one job in the same tier are still a fault.

### Keeping late hands interesting

The deal stays random. The user declined a rule that makes the third card uncommon or rare: *"i like keeping it to random chance for now"*. A playtest will show whether late hands are dull. Three rules help, and the user agreed to all three: *(ruled)*

1. **A plain number counts something of yours.** "Gold buildings provide +4 production" is large for one player and small for another, so the player still compares. "Every town gains +5 gold" is the same for everyone. Late commons use the first form.
2. **A tier's plain commons cover different needs.** Spread them over food, production, gold, science, culture, faith and happiness. A good late hand then asks: do I go further, or do I repair what is weak?
3. **Reform is the way out.** If the hands of a tier no longer help, the player should want to Reform. Tier IV has no next tier, so watch the late hands there first.

### Take or Reform

A game should have about 20 drafts. *(ruled)* Pass is removed, so a hand has two answers: Take or Reform. *(ruled, built)* Every hand should make the player think about both. If a player always Reforms at once, the cards of that tier are too weak, or the next price is too low.

## 6. Power

### Shapes that run away

The bot audit of 2026-12-03 found three shapes behind the largest economies. A cap hides the fault. A new shape repairs it.

| Shape | Example | Repair |
|---|---|---|
| **A number from the whole empire, paid again in every town.** The pay grows with the square of the empire. | The Provincial Assemblies: every town gains +1 science and +1 culture for every two towns you hold | Pay one place, or pay each town for its own things. Proposed: towns of 9 or fewer citizens gain +4 science and +4 culture |
| **A card that pays the currency it counts.** | The Elders' Council: +1 science and +1 culture for each Order you hold. Culture buys Orders | Pay a different currency |
| **A count that other cards can multiply.** | Treating copies as different luxuries, or buildings as wonders | Keep the "counts as" cards few, rare and in one tier |

### Late yields

The user finds the late game too strong, and the payoffs too easy to reach. *(the user, 2026-12-23)* Use these tools in this order:

1. Give the payoff a direction, so a player reaches one or two and not five.
2. Make unconditional doublers rare, by adding commons to their pool.
3. Pay one place and not every town.
4. Only then make a number smaller.

An engine may be uncapped late in the game. *(ruled)*

### Sizing a card

- Compare a new card with the cards already in the chairs, not with zero.
- The economy grows about three to four times in each tier, so a number must be written for its tier.
- Culture buys drafts. Early culture is worth about three times its face value.
- A one-time payment must equal about 10 to 15 turns of a normal card, or nobody notices it.
- Shape comes first. A number is a first guess. *(ruled)*
- `.claude/skills/card-design/references/power-bar.md` holds measured tables. They were made before the Reform rule and the small set, so use them only for the rough size.

## 7. Making a card feel good

- A payment that finishes something is worth more than a number: "The Granary is done, 3 turns early".
- Each card shows a running total of what it has paid. *(ruled)*
- A one-time payment must be visible, at the place where it happens. *(ruled)*
- A hand shows no yield estimate. An estimate would push players to take the largest number.

Rosewater describes three kinds of player. A tier should have something for each: a **large moment** (Timmy), a **strange tool** (Johnny), and a **strong, plain card** (Spike).

## 8. Doctrines and other kinds

**A Doctrine** is permanent and takes no chair. The user's test: *"they should be powerful enough that you build your game around them"*. A good one is one of three kinds: *(ruled)*

1. somewhat strong, and it helps many of the deck's builds;
2. fairly strong, but the player must play into it;
3. it breaks a rule, and interesting combinations follow.

A small convenience is too weak. A broken rule with no use gives no direction.

The user added a direction on 2026-12-24: *(ruled)*
- A Doctrine should define a build by breaking a rule, or at least commit the player to one direction. It may ask for a condition to do this.
- A few Doctrines may be strong and general. Most should be pointed.
- A drawback is allowed. Only a minority of Doctrines should have one.
- A Doctrine that only adds a yield for each of something is weak and boring, even if the number is good. (The user, on The Academy of Gondishapur.)

| Kind | Rule |
|---|---|
| **Commission** | A goal that pays once met. It belongs to one player and is never a race. *(ruled)* The goal must be reachable in its tier. |
| **Charter** | Opens a technology, a building or a unit. Scientific has the most. *(ruled)* |
| **Scaler** | Gains each time something happens while it is seated. A lost war does not shrink it. |
| **Levy** | A town spends a citizen for something. |
| **Shared card** | Belongs to two decks. It must be useful to a seat that holds only one, because the game deals it to both. |

Start with what the Order pays or does. A Military Order can also reward a
decision about recruitment, defence, scouting, logistics, territory or foreign
policy. A garrison can earn science, for example. Keep some Civic and Economic
rewards for these same strategies so that several governments can support them.
Check the choices each pair of decks has at each tier. See the
[approved Order review](plans/military-order-proposal.md) for the exceptions.

## 9. How to propose cards

1. Name the build, its side, and the gap in that tier's pool.
2. Count the pool by tier and rarity, before and after.
3. Write the card. Check it against section 10.
4. Show today and proposed side by side. Always give the text beside the name. *(ruled)* For a cut, show the text that is lost.
5. Say which cards need a new rule in the code. A new shape is the user's decision.
6. Do not build until the user agrees.

An example of one entry:

> **The Paiza** (Commerce, Tier III, common, Military). "Your trade routes of 12 or more hexes pay +6 gold and +4 science." **Build:** trading posts, long routes. **What the player does:** sends a caravan to a far town. **Gives up:** a short, safe route. **Without the build:** any seat with one far neighbour gets something.

## 10. Checklist

**The card**
- [ ] The player does something different because of it, or it is a common that supports.
- [ ] One effect, at most one condition, one line, no second reading.
- [ ] Its difficulty is in the map or in a choice, not in another card.
- [ ] It works at its tier: the buildings, routes and technologies exist.
- [ ] It is not one of the three runaway shapes.
- [ ] No discount, no time counter, no card name, no chore.
- [ ] No other card in the tier does the same job.

**The tier**
- [ ] The pool has enough commons, so that none repeats too often.
- [ ] Each build has two or three commons and at least one uncommon in Tier III.
- [ ] Each late plain common counts something of the player's, and the plain commons cover different yields.
- [ ] Two builds of one deck compete for something.
- [ ] There is something for peace, and something for each kind of chair.
- [ ] There are routes to science, culture and production.

## 11. How we learn if it works

- **Playtest, not bot games, for questions of fun.** *(ruled)*
- In a playtest, mark each hand **torn**, **obvious** or **don't care**. Many "obvious" hands mean that one card is too strong or the others have no direction. Many "don't care" hands mean that the cards are too alike.
- At the end, ask the player to name the three cards that made the game. If they cannot, the cards are too small.
- Slay the Spire's team watched two numbers above all: how often players take a card when offered, and how often it is in a winning deck. Our saves replay the whole game, so a small tool could read both. *(proposed)*
- Their other lesson: data does not say how a card feels. Ask as well.

## 12. Settled, changed and open

**Settled. Do not propose again:** labels that exist only to be counted; fewer builds dealt in each game; levels on cards; discounts; caps as the first repair; percentages of combat strength; percentage yield cards before Tier III.

**Old rules this draft changes:**

| Old rule | New rule | Why |
|---|---|---|
| A payoff needs three *cards* that raise what it reads | Three *ways*: map, buildings, orders or cards | A player now sees only 4 or 5 cards of a deck in a tier |
| Themes that all push one way (October) | Four builds that compete (December) | The user's later ruling |
| Merge two cards with one job in any tier | Only inside one tier | A Reform ends the old tier |
| About a quarter support, half engine, a quarter payoffs | A job for each rarity, and late commons may be plain | The rarity roll decides what a player sees |

**Answered by the user, 2026-12-23:** the goal (one or two odd things very well, everything else fairly well); the jobs of the rarities, for now, with perhaps more commons and uncommons; a late common may be a plain number; The Money Lenders stays as it is (4% interest on your treasury each turn).

**Open:**

1. The builds of the six decks.

## 13. What this replaces

| Document | State now |
|---|---|
| `docs/plans/card-synergy-research.md` | Replaced. Kept as the record of the first research and its sources. |
| `docs/plans/deck-midgame-changes.md` | Replaced. Kept as a record. |
| `docs/decks/deck-design.md` | Its general card rules are replaced. Its sections on each deck and each pair of decks still hold. |
| `docs/plans/deck-simplification-2026-11-10.md` | Its "Rules of the pass" are replaced. The rest is a build record. |
| `docs/six-decks-first-cut.md` | Its card conventions are replaced. It was already an old catalogue. |
| `.claude/skills/card-design/` | Updated on 2026-12-23. It sends the reader here for the design rules, and keeps the working process: sheets, passes, Doctrines, types and builds. |

`docs/plans/warmonger-research.md` stays. It is research about Dominion, not a set of card rules.

## 14. Sources

**Read for this project**
- [Soren Johnson, "Water Finds a Crack"](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/)
- [Mark Rosewater, "Lenticular Design"](https://magic.wizards.com/en/news/making-magic/lenticular-design-2014-03-31) and ["Timmy, Johnny, and Spike"](https://magic.wizards.com/en/news/making-magic/timmy-johnny-and-spike-2013-12-03)
- [David Sirlin, "Viable Options"](https://www.sirlin.net/articles/balancing-multiplayer-games-part-2-viable-options)
- [Ernest Adams, "Positive Feedback"](https://www.gamedeveloper.com/design/designer-s-notebook-positive-feedback)
- [How Slay the Spire's developers use data](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder), an interview
- Sid Meier, "Interesting Decisions": [a report of the talk](https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions) and one listener's notes, not the talk itself

**Seen only in search results or on fan pages**
- [Slay the Spire card rewards](https://slaythespire.wiki.gg/wiki/Cards): 60 / 37 / 3 in normal fights
- [Magic's design skeleton](https://magic.wizards.com/en/news/making-magic/nuts-bolts-13-design-skeleton-revisited-2021-03-22), and [a fan primer](https://www.mtgsalvation.com/forums/magic-fundamentals/custom-card-creation/597944-primer-set-skeletons?comment=1) on uncommons as cards to build around
- [Civilization IV's victories](https://civilization.fandom.com/wiki/Victory_(Civ4)), [Civilization V's rules](https://well-of-souls.com/civ/civ5_systems.html), and [a forum thread on Rationalism](https://forums.civfanatics.com/threads/rationalism-policy-rework-idea.663464)
- LocalThunk's guidelines for Balatro's jokers (2024), read through a search summary

**From memory, not checked:** Ectoplasm, Reform's likeness to the tavern tiers of Battlegrounds, Monster Train, and the contents of a Magic pack.

The sources for Teamfight Tactics, Battlegrounds, Hades and Against the Storm are in `docs/plans/card-synergy-research.md`. The sources for the war factions are in `docs/plans/warmonger-research.md`.
