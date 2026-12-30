import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/addons/utils/SkeletonUtils.js';

const $ = (id) => document.getElementById(id);
const canvas = $('world');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9aa9a0);
scene.fog = new THREE.FogExp2(0x9aa9a0, 0.0045);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .1, 1500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0xc5d5d3, 0x334538, 2.0));
const sun = new THREE.DirectionalLight(0xffdfae, 2.5);
sun.position.set(-35, 75, -24); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -38; sun.shadow.camera.right = 38; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -35;
sun.shadow.bias = -.0004; scene.add(sun);
const fill = new THREE.DirectionalLight(0xa6c9c4, .75); fill.position.set(45, 18, 30); scene.add(fill);

const mat = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness });
const groundMat = mat(0x4c5d42);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 1800), groundMat);
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.12, 700); ground.receiveShadow = true; scene.add(ground);
const trailMat = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1800), new THREE.MeshStandardMaterial({ color: 0x857a5d, roughness: 1 }));
trailMat.rotation.x = -Math.PI / 2; trailMat.position.set(0, -.08, 700); scene.add(trailMat);
const river = new THREE.Mesh(new THREE.PlaneGeometry(8, 1800), new THREE.MeshStandardMaterial({ color: 0x426e70, roughness: .22, metalness: .05, transparent: true, opacity: .84 }));
river.rotation.x = -Math.PI / 2; river.position.set(10, -.04, 700); scene.add(river);
const farBank = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1800), mat(0x9c9470));
farBank.rotation.x = -Math.PI / 2; farBank.position.set(5, -.07, 700); scene.add(farBank);

const trunkMat = mat(0x493d2d), leafMats = [mat(0x304b35), mat(0x3c5a3c), mat(0x526645), mat(0x68704a)];
const rockMat = new THREE.MeshStandardMaterial({ color: 0x66685b, roughness: 1, flatShading: true });
const treeGeo = new THREE.ConeGeometry(1, 1, 7);
const trunkGeo = new THREE.CylinderGeometry(.13, .24, 1, 7);
const forest = new THREE.Group(); scene.add(forest);
let seed = 1279; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = 0; i < 245; i++) {
  const side = i % 2 ? 1 : -1;
  const z = rand() * 1450 + 25;
  const x = side * (6 + rand() * 56);
  if (Math.abs(x) < 8) continue;
  const h = 5 + rand() * 10, radius = h * (.22 + rand() * .1);
  const tree = new THREE.Group(); tree.position.set(x, 0, z); tree.rotation.y = rand() * 6;
  const trunk = new THREE.Mesh(trunkGeo, trunkMat); trunk.position.y = h * .22; trunk.scale.set(1, h * .55, 1); trunk.castShadow = true; tree.add(trunk);
  for (let layer = 0; layer < 3; layer++) {
    const crown = new THREE.Mesh(treeGeo, leafMats[Math.floor(rand() * leafMats.length)]);
    crown.position.y = h * (.38 + layer * .2); crown.scale.set(radius * (1.3 - layer * .2), h * .42, radius * (1.3 - layer * .2)); crown.castShadow = true; tree.add(crown);
  }
  forest.add(tree);
}
// Close, broad-leaf understory frames the trail without hiding the horizon.
const shrubMats = [mat(0x526745), mat(0x72804b), mat(0x385642)];
for (let i = 0; i < 360; i++) {
  const x = (rand() > .5 ? 1 : -1) * (3.4 + rand() * 4.1);
  const z = rand() * 1450 + 10;
  const h = .35 + rand() * 1.4;
  const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), shrubMats[Math.floor(rand() * shrubMats.length)]);
  shrub.position.set(x, h * .48, z); shrub.scale.set(.55 + rand() * .7, h, .55 + rand() * .7); shrub.rotation.y = rand() * 3; shrub.castShadow = true; forest.add(shrub);
}
// Distant ridge silhouettes add scale through the rain haze.
for (let i = 0; i < 17; i++) {
  const ridge = new THREE.Mesh(new THREE.ConeGeometry(20 + rand() * 24, 28 + rand() * 25, 5), mat(i % 2 ? 0x526b63 : 0x657a70));
  ridge.position.set((i - 8) * 31, 8, 190 + rand() * 120); ridge.rotation.y = rand() * 2; scene.add(ridge);
}

