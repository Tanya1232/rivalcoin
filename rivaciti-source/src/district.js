import * as T from 'three';
import * as C from 'cannon-es';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const assets = import.meta.env.BASE_URL + 'assets/';
const up = new T.Vector3(0, 1, 0);
const vec = (x,y,z) => new T.Vector3(x,y,z);
function painted(draw,w=512,h=512) {
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}
function generator(initial) {
  let state=initial;
  return () => ((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}
const shops = [
  ['ОРБИТА','К И Н О','#9f4237','#ffdda0'], ['МОТЕЛЬ','Н О М Е Р А','#205c5c','#fbd899'],
  ['ПЕКАРНЯ','С В Е Ж И Й   Х Л Е Б','#a14d3c','#fce2a5'], ['ПЛАСТИНКИ','М У З Ы К А','#374d53','#fad7a1'],
  ['МИРАЖ','К А Ф Е','#80565c','#ffdf9e'], ['ПРОДУКТЫ','М А Г А З И Н','#48715c','#ffdc8d'],
  ['СТИРКА','П Р А Ч Е Ч Н А Я','#497a83','#f5e4be'], ['АВТО','З А П Ч А С Т И','#975235','#f2ce8a'],
  ['МЕБЕЛЬ','С А Л О Н','#416177','#f3dfaf'], ['СТИЛЬ','П А Р И К М А Х Е Р С К А Я','#ae674e','#fbe0b9']
];

export async function buildDistrict(scene,world) {
  const rand=generator(9091);
  const textureLoader=new T.TextureLoader();
  const localMap=async(name,color=true)=>{
    const m=await textureLoader.loadAsync(assets+name);
    if(color)m.colorSpace=T.SRGBColorSpace;
    m.wrapS=m.wrapT=T.RepeatWrapping; m.anisotropy=8;return m;
  };
  const [road,cement,turf]=await Promise.all(['asphalt','concrete','grass'].map(async name=>{
    const [map,normalMap,surface]=await Promise.all([localMap(name+'.jpg'),localMap(name+'-normal.jpg',false),localMap(name+'-arm.jpg',false)]);
    return {map,normalMap,roughnessMap:surface,aoMap:surface,aoMapIntensity:.42,normalScale:new T.Vector2(.65,.65)};
  }));
  const stucco=painted((c,w,h)=>{
    c.fillStyle='#eee9dd';c.fillRect(0,0,w,h);
    for(let i=0;i<24000;i++){c.fillStyle=rand()<.5?'#66533519':'#ffffff58';c.fillRect(rand()*w,rand()*h,1+rand()*3,rand()*3+1);}
    for(let i=0;i<48;i++){c.fillStyle='#96887816';c.fillRect(rand()*w,rand()*h,1,7+rand()*34);}
  },256,256);
  const masonry=painted((c,w,h)=>{
    c.fillStyle='#b6a598';c.fillRect(0,0,w,h);
    for(let j=0;j<12;j++)for(let i=-1;i<5;i++){
      const b=Math.floor(145+rand()*35);c.fillStyle='rgb('+b+','+(b-35)+','+(b-50)+')';
      c.fillRect(i*64+(j%2)*32,j*h/12,62,h/12-2);
    }
    for(let i=0;i<10000;i++){c.fillStyle=rand()<.5?'#473c341a':'#ffdab82a';c.fillRect(rand()*w,rand()*h,2,2);}
  },256,256);
  const glass=painted((c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#3d5864');grad.addColorStop(.6,'#72818a');grad.addColorStop(1,'#a28576');c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.fillStyle='#d2b6a320';c.beginPath();c.moveTo(w*.2,0);c.lineTo(w*.48,0);c.lineTo(w*.18,h);c.lineTo(0,h);c.fill();
    c.fillStyle='#28363c';c.fillRect(0,h*.7,w,3);c.fillRect(w*.49,0,4,h);
    c.fillStyle='#edccae';c.fillRect(2,2,w-4,3);
  },128,128);
  const roof=painted((c,w,h)=>{
    c.fillStyle='#837c74';c.fillRect(0,0,w,h);for(let i=0;i<18000;i++){c.fillStyle=rand()<.5?'#473f3c33':'#d4c2b733';c.fillRect(rand()*w,rand()*h,2,2);}
    c.fillStyle='#514b4626';c.fillRect(0,0,2,h);c.fillRect(0,0,w,2);
  },256,256);
  const bark=painted((c,w,h)=>{
    c.fillStyle='#a4927d';c.fillRect(0,0,w,h);
    for(let row=-1;row<9;row++)for(let j=-1;j<9;j++){
      const x=j*19+(row%2)*9,y=row*18;
      c.fillStyle=['#7a6b56','#ae9c85','#83735f','#968570'][Math.floor(rand()*4)];
      c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y+2);c.lineTo(x+8,y+16);c.closePath();c.fill();
    }
  },128,128);
  const mat=(map,options={})=>new T.MeshStandardMaterial({map,roughness:.87,vertexColors:true,...options});
  const materials={road:mat(null,road),cement:mat(null,cement),turf:mat(null,turf),stucco:mat(stucco),brick:mat(masonry),roof:mat(roof),metal:mat(stucco,{metalness:.32}),glass:mat(glass,{metalness:.18,roughness:.28}),paint:mat(stucco),bark:mat(bark),leaf:mat(stucco,{side:T.DoubleSide})};
  // Each batch shares one material and a spatial cell. This keeps frustum culling useful.
  const batches=new Map(),hits=[];
  const matrix=(x,y,z,rot=0)=>new T.Matrix4().compose(vec(x,y,z),new T.Quaternion().setFromAxisAngle(up,rot),vec(1,1,1));
  function add(g,material,tint,m,shadow=true,background=false){
    if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}
    if(!g.getAttribute('normal'))g.computeVertexNormals();
    if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));
    g.applyMatrix4(m);
    if(!g.getAttribute('color')){
      const col=new T.Color(tint),a=new Float32Array(g.getAttribute('position').count*3);
      for(let i=0;i<a.length;i+=3){a[i]=col.r;a[i+1]=col.g;a[i+2]=col.b;}
      g.setAttribute('color',new T.BufferAttribute(a,3));
    }
    const e=m.elements,key=[material.uuid,Math.floor((e[12]+16)/40),Math.floor((e[14]+16)/40),shadow,background].join('/');
    if(!batches.has(key))batches.set(key,{material,shadow,background,parts:[]});
    batches.get(key).parts.push(g);
  }
  function panel(w,h,d,material,tint,m,tile=0,shadow=true,bg=false){
    const g=new T.BoxGeometry(w,h,d);
    if(tile){const uv=g.attributes.uv;
      for(let i=0;i<24;i++){
        const face=Math.floor(i/4),u=face<2?d:w,v=(face===2||face===3)?d:h;
        uv.setXY(i,uv.getX(i)*u/tile,uv.getY(i)*v/tile);
      }
    }
    add(g,material,tint,m,shadow,bg);
  }
  function solid(x,y,z,w,h,d,rotation=new C.Quaternion()){
    const b=new C.Body({mass:0,shape:new C.Box(new C.Vec3(w/2,h/2,d/2)),position:new C.Vec3(x,y,z)});
    b.quaternion.copy(rotation);world.addBody(b);return b;
  }
  const yRot=a=>new C.Quaternion().setFromAxisAngle(new C.Vec3(0,1,0),a);
  const matte=(w,h,d,x,y,z,color,material=materials.stucco,tile=2,shadow=true)=>panel(w,h,d,material,color,matrix(x,y,z),tile,shadow);
  function rod(a,b,rt,rb,material,tint,segments=8){
    const axis=b.clone().sub(a),center=a.clone().add(b).multiplyScalar(.5);
    const orient=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
    add(new T.CylinderGeometry(rt,rb,axis.length(),segments),material,tint,new T.Matrix4().compose(center,orient,vec(1,1,1)));
  }
  const signMats=shops.map(([name,sub,bg,ink],i)=>mat(painted((c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(9,9,w-18,h-18);
    c.font=(i===2||i===6?'italic bold ':'900 ')+'87px '+(i===2||i===6?'Georgia':'Arial');c.textAlign='center';
    c.fillStyle='#231e2866';c.fillText(name,w/2+3,108,w-70);c.fillStyle=ink;c.fillText(name,w/2,104,w-70);
    c.font='bold 23px Arial';c.fillText(sub,w/2,149,w-50);
  },768,176)));
  const verticals=['МОТЕЛЬ','ОРБИТА','ИГРЫ'].map((name,i)=>mat(painted((c,w,h)=>{
    c.fillStyle=['#317c78','#a4493e','#3d6476'][i];c.fillRect(0,0,w,h);
    c.strokeStyle='#f4c77f';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16);
    c.font='900 75px Arial';c.textAlign='center';c.fillStyle='#ffe5a4';
    [...name].forEach((l,j)=>c.fillText(l,w/2,76+j*(h-76)/name.length,w-24));
  },108,504)));
  const poster=mat(painted((c,w,h)=>{
    const grd=c.createLinearGradient(0,0,0,h);grd.addColorStop(0,'#b35f63');grd.addColorStop(1,'#fac588');c.fillStyle=grd;c.fillRect(0,0,w,h);
    c.fillStyle='#ffd987';c.beginPath();c.arc(w*.75,h*.41,77,0,Math.PI*2);c.fill();
    for(let i=0;i<4;i++){c.fillStyle=['#aa6865','#97545c','#7e535b','#4f535b'][i];c.beginPath();c.moveTo(0,h);for(let j=0;j<=18;j++){c.lineTo(j*w/18,h*(.53+i*.08+.065*Math.sin(j*1.3+i)));}c.lineTo(w,h);c.fill();}
    c.fillStyle='#fff2cb';c.font='italic bold 69px Georgia';c.fillText('Автосервис',31,105);
    c.font='bold 21px Arial';c.fillText('T A K E   T H E   S C E N I C   R O U T E',37,143);
  },768,256));
  function face(w,h,material,m,tint='#ffffff'){
    add(new T.PlaneGeometry(w,h),material,tint,m,false);
  }
  // A continuous asphalt slab under paved islands avoids cracks at junctions.
  matte(160,.30,170,0,-.15,0,'#77747a',materials.road,4,false);
  solid(0,-.25,0,160,.5,170);
  const lanes=[-56,0,56],junctions=[-63,-21,21,63];
  for(const x of lanes)for(let z=-82;z<84;z+=4){
    if(junctions.some(v=>Math.abs(v-z)<6.8))continue;
    for(const dx of [-.12,.12])matte(.1,.011,4,x+dx,.007,z,'#f7bf63',materials.paint,1,false);
    if(x===0&&Math.round((z+82)/4)%2===0)for(const dx of [-3.35,3.35])matte(.11,.012,2,x+dx,.008,z,'#e5d9c4',materials.paint,1,false);
  }
  for(const z of junctions)for(let x=-78;x<80;x+=4){
    if(lanes.some(v=>Math.abs(v-x)<8.2))continue;
    matte(2.5,.013,.15,x,.009,z,'#f2c26c',materials.paint,1,false);
  }
  for(const x of lanes)for(const z of junctions)for(const side of [-1,1]){
    for(let i=-5;i<=5;i++)matte(.52,.012,2,x+i*1.05,.01,z+side*6.8,'#d8ccc0',materials.paint,1,false);
    for(let i=-4;i<=4;i++)matte(2,.012,.48,x+side*8.2,.01,z+i*1.04,'#d8ccc0',materials.paint,1,false);
  }
  const xs=[[-79,-61.7],[-50.3,-7.6],[7.6,50.3],[61.7,79]],zs=[[-84,-68.5],[-57.5,-26.5],[-15.5,15.5],[26.5,57.5],[68.5,84]];
  for(const [l,r] of xs)for(const [n,s] of zs){
    const x=(l+r)/2,z=(n+s)/2,w=r-l,d=s-n;
    matte(w,.16,d,x,.075,z,'#e2cbb8',materials.cement,2,false);
    solid(x,.065,z,w,.15,d);
    for(let a=l+3;a<r;a+=3.6)matte(.023,.004,d,a,.158,z,'#a49185',materials.paint,2,false);
    for(let a=n+3;a<s;a+=3.6)matte(w,.004,.025,x,.158,a,'#a49185',materials.paint,2,false);
  }
  const palette=['#a6a39b','#8c7164','#aaa79f','#929890','#aa9b8c','#a09790','#b0aca0','#9b9b90'];
  function building(x,z,w,d,floors,yaw,idx,landmark=false){
    const H=3.9+floors*2.78,base=matrix(x,.16,z,yaw);
    const at=(a,b,c,angle=0)=>base.clone().multiply(matrix(a,b,c,angle));
    const detail=(ww,hh,dd,a,b,c,col,material=materials.stucco,tile=2)=>panel(ww,hh,dd,material,col,at(a,b,c),tile);
    detail(w,H,d,0,H/2,0,palette[idx%palette.length],idx%7===3?materials.brick:materials.stucco,idx%7===3?2.6:2);
    solid(x,.16+H/2,z,w,H,d,yRot(yaw));
    const front=d/2,trim=idx%3===1?'#b2c6b6':'#f1d5af';
    detail(w+.38,.28,d+.38,0,H-.1,0,trim);
    detail(w-.4,.2,d-.4,0,H+.08,0,'#8d8281',materials.roof);
    detail(w,.38,.23,0,H+.17,front-.07,trim);
    detail(w+.1,.28,.28,0,3.48,front,trim);
    const count=Math.max(2,Math.round((w-1)/3));
    for(let s=0;s<count;s++){
      const a=(s+.5)*w/count-w/2;
      detail(w/count-.25,2.72,.12,a,1.59,front+.065,'#5b615e',materials.metal);
      face(w/count-.46,2.40,materials.glass,at(a,1.62,front+.133),s%3?'#a3bebc':'#d9c8ae');
      detail(.075,2.4,.07,a,1.62,front+.15,'#d5c3a5',materials.metal);
      for(let f=0;f<floors;f++){
        const y=5.15+2.78*f,ww=w/count*.57;
        detail(ww+.24,1.87,.14,a,y,front+.01,trim);
        face(ww,1.57,materials.glass,at(a,y,front+.09),f%3===1?'#b8b3a3':'#9db4bc');
        detail(ww+.30,.13,.31,a,y-.85,front+.08,trim);
      }
    }
    for(const side of [-1,1])for(let j=0;j<Math.floor(d/3.2);j++)for(let f=0;f<floors;f++){
      const c=-front+2+j*3.05,a=side*(w/2+.012);
      face(1.30,1.46,materials.glass,at(a,5.12+2.78*f,c,side*Math.PI/2),'#a4afac');
    }
    const si=idx%shops.length;
    detail(w*.91,1.13,.28,0,3.19,front+.14,shops[si][2],materials.metal);
    face(w*.88,1.02,signMats[si],at(0,3.19,front+.288));
    if(idx%2===0){
      // Color-striped awning with a sloped top and hanging valance.
      const span=w*.91,n=Math.max(9,Math.round(span/.51));
      for(let j=0;j<n;j++){
        const a=(j+.5)*span/n-span/2,tint=j%2?'#efd3a8':shops[si][2];
        const m=at(a,2.51,front+.65).multiply(new T.Matrix4().makeRotationX(.27));
        panel(span/n+.002,.065,1.23,materials.stucco,tint,m,2);
        detail(span/n+.002,.18,.09,a,2.28,front+1.23,tint);
      }
    }
    if(landmark){
      const hi=Math.min(H-1,9.7),a=-w*.33;
      detail(.25,hi*.60,1.7,a,hi*.75,front+.9,shops[si][2],materials.metal);
      for(const side of [-1,1])face(1.62,hi*.57,verticals[idx%3],at(a+side*.129,hi*.75,front+.9,side*Math.PI/2));
    }
    for(let j=0;j<(idx%3)+1;j++){
      const a=(rand()-.5)*w*.6,c=(rand()-.5)*d*.55;
      detail(1.5,.76,.93,a,H+.54,c,'#a59e90',materials.metal);
      for(let k=0;k<4;k++)detail(1.20,.027,.02,a,H+.31+k*.135,c+.47,'#686d66');
    }
  }
  function house(x,z,side,index){
    const paint=['#aaa392','#a5a59e','#907a6c'][index%3];
    matte(8,3.15,7,x,1.74,z,paint,index%3===2?materials.brick:materials.stucco);
    solid(x,1.74,z,8,3.15,7);
    const roof=new T.CylinderGeometry(4.5,5.6,1.25,4,1,false,Math.PI/4);
    add(roof,materials.roof,'#504945',matrix(x,3.9,z));
    const front=x-side*4.04;
    for(const offset of [-2,2]){
      matte(.14,1.38,1.44,front,1.99,z+offset,'#d0c8bd',materials.stucco);
      matte(.16,1.03,1.10,front-side*.03,1.99,z+offset,'#6d7b77',materials.glass);
    }
    matte(.16,2.2,.92,front,1.27,z,'#594d43',materials.stucco);
    matte(2.9,.028,1.15,front-side*1.47,.17,z,'#a19b8e',materials.cement);
    matte(4.9,.03,8,x,.16,z,'#747f5e',materials.turf);
  }
  // Wide shopfronts face Sunset Boulevard. Secondary rows face the parallel streets.
  let parcel=0;
  for(const side of [-1,1]){
    for(let block=0;block<zs.length;block++){
      const [n,s]=zs[block],long=s-n>20,park=side===1&&block===1;
      if(park)continue;
      if(block===3){
        for(let j=0;j<3;j++)house(side*17,n+6+j*9,side,j);
        continue;
      }
      const parts=long?2:1,w=(s-n-3.4)/parts;
      for(let j=0;j<parts;j++){
        const z=n+1.7+(j+.5)*w,idx=block===2?(side===1?1+j*3:j*3):parcel+2;
        const d=10+rand()*3;
        building(side*(10.2+d/2),z,w-.73,d,block===2?2+j:1+(parcel%4),-side*Math.PI/2,idx,long&&j===0);
        parcel++;
      }
      const width=(s-n)-4.6;
      building(side*41.5,(n+s)/2,width,11.7,1+parcel%4,side*Math.PI/2,parcel++);
    }
    for(let j=0;j<zs.length;j++){
      const [n,s]=zs[j];building(side*71.1,(n+s)/2,s-n-3,12,1+(j*2+(side===1?1:0))%4,-side*Math.PI/2,parcel++);
    }
  }
  function palm(x,z,h,phase){
    const bend=.052*h,top=vec(x+bend*Math.cos(phase),h,z+bend*Math.sin(phase));
    const middle=vec(x+bend*.28*Math.cos(phase),h*.55,z+bend*.28*Math.sin(phase));
    rod(vec(x,.14,z),middle,.19,.30,materials.bark,'#bba488',9);
    rod(middle,top,.16,.19,materials.bark,'#ae9779',9);
    for(let k=0;k<4;k++)rod(top.clone().add(vec(0,-.6+k*.13,0)),top.clone().add(vec(0,-.47+k*.13,0)),.25,.22,materials.bark,'#776a45',8);
    const pos=[],uv=[],colors=[];
    function tri(a,b,c,tone){pos.push(...a.toArray(),...b.toArray(),...c.toArray());uv.push(0,0,1,0,.5,1);const color=new T.Color(tone);for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);}
    for(let i=0;i<15;i++){
      const angle=phase+i*2.39996,outer=i<9,rad=h*(outer?.34:.23)*(.9+rand()*.2);
      const dir=vec(Math.cos(angle),0,Math.sin(angle)),side=vec(-dir.z,0,dir.x);
      const curve=t=>dir.clone().multiplyScalar(rad*t).add(vec(0,(outer?.9:1.75)*Math.sin(Math.PI*t)-t*t*(outer?1.12:-.23),0));
      const hue=['#4e7750','#547344','#69804b','#3e6347','#697e4b'][i%5];
      for(let j=0;j<13;j++){
        const t=j/13,t1=(j+1)/13,p=curve(t),q=curve(t1),half=.027*(1-t)+.01;
        tri(p.clone().addScaledVector(side,half),p.clone().addScaledVector(side,-half),q,'#847e4b');
        for(const s of [-1,1]){
          const width=rad*.19*Math.pow(Math.sin(Math.PI*(.065+.91*t)),.66);
          const tip=q.clone().addScaledVector(side,s*width).addScaledVector(dir,rad*.14*(1-.6*t));tip.y-=width*.65;
          tri(p,q,tip,hue);
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    add(g,materials.leaf,'#fff',matrix(top.x,top.y,top.z));
    const b=new C.Body({mass:0,shape:new C.Cylinder(.20,.29,h,8),position:new C.Vec3(x,h/2,z)});world.addBody(b);
  }
  function lamp(x,z,side){
    const col='#526261',p=vec(x,.16,z),a=vec(x,5.5,z),b=vec(x-side*.43,5.92,z),c=vec(x-side*1.25,5.96,z);
    rod(p,vec(x,.65,z),.135,.19,materials.metal,col);rod(p,a,.062,.09,materials.metal,col);
    rod(a,b,.055,.062,materials.metal,col);rod(b,c,.048,.055,materials.metal,col);
    matte(.80,.13,.31,c.x,5.90,z,col,materials.metal);matte(.64,.06,.24,c.x,5.81,z,'#f4cf82',materials.stucco);
    solid(x,2.72,z,.20,5.44,.20);
  }
  for(const side of [-1,1])for(const [n,s] of zs){
    palm(side*8.55,n+2.6,9.5+rand()*3.0,rand()*6.28);
    if(s-n>20)palm(side*8.75,s-3.8,10.0+rand()*3,rand()*6.28);
    lamp(side*8.12,n+(s-n)*.54,side);
    palm(side*49.6,n+2,8.3+rand()*2,rand()*6.28);
  }
  const streetNames=['Набережная','Садовая','Центральная','Заводская'].map(name=>mat(painted((c,w,h)=>{
    c.fillStyle='#34695d';c.fillRect(0,0,w,h);c.strokeStyle='#e4dfbc';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='#f4ead4';c.textAlign='center';c.font='bold 41px Arial';c.fillText(name,w/2,47,w-18);
  },256,64)));
  const signalLight=[0xb44435,0x9d7032,0x6bb38b].map((color,i)=>mat(null,{color,emissive:i===2?0x436e51:0x341d0c,roughness:.42}));
  for(const [index,z] of junctions.entries())for(const side of [-1,1]){
    const x=side*8.05,zz=z+side*5.9,cap=vec(x-side*.42,5.96,zz),end=vec(x-side*4.8,5.93,zz);
    rod(vec(x,.14,zz),vec(x,5.57,zz),.08,.15,materials.metal,'#7c8980',10);
    rod(vec(x,5.54,zz),cap,.07,.08,materials.metal,'#7c8980');rod(cap,end,.052,.07,materials.metal,'#7c8980');
    solid(x,2.8,zz,.23,5.6,.23);
    const head=matrix(end.x,5.49,zz,side===1?0:Math.PI);
    panel(.33,.88,.29,materials.metal,'#394447',head,1);
    for(let j=0;j<3;j++){
      const local=head.clone().multiply(matrix(0,.267-j*.263,.154));
      add(new T.CircleGeometry(.089,12),signalLight[j],'#ffffff',local);
    }
    const sign=matrix(x-side*.98,5.47,zz,side===1?0:Math.PI);
    panel(1.8,.44,.065,materials.metal,'#527266',sign,1);
    face(1.77,.41,streetNames[index],sign.clone().multiply(matrix(0,0,.034)));
  }
  // Public gardens with a crossing path, benches and a low planted border.
  matte(37,.12,26.5,29,.19,-42,'#b0b48b',materials.turf,2.8,false);
  matte(35,.04,2.2,29,.26,-42,'#ddc6a7',materials.cement,1.8,false);
  matte(2.2,.03,26,28,.26,-42,'#ddc6a7',materials.cement,1.8,false);
  for(const x of [17,39])for(const z of [-49,-35])palm(x,z,9+rand()*2,rand()*6);
  for(const x of [19,37])for(const z of [-44,-39.8]){
    for(let j=0;j<4;j++)matte(2,.09,.085,x,.63,z+j*.106,'#a9764d',materials.bark);
    for(let j=0;j<3;j++)matte(2,.095,.09,x,.76+j*.12,z+.37,'#a9764d',materials.bark);
    for(const dx of [-.72,.72])matte(.09,.44,.45,x+dx,.40,z+.16,'#536461',materials.metal);
    solid(x,.53,z+.15,2,.56,.51);
  }
  // Billboard support and frame, looking back along the main boulevard.
  rod(vec(17,.16,-28),vec(17,6.8,-28),.22,.32,materials.metal,'#63696a');
  const bm=matrix(17,7.3,-28,-.22);panel(8.6,3.0,.24,materials.metal,'#585e5f',bm,2);
  face(8.42,2.82,poster,bm.clone().multiply(matrix(0,0,.13)));solid(17,3.4,-28,.49,6.8,.49);
  function ramp(x,z,yaw){
    const length=8,height=1.6,width=3.9,angle=Math.atan2(height,length),slant=Math.hypot(length,height);
    const m=matrix(x,height*.5-.08,z,yaw).multiply(new T.Matrix4().makeRotationX(-angle));
    panel(width,.20,slant,materials.cement,'#b8b2a7',m,1.35);
    for(const side of [-1,1])panel(.13,.03,slant,materials.paint,'#d8ab5f',m.clone().multiply(matrix(side*(width*.5-.12),.115,0)),1.2);
    const quat=yRot(yaw).mult(new C.Quaternion().setFromAxisAngle(new C.Vec3(1,0,0),-angle));
    solid(x,height*.5-.08,z,width,.20,slant,quat);
  }
  ramp(-54,0,Math.PI);ramp(58,40,0);
  // Scale the authored glTF props to world units while preserving their original materials.
  const gltfLoader=new GLTFLoader();
  async function streetProps(file,height,placements){
    const model=(await gltfLoader.loadAsync(assets+file)).scene;
    const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    const scale=height/size.y;
    for(const [x,z,yaw,ground] of placements){
      const instance=model.clone(true);
      const anchor=new T.Group();
      anchor.add(instance);instance.scale.setScalar(scale);
      instance.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
      anchor.position.set(x,ground,z);anchor.rotation.y=yaw;scene.add(anchor);
      instance.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;hits.push(o);}});
      solid(x,ground+height*.5,z,size.x*scale,height,size.z*scale,yRot(yaw));
    }
  }
  await Promise.all([
    streetProps('crate.glb',.87,[[-34,10,.1,.16],[-35,10,.25,.16],[-34,-34,-.15,.16],[33,34,-.05,.16],[33,35.1,.1,.16]]),
    streetProps('barrier.glb',1.0,[[-51.55,-2,0,0],[-51.55,1,0,0],[60.45,40,0,0],[60.45,42.5,0,0]])
  ]);
  // Low retaining walls form the playable perimeter. Beyond them is layered terrain.
  for(const s of [-1,1]){
    matte(160,2.1,.7,0,1.05,s*84,'#b79b8d',materials.cement);solid(0,1.05,s*84,160,2.1,.7);
    matte(.7,2.1,168,s*79,1.05,0,'#b79b8d',materials.cement);solid(s*79,1.05,0,.7,2.1,168);
  }
  for(let i=0;i<44;i++){
    const a=2*Math.PI*i/44,r=130+rand()*45,x=Math.sin(a)*r,z=Math.cos(a)*r,h=10+rand()*23;
    const w=6+rand()*11,d=7+rand()*11,col=['#8b8492','#a0979a','#918a91'][i%3];
    panel(w,h,d,materials.stucco,col,matrix(x,h/2,z),3,false,true);
    for(let k=3;k<h-1;k+=2.6)panel(w+.05,.4,d+.05,materials.glass,'#83909b',matrix(x,k,z),2,false,true);
  }
  for(let row=0;row<2;row++){
    const pos=[],colors=[],uv=[];let points=[];
    for(let j=0;j<112;j++){
      const a=j*2*Math.PI/112,r=188+row*51+rand()*12,h=13+row*8+9*Math.sin(a*7+.5)+6*Math.sin(a*13)+rand()*6;
      points.push(vec(Math.sin(a)*r,h,Math.cos(a)*r));
    }
    for(let j=0;j<112;j++){
      const p=points[j],q=points[(j+1)%112],p0=vec(p.x*.87,-3,p.z*.87),q0=vec(q.x*.87,-3,q.z*.87);
      const tint=new T.Color(row?'#a290a8':'#ac8f91').multiplyScalar(.82+rand()*.25);
      for(const v of [p0,p,q,p0,q,q0]){pos.push(v.x,v.y,v.z);uv.push(v.x*.01,v.z*.01);colors.push(tint.r,tint.g,tint.b);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    add(g,mat(stucco,{side:T.DoubleSide}),'#fff',new T.Matrix4(),false,true);
  }
  for(const batch of batches.values()){
    const geometry=mergeGeometries(batch.parts,false);
    const mesh=new T.Mesh(geometry,batch.material);
    mesh.castShadow=batch.shadow;mesh.receiveShadow=!batch.background;scene.add(mesh);
    if(!batch.background)hits.push(mesh);
    for(const part of batch.parts)part.dispose();
  }
  return hits;
}


