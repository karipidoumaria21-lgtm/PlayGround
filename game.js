import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.querySelector('#world');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9c5b4');
scene.fog = new THREE.FogExp2('#9ab7a9', 0.0095);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 180);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = false;

scene.add(new THREE.HemisphereLight(0xc9e6d7, 0x4a6457, 2.1));
const sun = new THREE.DirectionalLight(0xffe7b6, 3.2);
sun.position.set(-23, 36, 11); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -48; sun.shadow.camera.right = 48; sun.shadow.camera.top = 48; sun.shadow.camera.bottom = -48;
sun.shadow.bias = -0.00025;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9fe0dd, 1.3); fill.position.set(20, 12, -30); scene.add(fill);

const mat = (color, roughness = .9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const sandMat = mat('#b3a57a');
const waterMat = new THREE.MeshPhysicalMaterial({ color: '#347f82', roughness: .27, metalness: .02, transparent: true, opacity: .8, clearcoat: .48, clearcoatRoughness: .2 });
const world = new THREE.Group(); scene.add(world);

// Softly terraced tidal basin, with a walkable central shore.
function makeIsland() {
  const rings = 42, slices = 112, positions = [], colors = [], indices = [];
  const color = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= slices; s++) {
      const a = s / slices * Math.PI * 2;
      const wobble = 1 + .025 * Math.sin(a * 5 + .4) + .018 * Math.sin(a * 9 + 1.7);
      const radius = t * 38 * wobble;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      const edge = THREE.MathUtils.smoothstep(t, .73, 1);
      const h = -.16 + .14 * Math.sin(x * .19) * Math.cos(z * .16) + .08 * Math.sin(z * .35 + x * .2) + edge * (1.45 + .22 * Math.sin(a * 8));
      positions.push(x, h, z);
      const n = Math.sin(x * .17 + Math.cos(z * .1)) * Math.cos(z * .13) + Math.sin((x + z) * .37) * .22;
      if (t > .8) color.set('#758467').lerp(new THREE.Color('#8a8061'), Math.min(1, (t - .8) * 4));
      else if (t > .68) color.set('#9b9b70').lerp(new THREE.Color('#758467'), (t - .68) / .12);
      else color.set('#b5aa7d').lerp(new THREE.Color('#8fa075'), THREE.MathUtils.clamp((n + .8) * .48 + t * .2, 0, .85));
      if (n > .47 && t < .72) color.lerp(new THREE.Color('#738c69'), .18);
      colors.push(color.r, color.g, color.b);
      if (r < rings && s < slices) {
        const i = r * (slices + 1) + s;
        indices.push(i, i + 1, i + slices + 1, i + 1, i + slices + 2, i + slices + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }));
  ground.receiveShadow = true; world.add(ground);
  const water = new THREE.Mesh(new THREE.CircleGeometry(80, 128), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = -.43; water.receiveShadow = true; world.add(water);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(36, 40, 4, 96, 1, false), mat('#465d54'));
  bottom.position.y = -1.7; world.add(bottom);
}
makeIsland();

