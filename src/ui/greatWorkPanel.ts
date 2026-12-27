/** Basic playtest controls share the simulation's prices and refusal checks. */
import './greatWorkPanel.css';
import type { Command, CommandResult } from '../sim/commands';
import { citiesOf, capitalCityOf, hasEndedTurn, playerById, realPlayers, type City, type GameState } from '../sim/state';
import { GREAT_WORK, WORK_BOONS, WORK_BOON_IDS, type WorkYield } from '../sim/greatWorkData';
import { greatWorkProgress, greatWorkBoonError, projectionError, greatWorkPurchaseError,
  explainGreatWorkPurchase, foldGreatWorkPurchase, foldGreatWorkContribution } from '../sim/greatWork';
import { foldCityAllocation } from '../sim/yields/town';
import { buildError } from '../sim/tech';
import { techDef } from '../sim/techData';
import { technologyOfferError } from '../sim/researchOffers';
import { describeGreatWorkBoon } from '../sim/statecraft/describers';
import { seatName } from '../sim/leaderData';
import { element } from './dom';
import { figure } from './figures';
import { setDescriptorText } from './keywords';

/** Both views quote the price on input. Use the field's own limits for pointer steps too. */
export function greatWorkStepper(input: HTMLInputElement, id: string, title: string): HTMLElement {
  const row = element('span', 'work-points');
  const label = element('label', undefined, title);
  label.htmlFor = input.id = id;
  const less = element('button', 'work-step', '−');
  const more = element('button', 'work-step', '+');
  less.type = more.type = 'button';
  less.setAttribute('aria-label', 'Buy one fewer point');
  more.setAttribute('aria-label', 'Buy one more point');
  const sync = () => {
    less.disabled = input.valueAsNumber <= Number(input.min);
    more.disabled = input.valueAsNumber >= Number(input.max);
  };
  input.addEventListener('input', sync);
  sync();
  for (const button of [less, more]) {
    button.addEventListener('click', () => {
      if (button === more) input.stepUp();
      else input.stepDown();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  row.append(label, less, input, more);
  return row;
}

/** Keep the rest of the queue when a city starts, changes or stops its contribution. */
export function greatWorkQueueCommand(playerId: number, city: City, workYield: WorkYield | null): Command {
  const queue = city.queue.filter(item => item.kind !== 'project' || item.id !== 'greatWork');
  return { type: 'setCityProduction', playerId, cityId: city.id,
    queue: workYield === null ? queue : [{ kind: 'project', id: 'greatWork', workYield }, ...queue] };
}

export function renderGreatWorkPanel(state: GameState, playerId: number, send: (command: Command) => CommandResult): HTMLElement {
  const root = element('section', 'great-work-panel');
  const heading = element('h3', undefined, 'The Great Work');
  root.append(heading);
  const player = playerById(state, playerId);
  const progress = greatWorkProgress(state, playerId);
  const status = element('p', 'great-work-status');
  status.setAttribute('role', 'status');
  const blocked = state.winnerId !== null || hasEndedTurn(state, playerId);
  const button = (label: string, command: Command, problem: string | null = null) => {
    const node = element('button', 'great-work-button', label);
    node.type = 'button';
    node.disabled = blocked || problem !== null;
    if (problem) node.title = problem;
    node.addEventListener('click', () => {
      const result = send(command);
      if (!result.ok) status.textContent = result.error;
    });
    return node;
  };
  if (!progress.open) {
    root.append(element('p', undefined, 'Complete Alchemy or take a Tier V Order to open the fifth age for everyone.'));
    return root;
  }
  root.append(element('p', undefined,
    `${figure(progress.points)} / ${figure(progress.totalPoints)} points · ${progress.stages} / ${GREAT_WORK.stages.length} stages · ${progress.beads} beads, +${progress.beads * GREAT_WORK.pointsPercentPerBead}% points`));
  const bar = element('progress');
  bar.max = progress.totalPoints;
  bar.value = progress.points;
  bar.setAttribute('aria-label', 'Great Work progress');
  root.append(bar);
  if (progress.projection) {
    const city = state.cities.find(town => town.id === progress.projection!.cityId);
    root.append(element('p', undefined, `Projection in ${city?.name ?? 'your city'} finishes on turn ${progress.projection.endsTurn}. Keep control of the city until then.`));
  }

  if (progress.pendingBoons > 0) {
    root.append(element('h4', undefined, `Choose a stage boon (${progress.pendingBoons} remaining)`));
    const grid = element('div', 'great-work-choices');
    for (const id of WORK_BOON_IDS) {
      const boon = WORK_BOONS[id];
      const choice = element('div', 'great-work-choice');
      choice.append(button(boon.name, { type: 'chooseGreatWorkBoon', playerId, element: boon.element }, greatWorkBoonError(state, playerId, boon.element)));
      for (const clause of describeGreatWorkBoon(id)) {
        const words = element('p');
        setDescriptorText(words, clause.text);
        choice.append(words);
      }
      grid.append(choice);
    }
    root.append(grid);
  }
  const offer = player?.techOffers?.[0];
  if (player && offer) {
    root.append(element('h4', undefined, 'Choose a free technology'));
    const choices = element('div', 'great-work-actions');
    offer.options.forEach((id, optionIndex) => choices.append(button(techDef(id).name,
      { type: 'chooseTechnologyOffer', playerId, optionIndex }, technologyOfferError(player, optionIndex))));
    root.append(choices);
  }

  if (progress.stages < GREAT_WORK.stages.length) {
    root.append(element('h4', undefined, 'Fund the Great Work'));
    root.append(element('p', undefined, 'A contributing city sends the selected yield to the Work. Its normal production pauses. The rest of its queue stays in place.'));
    for (const city of citiesOf(state, playerId)) {
      const row = element('div', 'great-work-city');
      const funding = city.queue[0]?.kind === 'project' && city.queue[0].id === 'greatWork';
      const rate = funding ? foldGreatWorkContribution(foldCityAllocation(state, city).work) : 0;
      row.append(element('strong', undefined, `${city.name}${funding ? ` · ${figure(rate)} points per turn` : ''}`));
      const choices = element('div', 'great-work-actions');
      for (const workYield of ['production', 'science', 'culture'] as const) {
        choices.append(button(`Use ${workYield}`, greatWorkQueueCommand(playerId, city, workYield), buildError(state, playerId, 'project', 'greatWork', city)));
      }
      if (funding) choices.append(button('Stop funding', greatWorkQueueCommand(playerId, city, null)));
      row.append(choices);
      root.append(row);
    }
    const capital = capitalCityOf(state, playerId);
    if (capital) {
      const purchase = element('div', 'great-work-purchase');
      const input = element('input');
      input.type = 'number';
      input.min = '1';
      input.max = String(Math.floor(progress.totalPoints - progress.points));
      input.step = '1';
      input.value = String(Math.min(Number(input.max), Math.ceil(progress.stagePoints - progress.points % progress.stagePoints)));
      const choices = element('div', 'great-work-actions');
      const quote = () => {
        choices.replaceChildren();
        const points = Number(input.value);
        for (const currency of ['gold', 'faith'] as const) {
          const problem = greatWorkPurchaseError(state, playerId, capital.id, points, currency);
          const cost = Number.isFinite(points) && points > 0
            ? foldGreatWorkPurchase(explainGreatWorkPurchase(points, currency, state, playerId)) : 0;
          choices.append(button(`Buy for ${figure(cost)} ${currency}`,
            { type: 'buyGreatWorkPoints', playerId, cityId: capital.id, points, currency }, problem));
        }
      };
      input.addEventListener('input', quote);
      quote();
      purchase.append(greatWorkStepper(input, 'great-work-points', 'Points to buy'), choices);
      root.append(purchase);
    }
  } else {
    for (const city of citiesOf(state, playerId)) {
      if (city.queue[0]?.kind === 'project' && city.queue[0].id === 'greatWork') {
        root.append(button(`Stop funding in ${city.name}`, greatWorkQueueCommand(playerId, city, null)));
      }
    }
  }
  if (progress.stages === GREAT_WORK.stages.length && !progress.projection) {
    root.append(element('h4', undefined, 'Begin Projection'));
    root.append(element('p', undefined, `Choose a city to defend for ${GREAT_WORK.projectionTurns} turns. Starting Projection ends all your friendships. If the city changes hands, the countdown stops.`));
    const choices = element('div', 'great-work-actions');
    for (const city of citiesOf(state, playerId)) {
      choices.append(button(city.name, { type: 'beginProjection', playerId, cityId: city.id }, projectionError(state, playerId, city.id)));
    }
    root.append(choices);
  }
  const standings = element('ul', 'great-work-standings');
  for (const rival of realPlayers(state)) {
    const work = greatWorkProgress(state, rival.id);
    const projection = work.projection ? ` · Projection ends on turn ${work.projection.endsTurn}` : '';
    standings.append(element('li', undefined, `${seatName(state, rival.id)}: ${figure(work.points)} points · ${work.beads} beads${projection}`));
  }
  root.append(element('h4', undefined, 'All empires'), standings, status);
  return root;
}
