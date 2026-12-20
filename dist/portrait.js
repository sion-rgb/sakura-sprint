// Local silhouette correction on the selected model in metres. Preserve the
// upper face, eye sockets, nose and the entire fixed-UV mouth contact patch.
function softenJaw({geometry}) {
  const p=geometry.attributes.position;
  const smooth=(a,b,t)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y<1.322 || y>=1.395)continue;
    const x=p.getX(i),z=p.getZ(i),r=Math.abs(x+.003);
    if(r>.08 || z<.116 || z>.21)continue;
    const centre=1-smooth(1.359,1.365,y)*(1-smooth(.019,.032,r));
    const cheek=centre*smooth(.116,.163,z)*(1-smooth(.061,.08,r))*
      (1-smooth(.193,.209,z))*(1-smooth(1.365,1.395,y))*smooth(1.322,1.342,y);
    const rim=(1-smooth(1.35,1.367,y))*(1-smooth(.023,.059,r));
    const middle=Math.exp(-((r/.009)**2));
    const side=smooth(.021,.056,r);
    const notch=(x<0?1:.12)*Math.exp(-(((r-.047)/.011)**2));
    p.setX(i,x+cheek*(-.0036*rim-(x+.004)*(.059*side+.022)));
    p.setY(i,y+cheek*(rim*(.00235*middle-.0051)+.0057*notch+.0018*side));
    p.setZ(i,z+cheek*(.0018*rim-.0028*side));
  }
}

