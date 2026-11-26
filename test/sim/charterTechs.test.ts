/**
 * **The charter technologies** (Scientific batch S0,
 * `docs/plans/scientific-build-triage.md`, the S0 section and readings 1, 13,
 * 14, 16, 19, 20 and 21).
 *
 * Fourteen technology rows that only a seat holding the charter may research:
 * thirteen for the Scientific charters, and Scholasticism for the shared The
 * Schoolmen's Charter (Devotion batch DV2).
 * What this file pins:
 *
 *   - the register: the rows marked `TechDef.charter` are exactly the
 *     technologies the charter cards name, and every one has its card;
 *   - the placement: one ordinary parent, one column right of it, inside its
 *     own age (reading 19), and the sky the user drew does not move;
 *   - the price: the column price, the premium and the cards' percentages,
 *     added together and floored once (readings 13 and 14);
 *   - the rules a charter row is kept out of: the age (reading 1), the world
 *     firsts (reading 16), the research list of a seat without the charter, and
 *     the bots' research goals.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { bestTechGoal } from '../../src/ai/bot';
import { dispatch } from '../../src/sim/game';
import { type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { describeCard, stripRefs } from '../../src/sim/statecraft';
import {
  DECK_FILE_ORDERS,
  type OrderId,
  charteredTechIds,
  isCharter,
  orderDef,
  orderIsDealt,
} from '../../src/sim/statecraftData';
import {
  availableTechs,
  explainTechCost,
  foldTechCost,
  queueTurns,
  researchError,
  settleResearch,
  techsShutByCharter,
  turnsToTech,
} from '../../src/sim/tech';
import {
  ALL_TECH_IDS,
  CHARTER_TECH_IDS,
  TECH_IDS,
  type TechId,
  highestAge,
  techAgeBands,
  techChartLayout,
  techColumn,
  techColumnCount,
  techDataProblems,
  techDef,
  techRowCount,
} from '../../src/sim/techData';
import { RULES } from '../../src/sim/rulesData';
import { choose, researchingGame } from './techHelpers';

/** The column prices of the sky, `tech.test.ts`'s `COLUMN_COSTS`. */
const COLUMN_COSTS = [5, 11, 24, 50, 100, 190, 360, 650, 1150, 1960, 3250, 5150, 8000];

/**
 * The placeholder placement table of the triage, row for row: the technology,
 * its age, its one parent and its column. Since batch DS9 a charter technology
 * costs its column's price, so the price the triage added the premium to is
 * gone from the table.
 */
const PLACEMENT: readonly [TechId, number, TechId, number][] = [
  ['smelting', 1, 'mining', 2],
  ['astronomy', 1, 'calendar', 2],
  ['recordKeeping', 3, 'kingship', 6],
  ['ciphers', 4, 'horology', 9],
  ['liturgy', 3, 'theHighTemple', 6],
  ['herbals', 1, 'earthenware', 2],
  ['casting', 1, 'bronzeWorking', 3],
  ['surveying', 2, 'theWheel', 4],
  ['cataloguing', 2, 'letters', 4],
  ['optics', 2, 'theLongCount', 5],
  ['medicine', 3, 'theHighTemple', 6],
  // Devotion batch DV2: the shared The Schoolmen's Charter's technology, on
  // the lane under Medicine (the triage's reading 24).
  ['scholasticism', 2, 'epicPoetry', 5],
  ['papermaking', 3, 'philosophy', 7],
  ['printing', 3, 'philosophy', 7],
  ['mechanics', 3, 'mathematics', 8],
  ['gunfounding', 4, 'machinery', 10],
  ['chemistry', 4, 'prospecting', 10],
  // Batch TT2: Castellany moved from column 10 to column 9 when Divine Right
  // left the tree, so this row moved from column 11 to column 10.
  ['militaryArchitecture', 4, 'feudalism', 10],
  ['navalGunnery', 4, 'theAstrolabe', 12],
  ['sapping', 4, 'machinery', 10],
  ['instrumentMaking', 3, 'mathematics', 8],
];

