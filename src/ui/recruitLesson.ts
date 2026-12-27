import { projectEffectTurns } from '../sim/cities';
import { actHolding, canWorkAfterFinalAct, extraPersonActions, familyLayingWork, personOf } from '../sim/greatPeople';
import { familyVerb, greatPersonDef, type Family } from '../sim/greatPeopleData';
import { improvementDef, improvementYield, workForFamily } from '../sim/improvementData';
import { RULES } from '../sim/rulesData';
import type { GameState, Unit } from '../sim/state';
import { element } from './dom';
import { greatPersonPaintingUrl } from './greatPersonPaintings';

const mainYield = { scholar: 'science', merchant: 'gold', artist: 'culture', engineer: 'production' } as const;

function describeAct(state: GameState, unit: Unit, family: Family): string {
  const player = state.players[unit.ownerId];
  if (family === 'general') {
    const { generalRadius, generalCombat, generalTurns } = RULES.greatPeople;
    return `Fully heal your units within ${generalRadius} hexes of the General. They gain +${generalCombat} strength for ${generalTurns} turns.`;
  }
  const turns = projectEffectTurns(state, unit.ownerId);
  if (family === 'engineer') {
    return `Rush construction in your nearest city. A Harvest Feast also gives it food now and boosts food and happiness for ${turns} turns.`;
  }
  const burst = actHolding(state, player, unit)?.burst;
  const yieldName = mainYield[family];
  const amount = burst ? `${burst.amount} ${burst.yield}` : yieldName;
  const research = family === 'scholar' && player.researching === null ? 'Choose a technology first. ' : '';
  return `${research}Each city gains ${amount} now, then extra ${yieldName} and happiness for ${turns} turns.`;
}

function describeWork(family: Family): string {
  const id = workForFamily(family);
  if (!id) return 'This Great Person has no Work to build.';
  const yields = improvementYield(id);
  if (family === 'general') {
    const defence = improvementDef(id).defense;
    return `Build just inside your border to claim adjacent land, even from rivals. Defenders gain +${defence} strength. Working the tile adds +${yields.production} production.`;
  }
  const yieldName = mainYield[family];
  return `Move to an open tile in your territory and build there. A citizen working it earns +${yields[yieldName]} ${yieldName} per turn before bonuses.`;
}

// The unit panel uses the same two verbs. A card can replace this person's
// Work with an Academy without changing their Act or their family.
export function recruitLesson(state: GameState, unit: Unit) {
  const id = personOf(unit);
  if (!id) return null;
  const { name, family } = greatPersonDef(id);
  const work = familyLayingWork(state, unit.ownerId, family);
  const player = state.players[unit.ownerId];
  const extra = extraPersonActions(state, player, family);
  const both = canWorkAfterFinalAct(state, player, unit);
  const actName = familyVerb(family, 'act');
  const workName = familyVerb(work, 'work');
  const summary = extra > 0
    ? `${name} has ${extra + 1} actions. ` + (both
      ? `Finish with “${actName}” to use “${workName}” as well.`
      : 'You earn the legacy after the last action.')
    : both ? `${name} can do both. Use “${actName}” first, then “${workName}” to earn the legacy.`
    : `Choose one action on the map. ${name} then retires and leaves your empire a legacy.`;
  return {
    key: `recruit:${family}`, name, family, portrait: greatPersonPaintingUrl(id),
    title: `You’ve earned a Great ${family[0].toUpperCase()}${family.slice(1)}`,
    act: { name: actName, text: describeAct(state, unit, family) },
    work: { name: workName, text: describeWork(work) },
    summary,
  };
}

type RecruitLesson = NonNullable<ReturnType<typeof recruitLesson>>;

/** Reading a lesson never spends the piece. Only the unit panel can do that. */
export function showRecruitLesson(lesson: RecruitLesson, finish: (select: boolean) => void) {
  const dialog = element('dialog', 'first-dialog guide-person');
  dialog.setAttribute('aria-labelledby', 'guide-person-label guide-person-title');
  const book = element('div', 'first-book');
  const content = element('div', 'fb-content');
  if (lesson.portrait) {
    const portrait = element('img', 'guide-person-portrait');
    portrait.alt = '';
    portrait.src = lesson.portrait;
    const banner = element('div', 'guide-person-banner');
    banner.append(portrait);
    portrait.onerror = () => banner.remove();
    content.append(banner);
  }
  const label = element('div', 'guide-person-label', 'Tutorial');
  label.id = 'guide-person-label';
  const title = element('h3', '', lesson.title);
  title.id = 'guide-person-title';
  content.append(label, title, element('p', '', lesson.summary));
  for (const action of [lesson.act, lesson.work]) {
    content.append(element('h4', '', action.name), element('p', '', action.text));
  }
  const form = element('form', 'fb-actions');
  form.method = 'dialog';
  const later = element('button', 'fb-play', 'Later');
  later.value = 'later';
  const select = element('button', 'fb-next', `Select ${lesson.name} →`);
  select.value = 'select';
  select.autofocus = true;
  form.append(later, select);
  book.append(content, form);
  dialog.append(book);
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => {
    dialog.remove();
    finish(dialog.returnValue === 'select');
  };
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
