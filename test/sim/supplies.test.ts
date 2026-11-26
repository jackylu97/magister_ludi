import { useFixtures } from './suppliesFixtures';
useFixtures();
import { afterEach, describe, expect, it } from 'vitest';

import { type BuildingId, buildingDef, buildingRowSupplies } from '../../src/sim/buildingData';
import { explainPurchaseCost } from '../../src/sim/purchase';
import { greatPersonDef } from '../../src/sim/greatPeopleData';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import {
  type CardEffect,
  type CardPaysEffect,
  type OrderId,
  ORDER_IDS,
  orderDef,
} from '../../src/sim/statecraftData';
import {
  anyCardDef,
  buildingSupplies,
  cardHappiness,
  cardRenownLines,
  countOf,
  describeCard,
  describeEffects,
  explainBuildingPackage,
  explainCardCityYields,
  explainCardEmpireYields,
  foldBuildingPackage,
  liveCityEffects,
  stripRefs,
} from '../../src/sim/statecraft';
import { readingAtRest, townBuildings } from '../../src/sim/statecraft/evaluator';
import { explainCardBuildingYields } from '../../src/sim/yields/town';
import { compendiumSections } from '../../src/ui/compendium';
import { found, game } from './statecraftHelpers';

/**
 * **Batch R2d: "supplies" means one thing across the game**
 * (`docs/plans/devotion-review-2026-10-28.md`, section R2d).
 *
 * The user, 2026-10-28: *"ok yeah, we should use the 'supplies' keyword
 * across the game."* Every reader that asks whether a building pays a yield
 * asks `buildingSupplies`: the building belongs to that yield's category, or
 * its package pays it. This file checks:
 *
 *   · a building's own counted lines are in its package (the Cathedral
 *     School), and a count of suppliers inside a package still ends;
 *   · a building share's `pays` selector reaches every building that
 *     supplies the voice, and ends;
 *   · the four rows that counted `scienceBuildings` count the buildings that
 *     supply science;
 *   · al-Khwārizmī's faith purchase asks the same question;
 *   · the word is marked where a card means the test, and the mark opens the
 *     Concepts page that defines it.
 *
 * The bots' price of a share over the package is in `aiAppraisal.test.ts`,
 * beside the other engine shapes. Core, not slow: small boards and the tables.
 */

/** Undo steps for rows the tests dress, run after each test. */
const restores: (() => void)[] = [];

afterEach(() => {
  while (restores.length > 0) restores.pop()!();
});

/** The Orders the tests dress, in table order. */
const CARD_A = ORDER_IDS[0]!;
const CARD_B = ORDER_IDS[1]!;

