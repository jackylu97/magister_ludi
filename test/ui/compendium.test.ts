/**
 * The Compendium: every table in the game, read back off the data.
 *
 * The claims worth pinning are the ones whose failure mode is *silence*. A
 * reference page cannot crash on a row it does not understand — it prints a
 * blank clause, or drops the row, or invents a number — and every one of those
 * ships. So:
 *
 *   1. **Every row of every table is on a shelf**, counted against the table
 *      itself rather than against a figure written down here. A resource added
 *      to `resources.json` and forgotten in the reference is a resource a player
 *      cannot look up.
 *   2. **No entry prints an empty clause or an empty figure.** A bullet with
 *      nothing after it is what a describer that answered `undefined` looks
 *      like, and it looks like a design decision.
 *   3. **Every id is unique and is `kind:id`.** The id is three things at once —
 *      the DOM id, the URL hash, and `open`'s argument — so a duplicate is a
 *      deep link that lands on whichever card happens to be first.
 *   4. **The two panes' decisions**, as pure functions: which shelf a search
 *      leaves open, and where a deep link lands. This suite has no jsdom (see
 *      `vite.config.ts`), which is why `compendiumView` and `compendiumShow`
 *      exist at all — the same split `offerSpread` and `tileYieldLines` make.
 *   5. **Never hand-written prose about a number.** Read off the source, below,
 *      and it is the rule the whole module is built around.
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, buildingDef, isWonder } from '../../src/sim/buildingData';
import { GREAT_PERSON_IDS } from '../../src/sim/greatPeopleData';
import { IMPROVEMENT_IDS, improvementDef } from '../../src/sim/improvementData';
import {
  ALL_BELIEF_IDS,
  BELIEF_IDS,
  CONSECRATION_IDS,
  ENHANCER_BELIEF_IDS,
  FOLLOWER_BELIEF_IDS,
  RITE_IDS,
  riteDef,
} from '../../src/sim/religionData';
import { unitRosterCost } from '../../src/sim/cities';
import { RESOURCE_IDS, resourceDef } from '../../src/sim/resourceData';
import { describeResourceSignature } from '../../src/sim/resourceEffects';
import { anyCardDef, describeBuildingRow, stripRefs } from '../../src/sim/statecraft';
import { DOCTRINE_IDS, ORDER_IDS, doctrineDef, orderIsDealt } from '../../src/sim/statecraftData';
import { newGame } from '../sim/newGameHelpers';
import { gatingTech } from '../../src/sim/tech';
import {
  ABILITY_TECH,
  ALL_TECH_IDS,
  CHARTER_TECH_IDS,
  TECH_IDS,
  type TechId,
  isAbilityId,
  techDef,
} from '../../src/sim/techData';
import { techGifts } from '../../src/sim/techUnlocks';
import { TRIUMPH_IDS, triumphDef } from '../../src/sim/triumphData';
import { MALICE_IDS, maliceDef } from '../../src/sim/maliceData';
import { LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import { WAGER_IDS, wagerDef } from '../../src/sim/wagerData';
import {
  BEAD_ENDEAVOUR_IDS,
  BEAD_FEAT_IDS,
  BEAD_QUEST_IDS,
  BEAD_RECKONING_IDS,
  BEAD_RULES,
  beadQuestDef,
} from '../../src/sim/beadData';
import { UNIT_TYPE_IDS, requiredResourcesOf, unitDef } from '../../src/sim/unitData';
import { isLendableResource } from '../../src/sim/deals';
import {
  DEFAULT_ENTRY,
  OPENING_WORDS,
  type CompendiumEntry,
  type CompendiumSection,
  type CompendiumSectionId,
  compendiumId,
  compendiumSections,
  compendiumShow,
  compendiumView,
  filterSections,
  sectionOfId,
} from '../../src/ui/compendium';
import { SHELF_INTRO_KEY, SHELF_INTROS } from '../../src/ui/compendiumShelves';
import { CONCEPT_ENTRIES, INTRO_ENTRIES } from '../../src/ui/compendiumText';
import {
  PAMPHLET_ENTRY_ID,
  PAMPHLET_PAGES,
  pamphletEntry,
} from '../../src/ui/pamphlet';
import {
  techRuleClauses,
  techRuleFullClauses,
  techRuleIsNamed,
  techRuleName,
  techsAwaitingRuleNotes,
  techsWithNamedRules,
} from '../../src/ui/techRuleWords';

const BOOK = compendiumSections();

/**
 * The lead page every *generated* shelf opens on, counted against the table.
 *
 * One page of prose per shelf that is built out of data rows, and none on the
 * two shelves that are already prose — so a shelf's length is its table's length
 * plus this, and a shelf that lost its lead page fails here rather than quietly
 * dropping a reader onto a strength figure with no idea what a unit is.
 */
const LEAD = 1;

function shelf(id: CompendiumSectionId): CompendiumSection {
  const found = BOOK.find((section) => section.id === id);
  if (!found) throw new Error(`no shelf ${id}`);
  return found;
}

function everyEntry(): CompendiumSection['entries'] {
  return BOOK.flatMap((section) => section.entries);
}

describe('the shelves', () => {
  it('holds every row of every table, counted against the table', () => {
    // Counted against the id lists rather than against a number written here:
    // a figure in a test is a second table, and the whole point of this page is
    // that there is only one. The two written shelves are counted against the
    // arrays they are built from, for the same reason one scale up.
    expect(shelf('intro').entries).toHaveLength(INTRO_ENTRIES.length);
    expect(shelf('concept').entries).toHaveLength(CONCEPT_ENTRIES.length);
    // The Units and Improvements shelves open with the pages of their kinds
    // (mounted units, great person's works and so on) since 2026-11-22.
    const kindsOn = (id: CompendiumSectionId, heading: string): number =>
      shelf(id).entries.filter((entry) => entry.group === heading).length;
    expect(kindsOn('unit', 'Kinds of unit')).toBeGreaterThan(0);
    expect(shelf('unit').entries).toHaveLength(UNIT_TYPE_IDS.length + LEAD + kindsOn('unit', 'Kinds of unit'));
    expect(shelf('improvement').entries).toHaveLength(
      IMPROVEMENT_IDS.length + LEAD + kindsOn('improvement', 'Kinds of improvement'),
    );
    expect(shelf('resource').entries).toHaveLength(RESOURCE_IDS.length + LEAD);
    // Every technology row has a page, the charter technologies included
    // (Scientific batch S12).
    expect(shelf('tech').entries).toHaveLength(ALL_TECH_IDS.length + LEAD);
    expect(shelf('order').entries).toHaveLength(ORDER_IDS.length + LEAD);
    expect(shelf('doctrine').entries).toHaveLength(DOCTRINE_IDS.length + LEAD);
    // **All three pools on one shelf** (religion v2), **and the cathedral's
    // patrons behind them** (Entry LV). A belief is one id space across three
    // bags, so the shelf is `ALL_BELIEF_IDS` and neither the follower nor the
    // enhancer pool may be quietly missing from it; a consecration is a card of
    // the same vocabulary out of the same file that nobody chooses, which is
    // five more rows and an eyebrow rather than a shelf of its own.
    expect(shelf('belief').entries).toHaveLength(
      ALL_BELIEF_IDS.length + CONSECRATION_IDS.length + LEAD,
    );
    expect(ALL_BELIEF_IDS.length).toBe(
      BELIEF_IDS.length + FOLLOWER_BELIEF_IDS.length + ENHANCER_BELIEF_IDS.length,
    );
    expect(shelf('rite').entries).toHaveLength(RITE_IDS.length + LEAD);
    expect(shelf('greatPerson').entries).toHaveLength(GREAT_PERSON_IDS.length + LEAD + 1);
    expect(shelf('triumph').entries).toHaveLength(TRIUMPH_IDS.length + LEAD);
    expect(shelf('wager').entries).toHaveLength(WAGER_IDS.length + LEAD);
    expect(shelf('malice').entries).toHaveLength(MALICE_IDS.length + LEAD);
    // One page a **figure**, not one a card: a leader is chosen once and the
    // whole of what they will ever offer belongs on the page that choice is made
    // from. Seventy-two pages would be seventy-two things nobody could compare.
    expect(shelf('leader').entries).toHaveLength(LEADER_IDS.length + LEAD);

    // Buildings and wonders come off **one** table and are two shelves: a
    // wonder is a flag on a building row, not a second roster, so the two
    // together must be the whole of it and neither may be empty.
    // **A withdrawn row has no page** (batch D, `BuildingDef.retired`): the
    // twelve rows the fewer-things cut took off the buildable set keep their
    // data so a save replays and leave the book, so the count is the table less
    // them. Read off the marker rather than off a list of names, so the day a
    // thirteenth is cut this line still holds.
    const live = BUILDING_IDS.filter((id) => buildingDef(id).retired !== true);
    const wonders = live.filter(isWonder);
    expect(shelf('wonder').entries).toHaveLength(wonders.length + LEAD);
    // And the pages of the kinds of building (public works, fortifications,
    // each category and so on) stand before the buildings since 2026-11-22.
    const kinds = shelf('building').entries.filter((entry) => entry.group === 'Kinds of building');
    expect(kinds.length).toBeGreaterThan(0);
    expect(shelf('building').entries).toHaveLength(
      live.length - wonders.length + LEAD + kinds.length,
    );
    expect(shelf('building').entries.length).toBeGreaterThan(LEAD);
    expect(shelf('wonder').entries.length).toBeGreaterThan(LEAD);
  });

  it('says on every Triumph what earned it, before anything else', () => {
    // The user's ruling (2026-08-28). The shelf prints the row's own cause line
    // (`TriumphDef.text`) as the entry's first clause — the same sentence the
    // Triumph sheet prints, out of the same field, so the card that announces
    // one and the shelf that lists them cannot disagree. The epigram is the
    // entry's `flavor` and is labelled as such, which is why it is not here.
    for (const id of TRIUMPH_IDS) {
      const found = shelf('triumph').entries.find((one) => one.id === compendiumId('triumph', id));
      expect(found, id).toBeDefined();
      expect(found!.clauses[0]!.text, id).toBe(triumphDef(id).text);
      expect(found!.flavor, id).toBe(triumphDef(id).epigram);
    }
  });

  it('opens every generated shelf on a page that says what the shelf is', () => {
    // The ruling this pass is built on: a card read off a data row can say what
    // a thing *costs* and never what a thing *is*. So every shelf that is
    // generated opens on prose, at a stable address (`unit:about`) something
    // else in the interface can link to — and the two shelves that are already
    // prose deliberately have none.
    for (const section of BOOK) {
      const written = section.id === 'intro' || section.id === 'concept';
      const lead = section.entries[0]!;
      if (written) {
        expect(SHELF_INTROS[section.id], section.id).toBeUndefined();
        continue;
      }
      expect(lead.id, section.id).toBe(`${section.id}:${SHELF_INTRO_KEY}`);
      expect(lead, section.id).toBe(SHELF_INTROS[section.id]);
      expect(lead.written, section.id).toBe(true);
      expect(lead.rows, section.id).toEqual([]);
      // Two to four paragraphs, each of them saying something. A lead page that
      // came back with one empty paragraph is the failure mode this whole suite
      // is about: it looks like a design decision.
      expect(lead.clauses.length, section.id).toBeGreaterThan(1);
      for (const clause of lead.clauses) {
        expect(clause.text.trim().length, section.id).toBeGreaterThan(0);
      }
    }
  });

  it('has twenty-one of them, every one with something on it', () => {
    // The index the brief names, plus the Bead Race's — the seventeenth, added
    // with the win condition — plus **Rules**, the eighteenth (batch L1,
    // `docs/audit/legibility.md` §2): the page a technology's named rule points
    // at when its rules will not fit on a node. A shelf that came back empty
    // would be a section heading a reader clicks and learns nothing from, which
    // is what pins the Rules shelf to having a node over the bar.
    // Twenty since batch G3 (`docs/wager.md` §4/§8): **The Wager** and
    // **Malices**, the two data tables that were walked by no shelf. The deck
    // was owed one from G2 — every other table in the game has a shelf — and the
    // malice's arrives with it, which is what made the two one pass.
    // Twenty-one since batch L2a (`docs/flags.md` (dddd)): **Leaders**, one page
    // a figure carrying its own line and all twelve cards of its deck — a
    // decision a player makes before the first turn and has nowhere else to read.
    expect(BOOK).toHaveLength(21);
    for (const section of BOOK) {
      expect(section.name.length, section.id).toBeGreaterThan(0);
      expect(section.entries.length, section.id).toBeGreaterThan(0);
    }
  });

  it('puts the two written shelves first, ahead of Units', () => {
    expect(BOOK[0]!.id).toBe('intro');
    expect(BOOK[0]!.name).toBe('Introduction');
    expect(BOOK[1]!.id).toBe('concept');
    expect(BOOK[1]!.name).toBe('Concepts');
    expect(BOOK[2]!.id).toBe('unit');
  });

  it('builds the two written shelves from compendiumText’s own arrays', () => {
    // Every entry the module exports, and nothing it doesn't — the shelf is
    // exactly the array, not a paraphrase or a subset of it.
    expect(shelf('intro').entries).toEqual(INTRO_ENTRIES);
    expect(shelf('concept').entries).toEqual(CONCEPT_ENTRIES);
  });

  it('reads the technologies in age order, and then the charter technologies in age order', () => {
    // A reference is read forwards through the tree, which is not the order
    // `techs.json` happens to list its rows in. The charter technologies come
    // after the tree, under their own heading (Scientific batch S12), because
    // they are not on the tree every empire climbs.
    const entries = shelf('tech').entries.filter((entry) => entry.written !== true);
    const tree = entries.filter((entry) => entry.group === undefined);
    const charters = entries.filter((entry) => entry.group !== undefined);
    expect(entries).toEqual([...tree, ...charters]);
    for (const part of [tree, charters]) {
      const ages = part.map((entry) => techDef(entry.id.split(':')[1]! as never).age);
      expect([...ages].sort((a, b) => a - b)).toEqual(ages);
    }
    expect(tree.map((entry) => entry.id)).toHaveLength(TECH_IDS.length);
    expect(charters.map((entry) => entry.id).sort()).toEqual(
      CHARTER_TECH_IDS.map((id) => compendiumId('tech', id)).sort(),
    );
  });
});