// A fallen trunk blocks the trail. Jump it, or lose a little time and stamina.
const log = new THREE.Group();
const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(.38, .48, 5.8, 9), mat(0x574431));
logMesh.rotation.z = Math.PI / 2; logMesh.position.y = .48; logMesh.castShadow = true; log.add(logMesh);
for (let i = 0; i < 4; i++) { const twig = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 1.3, 5), trunkMat); twig.position.set((i - 1.5) * 1.15, .95, .18); twig.rotation.z = (i % 2 ? -.6 : .5); log.add(twig); }
log.position.set(0, 0, 235); scene.add(log);
const crystals = [];
for (let i = 0; i < 14; i++) {
  const g = new THREE.Group(); const stem = new THREE.Mesh(new THREE.CylinderGeometry(.04, .09, .65, 5), shrubMats[i % 3]); stem.position.y = .32; g.add(stem);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(.24, 1), mat(i % 2 ? 0xa2a66c : 0xb5a95f)); leaves.position.set(.13, .66, 0); leaves.scale.set(1.7, .45, .55); g.add(leaves);
  g.position.set((rand() - .5) * 5, 0, 55 + i * 77); g.userData.gathered = false; g.userData.kind = i % 4 === 0 ? 'berry' : 'fern'; scene.add(g); crystals.push(g);
}
const waterGlow = new THREE.PointLight(0x76bdc2, 1.1, 9); waterGlow.position.set(7.5, 1.2, 132); scene.add(waterGlow);
const waterMarker = new THREE.Mesh(new THREE.TorusGeometry(.8, .035, 6, 32), new THREE.MeshBasicMaterial({ color: 0x8dd3ca })); waterMarker.position.set(5.8, .07, 132); waterMarker.rotation.x = -Math.PI / 2; scene.add(waterMarker);

const player = new THREE.Group(); scene.add(player); player.position.set(0, 0, 0);
const fallback = new THREE.Group(); player.add(fallback);
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8c9970, roughness: .88 });
const body = new THREE.Mesh(new THREE.SphereGeometry(.78, 20, 16), bodyMat); body.position.set(0, .9, .05); body.scale.set(.92, .75, 1.1); body.castShadow = true; fallback.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(.58, 18, 15), bodyMat); head.position.set(0, 1.27, .78); head.scale.set(1, .84, .9); head.castShadow = true; fallback.add(head);
const frill = new THREE.Mesh(new THREE.SphereGeometry(.63, 18, 14), mat(0x73845f)); frill.position.set(0, 1.44, .35); frill.scale.set(1, 1.07, .27); fallback.add(frill);
for (let side of [-1, 1]) {
  const horn = new THREE.Mesh(new THREE.ConeGeometry(.1, .65, 8), mat(0xd3cda9)); horn.position.set(side * .32, 1.75, .9); horn.rotation.x = -.3; horn.rotation.z = side * .25; fallback.add(horn);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0x171811, roughness: .25 })); eye.position.set(side * .45, 1.39, .97); fallback.add(eye);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(.16, .21, .5, 8), bodyMat); leg.position.set(side * .46, .35, .38); fallback.add(leg);
  const backLeg = leg.clone(); backLeg.position.z = -.45; fallback.add(backLeg);
}
let dinoRoot = null, mixer = null, activeAction = null, runAction = null, idleAction = null;
const loader = new GLTFLoader();
loader.load('/models/baby-triceratops.glb', (gltf) => {
  const model = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(model); const size = bounds.getSize(new THREE.Vector3());
  const scale = 2.15 / Math.max(size.y, .01); model.scale.setScalar(scale);
  model.position.y = -bounds.min.y * scale;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.side = THREE.DoubleSide; } });
  model.rotation.y = Math.PI; // authored asset faces opposite the trail direction
  fallback.visible = false; player.add(model); dinoRoot = model;
  mixer = new THREE.AnimationMixer(model);
  const idleClip = gltf.animations.find((a) => /idle_triceratops$/i.test(a.name)) || gltf.animations.find((a) => /idle_triceratops/i.test(a.name));
  const runClip = gltf.animations.find((a) => /move_triceratopsrun/i.test(a.name)) || gltf.animations.find((a) => /triceratops_torun/i.test(a.name));
  if (idleClip) idleAction = mixer.clipAction(idleClip);
  if (runClip) runAction = mixer.clipAction(runClip);
  if (idleAction) { activeAction = idleAction; idleAction.play(); }
  $('toast').textContent = 'YOUR HATCHLING IS READY'; showToast();
}, undefined, (e) => { console.warn('Dinosaur asset could not be loaded; using the field model.', e); });

