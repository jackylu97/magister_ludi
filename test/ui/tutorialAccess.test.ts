import { describe, expect, it, vi } from 'vitest';
import { foundCityAt } from '../../src/sim/cities';
import { GREAT_WORK } from '../../src/sim/greatWorkData';
import { openCourt } from '../../src/sim/independents';
import { allianceTurn, openPact } from '../../src/sim/pacts';
import { routePrice } from '../../src/sim/purchase';
import { performRiteAt, plantHolySiteAt, riteCostFor } from '../../src/sim/religion';
import { riteDef } from '../../src/sim/religionData';
import { bumpRevision, createUnit } from '../../src/sim/state';
import { HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { orderDef } from '../../src/sim/statecraftData';
import { openWar } from '../../src/sim/wars';
import * as recruits from '../../src/ui/recruitLesson';
import { canTeachSeating, createFirstGameGuide } from '../../src/ui/firstGame';
import { actionLessons, boardEncounter, ministryLesson, workLesson } from '../../src/ui/encounterLessons';
import { at, bareState } from '../sim/improvementHelpers';
import { createGame, newGame } from '../sim/newGameHelpers';
import { ready } from '../sim/greatWorkHelpers';

describe('tutorial actions are possible on the current board', () => {
  it('requires both the rite and its exact price, and stops when faith is spent', () => {
    const state = bareState();
    const player = state.players[0];
    const cue = () => boardEncounter(state,0,'religion');
    player.techsResearched = [];
    player.faithPool = 1000;
    const city = foundCityAt(state,0,at(state,3,4));
    bumpRevision(state);
    expect(cue()).toBeNull();
    player.techsResearched.push('divination');
    bumpRevision(state);
    const price = riteCostFor(state,0,city);
    player.faithPool = price - 0.01;
    expect(cue()).toBeNull();
    player.faithPool = price;
    expect(cue()?.text).toContain(riteDef('riteOfTheHarvest').name);
    expect(cue()?.text).toContain(`${city.name} for ${price} faith`);
    player.faithPool = 0;
    expect(cue()).toBeNull();
  });

  it('skips a full town and waits for an eligible town on the player’s turn', () => {
    const state = bareState(24,9);
    const player = state.players[0];
    const cue = () => boardEncounter(state,0,'religion');
    player.techsResearched = ['divination'];
    player.faithPool = 1000;
    bumpRevision(state);
    expect(cue()).toBeNull();
    const first = foundCityAt(state,0,at(state,3,4));
    performRiteAt(state,player,first,'riteOfTheHarvest');
    bumpRevision(state);
    expect(cue()).toBeNull();
    const second = foundCityAt(state,0,at(state,9,4));
    bumpRevision(state);
    expect(cue()?.text).toContain(second.name);
    state.turnEnded[0] = true;
    expect(cue()).toBeNull();
  });

  it('reserves the seating hint for a held Order with an empty compatible chair', () => {
    const state = bareState();
    const sc = state.players[0].statecraft;
    const id = 'dominionBloodedSpears';
    expect(canTeachSeating(state,0,id)).toBe(false);
    sc.orders.push(id);
    expect(canTeachSeating(state,0,id)).toBe(true);
    sc.slots.fill({card:'theFieldMass',sealedUntil:state.turn+1});
    expect(canTeachSeating(state,0,id)).toBe(false);
    sc.slots.fill(null);
    sc.slots[0] = {card:id,sealedUntil:state.turn+1};
    expect(canTeachSeating(state,0,id)).toBe(false);
  });

  it('waits for a quest from a known independent town, not just contact', () => {
    const state = newGame({seed:42, sizeName:'duel', independents:true, barbarians:true,
      players:[{name:'Ada',color:'#a00'},{name:'Bors',color:'#00a'}]});
    const town = state.independents![0];
    const court = openCourt(town,0);
    const cue = () => boardEncounter(state,0,'towns');
    state.players[0].metSeats = [town.seat];
    expect(cue()).toBeNull();
    court.quest = {kind:'project',had:0};
    expect(cue()?.text).toContain('quest');
    state.players[0].metSeats = [];
    expect(cue()).toBeNull();
    state.players[0].metSeats = [town.seat];
    openWar(state,0,town.seat);
    expect(cue()).toBeNull();
  });

  it('needs a feasible route and an affordable hire or idle caravan', () => {
    const state = bareState(24,9);
    const home = foundCityAt(state,0,at(state,3,4));
    home.buildings.push('market');
    const cue = () => boardEncounter(state,0,'trade');
    state.players[0].gold = 5000;
    bumpRevision(state);
    expect(cue()).toBeNull();
    foundCityAt(state,0,at(state,9,4));
    bumpRevision(state);
    const price = routePrice(state,0,home.id);
    state.players[0].gold = price - 1;
    expect(cue()).toBeNull();
    state.players[0].gold = price;
    expect(cue()?.text).toContain('hire');
    state.players[0].gold = 0;
    createUnit(state,0,'trader',3,4);
    bumpRevision(state);
    expect(cue()?.text).toContain('idle');
  });

  it('does not reveal unknown foreign destinations and separates contact from pact eligibility', () => {
    const state = bareState(24,9);
    state.wars = [];
    const home = foundCityAt(state,0,at(state,3,4));
    home.buildings.push('market');
    state.players[0].gold = 5000;
    foundCityAt(state,1,at(state,9,4));
    state.players[0].metSeats = [];
    bumpRevision(state);
    expect(boardEncounter(state,0,'enemy')).toBeNull();
    expect(boardEncounter(state,0,'trade')).toBeNull();
    state.players[0].metSeats.push(1);
    expect(boardEncounter(state,0,'enemy')?.text).toContain('friendship');
    expect(boardEncounter(state,0,'trade')).toBeNull();
    state.visibility[0].fill(VISIBLE);
    bumpRevision(state);
    expect(boardEncounter(state,0,'trade')).not.toBeNull();
    const pact = openPact(state,0,1);
    const accepted = actionLessons(state,0,{type:'proposePact',playerId:0,targetId:1,ask:'friendship'},
      {ok:true,pactAgreed:{a:0,b:1,ask:'friendship'}});
    expect(accepted.map(c => c.id)).toEqual(['friends']);
    expect(boardEncounter(state,0,'enemy')?.text).not.toContain('propose');
    state.turn = allianceTurn(pact) - 1;
    expect(boardEncounter(state,0,'allianceReady')).toBeNull();
    state.turn++;
    expect(boardEncounter(state,0,'allianceReady')).not.toBeNull();
    state.players[1].eliminated = true;
    expect(boardEncounter(state,0,'enemy')).toBeNull();
    expect(boardEncounter(state,0,'allianceReady')).toBeNull();
  });

  it('waits for a legal holy site, then a preacher with a reachable known destination', () => {
    const state = bareState();
    const player = state.players[0];
    player.pantheon.beliefs.push('keeperOfTheHearth');
    const town = foundCityAt(state,0,at(state,3,4));
    const prophet = createUnit(state,0,'prophet',3,4);
    expect(ministryLesson(state,0,prophet)).toBeNull();
    prophet.row = 3;
    bumpRevision(state);
    expect(ministryLesson(state,0,prophet)?.id).toBe('prophet');
    plantHolySiteAt(state,player,prophet,at(state,3,3));
    const apostle = createUnit(state,0,'apostle',3,4);
    // The founding may still have a belief choice waiting.
    expect(ministryLesson(state,0,apostle)).toBeNull();
    delete player.pantheon.pending;
    state.visibility[0].fill(HIDDEN);
    bumpRevision(state);
    expect(ministryLesson(state,0,apostle)).toBeNull();
    state.visibility[0].fill(VISIBLE);
    bumpRevision(state);
    const moves = apostle.movesLeft;
    apostle.movesLeft = 0;
    expect(ministryLesson(state,0,apostle)).toBeNull();
    apostle.movesLeft = moves;
    expect(ministryLesson(state,0,apostle)?.id).toBe('missionUnit');
    apostle.missionTo = town.id;
    expect(ministryLesson(state,0,apostle)).toBeNull();
  });

  it('only offers funding with a city and reserves Projection for a valid start', () => {
    const state = bareState();
    expect(boardEncounter(state,0,'work')).toBeNull();
    state.players[1].techsResearched.push(GREAT_WORK.openingTech);
    bumpRevision(state);
    expect(boardEncounter(state,0,'work')).toBeNull();
    const town = foundCityAt(state,0,at(state,3,4));
    bumpRevision(state);
    expect(boardEncounter(state,0,'work')).not.toBeNull();
    town.queue.push({kind:'project',id:'greatWork'});
    expect(boardEncounter(state,0,'work')).toBeNull();
    town.queue = [];
    ready(state);
    expect(boardEncounter(state,0,'work')).toBeNull();
    expect(workLesson(state,0)?.id).toBe('readyProjection');
    state.closedBook = {playerId:1,turn:state.turn,until:state.turn+1};
    expect(workLesson(state,0)).toBeNull();
    state.turn++;
    expect(workLesson(state,0)?.id).toBe('readyProjection');
  });
});

// Only the chosen target and walkthrough elements are in view.
function guideSurface(target: string) {
  let frame: () => void = () => {};
  const ui = {disabled:false, open:false};
  const dismiss = {onclick:()=>{}};
  const button = {
    getClientRects: () => [{}], closest: () => null, matches: () => ui.disabled,
    getBoundingClientRect: () => ({left:50,top:80,right:85,bottom:110,width:35,height:30}),
  };
  const status = {textContent:''};
  const node = () => ({
    hidden:false, style:{setProperty(){}}, dataset:{}, classList:{toggle(){}}, offsetWidth:230, offsetHeight:100,
    querySelector:(s:string) => s==='div' ? status : s==='.guide-dismiss' ? dismiss : {},
  });
  const panel = node();
  const ring = node();
  const elements = [panel,ring];
  vi.stubGlobal('document',{
      body:{append(){}}, createElement:() => elements.shift(), addEventListener(){},
      querySelector:() => null,
      querySelectorAll:(s:string) => s===target || (ui.open && s.includes('#religion-overlay')) ? [button] : [],
    });
  vi.stubGlobal('window',{addEventListener(){}});
  vi.stubGlobal('innerWidth',1200);
  vi.stubGlobal('innerHeight',800);
  vi.stubGlobal('requestAnimationFrame',(cb:()=>void) => { frame=cb; return 1; });
  vi.stubGlobal('cancelAnimationFrame',()=>{});
  vi.stubGlobal('MutationObserver',class { observe(){} disconnect(){} });
  return {ui,panel,ring,status,dismiss,frame:()=>frame()};
}

it('withdraws the rite indicator as eligibility changes and remembers only a real visit', () => {
  const state = bareState();
  state.players[1].isHuman = false;
  const player = state.players[0];
  player.techsResearched = ['divination'];
  const town = foundCityAt(state,0,at(state,3,4));
  bumpRevision(state);
  const cost = riteCostFor(state,0,town);
  player.faithPool = cost - 1;
  try {
    const {frame,panel,ring,status,ui} = guideSurface('#quick-faith');
    const guide = createFirstGameGuide({
      storage:null,board:()=>({state,seat:0,selected:null}),boardAnchor:()=>null,
      waitFor:()=>false,openEntry(){},
    });
    const check = (shown:boolean) => {
      guide.refresh();
      frame();
      expect(panel.hidden).toBe(!shown);
      expect(ring.hidden).toBe(!shown);
      if (shown) expect(status.textContent).toContain(town.name);
    };
    guide.resume();
    check(false);
    player.faithPool = cost;
    ui.disabled = true;
    check(false);
    ui.disabled = false;
    check(true);
    player.faithPool = 0;
    check(false);
    player.faithPool = cost;
    check(true);
    ui.open = true;
    check(false);
    ui.open = false;
    check(false);
    guide.close();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('restores the exact unfinished Order in a later save, never another branch or a skipped lesson', async () => {
  const game = createGame({seed:7,sizeName:'duel',barbarians:false,players:[
    {name:'Ada',color:'#a00',isHuman:true},{name:'Bors',color:'#00a',isHuman:false},
  ]});
  const sc = game.state.players[0].statecraft;
  const card = 'dominionBloodedSpears';
  sc.orders.push(card);
  const pick = {type:'chooseOrder',playerId:0,optionIndex:1} as const;
  const records = new Map<string,string>();
  const storage = {getItem:(key:string)=>records.get(key)??null,setItem:(key:string,v:string)=>records.set(key,v)};
  async function load() {
    const surface = guideSurface('#drawer-culture');
    const guide = createFirstGameGuide({
      storage, board:()=>({state:game.state,history:game,seat:0,selected:null}),
      waitFor:()=>false, boardAnchor:()=>null, openEntry(){},
    });
    await guide.resume();
    surface.frame();
    return {...surface,guide};
  }
  try {
    const start = await load();
    game.log.push(pick);
    await start.guide.took(card);
    start.frame();
    expect(start.status.textContent).toContain(orderDef(card).name);
    start.guide.close();
    game.log = [];
    expect((await load()).panel.hidden).toBe(true);
    game.log = [{...pick,optionIndex:0}];
    expect((await load()).panel.hidden).toBe(true);
    game.log = [pick,{type:'endTurn',playerId:0}];
    sc.slots[0] = {card,sealedUntil:3};
    expect((await load()).panel.hidden).toBe(true);
    sc.slots[0] = null;
    const resumed = await load();
    expect(resumed.status.textContent).toContain(orderDef(card).name);
    expect(resumed.ring.hidden).toBe(false);
    resumed.dismiss.onclick();
    resumed.guide.close();
    expect((await load()).panel.hidden).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('opens one recruit lesson per family across saves, only for the guided player', async () => {
  const state = bareState();
  state.players[1].isHuman = false;
  const town = foundCityAt(state, 0, at(state, 3, 4));
  const first = createUnit(state, 0, 'greatPerson', town.col, town.row, 'ahmes');
  const second = createUnit(state, 0, 'greatPerson', town.col, town.row, 'kidinnu');
  const general = createUnit(state, 0, 'greatPerson', town.col, town.row, 'sinuhe');
  const foreign = createUnit(state, 1, 'greatPerson', 1, 3, 'lamassi');
  const records = new Map<string,string>();
  const storage = {getItem:(k:string)=>records.get(k)??null, setItem:(k:string,v:string)=>records.set(k,v)};
  const dialog = {close:vi.fn(), remove:vi.fn()} as unknown as HTMLDialogElement;
  const show = vi.spyOn(recruits, 'showRecruitLesson').mockReturnValue(dialog);
  const finish = vi.fn();
  async function load() {
    guideSurface('#quick-inPlay');
    const guide = createFirstGameGuide({
      storage, board:()=>({state,seat:0,selected:null}),
      waitFor:()=>false, boardAnchor:()=>null, openEntry(){},
    });
    await guide.resume();
    return guide;
  }
  try {
    const guide = await load();
    guide.setMode('explore');
    guide.recruited(first, finish);
    guide.setMode('newcomer');
    guide.recruited(foreign, finish);
    expect(show).not.toHaveBeenCalled();
    guide.recruited(first, finish);
    expect(guide.showingRecruit).toBe(true);
    show.mock.calls[0][1](false);
    expect(guide.showingRecruit).toBe(false);
    expect(finish).toHaveBeenCalledWith(false);
    guide.close();

    const resumed = await load();
    resumed.recruited(second, finish);
    expect(show).toHaveBeenCalledTimes(1);
    resumed.recruited(general, finish);
    expect(show.mock.calls[1][0].family).toBe('general');
    resumed.close();
    expect(dialog.remove).toHaveBeenCalledOnce();
    expect(finish).toHaveBeenCalledOnce();
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
