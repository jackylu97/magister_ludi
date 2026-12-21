// The Council counts its laws. In Play counts all the empire's live card
// lines. Neither number forecasts a particular fight or adds unit base stats.
import { anyCardDef, describeEffects, stripRefs, timedEffectIsLive } from '../../src/sim/statecraft';
import {
  cardTypeRaise,
  cardTypeRaises,
  combatLineAmount,
  effectsOfKind,
  followerBeliefEffects,
} from '../../src/sim/statecraft/evaluator';
import { isDoctrineId, isGovernmentId, isOrderId } from '../../src/sim/statecraftData';
import { playerById } from '../../src/sim/state';
import { place, stagedState } from '../../src/ui/statecraftStaging';
import { element } from '../../src/ui/dom';
import { inPlayLayout } from '../../src/ui/inPlayPieces';

const situationalCounts = new Set(['adjacentFriendlies', 'attacksOnTarget', 'tileYield']);
function amountOf(state, seat, effect) {
  if (!effect.scaled) return effect.amount;
  // No hex, neighbours or target on this screen. Keep those in the
  // breakdown as rules rather than adding their cap or inventing a fight.
  if (situationalCounts.has(effect.scaled.count)) return null;
  // Ask the existing evaluator for the value of the empire count, including
  // its per-step rounding and cap. Applicability is accounted for separately.
  const scale = {
    kind: 'combatLine',
    amount: effect.amount,
    scaled: effect.scaled,
    side: 'both',
    when: { test: 'always' },
  };
  return combatLineAmount(state, { unit: { ownerId: seat } }, scale) ?? 0;
}

export function combatFigures(state, seat, empire = false) {
  const rows = [];
  const bonuses = cardTypeRaises(state, seat);
  const steady = cardTypeRaises(state, seat, true);
  function collect({ card, source, effect, conditional, unitCount }, local = false) {
    if (!empire && !isOrderId(card) && !isGovernmentId(card) && !isDoctrineId(card)) return;
    const applies =
      !local &&
      !conditional &&
      effect.side === 'both' &&
      effect.when.test === 'always' &&
      !effect.class &&
      !effect.vsClass &&
      effect.levied === undefined &&
      !effect.scaled;
    const amount = amountOf(state, seat, effect);
    const rule = describeEffects([effect])
      .map((line) => stripRefs(line.text))
      .join(' · ');
    rows.push({ card, source, rule, amount, applies, unitCount });
    const rise = bonuses.get(card);
    if (!rise || !amount) return;
    const extra = cardTypeRaise(amount, rise.percent);
    const fixed = applies ? cardTypeRaise(amount, steady.get(card)?.percent ?? 0) : 0;
    const add = (n, always) =>
      rows.push({ card: rise.card, source: rise.source, rule: source, amount: n, applies: always });
    if (fixed) add(fixed, true);
    if (extra - fixed) add(extra - fixed, false);
  }
  for (const entry of effectsOfKind(state, seat, 'combatLine')) collect(entry);
  // A follower belief with a combat rule applies locally. Count it once,
  // even if many of our towns follow the same religion.
  if (empire) {
    const seen = new Set();
    for (const city of state.cities) {
      if (city.ownerId !== seat) continue;
      for (const entry of followerBeliefEffects(state, city)) {
        if (entry.effect.kind !== 'combatLine' || seen.has(entry.effect)) continue;
        seen.add(entry.effect);
        collect(entry, true);
      }
    }
    // A rite can be attached to hundreds of units. One blessing with
    // several recipients is one conditional bonus, even with several towns.
    const blessings = new Map();
    for (const unit of state.units) {
      if (unit.ownerId !== seat || !unit.timed) continue;
      for (const grant of unit.timed) {
        const { card, effect } = grant;
        if (effect.kind !== 'combatLine' || !timedEffectIsLive(state, grant, seat)) continue;
        const key = JSON.stringify([card, effect]);
        if (!blessings.has(key)) blessings.set(key, { card, effect, units: new Set() });
        blessings.get(key).units.add(unit.id);
      }
    }
    for (const { card, effect, units } of blessings.values()) {
      const source = anyCardDef(card).name + ' · ' + units.size + (units.size === 1 ? ' unit' : ' units');
      collect({ card, source, effect, unitCount: units.size }, true);
    }
  }
  return summarize(rows);
}
function summarize(rows) {
  let always = 0,
    conditional = 0;
  for (const row of rows) {
    if (row.applies) always += row.amount;
    else conditional += row.amount ?? 0;
  }
  return { rows, always, conditional };
}
const signed = (n) => (n < 0 ? '−' + Math.abs(n) : '+' + n);
export function strengthText({ always, conditional }) {
  return signed(always) + (conditional ? ' (' + String(conditional).replace('-', '−') + ')' : '');
}
function details(figures, empire) {
  const sheet = element('div', 'strength-lines');
  sheet.append(
    element(
      'p',
      'strength-intro',
      empire ? 'All active cards in your empire' : 'Orders, Doctrines and government',
    ),
  );
  for (const applies of [true, false]) {
    const list = figures.rows.filter((row) => row.applies === applies);
    const head = element('h3', null, applies ? 'Always' : 'Conditional');
    head.append(element('b', null, signed(applies ? figures.always : figures.conditional)));
    sheet.append(head);
    for (const { source, amount, rule } of list) {
      const item = element('div', 'strength-source', source);
      item.append(
        element('b', null, amount === null ? 'Varies' : signed(amount)),
        element('small', null, rule),
      );
      sheet.append(item);
    }
  }
  sheet.append(
    element(
      'small',
      null,
      'Conditional bonuses can apply to different fights. Each blessing counts once, regardless of how many units receive it.',
    ),
  );
  return sheet;
}
function stamp(figures) {
  const fig = element('span', 'court-power', strengthText(figures));
  fig.append(element('i', 'power-mark'));
  fig.title =
    'Combat strength · ' +
    signed(figures.always) +
    ' always, ' +
    signed(figures.conditional) +
    ' conditional';
  fig.setAttribute('aria-label', fig.title);
  return fig;
}

