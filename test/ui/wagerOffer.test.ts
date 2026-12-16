/**
 * **The wager offer** (`src/ui/wagerOffer.ts`): pressing a milestone selects it
 * and writes the player's reply to Hermes; a plain Confirm issues the existing
 * command; a refusal prints the game's own sentence; after the claim the other
 * wagers close and Hermes answers. The approved design of 2026-11-27
 * (`docs/flags.md`, "Victory page and wagers: approved for the build").
 *
 * No jsdom in this suite, so the flow is the page's pure half and the wiring
 * is read off the sources.
 */

import { describe, expect, it } from 'vitest';

import { applyCommand } from '../../src/sim/commands';
import { milestoneOffer } from '../../src/sim/wagerMilestones';
import {
  OFFER_START,
  type ClaimResult,
  offerConfirm,
  offerKey,
  offerSelect,
  wagerOfferReading,
} from '../../src/ui/wagerOffer';
import { HERMES_WORDS, WAGER_PAGE_WORDS, hermesLine, wagerReply } from '../../src/ui/wagerWords';
import { milestoneUiState as board } from './milestoneHelpers';
import { braceBody, uiSource } from './sourceHelpers';

/** A claim that sends the real command into the state, as `main.ts` does. */
function claimInto(state: ReturnType<typeof board>, seat: number, sent: unknown[]) {
  return (index: number, age: number): ClaimResult => {
    const command = { type: 'chooseWager', playerId: seat, index, age } as const;
    sent.push(command);
    const result = applyCommand(state, command);
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  };
}

describe('the offer’s flow', () => {
  it('opens with nothing pressed, Hermes’s offer line and an empty reply', () => {
    const state = board();
    const reading = wagerOfferReading(state, 0, OFFER_START)!;
    expect(reading.age).toBe(2);
    expect(reading.reply).toBeNull();
    expect(reading.canConfirm).toBe(false);
    expect(HERMES_WORDS.offer).toContain(reading.hermes);
    expect(reading.panels).toHaveLength(3);
  });

  it('writes the player’s reply when a wager is pressed', () => {
    const state = board();
    const flow = offerSelect(OFFER_START, 1);
    const reading = wagerOfferReading(state, 0, flow)!;
    const metric = milestoneOffer(state, 0)!.options[1]!.metric;
    expect(reading.reply).toBe(wagerReply(metric));
    expect(reading.canConfirm).toBe(true);
    // Pressing another wager writes another reply.
    expect(wagerOfferReading(state, 0, offerSelect(flow, 2))!.reply).toBe(wagerReply('score'));
  });

  it('issues the existing command on Confirm, and then the other wagers close and Hermes answers', () => {
    const state = board();
    const sent: unknown[] = [];
    const flow = offerConfirm(offerSelect(OFFER_START, 2), 2, claimInto(state, 0, sent));
    expect(sent).toEqual([{ type: 'chooseWager', playerId: 0, index: 2, age: 2 }]);
    expect(flow.refusal).toBeNull();
    expect(state.wagerBook!.ages[1]!.seats[0]!.pick).toEqual({ metric: 'score' });
    const reading = wagerOfferReading(state, 0, flow)!;
    expect(reading.claimed).toBe(true);
    expect(reading.reply).toBe(wagerReply('score'));
    expect(reading.hermes).toBe(hermesLine('afterClaim', 2, 0));
    expect(reading.panels.map((panel) => panel.dress)).toEqual(['closed', 'closed', 'chosen']);
    expect(reading.canConfirm).toBe(false);
  });

  it('prints the game’s own sentence when the claim is refused', () => {
    const state = board();
    const sent: unknown[] = [];
    // The offer is for the second age; a press that names the first is refused.
    const flow = offerConfirm(offerSelect(OFFER_START, 0), 1, claimInto(state, 0, sent));
    expect(sent).toHaveLength(1);
    expect(flow.refusal).toBe('This wager offer has expired.');
    expect(wagerOfferReading(state, 0, flow)!.refusal).toBe('This wager offer has expired.');
    expect(state.wagerBook!.ages[1]!.seats[0]!.pick).toBeUndefined();
  });

  it('sends nothing when nothing is pressed', () => {
    const sent: unknown[] = [];
    expect(offerConfirm(OFFER_START, 2, claimInto(board(), 0, sent))).toBe(OFFER_START);
    expect(sent).toEqual([]);
  });

  it('answers the keys: 1, 2 and 3 choose a wager, Up and Down move between them, Enter confirms', () => {
    expect(offerKey('2', OFFER_START, 3)).toEqual({ kind: 'select', index: 1 });
    expect(offerKey('3', OFFER_START, 2)).toBeNull();
    expect(offerKey('ArrowDown', OFFER_START, 3)).toEqual({ kind: 'select', index: 0 });
    expect(offerKey('ArrowUp', OFFER_START, 3)).toEqual({ kind: 'select', index: 2 });
    const flow = offerSelect(OFFER_START, 2);
    expect(offerKey('ArrowDown', flow, 3)).toEqual({ kind: 'select', index: 0 });
    expect(offerKey('ArrowUp', flow, 3)).toEqual({ kind: 'select', index: 1 });
    expect(offerKey('Enter', flow, 3)).toEqual({ kind: 'confirm' });
    expect(offerKey('x', flow, 3)).toBeNull();
  });
});