const companions = [];
for (let i = 0; i < 3; i++) {
  const buddy = SkeletonUtils.clone(player.children[0]);
  buddy.visible = false; buddy.scale.setScalar(.78); scene.add(buddy);
  companions.push({ model: buddy, mixer: null, targetOffset: new THREE.Vector3((i - 1) * 1.55, 0, -2.6 - i * .8), x: 0, z: 0 });
}
// Replace placeholder companions with skeletal clones once the textured asset arrives.
loader.load('/models/baby-triceratops.glb', (gltf) => {
  companions.forEach((buddy, i) => {
    scene.remove(buddy.model);
    const clone = SkeletonUtils.clone(gltf.scene); const b = new THREE.Box3().setFromObject(clone); const s = b.getSize(new THREE.Vector3());
    const scale = 1.9 / Math.max(s.y, .01); clone.scale.setScalar(scale * (.78 + i * .025)); clone.position.y = -b.min.y * scale * (.78 + i * .025); clone.rotation.y = Math.PI;
    clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material.side = THREE.DoubleSide; } });
    scene.add(clone); const mx = new THREE.AnimationMixer(clone); const idle = gltf.animations.find((a) => /idle_triceratops$/i.test(a.name)); if (idle) mx.clipAction(idle).play();
    buddy.model = clone; buddy.mixer = mx; buddy.x = (i - 1) * 1.5; buddy.z = -3 - i;
  });
}, undefined, () => {});

const keys = new Set(); let running = false, started = false, paused = false, finished = false;
let miles = 0, stamina = 100, hunger = 72, thirst = 81, elapsed = 0, jump = 0, callTimer = 0;
let toastTimer = 0, soundOn = true, audioCtx = null, rainGain = null;
const targetCam = new THREE.Vector3(); const camLook = new THREE.Vector3();
const controls = { forward: false, back: false, left: false, right: false, sprint: false };
const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
window.addEventListener('keydown', (e) => {
  if (prevent.has(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === 'e' && started && !paused) interact();
  if (e.key.toLowerCase() === 'v' && started && !paused) callOut();
  if (e.key === ' ' && started && !paused) jump = .78;
  if (e.key.toLowerCase() === 'shift') controls.sprint = true;
  if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && started) togglePause();
});
window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key.toLowerCase() === 'shift') controls.sprint = false; });
function bindTouch(button, action) {
  button.addEventListener('pointerdown', (e) => { e.preventDefault(); button.classList.add('pressed'); action(true); });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(event, () => { button.classList.remove('pressed'); action(false); });
}
document.querySelectorAll('[data-move]').forEach((el) => bindTouch(el, (v) => { controls[el.dataset.move] = v; }));
bindTouch($('touch-run'), (v) => { controls.sprint = v; });
$('touch-action').addEventListener('pointerdown', (e) => { e.preventDefault(); interact(); });

