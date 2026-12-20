// Standalone, read-only checks of the runtime pose on the shipped assets.
// Run with node verify-moonrise.mjs. Inspect the WebGL renders separately.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import * as T from './dist/three.module.js';
import {GLTFLoader} from './dist/GLTFLoader.js';
import {applyFaceDetail} from './dist/face-detail.js';
import {lightPortrait} from './dist/portrait.js';
import {displayIndices} from './dist/yui-surface.js';
import {addMotion} from './dist/yui-motion.js';
import {addTrim} from './dist/yui-trim.js';

const read=name=>readFile(new URL('./dist/'+name,import.meta.url));
const [base,eyes,compressed]=await Promise.all(['yui-selected.glb','yui-eye-detail.glb','yui-chase-3f6ff47b.idx.gz'].map(read));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(base),'3f6ff47b618c04c8282a20702d323f5fa4f1eec6ac55bed9c188bab606c6a2b2');
assert.equal(sha(eyes),'8b391270ac38191884268f9940783b7f9c82d54770481a7c0ee5ab5bf1f4a5c3');
const loader=new GLTFLoader();
loader.register(()=>({name:'CPU',loadTexture:()=>Promise.resolve(new T.Texture())}));
const load=b=>loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const [{scene:model,animations},{scene:details}]=await Promise.all([load(base),load(eyes)]);
const get=name=>model.getObjectByName(name);
const head=get('Head'),headRest=head.quaternion.clone(),body=get('Yui_Selected_Original_Surface');
model.add(details);head.attach(details);
const {position:p,uv,skinIndex:j,skinWeight:w}=body.geometry.attributes;
const positions=p.array.slice(),joints=j.array.slice(),weights=w.array.slice(),atlas=sha(uv.array);
const full=displayIndices(body.geometry.index.array);
const bytes=gunzipSync(compressed);
const chase=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
assert(chase.length<full.length && chase.length%3===0 && chase.every(v=>v<p.count));
applyFaceDetail(body);
lightPortrait(model);
const trim=addTrim(model);
const update=addMotion(model,trim);
const bones=body.skeleton.bones;
assert.equal(sha(uv.array),atlas);
let changed=0,maxChange=0;
for(let i=0;i<p.count;i++){
  const start=i*3,x=positions[start],y=positions[start+1],z=positions[start+2];
  const delta=Math.hypot(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z);
  assert(Number.isFinite(delta));
  if(y>1.33 && delta>0) {changed++;maxChange=Math.max(delta,maxChange);}
  if(y>=1.395 || (Math.abs(x+.0075)<.012 && y>=1.365 && z>.17))
    assert.equal(delta,0,'Unexpected change to eye, mouth or upper face');
  const k=i*4;
  let sum=0;
  for(let n=k;n<k+4;n++){
    assert(w.array[n]>=-1e-6 && j.array[n]<bones.length);
    sum+=w.array[n];
    if(weights[n]>0 && (y>=1.30 || [1,9,10,11,13,14,15].includes(joints[n]))){
      assert.equal(j.array[n],joints[n],'Changed leg or head influence');
      assert.equal(w.array[n],weights[n]);
    }
  }
  assert(Math.abs(sum-1)<1e-5);
}
assert(changed>0 && maxChange<.01);
const mixer=new T.AnimationMixer(model),mat=new T.Matrix4(),v=new T.Vector3();
const world=name=>get(name).getWorldPosition(new T.Vector3());
const attachments=get('Yui • case fittings'),charm=get('Yui • charm swivel');
const compare=(a,b)=>assert(a.distanceTo(b)<.00001);
const poses=[];
for(const clip of animations){
  mixer.stopAllAction();
  const action=mixer.clipAction(clip).reset().play();
  const run=clip.name==='Run',jump=clip.name==='Jump';
  if(jump) {action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;}
  const dt=clip.duration/60;
  const samples=[];
  for(let n=0;n<=(run?180:60);n++){
    mixer.update(n?dt:0);
    head.quaternion.copy(headRest);
    update(dt,action,run||jump,jump,0,false);
    model.updateMatrixWorld(true);
    body.skeleton.update();
    assert(body.skeleton.boneMatrices.every(Number.isFinite));
    const hook=attachments.localToWorld(v.set(-.296,.951,-.481));
    compare(hook,charm.getWorldPosition(new T.Vector3()));
    const tip=new T.Vector3(0,-.14,0).applyMatrix4(charm.matrixWorld);
    assert(tip.y<hook.y-.12);
    mat.copy(head.matrixWorld).invert().multiply(details.matrixWorld);
    if(!poses.length)poses.push(mat.clone());
    assert(mat.elements.every((x,k)=>Math.abs(x-poses[0].elements[k])<1e-6));
    if(run && n>=120){
      const relative=name=>world(name).sub(world('Chest')).z;
      samples.push({hand:relative('WristL')-relative('WristR'),foot:relative('FootL')-relative('FootR'),
        tip:relative('TipsL'),head:relative('Head')});
    }
  }
  if(run){
    const amplitude=name=>Math.max(...samples.map(s=>s[name]))-Math.min(...samples.map(s=>s[name]));
    assert(samples[0].hand<-.15 && samples[30].hand>.15);
    assert(samples[0].foot>.15 && samples[30].foot<-.15);
    assert(amplitude('tip')>.02 && amplitude('head')<.04);
    console.log('Run cycle in metres', {wristDifferenceRange:amplitude('hand'),hairTravel:amplitude('tip')});
  }
}
console.log({checkedVertices:p.count,changedLowerFaceRegion:changed,maxChangeMetres:maxChange,
  bones:bones.length,fullTriangles:full.length/3,chaseTriangles:chase.length/3,passed:true});