// Fixed regions in metres on Yui_Selected_Original_Surface, before skinning.
// Keep the inherited nose repair, the original atlas and its rig. Pigment is
// remapped after the scene's ACES pass, in linear light, before output encoding.
const silver = `
  vec3 p = vYuiRestPosition;
  float x = p.x + .006;
  float ax = abs(x);
  vec3 pigment = sqrt(max(diffuseColor.rgb, vec3(0.)));
  float value = dot(pigment, vec3(.24,.64,.12));
  float lambert = dot(totalDiffuse / max(diffuseColor.rgb,vec3(.002)), vec3(.25,.52,.23));
  float form = smoothstep(.08,1.22,lambert);
  float fresnel = pow(1. - saturate(dot(normal,normalize(vViewPosition))), 3.);
  vec3 rim = vec3(.58,.65,.87)*fresnel*(.25 + .75*form);
  vec3 ink = vec3(.023,.024,.039);
  vec3 color = gl_FragColor.rgb;

  // Warm reflected light in the folds, cooler silver edging on black satin.
  float fabricWhite = smoothstep(.33,.90,value);
  vec3 cloth = mix(ink,vec3(.91,.855,.895),fabricWhite);
  cloth *= mix(vec3(.51,.50,.61),vec3(1.08,1.03,1.04),form);
  cloth += .10*rim + vec3(.90,.77,.70)*min(.16,totalSpecular.r*.8);
  color = mix(color,cloth,.39);
  color += .064*rim + vec3(.009,.009,.017)*(1.-fabricWhite);

  // Preserve dark trims and bows. The central fringe has baked-in black patches,
  // so lift its lower bound separately from the side locks.
  float fringe = smoothstep(1.386,1.432,p.y)*(1.-smoothstep(1.547,1.582,p.y))
               * smoothstep(.154,.218,p.z)*(1.-smoothstep(.055,.104,ax));
  float cap = smoothstep(1.208,1.358,p.y) * smoothstep(.28,.62,value);
  float lengths = smoothstep(.94,1.33,p.y)*smoothstep(.30,.65,value)
                * max(smoothstep(.08,.18,ax),1.-smoothstep(-.12,.035,p.z));
  float hair = max(max(cap,lengths),fringe);
  float pearl = mix(value,.60+.25*value,fringe);
  float line = .50 + .50*smoothstep(.12,.98,pearl);
  vec3 silver = mix(vec3(.346,.307,.413),vec3(.944,.87,.86),form*.72+.22);
  // Flow follows the part at the crown, then falls down the long locks.
  float curtain = atan(x,.041+max(0.,1.565-p.y)*.78);
  float strand = mix(x*390.+sin(p.y*11.+x*14.)*4. + 50.*p.z,curtain*60.+p.z*19.,smoothstep(1.34,1.51,p.y));
  float fibre = .044*sin(strand)+.024*sin(strand*1.78)+.014*sin(strand*3.51);
  float band = 1.-smoothstep(.0,.016,abs(p.y-1.519+.23*ax+.002*sin(strand*.6)));
  float lock = smoothstep(.12,.25,p.z)*smoothstep(1.34,1.45,p.y);
  silver *= line*line*(1.+fibre*(1.-smoothstep(.55,2.75,fwidth(strand))));
  silver += .13*rim + (.075+.074*form)*band*(.5+.5*sin(strand*.48));
  color = mix(color,silver,hair*.85);
  float temple = smoothstep(.05,.12,p.x)*smoothstep(1.366,1.421,p.y)
    * (1.-smoothstep(.163,.194,p.z));
  float crownBow=smoothstep(1.566,1.58,p.y)*smoothstep(.166,.188,p.z);
  float backBow=smoothstep(1.348,1.432,p.y)*(1.-smoothstep(1.464,1.498,p.y))
    *(1.-smoothstep(-.04,-.03,p.z))*(1.-smoothstep(.065,.102,ax));
  float bowWing=smoothstep(.103,.129,p.x)*smoothstep(1.361,1.416,p.y)
    *(1.-smoothstep(.116,.186,p.z))*smoothstep(.01,.056,p.z);
  float tie = max(temple,max(bowWing,max(backBow,crownBow)));
  color = mix(color, ink + .15*color + .105*rim,.92*tie);
  float satin=smoothstep(1.301,1.405,p.y)*(1.-smoothstep(1.46,1.51,p.y))
    *smoothstep(.086,.108,p.x)*(1.-smoothstep(.128,.167,p.z))*smoothstep(.006,.060,p.z);
  color=mix(color,ink+vec3(.05,.044,.062)*form+.10*rim,satin*.75);

  // The head is a single rigidly weighted part. Limit soft bounce to the
  // exposed cheek surface behind the fringe and keep the painted lashes.
  float cheek = 1.-smoothstep(.059,.082,ax);
  float edge = .214 - 3.8*x*x + .010*(1.-smoothstep(.007,.023,ax))*(1.-smoothstep(1.395,1.403,p.y));
  float front = smoothstep(.136,.167,p.z)*(1.-smoothstep(edge-.004,edge+.002,p.z));
  float skin = smoothstep(.057,.128,pigment.r-pigment.b);
  float forehead = skin*smoothstep(.181,.207,p.z)*smoothstep(1.397,1.418,p.y);
  float face = cheek*max(front,forehead)*smoothstep(1.326,1.346,p.y)*(1.-smoothstep(1.454,1.493,p.y));
  float eye = length(vec2((ax-.044)/.027,(p.y-1.410)/.014));
  float lash = (1.-smoothstep(.68,1.07,eye))*(1.-smoothstep(.39,.73,value));
  float cheekTint = exp(-pow(length(vec2((ax-.044)/.023,(p.y-1.390)/.012)),2.));
  float nose = 1.-smoothstep(.004,.014,length(vec2(x+.0015,p.y-1.389)));
  float chin = 1.-smoothstep(1.338,1.371,p.y);
  float brow = smoothstep(1.392,1.444,p.y);
  vec3 complexion = mix(vec3(.79,.595,.581),vec3(1.0,.826,.743),mix(form,.64,nose)*.38+.47);
  complexion -= vec3(.115,.16,.157)*brow + vec3(.12,.15,.143)*chin;
  float fringeShade=smoothstep(1.389,1.41,p.y+.006*cos(x*99.))*(1.-smoothstep(.014,.036,ax));
  complexion-=vec3(.073,.091,.084)*fringeShade;
  complexion -= vec3(.018,.16,.122)*cheekTint;
  float plane = smoothstep(.022,.074,ax);
  complexion -= vec3(.105,.105,.092)*plane*(1.-form*.44);
  complexion -= vec3(.055,.047,.032)*smoothstep(1.403,1.439,p.y);
  float underEye = 1.-smoothstep(.0,.003,abs(p.y-(1.399+1.1*(ax-.042)*(ax-.042))));
  complexion -= vec3(.018,.061,.054)*underEye*(1.-smoothstep(.008,.020,abs(ax-.043)));
  complexion += vec3(.035,.038,.04)*(1.-smoothstep(.001,.0035,length(vec2(x+.001,p.y-1.392))));
  complexion = mix(complexion,vec3(.74,.435,.392),.35*nose*(1.-smoothstep(1.383,1.392,p.y)));
  float hatch = smoothstep(.72,.97,sin((ax-p.y*.4)*1790.));
  complexion -= vec3(.012,.044,.028)*cheekTint*hatch;
  float edgeTint=(1.-smoothstep(.0,.021,abs(p.y-1.343-.405*ax)))*smoothstep(.164,.18,p.z);
  complexion -= vec3(.058,.097,.082)*edgeTint;
  complexion = mix(complexion,pigment*pigment,.08*(1.-nose));
  complexion = mix(complexion,vec3(.089,.063,.091)+pigment*pigment*.28,lash);
  face *= mix(.24,1.,max(skin,smoothstep(.148,.174,p.z)));
  face *= 1.-.9*(1.-skin)*(1.-smoothstep(1.336,1.382,p.y))*smoothstep(.022,.057,ax);
  color = mix(color,complexion,face*.94);
  // Use the existing lid contour for line weight, fading along the outer corner.
  float u=(ax-.044)*44.;
  float liner=1.-smoothstep(.0006,.0021,abs(p.y-(1.4186-.0048*u*u+.002*u)));
  liner*=1.-smoothstep(.60,1.,abs(u));
  color = mix(color,vec3(.064,.041,.066),.79*liner*face);
  float jawEdge = smoothstep(.053,.064,ax)*smoothstep(1.355,1.382,p.y)
               * (1.-smoothstep(1.393,1.405,p.y)) * smoothstep(.169,.185,p.z);
  float templeLock = (1.-smoothstep(.008,.023,abs(x+.055)))*smoothstep(.144,.177,p.z)
                   *smoothstep(1.31,1.327,p.y)*(1.-smoothstep(1.359,1.373,p.y));
  color = mix(color,silver,.85*max(jawEdge,templeLock));
  float waistBand=smoothstep(1.039,1.05,p.y)*(1.-smoothstep(1.07,1.082,p.y))
    *smoothstep(.194,.228,p.z)*(1.-smoothstep(.068,.083,ax));
  float trimLine=1.-smoothstep(.00065,.0013,abs(abs(p.y-1.06)-.009));
  color=mix(color,ink+.095*rim+vec3(.17,.12,.104)*trimLine,waistBand*.7);
  color *= 1.-.085*lock*(1.-forehead);
  // Keep the lace choker charcoal and the hair over it silver.
  float choker = (1.-smoothstep(.047,.066,ax))*(1.-smoothstep(.166,.184,p.z))
                *smoothstep(.10,.145,p.z)*smoothstep(1.26,1.29,p.y)*(1.-smoothstep(1.33,1.35,p.y));
  color=mix(color,ink+color*.09,choker);
  // Cloth between cameo and chin. Preserve the folds under a midnight tint.
  float collar=(1.-smoothstep(.029,.050,ax))*(1.-smoothstep(.185,.209,p.z))
    *smoothstep(.082,.122,p.z)*smoothstep(1.252,1.274,p.y)*(1.-smoothstep(1.324,1.344,p.y));
  color=mix(color,ink*1.18+vec3(.039,.031,.041)*form,collar*.90);
  float leather=(1.-smoothstep(.224,.277,p.y))*(1.-smoothstep(.18,.28,value));
  color+=leather*(.18*rim+vec3(.037,.031,.044)*smoothstep(.45,.90,form));
  float plush=1.-smoothstep(.94,1.19,length((p-vec3(-.118,.908,.288))/vec3(.041,.054,.045)));
  color=mix(color,ink*.55+vec3(.014,.014,.023)*form+.053*rim,plush);
  // Neutralize stray ink on the original finger tips, leaving the cuffs dark.
  float fingers=smoothstep(.341,.365,ax)*smoothstep(.164,.177,p.z)
    *(1.-smoothstep(.241,.253,p.z))*(1.-smoothstep(.826,.853,p.y))*smoothstep(.775,.789,p.y);
  color=mix(color,vec3(.96,.77,.72)*(.60+.39*form),fingers*.92);
  gl_FragColor.rgb = color;
`;

