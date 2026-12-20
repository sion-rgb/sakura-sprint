import * as T from './three.module.js';

const {damp, lerp} = T.MathUtils;
const smooth = (start,end,value) => T.MathUtils.smoothstep(value,start,end);
const vec = (x,y,z) => new T.Vector3(x,y,z);
const caseCentre = vec(-.176,1.036,-.181);
const incline = .251, cant = .108;

// All positions below are in the selected model's rest space (metres).
// Use the actual leather, stitching, chain and plush meshes. Their GLB skin
// weights are rigid, so give each assembly a single physical pivot instead.
function mountCase(model,back,fittings) {
  function rigidParts(name,offset) {
    const source=model.getObjectByName(name);
    const group=new T.Group();
    group.position.copy(offset);
    source.traverse(part=>{
      if(!part.isMesh)return;
      const piece=new T.Mesh(part.geometry,part.material);
      piece.name=part.name;
      group.add(piece);
    });
    source.removeFromParent();
    return group;
  }
  const shell=rigidParts('Instrument_case_-_separate_attachment001',vec(.180,-1.075,.405));
  shell.add(fittings);
  const mount=new T.Group();
  mount.name='Yui • shoulder mount';
  mount.position.copy(caseCentre);
  mount.rotation.set(incline,0,cant);
  mount.scale.set(.94,.91,.94);
  mount.add(shell);
  back.add(mount);

  // Fold the original projecting handles flat on the inner panel.
  for(const part of shell.children){
    if(!['Black leather piping','Muted antique silver'].includes(part.material.name))continue;
    const p=part.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getZ(i)>-.349)p.setZ(i,-.349+(p.getZ(i)+.349)*.11);
  }
  // The old straight straps passed over the hair. Route the webbing under it,
  // from the top panel to the two existing dark shoulder seams.
  const leather=model.getObjectByName('Instrument_case_strap').material;
  for(const id of ['Instrument_case_strap','Instrument_case_strap001'])model.getObjectByName(id).removeFromParent();
  for(const side of [-1,1]){
    const path=new T.CatmullRomCurve3([
      vec(-.174,1.255,-.086),vec(side*.116,1.261,-.019),
      vec(side*.111,1.267,.088),vec(side*.115,1.228,.143),vec(side*.101,1.17,.141)
    ]);
    const geo=new T.PlaneGeometry(.028,1,1,18);
    const p=geo.attributes.position;
    for(let i=0;i<=18;i++){
      const a=path.getPointAt(i/18);
      for(let j=0;j<=1;j++)p.setXYZ(i*2+j,a.x+(j-.5)*.028,a.y,a.z);
    }
    geo.computeVertexNormals();
    leather.side=T.DoubleSide;
    const strap=new T.Mesh(geo,leather);
    strap.name='Yui • shoulder webbing';
    back.add(strap);
  }
  const pendant=new T.Group();
  pendant.name='Yui • charm swivel';
  shell.updateWorldMatrix(true,false);
  // The chain starts at the bottom of the new brass ring. Cancel the case
  // incline so gravity keeps the plush vertical when she is standing.
  pendant.position.copy(shell.localToWorld(vec(-.296,.951,-.481)));
  pendant.add(rigidParts('Black_cat_charm_-_separate_attachment001',vec(.270,-.980,-.270)));
  back.add(pendant);
  return pendant;
}

// Rotate in character space regardless of the different local roll of each
// exported bone. Start every frame at the saved bind pose, after the mixer.
function joint(bone) {
  const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
  const inverse=parent.clone().invert();
  const rest=parent.multiply(bone.quaternion);
  const angles=new T.Euler();
  return (x,y,z)=>bone.quaternion.setFromEuler(angles.set(x,y,z,'ZYX')).premultiply(inverse).multiply(rest);
}

