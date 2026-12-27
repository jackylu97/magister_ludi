/** Guidance reads the local player's board after an accepted action. It does
 * not select a unit, move the camera, or submit commands. */
import { describeCard, offerSize, slotOrderError, stripRefs } from '../sim/statecraft';
import type { Game } from '../sim/game';
import { recruitLesson, showRecruitLesson } from './recruitLesson';
import { logDigest } from './saveCheckpoints';
import type { Command, CommandResult } from '../sim/commands';
import {
  actionLessons, activationText, boardEncounter, campVisible, encounterIds, expansionLesson, lesson, ministryLesson, orderAdvice, projectionLesson,
  townChanges, townFacts, upgradeReceipt, wagerLesson, workerLesson, workLesson, type Lesson,
} from './encounterLessons';
import { currentWagerAge } from '../sim/wagerMilestoneData';
import { realPlayers, hasEndedTurn, type GameState, type Unit } from '../sim/state';
import { isBoon, isCharter, isOrderId, orderDef, type OrderId } from '../sim/statecraftData';
import { END_TURN_LABELS } from './endTurnList';
import { unitAwaitsOrders } from '../sim/units';
import { draftGlance } from './empireDrawer';
import { authorityOf, happinessOf } from '../sim/meters';
import { bookmarkPlacement, setRunWalkthrough, createGuideStore, markCompleted, markSeen, withPreferences, resetLessons, type GuideStorage } from './guideStorage';
import { answerGuideQuestion, type GuideMode } from './guideModel';
import { placeCard, type Rect, type TutorialSignal } from './tutorial';

interface Board { history?: Pick<Game, 'config' | 'log'>; state: GameState; seat: number; selected: string | null; unit?: Unit | null }
interface Options {
  storage: GuideStorage | null;
  boardAnchor(name: string): Rect | null;
  board(): Board | null;
  waitFor(): boolean;
  openEntry(id: string): void;
}

export const references: Record<string,string> = {
  allianceReady: 'concept:friendship', worker: 'unit:worker', trade: 'concept:trade', diplomacy: 'concept:diplomacy', towns: 'town:about',
  religion: 'concept:religion', combat: 'concept:combat', enemy: 'concept:diplomacy', beads: 'wager:about',
  work: 'project:greatWork', projection: 'concept:projection', starving: 'concept:cities',
  overreach: 'concept:meters', unhappy: 'concept:meters', chooseResearch: 'concept:technology',
  seat: 'concept:playingOrder', firstHand: 'concept:playingOrder', upgrade: 'concept:statecraft',
  chooseProduction: 'concept:cities', leaveCity: 'concept:cities', foundCapital: 'unit:settler',
  selectSettler: 'unit:settler', movement: 'intro:howToPlay', draftClock: 'concept:statecraft',
  return: 'concept:technology', endTurn: 'intro:aTurn', jobs: 'intro:aTurn',
};

interface Cue {
  id: string;
  text: string;
  target?: string;
  // Only actions get a ring. A pointer connects a note to a read-only detail.
  observe?: string;
  choices?: 'technology' | 'build';
  piece?: string;
  entry?: string;
  encounter?: boolean;
}

// The offer stays behind this short introduction, so closing it (including
// with Escape) returns focus to the first reward without committing a pick.
export function showRuinsIntro(host: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.className = 'first-dialog guide-ruins';
  dialog.setAttribute('aria-labelledby','ruins-title');
  dialog.innerHTML = `<h3 id="ruins-title">Ancient ruins</h3>
    <p>Your unit found a treasure. The first empire to reach these ruins gets to choose one reward.</p>
    <p>Compare the cards, then select one and choose Take.</p>
    <form method="dialog"><button type="submit" autofocus>See rewards</button></form>`;
  dialog.onkeydown = e => e.stopPropagation();
  dialog.onclose = () => dialog.remove();
  host.append(dialog);
  dialog.showModal();
}

export interface Opening {
  hasSettler: boolean; selected: string | null; hasCity: boolean; queued: boolean; researched: boolean;
  moved: boolean; hasMover: boolean; city: boolean; chart: boolean; ready: boolean;
}

/** The current screen gets the first opportunity. A player can do research
 * before founding or issue orders before visiting the city. */
