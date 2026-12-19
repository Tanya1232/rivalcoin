import * as T from 'three'
import {GLTFLoader} from './loader.js'
import {hd,setup,vectors} from './rig.js'
const $=q=>document.querySelector(q),V=T.Vector3,pi=Math.PI,{sin,cos,abs}=Math,cl=T.MathUtils.clamp
const scene=new T.Scene,camera=new T.PerspectiveCamera(60,1,.05,330),r=new T.WebGLRenderer({antialias:true}),canvas=r.domElement
document.body.append(canvas)
onresize=()=>{r.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};onresize()
scene.background=new T.Color(0x77cafa);scene.fog=new T.FogExp2(0xbde7fc,.011)
scene.add(new T.HemisphereLight(0xfffafa,0xb4bcc9,1.85))
let sun=new T.DirectionalLight(0xffedce,2.1);sun.position.set(30,45,15);scene.add(sun)
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,12,9),batch=new Map,blocks=[]
function mesh(g,c,parent=scene){let o=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));parent.add(o);return o}
function box(x,y,z,w,h,d,c,parent,rot=0,g=cube){
 let o=parent?mesh(g,c,parent):new T.Object3D
 o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=rot
 if(!parent){let a=batch.get(c)||[];a.push([o,g]);batch.set(c,a)}
 return o
}
function shade(parent,w,d){
 let o=mesh(new T.CircleGeometry(1,32),0x172138,parent);o.material.transparent=true;o.material.opacity=.34;o.rotation.x=-pi/2;o.scale.set(w,d,1);o.position.y=.033;return o
}
box(-14,-.15,0,54,.3,152,0xe2d9c6)
box(16,-.18,0,12,.3,152,0xffdf99)
box(0,-.25,0,400,.2,400,0x17bbd0)
for(let i=0;i<380;i++)box(22+Math.random()*53,-.14,Math.random()*164-82,.3+Math.random()*2,.01,.075,i%2?0x97f6ed:0x41d5dd)
for(let i=0;i<28;i++)box(53*cos(i),-2,99*sin(i),21,9+i%7,23,0x468d80,null,0,ball)
for(let i=0;i<76;i++)box(80*cos(i),15+i%6,95*sin(i),22,6,12,0xffffff,null,0,ball)
for(let x of [0,-24]){
 box(x,.005,0,9,.01,152,0x445264)
 for(let z=-74;z<76;z+=5)box(x,.013,z,.12,.005,2.6,0xffd558)
 for(let j of [-1,1])box(x+j*4,.014,0,.1,.005,152,0xffffff)
}
function sign(label,x,h,z,c){
 let a=document.createElement('canvas');a.width=768;a.height=128;let ctx=a.getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,768,128);ctx.font='bold 80px Arial';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(label,384,93)
 let map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace
 let m=new T.Mesh(new T.PlaneGeometry(6,1),new T.MeshBasicMaterial({map}));scene.add(m);m.position.set(x,h,z);m.rotation.y=pi/2
}
for(let i=0;i<5;i++){
 let z=i*30-60
 box(-15,.017,z-15,39,.005,8,0x445264)
 for(let k=-4;k<=4;k++)box(k,.021,z-10,.55,.005,2,0xffffff)
 for(let x of [-12,-34])for(let j of [-1,1]){
 let n=i*2+(j+1)/2,Z=z+j*5,H=6+3*(n*7%5),c=[0xf07e64,0x5ccabd,0xffb645,0xf5dfba,0x769ccc][n%5]
 blocks.push([x,Z,5,5]);box(x,H/2,Z,10,H,9.95,c);box(x,H,Z,10.5,.4,10.4,0xfff8ee)
 for(let y=1.6;y<H;y+=3){
 for(let k=-1;k<2;k++){
 box(x+5,y,Z+3*k,.12,1.95,2.4,0x254965)
 box(x+3*k,y,Z+5*j,2.35,1.95,.12,0x315b77)
 box(x+5.08,y+.69,Z+3*k,.03,.24,2.4,0x6facc7)
 }
 box(x+5,y+1.2,Z,1.3,.18,10,0xfff7ea)
 }
 sign(['РИВЬЕРА','МОРЕ','ОТЕЛЬ','ПИЦЦА','ЛАГУНА','КАФЕ'][n%6],x+5.14,3.42,Z,'#16445c')
 for(let k=0;k<16;k++)box(x+5.61,2.52,Z-4.68+.625*k,1.3,.21,.625,k%2?0xf95552:0xfffaf3,null,-.19)
 }}
