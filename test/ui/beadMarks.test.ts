/**
 * **The marks a bead is drawn with** (`src/ui/beadMarks.ts`): the families, a
 * row's face, a seat's rod slot by slot, and the doors to the page the beads
 * are read on.
 *
 * These were the bead ledger's (`beadsScreen.ts`) until the Abacus page took
 * the ledger in on 2026-11-27 (`docs/flags.md`, "Victory page and wagers:
 * approved for the build"). The helpers moved and their tests moved with them;
 * the ledger's own screen and its lines went with it.
 *
 * No jsdom in this suite, so the pure builders are called and the wiring is
 * read off the sources.
 */

import { describe, expect, it } from 'vitest';

import { type BeadCardId, BEAD_GRANT_IDS, BEAD_RULES, anyBeadDef } from '../../src/sim/beadData';
import type { EarnedBead } from '../../src/sim/state';
import {
  BEAD_FAMILY_MARK,
  abacusRodSlots,
  beadCardFace,
  beadClaimLine,
  beadHoverText,
  beadsTowardThreshold,
  deckEraWord,
  goldenSlotTitle,
  isGoldenBead,
} from '../../src/ui/beadMarks';
import { STAGE_FAMILY, abacusBeadInk } from '../../src/ui/abacusFamilies';
import { VIEW3D } from '../../src/render3d/lookData';
import { uiSource } from './sourceHelpers';

function bead(id: BeadCardId, turn: number): EarnedBead {
  const { kind, def } = anyBeadDef(id);
  return { id, kind, family: def.family, turn };
}

/** The golden bead, as a winner's beads record it once the Opus is finished. */
function golden(turn: number): EarnedBead {
  return bead('theGoldenBead', turn);
}

describe('a bead row’s face', () => {
  it('says the deed in the row’s own words, never a sentence of its own', () => {
    for (const id of BEAD_GRANT_IDS) {
      const face = beadCardFace(id);
      expect(face.deed, id).toBe(`${anyBeadDef(id).def.source} ${anyBeadDef(id).def.text}`);
      expect(face.name, id).toBe(anyBeadDef(id).def.name);
      expect(face.eyebrow).toContain('reward');
      expect(face.eyebrow).not.toContain('Æra');
    }
  });

  it('carries every family in the table, each with an ink and a glyph', () => {
    for (const id of BEAD_GRANT_IDS) {
      const mark = BEAD_FAMILY_MARK[beadCardFace(id).family];
      expect(mark, id).toBeDefined();
      expect(mark.ink.startsWith('--'), id).toBe(true);
      expect(mark.glyph.length, id).toBeGreaterThan(0);
    }
  });

  it('names a claimant, or says nobody has taken the row', () => {
    expect(beadClaimLine({ playerName: 'Crimson', turn: 84 })).toBe('Taken by Crimson on turn 84');
    expect(beadClaimLine(null)).toContain('Open');
    expect(beadCardFace(BEAD_GRANT_IDS[0]!).claim).toContain('Open');
  });

  it('reads the age straight, with no shim in front of it', () => {
    expect(deckEraWord(3)).toBe('Æra III');
    expect(uiSource('beadMarks.ts')).not.toContain('age + 1');
  });
});

