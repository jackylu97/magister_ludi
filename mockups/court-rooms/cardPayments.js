// Recorded games predate grantTallies. Sum actual, disjoint Ledger lines
// only for the portrait in focus, never multiplying today's impact by turns held.
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { statecraftOf } from '../../src/sim/statecraft/draft';
import { element } from '../../src/ui/dom';
import { plateFigureNode } from '../../src/ui/orderFace';
import './cardPayments.css';

export function paymentFor(state, seat, entry) {
  if (entry.form === 'open') return null;
  const id = entry.card ?? entry.key;
  const label = entry.form === 'timed' ? 'Empire total this game' : 'Paid this game';
  const sc = statecraftOf(state, seat);
  const amounts = {};
  // The Council records deck lines. In Play also records the other classes
  // (including wonders, beliefs, and legacies). A source can pay in both.
  for (const rows of [sc?.yieldTallies, sc?.grantTallies, sc?.inPlayYieldTallies]) {
    for (const { card, paid } of rows ?? []) {
      if (card !== id) continue;
      for (const key of CITY_YIELD_KEYS) amounts[key] = (amounts[key] ?? 0) + (paid[key] ?? 0);
    }
  }
  const figures = element('span', 'court-paid-figures');
  const words = [];
  for (const voice of CITY_YIELD_KEYS) {
    const amount = Math.round(amounts[voice] ?? 0);
    if (!amount) continue;
    figures.append(plateFigureNode({ voice, amount }));
    words.push(amount + ' ' + voice);
  }
  if (!words.length) return null;
  const band = element('span', 'court-paid');
  band.setAttribute('aria-label', label + ', ' + words.join(', '));
  band.append(element('span', 'court-paid-label', label), figures);
  return band;
}
