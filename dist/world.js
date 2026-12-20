import * as T from './three.module.js';
import {mergeGeometries} from './BufferGeometryUtils.js';

// One repeat interval for paving, lanterns and railings. Distance advances only
// when the game moves, while the water and the floating petals have their own clock.
export function createWorld(scene) {
  let seed=31917;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const range=(a,b)=>a+(b-a)*rnd();
  const standard=(color,extras={})=>new T.MeshStandardMaterial({color,roughness:.85,...extras});
  const basic=(color,extras={})=>new T.MeshBasicMaterial({color,...extras});
  const iron=standard('#303044',{metalness:.23}), gold=standard('#c09972',{metalness:.25,roughness:.45});
  const travel={value:0}, clock={value:0}, period=12;
  const add=(geometry,material,position=[0,0,0])=>{
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(...position);
    scene.add(mesh);
    return mesh;
  };
  const paint=(draw,w=512,h=w)=>{
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    return texture;
  };
  const batch=(pieces)=>{
    const merged=mergeGeometries(pieces);
    for(const piece of pieces)piece.dispose();
    return merged;
  };
  const block=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
  const placements=new T.Object3D();
  function instances(geometry,material,poses) {
    const mesh=new T.InstancedMesh(geometry,material,poses.length);
    poses.forEach(({pos,rot,scale,color},i)=>{
      placements.position.set(...pos);
      placements.rotation.set(...(rot||[0,0,0]));
      placements.scale.set(...(scale||[1,1,1]));
      placements.updateMatrix();
      mesh.setMatrixAt(i,placements.matrix);
      if(color)mesh.setColorAt(i,new T.Color(color));
    });
    scene.add(mesh);
    return mesh;
  }
  const glow=paint((ctx,w)=>{
    const r=w*.5, g=ctx.createRadialGradient(r,r,0,r,r,r);
    for(const [t,a] of [[0,1],[.15,.55],[.36,.17],[.7,.037],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,w);
  },128);

  scene.background=new T.Color('#303d59');
  scene.fog=new T.Fog('#b6a1bd',23,125);
  scene.add(new T.HemisphereLight('#d6e0ff','#706384',1.55));
  const key=new T.DirectionalLight('#dce9ff',2.1);
  key.position.set(20,30,-18);
  key.castShadow=true;
  const resolution=innerWidth<650?1024:2048;
  key.shadow.mapSize.set(resolution,resolution);
  key.shadow.bias=-.0003; key.shadow.normalBias=.018;
  Object.assign(key.shadow.camera,{left:-17,right:17,top:21,bottom:-15,near:.1,far:85});
  scene.add(key);
  const fill=new T.DirectionalLight('#ffe9db',1.5);fill.position.set(4,6,12);scene.add(fill);
  const rim=new T.DirectionalLight('#babdff',.72);rim.position.set(-6,5,-6);scene.add(rim);

  // Thin high cloud banks and lunar seas use one seeded single-channel texture.
  // Panorama colours are in display space to preserve the twilight gradient.
  const values=Uint8Array.from({length:256*256},()=>Math.floor(rnd()*256));
  const grain=new T.DataTexture(values,256,256,T.RedFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=grain.minFilter=T.LinearFilter; grain.needsUpdate=true;
  const sky=add(new T.SphereGeometry(185,44,26),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{grain:{value:grain},clock},
    vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir=position;
        gl_Position=projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader:`
      varying vec3 vDir;
      uniform sampler2D grain;
      uniform float clock;
      float mist(vec2 p){
        return dot(vec4(texture2D(grain,p).r,texture2D(grain,p*2.26).r,
          texture2D(grain,p*4.8).r,texture2D(grain,p*10.).r),vec4(.48,.27,.16,.09));
      }
      void main(){
        vec3 d=normalize(vDir);
        vec2 uv=d.xy/max(.01,-d.z);
        vec2 moon=vec2(.095,.121);
        float r=length(uv-moon);
        vec3 col=mix(vec3(1.,.758,.68),vec3(.55,.53,.75),smoothstep(-.04,.088,d.y));
        col=mix(col,vec3(.14,.205,.42),smoothstep(.065,.27,d.y));
        col=mix(col,vec3(.048,.083,.19),smoothstep(.24,.55,d.y));
        col+=vec3(.34,.29,.185)*exp(-r*9.)+vec3(.17,.14,.12)*exp(-abs(r-.033)*80.);
        if(r<.036){
          float sea=smoothstep(.3,.67,mist(uv*.33));
          col=mix(vec3(1.,.988,.92)-sea*vec3(.076,.072,.039),col,smoothstep(.032,.0335,r));
        }
        vec2 p=vec2(uv.x*.12+clock*.00018,uv.y*.65+uv.x*.052);
        float clouds=smoothstep(.42,.78,mist(p))*(1.-smoothstep(.02,.26,d.y));
        col=mix(col,vec3(1.,.785,.83),clouds*.42);
        float ridges=.017+.04*mist(vec2(uv.x*.11,.73))+.008*sin(uv.x*36.);
        col=mix(col,vec3(.615,.545,.695),.60*(1.-smoothstep(ridges-.001,ridges+.001,uv.y)));
        gl_FragColor=vec4(col,1.);
      }`
  }));
  sky.renderOrder=-100;
  const stars=[];
  for(let i=0;i<560;i++){
    const x=range(-1,1), y=range(.068,.56);
    if(Math.hypot(x-.095,y-.121)>.065)stars.push(x*125,y*125,-125);
  }
  const starsGeo=new T.BufferGeometry();
  starsGeo.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(starsGeo,new T.PointsMaterial({color:'#fff1e2',size:.17,
    transparent:true,fog:false,opacity:.62,depthWrite:false,blending:T.AdditiveBlending})));

  // Staggered slate stones, brass inlay and scattered sakura blown against the curb.
  const roadTex=paint((ctx,w,h)=>{
    ctx.fillStyle='#3e435f';ctx.fillRect(0,0,w,h);
    const dx=w/6, dy=h/14;
    for(let row=0;row<14;row++)for(let i=-1;i<6;i++){
      const x=dx*(i+(row%2)*.5), y=dy*row, tone=range(37,43);
      const stone=ctx.createLinearGradient(x,y,x+dx,y+dy);
      stone.addColorStop(0,'hsl(232 19% '+tone+'%)');
      stone.addColorStop(1,'hsl(226 22% '+(tone-4)+'%)');
      ctx.fillStyle=stone;
      ctx.fillRect(x+1,y+1,dx-2,dy-2);
      ctx.fillStyle='#c9ddff42';ctx.fillRect(x+2,y+2,dx-4,1.3);
    }
    for(let i=0;i<9500;i++){
      ctx.fillStyle=i%2?'#f2d2ff0c':'#18162517';
      ctx.fillRect(rnd()*w,rnd()*h,range(.5,7),range(.25,1.6));
    }
    for(const side of [-1,1]){
      const line=w*(.5+side/6);
      ctx.fillStyle='#d1b69c99';ctx.fillRect(line-1.5,0,3,h);
      ctx.fillStyle='#ccb5a19e';ctx.fillRect(w*(.5+side*.463),0,4,h);
      for(let i=0;i<4;i++){
        ctx.save();ctx.translate(line,h*(.5+i)/4);
        ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(0,-17);ctx.lineTo(6,0);ctx.lineTo(0,17);
        ctx.closePath();ctx.fillStyle='#ddbea1';ctx.fill();ctx.restore();
      }
      for(let i=0;i<230;i++){
        const x=w*(.5+side*(.48-Math.pow(rnd(),4)*.47));
        ctx.save();ctx.translate(x,rnd()*h);ctx.rotate(rnd()*6.28);
        ctx.fillStyle=i%2?'#f8cce8c9':'#e5add6b0';
        ctx.beginPath();ctx.ellipse(0,0,range(2,4),range(4,7),0,0,Math.PI*2);ctx.fill();ctx.restore();
      }
    }
  },1024,1536);
  roadTex.wrapT=T.RepeatWrapping;roadTex.repeat.y=14;roadTex.anisotropy=8;
  const slate=standard('#ffffff',{map:roadTex,roughness:.58});
  slate.customProgramCacheKey=()=>'canal-slate-v2';
  slate.onBeforeCompile=shader=>{
    shader.uniforms.travel=travel;
    shader.vertexShader='varying vec3 vStone;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvStone=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform float travel; varying vec3 vStone;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float offset=vStone.z-travel;
        float phase=offset*.523598776;
        float edge=4.35-abs(vStone.x);
        float dz=mod(offset+(vStone.x>0.?5.:11.),12.)-6.;
        float pool=exp(-.29*(edge*edge+.68*dz*dz));
        float streak=exp(-2.8*edge*edge-.10*(dz-1.6)*(dz-1.6));
        float shimmer=.47+.15*sin(15.*phase+sin(5.*vStone.x))*
          (1.-smoothstep(.08,.4,fwidth(offset)));
        outgoingLight+=vec3(.35,.135,.046)*(pool+.55*streak*shimmer)*smoothstep(.1,2.,abs(vStone.x));
        vec2 towards=normalize(cameraPosition.xz-vStone.xz);
        float lunar=towards.x+.095+.016*sin(8.*phase);
        outgoingLight+=vec3(.046,.061,.112)*exp(-42.*lunar*lunar)*shimmer;
        #include <opaque_fragment>`);
  };
  const deck=add(new T.PlaneGeometry(9,period*14),slate,[0,0,-66]);
  deck.rotation.x=-Math.PI/2;deck.receiveShadow=true;
  const water=add(new T.PlaneGeometry(210,245),new T.ShaderMaterial({
    uniforms:{clock,travel,grain:{value:grain}},vertexShader:`
      varying vec3 w;
      void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`
      varying vec3 w;
      uniform float clock,travel;
      uniform sampler2D grain;
      void main(){
        vec2 p=w.xz;
        vec2 st=p*vec2(.005,.024);
        float flow=texture2D(grain,st+vec2(.002,-.004)*clock).r-.5;
        float ripple=texture2D(grain,st*2.62+vec2(-.003,.005)*clock).r-.5;
        float calm=1.-smoothstep(.085,.37,fwidth(p.y));
        float l=.47+flow*.8+ripple*.65*calm;
        vec3 col=mix(vec3(.085,.14,.245),vec3(.33,.4,.58),l*.53);
        float drift=p.y-travel+flow*3.+ripple*2.2;
        float pulse=.5+.5*cos((drift-(p.x>0.?1.:7.))*.523599);
        col+=vec3(.78,.39,.175)*pow(pulse,10.)*l*l;
        float moon=normalize(w-cameraPosition).x-.095+.07*flow;
        col+=vec3(.71,.72,.98)*exp(-90.*moon*moon)*pow(max(0.,l),3.);
        gl_FragColor=vec4(mix(col,vec3(.63,.56,.72),smoothstep(6.,118.,-p.y)),1.);
      }`
  }),[0,-.78,-95]);water.rotation.x=-Math.PI/2;

  // Adjacent repeats share one draw per finish. Each row spans beyond both
  // camera limits so wrapping by one interval never pops into the foreground.
  const lane=[], posts=[], lamps=[];
  for(const side of [-1,1]){
    for(let z=12;z>=-150;z-=3)posts.push({pos:[side*4.76,0,z]});
    for(let z=side>0?1:7;z>=-150;z-=period){
      lamps.push({pos:[side*4.76,0,z],rot:[0,side>0?0:Math.PI,0]});
    }
  }
  const slab=standard('#7d7891');
  const curb=add(batch([-1,1].flatMap(s=>[
    block(s*4.7,-.14,-66,.44,.58,168),block(s*4.7,.15,-66,.57,.11,168)
  ])),slab);curb.receiveShadow=true;
  add(batch([-1,1].flatMap(s=>[
    block(s*4.76,1.05,-66,.082,.068,168),block(s*4.76,.38,-66,.055,.055,168)
  ])),iron);
  const tube=(p,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v))),9,r,5,false);
  const rail=batch([new T.CylinderGeometry(.043,.07,.94,7).translate(0,.65,0),
    ...[-1,1].map(s=>tube([[0,.4,1.5],[0,.66,1.5+s*.77],[0,.95,1.5+s*.63],[0,.9,1.5+s*.31]],.017))]);
  const fence=instances(rail,iron,posts);fence.castShadow=true;lane.push(fence);
  lane.push(instances(batch([new T.SphereGeometry(.087,8,5).translate(0,1.15,0),
    block(0,.695,1.5,.018,.58,.018),
    new T.SphereGeometry(.095,4,2).scale(.53,1.9,1).translate(0,.76,1.5)]),gold,posts));

  const arm=tube([[0,2.56,0],[-.06,2.93,0],[-.43,3.01,0],[-.53,2.77,0]],.028);
  const frame=[arm,block(0,.27,0,.29,.2,.29),new T.CylinderGeometry(.043,.063,2.37,8).translate(0,1.48,0),
    new T.ConeGeometry(.41,.20,4).rotateY(Math.PI/4).translate(-.53,2.70,0),
    block(-.53,1.99,0,.46,.091,.46),block(-.53,2.605,0,.48,.065,.48)];
  for(const x of [-.185,.185])for(const z of [-.185,.185])frame.push(block(x-.53,2.30,z,.032,.58,.032));
  const lampsIron=instances(batch(frame),iron,lamps);lampsIron.castShadow=true;lane.push(lampsIron);
  lane.push(instances(batch([
    block(-.53,2.50,0,.402,.025,.402),block(-.53,2.10,0,.402,.025,.402),block(-.53,1.93,0,.15,.08,.15),
    new T.SphereGeometry(.062,4,2).scale(1,1.6,1).translate(-.53,1.8,0),
    new T.CylinderGeometry(.07,.068,.09,8).translate(0,2.35,0)
  ]),gold,lamps));
  lane.push(instances(block(-.53,2.30,0,.36,.56,.36),basic('#ffdfaa',{toneMapped:false}),lamps));
  // Additive glow sits on the near side of the glass, not hidden inside it.
  lane.push(instances(new T.PlaneGeometry(2.6,2.6),
    basic('#ffb565',{map:glow,transparent:true,blending:T.AdditiveBlending,opacity:.73,
      depthWrite:false,toneMapped:false}),
    lamps.map(({pos:[x,,z]})=>({pos:[x-Math.sign(x)*.53,2.3,z+.24]}))));

  // Tiled eaves, framing, staggered windows on both the canal and gable sides.
  // The far ridge stays on the horizon while nearer buildings move past us.
  const roofs=[],walls=[],woodwork=[],windows=[],nearTown=[];
  const warm=['#ffdb9c','#f8ba7a','#f3cec0','#afbbf4','#e99863'];
  const win=(x,y,z,w,h,d)=>windows.push({pos:[x,y,z],scale:[w,h,d],color:warm[Math.floor(rnd()*warm.length)]});
  for(const s of [-1,1]){
    for(let i=0;i<23;i++){
      const width=range(4,8), depth=range(4.1,6.6),height=range(2.6,7.6);
      const x=s*range(18,23), z=10-i*7;
      walls.push({pos:[x,height*.5-.5,z],scale:[width,height+1,depth],
        color:['#393451','#444464','#484363','#505675'][i%4]});
      const front=z+depth*.5, bank=x-s*width*.5;
      roofs.push({pos:[x,height+.65,z],scale:[width+.8,1.4,depth+.8]});
      for(const side of [-1,1]){
        woodwork.push({pos:[x+side*width*.485,height*.5,front],scale:[.12,height,.18]});
      }
      for(let y=height-1;y>.40;y-=1.66){
        woodwork.push({pos:[x,y+.76,z],scale:[width+.15,.13,depth+.18]});
        woodwork.push({pos:[x,y+.17,z],scale:[width+.15,.044,depth+.18]});
        for(let k=-1;k<2;k++)if(rnd()>.2){
          win(bank-s*.025,y,z+k*1.2,.05,.64,.55);
        }
        for(let k=-1;k<2;k++)if(rnd()>.28){
          const center=x+k*width*.27;
          win(center-.17,y,front+.02,.27,.73,.04);
          win(center+.17,y,front+.02,.27,.73,.04);
        }
      }
    }
  }
  // One town silhouette at the end of the bridge keeps the vanishing point alive.
  const ridge=[],shutters=[];
  for(let i=-25;i<=25;i++){
    const height=range(2.5,7.7)+Math.abs(i)*.33+Math.sin(i)*1.6,x=i*3.3;
    const z=range(-143,-130);
    ridge.push({pos:[x,height*.5,z],scale:[range(3.3,5),height,4],color:i%2?'#ac9ebd':'#b49eba'});
    for(let y=1;y<height-1;y+=1.2)for(let k=-1;k<=1;k++)if(rnd()>.62)
      shutters.push({pos:[x+k*.93,y,z+2.03],scale:[.36,.48,.06]});
  }
  const cube=new T.BoxGeometry(1,1,1);
  instances(cube,basic('#ffffff',{toneMapped:false,fog:false}),ridge);
  instances(cube,basic('#eabfb4',{toneMapped:false,fog:false}),shutters);
  // Duplicate one complete row beyond the far edge for a seamless parallax loop.
  for(const row of [walls,roofs,woodwork,windows]){
    const tile=row.map(({pos:[x,y,z],...rest})=>({pos:[x,y,z-161],...rest}));
    row.push(...tile);
  }
  nearTown.push(instances(cube,standard('#ffffff'),walls),
    instances(new T.ConeGeometry(.707,1,4).rotateY(Math.PI/4),standard('#28293e'),roofs),
    instances(cube,standard('#322e41'),woodwork),
    instances(cube,basic('#ffffff',{toneMapped:false}),windows));

  // Hand-drawn five-petal clusters layered along the twig tips. An alpha-tested
  // cutout catches moonlight and casts dappled shadows at two triangles a spray.
  const blossom=paint((ctx,w)=>{
    ctx.translate(w/2,w/2);
    for(let i=0;i<116;i++){
      const a=i*2.4, r=range(.01,.42)*w;
      ctx.save();
      ctx.translate(Math.cos(a)*r,Math.sin(a)*r*.82);
      ctx.rotate(rnd()*Math.PI);
      const scale=range(3.8,8.5);
      ctx.scale(scale,scale);
      ctx.fillStyle=i<36?'#ad97bb':i%3===0?'#edc3d7':i%3===1?'#fff7fc':'#f6dbed';
      for(let j=0;j<5;j++){
        ctx.rotate(2*Math.PI/5);
        ctx.beginPath();
        ctx.moveTo(0,0);ctx.bezierCurveTo(-1.4,-.98,-.6,-2,0,-1.56);
        ctx.bezierCurveTo(.6,-2,1.4,-.98,0,0);ctx.fill();
      }
      ctx.beginPath();ctx.arc(0,0,.33,0,Math.PI*2);ctx.fillStyle='#b96585';ctx.fill();
      ctx.restore();
    }
  },256);
  const flowers=standard('#ffffff',{map:blossom,side:T.DoubleSide,alphaTest:.38,
    alphaToCoverage:true,emissiveMap:blossom,emissive:'#aa6681',emissiveIntensity:.27});
  const trees=[],flowerPos=[],basePos=[];
  const cherryRow=36, variants=4;
  const branches=[];
  for(let i=0;i<variants;i++){
    const side=i%2?1:-1, x=side*6.56,z=3-i*9;
    const branch=(points,r)=>{
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const geometry=new T.TubeGeometry(path,7,r,5,false);
      const pos=geometry.attributes.position;
      for(let k=0;k<=7;k++){
        const center=path.getPointAt(k/7),taper=1-k/7*.68;
        for(let a=0;a<6;a++){
          const p=k*6+a;
          pos.setXYZ(p,center.x+(pos.getX(p)-center.x)*taper,
            center.y+(pos.getY(p)-center.y)*taper,center.z+(pos.getZ(p)-center.z)*taper);
        }
      }
      branches.push(geometry.translate(x,0,z));
    };
    branch([[0,.27,0],[-side*.25,1.35,.1],[-side*.2,2.5,.22],[-side*.83,3.99,.12]],.21);
    for(let j=0;j<14;j++){
      const a=j*2.399+range(-.35,.35),h=range(3.1,5.8),r=range(1.4,3.18);
      const end=[Math.sin(a)*r-side*.48,h,Math.cos(a)*r];
      if(Math.abs(x+end[0])<4){
        end[0]=-side*2.76;
        end[1]=Math.max(end[1],4.2);
      }
      const elbow=[end[0]*.58,h*.81,end[2]*.64];
      branch([[-side*.25,1.5+Math.min(.75,j*.063),.1],[-side*.61,h*.67,end[2]*.27],elbow,end],range(.045,.112));
      for(let k=0;k<3;k++){
        const tip=[end[0]+range(-.63,.63),end[1]+range(-.44,.53),end[2]+range(-.63,.63)];
        if(k)branch([elbow,[end[0]*.92,end[1]-.16,end[2]*.96],tip],.034);
        for(let b=0;b<3;b++){
          const size=range(.69,1.32);
          const xx=side*Math.max(3.53,Math.abs(x+tip[0]+range(-.44,.44)));
          flowerPos.push({pos:[xx,tip[1]+range(-.3,.36),tip[2]+z+range(-.48,.48)],
            rot:[range(-.82,.78),range(-.9,.9),range(-.64,.64)],scale:[size,size*.91,1],
            color:tip[1]<3.96?'#d7bdd9':b===1?'#ffe1ed':'#fff8ff'});
        }
      }
    }
    basePos.push({pos:[x,0,z]});
    for(let j=0;j<21;j++)flowerPos.push({pos:[x+range(-.95,.95),.36,z+range(-.95,.95)],
      rot:[-1.1,0,rnd()*6.28],scale:[.38,.38,.38],color:'#faccec'});
  }
  const repeat=poses=>Array.from({length:6},(_,k)=>poses.map(({pos:[x,y,z],...pose})=>
    ({...pose,pos:[x,y,z+(1-k)*cherryRow]}))).flat();
  const bark=instances(batch(branches),standard('#443040'),repeat([{pos:[0,0,0]}]));
  const petals=instances(new T.PlaneGeometry(1,1),flowers,repeat(flowerPos));
  bark.castShadow=petals.castShadow=true;
  trees.push(bark,petals,instances(batch([block(0,-.26,0,2.4,1,2.4),
    block(0,.25,0,2.54,.11,2.54)]),slab,repeat(basePos)));

  const falling=new T.Shape();
  falling.moveTo(0,-.064);falling.bezierCurveTo(-.07,0,-.061,.069,0,.043);
  falling.bezierCurveTo(.063,.066,.071,0,0,-.064);
  const fall=Array.from({length:260},()=>({pos:[range(-10,10),range(.18,8),range(-85,13)],
    r:rnd()*6.28,size:range(.52,1.06),color:rnd()>.5?'#ffe6ee':'#ffc2df'}));
  const drifting=instances(new T.ShapeGeometry(falling,4),basic('#ffffff',{side:T.DoubleSide,toneMapped:false}),fall);
  drifting.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drifting.frustumCulled=false;
  const motes=[];
  for(let i=0;i<142;i++)motes.push((i%2?1:-1)*range(2.35,7),range(.31,3.9),range(-88,12));
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(motes,3));
  scene.add(new T.Points(points,new T.PointsMaterial({map:glow,color:'#ffdb8a',size:.26,
    transparent:true,opacity:.82,depthWrite:false,blending:T.AdditiveBlending})));

  return {
    update(dt,time,speed){
      const dz=speed*dt;
      clock.value=time;
      travel.value=(travel.value+dz)%period;
      roadTex.offset.y=travel.value/period;
      for(const mesh of lane)mesh.position.z=travel.value;
      for(const mesh of trees)mesh.position.z=(mesh.position.z+dz)%cherryRow;
      for(const mesh of nearTown)mesh.position.z=(mesh.position.z+dz*.53)%161;
      for(let i=0;i<fall.length;i++){
        const p=fall[i],v=p.pos;
        v[2]+=dz*.7; v[1]-=dt*(.22+p.size*.12); v[0]+=Math.sin(time*.83+p.r)*dt*.27;
        if(v[2]>13)v[2]-=98;
        if(v[1]<.1)v[1]=8;
        placements.position.set(...v);
        placements.rotation.set(time*.89+p.r,time*.58+p.r,time*.55+p.r);
        placements.scale.setScalar(p.size);placements.updateMatrix();
        drifting.setMatrixAt(i,placements.matrix);
      }
      drifting.instanceMatrix.needsUpdate=true;
    }
  };
}
