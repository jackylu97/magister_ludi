import { projectionCity } from './workRace';
/** Board lessons have no commands of their own. Read resolved public events,
 * or the local seat's own figures, before linking to the full rule. */
import type { Command, CommandResult } from '../sim/commands';
import { citiesOf, cityById, foundedReligion, hasEndedTurn, isBarbarian, realPlayers, unitById, type GameState, type Unit } from '../sim/state';
import { deckUpgradeOf, deckUpgradePrice, nextTierOf, reformError } from '../sim/statecraft';
import { governmentsAtTier } from '../sim/statecraftData';
import { BAND_NUMERAL } from './deckBadges';
import { draftGlance, routesDoorGate } from './empireDrawer';
import { getTileAt } from '../sim/map';
import { availableRites, isApostle, isProphet, missionaryProblem, plantHolySiteError, riteCostFor, riteError, riteTurnsFor } from '../sim/religion';
import { riteDef } from '../sim/religionData';
import { openMissionError } from '../sim/missionErrands';
import { anyRouteSlotOpen, idleTraders, routeModesAvailable } from '../sim/trade';
import { purchaseError } from '../sim/purchase';
import { proposePactError } from '../sim/pactVerbs';
import { buildError } from '../sim/tech';
import { isVisibleTo, townKnownTo } from '../sim/visibility';
import { chargesLeft } from '../sim/improvements';
import { improvementDef } from '../sim/improvementData';
import { authorityOf, happinessOf } from '../sim/meters';
import { courtOf, explainEnvoys, townPeaceTurn } from '../sim/independents';
import { ALLIANCE_TYPES, ALLIANCE_NAME, pactBetween } from '../sim/pacts';
import { greatWorkProgress, greatWorkYield, greatWorkProjectError, projectionError, greatWorkBoonError } from '../sim/greatWork';
import { GREAT_WORK, WORK_BOON_IDS, WORK_BOONS } from '../sim/greatWorkData';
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

// A door can open well before there is anything useful behind it. Check the
// same targets and prices the commands use. These are live, never queued.
export const encounterIds = ['towns','enemy','allianceReady','trade','religion','work'] as const;
export type EncounterId = typeof encounterIds[number];

export function boardEncounter(state: GameState, seat: number, id: EncounterId) {
  const player = state.players[seat];
  if (!player || player.eliminated || state.winnerId !== null || hasEndedTurn(state, seat)) return null;
  const cue = (text: string, target: string) => ({id, text, target, encounter:true});
  switch (id) {
    case 'towns': {
      const town = state.independents?.find(t =>
        player.metSeats.includes(t.seat) && cityById(state,t.cityId)?.ownerId===t.seat &&
        courtOf(t,seat)?.quest && townPeaceTurn(state,t,seat)===null);
      return town ? cue('Open Independent towns in Diplomacy to see your new quest and compare envoys.', diplomacy) : null;
    }
    case 'enemy': {
      const rivals = realPlayers(state).filter(p => p.id!==seat && !p.eliminated && player.metSeats.includes(p.id));
      if (!rivals.length) return null;
      const canAsk = rivals.some(p => proposePactError(state,seat,p.id,'friendship')===null);
      return cue('Open Relations in Diplomacy to see how the leaders you’ve met are connected.' +
        (canAsk ? ' You can propose friendship under Trade.' : ''), diplomacy);
    }
    case 'allianceReady': {
      const ready = realPlayers(state).some(p => {
        if (p.id===seat || p.eliminated || !player.metSeats.includes(p.id)) return false;
        const pact = pactBetween(state,seat,p.id);
        return pact && !pact.alliance && ALLIANCE_TYPES.some(kind => proposePactError(state,seat,p.id,kind)===null);
      });
      return ready ? cue('You can propose an alliance. In Diplomacy, open Trade with a friend and choose View alliances.',diplomacy) : null;
    }
    case 'trade': {
      if (routesDoorGate(state, seat) || !anyRouteSlotOpen(state,seat)) return null;
      const idle = idleTraders(state,seat).length > 0;
      for (const from of citiesOf(state,seat)) {
        if (!idle && purchaseError(state,seat,from.id,{kind:'route'},'gold')) continue;
        for (const to of state.cities) {
          if (to.id===from.id || isBarbarian(state,to.ownerId)) continue;
          if (to.ownerId!==seat && (!player.metSeats.includes(to.ownerId) || !townKnownTo(state,seat,to))) continue;
          const modes = routeModesAvailable(state,seat,from.id,to.id);
          if (!modes.length) continue;
          const action = idle ? 'Send your idle caravan for free.' : 'Compare the hire price with income per turn.';
          return cue(`Open Routes. ${action} ${modes.includes('land')?'Land routes also build roads.':'Sea routes don’t build roads.'}`, '#quick-routes');
        }
      }
      return null;
    }
    case 'religion': {
      const rites = availableRites(state,seat);
      if (!rites.length) return null;
      for (const city of citiesOf(state,seat)) {
        // The first lesson should never require replacing a rite already in effect.
        const rite = rites.find(r => riteError(state,seat,city.id,r)===null);
        if (!rite) continue;
        const turns = riteTurnsFor(state,seat,rite,city);
        const effect = turns===null ? 'It takes effect at once.' : `It lasts ${turns} ${turns===1?'turn':'turns'}.`;
        return cue(`Open Faith to perform ${riteDef(rite).name} in ${city.name} for ${riteCostFor(state,seat,city)} faith. ${effect}`, faith);
      }
      return null;
    }
    case 'work': {
      if (greatWorkProjectError(state,seat) || greatWorkProgress(state,seat).pendingBoons) return null;
      const cities = citiesOf(state,seat);
      if (cities.some(c => greatWorkYield(c.queue[0]))) return null;
      return cities.some(c => buildError(state,seat,'project','greatWork',c)===null)
        ? cue('Open the Abacus and choose The Great Work. Under Funding, select a yield for one town. Building there will pause.',abacus)
        : null;
    }
  }
}

