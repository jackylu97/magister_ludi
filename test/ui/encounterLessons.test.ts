import { describe, it, expect } from 'vitest';
import { createGame } from '../sim/newGameHelpers';
import { dispatch } from '../../src/sim/game';
import { tileIndex } from '../../src/sim/map';
import { bumpRevision } from '../../src/sim/state';
import { deckUpgradePrice, draftCost, settleDraft } from '../../src/sim/statecraft';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { GREAT_WORK } from '../../src/sim/greatWorkData';
import { defaultWagerSetup } from '../../src/sim/wagerMilestoneData';
import { milestoneOffer } from '../../src/sim/wagerMilestones';
import { HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { payoutArt } from '../../src/ui/payoutShow';
import { compendiumSections } from '../../src/ui/compendium';
import {
  actionLessons, activationText, campVisible, expansionLesson, orderAdvice, projectionLesson,
  townChanges, upgradeReceipt, wagerLesson, workerLesson, workLesson,
} from '../../src/ui/encounterLessons';

function game() {
  return createGame({seed:7, sizeName:'duel',barbarians:false,wagerSetup:defaultWagerSetup(), players:[
    {name:'Ada',color:'#d4502e',isHuman:true},
    {name:'Bey',color:'#1f8a85',isHuman:true},
  ]});
}

function hand(tier: 0|1|2|3|4, learn = true) {
  const g = game();
  const p = g.state.players[0];
  p.statecraft.tier = tier;
  p.culturePool = draftCost(tier,0);
  if (learn && tier>1) p.techsResearched.push(TECH_IDS.find(id=>techDef(id).age===tier)!);
  bumpRevision(g.state);
  expect(settleDraft(g.state,p)).not.toBeNull();
  return {g,p,sc:p.statecraft};
}

describe('turns and deck upgrades',()=>{
  it('gives the next forecast in words without comparing stale readings',()=>{
    const text = activationText('A',{turns:4,upgrading:null,owed:null});
    expect(text).toContain('next draft in about 4 turns');
    expect(text).not.toMatch(/→|4t/);
    expect(activationText('A',{turns:1,upgrading:null,owed:null})).toMatch(/1 turn\.$/);
    expect(activationText('A',{turns:null,upgrading:3,owed:null})).toContain('upgrade');
  });
  for (const tier of [0,1,2,3,4] as const) it(`uses the actual price and reward for upgrading from tier ${tier}`,()=>{
    const {g,p,sc} = hand(tier);
    const target = tier+1 as 1|2|3|4|5;
    const price = deckUpgradePrice(target);
    const tip = orderAdvice(g.state,0,true)!;
    expect(price).toBeGreaterThan(0);
    expect(tip.text).toContain(`${price.toLocaleString('en-US')} culture`);
    expect(tip.text).toMatch(/drafts pause until paid/i);
    if (target===5) expect(tip.text).not.toContain('government');
    expect(dispatch(g,{type:'reform',playerId:0})).toMatchObject({ok:true});
    expect(upgradeReceipt(g.state,0).text).toContain(price.toLocaleString('en-US'));
    p.culturePool=price-1;
    bumpRevision(g.state);
    settleDraft(g.state,p);
    expect(upgradeReceipt(g.state,0).text).toContain('1 more culture');
    expect(sc.tier).toBe(tier);
    expect(sc.pendingGovernment).toBeUndefined();
    expect(sc.pendingDoctrine).toBeUndefined();
    p.culturePool=price;
    bumpRevision(g.state);
    settleDraft(g.state,p);
    expect(sc.tier).toBe(target);
    expect(!!sc.pendingGovernment).toBe(target!==5);
    expect(sc.pendingDoctrine).toBeUndefined();
    if (sc.pendingGovernment) {
      expect(dispatch(g,{type:'adoptGovernment',playerId:0,choiceIndex:0}).ok).toBe(true);
      expect(sc.pendingDoctrine).toBeDefined();
    }
  });
  it('explains an age block and credits banked culture',()=>{
    const {g}=hand(2,false);
    expect(orderAdvice(g.state,0,false)?.text).toContain('Age II');
    const next=hand(2);
    next.p.culturePool=deckUpgradePrice(3);
    expect(orderAdvice(next.g.state,0,false)?.text).toContain('pay now');
    dispatch(next.g,{type:'reform',playerId:0});
    expect(upgradeReceipt(next.g.state,0).text).toContain('Tier III is open');
  });
});

describe('lessons from the board',()=>{
  it('can show the first government and Doctrine payments without looking up an Order',()=>{
    expect(payoutArt('warChief').land).toContain('/governments/warChief.jpg');
    expect(payoutArt('thePlunderEconomy').land).toBeTruthy();
  });
  it('links every new subject to an entry in the single Compendium',()=>{
    const pages = new Set(compendiumSections().flatMap(s=>s.entries.map(row=>row.id)));
    for (const id of ['unit:worker','town:about','project:greatWork','wager:about','concept:meters','concept:mission',
      'concept:religion','concept:foundingReligion','concept:greatPeople','concept:scaler','concept:commission',
      'concept:siege','concept:unrest','concept:friendship','concept:ranks','concept:projection','concept:statecraft'])
      expect(pages.has(id),id).toBe(true);
  });
  it('tells the owner about an actual charge and stays silent for failed and rival commands',()=>{
    const {state}=game();
    const unit=state.units.find(u=>u.ownerId===0)!;
    unit.chargesLeft=1;
    expect(workerLesson(unit,false,true).text).toMatch(/1 charge left.*dimmed/);
    expect(workerLesson(unit,true,true).text).toContain('yields');
    const command={type:'buildImprovement',unitId:unit.id,playerId:0,improvement:'farm'} as const;
    expect(actionLessons(state,0,command,{ok:false,error:'blocked'})).toEqual([]);
    expect(actionLessons(state,1,command,{ok:true})).toEqual([]);
    expect(actionLessons(state,0,command,{ok:true})[0].text).toContain('1 charge left');
    state.units=state.units.filter(u=>u!==unit);
    expect(actionLessons(state,0,command,{ok:true})[0].text).toContain('last charge');
  });
  it('waits for expansion and never exposes unseen camps or cities',()=>{
    const g=game();
    const {state}=g;
    const settler=state.units.find(u=>u.ownerId===0 && u.type==='settler')!;
    expect(expansionLesson(state,0,settler)).toBeNull();
    expect(dispatch(g,{type:'foundCity',playerId:0,settlerUnitId:settler.id}).ok).toBe(true);
    const city=state.cities.find(c=>c.ownerId===0)!;
    const index=tileIndex(state.map,city.col,city.row);
    state.players[0].work={points:5000,boons:[],projection:{cityId:city.id,startedTurn:5,endsTurn:15}};
    expect(projectionLesson(state,0,0)?.text).toContain(city.name);
    state.players[1].metSeats=[];
    expect(projectionLesson(state,1,0)).toBeNull();
    state.players[1].metSeats.push(0);
    state.visibility[1][index]=HIDDEN;
    expect(projectionLesson(state,1,0)?.text).not.toContain(city.name);
    expect(projectionLesson(state,1,0)?.text).toContain('turn 15');
    expect(campVisible(state,1)).toBe(false);
    state.visibility[1][index]=VISIBLE;
    expect(projectionLesson(state,1,0)?.text).toContain(city.name);
  });
  it('explains real quest, envoy and patron changes once met',()=>{
    const old = {name:'Amalfi',mine:false,total:0,sources:new Map<string,number>()};
    const before = new Map([[4,old]]);
    const after = new Map([[4,{...old,mine:true,total:1,sources:new Map([['quests',1]])}]]);
    expect(townChanges(new Map(),after)).toEqual([]);
    expect(townChanges(before,after)[0].text).toMatch(/quest.*Amalfi.*patron/);
    expect(townChanges(after,before)[0].id).toBe('lostPatron');
  });
  it('reads the first score target and waits for the Great Work to open',()=>{
    const {state}=game();
    const mark = milestoneOffer(state,0)!.options[0].marks[0];
    expect(wagerLesson(state,0)?.text).toContain(String(mark));
    expect(workLesson(state,0)).toBeNull();
    state.players[0].techsResearched.push(GREAT_WORK.openingTech);
    state.players[0].work={points:GREAT_WORK.stagePoints,boons:[]};
    expect(workLesson(state,0)?.id).toBe('stageBoon');
  });
});
