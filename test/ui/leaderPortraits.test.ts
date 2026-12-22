/** Check the files, portrait list and the cutouts shown in Diplomacy together. */
import { ShapeUtils, Vector2 } from 'three';
import { describe, expect, it } from 'vitest';

import { LEADER_IDS } from '../../src/sim/leaderData';
import { DIPLOMACY_PORTRAITS } from '../../src/ui/diplomacyPortraits';
import { LEADER_PORTRAITS, LEADER_PORTRAITS_PATH, leaderPortraitUrl } from '../../src/ui/leaderPortraits';
import { leaderPicture } from '../../src/ui/leaderSelect';

/** The JPEGs in the folder, by the glob's keys (the files are not read). */
const FILES = Object.keys(import.meta.glob('../../public/art/splash/leaders/*.jpg', { query: '?url' }))
  .map((path) => path.split('/').pop()!.slice(0, -'.jpg'.length))
  .sort();

describe('the leader portraits', () => {
  it('lists exactly the pictures in the folder', () => {
    expect([...LEADER_PORTRAITS].sort()).toEqual(FILES);
  });

  it('names each picture once, in order, and only a row the table knows', () => {
    expect(new Set(LEADER_PORTRAITS).size).toBe(LEADER_PORTRAITS.length);
    expect([...LEADER_PORTRAITS]).toEqual([...LEADER_PORTRAITS].sort());
    for (const id of LEADER_PORTRAITS) expect(LEADER_IDS as readonly string[]).toContain(id);
  });

  it('can cut out each leader’s own portrait for Diplomacy', () => {
    for (const id of LEADER_IDS) {
      expect(leaderPortraitUrl(id), id).toBe(LEADER_PORTRAITS_PATH + id + '.jpg');
      const { outline } = DIPLOMACY_PORTRAITS[id];
      expect(outline[0][1], id).toBe(outline[outline.length - 1][1]);
      const points = outline.map(([x, y]) => new Vector2(x, y));
      // A simple polygon with n corners gives n - 2 triangles on the painted face.
      expect(ShapeUtils.triangulateShape(points, []), id).toHaveLength(points.length - 2);
    }
  });

  it('loads them from the folder under public', () => {
    expect(LEADER_PORTRAITS_PATH).toBe('/art/splash/leaders/');
    expect(leaderPortraitUrl('nobodyAtAll')).toBeNull();
  });

  it('answers a portrait where one exists and the seat\'s charge elsewhere', () => {
    for (const id of LEADER_IDS) {
      const url = leaderPortraitUrl(id);
      expect(leaderPicture(id), id).toEqual(url === null ? { kind: 'charge' } : { kind: 'painted', url });
    }
  });
});