describe('the first age', () => {
  it('asks no wager: one score panel and Hermes’s line for it, and nothing to confirm', () => {
    const state = board();
    // The helper deals the second age; read the first by dropping it.
    state.wagerBook!.ages.pop();
    const reading = wagerOfferReading(state, 0, OFFER_START)!;
    expect(reading.ageOne).toBe(true);
    expect(reading.panels).toHaveLength(1);
    expect(reading.hermes).toBe(HERMES_WORDS.ageOne[0]);
    expect(reading.canConfirm).toBe(false);
  });
});

describe('the page, wired', () => {
  const offer = uiSource('wagerOffer.ts');
  const main = uiSource('main.ts');

  it('is a full-screen sheet on the shell, and replaced the old wager sheet', () => {
    expect(offer).toContain('createModalShell({');
    expect(() => uiSource('wagerSheet.ts')).toThrow();
    const html = uiSource('index.html');
    const overlay = html.slice(html.indexOf('id="wager-overlay"'));
    expect(overlay.slice(0, 200)).toContain('statecraft-overlay wager-pages');
  });

  it('sends the claim as the chooseWager command and says a refusal aloud', () => {
    const created = main.slice(main.indexOf('wagerSheet = createWagerOffer({'));
    const body = created.slice(0, created.indexOf("onOpen: () => screens.opening('wager')"));
    expect(body).toContain("send({ type: 'chooseWager', playerId: seat, index, age })");
    expect(body).toContain('controls.guide(`☞ ${result.error}`)');
    expect(body).toContain("onOpenAbacus: () => abacus?.open(),");
  });

  it('comes up when an age deals its wagers, from the End Turn blocker and from the Abacus page', () => {
    expect(main).toContain('if (milestonePickNeeded(game.state, seat)) wagerSheet.open();');
    expect(main).toContain('onOfferWager: () => wagerSheet?.open(),');
    expect(main).toContain('onChooseWager: () => wagerSheet?.open(),');
  });

  it('lays Hermes across the page’s whole width, with no frame, fading to black at its foot', () => {
    const css = uiSource('wagerPages.css');
    const splash = css.slice(css.indexOf('.wo-splash {'));
    expect(splash.slice(0, splash.indexOf('}'))).toContain('100% auto');
    expect(splash.slice(0, splash.indexOf('}'))).not.toContain('border');
    expect(css).toContain('.wo-splash::after');
    // The panels lie over the painting's foot.
    const rows = css.slice(css.indexOf('.wo-rows {'));
    expect(rows.slice(0, rows.indexOf('}'))).toMatch(/margin-top: calc\(-\d+/);
  });

  it('writes the reply with the seat’s banner and name, and no coloured side bar', () => {
    const talk = braceBody(offer, 'function talkNode(');
    expect(talk).toContain('seatBannerNode(getState(), getPlayerId())');
    const css = uiSource('wagerPages.css');
    const me = css.slice(css.indexOf('.wo-me {'));
    expect(me.slice(0, me.indexOf('}'))).not.toContain('border-left');
    expect(WAGER_PAGE_WORDS.confirm).toBe('Confirm');
  });
});
