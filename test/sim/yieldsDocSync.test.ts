import { describe, expect, it } from 'vitest';

/**
 * **`docs/yields.md` ↔ the source** — the sync test the sequence of record
 * earns (CLAUDE.md: a doc table that mirrors data carries a sync test; the
 * `statecraftDocSync.test.ts` pattern, one system over).
 *
 * `docs/yields.md` states the order every yield is computed in, step by step.
 * That order is not written anywhere else — it is the *walk order of two
 * functions' bodies* — so a doc stating it is a doc that goes stale silently.
 * Two halves, and both read the source rather than a second copy of the claim:
 *
 *   1. **The steps appear in the source in the doc's order.** Each step names
 *      its anchor — the function the step *is* — and the anchors are searched
 *      for as calls (`name(`) in the concatenated bodies of the five functions
 *      the pipeline runs through, in pipeline order. A step moved in the code
 *      and not in the doc fails here, and so does a step moved in the doc.
 *   2. **Every `CardEffect` kind is classified.** Every kind in
 *      `statecraftData.ts` is in the doc's register table (it lands in a step)
 *      or in the doc's "moves a voice but not through this sequence" list, or
 *      in neither — and which of the three is *pinned here*, so a new kind has
 *      to say where it lands before the suite is green.
 *
 * Core tier, and it is a source-reading register test — always core (CLAUDE.md).
 */
