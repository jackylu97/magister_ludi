# Independent towns (2026-12-23)

Status: **approved and built on `decks` (2026-12-23).** The user's
words are in `docs/flags.md`, "One pass over all six decks (2026-12-23)". Lines
marked *(ruled)* are the user's. The rest is Claude's proposal. All numbers are
first guesses.

## 1. The idea

Some towns on the map belong to no player. You can win their favour, trade with
them, convert them, or take them. Each deck has a reason to care:

| Deck | What it wants from the town |
|---|---|
| Commerce | a trading post |
| Devotion | a mission |
| Magisterial | patronage |
| Dominion | to capture it, or to complete a commission there |

## 2. The towns

1. **Number.** About 1.6 for each player (section 10), placed when the map is made, at least seven hexes from every
   player's start and from each other.
2. **What it holds.** Its own hex and the six around it. It never founds a town and
   its land never grows.
3. **Size.** 4 citizens in the first age, then 7, 10 and 14. The age is the average of the
   players' ages.
4. **Defence.** Walls and two units of its age. The units never leave. It never attacks first.
5. **Borders.** Always open. A met town is on the map for good.
6. **It cannot be bought.** *(ruled)*

## 3. Envoys

An envoy is a tie between you and one town. There is no influence meter. *(ruled)* You get envoys
in three ways:

| Source | How long it lasts |
|---|---|
| Complete the town's quest | for the rest of the game |
| Hold a trading post there | while the post stands |
| The town follows your religion | while it follows |

- Each envoy pays your capital +1 of the town's yield each turn.
- **The player with the most envoys is the patron, and gets the town's unique bonus.**
  If two players are equal, the present patron stays. The first patron needs two envoys.
- Great people give no envoy, and neither do culture or science directly. *(ruled for
  great people)* Quests that ask for a technology or a project cover the rest.

## 4. Quests

1. When you meet a town, it shows you one quest. There is nothing to accept.
2. A quest is yours alone. It is not a race.
3. When you complete it, you get the envoy at once. The next quest comes ten turns later.
4. A quest does not expire. If the goal becomes impossible, the town shows another at once.
5. Two towns never show you the same quest at the same time.

The goals use the counting code of the commissions. Each asks for something that players
do anyway:

| Quest | Shown when |
|---|---|
| Clear the barbarian camp near the town | a camp is within eight hexes |
| Send a trade route to the town | the town is in range |
| Learn a named technology | it is one of the next two columns |
| Complete a named building in any town | you can build it |
| Complete a wonder | one is open to you |
| Complete a city project | always |
| Gain a great person | the roster still has names |
| Improve a luxury you do not have yet | one is on the map you have seen |

## 5. The towns and their bonuses

Six of the first ten rows are left. Section 10 has twenty more. The yield is what each envoy pays. The bonus goes to the patron.

| Town | Yield | The patron's bonus |
|---|---|---|
| Malacca | gold | Your harbours give +4 gold and +3 food. |
| Kilwa | gold | Each different luxury you hold gives +3 gold. |
| Khiva | science | Your trade routes give +3 science. |
| Siena | culture | Your great people's works give +4 culture. |
| Kyoto | culture | You build wonders 20% faster. |
| Toledo | production | Units you train start with +3 strength. |

The user reviewed the first ten on 2026-12-27: *"cut: ragusa malacca chinquetti kyoto echternach and varanasi. Let's add in the new kyoto and malacca"*. So four towns went, and Malacca and Kyoto have new bonuses. The bonuses that went:
- Ragusa: "You may run one more trade route."
- Chinguetti: "Your libraries give +3 science."
- Varanasi: "Your rites last three more turns."
- Echternach: "Your missions give +2 faith."
- Malacca before: "Your harbours give +4 gold." Kyoto before: "Each wonder you hold gives +3 culture."

## 6. War with a town

1. To attack a town, you declare war on that town alone. The others do not mind.
2. You lose your envoys there, and it stops its quests for you.
3. If you do not attack for ten turns, it makes peace. You start again with no envoys.
4. If a player captures it, it is an ordinary captured town, and every player's envoys there end. *(ruled)*
   A trading post or a mission there stays.
5. Barbarians leave these towns alone.

## 7. The interface

- A banner in one neutral colour, with the patron's crest beside the name.
- One sheet for a town: its quest, the envoys of each player, its patron and its bonus.
- One list of all met towns in Foreign courts, so the player never has to search the map.
- A line at the start of the turn when you gain an envoy, or gain or lose a patronage.

## 8. The code

- One extra seat holds all of them, as the barbarian seat holds the camps.
  `realPlayers` leaves it out, so scores, victory and rosters do not change.
- `GameState.independents: { cityId, row, envoys, quests, hostile }[]`. Patronage is
  derived from the envoys and never stored.
- The rows of section 5 are data, in the card effect vocabulary, and join `liveEffects`
  as one more source.
