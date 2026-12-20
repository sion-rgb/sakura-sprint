import * as THREE from './three.module.js';
import {createYui} from './character.js?v=moonrise';
import {createWorld} from './world.js?v=moonlight';
import {routeDetails} from './route-details.js';

const $=id=>document.getElementById(id);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.05,250);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
function sizeViewport(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<=650?1.5:1.7));
  renderer.setSize(innerWidth,innerHeight);
}
sizeViewport();
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('scene').appendChild(renderer.domElement);
const world=createWorld(scene);
const courseBackground=scene.background;
const route=routeDetails(scene);
const portrait=!['classic','published'].includes(new URLSearchParams(location.search).get('detail'));
const character=createYui({portrait}),runner=character.root;runner.scale.setScalar(.78);scene.add(runner);
runner.traverse(o=>o.layers.enable(1));
// The inspection view has softer lighting than the moonlit course. Keeping its
// lights on the inspection layer preserves the existing world illumination.
const studioSky=portrait ? new THREE.HemisphereLight('#f7f3ff','#b29aac',1.19)
  : new THREE.HemisphereLight('#ecebf4','#686071',.65);
studioSky.layers.set(1);scene.add(studioSky);
const studioRig=portrait ?
  [['#fff0de',1.50,[3,4,6]],['#cbdcff',2.08,[-4,3,-3]],['#ffe0d5',.46,[-3,.5,5]]] :
  [['#fff1e9',1.4,[3,5,6]],['#bcbde1',.55,[-4,3,-2]]];
for(const [color,power,position] of studioRig){
  const light=new THREE.DirectionalLight(color,power);light.position.set(...position);light.layers.set(1);scene.add(light);
}
$('start').disabled=true;$('start').innerHTML='月白結準備中 <span class="loader"></span>';$('inspect').disabled=true;
character.ready.then(()=>{$('start').disabled=false;$('start').innerHTML='開始旅程 <span>↗</span>';$('inspect').disabled=false;$('status').textContent='月光之下，讓旋律陪你出發';}).catch(()=>{$('start').textContent='重新載入角色';$('start').disabled=false;$('start').onclick=()=>location.reload();$('status').textContent='角色未能載入，請按重新載入';});