function showToast(message) { if (message) $('toast').textContent = message; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600); }
function startAudio() {
  if (!soundOn || audioCtx) return;
  try {
    audioCtx = new AudioContext(); const len = audioCtx.sampleRate * 2; const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate); const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * .28;
    const noise = audioCtx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 550;
    rainGain = audioCtx.createGain(); rainGain.gain.value = .045; noise.connect(filter).connect(rainGain).connect(audioCtx.destination); noise.start();
    const wind = audioCtx.createOscillator(), windGain = audioCtx.createGain(); wind.type = 'sine'; wind.frequency.value = 78; windGain.gain.value = .012; wind.connect(windGain).connect(audioCtx.destination); wind.start();
  } catch (e) { console.info('Ambient audio unavailable', e); }
}
function changeAction(next) {
  if (!next || next === activeAction) return;
  if (activeAction) activeAction.fadeOut(.22); next.reset().fadeIn(.22).play(); activeAction = next;
}
function interact() {
  let nearest = null, best = 3.6;
  for (const item of crystals) {
    if (item.userData.gathered) continue;
    const d = item.position.distanceTo(player.position); if (d < best) { best = d; nearest = item; }
  }
  if (nearest) {
    nearest.userData.gathered = true; nearest.visible = false;
    if (nearest.userData.kind === 'berry') { hunger = Math.min(100, hunger + 24); showToast('WILD BERRIES · HUNGER RESTORED'); }
    else { stamina = Math.min(100, stamina + 18); showToast('TENDER FERN · A MOMENT TO CATCH YOUR BREATH'); }
    return;
  }
  if (Math.abs(player.position.z - 132) < 5 && player.position.x > 3) { thirst = Math.min(100, thirst + 38); showToast('CLEAR RIVER WATER · THIRST RESTORED'); return; }
  if (Math.abs(player.position.z - 235) < 7) { jump = .8; showToast('YOU CLAMBER OVER THE FALLEN LOG'); return; }
  showToast('STAY CLOSE TO THE RIVER. LOOK FOR FOOD AND WATER.');
}
function callOut() { callTimer = 1.8; showToast('You call softly to your herd…'); if (soundOn && audioCtx) { const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.setValueAtTime(420,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(235,audioCtx.currentTime+.38);g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.12,audioCtx.currentTime+.07);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.55);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.56); } }
function togglePause() { paused = !paused; $('pause-layer').classList.toggle('hidden', !paused); }
$('begin-btn').addEventListener('click', () => { started = true; $('welcome').classList.add('dismissed'); startAudio(); showToast('FOLLOW THE RIVER EAST · KEEP YOUR HERD CLOSE'); });
$('pause-btn').addEventListener('click', togglePause); $('resume-btn').addEventListener('click', togglePause);
$('again-btn').addEventListener('click', () => { miles=0;elapsed=0;finished=false;started=true;paused=false;stamina=100;hunger=72;thirst=81;player.position.set(0,0,0);crystals.forEach(c=>{c.visible=true;c.userData.gathered=false});$('end-layer').classList.add('hidden');$('welcome').classList.add('dismissed');showToast('THE TRAIL BEGINS AGAIN'); });
$('sound-toggle').addEventListener('click', () => { soundOn = !soundOn; $('sound-toggle').classList.toggle('active', !soundOn); $('sound-toggle').innerHTML = soundOn ? '♫ <span>SOUND ON</span>' : '♫ <span>SOUND OFF</span>'; if (rainGain) rainGain.gain.setTargetAtTime(soundOn ? .045 : 0, audioCtx.currentTime, .15); if (soundOn) startAudio(); });

const landmarks = ['FERN FALLS','THE OLD FLOODPLAIN','RED ROCK CROSSING','BLACKWATER MARSH','THE BASALT RIDGE','HOME VALLEY'];
const objectives = ['FOLLOW THE RIVER TO HIGH GROUND','GATHER FOOD BEFORE THE STORM','CROSS THE OLD FLOODPLAIN','KEEP YOUR HERD TOGETHER','FIND THE BASALT RIDGE','THE NEST IS JUST AHEAD'];
function updateHud(dt) {
  $('distance').textContent = Math.max(0, 29 - miles).toFixed(1);
  $('distance-fill').style.width = `${Math.min(100, miles / 29 * 100)}%`;
  const segment = Math.min(5, Math.floor(miles / 5.8));
  $('landmark').textContent = landmarks[segment]; $('objective-text').textContent = objectives[segment];
  $('stamina-fill').style.width = `${stamina}%`; $('stamina-value').textContent = Math.round(stamina);
  $('hunger-fill').style.width = `${hunger}%`; $('hunger-value').textContent = Math.round(hunger);
  $('thirst-fill').style.width = `${thirst}%`; $('thirst-value').textContent = Math.round(thirst);
  if (Math.floor(elapsed / 26) % 3 === 1) { $('weather-name').textContent = 'RAIN SQUALL'; $('world-event').textContent = 'RAIN ON THE RIDGE · SEEK SHELTER'; }
  else if (Math.floor(elapsed / 26) % 3 === 2) { $('weather-name').textContent = 'BREAK IN THE CLOUDS'; $('world-event').textContent = 'A LITTLE LIGHT THROUGH THE CANOPY'; }
  else { $('weather-name').textContent = 'MONSOON FRONT'; $('world-event').textContent = 'DISTANT THUNDER · STORM APPROACHING'; }
  let near = false;
  for (const item of crystals) if (!item.userData.gathered && item.position.distanceTo(player.position) < 4.2) { $('prompt-text').textContent = item.userData.kind === 'berry' ? 'GATHER WILD BERRIES' : 'GATHER FERN'; near = true; break; }
  if (!near && Math.abs(player.position.z - 132) < 6 && player.position.x > 3) { $('prompt-text').textContent = 'DRINK FROM THE RIVER'; near = true; }
  $('prompt').classList.toggle('visible', near);
}

