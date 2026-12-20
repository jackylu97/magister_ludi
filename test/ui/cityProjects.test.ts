/**
 * Where the city panel puts a newly pressed build row, and the line that says
 * a city project completed.
 *
 * Since the city projects of 2026-12-20 a project completes and leaves the
 * queue like a building, so a new row goes at the back, behind it. The Great
 * Work project is the one row that never leaves, so a new row goes in front of
 * it. `insertionIndex` is that decision taken out of the panel's DOM, because
 * this suite has no jsdom.
 *
 * The completion notice is built from the reducer's own report, so its figures
 * are what was banked.
 */

import { describe, expect, it } from 'vitest';

import type { ProjectCompletionReport } from '../../src/sim/cities';
import type { QueueItem } from '../../src/sim/state';
import { insertionIndex } from '../../src/ui/cityPanel';
import { projectCompletionNotice } from '../../src/ui/controls';

const WARRIOR: QueueItem = { kind: 'unit', id: 'warrior' };
const GRANARY: QueueItem = { kind: 'building', id: 'granary' };
const FAIR: QueueItem = { kind: 'project', id: 'fair' };
const SYMPOSIUM: QueueItem = { kind: 'project', id: 'symposium' };
const GREAT_WORK: QueueItem = { kind: 'project', id: 'greatWork' };

describe('a new build row goes at the back', () => {
  it('appends to any queue of things that complete', () => {
    expect(insertionIndex([])).toBe(0);
    expect(insertionIndex([WARRIOR])).toBe(1);
    expect(insertionIndex([WARRIOR, GRANARY])).toBe(2);
  });

  it('goes behind a city project, because a city project completes', () => {
    expect(insertionIndex([FAIR])).toBe(1);
    expect(insertionIndex([WARRIOR, FAIR])).toBe(2);
    expect(insertionIndex([WARRIOR, FAIR, SYMPOSIUM])).toBe(3);
  });

  it('goes in front of a standing Great Work row, which never leaves', () => {
    expect(insertionIndex([GREAT_WORK])).toBe(0);
    expect(insertionIndex([WARRIOR, GREAT_WORK])).toBe(1);
    expect(insertionIndex([FAIR, GREAT_WORK])).toBe(1);
  });
});

describe('the completion notice', () => {
  const report: ProjectCompletionReport = {
    cityId: 1,
    cityName: 'Uruk',
    playerId: 0,
    project: 'fair',
    name: 'The Fair',
    cost: 70,
    burst: { yield: 'gold', amount: 70 },
    renown: { family: 'merchant', amount: 14 },
    expiresTurn: 20,
  };

  it('says what the project paid, with the turns its effect has left', () => {
    expect(projectCompletionNotice(report, 11)).toBe(
      'The Fair completed in Uruk: +70💰, +14 renown toward great merchants, and its effect for 9 turns',
    );
  });

  it('names no family for renown toward none', () => {
    const text = projectCompletionNotice(
      { ...report, project: 'procession', name: 'The Procession', burst: { yield: 'faith', amount: 70 }, renown: { family: null, amount: 14 } },
      10,
    );
    expect(text).toBe('The Procession completed in Uruk: +70🕯, +14 renown, and its effect for 10 turns');
  });
});
