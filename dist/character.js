import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';
import { applyFaceDetail } from './face-detail.js?v=1';
import { lightPortrait } from './portrait.js?v=moonrise';
import { addTrim } from './yui-trim.js?v=moonrise';
import { addMotion } from './yui-motion.js?v=moonrise';
import { prepareSurface } from './yui-surface.js';

// Fixed-UV rigged character. Textures stay attached to the animated surface.
export function createYui({
  faceDetail = new URLSearchParams(location.search).get('detail') !== 'published',
  portrait = false,
} = {}) {
  const root = new THREE.Group();
  root.name = 'Tsukishiro Yui';
  let mixer, current, useChaseView, headPose, headRest, move, ease=0;
  const actions = {};
  const info = { source: 'User-selected historical 3D surface / preserved original mesh and UV', asset: 'yui-selected.glb', faceReplaced: false, ready: false,
    meshes: 0, triangles: 0, bones: 0, clips: [] };
  const ready = new GLTFLoader().loadAsync(new URL('./yui-selected.glb?v=selected-3f6ff47b61-8b391270', import.meta.url).href).then(async gltf => {
    const model = gltf.scene;
    // The original head carries the setting sheet's eyes and short mouth line.
    // The optional lower-face adjustment runs in memory, away from both patches.
    info.eyeDetail = 'original';
    if (new URLSearchParams(location.search).get('eyes') !== 'original') {
      try {
        const eye = await new GLTFLoader().loadAsync(new URL('./yui-eye-detail.glb?v=reference-8b391270ac', import.meta.url).href);
        const head = model.getObjectByName('Head');
        if (!head?.isBone) throw new Error('Original head attachment bone missing');
        model.add(eye.scene);
        model.updateMatrixWorld(true);
        head.attach(eye.scene);
        info.eyeDetail = 'original setting sheet / separate fixed-UV eyes and mouth line';
      } catch {
        // The optional detail layer must not make the intact base unplayable.
        info.eyeDetail = 'original (optional detail unavailable)';
      }
    }
    info.faceDetail = 'published';
    if (faceDetail) info.faceDetail = applyFaceDetail(model.getObjectByName('Yui_Selected_Original_Surface'));
    if (portrait && faceDetail) {
      useChaseView=prepareSurface(model.getObjectByName('Yui_Selected_Original_Surface'),info);
      lightPortrait(model);
      move=addMotion(model,addTrim(model));
      headPose=model.getObjectByName('Head');
      headRest=headPose.quaternion.clone();
      info.portrait = 'silver';
      info.motion = 'moonrise';
      info.jaw = 'local lower contour / fixed eye and mouth positions';
    }
    const clipNames = gltf.animations.map(clip => clip.name);
    for (const name of ['Idle', 'Run', 'Jump']) {
      if (!clipNames.includes(name)) throw new Error(`Incomplete character animation: ${name}`);
    }
    model.traverse(object => {
      object.layers.enable(1);
      if (!object.isMesh) return;
      const materials = [].concat(object.material);
      const textured = materials.some(material => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].some(key => material[key]));
      if (textured && !object.geometry.attributes.uv) throw new Error(`Missing fixed UVs: ${object.name}`);
      object.castShadow = !object.userData.filigree;
      object.receiveShadow = false;
      object.frustumCulled = false;
      info.meshes++;
      info.triangles += (object.geometry.index?.count || object.geometry.attributes.position.count) / 3;
      if (object.skeleton) info.bones = Math.max(info.bones, object.skeleton.bones.length);
      for (const material of materials) {
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          if (material[key]) material[key].anisotropy = 8;
        }
        if (material.isMeshStandardMaterial) material.envMapIntensity = .35;
      }
    });
    if (!info.bones) throw new Error('Character has no deformation rig');
    // The Blender asset uses metres, Z-up; glTF converts that to Y-up.
    model.scale.setScalar(2.47);
    root.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    actions.Jump.setLoop(THREE.LoopOnce, 1);
    actions.Jump.clampWhenFinished = true;
    info.clips = clipNames;
    info.ready = true;
    play('Idle');
    return info;
  });
  function play(name) {
    const next = actions[name];
    if (!next || current === next) return;
    // The game's 8.6 m/s impulse and 22 m/s² gravity give a .78 s flight.
    // Play one complete tuck/extension instead of looping Jump in mid-air.
    const rate = name === 'Jump' ? next.getClip().duration / .78 : 1;
    next.reset().setEffectiveTimeScale(rate).setEffectiveWeight(1).play();
    if (current) next.crossFadeFrom(current, .16, false);
    current = next;
    info.animation = name;
  }
  return {
    root, ready, info,
    updateView(camera,distant=false) { useChaseView?.(distant); },
    update(dt, time, running, jumping, greeting=false, lateral=0, still=false) {
      if (!info.ready) return;
      play(jumping ? 'Jump' : running ? 'Run' : 'Idle');
      mixer.update(Math.min(Math.max(dt, 0), .1));
      // The static head channel is identical across the three clips. Apply
      // a quiet tilt only to the title pose, never accumulating rotations.
      if(headPose) {
        ease=THREE.MathUtils.damp(ease,greeting?1:0,6,dt);
        headPose.quaternion.copy(headRest);
        if(ease>.001) {
          headPose.rotateZ((.095+.018*Math.sin(time*1.38))*ease);
          headPose.rotateY((.06+.025*Math.sin(time*.77))*ease);
          headPose.rotateX(-.052*ease);
        }
        move(dt,current,running,jumping,lateral,still);
      }
    }
  };
}
