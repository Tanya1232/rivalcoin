import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {WebSocketServer} from 'ws';

const db = new DatabaseSync(process.env.DB_FILE || 'rivaciti.sqlite');
db.exec("CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, joined INTEGER, coins INTEGER DEFAULT 0, progress REAL DEFAULT 0, fish TEXT DEFAULT '{}')");
const read = db.prepare('SELECT * FROM players WHERE id=?');
const save = db.prepare('UPDATE players SET coins=?,progress=?,fish=? WHERE id=?');
const hour = 3600000;
const day = 24 * hour;
const room = new Map();
const fishTypes = [['Карась', 3], ['Окунь', 5], ['Щука', 9]];
const jobs = {dig:[-8,13,5000], fish:[29,-45,7000], sell:[29,-34,0]};
const server = createServer((req,res) => {
  res.writeHead(req.url === '/health' ? 200 : 404);
  res.end();
});
const sockets = new WebSocketServer({server, maxPayload: 2048});
const send = (ws, data) => { if(ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify(data)); };
const broadcast = data => { for(const ws of room.keys()) send(ws,data); };
const rate = (player, now) => 1 + Math.floor((now - player.data.joined) / day);
function accrue(player, now) {
  let from = Math.max(player.lastTick, now - 5000);
  player.lastTick = now;
  while(from < now) {
    const currentRate = rate(player, from);
    const end = Math.min(now, player.data.joined + currentRate * day);
    player.data.progress += (end - from) * currentRate / hour;
    from = end;
  }
  const earned = Math.floor(player.data.progress);
  player.data.coins += earned;
  player.data.progress -= earned;
  return earned;
}
function persist(player) {
  const {coins,progress,id} = player.data;
  save.run(coins,progress,JSON.stringify(player.fish),id);
}
function wallet(ws, player, now) {
  send(ws,{type:'wallet',coins:player.data.coins,progress:player.data.progress,rate:rate(player,now),fish:player.fish});
}
sockets.on('connection', ws => {
  const timeout = setTimeout(() => ws.close(1008),5000);
  ws.on('error', () => ws.terminate());
  ws.on('pong', () => { ws.alive = true; });
  ws.alive = true;
  ws.on('close', () => {
    clearTimeout(timeout);
    const player = room.get(ws);
    if(!player) return;
    accrue(player,Date.now());
    persist(player);
    room.delete(ws);
  });
  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if(!msg || typeof msg !== 'object') return;
    let player = room.get(ws);
    const now = Date.now();
    if(!player) {
      if(msg.type !== 'join') return;
      if(room.size >= 10) { send(ws,{type:'error',message:'Комната заполнена'}); ws.close(1008); return; }
      const known = typeof msg.token === 'string' && /^[a-f0-9]{64}$/.test(msg.token) ? read.get(msg.token) : null;
      const token = known?.id || randomBytes(32).toString('hex');
      if([...room.values()].some(p => p.data.id === token)) { send(ws,{type:'error',message:'Этот профиль уже в игре'}); ws.close(1008); return; }
      if(!known) db.prepare('INSERT INTO players (id,joined) VALUES (?,?)').run(token,now);
      const data = known || read.get(token);
      player = {data, fish:JSON.parse(data.fish), id:randomBytes(6).toString('hex'), pose:[-2.2,0,8.4,0,false],lastTick:now,lastChat:0,lastPose:0,job:null};
      room.set(ws,player);
      clearTimeout(timeout);
      send(ws,{type:'joined',id:player.id,token});
      wallet(ws,player,now);
      return;
    }
    if(msg.type === 'pose' && now - player.lastPose >= 75 && Array.isArray(msg.pose) && msg.pose.length === 5 && msg.pose.slice(0,4).every(Number.isFinite)) {
      const [x,y,z,yaw,moving] = msg.pose;
      if(Math.abs(x)>82 || Math.abs(z)>86 || y < -3 || y > 40)return;
      player.pose = [x,y,z,yaw % (2*Math.PI),moving === true];
      player.lastPose = now;
    }
    if(msg.type === 'chat' && typeof msg.text === 'string' && now - player.lastChat >= 900) {
      const text = msg.text.trim().slice(0,160);
      if(!text)return;
      player.lastChat=now;
      broadcast({type:'chat',text,name:'Игрок '+player.id.slice(0,4)});
    }
    if(msg.type !== 'job' || !Object.hasOwn(jobs,msg.job) || player.job)return;
    const [x,z,duration] = jobs[msg.job];
    if(Math.hypot(player.pose[0]-x,player.pose[2]-z)>3)return;
    player.job = {kind:msg.job,x,z,ends:now+duration};
    send(ws,{type:'job',seconds:duration/1000});
  });
});
setInterval(() => {
  broadcast({type:'poses',players:[...room.values()].map(({id,pose})=>[id,pose])});
},125);
setInterval(() => {
  const now = Date.now();
  for(const [ws,player] of room) {
    const earned = accrue(player,now);
    if(earned)send(ws,{type:'notice',text:'За время в игре +'+earned+' RIVAL'});
    const job = player.job;
    if(job && Math.hypot(player.pose[0]-job.x,player.pose[2]-job.z)>3) {
      player.job=null;
      send(ws,{type:'notice',text:'Действие прервано'});
    } else if(job && job.ends <= now) {
      player.job=null;
      let text;
      if(job.kind === 'dig') { player.data.coins+=4; text='Работа завершена · +4 RIVAL'; }
      if(job.kind === 'fish') {
        const [name]=fishTypes[Math.floor(Math.random()*fishTypes.length)];
        player.fish[name]=(player.fish[name]||0)+1;
        text='Улов: '+name;
      }
      if(job.kind === 'sell') {
        const value=fishTypes.reduce((sum,[name,price])=>sum+(player.fish[name]||0)*price,0);
        player.data.coins+=value;
        player.fish={};
        text=value?'Улов продан · +'+value+' RIVAL':'Сначала поймай рыбу';
      }
      send(ws,{type:'notice',text});
    }
    persist(player);
    wallet(ws,player,now);
  }
},1000);
setInterval(() => {
  for(const ws of sockets.clients) {
    if(!ws.alive) { ws.terminate(); continue; }
    ws.alive=false;
    ws.ping();
  }
},20000);
server.listen(Number(process.env.PORT || 8787),'0.0.0.0');