const instancePools = new Map();
const instanceTransform = new THREE.Object3D();
const instanceGeometry = {
  reed: new THREE.ConeGeometry(.075, 1, 5), reedHead: new THREE.CapsuleGeometry(.07, .16, 3, 5),
  fern: new THREE.ConeGeometry(.24, 1.25, 5), fernStem: new THREE.CylinderGeometry(.06, .09, .55, 6),
  boulder: new THREE.DodecahedronGeometry(1, 1), shoreRock: new THREE.DodecahedronGeometry(1, 0),
  fleck: new THREE.CircleGeometry(1, 6), mote: new THREE.SphereGeometry(1, 5, 5)
};
const instanceMaterials = new Map();
const instanceMat = color => { if (!instanceMaterials.has(color)) instanceMaterials.set(color, mat(color)); return instanceMaterials.get(color); };
function addInstance(key, geometry, material, position, rotation, scale) {
  let pool = instancePools.get(key);
  if (!pool) {
    pool = new THREE.InstancedMesh(geometry, material, 1024);
    pool.count = 0; pool.castShadow = true; pool.receiveShadow = true;
    instancePools.set(key, pool); world.add(pool);
  }
  instanceTransform.position.copy(position);
  instanceTransform.rotation.set(rotation.x, rotation.y, rotation.z);
  instanceTransform.scale.copy(scale);
  instanceTransform.updateMatrix();
  pool.setMatrixAt(pool.count++, instanceTransform.matrix);
  pool.instanceMatrix.needsUpdate = true;
}
// Instanced shoreline rocks replace dozens of individual draw calls.
for (let i = 0; i < 36; i++) {
  const a = i / 36 * Math.PI * 2, r = 34.8 + Math.sin(i * 4.7) * .9, scale = .65 + (i % 3) * .2;
  addInstance(`shore-rock-${i % 2}`, instanceGeometry.shoreRock, instanceMat(i % 2 ? '#7a8069' : '#9a916d'),
    new THREE.Vector3(Math.cos(a) * r, .12 + Math.sin(i * 2.8) * .25, Math.sin(a) * r),
    new THREE.Euler(0, a, 0), new THREE.Vector3(scale * 1.3, scale * (.65 + (i % 3) * .14), scale * .9));
}
function addReeds(x, z, scale = 1, color = '#6f9877') {
  const baseY = -.12;
  for (let i = 0; i < 4; i++) {
    const angle = i * 2.4 + x * .18, h = .65 + (i % 3) * .17;
    const p = new THREE.Vector3(x + Math.cos(angle) * .22 * scale, baseY + h * .48 * scale, z + Math.sin(angle) * .22 * scale);
    addInstance(`reed-${color}`, instanceGeometry.reed, instanceMat(color), p, new THREE.Euler(Math.sin(angle) * .23, 0, Math.cos(angle) * -.23), new THREE.Vector3(scale, h * scale, scale));
    if (i === 0) {
      p.y += h * .43 * scale;
      addInstance('reed-head', instanceGeometry.reedHead, instanceMat('#b6a879'), p, new THREE.Euler(), new THREE.Vector3(scale, scale, scale));
    }
  }
}
function addFern(x, z, scale = 1, color = '#557b68') {
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const p = new THREE.Vector3(x + Math.cos(a) * .38 * scale, -.12 + .43 * scale, z + Math.sin(a) * .38 * scale);
    addInstance(`fern-${color}`, instanceGeometry.fern, instanceMat(color), p, new THREE.Euler(Math.sin(a) * .78, a, Math.cos(a) * -.78), new THREE.Vector3(scale, scale, scale));
  }
  addInstance('fern-stem', instanceGeometry.fernStem, instanceMat('#7f9872'), new THREE.Vector3(x, -.12 + .2 * scale, z), new THREE.Euler(), new THREE.Vector3(scale, scale, scale));
}
function addBoulder(x, z, scale = 1, color = '#7e816a') {
  addInstance(`boulder-${color}`, instanceGeometry.boulder, instanceMat(color), new THREE.Vector3(x, -.05 + scale * .32, z), new THREE.Euler(.1, x * .2, z * .16), new THREE.Vector3(scale * 1.25, scale * .68, scale));
}
// Ferns, reed beds, and worn stone clusters, placed as small habitat pockets.
let seed = 19371; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = 0; i < 104; i++) {
  const a = random() * Math.PI * 2, r = 6 + random() * 25;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.hypot(x, z) < 8 && random() < .72) continue;
  if (random() < .57) addReeds(x, z, .65 + random() * .8, random() < .45 ? '#789776' : '#6b8d72');
  else addFern(x, z, .58 + random() * .76, random() < .5 ? '#527863' : '#66856b');
}
for (let i = 0; i < 29; i++) {
  const a = random() * Math.PI * 2, r = 22 + random() * 10;
  addBoulder(Math.cos(a) * r, Math.sin(a) * r, .45 + random() * 1.3, random() < .5 ? '#777d67' : '#929071');
}

