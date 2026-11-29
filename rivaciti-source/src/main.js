import './style.css';
import {online} from './online.js';
import * as T from 'three';
import * as C from 'cannon-es';
import {createView,effects} from './view.js';
import {setupPhysics} from './physics.js';
import {buildDistrict} from './district.js';
import {loadActors} from './actors.js';
import {Sound} from './sound.js';

const $=id=>document.getElementById(id);
const canvas=$('game'),play=$('play'),sound=new Sound();
const touchDevice=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
if(touchDevice)document.body.classList.add('touch-device');
$('sound').onclick=()=>{
  sound.enabled=!sound.enabled;
  if(sound.context)sound.master.gain.value=sound.enabled?.48:0;
  $('sound').innerHTML='<span id="volume">◖))</span> ЗВУК '+(sound.enabled?'ВКЛ':'ВЫКЛ');
  $('sound').setAttribute('aria-pressed',sound.enabled);
};
const footHints=[['WASD','Move'],['Shift','Sprint'],['Space','Jump'],['C','Crouch'],['RMB','Aim'],['LMB','Fire']];
const carHints=[['W / S','Drive'],['A / D','Steer'],['Space','Handbrake'],['F','Exit']];
function hints(list){$('hints').innerHTML=list.map(([k,s])=>'<span><kbd>'+k+'</kbd>'+s+'</span>').join('');}