for(let z=-72;z<75;z+=9){
 let x=7,H=4+cos(z)
 box(x,H/2,z,.29,H,.29,0x965738)
 for(let k=0;k<10;k++){
 let a=k*pi/5,o=box(x+cos(a)*1.08,H+.24,z-sin(a)*1.08,3,.39,.82,k%2?0x1c9967:0x60ba46,null,k%3*.26-.24,ball);o.rotation.order='YXZ';o.rotation.y=a
 }
 box(x,.023,z,4,.01,2,0xc2b59b,null,0,ball)
 if(z%18===0){
 box(17,1.2,z,.07,2.4,.07,0xffffff);box(17,2.4,z,3.8,1,3.8,z%36?0xff536b:0xffb020,null,0,ball);box(16,.01,z,1,.05,2,0xfffcdb)
 }
}
for(let [c,a] of batch)for(let geo of [cube,ball]){
 let b=a.filter(v=>v[1]===geo);if(!b.length)continue
 let m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:c}),b.length)
 b.forEach(([o],i)=>{o.updateMatrix();m.setMatrixAt(i,o.matrix)});scene.add(m)
}
const car=new T.Group;scene.add(car);car.position.set(-2.6,0,2);car.rotation.y=pi
function auto(x,y,z,w,h,d,c){box(x,y,z,w,h,d,c,car)}
auto(0,.59,0,1.91,.66,4,0xef3631);auto(0,1.1,-.22,1.66,.62,2.24,0x19304a);auto(0,1.44,-.22,1.74,.11,2.28,0xef3631)
for(let j of [-1,1]){
 auto(.83*j,1.1,0,.08,.65,.1,0x202835);auto(.6*j,.64,-2,.52,.18,.04,0xff8212);auto(.6*j,.64,2,.48,.2,.05,0xffffff)
 for(let k of [-1,1])for(let l of [0,1]){
 let w=mesh(new T.CylinderGeometry(l?.19:.36,l?.19:.36,.25,20),l?0xcddddd:0x162030,car);w.rotation.z=pi/2;w.position.set(j*(.88+l*.018),.36,k*1.28)
 }}