describe('an entry', () => {
  it('never prints an empty clause, figure or name', () => {
    for (const entry of everyEntry()) {
      expect(entry.name.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.eyebrow.trim().length, entry.id).toBeGreaterThan(0);
      for (const clause of entry.clauses) {
        expect(clause.text.trim().length, `${entry.id} clause`).toBeGreaterThan(0);
      }
      for (const row of entry.rows) {
        expect(row.label.trim().length, `${entry.id} row label`).toBeGreaterThan(0);
        expect(row.figures.trim().length, `${entry.id}: ${row.label}`).toBeGreaterThan(0);
      }
      if (entry.flavor !== null) {
        expect(entry.flavor.trim().length, `${entry.id} flavor`).toBeGreaterThan(0);
      }
    }
  });

  it('has at least one clause for every written entry', () => {
    // A written card is nothing but prose (`rows` is always empty, see below),
    // so a card with no clauses at all would be a blank page.
    for (const entry of [
      ...INTRO_ENTRIES,
      ...CONCEPT_ENTRIES,
      ...Object.values(SHELF_INTROS),
    ]) {
      expect(entry.written, entry.id).toBe(true);
      expect(entry.rows, entry.id).toEqual([]);
      expect(entry.clauses.length, entry.id).toBeGreaterThan(0);
    }
  });

  it('says something about itself — a figure, a clause, or both', () => {
    // The weakest thing a card may be and still be worth a card. A row that
    // produced neither would be a name in a list, which is what the index
    // already is.
    for (const entry of everyEntry()) {
      expect(entry.rows.length + entry.clauses.length, entry.id).toBeGreaterThan(0);
    }
  });

  it('carries a unique id, and every id is its shelf and its row', () => {
    const seen = new Set<string>();
    for (const section of BOOK) {
      for (const entry of section.entries) {
        expect(seen.has(entry.id), entry.id).toBe(false);
        seen.add(entry.id);
        // `kind:id` — exactly one colon, the shelf on the left, something on
        // the right, and the shelf resolves back to the section it is on.
        const parts = entry.id.split(':');
        expect(parts, entry.id).toHaveLength(2);
        expect(parts[0]).toBe(section.id);
        expect(parts[1]!.length, entry.id).toBeGreaterThan(0);
        expect(sectionOfId(entry.id)).toBe(section.id);
        expect(entry.section).toBe(section.id);
      }
    }
  });

  it('is addressed by the id scheme the rest of the interface will link with', () => {
    // The three examples the brief names, spelled out — a change to the scheme
    // has to be a decision rather than a rename that quietly breaks every link.
    expect(compendiumId('unit', 'swordsman')).toBe('unit:swordsman');
    expect(compendiumId('tech', 'ironWorking')).toBe('tech:ironWorking');
    expect(compendiumId('order', 'bloodedSpears')).toBe('order:bloodedSpears');
    for (const id of ['unit:swordsman', 'tech:ironWorking'] as const) {
      expect(everyEntry().some((entry) => entry.id === id), id).toBe(true);
    }
    // Anything that is not a shelf is not an address.
    expect(sectionOfId('top')).toBeNull();
    expect(sectionOfId('nonsense:swordsman')).toBeNull();
  });

  it('uses the same icons as the other screens for each entry', () => {
    for (const entry of everyEntry()) {
      if (entry.mark === null) continue;
      expect(['badge', 'resource', 'suit', 'glyph', 'charter'], entry.id).toContain(entry.mark.kind);
    }
    // A unit wears its piece's badge class; a resource is drawn by the printer
    // resources are always drawn by; an Order wears the A3 marks its collection
    // row wears (batch C1): its type's ink, its deck's suit, its rarity's mark.
    const archive = everyEntry().find((entry) => entry.id === 'building:greatArchive');
    expect(archive?.mark).toMatchObject({ kind: 'charter' });
    const swordsman = everyEntry().find((entry) => entry.id === 'unit:swordsman');
    expect(swordsman?.mark).toEqual({ kind: 'badge', badge: unitDef('swordsman').modelClass });
    const wheat = everyEntry().find((entry) => entry.id === 'resource:wheat');
    expect(wheat?.mark).toEqual({ kind: 'resource', resource: 'wheat' });
    const spears = everyEntry().find((entry) => entry.id === 'order:dominionBloodedSpears');
    expect(spears?.mark).toMatchObject({ kind: 'suit', face: { suits: ['swords'], ink: 'military' } });
    // The withdrawn row of the same name is a pre-rework card with no deck at
    // all, and no type: it wears the seal, in the Wildcard ink an unsorted card
    // borrows.
    const retired = everyEntry().find((entry) => entry.id === 'order:bloodedSpears');
    expect(retired?.mark).toMatchObject({ kind: 'suit', face: { suits: [], ink: 'wildcard' } });
  });
});

describe('a live game changes no figure at all', () => {
  it('prices a unit off the roster’s own two lines, which take no game', () => {
    // The whole claim the standalone page rests on, and it is a claim about the
    // *signature* since batch P1: `compendiumSections` takes no state, because
    // the last figure that could have moved under a live board — a unit's roster
    // price — became a fact about the row's size and the tree's column
    // (`unitRosterCost`, `cities.ts`). A game on the table changes nothing here,
    // and the book built beside one is the same object.
    const state = newGame({
      seed: 3,
      sizeName: 'duel',
      players: [
        { name: 'Crimson', color: '#a00', isHuman: true },
        { name: 'Cobalt', color: '#00a', isHuman: true },
      ],
    });
    expect(state.turn).toBeGreaterThan(0);
    const withGame = compendiumSections();
    expect(withGame.map((section) => section.entries.length)).toEqual(
      BOOK.map((section) => section.entries.length),
    );
    for (const section of withGame) {
      const bare = shelf(section.id);
      for (const [index, entry] of section.entries.entries()) {
        expect(entry, entry.id).toEqual(bare.entries[index]);
      }
    }
    // The price on a unit's card is the fold's own, so the book cannot drift
    // from the game it describes.
    const warrior = everyEntry().find((entry) => entry.id === 'unit:warrior')!;
    expect(warrior.rows.find((row) => row.label === 'Production cost')?.figures).toContain(
      String(unitRosterCost('warrior')),
    );
  });
});