async function init(){
  const {scene,camera,renderer,lightAt}=createView(canvas);
  const world=new C.World({gravity:new C.Vec3(0,-12,0)});
  world.broadphase=new C.SAPBroadphase(world);
  const [targets,actors]=await Promise.all([buildDistrict(scene,world),loadActors(scene)]);
  const {player,car}=actors;
  const multiplayer=online(scene,player);
  const {foot,chassis,vehicle,walk,drive,door,dismount}=setupPhysics(world,actors.wheelSpecs);
  const fx=effects(scene), keys=new Set();
  let active=false,started=false,driving=false,aim=false,queuedJump=false;
  let yaw=0,pitch=.16,heading=Math.PI,recoil=0,cooldown=0,rounds=12,reserve=120,reload=0;
  let health=100,impactSpeed=0,steerClock=0,lastSpeed=0;
  const bodyPoint=new T.Vector3(),cameraPivot=new T.Vector3(),desired=new T.Vector3(),sight=new T.Vector3();
  const right=new T.Vector3(),eye=new T.Vector3(),anchor=new T.Vector3();
  const camRay=new C.RaycastResult(),camA=new C.Vec3(),camB=new C.Vec3();
  const shotRay=new T.Raycaster(), muzzle=new T.Vector3();
  function syncAmmo(){$('ammo').innerHTML=(reload?'••':rounds)+' <small>/ '+reserve+'</small>';}
  function reloadGun(){if(!reload&&rounds<12&&reserve>0){reload=1.05;syncAmmo();}}
  function shoot(){
    if(!active||driving||cooldown||reload)return;
    if(!rounds){reloadGun();return;}
    rounds--;cooldown=.19;recoil=1;sound.shot();syncAmmo();
    shotRay.setFromCamera({x:0,y:0},camera);shotRay.far=115;
    const surfaces=[...targets,car];
    const hit=shotRay.intersectObjects(surfaces,true)[0];
    const end=hit?hit.point.clone():shotRay.ray.at(115,new T.Vector3());
    actors.muzzleWorld(muzzle);
    const dir=end.clone().sub(muzzle);shotRay.far=dir.length()+.04;shotRay.set(muzzle,dir.normalize());
    const near=shotRay.intersectObjects(surfaces,true)[0];
    const normal=near?.face?.normal.clone().transformDirection(near.object.matrixWorld);
    fx.fire(muzzle,near?.point||end,normal,right);
    if(!rounds)reloadGun();
  }
  function toggleCar(){
    if(driving){
      if(chassis.velocity.length()>3||!dismount())return;
      driving=false;player.visible=true;hints(footHints);
    }else{
      if(foot.position.distanceTo(door())>2.65)return;
      driving=true;aim=false;player.visible=false;world.removeBody(foot);hints(carHints);steerClock=0;
    }
  }
  function requestPlay(){multiplayer.connect();$('online').hidden=false;sound.start();$('status').textContent='';if(touchDevice){active=true;started=true;$('menu').hidden=true;$('hud').hidden=false;return;}try {
    const promise=canvas.requestPointerLock();promise?.catch(()=>{$('status').textContent='Mouse capture needs a click in the game window. Click to retry.';});
  }catch{$('status').textContent='Open this local URL in a desktop browser to capture the mouse.';}}
  play.onclick=requestPlay;
  canvas.addEventListener('click',()=>{if(!active)requestPlay();});
  document.addEventListener('pointerlockchange',()=>{
    if(touchDevice)return;
    active=document.pointerLockElement===canvas;keys.clear();queuedJump=false;aim=false;
    if(active)started=true;else sound.drive(false,0,0);
    $('menu').hidden=active;$('hud').hidden=!active;
    if(started)play.lastElementChild.textContent='Продолжить';
  });
  document.addEventListener('mousemove',e=>{if(!active||touchDevice)return;yaw-=e.movementX*.0023;pitch=T.MathUtils.clamp(pitch+e.movementY*.002,-.62,1.05);steerClock=2.8;});
  document.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(touchDevice||!active||e.pointerType!=='mouse')return;
    if(e.button===2)aim=true;
    if(e.button===0)shoot();
  });
  document.addEventListener('mouseup',e=>{if(e.button===2)aim=false;});
  document.addEventListener('keydown',e=>{
    if(e.target.closest?.('#online'))return;
    if(active&&e.code==='KeyT'&&!touchDevice){document.exitPointerLock();$('chat-toggle').click();return;}
    if(!active)return;
    if(['Space','ControlLeft','ControlRight','Enter','Tab','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault();
    keys.add(e.code);if(e.repeat)return;
    if(e.code==='Space'&&!driving)queuedJump=true;
    if(e.code==='KeyF'||e.code==='Enter')toggleCar();
    if(e.code==='KeyR'&&!driving)reloadGun();
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  if(touchDevice){
    $('touch-controls').classList.add('enabled');
    const joystick=$('stick-zone'),knob=$('stick-knob');let stickId=null,lookId=null,lookX=0,lookY=0;
    const setVirtual=(code,on)=>on?keys.add(code):keys.delete(code);
    joystick.addEventListener('pointerdown',e=>{if(stickId!==null)return;e.preventDefault();stickId=e.pointerId;joystick.setPointerCapture(stickId);updateStick(e);});
    function updateStick(e){if(e.pointerId!==stickId)return;const r=joystick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),lim=36,len=Math.hypot(dx,dy),scale=Math.min(1,lim/(len||1)),x=dx*scale,y=dy*scale;knob.style.transform='translate('+x+'px,'+y+'px)';setVirtual('KeyA',x < -8);setVirtual('KeyD',x > 8);setVirtual('KeyW',y < -8);setVirtual('KeyS',y > 8);}
    joystick.addEventListener('pointermove',updateStick); const releaseStick=e=>{if(e.pointerId!==stickId)return;stickId=null;knob.style.transform='';for(const k of ['KeyA','KeyD','KeyW','KeyS'])keys.delete(k);};
    joystick.addEventListener('pointerup',releaseStick);joystick.addEventListener('lostpointercapture',releaseStick);joystick.addEventListener('pointercancel',releaseStick);
    document.addEventListener('pointerdown',e=>{if(!active||lookId!==null||e.target!==canvas)return;lookId=e.pointerId;lookX=e.clientX;lookY=e.clientY;});
    document.addEventListener('pointermove',e=>{if(e.pointerId!==lookId||!active)return;yaw-=(e.clientX-lookX)*.007;pitch=T.MathUtils.clamp(pitch+(e.clientY-lookY)*.006,-.62,1.05);lookX=e.clientX;lookY=e.clientY;steerClock=2.8;});
    const releaseLook=e=>{if(e.pointerId===lookId)lookId=null;};
    document.addEventListener('pointerup',releaseLook);
    document.addEventListener('pointercancel',releaseLook);
    for(const button of document.querySelectorAll('[data-touch]')){
      const action=button.dataset.touch;let code=({jump:'Space',crouch:'KeyC',car:'KeyF'})[action];
      button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);if(action==='aim')aim=true;else if(action==='shoot')shoot();else if(code){keys.add(code);if(action==='jump'&&!driving)queuedJump=true;if(action==='car')toggleCar();}});
      const release=()=>{if(action==='aim')aim=false;else if(code)keys.delete(code);};button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);
    }
  }
  window.addEventListener('blur',()=>{keys.clear();aim=false;if(active)document.exitPointerLock();});
  const step=1/60;
  let motion={action:'idle',moving:false,crouch:false},speed=0;
  function simulate(){
    speed=drive(step,keys,driving);
    if(!driving){motion=walk(step,keys,yaw,queuedJump);queuedJump=false;impactSpeed=Math.min(impactSpeed,foot.velocity.y);}
    world.step(step);
    if(!driving&&motion.action!=='jump'){
      if(impactSpeed < -10)health-=Math.floor((-impactSpeed-10)*4);
      impactSpeed=0;
    }
    if(driving&&lastSpeed-speed>6)health-=Math.floor((lastSpeed-speed-5)*2);
    lastSpeed=speed;
    if(health<=0||chassis.position.y < -8||foot.position.y < -8){
      if(driving){world.addBody(foot);driving=false;player.visible=true;hints(footHints);}
      health=100;foot.position.set(-2.2,.6,8.4);foot.velocity.setZero();chassis.position.set(0,1,8);
      chassis.velocity.setZero();chassis.angularVelocity.setZero();chassis.quaternion.set(0,0,0,1);impactSpeed=0;lastSpeed=0;
    }
  }
  function cameraHit(p,to){
    camA.copy(p);camB.copy(to);camRay.reset();
    world.raycastClosest(camA,camB,{collisionFilterMask:driving?1:5,skipBackfaces:true},camRay);
    if(camRay.hasHit)to.sub(p).setLength(Math.max(.12,camRay.distance-.22)).add(p);
  }
  function follow(dt){
    steerClock=Math.max(0,steerClock-dt);
    if(driving&&steerClock===0&&speed>1.5){
      const f=chassis.vectorToWorldFrame(new C.Vec3(0,0,1));
      const diff=Math.atan2(Math.sin(Math.atan2(f.x,f.z)-yaw),Math.cos(Math.atan2(f.x,f.z)-yaw));
      yaw+=diff*(1-Math.exp(-dt*2.5));
    }
    right.set(Math.cos(yaw),0,-Math.sin(yaw));
    const ads=aim&&!driving;
    bodyPoint.copy(driving?chassis.position:player.position);bodyPoint.y+=driving?.72:motion.crouch?.94:1.53;
    anchor.lerp(bodyPoint,1-Math.exp(-dt*22));
    cameraPivot.copy(anchor).addScaledVector(right,ads?.63:driving?0:.33);
    cameraHit(anchor,cameraPivot);
    sight.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    desired.copy(cameraPivot).addScaledVector(sight,driving?6.9:ads?1.55:3.9);
    cameraHit(cameraPivot,desired);
    camera.position.lerp(desired,1-Math.exp(-dt*19));cameraHit(cameraPivot,camera.position);
    eye.copy(camera.position).addScaledVector(sight,-12);eye.y+=recoil*.17;
    camera.lookAt(eye);camera.fov=T.MathUtils.damp(camera.fov,ads?44:driving?65:59,11,dt);camera.updateProjectionMatrix();
  }
  const map=$('map').getContext('2d');
  function radar(){
    const p=driving?chassis.position:foot.position, s=2.55;
    map.fillStyle='#7a7b68';map.fillRect(0,0,200,200);
    function road(x,z,w,h){map.fillRect(100+(x-p.x)*s,100+(z-p.z)*s,w*s,h*s);}
    map.fillStyle='#4b504e';
    for(const x of [-56,0,56])road(x-5,-84,10,168);
    for(const z of [-63,-21,21,63])road(-79,z-4,158,8);
    if(!driving){map.fillStyle='#fdb074';road(chassis.position.x-.9,chassis.position.z-1.8,1.8,3.6);}
    map.save();map.translate(100,100);map.rotate(-yaw);
    map.fillStyle='#fff4cf';map.beginPath();map.moveTo(0,-9);map.lineTo(6,7);map.lineTo(0,4);map.lineTo(-6,7);map.fill();map.restore();
  }
  hints(footHints);
  for(let i=0;i<55;i++){drive(step,keys,false);world.step(step);}
  player.position.copy(foot.position);player.position.y-=.31;player.rotation.y=Math.PI;
  actors.updatePlayer(0,{action:'idle',aim:false,recoil:0,yaw:Math.PI,crouch:false});
  actors.updateCar(chassis,vehicle);
  anchor.copy(player.position);anchor.y+=1.5;
  camera.position.set(-4.5,2.55,15.8);camera.lookAt(1.8,1.85,-3.4);
  let last=performance.now(),acc=0,mapTimer=0;
  function frame(now){
    const dt=Math.min((now-last)/1000,.09);last=now;
    multiplayer.update(now,dt,driving?car.position:player.position,motion.moving,driving);
    if(active){
      acc+=dt;while(acc>=step){simulate();acc-=step;}
      cooldown=Math.max(0,cooldown-dt);recoil=Math.max(0,recoil-5*dt);
      if(reload){reload=Math.max(0,reload-dt);if(!reload){const n=Math.min(12-rounds,reserve);rounds+=n;reserve-=n;syncAmmo();}}
      player.position.copy(foot.position);player.position.y-=.31;
      if(!driving){
        const target=aim?yaw+Math.PI:motion.moving?motion.heading:heading;
        heading+=Math.atan2(Math.sin(target-heading),Math.cos(target-heading))*(1-Math.exp(-dt*18));
        player.rotation.y=heading;
      }
      actors.updatePlayer(dt,{...motion,aim:aim&&!driving,recoil,yaw:heading,crouch:motion.crouch});
      actors.updateCar(chassis,vehicle);follow(dt);
      sound.drive(driving,speed,keys.has('KeyW')?1:0);fx.update(dt);
      $('crosshair').hidden=!aim||driving;
      $('prompt').textContent=driving?(speed>3?'Притормози':'F  ·  Выйти'):foot.position.distanceTo(door())<2.65?'F  ·  Сесть в машину':'';
      $('speed').textContent=driving?Math.round(speed*3.6)+' km/h':'';
      $('vitals').querySelector('progress').value=health;
      mapTimer-=dt;if(mapTimer<=0){radar();mapTimer=.08;}
    }else if(!started)actors.updatePlayer(dt,{action:'idle',aim:false,recoil:0,yaw:Math.PI,crouch:false});
    lightAt(driving?chassis.position:player.position);renderer.render(scene,camera);
    requestAnimationFrame(frame);
  }
  frame(performance.now());play.disabled=false;play.lastElementChild.textContent='Играть';
}
init().catch(error=>{console.error(error);$('status').textContent='The district could not load. '+error.message;play.lastElementChild.textContent='Перезагрузить';play.disabled=false;play.onclick=()=>location.reload();});


