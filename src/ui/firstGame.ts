/** Guidance reads the local player's board after an accepted action. It does
 * not select a unit, move the camera, or submit commands. */
import { describeCard, stripRefs } from '../sim/statecraft';
import { realPlayers, type GameState } from '../sim/state';
import { isBoon, isCharter, orderDef, type OrderId } from '../sim/statecraftData';
import { END_TURN_LABELS } from './endTurnList';
import { availableRites } from '../sim/religion';
import { routesDoorGate } from './empireDrawer';
import { greatWorkOpen } from '../sim/greatWorkGate';
import { createGuideStore, markCompleted, markSeen, withPreferences, resetLessons, type GuideStorage } from './guideStorage';
import { answerGuideQuestion, setGuideSwitch, type GuideMode, type GuideSwitch } from './guideModel';
import { placeCard, type Rect, type TutorialSignal } from './tutorial';

interface Board { state: GameState; seat: number; selected: string | null }
interface Options {
  storage: GuideStorage | null;
  boardAnchor(name: string): Rect | null;
  board(): Board | null;
  waitFor(): boolean;
  openEntry(id: string): void;
}

export const topics = [
  ['The first turn', 'intro:pamphlet', 'Move, build and explore'],
  ['Cities and citizens', 'concept:cities', 'Food, production and worked tiles'],
  ['Research', 'concept:technology', 'Unlocks and prerequisites'],
  ['Workers', 'unit:worker', 'Improve the land'],
  ['Playing an Order', 'concept:playingOrder', 'From your hand to Council'],
  ['Government', 'concept:statecraft', 'Decks, chairs and Doctrines'],
  ['Combat', 'concept:combat', 'Attacks, defence and terrain'],
  ['Diplomacy', 'concept:diplomacy', 'Neighbours, friendships and alliances'],
  ['Independent towns', 'town:about', 'Quests, envoys and patrons'],
  ['Routes', 'concept:trade', 'Caravans, roads and trading posts'],
  ['Faith', 'concept:religion', 'Beliefs, rites and followers'],
  ['Great people', 'concept:greatPeople', 'Recruitment and abilities'],
  ['Wagers and beads', 'wager:about', 'Goals and score'],
  ['How to win', 'intro:goal', 'Great Work, Projection and conquest'],
];

const modes = { newcomer: 'Guide me', civ: 'Just the new rules', explore: 'Explore on my own' };
const switches = { walkthrough: 'First turns', lessons: 'New encounters', warnings: 'Warnings' };
export const references: Record<string,string> = {
  worker: 'unit:worker', trade: 'concept:trade', diplomacy: 'concept:diplomacy', towns: 'town:about',
  religion: 'concept:religion', combat: 'concept:combat', enemy: 'concept:diplomacy', beads: 'wager:about',
  work: 'project:greatWork', projection: 'concept:projection', starving: 'concept:cities',
  overreach: 'concept:meters', unhappy: 'concept:meters', chooseResearch: 'concept:technology',
  seat: 'concept:playingOrder', firstHand: 'concept:playingOrder', upgrade: 'concept:statecraft',
  chooseProduction: 'concept:cities', leaveCity: 'concept:cities', foundCapital: 'unit:settler',
  citizen: 'concept:cities', movement: 'intro:howToPlay', readTown: 'concept:cities',
};

