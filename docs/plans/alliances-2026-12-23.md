# Friendship and alliances (2026-12-23)

Status: **approved and built on `decks` (2026-12-23).** The user's
words are in `docs/flags.md`, "One pass over all six decks (2026-12-23)". Lines
marked *(ruled)* are the user's. The rest is Claude's proposal. All numbers are
first guesses.

## 1. Friendship

1. Two empires at peace can agree to be friends. Either one proposes it in Foreign
   courts, and the other accepts or refuses, as with a deal.
2. While it lasts, neither can declare war on the other, and both borders are open.
3. It runs for 20 turns and then renews by itself. Either side can give notice at any
   time, and it then ends when the 20 turns are over. So nobody has to renew it by hand,
   and nobody is attacked without warning.

## 2. Alliances

1. Two empires that have been friends for ten turns can agree to one alliance.
2. There are five types, and you can hold one of each, so at most five. *(ruled)*
3. Two empires share one alliance at a time. So five alliances need five partners.
4. An alliance lasts as long as the friendship. To change its type, both sides agree
   to a new one.

| Alliance | What each side gets |
|---|---|
| Trade | Each trade route between the two pays both +4 gold. |
| Learning | +25% science toward technologies that your ally knows. |
| Culture | +2 culture for each great person's work that your ally has. |
| Faith | Your missions in your ally's towns pay twice. |
| Defence | If your ally is attacked, you are at war with the attacker. You see what your ally sees. |

Each one pays more when the partner is strong, and that is the point.

**The defence alliance, in full.** It answers an attack only. If your ally starts a war,
you stay out. If the attacker is your friend, you also stay out. Joining does not call a
second ally in, so one war never becomes a chain.

## 3. The court (Magisterial's fourth build)

The court lives off strong allies. *(ruled)* It gives up war with the empires it is
friends with, and it wants them to do well. The cards come in the pass over all six
decks. The shape, with placeholder numbers:

| Tier | Rarity | Text |
|---|---|---|
| I | common | Each friend gives your capital +3 culture and +3 gold. |
| II | common | Completing an independent town's quest gives 60 renown. |
| III | uncommon | Each town that you are the patron of gives your capital +6 science and +6 culture. |
| III | rare | Your capital gains science and culture equal to 10% of what each of your allies makes. |
| IV | rare | Your alliances pay you twice. |

"You may hold one more alliance" was in an earlier sketch. It is gone, because the limit
is now one of each type.

## 4. The bots

A bot accepts friendship when it does not plan to attack you, by the same score it uses to declare
war (`declarationLean`), and when you do not lead the race for the Great Work by a wide margin. A warlike
persona asks for more. It accepts an alliance when the type pays it something. It gives notice when it starts to want a war with
you, so you get a warning. Bots also make friends with each other.

## 5. The interface

- Foreign courts shows each empire's standing: war, peace, friend, or the type of alliance.
- Propose friendship and Propose an alliance stand beside the deal controls. Each type of
  alliance shows what both sides would gain today, in numbers.
- When you or the other side gives notice, the turn report says so, with the last turn.

## 6. The code

- `GameState.pacts: { a, b, sinceTurn, untilTurn, notice?, alliance? }[]`, one row for
  a pair, in the shape of `DealState`. `notice` lists the seats that gave it. Turns are absolute.
- `declareWarError` refuses a friend. `bordersOpenTo` reads the pact.
- Each alliance's pay is a labelled line where that yield is folded, so it shows in the
  breakdown.
- The commands: propose and answer a pact, and give notice or take it back. A proposal
  lapses by itself after ten turns, so there is no command to withdraw it.
- A new schema version. Old saves do not load.

## 7. Readings taken in the build

- An empire that begins its Projection loses all its friendships at once. Otherwise a
  friend could not attack it before it wins.
- A truce with the attacker keeps a defence ally out, as a friendship does.
- An attack on an independent town calls nobody.
- Only the ally's own units and towns share their sight. What a third empire shows the
  ally stays with the ally.