let state='intro',lane=0,y=0,vy=0,distance=0,coins=0,speed=12,spawn=0,objects=[];
let showcase=false,orbit=0,zoom=1,demo=false,dragging=false,dragX=0,startX=0,startY=0;
let muted=false,audioContext;
const music=$('bgm');music.volume=.38;
try{muted=localStorage.getItem('yui-music-muted')==='true';}catch{}
function syncMusic(){music.muted=muted;$('sound').textContent=muted?'♪':'♫';$('sound').setAttribute('aria-label',muted?'開啟背景音樂與音效':'關閉背景音樂與音效');$('sound').setAttribute('aria-pressed',String(!muted));}
function playMusic(){if(!muted&&!document.hidden)music.play().catch(()=>{});}
syncMusic();
function tone(freq){if(muted)return;try{audioContext??=new AudioContext();audioContext.resume();const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.value=freq;o.connect(g);g.connect(audioContext.destination);g.gain.setValueAtTime(.035,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.22);o.start();o.stop(audioContext.currentTime+.24);}catch{}}
function sync(){$('distance').textContent=Math.floor(distance);$('coins').textContent=coins;}
function remove(o){scene.remove(o);}
function clear(){objects.forEach(remove);objects=[];}
function resetView(){showcase=false;zoom=1;demo=false;orbit=0;document.body.classList.remove('showcase');$('view-motion').textContent='示範跑步';$('view-close').textContent='臉部特寫';}
function start(){if(!character.info.ready)return;resetView();clear();lane=0;y=vy=distance=coins=spawn=0;speed=12;state='running';playMusic();$('dialog').hidden=true;document.body.classList.add('playing');$('status').textContent='拾起音符，沿著月光前行';sync();}
function pause(){if(state==='running'){state='paused';music.pause();$('endtag').textContent='A QUIET MOMENT';$('endtitle').textContent='讓風等一等';$('result').textContent='準備好，就繼續這段旋律。';$('resume').hidden=false;$('dialog').hidden=false;}else if(state==='paused'){state='running';playMusic();$('dialog').hidden=true;}}
function end(){state='over';tone(196);$('endtag').textContent='YOUR LITTLE NOCTURNE';$('endtitle').textContent='把這段月光留住';$('result').textContent=`前行 ${Math.floor(distance)} 公尺 · 收集 ${coins} 枚音符`;$('resume').hidden=true;$('dialog').hidden=false;$('status').textContent='下一段旋律，等你繼續';}
function home(){clear();state='intro';lane=0;y=vy=0;orbit=0;resetView();$('dialog').hidden=true;document.body.classList.remove('playing');$('status').textContent='月光之下，讓旋律陪你出發';}
function jump(){if(state==='running'&&y<.01){vy=8.6;tone(440);}}
function move(n){if(state==='running')lane=THREE.MathUtils.clamp(lane+n,-1,1);}
$('start').onclick=start;$('restart').onclick=start;$('resume').onclick=pause;$('pause').onclick=pause;$('home').onclick=home;
$('sound').onclick=()=>{muted=!muted;syncMusic();try{localStorage.setItem('yui-music-muted',String(muted));}catch{}if(muted)music.pause();else playMusic();};
$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);$('jump').onclick=jump;
$('inspect').onclick=()=>{showcase=true;zoom=1;orbit=0;document.body.classList.add('showcase');};
$('view-front').onclick=()=>orbit=0;$('view-side').onclick=()=>orbit=Math.PI/2;$('view-back').onclick=()=>orbit=Math.PI;
$('view-other-side').onclick=()=>orbit=-Math.PI/2;
$('view-close').onclick=()=>{zoom=zoom===1?3:1;$('view-close').textContent=zoom===1?'臉部特寫':'全身';};
$('view-motion').onclick=()=>{demo=!demo;$('view-motion').textContent=demo?'靜態展示':'示範跑步';};
$('view-exit').onclick=resetView;
$('reference').onclick=()=>{$('reference-dialog').hidden=false;};$('reference-close').onclick=()=>{$('reference-dialog').hidden=true;};
addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp',' ','Escape','a','d','w','p'].includes(e.key))return;e.preventDefault();if(e.repeat)return;if(e.key==='Escape'&&!$('reference-dialog').hidden){$('reference-dialog').hidden=true;return;}if(e.key==='ArrowLeft'||e.key==='a')move(-1);if(e.key==='ArrowRight'||e.key==='d')move(1);if(['ArrowUp',' ','w'].includes(e.key))jump();if(e.key==='Escape'||e.key==='p')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){music.pause();if(state==='running')pause();}});
renderer.domElement.addEventListener('pointerdown',e=>{startX=e.clientX;startY=e.clientY;dragX=e.clientX;dragging=true;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(dragging&&state==='intro'){orbit+=(e.clientX-dragX)*.009;dragX=e.clientX;}});
renderer.domElement.addEventListener('pointerup',e=>{dragging=false;if(state==='intro')return;const dx=e.clientX-startX,dy=e.clientY-startY;if(Math.abs(dx)>30)move(Math.sign(dx));else if(dy< -25||Math.abs(dx)<10)jump();});
renderer.domElement.addEventListener('pointercancel',()=>dragging=false);

