/**
 * One caravan, start to finish, read the way the interface reads it.
 *
 * The browser check as a test (the extension was not connected when this pass
 * shipped): open the sheet, read the recommendation, press its Send, watch the
 * cart the reducer mints walk its road, and read the panels behind it. Every
 * figure here comes from the surfaces themselves — `tradeContext`,
 * `bookLines`, `routeEnds`, `sendWords`, `buyCommandFor`, `runningRoutes`,
 * `routeReading`, `cityRouteRows`, `explainEmpireGold`, `readEmpire` — so what
 * is defended is the *sequence*: that each of those keeps saying something true
 * as the caravan moves, the road goes down and the towns join up.
 *
 * **Re-aimed to the sheet's own flow by batch R2** (`docs/flags.md` item (iii)).
 * The walkthrough used to buy a trader and then send it; there is no trader to
 * buy and no piece to send. The gesture is now: the sheet recommends a pair,
 * Send hires it with gold, and the caravan comes with the route already on it.
 * Since the chart and the route book (2026-11-26) the book's two tabs are
 * walked in the order a player meets them: Send a caravan, then Running, then
 * the book again once every route is in use.
 *
 * Slow by kind (`CLAUDE.md`): it drives whole turn resolutions rather than
 * asking one evaluator a question.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { purchaseError, routePrice } from '../../src/sim/purchase';
import { connectedCities, postGold } from '../../src/sim/routes';
import { type GameState, unitById, bumpRevision } from '../../src/sim/state';
import { explainEmpireGold } from '../../src/sim/trade';
import { runEndOfTurn } from '../../src/sim/turn';
import { readEmpire } from '../../src/sim/readings';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import {
  NO_ROUTE_CAPACITY,
  cityRouteRows,
  routeReading,
  routeSlotsLine,
} from '../../src/ui/tradeLines';
import {
  bookLines,
  buyCommandFor,
  routeEnds,
  runningRoutes,
  sendWords,
  tradeContext,
} from '../../src/ui/tradeScreen';
import { figure } from '../../src/ui/figures';
import { cityDisplayName } from '../../src/ui/cityDisplay';
import { at, bareState } from '../sim/improvementHelpers';

function resolve(state: GameState): void {
  runEndOfTurn(state);
  state.turn += 1;
}

describe('a caravan, from the treasury to the ledger', () => {
  it('reads correctly at every step of its own life', () => {
    const state = bareState(16, 9);
    const home = foundCityAt(state, 0, at(state, 3, 4));
    const partner = foundCityAt(state, 0, at(state, 10, 4));
    // No Market: the one slot this walkthrough spends is the one Currency
    // grants (2026-11-27). A Market beside it would leave a second slot free
    // and step 5 could not find the book empty.
    // Read off the **origin** now (2026-08-27) — see `test/sim/trade.test.ts`.
    // Two food-side buildings: the 2026-09-03 nerf pays a food per two, and
    // the walkthrough's inbound row wants a 🌾 figure to read.
    home.buildings.push('granary', 'library', 'barracks');
    home.population = 6;
    partner.population = 6;
    state.players[0]!.gold = 900;

    // 1. **The sheet opens on its recommendations.** A Trader is not bought
    //    like a worker any more — the purchase book refuses it in the reducer's
    //    words — so the first thing a player meets is a card, not a build row.
    expect(purchaseError(state, 0, home.id, { kind: 'unit', id: 'trader' }, 'gold')).toMatch(
      /hired on the trade sheet/,
    );
    const opened = tradeContext(state, 0);
    const lines = bookLines(opened, 'richest', null);
    expect(lines.length).toBeGreaterThan(0);
    expect(opened.network.legs).toHaveLength(0);

    // 2. **The line the book leads with**, in the way that pays most. The far
    //    town's end is printed and the hire's price is on the button only.
    const best = lines[0]!;
    const ends = routeEnds(state, best.row.from, best.row.to, best.mode);
    expect(ends.length).toBeGreaterThan(0);
    for (const end of ends) expect(end.figures).not.toBe('nothing yet');
    expect(opened.reading.price).toBe(routePrice(state, 0));
    expect(opened.reading.price).toBeGreaterThan(0);
    expect(sendWords(opened)).toEqual({ verb: 'Hire and send', small: `${figure(opened.reading.price)} gold` });
    const card = { price: opened.reading.price };

    // 3. **Send.** The command is the card's own — two towns and a way — and the
    //    reducer mints the caravan in the origin's gates with the route on it.
    const command = buyCommandFor(opened, best.row, best.mode)!;
    expect(command).toEqual({
      fromCityId: best.row.from.id,
      toCityId: best.row.to.id,
      mode: best.mode,
    });
    const goldBefore = state.players[0]!.gold;
    const bought = applyCommand(state, { type: 'buyRoute', playerId: 0, ...command });
    expect(bought.ok, bought.ok ? '' : bought.error).toBe(true);
    expect(state.players[0]!.gold).toBe(goldBefore - card.price);
    const trader = state.units.find((unit) => unit.type === 'trader')!;
    expect(trader).toBeDefined();

    // 4. **The Running tab has a row now**, and it says what the book said.
    expect({ col: trader.col, row: trader.row }).toEqual({ col: home.col, row: home.row });
    const running = runningRoutes(state, 0);
    expect(running).toHaveLength(1);
    expect(running[0]!.fromName).toBe(cityDisplayName(state, home));
    expect(running[0]!.mode).toBe(best.mode);
    // A route just hired has not reached its far town, so its Cancel is greyed
    // with the reducer's own sentence (batch TR2).
    expect(running[0]!.cancelBlock).toMatch(/has not reached/);
    const sent = routeReading(state, trader)!;
    expect(sent.toName).toBe(best.row.to.name);
    expect(sent.figures).not.toBe('nothing yet');
    expect(routeSlotsLine(state, 0)).toBe('1 of 1 route');

    // 5. **And the book has nothing left to send**: the one slot is
    //    spent, so every pair is refused by the slot clause, the button says
    //    so, and the user's own sentence is the one the book prints.
    const full = tradeContext(state, 0);
    expect(full.slotFree).toBe(false);
    expect(bookLines(full, 'richest', null)).toEqual([]);
    expect(full.rows.every((row) => !row.available)).toBe(true);
    expect(sendWords(full).small).toBe('no route free');
    expect(NO_ROUTE_CAPACITY).toMatch(/markets and lighthouses/);
    // The reducer agrees, which is the half a sheet cannot fake.
    const again = applyCommand(state, { type: 'buyRoute', playerId: 0, ...command });
    expect(again.ok).toBe(false);
    const second = state.units.find((u) => u.type === 'trader' && u.id !== trader.id);
    expect(second).toBeUndefined();

    // 6. Both towns show the route, and the destination is the one that is
    //    paid (2026-08-27: the origin's buildings set the figure, the
    //    destination banks it).
    expect(cityRouteRows(state, home)[0]!.outbound).toBe(true);
    expect(cityRouteRows(state, partner)[0]!.outbound).toBe(false);
    expect(cityRouteRows(state, partner)[0]!.text).toMatch(/🌾/);

    // 7. A few turns of walking. The road goes under the caravan, the towns
    //    eventually join up, and the route is still running: it has no term
    //    (batch TR2). By now the cart has reached its far town, so the Running
    //    tab offers the cancel.
    for (let turn = 0; turn < 14; turn++) resolve(state);
    expect(routeReading(state, trader)).not.toBeNull();
    expect(runningRoutes(state, 0)[0]!.cancelBlock).toBeNull();
    expect(unitById(state, trader.id)).toBeDefined();
    expect(state.map.tiles.some((tile) => tile.road === 0)).toBe(true);

    // Removing the roads takes away the maintenance and leaves the connection.
    // Removing the trading posts takes away the income, which the empire stage
    // adjusts.
    const ledger = () => ({
      treasury: explainEmpireGold(state, 0).reduce((sum, line) => sum + line.gold, 0),
      stage: explainEmpireLines(state, 0)
        .filter(line => line.origin === 'stage')
        .reduce((sum, line) => sum + line.gold, 0),
    });
    const empire = explainEmpireGold(state, 0);
    const posts = {
      source: 'Connected towns · 2 towns',
      gold: postGold(state, home, 0) + postGold(state, partner, 0) + connectedCities(state, 0)[0]!.gold,
    };
    expect(posts.gold).toBeGreaterThan(0);
    expect(empire).toContainEqual(expect.objectContaining(posts));
    expect(empire.length).toBeLessThanOrEqual(5);
    for (const line of empire) {
      expect(line.source).toMatch(
        /^(Connected towns|Trading posts abroad|Road maintenance|Unit maintenance|Building maintenance) · /,
      );
    }
    const before = ledger();
    for (const tile of state.map.tiles) delete tile.road;
    // A hand mutation with no command behind it: the readings are memoised on
    // the state's revision (batch E2), so the bench announces the change the
    // way a command would.
    bumpRevision(state);
    const after = ledger();
    expect(explainEmpireGold(state, 0)).toContainEqual(expect.objectContaining(posts));
    expect(after.treasury).toBeGreaterThan(before.treasury);
    expect(after.stage).toBeCloseTo(before.stage, 10);

    const paid = readEmpire(state, 0).totals.gold;
    delete home.posts;
    delete partner.posts;
    bumpRevision(state);
    const bare = ledger();
    const treasuryLoss = after.treasury - bare.treasury;
    const stageChange = after.stage - bare.stage;
    expect(treasuryLoss).toBeCloseTo(posts.gold, 10);
    expect(stageChange).toBeLessThan(0);
    expect(paid - readEmpire(state, 0).totals.gold).toBeCloseTo(treasuryLoss + stageChange, 10);
  });
});
