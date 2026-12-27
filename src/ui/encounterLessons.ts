/** Board lessons have no commands of their own. Read resolved public events,
 * or the local seat's own figures, before linking to the full rule. */
import type { Command, CommandResult } from '../sim/commands';
import { cityById, unitById, type GameState, type Unit } from '../sim/state';
import { deckUpgradeOf, deckUpgradePrice, nextTierOf, reformError } from '../sim/statecraft';
import { governmentsAtTier } from '../sim/statecraftData';
import { BAND_NUMERAL } from './deckBadges';
import { draftGlance } from './empireDrawer';
import { getTileAt } from '../sim/map';
import { isVisibleTo } from '../sim/visibility';
import { chargesLeft } from '../sim/improvements';
import { improvementDef } from '../sim/improvementData';
import { authorityOf, happinessOf } from '../sim/meters';
import { explainEnvoys } from '../sim/independents';
import { allianceTurn, ALLIANCE_NAME, pactBetween } from '../sim/pacts';
import { greatWorkProgress, greatWorkYield } from '../sim/greatWork';
import { GREAT_WORK } from '../sim/greatWorkData';
import { milestoneOffer } from '../sim/wagerMilestones';
import { wagerMetricText, type WagerMetric } from '../sim/wagerMilestoneData';

export interface Lesson {
  id: string;
  text: string;
  observe: string;
  entry: string;
  encounter: true;
}

const diplomacy = '#quick-diplomacy';
const abacus = '.topbar-bank.is-beads';
const work = 'project:greatWork';
const faith = '#quick-faith';
const board = '#empire-panel';

export function lesson(id: string, text: string, observe: string, entry: string): Lesson {
  return {id, text, observe, entry, encounter:true};
}

export function expansionLesson(state: GameState, seat: number, unit: Unit): Lesson | null {
  if (unit.ownerId !== seat || unit.type !== 'settler' || !state.cities.some(c => c.ownerId === seat)) return null;
  const site = getTileAt(state.map,unit.col,unit.row);
  if (!site) return null;
  const after = authorityOf(state, seat, {site});
  const tip = after < 0 ? 'Your borders would stop growing. Build up Authority before expanding.'
    : 'Compare other sites before settling. Each new citizen needs Happiness.';
  return lesson('expansion', `Happiness now ${happinessOf(state,seat)}. Authority after settling here ${after}. ${tip}`,
    '#hud-meters','concept:meters');
}

export function workerLesson(unit: Unit, available: boolean, blocked: boolean): Lesson {
  const n = chargesLeft(unit);
  const tip = available ? 'Hover an improvement to compare yields before you spend a charge.'
    : blocked ? 'Hover a dimmed improvement to see what’s missing.' : 'Move to a tile your city owns to see what you can build.';
  return lesson('worker',`${n} ${n===1?'charge':'charges'} left. ${tip}`,
    available ? '#unit-panel [data-improvement]:enabled' : blocked ? '#unit-panel [data-improvement]:disabled' : '#unit-panel .unit-actions',
    'unit:worker');
}

export function wagerLesson(state: GameState, seat: number): Lesson | null {
  const offer = milestoneOffer(state,seat);
  if (!offer || offer.closed !== undefined) return null;
  const choice = offer.options.find(o => o.metric === (offer.age===1 ? 'score' : offer.pick?.metric));
  const goal = choice?.marks[offer.reached.length];
  if (!choice || !goal) return null;
  return lesson(offer.age===1 ? 'scoreGoal' : 'pickedWager',
    `${choice.name} · ${choice.now} of ${goal}. Reach this mark before the age ends to earn a bead. Follow your wager on the Abacus.`,
    abacus,'wager:about');
}

export function campVisible(state: GameState, seat: number) {
  return state.camps.some(c => isVisibleTo(state,seat,c.col,c.row));
}

// Never keep a reference to a mutable court. A first meeting is a baseline,
// not a change of patron. The rival's identity need not be public.
export function townFacts(state: GameState, seat: number) {
  const facts = new Map<number,{name:string; mine:boolean; sources:Map<string,number>; total:number}>();
  for (const town of state.independents ?? []) {
    if (!state.players[seat].metSeats.includes(town.seat)) continue;
    const city = cityById(state,town.cityId);
    if (!city) continue;
    const lines = explainEnvoys(state,town,seat);
    facts.set(town.seat,{name:city.name,mine:town.patron===seat,
      sources:new Map(lines.map(l => [l.source,l.count])), total:lines.reduce((n,l)=>n+l.count,0)});
  }
  return facts;
}

