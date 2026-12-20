import * as T from './three.module.js';
import {mergeGeometries} from './BufferGeometryUtils.js';

// Shared meshes allow each repeated barrier or note to reuse the same buffers.
export function routeDetails(scene) {
  const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
  const batch=parts=>{
    const g=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    return g;
  };
  const shared=(parent,g,m,shadow=false)=>{
    const mesh=new T.Mesh(g,m);
    mesh.castShadow=shadow;
    mesh.receiveShadow=shadow;
    parent.add(mesh);
    return mesh;
  };
  const wood=new T.MeshStandardMaterial({color:'#332a47',roughness:.65});
  const gilding=new T.MeshStandardMaterial({color:'#efd6a2',metalness:.42,roughness:.44});
  const glass=new T.MeshBasicMaterial({color:'#ff977f',toneMapped:false});
  const frame=[],lights=[];
  for(const s of [-1,1]){
    frame.push(box(.075,.84,.68,.80*s,.42,0),box(.15,.05,.18,.8*s,.86,0));
    lights.push(box(.13,.12,.14,.80*s,.77,0));
    for(const x of [.02,.47]) {
      const chevron=new T.BoxGeometry(.34,.065,.03).rotateZ(-s*.70).translate(s*(x+.11),.39,.331);
      lights.push(chevron);
    }
  }
  frame.push(box(1.94,.045,.66,0,.69,0),box(1.86,.04,.65,0,.085,0));
  const barrier=new T.Group();
  barrier.userData.type='barrier';
  shared(barrier,box(1.90,.66,.625,0,.34,0),wood,true);
  shared(barrier,batch(frame),gilding,true);
  shared(barrier,batch(lights),glass);
  const note=new T.Group();
  note.userData.type='coin';
  const brass=new T.MeshStandardMaterial({color:'#fff4bc',metalness:.47,roughness:.34,
    emissive:'#ffad47',emissiveIntensity:.93});
  shared(note,batch([
    new T.TorusGeometry(.228,.065,10,28).scale(1,.78,1).rotateZ(.25),
    box(.066,.53,.07,.214,.286,0),
    new T.BoxGeometry(.24,.086,.07).rotateZ(-.27).translate(.30,.522,0)
  ]),brass);
  const diffuse=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){p=uv-.5;vec4 v=modelViewMatrix*vec4(0.,.12,0.,1.);
        v.xy+=p*1.72;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 p;
      void main(){gl_FragColor=vec4(1.,.56,.19,.34*exp(-22.*dot(p,p)));}`
  });
  shared(note,new T.PlaneGeometry(1,1),diffuse);

  // Keep a soft contact below the moving feet, fading through the jump.
  const contact=shared(scene,new T.PlaneGeometry(2.26,1.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float height;
      void main(){
        vec2 feet=vec2(abs(p.x)-.071,p.y);
        float a=.36*exp(-17.*dot(p,p))+.64*exp(-dot(feet*vec2(160.,45.),feet));
        gl_FragColor=vec4(.035,.046,.114,a/(1.+height*3.));}`
  }));
  contact.rotation.x=-Math.PI/2;
  return {
    barrier,note,
    update(runner){
      contact.visible=runner.children.length>0;
      contact.position.set(runner.position.x,.008,.416*Math.cos(runner.rotation.y));
      contact.position.x+=.416*Math.sin(runner.rotation.y);
      contact.rotation.z=runner.rotation.y;
      contact.material.uniforms.height.value=runner.position.y;
    }
  };
}