function fitMotion(model,back,locksMesh) {
  const surface=model.getObjectByName('Yui_Selected_Original_Surface');
  const {position,skinIndex,skinWeight}=surface.geometry.attributes;
  const bones=surface.skeleton.bones.slice(), inverse=surface.skeleton.boneInverses.slice();
  const index=name=>bones.indexOf(model.getObjectByName(name));
  const chest=index('Chest');
  function hinge(name,parent,point) {
    const bone=new T.Bone();
    bone.name=name;
    bone.position.copy(point);
    model.add(bone);
    parent.attach(bone);
    bone.updateWorldMatrix(true,false);
    bone.slot=bones.length;
    bones.push(bone);
    inverse.push(bone.matrixWorld.clone().invert());
    return bone;
  }
  const sides=[1,-1].map(s=>{
    const id=s>0?'L':'R';
    const upper=index('Arm'+id),lower=index('Forearm'+id);
    const wrist=hinge('Wrist'+id,bones[lower],vec(s*.331,.863,.204));
    const fingers=hinge('Fingers'+id,wrist,vec(s*.36,.83,.207));
    const ribbon=hinge('Tie'+id,bones[lower],vec(s*.311,.835,.272));
    const lengths=hinge('Hair'+id,back,vec(s*.095,1.332,.035));
    const ends=hinge('Tips'+id,lengths,vec(s*.191,1.126,-.090));
    return {s,upper,lower,wrist,fingers,ribbon,lengths,ends,coat:index('Coat'+id),
      arm:bones[upper],forearm:bones[lower],shoulder:joint(bones[upper]),elbow:joint(bones[lower]),
      hand:joint(wrist),curl:joint(fingers)};
  });

  // The cuffs lie just over the skirt, with a gap of a few millimetres.
  // Use smooth rest-space weights shared by vertices split at UV seams.
  for(let i=0;i<position.count;i++){
    const y=position.getY(i);
    if(y<.49 || y>1.33)continue;
    const x=position.getX(i),ax=Math.abs(x),z=position.getZ(i);
    const side=sides[x>0?0:1];
    const centreX=caseCentre.x-(y-caseCentre.y)*Math.tan(cant)/Math.cos(incline);
    const underCase=(1-smooth(.08,.218,Math.abs(x-centreX)))*smooth(.49,.65,y)*(1-smooth(1.235,1.33,y));
    if(z<0 && underCase>0){
      // Ease the long hair down against the inner face of the case. Retain
      // thickness through the bend, without pushing a flat slice through it.
      const plane=caseCentre.z+(y-caseCentre.y)*Math.tan(incline)+.056;
      const depth=Math.max(0,-plane);
      const fitted=-depth*Math.tanh(-z/Math.max(.001,depth));
      position.setZ(i,lerp(z,fitted,underCase));
    }
    if(y<.61 || y>1.25)continue;
    // Preserve the disconnected leg islands, including skirt-level hip joints.
    if(y<.834 && ax<.147 && z>.035)continue;
    // Keep the waist plush on its own strap through both arm extremes.
    const waist=smooth(.042,.078,-x)*(1-smooth(.154,.174,-x))*
      smooth(.834,.854,y)*(1-smooth(.974,1.001,y))*smooth(.22,.244,z);
    const parting=.02+.052*smooth(1.002,1.117,y);
    if((ax>.097 || waist>0) && z>parting && y<1.245){
      const inner=.093+.089*(1-smooth(.738,1.022,y));
      const cuff=Math.max(smooth(.724,.816,y),smooth(.224,.275,ax)*smooth(.694,.758,y),
                           smooth(.218,.254,z)*smooth(.59,.63,y)*smooth(.251,.284,ax));
      const belt=(1-smooth(.155,.192,ax))*smooth(.21,.246,z);
      const sleeve=smooth(inner,inner+.091,ax)*smooth(parting,parting+.048,z)*
        (1-smooth(1.108,1.245,y))*cuff*(1-belt);
      const lower=1-smooth(.988,1.118,y);
      const hand=smooth(.314,.342,ax)*(1-smooth(.83,.88,y))*smooth(.148,.176,z)*(1-smooth(.247,.258,z));
      const tail=(1-smooth(.782,.852,y))*smooth(.234,.264,z)*smooth(.249,.284,ax);
      const base=(1-sleeve)*(1-waist)*.65*(1-smooth(.82,1.02,y));
      if(hand>0){
        const tips=smooth(.322,.368,ax)*(1-smooth(.815,.845,y));
        // Bring the spread fingertips together across the width of the palm.
        const grip=hand*tips;
        const centre=side.s*(.355+.84*(.83-y));
        position.setZ(i,lerp(z,.207,.45*grip));
        position.setX(i,lerp(x,centre,.4*grip));
        skinIndex.setXYZW(i,side.lower,side.wrist.slot,side.fingers.slot,side.ribbon.slot);
        skinWeight.setXYZW(i,(1-hand)*(1-tail),hand*(1-tips),hand*tips,tail*(1-hand));
      }else if(tail>0){
        skinIndex.setXYZW(i,chest,side.coat,side.lower,side.ribbon.slot);
        skinWeight.setXYZW(i,1-sleeve-base,base,sleeve*(1-tail),sleeve*tail);
      }else if(sleeve>0 || ax>.15 || waist>0){
        skinIndex.setXYZW(i,chest,side.upper,side.lower,side.coat);
        skinWeight.setXYZW(i,1-sleeve-base,sleeve*(1-lower),sleeve*lower,base);
      }
    }
    const locks=smooth(.718,.962,y)*(1-smooth(1.04,1.25,y))*
      Math.max(smooth(.106,.285,ax)*(1-smooth(parting-.092,parting,z)),smooth(.073,.22,-z))*(1-underCase);
    if(z<=parting && y>.72){
      const tip=locks*smooth(.165,.385,ax)*(1-smooth(.985,1.15,y));
      const coat=(1-locks)*.65*(1-smooth(.82,1.02,y));
      if(ax<.165){
        const left=smooth(-.132,.132,x)*locks;
        skinIndex.setXYZW(i,chest,side.coat,sides[0].lengths.slot,sides[1].lengths.slot);
        skinWeight.setXYZW(i,1-locks-coat,coat,left,locks-left);
      }else{
        skinIndex.setXYZW(i,chest,side.coat,side.lengths.slot,side.ends.slot);
        skinWeight.setXYZW(i,1-locks-coat,coat,locks-tip,tip);
      }
    }
  }
  surface.bind(new T.Skeleton(bones,inverse),surface.bindMatrix);
  // Fine outer locks share the primary hair controls, extending the motion
  // past the heavier part of each lock. The roots remain on the original hair.
  const geo=locksMesh.geometry,p=geo.attributes.position;
  const joints=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4);
  const weights=new T.Float32BufferAttribute(new Float32Array(p.count*4),4);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i),side=sides[x>0?0:1];
    const root=smooth(1.05,1.33,y);
    const end=1-smooth(.869,1.117,y);
    joints.setXYZW(i,chest,side.lengths.slot,side.ends.slot,0);
    weights.setXYZW(i,root,1-root-end,end,0);
  }
  geo.setAttribute('skinIndex',joints);
  geo.setAttribute('skinWeight',weights);
  locksMesh.bind(surface.skeleton,surface.bindMatrix);
  model.add(locksMesh);
  return sides;
}