/** Puts an Order in a chair for seat 0, wearing effects of the test's choosing. */
function seat(state: GameState, id: OrderId, effects?: CardEffect[]): void {
  if (effects !== undefined) {
    const def = orderDef(id) as { effects: CardEffect[] };
    const held = def.effects;
    def.effects = effects;
    restores.push(() => {
      def.effects = held;
    });
  }
  const sc = playerById(state, 0)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/**
 * Lends a building row effects of the test's choosing, until the test ends.
 *
 * Two copies of the row are lent and put back, because a building has two. The
 * table's row (`buildingDef`) is what a town reads. `anyCardDef` keeps its own
 * card-shaped copy of a building, made once for each id and shared by every
 * later reader, such as a line's label and the describers. A lend that changed
 * only the table's row left that copy holding the lent effects for every later
 * file in the same worker: `cardTextSnapshot.test.ts` then printed a clause on
 * the Library, which has none. So the copy is made first, from the honest row,
 * and is lent and put back with it.
 */
function lendBuildingEffects(id: BuildingId, effects: CardEffect[]): void {
  const card = anyCardDef(id as never) as { effects: readonly CardEffect[] };
  const row = buildingDef(id) as { effects?: CardEffect[] };
  const heldCard = card.effects;
  const hadRow = Object.prototype.hasOwnProperty.call(row, 'effects');
  const heldRow = row.effects;
  card.effects = effects;
  row.effects = effects;
  restores.push(() => {
    card.effects = heldCard;
    if (hadRow) row.effects = heldRow;
    else delete row.effects;
  });
}

/** Gives seat 0 a great person's legacy without spending a piece. */
function bear(state: GameState, id: string): void {
  playerById(state, 0)!.legacies.push({ id: id as never, age: 1 });
  bumpRevision(state);
}

/** A bench town for seat 0 that holds these buildings. */
function town(...buildings: string[]): { state: GameState; city: City } {
  const g = game(905);
  const city = found(g.state, 0);
  for (const id of buildings) city.buildings.push(id as BuildingId);
  bumpRevision(g.state);
  return { state: g.state, city };
}

/** How many buildings in this town supply this voice, through the count itself. */
function suppliers(state: GameState, city: City, voice: CardPaysEffect['voice']): number {
  const probe: CardPaysEffect = {
    kind: 'pays',
    where: 'city',
    basis: 'count',
    count: 'buildingsSupplying',
    voice,
    within: 'city',
  };
  return countOf(state, 0, CARD_A, probe, city);
}

/** What one source's town lines pay this town, in one voice. */
function townPays(state: GameState, city: City, source: string, voice: 'faith' | 'science' | 'food'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === source)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** "+1 faith on the Library", written by scope. */
const FAITH_ON_LIBRARY: CardEffect = {
  kind: 'pays',
  where: 'city',
  faith: 1,
  scope: { test: 'hasBuilding', building: 'library' },
};

describe('building yields during a single read', () => {
  it('counts indexed building effects like individual full package readings', () => {
    const { state, city } = town('library', 'temple', 'monument', 'granary', 'workshop');
    lendBuildingEffects('library', [{ kind: 'pays', where: 'city', gold: 2 }]);
    seat(state, CARD_A, [
      { kind: 'pays', where: 'city', faith: 1, scope: { test: 'all', of: [
        { test: 'hasBuilding', building: 'library' },
        { test: 'hasBuilding', building: 'temple' },
        { test: 'hasBuilding', building: 'library' },
      ] } },
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfKind',
        building: 'granary', within: 'city', to: 'science', amount: 2 },
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory',
        category: 'science', within: 'city', to: 'culture', amount: 3 },
      { kind: 'pays', where: 'city', basis: 'count', count: 'publicWorks',
        within: 'city', to: 'faith', amount: 4 },
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsSupplying',
        voice: 'science', within: 'city', onCountedBuilding: true, to: 'food', amount: 2 },
      { kind: 'pays', where: 'capital', basis: 'count', count: 'cities',
        onNamedBuilding: true, scope: { test: 'hasBuilding', building: 'monument' },
        to: 'production', amount: 2 },
      { kind: 'pays', where: 'empire', faith: 100 },
    ]);
    for (const voice of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
      const expected = townBuildings(state, city).filter(id => buildingSupplies(state, city, id, voice)).length;
      expect(suppliers(state, city, voice), voice).toBe(expected);
      expect(readingAtRest(() => suppliers(state, city, voice)), voice).toBe(expected);
    }
  });

  it('keeps each town separate and drops old results after a card is seated', () => {
    const a = town('library');
    const b = town('library');
    const faith = (fixture: typeof a) => buildingSupplies(fixture.state, fixture.city, 'library', 'faith');
    seat(a.state, CARD_A, [FAITH_ON_LIBRARY]);

    expect(readingAtRest(() => [faith(a), readingAtRest(() => faith(b)), faith(a)])).toEqual([true, false, true]);
    seat(b.state, CARD_A);
    expect(faith(b)).toBe(true);
    expect(readingAtRest(() => faith(b))).toBe(true);
  });

  it('keeps local effects separate and clears them when a read throws', () => {
    lendBuildingEffects('library', [FAITH_ON_LIBRARY]);
    const a = town('library');
    const b = town('temple');
    const read = (fixture: typeof a) => ({
      effects: liveCityEffects(fixture.state, fixture.city),
      lines: explainCardCityYields(fixture.state, fixture.city),
    });
    const freshA = read(a), freshB = read(b);
    expect(readingAtRest(() => [read(a), readingAtRest(() => read(b)), read(a)]))
      .toEqual([freshA, freshB, freshA]);
    expect(() => readingAtRest(() => { read(a); throw new Error('stop reading'); }))
      .toThrow('stop reading');
    a.city.buildings = a.city.buildings.filter(id => id !== 'library');
    bumpRevision(a.state);
    const changed = read(a);
    expect(changed).not.toEqual(freshA);
    expect(readingAtRest(() => read(a))).toEqual(changed);
  });

  it('separates a building package from the version inside an empire yield count', () => {
    lendBuildingEffects('library', [{
      kind: 'pays', where: 'city', basis: 'count', count: 'empireYield',
      voice: 'science', to: 'faith', amount: 1,
    }]);
    const { state, city } = town('library');
    seat(state, CARD_A, [{
      kind: 'pays', where: 'city', basis: 'count', count: 'buildingsSupplying',
      voice: 'faith', within: 'city', to: 'science', amount: 100,
    }]);
    const probe: CardPaysEffect = {
      kind: 'pays', where: 'city', basis: 'count', count: 'empireYield', voice: 'science',
    };
    const science = () => countOf(state, 0, CARD_A, probe, city);
    const faith = () => buildingSupplies(state, city, 'library', 'faith');
    const freshScience = science();
    expect(faith()).toBe(true);
    // Warm the full package first. The nested count must still exclude the
    // library's faith while its own empire-yield source is being calculated.
    expect(readingAtRest(() => [faith(), science(), faith(), science()]))
      .toEqual([true, freshScience, true, freshScience]);
    expect(readingAtRest(() => [science(), faith(), science()]))
      .toEqual([freshScience, true, freshScience]);
  });
});

