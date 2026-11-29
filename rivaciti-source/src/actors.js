import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const position = new THREE.Vector3()
const from = new THREE.Vector3()
const inverseParent = new THREE.Quaternion()
const adjustment = new THREE.Quaternion()
const parentRotation = new THREE.Quaternion()
const clamp = THREE.MathUtils.clamp

function litShadows(group) {
  group.traverse(node => {
    if (!node.isMesh) return
    node.castShadow = true
    node.receiveShadow = true
    if (node.isSkinnedMesh) node.frustumCulled = false
  })
}

// A sculpted side profile keeps the small in-game sidearm legible from the shoulder camera.
function sidearm() {
  const gun = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-0.035, 0.066)
  for (const [z, y] of [[0.162, 0.066], [0.169, 0.055], [0.166, 0.025], [0.061, 0.02],
    [0.054, -0.011], [0.019, -0.013], [0.003, -0.076], [-0.039, -0.07],
    [-0.019, 0.021], [-0.041, 0.033]]) shape.lineTo(z, y)
  shape.closePath()
  const guard = new THREE.Path()
  guard.moveTo(0.026, 0.015)
  guard.lineTo(0.05, 0.015)
  guard.lineTo(0.049, -0.003)
  guard.lineTo(0.022, -0.004)
  guard.closePath()
  shape.holes.push(guard)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022, bevelEnabled: true, bevelSegments: 1, steps: 1,
    bevelSize: 0.002, bevelThickness: 0.0015
  })
  geometry.translate(0, 0, -0.011)
  geometry.rotateY(-Math.PI / 2)
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0x3a4244, metalness: 0.55, roughness: 0.4
  }))
  mesh.castShadow = true
  gun.add(mesh)
  return gun
}

function adjustBone(bone, child, desiredDirection, blend) {
  if (!bone || !child || blend < 0.001) return
  from.copy(child.getWorldPosition(position))
  from.sub(bone.getWorldPosition(position)).normalize()
  adjustment.setFromUnitVectors(from, desiredDirection.normalize())
  bone.parent.getWorldQuaternion(parentRotation)
  adjustment.premultiply(inverseParent.copy(parentRotation).invert()).multiply(parentRotation)
  adjustment.multiply(bone.quaternion)
  bone.quaternion.slerp(adjustment, blend)
  bone.updateWorldMatrix(false, true)
}


// Lower the pelvis while solving from each animated hip back to its original ankle.
// The stride from the walk clip stays visible while the stance changes height.
function bendLeg(chain, target, facing) {
  const [thigh, shin, foot] = chain
  const hip = thigh.getWorldPosition(new THREE.Vector3())
  const knee = shin.getWorldPosition(new THREE.Vector3())
  const ankle = foot.getWorldPosition(new THREE.Vector3())
  const upper = hip.distanceTo(knee)
  const lower = knee.distanceTo(ankle)
  if (upper < 0.001 || lower < 0.001) return
  const line = target.clone().sub(hip)
  const reach = clamp(line.length(), Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001)
  line.normalize()
  const pole = new THREE.Vector3(0, 0, 1).applyQuaternion(facing)
  pole.addScaledVector(line, -pole.dot(line)).normalize()
  const offset = (upper * upper - lower * lower + reach * reach) / (2 * reach)
  const desiredKnee = pole.multiplyScalar(Math.sqrt(Math.max(0, upper * upper - offset * offset)))
    .addScaledVector(line, offset).add(hip)
  const footRotation = foot.getWorldQuaternion(new THREE.Quaternion())
  adjustBone(thigh, shin, desiredKnee.sub(hip), 1)
  adjustBone(shin, foot, knee.copy(target).sub(shin.getWorldPosition(position)), 1)
  foot.parent.getWorldQuaternion(parentRotation)
  foot.quaternion.copy(parentRotation.invert().multiply(footRotation))
}

