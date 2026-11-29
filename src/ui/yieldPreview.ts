/**
 * **The yield preview**: which one figure an object's pay plate shows, and
 * which other voices get a thin stripe on the plate's foot edge. The user
 * chose this form on 2026-11-26 (`docs/flags.md`, "In play: the user's
 * comments on the fourth pass", version (b), Stripes) and kept it when In play
 * went back to its stacks of cards on 2026-11-29.
 *
 * No DOM here, so the suite can test it (`test/ui/yieldPreview.test.ts`). The
 * plate itself is drawn by `inPlayPlateNode` in `inPlayForms.ts`. Two screens
 * use it: In play, on every piece at rest, and the Faith sheet's Bonuses tab
 * (`bonusesTab.ts`).
 *
 *   - **The headline.** The largest of the six yields an object pays, by
 *     size, so a loss can head a plate. When it pays none of the six, the
 *     largest of happiness, authority and renown. A tie goes to the earlier
 *     voice in the fixed order (`COUNCIL_VOICES`).
 *   - **The stripes.** One for each other voice the object pays, in the fixed
 *     order.
 *   - **The figure.** A whole number, 1.2k from 1,000 and 12k from 9,950, a
 *     real minus sign for a loss, and no plus sign.
 */

import { CITY_YIELD_KEYS } from '../sim/resourceData';
import { COUNCIL_VOICES, type CouncilVoice } from './councilTotals';

/** What an object's figures are, by voice: whole numbers, and a voice it does not pay is absent. */
export type Pays = Partial<Record<CouncilVoice, number>>;

/** The six yields come first; happiness, authority and renown only when an object pays none of the six. */
const SIX: readonly CouncilVoice[] = CITY_YIELD_KEYS;
const METERS: readonly CouncilVoice[] = COUNCIL_VOICES.filter((voice) => !SIX.includes(voice));

/**
 * **The headline voice**: the one of the six yields with the largest figure,
 * by size, so a loss can head a plate; when none of the six is paid, the
 * largest of happiness, authority and renown. A tie goes to the earlier voice
 * in the fixed order. Null for an object that pays nothing.
 */
export function headlineVoice(pays: Pays | null): CouncilVoice | null {
  if (pays === null) return null;
  for (const voices of [SIX, METERS]) {
    let best: CouncilVoice | null = null;
    for (const voice of voices) {
      const amount = pays[voice] ?? 0;
      if (amount === 0) continue;
      if (best === null || Math.abs(amount) > Math.abs(pays[best]!)) best = voice;
    }
    if (best !== null) return best;
  }
  return null;
}

/** What a plate shows: one figure (or none), and a stripe for each other voice paid, in the fixed order. */
export interface PlateFace {
  voice: CouncilVoice | null;
  amount: number;
  others: CouncilVoice[];
}

/**
 * **One object's plate**: its headline figure, or with a voice named, that
 * voice's figure, or no figure when it pays none of it. The stripes are every
 * other voice it pays. In play always names none.
 */
export function plateFace(pays: Pays | null, voiceNamed: CouncilVoice | null = null): PlateFace {
  const voice = voiceNamed === null ? headlineVoice(pays) : (pays?.[voiceNamed] ?? 0) !== 0 ? voiceNamed : null;
  const amount = voice === null ? 0 : (pays?.[voice] ?? 0);
  const others = COUNCIL_VOICES.filter((one) => one !== voice && (pays?.[one] ?? 0) !== 0);
  return { voice, amount, others };
}

/** A plate's figures as a bag of voices, or null while they are being read. */
export function paysOf(plate: readonly { voice: CouncilVoice; amount: number }[] | undefined): Pays | null {
  if (plate === undefined) return null;
  const out: Pays = {};
  for (const figure of plate) out[figure.voice] = figure.amount;
  return out;
}

/** The minus sign every figure here is written with. */
const MINUS = '−';

/**
 * **A plate's figure in words**: a whole number, 1.2k from 1,000 and 12k from
 * 9,950, a real minus sign for a loss, and no plus sign.
 */
export function shortFigure(amount: number): string {
  const size = Math.abs(Math.round(amount));
  const sign = amount < 0 && size > 0 ? MINUS : '';
  if (size < 1000) return `${sign}${size}`;
  if (size < 9950) return `${sign}${(size / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(size / 1000)}k`;
}

/** **A figure in full**, for a title: thousands parted by commas, no plus sign. */
export function exactFigure(amount: number): string {
  const size = Math.abs(Math.round(amount));
  const sign = amount < 0 && size > 0 ? MINUS : '';
  return `${sign}${size.toLocaleString('en-US')}`;
}