describe('the index', () => {
  it('opens on the Introduction’s first page by default', () => {
    expect(DEFAULT_ENTRY).toBe('intro:howToPlay');
    expect(everyEntry().some((entry) => entry.id === DEFAULT_ENTRY)).toBe(true);
    const landing = compendiumShow(BOOK, '', DEFAULT_ENTRY);
    expect(landing).toEqual({ openSection: 'intro', marked: 'intro:howToPlay', clearSearch: false });
  });

  it('finds “trader” on the Concepts shelf, in the prose rather than a name', () => {
    const filtered = filterSections(BOOK, 'trader');
    const hits = filtered.find((section) => section.id === 'concept')!.entries;
    expect(hits.length).toBeGreaterThan(0);
    for (const entry of hits) {
      expect(entry.written).toBe(true);
      expect(entry.clauses.some((clause) => clause.text.toLowerCase().includes('trader'))).toBe(
        true,
      );
    }
  });

  it('filters by a plain substring over the names, keeping every shelf’s row', () => {
    const filtered = filterSections(BOOK, 'sword');
    // Every shelf survives, so the index never reflows under the cursor.
    expect(filtered).toHaveLength(BOOK.length);
    expect(filtered.map((section) => section.id)).toEqual(BOOK.map((section) => section.id));
    const hits = filtered.flatMap((section) => section.entries);
    expect(hits.length).toBeGreaterThan(0);
    for (const entry of hits) expect(entry.name.toLowerCase()).toContain('sword');

    // Case-folded, and trimmed — a search box is typed into.
    expect(filterSections(BOOK, '  SWORD ').flatMap((s) => s.entries).map((e) => e.id)).toEqual(
      hits.map((entry) => entry.id),
    );
    // An empty box is the whole book.
    expect(filterSections(BOOK, '').flatMap((s) => s.entries)).toHaveLength(everyEntry().length);
  });

  it('moves off a shelf a search has emptied, and only then', () => {
    // The rule that keeps a reader from staring at a blank page beside an index
    // full of matches.
    const stays = compendiumView(BOOK, '', 'resource');
    expect(stays.openSection).toBe('resource');

    // "swordsman" is on the unit shelf and nowhere else, so an open Resources
    // shelf has to give way to it.
    const moved = compendiumView(BOOK, 'swordsman', 'resource');
    expect(moved.openSection).toBe('unit');
    const hits = moved.sections.find((section) => section.id === 'unit')!.entries;
    expect(hits.length).toBeGreaterThan(0);
    for (const entry of hits) expect(entry.name.toLowerCase()).toContain('swordsman');
    // And nothing else on any other shelf, which is what made the move forced.
    for (const section of moved.sections) {
      if (section.id !== 'unit') expect(section.entries, section.id).toHaveLength(0);
    }

    // A search that matches nothing at all moves nowhere: there is no better
    // shelf to be on, and jumping would be the page deciding for the reader.
    const nothing = compendiumView(BOOK, 'zzzznothing', 'resource');
    expect(nothing.openSection).toBe('resource');
    for (const section of nothing.sections) expect(section.entries).toHaveLength(0);
  });
});

describe('a deep link', () => {
  it('opens the shelf and marks the entry', () => {
    const landing = compendiumShow(BOOK, '', 'unit:swordsman');
    expect(landing).toEqual({ openSection: 'unit', marked: 'unit:swordsman', clearSearch: false });
  });

  it('outranks the search box rather than failing silently', () => {
    // The caller asked for one entry by name. A filter that hid it would be the
    // address doing nothing, which is the worst answer a link can give.
    const landing = compendiumShow(BOOK, 'granary', 'unit:swordsman');
    expect(landing?.marked).toBe('unit:swordsman');
    expect(landing?.clearSearch).toBe(true);
  });

  it('answers nothing at all for an address that names no entry', () => {
    expect(compendiumShow(BOOK, '', 'top')).toBeNull();
    expect(compendiumShow(BOOK, '', 'unit:nosuchunit')).toBeNull();
    expect(compendiumShow(BOOK, '', 'unit')).toBeNull();
  });
});

/**
 * **The Pamphlet's page** (`src/ui/pamphlet.ts`, ruled 2026-09-03): the
 * five-minute read a new player skims before the tutorial lives on the
 * Introduction shelf forever after, at a stable anchor the overlay's dismissal
 * note and the tutorial's last card can point to. What is held here is the
 * book's half of the bargain — the anchor resolves, a deep link lands, the
 * search reaches the prose, and every keyword mark in it points at a page the
 * book actually has. The first-run half (the memory, the ordering against the
 * tutorial) is in `tutorial.test.ts`, beside the guide it front-runs.
 */
describe('the pamphlet page', () => {
  it('stands first on the Introduction shelf, at its stable anchor', () => {
    const intro = shelf('intro');
    expect(intro.entries[0]!.id).toBe(PAMPHLET_ENTRY_ID);
    // The literal in `pamphlet.ts` and the composer agree — the entry id is
    // the DOM id, the URL hash and `open`'s argument, so a drifted spelling
    // would be a link that lands nowhere.
    expect(PAMPHLET_ENTRY_ID).toBe(compendiumId('intro', 'pamphlet'));
    // And the book still opens on How to play: the pamphlet is the front
    // matter a reader is *sent* to, not the page every open lands on.
    expect(DEFAULT_ENTRY).toBe('intro:howToPlay');
  });

  it('is a written page whose clauses are the pages’ own lines', () => {
    const entry = pamphletEntry();
    expect(entry.written).toBe(true);
    expect(entry.pamphlet).toBe(true);
    expect(entry.rows).toEqual([]);
    // Every line of every page, in flipping order — that is what the index's
    // search walks, so a page left out of the clauses would be a page no
    // search could find.
    expect(entry.clauses.map((clause) => clause.text)).toEqual(
      PAMPHLET_PAGES.flatMap((page) => [...page.lines]),
    );
  });

  it('lands a deep link and answers a search over its prose', () => {
    const landing = compendiumShow(BOOK, '', PAMPHLET_ENTRY_ID);
    expect(landing).toEqual({ openSection: 'intro', marked: PAMPHLET_ENTRY_ID, clearSearch: false });
    // "balks" appears only on the pamphlet's End Turn page; a reader typing
    // it is looking for the sentence, and `entry.written` is what widens the
    // search to it.
    const hits = filterSections(BOOK, 'balks').flatMap((section) => section.entries);
    expect(hits.map((entry) => entry.id)).toContain(PAMPHLET_ENTRY_ID);
  });

  it('points every keyword mark at a page the book actually has', () => {
    const mark = /\[\[([a-zA-Z]+):([A-Za-z0-9_]+)\|([^[\]|]*)\]\]/g;
    const ids = new Set(everyEntry().map((entry) => entry.id));
    let refs = 0;
    for (const page of PAMPHLET_PAGES) {
      for (const text of page.lines) {
        for (const found of text.matchAll(new RegExp(mark.source, 'g'))) {
          refs += 1;
          const target = `${found[1]}:${found[2]}`;
          expect(ids.has(target), `${page.id} → ${target}`).toBe(true);
          expect(found[3]!.length, `${page.id} → ${target}`).toBeGreaterThan(0);
        }
      }
    }
    // The sweep is not vacuous: the pamphlet does name things the book keeps.
    expect(refs).toBeGreaterThan(3);
  });

  it('is drawn by its own printer on the card, not as flat paragraphs', () => {
    const source = sourceOf('compendium.ts');
    expect(source).toContain("import { renderPamphletBody } from './pamphlet'");
    expect(source).toMatch(/entry\.pamphlet === true/);
    expect(source).toContain('renderPamphletBody(leaf)');
  });
});

/**
 * The rule the whole module exists for, read off its own source.
 *
 * **Never hand-written prose about a number.** Every figure on this page has to
 * arrive by interpolation from a data row or an evaluator, which makes the rule
 * mechanical: *no string literal in `compendium.ts` may contain a digit*. A
 * sentence that says "a route pays 3 gold" fails; one that says
 * `` `pays ${figure(trade.goldPerCombinedPop)}` `` passes, and stays true when a
 * designer retunes the row.
 *
 * A source-reading test rather than a behavioural one for the reason
 * `test/ui/seatRoster.test.ts` gives where it does the same thing: the only
 * property that distinguishes a correct file from a nearly-correct one is *where
 * the number came from*, and a hard-coded figure that happens to match today
 * passes every behavioural test there is.
 */
const UI_SOURCE = import.meta.glob('../../src/ui/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function sourceOf(file: string): string {
  const key = Object.keys(UI_SOURCE).find((path) => path.endsWith(`/${file}`));
  expect(key === undefined ? `${file} missing` : `${file} readable`).toBe(`${file} readable`);
  return UI_SOURCE[key!]!;
}

/**
 * Every string and template-literal chunk in a TypeScript source, with comments
 * and interpolations removed.
 *
 * A small state machine rather than a regex, for the one reason a regex cannot
 * be trusted here: `//` inside a string and a quote inside a comment each break
 * the naive version, in opposite directions. Interpolated expressions are
 * dropped because that is exactly what this rule *permits* — `${figure(n)}` is
 * the correct way to put a number on the page.
 */
function stringLiterals(source: string): string[] {
  const out: string[] = [];
  let i = 0;
  let current: string | null = null;
  let quote = '';
  let depth = 0;
  while (i < source.length) {
    const ch = source[i]!;
    const next = source[i + 1] ?? '';
    if (current === null) {
      if (ch === '/' && next === '/') {
        while (i < source.length && source[i] !== '\n') i += 1;
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
        i += 2;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        current = '';
        quote = ch;
        i += 1;
        continue;
      }
      i += 1;
      continue;
    }
    if (ch === '\\') {
      i += 2;
      continue;
    }
    // An interpolation: skip its expression, braces balanced, and keep reading
    // the template's own text on the other side.
    if (quote === '`' && ch === '$' && next === '{') {
      i += 2;
      depth = 1;
      while (i < source.length && depth > 0) {
        if (source[i] === '{') depth += 1;
        else if (source[i] === '}') depth -= 1;
        i += 1;
      }
      continue;
    }
    if (ch === quote) {
      out.push(current);
      current = null;
      i += 1;
      continue;
    }
    current += ch;
    i += 1;
  }
  return out;
}

/**
 * The one stated exception: an HTML **heading level**.
 *
 * `h3` and `h4` are tag names handed to `document.createElement`, never text
 * anybody reads, and they are the only strings in the module with a digit that
 * are not a claim about the game. Written as a rule with a reason rather than as
 * an allowlist of offenders, so a fourth heading level costs nothing and
 * `'2 gold'` still fails.
 */
function isHeadingTag(text: string): boolean {
  return /^h[1-6]$/.test(text);
}

/**
 * The Bead Race's shelf — the game's one win condition, read back off its own
 * table (design ledger Entry VI).
 *
 * Three claims, and each is a way the shelf could be quietly wrong: an entry
 * that carried no stable anchor (so a keyword could never link to it), a page
 * that named a figure in prose (the module's standing rule, which the scanner
 * above already holds over `compendiumShelves.ts`), and a shelf that listed the
 * feats but not the cards actually dealt.
 */
