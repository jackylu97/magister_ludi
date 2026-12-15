import {BufferGeometry, Color, Float32BufferAttribute} from 'three';
import {resourceColors, resourceFamilies} from './resourceCatalog.js';
import {createObsidianGeometry} from './obsidianGeometry.js';

// Each model is a single indexed mesh shared by all its instances. Bake the
// colours into the vertices so a leaf, a fruit or a fin needs no extra draw.
function sculpt(name) {
  const positions = [], colors = [], uv = [], indices = [];
  // Join horizontal rings, from the bottom up. A zero radius gives one tip.
  function loft(rows, sides, transform = (x,y,z) => [x,y,z]) {
    let previous;
    for (const [y,rx,rz,ink,x=0,z=0] of rows) {
      const ring = [], color = new Color(ink);
      for (let j=0; j<(rx ? sides : 1); j++) {
        const a = j*2*Math.PI/sides;
        const [u,v,w] = transform(x+rx*Math.cos(a), y, z+rz*Math.sin(a), j);
        ring.push(positions.length/3);
        positions.push(u,v,w);
        colors.push(color.r,color.g,color.b);
        uv.push((u+w*.37)*2,(v+w*.23)*2);
      }
      if (previous) for (let j=0; j<sides; j++) {
        const k = (j+1)%sides;
        const low = previous[j%previous.length], high = ring[k%ring.length];
        if (previous.length>1) indices.push(low,high,previous[k]);
        if (ring.length>1) indices.push(low,ring[j],high);
      }
      previous = ring;
    }
  }
  function oval(x,y,z,rx,ry,rz,base,top=base,sides=6) {
    loft([[y-ry,0,0,base,x,z],[y-ry*.3,rx,rz,base,x,z],
      [y+ry*.55,rx*.81,rz*.8,top,x,z],[y+ry,0,0,top,x,z]],sides);
  }
  function finish() {
    const g = new BufferGeometry();
    g.name = name;
    g.setAttribute('position', new Float32BufferAttribute(positions,3));
    g.setAttribute('color', new Float32BufferAttribute(colors,3));
    g.setAttribute('uv', new Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {loft,oval,finish};
}

function deposit(id,seed) {
  if (id==='obsidian') return createObsidianGeometry();
  const {loft,finish} = sculpt('deposit-'+id);
  const ore = new Color(resourceColors[id]);
  const slab = ['clay','marble','stone','salt','niter'].includes(id);
  const gem = ['gems','lapis','jade','amber'].includes(id);
  const base = ore.clone().lerp(new Color('#625e66'),slab?.18:gem?.33:.75);
  const vein = ore.clone().multiplyScalar(1.58);
  const crest = ore.clone().lerp(new Color('#fff2cb'),slab?.23:gem?.14:.07);
  // Layered stone, coloured crystals and a bright seam through darker ore.
  // All rings follow the same fractures so the faces read as broad planes.
  const h = slab?.69:gem?1.13:.92;
  loft([[-.58,0,0,base],[-.32,.97,.87,base],[.34,1,.86,base],
    [.49,.96,.83,slab?crest:vein],[.61,.91,.78,slab||gem?ore:base],
    [.84,.73,.65,ore],[.97,gem?.23:.56,gem?.2:.46,crest],[1,0,0,crest]],
    slab?7:6,(x,y,z,j)=>{
      const cut = .95+.09*Math.sin(j*4.1+seed);
      const tilt = .16*x+.066*z+.073*Math.sin(j*2.7+seed)*Math.min(1,Math.hypot(x,z));
      return [x*cut+y*.12,(y+tilt)*h,z*cut];
    });
  return finish();
}

function shrub(id) {
  const {loft,oval,finish} = sculpt('plant-'+id);
  const cane = id==='sugar', banana = id==='bananas';
  const trunk = (x,h,z,r,color) => loft([[-.06,0,0,color,x,z],[-.04,r,r,color,x,z],
    [h,r*.7,r*.7,color,x,z],[h+.01,0,0,color,x,z]],5);
  if (banana || cane) {
    // Bent leaves with a ridge down the middle. The broad fronds hang
    // over a bunch of fruit. Cane grows in a narrow, upright fan.
    const count = cane?5:7;
    if (banana) trunk(0,.37,0,.047,'#997038');
    for (let i=0; i<count; i++) {
      const a=i*2.4, c=Math.cos(a), s=Math.sin(a);
      const r=cane?.056:.015, y=cane?.17+.083*(i%3):.32;
      if (cane) trunk(c*r,y+.05,s*r,.021,'#dbbb60');
      const w=cane?.055:.092, d=cane?.17:.29;
      loft([[0,0,0,'#426639'],[d*.42,w,.03,'#619936'],
        [d*.76,w*.85,.022,'#89b441'],[d,0,0,'#c0ca60']],4,
        (x,t,z)=>[c*(t+r)-s*x,y+z+(cane?t*1.2:.15*Math.sin(t/d*2.95)),s*(t+r)+c*x]);
      if (cane) loft([[0,0,0,'#42723c'],[.078,.044,.017,'#69a544'],[.192,0,0,'#b7cb55']],
        3,(x,t,z)=>[c*t-s*x,z+t*.76,s*t+c*x]);
    }
    if (banana) oval(0,.265,.087,.072,.104,.062,'#dfa233','#ffe166');
  } else {
    const tree = ['olives','silk','incense','honey'].includes(id);
    const y=tree?.29:.144;
    trunk(0,y+.072,0,.032,'#82543a');
    const foliage = tree?'#69914f':id==='tea'?'#86b640':'#74a947';
    for (const [x,z,h,r] of [[-.11,-.04,0,.13],[.11,0,.03,.12],[-.02,.10,.009,.126],[.008,-.018,.106,.143]]) {
      oval(x,y+h,z,r,r*.91,r,'#366247',foliage,7);
    }
    const fruit = {cotton:'#fff5d8',wine:'#794679',coffee:'#df4932',spices:'#f47f32',
      dyes:'#ae89de',silk:'#ffdf9f',olives:'#46512d',incense:'#efa767',honey:'#ffbd39'}[id];
    if (fruit) for (const a of [.58,2.13,3.74,5.36]) {
      const r=id==='cotton'?.061:.046;
      const x=.165*Math.cos(a), z=.165*Math.sin(a), h=y+.076+.034*Math.cos(2*a);
      if (id==='wine') {
        loft([[h-.128,0,0,fruit,x,z],[h-.047,.042,.042,fruit,x,z],
          [h+.005,.056,.056,'#a26292',x,z],[h+.039,0,0,fruit,x,z]],6);
      } else oval(x,h,z,r,r,r,fruit,fruit,5);
    }
  }
  return finish();
}

function marine(id) {
  const {loft,oval,finish} = sculpt('sea-'+id);
  if (id==='fish'||id==='whales') {
    // Lift the arched back and split tail above the waterline.
    const whale=id==='whales', s=whale?1:.345;
    const back=whale?'#497597':'#7fc5c1', flank=whale?'#91b9c4':'#ffce7c';
    loft([[-.33,0,0,back],[-.24,.045,.064,back],[-.03,.133,.146,flank],
      [.17,.148,.143,back],[.29,.095,.105,back],[.342,0,0,back]],7,
      (x,t,z)=>[t*s,(.019+x+.11*Math.max(0,-t*3))*s,-z*s]);
    for (const side of [-1,1]) {
      loft([[0,0,0,back],[.055,.072,.031,back],[.177,0,0,flank]],5,
        (x,t,z)=>[(-.3+side*x-t*.51)*s,(.115+z+.49*t)*s,-side*t*s]);
      if (whale) oval(.028,.01,.153*side,.09,.027,.042,back,flank,5);
    }
    loft([[0,0,0,back],[.06,.077,.024,back],[.132,0,0,back,-.067]],4,
      (x,y,z)=>[(x-.066)*s,(y+.114)*s,z*s]);
  } else if (id==='crabs') {
    oval(0,.025,0,.085,.047,.06,'#bc4232','#f37b42',7);
    for (const side of [-1,1]) {
      for (const z of [-.032,.005,.038]) oval(.083*side,.01,z,.043,.013,.01,'#d2663a','#ff9962',4);
      loft([[.018,0,0,'#b34a2d',.061*side,.036],[.049,.023,.024,'#d35727',.097*side,.062],
        [.089,.039,.031,'#fa7338',.091*side,.075],[.118,0,0,'#ffb565',.059*side,.078]],5);
    }
  } else if (id==='coral') {
    for (let i=-2;i<=2;i++) {
      const h=.18-.033*Math.abs(i);
      loft([[-.03,0,0,'#963f4d'],[.018,.028,.031,'#bd4351',i*.013],
        [h-.026,.02,.023,'#ef6f5a',i*.048,.022*(i%2)],[h,0,0,'#ffbd7c',i*.05]],5);
    }
  } else {
    const pearl=id==='pearls', lip=pearl?'#f5ba9b':'#bd819f';
    oval(0,0,0,.112,.036,.081,'#785578',lip,7);
    oval(0,.048,-.048,.094,.061,.022,lip,pearl?'#ffdfc1':'#894584',7);
    oval(0,.047,.018,.043,.042,.043,pearl?'#e9dde0':'#753769',pearl?'#fff8d5':'#db81cf');
  }
  return finish();
}

export function createResourceModels() {
  const models = {};
  let variant = 0;
  for (const [id,kind] of Object.entries(resourceFamilies)) {
    if (kind==='ore') models[id]=deposit(id,variant++);
    if (kind==='shrub') models[id]=shrub(id);
    if (kind==='marine') models[id]=marine(id);
  }
  return models;
}