shade(car,1.35,2.43)
const targets=[]
for(let i=0;i<8;i++){
 let g=new T.Group;scene.add(g);g.position.set(i%2?-4.9:4.9,0,1-9*i);g.rotation.y=i%2?.5:-.5
 box(0,.77,0,.09,1.54,.09,0x172437,g)
 for(let k=0;k<5;k++){let m=mesh(new T.CircleGeometry(.67-k*.133,40),k%2?0xffffff:0xff2548,g);m.material.side=T.DoubleSide;m.position.set(0,1.65,.006*k)}
 targets.push(g)
}
const keys={},p=new V(1.6,0,8),menu=$('article'),msg=$('#msg'),select=$('select'),loader=new GLTFLoader,shadow=shade(scene,.45,.32)
let player,yaw=0,pitch=.21,dist=4.4,face=pi,vy=0,phase=0,drive=false,speed=0,aim=false,shot=0,score=0,notice=0,portrait=false
const gun=new T.Group;scene.add(gun);box(0,.078,.087,.055,.074,.27,0x283141,gun);box(0,0,0,.055,.16,.07,0x191921,gun)
const flash=box(0,.08,.28,.11,.12,.22,0xffbd23,gun,0,ball)
const line=new T.Line(new T.BufferGeometry().setFromPoints([new V,new V]),new T.LineBasicMaterial({color:0xffdb63}));line.frustumCulled=false;scene.add(line)
function say(s){msg.textContent=s;notice=performance.now()+3200}
for(let id in hd)select.add(new Option(hd[id].name,id))
async function model(id){let o=(await loader.loadAsync(id+'.glb')).scene;setup(o,id);return o}
select.onchange=async()=>{select.disabled=true;try{let o=await model(select.value);if(player){scene.remove(player);player.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})}player=o;scene.add(o);say('Щёлкните по игре для обзора мышью')}finally{select.disabled=false}}
if(hd[localStorage.avatar])select.value=localStorage.avatar
try{await select.onchange()}catch(err){$('#back').textContent='Ошибка загрузки · Повторить';$('#back').disabled=false;$('#back').onclick=()=>location.reload();throw err}
select.addEventListener('change',()=>localStorage.avatar=select.value)
let people=[]
;(async()=>{for(let [id,x,z] of [['emma_casual',5.7,-4],['andre_casual',-5.2,-12],['leo_smart',9,7],['mia_smart',-5.6,17]]){let o=await model(id);scene.add(o);o.position.set(x,0,z);people.push(o)}})()
function move(o,a,k,angle,crouch,jump,swim,armed,isMe){
 let l=[]
 for(let j of [0,1]){
 let s=j?-1:1,u=sin(a)*s*k,b=Math.max(0,cos(a)*s)*k
 l[j]=[s*.19,-1,-.48*u];l[j+2]=[s*.08,-1,.22-.55*u]
 l[j+4]=[s*.08,-1,.5*u+.6*b];l[j+6]=[s*.04,-1,.45*u-.76*b]
 if(crouch){l[j+4]=[s*.19,-.68,1+.55*u];l[j+6]=[s*.14,-.82,-.85+.42*u]}
 if(jump){l[j]=[s,-.3,.2];l[4+j]=[0,-1,j?.85:.14];l[6+j]=[0,-1,-.84]}
 if(swim){l[j]=[s*.8,s*cos(a),s*sin(a)];l[2+j]=[s*.45,s*cos(a),s*sin(a)]}
 }
 if(isMe&&tracking)for(let j of [0,1,2,3,8,9])if(arms[j])l[j]=arms[j]
 if(armed){l[1]=[.09,-.18-pitch,1];l[3]=[.04,-pitch,1];l[9]=[0,-pitch,1]}
 o.rotation.set(0,0,0)
 o.drive({ease:49,arms:100,legs:100,limbs:l},new T.Euler(...(isMe?head:[0,0,0]),'YXZ'))
 if(isMe)o.animate(expressions)
 o.rotation.set(swim?1.13:crouch?.18:0,angle,0,'YXZ')
}

let started=false
const nick=$('#nick'),zoom=$('#zoom'),sens=$('#sens')
nick.value=localStorage.playerName||window.Telegram?.WebApp?.initDataUnsafe?.user?.first_name||''
for(let input of document.querySelectorAll('input[type=range]')){
 input.value=localStorage[input.id]||input.value
 input.oninput=()=>{
 localStorage[input.id]=input.value
 input.previousElementSibling.textContent=input===zoom?(input.value/10).toFixed(1)+' м':input.value+(input===sens?'%':'°')
 if(input===zoom)dist=input.value/10
 if(input.id==='fov'){camera.fov=+input.value;camera.updateProjectionMatrix()}
 }
 input.oninput()
}
function toggle(){
 clear()
 if(menu.hidden){
 document.exitPointerLock?.();menu.hidden=false;menu.scrollTop=0
 $('h1').textContent='Меню игры';$('#back').textContent='Продолжить';$('#actions').hidden=false
 }else{
 started=true;menu.hidden=true;document.activeElement.blur()
 localStorage.playerName=nick.value.trim()||'Игрок';$('#who').textContent=localStorage.playerName
 ;(matchMedia('(pointer:fine)').matches && canvas.requestPointerLock?.())?.catch?.(()=>say('Щёлкните по игре для обзора мышью'))
 }
}
$('#settings').onclick=toggle
$('#back').disabled=false;$('#back').textContent='Начать игру'
function clear(){for(let k in keys)keys[k]=false;aim=false}
onblur=clear
$('#back').onclick=toggle
$('#front').onclick=()=>{portrait=!portrait;yaw=face+(portrait?0:pi);pitch=.08}
$('#home').onclick=()=>{p.set(1.6,0,8);drive=portrait=false;vy=speed=yaw=0;face=pi;pitch=.21;dist=zoom.value/10;car.position.set(-2.6,0,2);car.rotation.y=pi}
onkeydown=e=>{
 let k=e.code
 if(k==='F8'){e.preventDefault();stopCamera();return}
 if(k==='KeyK'&&menu.hidden&&!e.repeat){$('#cam').click();return}
 if(!menu.hidden&&k==='Enter'&&e.target===nick){toggle();return}
 if(k==='Tab'&&e.target!==nick){e.preventDefault();if(!e.repeat)toggle();return}
 if(!menu.hidden||e.repeat)return
 keys[k]=true
 if(k==='KeyV')$('#front').click()
 if(k==='KeyR')$('#home').click()
 if(k==='KeyH')for(let el of document.querySelectorAll('aside,footer,section,#dot,#msg,nav'))el.hidden=!el.hidden
 if(k==='Space'&&!drive&&p.y===0)vy=5.7
 if(k==='KeyE'){
 if(drive){let q=[1,-1,2,-2].map(j=>p.clone().addScaledVector(new V(cos(face),0,-sin(face)),j*1.85)).find(t=>valid(t,.32)&&t.x<22);if(q){drive=false;speed=0;p.copy(q)}}
 else if(p.distanceTo(car.position)<3.7){drive=true;portrait=false;p.copy(car.position);face=car.rotation.y;yaw=face-pi}else say('Подойдите к красной машине')
 }}