interface Cue {
  id: string;
  text: string;
  target?: string;
  piece?: string;
  entry?: string;
  encounter?: boolean;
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
    : { id:'chooseResearch', text:'Choose a technology. Hover to see what it unlocks.', target:'.sky-hint, #tech-hint' };
  if (f.city) return !f.queued
    ? { id:'chooseProduction', text:'Choose what your city builds first.', target:'.city-buildables .city-buildable:enabled, .city-buildables' }
    : { id:'leaveCity', text:'Your build is queued. Leave the city to continue.', target:'.city-dock-leave' };
  if (f.selected && f.selected !== 'settler' && !f.moved)
    return { id:'movement', text:'Right-click a tile to move. Or press M, then click.', target:'#unit-panel .unit-header' };
  if (!f.hasCity && f.hasSettler) return f.selected === 'settler'
    ? { id:'foundCapital', text:'Choose Found City to settle here.', target:'#unit-panel [data-shortcut="B"]' }
    : { id:'selectSettler', text:'Select your Settler.', piece:'settler' };
  if (!f.researched) return { id:'chooseResearch', text:'Choose your first research.', target:'#hud-research' };
  if (f.hasCity && !f.queued) return { id:'chooseProduction', text:'Open your city to choose a build.', target:'#end-turn' };
  if (!f.moved && f.hasMover) return {id:'movement', text:'Select a unit to explore.', piece:'mover'};
  return f.ready ? {id:'endTurn', text:'End your turn. Enter works too.', target:'#end-turn'}
    : {id:'jobs', text:'Follow the next action here.', target:'#end-turn'};
}

export function cardLesson(id: OrderId): Cue {
  const def = orderDef(id);
  const name = def.name;
  if (isCharter(id)) return {id:'charter', text:`${name} unlocks new options. No chair needed.`, entry:`order:${id}`};
  if (isBoon(id)) return {id:'boon', text:`${name} paid immediately. No chair needed.`, entry:`order:${id}`};
  if (def.commission) return {id:'commission', text:`${name} has started. Track it under Commissions in Council.`, entry:`order:${id}`};
  return {id:'seat', text:`Open Statecraft to play ${name}.`, entry:'concept:playingOrder'};
}

const encounters = [
  {id:'towns', text:'You found an independent town. Check its quest and compare envoys in Diplomacy.', target:'#quick-diplomacy'},
  {id:'enemy', text:'You met another empire. Open Diplomacy and choose Relations to see who is allied.', target:'#quick-diplomacy'},
  {id:'trade', text:'Open Routes to compare hiring costs and income. A land route also builds a road.', target:'#quick-routes'},
  {id:'religion', text:'Open Faith to see your rites. Check the cost and duration before choosing a town.', target:'#quick-faith'},
  {id:'work', text:'The Great Work is open. Check the Abacus to compare funding options.',target:'.topbar-bank.is-beads'},
];

function discovered(state: GameState, seat: number, id: string) {
  switch (id) {
    case 'towns': return state.independents?.some(town => state.players[seat].metSeats.includes(town.seat)) ?? false;
    case 'enemy': return realPlayers(state).some(p => p.id !== seat && state.players[seat].metSeats.includes(p.id));
    case 'trade': return routesDoorGate(state, seat) === null;
    case 'religion': return availableRites(state, seat).length > 0;
    case 'work': return greatWorkOpen(state);
    default: return false;
  }
}

