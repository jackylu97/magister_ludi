/** The same readings drive the painted table, its hit targets and the accessible text.
 * Only a court with its renderer installed uses this view. */
import type { AbacusPageReading, AbacusRow } from './abacusScreen';
import type { WagerOfferReading } from './wagerOffer';
import { type WagerPanelModel, wagerFigure } from './wagerPanel';
import { type WagerClaim } from '../sim/wagerMilestones';
import { isGoldenBead } from './beadMarks';
import { abacusBeadInk } from './abacusFamilies';
import { element } from './dom';

export function countingRows(rows: readonly AbacusRow[]) {
  return rows.map(row => ({
    id: row.playerId,
    name: row.name,
    ink: '#' + row.color.toString(16).padStart(6, '0'),
    beads: row.beads.filter(bead => !isGoldenBead(bead)).map(bead => abacusBeadInk(bead.family)),
  }));
}

interface TableFace {
  tracks?: WagerPanelModel[];
  rods?: ReturnType<typeof countingRows>;
  buttons: HTMLButtonElement[];
  home?: number;
  beads: number;
  selected: number;
  hover: number;
}
export const tableFaces = new WeakMap<HTMLElement, TableFace>();

function button(name: string, style: string, click?: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = style;
  b.textContent = name;
  if (click) b.onclick = click;
  return b;
}

function table(body: HTMLElement, view: TableFace) {
  tableFaces.set(body, view);
  const controls = element('div', 'mt-controls');
  const summary = element('div', 'mt-summary');
  summary.setAttribute('aria-live', 'polite');
  const foot = element('div', 'mt-foot');
  const reader = element('div', 'mt-reader');
  reader.append(summary);
  foot.append(reader);
  const board = element('div', 'mt-targets');
  body.replaceChildren(controls, board, foot);
  function target(name: string, pick: () => void) {
    const i = view.buttons.length;
    const b = button('', 'mt-row', pick);
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String(view.selected === i));
    b.onfocus = () => { view.hover = i; };
    b.onpointermove = () => { view.hover = i; };
    b.onpointerleave = b.onblur = () => { view.hover = -1; };
    view.buttons.push(b);
    board.append(b);
    return b;
  }
  function describe(head: string, line: string, marks?: string) {
    summary.replaceChildren(element('strong', undefined, head), element('span', undefined, line));
    if (marks) summary.append(element('small', 'mt-marks', marks));
  }
  // A small screen still gets finger-sized controls and readable figures.
  // Both arrows activate the very same buttons as the projected rows.
  function arrows(noun: string) {
    if (view.buttons.length < 2) return;
    function step(delta: number) {
      const count = view.buttons.length;
      const start = view.selected < 0 && delta < 0 ? 0 : view.selected;
      view.buttons[(start + delta + count) % count]?.click();
    }
    const prev = button('‹', 'mt-step', () => step(-1));
    const next = button('›', 'mt-step', () => step(1));
    prev.setAttribute('aria-label', 'Previous ' + noun);
    next.setAttribute('aria-label', 'Next ' + noun);
    reader.prepend(prev);
    reader.append(next);
  }
  return { controls, foot, describe, target, arrows };
}

function details(parent: HTMLElement, title: string) {
  const section = document.createElement('details');
  section.className = 'mt-details';
  const box = element('div', 'mt-notes');
  box.tabIndex = 0;
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', title);
  const toggle = element('summary', undefined, title);
  section.append(toggle, box);
  section.addEventListener('focusout', e => {
    if (!section.contains(e.relatedTarget as Node | null)) section.open = false;
  });
  parent.append(section);
  return box;
}

export function closeTableNotes(body: HTMLElement, event: KeyboardEvent) {
  if (event.key !== 'Escape') return false;
  const open = body.querySelector<HTMLDetailsElement>('.mt-details[open]');
  if (!open) return false;
  open.open = false;
  open.querySelector('summary')?.focus();
  event.preventDefault();
  event.stopPropagation();
  return true;
}

function beadCount(n: number) {
  return n + (n === 1 ? ' bead' : ' beads');
}

export function trackProgress(panel: WagerPanelModel) {
  if (panel.dress === 'closed') return 'Closed for this age';
  if (!panel.pressable && panel.note) return panel.note;
  const next = panel.milestones.find(m => !m.off && m.figure > panel.now);
  const payable = panel.milestones.filter(m => !m.off && m.figure <= panel.now).length;
  const reward = payable && panel.pressable ? beadCount(payable) + ' now' : '';
  if (!next) return reward || 'All marks reached';
  const gap = wagerFigure(Math.ceil(next.figure - panel.now)) + ' to the next mark';
  return reward ? reward + ' · ' + gap : gap + ' · One bead per mark';
}

