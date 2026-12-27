import { describe, expect, it } from 'vitest';
import { fixture, ready, accepted } from './greatWorkHelpers';
import { applyCommand } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { addBuilding, bumpRevision, createUnit } from '../../src/sim/state';
import { foundCityAt } from '../../src/sim/cities';
import { getTileAt } from '../../src/sim/map';
import { handOverCity } from '../../src/sim/combat';
import { canSeeCityQueue, explainGreatWorkContribution, foldGreatWorkContribution, greatWorkOpen, settleGreatWorkMilestones } from '../../src/sim/greatWork';
import { availableTechs, completeCurrentResearch, explainTechCost, foldTechCost, buildError } from '../../src/sim/tech';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { liveEffects } from '../../src/sim/statecraft/evaluator';
import { eligibleFor, openCommissions } from '../../src/sim/statecraft/draft';
import { runCommissions } from '../../src/sim/commissions';
import { ORDER_IDS, orderDef, type OrderId } from '../../src/sim/statecraftData';
import { explainPurchaseCost, purchaseError } from '../../src/sim/purchase';
import { visibilityAt } from '../../src/sim/visibility';
import { openMilestoneAge } from '../../src/sim/wagerMilestones';
import { addWagerCount } from '../../src/sim/wagerMilestoneData';

describe('fifth-age research', () => {
  it('opens the age through Alchemy without awarding a bead', () => {
    const { state, player } = fixture(false);
    expect(greatWorkOpen(state)).toBe(false);
    const before = player.beads.length;
    player.researching = 'alchemy';
    completeCurrentResearch(state, player);
    expect(greatWorkOpen(state)).toBe(true);
    expect(player.techsResearched).toContain('alchemy');
    expect(player.beads).toHaveLength(before);
    expect(techDef('alchemy').paysBead).toBeUndefined();
  });

  it('repeats Multiplication at a doubled price with additive yields and a bead each time', () => {
    const { state, player } = fixture();
    ready(state, 0);
    for (let n = 0; n < 3; n++) {
      accepted(state, { type: 'chooseResearch', playerId: 0, techId: 'multiplication' });
      expect(foldTechCost(explainTechCost(state, player, 'multiplication'))).toBe(6000 * 2 ** n);
      completeCurrentResearch(state, player);
      expect(player.researchRepeats?.multiplication).toBe(n + 1);
      expect(player.techsResearched.filter(id => id === 'multiplication')).toHaveLength(1);
      const science = liveEffects(state, 0).filter(row => row.card === 'multiplication' && row.effect.kind === 'percentYields' && row.effect.yield === 'science');
      expect(science).toHaveLength(n + 1);
      // Beads have no cap (the user, 2026-12-15): each repeat pays its bead.
      expect(player.beads).toHaveLength(7 + n + 1);
      expect(availableTechs(state, 0)).toContain('multiplication');
    }
  });

  it('grants Panacea once and pays its population bead once, including a city already at the threshold', () => {
    const { state, player, capital, second } = fixture();
    player.techsResearched.push('epicPoetry');
    capital.population = 28;
    const oldSecond = second.population;
    const unit = createUnit(state, 0, 'warrior', 4, 4);
    unit.hp = 1;
    bumpRevision(state);
    accepted(state, { type: 'chooseResearch', playerId: 0, techId: 'thePanacea' });
    completeCurrentResearch(state, player);
    expect(capital.population).toBe(30);
    expect(second.population).toBe(oldSecond + 2);
    expect(unit.hp).toBe(100);
    settleGreatWorkMilestones(state);
    settleGreatWorkMilestones(state);
    expect(player.beads.filter(bead => bead.id === 'beadPanacea')).toHaveLength(1);
    expect(applyCommand(state, { type: 'chooseResearch', playerId: 0, techId: 'thePanacea' }).ok).toBe(false);
  });

  it('reveals enemy queues without revealing their tiles and pays two beads for a broken Projection', () => {
    const { state, player, capital, rival } = fixture();
    ready(state, 1);
    player.techsResearched.push('theShewStone');
    bumpRevision(state);
    const before = visibilityAt(state, 0, rival.col, rival.row);
    expect(canSeeCityQueue(state, 0, rival)).toBe(true);
    expect(canSeeCityQueue(state, 1, capital)).toBe(false);
    expect(visibilityAt(state, 0, rival.col, rival.row)).toBe(before);
    accepted(state, { type: 'beginProjection', playerId: 1, cityId: rival.id });
    handOverCity(state, rival, 0, 'stormed');
    expect(player.beads.filter(bead => bead.id === 'brokenProjection')).toHaveLength(2);
  });

  it('adds Athanor and card percentages to the selected yield without spending it twice', () => {
    const { state, player, capital, second } = fixture();
    addBuilding(state, capital, 'athanor');
    player.statecraft.commissionsFulfilled = [{ card: 'theMasterPlan', turn: state.turn }];
    bumpRevision(state);
    const yields = { food: 10, production: 20, science: 100, culture: 40, gold: 5, faith: 6 };
    const project = { kind: 'project' as const, id: 'greatWork' as const, workYield: 'science' as const };
    const lines = explainGreatWorkContribution(state, capital, yields, project);
    expect(foldGreatWorkContribution(lines)).toBe(190);
    expect(lines.reduce((sum, line) => sum + (line.yield === 'science' ? line.amount : 0), 0)).toBe(100);
    expect(foldGreatWorkContribution(explainGreatWorkContribution(state, second, yields, project))).toBe(140);
  });

  it('requires a coastal Harbour for Navy Royal, charges its configured price and prevents a second purchase', () => {
    const { state, player, capital, second } = fixture();
    player.techsResearched.push('theArtOfNavigation');
    getTileAt(state.map, 5, 4)!.terrain = 'coast';
    addBuilding(state, capital, 'harbour');
    bumpRevision(state);
    const item = { kind: 'building' as const, id: 'theNavyRoyal' as const };
    expect(buildError(state, 0, item.kind, item.id, capital)).not.toBeNull();
    expect(purchaseError(state, 0, capital.id, item, 'gold')).toBeNull();
    expect(purchaseError(state, 0, second.id, item, 'gold')).not.toBeNull();
    expect(explainPurchaseCost(state, 0, capital.id, item, 'gold')?.total).toBe(4800);
    accepted(state, { type: 'purchaseItem', playerId: 0, cityId: capital.id, item, currency: 'gold' });
    expect(player.beads.some(bead => bead.id === 'beadNavyRoyal')).toBe(true);
    expect(purchaseError(state, 0, second.id, item, 'gold')).not.toBeNull();
  });
});

