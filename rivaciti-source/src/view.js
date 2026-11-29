import * as T from 'three';

export function createView(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1,0.08,650);
  scene.fog=new T.FogExp2(0xe9b69b,0.0054);
  const sky=new T.Mesh(new T.SphereGeometry(420,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 direction;
    void main(){vec3 d=normalize(direction);float h=d.y;
    vec3 horizon=vec3(1.,.60,.39);vec3 zenith=vec3(.25,.50,.68);
    vec3 col=mix(horizon,zenith,smoothstep(-.04,.56,h));
    vec3 sun=normalize(vec3(.22,.145,-1.));float dist=length(d-sun);
    col+=vec3(.48,.24,.05)*exp(-dist*6.);
    col=mix(col,vec3(1.5,1.05,.57),1.-smoothstep(.051,.054,dist));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    }`
  }));sky.frustumCulled=false;scene.add(sky);
  scene.add(new T.HemisphereLight(0xffe2c4,0xb19fa7,2.4));
  const sun=new T.DirectionalLight(0xffce92,2.8);sun.position.set(-38,58,-45);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:0.5,far:165});
  sun.shadow.normalBias=0.035;sun.shadow.bias=-0.00018;
  scene.add(sun,sun.target);
  function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  resize();window.addEventListener('resize',resize);
  function lightAt(p){sun.target.position.set(Math.round(p.x),0,Math.round(p.z));sun.position.copy(sun.target.position).add(offset);sky.position.copy(camera.position);}
  const offset=sun.position.clone();
  return {scene,camera,renderer,lightAt};
}

export function effects(scene) {
  const sparks=[],flash=new T.PointLight(0xffb657,0,6);
  scene.add(flash);
  const sparkGeo=new T.IcosahedronGeometry(0.026,0),shellGeo=new T.CylinderGeometry(.016,.016,.055,6);
  const bright=new T.MeshBasicMaterial({color:0xffdb82}),brass=new T.MeshStandardMaterial({color:0xc79d50,metalness:.65,roughness:.34});
  const tracerMat=new T.LineBasicMaterial({color:0xffe9a0,transparent:true,opacity:.92});
  const flare=new T.Mesh(new T.OctahedronGeometry(.10),bright);
  flare.visible=false;scene.add(flare);
  const tracers=[];
  function particle(geo,mat,point,speed,life){const o=new T.Mesh(geo,mat);o.position.copy(point);scene.add(o);sparks.push({o,speed,life});}
  function fire(start,end,normal,right) {
    flash.position.copy(start);flash.intensity=9;flare.position.copy(start);flare.visible=true;
    const line=new T.Line(new T.BufferGeometry().setFromPoints([start,end]),tracerMat);
    scene.add(line);tracers.push({line,life:.054});
    particle(shellGeo,brass,start,right.clone().multiplyScalar(1.65).add(new T.Vector3(0,1.4,0)),.58);
    if(normal)for(let i=0;i<7;i++)particle(sparkGeo,bright,end,normal.clone().multiplyScalar(1+Math.random()*2).add(new T.Vector3(Math.random()-.5,Math.random(),Math.random()-.5)),.12+Math.random()*.20);
  }
  function update(dt){
    flash.intensity=Math.max(0,flash.intensity-180*dt);flare.visible=flash.intensity>0;
    for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.life-=dt;p.speed.y-=8*dt;p.o.position.addScaledVector(p.speed,dt);p.o.rotation.x+=dt*10;if(p.life<=0){scene.remove(p.o);sparks.splice(i,1);}}
    for(let i=tracers.length-1;i>=0;i--){const t=tracers[i];t.life-=dt;if(t.life<=0){scene.remove(t.line);t.line.geometry.dispose();tracers.splice(i,1);}}
  }
  return {fire,update};
}