export function drawTrackTable(
  body: HTMLElement, reading: WagerOfferReading,
  select: (index: number) => void, confirm: () => void, toAbacus?: () => void,
) {
  const tracks = reading.panels;
  const chosen = reading.ageOne ? 0 : tracks.findIndex(p => p.dress === 'chosen');
  const picking = tracks.some(p => p.pressable);
  const view: TableFace = { tracks, beads: reading.beads, selected: chosen, hover: -1, buttons: [] };
  const { controls, foot, describe, target, arrows } = table(body, view);
  const notes = details(controls, 'How it counts');
  const show = (index: number) => {
    const p = tracks[index];
    if (!p) {
      if (reading.closed) describe('Wagers closed', 'This age has ended.');
      else describe(reading.hermes, 'Choose a track · One bead per mark');
    } else {
      describe(p.name + ' · ' + p.nowText, trackProgress(p), 'Marks  ' + p.milestones.map(m => m.text).join(' · '));
    }
  };
  tracks.forEach((panel, i) => {
    const line = panel.name + ' · ' + panel.nowText;
    const marks = panel.milestones.map(m => m.text).join(' · ');
    const b = target(line + '. Marks ' + marks + '. ' + panel.card.counts, () => {
      if (panel.pressable) select(panel.index);
      else show(i);
    });
    // A keyboard selection redraws the rows beneath a stationary pointer.
    // Only intentional movement should change the preview.
    b.onpointermove = () => {
      if (view.hover === i) return;
      view.hover = i;
      if (!picking || view.selected < 0) show(i);
    };
    b.addEventListener('focus', () => show(i));
    b.addEventListener('pointerleave', () => show(view.selected));
    b.addEventListener('blur', () => show(view.selected));
    notes.append(element('h3', undefined, line), element('p', 'mt-thresholds', 'Marks  ' + marks),
      element('p', undefined, panel.card.counts),
      element('p', undefined, panel.card.when));
    if (panel.card.parts?.length) {
      const parts = element('dl');
      for (const part of panel.card.parts)
        parts.append(element('dt', undefined, part.label), element('dd', undefined, wagerFigure(part.value)));
      notes.append(parts);
    }
    for (const marker of panel.markers.filter(m => !m.you)) notes.append(element('p', undefined, marker.label));
  });
  if (reading.reply) notes.append(element('q', undefined, reading.reply));
  if (picking && toAbacus) controls.append(button('The Abacus  ·  ' + beadCount(reading.beads), 'mt-link', toAbacus));
  const action = button(picking ? 'Seal wager' : 'To the Abacus', 'mt-action', picking ? confirm : toAbacus);
  action.dataset.key = picking ? 'confirm' : 'next';
  action.disabled = picking ? !reading.canConfirm : !toAbacus;
  foot.append(action);
  if (reading.refusal) {
    const error = element('p', 'mt-error', reading.refusal);
    error.setAttribute('role', 'alert');
    foot.prepend(error);
  }
  if (picking) arrows('track');
  show(view.selected);
}

export function drawCountingTable(
  body: HTMLElement, reading: AbacusPageReading, rows: readonly AbacusRow[], seat: number,
  claims: WagerClaim[], openTracks?: () => void,
) {
  const rods = countingRows(rows);
  const home = Math.max(0, rods.findIndex(row => row.id === seat));
  const view: TableFace = { rods, home, beads: reading.beads, selected: -1, hover: -1, buttons: [] };
  const { controls, foot, describe, target, arrows } = table(body, view);
  const current = reading.panels.find(p => p.size === 'large');
  function inspect(index: number) {
    const row = rods[index];
    if (!row) return;
    view.selected = index;
    view.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    const claim = claims.find(c => c.playerId === row.id);
    const track = reading.panels.find(p => p.metric === claim?.metric);
    const heading = row.name + ' · ' + beadCount(row.beads.length);
    if (claim && track) {
      describe(heading, track.name + ' · ' + wagerFigure(claim.now) + ' · ' + claim.reached + ' of 3 marks');
    } else if (row.id === seat && current) {
      describe(heading, current.name + ' · ' + current.nowText + ' · ' + trackProgress(current));
    } else {
      describe(heading, reading.pickNeeded && row.id === seat ? 'Choose your wager for this age.' :
        reading.panels.length === 1 ? 'Empire score' : 'No wager this age');
    }
  }
  rods.forEach((row, i) => {
    target(row.name + ', ' + beadCount(row.beads.length), () => inspect(i));
  });
  arrows('leader');
  const navigate = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (body.querySelector('details[open]') || !rods.length) return;
    e.preventDefault();
    e.stopPropagation();
    inspect((view.selected + (e.key === 'ArrowDown' ? 1 : -1) + rods.length) % rods.length);
    view.buttons[view.selected].focus({ preventScroll: true });
  };
  if (reading.past.length) {
    const box = details(controls, 'Past ages');
    for (const past of reading.past)
      box.append(element('h3', undefined, past.age + ' · ' + past.name),
        element('p', undefined, beadCount(past.beads) + ' · ' + past.result));
  }
  const work = button('The Great Work', 'mt-link ab-work-band');
  work.title = reading.work.summary;
  controls.append(work);
  if (reading.panels.length && openTracks)
    foot.append(button(reading.pickNeeded ? 'Choose a wager' : 'The Wager', 'mt-action', openTracks));
  inspect(home);
  return navigate;
}
