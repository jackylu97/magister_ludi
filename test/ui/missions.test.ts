/**
 * The player's words for the apostle's mission (the ruling of 2026-11-27,
 * `docs/flags.md`, "Playtest notes and rulings of 2026-11-27", part A): the
 * row on the apostle's sheet, the Compendium's page for the improvement and the
 * apostle, and the Faith and religion page. Every figure comes from
 * `rules.religion`, and the row's note carries no numbers.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { improvementDef } from '../../src/sim/improvementData';
import { createMap, getTileAt } from '../../src/sim/map';
import { foundReligion } from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { bumpRevision, type GameState, playerById } from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { compendiumSections } from '../../src/ui/compendium';
import { CONCEPT_ENTRIES } from '../../src/ui/compendiumText';
import { missionSays } from '../../src/ui/controls';
import { newGame } from '../sim/newGameHelpers';

const R = RULES.religion;

function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  bumpRevision(state);
  return state;
}

const SOURCES = import.meta.glob('../../src/ui/controls.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('the apostle’s mission row', () => {
  it('says the price, the reach and the strength, off the rules', () => {
    const state = bench();
    foundCityAt(state, 0, getTileAt(state.map, 3, 6)!);
    playerById(state, 0)!.pantheon.beliefs.push('keeperOfTheHearth' as BeliefId);
    foundReligion(state, playerById(state, 0)!);
    const town = foundCityAt(state, 1, getTileAt(state.map, 30, 6)!);
    town.population = 5;
    bumpRevision(state);
    expect(missionSays(state, 0, { col: 20, row: 6 })).toBe(
      `1 charge: raise a mission here. It presses your religion by ${(R.cityStrength * R.missionStrengthPercent) / 100} ` +
        `a turn on every town within ${R.missionRange} hexes, and stays until it is pillaged; ` +
        '1 town within reach has citizens left to win',
    );
  });

  it('is a row of the apostle’s sheet, greyed with the reducer’s own sentence', () => {
    const controls = Object.values(SOURCES)[0]!;
    expect(controls).toContain("verb: 'buildMission'");
    expect(controls).toContain('blocked: ended ?? buildMissionError(state, localPlayerId, unit.id)');
  });
});

describe('the Compendium’s mission', () => {
  const BOOK = compendiumSections();
  const entry = (id: string) => BOOK.flatMap((section) => section.entries).find((one) => one.id === id)!;

  it('has a page built from the row and the rules, with the row’s note on what ends it', () => {
    const page = entry('improvement:mission');
    expect(page.name).toBe('Mission');
    expect(page.eyebrow).toBe('improvement built by an apostle');
    const texts = page.clauses.map((clause) => clause.text);
    expect(texts).toContain('Unlocked by no technology: only an apostle builds it.');
    expect(texts.some((text) => text.includes(`within ${R.missionRange} hexes`))).toBe(true);
    const note = page.clauses.find((clause) => clause.note === true)!;
    expect(note.text).toBe(improvementDef('mission').note);
    // Player prose: no figure and no identifier in the row's own words.
    expect(note.text).not.toMatch(/\d/);
    expect(note.text).toContain('A pillage destroys it');
    expect(note.text).toContain('borders grow over it, it stays and keeps pressing');
  });

  it('is not filed with the works of great people', () => {
    expect(entry('improvement:mission').group).toBeUndefined();
  });

  it('names the mission on the apostle’s page', () => {
    const page = entry('unit:apostle');
    expect(page.clauses.some((clause) => clause.text.includes('[[improvement:mission|Mission]]'))).toBe(true);
  });

  it('tells how a religion spreads with roads, capitals and missions', () => {
    const religion = CONCEPT_ENTRIES.find((one) => one.id === 'concept:religion')!;
    const said = religion.clauses.map((clause) => clause.text).join(' ');
    expect(said).toContain('joined to the city by road');
    expect(said).toContain('A capital that follows presses twice as hard');
    expect(said).toContain('[[improvement:mission|missions]]');
  });
});
