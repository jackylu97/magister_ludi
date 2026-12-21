import { element } from '../../src/ui/dom';
import { YIELD_GLYPH, METER_MARK_GLYPH } from '../../src/ui/figures';
import { stampCascadeText, stampFigureText } from '../../src/ui/cardStamp';
import { setDescriptorText } from '../../src/ui/keywords';
import { setYieldText } from '../../src/ui/yieldMark';
import { RELIQUARY_EMPTY, REVOKED_BAND } from '../../src/ui/reliquaryScreen';

const names = new Map(Object.entries({ ...YIELD_GLYPH, ...METER_MARK_GLYPH }).map(([k, v]) => [v, k]));

function figures(list) {
  const row = element('div', 'returns');
  for (const item of list) {
    const key = names.get(item.glyph);
    const value = element('div', 'income ' + key);
    const number = element('strong');
    setYieldText(number, stampFigureText(item));
    value.append(number, element('span', '', key));
    row.append(value);
  }
  return row;
}

function impact(page, record) {
  const { stamp } = record.face;
  const block = element('div', 'impact');
  if (record.revoked) {
    block.append(element('strong', 'rubric', REVOKED_BAND));
  } else if (!stamp) {
    block.append(
      element('span', 'quiet', record.preview ? 'No projected yield this turn' : 'No yield this turn'),
    );
  } else {
    if (stamp.figures.length) {
      block.append(
        element('div', 'rubric', record.preview ? 'If active on turn 81' : 'This turn'),
        figures(stamp.figures),
      );
      const cascade = stampCascadeText(stamp);
      if (cascade) {
        const note = element('span', 'quiet');
        setYieldText(note, 'Includes ' + cascade);
        block.append(note);
      }
    }
    if (stamp.occasionFigures.length) block.append(figures(stamp.occasionFigures));
    if (stamp.occasion || stamp.note) block.append(element('span', 'quiet', stamp.occasion ?? stamp.note));
  }
  page.append(block);
}

export function legacyPage(page, record, read) {
  page.replaceChildren();
  if (!record) {
    page.append(element('h2', '', 'Your first legacy'), element('p', 'effect', RELIQUARY_EMPTY));
    return;
  }
  const card = record.face;
  const heading = element('h2', 'legacy-title', 'Legacy');
  const expand = element('button', 'expand', '⤢');
  expand.setAttribute('aria-label', 'Enlarge the inscription');
  expand.title = 'Read the full card';
  const lines = card.legacy.map(({ text, deferred }) => {
    const clause = element('p', 'effect');
    const rule = text.replace(/^Forever:\s*/, '').replace(/^./, (c) => c.toUpperCase());
    setDescriptorText(clause, (deferred ? 'Planned · ' : '') + rule, { linked: false });
    return clause;
  });
  const quote = card.flavor && '“' + card.flavor.replace(/^[“"]|[”"]$/g, '') + '”';
  const type = card.tierMark + '  ' + card.eyebrow;
  page.append(expand, element('div', 'rubric', type), heading);
  const body = element('div', 'clauses');
  body.append(...lines);
  if (!lines.length) body.textContent = 'No permanent effect.';
  page.append(body);
  impact(page, record);
  if (quote) page.append(element('blockquote', '', quote));
  expand.onclick = () =>
    read(card.name, [
      type + ' · ' + card.lineName,
      body.innerText,
      page.querySelector('.impact').cloneNode(true),
      quote,
      card.deed,
    ]);
  page.scrollTop = 0;
}