function actorArt(gltf, scene, settings) {
  const player = new THREE.Group()
  const posture = new THREE.Group()
  const rig = gltf.scene
  rig.rotation.y += settings.yaw
  const box = new THREE.Box3().setFromObject(rig, true)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const scale = 1.8 / size.y
  rig.scale.multiplyScalar(scale)
  rig.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
  posture.add(rig)
  player.add(posture)
  scene.add(player)
  litShadows(rig)

  const mixer = new THREE.AnimationMixer(rig)
  const actions = {}
  for (const [key, pattern] of Object.entries(settings.clips)) {
    const clip = gltf.animations.find(clip => pattern.test(clip.name))
    if (clip) actions[key] = mixer.clipAction(clip)
  }
  let active = actions.idle
  active?.play()
  let aimAmount = 0
  let jumpTime = 0
  let gait = 0
  const bones = []
  rig.traverse(node => { if (node.isBone) bones.push(node) })
  const joint = suffix => bones.find(n => suffix.test(n.name))
  const arms = settings.arms.map(chain => chain.map(joint))
  const knees = [
    [/rightupleg$/i, /rightleg$/i, /rightfoot$/i],
    [/leftupleg$/i, /leftleg$/i, /leftfoot$/i]
  ].map(chain => chain.map(joint))
  const canBendKnees = knees.every(chain => chain.every(Boolean))
  const controlled = [...new Set([...arms.flat(), ...knees.flat()].filter(Boolean))]
    .map(bone => ({bone, rotation: bone.quaternion.clone()}))
  const ankles = knees.map(() => new THREE.Vector3())
  let crouchWeight = 0
  const gun = sidearm()
  player.add(gun)
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0.051, 0.17)
  gun.add(muzzle)
  const dir = new THREE.Vector3()
  const facing = new THREE.Quaternion()

  function updatePlayer(dt, {action = 'idle', aim = false, recoil = 0, crouch = false} = {}) {
    const key = action.toLowerCase()
    const stationary = key === 'idle' || key === 'crouch'
    const pose = stationary && recoil > 0.65 ? actions.shoot : stationary && aim ? actions.aim : null
    const next = pose || actions[key] || actions.idle
    if (next && active !== next) {
      active?.fadeOut(0.14)
      next.reset().fadeIn(0.14).play()
      active = next
    }
    // Constant animation tracks skip redundant writes. Restore the sampled pose
    // before mixing so procedural joint offsets cannot accumulate between frames.
    for (const {bone, rotation} of controlled) bone.quaternion.copy(rotation)
    mixer.update(dt)
    for (const {bone, rotation} of controlled) rotation.copy(bone.quaternion)
    const naturalCrouch = next && actions.crouch && next === actions.crouch
    crouchWeight = THREE.MathUtils.damp(crouchWeight, crouch && !naturalCrouch ? 1 : 0, 16, dt)
    posture.position.y = 0
    posture.scale.y = canBendKnees ? 1 : 1 - 0.32 * crouchWeight
    jumpTime = key === 'jump' ? jumpTime + dt : 0
    posture.rotation.x = key === 'jump' && !actions.jump ? Math.min(0.1, jumpTime * 0.6) : 0
    aimAmount = THREE.MathUtils.damp(aimAmount, aim || recoil > 0.01 ? 1 : 0, 24, dt)
    player.updateWorldMatrix(true, true)
    player.getWorldQuaternion(facing)
    if (canBendKnees && crouchWeight > 0.001) {
      knees.forEach((chain, i) => chain[2].getWorldPosition(ankles[i]))
      posture.position.y = -0.4 * crouchWeight
      posture.updateWorldMatrix(false, true)
      knees.forEach((chain, i) => bendLeg(chain, ankles[i], facing))
    }
    const kick = clamp(recoil || 0, 0, 1)
    gait += dt * (key === 'run' ? 10 : key === 'walk' ? 6 : 0)
    const swing = key === 'walk' || key === 'run' ? Math.sin(gait) * 0.28 : 0
    for (let i = 0; i < arms.length; i++) {
      const [arm, forearm, hand] = arms[i]
      const sign = i === 0 ? -1 : 1
      dir.set(sign * 0.12, -1, swing * sign).applyQuaternion(facing)
      adjustBone(arm, forearm, dir, 1)
      dir.set(sign * 0.05, -1, swing * sign + 0.13).applyQuaternion(facing)
      adjustBone(forearm, hand, dir, 1)
      dir.set(sign * 0.12, -0.07, 0.96).applyQuaternion(facing)
      adjustBone(arm, forearm, dir, aimAmount)
      if (i === 1 && arms[0][2] && forearm) {
        dir.copy(arms[0][2].getWorldPosition(position)).sub(forearm.getWorldPosition(position))
      } else {
        dir.set(-sign * 0.2, 0.23 + kick * 0.36, 0.96).applyQuaternion(facing)
      }
      adjustBone(forearm, hand, dir, aimAmount)
    }
    const hand = arms[0][2]
    if (hand) gun.position.copy(player.worldToLocal(hand.getWorldPosition(position)))
    else gun.position.set(-0.29, posture.scale.y * (aimAmount * 0.32 + 1.04), 0.14 + aimAmount * 0.32)
    gun.rotation.x = (1 - aimAmount) * 1.09 - kick * 0.19
  }
  updatePlayer(0, {})
  return {player, updatePlayer, muzzleWorld: out => muzzle.getWorldPosition(out)}
}
function vehicleArt(gltf, scene) {
  const car = new THREE.Group()
  const model = gltf.scene
  model.rotation.y = Math.PI
  const box = new THREE.Box3().setFromObject(model, true)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const scale = 4.5 / size.z
  const chassisHeight = 0.78
  model.scale.multiplyScalar(scale)
  model.position.set(-center.x * scale, -box.min.y * scale - chassisHeight, -center.z * scale)
  car.add(model)
  scene.add(car)
  litShadows(model)
  car.updateMatrixWorld(true)

  const wheelNames = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']
  const wheelSpecs = []
  const wheels = []
  for (const name of wheelNames) {
    const wheel = model.getObjectByName(name)
    if (!wheel) throw new Error('Missing car wheel: ' + name)
    const bounds = new THREE.Box3().setFromObject(wheel, true)
    const center = bounds.getCenter(new THREE.Vector3())
    const radius = (bounds.max.y - bounds.min.y) / 2
    const rest = 0.24
    const pivot = new THREE.Group()
    car.add(pivot)
    pivot.position.copy(center)
    pivot.updateMatrixWorld(true)
    pivot.attach(wheel)
    wheels.push(pivot)
    wheelSpecs.push({x: center.x, y: center.y + rest, z: center.z, radius, rest})
  }

  const inverseBodyQ = new THREE.Quaternion()
  function updateCar(body, vehicle) {
    car.position.copy(body.position)
    car.quaternion.copy(body.quaternion)
    inverseBodyQ.copy(car.quaternion).invert()
    for (let i = 0; i < wheels.length; i++) {
      vehicle.updateWheelTransform(i)
      const frame = vehicle.wheelInfos[i].worldTransform
      wheels[i].position.copy(frame.position).sub(car.position).applyQuaternion(inverseBodyQ)
      wheels[i].quaternion.copy(frame.quaternion).premultiply(inverseBodyQ)
    }
  }
  return {car, wheelSpecs, updateCar}
}

const rigSettings = {
  yaw: 0,
  clips: {
    idle: /idle|standing/i,
    walk: /walk/i,
    run: /run|jog/i,
    jump: /jump/i,
    aim: /^aim$/i,
    shoot: /^shoot$/i,
    crouch: /crouch|duck/i
  },
  arms: [
    [/rightarm$/i, /rightforearm$/i, /righthand$/i],
    [/leftarm$/i, /leftforearm$/i, /lefthand$/i]
  ]
}

export async function loadActors(scene) {
  const loader = new GLTFLoader()
  const base = import.meta.env.BASE_URL + 'assets/'
  const [actor, sedan] = await Promise.all([
    loader.loadAsync(base + 'riva-person.glb'), loader.loadAsync(base + 'riva-sedan.glb')
  ])
  return {...actorArt(actor, scene, rigSettings), ...vehicleArt(sedan, scene)}
}