// Luminous collectables mark the old migration route.
const stoneSpots = [[-11, 12], [2, 15], [12, 9], [-15, -1], [10, -5], [-2, -15]];
const stones = [];
function makeSunstone(x, z, index) {
  const group = new THREE.Group(); group.position.set(x, .12, z); world.add(group);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.62, .83, .23, 7), mat('#626c5d'));
  base.position.y = -.02; base.castShadow = true; group.add(base);
  const crystalMat = new THREE.MeshPhysicalMaterial({ color: '#f0ce84', emissive: '#d38c37', emissiveIntensity: .65, roughness: .25, metalness: .08, clearcoat: .8 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.43, 0), crystalMat);
  crystal.scale.set(.72, 1.45, .72); crystal.position.y = .65; crystal.rotation.y = index * .7; crystal.castShadow = true; group.add(crystal);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.8, .025, 6, 36), new THREE.MeshBasicMaterial({ color: '#f3d790', transparent: true, opacity: .75 }));
  halo.rotation.x = Math.PI / 2; halo.position.y = .44; group.add(halo);
  stones.push({ group, crystal, halo, x, z, found: false, phase: index * 1.4 });
}
stoneSpots.forEach(([x, z], i) => makeSunstone(x, z, i));

// The tide gate is a broken stone arch until the route is restored.
const gate = new THREE.Group(); gate.position.set(0, -.05, -29); world.add(gate);
const gateStone = mat('#85866d'), gateGlow = new THREE.MeshBasicMaterial({ color: '#9ee5c9', transparent: true, opacity: .12, side: THREE.DoubleSide });
for (const [x, y, z, sx, sy, sz] of [[-2.25,1.3,0,.62,2.7,.7],[2.25,1.3,0,.62,2.7,.7],[-.2,3.8,0,2.25,.55,.72]]) {
  const pillar = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), gateStone); pillar.position.set(x,y,z); pillar.scale.set(sx,sy,sz); pillar.castShadow = true; gate.add(pillar);
}
const arch = new THREE.Mesh(new THREE.TorusGeometry(1.65, .12, 8, 48, Math.PI), new THREE.MeshStandardMaterial({ color: '#9ae0c7', emissive: '#55caa5', emissiveIntensity: .5, roughness: .3 }));
arch.position.set(0,2.65,.03); arch.scale.set(1.35,1,1); gate.add(arch);
const portal = new THREE.Mesh(new THREE.CircleGeometry(1.52, 48), gateGlow); portal.position.set(0,2.05,-.04); portal.scale.set(1.05,1.2,1); gate.add(portal);
const gateLight = new THREE.PointLight('#6ed4b0', 0, 11); gateLight.position.set(0,2.5,1.1); gate.add(gateLight);
const gateRune = new THREE.Mesh(new THREE.TorusGeometry(2.2, .025, 5, 48), new THREE.MeshBasicMaterial({ color: '#c4e8c5', transparent: true, opacity: .38 })); gateRune.position.y=2; gateRune.rotation.x=Math.PI/2; gate.add(gateRune);

// A quiet waterline and wandering flecks use instancing to keep draw calls low.
const fleckMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .27, depthWrite: false, side: THREE.DoubleSide });
const flecks = new THREE.InstancedMesh(instanceGeometry.fleck, fleckMaterial, 44);
flecks.instanceMatrix.setUsage(THREE.StaticDrawUsage);
for (let i = 0; i < 44; i++) {
  const size = .025 + random() * .035;
  instanceTransform.position.set((random() - .5) * 92, -.25 + random() * .015, (random() - .5) * 92);
  instanceTransform.rotation.set(-Math.PI / 2, 0, random() * Math.PI * 2);
  instanceTransform.scale.set(size, size, size); instanceTransform.updateMatrix(); flecks.setMatrixAt(i, instanceTransform.matrix);
  flecks.setColorAt(i, new THREE.Color(random() < .5 ? '#d9e3be' : '#c0dcd2'));
}
scene.add(flecks);
const moteMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false });
const moteMesh = new THREE.InstancedMesh(instanceGeometry.mote, moteMaterial, 55);
const moteData = [];
for (let i = 0; i < 55; i++) {
  const size = .025 + random() * .025, x = (random() - .5) * 56, y = .5 + random() * 5, z = (random() - .5) * 56, phase = random() * 8;
  moteData.push({ x, y, z, size, phase });
  instanceTransform.position.set(x, y, z); instanceTransform.scale.setScalar(size); instanceTransform.updateMatrix(); moteMesh.setMatrixAt(i, instanceTransform.matrix);
  moteMesh.setColorAt(i, new THREE.Color(random() < .55 ? '#f5dc9b' : '#c6e7c9'));
}
scene.add(moteMesh);

