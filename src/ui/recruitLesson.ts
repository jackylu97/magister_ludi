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
  return `Move to an open tile inside your borders and build there. A citizen working it earns +${yields[yieldName]} ${yieldName} per turn before bonuses.`;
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
  const summary = extra > 0
    ? `You have ${extra + 1} actions. ` + (both ? 'Finish with an Act to build a Work as well. ' : '')
      + 'You earn the legacy when the unit retires.'
    : both ? 'Use the Act first to keep the unit. Build the Work to earn the legacy.'
    : 'Choose one action. Your Great Person then retires and leaves a legacy.';
  return {
    key: `recruit:${family}`, name, family, portrait: greatPersonPaintingUrl(id),
    act: { name: familyVerb(family, 'act'), text: describeAct(state, unit, family) },
    work: { name: familyVerb(work, 'work'), text: describeWork(work) },
    summary,
  };
}

type RecruitLesson = NonNullable<ReturnType<typeof recruitLesson>>;

/** Reading a lesson never spends the piece. Only the unit panel can do that. */
export function showRecruitLesson(lesson: RecruitLesson, finish: (select: boolean) => void) {
  const dialog = element('dialog', 'first-dialog guide-person');
  dialog.setAttribute('aria-labelledby', 'guide-person-name');
  const family = lesson.family[0].toUpperCase() + lesson.family.slice(1);
  const body = element('div', 'gp-lesson-body');
  if (lesson.portrait) {
    const portrait = element('img');
    portrait.alt = '';
    portrait.src = lesson.portrait;
    portrait.onerror = () => portrait.remove();
    body.append(portrait);
  }
  const copy = element('div');
  const name = element('h3', '', lesson.name);
  name.id = 'guide-person-name';
  copy.append(element('div', 'gp-lesson-family', `Great ${family}`), name);
  for (const kind of ['act', 'work'] as const) {
    const action = lesson[kind];
    const heading = element('h4');
    heading.append(element('span', '', kind === 'act' ? 'Act' : 'Work'), action.name);
    copy.append(heading, element('p', '', action.text));
  }
  body.append(copy);
  const form = element('form');
  form.method = 'dialog';
  const later = element('button', '', 'Later');
  later.value = 'later';
  const select = element('button', '', `Select ${family}`);
  select.value = 'select';
  select.autofocus = true;
  form.append(later, select);
  dialog.append(body, element('p', 'gp-lesson-summary', lesson.summary), form);
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => {
    dialog.remove();
    finish(dialog.returnValue === 'select');
  };
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
