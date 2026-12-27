import { describe, expect, it } from 'vitest';
import { ORDER_IDS, SMALL_SET_ORDER_IDS, isBoon, isCharter, orderDef } from '../../src/sim/statecraftData';
import { compendiumSections, guideMatch } from '../../src/ui/compendium';
import { cardLesson, openingCue, references, topics, type Opening } from '../../src/ui/firstGame';
import { lessonPicture } from '../../src/ui/guideScenes';

const start: Opening = {
  hasSettler: true, selected: null, hasCity: false, queued: false, researched: false,
  moved: false, hasMover: true, city: false, chart: false, ready: false,
};

function cue(overrides: Partial<Opening>) {
  return openingCue({ ...start, ...overrides })?.id;
}

describe('guidance on the first turn', () => {
  it('follows a player who explores or researches before founding', () => {
    expect(cue({})).toBe('selectSettler');
    expect(cue({selected:'scout'})).toBe('movement');
    expect(cue({chart:true})).toBe('chooseResearch');
    expect(cue({chart:true, researched:true})).toBe('return');
    expect(cue({researched:true, moved:true, selected:'settler'})).toBe('foundCapital');
    expect(cue({researched:true, moved:true, hasCity:true, city:true})).toBe('chooseProduction');
    expect(cue({researched:true, moved:true, hasCity:true, queued:true, ready:true})).toBe('endTurn');
  });

  it('leaves the city before teaching research or movement and respects blockers', () => {
    const city = {hasCity:true, hasSettler:false, queued:true};
    expect(cue({...city,city:true})).toBe('leaveCity');
    expect(cue(city)).toBe('chooseResearch');
    expect(cue({...city,researched:true})).toBe('movement');
    expect(cue({...city,researched:true,hasMover:false})).toBe('jobs');
    expect(cue({...city,researched:true,moved:true})).toBe('jobs');
  });

  it('distinguishes every kind of reward in both deck sizes', () => {
    const kinds = new Set<string>();
    for (const id of [...ORDER_IDS,...SMALL_SET_ORDER_IDS]) {
      const def = orderDef(id);
      const lesson = cardLesson(id);
      expect(lesson.id,id).toBe(isCharter(id) ? 'charter' : isBoon(id) ? 'boon' : def.commission ? 'commission' : 'seat');
      expect(lesson.text).toContain(def.name);
      kinds.add(lesson.id);
    }
    expect([...kinds].sort()).toEqual(['boon','charter','commission','seat']);
  });

  it('links every library topic and common search phrase to a published entry', () => {
    const ids = new Set(compendiumSections().flatMap(s => s.entries.map(e => e.id)));
    for (const id of [...topics.map(row => row[1]),...Object.values(references)]) expect(ids.has(id),id).toBe(true);
    for (const term of [' Council ', 'victory','Projection', 'government', 'envoys', 'roads','celebration']) {
      expect(ids.has(guideMatch(term) ?? ''),term).toBe(true);
    }
    expect(guideMatch(' Council ')).toBe('concept:playingOrder');
    expect(guideMatch('no such phrase')).toBeUndefined();
  });

  it('renders distinct illustrations and takes the per-bead effect from the game', () => {
    expect(lessonPicture('move',7)).toContain('lesson-walk');
    expect(lessonPicture('orders',7)).toContain('lesson-seat');
    expect(lessonPicture('winning',7)).toContain('+7% per bead');
    expect(lessonPicture('winning',9)).toContain('+9% per bead');
  });
});
