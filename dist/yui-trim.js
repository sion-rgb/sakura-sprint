import * as T from './three.module.js';
import {mergeGeometries} from './BufferGeometryUtils.js';

// Coordinates measured on the selected GLB at rest, in mm. Each set of
// ornaments shares a draw call and inherits its original bone's motion.
export function addTrim(model) {
  const v = xyz => new T.Vector3(...xyz);
  const silver='#dfc6b4', antique='#ac8e80', silk='#343043', ink='#211f31', white='#fff4ee', pearl='#eeddd5';
  const head=[], hair=[], chest=[], left=[], right=[],bootL=[],bootR=[],fittings=[],lengths=[];
  function paint(group,geo,shade) {
    const colors=new Float32Array(geo.attributes.position.count*3),color=new T.Color(shade);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    geo.deleteAttribute('uv');
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    group.push(geo);
  }
  const bead=(group,point,scale,shade,angle=0)=>{
    paint(group,new T.SphereGeometry(1,10,7).scale(...scale).rotateZ(angle).translate(...point),shade);
  };
  const cord=(group,points,r,shade)=>{
    const path=new T.CatmullRomCurve3(points.map(v));
    paint(group,new T.TubeGeometry(path,Math.max(4,points.length*3),r,5),shade);
  };
  const drop=(group,point,scale,shade)=>{
    const gem=new T.OctahedronGeometry(1);
    gem.setIndex([...Array(gem.attributes.position.count).keys()]);
    paint(group,gem.scale(...scale).translate(...point),shade);
  };
  // Tapered locks are closed, elliptical sections along measured guides.
  // A slim shadow edge and a satin highlight follow each strand as it turns.
  function lock(points,width,shade,thickness=.32,parts=hair){
    const path=new T.CatmullRomCurve3(points.map(v)), n=24, sides=6;
    const positions=[], indices=[],colors=[];
    const base=new T.Color(shade);
    for(let i=0;i<=n;i++){
      const t=i/n,p=path.getPointAt(t), tangent=path.getTangentAt(t);
      const axis=new T.Vector3(-tangent.y,tangent.x,0).normalize();
      const depth=new T.Vector3().crossVectors(tangent,axis);
      const radius=.77*width*Math.max(.008,Math.sin(Math.PI*Math.pow(t,.76))**.7);
      for(let k=0;k<sides;k++){
        const a=k*2*Math.PI/sides;
        const pos=p.clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(depth,radius*thickness*Math.sin(a));
        positions.push(...pos.toArray());
        colors.push(...base.clone().multiplyScalar([.84,.98,1.07,.85,.87,.97][k]).toArray());
        const j=i*sides+k,l=i*sides+(k+1)%sides;
        if(i<n)indices.push(j,l,l+sides,j,l+sides,j+sides);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();parts.push(geo);
  }
  const frost='#d6cbd3', ash='#988d9e';
  lock([[-22,1542,210],[-43,1500,240],[-35,1447,244],[-13,1411,229],[10,1406,215]],3.4,'#cbbecb');
  lock([[-24,1547,203],[-56,1493,244],[-43,1444,242],[-26,1423,238],[-4,1411,232]],1.28,ash);
  lock([[-38,1538,214],[-52,1498,242],[-51,1459,246],[-44,1428,227],[-31,1416,224]],1.66,frost);
  lock([[-12,1541,217],[-21,1487,245],[-12,1447,246],[6,1425,230],[14,1417,212]],1.2,ash);
  lock([[-12,1545,213],[-27,1502,241],[-22,1466,244],[-9,1440,240],[8,1416,215]],1.95,frost);
  lock([[0,1540,221],[3,1497,241],[13,1463,233],[28,1430,220],[41,1423,215]],2.2,'#c5b7c5');
  lock([[10,1544,217],[28,1503,235],[34,1470,234],[48,1449,243],[65,1428,214]],1.2,frost);
  lock([[-46,1546,200],[-65,1480,228],[-78,1411,202],[-62,1383,205],[-40,1378,193]],2.35,frost);
  lock([[-64,1535,194],[-78,1475,219],[-75,1413,202],[-58,1375,198],[-36,1369,191]],1.05,ash);
  lock([[73,1490,222],[74,1429,209],[62,1393,213],[49,1375,215],[27,1370,196]],2.38,frost);
  lock([[75,1463,207],[82,1420,212],[70,1386,216],[55,1367,215],[37,1358,207]],1.04,ash);
  lock([[-51,1575,175],[-101,1518,179],[-126,1449,164],[-119,1360,165],[-144,1313,174]],1.3,frost);
  lock([[90,1469,185],[110,1410,194],[97,1353,216],[106,1301,232],[145,1261,127]],1.38,frost);
  lock([[76,1392,201],[90,1324,238],[91,1261,270],[66,1197,246]],1.72,ash);
  lock([[-83,1424,173],[-88,1390,180],[-72,1361,190],[-56,1332,202],[-61,1288,239],[-42,1252,242]],15.2,'#d2c7ce');
  lock([[-81,1412,177],[-84,1376,184],[-64,1351,196],[-52,1327,209],[-53,1300,238],[-32,1296,242]],7.8,'#e2d5d6');
  lock([[-95,1450,166],[-93,1390,179],[-77,1356,186],[-57,1328,206],[-51,1299,236],[-32,1295,244]],1.66,ash);
  lock([[-86,1397,185],[-76,1361,199],[-64,1341,208],[-68,1316,243],[-49,1282,258]],2.3,frost);
  lock([[87,1422,204],[77,1381,211],[57,1360,217],[38,1358,209]],2.6,'#c5b7c5');
  lock([[87,1430,200],[79,1379,209],[56,1357,215],[40,1351,197]],1.1,ash);
  lock([[-71,1511,212],[-78,1453,226],[-73,1411,213],[-57,1387,210],[-38,1381,193]],2.1,'#e7dcde');
  lock([[49,1524,204],[73,1496,231],[93,1450,239],[98,1386,204],[90,1362,209]],2.8,'#d6cbd2');
  lock([[-6,1564,192],[-2,1508,237],[2,1466,243],[12,1442,226],[33,1422,212]],2.04,'#e1d3d7');
  lock([[-43,1538,218],[-51,1486,247],[-40,1438,246],[-18,1412,238],[9,1408,219]],.99,'#ece3e4');
  // The loose ends follow the existing hanging locks, clear of the case.
  for(const s of [-1,1]){
    function strand(path,w,c) {
      lock(path.map(([x,y,z])=>[s*x,y,z]),w,c,.56,lengths);
    }
    strand([[111,1334,65],[209,1252,29],[278,1164,54],[374,1072,19],[426,969,-32],[420,911,-103]],9.2,'#c5b9ca');
    strand([[130,1310,45],[219,1246,19],[285,1169,37],[369,1079,38],[425,1008,-14],[436,934,-99]],3.6,'#ebdfe3');
    strand([[90,1322,50],[169,1248,92],[253,1137,90],[339,1072,48],[387,1017,41],[381,976,35]],4.4,frost);
    strand([[162,1225,57],[240,1146,84],[298,1111,78],[373,1040,54],[421,953,8],[409,878,-33],[360,830,-56]],6.8,'#dfd1d9');
    strand([[191,1205,53],[265,1115,84],[369,1035,47],[415,958,12],[401,876,-52]],2.6,ash);
    strand([[206,1210,-9],[282,1147,-107],[378,1075,-163],[421,997,-163],[410,881,-148],[370,807,-148]],8.7,'#b4a9bb');
    strand([[232,1195,-16],[309,1134,-144],[400,1054,-174],[437,977,-148],[402,898,-154]],3.8,frost);
  }
  lock([[69,1346,-78],[162,1220,-158],[278,1139,-166],[374,1033,-180],[383,908,-201],[329,797,-225]],9.3,'#d4c6d0',.42,lengths);
  lock([[92,1311,-78],[169,1220,-164],[260,1162,-167],[341,1081,-186],[377,973,-195],[363,903,-210]],3.1,frost,.59,lengths);
  lock([[29,1353,-82],[76,1235,-210],[139,1122,-299],[116,1026,-297],[68,976,-275]],5.1,'#c5b7c5',.48,lengths);
  function flower(group,x,y,z,r,turn=0){
    for(let k=0;k<5;k++){
      const a=turn+k*Math.PI*.4;
      bead(group,[x+Math.cos(a)*r*.53,y+Math.sin(a)*r*.53,z],[r*.55,r*.31,r*.16],k%2?white:pearl,a);
    }
    bead(group,[x,y,z+1],[r*.29,r*.29,r*.24],antique);
    bead(group,[x-1,y+1,z+r*.21],[r*.15,r*.15,r*.13],white);
  }
  // Looped satin, darker at the central crease. Fold each loop back on
  // itself for a continuous contour from the front and the side.
  function bow(group,origin,w,angle=0,yaw=0) {
    const pieces=[];
    const point=(s,t,u)=>{
      const a=t*Math.PI*2,reach=(1-Math.cos(a))*.5;
      const fold=Math.sin(a);
      return [s*w*(.052+reach)*(.98+.05*u),w*(u*(.115+.364*reach)+reach*.16+.055*fold),
        w*(.16*fold-.076*reach+.06*Math.cos(u*6)*Math.sin(t*Math.PI)+.045*u)];
    };
    for(const s of [-1,1]){
      const positions=[],tri=[],colors=[];
      for(let i=0;i<=24;i++)for(let j=0;j<=12;j++){
        const u=j/6-1,t=i/24,k=i*13+j;
        const color=new T.Color(j===0||j===12?'#605768':'#332f42');
        color.multiplyScalar(.76+.33*Math.cos(5*u)+.34*Math.sin(t*6.28));
        positions.push(...point(s,t,u));
        colors.push(...color.toArray());
        if(i<24&&j<12)tri.push(...(s>0?[k,k+13,k+1,k+1,k+13,k+14]:[k,k+1,k+13,k+1,k+14,k+13]));
      }
      const loop=new T.BufferGeometry();
      loop.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      loop.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      loop.setIndex(tri);loop.computeVertexNormals();pieces.push(loop);
      cord(pieces,[.03,.12,.2,.32,.41,.5].map(t=>point(s,t,.88)),w*.012,antique);
    }
    bead(pieces,[0,0,0],[w*.23,w*.21,w*.19],ink);
    for(const part of pieces)group.push(part.rotateZ(angle).rotateY(yaw).translate(...origin));
  }
  function ring(group,point,radius,wire,shade,turn=0){
    paint(group,new T.TorusGeometry(radius,wire,6,20).rotateY(turn).translate(...point),shade);
  }
  // The crossed barrette sits on the right lock. The blossom is centred
  // on the existing dark bow, over the crumpled silver knot in the atlas.
  cord(head,[[32,1440,238],[40,1450,234],[51,1463,232],[62,1477,228]],2.65,ink);
  bead(head,[32,1440,238],[2.66,2.66,2.66],ink);
  bead(head,[62,1477,228],[2.66,2.66,2.66],ink);
  cord(head,[[37,1437,238],[45,1448,234],[59,1466,234],[65,1474,230]],.95,silver);
  cord(head,[[41,1467,231],[51,1463,234],[67,1457,239]],.99,antique);
  ring(head,[51,1463,236],3.4,.94,silver);
  drop(head,[51,1463,237],[2.5,3.2,2],white);
  bead(head,[133,1491,115],[13.5,9,11],silk);
  bow(head,[140,1492,121],39,.31,.85);
  const blossom=[];
  flower(blossom,0,0,0,16,-.3);
  flower(blossom,-18,13,-4,7.5,.25);
  for(const petal of blossom)head.push(petal.rotateY(.76).translate(146,1492,126));
  cord(head,[[146,1492,126],[152,1463,136],[161,1433,141],[151,1388,135]],1.05,antique);
  for(const p of [[151,1470,133],[154,1454,138],[161,1431,141],[154,1398,136]]){
    bead(head,p,[2.5,3.5,2.5],pearl);
  }
  ring(head,[151,1387,135],3.25,1.1,silver,.7);
  drop(head,[151,1375,135],[4.1,10,4.1],silver);
  cord(head,[[145,1492,126],[135,1524,116],[107,1540,151],[78,1556,173],[59,1570,160]],1.34,ink);
  for(const p of [[111,1538,147],[91,1550,166],[78,1556,173]])bead(head,p,[3.1,3.1,3.1],antique);
  flower(head,84,1552,171,7,-.1);
  // Pick out the centre of the original rear ribbon, visible while running.
  bead(head,[-2,1441,-51],[14,13,10],silk);
  bow(head,[-2,1441,-58],39,.02,Math.PI);
  flower(head,-2,1441,-66,14,.1);
  for(const s of [-1,1]){
    cord(head,[[s*8,1449,-57],[s*35,1461,-60],[s*64,1478,-53],[s*81,1485,-42]],1.35,antique);
    drop(head,[s*52,1472,-59],[2.6,5,2.2],silver);
  }
  // Small ribbon and jewel picked out on the collar and the lower black bow.
  bead(chest,[0,1262,198],[14,16,6],ink);
  for(const s of [-1,1]){
    cord(chest,[[0,1263,202],[s*13,1273,201],[s*33,1281,190],[s*35,1267,197],[s*15,1254,205],[0,1261,202]],1.25,'#94818b');
    cord(chest,[[s*4,1255,203],[s*19,1238,215],[s*27,1226,221],[s*27,1207,249]],.9,silver);
    bead(chest,[s*17,1241,214],[2.3,2.9,2.3],silver);
  }
  cord(head,[[-34,1305,144],[-19,1300,156],[0,1295,163],[19,1300,159],[34,1305,147]],.91,antique);
  drop(head,[0,1296,163],[5,8,4],silver);
  drop(head,[0,1296,165],[3.5,5,3],silk);
  bead(chest,[0,1263,204],[10,11.5,4],antique);
  bead(chest,[0,1263,207],[8,9.3,4],ink);
  drop(chest,[0,1263,211],[5.2,7.9,2.5],'#9db4cc');
  bead(chest,[-2,1266,212],[1.65,1.65,1.65],white);
  drop(chest,[0,1243,209],[3.5,9,3],silver);
  bead(chest,[0,1212,238],[7.6,7.6,5.1],antique);
  bead(chest,[0,1212,242],[5.3,5.3,3.1],pearl);
  // A pendant and paired metal keepers follow the fitted waist ribbon.
  ring(chest,[0,1150,229],11,1.7,antique);
  bead(chest,[0,1150,228],[10,13,5],ink);
  drop(chest,[0,1150,234],[6.2,9,3.6],'#95a8bd');
  for(const s of [-1,1]){
    const x=92*s;
    cord(chest,[[x-9,1033,253],[x-9,1013,256],[x+9,1013,256],[x+9,1033,253],[x-9,1033,253]],1.85,antique);
    bead(chest,[x,1019,257],[2.3,2.3,2],silver);
    drop(chest,[x,1000,255],[3.3,8,2],silver);
  }
  // Define the original small plush on the belt, including the short swivel.
  cord(chest,[[-95,1012,254],[-130,1003,269],[-145,978,282],[-123,945,282]],1.36,antique);
  for(const [i,point] of [[-121,1007,265],[-136,998,274],[-143,985,281],[-142,971,283],[-134,959,281]].entries()){
    ring(chest,point,5.3,1.35,silver,i%2?.86:-.43);
  }
  ring(chest,[-123,950,282],6.4,1.52,antique);
  for(const s of [-1,1]){
    const x=-118+s*20;
    paint(chest,new T.ConeGeometry(11,26,7).rotateZ(-s*.33).translate(x,947,291),ink);
    bead(chest,[-118+s*15,919,307],[6.7,8.3,4.5],pearl,-s*.15);
    bead(chest,[-118+s*15,919,310.5],[3,5.5,2.35],ink);
    bead(chest,[-119+s*15,921,312.7],[1.2,1.2,.94],white);
    bead(chest,[-125+s*16,872,285],[7.5,10,8],ink,s*.45);
    bead(chest,[-127+s*12,858,280],[9,11,10],ink);
  }
  bead(chest,[-118,906,309],[9.7,10,3.6],pearl);
  bead(chest,[-118,911,313],[2.4,1.9,1.4],'#a26f70');
  cord(chest,[[-118,910,313],[-118,906,313]],.55,ink);
  cord(chest,[[-121,904,313],[-118,906,313],[-115,904,313]],.66,ink);
  bow(chest,[-122,884,298],14,-.16);
  bead(chest,[-122,884,301],[3,3,2],silver);
  for(const [group,s] of [[left,1],[right,-1]]){
    const z=s>0?274:279;
    bead(group,[s*258,972,z-6],[13,9.5,9],silk);
    bow(group,[s*261,972,z],29,-s*.19,s*.28);
    flower(group,s*263,972,z+6,11,.34);
    cord(group,[[s*263,968,z+5],[s*270,950,z-6],[s*281,931,z-10],[s*291,924,z-3]],.93,silver);
    drop(group,[s*291,918,z-3],[3.7,7.3,3.7],silver);
  }
  for(const [group,s] of [[bootL,1],[bootR,-1]]){
    const x=s*76;
    cord(group,[[x-s*42,220,189],[x-s*19,220,216],[x,220,218],[x+s*23,220,209],[x+s*42,220,173]],4.8,silk);
    const a=x+s*17;
    cord(group,[[a-10*s,227,225],[a-10*s,213,225],[a+9*s,213,216],[a+9*s,227,216],[a-10*s,227,225]],1.7,silver);
    cord(group,[[a-9*s,220,225],[a+4*s,220,219]],1.2,antique);
    for(let j=0;j<3;j++){
      const y=199-j*16,z=224+j*5;
      for(const d of [-1,1]) {
        ring(group,[x+d*15,y,z],2.7,.94,antique);
        cord(group,[[x+d*15,y,z],[x,y-7,z+5],[x-d*15,y-14,z+5]],1.68,silk);
      }
    }
    for(const d of [-1,1])ring(group,[x+d*15,153,240],2.7,.94,antique);
    bow(group,[x,193,228],22,s*.14);
    bead(group,[x,193,233],[3.8,4.5,3],silver);
  }

  // Leather bands and brass catches on the outside of the original rigid case.
  for(const y of [570,968,1470]){
    const z=-460;
    paint(fittings,new T.BoxGeometry(197,24,6).translate(-180,y,z),silk);
    for(const x of [-278,-82])paint(fittings,new T.BoxGeometry(5,24,111).translate(x,y,-405),silk);
    for(const dy of [-10,10])cord(fittings,[[-277,y+dy,z-3],[-83,y+dy,z-3]],.81,antique);
    cord(fittings,[[-253,y+10,z-4],[-254,y-11,z-4],[-220,y-11,z-4],[-220,y+10,z-4],[-253,y+10,z-4]],2.5,silver);
    for(const x of [-191,-165,-139,-113])bead(fittings,[x,y,z-4],[2,2,2],antique);
  }
  for(const x of [-268,-92]){
    cord(fittings,[[x,553,-459],[x,968,-459],[x,1472,-459],[x,1610,-459]],1.25,antique);
    for(const y of [818,1412,1570])drop(fittings,[x,y,-460],[4,9,2],silver);
  }
  drop(fittings,[-180,1305,-466],[6,12,2],silver);
  for(const s of [-1,1]){
    const x=-180+s*91;
    for(let y=590;y<1600;y+=20)cord(fittings,[[x,y,-459],[x,y+10,-459]],.77,'#958184');
  }
  cord(fittings,[[-235,780,-482],[-229,788,-482],[-180,791,-482],[-131,788,-482],[-125,780,-482]],1.68,antique);
  ring(fittings,[-143,783,-483],5,1.28,silver);
  drop(fittings,[-143,768,-483],[4,11,3],silver);
  // A folded tab and a brass ring on the middle band carry the charm.
  cord(fittings,[[-255,968,-464],[-277,968,-467],[-293,968,-479],[-280,968,-443]],5.5,ink);
  cord(fittings,[[-293,969,-476],[-306,966,-481],[-307,952,-481],[-296,948,-481],
                 [-286,953,-478],[-285,964,-476],[-293,969,-476]],2.2,silver);

  function bind(parts,bone,name) {
    const batch=mergeGeometries(parts);
    parts.forEach(g=>g.dispose());
    batch.scale(.001,.001,.001);
    const mat=(parts===hair||parts===lengths) ?
      new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.90,emissive:'#b9a9be',emissiveIntensity:.36}) :
      new T.MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.43,emissive:'#292235',emissiveIntensity:.28});
    const mesh=parts===lengths?new T.SkinnedMesh(batch,mat):new T.Mesh(batch,mat);
    mesh.name=name;
    mesh.userData.filigree=true;
    if (bone) {
      model.add(mesh);
      model.getObjectByName(bone).attach(mesh);
    }
    return mesh;
  }
  bind(head,'Head','Yui • hairpin and blossom');
  bind(hair,'Head','Yui • silver strands');
  bind(chest,'Chest','Yui • ribbon');
  bind(left,'ForearmL','Yui • cuff L');
  bind(right,'ForearmR','Yui • cuff R');
  bind(bootL,'FootL','Yui • boot buckle L');
  bind(bootR,'FootR','Yui • boot buckle R');
  return {fittings:bind(fittings,null,'Yui • case fittings'),locks:bind(lengths,null,'Yui • loose ends')};
}