export function townChanges(before: ReturnType<typeof townFacts>, after: ReturnType<typeof townFacts>): Lesson[] {
  const tips: Lesson[] = [];
  for (const [id,now] of after) {
    const old = before.get(id);
    if (!old) continue;
    const gain = ['quests','post','religion'].find(k => (now.sources.get(k) ?? 0) > (old.sources.get(k) ?? 0));
    const source = gain==='quests' ? 'Completing the quest' : gain==='post' ? 'A trading post' : 'Your religion';
    const change = now.mine === old.mine ? '' : now.mine ? ' You’re now its patron.' : ' You lost its patron bonus.';
    if (gain) {
      tips.push(lesson(gain==='quests'?'quest':'envoy',`${source} earned an envoy in ${now.name}. You have ${now.total} there.${change}`,diplomacy,'town:about'));
    } else if (change) {
      tips.push(lesson(now.mine?'patron':'lostPatron',`${now.name} changed patrons.${change} Compare envoys in Independent towns.`,diplomacy,'town:about'));
    }
  }
  return tips;
}

export function projectionLesson(state: GameState, seat: number, owner: number): Lesson | null {
  const projection = state.players[owner]?.work?.projection;
  if (!projection || (owner!==seat && !state.players[seat].metSeats.includes(owner))) return null;
  const city = cityById(state,projection.cityId);
  if (!city || city.ownerId !== owner) return null;
  if (owner===seat) return lesson('projection',
    `Defend ${city.name} until turn ${projection.endsTurn} to win. Projection ends your friendships. Losing the city stops the countdown.`,abacus,'concept:projection');
  const name = isVisibleTo(state,seat,city.col,city.row) ? city.name : 'the defended city';
  return lesson('rivalProjection',`A rival can win on turn ${projection.endsTurn}. Capture ${name} before then to stop Projection.`,
    abacus,'concept:projection');
}

export function workLesson(state: GameState, seat: number): Lesson | null {
  const progress = greatWorkProgress(state,seat);
  if (!progress.open || progress.projection) return null;
  if (progress.pendingBoons) return lesson('stageBoon',
    'Stage complete. Open Boons in the Great Work to choose your reward. You can choose the same element again.',abacus,work);
  if (progress.points>=progress.totalPoints) return lesson('readyProjection',
    `Choose a city you can defend for ${GREAT_WORK.projectionTurns} turns. Starting Projection ends every friendship and alliance.`,
    abacus,'concept:projection');
  return null;
}

export function actionLessons(state: GameState, seat: number, command: Command, result: CommandResult): Lesson[] {
  if (!result.ok || result.greatPersonOfferRefreshed) return [];
  const tips: Lesson[] = [];
  const local = command.playerId === seat;
  const involves = ({a,b}:{a:number;b:number}) => a===seat || b===seat;
  const push = (id:string, text:string, anchor:string, entry:string) => tips.push(lesson(id,text,anchor,entry));
  for (const event of result.greatWorkEvents ?? []) {
    if (event.kind==='projectionBroken' && event.playerId===seat)
      push('projectionLost','The countdown stopped when the city fell. Your stages are safe. Choose another city to start again.',abacus,'concept:projection');
  }
  if (local) {
    switch (command.type) {
      case 'buildImprovement': {
        const worker = unitById(state,command.unitId);
        const left = worker ? chargesLeft(worker) : 0;
        const message = left ? `${left} ${left===1?'charge':'charges'} left.` : 'That used the last charge.';
        push('improved',`${improvementDef(command.improvement).name} built. ${message} Check the tile’s yields on the map.`,board,'unit:worker');
        break;
      }
      case 'startRoute':
      case 'buyRoute':
        push('sentRoute','Your caravan is on its way. In Routes, Running shows the journey. Posts shows where a trading post has taken hold.','#quick-routes','concept:trade');
        break;
      case 'plantHolySite':
        push('foundedFaith','Your holy site spreads your religion to nearby cities. See how many citizens follow it under Spread.',faith,'concept:religion');
        break;
      case 'openMission':
        push('mission','The unit travels to its destination. Once it arrives, the mission spreads your religion there every turn.',faith,'concept:mission');
        break;
      case 'proposePact':
        push('proposedPact','Your proposal still needs an answer. Check its terms under Trade. Relations shows agreements in force.',diplomacy,'concept:friendship');
        break;
      case 'setCityProduction': {
        const yieldId = greatWorkYield(command.queue[0]);
        const city = cityById(state,command.cityId);
        if (yieldId && city) push('funded',`${city.name} contributes ${yieldId} to the Great Work. Building is paused. Select the same yield again to resume building.`,abacus,work);
        break;
      }
    }
  }
  const won = result.combats?.find(f=>f.attackerOwnerId===seat && f.capturedCityId!==null)?.capturedCityId;
  const city = won!=null ? cityById(state,won) : null;
  if (city?.ownerId===seat) {
    const effect = city.unrest ? 'Unrest pauses building, science, culture and border growth. The torch disappears when unrest ends.' : 'Check the city to see what it now produces.';
    push('capture',`You took ${city.name}. ${effect}`,board,'concept:unrest');
  }
  const siege = result.sieges?.find(s=>s.ownerId===seat);
  const under = siege && cityById(state,siege.cityId);
  if (siege && under?.ownerId===seat) push('siege',`${under.name} lost ${siege.damage} health under siege. Break the encirclement so it can heal.`,board,'concept:siege');
  const commission = result.commissions?.find(c=>c.playerId===seat);
  if (commission) push('paidCommission',`${commission.name} paid. ${commission.lines[0] ?? 'Check your reward in Council.'}`,'#drawer-culture','concept:commission');
  const pact = result.pactAgreed;
  if (pact && involves(pact)) {
    const active = pactBetween(state,pact.a,pact.b);
    if (active && pact.ask==='friendship') push('friends',
      `Friends can cross borders and can’t attack each other. From turn ${allianceTurn(active)}, check View alliances under Trade.`,diplomacy,'concept:friendship');
    else if (active && pact.ask!=='friendship') push('alliance',
      `Your ${ALLIANCE_NAME[pact.ask]} is active. Check its benefits under Manage alliance. It renews with your friendship unless either side gives notice.`,diplomacy,'concept:friendship');
  }
  const notice = result.pactNotice;
  if (notice?.notice && (notice.by===seat || notice.to===seat))
    push('notice',`Notice given. The friendship and any alliance end on turn ${notice.untilTurn} unless notice is withdrawn.`,diplomacy,'concept:friendship');
  if (result.pactsEnded?.some(involves) && !result.greatWorkEvents?.some(e=>e.kind==='projectionBegun'))
    push('expired','A friendship ended. Its open borders and any alliance ended with it. Check Relations for current ties.',diplomacy,'concept:friendship');
  const war = result.warDeclared;
  if (war && (war.byId===seat || war.onId===seat))
    push('war','War has begun. Check Relations for allies and enemies. Choose the other leader in Trade to propose peace.',diplomacy,'concept:diplomacy');
  const peace = result.peaces?.find(p=>involves(p.peace))?.peace;
  if (peace) push('peace',`Peace agreed. Neither side can declare war again before turn ${peace.truceUntilTurn}.`,diplomacy,'concept:diplomacy');
  const bead = result.beads?.find(a=>a.playerId===seat);
  if (bead) {
    const claim = result.wagerClaims?.find(c=>c.playerId===seat);
    const source = claim ? wagerMetricText(claim.wager as WagerMetric)?.name ?? bead.name : bead.name;
    push('beads',`${source} earned a bead. Each bead adds ${GREAT_WORK.pointsPercentPerBead}% to Great Work points. Open the Abacus to see your total.`,abacus,'wager:about');
  }
  return tips;
}