describe('the Bead Race shelf', () => {
  const shelf = BOOK.find((section) => section.id === 'bead')!;

  it('is on the index, named for what it is', () => {
    expect(shelf).toBeDefined();
    expect(shelf.name).toBe('The Bead Race');
  });

  it('opens on a lead page and then lists every card in the table', () => {
    const ids = shelf.entries.map((entry) => entry.id);
    expect(ids[0]).toBe('bead:about');
    expect(ids[1]).toBe('bead:rules');
    for (const id of [
      ...BEAD_FEAT_IDS,
      ...BEAD_ENDEAVOUR_IDS,
      ...BEAD_QUEST_IDS,
      ...BEAD_RECKONING_IDS,
    ]) {
      expect(ids, id).toContain(`bead:${id}`);
    }
  });

  it('gives every entry a stable anchor of its own', () => {
    for (const entry of shelf.entries) {
      expect(entry.id.startsWith('bead:'), entry.id).toBe(true);
      expect(sectionOfId(entry.id)).toBe('bead');
      expect(entry.name.length, entry.id).toBeGreaterThan(0);
      expect(entry.clauses.length, entry.id).toBeGreaterThan(0);
    }
  });

  it('prints the threshold from the rules row, and nothing about a deal', () => {
    const rules = shelf.entries.find((entry) => entry.id === 'bead:rules')!;
    const labels = rules.rows.map((row) => row.label);
    // The threshold's job changed on 2026-09-04 (schema 64) and the label
    // followed it: a full rod opens the Magnum Opus, and the Opus wins the game.
    expect(labels).toContain('Beads that open the Magnum Opus');
    const winning = rules.rows.find((row) => row.label === 'Beads that open the Magnum Opus')!;
    expect(winning.figures).toBe(String(BEAD_RULES.threshold));
    // **The hand sizes went with the hand** (batch Q1): there is no deal, so a
    // page that printed how many cards were on the table would be printing a
    // rule the game does not have.
    expect(labels.some((label) => label.startsWith('Cards on the table'))).toBe(false);
    expect(labels).not.toContain('Turns between deals');
    expect(rules.rows).toHaveLength(1);
  });

  it('says what a card does in the row’s own words', () => {
    for (const id of BEAD_QUEST_IDS) {
      const entry = shelf.entries.find((one) => one.id === `bead:${id}`)!;
      expect(entry.clauses[0]!.text, id).toBe(beadQuestDef(id).text);
    }
  });

  it('keeps a withdrawn row’s page and says on it that it is withdrawn', () => {
    // **The ruling's own reading of "kept for the record"** (batch Q1, ruling 5):
    // a bead somebody earned in an older game has to be a page somewhere, so a
    // retired row keeps its page and carries a note. The book's other kinds are
    // not consistent about this — a retired building has no page at all, a
    // retired Order has an ordinary one — and a note is the simplest thing that
    // is true of every bead, on the retired rite's precedent one shelf over.
    for (const id of [...BEAD_FEAT_IDS, ...BEAD_ENDEAVOUR_IDS, ...BEAD_QUEST_IDS]) {
      const entry = shelf.entries.find((one) => one.id === `bead:${id}`)!;
      expect(entry, id).toBeDefined();
      expect(entry.eyebrow, id).toContain('withdrawn');
      // Never "dealt in Æra …": a withdrawn row is dealt in no age at all.
      expect(entry.eyebrow, id).not.toContain('dealt in');
      expect(
        entry.clauses.some((clause) => clause.text.startsWith('Withdrawn:')),
        id,
      ).toBe(true);
    }
    // And a live row says nothing of the kind.
    const live = shelf.entries.find((one) => one.id === 'bead:theGoldenBead')!;
    expect(live.eyebrow).not.toContain('withdrawn');
  });
});

/**
 * **The two shelves batch G3 added** (`docs/wager.md` §4/§8).
 *
 * The wager deck was owed a shelf from G2 — every other data table in the game
 * has one — and the malice deck's arrives beside it. Both are generated: the
 * sentence on a card is the row's own `note`, and a malice's clauses come out of
 * the same `describeCard` the chair's hover and the Ledger's line do.
 */
describe('the wager and malice shelves', () => {
  it('lists every row of both decks at a stable anchor', () => {
    const wagers = BOOK.find((section) => section.id === 'wager')!;
    expect(wagers.name).toBe('The Wager');
    expect(wagers.entries[0]!.id).toBe('wager:about');
    for (const id of WAGER_IDS) {
      const entry = wagers.entries.find((one) => one.id === `wager:${id}`);
      expect(entry, id).toBeDefined();
      expect(entry!.name, id).toBe(wagerDef(id).name);
      expect(entry!.clauses[0]!.text, id).toBe(wagerDef(id).note);
    }
    const malices = BOOK.find((section) => section.id === 'malice')!;
    expect(malices.name).toBe('Malices');
    expect(malices.entries[0]!.id).toBe('malice:about');
    for (const id of MALICE_IDS) {
      const entry = malices.entries.find((one) => one.id === `malice:${id}`);
      expect(entry, id).toBeDefined();
      expect(entry!.name, id).toBe(maliceDef(id).name);
      // The row's plain sentence leads, and the card's own effects follow it.
      expect(entry!.clauses[0]!.text, id).toBe(maliceDef(id).note);
      expect(entry!.clauses.length, id).toBeGreaterThan(1);
      expect(entry!.flavor, id).toBe(maliceDef(id).flavor);
    }
  });

  it('says on every malice which chair it takes', () => {
    const malices = BOOK.find((section) => section.id === 'malice')!;
    for (const id of MALICE_IDS) {
      const entry = malices.entries.find((one) => one.id === `malice:${id}`)!;
      expect(entry.eyebrow, id).toContain(maliceDef(id).chair);
    }
  });
});