// Other yields keep showing their signed amounts until Confirm. Follow
// that convention and show changes beside the figure only on a valid drop.
export function strengthStudy(root, state, seat, read) {
  const council = combatFigures(state, seat);
  let empire, lastCloth, lastSlots, before, target;
  const byStack = new Map();
  function readEmpire() {
    empire = combatFigures(state, seat, true);
    const layout = inPlayLayout(state, seat);
    const sources = new Map();
    for (const entry of [...layout.government, ...layout.stacks.flatMap((s) => s.entries)]) {
      if (!entry.card || (entry.form === 'timed' && !entry.key.endsWith(':seat'))) continue;
      sources.set(entry.card, entry.stack);
    }
    for (const row of empire.rows) {
      const id = row.unitCount ? 'temporary' : sources.get(row.card);
      if (!id) continue;
      if (!byStack.has(id)) byStack.set(id, []);
      byStack.get(id).push(row);
    }
  }
  function decorate(overlay, figures, all) {
    const totals = overlay.querySelector('.council-totals');
    if (!totals) return;
    let button = totals.querySelector('.court-strength');
    if (!button) {
      button = element('button', 'council-total court-strength');
      button.type = 'button';
      totals.append(button);
    }
    // The game reuses the header across turns and after Confirm.
    button.replaceChildren(stamp(figures));
    button.onclick = () => read('Combat strength', [details(figures, all)]);
    if (all) {
      for (const legend of overlay.querySelectorAll('.ip-legend')) {
        const rows = byStack.get(legend.dataset.stack);
        if (rows) legend.querySelector('.ip-fig').append(stamp(summarize(rows)));
      }
    }
    for (const piece of overlay.querySelectorAll(
      all
        ? '.ip-cloth [data-key]'
        : '.orders-chair[data-state=seated] .orders-seat[data-card],.council-gov-card,.council-tuck',
    )) {
      if (piece.dataset.key?.startsWith('timed:') && !piece.dataset.key.endsWith(':seat')) continue;
      const card = piece.dataset.card || piece.dataset.key?.split(':')[1];
      const own = figures.rows.filter((row) => row.card === card && !row.unitCount);
      if (!own.length || piece.querySelector('.court-power')) continue;
      const mark = stamp(summarize(own));
      if (all) {
        piece
          .querySelector('.ip-edge-foot,.ip-foot,.ip-ribbon,.ip-body,.gov-pay,.of-tuck-pay,.ip-tag')
          ?.append(mark);
      } else {
        let plate = piece.querySelector('.of-pay,.gov-pay,.of-tuck-pay');
        if (!plate && piece.querySelector('.of-in')) {
          plate = element('div', 'of-pay power-only');
          piece.querySelector('.of-in').append(plate);
        }
        plate?.append(mark);
      }
    }
    return button;
  }
  return () => {
    const overlay = root.querySelector('.statecraft-overlay:not([hidden])');
    if (!overlay) return;
    if (overlay.id === 'inplay-overlay') {
      if (!empire) readEmpire();
      const cloth = overlay.querySelector('.ip-cloth');
      if (cloth && cloth !== lastCloth) decorate(overlay, empire, true);
      lastCloth = cloth;
      return;
    }
    const cloth = overlay.querySelector('.orders-cloth');
    if (!cloth) return;
    const next = overlay.querySelector('.orders-chair.is-over');
    if (cloth === lastCloth && target === next) return;
    const button =
      cloth !== lastCloth ? decorate(overlay, council, false) : overlay.querySelector('.court-strength');
    if (!button) return;
    if (cloth !== lastCloth) {
      const live = playerById(state, seat).statecraft.slots;
      const slots = Array.from(cloth.querySelectorAll('.orders-chair'), (cell, i) => {
        const card = cell.querySelector('.orders-seat')?.dataset.card;
        return card
          ? live[i]?.card === card
            ? live[i]
            : { card, sealedUntil: state.turn, staged: true }
          : null;
      });
      if (!overlay.querySelector('[data-holding]') || !lastSlots) before = slots;
      lastSlots = slots;
      lastCloth = cloth;
    }
    target = next;
    button.querySelector('.power-delta')?.remove();
    const card = overlay.querySelector('.orders-handcard:is(.is-held,.is-carried)')?.dataset.card;
    if (!target || !card) return;
    const after = place(lastSlots, Number(target.dataset.chair), card, state.turn);
    const start = combatFigures(stagedState(state, seat, before), seat);
    const finish = combatFigures(stagedState(state, seat, after), seat);
    const always = finish.always - start.always,
      conditional = finish.conditional - start.conditional;
    if (!always && !conditional) return;
    const change = element('i', 'council-chip power-delta', strengthText({ always, conditional }));
    change.classList.toggle('is-down', (always || conditional) < 0);
    button.append(change);
  };
}