onkeyup=e=>keys[e.code]=false
oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{if(menu.hidden)return;zoom.value=cl(dist*10+e.deltaY*.04,16,100);zoom.oninput()}
onmousemove=e=>{if(!menu.hidden)return;if(document.pointerLockElement===canvas||e.buttons===4||e.buttons===2){yaw-=e.movementX*.003*sens.value/100;pitch=cl(pitch+e.movementY*.003*sens.value/100,-.55,1.22)}}
onmouseup=()=>aim=false
canvas.onmousedown=e=>{
 if(!menu.hidden)return
 if(!document.pointerLockElement)(matchMedia('(pointer:fine)').matches && canvas.requestPointerLock?.())?.catch?.(()=>say("Зажмите ПКМ и ведите мышью для обзора"))
 if(drive||p.x>22)return
 if(e.button===2){aim=true;portrait=false}
 if(e.button!==0)return
 shot=.39;portrait=false
 let ray=new T.Raycaster;ray.setFromCamera(new T.Vector2(),camera)
 let hit=ray.intersectObjects(targets.filter(o=>o.visible))[0],end=ray.ray.at(85,new V)
 
 if(hit&&visible(hit.point)){
 end=hit.point;hit.object.parent.visible=false;score++;$('#score').textContent='◎ '+score+' / 8'
 if(score===8){say('Все мишени сбиты! Новый раунд через 4 секунды');setTimeout(()=>{targets.forEach(o=>o.visible=true);score=0;$('#score').textContent='◎ 0 / 8'},4000)}
 }
 line.geometry.setFromPoints([p.clone().add(new V(0,1.35,0)),end])
}
function valid(t,b){return abs(t.z)<74-b&&t.x>-40+b&&t.x<(drive&&b>1?20:42)&&!blocks.some(([x,z,w,d])=>abs(t.x-x)<w+b&&abs(t.z-z)<d+b)}
function visible(t){let n=Math.ceil(t.distanceTo(camera.position)*2);for(let i=1;i<n;i++)if(!valid(camera.position.clone().lerp(t,i/n),0))return false;return true}
let tracking=false,arms=[],head=[0,0,0],expressions={},video=document.createElement('video'),last=0

