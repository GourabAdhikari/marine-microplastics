import * as T from "three";

// Lighting is fixed to the camera so the illuminated limb stays in view while rotating.
const lighting = `
  const vec3 sun = vec3(-.73, .52, .44);
  vec3 air(float t) {
    return mix(vec3(.05,.26,.87),vec3(.28,.85,1.),smoothstep(.15,.9,t));
  }`;

export function planet(uniforms) {
  return new T.Mesh(
    new T.SphereGeometry(1, 224, 144),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec2 v;
      varying vec3 normalView;
      void main(){
        v=uv;
        normalView=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      varying vec3 normalView;
      uniform sampler2D earth,marble,weather,flow,field;
      uniform bool currents,heat,satellite,live;
      uniform sampler2D liveMap;
      ${lighting}
      void main(){
        vec3 n=normalize(normalView);
        float incidence=dot(n,sun);
        float day=smoothstep(-.18,.28,incidence);
        float light=.23+.77*sqrt(max(incidence,0.));
        float edge=1.-clamp(n.z,0.,1.);
        vec3 f=texture2D(field,v).rgb;
        vec3 col;
        if(satellite){
          vec3 base=texture2D(marble,v).rgb;
          vec3 mask=texture2D(weather,v).rgb;
          float ocean=mask.b;
          vec3 water=base*vec3(.62,1.32,1.38)+vec3(.005,.085,.12);
          float glitter=pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),38.);
          water+=vec3(.39,.53,.6)*glitter;
          vec3 land=base*vec3(1.13,1.18,1.07);
          col=mix(land,water,ocean)*light;
          col+=vec3(.004,.035,.087)*(1.-light);
          col+=vec3(1.,.71,.33)*mask.g*(1.-day)*.89;
          float clouds=mask.r*mix(.84,.42,ocean);
          vec3 sky=vec3(.96,.98,1.)*(.15+.9*light);
          col=mix(col,sky,clouds*(heat ? .15 : 1.));
          col=col/(1.+.22*col*col);
        }else{
          col=texture2D(earth,v).rgb*(.77+.29*light);
        }
        if(live)f.r=texture2D(liveMap,v).r;
        if(heat){
          vec3 thermal=mix(vec3(.02,.22,.46),vec3(.12,.94,.76),smoothstep(.01,.38,f.r));
          thermal=mix(thermal,vec3(1.,.49,.16),smoothstep(.35,.83,f.r));
          col=mix(col,thermal,f.b*.95);
        }
        if(currents)col+=texture2D(flow,v).r*vec3(.06,.19,.28);
        float rim=.15+.85*smoothstep(-.46,.76,incidence);
        col+=rim*(air(incidence)*pow(edge,3.)*.78+vec3(.81,.9,1.)*pow(edge,12.));
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  );
}

// Camera-facing scatter outside the orthographic silhouette, independent of map zoom.
export function atmosphere() {
  return new T.Mesh(
    new T.PlaneGeometry(2.7, 2.7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 disk;void main(){disk=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 disk;
   ${lighting}
   void main(){
    float h=length(disk)-1.;
    if(h<0.||h>.35)discard;
    float facing=dot(normalize(disk),sun.xy);
    float scatter=.12+.88*smoothstep(-.68,.8,facing);
    float alpha=.56*exp(-h*100.)+.38*exp(-h*22.)+.17*exp(-h*10.);
    gl_FragColor=vec4(air(facing),alpha*scatter);
   }`,
    }),
  );
}
