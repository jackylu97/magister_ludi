import * as T from 'three';

const BUNDLE_MAGIC='MLAB';
const ARRAYS={Float32Array,Uint32Array,Uint16Array,Uint8Array,Int16Array,Int8Array};

/** One file: a JSON header naming every buffer, then the buffers themselves. */
export function describeGeometryBundle(assets, names, version){
 const kit=[],chunks=[];let offset=0;
 const put=array=>{
  const padding=(4-(offset%4))%4;
  if(padding){chunks.push(new Uint8Array(padding));offset+=padding}
  const at=offset,bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
  chunks.push(bytes);offset+=bytes.byteLength;
  return {type:array.constructor.name,byteOffset:at,count:array.length};
 };
 const describe=geometry=>{
  const attributes={};
  for(const [name,attribute]of Object.entries(geometry.attributes))
   attributes[name]={itemSize:attribute.itemSize,normalized:attribute.normalized,...put(attribute.array)};
  const box=geometry.boundingBox;
  return {attributes,...(geometry.userData.piece ? {piece:geometry.userData.piece} : {}),index:geometry.index?put(geometry.index.array):null,
   boundingBox:box?{min:box.min.toArray(),max:box.max.toArray()}:null};
 };
 for(const name of names){
  const geometry=assets[name];
  if(!geometry)throw new Error(`geometry bundle is missing ${name}`);
  kit.push({name,geometry:describe(geometry)});
 }
 return {header:{version,kit},chunks,bytes:offset};
}

export function readGeometryBundle(buffer, names, version){
 const view=new DataView(buffer);
 if(String.fromCharCode(view.getUint8(0),view.getUint8(1),view.getUint8(2),view.getUint8(3))!==BUNDLE_MAGIC)throw new Error('not an asset bundle');
 const headerBytes=view.getUint32(4,true),dataAt=8+headerBytes+((4-((8+headerBytes)%4))%4);
 const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,headerBytes)));
 if(header.version!==version)throw new Error(`geometry bundle is ${header.version}, renderer wants ${version}`);
 if(header.kit.length!==names.length)throw new Error('geometry bundle kit size differs');
 // Refuse on the header alone, before a single buffer is built: a bundle the
 // renderer will not use must leave nothing behind for the fallback to trip on.
 for(const [i,entry]of header.kit.entries())
  if(entry.name!==names[i])throw new Error(`geometry bundle names ${entry.name} where the renderer wants ${names[i]}`);
 const build=description=>{
  const geometry=new T.BufferGeometry();
  for(const [name,a]of Object.entries(description.attributes)){
   const Array_=ARRAYS[a.type];if(!Array_)throw new Error(`geometry bundle attribute type ${a.type}`);
   geometry.setAttribute(name,new T.BufferAttribute(new Array_(buffer,dataAt+a.byteOffset,a.count),a.itemSize,a.normalized));
  }
  if(description.index){
   const Array_=ARRAYS[description.index.type];if(!Array_)throw new Error(`geometry bundle index type ${description.index.type}`);
   geometry.setIndex(new T.BufferAttribute(new Array_(buffer,dataAt+description.index.byteOffset,description.index.count),1));
  }
  if(description.piece)geometry.userData.piece=description.piece;
  if(description.boundingBox)geometry.boundingBox=new T.Box3(new T.Vector3(...description.boundingBox.min),new T.Vector3(...description.boundingBox.max));
  return geometry;
 };
 const built=new Map();
 try {
  for(const entry of header.kit)built.set(entry.name,build(entry.geometry));
  return built;
 }catch(error){
  for(const geometry of built.values())geometry.dispose();
  throw error;
 }
}