const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1
video.playsInline=true
let generation=0,pending=false,models,worker,localDetect,busy=false,body=false,interval=80,videoTime=-1
function releaseWorker(){
 worker?.terminate()
 worker=null
 busy=false
}
function state(error=''){
 let active=pending||tracking
 $('#quick').textContent=active?'● Выкл. вебку · F8':'○ Вебка выкл. · K'
 $('#cam').textContent=active?'Отключить веб-камеру · F8':'Включить веб-камеру'
 for(let b of [$('#quick'),$('#cam')])b.classList.toggle('live',active)
 $('#status').textContent=error||(pending?'Подключение… Можно отменить клавишей F8.':tracking?'Вебка включена. Мимика и руки отслеживаются.':'Вебка выключена. В игре виден только аватар.')
}
function stopCamera(error=''){
 generation++;tracking=pending=false;releaseWorker()
 if(mobile)r.setPixelRatio(1)
 video.srcObject?.getTracks().forEach(t=>t.stop());video.pause();video.srcObject=null
 arms=[];head=[0,0,0];expressions={};state(error)
 if(error)say(error)
}
addEventListener('pagehide',()=>stopCamera())
async function fallback(id){
 if(id!==generation)return
 releaseWorker()
 busy=true
 try{
  models??=import('./tracker.js').then(m=>m.createTracker()).catch(e=>{models=null;throw e})
  const detect=await models
  if(id===generation){localDetect=detect;busy=false}
 }catch(e){if(id===generation)stopCamera('Не удалось загрузить распознавание')}
}
function applyResult(d){
 if(d.worldLandmarks)arms=vectors(d)
 else{
  expressions=d.values
  if(d.matrix){
   const e=new T.Euler().setFromRotationMatrix(new T.Matrix4().fromArray(d.matrix),'YXZ')
   head=[e.x,-e.y,-e.z]
  }else head=[0,0,0]
 }
 const elapsed=performance.now()-last
 const minimum=worker?(mobile?66:40):100
 interval=cl(interval*.7+Math.max(minimum,elapsed*(worker?1.6:4))*.3,minimum,400)
 busy=false
}
async function prepare(id){
 if(localDetect)return
 if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)return fallback(id)
 try{
  const w=worker=new Worker('./camera-worker.js')
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(reject,30000)
   function fail(){
    clearTimeout(timeout)
    if(worker!==w)return
    if(tracking)fallback(id)
    else reject()
   }
   w.onerror=fail
   w.onmessage=({data})=>{
    if(w!==worker)return
    if(data.error)return fail()
    if(data.ready){clearTimeout(timeout);resolve()}
    else applyResult(data)
   }
   w.postMessage({})
  })
 }catch{await fallback(id)}
}
$('#quick').onclick=()=>$('#cam').click()
$('#cam').onclick=async()=>{
 if(pending||tracking)return stopCamera()
 const id=++generation;pending=true;state()
 try{
 let stream=await navigator.mediaDevices.getUserMedia({video:mobile?{facingMode:'user',width:{ideal:320},height:{ideal:240},frameRate:{ideal:15,max:20}}:{width:640,height:480},audio:false})
 if(id!==generation){stream.getTracks().forEach(t=>t.stop());return}
 stream.getVideoTracks()[0].onended=()=>{if(id===generation)stopCamera('Вебка отключена')}
 video.muted=true;video.srcObject=stream;await video.play()
 if(id!==generation)return
 await prepare(id)
 if(id===generation){
  if(mobile)r.setPixelRatio(.8)
  videoTime=-1;body=false;tracking=true;pending=false;state()
 }
 }catch(e){if(id===generation)stopCamera('Не удалось подключить вебку. Проверьте разрешение Chrome.')}
}
state()
async function track(t){
 if(!tracking||busy||document.hidden||drive||t-last<interval||video.readyState<2||video.currentTime===videoTime)return
 last=performance.now()
 videoTime=video.currentTime
 busy=true
 const id=generation,w=worker
 try{
  if(w){
   const image=await createImageBitmap(video)
   if(w!==worker){image.close();return}
   w.postMessage({image,time:last,body},[image])
  }else applyResult(localDetect(video,last,body))
  body=!body
 }catch{
  if(id!==generation)return
  if(w)await fallback(id)
  else stopCamera('Трекинг остановлен')
 }
}

