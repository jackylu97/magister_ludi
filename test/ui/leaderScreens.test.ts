/**
 * **The leaders' two screens** — batch L2b, re-aimed at the second cut in L6b
 * (`docs/flags.md` (xxxx); `docs/leaders.md` "The second cut — fixed identity"
 * and the mockup are the specs of record).
 *
 * The new game's leader half and the leader's own record. Pure builders and
 * `?raw` source reading, no jsdom: this suite's discipline
 * (`wagerSheet.test.ts`'s). Everything that can be quietly wrong is a fold —
 * which figure a rival sits under, what a face says, which lines of the empire's
 * books carry the leader's name, whether a unique is open — and the drawing is
 * `append` calls that fail loudly.
 *
 * The claims, one section each:
 *
 *   · the landing **walks** the leader table, names no figure, prints **four
 *     lines** a face and names what opens each unique; the chosen figure lands
 *     in the config with the rivals behind it;
 *   · the draft is **gone** — no sheet, no overlay, no command, no blocker;
 *   · the leader plate (L2 of the new game mock-ups, 2026-12-02) is the record
 *     of what your civ does: both abilities with "This turn" figures equal to
 *     the books' own lines, both uniques with their open-or-coming state from
 *     the simulation, and the next town;
 *   · the plate is on the shell and in the disposal register;
 *   · the parts the plate and the leader step share say what the Compendium
 *     says;
 *   · no surface prints a raw `[[`.
 */

import { describe, expect, it } from 'vitest';
import { createGame } from '../sim/newGameHelpers';

import { foundCityAt, nextCityName } from '../../src/sim/cities';
import { readEmpire, readMeter } from '../../src/sim/readings';
import { compendiumSections } from '../../src/ui/compendium';
import {
  LEADER_CARD_WORDS,
  PLATE_CLAUSE_BUDGET,
  STEP_CLAUSE_BUDGET,
  leaderUniqueCard,
  thisTurnText,
} from '../../src/ui/leaderCards';
import { getTileAt } from '../../src/sim/map';
import { buildingDef } from '../../src/sim/buildingData';
import { unitDef } from '../../src/sim/unitData';
import { type ImprovementId, improvementDef } from '../../src/sim/improvementData';
import { improvementOpenTo } from '../../src/sim/improvements';
import { gatingTech, isUnlocked } from '../../src/sim/tech';
import { techDef } from '../../src/sim/techData';
import { LEADER_IDS, type LeaderId, leaderDef } from '../../src/sim/leaderData';
import { stripRefs } from '../../src/sim/statecraft';
import { firstBlocker } from '../../src/ui/turnBlockers';
import {
  LEADER_FACE_LINES,
  LEADER_ROW_WORD,
  NO_LEADER,
  OWN_SEAT_NAME,
  leaderFaceLines,
  leaderFaces,
  leaderOpeningWords,
  rivalLeaders,
  seatLeaders,
} from '../../src/ui/leaderSelect';
import {
  LEADER_PLAIN_SEAT,
  LEADER_SOURCE_WORD,
  foldLeaderLedger,
  foldThisTurn,
  leaderAbilityRows,
  leaderLedgerLines,
  leaderNextTown,
  leaderUniqueRows,
} from '../../src/ui/leaderSheet';
import { DEFAULT_SEATS, rosterFor } from '../../src/ui/gameSetup';
import { uiSource } from './sourceHelpers';

const EVALUATOR = (
  import.meta.glob('../../src/sim/statecraft/evaluator.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
)['../../src/sim/statecraft/evaluator.ts']!;

/** Every source under `src/`, for the sweeps that read outside `src/ui`. */
function srcFiles(): Record<string, string> {
  return import.meta.glob('../../src/**/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;
}

/** The first figure the sheet lists — never named here, so a rename is free. */
const FIRST: LeaderId = LEADER_IDS[0]!;
const SECOND: LeaderId = LEADER_IDS[1]!;

/** A two-seat game under two figures, with both capitals founded. */
function bench(seed = 11) {
  const g = createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true, leader: FIRST },
      { name: 'Bors', color: '#3a7fe8', leader: SECOND },
    ],
  });
  for (const playerId of [0, 1]) {
    const settler = g.state.units.find(
      (unit) => unit.ownerId === playerId && unitDef(unit.type).foundsCity,
    )!;
    foundCityAt(g.state, playerId, getTileAt(g.state.map, settler.col, settler.row)!);
  }
  return g;
}