export function openingCue(f: Opening): Cue | null {
  if (f.chart) return f.researched
    ? { id:'return', text:'Research is set. Return to the map.', target:'.scholar-close, #tech-close' }
    : { id:'chooseResearch', text:'Choose a technology. Hover to see what it unlocks.', target:'#tech-chart .tech-node[data-column]:not(.is-locked):not(.is-researched)', choices:'technology' };
  if (f.city) return !f.queued
    ? { id:'chooseProduction', text:'Choose your first build. Try a Scout to explore or a Warrior to defend your city.', target:'.city-buildables .city-buildable:is([data-unit="scout"],[data-unit="warrior"]):enabled', choices:'build' }
    : { id:'leaveCity', text:'Your build queue starts here. Click × at the top right or press Escape to return to the map.', target:'.city-band .city-leave', observe:'.city-work .city-prod' };
  if (f.selected && f.selected !== 'settler' && !f.moved)
    return { id:'movement', text:'Right-click a tile to move. Or press M, then click.', observe:'#unit-panel .unit-header' };
  if (!f.hasCity && f.hasSettler) return f.selected === 'settler'
    ? { id:'foundCapital', text:'Choose Found City to settle here.', target:'#unit-panel [data-shortcut="B"]' }
    : { id:'selectSettler', text:'Select your Settler.', piece:'settler' };
  if (!f.researched) return { id:'chooseResearch', text:'Choose your first research.', target:'#hud-research' };
  if (f.hasCity && !f.queued) return { id:'chooseProduction', text:'Open your city to choose a build.', target:'#end-turn' };
  if (!f.moved && f.hasMover) return {id:'movement', text:'Select a unit to explore.', piece:'mover'};
  return f.ready ? {id:'endTurn', text:'End your turn. Enter works too.', target:'#end-turn'}
    : {id:'jobs', text:'Follow the next action here.', target:'#end-turn'};
}

export function draftReminder(turns: number | null, size: number): Cue {
  const when = turns === null ? 'With enough culture' : turns <= 0 ? 'Soon'
    : `In about ${turns} ${turns === 1 ? 'turn' : 'turns'}`;
  return {id:'draftClock', text:`${when}, you’ll draft one of ${size} cards. More culture brings your next draft sooner.`,
    observe:'#drawer-culture', encounter:true};
}

export function cardLesson(id: OrderId): Cue {
  const def = orderDef(id);
  const name = def.name;
  const effect = () => {
    const rule = describeCard(id).map(line => stripRefs(line.text)).find(Boolean);
    return rule && rule.length<105 ? rule[0].toUpperCase()+rule.slice(1) : null;
  };
  if (isCharter(id)) return {id:'charter', text:`${name} is permanent. ${effect() ?? 'Open its entry to see what you unlocked.'}`, entry:`order:${id}`};
  if (isBoon(id)) return {id:'boon', text:`${name} paid immediately. ${effect() ?? 'No chair needed.'}`, entry:`order:${id}`};
  if (def.commission) return {id:'commission', text:`${name} has started. Track it under Commissions in Council.`, entry:`order:${id}`};
  return {id:'seat', text:`Open Statecraft to play ${name}.`, entry:'concept:playingOrder'};
}

export function canTeachSeating(state: GameState, seat: number, card: OrderId): boolean {
  const sc = state.players[seat].statecraft;
  return !sc.pendingGovernment && !sc.pendingDoctrine &&
    sc.slots.some((slot,index) => !slot && slotOrderError(state,seat,card,index)===null);
}

const messages: Record<string,[string,string,string]> = {
  happinessDeficit:['unhappy','Low Happiness slows growth. Check the meter to see what’s costing you Happiness.', '#hud-meters'],
  authorityOverrun:['overreach','Low Authority stops border growth. Check the meter to see where your Authority goes.', '#hud-meters'],
  starved:['starving','A city lost population. Check its food and worked tiles.', '#hud-meters'],
};

