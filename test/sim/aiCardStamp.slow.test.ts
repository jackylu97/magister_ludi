/**
 * **The bot's card price against the card's stamp, over recorded positions**
 * (bot batch BP3, `docs/flags.md` (ooooooo), the B8 ruling: *"A slow-tier check
 * compares the bot's price with the stamp over recorded positions, so a new card
 * shape that the bot misreads fails a test."*).
 *
 * The positions are recorded from one played game: the digest's six seats on the
 * duel board, every seat holding all six decks, after turns 40 and 80 and at the end of the game. At each
 * position every seat prices every card it could be asked about (the Orders its
 * decks could deal next and the ones it holds, the live Doctrines, the pantheon
 * gods, and for a seat with a religion the follower and enhancer beliefs:
 * `cardsToPrice`). Four checks:
 *
 *   1. **The stamp is the sim's stamp.** The bot's reading of a card on the
 *      stamp's two boards (`explainCardStamp`) equals `explainCardImpact`'s own
 *      fold, weighed at the seat's prices, to the last digit. A shape that pays
 *      into a line of the books the bot's reading does not read fails here.
 *   2. **A card the books show is priced at its stamp.** A card whose every
 *      effect the bot reads as on the books, with no promise, is priced at its
 *      stamp exactly. A shape that the bot reads twice fails here. A follower or
 *      enhancer belief has one more promise (bot batch BP5): the towns its faith
 *      can expect to hold that do not follow it yet (`faithTowns`), so it is
 *      checked only where every such town follows already.
 *   3. **What the bot reads as unseen leaves the books where they were.** Each
 *      effect the bot prices by its own reading (`stampSight` answers `'none'`)
 *      is lent alone to its card's row, and the card's stamp must not move. A
 *      shape the bot reads as a rider or a rule of play but which pays the books
 *      would be priced twice, once by the stamp and once by the walk, and fails
 *      here.
 *   4. **What the bot reads as on the books is there.** For each shape the bot
 *      reads as on the books (`'books'`) and which the bot's own walk prices on
 *      the board as it is today, at least one card of that shape in some position
 *      moves the books. A shape the stamp cannot see but the bot reads as seen
 *      would be priced at nothing, and fails here.
 *
 * Slow by kind: a hundred and twenty turns of six seats, then some thousands of
 * stamps.
 *
 * Additional controlled positions cover recent losses, spare happiness and
 * shared Orders with yields for an amplifier to raise.
 * These conditions must stay covered when bot changes alter the played game.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { snapshotState } from '../../src/sim/game';
import { auditPositions, checkCardPositions, type Findings } from './aiCardAuditHelpers';
import { playSeatedGame, sixSeatSpec, type Played } from './aiDigestHelpers';
import { expectSixSeatDigest } from './aiDigestPins';

/** The turns the positions are recorded at. */
const RECORDED = [40, 80];

/** Allow the full game and card audit to finish on a loaded machine. */
const PATIENCE = 1_200_000;

describe('the six-seat duel', () => {
  let played: Played;
  const snapshots = new Map<number, string>();
  beforeAll(() => {
    played = playSeatedGame(sixSeatSpec('duel'), (turn, state) => {
      if (RECORDED.includes(turn)) snapshots.set(turn, snapshotState(state));
    });
    snapshots.set(played.turnsPlayed, snapshotState(played.game.state));
  }, PATIENCE);

  describe('the six-seat digest', () => {
    it('matches the final state of the six-seat duel', async () => {
      await expectSixSeatDigest('duel', played);
    }, PATIENCE);
  });

  describe('the bot’s card price against the card’s stamp, over recorded positions (bot batch BP3)', () => {
    let findings: Findings;
    beforeAll(async () => {
      if (played.stalled) throw new Error(`the game stalled at turn ${played.game.state.turn}`);
      findings = await checkCardPositions(auditPositions([...snapshots.values()]));
    }, PATIENCE);

    it('reads the stamp of every card it stamps as the sim’s own stamp', () => {
      expect(findings.stamped).toBeGreaterThan(1000);
      expect(findings.stampOff).toEqual([]);
      expect(findings.meterLinesOff).toEqual([]);
    });

    it('prices a card of lines the books show at its stamp, and nothing more', () => {
      expect(findings.seenChecked).toBeGreaterThan(200);
      expect(findings.seenOff).toEqual([]);
    });

    it('finds no footprint on the books for an effect it prices by its own reading', () => {
      expect(findings.unseenChecked).toBeGreaterThan(200);
      expect(findings.unseenOff).toEqual([]);
    });

    it('finds a footprint on the books for each shape it reads as on them', () => {
      const missing: string[] = [];
      for (const [shape, row] of findings.booksShapes) {
        if (row.walked > 0 && row.moved === 0) {
          missing.push(`${shape}: ${row.instances} cards, the walk prices ${row.walked} today, none moves the books`);
        }
      }
      expect(findings.booksShapes.size).toBeGreaterThan(15);
      expect(missing).toEqual([]);
    });
  });
});