let clock=new T.Clock
function frame(t){
 let dt=Math.min(.06,clock.getDelta())*(menu.hidden?1:0),x=(keys.KeyD?1:0)-(keys.KeyA?1:0),z=(keys.KeyW?1:0)-(keys.KeyS?1:0),k=Math.min(1,Math.hypot(x,z)),swim=p.x>22,crouch=!swim&&!drive&&(keys.KeyC||keys.ControlLeft)&&p.y===0,armed=!swim&&!drive&&(aim||shot>0)
 track(t);shot-=dt
 let v=new V(x*cos(yaw)-z*sin(yaw),0,-x*sin(yaw)-z*cos(yaw)).normalize()
 if(drive){
 speed=cl(speed+z*dt*12,-7,23)*Math.exp(-dt*(z?.24:2))
 face-=x*dt*1.8*cl(speed/3,-1,1)
 if(k)yaw+=(Math.atan2(sin(face-pi-yaw),cos(face-pi-yaw)))*dt*4
 v.set(sin(face),0,cos(face)).multiplyScalar(speed*dt)
 }else{
 if(portrait&&k){yaw=face-pi;v.set(x*cos(yaw)-z*sin(yaw),0,-x*sin(yaw)-z*cos(yaw)).normalize()}if(k||armed)portrait=false
 let a=armed?yaw+pi:Math.atan2(v.x,v.z)
 if(k||armed)face+=Math.atan2(sin(a-face),cos(a-face))*(armed?1:Math.min(1,dt*16))
 let rate=swim?2.8:crouch?1.65:keys.ShiftLeft?7:3.4
 v.multiplyScalar(dt*rate);phase+=dt*(swim?4:rate*1.65+2)
 vy-=15*dt;p.y=Math.max(0,p.y+vy*dt);if(!p.y||swim)vy=p.y=0
 }
 for(let axis of ['x','z']){
 let q=p.clone();q[axis]+=v[axis]
 if(valid(q,drive?2.1:.33)&&(drive||abs(q.clone().sub(car.position).applyAxisAngle(new V(0,1,0),-car.rotation.y).x)>1.2||abs(q.clone().sub(car.position).applyAxisAngle(new V(0,1,0),-car.rotation.y).z)>2.2))p.copy(q)
 else if(drive)speed*=.8
 }
 if(drive){car.position.copy(p);car.rotation.y=face}
 player.visible=!drive;shadow.visible=!drive&&!swim;shadow.position.set(p.x,.034,p.z)
 player.position.copy(p);player.position.y+=swim?-.71+.05*sin(phase):crouch?-.286:.027*k*abs(sin(phase))
 move(player,phase,k,face,crouch,p.y>0,swim,armed,true)
 gun.visible=!!armed;flash.visible=line.visible=shot>.28
 if(armed){player.getObjectByName('RightHand').getWorldPosition(gun.position);gun.rotation.set(pitch,face,0,'YXZ')}
 for(let [i,o] of people.entries()){
 let u=t*.00058+i;o.position.z+=dt*1.25*cos(u);move(o,t*.005+i,abs(cos(u)),cos(u)>0?0:pi,false,false,false,false,false)
 }
 let focus=p.clone();focus.y+=drive?1.4:swim?.54:crouch?1:portrait?1.56:1.31
 if(!portrait&&!drive&&!swim)focus.add(new V(cos(yaw),0,-sin(yaw)).multiplyScalar(.65))
 let radius=drive?dist+3:portrait?1.42:aim?2.2:dist
 let off=new V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
 for(let j=.25;j<radius;j+=.16)if(!valid(focus.clone().addScaledVector(off,j),.13)){radius=j-.12;break}
 camera.position.copy(focus).addScaledVector(off,radius);camera.position.y=Math.max(.22,camera.position.y);camera.lookAt(focus)
 document.getElementById("dot").style.display=portrait||drive||swim?'none':'';if(t>notice)msg.textContent=drive?Math.round(abs(speed)*3.6)+' км/ч   ·   E выйти':p.distanceTo(car.position)<3.7?'E  ·  Сесть в машину':swim?'Плавание':''
 if(!started){camera.position.set(3.1,1.49,5.8);camera.lookAt(.96,1.16,8)}
 r.render(scene,camera);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)




const stick=$('#stick')
function releaseStick(){for(const k of ['KeyA','KeyD','KeyW','KeyS','ShiftLeft'])keys[k]=false}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
 keys.KeyA=x<-14;keys.KeyD=x>14;keys.KeyW=y<-14;keys.KeyS=y>14;keys.ShiftLeft=Math.hypot(x,y)>43
}
stick.onlostpointercapture=releaseStick
for(const btn of document.querySelectorAll('#buttons button')){
 btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId)
 if(btn.id==='fire')canvas.onmousedown({button:0})
 else onkeydown({code:btn.dataset.key})}
 btn.onlostpointercapture=()=>{if(btn.dataset.key)keys[btn.dataset.key]=false}
}
canvas.onpointerdown=e=>{if(e.pointerType==='touch'){e.preventDefault();canvas.setPointerCapture(e.pointerId)}}
canvas.onpointermove=e=>{if(e.pointerType==='touch'&&canvas.hasPointerCapture(e.pointerId))onmousemove({buttons:2,movementX:e.movementX*2,movementY:e.movementY*2})}

