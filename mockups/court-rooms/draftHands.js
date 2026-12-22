// Each study starts with a private copy of Six Courts. Ask the normal dealers
// for a hand and let the same commands as the game spend it.
import { applyCommand } from '../../src/sim/commands';
import { foundedReligion, playerById } from '../../src/sim/state';
import {
  chairLayoutUnder,
  drawOrderOffer,
  drawWithoutReplacement,
  offerSize,
  settleDraft,
} from '../../src/sim/statecraft';
import { drawGreatPersonOffer } from '../../src/sim/greatPeople';
import {
  drawBeliefOffer,
  explainRerollCost,
  goldMayRedraw,
  poolSlotsFor,
  religionBeliefPool,
  rerollDoorOpen,
  rerollError,
  rerollKindFor,
} from '../../src/sim/religion';
import { drawDiscoveryOffer, explainDiscoveryOffer } from '../../src/sim/discoveries';
import { discoveryKindDef } from '../../src/sim/discoveryData';
import { explainCardImpact } from '../../src/sim/cardImpact';
import { stampReading, stampIsEmpty } from '../../src/ui/cardStamp';
import { charterOfferParts } from '../../src/ui/charterTech';
import { commissionCounters } from '../../src/ui/commissionGoal';
import { scalerFace } from '../../src/ui/scalerValue';
import {
  orderPrint,
  doctrinePrint,
  governmentHand,
  governmentPrint,
  beliefPrint,
  discoveryPrint,
  recruitmentPrint,
} from '../../src/ui/draftFaces';
import { recordedTurns, restoreRoom } from './checkpoint';

// The key and turn specify what to put on the table, never what to award.
export const samples = {
  order: ['Orders', 41],
  greatPerson: ['Great People', 41],
  government: ['Government → Doctrine', 21],
  doctrine: ['Doctrines', 21],
  belief: ['Pantheon', 41],
  follower: ['Follower beliefs', 81],
  enhancer: ['Enhancer beliefs', 81],
  ruins: ['Ancient ruins', 21],
  village: ['Tribal village', 21],
  antiquity: ['Buried antiquities', 41],
  wreck: ['A find at sea', 41],
  wide: ['Later Orders', 81],
};

const government = {
  ...governmentHand,
  title: 'Swear a government',
  eyebrow: 'Government',
  takeVerb: 'Swear',
  note: 'This choice is final. Your Orders are reseated, all seals lift, then you choose a Doctrine.',
};
const titles = {
  order: {
    title: 'Choose an Order',
    eyebrow: 'The Council',
    takeVerb: 'Take',
    note: 'Add one Order to your collection. Passing improves your odds of a rare card.',
  },
  greatPerson: {
    title: 'Who will serve you?',
    eyebrow: 'Great People',
    takeVerb: 'Recruit',
    note: 'Recruit one Great Person. Their legacy begins when you spend them.',
  },
  doctrine: {
    title: 'Choose a doctrine',
    eyebrow: 'Doctrine draft',
    takeVerb: 'Adopt',
    note: 'A Doctrine lasts for the rest of the game and needs no Council chair.',
  },
  belief: {
    title: 'Name a god',
    eyebrow: 'Pantheon',
    takeVerb: 'Choose',
    note: 'Your choice benefits every city you own.',
  },
  follower: {
    title: 'Choose a follower belief',
    eyebrow: 'Faith',
    takeVerb: 'Choose',
    note: 'This belief applies in every city that follows your religion.',
  },
  enhancer: {
    title: 'Choose an enhancer belief',
    eyebrow: 'Faith',
    takeVerb: 'Choose',
    note: 'Shape how your religion spreads and how it rewards its holy city.',
  },
  government,
};
const actions = {
  order: 'chooseOrder',
  doctrine: 'chooseDoctrine',
  greatPerson: 'chooseGreatPerson',
  belief: 'chooseBelief',
  discovery: 'chooseDiscovery',
};

// The preview advances a step for free. Reopening always keeps the pending hand.
function prepareCouncilDraft(state, seat) {
  const player = playerById(state, seat);
  const sc = player.statecraft;
  if (sc.pendingDoctrine) return 'doctrine';
  if (sc.pendingOrder) return 'order';
  if (sc.pendingGovernment) return 'government';
  const draft = settleDraft(state, player, true);
  if (!draft) throw new Error('There are no more Orders to draw.');
  return draft.government ? 'government' : 'order';
}