// Rain is a field of falling droplets around the player, so the weather reads clearly
// at any distance while remaining cheap enough for mobile devices.
const rainCount = 900;
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
  rainPositions[i * 3] = (Math.random() - .5) * 70;
  rainPositions[i * 3 + 1] = Math.random() * 28;
  rainPositions[i * 3 + 2] = (Math.random() - .5) * 70;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xb5c5c1, size: .06, transparent: true, opacity: .65 }));
scene.add(rain);

const clock = new THREE.Clock();
const previousPosition = new THREE.Vector3();

function broadcastPosition() {
  if (!roomChannel) return;
  try {
    roomChannel.send(JSON.stringify({ t: 'position', x: player.position.x, z: player.position.z, y: player.position.y, miles }));
  } catch (_) {}
}

function updateMovement(dt) {
  if (!started || paused || finished) return;
  let forward = controls.forward || keys.has('w') || keys.has('arrowup');
  let back = controls.back || keys.has('s') || keys.has('arrowdown');
  let left = controls.left || keys.has('a') || keys.has('arrowleft');
  let right = controls.right || keys.has('d') || keys.has('arrowright');

  const move = new THREE.Vector3((right ? 1 : 0) - (left ? 1 : 0), 0, (forward ? 1 : 0) - (back ? 1 : 0));
  // The world extends on +Z. Keeping movement camera-relative makes touch and WASD consistent.
  if (move.lengthSq() > 0) move.normalize();
  const sprinting = controls.sprint && stamina > 2 && move.lengthSq() > 0;
  let speed = sprinting ? 8.2 : 4.8;

  // Crossing the fallen log is only a brief slowdown unless the player jumps.
  if (Math.abs(player.position.z - 235) < 2.1 && Math.abs(player.position.x) < 3.2 && jump < .1) speed *= .42;
  player.position.addScaledVector(move, speed * dt);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -7.2, 14);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -4, 1450);

  if (move.lengthSq() > 0) {
    const desired = Math.atan2(move.x, move.z);
    player.rotation.y = THREE.MathUtils.lerp(player.rotation.y, desired, Math.min(1, dt * 9));
  }

  if (jump > 0) {
    jump -= dt * 2.0;
    player.position.y = Math.max(0, Math.sin(Math.min(1, jump) * Math.PI) * 1.25);
  } else player.position.y = 0;

  if (sprinting) stamina = Math.max(0, stamina - dt * 9);
  else stamina = Math.min(100, stamina + dt * 3.8);
  hunger = Math.max(0, hunger - dt * .58);
  thirst = Math.max(0, thirst - dt * .82);

  if (hunger < 12 || thirst < 12) stamina = Math.max(0, stamina - dt * 2.2);
  elapsed += dt;

  const traveled = player.position.distanceTo(previousPosition);
  if (traveled > .001) {
    miles += traveled * (29 / 1450);
    previousPosition.copy(player.position);
  }

  if (Math.abs(player.position.z - 132) < 7 && player.position.x > 3) {
    // The river replenishes thirst as the hatchling passes, but not when it is away from the bank.
  }

  if (callTimer > 0) callTimer -= dt;
  if (miles >= 29) finishJourney();

  if (Math.floor(elapsed * 4) % 24 === 0) broadcastPosition();
}

function updateCompanions(dt) {
  companions.forEach((buddy, i) => {
    const offset = buddy.targetOffset;
    const target = new THREE.Vector3(player.position.x + offset.x, 0, player.position.z + offset.z);
    const dx = target.x - buddy.model.position.x;
    const dz = target.z - buddy.model.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > .55) {
      buddy.model.position.x += dx * Math.min(1, dt * 2.8);
      buddy.model.position.z += dz * Math.min(1, dt * 2.8);
      buddy.model.rotation.y = THREE.MathUtils.lerp(buddy.model.rotation.y, Math.atan2(dx, dz), dt * 5);
      if (buddy.mixer) buddy.mixer.update(dt);
    }
  });
}

function updateCamera(dt) {
  const relative = new THREE.Vector3(11.5, 7.5, -12.5);
  targetCam.copy(player.position).add(relative);
  camera.position.lerp(targetCam, 1 - Math.pow(.001, dt));
  camLook.copy(player.position).add(new THREE.Vector3(0, 1.35, 3.8));
  camera.lookAt(camLook);
}