// Load and frame the supplied Jonkeria model using its visible bounds.
const player = new THREE.Group(); scene.add(player); player.position.set(0, -.05, 22);
const modelPivot = new THREE.Group(); player.add(modelPivot);
let modelLoaded = false, modelHeight = 1.8;
new GLTFLoader().load('public/models/jonkeria.glb', (gltf) => {
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  modelHeight = size.y || 1.8;
  const desiredHeight = 2.15;
  model.scale.setScalar(desiredHeight / modelHeight);
  model.position.set(-center.x * desiredHeight / modelHeight, -box.min.y * desiredHeight / modelHeight, -center.z * desiredHeight / modelHeight);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.roughness = Math.min(o.material.roughness ?? .85, .82); } } });
  modelPivot.add(model);
  // The attached model is oriented toward +Z in the controls' local frame.
  model.rotation.y = Math.PI;
  modelLoaded = true;
  document.querySelector('#loading').classList.add('done');
}, undefined, (err) => {
  console.error('Jonkeria model could not load:', err);
  makeFallbackCreature();
  document.querySelector('#loading').classList.add('done');
});
function makeFallbackCreature() {
  const bodyMat = mat('#806f52'), belly = mat('#c4aa78'), dark = mat('#433c30');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.43,.85,5,10), bodyMat); body.rotation.x = Math.PI / 2; body.position.y = .8; body.castShadow = true; modelPivot.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.48,12,8), bodyMat); head.scale.set(1,.72,1.05); head.position.set(0,1.03,-.83); head.castShadow = true; modelPivot.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(.36,10,7), belly); jaw.scale.set(1,.35,1); jaw.position.set(0,.78,-1.03); modelPivot.add(jaw);
  for (const x of [-.22,.22]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.07,8,6), dark); eye.position.set(x,1.31,-.98); modelPivot.add(eye); }
  for (const x of [-.39,.39]) for (const z of [-.45,.42]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.11,.34,3,7), bodyMat); leg.position.set(x,.43,z); leg.rotation.z = x * .5; leg.castShadow = true; modelPivot.add(leg); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.22,.9,8),bodyMat); tail.rotation.x=-Math.PI/2; tail.position.set(0,.7,.95); tail.scale.set(1,1,1.8); modelPivot.add(tail);
  modelLoaded = true;
}

const input = { forward: false, back: false, left: false, right: false, burst: false };
const keyMap = { KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back', KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', Space:'burst', ShiftLeft:'burst', ShiftRight:'burst' };
let active = false, finished = false, energy = 100, foundCount = 0, yaw = 0, pitch = .23, time = 0, lastToast = 0;
let playerSpeed = 0, bobPhase = 0;
const velocity = new THREE.Vector3(), moveDir = new THREE.Vector3();
const cameraTarget = new THREE.Vector3(), cameraDesired = new THREE.Vector3();
let pointerDown = false, pointerX = 0, pointerY = 0;
const keys = new Set();
window.addEventListener('keydown', (e) => {
  const action = keyMap[e.code]; if (action) { input[action] = true; e.preventDefault(); }
  if (e.code === 'Escape' && active) { active = false; document.querySelector('#startButton').innerHTML = 'RESUME EXPEDITION <span>↗</span>'; document.querySelector('#intro').classList.remove('hidden'); }
});
window.addEventListener('keyup', (e) => { const action = keyMap[e.code]; if (action) { input[action] = false; e.preventDefault(); } });
canvas.addEventListener('pointerdown', e => { pointerDown = true; pointerX = e.clientX; pointerY = e.clientY; canvas.setPointerCapture?.(e.pointerId); });
canvas.addEventListener('pointerup', () => { pointerDown = false; });
canvas.addEventListener('pointercancel', () => { pointerDown = false; });
canvas.addEventListener('pointermove', e => {
  if (!pointerDown || e.pointerType === 'touch') return;
  yaw -= (e.clientX - pointerX) * .006; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - pointerY) * .003, -.12, .65);
  pointerX = e.clientX; pointerY = e.clientY;
});