describe('never hand-written prose about a number', () => {
  it('has no digit in any string the Compendium prints', () => {
    const offenders = stringLiterals(sourceOf('compendium.ts')).filter(
      (text) => /\d/.test(text) && !isHeadingTag(text),
    );
    expect(offenders).toEqual([]);
  });

  it('has no digit in the written shelves’ prose either', () => {
    // `compendiumText.ts` carries the same promise — "never about a number" —
    // in its own docblock, and the same scanner holds it, reused rather than
    // duplicated. `compendiumShelves.ts` is the third file under the rule: a
    // shelf's lead page is prose about a *kind* of thing, and the moment one of
    // them names a cost it is a second table beside the cards below it.
    for (const file of ['compendiumText.ts', 'compendiumShelves.ts']) {
      const offenders = stringLiterals(sourceOf(file)).filter((text) => /\d/.test(text));
      expect(offenders, file).toEqual([]);
    }
  });

  it('would catch a figure written by hand', () => {
    // The scanner itself, held still: it has to see through a comment and a
    // template's interpolation and still find prose that states a number.
    expect(stringLiterals("const a = 'pays 3 gold';").filter((t) => /\d/.test(t))).toEqual([
      'pays 3 gold',
    ]);
    expect(stringLiterals('const a = `pays ${figure(n)} gold`;').filter((t) => /\d/.test(t)))
      .toEqual([]);
    expect(stringLiterals("// dated 2026-08-27\nconst a = 'fine';").filter((t) => /\d/.test(t)))
      .toEqual([]);
    expect(stringLiterals("/* 2026 */ const a = 'fine';").filter((t) => /\d/.test(t))).toEqual([]);
  });

  it('reads every sentence about a rule out of the simulation’s own describers', () => {
    // The other half of the rule: the figures are interpolated *from somewhere*,
    // and that somewhere has to be the game rather than this file. Named one by
    // one because each is a describer whose absence would mean a paraphrase had
    // been written instead.
    const source = sourceOf('compendium.ts');
    for (const describer of [
      'describeCard', // the one place a card effect becomes words
      'describeBuildingRow', // and what a building row is worth, said once
      'describeUnitRow', // a unit row's own combat lines and effects
      'describeResourceSignature', // the same bargain for a luxury
      'techGifts', // what a technology hands over
      'unitRosterCost', // the roster's own price, size line and column line
      'riteTeachingCard', // which Order teaches a card-taught rite
      'gatingTech', // which technology unlocks a thing
      'improvementForResource', // which improvement opens a seam
      'RULES', // every tuned number in the game
    ]) {
      expect(source, describer).toContain(describer);
    }
    // And it imports them from the simulation rather than reimplementing them.
    expect(source).toContain("from '../sim/statecraft'");
    expect(source).toContain("from '../sim/resourceEffects'");
    expect(source).toContain("from '../sim/techUnlocks'");
    expect(source).toContain("from '../sim/rulesData'");
  });

  /**
   * The dry-settle rule reaches the reader on both shelves it belongs to (the
   * ruling of 2026-09-03), and off the **marker** rather than off a name: the
   * building entry says what raising it lifts, and the Cities concept says the
   * rule a player needs before they choose where to plant a town. Neither states
   * the number — a percentage in written prose is the one thing rule 7 forbids
   * — and neither names the row, so a second building that waters a town joins
   * the first sentence for free.
   */
  it('tells a reader that a town off fresh water grows slowly until it is watered', () => {
    const watering = BUILDING_IDS.filter((id) => buildingDef(id).waters === true);
    expect(watering.length).toBeGreaterThan(0);
    for (const id of watering) {
      const entry = everyEntry().find((row) => row.id === `building:${id}`);
      const prose = entry!.clauses.map((clause) => clause.text).join(' ');
      expect(prose, id).toContain('not beside fresh water');
      expect(prose, id).toContain('until this is built');
    }
    // And the concept a player reads before founding anything says the same
    // thing in the same words.
    const cities = everyEntry().find((row) => row.id === 'concept:cities');
    const concept = cities!.clauses.map((clause) => clause.text).join(' ');
    expect(concept).toContain('fresh water');
    expect(concept).toContain('aqueduct');
    expect(concept).not.toMatch(/\d/);
  });

  /**
   * **The chain, on the shelf** (batch D, `docs/history/fewer-things.md` §2). A row that
   * wants a parent standing says so where the site requirement says its own
   * thing — both answer "where may I put one", one about the ground and one
   * about what is on it — and it says it off the field, so the tenth chain and
   * the eleventh both print without a line here.
   */
  it('prints the parent a chained building wants, and only for a chained one', () => {
    const chained = BUILDING_IDS.filter((id) => buildingDef(id).requiresBuilding !== undefined);
    expect(chained.length).toBeGreaterThan(0);
    for (const id of chained) {
      const entry = everyEntry().find((row) => row.id === `building:${id}`)!;
      const needs = entry.rows.find((row) => row.label === 'Needs standing here');
      expect(needs, id).toBeDefined();
      // A link to the parent's own page since the pass of 2026-11-21.
      expect(stripRefs(needs!.figures), id).toBe(buildingDef(buildingDef(id).requiresBuilding!).name);
      expect(needs!.figures, id).toContain(`:${buildingDef(id).requiresBuilding!}|`);
    }
    const plain = everyEntry().find((row) => row.id === 'building:library')!;
    expect(plain.rows.some((row) => row.label === 'Needs standing here')).toBe(false);
  });

  /**
   * **A withdrawn row has no page, and a granted one says so.** The two markers
   * the cut is built out of, read on the shelf: `retired` takes the entry away
   * entirely, and `grantedOnly` keeps it and tells a reader why they will never
   * see it on a build list.
   */
  it('drops a withdrawn building and explains a granted one', () => {
    const withdrawn = BUILDING_IDS.filter((id) => buildingDef(id).retired === true);
    expect(withdrawn.length).toBeGreaterThan(0);
    for (const id of withdrawn) {
      expect(everyEntry().find((row) => row.id === `building:${id}`), id).toBeUndefined();
    }
    const granted = BUILDING_IDS.filter((id) => buildingDef(id).grantedOnly === true);
    expect(granted.length).toBeGreaterThan(0);
    for (const id of granted) {
      const entry = everyEntry().find((row) => row.id === `building:${id}`)!;
      const prose = entry.clauses.map((clause) => clause.text).join(' ');
      expect(prose, id).toContain('cannot be built or bought');
    }
  });

  /** Every unique says it is one to a realm, off the marker the capstones wear. */
  it('says of each unique building that a realm holds only one', () => {
    const uniques = BUILDING_IDS.filter((id) => buildingDef(id).oncePerEmpire === true);
    expect(uniques.length).toBeGreaterThan(0);
    for (const id of uniques) {
      const entry = everyEntry().find((row) => row.id === `building:${id}`);
      if (entry === undefined) continue; // the Opus and the great works shelve elsewhere
      const prose = entry.clauses.map((clause) => clause.text).join(' ');
      // One bullet since the user's comment of 2026-11-21: the limit, then the loss.
      expect(prose, id).toContain('can build only one');
    }
  });

  it('says which end of a trade route is read and which end is paid', () => {
    // The one sentence on this page that reads just as plausibly backwards, and
    // it *was* backwards until the user's reversal of 2026-08-27 (`trade.ts`,
    // `explainRouteYield`): the **origin's** buildings set the food and the
    // production, and the **destination** banks them. Pinned on the shape of the
    // claim rather than on the whole sentence, so the wording may be improved
    // and the direction may not be silently flipped back.
    const routes = everyEntry().find((entry) => entry.id === 'trade:routes');
    const prose = routes!.clauses.map((clause) => clause.text).join(' ');
    expect(prose).toContain('pays the city it goes to');
    expect(prose).toContain('depends on the buildings in the city it came from');
    // And the gold line is the one that is not read off either end alone.
    expect(prose).toContain('across the two cities together');
  });

  /**
   * The verb, in one wording everywhere (the user's ruling, 2026-08-28; re-aimed
   * by the ruling of 2026-09-09).
   *
   * Four surfaces say how a route is opened — the caravan's own entry, the Trade
   * concept, the trade shelf's lead paragraph and the help card in
   * `index.html` — and each time the gesture has changed, some of them have been
   * left describing a mode on the board that no longer exists. Since batch R1 a
   * route is **hired with gold on the Trade screen** and the caravan comes with
   * it; `Start route` survives only for a wagon already standing. Pinned on the
   * nouns the gesture *is* rather than on whole sentences, so the prose may be
   * improved and the mechanism may not silently drift back.
   */
  it('describes the one way a route is opened, in the same words on every shelf', () => {
    const written = everyEntry()
      .filter((entry) => entry.written === true)
      .map((entry) => entry.clauses.map((clause) => clause.text).join(' '));
    const concept = written.find((prose) => prose.includes('Once you have researched [[tech:currency|'))!;
    expect(concept).toContain('hire trade routes with gold on the Trade screen');
    expect(concept).toContain('caravan appears in the origin city');
    // The page links the unit and the technology it names.
    expect(concept).toContain('[[unit:trader|');
    expect(concept).toContain('[[tech:currency|');

    // The caravan's own roster entry, generated off `UnitDef.routeOnly` and
    // `UnitDef.trades`.
    const trader = everyEntry().find((entry) => entry.id === 'unit:trader')!;
    const roster = trader.clauses.map((clause) => clause.text).join(' ');
    expect(roster).toContain('not built and not bought');
    expect(roster).toContain('Trade screen');

    // And nothing anywhere still describes a deleted mode or a retired verb.
    // **Start route left the interface with batch R2** (the ruling of
    // 2026-09-09: *"trade routes should be entirely sent/managed on the trade
    // route screen"*) — the unit sheet's route buttons are one link now, so a
    // shelf still telling a player to select a caravan and choose Start route
    // would be describing a button that is not there. The command survives in
    // the reducer for a save and for the bot's re-send; nothing prints it.
    for (const prose of written) {
      expect(prose).not.toContain('Send Caravan');
      expect(prose).not.toContain('send it from one of your cities');
      expect(prose).not.toContain('you can build a trader');
      expect(prose).not.toContain('Start route');
    }
    expect(roster).not.toContain('Start route');
  });

  it('says the capacity refusal in the user’s own sentence', () => {
    // The one line the interface does not take from the reducer, and the
    // Compendium is a fourth surface that would otherwise word it a fifth way.
    const concept = everyEntry()
      .filter((entry) => entry.written === true)
      .map((entry) => entry.clauses.map((clause) => clause.text).join(' '))
      // The page names the buildings that give slots as links, and leaves the
      // number to their entries (rules pages rewrite, 2026-11-21).
      .find((prose) => prose.includes('[[building:market|') && prose.includes('[[building:lighthouse|'))!;
    expect(concept).toContain('Not enough trade route capacity');
  });

  it('names a card-taught rite’s teacher through the simulation’s own reading', () => {
    // Batch UX8b: the shelf used to walk the Orders and read their clauses
    // itself. Which Order teaches a rite is `riteTeachingCard`'s answer, the one
    // the faith screen and the city screen print too.
    const opening = sourceOf('compendium.ts');
    const at = opening.indexOf('function riteOpening(');
    const body = opening.slice(at, opening.indexOf('\n}\n', at));
    expect(body).toContain('riteTeachingCard(id)');
    expect(body).not.toContain('grantsAbility');
    expect(body).not.toContain('ORDER_IDS');
  });

  /** A rite's entry on its shelf. */
  function riteEntryOf(id: string): CompendiumEntry {
    const found = everyEntry().find((entry) => entry.id === compendiumId('rite', id));
    expect(found, id).toBeDefined();
    return found!;
  }

  it('says a rite’s duration once, in a row, with one turn said as one turn', () => {
    // The shelf printed "Kept for 10 turns" as a clause and "10 turns" in its
    // Duration row; the row is the one statement now (batch UX8b).
    for (const id of RITE_IDS) {
      const entry = riteEntryOf(id);
      for (const clause of entry.clauses) {
        expect(clause.text, id).not.toMatch(/^Kept for /);
      }
      const duration = riteDef(id).duration;
      const row = entry.rows.find((line) => line.label === 'Duration');
      if (duration === undefined) {
        expect(row, id).toBeUndefined();
        continue;
      }
      expect(row?.figures, id).toMatch(duration === 1 ? / turn$/ : / turns$/);
    }
    const votive = riteEntryOf('votiveOffering').rows.find((line) => line.label === 'Duration');
    expect(votive?.figures).toBe('10 turns');
  });

  it('says who performs a rite as the reducer allows it, with no chapel needed', () => {
    for (const id of RITE_IDS) {
      const performedBy = riteEntryOf(id).rows.find(
        (line) => line.label === 'Performed by',
      )?.figures;
      expect(performedBy, id).toBeDefined();
      expect(performedBy, id).not.toContain('chapel');
      const def = riteDef(id);
      if (def.retired === true) expect(performedBy, id).toBe('nobody — withdrawn');
      else if (def.atOnce !== undefined) expect(performedBy, id).toBe('any of your cities');
      else expect(performedBy, id).toBe('any of your cities, or all of them at once by the great rite');
    }
  });

  it('says which ground a hills waiver forgives, from the row’s own side', () => {
    // Batch R6. The waiver clause used to open "Hills are allowed where the hex
    // …" for every row, which was written from the farm's side: the farm wants
    // flat ground, so the waiver buys it a hillside. The mine wants hills, so
    // the same waiver buys it flat ground, and the fixed opening printed the
    // sentence backwards for it. The opening is read off `requiresHills` now.
    const clausesOf = (name: string) =>
      everyEntry()
        .find((entry) => entry.name === name)!
        .clauses.map((clause) => clause.text);
    expect(clausesOf('Mine')).toContain(
      'Flat ground is allowed where the hex carries a resource this improvement gives access to.',
    );
    expect(clausesOf('Farm')).toContain(
      'Hills are allowed where the hex is beside fresh water or carries a resource this ' +
        'improvement gives access to.',
    );
  });

  it('describes a defender’s edge as points, never a percentage, and names siege', () => {
    // Combat moved to flat points (2026-08-28); the Compendium's own words for
    // it must never regress to "%", and the written-shelf rule (below) already
    // forbids a digit outright.
    const combat = CONCEPT_ENTRIES.find((entry) => entry.id === 'concept:combat')!;
    const prose = combat.clauses.map((clause) => clause.text).join(' ');
    expect(prose).not.toContain('%');
    expect(prose).toContain('Hills and forests add to a defender');
    expect(prose).toContain('fortifying adds a fixed amount from the first turn');
    // The order of 2026-11-21, said without a number (hard rule 7).
    expect(prose).toContain('can fortify until healed');
    // Plain fortify wakes for an enemy (the ruling before the beta, 2026-11-21).
    expect(prose).toContain('asks for orders again when an enemy comes into its sight');
    // The river crossing is a fixed amount since 2026-11-21, and the words say
    // so without a number (hard rule 7).
    expect(prose).toContain('attacks across a river loses a fixed amount of strength');
    expect(prose).toContain('the best unit its owner could build');
    expect(prose).toContain('under siege');
    expect(prose).toContain('only an attack can capture it');
  });

  it('states the zone of control as a toll and the general’s aura as a bonus', () => {
    // The user's 2026-08-28 rulings, in the two sentences a player reads. The
    // zone of control stopped ending a unit's movement and became a price, and
    // the Compendium must not keep describing the rule it replaced.
    const combat = CONCEPT_ENTRIES.find((entry) => entry.id === 'concept:combat')!;
    const prose = combat.clauses.map((clause) => clause.text).join(' ');
    expect(prose).toContain(
      'moving from one hex next to an enemy to another hex next to the same enemy costs one extra movement point',
    );
    expect(prose).not.toContain('ends your movement');
    // And the general: what it does, that it is passive, and its two limits.
    expect(prose).toContain('great general');
    expect(prose).toContain('left standing on the map');
    expect(prose).toContain('does not stack with a second general');
  });
});

/**
 * **The card and the book say the same words** (the playtest notes, 2026-09-03),
 * and since batch L1 they say a **rule** rather than a paragraph.
 *
 * The user's first complaint was that a node's effects were unreadable — "I'm
 * having trouble understanding what the effects are and I designed the
 * technologies" — and the answer then was to prefer the row's hand-written
 * `note`. The second complaint (2026-09-08, `docs/audit/legibility.md` §2) was
 * that a note has **no numbers in it**, because hard rule 7 forbids them in
 * prose: *"every city joined to your capital pays one more gold"* is a sentence
 * where a player wanted a figure. So the face is the generated rules again, the
 * note moved under them in the book, and a node whose rules run past the bar
 * prints one **named rule** into the Rules shelf.
 *
 * What makes any of it a fix rather than a second wording is unchanged: both
 * surfaces read one function, which is what this block holds.
 */
