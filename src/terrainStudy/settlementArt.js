import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {centre,isWater,onTileTop,riverCarveAt,surfaceHeight,WATER_LEVEL} from './surface.js';
import {surfacePatch} from './surfacePatch.js';
import {resourceFamilies,animalAsset} from './resourceCatalog.js';
import {NORTH_STAR_HERDS,NORTH_STAR_HERD_SCALE,PILLAGED_WORK_MODELS} from './northStarAssets.js';
import {createResourceModels} from './resourceModels.js';
import {cropModels,placeCrop} from './cropModels.js';
import {farmPaint,farmLayout} from './farmPaint.js';
import {installCropPaint,setCropCoordinates} from './cropPaint.js';
import {createLumbermillGeometry} from './lumbermillGeometry.js';
import {createSpecialWorkGeometry} from './specialWorkGeometry.js';
import {northStarWork,northStarWorkAge} from './northStarWorks.js';

function colored(g,color){
 const c=new T.Color(color),p=g.attributes.position,colors=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)colors.set([c.r,c.g,c.b],i*3);
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.count*2),2));return g;
}
function box(w,h,d,color){const g=new T.BoxGeometry(w,h,d);g.translate(0,h/2,0);return colored(g,color)}

// A wall or column gets its own support. Keeping these separate leaves the
// original terrain exposed inside courtyards, including a unit's standing spot.
function supportPrism(points,bottom,top){
 const polygon=[...points];
 const area=polygon.reduce((sum,p,i)=>{const next=polygon[(i+1)%polygon.length];return sum+p.x*next.z-next.x*p.z},0);
 if(area>0)polygon.reverse();
 const positions=[],add=(a,b,c)=>positions.push(...a,...b,...c);
 for(let i=1;i<polygon.length-1;i++)add([polygon[0].x,top,polygon[0].z],[polygon[i].x,top,polygon[i].z],[polygon[i+1].x,top,polygon[i+1].z]);
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length];
  add([a.x,top,a.z],[a.x,bottom,a.z],[b.x,bottom,b.z]);
  add([a.x,top,a.z],[b.x,bottom,b.z],[b.x,top,b.z]);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.computeVertexNormals();
 colored(g,'#b7b49d');g.deleteAttribute('uv');return g;
}