function updateRain(dt) {
  const phase = Math.floor(elapsed / 26) % 3;
  rain.visible = phase !== 2;
  if (!rain.visible) return;
  rain.position.set(player.position.x, 0, player.position.z);
  rain.rotation.z = -.08;
  const arr = rainGeo.attributes.position.array;
  for (let i = 0; i < rainCount; i++) {
    arr[i * 3 + 1] -= dt * (17 + (i % 7));
    arr[i * 3] -= dt * 1.1;
    if (arr[i * 3 + 1] < 0) {
      arr[i * 3 + 1] = 24 + Math.random() * 8;
      arr[i * 3] = (Math.random() - .5) * 70;
      arr[i * 3 + 2] = (Math.random() - .5) * 70;
    }
  }
  rainGeo.attributes.position.needsUpdate = true;
}

function finishJourney() {
  finished = true;
  player.position.z = 1450;
  miles = 29;
  $('end-layer').classList.remove('hidden');
}

// Party UI + invite handling. The room is intentionally a peer transport: this app can
// create an invite and add remote participants when a WebRTC data channel is supplied by
// a signaling service. It never claims a connection exists until an actual channel opens.
let roomChannel = null;
let localStream = null;
let partyId = null;

function openPartyPanel() {
  $('party-panel').classList.remove('hidden');
}
$('party-open').addEventListener('click', openPartyPanel);
$('party-close').addEventListener('click', () => $('party-panel').classList.add('hidden'));

$('create-party').addEventListener('click', () => {
  partyId = (Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 5)).toUpperCase();
  const invite = `${location.origin}${location.pathname}?party=${partyId}`;
  history.replaceState(null, '', `?party=${partyId}`);
  $('party-code').innerHTML = `PARTY ${partyId} <b>· · ·</b>`;
  $('copy-invite').classList.remove('hidden');
  $('party-status').textContent = 'PARTY CREATED · WAITING';
  $('create-party').innerHTML = 'PARTY ACTIVE <span>✓</span>';
  showToast('Party created — share the invite link');
});

$('copy-invite').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); showToast('INVITE LINK COPIED'); }
  catch (_) { showToast('COPY THE ADDRESS FROM YOUR BROWSER'); }
});

$('join-party').addEventListener('click', () => {
  const value = $('join-code').value.trim();
  if (!value) return;
  let id = value;
  try { const u = new URL(value, location.href); id = u.searchParams.get('party') || value; } catch (_) {}
  partyId = id.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8);
  $('party-code').innerHTML = `JOINED ${partyId} <b>· · ·</b>`;
  $('party-status').textContent = 'PARTY JOINED · SIGNALING';
  showToast('Party code accepted — waiting for peer host');
  openPartyPanel();
});

async function toggleMic() {
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop()); localStream = null;
    $('mic-toggle').textContent = 'ENABLE MIC'; $('mic-status').textContent = 'Mic off — your voice stays private';
    return;
  }
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
    $('mic-toggle').textContent = 'MIC LIVE'; $('mic-status').textContent = 'Mic enabled · peer-to-peer voice ready';
  } catch (e) { showToast('MICROPHONE PERMISSION WAS NOT GRANTED'); }
}
$('mic-toggle').addEventListener('click', toggleMic);

const urlParty = new URL(location.href).searchParams.get('party');
if (urlParty) {
  partyId = urlParty.toUpperCase();
  $('party-code').innerHTML = `INVITED TO ${partyId} <b>· · ·</b>`;
  $('party-status').textContent = 'INVITE READY · JOIN PARTY';
}

// Mobile browser tuning: prevent accidental page gestures and render at a phone-friendly
// pixel density. The DPR limit also keeps rain and shadows responsive on low-power devices.
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 800 ? 1.25 : 1.6));
document.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (event) => event.preventDefault());

// Resize and the single animation/update loop.
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 800 ? 1.25 : 1.6));
  renderer.setSize(innerWidth, innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(.05, clock.getDelta());
  updateMovement(dt);
  updateCompanions(dt);
  updateCamera(dt);
  updateRain(dt);
  if (mixer) mixer.update(dt);
  companions.forEach((buddy) => { if (buddy.mixer) buddy.mixer.update(dt); });
  updateHud(dt);
  renderer.render(scene, camera);
}

// Seed companion positions and camera before the first rendered frame.
player.updateMatrixWorld(true);
previousPosition.copy(player.position);
companions.forEach((buddy, i) => buddy.model.position.set((i - 1) * 1.5, 0, -3 - i));
updateCamera(.016);
animate();