export function createFirstGameGuide(o: Options) {
  const store = createGuideStore(o.storage ?? {getItem:()=>null, setItem:()=>{}});
  const prefs = () => store.read().preferences;
  const mode = () => prefs().mode;
  const enabled = () => Object.values(prefs().switches).some(Boolean);
  const done = (id: string) => store.read().completed.includes(id);
  const seen = (id: string) => store.read().seen.includes(id);
  const complete = (...ids: string[]) => store.write(markCompleted(store.read(),ids));
  const remember = (id: string) => store.write(markSeen(store.read(),[id]));
  const setMode = (value: GuideMode) => {
    store.write(withPreferences(store.read(),answerGuideQuestion(prefs(),value)));
    refresh();
  };
  const panel = document.createElement('aside');
  panel.className = 'guide-callout';
  panel.hidden = true;
  panel.innerHTML = `<div role="status"></div><div class="guide-links">
    <button type="button" class="guide-book">Compendium</button>
    <button type="button" class="guide-dismiss">Dismiss</button></div>`;
  const ring = document.createElement('div');
  ring.className = 'guide-outline';
  ring.hidden = true;
  document.body.append(ring,panel);
  const status = panel.querySelector('div')!;
  const dismiss = panel.querySelector<HTMLButtonElement>('.guide-dismiss')!;
  const book = panel.querySelector<HTMLButtonElement>('.guide-book')!;
  let active = false, opening = false, skipped = false, moved = false, startingTurn = 0;
  let firstCard: OrderId | null = null;
  let placementKey: string | null = null;
  let session = 0;
  let moment: Cue | null = null;
  let current: Cue | null = null;
  const known = new Set<string>();
  let cardSize: {width:number; height:number} | null = null;
  // At most one event receipt survives a busy turn. A decision currently
  // on screen takes precedence and old receipts expire on the next turn.
  let receipt: {cue: Lesson; turn: number} | null = null;
  let courts: ReturnType<typeof townFacts> | null = null;
  let ranks = 0;
  let payingFor: number | null = null;
  let trackChosen = false;
  let frame = 0, retry = 0;
  const visible = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector)).find(el => {
    if (!el.getClientRects().length || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    return r.width>0 && r.height>0 && r.left<innerWidth && r.right>0 && r.top<innerHeight && r.bottom>0;
  });

  function wantsTip(id: string) {
    const warning = ['unhappy','overreach','starving'].includes(id);
    return active && prefs().switches[warning ? 'warnings' : 'lessons'] && !seen(id);
  }

  function note(signal: TutorialSignal) {
    if (!active || !enabled()) return;
    if (signal.kind === 'command') {
      if (moment && ['draftClock','activeOrder','commission','charter','boon','upgrade'].includes(moment.id) && current?.id === moment.id) {
        remember(moment.id);
        moment = null;
      }
      if (['moveUnit','setAutoExplore','fortify','sleepUnit'].includes(signal.command)) moved = true;
    }
    if (signal.kind === 'event') {
      if (signal.event === 'skipUnit') moved = true;
      const msg = messages[signal.event];
      if (msg && wantsTip(msg[0]) && !moment) {
        moment = { id:msg[0], text:msg[1], target:msg[2], encounter:true };
      }
    }
    refresh();
  }

  function receive(cue: Lesson) {
    if (!wantsTip(cue.id)) return;
    const board = o.board();
    if (!board) return;
    const turn = board.state.turn;
    if (receipt?.turn === turn && wantsTip(receipt.cue.id)) return;
    receipt = {cue,turn};
    refresh();
  }

  function resolved(command: Command, result: CommandResult) {
    if (!active || !prefs().switches.lessons || !result.ok || result.greatPersonOfferRefreshed) return;
    const board = o.board();
    if (!board) return;
    const {state,seat} = board;
    const player = state.players[seat];
    const local = command.playerId===seat;
    if (local && receipt && current?.id===receipt.cue.id) {
      remember(current.id);
      receipt = null;
    }
    if (local && command.type==='chooseWager') trackChosen = true;
    if (command.type==='endTurn' && local && current?.id==='scoreGoal') remember('scoreGoal');
    // Doing something without the hint counts too, including through a shortcut.
    if (local && (command.type==='performRite' || command.type==='greatRite')) remember('religion');
    if (local && (command.type==='startRoute' || command.type==='buyRoute')) remember('trade');
    if (local && command.type==='proposePact') remember(command.ask==='friendship' ? 'enemy' : 'allianceReady');
    if (local && command.type==='setCityProduction' && command.queue[0]?.kind==='project' && command.queue[0].id==='greatWork') remember('work');
    if (local && command.type==='buildImprovement') remember('worker');
    if (local && command.type==='attack') remember('combat');
    if (local && command.type==='foundCity' && state.cities.filter(c=>c.ownerId===seat).length>1) remember('expansion');
    if (local && command.type==='plantHolySite') remember('prophet');
    if (local && command.type==='openMission') remember('missionUnit');
    for (const cue of actionLessons(state,seat,command,result)) receive(cue);
    if ((player.ranksEarned ?? 0)>ranks)
      receive(lesson('ranks','A unit earned a rank. Select it to see its new strength. Fighting other empires can take a Veteran to Elite.','#empire-panel','concept:ranks'));
    ranks = player.ranksEarned ?? 0;
    if (local && command.type==='reform') {
      receipt = null;
      receive(upgradeReceipt(state,seat));
    }
    if (payingFor !== null && !player.statecraft.upgrading) {
      if (receipt?.cue.id==='payingUpgrade') receipt = null;
      // Entering the final age can also end a payment, without charging the player.
      if (player.statecraft.tier === payingFor) receive(lesson('upgradeComplete',
        'Your deck upgrade is paid. Culture now goes toward another draft.','#drawer-culture','concept:statecraft'));
    }
    payingFor = player.statecraft.upgrading ? player.statecraft.tier + 1 : null;
    // Settlement is the source of quests and patron changes. Skip the
    // hundreds of unrelated moves an AI court can make between our turns.
    if (command.type==='endTurn' || local && ['startRoute','buyRoute','declareWar','openMission','performRite'].includes(command.type)) {
      const next = townFacts(state,seat);
      if (courts) for (const cue of townChanges(courts,next)) receive(cue);
      courts = next;
    }
    refresh();
  }

  // Use the same prefix match as save checkpoints. A later save of this
  // game still matches. Earlier saves and different decisions do not.
  async function bookmark(board: Board, card: OrderId, run: number) {
    const history = board.history;
    if (!history) return;
    const length = history.log.length;
    const last = history.log[length-1];
    if (last?.type!=='chooseOrder' || last.playerId!==board.seat) return;
    const key = await logDigest(history.config,history.log,length).catch(()=>null);
    if (!key || run!==session || firstCard!==card || skipped || done('seatCard')) return;
    placementKey = key;
    store.write(bookmarkPlacement(store.read(),key,length,card));
  }

  async function restorePlacement(board: Board, run: number) {
    const {history,seat,state} = board;
    if (!history || !prefs().switches.walkthrough || done('seatCard')) return;
    const sc = state.players[seat].statecraft;
    for (const record of [...store.read().runs].reverse()) {
      if (record.walkthrough!=='running' || !record.placement) continue;
      const {length,card} = record.placement;
      const choice = history.log[length-1];
      if (choice?.type!=='chooseOrder' || choice.playerId!==seat ||
          !isOrderId(card) || !sc.orders.includes(card) || sc.slots.some(slot=>slot?.card===card)) continue;
      const key = await logDigest(history.config,history.log,length).catch(()=>null);
      if (run!==session || firstCard || skipped || done('seatCard')) return;
      if (key!==record.key) continue;
      placementKey = key;
      firstCard = card;
      refresh();
      return;
    }
  }

  async function took(id: OrderId) {
    if (!active || skipped || !prefs().switches.walkthrough) return;
    const cue = cardLesson(id);
    if (cue.id === 'seat') {
      const board = o.board();
      if (!done('seatCard') && (!firstCard || (board && canTeachSeating(board.state,board.seat,id)))) {
        firstCard = id;
        placementKey = null;
        if (board) {
          refresh();
          await bookmark(board,id,session);
          return;
        }
      }
    } else if (!seen(cue.id)) {
      moment = {...cue,observe:'#drawer-culture',encounter:true};
    }
    refresh();
  }

  book.onclick = () => {
    if (!current) return;
    const id = current.entry ?? references[current.id] ?? 'intro:howToPlay';
    hide();
    o.openEntry(id);
  };
  dismiss.onclick = () => {
    if (!current) return;
    if (current.encounter) {
      remember(current.id);
      if (moment?.id === current.id) moment = null;
      if (receipt?.cue.id === current.id) receipt = null;
    } else {
      skipped = true;
      if (placementKey) store.write(setRunWalkthrough(store.read(),placementKey,'skipped'));
    }
    hide();
    refresh();
  };
  let choices: HTMLElement[] = [];
  function clearChoices() {
    for (const el of choices) el.classList.remove('guided-choice');
    choices = [];
  }
  function hide() {
    clearChoices();
    panel.hidden = ring.hidden = true;
    current = null;
  }
  function position(rect: Rect, action: Rect | null = rect) {
    const {left,top,width,height} = action ?? rect;
    Object.assign(ring.style,{left:`${left-3}px`,top:`${top-3}px`,width:`${width+6}px`,height:`${height+6}px`});
    ring.hidden = !action;
    cardSize ??= {width:panel.offsetWidth,height:panel.offsetHeight};
    const pos = placeCard(rect,cardSize,{width:innerWidth,height:innerHeight},current?.observe ? 24 : 14);
    // A note beside a top-bar item gets clamped downwards, leaving its
    // pointer over the map. Hang it directly below that item instead.
    if (current?.observe && rect.top < 24 && rect.top + rect.height + 36 + cardSize.height < innerHeight) {
      pos.top = rect.top + rect.height + 24;
      pos.left = Math.max(12,Math.min(innerWidth - cardSize.width - 12,rect.left + (rect.width - cardSize.width)/2));
    }
    // The open sky above Agriculture leaves the choices and their unlocks clear.
    if (current?.choices === 'technology' && rect.left >= cardSize.width + 26) {
      pos.left = rect.left - cardSize.width - 14;
    }
    if (current?.observe) {
      const point = pos.left >= rect.left+rect.width ? 'left'
        : pos.left+cardSize.width <= rect.left ? 'right' : pos.top > rect.top ? 'up' : 'down';
      panel.dataset.point = point;
      const side = point==='left' || point==='right';
      const offset = side ? rect.top + rect.height/2 - pos.top : rect.left + rect.width/2 - pos.left;
      panel.style.setProperty('--guide-pointer', `${offset}px`);
    } else delete panel.dataset.point;
    panel.style.left=`${pos.left}px`;
    panel.style.top=`${pos.top}px`;
  }
  function reposition() {
    if (!current?.piece) return;
    const rect = o.boardAnchor(current.piece);
    panel.hidden = !rect;
    if (rect) position(rect);
    else ring.hidden = true;
  }
  function show(cue: Cue) {
    const target = cue.target ? visible(cue.target) : undefined;
    const detail = cue.observe ? visible(cue.observe) : undefined;
    if (target?.matches(':disabled, [aria-disabled="true"]')) return hide();
    if (!cue.piece && !target && !detail) { hide(); return; }
    if (current?.id !== cue.id || current.text !== cue.text) {
      cardSize = null;
      status.textContent = cue.text;
      dismiss.textContent = cue.encounter ? 'Got it' : 'Skip walkthrough';
      panel.classList.toggle('in-room',!!visible('#tech-overlay'));
    }
    current = cue;
    panel.hidden = false;
    clearChoices();
    if (cue.choices && cue.target) {
      const all = Array.from(document.querySelectorAll<HTMLElement>(cue.target));
      const first = Math.min(...all.map(el => Number(el.dataset.column)));
      choices = cue.choices === 'build' ? all : all.filter(el => Number(el.dataset.column) === first);
      for (const choice of choices) choice.classList.add('guided-choice');
    }
    if (detail) position(detail.getBoundingClientRect(),target?.getBoundingClientRect() ?? null);
    else if (target) {
      const rect = target.getBoundingClientRect();
      position(rect, cue.choices ? null : rect);
    }
    else reposition();
  }


  // Help in a room belongs to the controls already there. Leave the player
  // free to inspect the art and drag a card without a second floating panel.
  function councilHint(applied: boolean) {
    hide();
    const changes = document.querySelector<HTMLElement>('#statecraft-overlay .orders-changes:not(.wanting)');
    if (!changes) return;
    const holding = visible('#statecraft-body .is-held, #statecraft-body .is-carried');
    const pending = visible('#statecraft-body [data-state="staged"]');
    const hand = firstCard && visible(`[data-nav="hand:${CSS.escape(firstCard)}"]`);
    const confirm = visible('.orders-confirm:enabled');
    let text = '';
    if (applied) text = 'Order active. The seal shows turns locked.';
    else if (pending && confirm) text = 'Confirm or close to apply. Revert to undo.';
    else if (holding) text = visible('#statecraft-body .is-fit') ? 'Choose a lit chair.' : 'No free match. Press Esc to put it back.';
    else if (hand) text = 'Select your card to see matching chairs.';
    if (text && changes.textContent !== text) {
      changes.textContent = text;
      changes.classList.add('guide-chairs');
    }
    if (!text && changes.classList.contains('guide-chairs')) {
      changes.textContent = '';
      changes.classList.remove('guide-chairs');
    }
    if (hand) hand.classList.add('guide-hand');
  }

  function render() {
    if (!active || !enabled()) return hide();
    const board = o.board();
    if (!board) return hide();
    const {state,seat,selected} = board;
    const player = state.players[seat];
    if (!player || !player.isHuman || realPlayers(state).filter(p=>p.isHuman).length !== 1) return hide();
    if (o.waitFor()) {
      if (!retry) retry = window.setTimeout(()=>{retry=0; refresh();},200);
      return hide();
    }
    if (player.eliminated || state.winnerId!==null || hasEndedTurn(state,seat)) return hide();
    const sc = player.statecraft;
    if (visible('#menu-popover, #help-overlay, #compendium-overlay, #confirm-overlay, #saves-overlay, #inplay-overlay, #turn-splash .turn-splash:not(.is-leaving), .first-dialog[open]')) return hide();
    const walk = prefs().switches.walkthrough && !skipped;
    const offer = visible('#offer-overlay');
    if (offer) return hide();
    const sitting = !!firstCard && sc.slots.some(slot => slot?.card === firstCard);
    const council = visible('#statecraft-overlay');
    const canSeat = !!firstCard && walk && !sitting && canTeachSeating(state,seat,firstCard);
    if (sitting && firstCard && walk) {
      if (!done('seatCard')) complete('seatCard');
      if (!council) {
        moment = lesson('activeOrder',activationText(orderDef(firstCard).name,draftGlance(state,player)),
          '#drawer-culture',`order:${firstCard}`);
        firstCard = null;
      }
    }
    if (council) {
      if (walk && (sitting || canSeat)) councilHint(sitting);
      else hide();
      return;
    }
    if (current?.encounter && (
      (current.target==='#quick-diplomacy' && visible('#diplomacy-overlay')) ||
      (current.target==='#quick-routes' && visible('#trade-overlay')) ||
      (current.target==='#quick-faith' && visible('#religion-overlay')) ||
      ((current.target ?? current.observe)==='.topbar-bank.is-beads' && visible('#abacus-overlay'))
    )) remember(current.id);
    if (visible('#abacus-overlay, .statecraft-overlay:not([hidden]):not(#tech-overlay), #standings, #diplomacy-overlay, #religion-overlay, #trade-overlay, #town-overlay, #leader-overlay, #mission-overlay, #report-overlay, #pact-overlay')) return hide();
    const chart = !!visible('#tech-overlay');
    const city = !!visible('#city-panel');
    const towns = state.cities.filter(t=>t.ownerId===seat);
    const units = state.units.filter(u=>u.ownerId===seat);
    const canMove = board.unit?.ownerId===seat && unitAwaitsOrders(board.unit);
    const basic = walk && opening && mode() === 'newcomer';
    if (state.turn > startingTurn && opening) {
      opening = false;
      if (basic && !done('endTurn')) {
        complete('endTurn');
        if (!moment && towns.length && !sc.pendingOrder) {
          const draft = draftGlance(state,player);
          if (!draft.owed && !draft.upgrading) moment = draftReminder(draft.turns,offerSize(state,seat,'order'));
        }
      }
    }
    if (basic && opening) {
      const choice = openingCue({
        hasSettler: units.some(u=>u.type==='settler'), selected: (selected==='settler' || canMove) ? selected : null,
        hasCity:towns.length>0, queued:towns.some(t=>t.queue.length>0),
        researched:!!player.researching, moved,
        hasMover:units.some(u=>u.type!=='settler' && unitAwaitsOrders(u)), city, chart,
        ready: document.querySelector('#end-turn-label')?.textContent?.trim() === 'End Turn',
      });
      if (choice?.id==='foundCapital' && visible('#unit-panel [data-shortcut="B"]:disabled'))
        return show({id:'foundCapital', text:'Hover Found City to see what’s stopping your Settler.', observe:choice.target});
      if (choice?.id==='chooseProduction' && !city &&
          visible('#end-turn-label')?.textContent?.trim()!==END_TURN_LABELS.cityProduction) {
        return show({id:'jobs', text:'Follow the next action here.', target:'#end-turn'});
      }
      if (choice) return show(choice);
    }
    if (chart) return hide();
    if (city) return hide();
    if (firstCard && !sc.orders.includes(firstCard)) firstCard = null;
    if (canSeat && firstCard) return show({...cardLesson(firstCard),target:'#drawer-culture'});
    if (walk && mode()==='civ' && canMove && !moved && !seen('controlsNote'))
      return show({id:'controlsNote',text:'Right-click to move. Or press M, then click.', observe:'#unit-panel .unit-header',encounter:true});
    if (walk && !done('firstHand') && sc.pendingOrder &&
        document.querySelector('#end-turn-label')?.textContent?.trim() === END_TURN_LABELS.statecraft) {
      return show({id:'firstHand', text:'Choose your first Order.', target:'#end-turn'});
    }
    if (moment && !wantsTip(moment.id)) moment = null;
    if (moment?.id==='unhappy' && happinessOf(state,seat)>=0) moment=null;
    if (moment?.id==='overreach' && authorityOf(state,seat)>=0) moment=null;
    if (moment?.id==='draftClock') {
      const draft = draftGlance(state,player);
      moment = draft.owed || draft.upgrading || !towns.length ? null : draftReminder(draft.turns,offerSize(state,seat,'order'));
    }
    if (wantsTip('combat') && visible('#combat-forecast')) return show(lesson('combat',
      'Check damage on both sides before attacking. Hills and forests help the defender. Melee attacks across a river lose strength.',
      '#combat-forecast','concept:combat'));
    if (prefs().switches.lessons) {
      for (const player of realPlayers(state)) {
        if (!player.work?.projection || !wantsTip(player.id===seat?'projection':'rivalProjection')) continue;
        const cue = projectionLesson(state,seat,player.id);
        if (cue) return show(cue);
      }
      if (player.work) {
        const cue = workLesson(state,seat);
        if (cue && wantsTip(cue.id)) return show(cue);
      }
    }
    if (moment) return show(moment);
    if (receipt && (state.turn>receipt.turn+1 || !wantsTip(receipt.cue.id))) receipt=null;
    if (receipt) return show(receipt.cue.id === 'payingUpgrade' ? upgradeReceipt(state,seat) : receipt.cue);
    const unit = board.unit;
    if (unit && unit.ownerId===seat) {
      if (unit.type==='settler' && wantsTip('expansion') && visible('#unit-panel [data-shortcut="B"]:enabled')) {
        const cue = expansionLesson(state,seat,unit);
        if (cue) return show(cue);
      }
      if (unit.type==='worker' && wantsTip('worker')) {
        const cue = workerLesson(unit,!!visible('#unit-panel [data-improvement]:enabled'));
        if (cue) return show(cue);
      }
      if ((wantsTip('prophet') || wantsTip('missionUnit')) && visible('#unit-panel .unit-actions')) {
        const cue = ministryLesson(state,seat,unit);
        if (cue && wantsTip(cue.id)) return show(cue);
      }
    }
    if (wantsTip('camp') && campVisible(state,seat)) return show(lesson('camp',
      'A barbarian camp is in sight. Keep civilians clear. A military unit can clear it for a reward.',
      '#empire-panel','concept:combat'));
    if ((trackChosen && wantsTip('pickedWager')) ||
        (state.turn>=3 && !known.has('scoreGoal') && wantsTip('scoreGoal') && currentWagerAge(state)?.age===1)) {
      const cue = wagerLesson(state,seat);
      if (cue && wantsTip(cue.id)) return show(cue);
    }
    for (const id of encounterIds) {
      if (!wantsTip(id)) continue;
      const cue = boardEncounter(state,seat,id);
      if (!cue) { known.delete(id); continue; }
      if (known.has(id)) continue;
      const button = visible(cue.target);
      if (button && !button.matches(':disabled, [aria-disabled="true"]')) return show(cue);
    }
    hide();
  }
  function refresh() {
    if (!active || frame) return;
    frame = requestAnimationFrame(()=>{ frame=0; render(); });
  }

  const observer = new MutationObserver(refresh);
  // The yield strip fits itself after the first frame, moving the banks
  // horizontally even when the window size stays the same.
  const barResize = typeof ResizeObserver === 'function' ? new ResizeObserver(refresh) : null;
  let recruitDialog: HTMLDialogElement | null = null;

  function recruited(unit: Unit, finish: (select: boolean) => void) {
    const board = o.board();
    if (!active || !board || board.seat !== unit.ownerId || recruitDialog || !prefs().switches.lessons) return;
    const info = recruitLesson(board.state, unit);
    if (!info || !wantsTip(info.key)) return;
    hide();
    recruitDialog = showRecruitLesson(info, select => {
      recruitDialog = null;
      finish(select);
      refresh();
    });
    remember(info.key);
  }

  function close() {
    if (recruitDialog) {
      recruitDialog.onclose = null;
      recruitDialog.close();
      recruitDialog.remove();
      recruitDialog = null;
    }
    session++;
    placementKey = null;
    active = false;
    observer.disconnect();
    barResize?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(retry);
    retry = frame = 0;
    firstCard = null;
    moment = null;
    receipt = courts = null;
    trackChosen = false;
    known.clear();
    hide();
  }
  async function start(fresh:boolean) {
    close();
    const board = o.board();
    startingTurn = board?.state.turn ?? 1;
    if (!board || realPlayers(board.state).filter(p => p.isHuman).length !== 1) return;
    if (!fresh) {
      for (const id of encounterIds) if (boardEncounter(board.state,board.seat,id)) known.add(id);
    }
    courts = townFacts(board.state,board.seat);
    ranks = board.state.players[board.seat].ranksEarned ?? 0;
    const sc = board.state.players[board.seat].statecraft;
    payingFor = sc.upgrading ? sc.tier + 1 : null;
    if (!fresh) known.add('scoreGoal');
    opening = fresh && !done('endTurn');
    skipped = moved = false;
    active = true;
    for (const node of document.querySelectorAll('#civ-yields, #topbar-banks')) barResize?.observe(node);
    for (const node of document.querySelectorAll('[id$="-overlay"], #menu-popover, #city-panel, #unit-panel, #combat-forecast')) {
      observer.observe(node,{attributes:true,attributeFilter:['hidden']});
    }
    for (const node of document.querySelectorAll('#statecraft-body, #offer-overlay, #turn-splash, #tech-chart')) {
      observer.observe(node,{childList:true,subtree:true});
    }
    refresh();
    if (!fresh) await restorePlacement(board,session);
  }
  // These controls and their listeners live for the lifetime of the page.
  window.addEventListener('resize',()=>{ cardSize = null; refresh(); });
  document.addEventListener('click',refresh,true);
  document.addEventListener('keyup',refresh,true);
  document.addEventListener('scroll', () => {
    if (current?.choices || visible('#tech-overlay')) refresh();
  },true);
  return {
    orderNote(state: GameState, seat: number) {
      if (!active || !prefs().switches.lessons) return undefined;
      const first = !skipped && prefs().switches.walkthrough && !done('firstHand');
      const advice = orderAdvice(state,seat,first);
      if (!advice || (!first && seen(advice.id))) return undefined;
      remember(advice.id);
      return advice.text;
    },
    resolved, receive, recruited,
    get showingRecruit() { return !!recruitDialog; },
    rivalProjectionAnnounced() {
      if (wantsTip('rivalProjection')) remember('rivalProjection');
    },
    hint(id: string, text: string) {
      if (!wantsTip(id)) return undefined;
      remember(id);
      return text;
    },
    enabled, mode, setMode, wantsTip, refresh, reposition, close, took, replay() {
      store.write(resetLessons(store.read()));
      setMode('newcomer');
      start(o.board()?.state.turn === 1);
    },
    begin:()=>start(true), resume:()=>start(false),
    setEnabled:(on:boolean)=>setMode(on ? 'newcomer':'explore'),
    note(signal:TutorialSignal) {
      if (active && signal.kind === 'command' && (signal.command==='chooseOrder' || signal.command==='reform')) complete('firstHand');
      note(signal);
    },
  };
}
