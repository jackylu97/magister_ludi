import { describe, expect, it } from 'vitest';
import { foundCityAt } from '../../src/sim/cities';
import { familyVerb, type GreatPersonId } from '../../src/sim/greatPeopleData';
import { bumpRevision, createUnit } from '../../src/sim/state';
import { recruitLesson } from '../../src/ui/recruitLesson';
import { at, bareState } from '../sim/improvementHelpers';

function recruit(id: GreatPersonId) {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 4, 4));
  const unit = createUnit(state, 0, 'greatPerson', city.col, city.row, id);
  bumpRevision(state);
  return { state, read: () => recruitLesson(state, unit)! };
}

describe('first Great Person of each type', () => {
  it.each([
    ['ahmes', 'scholar', 'Great Scholar', 'science', 'science'],
    ['ilimilku', 'artist', 'Great Artist', 'culture', 'culture'],
    ['bezalel', 'engineer', 'Great Engineer', 'nearest city', 'production'],
    ['lamassi', 'merchant', 'Great Merchant', 'gold', 'gold'],
    ['sinuhe', 'general', 'Great General', 'heal', 'claim'],
  ] as const)('explains both actions on the unit panel for %s', (id, family, title, act, work) => {
    const { read } = recruit(id);
    const lesson = read();
    expect(lesson.key).toBe(`recruit:${family}`);
    expect(lesson.title).toBe(`You’ve earned a ${title}`);
    expect(lesson.portrait).toContain(`${id}.jpg`);
    expect(lesson.act.name).toBe(familyVerb(family, 'act'));
    expect(lesson.act.text).toContain(act);
    expect(lesson.work.name).toBe(familyVerb(family, 'work'));
    expect(lesson.work.text).toContain(work);
    expect(lesson.summary).toContain('Choose one action');
  });

  it('explains when the Scholar needs a research target', () => {
    const { state, read } = recruit('ahmes');
    state.players[0].researching = null;
    expect(read().act.text).toContain('Choose a technology');
    state.players[0].researching = 'alchemy';
    expect(read().act.text).not.toContain('Choose a technology');
  });

  it('accounts for an extra action and the ability to build after acting', () => {
    const { state, read } = recruit('ahmes');
    const sc = state.players[0].statecraft;
    sc.slots.push({ card: 'theUniversalGenius', sealedUntil: state.turn });
    bumpRevision(state);
    expect(read().summary).toContain(`“${read().act.name}” first, then “${read().work.name}”`);
    sc.slots.push({ card: 'theCollectedWorks', sealedUntil: state.turn });
    bumpRevision(state);
    expect(read().summary).toContain('2 actions');
    expect(read().summary).toContain(`Finish with “${read().act.name}”`);
  });

  it('uses the replacement Academy but keeps the original Act and tutorial key', () => {
    const { state, read } = recruit('lamassi');
    state.players[0].statecraft.doctrines.push('thePlatonicAcademy');
    bumpRevision(state);
    expect(read().key).toBe('recruit:merchant');
    expect(read().act.name).toBe(familyVerb('merchant', 'act'));
    expect(read().work.name).toBe(familyVerb('scholar', 'work'));
    expect(read().work.text).toContain('+4 science');
  });
});
