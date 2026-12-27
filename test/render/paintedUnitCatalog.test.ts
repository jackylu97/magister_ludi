import { beforeAll, describe, expect, it } from 'vitest';
import units from '../../data/units.json';
import leaders from '../../data/leaders.json';
import techs from '../../data/techs.json';
// @ts-expect-error The shared study catalog remains JavaScript.
import { unitLines, unitArtSpecs, leaderUnitArtSpecs, unitExamples, unitReviewVariants, paintedUnitTypes, civilianUnitExamples, newUnitExamples, greatPersonFamilies, greatPersonFamily } from '../../src/terrainStudy/unitCatalog.js';

// The doc-sync tests keep Node imports behind a variable specifier so the
// project's type surface remains vite/client without adding Node typings.
const FS_SPECIFIER = 'node:fs';
let readFileSync: (path: URL, encoding: string) => string;
beforeAll(async () => {
  const fs = (await import(/* @vite-ignore */ FS_SPECIFIER)) as { readFileSync: typeof readFileSync };
  readFileSync = fs.readFileSync;
});

// The accepted pre-leader inventory. Existing ranks are stable addresses, not
// a fresh ordering to derive whenever the data roster grows.
const original = {
  infantry: ['warrior', 'swordsman', 'legionary', 'longswordsman', 'fireLance'],
  polearm: ['spearman', 'phalanx', 'spearWall', 'pikeman'],
  ranged: ['archer', 'bowman', 'compositeBowman', 'crossbowman'],
  cavalry: ['chariot', 'horseman', 'cataphract', 'knight', 'knightsTemplar'],
  mountedRanged: ['chariotArcher', 'horseArcher'], elephant: ['warElephant'],
  siege: ['catapult', 'trebuchet'], scout: ['scout'], worker: ['worker'], settler: ['settler'],
  trader: ['trader'], faith: [ 'prophet', 'apostle', 'inquisitor'], greatPerson: ['greatPerson'],
  navalLight: ['trireme', 'bireme', 'galley', 'caravel', 'corvette'],
  navalHeavy: ['warGalley', 'towerShip', 'carrack', 'shipOfTheLine'],
  navalRanged: ['fireShip', 'gunGalley', 'frigate'],
};
type Art = { line: string; rank: number; ready: boolean; implemented: boolean; variant?: string };
const art = unitArtSpecs as Record<string, Art>;
const lines = unitLines as Record<string, { label: string; types: string[] }>;
const additions = leaderUnitArtSpecs as Record<string, Omit<Art, 'ready' | 'implemented'>>;