describe('a building’s own counted lines are in its package', () => {
  it('holds the Cathedral School’s science, and its count of faith suppliers ends', () => {
    const { state, city } = town('cathedralSchool', 'shrine', 'temple');
    const faith = suppliers(state, city, 'faith');
    // The school, the Shrine and the Temple at least: all three are faith
    // buildings, and the school counts itself.
    expect(faith).toBeGreaterThanOrEqual(3);
    // The school's own counted line is on it, whole, as the town banks it.
    const own = explainBuildingPackage(state, city, 'cathedralSchool').filter(
      (line) => line.card === 'cathedralSchool',
    );
    expect(own).toHaveLength(1);
    expect(own[0]!.science).toBe(2 * faith);
    expect(townPays(state, city, 'cathedralSchool', 'science')).toBe(2 * faith);
    expect(buildingSupplies(state, city, 'cathedralSchool', 'science')).toBe(true);
  });

  it('lets a doubler on the school double its counted science', () => {
    const { state, city } = town('cathedralSchool', 'shrine', 'temple');
    const science = foldBuildingPackage(explainBuildingPackage(state, city, 'cathedralSchool')).science;
    expect(science).toBeGreaterThan(0);
    seat(state, CARD_A, [{ kind: 'buildingYieldPercent', building: 'cathedralSchool', percent: 100 }]);
    const doubled = explainCardBuildingYields(state, city).find((line) => line.card === CARD_A)!;
    expect(doubled.science).toBe(science);
  });

  it('ends when a building’s own count asks whether the building itself supplies that voice', () => {
    // The Library made to pay +1 faith for each building in its town that
    // supplies faith. Reading its package asks the count, the count asks the
    // Library whether it supplies faith, and that reads its package again.
    // Inside that second reading the depth guard answers from the rows, so
    // the reading ends one step down: the Library's line counts the faith
    // buildings by their rows, which makes the Library supply faith, so the
    // outer count includes the Library too.
    lendBuildingEffects('library', [
      {
        kind: 'pays',
        where: 'city',
        basis: 'count',
        count: 'buildingsSupplying',
        voice: 'faith',
        within: 'city',
        to: 'faith',
        amount: 1,
        scope: { test: 'hasBuilding', building: 'library' },
      },
    ]);
    const { state, city } = town('library', 'temple');
    const byRows = townBuildings(state, city).filter((id) => buildingRowSupplies(id, 'faith')).length;
    expect(byRows).toBeGreaterThanOrEqual(1);
    // The town counts the Library among the buildings that supply faith.
    expect(buildingSupplies(state, city, 'library', 'faith')).toBe(true);
    expect(suppliers(state, city, 'faith')).toBe(byRows + 1);
    // And the package holds the line exactly as the town banks it.
    const own = explainBuildingPackage(state, city, 'library').filter((line) => line.card === 'library');
    expect(own).toHaveLength(1);
    expect(own[0]!.faith).toBe(byRows + 1);
    expect(townPays(state, city, 'library', 'faith')).toBe(byRows + 1);
  });
});