// `northStar` is `visualTest.works` from data/view3d.json when the north-star
// look is on, and nothing otherwise. The caller hands it in, because this
// module also loads in Node, where the typed look sheet does not.
export function createSettlementArt(assets,paintedStyle,northStar=null){
 const material=assets.material;
 const ns=northStar&&['ns-mine','ns-quarry','ns-barn','ns-haystack'].every(name=>assets[name])?northStar:null;
 const mill=createLumbermillGeometry();
 const special=createSpecialWorkGeometry();
 const fields=new T.MeshStandardMaterial({color:'white',vertexColors:true,roughness:.96,flatShading:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 paintedStyle.register(fields,{terrain:true});
 if(ns)installCropPaint(fields);
 const peg=box(.026,.16,.026,'#988363'),rail=box(1,.026,.019,'#aa9674');
 const hedge=colored(new T.IcosahedronGeometry(1,1),'#ffffff');
 hedge.scale(1.16,.74,.68);hedge.translate(0,.36,0);
 const pointedTop=colored(new T.ConeGeometry(.022,.045,4),'#b09a72');pointedTop.rotateY(Math.PI/4);pointedTop.translate(0,.177,0);
 const shaft=box(.034,.16,.034,'#938062'),palisade=mergeGeometries([shaft,pointedTop]);shaft.dispose();pointedTop.dispose();
 const gateRail=rail.clone(),wallGeometries=new Set([palisade,gateRail]);
 const foundation=box(1,1,1,'#b7b49d');
 const crops=cropModels();
 const straw=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
 straw.userData.paintedCrop=true;
 straw.userData.modelPaper=.84;
 paintedStyle.register(straw);
 const resources=createResourceModels();
 const fallowSoil=new T.Color('#927956');
 // Keeps animals, buildings and trees from occupying the same footprint.
 function reserved(entry,x,z){
  if(entry?.improvement==='farm')return true;
  if(entry?.city)return Math.hypot(x,z)<.88;
  if(entry?.improvement==='lumbermill')return Math.hypot(x,z)<.50;
  if(entry?.improvement&&entry.improvement!=='camp')return Math.hypot(x,z)<.72;
  return entry?.resource?Math.hypot(x,z)<.54:false;
 }
 const damagedProps=new Map();
 const ashInk=new T.Color('#8b8078'),charcoal=new T.Color('#615953');
 for(const [intact,damaged] of Object.entries(PILLAGED_WORK_MODELS)){
  if(!assets[intact]||!assets[damaged])continue;
  const wreck=assets[damaged].clone(),colors=wreck.getAttribute('color'),normals=wreck.getAttribute('normal');
  if(colors&&normals){
   const surface=new T.Color();
   for(let v=0;v<colors.count;v++){
    const slope=Math.max(0,normals.getY(v));
    surface.fromBufferAttribute(colors,v).lerp(charcoal,.32).lerp(ashInk,.18+.54*slope);
    colors.setXYZ(v,surface.r,surface.g,surface.b);
   }
  }
  damagedProps.set(assets[intact],wreck);
 }
 function drawTile(tile,entry,top,{prop,push,walls=true,sampleSurface,preciseFit=false,onBuilding}){
  if(entry?.damage){
   // The intact layout supplies the same yard, position and size across a raid.
   // Keep the farm plots and fence so the player can identify the damaged improvement.
   drawTile(tile,{improvement:entry.damage,step:entry.step},top,{
    walls,sampleSurface,preciseFit,
    prop(geometry,...placement){
     const replacement=damagedProps.get(geometry);
     if(replacement)prop(replacement,...placement);
     else if(entry.damage==='pasture'&&(geometry===rail||geometry===peg))prop(geometry,...placement);
    },
    push(material,patch){
     if(entry.damage!=='farm'){patch.dispose();return;}
     const colors=patch.getAttribute('color'),ink=new T.Color();
     for(let i=0;i<colors.count;i++){
      ink.fromBufferAttribute(colors,i).lerp(fallowSoil,.54);
      colors.setXYZ(i,ink.r,ink.g,ink.b);
     }
     push(material,patch);
    },
    onBuilding(placement){
     const asset=PILLAGED_WORK_MODELS[placement.asset];
     if(asset && assets[asset])onBuilding?.({...placement,asset});
    },
   });
  }
  // A loaded mine supplies its own building, but still needs the clearing
  // even when there is no visible ore.
  if(!entry?.resource&&!entry?.improvement&&!entry?.city&&!entry?.damage&&entry?.sculpt!=='mine')return;
  const c=centre(tile),seed=tile.col*73+tile.row*19;
  const rand=n=>{const x=Math.sin(seed*17+n*131.7)*43758.5453;return x-Math.floor(x)};
  const local=(x,z,angle=0)=>[x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)];
  // Production supplies the registered triangle surface; the finite study
  // keeps its existing analytic placements unless this hook is supplied.
  const height=sampleSurface??((x,z)=>surfaceHeight(tile,x,z));
  function dryGround(x,z,margin){
   return onTileTop(tile,x,z,margin)&&(!tile.riverCarve||riverCarveAt(tile,x,z).edge>=tile.riverCarve.bank+margin);
  }
  function put(g,x,z,scale=1,angle=0,tint=0xffffff,yOverride){
   prop(g,material,c.x+x,yOverride??(isWater(tile)?WATER_LEVEL:height(x,z)),c.z+z,scale,scale,scale,angle,tint);
  }
  function stretch(g,x,y,z,sx,sy,sz,angle=0){prop(g,material,c.x+x,y,c.z+z,sx,sy,sz,angle)}
  function fieldPatch(g,crop){
   if(!g.attributes.position.count){g.dispose();return}
   if(ns)setCropCoordinates(g,c,crop);
   push(fields,g);
  }
  function patch(polygon,color,lift=.007,crop){
   const g=surfacePatch(top,polygon.map(([x,z])=>[x+c.x,z+c.z]),new T.Color(color),lift);
   fieldPatch(g,crop);
  }
  function building(name,x,z,s=1,angle=0){
   const geometry=assets[name]??mill[name]??special[name];if(!geometry)return;
   if(preciseFit){
    geometry.computeBoundingBox();const bounds=geometry.boundingBox,desired=s;
    const corners=[[bounds.min.x,bounds.min.z],[bounds.max.x,bounds.min.z],[bounds.max.x,bounds.max.z],[bounds.min.x,bounds.max.z]];
    let footprint=[],fits=false;
    for(const factor of [1,.94,.86,.76,.64,.50]){
     s=desired*factor;
     footprint=corners.map(([xx,zz])=>{const [dx,dz]=local(xx*s,zz*s,-angle);return {x:x+dx,z:z+dz}});
     fits=footprint.every(p=>onTileTop(tile,p.x,p.z,.018));if(fits)break;
    }
    if(!fits)return;
    const world=footprint.map(p=>({x:p.x+c.x,z:p.z+c.z}));
    const supports=geometry.userData.supportFootprints?.map(polygon=>polygon.map(([xx,zz])=>{
     const [dx,dz]=local(xx*s,zz*s,-angle);return {x:c.x+x+dx,z:c.z+z+dz};
    }));
    let min=Infinity,max=-Infinity;
    for(const polygon of supports??[world]){
     for(const p of polygon){const y=height(p.x-c.x,p.z-c.z);min=Math.min(min,y);max=Math.max(max,y)}
     const clipped=surfacePatch(top,polygon.map(p=>[p.x,p.z]),new T.Color('white'),0),p=clipped.attributes.position;
     for(let i=0;i<p.count;i++){min=Math.min(min,p.getY(i));max=Math.max(max,p.getY(i))}clipped.dispose();
    }
    const floor=max+.006,[dx,dz]=local((bounds.min.x+bounds.max.x)*s*.5,(bounds.min.z+bounds.max.z)*s*.5,-angle);
    if(supports)for(const polygon of supports)fieldPatch(supportPrism(polygon,min-.02,floor));
    else stretch(foundation,x+dx,min-.02,z+dz,(bounds.max.x-bounds.min.x)*s,floor-min+.02,(bounds.max.z-bounds.min.z)*s,angle);
    put(geometry,x,z,s,angle,0xffffff,floor);
    onBuilding?.({asset:name,x:c.x+x,y:floor,z:c.z+z,scale:s,yaw:angle,footprint:world,foundationMin:min-.02,foundationMax:floor});return;
   }
   // A fitted plinth reaches the lowest point under each rigid footprint.
   const width=({'temple':.65,'civic-sanctum':.65,'city-house':.49,'city-loggia':.50,'city-spire':.29,'city-dome':.39})[name]??.48,half=width*s*.5;
   const samples=[[0,0],[-half,-half],[half,-half],[half,half],[-half,half]].map(([dx,dz])=>{const p=local(dx,dz,-angle);return height(x+p[0],z+p[1])});
   const min=Math.min(...samples),max=Math.max(...samples)+.006;
   stretch(foundation,x,min-.02,z,width*s,max-min+.022,width*s,angle);
   put(geometry,x,z,s,angle,0xffffff,max);
  }
  function fence(){
   const points=[[-.56,-.38],[-.18,-.58],[.27,-.54],[.58,-.21],[.57,.22],[.22,.56],[-.2,.56],[-.58,.22],[-.56,-.38]];
   for(let i=0;i<points.length-1;i++){
    const [x,z]=points[i];if(onTileTop(tile,x,z,.05))put(peg,x,z);
    if(i===5)continue; // An intentional gate opening.
    const [xx,zz]=points[i+1],length=Math.hypot(xx-x,zz-z),a=-Math.atan2(zz-z,xx-x);
    if(preciseFit){
     const spans=Math.ceil(length/.13);
     for(let j=0;j<spans;j++){
      const ax=x+(xx-x)*j/spans,az=z+(zz-z)*j/spans,bx=x+(xx-x)*(j+1)/spans,bz=z+(zz-z)*(j+1)/spans;
      if(!onTileTop(tile,ax,az,.025)||!onTileTop(tile,bx,bz,.025))continue;
      const y=Math.max(height(ax,az),height(bx,bz),height((ax+bx)/2,(az+bz)/2))+.10;
      stretch(rail,(ax+bx)/2,y,(az+bz)/2,length/spans,1,1,a);
     }
     continue;
    }
    const y=(height(x,z)+height(xx,zz))*.5+.10;
    // Short spans retain the hand-built fence silhouette without crossing hills.
    stretch(rail,(x+xx)/2,y,(z+zz)/2,length,1,1,a);
   }
  }

  // Keep the hedge in the improvement's recipe. A newly built or removed
  // farm updates its own border without rebuilding the neighbouring land.
  function border(boundary,[yardX,yardZ]){
   if(tile.hills)return;
   let planted=0;
   const start=Math.floor(rand(431)*boundary.length);
   for(let i=0;i<boundary.length&&planted<2;i++){
    const j=(i+start)%boundary.length;
    const [x,z]=boundary[j],[xx,zz]=boundary[(j+1)%boundary.length];
    const dx=xx-x,dz=zz-z,len=Math.hypot(dx,dz);
    // Leave the corners, farmyard and short sections of bank open.
    if(len<.58||Math.hypot(x+dx*.5-yardX,z+dz*.5-yardZ)<.35)continue;
    if(planted&&rand(444+j)<.47)continue;
    const yaw=-Math.atan2(dz,dx),fenced=planted===1&&rand(621)<.65;
    const count=fenced?4:5;
    let previous;
    for(let k=0;k<count;k++){
     const u=.13+k*.71/(count-1),inset=fenced?1:.973+rand(461+k+j*7)*.022-.04*Math.pow(2*u-1,2);
     const a=(x+dx*u)*inset,b=(z+dz*u)*inset;
     if(!onTileTop(tile,a,b,.036)||(tile.riverCarve&&riverCarveAt(tile,a,b).edge<tile.riverCarve.bank+.08)){
      previous=null;continue;
     }
     const y=height(a,b);
     if(fenced){
      put(peg,a,b,.94,0,0xffffff,y-.009);
      if(previous)for(const h of [.046,.098]){
       stretch(rail,(previous.a+a)*.5,Math.max(y,previous.y)+h,(previous.b+b)*.5,len*.71/(count-1),.83,1,yaw);
      }
      previous={a,b,y};
      if(k>0)continue;
     }
     const size=.083+.042*rand(733+j*31+k);
     put(hedge,a,b,size,yaw+.26*rand(415+j*5+k),[0x669038,0x89a938,0x779639,0x548a40][Math.floor(4*rand(814+j*17+k))],y);
     if(rand(625+j*12+k)<.58)put(hedge,a+dx*.045,b+dz*.045,size*.56,yaw+.18,0xa4b842,y+size*.53);
    }
    planted++;
   }
  }

  if(entry.city){
   patch([[-.54,-.49],[.38,-.58],[.68,-.18],[.55,.52],[-.51,.57],[-.69,.11]],'#b8b693');
   building('civic-sanctum',-.06,-.07,.84);
   for(const [name,x,z,s,a]of [
    ['city-house',-.46,-.27,.66,.10],['city-dome',.55,-.29,.79,-.15],
    ['city-loggia',-.38,.38,.65,-.10],['city-house',.36,.36,.61,.15],
    ['city-loggia',-.55,.07,.51,.12],
   ])building(name,x,z,s,a);
   patch([[-.11,.79],[.11,.79],[.105,.27],[-.10,.27]],'#cdc3a0',.009);
   building('city-spire',.305,.05,.73);
   if(walls){
    // The current game wall is a palisade; do not invent a stone-wall upgrade.
    for(let i=0;i<92;i++){
     const a=i*Math.PI*2/92;if(a>1.28&&a<1.86)continue;
     const radius=.78+.014*Math.sin(a*5),x=Math.cos(a)*radius,z=Math.sin(a)*radius;
     if(onTileTop(tile,x,z,.03))stretch(palisade,x,height(x,z),z,1.42,1.10+rand(i+200)*.20,1.42,a);
    }
    for(const x of [-.22,.22])stretch(palisade,x,height(x,.75),.75,2,1.6,2);
    stretch(gateRail,0,height(0,.75)+.26,.75,.47,1.5,1.5);
   }
   return;
  }
  const resource=entry.resource,family=resourceFamilies[resource],improvement=entry.improvement;
  const lumber=improvement==='lumbermill';
  const monumental=Object.prototype.hasOwnProperty.call(special,improvement);
  // The north-star mine, quarry and farm. A drawn one replaces the study's.
  const drawn=ns&&preciseFit?northStarWork(ns,{tile,entry,top,assets,patch,building,put,height,onBuilding,border}):false;
  // The model a work draws at its owner's age (`NORTH_STAR_WORK_AGES`), if the kit has it.
  const aged=northStarWorkAge(ns,improvement,entry.step);
  const agedModel=fallback=>typeof aged==='string'&&assets[aged]?aged:fallback;
  const agedPair=Array.isArray(aged)&&assets[aged[0]]?aged:null;
  const sunk=(drawn&&improvement!=='farm')||!!entry.sculpt;
  const frontResource=lumber||monumental||sunk;
  if(monumental&&!drawn){
   // Broken paving follows the terrain. No disc or solid hex competes with
   // the surrounding painted strokes or fills the walkable court.
   for(const [polygon,color]of [
    [[[-.36,-.69],[.24,-.74],[.40,-.58],[.30,-.22],[-.30,-.18],[-.41,-.37]],'#a6ad97'],
    [[[-.20,-.16],[-.08,-.18],[.06,.18],[-.10,.20]],'#afb298'],
    [[[.32,-.10],[.40,-.13],[.45,.08],[.36,.14],[.30,.07]],'#a6ad97'],
    [[[-.06,.28],[.07,.27],[.11,.38],[-.03,.40]],'#b2b49b'],
    [[[.03,.47],[.14,.44],[.18,.52],[.08,.56]],'#a6ad97'],
   ])patch(polygon,color);
  }
  if(improvement==='plantation'){
   // Beds are the improvement, including reed plantations and temporarily
   // suppressed resource silhouettes. They follow the actual terrain faces.
   for(const z of [-.28,.05,.36])patch([[-.43,z-.09],[.44,z-.09],[.42,z+.09],[-.44,z+.09]],'#9a956a');
  }
  if(entry.sculpt==='mine'||(improvement==='mine'&&!drawn)){
   // Exposed bedrock is the map-scale mine silhouette. Paint the actual hill
   // faces so this clearing shares their relief, lighting and cast shadows.
   const angle=(rand(81)-.5)*.4;
   const stone=(points,color,lift=.007,scale=.84)=>patch(points.map(([x,z])=>local(x*scale,z*scale,angle)),color,lift);
   stone([[-.70,-.38],[-.40,-.64],[.19,-.68],[.64,-.32],[.70,.23],[.40,.59],[-.19,.68],[-.70,.24]],'#aaaeba');
   stone([[-.66,-.30],[-.39,-.59],[-.12,-.61],[-.22,-.22],[-.56,.05]],'#bec1c9',.009);
   stone([[.17,-.61],[.60,-.30],[.65,.18],[.37,.36],[.20,.05]],'#959eae',.009);
   // A few larger strokes meet the edge; small dashes leave grass between
   // them. Their shared direction echoes the surrounding terrain pigment.
   for(const [points,color]of [
    [[[-.72,-.13],[-.51,-.18],[-.40,-.12],[-.49,-.05],[-.68,-.02]],'#aaaeba'],
    [[[.27,-.42],[.54,-.47],[.68,-.42],[.61,-.35],[.40,-.33]],'#aaaeba'],
    [[[-.40,.62],[-.23,.59],[-.16,.63],[-.34,.67]],'#bec1c9'],
    [[[.43,.45],[.57,.40],[.62,.44],[.49,.49]],'#aaaeba'],
    [[[-.70,.24],[-.62,.21],[-.59,.24],[-.68,.27]],'#959eae'],
   ])stone(points,color,.010,1);
  }
  if(improvement==='farm'&&!drawn){
   const layout=farmLayout(tile);
   for(const g of farmPaint(tile,top,layout))fieldPatch(g);
   building('house',layout.house.x,layout.house.z,.30,layout.house.angle);
  }
  if(family==='animal'){
   const name=animalAsset[resource],count=resource==='ivory'?2:3;
   // The north-star herd has two or three models; a herd takes them in turn, from a start that differs by hex.
   const herd=(NORTH_STAR_HERDS[resource]||[]).filter(model=>assets[model]),first=Math.floor(rand(40)*herd.length);
   for(let i=0;i<count;i++){
    const s=(resource==='ivory'?.47:resource==='furs'?.45:.41+rand(i+1)*.045)*.48*(herd.length?NORTH_STAR_HERD_SCALE:1);
    let x=entry.sculpt==='camp'?[-.412,.514,.34][i]:(frontResource?[-.32,0,.32]:[-.23,.23,-.03])[i],
      z=entry.sculpt==='camp'?[.48,.262,-.478][i]:(monumental?[.55,.65,.55]:lumber?[.38,.48,.38]:[-.20,.16,.38])[i];
    const a=-.45+rand(i+10)*1.1+(i===1?Math.PI:0);
    if(!dryGround(x,z,s*.53))continue;
    const g=herd.length?assets[herd[(first+i)%herd.length]]:assets[name];
    const feet=[[-.28,-.11],[-.28,.11],[.23,-.11],[.23,.11]].map(([px,pz])=>local(px*s,pz*s,preciseFit?-a:a));
    const ground=(u,v)=>feet.map(([dx,dz])=>height(u+dx,v+dz));
    let samples=ground(x,z);
    // Only search when a cliff would leave a hoof in the air. Keep each
    // animal near its own spot and away from the structure on a worked tile.
    if(tile.hills&&!improvement&&!entry.sculpt){
     let gap=Math.max(...samples)-Math.min(...samples);
     const cx=x,cz=z;
     for(let j=0;j<8&&gap>.025;j++){
      const u=cx+.128*Math.cos(j*Math.PI/4),v=cz+.128*Math.sin(j*Math.PI/4);
      if(!dryGround(u,v,s*.53))continue;
      const next=ground(u,v),delta=Math.max(...next)-Math.min(...next);
      if(delta<gap){x=u;z=v;samples=next;gap=delta}
     }
    }
    put(g,x,z,s,a,0xffffff,Math.max(...samples)-.004);
   }
  }else if(family==='ore'){
   // A broken seam, with two smaller outcrops and a few chips. An improved
   // tile only needs a small sample along the front of the building.
   const yaw=frontResource?0:(rand(10)-.5)*1.4;
   const rock=resources[resource];
   const pieces=frontResource?[[0,0,.14],[-.17,.03,.086],[.14,-.025,.072]]:
    [[-.05,-.36,.236],[.20,-.28,.162],[-.27,-.19,.137],[.32,-.14,.072],[-.38,-.32,.085]];
   const offset=frontResource?(lumber?.46:.6):0;
   let placed=0;
   for(const [i,[u,v,s]]of pieces.entries()){
    const [x,dz]=local(u,v,yaw),z=dz+offset;
    if(!dryGround(x,z,s))continue;
    stretch(rock,x,height(x,z)-.009,z,s,s*(i===0?1.14:.94),s*.89,-yaw+rand(31+i)*2);
    placed++;
   }
   if(!placed&&!frontResource&&dryGround(0,0,.16))put(rock,0,0,.16,yaw);
  }else if(family==='shrub'){
   const points=improvement==='plantation'?[[-.28,-.28],[.03,-.28],[.32,-.28],[-.28,.05],[.03,.05],[.32,.05],[-.25,.36],[.10,.36]]:
     frontResource?[[-.32,.53],[0,.62],[.32,.53]]:[[-.4,-.168],[-.14,-.38],[.16,-.34],[.38,-.1]];
   const wild=!frontResource&&improvement!=='plantation';
   const yaw=wild?(rand(70)-.5)*2:0;
   let placed=0;
   for(const [i,[u,v]]of points.entries()){
    const [x,z]=local(u,v+(wild?(rand(55+i)-.5)*.14:0),yaw);
    const scale=(.63+rand(i+5)*.25)*(frontResource?.73:1);
    if(!dryGround(x,z,scale*(resource==='bananas'?.31:.24)))continue;
    prop(resources[resource],straw,c.x+x,height(x,z),c.z+z,scale,scale,scale,rand(i)*6.28);
    placed++;
   }
   if(!placed&&wild&&dryGround(0,0,.2))prop(resources[resource],straw,c.x,height(0,0),c.z,.63,.63,.63,yaw);
  }else if(family==='crop'&&improvement!=='farm'){
   placeCrop({plantation:improvement==='plantation',front:frontResource,lumber,rand,
    plant(x,z,scale,angle){
     const margin=(resource==='rice' ? .21 : .19)*scale;
     if(!dryGround(x,z,margin))return false;
     prop(crops[resource],straw,c.x+x,height(x,z),c.z+z,scale,scale,scale,angle);
     return true;
    }});
  }else if(family==='marine'){
   const boat=improvement==='fishingBoats';
   const model=resources[resource];
   if(resource==='whales')put(model,boat?-.13:0,boat?-.41:0,boat?.82:1,-.38,0xffffff,WATER_LEVEL-.015);
   else {
    const school=resource==='fish';
    const points=boat?[[-.40,-.31],[-.18,-.48],[.08,-.49],[.34,-.36],[-.43,-.11]]:
      school?[[-.32,-.25],[.01,-.32],[.31,-.02],[-.19,.06],[.08,.19]]:
      [[-.25,-.12],[.02,-.23],[.18,.06],[-.1,.17]];
    const yaw=(rand(72)-.5)*1.5;
    const count=school?5:resource==='coral'?4:3;
    for(let i=0;i<count;i++){
     const [u,v]=points[i],[x,z]=local(u,v,boat?0:yaw);
     const turn=school?-.4-yaw*.55+.2*rand(i+1):(rand(i+2)-.5)*1.8;
     const scale=(i===1?1.07:.63+rand(i)*.31)*(boat?.86:1);
     put(model,x,z,scale,turn,0xffffff,WATER_LEVEL+.004);
    }
   }
  }
  if(improvement==='pasture'){fence();if(agedPair)building(agedPair[0],.25,-.33,agedPair[1],0)}
  if(improvement==='mine'&&!drawn)building(agedModel('mine'),.06,.23,.72,0);
  if(improvement==='quarry'&&!drawn)building('quarry',.22,.26,.84,0);
  if(improvement==='camp')building('camp',-.35,.39,.65,.25);
  if(improvement==='plantation')building(agedPair?agedPair[0]:ns?'ns-barn':'house',.42,.42,agedPair?agedPair[1]:ns?.6:.32,0);
  if(lumber){building(agedModel('lumbermill'),-.13,.03,.90,-.13);building('lumber-stockpile',.27,0,.92,.10)}
  if(improvement==='fishingBoats')put(assets['fishing-boat'],.12,.1,.85,-.4,0xffffff,WATER_LEVEL-.016);
  if(monumental&&!drawn){
   if(improvement==='citadel'||improvement==='holySite')building(improvement,0,0,1);
   else building(improvement,0,-.50,.64);
  }
 }
 const generated=new Set([...damagedProps.values(),peg,rail,hedge,palisade,gateRail,foundation,...Object.values(crops),...Object.values(resources),...Object.values(mill),...Object.values(special)]);
 let disposed=false;
 // GLB meshes and their material belong to the caller. Each emitted field
 // patch belongs to push(); only this reusable procedural kit is owned here.
 function dispose(){if(disposed)return;disposed=true;for(const g of generated)g.dispose();fields.dispose();straw.dispose()}
 return {tile:drawTile,reserved,fields,wallGeometries,dispose};
}
