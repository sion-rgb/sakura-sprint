// Offline build only. Needs meshoptimizer 1.0.1. Does not rewrite the GLB.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {displayIndices} from './dist/yui-surface.js';
const {MeshoptSimplifier:opt}=createRequire(import.meta.url)('meshoptimizer/simplifier');
await opt.ready;
const input=await readFile(new URL('./dist/yui-selected.glb',import.meta.url));
assert.equal(createHash('sha256').update(input).digest('hex'),'3f6ff47b618c04c8282a20702d323f5fa4f1eec6ac55bed9c188bab606c6a2b2');
const n=input.readUInt32LE(12), json=JSON.parse(input.subarray(20,20+n));
function read(attribute,storage=Float32Array) {
  const view=json.bufferViews[json.accessors[attribute].bufferView];
  return new storage(input.buffer,input.byteOffset+28+n+view.byteOffset,view.byteLength/storage.BYTES_PER_ELEMENT);
}
const {attributes,indices}=json.meshes[4].primitives[0];
const p=read(attributes.POSITION), uv=read(attributes.TEXCOORD_0);
const original=read(indices,Uint32Array), full=displayIndices(original);
const visible=new Uint8Array(p.length/3), locked=new Uint8Array(p.length/3);
for(const i of full)visible[i]=1;
const key=i=>[0,1,2].map(c=>p[i*3+c].toFixed(5)).join(',');
const hidden=new Set();
for(const i of original)if(!visible[i]){
  assert(p[3*i]>.05 && p[3*i+1]>1.40 && p[3*i+2]>.21);
  hidden.add(key(i));
}
for(let i=0;i<visible.length;i++) {
  const height=p[i*3+1];
  if(height>1.30 || height<.35) locked[i]=1;
  if(visible[i] && height>1.40 && p[3*i+2]>.21)assert(!hidden.has(key(i)));
}
// Copy the entire head and footwear triangles verbatim. Only simplify the
// intervening fabric and limbs. Do not collapse edges at the cut boundaries.
const fixed=new Uint32Array(full.length), variable=new Uint32Array(full.length);
let fixedCount=0, variableCount=0;
for(let j=0;j<full.length;j+=3){
  if(locked[full[j]] || locked[full[j+1]] || locked[full[j+2]]){
    fixed.set(full.subarray(j,j+3),fixedCount);fixedCount+=3;
  }else{
    variable.set(full.subarray(j,j+3),variableCount);variableCount+=3;
  }
}
for(const i of fixed.subarray(0,fixedCount))locked[i]=1;
const [parts,error]=opt.simplifyWithAttributes(variable.subarray(0,variableCount),p,3,uv,2,[.26,.26],locked,300000,.0015,['ErrorAbsolute','Sparse']);
const chase=new Uint32Array(fixedCount+parts.length);
chase.set(fixed.subarray(0,fixedCount));
chase.set(parts,fixedCount);
const kept=new Uint8Array(visible.length);
for(const i of chase){assert(visible[i]);kept[i]=1;}
for(let i=0;i<locked.length;i++)if(visible[i]&&locked[i])assert(kept[i]);
assert(error<=.0015 && chase.length<full.length);
const zipped=gzipSync(chase,{level:9});
await writeFile(new URL('./dist/yui-chase-3f6ff47b.idx.gz',import.meta.url),zipped);
console.log({original:original.length/3,display:full.length/3,chase:chase.length/3,error,bytes:zipped.length,hiddenPositions:hidden.size});
