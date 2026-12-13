import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {describeGeometryBundle,readGeometryBundle} from './geometryBundle.js';
import {indexGeometry} from './indexGeometry.js';
import {NORTH_STAR_ANIMAL_ASSETS} from './northStarAssets.js';

// The authored kit, in the order the bundle indexes it: the herds, the working
// buildings, the town's own houses, then the sites. Authored once in Blender and
// never touched at runtime, so — exactly as for the vegetation next door — every
// load used to re-parse twenty-eight GLBs, clone and de-index their meshes,
// transform the vertices into world space, bake each material's pigment into a
// colour attribute, project a UV, merge and weld. That is a pure function of the
// GLB bytes, so `scripts/terrain-study/build_settlement_bundle.mjs` runs it once
// and the renderer downloads what it is going to use. The authored files are
// still shipped and this module still knows how to prepare them, which is what a
// missing or out-of-date bundle falls back to.
export const SETTLEMENT_ASSET_NAMES=['horse','cattle','bison','deer','elephant','beaver','camel','house','temple',
 'mine','camp','quarry','fishing-boat','resource-shrub','city-house','city-loggia','civic-sanctum','city-spire','city-dome',
 'site-ruin-arch','site-ruin-column','site-ruin-fragment','site-hut','site-longhouse','site-antiquity','site-wreck',
 'site-raider-tent','site-watchtower'];
export const SETTLEMENT_BUNDLE_VERSION='settlements-2';
export const SETTLEMENT_BUNDLE_URL=`/terrain-study/asset-bundle/${SETTLEMENT_BUNDLE_VERSION}.bundle`;

/**
 * Expand one authored scene into the renderer's own attributes: the sculpt's
 * material masks baked down to a colour attribute, a world-projected UV, and
 * the whole multi-material asset welded into one indexed mesh so a herd or a
 * building costs a single instance. Disposes the GLB's own objects and every
 * temporary; only the returned geometry survives.
 */
export function bakeSettlementScene(scene,name){
 scene.updateMatrixWorld(true);
 const pieces=[];let geometry;
 try {
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();pieces.push(g);g.applyMatrix4(o.matrixWorld);
   const p=g.attributes.position,color=new Float32Array(p.count*3),uv=new Float32Array(p.count*2),pigment=o.material.color.clone();
   // A north-star animal's file carries, as a vertex colour, how each vertex moves when the animal idles: red for the
   // head and neck, green for the tail, blue on every vertex (`build_northstar_animals.py`). It becomes `herdMove`.
   const animal=NORTH_STAR_ANIMAL_ASSETS.includes(name),marks=animal?g.getAttribute('color'):null;
   // The reference horses are small, warm chestnut accents in the landscape.
   // Recolour coat and mane separately, retaining the sculpt's material masks.
   if(name==='horse'){
    if(o.material.name==='Chestnut coat')pigment.set('#bd713c');
    if(o.material.name==='Mane and hooves')pigment.set('#70503a');
   }
   for(let i=0;i<p.count;i++){
    color.set([pigment.r,pigment.g,pigment.b],i*3);uv[i*2]=(p.getX(i)+p.getZ(i)*.37)*2;uv[i*2+1]=(p.getY(i)+p.getZ(i)*.23)*2;
   }
   for(const key of Object.keys(g.attributes))if(!['position','normal'].includes(key))g.deleteAttribute(key);
   g.setAttribute('color',new T.BufferAttribute(color,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
   if(animal){
    const move=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)move.set(marks?[marks.getX(i),marks.getY(i),1]:[0,0,1],i*3);
    g.setAttribute('herdMove',new T.BufferAttribute(move,3));
   }
  });
  geometry=mergeGeometries(pieces);if(!geometry)throw new Error(`No settlement geometry: ${name}`);indexGeometry(geometry);
  return geometry;
 }catch(error){geometry?.dispose();throw error}
 finally{
  pieces.forEach(g=>g.dispose());
  const resources=new Set();scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])resources.add(m)}});
  for(const resource of resources)resource.dispose();
 }
}

export function describeSettlementBundle(assets){
 return describeGeometryBundle(assets,SETTLEMENT_ASSET_NAMES,SETTLEMENT_BUNDLE_VERSION);
}

export function readSettlementBundle(buffer){
 return readGeometryBundle(buffer,SETTLEMENT_ASSET_NAMES,SETTLEMENT_BUNDLE_VERSION);
}

/**
 * The bundle is renderer-ready: one request, no GLB parse, no expansion, no
 * weld. A missing, stale or malformed bundle is not an error — the authored
 * GLBs are still shipped and the loader falls back to preparing them live.
 */
async function loadPreparedKit(names){
 // A caller asking for something the bundle does not carry takes the GLB path
 // whole, rather than a kit assembled from two sources.
 if(names.some(name=>!SETTLEMENT_ASSET_NAMES.includes(name)))return null;
 try {
  const response=await fetch(SETTLEMENT_BUNDLE_URL);
  if(!response.ok)throw new Error(`settlement bundle ${response.status}`);
  return readSettlementBundle(await response.arrayBuffer());
 }catch{
  return null;
 }
}

// Authored once in Blender. Each multi-material asset becomes one indexed,
// vertex-coloured mesh so the whole herd/building costs a single instance.
export async function loadSettlementAssets(paintedStyle,mineral,{names=SETTLEMENT_ASSET_NAMES}={}){
 const unique=[...new Set(names)];
 // The kit needs no texture, so its one request overlaps the grain textures —
 // which is the whole of why the two batches used to be started together.
 const prepared=loadPreparedKit(unique);
 let mineralGrain;
 try{mineralGrain=await mineral}
 catch(error){for(const geometry of (await prepared)?.values()??[])geometry.dispose();throw error}
 const material=new T.MeshStandardMaterial({color:'white',vertexColors:true,flatShading:true,roughness:.94,metalness:0,bumpMap:mineralGrain,bumpScale:.003});
 paintedStyle.register(material);
 const assets={material};
 const bundled=await prepared;
 if(bundled){
  for(const name of unique)assets[name]=bundled.get(name);
  // Everything the caller did not ask for is a view onto the same buffer and
  // nobody's to own; dropping the references is the whole of releasing it.
  for(const [name,geometry] of bundled)if(!assets[name])geometry.dispose();
  return assets;
 }
 const loader=new GLTFLoader();
 // The idle `catch` only keeps a request that fails before the batch is awaited
 // from being reported as unhandled.
 const downloads=unique.map(name=>{const request=loader.loadAsync(`/terrain-study/settlements/${name}.glb`);request.catch(()=>{});return request});
 const loaded=await Promise.allSettled(downloads.map(async (download,index)=>{
  const {scene}=await download;
  assets[unique[index]]=bakeSettlementScene(scene,unique[index]);
 }));
 // Wait for late downloads before releasing a failed batch. Ownership of a
 // partial kit never escapes to a renderer that could leave it allocated.
 const failed=loaded.find(result=>result.status==='rejected');
 if(failed){for(const resource of Object.values(assets))resource.dispose();throw failed.reason}
 return assets;
}
