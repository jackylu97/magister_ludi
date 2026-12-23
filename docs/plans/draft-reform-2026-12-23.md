# Fewer drafts, and Reform (2026-12-23)

The spec of record for the build. The user's words are in `docs/flags.md`,
"Fewer drafts, and Reform (2026-12-23)". If this file and the user's words
disagree, the user's words win.

## 1. The rules

- When a seat's culture covers the price, the game deals an Order hand, as before.
- The seat gives one of three answers to the hand:
  - **Take** one Order.
  - **Pass**. Rarer cards become more likely, as before.
  - **Reform**. The seat takes no card and moves to the next tier.
- A Reform does four things:
  - it opens a choice of the next tier's three governments, with their chairs;
  - adopting that government opens a Doctrine offer, as before;
  - the next hand comes from the new tier, and the old tier is not dealt again;
  - the price of a draft moves to the new tier's starting price.
- There is no minimum number of cards before a Reform. The price is the brake.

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

1. **Reform is an answer to a hand**, beside Pass, so there is no new screen and
   the player sees the cards first.
2. **Any hand can be answered with a Reform**, a free one included.
3. **A free hand does not raise the price.** Only a hand bought with culture
   counts as a pick. Every free hand now works the same way; the old "ladder
   draft", which also climbed the ladder, is gone.
4. **Passing counts as a pick**, because the hand was bought.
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

- The Order hand's foot has a Reform button beside Pass, in the same control
  style. Its face shows the price change ("Next draft 60, now 17"). Its hover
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
