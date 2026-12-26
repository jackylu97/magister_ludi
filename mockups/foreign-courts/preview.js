// A disposable position for reviewing the live court. It has no save store.
import shell from '../../index.html?raw';
import '../../src/style.css';
import '../../src/ui/draftTable.css';
import '../../src/field.css';
import '../../src/ui/boardControls.css';
import '../../src/ui/objectHover.css';
import { mountCourt } from '../../src/court/live';
import { createGame, dispatch } from '../../src/sim/game';
import { rosterFor } from '../../src/ui/gameSetup';
import { courtLeaders } from '../court-rooms/checkpoint';
import { counsellors, negotiation } from '../court-rooms/diplomacy';
import { createDiplomacyScreen } from '../../src/ui/diplomacyScreen';
import { declareTownConfirm } from '../../src/ui/townSheet';
import { createConfirmCard } from '../../src/ui/confirmCard';
import { LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import { realPlayers, bumpRevision } from '../../src/sim/state';
import { RULES } from '../../src/sim/rulesData';
import { openPact } from '../../src/sim/pacts';
import { openWar } from '../../src/sim/wars';
import { courtOf, openCourt, settlePatron } from '../../src/sim/independents';
import { proposePactAt } from '../../src/sim/pactVerbs';
const by = (id) => document.getElementById(id);
const source = new DOMParser().parseFromString(shell, 'text/html');
source.querySelectorAll('script').forEach((el) => el.remove());
document.body.prepend(...source.body.children);
by('landing').hidden = true;

const q = new URLSearchParams(location.search);
document.body.toggleAttribute('data-flat-courts', q.has('flat'));
const leaders = [...new Set([...courtLeaders, ...LEADER_IDS])];
const players = rosterFor(q.has('crowded') ? 12 : 6).map((p, i) => {
  const leader = leaders[i];
  const { name, colors } = leaderDef(leader);
  return { ...p, leader, name, color: colors.primary, secondary: colors.secondary };
});
const game = createGame({ seed: 4, sizeName: 'standard', players, independents: true, barbarians: true });
const { state } = game;
state.turn = 48;
const towns = state.independents;
for (const p of realPlayers(state)) {
  p.metSeats = state.players.filter((other) => other !== p && (!other.barbarian || other.independent)).map((p) => p.id);
  p.gold = 310 + 52 * p.id;
  p.techsResearched = ['writing', 'stonecraft', ...(p.id === 2 ? ['husbandry', 'mining'] : ['calendar'])];
}
function friends(a, b, since, alliance) {
  Object.assign(openPact(state, a, b), { sinceTurn: since, untilTurn: since + RULES.pacts.friendshipTurns, alliance });
}
friends(0, 2, 34);
friends(0, 3, 37, 'culture');
friends(1, 2, 32, 'trade');
friends(1, 5, 33, 'defence');
friends(2, 4, 39);
friends(3, 5, 33, 'learning');
openWar(state, 0, 4);
openWar(state, 1, 3);
state.truces.push({ a: 2, b: 5, untilTurn: 54 });
proposePactAt(state, 5, 0, 'friendship');
const quests = [
  { kind: 'route' },
  { kind: 'tech', tech: 'husbandry' },
  { kind: 'greatPerson', had: 0 },
  { kind: 'wonder', had: 0 },
  { kind: 'building', building: 'library' },
  { kind: 'project', had: 0 },
];
for (const [i, town] of towns.entries()) {
  const ours = courtOf(town, 0) ?? openCourt(town, 0);
  ours.quests = [2, 1, 0, 3, 1, 0][i % 6];
  if (i === 3) ours.nextQuestTurn = 51;
  else ours.quest = quests[i % 6];
  const other = (i % 5) + 1;
  (courtOf(town, other) ?? openCourt(town, other)).quests = [1, 3, 0, 2, 1, 2][i % 6];
  settlePatron(state, town);
}
// A first contact and a partially filled cabinet, without changing the roster.
if (q.has('known')) {
  const count = Math.max(0, Number(q.get('known')));
  const seats = new Set(towns.slice(0, count).map((town) => town.seat));
  state.players[0].metSeats = state.players[0].metSeats.filter((id) => !state.players[id].independent || seats.has(id));
}
if (q.has('empty')) {
  state.players[0].metSeats = [];
  state.pacts = [];
  state.wars = [];
  state.pactProposals = [];
  state.independents = [];
}
bumpRevision(state);
const signal = new AbortController().signal;
const ai = await counsellors();
await mountCourt({ game: () => ({ state: () => state, seat: () => 0, signal }), book: () => {} });
const confirm = createConfirmCard(by('confirm-overlay'));
const screen = createDiplomacyScreen({
  overlay: by('diplomacy-overlay'),
  body: by('diplomacy-body'),
  closeButton: by('diplomacy-close'),
  askConfirm: confirm.ask,
  ...negotiation(game, ai, console.warn),
  declareTownWar(id, name) {
    confirm.ask(declareTownConfirm(name), () => {
      dispatch(game, { type: 'declareWar', playerId: 0, targetId: id });
      screen.refresh();
    });
  },
  pactActions: {
    // Script only the other leader's decision. Both signatures go through
    // the game's commands, so eligibility, renewals and notice still apply.
    propose(targetId, ask) {
      const sent = dispatch(game, { type: 'proposePact', playerId: 0, targetId, ask });
      if (!sent.ok) return sent.error;
      const reply = dispatch(game, { type: 'answerPact', playerId: targetId, targetId: 0, accept: true });
      return reply.ok ? 'Proposal accepted.' : reply.error;
    },
    answer(targetId, accept) {
      dispatch(game, { type: 'answerPact', playerId: 0, targetId, accept });
    },
    notice(targetId, notice) {
      dispatch(game, { type: 'noticePact', playerId: 0, targetId, notice });
    },
  },
});
screen.open(Number(q.get('court') || 1));
const start = q.get('view');
if (start === 'towns' || start === 'relations')
  by('diplomacy-overlay')
    .querySelector('[data-focus="view-' + start + '"]')
    .click();
if (start === 'pact') by('diplomacy-body').querySelector('[data-focus="pact"]')?.click();

const again = document.createElement('div');
again.id = 'fc-again';
again.hidden = true;
const button = document.createElement('button');
button.className = 'fc-action is-gold';
button.textContent = 'Return to diplomacy';
button.onclick = () => screen.open(1);
const reset = document.createElement('button');
reset.className = 'fc-action';
reset.textContent = 'Reset preview';
reset.onclick = () => location.reload();
again.append(button, reset);
document.body.append(again);
new MutationObserver(() => {
  again.hidden = !by('diplomacy-overlay').hidden;
}).observe(by('diplomacy-overlay'), { attributes: true, attributeFilter: ['hidden'] });
