import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const places = [
  {id:'dig',x:-8,z:13,label:'Копать'},
  {id:'fish',x:29,z:-45,label:'Ловить рыбу'},
  {id:'sell',x:29,z:-34,label:'Продать улов'}
];
export function online(scene, player) {
  const lake = new T.Mesh(new T.CircleGeometry(5.5,48),new T.MeshPhysicalMaterial({
    color:0x456c72,roughness:.26,metalness:.2,clearcoat:.75
  }));
  lake.rotation.x=-Math.PI/2;
  lake.position.set(29,.29,-51);
  scene.add(lake);
  for(const place of places) {
    const marker=new T.Mesh(new T.RingGeometry(.69,.85,28),new T.MeshBasicMaterial({color:0xffb967,side:T.DoubleSide}));
    marker.rotation.x=-Math.PI/2;
    marker.position.set(place.x,.32,place.z);
    scene.add(marker);
  }

  const panel=document.querySelector('#online');
  const status=panel.querySelector('output'), log=panel.querySelector('ol');
  const form=panel.querySelector('form'), input=form.querySelector('input'), button=panel.querySelector('#job');
  const remotes=new Map();
  const supplied=new URLSearchParams(location.search).get('server') || import.meta.env.VITE_RIVACITI_SERVER;
  const address=supplied || (location.protocol==='http:' ? 'ws://'+location.hostname+':8787' : '');
  let ws, id, place, last=0, busyUntil=0, enabled=false;
  function line(text) {
    const item=document.createElement('li');
    item.textContent=text;
    log.append(item);
    if(log.children.length>25)log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  function send(data) {
    if(ws?.readyState===1)ws.send(JSON.stringify(data));
  }
  function connect() {
    if(enabled)return;
    enabled=true;
    if(!address){status.value='Сервер не подключён';return;}
    status.value='Подключение…';
    try { ws=new WebSocket(address); }
    catch { status.value='Неверный адрес сервера';return; }
    ws.onopen=()=>{
      let token;
      try { token=localStorage.getItem('rivaciti:'+address); } catch {}
      send({type:'join',token});
    };
    ws.onclose=()=>{
      id=null; status.value='Онлайн недоступен';
      for(const remote of remotes.values())scene.remove(remote.model);
      remotes.clear();
      setTimeout(()=>{enabled=false;connect();},4500);
    };
    ws.onmessage=e=>{
      const message=JSON.parse(e.data);
      if(message.type==='joined'){
        id=message.id;
        try { localStorage.setItem('rivaciti:'+address,message.token); } catch {}
      }
      if(message.type==='wallet'){
        const minutes=Math.ceil((1-message.progress)*60/message.rate);
        status.value=message.coins+' RIVAL · '+message.rate+'/ч · ≈'+minutes+' мин';
      }
      if(message.type==='chat')line(message.name+': '+message.text);
      if(message.type==='notice'){line(message.text);busyUntil=0;}
      if(message.type==='error')line(message.message);
      if(message.type==='job')busyUntil=performance.now()+message.seconds*1000;
      if(message.type!=='poses')return;
      const present=new Set();
      for(const [key,pose] of message.players){
        if(key===id)continue;
        present.add(key);
        let remote=remotes.get(key);
        if(!remote){
          const model=clone(player);
          model.visible=true;model.position.set(...pose.slice(0,3));scene.add(model);
          remote={model,pose};remotes.set(key,remote);
        }
        remote.pose=pose;
      }
      for(const [key,remote] of remotes)if(!present.has(key)){scene.remove(remote.model);remotes.delete(key);}
    };
  }
  panel.querySelector('#chat-toggle').onclick=()=>{
    form.hidden=!form.hidden;
    log.hidden=form.hidden;
    if(!form.hidden){
      if(id)input.focus();
      else if(!log.children.length)line('Чат требует подключения к игровому серверу');
    }
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(!input.value.trim())return;
    if(!id||ws?.readyState!==1){line('Сообщение не отправлено: нет связи с сервером');return;}
    send({type:'chat',text:input.value});
    input.value='';
  };
  button.onclick=()=>{if(id&&place)send({type:'job',job:place.id});};
  const target=new T.Vector3();
  function update(now,dt,position,moving,driving) {
    if(id&&now-last>=125) {
      last=now;
      send({type:'pose',pose:[position.x,position.y,position.z,player.rotation.y,!!moving]});
    }
    for(const {model,pose} of remotes.values()){
      target.set(...pose.slice(0,3));
      model.position.lerp(target,1-Math.exp(-12*dt));
      model.rotation.y=pose[3];
    }
    place=driving?null:places.find(p=>Math.hypot(p.x-position.x,p.z-position.z)<2.8);
    button.hidden=!id||!place;
    if(place){
      button.disabled=now<busyUntil;
      button.textContent=button.disabled?Math.ceil((busyUntil-now)/1000)+' с':place.label;
    }
  }
  return {connect,update};
}
