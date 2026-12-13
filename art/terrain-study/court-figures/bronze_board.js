// Art review only. Use the game's terrain, contact sampling, unit shader and camera.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createMap } from '../../../src/sim/map';
import { VIEW3D } from '../../../src/render3d/lookData';
import { createPaintedLook } from '../../../src/render3d/paintedLook.js';
import { buildPaintedBoard } from '../../../src/render3d/paintedBoard.js';
import { installPaintedSurface } from '../../../src/render3d/paintedSurface';
import { paintedUnitSupport } from '../../../src/render3d/paintedUnitPlacement';
import { PaintedUnitKit } from '../../../src/render3d/paintedUnits';
import { centre, surfaceHeight } from '../../../src/terrainStudy/surface.js';
import roster from '../../../data/leaders.json';

const firstAge = [
  ['worker', 6, 5, -14], ['spearman', 7, 5, -20], ['settler', 8, 5, -11],
  ['chariot', 6, 6, -57], ['warrior', 7, 6, -14], ['archer', 8, 6, 17], ['chariotArcher', 9, 6, -54],
];

const infantry = [
  ['warrior',6,4,-13], ['swordsman',7,4,-23], ['legionary',8,4,-17], ['longswordsman',9,4,-10],
  ['conscript',6,5,25], ['hypaspist',7,5,-16], ['eagleWarrior',8,5,-21], ['condottiere',9,5,-9],
  ['fireLance',6,6,-11], ['arquebusier',7,6,7], ['janissary',8,6,-14], ['companyGuard',9,6,-14],
];

function makeMap() {
  const map = createMap({width: 16, height: 12, seed: 281, terrain: 'grassland'});
  const rows = [
    'dddhddmmddhddddc', 'dhdddmhdddhdddcc', 'ddpmmdhhdddpdccs',
    'dpmdhhdppppgcccc', 'dpppppgppgggcccs', 'ppppffggpgfcccss',
    'ppfpgpggggggccss', 'gghfgfggpgfcccss', 'gffhgpgfgpcccsss',
    'ppfgffhggcccssss', 'pfmhhffgcccsssss', 'ppghfgpcccssssss',
  ];
  for (const tile of map.tiles) {
    const k = rows[tile.row][tile.col];
    tile.terrain = ({d:'desert', m:'mountain', p:'plains', h:'plains', c:'coast', s:'ocean'})[k] ?? 'grassland';
    tile.hills = k === 'h';
    tile.feature = k === 'f' ? 'forest' : 'none';
    tile.moisture = tile.row / map.height;
    tile.elevation = k === 'm' ? .94 : k === 'h' ? .61 : .21;
  }
  return map;
}

// Remap the study's tint channels to the two game inks. Preserve shaded
// linen folds and the baked hues of skin, hair, wood and other materials.
function prepare(geometry, yaw) {
  const {position: p, color, _tint: tint} = geometry.attributes;
  const owner = new Float32Array(p.count), uv = new Float32Array(2*p.count);
  const contacts = [[0, 0, 0]];
  const ink = new T.Color(roster.leaders.cleopatra.colors.primary);
  const shade = new T.Color();
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < .002) contacts.push([x,y,z]);
    uv[i*2] = (x + z*.37)*2;
    uv[i*2+1] = (y + z*.23)*2;
    const role = tint.getX(i);
    if (!role) continue;
    owner[i] = role === 3 ? 2 : 1;
    if (role === 2) {
      shade.fromBufferAttribute(color,i);
      color.setXYZ(i, shade.r/ink.r, shade.g/ink.g, shade.b/ink.b);
    } else color.setXYZ(i, 1,1,1);
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv,2));
  geometry.setAttribute('paintedOwner', new T.BufferAttribute(owner,1));
  geometry.setAttribute('paintedIdle', new T.BufferAttribute(new Float32Array(3*p.count),3));
  return {geometry, yaw, contacts, trimmed:true};
}

