import * as T from 'three'
const V=(...a)=>new T.Vector3(...a), Q=()=>new T.Quaternion(), world=b=>b.getWorldQuaternion(Q())
export const hd={"ethan_casual": {"name": "Итан"}, "ryan_smart": {"name": "Райан"}, "andre_casual": {"name": "Андре"}, "daniel_formal": {"name": "Даниэль"}, "marcus_formal": {"name": "Маркус"}, "arjun_smart": {"name": "Арджун"}, "james_formal": {"name": "Джеймс"}, "kenji_formal": {"name": "Кэндзи"}, "leo_smart": {"name": "Лео"}, "noah_smart": {"name": "Ноа"}, "luca_smart": {"name": "Лука"}, "carlos_casual": {"name": "Карлос"}, "sophia_formal": {"name": "София"}, "mia_smart": {"name": "Мия"}, "priya_casual": {"name": "Прия"}, "emma_casual": {"name": "Эмма"}, "aisha_formal": {"name": "Аиша"}, "olivia_smart": {"name": "Оливия"}, "mei_casual": {"name": "Мэй"}, "hannah_casual": {"name": "Ханна"}}
export function setup(o,id){
 if(hd[id]){
 o.traverse(b=>{
 if(b.name.startsWith('mixamorig'))b.name=b.name.slice(9)
 if(b.isMesh)b.visible=['Body','Hair','Outfit_original','Shoes','Skin_original'].includes(b.name)
 })
 let last=-1,meshes=[]
 o.traverse(m=>{
 if(!m.isMesh||!m.visible||m.name==='Shoes')return
 let pos=m.geometry.attributes.position
 meshes.push([m,pos,pos.clone()])
 })
 let h=o.getObjectByName('Head').getWorldPosition(V()).y
 o.shape=value=>{
 if(last===value)return
 last=value
 let f=value/100
 for(let [m,pos,b] of meshes){
 for(let i=0;i<b.count;i++){
 let x=b.getX(i),y=b.getY(i)/h,z=b.getZ(i)
 let face=m.name==='Body'||m.name==='Hair'
 let r=Math.exp(-(((y-.68)/.173)**2))*Math.exp(-((x/.305)**4))
 let side=face?.095*Math.exp(-(((y-1.025)/.069)**2)):r*.455
 pos.setXYZ(i,x*(1+side*f),b.getY(i),z+(face?0:r*(.44*z+.025)*f))
 }
 pos.needsUpdate=true;m.geometry.computeBoundingSphere()
 }}
 let binds=[]
 for(let [name,k,y,x] of [['MJaw','jawOpen',-.027,0],['MBottomLip','jawOpen',-.005,0],['MMiddleEyebrow','browInnerUp',.008,0]]){
 add(name,k,y,x)}
 function add(name,k,y,x){
 let b=o.getObjectByName('Bip01_'+name);if(!b)return
 let delta=V(x,y,0).applyQuaternion(world(b.parent).invert())
 binds.push([b,b.position.clone(),delta,k])}
 for(let side of ['Left','Right']){
 let l=side[0],sign=l==='L'?1:-1
 add(l+'EyeBlinkTop','eyeBlink'+side,-.009,0)
 add(l+'EyeBlinkBottom','eyeBlink'+side,.003,0)
 add(l+'MouthCorner','mouthSmile'+side,.008,.007*sign)
 add(l+'InnerEyebrow','browInnerUp',.009,0)
 add(l+'OuterEyebrow','browOuterUp'+side,.009,0)
 }
 o.animate=f=>{for(let [b,base,d,k] of binds)b.position.copy(base).addScaledVector(d,f[k]||0)}
 }
 let joints=[]
 for(let side of ['Left','Right']){
 let sign=side==='Left'?1:-1
 for(let [i,[a,b,x,z]] of [['Arm','ForeArm',.23,0],['ForeArm','Hand',.055,.1],['UpLeg','Leg',.04,.025],['Leg','Foot',.04,-.025],['Hand','HandMiddle1',.03,.12]].entries()){
 let bone=o.getObjectByName(side+a),end=o.getObjectByName(side+b)
 if(!bone||!end)continue
 let from=end.getWorldPosition(V()).sub(bone.getWorldPosition(V())).normalize()
 let rest=V(sign*x,-1,z).normalize(),bind=world(bone)
 joints.push({bone,from,bind,rest,dir:rest.clone(),key:i*2+(sign===1?0:1),leg:i===2||i===3})
 }}
 let head=o.getObjectByName('Head'),initial=world(head)
 o.drive=(s,rot)=>{
 let smooth=+s.ease/100
 head.quaternion.slerp(world(head.parent).invert().multiply(Q().setFromEuler(rot)).multiply(initial),smooth)
 for(let j of joints){
 let p=s.limbs?.[j.key],amount=Number(j.leg?s.legs:s.arms)/100
 let target=p&&amount?V(...p).normalize():j.rest
 if(p&&amount<1)target=target.clone().lerp(j.rest,1-amount).normalize()
 j.dir.lerp(target,smooth).normalize()
 let q=world(j.bone.parent).invert().multiply(Q().setFromUnitVectors(j.from,j.dir)).multiply(j.bind)
 j.bone.quaternion.copy(q)
 }
 }
}
export function vectors(d){
 let w=d.worldLandmarks[0],v=d.landmarks[0]
 if(!w)return []
 return [[12,14],[11,13],[14,16],[13,15],[24,26],[23,25],[26,28],[25,27],[16,20],[15,19]].map(([a,b])=>{
 if(Math.min(v[a].visibility,v[b].visibility)<.46||v[b].y>1.05||v[b].x<-.05||v[b].x>1.05)return null
 return [w[a].x-w[b].x,w[a].y-w[b].y,w[a].z-w[b].z]
 })
}
export function demo(t){
 let m=Math.sin(t*2)
 return [[.9,.25+m*.45,0],[-.48,-.76,.32],[.49*m,1,.23],[-.32,-.84,.48],[.08,-1,Math.max(0,m)*.87],[-.08,-1,0],[.04,-1,Math.min(0,-m)*.65],[-.06,-1,0],[.59*m,.8,0],[-.22,-1,.35]]
}