let audioCtx = null, soundOn = true;
function chime(freq = 620, duration = .28) {
  if (!soundOn) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, audioCtx.currentTime); osc.frequency.exponentialRampToValueAtTime(freq * 1.38, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(.055, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + duration);
  } catch {}
}
document.querySelector('#soundToggle').addEventListener('click', e => { soundOn = !soundOn; e.currentTarget.querySelector('span').textContent = soundOn ? 'SOUND ON' : 'SOUND OFF'; if (soundOn) chime(440,.2); });
document.querySelector('#startButton').addEventListener('click', () => { active = true; document.querySelector('#startButton').innerHTML = 'ENTER THE SHALLOWS <span>↗</span>'; document.querySelector('#intro').classList.add('hidden'); chime(420,.36); });
document.querySelector('#againButton').addEventListener('click', () => location.reload());
for (const button of document.querySelectorAll('[data-dir]')) {
  const dir = button.dataset.dir;
  const set = value => { if (dir === 'up') input.forward = value; if (dir === 'down') input.back = value; if (dir === 'left') input.left = value; if (dir === 'right') input.right = value; };
  button.addEventListener('pointerdown', e => { e.preventDefault(); set(true); });
  for (const event of ['pointerup','pointerleave','pointercancel']) button.addEventListener(event, () => set(false));
}
const burstButton = document.querySelector('#touchBurst');
burstButton.addEventListener('pointerdown', e => { e.preventDefault(); input.burst = true; });
for (const event of ['pointerup','pointerleave','pointercancel']) burstButton.addEventListener(event, () => input.burst = false);

