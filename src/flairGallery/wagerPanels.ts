/**
 * **The wager panels** (`src/ui/wagerPanel.ts`): one wager as the offer page and
 * the Abacus page draw it, in the arcane frame the user asked for on
 * 2026-11-27 ("maybe lean into the arcane angle here"). Drawn by the game's own
 * builder (`drawWagerPanel`) over sample figures, so a change to the frame shows
 * here as it shows in the game.
 *
 * The dresses: the chosen wager (double gilt rule, star-set corners, rows of
 * stars, a sun and a moon), a plain one, a small one with two claimants, a
 * closed one, a claim kept and a claim lost.
 */

import type { WagerMark, WagerMetric } from '../sim/wagerMilestoneData';
import { abacusBeadInk } from '../ui/abacusFamilies';
import {
  type PanelDress,
  type PanelOutcome,
  type WagerPanelModel,
  drawWagerPanel,
  setOrnamentMarks,
  trackMarkers,
  trackScale,
  wagerFigure,
} from '../ui/wagerPanel';
import { wagerPaintingUrl } from '../ui/wagerPaintings';
import { WAGER_COUNTS_WORDS, WAGER_WHEN_WORDS } from '../ui/wagerWords';
import { block, element } from './sheet';

/** One sample panel. */
interface Sample {
  metric: WagerMetric;
  name: string;
  marks: [number, number, number];
  now: number;
  size: 'large' | 'small';
  dress: PanelDress;
  outcome: PanelOutcome;
  mine: WagerMark | null;
  fill: boolean;
  claimants: { name: string; ink: string; now: number; figure: number; you?: boolean }[];
  note: string;
}

const SAMPLES: readonly Sample[] = [
  {
    metric: 'routeYields', name: 'Trade route yields', marks: [70, 94, 117], now: 46, size: 'large', dress: 'chosen',
    outcome: 'open', mine: 1, fill: true, note: '',
    claimants: [{ name: 'Sejong', ink: '#25346b', now: 46, figure: 94, you: true }, { name: 'Mansa Musa', ink: '#e6c419', now: 71, figure: 94 }],
  },
  {
    metric: 'armyStrength', name: 'Total army strength', marks: [742, 990, 1238], now: 610, size: 'large', dress: 'plain',
    outcome: 'open', mine: null, fill: true, note: '',
    claimants: [{ name: 'Justinian', ink: '#5a1e4a', now: 655, figure: 990 }],
  },
  {
    metric: 'score', name: 'Empire score', marks: [1206, 1609, 2012], now: 1340, size: 'small', dress: 'plain',
    outcome: 'open', mine: null, fill: false, note: '',
    claimants: [{ name: 'Pachacuti', ink: '#8b2635', now: 1108, figure: 1206 }, { name: 'Cyrus', ink: '#0f7c8c', now: 1702, figure: 1206 }],
  },
  {
    metric: 'luxuries', name: 'Different luxuries held', marks: [5, 7, 9], now: 4, size: 'large', dress: 'closed',
    outcome: 'open', mine: null, fill: false, note: '', claimants: [],
  },
  {
    metric: 'population', name: 'Total population', marks: [42, 57, 72], now: 60, size: 'large', dress: 'chosen',
    outcome: 'kept', mine: 1, fill: true, note: 'Reached on turn 151. You made the mark. Take what is yours.',
    claimants: [{ name: 'Sejong', ink: '#25346b', now: 60, figure: 57, you: true }],
  },
  {
    metric: 'buildings', name: 'Buildings finished', marks: [15, 21, 27], now: 18, size: 'large', dress: 'chosen',
    outcome: 'lost', mine: 2, fill: true, note: 'The age closed. Not this age. You owe me nothing.',
    claimants: [{ name: 'Sejong', ink: '#25346b', now: 18, figure: 27, you: true }],
  },
];

function model(sample: Sample, index: number): WagerPanelModel {
  const scale = trackScale(sample.marks, [...(sample.fill ? [sample.now] : []), ...sample.claimants.map((c) => c.now)]);
  return {
    metric: sample.metric,
    index,
    name: sample.name,
    picture: wagerPaintingUrl(sample.metric),
    beadInk: abacusBeadInk(sample.metric === 'armyStrength' ? 'domination' : sample.metric === 'routeYields' ? 'economic' : 'culture'),
    size: sample.size,
    dress: sample.dress,
    outcome: sample.outcome,
    now: sample.now,
    nowText: wagerFigure(sample.now),
    floorText: scale.floor > 0 ? `from ${wagerFigure(scale.floor)}` : null,
    fill: sample.fill ? scale.at(sample.now) : null,
    milestones: sample.marks.map((figure, at) => ({
      mark: at as WagerMark,
      figure,
      text: wagerFigure(figure),
      beads: at + 1,
      at: scale.at(figure),
      mine: sample.mine === at,
      off: sample.mine !== null && (sample.mine !== at || sample.outcome !== 'open'),
    })),
    markers: trackMarkers(
      sample.claimants.map((claimant, at) => ({ playerId: at, name: claimant.name, ink: claimant.ink, you: claimant.you === true, now: claimant.now, figure: claimant.figure })),
      scale,
      sample.size === 'small',
    ),
    note: sample.note,
    pressable: false,
    tight: false,
    card: { name: sample.name, counts: WAGER_COUNTS_WORDS[sample.metric], when: WAGER_WHEN_WORDS.now, parts: null, total: sample.now },
  };
}

export function drawWagerPanels(into: HTMLElement): void {
  const page = block(
    into,
    'The wager panels · src/ui/wagerPanel.ts',
    'One wager as the offer page and the Abacus page draw it: the painting in an arched window, the name with its card on hover, one flat cobalt bar with the seat’s white fill, three gold milestones with their beads in trays in the abacus’s colours, and a labelled marker for each leader who claimed the wager. The frame is a double gilt rule with star-set corners; the chosen wager adds rows of stars, a sun and a moon; a closed one folds to its name.',
  );
  const stage = element('div', 'wager-pages');
  setOrnamentMarks(stage);
  stage.style.display = 'flex';
  stage.style.flexDirection = 'column';
  stage.style.gap = '18px';
  stage.style.padding = '28px 40px';
  stage.style.background = 'radial-gradient(130% 110% at 50% 0, #2b2631, #1e1b22 55%, #161318)';
  stage.style.color = 'rgba(247, 242, 225, 0.92)';
  SAMPLES.forEach((sample, index) => {
    const panel = drawWagerPanel(model(sample, index), {}, `gallery-${index}`);
    panel.style.flex = sample.dress === 'closed' ? '0 0 42px' : '0 0 auto';
    stage.append(panel);
  });
  page.append(stage);
}