// --- 1 · the new game's leader half -----------------------------------------

describe('the new game screen', () => {
  it('walks the leader table rather than listing it', () => {
    const faces = leaderFaces();
    expect(faces).toHaveLength(LEADER_IDS.length);
    expect(faces.map((face) => face.id)).toEqual([...LEADER_IDS]);
    for (const face of faces) {
      const def = leaderDef(face.id);
      expect(face.name).toBe(def.name);
      // Two abilities, in the sheet's own order, and the two rows off the row.
      expect(face.abilities.map((ability) => ability.id)).toEqual(
        def.abilities.map((ability) => ability.id),
      );
      const [unit, second] = face.uniques;
      expect(unit.id).toBe(def.unit);
      expect(unit.name).toBe(unitDef(def.unit).name);
      // **The second row is whichever kind the sheet names** (batch L8): a hall
      // for twelve of the thirteen, a work of the ground for the one.
      if (def.improvement !== undefined) {
        expect(second.kind, face.id).toBe('improvement');
        expect(second.id).toBe(def.improvement);
        expect(second.name).toBe(improvementDef(def.improvement).name);
      } else {
        expect(second.kind, face.id).toBe('building');
        expect(second.id).toBe(def.building);
        expect(second.name).toBe(buildingDef(def.building!).name);
      }
    }
  });

  it('prints a whole figure in four lines: two rules, one soldier, one hall or field', () => {
    // The second cut's own claim, drawn (`docs/leaders.md`, "The shape").
    expect(LEADER_FACE_LINES).toBe(4);
    for (const face of leaderFaces()) {
      const lines = leaderFaceLines(face);
      expect(lines, face.id).toHaveLength(LEADER_FACE_LINES);
      expect(lines.map((line) => line.kind)).toEqual([
        'ability',
        'ability',
        'unit',
        face.uniques[1]!.kind,
      ]);
      // The rows' eyebrows are the kind, not the name — the name is inside the
      // clause, where it carries its keyword ref.
      expect(lines[2]!.label).toBe(LEADER_ROW_WORD.unit);
      expect(lines[3]!.label).toBe(LEADER_ROW_WORD[face.uniques[1]!.kind]);
      // Every one of the four says something.
      for (const line of lines) {
        expect(line.clauses.length, `${face.id} · ${line.label}`).toBeGreaterThan(0);
        for (const clause of line.clauses) expect(stripRefs(clause.text).length).toBeGreaterThan(0);
      }
    }
  });

  it('names what opens each unique — the technology, or the age of its column', () => {
    for (const face of leaderFaces()) {
      for (const row of face.uniques) {
        expect(row.opens.length, `${face.id} · ${row.id}`).toBeGreaterThan(0);
        // The line is the row's name and its opening, and the name is a ref so
        // the reader is one press from the Compendium page.
        expect(row.text).toContain(`[[${row.kind}:${row.id}|${row.name}]]`);
        expect(row.text).toContain(row.opens);
        if (row.kind === 'improvement') {
          // **A work of the ground is dated by its own row** (batch L8): there
          // is no queue gate to ask and no column to fall back on, so the
          // sentence names the improvement's own technology.
          const gate = improvementDef(row.id as ImprovementId).requiresTech!;
          expect(stripRefs(row.opens), row.id).toContain(techDef(gate).name);
          continue;
        }
        const gate = gatingTech(row.kind, row.id);
        if (gate !== null) expect(stripRefs(row.opens)).toContain(techDef(gate).name);
        else expect(row.opens).toMatch(/Æra/);
      }
    }
    // And a row the tree *does* name is named by its technology — the clause
    // that no unique exercises today, pinned against a row that does.
    const gated = gatingTech('unit', 'warrior')!;
    expect(gated).not.toBeNull();
    expect(stripRefs(leaderOpeningWords('unit', 'warrior'))).toContain(techDef(gated).name);
    expect(leaderOpeningWords('unit', 'warrior')).toContain(`[[tech:${gated}|`);
  });

  it('seats every rival under a distinct figure from the sheet minus yours', () => {
    const cast = rivalLeaders(FIRST, 5, 1234);
    expect(cast).toHaveLength(5);
    expect(cast.every((id) => id !== undefined)).toBe(true);
    expect(new Set(cast).size).toBe(cast.length);
    expect(cast).not.toContain(FIRST);
    for (const id of cast) expect(LEADER_IDS, String(id)).toContain(id);
    // A table with more chairs than the sheet has figures runs out rather than
    // repeating: the seats past the end sit under none.
    const overfull = rivalLeaders(FIRST, LEADER_IDS.length + 2, 1234);
    expect(overfull.slice(-3)).toEqual([undefined, undefined, undefined]);
    expect(new Set(overfull.filter((id) => id !== undefined)).size).toBe(LEADER_IDS.length - 1);
  });

  it('makes a seed a cast: the same seed deals the same figures, another may not', () => {
    expect(rivalLeaders(FIRST, 5, 99)).toEqual(rivalLeaders(FIRST, 5, 99));
    // Not a promise that every pair of seeds differs — a promise that the seed
    // is read at all. Two known-different casts, so a hash that ignored its seed
    // would fail here rather than passing on sheet order forever.
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => rivalLeaders(FIRST, 5, seed).join(','));
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });

  it('gives the rivals their figures even when you take none', () => {
    // *No leader* is an answer about your own seat, not about the world: it used
    // to empty the whole table, which drew a world with nobody in it.
    const seated = seatLeaders(rosterFor(6), NO_LEADER, 4242);
    expect('leader' in seated[0]!).toBe(false);
    const rivals = seated.slice(1).map((spec) => spec.leader);
    expect(rivals.every((id) => id !== undefined)).toBe(true);
    expect(new Set(rivals).size).toBe(rivals.length);
  });

  it('deals the default table six seats and six figures, no two the same', () => {
    // The board's own pin (`docs/flags.md` (nnnn)): the game the landing opens
    // on, with a figure taken, is six empires each under one of their own.
    const seated = seatLeaders(rosterFor(DEFAULT_SEATS), FIRST, 2026);
    expect(seated).toHaveLength(6);
    const figures = seated.map((spec) => spec.leader);
    expect(figures.every((id) => id !== undefined)).toBe(true);
    expect(new Set(figures).size).toBe(figures.length);
    expect(figures[0]).toBe(FIRST);
  });

  it('writes the chosen figure onto seat 0 and the rest behind it', () => {
    const seated = seatLeaders(rosterFor(4), FIRST, 7);
    expect(seated[0]!.leader).toBe(FIRST);
    expect(seated.slice(1).map((spec) => spec.leader)).toEqual(rivalLeaders(FIRST, 3, 7));
    // And a seat under a figure is named by it, never by its palette colour
    // (2026-11-18, "it reads your leader instead").
    expect(seated.map((spec) => spec.name)).toEqual(seated.map((spec) => leaderDef(spec.leader!).name));
    expect(seated.map((spec) => spec.name)).not.toContain('Crimson');
  });

  it('calls the one person’s seat under no figure "Your realm", never a colour', () => {
    // 2026-11-18: "No leader" is the landing's default, and the user's own seat
    // read "Crimson" everywhere.
    const seated = seatLeaders(rosterFor(3), NO_LEADER, 7);
    expect(seated[0]!.name).toBe(OWN_SEAT_NAME);
    expect('leader' in seated[0]!).toBe(false);
    // A hot-seat table, where every chair is somebody's own, keeps the palette.
    const hotSeat = seatLeaders(rosterFor(3, { hotSeat: true }), NO_LEADER, 7);
    expect(hotSeat[0]!.name).toBe(rosterFor(3)[0]!.name);
  });

  it('leaves a seat under no figure as it was before leaders, but for its name', () => {
    // The solo table: one chair, nobody chosen, and therefore no `leader` key
    // anywhere in the config. Since 2026-11-18 the one person's seat is called
    // "Your realm" rather than by its colour; the name is data, not a rule.
    const plain = rosterFor(1);
    expect(seatLeaders(plain, NO_LEADER, 5)).toEqual(plain.map((spec) => ({ ...spec, name: OWN_SEAT_NAME })));
    for (const spec of seatLeaders(plain, NO_LEADER, 5)) {
      expect('leader' in spec).toBe(false);
    }
  });

  it('draws its cast in the interface own arithmetic, never the sim seeded stream', () => {
    const source = uiSource('leaderSelect.ts');
    expect(source).toContain('hash3');
    expect(source).not.toContain('webciv:gameplay:');
    expect(source).not.toContain('hashSeed');
    expect(source).not.toMatch(/\bstate\.rng\b/);
    expect(source).not.toContain('Math.random');
  });

  it('is wired into the config and drawn again on every showing of the landing', () => {
    const main = uiSource('main.ts');
    expect(main).toContain('players: seatLeaders(');
    expect(main).toContain('leaderSelect.chosen,');
    // The seed the world is drawn from is the seed the cast is dealt from.
    expect(main).toContain('const seed = parseSeed(seedInput.value);');
    expect(main).toContain('leaderSelect.render();');
  });
});