describe('a rod', () => {
  const earned = [bead('theWagerOfArms', 12), bead('theWagerOfArms', 30)];

  /** `count` beads of one row, earned one a turn from turn 0. */
  function beads(count: number): EarnedBead[] {
    return Array.from({ length: count }, (_, i) => bead('theWagerOfArms', i));
  }

  it('has a slot for each bead the threshold asks for, then the golden slot', () => {
    expect(abacusRodSlots([], 20)).toHaveLength(21);
    expect(abacusRodSlots(earned, 20)).toHaveLength(21);
    expect(abacusRodSlots([])).toHaveLength(BEAD_RULES.threshold + 1);
  });

  it('puts the golden slot last, and leaves it empty until the Opus mints it', () => {
    const slots = abacusRodSlots(earned, 6);
    expect(slots[6]!.kind).toBe('golden');
    expect(slots[6]!.family).toBeUndefined();
    const over = abacusRodSlots(beads(9), 6);
    expect(over).toHaveLength(7);
    expect(over[6]).toEqual({ kind: 'golden' });
  });

  it('draws a seventh earned bead, with the golden slot after the threshold’s slots', () => {
    const held = beads(7);
    const seven = abacusRodSlots(held, 7);
    expect(seven).toHaveLength(8);
    expect(seven.slice(0, 7).every((slot) => slot.kind === 'bead')).toBe(true);
    expect(seven[6]).toEqual({ kind: 'bead', family: held[6]!.family, bead: held[6] });
    expect(seven[7]).toEqual({ kind: 'golden' });
  });

  it('fills from the left in the order the beads were earned', () => {
    const slots = abacusRodSlots(earned, 6);
    expect(slots[0]).toEqual({ kind: 'bead', family: earned[0]!.family, bead: earned[0] });
    expect(slots[1]).toEqual({ kind: 'bead', family: earned[1]!.family, bead: earned[1] });
    expect(slots[2]!.kind).toBe('empty');
  });

  it('fills the golden slot on a winner’s rod, and leaves the golden bead out of the count', () => {
    const threshold = BEAD_RULES.threshold;
    const won = [...beads(threshold), golden(400)];
    const slots = abacusRodSlots(won);
    expect(slots[threshold]).toEqual({ kind: 'golden', bead: won[threshold] });
    expect(beadsTowardThreshold(won)).toBe(threshold);
  });

  it('keeps beads past the threshold out of the golden slot, and still counts them', () => {
    const over = [...beads(9), golden(400)];
    const slots = abacusRodSlots(over, 7);
    expect(slots[7]).toEqual({ kind: 'golden', bead: over[9] });
    expect(beadsTowardThreshold(over)).toBe(9);
    const early = [golden(400), ...beads(2)];
    const drawn = abacusRodSlots(early, 7);
    expect(drawn[0]).toEqual({ kind: 'bead', family: early[1]!.family, bead: early[1] });
    expect(drawn[7]).toEqual({ kind: 'golden', bead: early[0] });
  });

  it('knows the golden bead by the building that mints it, not by its id', () => {
    expect(isGoldenBead(golden(1))).toBe(true);
    for (const id of BEAD_GRANT_IDS) {
      if (id === 'theGoldenBead') continue;
      expect(isGoldenBead(bead(id, 1)), id).toBe(false);
    }
    expect(uiSource('beadMarks.ts')).not.toContain('theGoldenBead');
  });

  it('says on the golden slot what mints it, and when it was minted once it is held', () => {
    expect(goldenSlotTitle({ kind: 'golden' })).toContain('Only the Magnum Opus mints it');
    const held = goldenSlotTitle({ kind: 'golden', bead: golden(312) });
    expect(held).toContain('312');
    expect(held).toContain('finishing the Magnum Opus');
  });

  it('tells the pointer which row a bead came off, its family and its turn', () => {
    const text = beadHoverText(earned[0]!);
    expect(text).toContain(anyBeadDef(earned[0]!.id).def.name);
    expect(text).toContain(BEAD_FAMILY_MARK[earned[0]!.family].word.toLowerCase());
    expect(text).toContain('12');
    expect(text).not.toContain('—');
  });
});

describe('the two vocabularies of a bead family', () => {
  it('translates the rules’ families into the look file’s in one place', () => {
    // `data/view3d.json` calls them conquest/culture/philosophy/commerce and
    // `data/beads.json` calls them domination/culture/science/economic.
    expect(STAGE_FAMILY).toEqual({ domination: 'conquest', culture: 'culture', science: 'philosophy', economic: 'commerce' });
    for (const file of ['abacusScreen.ts', 'wagerPanel.ts', 'beadAwardFrame.ts']) {
      expect(uiSource(file), file).not.toContain('const STAGE_FAMILY');
    }
  });

  it('draws a prize bead in the 3D abacus’s own colour for its family', () => {
    for (const family of ['domination', 'culture', 'science', 'economic'] as const) {
      const row = VIEW3D.abacus.families.find((entry) => entry.id === STAGE_FAMILY[family])!;
      expect(abacusBeadInk(family)).toBe(`#${row.color.toString(16).padStart(6, '0')}`);
    }
  });
});

describe('the doors to the beads', () => {
  const controls = uiSource('controls.ts');
  const main = uiSource('main.ts');

  it('opens the Abacus page from the top bar’s bead figure and from V, never from the pointer', () => {
    // The bead ledger joined the Abacus page (2026-11-27), so its two doors
    // open the page.
    expect(uiSource('topBar.ts')).toContain("sheetButton('topbar-bank is-beads', 'abacus-overlay')");
    expect(main).toContain('onOpenBeads: () => abacus?.open(),');
    expect(main).toContain('onToggleBeads: () => abacus?.toggle(),');
    expect(controls).toContain("if (event.key === 'v' || event.key === 'V')");
    expect(controls).toContain('onToggleBeads?.();');
    // `B` still founds a city, and must go on doing so.
    const found = controls.slice(controls.indexOf("if (event.key === 'b' || event.key === 'B')"));
    expect(found.slice(0, 200)).toContain('foundCity();');
  });

  it('has no ledger screen left behind', () => {
    expect(() => uiSource('beadsScreen.ts')).toThrow();
    expect(uiSource('index.html')).not.toContain('id="beads-overlay"');
    expect(main).not.toContain("'beadLedger'");
  });

  it('reports an earned bead from the commit funnel, with its family, and a rival’s by name', () => {
    const funnel = controls.slice(controls.indexOf('function commit(command: Command)'));
    const body = funnel.slice(0, funnel.indexOf('return result;'));
    expect(body).toContain('reportBeads(result);');
    expect(controls).toContain('A bead: ${award.name} (${family})');
    expect(controls).toContain('${who} took a bead: ${award.name}');
  });

  it('announces the win for every seat, at the hand-over', () => {
    expect(main).toContain('victory?.open();');
    expect(main).toContain('splash.announceVictory(seatName(game.state, playerId));');
    expect(controls).toContain('if (decided !== null) onVictory?.(decided);');
  });
});