/** The charter card that names each technology, by the triage's names. */
const CHARTER_OF: Record<string, OrderId> = {
  smelting: 'theSmeltersCharter',
  astronomy: 'theObserversCharter',
  recordKeeping: 'theArchivistsCharter',
  ciphers: 'theClosedBook',
  liturgy: 'theCallToPrayer',
  herbals: 'theHerbalistsCharter',
  casting: 'theBronzeFoundersCharter',
  surveying: 'theSurveyorsCharter',
  cataloguing: 'theLibrariansCharter',
  optics: 'theGlassmakersCharter',
  medicine: 'thePhysiciansCharter',
  scholasticism: 'theSchoolmensCharter',
  papermaking: 'thePaperMakersCharter',
  printing: 'thePrintersCharter',
  mechanics: 'theMechanistsCharter',
  gunfounding: 'theGunfoundersCharter',
  chemistry: 'theAlchemistsCharter',
  militaryArchitecture: 'theMilitaryEngineersCharter',
  navalGunnery: 'theNavalGunnersCharter',
  sapping: 'theBreachingBatteries',
  instrumentMaking: 'stargazersCharter',
};

/** Seats a card the way the deck tests do. */
function seat(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/** What a technology costs seat 0. */
function price(state: GameState, tech: TechId): number {
  return foldTechCost(explainTechCost(state, playerById(state, 0)!, tech));
}

// The memoised depths and age bands are computed before any test below edits
// a row for a moment, so an edit can never be what they remember.
beforeAll(() => {
  techColumn('agriculture');
  techAgeBands();
});

describe('the register', () => {
  it('marks exactly the technologies the charter cards name', () => {
    expect(CHARTER_TECH_IDS).toHaveLength(21);
    expect(new Set(CHARTER_TECH_IDS.filter(id => !['navalGunnery', 'medicine', 'militaryArchitecture'].includes(id)))).toEqual(new Set(charteredTechIds()));
    expect(charteredTechIds()).toHaveLength(CHARTER_TECH_IDS.length - 3);
    expect(new Set(CHARTER_TECH_IDS)).toEqual(new Set(PLACEMENT.map(([id]) => id)));
  });

  it('keeps the sky its forty-nine rows, and every row in the full list', () => {
    // Forty-nine since batch TT2 removed Divine Right.
    expect(TECH_IDS).toHaveLength(49);
    expect(ALL_TECH_IDS).toHaveLength(70);
    for (const id of CHARTER_TECH_IDS) expect(TECH_IDS, id).not.toContain(id);
    expect(new Set([...TECH_IDS, ...CHARTER_TECH_IDS])).toEqual(new Set(ALL_TECH_IDS));
  });

  it('gives every charter technology one charter card a Scientific seat draws, deferred until its gift is built', () => {
    // The Scientific file's charters, and the shared The Schoolmen's Charter
    // (Devotion batch DV2), which lives in the shared file.
    const deck = [...DECK_FILE_ORDERS.scientific, ...DECK_FILE_ORDERS.devotion, ...DECK_FILE_ORDERS.common];
    // Batch S1 built the line traits, batch S4 the buildings and the Physic
    // Garden, and batch S5 the Qanat and Niter Beds, so all thirteen
    // charters' whole gifts exist and they are dealt. Batch DS6 removed Niter
    // Beds; the Grenadier is the Alchemists' Charter's whole gift now.
    const dealt = new Set<OrderId>([
      'theSurveyorsCharter',
      'theAlchemistsCharter',
      'theBronzeFoundersCharter',
      'theMechanistsCharter',
      'theSmeltersCharter', 'theArchivistsCharter', 'theClosedBook', 'theObserversCharter', 'theCallToPrayer',
      'theHerbalistsCharter',
      'theGlassmakersCharter',
      'theLibrariansCharter',
      'thePaperMakersCharter',
      'thePrintersCharter',
      'theGunfoundersCharter',
      'theSchoolmensCharter',
      'theBreachingBatteries',
      'stargazersCharter',
    ]);
    for (const tech of CHARTER_TECH_IDS) {
      const card = CHARTER_OF[tech]!;
      expect(deck, card).toContain(card);
      const def = orderDef(card);
      expect(def.decks, card).toContain(tech === 'liturgy' ? 'devotion' : 'scientific');
      expect(isCharter(card), card).toBe(true);
      expect(def.charter!.unlocks.tech, card).toBe(tech);
      if (['navalGunnery', 'medicine', 'militaryArchitecture'].includes(tech)) {
        expect(def.retired, card).toBe(true);
        expect(orderIsDealt(card)).toBe(false);
        continue;
      }
      expect(def.retired, card).toBeUndefined();
      expect(def.effects, card).toEqual([]);
      // Reading 21: not dealt until the whole gift is built.
      expect(def.deferred === undefined, card).toBe(dealt.has(card));
      expect(orderIsDealt(card), card).toBe(dealt.has(card));
    }
  });

  it('retires the two cut charters, and names none of their technologies', () => {
    for (const card of ['theMetallurgistsCharter', 'theNaturalistsCharter'] as OrderId[]) {
      expect(orderDef(card).retired, card).toBe(true);
      expect(orderIsDealt(card), card).toBe(false);
    }
    expect(charteredTechIds()).not.toContain('alloys');
    expect(charteredTechIds()).not.toContain('taxonomy');
  });

  it('gives each charter row a distinct glyph, none the sky already uses', () => {
    const glyphs = ALL_TECH_IDS.map((id) => techDef(id).glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});

describe('the placement (reading 19)', () => {
  it('sits each row one column right of its one ordinary parent, at its column price', () => {
    for (const [id, age, parent, column] of PLACEMENT) {
      const def = techDef(id);
      expect(def.age, id).toBe(age);
      expect(def.prereqs, id).toEqual([parent]);
      expect(techDef(parent).charter, id).toBeUndefined();
      expect(techColumn(id), id).toBe(column);
      expect(techColumn(id), id).toBe(techColumn(parent) + 1);
      // A column is a price for a charter row too: the premium is a line.
      expect(def.cost, id).toBe(COLUMN_COSTS[column]);
      const band = techAgeBands().find((entry) => entry.age === age)!;
      expect(column, id).toBeGreaterThanOrEqual(band.from);
      expect(column, id).toBeLessThanOrEqual(band.to);
    }
    expect(techDataProblems()).toEqual([]);
  });

  it('leaves the sky the user drew exactly as it was', () => {
    expect(techColumnCount()).toBe(13);
    expect(techRowCount()).toBe(8);
    expect(techAgeBands()).toEqual([
      { age: 1, from: 0, to: 3 },
      { age: 2, from: 4, to: 5 },
      { age: 3, from: 6, to: 8 },
      { age: 4, from: 9, to: 12 },
    ]);
    const layout = techChartLayout();
    expect(layout.cells.size).toBe(49);
    for (const id of CHARTER_TECH_IDS) expect(layout.cells.has(id), id).toBe(false);
    // No ordinary row stands behind a charter row.
    for (const id of TECH_IDS) {
      for (const prereq of techDef(id).prereqs) {
        expect(CHARTER_TECH_IDS, `${prereq} → ${id}`).not.toContain(prereq);
      }
    }
  });

  it('reports a charter row with two parents, outside its age, or sharing a shelf cell', () => {
    const herbals = techDef('herbals');
    const prereqs = herbals.prereqs;
    const age = herbals.age;
    try {
      herbals.prereqs = ['earthenware', 'mining'];
      expect(techDataProblems()).toContain(
        'charter technology "herbals" has 2 parents; it needs exactly one',
      );
      herbals.prereqs = prereqs;
      herbals.age = 2;
      expect(techDataProblems()).toContain(
        'charter technology "herbals" sits in column 2, outside the columns of age 2',
      );
    } finally {
      herbals.prereqs = prereqs;
      herbals.age = age;
    }
    const cataloguing = techDef('cataloguing');
    const lane = cataloguing.row;
    try {
      cataloguing.row = techDef('surveying').row;
      expect(techDataProblems()).toContain(
        'techs "surveying" and "cataloguing" both sit at chart cell (4,0)',
      );
      // The shelf has no lane budget of its own: a deep lane is not a fault.
      cataloguing.row = 9;
      expect(techDataProblems()).toEqual([]);
    } finally {
      cataloguing.row = lane;
    }
    expect(techDataProblems()).toEqual([]);
  });

  it('reports an ordinary row that stands behind a charter row', () => {
    const stonecraft = techDef('stonecraft');
    const prereqs = stonecraft.prereqs;
    try {
      stonecraft.prereqs = [...prereqs, 'herbals'];
      expect(techDataProblems()).toContain('tech "stonecraft" requires the charter technology "herbals"');
    } finally {
      stonecraft.prereqs = prereqs;
    }
    expect(techDataProblems()).toEqual([]);
  });
});

describe('the price (readings 13 and 14)', () => {
  it('is the column price alone for an ordinary technology', () => {
    const g = researchingGame();
    for (const id of TECH_IDS) {
      const lines = explainTechCost(g.state, playerById(g.state, 0)!, id);
      expect(lines, id).toEqual([{ source: `Column ${techColumn(id)}`, amount: techDef(id).cost }]);
      expect(price(g.state, id), id).toBe(techDef(id).cost);
    }
  });

  it('charges half the column price for every charter technology, including Liturgy', () => {
    const g = researchingGame();
    expect(RULES.research.charterCostPercent).toBe(50);
    for (const [id, , , column] of PLACEMENT) {
      const lines = explainTechCost(g.state, playerById(g.state, 0)!, id);
      expect(lines, id).toEqual([
        { source: `Column ${column}`, amount: COLUMN_COSTS[column] },
        { source: 'Charter technology 50% of column price', amount: Math.floor(COLUMN_COSTS[column]! / 2) - COLUMN_COSTS[column]! },
      ]);
      expect(foldTechCost(lines), id).toBe(Math.floor(COLUMN_COSTS[column]! / 2));
    }
  });

  it('takes The Commonplace Book’s 15% off the charter price, floored once', () => {
    const g = researchingGame();
    seat(g.state, 0, 'theCommonplaceBook');
    const lines = explainTechCost(g.state, playerById(g.state, 0)!, 'mechanics');
    // The card discounts the half-price charter baseline.
    expect(lines.map((line) => line.amount)).toEqual([1150, 575 - 1150, 488 - 575]);
    expect(lines[2]!.source).toContain('The Commonplace Book');
    expect(lines[2]!.source).toContain('-15%');
    expect(foldTechCost(lines)).toBe(488);
    for (const [id, , , column] of PLACEMENT) {
      expect(price(g.state, id), id).toBe(Math.floor((COLUMN_COSTS[column]! * 50 * 85) / 10000));
    }
    // An ordinary technology is not a charter technology.
    expect(price(g.state, 'mathematics')).toBe(techDef('mathematics').cost);
    // And the other seat holds no card.
    expect(foldTechCost(explainTechCost(g.state, playerById(g.state, 1)!, 'mechanics'))).toBe(575);
  });

  it('keeps the retired premium waiver inactive and applies card discounts after the new baseline', () => {
    // The Patent Office's `charterPremium` rule took the premium away. With no
    // premium left, nothing reads the rule, so the price is the column's.
    const g = researchingGame();
    seat(g.state, 0, 'thePatentOffice');
    for (const [id, , , column] of PLACEMENT) {
      expect(explainTechCost(g.state, playerById(g.state, 0)!, id), id).toEqual([
        { source: `Column ${column}`, amount: COLUMN_COSTS[column] },
        { source: 'Charter technology 50% of column price', amount: Math.floor(COLUMN_COSTS[column]! / 2) - COLUMN_COSTS[column]! },
      ]);
    }
    seat(g.state, 0, 'theCommonplaceBook');
    for (const [id, , , column] of PLACEMENT) {
      const lines = explainTechCost(g.state, playerById(g.state, 0)!, id);
      expect(lines, id).toHaveLength(3);
      expect(foldTechCost(lines), id).toBe(Math.floor((COLUMN_COSTS[column]! * 50 * 85) / 10000));
    }
  });

  it('is the price the turns are quoted at', () => {
    const g = researchingGame();
    const player = playerById(g.state, 0)!;
    player.techsResearched.push('earthenware');
    player.charteredTechs.push('herbals');
    expect(turnsToTech(g.state, 0, 'herbals', 6)).toBe(Math.ceil(12 / 6));
    expect(dispatch(g, choose(0, 'herbals')).ok).toBe(true);
    expect(queueTurns(g.state, 0, 6)).toEqual([{ techId: 'herbals', turns: Math.ceil(12 / 6) }]);
  });
});

describe('who may research one (reading 20)', () => {
  it('leaves an undrafted charter technology out of the research list, and lists it once drafted', () => {
    const g = researchingGame();
    const player = playerById(g.state, 0)!;
    player.techsResearched.push('earthenware');
    expect(techsShutByCharter(player)).toEqual(CHARTER_TECH_IDS);
    expect(availableTechs(g.state, 0)).not.toContain('herbals');
    expect(researchError(g.state, 0, 'herbals')).toMatch(/charter/);
    player.charteredTechs.push('herbals');
    expect(availableTechs(g.state, 0)).toContain('herbals');
    expect(researchError(g.state, 0, 'herbals')).toBeNull();
    // The other seat is where it was: a seat's charters are its own.
    playerById(g.state, 1)!.techsResearched.push('earthenware');
    expect(availableTechs(g.state, 1)).not.toContain('herbals');
  });

  it('offers exactly the nodes the reducer accepts', () => {
    const g = researchingGame();
    const player = playerById(g.state, 0)!;
    player.techsResearched = [...TECH_IDS];
    player.researching = null;
    delete player.researchQueue;
    expect(availableTechs(g.state, 0)).toEqual([]);
    for (const id of CHARTER_TECH_IDS) expect(researchError(g.state, 0, id), id).toMatch(/charter/);
    player.charteredTechs.push('optics', 'navalGunnery');
    expect(availableTechs(g.state, 0)).toEqual(['optics', 'navalGunnery']);
    for (const id of availableTechs(g.state, 0)) expect(researchError(g.state, 0, id), id).toBeNull();
  });

  it('never sets a bot on a charter technology it has not drafted', () => {
    const g = researchingGame();
    const player = playerById(g.state, 1)!;
    player.techsResearched = [...TECH_IDS];
    player.researching = null;
    delete player.researchQueue;
    expect(bestTechGoal(g.state, player)).toBeNull();
    player.charteredTechs.push('optics');
    expect(bestTechGoal(g.state, player)).toBe('optics');
  });
});

describe('what completing one does not do', () => {
  it('charges the folded price, marks no world first and moves no age (readings 1 and 16)', () => {
    const g = researchingGame();
    const player = playerById(g.state, 0)!;
    player.techsResearched.push('earthenware');
    player.charteredTechs.push('herbals');
    expect(dispatch(g, choose(0, 'herbals')).ok).toBe(true);
    player.sciencePool = 11;
    // One science short of the discounted charter price.
    expect(settleResearch(g.state, player)).toBeNull();
    player.sciencePool = 40;
    const done = settleResearch(g.state, player)!;
    expect(done.techId).toBe('herbals');
    // The charter costs half its column price.
    expect(done.cost).toBe(12);
    expect(player.sciencePool).toBe(28);
    expect(player.techsResearched).toContain('herbals');
    expect(g.state.firsts.some((record) => record.key === 'herbals')).toBe(false);
  });

  it('leaves the age where it was', () => {
    // The share of the tree (`gameProgress`) was read only by the hex price,
    // and it left with that price's era term on 2026-11-23. The hex price reads
    // the age now, which these lines pin.
    expect(highestAge(['agriculture', 'gunfounding', 'navalGunnery'])).toBe(1);
    expect(highestAge(['agriculture', 'theWheel', 'surveying'])).toBe(1);
    expect(highestAge(['agriculture', 'theWheel', 'currency', 'surveying'])).toBe(2);
    expect(highestAge(['agriculture', 'earthenware', 'herbals'])).toBe(highestAge(['agriculture', 'earthenware']));
  });
});

describe('the two cards', () => {
  it('print their rules through the describers', () => {
    const words = (id: OrderId) => describeCard(id).map((clause) => stripRefs(clause.text));
    expect(words('theCommonplaceBook')).toEqual(['charter technologies cost you 15% less research']);
    expect(words('thePatentOffice')).toEqual([
      'charter technologies cost you no more research than ordinary technologies at the same point in the tree',
    ]);
    expect(orderDef('theCommonplaceBook').band).toBe(1);
    expect(orderDef('thePatentOffice').band).toBe(4);
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired both
    // cards, because batch DS9 makes a charter technology cost the ordinary
    // price. Their rows and effects stay for saves, so the prices above still
    // read them.
    expect(orderDef('theCommonplaceBook').retired).toBe(true);
    expect(orderDef('thePatentOffice').retired).toBe(true);
    expect(orderIsDealt('theCommonplaceBook')).toBe(false);
    expect(orderIsDealt('thePatentOffice')).toBe(false);
  });
});
