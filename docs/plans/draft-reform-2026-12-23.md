# Fewer drafts, and Reform (2026-12-23)

The spec of record for the build. The user's words are in `docs/flags.md`,
"Fewer drafts, and Reform (2026-12-23)". If this file and the user's words
disagree, the user's words win.

The interface calls a Reform a **deck upgrade** (the user, 2026-12-26: *"Could we use a
different word than reform, that more obviously means upgrading your card pool?"*). The
code and this file keep "Reform".

## 1. The rules

- When a seat's culture covers the price, the game deals an Order hand, as before.
- All cards of a hand come from one pool, at 60 / 30 / 10 by rarity (section 7).
- The seat gives one of two answers to the hand:
  - **Take** one Order.
  - **Reform**. The seat takes no card and moves to the next tier.
- A Reform does four things:
  - it opens a choice of the next tier's three governments, with their chairs;
  - adopting that government opens a Doctrine offer, as before;
  - the next hand comes from the new tier, and the old tier is not dealt again;
  - the price of a draft moves to the new tier's starting price.
- **Each tier has a price of its own** (`meter.upgradePrice`, the user, 2026-12-26 for
  Tiers III to V and 2026-12-27 for Tiers I and II): 75, 300, 1,200, 4,800 and 12,000
  culture. Up to Tier IV this is five times the first draft of the tier that the seat
  leaves. After the seat presses Reform, its
  culture pool fills toward that price and buys no hand (`PlayerStatecraft.upgrading`).
  When the pool covers the price, the tier opens. The seat cannot stop an upgrade.
  A discount on drafts does not lower the price. A free hand from a card is still
  dealt, from the old tier. If the last age opens before Tier V is paid for, the seat
  stops paying and keeps its culture.
- There is no minimum number of cards before a Reform. The price is the brake.
- A seat's tier may be at most one above its research age (`meter.tiersAboveAge`,
  the user, 2026-12-26). In Age II a seat can Reform to Tier III, but not to Tier IV.

## 2. The price

`round(start × step^tier × (100 + growth × picks) / 100)`, where `picks` is the
number of hands bought in this tier. The numbers are `meter` in
`data/statecraft.json`: `start` 15, `step` 4, `growthPercent` 10.

| Tier | 1st | 2nd | 3rd | 4th | 5th |
|---|---|---|---|---|---|
| 0 | 15 | 17 | 18 | 20 | 21 |
| 1 | 60 | 66 | 72 | 78 | 84 |
| 2 | 240 | 264 | 288 | 312 | 336 |
| 3 | 960 | 1,056 | 1,152 | 1,248 | 1,344 |
| 4 | 3,840 | 4,224 | 4,608 | 4,992 | 5,376 |

Replayed on the culture of three bot games (seeds 11, 42 and 777, 18 seats) with
four cards a tier: winners take about 21 cards and the other seats about 13. They
took 35 to 36 and about 17 to 20. The replay holds culture fixed, so a real game
should land a little lower.

## 3. Readings Claude took

1. **Reform is an answer to a hand**, so there is no new screen and
   the player sees the cards first.
2. **Any hand can be answered with a Reform**, a free one included.
3. **A free hand does not raise the price.** Only a hand bought with culture
   counts as a pick. Every free hand now works the same way; the old "ladder
   draft", which also climbed the ladder, is gone.
4. **Every hand bought counts as a pick**, whatever the answer.
5. **A government tier is now 1 to 4**, the same number as the Order tier it
   opens. It was the draft count 4, 10, 18 or 26.
6. **Tier V.** Reforming out of Tier IV opens Tier V Orders. It brings no
   government and does not raise the price step. Taking a Tier V Order opens the
   last age for everybody, as before. Once the last age is open, every hand
   deals Tier V, and each seat keeps its own tier's price.
7. **When a tier has no cards left**, no hand is dealt and nothing is charged, as
   before. The seat can then Reform from the Council for the price of a draft.
8. **A waiting government is chosen first.** A seat that has not chosen its last
   government cannot Reform again, so no government or Doctrine is lost.

## 4. The interface

- The Order hand's foot has a Reform button before the take button. Its face shows the price change ("Next draft 60, now 17"). Its hover
  text says what is lost and gained.
- After a Reform the government choice opens at once.
- The top bar, the empire panel and the Council show the tier as a Roman
  numeral, as the card faces do.
- The Compendium's text on drafts and governments says the new rule.

## 5. The bots

A bot Reforms once it has bought `reform.cardsPerTier` hands in its tier
(`data/ai.json`, 4). The replay scored 3, 4 and 5 within five points of each
other. Its forecasts of drafts and governments use the same rule.

## 6. Not in this build

- The 20 card rewrites and 9 cuts proposed on 2026-12-23.
- Cards that count Orders held. With fewer drafts they pay less. The Theatre of
  the World asks for 20 Orders held, which now only a leader reaches.

## 7. One pool, and no Pass

Ruled and built on 2026-12-23, after the build above. The user: *"let's simplify,
all 3 cards share the 60% 30% 10% ratio, from either of the two decks + generic
pools."* and *"Pass can be removed"*.

- The pool of a hand is the tier's cards of both decks, the shared cards that name
  either deck, and the generic cards. A leader who holds all six decks has all of
  them in the pool.
- Each card picks a rarity at 60 / 30 / 10, then a card of that rarity evenly. If the
  pool has no card of one rarity, the other two take its share. No card comes twice
  in one hand.
- Pass is gone, and with it the rarer cards that a pass bought. No live card read a
  pass.
- The player can still pay to be dealt a new hand, as before.

Readings Claude took:

1. **The Hospitium** keeps its rule ("The third card in each of your Order hands comes
   from a deck you do not hold"). A reroll follows the rule of that moment.
2. **A Doctrine offer keeps its Pass.** A Doctrine lasts all game and has no Reform to
   answer it with.
3. **In Tier V there is no Reform**, so the only answers to a hand are to take a card
   or to reroll it.
