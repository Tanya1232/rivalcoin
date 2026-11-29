import * as C from 'cannon-es';
import * as T from 'three';
const UP = new C.Vec3(0,1,0);
const clamp = T.MathUtils.clamp;

export function setupPhysics(world, wheelSpecs) {
  const foot = new C.Body({mass:76, fixedRotation:true,linearDamping:0.03,collisionFilterGroup:2,
    material:new C.Material({friction:0,restitution:0}), position:new C.Vec3(-2.2,0.6,8.4)});
  const r = 0.31;
  foot.addShape(new C.Sphere(r));
  foot.addShape(new C.Sphere(r),new C.Vec3(0,0.52,0));
  foot.addShape(new C.Sphere(r),new C.Vec3(0,1.12,0));
  for(const body of world.bodies)if(body.mass===0&&!body.material)body.material=world.defaultMaterial;
  world.addContactMaterial(new C.ContactMaterial(foot.material,world.defaultMaterial,{friction:0,restitution:0}));
  world.addBody(foot);
  const chassis = new C.Body({mass:1050,linearDamping:0.016,angularDamping:0.32,collisionFilterGroup:4});
  const axleHalf = Math.max(...wheelSpecs.map(w=>Math.abs(w.x)));
  const wheelbaseHalf = Math.max(...wheelSpecs.map(w=>Math.abs(w.z)));
  chassis.addShape(new C.Box(new C.Vec3(axleHalf+0.08,0.36,wheelbaseHalf+0.64)),new C.Vec3(0,0.23,0));
  chassis.position.set(0,1.0,8);
  const vehicle = new C.RaycastVehicle({chassisBody:chassis,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
  for (const wheel of wheelSpecs) vehicle.addWheel({
    radius:wheel.radius,suspensionRestLength:wheel.rest,suspensionStiffness:32,
    dampingRelaxation:3.0,dampingCompression:4.6,maxSuspensionTravel:0.22,
    maxSuspensionForce:70000,frictionSlip:3.8,rollInfluence:0.055,
    chassisConnectionPointLocal:new C.Vec3(wheel.x,wheel.y,wheel.z),
    directionLocal:new C.Vec3(0,-1,0),axleLocal:new C.Vec3(1,0,0)
  });
  vehicle.addToWorld(world);
  let crouching=false, steering=0, jumpTime=0;
  const ray=new C.RaycastResult();
  const origin=new C.Vec3(),dest=new C.Vec3();
  function cast(a,b,mask) {
    ray.reset();world.raycastClosest(a,b,{collisionFilterMask:mask,skipBackfaces:true},ray);
    return ray.hasHit;
  }
  function walk(dt,keys,yaw,jump) {
    jumpTime=Math.max(0,jumpTime-dt);
    const p=foot.position;
    origin.set(p.x,p.y,p.z);dest.set(p.x,p.y-r-0.13,p.z);
    const grounded=cast(origin,dest,5)&&ray.hitNormalWorld.dot(UP)>0.55&&foot.velocity.y<1;
    let low=keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight');
    if (crouching&&!low) {
      origin.set(p.x,p.y+0.55,p.z);dest.set(p.x,p.y+1.44,p.z);
      low=cast(origin,dest,5);
    }
    if(low!==crouching){
      crouching=low; foot.shapeOffsets[2].y=low?0.56:1.12;
      foot.updateBoundingRadius();foot.aabbNeedsUpdate=true;
    }
    let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    let z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
    const moving=!!(x||z), len=Math.hypot(x,z)||1;
    const sprint=!low&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
    const speed=low?1.55:sprint?7.4:3.35;
    const dx=(Math.cos(yaw)*x+Math.sin(yaw)*z)/len;
    const dz=(-Math.sin(yaw)*x+Math.cos(yaw)*z)/len;
    const factor=1-Math.exp(-(grounded?18:5)*dt);
    foot.velocity.x+=(dx*speed-foot.velocity.x)*factor;
    foot.velocity.z+=(dz*speed-foot.velocity.z)*factor;
    if(jump&&grounded&&!low&&!jumpTime){foot.velocity.y=6.1;jumpTime=0.24;}
    return {crouch:low,moving,heading:Math.atan2(dx,dz),action:!grounded||jumpTime?'jump':moving?(sprint?'run':'walk'):'idle'};
  }
  function drive(dt,keys,occupied) {
    const forward=chassis.vectorToWorldFrame(new C.Vec3(0,0,-1));
    const speed=chassis.velocity.dot(forward);
    const gas=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
    const turn=Number(keys.has('KeyA'))-Number(keys.has('KeyD'));
    steering=T.MathUtils.damp(steering,occupied?turn*clamp(0.52-Math.abs(speed)*0.012,0.19,0.52):0,8,dt);
    const braking=gas*speed < -1.2;
    for(let i=0;i<4;i++){
      vehicle.setSteeringValue(i<2?steering:0,i);
      const hand=occupied&&keys.has('Space')&&i>=2;
      vehicle.wheelInfos[i].frictionSlip=hand?1.15:3.8;
      vehicle.setBrake(!occupied?18:hand?32:braking?17:!gas?0.65:0,i);
      vehicle.applyEngineForce(occupied&&!braking&&i>=2&&Math.abs(speed)<(gas>0?34:10)?gas*(gas>0?3400:2200):0,i);
    }
    return Math.abs(speed);
  }
  function door(side=-1) {return chassis.pointToWorldFrame(new C.Vec3(side*(axleHalf+0.79),0,0.14));}
  function dismount() {
    for(const side of [-1,1]){
      const spot=door(side), mid=chassis.position;
      if(cast(mid,spot,1))continue;
      origin.set(spot.x,spot.y+1.6,spot.z);dest.set(spot.x,spot.y-2.0,spot.z);
      if(!cast(origin,dest,1)||ray.hitNormalWorld.y<0.55)continue;
      const y=ray.hitPointWorld.y+r+0.03;
      origin.set(spot.x,y,spot.z);dest.set(spot.x,y+1.46,spot.z);
      if(cast(origin,dest,1))continue;
      foot.position.set(spot.x,y,spot.z);foot.velocity.setZero();foot.wakeUp();
      for(const body of world.bodies)if(body.mass===0&&!body.material)body.material=world.defaultMaterial;
  world.addContactMaterial(new C.ContactMaterial(foot.material,world.defaultMaterial,{friction:0,restitution:0}));
  world.addBody(foot);return true;
    }
    return false;
  }
  return {foot,chassis,vehicle,walk,drive,door,dismount};
}