describe('a technology says its rules once', () => {
  /** Every node that carries rules at all — the only ones with a clause here. */
  function ruleNodes(): TechId[] {
    return TECH_IDS.filter((id) => (techDef(id).effects ?? []).length > 0);
  }

  it('prints the generated rules, one to a clause, with their figures in them', () => {
    const nodes = ruleNodes();
    expect(nodes.length, 'the sweep is not vacuous').toBeGreaterThan(0);
    let numbered = 0;
    for (const id of nodes) {
      const said = techRuleClauses(id);
      expect(said.length, id).toBeGreaterThan(0);
      // A node under the bar prints its own rules; one over it prints exactly
      // one clause, and that clause is the named rule's keyword ref.
      if (techRuleIsNamed(id)) {
        expect(said, id).toEqual([`[[rule:${id}|${techRuleName(id)}]]`]);
        continue;
      }
      expect(said, id).toEqual(techRuleFullClauses(id));
      // The note is no longer the face: a node that has both prints the rules,
      // and they are not the paragraph.
      const note = techDef(id).note;
      if (note !== undefined) expect(said.join(' '), id).not.toBe(note.trim());
      if (/\d/.test(said.join(' '))) numbered += 1;
    }
    // The whole point of the reversal: most of these faces now carry a figure,
    // which a note by hard rule 7 never could.
    expect(numbered).toBeGreaterThan(nodes.length / 2);
  });

  it('lays those clauses out one to a line on the shelf', () => {
    const entries = shelf('tech').entries;
    for (const id of ruleNodes()) {
      const entry = entries.find((row) => row.id === compendiumId('tech', id));
      expect(entry, id).toBeDefined();
      const texts = entry!.clauses.map((clause) => clause.text);
      // The book carries each of the card's lines as its own clause rather than
      // joining them into a paragraph — the same shape, so a reader moving from
      // the hover card to the shelf is reading the identical sentences.
      for (const clause of techRuleClauses(id)) {
        expect(texts, `${id}: ${clause}`).toContain(clause);
      }
    }
  });

  it('keeps the row’s paragraph, under the rules, on every node that has one', () => {
    const entries = shelf('tech').entries;
    for (const id of TECH_IDS) {
      const note = techDef(id).note;
      if (note === undefined) continue;
      const entry = entries.find((row) => row.id === compendiumId('tech', id))!;
      const prose = entry.clauses.filter((clause) => clause.note === true);
      // Every sentence of the note is a clause of its own, and nothing has been
      // added to it or taken away: the join is the note back again.
      expect(prose.map((clause) => clause.text).join(' '), id).toBe(note.trim());
      // And it stands **under** the rules, never in front of them.
      const first = entry.clauses.findIndex((clause) => clause.note === true);
      expect(first, id).toBe(entry.clauses.length - prose.length);
    }
  });

  it('gives a name and a page to every node whose rules run past the bar', () => {
    const named = techsWithNamedRules(TECH_IDS);
    // The bar is a decision this suite holds rather than a threshold that drifts
    // with the wording, so the roster is pinned by name and moves only when a
    // row's rules do. The user's tree pass of 2026-09-10 moved three of them:
    // **Satrapies** lost its free roads and its deferred half and fits on its
    // own card again, while **Daughter Cities** gained the caravan's grain and
    // **The Silk Road** — the new node — carries three clauses on its own.
    // Batch TT1 (`docs/flags.md` (iiiiiii)) cut most of the tree's passive rules,
    // and every node that keeps one fits on its own card, so the roster is empty.
    // The bar, the shelf and this test stay for the next node that runs past it.
    expect(named).toEqual([]);
    const entries = shelf('rule').entries;
    for (const id of named) {
      const entry = entries.find((row) => row.id === compendiumId('rule', id));
      expect(entry, id).toBeDefined();
      expect(entry!.name, id).toBe(techRuleName(id));
      // The page carries the **whole** rule — every clause the node card could
      // not fit — and names the technology it comes from.
      const texts = entry!.clauses.map((clause) => clause.text);
      for (const clause of techRuleFullClauses(id)) expect(texts, id).toContain(clause);
      expect(
        entry!.rows.map((one) => one.figures),
        id,
      ).toContain(techDef(id).name);
    }
    // A node under the bar has no page of its own: the rule is on the node.
    expect(entries.filter((entry) => entry.id !== `rule:${SHELF_INTRO_KEY}`)).toHaveLength(
      named.length,
    );
  });

  it('has a written note for every node that carries rules', () => {
    // The rules print with or without one, but a paragraph is what says *why* —
    // so a row landing here is one somebody owes, and the list is how that stays
    // visible instead of being found in play.
    expect(techsAwaitingRuleNotes(TECH_IDS)).toEqual([]);
  });
});

/**
 * **What later technologies do for a building, told on the building's shelf.**
 *
 * The other half of the same playtest ruling: the star chart stopped printing
 * "Buildings pay new ground" — a fact about a granary filed under a technology —
 * and this is where that information went instead.
 */
describe('a building carries its own later gifts', () => {
  it('names the technology and says what it changes', () => {
    // Re-aimed 2026-09-04 (the renewals axe). This used to sweep two shapes and
    // the renewals were the half with rows in it: a granary's shelf had to name
    // The Wheel. Those rows are struck and the field with them, so what is left
    // to sweep is the **tech-gated tile line** — live, and fed by nothing today,
    // which is why the count below is not asserted to be non-zero. The pin that
    // does bite is the second one: no row carries a renewal any more, so a shelf
    // cannot promise growth the simulation will not pay.
    const entries = [...shelf('building').entries, ...shelf('wonder').entries];
    for (const id of BUILDING_IDS) {
      expect(Object.keys(buildingDef(id)), id).not.toContain('upgrades');
      const gated = (buildingDef(id).tileYields ?? []).filter(
        (line) => line.requiresTech !== undefined,
      );
      if (gated.length === 0) continue;
      const entry = entries.find(
        (row) => row.id === compendiumId(isWonder(id) ? 'wonder' : 'building', id),
      );
      expect(entry, id).toBeDefined();
      const said = entry!.clauses.map((clause) => clause.text).join(' ');
      for (const line of gated) {
        expect(said, `${id} ← ${line.requiresTech!}`).toContain(techDef(line.requiresTech!).name);
      }
    }
  });

  it('states an ungated tile line too, naming the hexes it lands on', () => {
    // The Lighthouse's food on water was a sentence in its `note` and a number
    // in the simulation with nothing joining them — no technology hands it over,
    // so `techGifts` never saw it. Now the shelf says the figure and says which
    // ground, in the card describer\u2019s own words for that condition.
    const entry = shelf('building').entries.find(
      (row) => row.id === compendiumId('building', 'lighthouse'),
    );
    expect(entry).toBeDefined();
    const said = entry!.clauses.map((clause) => clause.text).join(' ');
    expect(said).toContain('water hex');
  });

  // The later-gift clauses come from an index built once per page rather than
  // from a walk of the whole tree per building (browser audit 2026-10-06,
  // finding 5). The index must keep the walk's answer: one clause per gift,
  // named by its technology, in the tree's own order.
  it('lists the technologies that later improve a building in tree order, once each', () => {
    for (const id of BUILDING_IDS) {
      if (buildingDef(id).retired === true) continue;
      const expected: string[] = [];
      for (const tech of TECH_IDS) {
        for (const gift of techGifts(tech)) {
          if (gift.kind === 'buildingTileYield' && gift.id === id) {
            expected.push(`${techDef(tech).name}: `);
          }
        }
      }
      const entry = everyEntry().find(
        (row) => row.id === compendiumId(isWonder(id) ? 'wonder' : 'building', id),
      );
      const listed = entry!.clauses
        .map((clause) => expected.find((prefix) => clause.text.startsWith(prefix)))
        .filter((prefix) => prefix !== undefined);
      expect(listed, id).toEqual(expected);
    }
  });

  it('gives the same book on a second generation', () => {
    expect(compendiumSections()).toEqual(BOOK);
  });

  /**
   * **The shelf and the card face read one describer** (the playthrough note of
   * 2026-09-05). A charter's own face now prints the description of the building
   * it opens, and the only way that sentence and this page cannot drift is for
   * both to be `describeBuildingRow` — so this page's clauses *lead* with it, and
   * what the page adds after are its own notes and gates.
   */
  it('leads a building’s clauses with the simulation’s reading of the row', () => {
    for (const id of BUILDING_IDS) {
      // A withdrawn row has no page at all (batch D) — the claim is about the
      // pages that exist.
      if (buildingDef(id).retired === true) continue;
      const entry = everyEntry().find(
        (row) => row.id === compendiumId(isWonder(id) ? 'wonder' : 'building', id),
      );
      expect(entry, id).toBeDefined();
      const row = describeBuildingRow(id);
      expect(
        entry!.clauses.slice(0, row.length).map((clause) => stripRefs(clause.text)),
        id,
      ).toEqual(row.map((clause) => stripRefs(clause.text)));
    }
  });
});

/**
 * **Every entry names what opens it, as a link** (the user, 2026-09-16,
 * `docs/flags.md` (gggggg), C1): *"please revise the compendium to include which
 * technology unlocks a given building/unit/wonder etc"*.
 *
 * The claims worth pinning are the ones whose failure is a *lie on the page*:
 * a row that says nothing about how one comes by it (the old "Unlocked by" row
 * was dropped outright for a row no node named), a row that names a node other
 * than the one the queue actually waits on, a tech entry that promises a
 * granary its own page does not credit to that node, a charter building that
 * says "a card" where the card has a name, a unique that forgets its figure.
 * Every sweep here iterates the tables — never a sample — and the reverse
 * reading the page uses is the same one the gate uses (`gatingTech`, plus the
 * world's door for the Opus), so the pin is that the book agrees with the
 * simulation about which door each row waits behind.
 */