export async function photograph(save, study='bronze', compare=null) {
  const rank = study === 'infantry' ? infantry : firstAge;
  const map = makeMap(), scene = new T.Scene();
  const config = VIEW3D.camera;
  const camera = new T.OrthographicCamera(-4,4,2,-2,.1,600);
  const renderer = new T.WebGLRenderer({antialias:true, stencil:true, preserveDrawingBuffer:true});
  renderer.shadowMap.enabled = true;
  const look = await createPaintedLook(renderer, scene, camera, 'day');
  const board = buildPaintedBoard(map,look.assets,look.materials);
  scene.add(board.group);
  board.applyFog(map.tiles.map(() => 2));
  board.advanceReveal(1e7);
  // Reserve the display hexes so the foliage doesn't hide the plinths.
  board.reserveFootprints(new Map(rank.map(([,col,row]) => [row*map.width+col,.84])));
  scene.updateMatrixWorld(true);
  installPaintedSurface(map,board.renderMap,board.pickMeshes);
  const kit = new PaintedUnitKit(m => look.registerMaterial(m));
  const units = [];
  function repaint(leader) {
    const {primary, secondary} = roster.leaders[leader].colors;
    const bodyInk = new T.Color(primary).getHex(), trimInk = new T.Color(secondary).getHex();
    for (const {mesh,model} of units) mesh.material = kit.material(model,bodyInk,trimInk);
  }
  const loader = new GLTFLoader();
  const figures = await Promise.all(rank.map(([key]) => loader.loadAsync('./'+study+'/'+key+'.glb')));
  const warrior = figures[rank.findIndex(([key]) => key === 'warrior')];
  const scale = kit.resolve({type:'warrior'}).height / new T.Box3().setFromObject(warrior.scene).max.y;
  for (const [i, [, col, row, angle]] of rank.entries()) {
    const mesh = figures[i].scene.getObjectByProperty('isMesh',true);
    mesh.geometry.scale(scale,scale,scale);
    const model = prepare(mesh.geometry,T.MathUtils.degToRad(angle));
    const tile = board.renderMap.tiles[col + map.width * row];
    const {x,z} = centre(tile);
    const y = paintedUnitSupport(map, model, x, z, surfaceHeight(tile,0,0));
    units.push({mesh,model});
    mesh.position.set(x,y,z);
    mesh.rotation.y = model.yaw;
    mesh.layers.set(2);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const period = Math.sqrt(3)*map.width;
  look.fitShadows({minX:0, maxX:period, minZ:0, maxZ:map.height*1.5},period);
  look.setBakeDetail(active => board.setBakeDetail(active));
  const target = study === 'infantry' ? new T.Vector3(7.75*Math.sqrt(3),.65,7.5)
    : new T.Vector3(7.5*Math.sqrt(3),.65,8.25);
  const a = T.MathUtils.degToRad(config.elevation);
  camera.position.copy(target).add(new T.Vector3(0,Math.sin(a),Math.cos(a)).multiplyScalar(config.eyeDistance));
  camera.lookAt(target);
  const start = config.frustum - config.startZoom*(config.frustum-config.minFrustum);
  const views = [study === 'infantry' ? ['board',1920,1200,2.53] : ['board',1920,956,1.92],
    ['start',1760,990,start]];
  // Keep the starting view's pixels per hex for a compact silhouette check.
  if (study === 'infantry') views.push(['scale',620,376,start*376/990]);
  if (study === 'travellers') views.push(['scale',650,300,start*300/990]);
  for (const [name,w,h,r] of views) {
    repaint('cleopatra');
    camera.top = r;
    camera.bottom = -r;
    camera.right = r*w/h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    renderer.setSize(w,h);
    look.resize(w,h);
    const pixels = Math.sqrt(3)*h/(2*r);
    board.updateDetail(pixels,r);
    look.setContactDetail(pixels);
    scene.updateMatrixWorld(true);
    look.updateDynamicShadows(target,r,Math.max(camera.right,r/Math.sin(a)));
    look.render();
    await save(name,renderer.domElement);
    if (compare && name==='board') {
      repaint(compare);
      look.render();
      await save('alternate',renderer.domElement);
    }
  }
  look.dispose();
  kit.dispose();
  renderer.dispose();
}