document.querySelector('#mapMarkers').innerHTML = stoneSpots.map(([x,z]) => `<i class="map-marker" style="left:${50+x*1.1}%;top:${50+z*1.1}%"></i>`).join('') + '<i class="map-marker map-gate" style="left:50%;top:82%"></i>';
const toast = (text) => { const node = document.querySelector('#toast'); node.textContent = text; node.classList.add('show'); clearTimeout(lastToast); lastToast = setTimeout(() => node.classList.remove('show'), 2200); };
const groundHeight = (x, z) => {
  const a = Math.atan2(z, x), t = Math.hypot(x, z) / 38;
  const wobble = 1 + .025 * Math.sin(a * 5 + .4) + .018 * Math.sin(a * 9 + 1.7);
  const edge = THREE.MathUtils.smoothstep(t / wobble, .73, 1);
  return -.16 + .14 * Math.sin(x * .19) * Math.cos(z * .16) + .08 * Math.sin(z * .35 + x * .2) + edge * (1.45 + .22 * Math.sin(a * 8));
};
function collectStone(stone) {
  stone.found = true; foundCount++;
  stone.group.visible = false;
  document.querySelector('#stoneCount').innerHTML = `${String(foundCount).padStart(2,'0')} <i>/ 06</i>`;
  document.querySelectorAll('#stoneTrack span')[foundCount - 1].classList.add('found');
  document.querySelector('#statusTitle').textContent = foundCount === 6 ? 'The tide remembers' : 'A sunstone found';
  document.querySelector('#statusText').textContent = foundCount === 6 ? 'The gate is awake. Find the arch.' : `${6 - foundCount} more shimmer${foundCount === 5 ? '' : 's'} along the shore.`;
  toast(foundCount === 6 ? 'ALL SUNSTONES FOUND · THE TIDE GATE IS AWAKE' : 'SUNSTONE FOUND · THE SHORE REMEMBERS');
  chime(520 + foundCount * 75, .42);
  if (foundCount === 6) { gateLight.intensity = 4.5; gateGlow.opacity = .68; arch.material.emissiveIntensity = 2.1; }
}
function updateGame(dt) {
  time += dt;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let iz = (input.back ? 1 : 0) - (input.forward ? 1 : 0);
  moveDir.set(0,0,0);
  if (ix || iz) moveDir.addScaledVector(right, ix).addScaledVector(forward, -iz).normalize();
  const wantsBurst = active && input.burst && energy > 3 && moveDir.lengthSq() > .1;
  if (wantsBurst) energy = Math.max(0, energy - 31 * dt); else energy = Math.min(100, energy + 19 * dt);
  const targetSpeed = (wantsBurst ? 9.2 : 4.35) * (moveDir.lengthSq() > 0 ? 1 : 0);
  playerSpeed = THREE.MathUtils.damp(playerSpeed, targetSpeed, wantsBurst ? 8 : 10, dt);
  if (active && !finished && moveDir.lengthSq() > 0) {
    velocity.copy(moveDir).multiplyScalar(playerSpeed * dt);
    player.position.add(velocity);
    const dist = Math.hypot(player.position.x, player.position.z), limit = 31.2;
    if (dist > limit) { player.position.x *= limit / dist; player.position.z *= limit / dist; }
    const desiredAngle = Math.atan2(-moveDir.x, -moveDir.z);
    player.rotation.y += Math.atan2(Math.sin(desiredAngle - player.rotation.y), Math.cos(desiredAngle - player.rotation.y)) * Math.min(1, dt * 9);
    bobPhase += dt * (wantsBurst ? 12 : 7);
  } else {
    playerSpeed = THREE.MathUtils.damp(playerSpeed, 0, 7, dt);
    bobPhase += dt * 2;
  }
  player.position.y = groundHeight(player.position.x, player.position.z) + .02 + Math.sin(bobPhase) * (playerSpeed > .4 ? .045 : .018);
  if (modelLoaded) { modelPivot.position.y = Math.sin(bobPhase * .8) * (playerSpeed > .4 ? .035 : .014); modelPivot.rotation.z = Math.sin(bobPhase * .45) * Math.min(.08, playerSpeed * .008); }
  for (const stone of stones) {
    if (!stone.found) {
      stone.crystal.rotation.y += dt * .8; stone.group.position.y = .12 + Math.sin(time * 1.8 + stone.phase) * .1;
      stone.halo.rotation.z += dt * .3;
      if (active && Math.hypot(player.position.x - stone.x, player.position.z - stone.z) < 1.55) collectStone(stone);
    }
  }
  gate.rotation.y = Math.sin(time * .4) * .04; gateRune.rotation.z += dt * .13;
  portal.material.opacity = foundCount === 6 ? .43 + Math.sin(time * 2) * .18 : .1;
  gateLight.intensity = foundCount === 6 ? 4.1 + Math.sin(time * 2.3) * .7 : 0;
  for (let i = 0; i < moteData.length; i++) {
    const mote = moteData[i];
    instanceTransform.position.set(mote.x + Math.cos(time * .4 + mote.phase) * .18, mote.y + Math.sin(time * .7 + mote.phase) * .22, mote.z);
    instanceTransform.scale.setScalar(mote.size); instanceTransform.updateMatrix(); moteMesh.setMatrixAt(i, instanceTransform.matrix);
  }
  moteMesh.instanceMatrix.needsUpdate = true;
  flecks.rotation.y = time * .008;
  document.querySelector('#energyFill').style.width = `${energy}%`;
  document.querySelector('#energyText').textContent = `${Math.round(energy)}%`;
  const mp = document.querySelector('#mapPlayer');
  mp.style.left = `${THREE.MathUtils.clamp(50 + player.position.x * 1.12, 8, 92)}%`;
  mp.style.top = `${THREE.MathUtils.clamp(50 + player.position.z * 1.12, 8, 92)}%`;
  if (active && foundCount === 6 && Math.hypot(player.position.x, player.position.z + 29) < 3.2) {
    active = false; finished = true; document.querySelector('#win').classList.remove('hidden'); chime(740, .8);
  }
}
function updateCamera(dt) {
  cameraTarget.set(player.position.x, player.position.y + 1.15, player.position.z);
  const distance = innerWidth < 700 ? 8.6 : 9.3;
  const horizontal = Math.cos(pitch) * distance;
  cameraDesired.set(player.position.x + Math.sin(yaw) * horizontal, player.position.y + 3.2 + Math.sin(pitch) * distance, player.position.z + Math.cos(yaw) * horizontal);
  camera.position.lerp(cameraDesired, 1 - Math.exp(-dt * 5));
  camera.lookAt(cameraTarget);
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(.05, clock.getDelta());
  updateGame(dt); updateCamera(dt);
  renderer.render(scene, camera);
}
const clock = new THREE.Clock();
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); }
window.addEventListener('resize', resize);
updateCamera(1); animate();