// --- 2 · the draft is gone ---------------------------------------------------

describe("the leaders' draft", () => {
  it('raises no blocker: a figure is two rules and owes the turn nothing', () => {
    const g = bench();
    // Turn one, both capitals founded — the very board the draft used to stop.
    expect(firstBlocker(g.state, 0)?.kind).not.toBe('leaderDraft');
    // And the discriminant itself is gone from the union.
    expect(uiSource('turnBlockers.ts')).not.toContain("kind: 'leaderDraft'");
  });

  it('leaves no sheet, no overlay and no command anywhere in the tree', () => {
    for (const [path, source] of Object.entries(srcFiles())) {
      expect(source, `${path} names the draft sheet`).not.toContain('leaderDraftSheet');
      // Nothing *issues* the retired command. A docblock in the simulation may
      // still say the name out loud — `state.ts`'s schema paragraph records that
      // there is no such command — and that is a record, not a dispatch.
      expect(source, `${path} dispatches the retired command`).not.toContain(
        "type: 'chooseLeaderCard'",
      );
    }
    const html = uiSource('index.html');
    expect(html).not.toContain('leader-draft-overlay');
    expect(html).not.toContain('leader-draft-body');
    // `closePopovers` and the open-screen guards lost their entry with it.
    expect(uiSource('main.ts')).not.toContain('leaderDraft');
    expect(uiSource('style.css')).not.toContain('leader-draft-foot');
  });

  it('takes the dot off the leader’s door: nothing behind it is ever owed', () => {
    // The dock's fifth door until batch UX3; the empire drawer's Leader row
    // since, and the corner panel's since batch SS2. The only dots are the
    // banner's and the Faith mark's. Since batch SS2b the Faith mark's dot is
    // a prophet the seat can call, and never a god waiting for a name (the
    // user's ruling of 2026-11-17, which replaces `docs/flags.md` (ssssss) 4.7
    // for this mark).
    const drawer = uiSource('empireDrawer.ts');
    expect(drawer).not.toContain('leaderBlocker');
    expect(drawer).toContain("quick.faith.classList.toggle('is-owed', faith.dot);");
    expect(drawer).not.toMatch(/leaderRow\.classList/);
  });
});