function addRow(){
  const blocked=Math.floor(Math.random()*3)-1;
  const free=[-1,0,1].filter(n=>n!==blocked),path=free[Math.floor(Math.random()*free.length)];
  function place(template,x,h,z){
    const item=template.clone();
    item.position.set(x,h,z);
    scene.add(item);objects.push(item);
  }
  place(route.barrier,blocked*3,0,-95);
  for(let i=0;i<4;i++)place(route.note,path*3,1.05,-98-i*3.1);
}
let last=performance.now(),time=0;
const target=new THREE.Vector3(),dest=new THREE.Vector3();
const stillPose=matchMedia('(prefers-reduced-motion: reduce)');
let controlsRect={top:innerHeight,left:innerWidth};
// Re-measure only when the panel/viewport changes, not on every animation frame.
const measureControls=()=>{controlsRect=$('character-controls').getBoundingClientRect();};
new ResizeObserver(measureControls).observe($('character-controls'));
addEventListener('resize',measureControls);
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.045);last=now;time+=dt;const running=state==='running';
  if(running){distance+=speed*dt;speed=Math.min(24,12+distance/230);spawn-=dt;if(spawn<=0){addRow();spawn=1.7;}vy-=22*dt;y=Math.max(0,y+vy*dt);if(y===0)vy=0;sync();}
  runner.position.x=THREE.MathUtils.damp(runner.position.x,lane*3,13,dt);runner.position.y=y;
  if(state!=='paused')character.update(dt,time,running||(state==='intro'&&demo),y>.01,
    state==='intro'&&!showcase&&!stillPose.matches,(lane*3-runner.position.x)/3,stillPose.matches);
  runner.rotation.y=state==='intro'?orbit:Math.PI;runner.rotation.z=THREE.MathUtils.damp(runner.rotation.z,(runner.position.x-lane*3)*.035,8,dt);
  world.update(dt,time,running?speed:state==='intro'&&!showcase?1:0);
  route.update(runner);
  for(let i=objects.length-1;i>=0;i--){const o=objects[i];if(running)o.position.z+=speed*dt;if(o.userData.type==='coin')o.rotation.y=.62*Math.sin(time*2+o.position.z*.22);
    const hit=running&&Math.abs(o.position.z)<.6&&Math.abs(o.position.x-runner.position.x)<.9;
    if(hit&&o.userData.type==='barrier'&&y<.9){end();break;}
    if(hit&&o.userData.type==='coin'&&y<1.6){coins++;tone(660+(coins%5)*83);remove(o);objects.splice(i,1);sync();continue;}
    if(o.position.z>14){remove(o);objects.splice(i,1);}
  }
  const narrow=innerWidth<=650,lobby=state==='intro';
  camera.aspect=innerWidth/innerHeight;
  if(showcase){
    camera.fov=26;
    // Reserve actual space for the header and controls so they cannot obscure
    // the face, coat, knees or boots at either portrait or landscape sizes.
    const compact=innerHeight<=520&&innerWidth>=651;
    const top=narrow?76:94,bottom=compact?18:Math.max(0,innerHeight-controlsRect.top+16);
    const width=compact?Math.max(100,controlsRect.left-16):innerWidth;
    const height=Math.max(100,innerHeight-top-bottom);
    renderer.setViewport(0,bottom,width,height);camera.aspect=width/height;
    const close=zoom>1;
    target.set(close ? .20*Math.sin(orbit) : 0,close?2.73:1.62,close ? .22*Math.cos(orbit) : 0);
    const span=Math.max(close ? .91 : 3.82,(close ? .84 : 2.12)/camera.aspect);
    dest.set(target.x,target.y+.025,target.z+span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))));
  }else{
    renderer.setViewport(0,0,innerWidth,innerHeight);
    if(lobby){
      camera.fov=39;
      const offset=narrow?0:Math.min(1.3,.68*camera.aspect);
      const range=narrow ? Math.max(8.34,3.23/camera.aspect,4.95*innerHeight/Math.max(250,innerHeight-325)) : 6.03;
      dest.set(narrow ? .14 : .58,narrow?2.32:2.14,range);
      target.set(-offset,narrow?1.57:1.68,0);
    }else{
      // Retain a clear view of both outside lanes, even on tall phones.
      camera.fov=narrow?60:47;
      const follow=narrow ? runner.position.x*.54 : 0;
      dest.set(follow,narrow?5.12:4.55,narrow?Math.max(10.45,4.74/camera.aspect):9.5);
      target.set(follow*.84,narrow?1.78:1.58,-3.5);
    }
  }
  camera.updateProjectionMatrix();camera.position.lerp(dest,1-Math.exp(-dt*5));camera.lookAt(target);camera.layers.set(showcase?1:0);
  scene.background=showcase?null:courseBackground;
  character.updateView(camera,!lobby);renderer.render(scene,camera);
}
requestAnimationFrame(frame);
addEventListener('resize',sizeViewport);
window.sakura={getState:()=>({state,lane,y,distance,coins,speed,obstacles:objects.length,character:'月白結',model:character.info,showcase,orbit,zoom,demo,environment:'月下花徑',music:{title:'Sunny Hillside Dash',muted,playing:!music.paused,time:music.currentTime,duration:music.duration}}),start,pause,jump,move};
if(document.modelContext?.registerTool){try{Promise.resolve(document.modelContext.registerTool({name:'sakura_game',description:'Read game status or start a new run.',inputSchema:{type:'object',properties:{action:{type:'string',enum:['status','start']}},required:['action'],additionalProperties:false},annotations:{readOnlyHint:false},execute(input){if(!input||!['status','start'].includes(input.action))throw new Error('Invalid action');if(input.action==='start')start();return window.sakura.getState();}})).catch(()=>{});}catch{}}