const messages: Record<string,[string,string,string]> = {
  happinessDeficit:['unhappy','Happiness is low. Inspect the meter for causes and remedies.', '#hud-meters'],
  authorityOverrun:['overreach','You are over capacity. Inspect Authority to see what uses it.', '#hud-meters'],
  starved:['starving','A city lost population. Check its food and worked tiles.', '#hud-meters'],
  bead:['beads','Your bead increases Great Work points. Check the Abacus.', '.topbar-bank.is-beads'],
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
    <button type="button" class="guide-why">Why?</button><button type="button" class="guide-topics">Guide</button>
    <button type="button" class="guide-dismiss">Dismiss</button></div>`;
  const ring = document.createElement('div');
  ring.className = 'guide-outline';
  ring.hidden = true;
  const library = document.createElement('dialog');
  library.className = 'guide-library';
  document.body.append(ring,panel,library);
  const status = panel.querySelector('div')!;
  const dismiss = panel.querySelector<HTMLButtonElement>('.guide-dismiss')!;
  const why = panel.querySelector<HTMLButtonElement>('.guide-why')!;
  let active = false, opening = false, skipped = false, moved = false, startingTurn = 0;
  let firstCard: OrderId | null = null;
  let moment: Cue | null = null;
  let current: Cue | null = null;
  const known = new Set<string>();
  let cardSize: {width:number; height:number} | null = null;
  let before = ['', ''];
  let frame = 0, retry = 0;
  let watchingCouncil = false;
  const estimates = () => ['#empire-research-turns','#empire-draft-turns'].map(s=>document.querySelector(s)?.textContent?.trim() ?? '');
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
      if (moment && ['readTown','activeOrder','commission','charter','boon','upgrade'].includes(moment.id) && current?.id === moment.id) {
        remember(moment.id);
        moment = null;
      }
      if (['moveUnit','setAutoExplore','fortify','sleepUnit'].includes(signal.command)) moved = true;
      if (signal.command === 'reform' && wantsTip('upgrade')) {
        moment = { id:'upgrade', text:'You gave up this hand to upgrade your decks. Check progress here.', target:'#drawer-culture', encounter:true };
      }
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

  function took(id: OrderId) {
    if (!active || skipped || !prefs().switches.walkthrough) return;
    const cue = cardLesson(id);
    if (cue.id === 'seat') {
      if (!done('seatCard') && !firstCard) {
        firstCard = id;
        watchingCouncil = false;
      }
    } else if (!seen(cue.id)) {
      moment = {...cue,target:'#drawer-culture',encounter:true};
    }
    refresh();
  }

  function showLibrary() {
    if (library.open) return;
    const now = current;
    library.innerHTML = `<header><h2>Game guide</h2><button type="button" aria-label="Close guide">×</button></header>
      <div class="guide-controls"><select aria-label="Guidance"></select></div>
      <div class="guide-index"></div><footer><button class="guide-reset">Reset lessons</button>
      <button class="guide-skip">Skip walkthrough</button></footer>`;
    const select = library.querySelector('select')!;
    for (const [key,label] of Object.entries(modes)) select.add(new Option(label,key));
    select.value = mode();
    const labels: HTMLInputElement[] = [];
    for (const key of Object.keys(switches) as GuideSwitch[]) {
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = prefs().switches[key];
      check.onchange = () => {
        store.write(withPreferences(store.read(),setGuideSwitch(prefs(),key,check.checked)));
        if (key === 'walkthrough' && check.checked) skipped = false;
      };
      label.append(check,' '+switches[key]);
      labels.push(check);
      select.parentElement!.append(label);
    }
    select.onchange = () => {
      setMode(select.value as GuideMode);
      labels.forEach((e,i) => e.checked = prefs().switches[Object.keys(switches)[i] as GuideSwitch]);
      skipped = false;
    };
    const close = () => library.close();
    library.querySelector('header button')!.addEventListener('click',close);
    library.querySelector('.guide-reset')!.addEventListener('click',()=>{
      store.write(resetLessons(store.read()));
      skipped = false;
      opening = o.board()?.state.turn === startingTurn && startingTurn === 1;
      close();
      o.openEntry('intro:pamphlet');
    });
    library.querySelector('.guide-skip')!.addEventListener('click',()=>{ skipped = true; moment = null; close(); });
    const index = library.querySelector('.guide-index')!;
    function entry(title:string, id:string, detail:string) {
      const b = document.createElement('button');
      const sub = document.createElement('span');
      sub.textContent = detail;
      b.append(title,sub);
      b.onclick = ()=>{ close(); o.openEntry(id); };
      index.append(b);
    }
    if (now) entry('Now',now.entry ?? references[now.id] ?? 'intro:howToPlay',now.text);
    for (const [title,id,detail] of topics) entry(title,id,detail);
    library.showModal();
    hide();
  }
  library.onclose = () => refresh();
  library.onkeydown = e => e.stopPropagation();
  panel.querySelector('.guide-topics')!.addEventListener('click',showLibrary);
  why.onclick = () => {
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
    } else skipped = true;
    hide();
    refresh();
  };
  function hide() {
    panel.hidden = ring.hidden = true;
    current = null;
  }
  function position(rect: Rect) {
    const {left,top,width,height} = rect;
    Object.assign(ring.style,{left:`${left-3}px`,top:`${top-3}px`,width:`${width+6}px`,height:`${height+6}px`});
    ring.hidden = false;
    cardSize ??= {width:panel.offsetWidth,height:panel.offsetHeight};
    const pos = placeCard(rect,cardSize,{width:innerWidth,height:innerHeight},14);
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
    const target = cue.target && visible(cue.target);
    if (!cue.piece && !target) { hide(); return; }
    if (current?.id !== cue.id || current.text !== cue.text) {
      cardSize = null;
      status.textContent = cue.text;
      dismiss.textContent = cue.encounter ? 'Got it' : 'Skip walkthrough';
      panel.classList.toggle('in-room',!!visible('#tech-overlay'));
    }
    current = cue;
    panel.hidden = false;
    if (target) position(target.getBoundingClientRect());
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
    if (!active || !enabled() || library.open) return hide();
    const board = o.board();
    if (!board) return hide();
    const {state,seat,selected} = board;
    const player = state.players[seat];
    if (!player || !player.isHuman || realPlayers(state).filter(p=>p.isHuman).length !== 1) return hide();
    if (o.waitFor()) {
      if (!retry) retry = window.setTimeout(()=>{retry=0; refresh();},200);
      return hide();
    }
    const sc = player.statecraft;
    if (visible('#menu-popover, #help-overlay, #compendium-overlay, #confirm-overlay, #saves-overlay, #inplay-overlay, #turn-splash .turn-splash:not(.is-leaving), .first-dialog[open]')) return hide();
    const walk = prefs().switches.walkthrough && !skipped;
    const offer = visible('#offer-overlay');
    if (offer) return hide();
    const sitting = !!firstCard && sc.slots.some(slot => slot?.card === firstCard);
    const council = visible('#statecraft-overlay');
    if (firstCard && council && !watchingCouncil && !sitting) {
      before = estimates();
      watchingCouncil = true;
    }
    if (sitting && firstCard && walk) {
      if (!done('seatCard')) complete('seatCard');
      if (!council) {
        const now = estimates();
        const rule = describeCard(firstCard).map(line => stripRefs(line.text)).find(line => line.length > 0);
        const changes = now.map((value,i) => watchingCouncil && /\d/.test(value) && /\d/.test(before[i]) && before[i] !== value
          ? `${i ? 'Draft' : 'Research'} ${before[i].replace('Draft in ','')} → ${value.replace('Draft in ','')}` : '').filter(Boolean);
        moment = { id:'activeOrder', text:`${orderDef(firstCard).name} is active. ${changes[0] ?? (rule && rule.length < 128 ? rule[0].toUpperCase() + rule.slice(1) : 'Check its effect in In play.')}`, target:'#drawer-culture',entry:`order:${firstCard}`,encounter:true };
        firstCard = null;
      }
    }
    if (council) {
      if (firstCard && walk) councilHint(sitting);
      else hide();
      return;
    }
    watchingCouncil = false;
    if (visible('.statecraft-overlay:not([hidden]):not(#tech-overlay), #standings, #diplomacy-overlay, #religion-overlay, #trade-overlay, #town-overlay, #leader-overlay, #mission-overlay, #report-overlay, #pact-overlay')) return hide();
    const chart = !!visible('#tech-overlay');
    const city = !!visible('#city-panel');
    const towns = state.cities.filter(t=>t.ownerId===seat);
    const units = state.units.filter(u=>u.ownerId===seat);
    const basic = walk && opening && mode() === 'newcomer';
    if (state.turn > startingTurn && opening) {
      opening = false;
      if (basic && !done('endTurn')) {
        complete('endTurn');
        const name = towns[0]?.name;
        if (!moment && name) moment = {id:'readTown', text:`Check ${name}’s build on its banner. Culture earns your next draft.`, target:'#drawer-culture', encounter:true};
      }
    }
    if (basic && opening) {
      const choice = openingCue({
        hasSettler: units.some(u=>u.type==='settler'), selected,
        hasCity:towns.length>0, queued:towns.some(t=>t.queue.length>0),
        researched:!!player.researching, moved,
        hasMover:units.some(u=>u.type!=='settler'), city, chart,
        ready: document.querySelector('#end-turn-label')?.textContent?.trim() === 'End Turn',
      });
      if (choice?.id==='foundCapital' && visible('#unit-panel [data-shortcut="B"]:disabled'))
        choice.text = 'Check Found City to see why this site is blocked.';
      if (choice) return show(choice);
    }
    if (chart) return hide();
    if (city) return hide();
    if (firstCard && !sc.orders.includes(firstCard)) firstCard = null;
    if (walk && firstCard) return show({...cardLesson(firstCard),target:'#drawer-culture'});
    if (walk && mode()==='civ' && selected && !moved && !seen('controlsNote'))
      return show({id:'controlsNote',text:'Right-click to move. Or press M, then click.', target:'#unit-panel .unit-header',encounter:true});
    if (walk && !done('firstHand') && sc.pendingOrder &&
        document.querySelector('#end-turn-label')?.textContent?.trim() === END_TURN_LABELS.statecraft) {
      return show({id:'firstHand', text:'Choose your first Order.', target:'#end-turn'});
    }
    if (moment && !wantsTip(moment.id)) moment = null;
    if (moment) return show(moment);
    if (wantsTip('worker') && selected === 'worker') return show({id:'worker', text:'Choose an improvement here, or move to an owned tile. Check its yield before spending a charge.', target:'#unit-panel .unit-actions',encounter:true});
    if (wantsTip('combat') && visible('#combat-forecast')) return show({id:'combat',text:'Compare damage to both units before attacking.',target:'#combat-forecast',encounter:true});
    for (const cue of encounters) {
      if (!known.has(cue.id) && wantsTip(cue.id) && discovered(state,seat,cue.id)) {
        return show({...cue,encounter:true});
      }
    }
    hide();
  }
  function refresh() {
    if (!active || frame) return;
    frame = requestAnimationFrame(()=>{ frame=0; render(); });
  }

  const observer = new MutationObserver(refresh);
  function close() {
    active = false;
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(retry);
    retry = frame = 0;
    firstCard = null;
    moment = null;
    watchingCouncil = false;
    known.clear();
    library.close();
    hide();
  }
  function start(fresh:boolean) {
    close();
    const board = o.board();
    startingTurn = board?.state.turn ?? 1;
    if (!board || realPlayers(board.state).filter(p => p.isHuman).length !== 1) return;
    if (!fresh) {
      for (const cue of encounters) if (discovered(board.state,board.seat,cue.id)) known.add(cue.id);
    }
    opening = fresh && !done('endTurn');
    skipped = moved = false;
    active = true;
    for (const node of document.querySelectorAll('[id$="-overlay"], #menu-popover, #city-panel, #unit-panel')) {
      observer.observe(node,{attributes:true,attributeFilter:['hidden']});
    }
    for (const node of document.querySelectorAll('#statecraft-body, #offer-overlay, #turn-splash')) {
      observer.observe(node,{childList:true,subtree:true});
    }
    refresh();
  }
  // These controls and their listeners live for the lifetime of the page.
  window.addEventListener('resize',()=>{ cardSize = null; refresh(); });
  document.addEventListener('click',refresh,true);
  document.addEventListener('keyup',refresh,true);
  return {
    firstHand:()=>active && !skipped && prefs().switches.walkthrough && !done('firstHand'),
    hint(id: string, text: string) {
      if (!wantsTip(id)) return undefined;
      remember(id);
      return text;
    },
    enabled, mode, setMode, wantsTip, refresh, reposition, close, took, replay:showLibrary,
    begin:()=>start(true), resume:()=>start(false),
    setEnabled:(on:boolean)=>setMode(on ? 'newcomer':'explore'),
    note(signal:TutorialSignal) {
      if (active && signal.kind === 'command' && (signal.command==='chooseOrder' || signal.command==='reform')) complete('firstHand');
      note(signal);
    },
  };
}