// --- 3 · your civ: the leader plate -------------------------------------------

/** A two-seat game under one leader as seat 0, both capitals founded. */
function benchFor(leader: LeaderId, seed = 11) {
  const rival = LEADER_IDS.find((id) => id !== leader)!;
  const g = createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true, leader },
      { name: 'Bors', color: '#3a7fe8', leader: rival },
    ],
  });
  for (const playerId of [0, 1]) {
    const settler = g.state.units.find(
      (unit) => unit.ownerId === playerId && unitDef(unit.type).foundsCity,
    )!;
    foundCityAt(g.state, playerId, getTileAt(g.state.map, settler.col, settler.row)!);
  }
  return g;
}

describe('the leader plate', () => {
  it('lists both abilities with the empire’s own lines under them', () => {
    const g = bench();
    const rows = leaderAbilityRows(g.state, 0);
    const def = leaderDef(FIRST);
    expect(rows.map((row) => row.id)).toEqual(def.abilities.map((ability) => ability.id));
    for (const row of rows) {
      expect(row.name).toBe(def.abilities.find((ability) => ability.id === row.id)!.name);
      expect(row.clauses.length, row.id).toBeGreaterThan(0);
      // Every line under a rule is one of the books' own, carrying that rule's
      // id and labelled with the class word the evaluator writes.
      for (const line of row.lines) {
        expect(line.card).toBe(row.id);
        expect(line.source.startsWith(`${LEADER_SOURCE_WORD} · `)).toBe(true);
      }
    }
    // Every gathered line belongs to one of the two rules or to the figure
    // itself (the unique's own row effects ride the figure's id).
    const all = leaderLedgerLines(g.state, 0);
    const owned = new Set<string>([...def.abilities.map((ability) => ability.id), FIRST]);
    for (const line of all) expect(owned.has(line.card), line.source).toBe(true);
    // And the fold is the fold of the list, never a figure beside it.
    const total = foldLeaderLedger(all);
    for (const key of Object.keys(total)) {
      const summed = all.reduce(
        (at, line) => at + ((line.yields as Record<string, number>)[key] ?? 0),
        0,
      );
      expect(total[key as keyof typeof total]).toBe(summed);
    }
  });

  it('prints "This turn" figures equal to the books’ own readings, for every leader', () => {
    // The figures are gathered from `readEmpire` and `readMeter`, never priced
    // here (rule 5). Read the books again, independently, and compare.
    let paying = 0;
    for (const leader of LEADER_IDS) {
      const g = benchFor(leader);
      const reading = readEmpire(g.state, 0);
      const def = leaderDef(leader);
      for (const row of leaderAbilityRows(g.state, 0)) {
        const expected: Record<string, number> = {};
        const lines = [...reading.towns.flatMap((town) => town.reading.lines), ...reading.lines];
        for (const line of lines) {
          if (line.card !== row.id) continue;
          for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
            const value = (line as unknown as Record<string, number>)[key] ?? 0;
            if (value !== 0) expected[key] = (expected[key] ?? 0) + value;
          }
        }
        const label = `${LEADER_SOURCE_WORD} · ${def.abilities.find((ability) => ability.id === row.id)!.name}`;
        for (const meter of ['happiness', 'authority'] as const) {
          for (const entry of readMeter(g.state, 0, meter).entries) {
            if (entry.source === label && entry.value !== 0) expected[meter] = (expected[meter] ?? 0) + entry.value;
          }
        }
        const shown = Object.fromEntries(foldThisTurn(row.lines).map((part) => [part.key, part.value]));
        const wanted = Object.fromEntries(Object.entries(expected).filter(([, value]) => value !== 0));
        expect(shown, `${leader} · ${row.id}`).toEqual(wanted);
        if (Object.keys(shown).length > 0) paying += 1;
      }
    }
    // Not a test of nothing: some ability pays in the first turns.
    expect(paying).toBeGreaterThan(0);
    // An ability that pays nothing says so in plain words, and a figure is a
    // signed number and a word.
    expect(LEADER_CARD_WORDS.nothingYet).toBe('Nothing yet');
    expect(thisTurnText({ key: 'gold', value: 9 })).toBe('+9 gold');
    expect(thisTurnText({ key: 'happiness', value: 2 })).toBe('+2 happiness');
    // The plate draws the line from the fold, and from nothing else.
    expect(uiSource('leaderSheet.ts')).toContain('abilityNode(row, foldThisTurn(row.lines))');
  });

  it('lists both uniques with the simulation’s own open-or-coming state', () => {
    const g = bench();
    const rows = leaderUniqueRows(g.state, 0);
    const def = leaderDef(FIRST);
    // **The second row is whichever kind the sheet names** (batch L8).
    const second = def.improvement ?? def.building!;
    expect(rows.map((row) => row.id)).toEqual([def.unit, second]);
    expect(rows.map((row) => row.kind)).toEqual([
      'unit',
      def.improvement !== undefined ? 'improvement' : 'building',
    ]);
    /** The simulation's own answer for a row of this kind, and no other. */
    const open = (seat: number, row: (typeof rows)[number]): boolean =>
      row.kind === 'improvement'
        ? improvementOpenTo(g.state, seat, row.id as ImprovementId)
        : isUnlocked(g.state, seat, row.kind, row.id);
    for (const row of rows) {
      // The gate is asked of the simulation, never re-derived here.
      expect(row.open).toBe(open(0, row));
      expect(row.word).toBe(LEADER_ROW_WORD[row.kind]);
      // The plate's line: the approved words.
      expect(row.note).toBe(row.open ? 'You can build it now' : `Opens ${row.opens}`);
      // A "coming at" sentence names the opening and carries no numeral.
      if (!row.open) expect(stripRefs(row.note)).not.toMatch(/[0-9]/);
    }
    // A rival's row is not this seat's: the gate's first question is the figure.
    for (const row of rows) expect(open(1, row)).toBe(false);
  });

  it('names the next town the simulation will found', () => {
    const g = bench();
    expect(leaderNextTown(g.state, 0)).toBe(nextCityName(g.state, 0));
    // The capital founded on the bench wears the first name on the list, so the
    // next town is the second.
    expect(leaderNextTown(g.state, 0)).toBe(leaderDef(FIRST).cities[1]);
    expect(LEADER_CARD_WORDS.nextTown).toBe('Your next town');
  });

  it('pins the class word against the evaluator’s own table', () => {
    // `MeterContribution` carries no id, so the meter half of the ledger keys
    // on the label's head. This is the pin that keeps the two names meeting.
    expect(EVALUATOR).toContain(`leader: '${LEADER_SOURCE_WORD}',`);
    expect(uiSource('leaderSheet.ts')).toContain('readEmpire');
    expect(uiSource('leaderSheet.ts')).toContain('isUnlocked(state, playerId, row.kind, row.id)');
  });

  it('answers a seat under no leader with a sentence rather than a blank page', () => {
    const g = createGame({
      seed: 3,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#d4502e', isHuman: true },
        { name: 'Bors', color: '#3a7fe8' },
      ],
    });
    expect(leaderAbilityRows(g.state, 0)).toEqual([]);
    expect(leaderUniqueRows(g.state, 0)).toEqual([]);
    expect(leaderNextTown(g.state, 0)).toBeNull();
    expect(leaderLedgerLines(g.state, 0)).toEqual([]);
    expect(LEADER_PLAIN_SEAT).not.toMatch(/[0-9]/);
    expect(uiSource('leaderSheet.ts')).toContain('LEADER_PLAIN_SEAT');
  });
});