/** Use the same price and eligibility as the button. Returning a distinct id
 * for each decision lets a later paid upgrade teach something new. */
export function orderAdvice(state: GameState, seat: number, first: boolean): {id:string; text:string} | null {
  const player = state.players[seat];
  const next = nextTierOf(state,player);
  const paying = deckUpgradeOf(state,player);
  if (paying) return {id:'bonusHand',text:'This bonus hand is separate. Your culture is still paying for the deck upgrade.'};
  if (!next) return first ? {id:'lastTier',text:'Select a card, then choose Take to add it to your collection.'} : null;
  const blocked = reformError(state,seat);
  const tier = `Tier ${BAND_NUMERAL[next]}`;
  if (blocked) return {id:'upgradeBlocked'+next,text:`Choose one Order now. ${blocked}`};
  const price = deckUpgradePrice(next);
  const cost = price.toLocaleString('en-US');
  const choice = first ? 'Take an Order or upgrade.' : `You can upgrade to ${tier} instead.`;
  const payment = player.culturePool>=price ? 'You have enough to pay now.' : 'Regular drafts pause until paid.';
  const reward = governmentsAtTier(next).length ? 'Then choose a government and a Doctrine.' : 'Tier V opens Orders only.';
  return {id:'upgradePrice'+next,
    text:`${choice} Upgrading costs this pick and ${cost} culture. ${payment} ${reward}`};
}

export function upgradeReceipt(state: GameState, seat: number): Lesson {
  const draft = draftGlance(state,state.players[seat]);
  if (draft.upgrading!==null) {
    const left = draft.cost - draft.banked;
    const time = draft.turns ? ` About ${draft.turns} ${draft.turns===1?'turn':'turns'} left.` : '';
    return lesson('payingUpgrade',`${left.toLocaleString('en-US')} more culture opens Tier ${BAND_NUMERAL[draft.upgrading]}. Drafts pause until then.${time}`,
      '#drawer-culture','concept:statecraft');
  }
  const next = draft.owed==='charter' ? 'Compare the chairs in each government before choosing.' : 'Future drafts draw from the new tier.';
  return lesson('upgrade',`Tier ${BAND_NUMERAL[draft.tier]} is open. You keep your earlier Orders. ${next}`,'#drawer-culture','concept:statecraft');
}

export function activationText(name: string, draft: Pick<ReturnType<typeof draftGlance>, 'turns'|'upgrading'|'owed'>) {
  const starts = `${name} is active.`;
  if (draft.upgrading!==null) return `${starts} Your next draft waits until the deck upgrade is paid.`;
  if (draft.owed==='card') return `${starts} A new hand is ready.`;
  if (draft.owed || draft.turns===null || draft.turns<=0) return `${starts} See its effects in In play.`;
  return `${starts} Expect your next draft in about ${draft.turns} ${draft.turns===1?'turn':'turns'}.`;
}