let record;
export async function draftSample(key) {
  record ??= recordedTurns('six');
  const state = restoreRoom((await record).get(samples[key][1]));
  const player = state.players[0];
  const seat = player.id;
  const sc = player.statecraft;
  const religion = foundedReligion(state, seat);
  delete sc.pendingOrder;
  delete sc.pendingGovernment;
  delete sc.pendingDoctrine;
  delete player.greatPersonOffer;
  delete player.pantheon.pending;
  delete player.pendingDiscovery;
  let kind = key === 'wide' ? 'order' : key;

  if (key === 'wide') {
    sc.pendingOrder = drawOrderOffer(state, player);
  } else if (kind === 'order' || kind === 'government' || kind === 'doctrine') {
    // On turn 21 the next culture payment reaches the first charter.
    const dealt = prepareCouncilDraft(state, seat);
    if (dealt !== (kind === 'doctrine' ? 'government' : kind)) throw new Error('Unexpected draft tier.');
    if (kind === 'doctrine') play(state, seat, { type: 'adoptGovernment', choiceIndex: 0 });
  } else if (kind === 'greatPerson') {
    player.greatPersonOffer = drawGreatPersonOffer(state, player);
  } else if (kind === 'belief') {
    player.pantheon.pending = drawBeliefOffer(state, player);
  } else if (kind === 'follower' || kind === 'enhancer') {
    const pool = kind;
    if (religion[pool].length >= poolSlotsFor(state, religion, pool)) religion[pool].pop();
    const bag = religionBeliefPool(religion, pool, state.smallDecks === true);
    player.pantheon.pending = {
      pool,
      options: drawWithoutReplacement(state, bag, offerSize(state, seat, 'belief')),
    };
    kind = 'belief';
  } else {
    const { col, row } = state.cities.find((c) => c.ownerId === seat);
    player.pendingDiscovery = {
      kind,
      col,
      row,
      options: drawDiscoveryOffer(state, kind, offerSize(state, seat, 'discovery')),
    };
    kind = 'discovery';
  }
  return draftHand(state, seat, kind);
}

function play(state, seat, command) {
  const result = applyCommand(state, { ...command, playerId: seat });
  if (!result.ok) throw new Error(result.error);
  return result;
}

// Faith and the Reliquary also open this table with their own pending hand.
export function draftHand(state, seat, kind) {
  if (kind === 'council') kind = prepareCouncilDraft(state, seat);
  const player = playerById(state, seat);
  const sc = player.statecraft;
  const send = (command) => play(state, seat, command);
  function pending() {
    return {
      order: sc.pendingOrder,
      government: sc.pendingGovernment,
      doctrine: sc.pendingDoctrine,
      belief: player.pantheon.pending,
      greatPerson: player.greatPersonOffer,
      discovery: player.pendingDiscovery,
    }[kind];
  }
  function reroll(currency) {
    if (rerollKindFor(player) !== kind || (kind !== 'belief' && !rerollDoorOpen(state, seat))) return;
    if (currency === 'gold' && !goldMayRedraw(state, seat)) return;
    const cost = explainRerollCost(state, seat, kind, currency).total;
    if (currency === 'gold' && !cost) return;
    const problem = rerollError(state, seat, currency);
    const bank = currency === 'gold' ? player.gold : player.faithPool;
    return {
      label: 'Redraw',
      figure: cost ? cost + ' ' + currency : 'Free',
      note: problem || 'Draw a fresh hand.',
      disabled: !!problem,
      purse: cost ? 'You have ' + Math.floor(bank) + ' ' + currency : '',
    };
  }
  function face(id, index) {
    if (kind === 'greatPerson') return recruitmentPrint(id);
    if (kind === 'discovery') {
      const gift = explainDiscoveryOffer(state, seat, pending())[index];
      return { ...discoveryPrint(gift), warning: gift.warning ?? undefined };
    }
    const stamp = stampReading(explainCardImpact(state, seat, { kind, id }));
    const base = stampIsEmpty(stamp) ? {} : { stamp };
    if (kind === 'government') return { ...base, ...governmentPrint(id, chairLayoutUnder(state, seat, id)) };
    if (kind === 'belief') return { ...base, ...beliefPrint(id, pending().pool) };
    if (kind === 'doctrine') return { ...base, ...doctrinePrint(id) };
    return {
      ...base,
      ...orderPrint(id),
      progress: commissionCounters(state, seat, id),
      scaler: scalerFace(state, seat, id) ?? undefined,
      ...charterOfferParts(state, seat, id),
    };
  }
  return {
    hand() {
      const heading =
        kind === 'discovery'
          ? {
              title: discoveryKindDef(pending().kind).name,
              eyebrow: 'Discovery',
              takeVerb: 'Take',
              note: 'Choose one reward for your expedition.',
            }
          : titles[kind === 'belief' ? (pending().pool ?? kind) : kind];
      const pass =
        kind === 'order' || kind === 'doctrine'
          ? {
              label: 'Pass',
              figure: kind === 'order' ? 'Pass this hand' : 'Take no Doctrine',
              note: heading.note,
            }
          : undefined;
      return {
        ...heading,
        kind,
        pass,
        reroll: reroll('faith'),
        goldReroll: reroll('gold'),
        options: pending().options.map(face),
      };
    },
    redraw(currency) {
      send({ type: 'rerollOffer', currency });
    },
    choose(index) {
      if (kind === 'government') {
        send({ type: 'adoptGovernment', choiceIndex: index });
        if (sc.pendingDoctrine) {
          kind = 'doctrine';
          return { next: true };
        }
      } else if (index === null) send({ type: kind === 'order' ? 'skipOrderOffer' : 'skipDoctrineOffer' });
      else return send({ type: actions[kind], optionIndex: index });
      return {};
    },
  };
}