// --- 4 · the furniture -------------------------------------------------------

describe('the plate’s furniture', () => {
  it('builds on the shell and hands the keyboard back to the door', () => {
    expect(uiSource('leaderSheet.ts')).toContain('createModalShell({');
    expect(uiSource('leaderSheet.ts')).toContain('trigger,');
    // The empire drawer's Leader row, which `L` stands in for (batch UX3).
    expect(uiSource('main.ts')).toContain("trigger: requireElement<HTMLButtonElement>('drawer-leader'),");
  });

  it('is a plate over the board, hidden at rest, and closes on the ×, Escape and the ground', () => {
    const html = uiSource('index.html');
    const at = html.indexOf('id="leader-overlay"');
    expect(at).toBeGreaterThan(0);
    const block = html.slice(at, html.indexOf('</div>', html.indexOf('</div>', at) + 1));
    expect(block).toContain('class="leader-plate-overlay"');
    expect(block).toContain('hidden');
    expect(block).toContain('id="leader-close"');
    expect(block).toContain('<div id="leader-body" class="leader-plate"></div>');
    // Not a parchment sheet: the board keeps moving behind it.
    expect(block).not.toContain('statecraft-overlay');
    // The shell closes on a press whose target is the overlay itself, so every
    // layer between the overlay and the paper lets a press through.
    const css = uiSource('leaderPlate.css');
    const plate = css.slice(css.indexOf('.leader-plate {'));
    expect(plate.slice(0, plate.indexOf('}'))).toContain('pointer-events: none;');
    for (const taker of ['.lp-paper {', '.lp-centre {', '.lp-under {']) {
      const rule = css.slice(css.indexOf(taker));
      expect(rule.slice(0, rule.indexOf('}')), taker).toContain('pointer-events: auto;');
    }
    expect(uiSource('modalShell.ts')).toContain('if (event.target === overlay) close();');
  });

  it('draws the L2 layout from the shared parts', () => {
    const code = uiSource('leaderSheet.ts');
    expect(code).toContain("trip.append(plateRibbonNode('band'));");
    expect(code).toContain("const left = element('div', 'lp-wing is-left');");
    expect(code).toContain("const right = element('div', 'lp-wing is-right');");
    expect(code).toContain('leaderArchNode(face,');
    expect(code).toContain('deckRowNode(face)');
    expect(code).toContain('leaderUniqueCard(row, PLATE_CLAUSE_BUDGET)');
  });

  it('registers in the disposal register and nowhere by name', () => {
    const main = uiSource('main.ts');
    expect(main).toContain('gameDisposers.push(() => leaderSheet?.dispose());');
    // And it is in the screen registry, whose sweep takes it down, so it
    // cannot stand over the landing screen after a restart.
    expect(main).toContain("screens.register(held('leader', 'screen', () => leaderSheet));");
  });

  it('puts the seat’s own charge on the empire panel, and the plate behind its Leader row and L', () => {
    const drawer = uiSource('empireDrawer.ts');
    expect(drawer).toContain('heraldryFor(glance.playerId, player?.charge, player?.leader)');
    expect(drawer).toContain("leaderRow.addEventListener('click', () => options.openLeader(), { signal });");
    const main = uiSource('main.ts');
    expect(main).toContain('openLeader: () => leaderSheet?.open(),');
    expect(main).toContain('onToggleLeader: () => leaderSheet?.toggle(),');
  });
});