// The reference artwork already sits on small, conforming fixed-UV surfaces.
// Keep its painted outline and enhance only the blue-grey pigment in the irises.
const reference = `
  vec3 texel = diffuseColor.rgb;
  float yuiValue = dot(texel,vec3(.22,.67,.11));
  float yuiIris = 1.-smoothstep(.135,.48,yuiValue);
  vec3 tint = mix(vec3(1.02,.967,.956),vec3(.85,1.00,1.25),yuiIris);
  vec2 q = vAccent.xy;
  vec2 irisUV = (q-vec2(q.x>0. ? .040 : -.0485,1.410))/vec2(.017,.009);
  float feather = smoothstep(.71,.99,length(irisUV));
  vec3 iris = texel*tint;
  iris += vec3(.045,.077,.111)*yuiIris*(1.-smoothstep(-.46,.34,irisUV.y));
  iris *= .90+.13*smoothstep(.10,.74,abs(irisUV.x));
  iris = mix(iris,vec3(.95,.963,1.),.94*(1.-smoothstep(.04,.124,length((irisUV-vec2(-.17,.255))*vec2(1.86,1.)))));
  iris += vec3(.42,.45,.48)*(1.-smoothstep(.01,.081,length((irisUV-vec2(.28,-.27))*vec2(1.86,1.))));
  float lid=1.-smoothstep(.05,.2,abs(irisUV.y-.91+.5*irisUV.x*irisUV.x));
  iris=mix(iris,vec3(.056,.033,.06),.63*lid*yuiIris);
  vec3 eye = mix(gl_FragColor.rgb,iris,.90);
  eye = mix(eye,vec3(.76,.51,.49),feather*.59*smoothstep(.0,.41,-irisUV.y));
  // Only restore the rose ink already present in the sheet's tiny mouth mark.
  float stroke = (1.-smoothstep(.33,.73,yuiValue))*(1.-smoothstep(.00035,.0016,abs(q.y-1.370)));
  float fade=1.-smoothstep(.003,.006,abs(q.x+.0075));
  stroke=max(.45*(1.-smoothstep(.00015,.00067,abs(q.y-1.370))),stroke*.76)*fade;
  vec3 lips = mix(vec3(.89,.714,.658),vec3(.205,.067,.076),stroke);
  gl_FragColor.rgb = q.y<1.39 ? lips : eye;
`;