describe('painted unit inventory after leader integration', () => {
  it('covers all current roster IDs exactly once and preserves every original rank and example', () => {
    const ids = Object.values(lines).flatMap(line => line.types);
    expect(ids).toHaveLength(65); expect(new Set(ids).size).toBe(65);
    expect([...ids].sort()).toEqual(Object.keys(units.units).sort());
    expect(Object.keys(art).sort()).toEqual([...ids].sort());
    expect(Object.values(original).flat()).toHaveLength(43);
    for (const [line, types] of Object.entries(original)) {
      expect(lines[line]!.types.slice(0, types.length)).toEqual(types);
      for (const [rank, id] of types.entries()) expect(art[id]).toMatchObject({ line, rank });
    }
    expect(unitExamples).toEqual(['warrior', 'spearman', 'horseman', 'archer', 'horseArcher', 'worker', 'prophet', 'scout', 'settler', 'trader', 'greatPerson', 'warElephant']);
    expect(civilianUnitExamples).toEqual(['worker', 'scout', 'settler', 'trader', 'greatPerson']);
    expect(newUnitExamples).toEqual(['horseman', 'horseArcher', 'greatPerson', 'warElephant']);
    expect(Object.keys(art).filter(id => art[id]!.ready).sort()).toEqual([...unitExamples].sort());
  });

  it('assigns the leader, charter and age V pieces to their original lines and ranks', () => {
    // Twenty-four leader alternatives and two deck charters' units (Numidian Cavalry,
    // and the shared Chartered Company's Company Guard), and the three age V pieces
    // that Aqua Regia and Automata open, and the Naffatun of the charter technology
    // Naphtha.
    const originalIds = new Set(Object.values(original).flat());
    const extra = Object.keys(units.units).filter(id => !originalIds.has(id));
    expect(Object.keys(additions).sort()).toEqual(extra.sort()); expect(extra).toHaveLength(22);
    for (const id of extra) {
      const spec = additions[id]!;
      expect(art[id]).toEqual({ ...spec, ready: false, implemented: paintedUnitTypes.includes(id) });
      expect(lines[spec.line]!.types).toContain(id);
      expect(spec.variant).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
      expect(Number.isInteger(spec.rank)).toBe(true); expect(spec.rank).toBeGreaterThanOrEqual(0);
      expect(spec.rank).toBeLessThan(original[spec.line as keyof typeof original].length);
    }
    const bases = {
      hypaspist: 'swordsman', janissary: 'longswordsman', qinCrossbowman: 'bowman',
      ballistaElephant: 'warElephant', sparabara: 'phalanx', condottiere: 'longswordsman',
      hwacha: 'trebuchet',
      // The age V pieces stand on their line's top piece until the art pass.
      basilisk: 'trebuchet', arquebusier: 'fireLance', leonardosKnight: 'knight',
    };
    for (const [id, base] of Object.entries(bases)) {
      expect(art[id]).toMatchObject({ line: art[base]!.line, rank: art[base]!.rank, ready: false, implemented: true });
    }
    expect(art.camelArcher).toMatchObject({ line: 'mountedRanged', rank: art.horseArcher!.rank, variant: 'camel-bow' });
    expect(art.rihlaCaravan).toMatchObject({ line: 'trader', rank: art.trader!.rank });
    for (const [id, equivalent] of [ ['alexandrianGalley', 'galley']] as const) {
      expect(units.units[id].masts).toBe(units.units[equivalent].masts);
      expect(units.units[id].canton).toBe(units.units[equivalent].canton);
      expect(art[id]).toMatchObject({ line: art[equivalent]!.line, rank: art[equivalent]!.rank });
    }
  });

  it('tracks six implemented infantry variants separately from the accepted examples', () => {
    const variants = ['swordsman', 'legionary', 'longswordsman', 'fireLance', 'eagleWarrior'];
    expect(unitReviewVariants).toEqual(variants);
    expect(paintedUnitTypes).toEqual([...unitExamples, ...variants, 'phalanx', 'spearWall', 'pikeman', 'bowman', 'compositeBowman', 'crossbowman', 'slinger', 'cataphract', 'knight', 'knightsTemplar', 'gendarme', 'mandekalu', 'xiongnuHorseArcher', 'camelArcher', 'chariot', 'chariotArcher', 'catapult', 'trebuchet', 'trireme', 'bireme', 'galley', 'caravel', 'corvette', 'alexandrianGalley', 'warGalley', 'towerShip', 'carrack', 'shipOfTheLine', 'fireShip', 'gunGalley', 'frigate', 'apostle', 'inquisitor', 'rihlaCaravan', 'hypaspist', 'janissary', 'condottiere', 'qinCrossbowman', 'sparabara', 'hwacha', 'numidianCavalry', 'companyGuard', 'ballistaElephant', 'conscript', 'basilisk', 'arquebusier', 'leonardosKnight', 'naffatun']);
    expect([...paintedUnitTypes].sort()).toEqual(Object.keys(units.units).sort());
    expect(Object.keys(art).filter(id => art[id]!.implemented).sort()).toEqual([...paintedUnitTypes].sort());
    for (const id of variants) expect(art[id]).toMatchObject({ line: 'infantry', ready: false, implemented: true });
    const rosterInfantry = ['conscript', 'companyGuard', 'hypaspist', 'janissary', 'condottiere', 'arquebusier', 'naffatun'];
    expect([...lines.infantry!.types].sort()).toEqual(['warrior', ...variants, ...rosterInfantry].sort());
    for (const id of rosterInfantry) expect(art[id]!.implemented).toBe(true);
  });

  it('keeps the documented mapping synchronized with active and parked alternatives', () => {
    const active = new Set(Object.values(leaders.leaders).filter(leader => !('retired' in leader && leader.retired)).map(leader => leader.unit));
    expect(active.size).toBe(16);
    // A deck charter's unit is neither a leader's nor parked (the Commerce
    // implementation batch's Numidian Cavalry).
    const chartered = (id: string): boolean =>
      (units.units as Record<string, { unlockedByCard?: boolean }>)[id]?.unlockedByCard === true;
    // A row a technology opens is neither a leader's nor parked either (the age V
    // pieces of Aqua Regia and Automata).
    const opened = (id: string): boolean =>
      Object.values(techs.techs as Record<string, { unlocks?: { units?: string[] } }>).some(tech => tech.unlocks?.units?.includes(id) === true);
    const parked = Object.keys(additions).filter(id => !active.has(id) && !chartered(id) && !opened(id));
    expect(parked.sort()).toEqual([]);
    const doc = readFileSync(new URL('../../docs/plans/terrain-study-units.md', import.meta.url), 'utf8');
    const rows = [...doc.matchAll(/^\| `([^`]+)` \| `([^`]+)` \| (\d+) \| `([^`]+)` \| (active|parked|charter|technology) \|$/gm)];
    expect(rows).toHaveLength(22); expect(rows.map(row => row[1]).sort()).toEqual(Object.keys(additions).sort());
    for (const [, id, line, rank, variant, status] of rows) {
      expect(additions[id!]).toEqual({ line, rank: Number(rank), variant });
      expect(status).toBe(active.has(id!) ? 'active' : chartered(id!) ? 'charter' : opened(id!) ? 'technology' : 'parked');
    }
  });

  it('preserves the five great-person families and their safe fallback', () => {
    expect(Object.keys(greatPersonFamilies)).toEqual(['scholar', 'artist', 'engineer', 'merchant', 'general']);
    for (const family of Object.keys(greatPersonFamilies)) expect(greatPersonFamily(family)).toBe(family);
    expect(greatPersonFamily(undefined)).toBe('scholar'); expect(greatPersonFamily('unknown')).toBe('scholar');
    expect(art.greatPerson).toEqual({ line: 'greatPerson', rank: 0, ready: true, implemented: true });
  });
});