// --- 4b · the shared parts ------------------------------------------------------

describe('the parts the leader step and the plate share', () => {
  const book = compendiumSections().flatMap((section) => section.entries);

  it('prints each unique’s clauses from its own Compendium page, cut to a budget', () => {
    for (const face of leaderFaces()) {
      for (const row of face.uniques) {
        for (const budget of [STEP_CLAUSE_BUDGET, PLATE_CLAUSE_BUDGET]) {
          const card = leaderUniqueCard(row, budget);
          const page = book.find((entry) => entry.id === card.entry);
          expect(page, card.entry).toBeDefined();
          const pageTexts = page!.clauses.map((clause) => clause.text);
          // Every printed clause is a line of the page, in the page's order.
          let last = -1;
          for (const clause of card.clauses) {
            const at = pageTexts.indexOf(clause.text);
            expect(at, `${card.entry}: ${clause.text}`).toBeGreaterThan(last);
            last = at;
            // Never the opening line: the eyebrow or the state line says it.
            expect(stripRefs(clause.text).startsWith('Unlocked ')).toBe(false);
          }
          expect(card.clauses.length).toBeLessThanOrEqual(budget.lines);
          expect(card.eyebrow).toBe(LEADER_ROW_WORD[row.kind]);
        }
      }
    }
  });

  it('gives a unit its strength and movement from its row', () => {
    const face = leaderFaces()[0]!;
    const card = leaderUniqueCard(face.uniques[0]!, STEP_CLAUSE_BUDGET);
    const def = unitDef(face.uniques[0]!.id as Parameters<typeof unitDef>[0]);
    expect(card.stats.map((stat) => stat.label)).toContain(LEADER_CARD_WORDS.strength);
    expect(card.stats.find((stat) => stat.label === LEADER_CARD_WORDS.movement)!.figure).toBe(String(def.movement));
  });

  it('links each unique to its card in the Compendium on the leader step', () => {
    const cards = uiSource('leaderCards.ts');
    expect(cards).toContain("const more = element('button', 'lc-more', LEADER_CARD_WORDS.more);");
    expect(cards).toContain('openKeyword(card.entry)');
    expect(LEADER_CARD_WORDS.more).toBe('More on its card');
    expect(uiSource('leaderStep.ts')).toContain('opensInEyebrow: true, moreLink: true');
  });
});