export function addMotion(model,{fittings,locks}) {
  const back=new T.Group();
  back.name='Yui • chest space';
  model.add(back);
  const charm=mountCase(model,back,fittings);
  const chest=model.getObjectByName('Chest'),head=model.getObjectByName('Head');
  chest.attach(back);
  const sides=fitMotion(model,back,locks);
  const spine=joint(chest);
  const fall=new T.Euler(),pendulum=new T.Quaternion();
  let clock=0,pace=0,turn=0,swing=0,follow=0,lift=0,air=0;
  return (dt,action,running,jumping,lateral,still)=>{
    const progress=action.time/action.getClip().duration;
    const phase=progress*Math.PI*2;
    clock+=dt;
    pace=damp(pace,running?1:0,11,dt);
    turn=damp(turn,lateral,6,dt);
    air=damp(air,jumping?Math.sin(Math.PI*progress):0,14,dt);
    swing=damp(swing,running&&!jumping?Math.cos(phase+.34):0,23,dt);
    follow=damp(follow,swing,8,dt);
    lift=damp(lift,Math.abs(swing),10,dt);
    const breeze=still&&!running?0:Math.sin(clock*1.77)+.35*Math.sin(clock*3.19);
    const lean=.072*pace-.046*air;
    spine(lean,.078*swing,-.019*follow);
    head.rotateX(-lean*.83);
    head.rotateY(-.060*swing);
    for(const {s,arm,forearm,shoulder,elbow,hand,curl,ribbon,lengths,ends} of sides){
      const swingArm=s*swing,lag=s*follow;
      const rest=(1-pace)*.024*breeze;
      const shoulderAngle=.064+pace*.347+.435*swingArm-.245*air+rest*s;
      const elbowAngle=-.182-1.272*pace+.112*lag+.22*air-rest;
      shoulder(shoulderAngle,-s*.06,-s*(.117-.085*pace-.22*air));
      elbow(elbowAngle,-s*(.095+.255*pace-.065*swingArm),-s*(.146+.255*pace));
      hand(.05-.205*pace+.12*lag,-s*(.28+.255*pace),-s*(.39+.065*pace+.06*lag));
      curl(.06+.20*pace,-s*(.096+.18*pace),-s*(.38+1.74*pace-.08*lag));
      // Let gravity pull each loose tie down from its moving cuff. Cancel the
      // arm rotation while keeping the torso turn and a lag along the stride.
      pendulum.setFromEuler(fall.set(.035+lag*.15+.265*pace-.15*air,-s*.12,s*(.045+.4*pace)));
      ribbon.quaternion.copy(arm.quaternion).multiply(forearm.quaternion).invert()
        .multiply(back.quaternion).multiply(pendulum);
      lengths.rotation.set(.028*breeze+s*.038*follow+.09*pace+.082*air, .05*follow,
        .043*breeze+.073*follow+turn*.16+s*(.026*pace+.03*air));
      ends.rotation.set(.064*Math.sin(clock*2.28+s)*(still&&!running?0:1)+.16*pace+.12*air,
        .076*breeze+.143*follow,.055*breeze+.17*(follow-swing)+.11*turn+s*(.22*(lift-pace*.54)+.09*air));
    }
    charm.rotation.set(-.091-.109*pace+.17*follow-.12*air,-2.53+.083*breeze+.105*follow,
      -.13+.109*follow+.16*turn,'ZXY');
  };
}
