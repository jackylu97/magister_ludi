/** Small effect fixtures keep engine tests independent of card balance changes. */
import { afterAll, beforeAll } from 'vitest';
import { cardDef, orderDef, type CardEffect, type DoctrineDef, type DoctrineId, type OrderId } from '../../src/sim/statecraftData';
import { discardSlates } from '../../src/sim/slate';
import { forgetBuiltGames } from './newGameHelpers';

type Fixture = Partial<ReturnType<typeof orderDef>> & { effects: CardEffect[]; onAdopt?: DoctrineDef['onAdopt'] };

/** Restore whole rows because workers reuse module data between test files. */
export function useCardEffectFixtures(rows: Partial<Record<OrderId | DoctrineId, Fixture>>): void {
  let restore: (() => void)[] = [];
  beforeAll(() => {
    forgetBuiltGames();
    discardSlates();
    restore = Object.entries(rows).map(([id, fixture]) => {
      const row = cardDef(id as OrderId | DoctrineId);
      const original = { ...row };
      const target = row as unknown as Record<string, unknown>;
      for (const key of Object.keys(target)) delete target[key];
      Object.assign(target, { name: original.name, flavor: '', text: '', tier: 4, band: 0,
        rarity: 'common', decks: ['dominion'], ...fixture, effects: structuredClone(fixture.effects) });
      return () => {
        for (const key of Object.keys(target)) delete target[key];
        Object.assign(target, original);
      };
    });
  });
  afterAll(() => {
    for (const undo of restore.reverse()) undo();
    forgetBuiltGames();
    discardSlates();
  });
}
