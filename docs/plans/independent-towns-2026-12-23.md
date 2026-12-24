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

1. **Number.** One for each player, placed when the map is made, at least seven hexes from every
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

Ten rows to start, so games differ. The yield is what each envoy pays. The bonus goes to the patron.

| Town | Yield | The patron's bonus |
|---|---|---|
| Ragusa | gold | You may run one more trade route. |
| Malacca | gold | Your harbours give +4 gold. |
| Kilwa | gold | Each different luxury you hold gives +3 gold. |
| Chinguetti | science | Your libraries give +3 science. |
| Khiva | science | Your trade routes give +3 science. |
| Siena | culture | Your great people's works give +4 culture. |
| Kyoto | culture | Each wonder you hold gives +3 culture. |
| Varanasi | faith | Your rites last three more turns. |
| Echternach | faith | Your missions give +2 faith. |
| Toledo | production | Units you train start with +3 strength. |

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