describe('what opens a thing', () => {
  const ROW_SHELVES: readonly CompendiumSectionId[] = [
    'unit',
    'building',
    'wonder',
    'improvement',
    'rite',
  ];
  const TECH_MARK = /\[\[tech:([A-Za-z0-9_]+)\|/g;

  function isOpening(text: string): boolean {
    return OPENING_WORDS.some((word) => text.startsWith(word));
  }

  /** The one opening line of an entry — asserted to be exactly one. */
  function openingOf(entry: CompendiumEntry): string {
    const lines = entry.clauses.filter((clause) => isOpening(clause.text));
    expect(lines, `${entry.id} carries exactly one opening line`).toHaveLength(1);
    return lines[0]!.text;
  }

  function entryOf(id: string): CompendiumEntry {
    const found = everyEntry().find((entry) => entry.id === id);
    expect(found, id).toBeDefined();
    return found!;
  }

  /** The technologies an opening line links, by id. */
  function techsNamed(text: string): string[] {
    return [...text.matchAll(new RegExp(TECH_MARK.source, 'g'))].map((found) => found[1]!);
  }

  /**
   * What an opening line links for this gate: the node itself. Since
   * Scientific batch S12 a charter technology has a page too, so it is linked
   * like any other node.
   */
  function linkedGate(gate: TechId | null | undefined): TechId[] {
    if (gate === null || gate === undefined) return [];
    return [gate];
  }

  /**
   * The technologies that open a building early through an `unlocksBuilding`
   * effect (Scientific batch S5: Surveying opens the Aqueduct before
   * Engineering). The opening line names them after the tree's own node.
   */
  function earlyOpeners(building: string): TechId[] {
    return ALL_TECH_IDS.filter((tech) =>
      (techDef(tech).effects ?? []).some(
        (effect) => effect.kind === 'unlocksBuilding' && effect.building === building,
      ),
    );
  }

  /**
   * The technologies that open a unit early through an `unlocksUnit` effect
   * (Devotion batch DV2: Scholasticism opens the Apostle before Theology).
   * `earlyOpeners`' twin for the roster.
   */
  function earlyUnitOpeners(unit: string): TechId[] {
    return ALL_TECH_IDS.filter((tech) =>
      (techDef(tech).effects ?? []).some((effect) => effect.kind === 'unlocksUnit' && effect.unit === unit),
    );
  }

  /** The shelf a building row is filed on. */
  function buildingEntryId(id: string): string {
    return compendiumId(isWonder(id as never) ? 'wonder' : 'building', id);
  }

  it('carries exactly one opening line on every unit, building, wonder, improvement and rite', () => {
    let counted = 0;
    for (const shelfId of ROW_SHELVES) {
      for (const entry of shelf(shelfId).entries) {
        if (entry.written === true) continue;
        const line = openingOf(entry);
        // A rule, not a footnote: the line is neither struck nor italic, so it
        // reads with the same weight as the row's own description.
        const clause = entry.clauses.find((one) => one.text === line)!;
        expect(clause.note, entry.id).not.toBe(true);
        expect(clause.deferred, entry.id).not.toBe(true);
        counted += 1;
      }
    }
    expect(counted).toBeGreaterThan(100);
    // And the "Unlocked by" row is gone from the figures — the fact moved, it
    // was not duplicated.
    for (const shelfId of ROW_SHELVES) {
      for (const entry of shelf(shelfId).entries) {
        expect(entry.rows.map((row) => row.label), entry.id).not.toContain('Unlocked by');
      }
    }
  });

  it('keeps the University reachable through Education after its early card retires', () => {
    const entry = entryOf(buildingEntryId('university'));
    expect(openingOf(entry)).toContain('[[tech:education|');
    expect(openingOf(entry)).not.toContain('withdrawn');
  });

  it('names the gate’s own node and no other, for every row — the mirror, read back', () => {
    // The reverse reading the page uses is the gate's (`gatingTech`, the tree's
    // `unlocks` inverted), with the world's door counted as the Opus's node the
    // way the cost fold counts it (`buildingCostColumn`, `cities.ts`). A row
    // the tree names links exactly that node; a row it does not name links
    // none — a figure's row aside, which links its own improvement gate.
    for (const id of UNIT_TYPE_IDS) {
      const line = openingOf(entryOf(compendiumId('unit', id)));
      if (unitDef(id).retired === true) {
        expect(line, id).toMatch(/^Withdrawn: /);
        continue;
      }
      const gate = gatingTech('unit', id);
      expect(techsNamed(line), id).toEqual([...linkedGate(gate), ...earlyUnitOpeners(id)]);
    }
    for (const id of BUILDING_IDS) {
      const def = buildingDef(id);
      if (def.retired === true) continue;
      const line = openingOf(entryOf(buildingEntryId(id)));
      const gate = gatingTech('building', id) ?? def.worldUnlockTech ?? null;
      expect(techsNamed(line), id).toEqual([...linkedGate(gate), ...earlyOpeners(id)]);
      if (gate !== null) expect(line, id).toContain(techDef(gate).name);
    }
    for (const id of IMPROVEMENT_IDS) {
      const line = openingOf(entryOf(compendiumId('improvement', id)));
      const gate = improvementDef(id).requiresTech;
      expect(techsNamed(line), id).toEqual(linkedGate(gate));
      if (gate !== undefined) expect(line, id).toContain(techDef(gate).name);
    }
    for (const id of RITE_IDS) {
      const line = openingOf(entryOf(compendiumId('rite', id)));
      if (riteDef(id).retired === true) {
        expect(line, id).toMatch(/^Withdrawn: /);
        continue;
      }
      // A card-taught rite names its Order and no node.
      if (riteDef(id).byCard === true) {
        expect(techsNamed(line), id).toEqual([]);
        expect(line, id).toMatch(/^Unlocked by the Order \[\[order:/);
        continue;
      }
      const gate = (isAbilityId(id) ? ABILITY_TECH.get(id) : undefined) ?? riteDef(id).tech;
      expect(techsNamed(line), id).toEqual([gate]);
    }
  });

  it('agrees with every technology’s own list of what it hands over — the mirror, read forward', () => {
    // The tech entry's clauses are `techGifts`, and every gift that has a page
    // of its own must credit the node back. Walked over the whole tree, so a
    // node that quietly stopped opening a row — or a row that stopped crediting
    // it — fails here rather than in play.
    let credited = 0;
    for (const tech of TECH_IDS) {
      for (const gift of techGifts(tech)) {
        let target: string | null = null;
        if (gift.kind === 'unit') target = compendiumId('unit', gift.id);
        else if (gift.kind === 'building') target = buildingEntryId(gift.id);
        else if (gift.kind === 'improvement') target = compendiumId('improvement', gift.id);
        else if (gift.kind === 'ability' && (RITE_IDS as readonly string[]).includes(gift.id)) {
          target = compendiumId('rite', gift.id);
        }
        if (target === null) continue;
        expect(openingOf(entryOf(target)), `${tech} → ${target}`).toContain(`[[tech:${tech}|`);
        credited += 1;
      }
    }
    expect(credited).toBeGreaterThan(80);
  });

  it('names the card that opens a row no node names', () => {
    // The data's own walk, made here independently of the page's: every card
    // class that may carry `unlocksBuilding`/`unlocksUnit`, and the ref kind
    // its page is anchored under.
    const classes: readonly [readonly string[], string][] = [
      [ORDER_IDS, 'order'],
      [DOCTRINE_IDS, 'doctrine'],
      [ALL_BELIEF_IDS, 'belief'],
    ];
    let named = 0;
    for (const [ids, kind] of classes) {
      for (const card of ids) {
        const def = anyCardDef(card as never);
        if ((def as { retired?: boolean }).retired === true) continue;
        for (const effect of def.effects) {
          const target =
            effect.kind === 'unlocksBuilding'
              ? buildingEntryId(effect.building)
              : effect.kind === 'unlocksUnit'
                ? compendiumId('unit', effect.unit)
                : null;
          if (target === null) continue;
          const line = openingOf(entryOf(target));
          expect(line, `${card} → ${target}`).toContain(`[[${kind}:${card}|${def.name}]]`);
          // A row the tree also names is a card's way in early, and the line
          // credits both (Scientific batch S8, The Forward Plans' University).
          const gate =
            effect.kind === 'unlocksBuilding'
              ? gatingTech('building', effect.building)
              : effect.kind === 'unlocksUnit'
                ? gatingTech('unit', effect.unit)
                : null;
          expect(line, target).toContain(gate === null ? 'not by any technology' : 'or by researching');
          named += 1;
        }
      }
    }
    // **Re-cut for the decks rework** (D1a): every Order and Doctrine row is
    // retired, so the walk finds the beliefs' openings alone until D1b lands
    // the charters — the bar was ten while the old charters were live.
    expect(named).toBeGreaterThan(0);
    // A technology that opens a row early (Scientific batch S5: Surveying and
    // the Aqueduct) is named after the tree's own node, with its charter.
    let early = 0;
    for (const tech of ALL_TECH_IDS) {
      for (const effect of techDef(tech).effects ?? []) {
        if (effect.kind !== 'unlocksBuilding') continue;
        const line = openingOf(entryOf(buildingEntryId(effect.building)));
        expect(line, `${tech} → ${effect.building}`).toContain(`or earlier by researching [[tech:${tech}|`);
        if (techDef(tech).charter === true) expect(line, tech).toContain('[[order:');
        early += 1;
      }
    }
    expect(early).toBeGreaterThan(0);
    // And a row that declares a card opens it always says so — by name where
    // the walk finds one, and as "a card" where it does not — never "from the
    // start", which is the trap `isUnlocked` closes for exactly these rows.
    // A row a technology opens early (Scientific batch S5's Aqueduct) is
    // research, so its line starts "Unlocked by researching".
    const cardOpening =
      /^Unlocked by (the (Order|Doctrine|belief|consecration|leader) \[\[|a card|researching \[\[tech:)/;
    for (const id of BUILDING_IDS) {
      if (buildingDef(id).retired === true || buildingDef(id).unlockedByCard !== true) continue;
      expect(openingOf(entryOf(buildingEntryId(id))), id).toMatch(cardOpening);
    }
    for (const id of UNIT_TYPE_IDS) {
      if (unitDef(id).retired === true || unitDef(id).unlockedByCard !== true) continue;
      expect(openingOf(entryOf(compendiumId('unit', id))), id).toMatch(cardOpening);
    }
  });

  it('names a faith house’s belief first, and The House of Worship as its second door (batch DT15)', () => {
    const line = openingOf(entryOf(buildingEntryId('mosque')));
    expect(line).toMatch(/^Unlocked by the belief \[\[[a-z]+:minarets\|/);
    expect(line).toContain('not by any technology.');
    expect(line).toContain('[[doctrine:theHouseOfWorship|');
    expect(stripRefs(line)).toContain('The Doctrine The House of Worship also opens it in any devout city.');
    // The note about holding a Doctrine is about a row a Doctrine alone opens.
    const texts = JSON.stringify(entryOf(buildingEntryId('mosque')));
    expect(texts).not.toContain('once you hold that Doctrine');
  });

  it('names the figure on every unique, and calls a bench a bench', () => {
    // Every leader's own two rows credit the leader by keyword, in the sentence
    // `test/sim/leaders.test.ts` reads ("Unlocked for … alone"); a row no
    // leader's sheet names says nobody can build it, and credits no leader.
    // The sentence was shortened in the pass of 2026-11-21.
    const claimed = new Set<string>();
    for (const leader of LEADER_IDS) {
      const def = leaderDef(leader);
      const rows: [string, string][] = [[compendiumId('unit', def.unit), 'unit']];
      if (def.building !== undefined) rows.push([buildingEntryId(def.building), 'building']);
      if (def.improvement !== undefined) {
        rows.push([compendiumId('improvement', def.improvement), 'improvement']);
      }
      for (const [target, kind] of rows) {
        claimed.add(target);
        const line = openingOf(entryOf(target));
        expect(line, `${leader} → ${target}`).toContain(`[[leader:${leader}|${def.name}]]`);
        expect(line, target).toMatch(/^Unlocked for /);
        expect(line, `${target} (${kind})`).toContain(' alone, ');
      }
    }
    expect(claimed.size).toBe(LEADER_IDS.length * 2);
    for (const id of BUILDING_IDS) {
      if (buildingDef(id).retired === true || buildingDef(id).unlockedByLeader !== true) continue;
      if (claimed.has(buildingEntryId(id))) continue;
      expect(openingOf(entryOf(buildingEntryId(id))), id).toBe('Unlocked for no leader yet: nobody can build this.');
      expect(entryOf(buildingEntryId(id)).group, id).toBe('Not in the game');
    }
    for (const id of UNIT_TYPE_IDS) {
      if (unitDef(id).retired === true || unitDef(id).unlockedByLeader !== true) continue;
      if (claimed.has(compendiumId('unit', id))) continue;
      expect(openingOf(entryOf(compendiumId('unit', id))), id).toBe('Unlocked for no leader yet: nobody can build this.');
      expect(entryOf(compendiumId('unit', id)).group, id).toBe('Not in the game');
    }
  });

  it('keeps the world’s door beside the node on a row the world opens', () => {
    // The Opus: the opening line credits Alchemy and says whose research
    // counts (`worldUnlockTech`, Entry LVIII). The note that said it a second
    // time went in the pass of 2026-11-21.
    let doors = 0;
    for (const id of BUILDING_IDS) {
      const world = buildingDef(id).worldUnlockTech;
      if (world === undefined || buildingDef(id).retired === true) continue;
      const entry = entryOf(buildingEntryId(id));
      const line = openingOf(entry);
      expect(line, id).toContain(`[[tech:${world}|`);
      expect(line, id).toContain('whichever empire in the world');
      const again = entry.clauses.filter((clause) => clause.text.includes('in the world'));
      expect(again, `${id} says the world's door one time`).toHaveLength(1);
      doors += 1;
    }
    expect(doors).toBeGreaterThan(0);
  });

  it('says “from the start” exactly where the tree, the cards and the figures are all silent', () => {
    // The tree's silence means "buildable from turn one" (`isUnlocked`), and the
    // book says so — but only once every other door has been asked, in the
    // gate's own order, so a charter building or a relic never reads as free.
    let free = 0;
    for (const id of BUILDING_IDS) {
      const def = buildingDef(id);
      if (def.retired === true) continue;
      const silent =
        gatingTech('building', id) === null &&
        def.worldUnlockTech === undefined &&
        def.unlockedByCard !== true &&
        def.unlockedByLeader !== true &&
        def.placed !== true &&
        def.grantedOnly !== true &&
        // The Hall of Deeds: no technology reaches it, so nobody can build it.
        def.awaitsTech !== true;
      const line = openingOf(entryOf(buildingEntryId(id)));
      expect(line.includes('from the start'), `${id}: ${line}`).toBe(silent);
      if (silent) free += 1;
    }
    for (const id of UNIT_TYPE_IDS) {
      const def = unitDef(id);
      if (def.retired === true) continue;
      const silent =
        gatingTech('unit', id) === null &&
        def.unlockedByCard !== true &&
        def.unlockedByLeader !== true &&
        def.greatWork !== true &&
        def.awaitsTech !== true;
      const line = openingOf(entryOf(compendiumId('unit', id)));
      expect(line.includes('from the start'), `${id}: ${line}`).toBe(silent);
      if (silent) free += 1;
    }
    // No row is silent today: the one that was, the Hall of Deeds, is a row the
    // tree does not reach. The two loops above still hold the rule both ways.
    expect(free).toBeGreaterThanOrEqual(0);
  });

  it('points every keyword in the book at a page it has, and prints no raw mark once stripped', () => {
    // The sweep the keyword module promises (`keywords.test.ts`), held over the
    // whole book now that it names leaders and cards from the rows' own pages:
    // a `[[leader:…]]` mark is only a link if the Leaders shelf anchors that id.
    const mark = /\[\[([a-zA-Z]+):([A-Za-z0-9_]+)\|([^[\]|]*)\]\]/g;
    const ids = new Set(everyEntry().map((entry) => entry.id));
    const kinds = new Set<string>();
    for (const entry of everyEntry()) {
      // A row's figures may name a thing too ("Upgrades to", "Needs standing
      // here"), so the sweep reads the rows with the clauses.
      const printed = [...entry.clauses.map((clause) => clause.text), ...entry.rows.map((row) => row.figures)];
      for (const text of printed) {
        const clause = { text };
        expect(stripRefs(clause.text), entry.id).not.toContain('[[');
        expect(stripRefs(clause.text), entry.id).not.toContain(']]');
        for (const found of clause.text.matchAll(new RegExp(mark.source, 'g'))) {
          const target = `${found[1]}:${found[2]}`;
          expect(ids.has(target), `${entry.id} → ${target}`).toBe(true);
          expect(found[3]!.length, `${entry.id} → ${target}`).toBeGreaterThan(0);
          kinds.add(found[1]!);
        }
      }
    }
    // **Re-cut for the decks rework** (D1a, re-cut again at D1b and C3): a
    // card is linked from a page it opens, and every Order and Doctrine row was
    // retired until D1b landed the deck files — so each card kind is required
    // only while a live row of *that* kind can be linked at all. D1b filled the
    // six decks with Orders. C3 wrote the first deck Doctrine (The Steppe
    // Confederacy), which opens no building and no unit, so no page has a
    // reason to link it: a Doctrine is required here once a live one opens a
    // row.
    const opensARow = (effects: readonly { kind: string }[]): boolean =>
      effects.some((effect) => effect.kind === 'unlocksBuilding' || effect.kind === 'unlocksUnit');
    const cardKinds = [
      ...(ORDER_IDS.some((id) => orderIsDealt(id)) ? ['order'] : []),
      ...(DOCTRINE_IDS.some((id) => doctrineDef(id).retired !== true && opensARow(doctrineDef(id).effects))
        ? ['doctrine']
        : []),
    ];
    for (const kind of ['tech', 'leader', 'belief', ...cardKinds]) {
      expect(kinds, `the book links a ${kind}`).toContain(kind);
    }
  });
});

/**
 * **What the book says about a resource you spend** — batch R4, the Compendium
 * half of `docs/strategic-resources-proposal.md` §4's S5.
 *
 * Every entry is generated from the rows and the sim's own describers, so what
 * is covered here is not the wording of a figure but whether the two rules a
 * player cannot guess from an effect line are stated at all: that one copy is
 * enough for the empire bonus, and that everything past the first is spent.
 */
describe('a resource that is spent', () => {
  function resourcePage(id: string): CompendiumSection['entries'][number] {
    const found = everyEntry().find((row) => row.id === `resource:${id}`);
    if (!found) throw new Error(`no entry for ${id}`);
    return found;
  }

  it('prints the copies a seam rolls, on a strategic row and no other', () => {
    for (const id of RESOURCE_IDS) {
      const copies = resourceDef(id).copiesPerSource;
      const line = resourcePage(id).rows.find((row) => row.label === 'Copies per seam');
      if (copies === undefined) {
        expect(line, id).toBeUndefined();
        continue;
      }
      // The row's own range, read off the data — never a figure written here.
      expect(line?.figures, id).toBe(
        copies[0] === copies[1] ? `${copies[0]}` : `${copies[0]}–${copies[1]}`,
      );
    }
  });

  it('says one copy is enough for the bonus, wherever there is a bonus', () => {
    for (const id of RESOURCE_IDS) {
      const said = resourcePage(id).clauses.some((clause) =>
        /only a single improved copy/.test(clause.text),
      );
      expect(said, id).toBe(describeResourceSignature(id).length > 0);
    }
  });

  it('says a unit holds a copy, and that a strategic resource never crosses a table', () => {
    for (const id of RESOURCE_IDS) {
      const page = resourcePage(id);
      const strategic = resourceDef(id).kind === 'strategic';
      expect(
        page.clauses.some((clause) => /holds one copy for as long as it lives/.test(clause.text)),
        id,
      ).toBe(strategic);
      expect(
        page.clauses.some((clause) => /cannot be traded away/.test(clause.text)),
        id,
        // Asked of the simulation's own rule, so the sentence leaves the page
        // on the day a strategic resource can be traded.
      ).toBe(strategic && !isLendableResource(id as never));
    }
  });

  it('puts no number in any of those sentences (rule 7)', () => {
    for (const id of RESOURCE_IDS) {
      for (const clause of resourcePage(id).clauses) {
        if (!/single improved copy|holds one copy|cannot be traded away/.test(clause.text)) continue;
        expect(stripRefs(clause.text), id).not.toMatch(/\d/);
      }
    }
  });
});

/**
 * **What the book says about a unit that spends one.** The pair is the half a
 * sentence gets quietly wrong: a row that takes obsidian *or* copper must never
 * read as a row that wants both.
 */
describe('a unit that spends a copy', () => {
  it('names either resource as a choice, and links each to its own page', () => {
    let gated = 0;
    for (const id of UNIT_TYPE_IDS) {
      const wants = requiredResourcesOf(unitDef(id));
      if (wants.length === 0) continue;
      gated += 1;
      const page = everyEntry().find((row) => row.id === `unit:${id}`);
      // A row since the pass of 2026-11-21: the names, each a link.
      const clause = page?.rows.find((line) => line.label === 'Needs a copy of');
      expect(clause, id).toBeDefined();
      const text = clause!.figures;
      for (const resource of wants) {
        expect(text, id).toContain(`[[resource:${resource}|${resourceDef(resource).name}]]`);
      }
      if (wants.length > 1) {
        // The names are joined by "or" and never by "and" — a pair is a choice,
        // not a bill. Asked of the phrase itself, since the sentence around it
        // legitimately has an "and" in it.
        const names = wants.map((resource) => resourceDef(resource).name);
        expect(stripRefs(text), id).toContain(names.join(' or '));
        expect(stripRefs(text), id).not.toContain(names.join(' and '));
      }
    }
    expect(gated).toBeGreaterThan(0);
    // The rule that the copy is held, and that a queued unit holds one too, is
    // true of every such unit, so it is said one time on the shelf's lead page.
    const lead = SHELF_INTROS.unit!.clauses.map((clause) => clause.text).join(' ');
    expect(lead).toContain('holds the copy for as long as it lives');
    expect(lead).toContain('when you add it to a build queue');
  });
});