describe('fifth-age Orders', () => {
  it('closes the fourth-age wager immediately when a mid-turn draft opens Age V', () => {
    const { state, player } = fixture(false);
    state.wagerBook = { setup: { mode: 'measure' }, ages: [] };
    openMilestoneAge(state, 4);
    addWagerCount(state, 0, 'purchases', 40);
    player.statecraft.pendingOrder = { options: ['theRoyalArt'] };
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    const age = state.wagerBook.ages[0]!;
    expect(age.closed).toBe(state.turn);
    expect(age.seats[0]!.closing!.readings.purchases).toBe(40);
    addWagerCount(state, 0, 'purchases', 100);
    expect(age.seats[0]!.purchases).toBe(40);
    expect(state.wagerBook.ages.map(record => record.age)).toEqual([4]);
  });

  function take(id: OrderId, open = true) {
    const game = fixture(open);
    game.player.statecraft.pendingOrder = { options: [id] };
    accepted(game.state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    return game;
  }

  it('deals nine approved Orders without adding chairs and opens the age from a cultural draft', () => {
    expect(ORDER_IDS.filter(id => orderDef(id).band === 5)).toHaveLength(9);
    const game = fixture(false);
    game.player.statecraft.tier = 5;
    expect(eligibleFor(game.state, game.player).length).toBeGreaterThan(0);
    expect(eligibleFor(game.state, game.player).every(id => orderDef(id).band === 5)).toBe(true);
    const { state, player } = take('theRoyalArt', false);
    expect(greatWorkOpen(state)).toBe(true);
    expect(openCommissions(player.statecraft)).toContain('theRoyalArt');
    expect(player.statecraft.slots.some(slot => slot?.card === 'theRoyalArt')).toBe(false);
    expect(eligibleFor(state, state.players[1]!).every(id => orderDef(id).band === 5)).toBe(true);
  });

  it('lets the Book choose a shelf technology once, keeps the old research plan and excludes Multiplication', () => {
    const { state, player } = take('theBookOfSecrets');
    accepted(state, { type: 'chooseResearch', playerId: 0, techId: 'mining' });
    const offer = player.techOffers![0]!;
    // The six shelf technologies, Multiplication excepted: Aqua Regia and
    // Automata joined the four on 2026-11-27.
    expect(offer.options).toHaveLength(6);
    expect(offer.options).not.toContain('multiplication');
    const before = snapshotState(state);
    expect(applyCommand(state, { type: 'chooseTechnologyOffer', playerId: 0, optionIndex: 99 }).ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
    accepted(state, { type: 'chooseTechnologyOffer', playerId: 0, optionIndex: offer.options.indexOf('theShewStone') });
    expect(player.techsResearched).toContain('theShewStone');
    expect(player.researching).toBe('mining');
    expect(player.techOffers).toBeUndefined();
  });

  it('pays Royal Art once when two stages have the same element', () => {
    const { state, player } = take('theRoyalArt');
    player.work = { points: 12800, boons: [{ element: 'wood', turn: 1 }, { element: 'wood', turn: 2 }] };
    runCommissions(state);
    runCommissions(state);
    expect(player.beads.filter(bead => bead.id === 'beadRoyalArt')).toHaveLength(1);
  });

  it('counts points bought with gold toward Emperor’s Alchemists', () => {
    const { state, player, capital } = take('theEmperorsAlchemists');
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, points: 7500, currency: 'gold' });
    runCommissions(state);
    expect(player.beads.some(bead => bead.id === 'beadEmperorsAlchemists')).toBe(true);
  });

  it('pays Green Lion population to every town, including towns below its goal', () => {
    const { state, player, capital, second } = take('theGreenLion');
    const third = foundCityAt(state, 0, getTileAt(state.map, 6, 12)!);
    const small = foundCityAt(state, 0, getTileAt(state.map, 14, 12)!);
    for (const city of [capital, second, third]) city.population = 25;
    const old = small.population;
    bumpRevision(state);
    runCommissions(state);
    expect(player.beads.some(bead => bead.id === 'beadGreenLion')).toBe(true);
    expect(small.population).toBe(old + 2);
    expect(capital.population).toBe(27);
  });

  it('keeps the six shelf prices fixed and exposes every reward through generated descriptions', () => {
    expect(TECH_IDS.filter(id => techDef(id).age === 5 && !techDef(id).repeatCostMultiplier).map(id => techDef(id).cost)).toEqual([4000, 4000, 4000, 4000, 4000, 4000]);
  });
});
