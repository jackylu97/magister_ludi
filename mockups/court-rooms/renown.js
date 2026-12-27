import { element } from '../../src/ui/dom';
import { figure, signedMeterFigure } from '../../src/ui/figures';
import { renownMarkNode } from '../../src/ui/meterMark';
import { renownThreshold } from '../../src/sim/renown';
import { playerById } from '../../src/sim/state';
import {
  renownLedgerRows,
  foldRenownLedger,
  renownOddsNode,
  renownOddsReading,
} from '../../src/ui/renownTab';
import { reliquaryCalls } from '../../src/ui/reliquaryScreen';
import { setYieldText } from '../../src/ui/yieldMark';

function entry(tag, row) {
  const line = element(tag, 'rel-ledger-line');
  line.append(
    element('span', 'rel-ledger-source', row.source),
    element('span', 'rel-ledger-value', signedMeterFigure(row.amount)),
  );
  return line;
}

export function renownPage(state, seat, $, buy) {
  const button = $('#open-renown'),
    page = $('#renown-page');
  const player = playerById(state, seat);
  const price = renownThreshold(state, player);
  const rows = renownLedgerRows(state, seat);
  const rate = signedMeterFigure(foldRenownLedger(rows));
  const pool = element('span', 'rel-renown-pool');
  pool.append(
    renownMarkNode(),
    element('strong', '', 'Renown'),
    element('span', 'rel-renown-pool-figure', figure(player.renownPool) + ' / ' + figure(price)),
    element('span', 'renown-rate', rate),
  );
  const bar = element('span', 'rel-renown-bar');
  const fill = element('span', 'rel-renown-fill');
  fill.style.width = (price <= 0 ? 100 : Math.min(100, Math.max(0, (100 * player.renownPool) / price))) + '%';
  bar.append(fill);
  button.hidden = false;
  button.replaceChildren(pool, bar);
  button.title = 'Next Great Person, offer odds and Renown by town';
  button.setAttribute(
    'aria-label',
    `Renown ${figure(player.renownPool)} of ${figure(price)}, ${rate} this turn. Offer odds and sources by town`,
  );
  const odds = renownOddsReading(state, seat);
  page.replaceChildren();
  if (player.greatPersonOffer?.options.length) {
    const open = element('button', 'btn', 'Choose a Great Person');
    open.onclick = () => buy();
    page.append(open);
  }
  for (const call of reliquaryCalls(state, seat)) {
    const action = element('button', 'btn');
    setYieldText(action, call.label + ' · ' + call.figure);
    action.disabled = call.disabled;
    action.title = call.note + '\n' + call.priceBreakdown;
    action.onclick = () => buy(call.purchase, call.currency);
    page.append(action, element('p', 'quiet', call.note));
  }
  if (odds) page.append(element('h3', 'rubric', 'Odds of the next offer'), renownOddsNode(odds));
  page.append(element('h3', 'rubric', 'Renown this turn · ' + rate));
  const list = element('ul', 'rel-ledger');
  for (const row of rows) {
    const item = element('li');
    if (row.cityId == null) item.append(entry('div', row));
    else {
      const fold = element('details', 'rel-ledger-town');
      const lines = element('ul', 'rel-ledger-sources');
      for (const line of row.lines) lines.append(entry('li', line));
      fold.append(entry('summary', row), lines);
      item.append(fold);
    }
    list.append(item);
  }
  if (rows.length) page.append(list);
  else page.append(element('p', 'quiet', 'Libraries, wonders and Triumphs pay Renown.'));
}