// --- 5 · the sweep -----------------------------------------------------------

describe('the descriptor sweep', () => {
  it('prints no raw keyword marker on either surface', () => {
    const g = bench();
    const texts: string[] = [];
    for (const face of leaderFaces()) {
      for (const line of leaderFaceLines(face)) {
        texts.push(...line.clauses.map((clause) => clause.text));
      }
    }
    for (const row of leaderAbilityRows(g.state, 0)) {
      texts.push(...row.clauses.map((clause) => clause.text));
    }
    for (const row of leaderUniqueRows(g.state, 0)) texts.push(row.text, row.note);
    // Every one of them goes through `setDescriptorText`, which is what turns a
    // `[[kind:id|Name]]` into a drawn name — and `stripRefs` is the proof that
    // what is left after the markers is a sentence rather than a hole.
    for (const text of texts) {
      expect(stripRefs(text)).not.toContain('[[');
      expect(stripRefs(text).length, text).toBeGreaterThan(0);
    }
    // The two screens print every clause through the shared parts.
    expect(uiSource('leaderCards.ts')).toContain('setDescriptorText(item, clause.text)');
    for (const name of ['leaderStep.ts', 'leaderSheet.ts']) {
      expect(uiSource(name)).toContain("from './leaderCards'");
    }
  });
});