function finish(material, id, code) {
  const prepare = material.onBeforeCompile;
  const cache = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cache+'-moonlight-'+id;
  material.onBeforeCompile = (shader, renderer) => {
    prepare.call(material,shader,renderer);
    const token = '#include <colorspace_fragment>';
    if (!shader.fragmentShader.includes(token)) throw new Error('Missing output transform for '+id);
    shader.fragmentShader = shader.fragmentShader.replace(token,code+'\n'+token);
  };
}

export function lightPortrait(model) {
  const surface = model.getObjectByName('Yui_Selected_Original_Surface');
  softenJaw(surface);
  finish(surface.material, 'surface', silver);
  const seen = new Set();
  model.traverse(object => {
    if (!object.isMesh || object === surface || seen.has(object.material)) return;
    const m = object.material;
    seen.add(m);
    if (m.name.startsWith('Original setting iris')) {
      m.onBeforeCompile = shader => {
        const header = 'varying vec3 vAccent;\n';
        shader.vertexShader = header+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvAccent = position;');
        shader.fragmentShader = header+shader.fragmentShader;
      };
      finish(m,'iris',reference);
    }
    if (/silver|embroidery/i.test(m.name)) {
      m.emissive.set('#bca68c'); m.emissiveIntensity=.29;
      m.metalness=.42; m.roughness=.36;
    }
    if (/leather|charcoal|rubber/i.test(m.name)) {
      m.emissive.set('#51475f'); m.emissiveIntensity=.14;
      m.roughness=.59;
    }
  });
}