describe('a building share selected by the voice its buildings supply', () => {
  it('reaches a building whose faith comes only from a card, ends, and pays', () => {
    const { state, city } = town('library');
    seat(state, CARD_A, [{ kind: 'buildingYieldPercent', pays: 'faith', percent: 100 }]);
    const before = explainCardBuildingYields(state, city).find((line) => line.card === CARD_A);
    expect(before?.faith ?? 0).toBe(0);
    seat(state, CARD_B, [FAITH_ON_LIBRARY]);
    const library = foldBuildingPackage(explainBuildingPackage(state, city, 'library'));
    expect(library.faith).toBe(1);
    const after = explainCardBuildingYields(state, city).find((line) => line.card === CARD_A)!;
    // The share names no voice, so it doubles the whole package of every
    // building it reaches: the Library's card faith and its own science.
    expect(after.faith).toBe(1);
    expect(after.science).toBeGreaterThanOrEqual(library.science);
  });

  it('reaches a faith building that pays no faith of its own', () => {
    // The Almshouse is a faith building whose row pays culture and no faith.
    expect(buildingDef('almshouse').category).toBe('faith');
    expect(buildingDef('almshouse').faith ?? 0).toBe(0);
    const { state, city } = town('almshouse');
    seat(state, CARD_A, [{ kind: 'buildingYieldPercent', pays: 'faith', percent: 100 }]);
    const line = explainCardBuildingYields(state, city).find((one) => one.card === CARD_A)!;
    expect(line.culture).toBeGreaterThanOrEqual(buildingDef('almshouse').culture);
  });
});

describe('the rows that counted science buildings', () => {
  it('count the buildings that supply science, and no row counts `scienceBuildings`', () => {
    const rows: CardEffect[] = [
      ...greatPersonDef('maimonides').legacy,
      ...greatPersonDef('aryabhata').legacy,
      // Zhang Heng joined the count with batch GP1 of 2026-11-12.
      ...greatPersonDef('zhangHeng').legacy,
      ...orderDef('theRoyalTutors' as OrderId).effects,
      ...orderDef('commerceOpenMarket' as OrderId).effects,
    ];
    expect(rows).toHaveLength(6);
    for (const effect of rows) {
      expect('count' in effect && effect.count).toBe('buildingsSupplying');
      expect('voice' in effect && effect.voice).toBe('science');
    }
  });

  it('Āryabhaṭa pays for a science building with no science of its own, and for a building a card makes pay science', () => {
    // The Great Archive is a science building whose row pays nothing.
    expect(buildingDef('greatArchive').category).toBe('science');
    expect(buildingDef('greatArchive').science).toBe(0);
    const { state, city } = town('library');
    bear(state, 'aryabhata');
    const base = suppliers(state, city, 'science');
    // One faith a building since batch GP1 of 2026-11-12 (it was two).
    expect(townPays(state, city, 'aryabhata', 'faith')).toBe(base);
    city.buildings.push('greatArchive');
    bumpRevision(state);
    expect(townPays(state, city, 'aryabhata', 'faith')).toBe(base + 1);
    // A Temple pays no science by its row; a card that puts science on it
    // makes it supply science.
    city.buildings.push('temple');
    bumpRevision(state);
    expect(townPays(state, city, 'aryabhata', 'faith')).toBe(base + 1);
    seat(state, CARD_B, [
      { kind: 'pays', where: 'city', science: 1, scope: { test: 'hasBuilding', building: 'temple' } },
    ]);
    expect(townPays(state, city, 'aryabhata', 'faith')).toBe(base + 2);
  });

  it('Zhang Heng pays the treasury a coin for each building in the realm that supplies science', () => {
    // Batch GP1 of 2026-11-12: "+1 gold for each of your buildings that
    // supplies science". The shape is Maimonides' empire count with gold as
    // the voice it pays, so the coin lands once in the treasury rather than in
    // a town's fold.
    const { state, city } = town('library', 'greatArchive');
    const gold = (): number =>
      explainCardEmpireYields(state, 0)
        .filter((line) => line.card === 'zhangHeng')
        .reduce((sum, line) => sum + line.gold, 0);
    expect(gold()).toBe(0);
    bear(state, 'zhangHeng');
    const here = suppliers(state, city, 'science');
    expect(here).toBeGreaterThanOrEqual(2);
    expect(gold()).toBe(here);
    // A building that supplies no science adds nothing.
    city.buildings.push('granary');
    bumpRevision(state);
    expect(gold()).toBe(here);
    // No town line: the gold is the realm's, not the Library town's.
    expect(townPays(state, city, 'zhangHeng', 'science')).toBe(0);
    expect(
      explainCardCityYields(state, city).filter((line) => line.card === 'zhangHeng'),
    ).toHaveLength(0);
  });

  it('Rule input 1 and The Royal Tutors read the town’s count, and Maimonides the realm’s', () => {
    const { state, city } = town('library', 'greatArchive');
    const here = suppliers(state, city, 'science');
    expect(here).toBeGreaterThanOrEqual(2);
    seat(state, 'commerceOpenMarket' as OrderId);
    expect(townPays(state, city, 'commerceOpenMarket', 'food')).toBe(2 * here);
    seat(state, 'theRoyalTutors' as OrderId);
    const tutors = cardRenownLines(state, 0).find((line) => line.card === 'theRoyalTutors');
    // Two renown a building since batch DS6 changed The Royal Tutors.
    expect(tutors?.amount).toBe(2 * here);
    bear(state, 'maimonides');
    const happiness = cardHappiness(state, 0).find((line) => line.card === 'maimonides');
    // One per two buildings since batch GP1 of 2026-11-12: the count takes a
    // `per`, and a part helping pays nothing.
    expect(happiness?.amount).toBe(Math.floor(here / 2));
  });
});

