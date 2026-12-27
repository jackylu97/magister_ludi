import { describe, expect, it } from 'vitest';
import { ORDER_IDS, SMALL_SET_ORDER_IDS, isBoon, isCharter, orderDef } from '../../src/sim/statecraftData';
import { compendiumSections, guideMatch } from '../../src/ui/compendium';
import { cardLesson, draftReminder, openingCue, references, type Opening } from '../../src/ui/firstGame';
import { lessonPictures } from '../../src/ui/guideScenes';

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

  it('marks clickable choices separately from the queue and the draft estimate', () => {
    const build = openingCue({...start, city:true});
    expect(build?.text).toMatch(/Scout.*Warrior/);
    expect(build?.choices).toBe('build');
    const leave = openingCue({...start, city:true, queued:true});
    expect(leave?.observe).toContain('city-prod');
    expect(leave?.target).toContain('.city-leave');
    expect(leave?.text).toMatch(/×.*Escape/);
    const tech = openingCue({...start, chart:true});
    expect(tech?.target).toContain('.tech-node');
    expect(tech?.target).not.toContain('hint');
    expect(draftReminder(1,3).text).toContain('1 turn,');
    expect(draftReminder(6,4).text).toMatch(/6 turns.*4 cards/);
    expect(draftReminder(null,3).text).not.toMatch(/null|turns/);
    expect(draftReminder(6,3).target).toBeUndefined();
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

  it('links every hint and common search phrase to a published entry', () => {
    const ids = new Set(compendiumSections().flatMap(s => s.entries.map(e => e.id)));
    for (const id of Object.values(references)) expect(ids.has(id),id).toBe(true);
    for (const term of [' Council ', 'victory','Projection', 'government', 'envoys', 'roads','celebration']) {
      expect(ids.has(guideMatch(term) ?? ''),term).toBe(true);
    }
    expect(guideMatch(' Council ')).toBe('concept:playingOrder');
    expect(guideMatch('no such phrase')).toBeUndefined();
  });

  it('uses three real screenshots with descriptions in both presentations', () => {
    const files = Object.keys(import.meta.glob('../../public/pamphlet/first-*.jpg', { query: '?url' }));
    const pictures = Object.values(lessonPictures);
    expect(new Set(pictures.map(pic => pic.src)).size).toBe(3);
    for (const { src, alt } of pictures) {
      expect(alt.length).toBeGreaterThan(20);
      expect(files).toContain('../../public' + src);
    }
  });
});