export function ministryLesson(state: GameState, seat: number, unit: Unit): Lesson | null {
  if (unit.ownerId!==seat || (!isProphet(unit) && !isApostle(unit)) || unit.missionTo!==undefined || hasEndedTurn(state,seat)) return null;
  if (!foundedReligion(state,seat)) {
    if (!isProphet(unit) || plantHolySiteError(state,seat,unit.id)) return null;
    return lesson('prophet','You can found a religion here. Its holy site spreads your faith to nearby cities.',
      '#unit-panel .unit-actions','concept:foundingReligion');
  }
  if (missionaryProblem(state,seat,unit.id)) return null;
  if (!state.cities.some(c => openMissionError(state,seat,unit.id,c.id)===null)) return null;
  return lesson('missionUnit','Choose Open a mission to send this unit to a town. Once open, the mission spreads your religion there every turn.',
    '#unit-panel .unit-actions','concept:mission');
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

export function workerLesson(unit: Unit, hasBuild: boolean): Lesson | null {
  const n = chargesLeft(unit);
  if (unit.type!=='worker' || !hasBuild || !n) return null;
  return lesson('worker',`${n} ${n===1?'charge':'charges'} left. Hover an improvement to compare yields before you spend a charge.`,
    '#unit-panel [data-improvement]:enabled','unit:worker');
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
  const name = projectionCity(state,seat,owner,projection) ?? 'the defended city';
  return lesson('rivalProjection',`A rival can win on turn ${projection.endsTurn}. Capture ${name} before then to stop Projection.`,
    abacus,'concept:projection');
}

export function workLesson(state: GameState, seat: number): Lesson | null {
  const progress = greatWorkProgress(state,seat);
  if (!progress.open || progress.projection || hasEndedTurn(state,seat)) return null;
  if (progress.pendingBoons) {
    if (!WORK_BOON_IDS.some(id => greatWorkBoonError(state,seat,WORK_BOONS[id].element)===null)) return null;
    return lesson('stageBoon',
      'Stage complete. Open The Great Work on the Abacus and choose a reward under Boons.',abacus,work);
  }
  if (progress.points>=progress.totalPoints && citiesOf(state,seat).some(c => projectionError(state,seat,c.id)===null)) return lesson('readyProjection',
    `In The Great Work, start Projection in a city you can defend for ${GREAT_WORK.projectionTurns} turns. This ends your friendships and alliances.`,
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
      push('projectionLost','The city fell, stopping Projection. You keep your completed stages.',abacus,'concept:projection');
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
        if (!result.pactAgreed) push('proposedPact','Your proposal still needs an answer. Check its terms under Trade. Relations shows agreements in force.',diplomacy,'concept:friendship');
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
      'Friends can cross borders and can’t attack each other. See your friendship in Relations.',diplomacy,'concept:friendship');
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
    push('war','War has begun. Check Relations to see who is fighting and who is allied.',diplomacy,'concept:diplomacy');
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