describe('docs/yields.md mirrors the sequence the sim runs', () => {
  // Vite's raw import, the repo's source-reading pattern: the test runs in the
  // same loader as everything else and needs no node typings.
  const raw = <T>(files: Record<string, unknown>): T => Object.values(files)[0] as T;
  const DOC = raw<string>(
    import.meta.glob('../../docs/yields.md', { eager: true, query: '?raw', import: 'default' }),
  );
  /**
   * The town's file and the empire's, concatenated — the pipeline's own source.
   *
   * One string since batch E3b split `cities.ts` along the layers
   * (`src/sim/yields/{hex,town,empire,stages}.ts`, `docs/audit/evaluations.md`
   * §4b step 9). The claim below is unchanged and so is the reading: the five
   * function bodies are searched in pipeline order, and it does not matter to
   * that order which file each of them now lives in — only that they appear in
   * it once. Joined town-then-empire because that is the order the sequence
   * runs, which is also the order `collectYields` runs it.
   */
  const YIELDS = Object.entries(
    import.meta.glob(['../../src/sim/yields/town.ts', '../../src/sim/yields/empire.ts'], {
      eager: true,
      query: '?raw',
      import: 'default',
    }) as Record<string, string>,
  )
    .sort(([a], [b]) => (a.includes('town') ? -1 : b.includes('town') ? 1 : a < b ? -1 : 1))
    .map(([, text]) => text)
    .join('\n/* --- file --- */\n');
  const STATECRAFT_DATA = raw<string>(
    import.meta.glob('../../src/sim/statecraftData.ts', {
      eager: true,
      query: '?raw',
      import: 'default',
    }),
  );

  /** Every `| … |` row of the doc, as trimmed cells. Headings and rules dropped. */
  function docRows(from: string = DOC): string[][] {
    const rows: string[][] = [];
    for (const raw of from.split('\n')) {
      const cells = raw.split('|').map((cell) => cell.trim());
      if (cells.length < 4 || cells[0] !== '') continue;
      if (/^-+$/.test(cells[1] ?? '')) continue;
      rows.push(cells);
    }
    return rows;
  }

  /** The first `` `identifier` `` in a cell, or undefined. */
  function firstTicked(cell: string): string | undefined {
    return /`([A-Za-z][A-Za-z0-9]*)`/.exec(cell)?.[1];
  }

  /**
   * The doc's numbered steps, in the doc's own order: `[number, anchor]`.
   *
   * A step row is one whose first cell is a bare number — which is exactly the
   * two sequence tables and nothing else in the file.
   */
  function docSteps(): { step: number; anchor: string }[] {
    const steps: { step: number; anchor: string }[] = [];
    for (const cells of docRows()) {
      if (!/^\d+$/.test(cells[1] ?? '')) continue;
      const anchor = firstTicked(cells[2] ?? '');
      expect(anchor, `step ${cells[1]} names no anchor function`).toBeDefined();
      steps.push({ step: Number(cells[1]), anchor: anchor! });
    }
    return steps;
  }

  /**
   * One function's body, from its `export function name(` (or `function name(`)
   * to the first line that closes it at column zero.
   *
   * The signature is included and the docblock above it is not, which is what
   * makes a call inside a *comment* about a neighbouring function invisible
   * here — and the anchors are searched for as `name(` in any case.
   */
  function body(source: string, name: string): string {
    const start = source.search(new RegExp(`\\n(?:export )?function ${name}\\(`));
    expect(start, `${name} is not a function in the yields layer`).toBeGreaterThanOrEqual(0);
    const end = source.indexOf('\n}\n', start);
    expect(end, `${name} has no closing brace at column zero`).toBeGreaterThan(start);
    return source.slice(start, end);
  }

  /**
   * The pipeline as one text, in the order it runs: the town's list, the town's
   * multiplication, the empire's standing lines, the empire's own list, and the
   * phase that banks the fold.
   *
   * Concatenated rather than searched one at a time so that "in the doc's order"
   * is one monotone walk — which is the claim, and which a per-function search
   * could not make across a boundary.
   */
  function pipeline(): string {
    return [
      body(YIELDS, 'explainCity'),
      body(YIELDS, 'foldCityAllocation'),
      body(YIELDS, 'empireStandingLines'),
      body(YIELDS, 'explainEmpireLines'),
      body(YIELDS, 'collectYields'),
    ].join('\n/* --- */\n');
  }

  it('runs the fourteen town steps and the six empire steps in the doc’s order', () => {
    const steps = docSteps();
    // Twenty: fourteen for the town, six for the empire. Written down so that
    // a table quietly losing a row is a failure rather than a shorter pass. The
    // thirteenth town step is the unrest gate (batch WC1), which `foldCity`
    // asks after both stages, and the fourteenth is the food surplus moved
    // into production (Dominion batch D7), after the gate; the walk below holds
    // both after `applyStages` and before the empire's first step.
    expect(steps.map((entry) => entry.step)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );

    const text = pipeline();
    let previous = -1;
    let previousStep = '';
    for (const { step, anchor } of steps) {
      const at = text.indexOf(`${anchor}(`);
      expect(at, `step ${step}: the source never calls ${anchor}()`).toBeGreaterThanOrEqual(0);
      expect(
        at > previous,
        `step ${step} (${anchor}) is called before step ${previousStep} in the source — ` +
          'the doc and the pipeline disagree about the order',
      ).toBe(true);
      previous = at;
      previousStep = `${step}`;
    }
  });

  /**
   * **Step 13 has two gates** (Dominion batch D14, Circumvallation): the
   * unrest gate, then the siege on the Opus. The step's anchor is the first,
   * so the walk above checks only that one. This checks that the doc's step 13
   * names the second as well, and that `foldCity` calls the two in that order,
   * after the stages and before step 14.
   */
  it('runs the siege production gate after unrest', () => {
    const row = docRows().find((cells) => cells[1] === '13');
    expect(row, 'the doc has no step 13').toBeDefined();
    expect(row![2]).toContain('`explainOpusGate`');
    // Devotion batch DV7: the gate's second question, The Interdict, is in
    // the step's Reads cell beside the siege.
    expect(row![3]).toContain('`siegeProductionBlock`');
    expect(DOC).toContain('`workInterdict`');
    const fold = body(YIELDS, 'foldCityAllocation');
    const stages = fold.indexOf('applyStages(');
    const unrest = fold.indexOf('explainUnrestGate(');
    const opus = fold.indexOf('explainOpusGate(');
    const moved = fold.indexOf('explainSurplusMoved(');
    expect(stages).toBeGreaterThanOrEqual(0);
    expect(unrest).toBeGreaterThan(stages);
    expect(opus).toBeGreaterThan(unrest);
    expect(moved).toBeGreaterThan(opus);
  });

  /**
   * **Step 14 has a second line** (Devotion batch DV4, the Rite of the
   * Sabbath): the production a rite moves into culture. The step's anchor is
   * the surplus moved, so the walk above checks only that one. This checks
   * that the doc's step 14 names the second line, and that `foldCity` calls it
   * after the surplus moved and before the function returns, so a town keeping
   * the rite moves the food a card moved into production as well.
   */
  it('moves the production into culture as the second line of step 14', () => {
    const row = docRows().find((cells) => cells[1] === '14');
    expect(row, 'the doc has no step 14').toBeDefined();
    expect(row![2]).toContain('`explainProductionMoved`');
    expect(row![3]).toContain('`productionMoverFor`');
    // The Free Imperial Cities pays between the two.
    expect(row![3]).toContain('`explainSurplusBuilt`');
    const fold = body(YIELDS, 'foldCityAllocation');
    const surplus = fold.indexOf('explainSurplusMoved(');
    const built = fold.indexOf('explainSurplusBuilt(');
    expect(built).toBeGreaterThan(surplus);
    expect(fold.indexOf('explainProductionMoved(')).toBeGreaterThan(built);
    const production = fold.indexOf('explainProductionMoved(');
    expect(surplus).toBeGreaterThanOrEqual(0);
    expect(production).toBeGreaterThan(surplus);
    const work = fold.indexOf('explainGreatWorkContribution(');
    expect(work).toBeGreaterThan(production);
    expect(fold.indexOf('return { yields: total, work };')).toBeGreaterThan(work);
    expect(body(YIELDS, 'foldCity')).toContain('foldCityAllocation(');
  });

  /**
   * **Step 6 has a second half** (Commerce batch T3, The Return Leg): under
   * the `homeRoutesPayOrigin` rule, a copy of what each home route leaving the
   * town pays its destination. The step's anchor is the routes arriving, so
   * the walk above checks only that one. This checks that the doc's step 6
   * names the copy, that `explainCity` reads it after the routes arriving and
   * before the palace, and that the doc names the rule that pays it.
   *
   * The `rule` kind stays silent in the kind lists below, because a rule pays
   * nothing by its kind; the two rule ids that touch a voice inside the
   * sequence are pinned here by name instead.
   */
  it('reads The Return Leg’s copy inside step 6, after the routes arriving', () => {
    const row = docRows().find((cells) => cells[1] === '6');
    expect(row, 'the doc has no step 6').toBeDefined();
    // The Reads cell, beside the step's anchor.
    expect(row![3]).toContain('`cityReturnLegYields`');
    expect(row![3]).toContain('`homeRoutesPayOrigin`');
    const town = body(YIELDS, 'explainCity');
    const arriving = town.indexOf('cityRouteYields(');
    const copy = town.indexOf('cityReturnLegYields(');
    const palace = town.indexOf('explainPalaceYield(');
    expect(arriving).toBeGreaterThanOrEqual(0);
    expect(copy).toBeGreaterThan(arriving);
    expect(palace).toBeGreaterThan(copy);
    // The register's prose names both rules that touch a voice, each with its
    // step: the one that stops a voice and the one that pays one.
    const register = section('## The register — every kind that pays a yield');
    expect(register).toContain('`siegeProductionBlock`');
    // Devotion batch DV7: The Interdict stops the same voice at the same gate.
    expect(register).toContain('`workInterdict`');
    expect(register).toContain('`homeRoutesPayOrigin`');
    expect(register).toMatch(/pays a voice, and it pays at step 6/);
    // Batch DT11: Scutage's rule pays through copies of `pays` rows, and the
    // convention list says where they land.
    expect(register).toContain('`collectionPays`');
    const conventions = section('## Conventions a reader would not guess');
    expect(conventions).toContain('`collectionPays`');
    expect(conventions).toContain('steps 2, 3, 6, 16 and 18');
  });

  /**
   * **Step 18 has a second half** (batch DT15, The Apostolic Camera): what a seat's
   * follower beliefs pay in foreign towns. This checks that the doc's step 18 names
   * the rule and the list, that the empire's card fold reads that list, and that the
   * register's prose names the rule with its step.
   */
  it('reads The Apostolic Camera’s lines inside step 18', () => {
    const row = docRows().find((cells) => cells[1] === '18');
    expect(row, 'the doc has no step 18').toBeDefined();
    expect(row![3]).toContain('`followerBeliefsPayAbroad`');
    expect(row![3]).toContain('`explainFollowerLinesAbroad`');
    const register = section('## The register — every kind that pays a yield');
    expect(register).toContain('`followerBeliefsPayAbroad`');
    expect(register).toMatch(/pays at step 18/);
    const evaluator = Object.values(
      import.meta.glob('../../src/sim/statecraft/evaluator.ts', {
        eager: true,
        query: '?raw',
        import: 'default',
      }),
    )[0] as string;
    const start = evaluator.indexOf('export function explainCardEmpireYields(');
    const end = evaluator.indexOf('\n}\n', start);
    const fold = evaluator.slice(start, end);
    expect(fold).toContain("effect.rule !== 'followerBeliefsPayAbroad'");
    expect(fold).toContain('explainFollowerLinesAbroad(state, playerId)');
  });

  /**
   * The steps a kind's register row may name — the same twenty.
   */
  it('gives every register row a step that exists', () => {
    const steps = new Set(docSteps().map((entry) => String(entry.step)));
    for (const cells of registerRows()) {
      // Column 3 since batch E5: the table gained a `where · basis` column, so
      // that `pays` can carry one row per pair it is written in.
      const named = (cells[3] ?? '').split(',').map((part) => part.trim());
      expect(named.length, `${cells[1]} names no step`).toBeGreaterThan(0);
      for (const step of named) {
        expect(steps.has(step), `${cells[1]} names step ${step}, which the doc has no row for`)
          .toBe(true);
      }
    }
  });

  /**
   * The doc from one heading to the next `---` rule — how a table is held to
   * the section that owns it.
   *
   * Read by `registerRows` since batch E3b, when the doc gained a second table
   * whose first cell is a lone backticked name (the E3b rename table, "The
   * three verbs"). Filtering the whole file for that shape had quietly counted
   * `cityQuote` as an effect kind.
   */
  function section(heading: string): string {
    const start = DOC.indexOf(heading);
    expect(start, `the doc has no “${heading}”`).toBeGreaterThanOrEqual(0);
    const end = DOC.indexOf('\n---', start);
    return DOC.slice(start, end === -1 ? undefined : end);
  }

  /** The register table's rows: the ones whose first cell is a backticked kind. */
  function registerRows(): string[][] {
    const register = section('## The register — every kind that pays a yield');
    return docRows(register).filter((cells) => /^`[a-zA-Z]+`$/.test(cells[1] ?? ''));
  }

  /** The kinds the register table names, in the doc's order. Duplicates kept. */
  function registerKinds(): string[] {
    return registerRows().map((cells) => firstTicked(cells[1] ?? '')!);
  }

  /**
   * The `where · basis` cell of every `pays` row — the pairs the doc claims the
   * one shape is written in.
   *
   * Batch E5 folded eight kinds into one, so "which layer does this land in" is
   * no longer a question about a *name*: it is a question about the pair, and
   * this is the column that answers it.
   */
  function registerPairs(): string[] {
    return registerRows()
      .filter((cells) => firstTicked(cells[1] ?? '') === 'pays')
      .map((cells) => (cells[2] ?? '').replace(/\s*·\s*/, '/'));
  }

  /** The kinds named in the "moves a voice but not through this sequence" list. */
  function outsideKinds(): string[] {
    const heading = '### Kinds that move a voice but not through this sequence';
    const start = DOC.indexOf(heading);
    expect(start, 'the doc has no “outside the sequence” list').toBeGreaterThanOrEqual(0);
    const end = DOC.indexOf('\n---', start);
    const section = DOC.slice(start + heading.length, end === -1 ? undefined : end);
    // Only the run-on list of names, which is the one paragraph made of nothing
    // but backticked kinds separated by middots — the prose beneath it names
    // functions, not kinds, and must not be read as a classification.
    const names: string[] = [];
    for (const line of section.split('\n')) {
      if (line.trim() === '' || !/^[`·\s\w]+$/.test(line)) continue;
      for (const match of line.matchAll(/`([a-zA-Z]+)`/g)) names.push(match[1]!);
    }
    return names;
  }

  /**
   * **Every kind in the union, and which of the three buckets it is in.**
   *
   * `LANDS` is the sequence — every kind that pays one of the six voices through
   * `explainCity` or `explainEmpireLines`, and therefore every kind the doc's
   * register table must have a row for. `OUTSIDE` moves a voice by some other
   * road (an occasion, a bill, renown) and is named in the doc's second list.
   * `SILENT` moves no voice at all — a rule, a stat, a meter, a stamp, an
   * unlock, an offer — and must appear in **neither**, so the doc cannot
   * quietly grow a row for something that pays nothing.
   *
   * The three together are pinned against the source below: a shape added to
   * `statecraftData.ts` is in none of them, and the suite says so until somebody
   * decides which it is.
   */
  const LANDS = [
    // Batch E5: `tileYield`, `cityYields`, `countScaled`, `mirrorYield`,
    // `routeYield`, `yieldConversion`, `empireYields` and `rateConversion` were
    // eight names for one idea — *pay a voice* — and are one shape with two
    // dimensions now (`docs/audit/e5-yield-shape.md`). The kind lands in the
    // sequence; **which step** is a question about (`where`, `basis`), and the
    // pairs are their own register below.
    'pays',
    'cardYieldAmplifier',
    // Batch G1, the tier-26 governments: a rise beside each line a seated card
    // of one type prints, at that line's own step.
    'cardTypeAmplifier',
    'buildingYieldPercent',
    'percentYields',
    'productionBonus',
    // Dominion batch D7, The Laws of Lord Shang: a town's food surplus moved
    // into production, after the unrest gate (step 14).
    'surplusToProduction',
    // Devotion batch DV4, the Rite of the Sabbath: a town's production moved
    // into culture, after the surplus moved (step 14's second line).
    'productionToCulture',
  ];

  /**
   * **Every (`where`, `basis`) pair the one shape is written in**, and the doc
   * carries a register row for each — E5's replacement for the eight names.
   *
   * The evaluator's own arms are pinned against live rows by
   * `test/sim/statecraft.test.ts`; this pins that the *doc* names the same set,
   * so a pair that starts being written has to say which step it lands at.
   */
  const PAYS_PAIRS = [
    'hex/flat',
    // Batch DT13, The Hydraulic Empire and The Builder Kings: the count is asked
    // of the town working the hex, and the helpings multiply the bag.
    'hex/count',
    // The Book of Ingenious Devices: a share of the hex's science, paid again as production.
    'hex/share',
    'city/flat',
    'city/count',
    'capital/count',
    'city/mirror',
    'route/flat',
    // Batch GP2, Marco Polo: a caravan paid by the mile. The pair is the road's
    // own two steps and the helpings multiply the **bag**, which is the one
    // reading of a counted row that does not say its figure with `to`.
    'route/count',
    'city/share',
    'empire/flat',
    'empire/count',
    'empire/rate',
  ];

  const OUTSIDE = [
    'windfallRider',
    'periodic',
    'foundingRider',
    'offerRider',
    'purchaseRider',
    'routeRider',
    'upkeepRebate',
    'renown',
    'cityRenownPercent',
    // Batch L: a levy pays a town hammers once, through the production windfall.
    'levy',
    // Dominion batch D7, War Feeds Itself: a hex's yields at the end of a turn,
    // through `payWindfallGrants`.
    'harvest',
  ];

  const SILENT = [
    'authority',
    'cityStat',
    'combatLine',
    'conditionRule',
    'effectAmplifier',
    // It pays Great Work points, which are no yield of a town.
    'greatWorkBonus',
    // A door, not a yield (batch B1): a card opening an ability a technology
    // opens. Read by `hasAbility` alone.
    'happiness',
    'happinessTierBoost',
    'metaRule',
    'meterRule',
    'pantheonSlots',
    // Dominion batch D1: experience for units at the end of a turn. It pays no
    // voice; what a rank pays is a `windfallRider` on `rankEarned`.
    'drill',
    'pressure',
    'pressureRule',
    'rule',
    'rulePercent',
    'slotPosition',
    // Batch L3a: a chair at the council (The King's Friends). It pays no voice
    // at all — what a chair is worth is whatever Order the player puts in it —
    // so it sits here beside `offerRider`'s sibling rather than in the register.
    'slotRider',
    'unitStamp',
    'unitStat',
    'unlocksBuilding',
    // Batch B2: Holy Order's roster row. A *rule* from the day it was declared
    // (`isUnlocked` reads it), but it pays no yield, which is what this list is
    // about — `unlocksBuilding` sits here for the same reason.
    'unlocksUnit',
    // Expansionist batch E4. A work row a seated card opens and tended works
    // beyond the borders pay nothing themselves: the works they open pay on the
    // hex, through the improvement table. The two cadence shapes move a hex or a
    // citizen, which pays no voice.
    // Expansionist batch E9, Break the Sod's institution: a work counts as
    // older for the empire's cards. It pays no voice itself; the hex lines that
    // read a work's age pay at step 2.
    'workAge',
  ];

  /** Every `kind: '…'` discriminant declared in the union's shapes. */
  function sourceKinds(): string[] {
    const found = new Set<string>();
    for (const match of STATECRAFT_DATA.matchAll(/^\s*kind: '([a-zA-Z]+)';/gm)) {
      found.add(match[1]!);
    }
    return [...found].sort();
  }

  it('classifies every effect kind the union declares', () => {
    const classified = [...LANDS, ...OUTSIDE, ...SILENT].sort();
    // No kind in two buckets, and none forgotten.
    expect(new Set(classified).size).toBe(classified.length);
    expect(classified).toEqual(sourceKinds());
  });

  it('gives every yield-paying kind exactly one register row', () => {
    const rows = registerKinds();
    // **One row apiece, and `pays` is the one exception** (batch E5): a kind
    // named twice would be a kind whose layer is ambiguous, which is the thing
    // this table exists to settle — but the one shape's layer is decided by its
    // pair, so it carries one row per pair and the pairs are unique instead.
    const repeated = rows.filter((kind, at) => rows.indexOf(kind) !== at);
    expect(new Set(repeated), 'a kind other than pays is named twice').toEqual(
      new Set(repeated.length === 0 ? [] : ['pays']),
    );
    expect([...new Set(rows)].sort()).toEqual([...LANDS].sort());
  });

  it('gives every (where, basis) pair of the one shape its own register row', () => {
    const pairs = registerPairs();
    expect(new Set(pairs).size, 'a pair is named twice in the register').toBe(pairs.length);
    expect([...pairs].sort()).toEqual([...PAYS_PAIRS].sort());
  });

  it('names every other voice-moving kind in the list beside it', () => {
    const named = outsideKinds();
    expect(new Set(named).size, 'a kind is named twice outside the sequence').toBe(named.length);
    expect([...named].sort()).toEqual([...OUTSIDE].sort());
  });

  it('keeps the kinds that pay nothing out of both lists', () => {
    const listed = new Set([...registerKinds(), ...outsideKinds()]);
    for (const kind of SILENT) {
      expect(listed.has(kind), `${kind} pays no yield and is listed as if it did`).toBe(false);
    }
  });
});