describe('al-Khwārizmī’s faith purchase', () => {
  it('sells a science building with no science on its row', () => {
    // The Monument, read for this test as a science building: its row pays
    // culture and no science, so only its category can make it supply science.
    const def = buildingDef('monument') as { category: string };
    const held = def.category;
    const { state, city } = town();
    const monument = { kind: 'building', id: 'monument' } as const;
    playerById(state, 0)!.faithPool = 5000;
    bear(state, 'alKhwarizmi');
    expect(explainPurchaseCost(state, 0, city.id, monument, 'faith')).toBeNull();
    def.category = 'science';
    restores.push(() => {
      def.category = held;
    });
    bumpRevision(state);
    expect(buildingSupplies(state, city, 'monument', 'science')).toBe(true);
    expect(explainPurchaseCost(state, 0, city.id, monument, 'faith')?.currency).toBe('faith');
  });
});

describe('the word', () => {
  it('marks "supplies" where a card means the test, and the mark opens the Concepts page', () => {
    const raw = describeCard('aristotle' as never).map((clause) => clause.text);
    expect(raw.join(' ')).toContain('[[concept:supplies|supply]]');
    const school = describeCard('cathedralSchool' as never).map((clause) => clause.text);
    expect(school[0]).toContain('[[concept:supplies|supplies]]');
    const page = compendiumSections()
      .flatMap((section) => section.entries)
      .find((entry) => entry.id === 'concept:supplies');
    expect(page).toBeDefined();
    // The first paragraph is the definition a keyword's hover card shows.
    expect(page!.clauses[0]!.text).toMatch(/^A building supplies a yield if/);
    for (const clause of page!.clauses) expect(clause.text).not.toMatch(/\d/);
  });

  it('leaves the mirror’s ratified "supply" unmarked, since a mirror puts nothing on a building', () => {
    // The old Curia's mirror, written here: no live row carries the clause
    // since batch G1, and its describer stays with its arm.
    const row = {
      kind: 'pays',
      where: 'city',
      basis: 'mirror',
      to: 'science',
      from: 'faith',
      category: 'faith',
    } as CardEffect;
    const raw = describeEffects([row]).map((clause) => clause.text);
    const mirror = raw.find((text) => stripRefs(text).includes('equal to their faith'))!;
    expect(mirror).toContain('faith buildings supply science equal to their faith');
    expect(mirror).not.toContain('[[concept:');
  });
});
