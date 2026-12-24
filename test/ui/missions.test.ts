/**
 * The player's side of missions (`docs/plans/missions-2026-12-23.md`): the
 * list of towns a preacher can be sent to, and the Compendium's words.
 */

import { describe, expect, it } from 'vitest';

import { RULES } from '../../src/sim/rulesData';
import { bumpRevision, createUnit } from '../../src/sim/state';
import { VISIBLE } from '../../src/sim/visibility';
import { CONCEPT_ENTRIES } from '../../src/ui/compendiumText';
import { missionChoices, missionPayWords } from '../../src/ui/missionChooser';
import { faithTabsWorld } from './faithTabHelpers';

const R = RULES.religion;

describe('the list of towns', () => {
  function world() {
    const made = faithTabsWorld();
    made.state.visibility[0]!.fill(VISIBLE);
    const apostle = createUnit(made.state, 0, 'apostle', made.uruk.col, made.uruk.row);
    bumpRevision(made.state);
    return { ...made, choices: () => missionChoices(made.state, 0, apostle.id) };
  }

  it('gives what each town would pay, from the rules', () => {
    const { lagash, choices } = world();
    const row = choices().find((one) => one.cityId === lagash.id)!;
    expect(row.ours).toBe(false);
    expect(row.faith).toBe(R.missionFaith + Math.floor(lagash.population / R.missionCitizensPerFaith));
    expect(row.culture).toBe(R.missionCulture);
    expect(missionPayWords(row)).toContain(`+${row.faith}`);
  });

  it('says why a town is refused', () => {
    const { state, ours, lagash, choices } = world();
    lagash.missions = [{ by: 0, religion: ours.id, opensTurn: state.turn }];
    bumpRevision(state);
    expect(choices().find((one) => one.cityId === lagash.id)!.blocked).toContain('already has a mission');
  });
});

describe('the Compendium’s missions', () => {
  const said = (id: string): string =>
    CONCEPT_ENTRIES.find((one) => one.id === id)!.clauses.map((clause) => clause.text).join(' ');

  it('has a page with no figure in its prose', () => {
    expect(said('concept:mission')).toContain('A mission stays when the town changes hands');
    expect(said('concept:mission')).not.toMatch(/\d/);
  });

  it('is linked from how a religion spreads', () => {
    const religion = said('concept:religion');
    expect(religion).toContain('joined to the city by road');
    expect(religion).toContain('A capital that follows presses twice as hard');
    expect(religion).toContain('[[concept:mission|mission]]');
  });
});
