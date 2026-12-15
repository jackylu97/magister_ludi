import * as T from 'three';
import {daylightPresets} from './daylightPresets.js';
import {LIGHT_GLSL,LIGHT_UNIFORMS,SEA_LIGHT_GLSL,shareUniforms} from '../render3d/visualTestLook';
import {VIEW3D} from '../render3d/lookData';
import {installLeafPaint,leafLight} from './leafPaint.js';

// Preserve the same geometry, texture inputs and actual cast-shadow map in
// both treatments. Painted shading uses three colour families, independent
// of exposure and physical specular response.
// The paper's tooth on the ground (the user, 2026-11-13: make the paper-like texture "slightly more pronounced for the terrain"). Things that stand on the ground keep the plain amount.
const TERRAIN_PAPER=VIEW3D.visualTest.northStar?VIEW3D.visualTest.paper.terrain:1;
export function createPainterlyStyle(renderer,lighting,grain,leafTexture) {
 const materials=new Set(),paperAmount={value:.28};let painted=true;
 const uniforms={};
 const modelPaper={value:.5};
 const parameters={Sun:['sun',3],Water:['water',3],Fill:['fill',3],FillLift:['fillLift',3],
  Shadow:['shadow',3],ShadowLift:['shadowLift',3],Desaturate:['desaturate',3],GreenShadow:['greenShadow',2],
  Middle:['middle',2],Faces:['faces',2],Ground:['ground',2],CastFill:['castFill',0],Shoulder:['shoulder',0]};
 for(const [name,[key,size]]of Object.entries(parameters)){
  const value=daylightPresets.original.paint[key];
  uniforms['paint'+name]={value:size===3?new T.Vector3(...value):size===2?new T.Vector2(...value):value};
 }
 const declarations=Object.entries(parameters).map(([name,[,size]])=>`uniform ${size?'vec'+size:'float'} paint${name};`).join('\n');
 function setDaylight(preset){
  for(const [name,[key,size]]of Object.entries(parameters)){
   const uniform=uniforms['paint'+name],value=preset.paint[key];
   if(size)uniform.value.fromArray(value);else uniform.value=value;
  }
 }
 function register(material,{water=false,terrain=false}={}){
  if(materials.has(material))return material;
  materials.add(material);
  const leaves=!!material.userData.paintedLeaves,details=!!material.userData.paintedDetails;
  const canopy=leaves&&!!leafTexture;
  const model=material.userData.modelPaper || 0, crop=!!material.userData.paintedCrop;
  const original=material.onBeforeCompile,cacheKey=material.customProgramCacheKey.bind(material);
  const baseKey=cacheKey();
  material.onBeforeCompile=shader=>{
   original.call(material,shader,renderer);
   if(!painted)return;
   if(canopy)installLeafPaint(shader,leafTexture);
   if(model){
    // Sample from the unposed sculpt so the grain follows the mill sails
    // and animals, including on the other side of the seam.
    shader.uniforms.modelPaper=modelPaper;
    shader.vertexShader='varying vec2 modelUv;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      mat3 paperBasis=mat3(modelMatrix);
      #ifdef USE_INSTANCING
       paperBasis=paperBasis*mat3(instanceMatrix);
      #endif
      vec3 dry=position*vec3(length(paperBasis[0]),length(paperBasis[1]),length(paperBasis[2]));
      modelUv=vec2(dry.x+.41*dry.z+.23*dry.y,dry.y-.74*dry.z+.15*dry.x)*.157;`);
    shader.fragmentShader='varying vec2 modelUv; uniform float modelPaper;\n'+shader.fragmentShader;
   }
   shader.uniforms.paintGrain={value:grain};
   shader.uniforms.paintPaperAmount=paperAmount;
   Object.assign(shader.uniforms,uniforms);shareUniforms(shader,LIGHT_UNIFORMS);
   shader.vertexShader='varying vec3 paintPosition; varying float paintFoot;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 paintWorld=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
     paintWorld=instanceMatrix*paintWorld;
    #endif
    paintPosition=(modelMatrix*paintWorld).xyz;
    vec4 paintOrigin=vec4(0.0,0.0,0.0,1.0);
    #ifdef USE_INSTANCING
     paintOrigin=instanceMatrix*paintOrigin;
    #endif
    paintFoot=(modelMatrix*paintOrigin).y;
   `);
   shader.fragmentShader=declarations+'\n'+LIGHT_GLSL.head+'\nvarying vec3 paintPosition; varying float paintFoot; uniform sampler2D paintGrain; uniform float paintPaperAmount;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
   // MeshStandardMaterial has no transmission/clearcoat in this study.
   // Remove physical light evaluation in this variant, not merely its output.
   for(const chunk of ['lights_physical_fragment','lights_fragment_begin','lights_fragment_maps','lights_fragment_end','aomap_fragment'])
    shader.fragmentShader=shader.fragmentShader.replace(`#include <${chunk}>`,'');
   shader.fragmentShader=shader.fragmentShader.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',`
     float facing=dot(nonPerturbedNormal,directionalLights[0].direction);
     // Broad sky fill lets away-facing rock planes retain their shape.
     float middle=smoothstep(paintMiddle.x,paintMiddle.y,facing);
     // Broad transitions on shallow landforms reveal each sloping facet;
     // the narrower prop bands would reduce an entire hill to a dark patch.
     float light=${leaves?'smoothstep(-.22,.96,facing)':terrain?'smoothstep(paintGround.x,paintGround.y,facing)':'smoothstep(paintFaces.x,paintFaces.y,facing)'};
     // Cast shadows belong to the cool pigment family, even on upward
     // faces. Do not leak the yellow sunlight back into the shadow fill.
     float visible=smoothstep(.10,.95,getShadowMask());
     ${terrain||water?'':LIGHT_GLSL.gradient}
     vec3 pigment=diffuseColor.rgb;
     float value=dot(pigment,vec3(.2126,.7152,.0722));
     float greenPigment=smoothstep(.0,.06,pigment.g-max(pigment.r,pigment.b));
     vec3 shadePigment=mix(pigment,vec3(value),paintDesaturate.z*${water?'.2':'1.0'});
     vec3 shadowPaint=shadePigment*(paintShadow-vec3(0,0,greenPigment*paintGreenShadow.x))
       +paintShadowLift-vec3(0,0,greenPigment*paintGreenShadow.y);
     ${LIGHT_GLSL.shade}
     vec3 middlePaint=mix(pigment,vec3(value),paintDesaturate.y)*paintFill+paintFillLift;
     vec3 castPaint=mix(shadowPaint,middlePaint,paintCastFill);
     vec3 sunPaint=mix(pigment,vec3(value),paintDesaturate.x)*${water?'paintWater':'paintSun'};
     vec3 facePaint=mix(shadowPaint,middlePaint,middle);
     facePaint=mix(facePaint,sunPaint,light);
     ${leaves?`// Light reflected off adjacent leaves reaches the underside.
     vec3 bounce=pigment*vec3(.82,.82,.68)+vec3(.016,.009,.003);
     facePaint=mix(facePaint,bounce,.26);
     castPaint=mix(castPaint,bounce,.54);
     visible=mix(.21,1.,visible);`:''}
     ${canopy?leafLight:''}
     ${crop?`// Light passes through thin leaves and grain. Keep their local
     // pigment visible in the shade, especially against ochre plains.
     float grainLight=smoothstep(-.76,.86,facing);
     vec3 husk=pigment*vec3(.83,.82,.6)+vec3(.019,.019,.012);
     facePaint=mix(husk*.72,mix(husk, sunPaint,.8),grainLight);
     castPaint=mix(castPaint,husk,.57);`:''}
     // Project onto the dominant surface plane, in world units. Grain is
     // attached to the land/props and naturally filters away as we zoom out.
     vec3 paintNormal=abs(cross(dFdx(paintPosition),dFdy(paintPosition)));
     ${leaves||details?`// One continuous grain across the lobes and their seams.
     vec2 paperUv=(paintPosition.xz+paintPosition.y*vec2(.28,-.68))*.147;`:`
     vec2 paperUv=paintNormal.y>=max(paintNormal.x,paintNormal.z)?paintPosition.xz:
       (paintNormal.x>paintNormal.z?paintPosition.zy:paintPosition.xy);
     paperUv*=.85;`}
     ${model?`float pressure=modelPaper*${model.toFixed(3)};
     if(pressure>0.)paperUv=modelUv;`:''}
     float paper=texture2D(paintGrain,paperUv).r;
     float adjacent=texture2D(paintGrain,paperUv+vec2(.0012,.0007)).r;
     float tooth=clamp((paper-adjacent)*3.8+(paper-.5)*.24,-.18,.18);
     vec3 outgoingLight=mix(castPaint,facePaint,visible)*(1.0+tooth*paintPaperAmount*${water?'.35':canopy?'mix(3.4,1.72,crown.w)':leaves?'3.4':details?'2.1':terrain?TERRAIN_PAPER.toFixed(2):model?'(1.+pressure*1.95)':'1.0'});
     ${leaves||details?`float daub=texture2D(paintGrain,paperUv*vec2(.275,.46)).r-.543;
     float flecks=smoothstep(.012,.056,daub+(paper-.543)*.49);
     float paperWeight=${canopy?'1.-crown.w':'1.'};
     outgoingLight*=1.+clamp(daub*${leaves?'3.7':'1.75'},-.095,.095)*paperWeight;
     outgoingLight+=vec3(.069,.056,.012)*flecks*(.4+.6*light)*${leaves?'1.0':'.43'}*paperWeight;`:''}
     ${model?`// Broken colour on flat faces, fading to a clean silhouette at play zoom.
     float wash=texture2D(paintGrain,modelUv*vec2(.38,.55)).r-.543;
     float dryEdge=smoothstep(.018,.079,wash+(paper-.543)*.52);
     float strength=pressure*(1.-smoothstep(.008,.028,max(fwidth(modelUv.x),fwidth(modelUv.y))));
     outgoingLight*=1.+strength*clamp(wash*1.9,-.096,.096);
     outgoingLight+=strength*dryEdge*mix(vec3(.007,.014,.018),vec3(.062,.046,.019),visible*light);`:''}
     ${terrain||water||leaves?'':LIGHT_GLSL.rim}
     ${water?SEA_LIGHT_GLSL:''}
     // A gentle highlight shoulder preserves amber hues on pale sand/stone
     // instead of clipping the red channel into a flat yellow patch.
     if(paintShoulder>0.0){
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      if(peak>paintShoulder){float excess=peak-paintShoulder,room=1.0-paintShoulder;
       outgoingLight*=(paintShoulder+room*excess/(room+excess))/peak;}
     }
   `);
  };
  material.customProgramCacheKey=()=>`${baseKey}:painted-v14:${model}:${crop}:${water}:${terrain}:${painted}:${leaves}:${details}:${canopy}`;
  return material;
 }
 function setPainted(value){
  painted=value;renderer.toneMapping=painted?T.NoToneMapping:T.ACESFilmicToneMapping;
  lighting.setPainted(painted);for(const m of materials)m.needsUpdate=true;
 }
 setPainted(true);
 return {register,setPainted,setDaylight,setModelPaper(value){modelPaper.value=value},setPaper(value){paperAmount.value=value}};
}
