import { tileHex, wrappedDistance } from '../../src/sim/map';
import { MAPGEN_CONFIG } from '../../src/sim/mapgenData';
import { expect, it } from 'vitest';
import mapgenDoc from '../../docs/mapgen.md?raw';
import { LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import { generateMap } from '../../src/sim/mapgen';
import {
  landmassFacts,
  planStartPositionsFor,
  scoreStartSite,
  siteMeetsWants,
  startBiasCap,
  startSpacing,
  strategicGround,
} from '../../src/sim/startPositions';
import { CAST_SIZE, SWEEP_SEEDS, castFor } from './leaderCriteria';

it('seats the current roster and records how often each leader gets their preferred ground', () => {
  const seen = new Map(LEADER_IDS.map((id) => [id, { games: 0, preferred: 0 }]));
  for (let seed = 1; seed <= SWEEP_SEEDS; seed++) {
    const cast = castFor(seed);
    const map = generateMap(seed, 'standard', undefined, cast);
    const plan = planStartPositionsFor(map, cast);
    expect(cast).toHaveLength(CAST_SIZE);
    expect(plan.shortfall).toHaveLength(0);
    expect(plan.starts).toHaveLength(cast.length);
    const land = landmassFacts(map);
    const arms = strategicGround(map);
    const spacing = startSpacing(map);
    const cap = startBiasCap(map);
    for (let i = 0; i < plan.starts.length; i++) {
      for (let j = i + 1; j < plan.starts.length; j++) {
        expect(wrappedDistance(map, tileHex(plan.starts[i]!), tileHex(plan.starts[j]!)), `seed ${seed}`)
          .toBeGreaterThanOrEqual(MAPGEN_CONFIG.starts.minDistance);
      }
    }
    cast.forEach((seat, i) => {
      const id = seat.leader!;
      const counts = seen.get(id)!;
      counts.games += 1;
      const wants = leaderDef(id).startBias.wants;
      const reading = scoreStartSite(map, plan.starts[i]!, undefined, land, arms, { bias: leaderDef(id).startBias, cap });
      expect(reading.reject, `${seed}: ${id}`).toBeNull();
      expect(Math.abs(reading.entries.filter((line) => line.bias).reduce((sum, line) => sum + line.value, 0)))
        .toBeLessThanOrEqual(cap);
      if (!wants || siteMeetsWants(map, plan.starts[i]!, wants)) {
        counts.preferred += 1;
      } else {
        const available = map.tiles.some((tile) =>
          siteMeetsWants(map, tile, wants) &&
          plan.starts.every((other, j) => i === j || wrappedDistance(map, tileHex(tile), tileHex(other)) >= spacing) &&
          scoreStartSite(map, tile, undefined, land, arms).reject === null);
        expect(available, `seed ${seed}: ${id} could have received its preferred ground`).toBe(false);
      }
    });
  }
  const table = mapgenDoc.split('## Starting ground for the current leaders')[1]!.split('## ')[0]!;
  const expectedRows = [];
  for (const [id, counts] of seen) {
    const leader = leaderDef(id);
    expect(counts.games, id).toBe(SWEEP_SEEDS * CAST_SIZE / LEADER_IDS.length);
    if (leader.startBias.wants) expectedRows.push(`| ${leader.name} | ${counts.preferred} of ${counts.games} |`);
  }
  expect(table.split('\n').filter((line) => /^\|.* of \d+ \|$/.test(line))).toEqual(expectedRows);
}, 120_000);
