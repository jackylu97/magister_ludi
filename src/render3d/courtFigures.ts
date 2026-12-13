import type { BufferGeometry } from 'three';
import { FAMILIES } from '../sim/greatPeopleData';
import { isNaval, UNIT_TYPE_IDS, unitDef } from '../sim/unitData';
// @ts-expect-error The geometry reader is shared with the Node asset scripts.
import { readGeometryBundle } from '../terrainStudy/geometryBundle.js';
import type { PaintedUnitModel } from './paintedUnits';

const version = 'court-1';
export const COURT_BUNDLE_URL = '/terrain-study/asset-bundle/' + version + '.bundle';
const names = UNIT_TYPE_IDS.flatMap(type => {
  if (isNaval(unitDef(type))) return [];
  return type === 'greatPerson' ? FAMILIES.map(family => 'greatPerson:' + family) : [type];
}).sort();

type Figure = Pick<PaintedUnitModel, 'height' | 'radius' | 'contacts' | 'yaw'>;

function readFigures(bytes: ArrayBuffer): Map<string, PaintedUnitModel> {
  const meshes: Map<string, BufferGeometry> = readGeometryBundle(bytes, names, version);
  const figures = new Map<string, PaintedUnitModel>();
  try {
    for (const [key, geometry] of meshes) {
      const piece = geometry.userData.piece as Figure | undefined;
      if (!piece?.contacts.length || !geometry.index || !geometry.hasAttribute('paintedOwner')) {
        throw new Error('Incomplete figure ' + key);
      }
      geometry.name = 'Court figure ' + key;
      geometry.userData.paintedUnitAsset = key;
      figures.set(key, { ...piece, geometry, trimmed: true });
    }
    return figures;
  } catch (error) {
    for (const geometry of meshes.values()) geometry.dispose();
    throw error;
  }
}

/** One download while the other board assets load. The kit owns the resulting meshes. */
export async function loadCourtFigures(): Promise<Map<string, PaintedUnitModel> | undefined> {
  try {
    const response = await fetch(COURT_BUNDLE_URL);
    if (!response.ok || !response.body) throw new Error('Court figures HTTP ' + response.status);
    const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
    return readFigures(await new Response(bytes).arrayBuffer());
  } catch (error) {
    // A stale asset or a browser without gzip streams can still play a saved game.
    console.warn('Using the original painted pieces because the court figures failed to load.', error);
    return undefined;
  }
}