- Quests use the commission goals (`CommissionGoal`), with a new count for each quest.
- The bots take the envoys that their play brings, send a route or a mission when
  one would make them the patron, and attack when their army is far stronger.

## 9. The order of the build

1. The towns: placing, defence, trade, capture, the banner.
2. Envoys, quests, patronage, the sheet and the list.
3. Later, with the cards: commissions that place a strong challenge town with a prize.

## 10. Twenty more towns, and more towns in each game (2026-12-27)

Status: **built on `decks` (2026-12-27).** It replaced the first count in section 2 (one town for each start). Tests: `test/sim/independentTowns.test.ts`.

**The user's words**
- *"I think 1 independent town per civ in the game is too few, it should be around 1.5-1.75x"*
- *"let's have them be similar to a tier 2/3 effect in terms of strength. [...] i dont want too many effects that are X counts as Y. Let's have them be situationally very useful, or generically somewhat strong with some synergy with builds."*
- About the first ten below: *"these are great. Lets add like ten more to the pool, and games choose a random subset of them. Lets have a few generic ones: X buildings gain +2 yields, and a few of the interesting ones from civ 6. How about one that gives +1 production to all coast tiles?"*

**How many towns a game has**
- The number of empires times 1.6, rounded to the nearest whole number. The factor is a rule in `data/independents.json`. Four empires get 6 towns, six get 10 and eight get 13.
- First, each start gets one town, as today. Then the starts take turns, in seat order, until the count is met. A start with no legal site is passed over. If a whole round places nothing, stop.
- The towns come from the sheet at random, as today. No town appears twice in a game.

**The first ten (approved by the user)**

| Id | Town | Envoys pay | Patron bonus (exact text) |
|---|---|---|---|
| `mohenjoDaro` | Mohenjo-Daro | production | All your towns count as having fresh water. |
| `jingdezhen` | Jingdezhen | science | You gain porcelain, a luxury found nowhere on the map. |
| `zurich` | Zürich | production | Your units gain twice as much experience. |
| `bruges` | Bruges | gold | Each turn, you earn interest equal to 2% of your treasury. |
| `palmyra` | Palmyra | faith | Each of your trade routes gives +1 happiness. |
| `lalibela` | Lalibela | faith | Your apostles gain one more charge. |
| `nalanda` | Nalanda | science | Completing a technology gives you one free reroll. |
| `ife` | Ife | culture | Your unique improvements and great-person works give +2 culture. |
| `tlaxcala` | Tlaxcala | culture | Your military units gain +1 movement while you are at war. |
| `valletta` | Valletta | production | Your towns heal twice as fast. They build defensive buildings twice as fast. |

**The second ten (approved by the user: *"these are great. Let's add them in."*)**

| Id | Town | Envoys pay | Patron bonus (exact text) |
|---|---|---|---|
| `antwerp` | Antwerp | gold | Your gold buildings give +2 gold. |
| `bologna` | Bologna | science | Your science buildings give +2 science. |
| `ferrara` | Ferrara | culture | Your culture buildings give +2 culture. |
| `armagh` | Armagh | faith | Your faith buildings give +2 faith. |
| `novgorod` | Novgorod | production | Your production buildings give +2 production. |
| `visby` | Visby | production | Coast tiles you work give +1 production. |
| `kumasi` | Kumasi | gold | Your trade routes to independent towns pay +3 culture and +3 gold. |
| `hattusa` | Hattusa | science | You gain one copy of each strategic resource you can see but do not hold. |
| `akkad` | Akkad | production | Your melee units gain +5 strength when they attack a town. |
| `antananarivo` | Antananarivo | culture | You gain +2 culture for each great person you have gained. |

**Readings**
- *Jingdezhen*: porcelain is a new luxury row that map generation never places. The patron holds one copy. It gives the ordinary happiness of a luxury. Its own effect is +1 culture in each town. The patron may trade it, and a deal ends when the patron loses the copy, as for any resource.
- *Zürich*: every source of experience, rounded down.
- *Bruges*: interest is a line of the empire's gold, as The Money Lenders' is. A treasury below zero earns nothing.
- *Palmyra*: only routes that run now.
- *Lalibela*: an apostle gained while you are the patron has one more charge for good. An older apostle gains nothing.
- *Ife*: worked hexes only. A hex that is both pays once.
- *Tlaxcala*: a war with another empire counts. The barbarians and an independent town do not.
- *Valletta*: it doubles the health a town regains each turn. The production bonus is +100%.
- *The five buildings towns*: a wonder is not counted, as on the cards.
- *Visby*: "coast tiles" means the shallow sea hexes beside land. A lake does not count.
- *Kumasi*: any independent town, not only those you are the patron of. The route's owner is paid.
- *Hattusa*: a strategic resource whose technology you know, and of which you hold no copy. The copy goes when you find your own. You may not trade it.
- *Antananarivo*: every great person gained in the game, those already used included.
- A bonus ends when you stop being the patron, as today.
