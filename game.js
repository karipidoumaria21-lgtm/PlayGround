import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone as cloneRiggedModel } from 'three/addons/utils/SkeletonUtils.js';

const species = [
  {id:'herrerasaurus',name:'HERRERASAURUS',subtitle:'THE QUICK-FOOTED HUNTER',scale:.7,mark:'◆'},
  {id:'dilophosaurus',name:'DILOPHOSAURUS',subtitle:'THE CRESTED STALKER',scale:.75,mark:'✦'},
  {id:'nodosaurus',name:'NODOSAURUS',subtitle:'THE ARMORED GRAZER',scale:.62,mark:'⬡'},
  {id:'moeritherium',name:'MOERITHERIUM',subtitle:'THE WADING ANCESTOR',scale:.72,mark:'●'},
  {id:'deinotherium',name:'DEINOTHERIUM',subtitle:'THE DOWN-CURVED GIANT',scale:.55,mark:'◉'}
];

const canvas=document.querySelector('#world'), game=document.querySelector('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene(); scene.background=new THREE.Color(0xaeb39a); scene.fog=new THREE.Fog(0xaeb39a,24,62);
const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100); camera.position.set(15,12,20);
const controls=new OrbitControls(camera,canvas); controls.target.set(0,1,0); controls.enableDamping=true; controls.minDistance=8; controls.maxDistance=38; controls.maxPolarAngle=Math.PI*.48;

scene.add(new THREE.HemisphereLight(0xe6eccd,0x596148,2));
const sun=new THREE.DirectionalLight(0xfff1c4,3.2); sun.position.set(-12,20,10); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-18; sun.shadow.camera.right=18; sun.shadow.camera.top=18; sun.shadow.camera.bottom=-18; scene.add(sun);

const ground=new THREE.Mesh(new THREE.CircleGeometry(21,64),new THREE.MeshStandardMaterial({color:0x858c63,roughness:.95})); ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
const inner=new THREE.Mesh(new THREE.CircleGeometry(16,64),new THREE.MeshStandardMaterial({color:0x9b9d72,roughness:1})); inner.rotation.x=-Math.PI/2; inner.position.y=.008; inner.receiveShadow=true; scene.add(inner);

// Tar pit
const pit=new THREE.Mesh(new THREE.CircleGeometry(3.25,48),new THREE.MeshPhysicalMaterial({color:0x292919,roughness:.18,metalness:.15,clearcoat:1,clearcoatRoughness:.12})); pit.rotation.x=-Math.PI/2; pit.position.set(7,-.005,-2.5); scene.add(pit);
for(let i=0;i<18;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.05+Math.random()*.07,6,4),new THREE.MeshBasicMaterial({color:0xbca969,transparent:true,opacity:.55})); b.position.set(pit.position.x+(Math.random()*1.7-.85)*2,pit.position.y+.08,pit.position.z+(Math.random()*1.7-.85)*2); scene.add(b)}

// Rocks and field details
const rockMat=new THREE.MeshStandardMaterial({color:0x77785d,roughness:1});
for(let i=0;i<36;i++){const a=i/36*Math.PI*2,r=10+Math.random()*8; const g=new THREE.DodecahedronGeometry(.18+Math.random()*.42,0); const m=new THREE.Mesh(g,rockMat);m.position.set(Math.cos(a)*r,.12+Math.random()*.12,Math.sin(a)*r);m.scale.y=.55;m.castShadow=true;scene.add(m)}
function plant(x,z,s=1){const mat=new THREE.MeshStandardMaterial({color:0x59694a,side:THREE.DoubleSide});for(let i=0;i<5;i++){const g=new THREE.ConeGeometry(.12*s,.8*s,3);const m=new THREE.Mesh(g,mat);m.position.set(x+(i-2)*.12*s,.38*s,z+(i%2)*.12*s);m.rotation.z=(i-2)*.18;m.castShadow=true;scene.add(m)}}
for(let i=0;i<22;i++){const a=Math.random()*Math.PI*2,r=5+Math.random()*12;plant(Math.cos(a)*r,Math.sin(a)*r,.65+Math.random()*.7)}

// Grid markers
const grid=new THREE.GridHelper(34,34,0xc7c49e,0xb4b48f); grid.position.y=.012; grid.material.transparent=true;grid.material.opacity=.2;scene.add(grid);

const loader=new GLTFLoader(), creatures=[], raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2(); let selected=null, selectedSpecies=0, drag=null, audioOn=true;
function normModel(gltf,scale){const root=gltf.scene; const box=new THREE.Box3().setFromObject(root);const size=new THREE.Vector3();box.getSize(size);const max=Math.max(size.x,size.y,size.z)||1;root.scale.setScalar((3.8*scale)/max);root.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(root);root.position.y-=b.min.y;root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return root}
async function loadSpecies(s){const gltf=await loader.loadAsync(`assets/dinosaurs/${s.id}.glb`);return gltf}
const gltfs=[];
async function preload(){for(const s of species){try{const g=await loadSpecies(s);gltfssafe(g,s)}catch(e){console.error(e)}}
spawnCreature(0,new THREE.Vector3(-2,0,1),true);spawnCreature(1,new THREE.Vector3(2.5,0,-.5),false);spawnCreature(2,new THREE.Vector3(-5,0,-3),false); updateLoading()}
function gltfssafe(g,s){g.scene.name=s.id;s.gltf=g}

function spawnCreature(index,pos,select=true){const s=species[index];if(!s.gltf)return;const root=normModel({scene:cloneRiggedModel(s.gltf.scene)},s.scale);root.position.copy(pos||new THREE.Vector3((Math.random()-.5)*9,.01,(Math.random()-4)*5));scene.add(root);const mixer=new THREE.AnimationMixer(root);let clip=s.gltf.animations.find(a=>/idle|alert|walk|move|lookup/i.test(a.name))||s.gltf.animations.find(a=>/hit|wound|stun/i.test(a.name)||a)||null;let action=clip?mixer.clipAction(clip):null;if(action){action.reset().setEffectiveTimeScale(.8).play()}const c={s,root,mixer,action,ragdoll:false,recoverAt:0,velocity:new THREE.Vector3(),spin:new THREE.Vector3(),grabOffset:new THREE.Vector3(),grabHeight:0,ragdollBones:[],ragdollBoneBase:null,ragdollAge:0,heading:Math.random()*Math.PI*2,walkSpeed:.18+Math.random()*.16,walkUntil:performance.now()+3000+Math.random()*6000,pauseUntil:0};setupRagdollBones(c);creatures.push(c);if(select)selectCreature(c);updateStats();return c}
function updateLoading(){document.querySelector('#loading').classList.add('done');buildSpeciesCards()}
function buildSpeciesCards(){const list=document.querySelector('#species-list');list.innerHTML='';species.forEach((s,i)=>{const b=document.createElement('button');b.className='species-card'+(i===selectedSpecies?' active':'');b.innerHTML=`<span class="species-thumb"><canvas></canvas></span><span><strong>${s.name}</strong><small>${s.subtitle}</small></span><span class="mini-arrow">›</span>`;b.onclick=()=>{selectedSpecies=i;document.querySelectorAll('.species-card').forEach((x,j)=>x.classList.toggle('active',j===i));updateInspector(selected)};list.appendChild(b)})}
function selectCreature(c){selected=c;if(!c)return;document.querySelector('#selected-name').textContent=c.s.name;document.querySelector('#selected-subtitle').textContent=c.s.subtitle;document.querySelector('#selected-mark').textContent=c.s.mark;updateStatus()}
function updateInspector(c){if(c)selectCreature(c)}
function updateStatus(){const chip=document.querySelector('#status-chip'); if(!chip)return; if(selected?.ragdoll){chip.className='status-chip ragdoll';chip.innerHTML='<span></span><b>RAGDOLL ACTIVE</b>'}else{chip.className='status-chip';chip.innerHTML='<span></span><b>ON THE LOOSE</b>'}}
function updateStats(){document.querySelector('#dino-count').textContent=String(creatures.length).padStart(2,'0');document.querySelector('#ragdoll-count').textContent=String(creatures.filter(c=>c.ragdoll).length).padStart(2,'0')}

function setCreatureWalking(c,walking){if(!c?.action)return;const clips=c.s.gltf.animations;const walk=clips.find(a=>/(walk|move)/i.test(a.name));const idle=clips.find(a=>/(idle|alert)/i.test(a.name));const target=walking?(walk||c.action.getClip()):(idle||c.action.getClip());if(!target||c.action.getClip()===target)return;c.action=mixer_clip(c, target, walking?.8:.55)}
function mixer_clip(c,clip,timeScale=.8){const action=c.mixer.clipAction(clip);action.reset();action.setEffectiveTimeScale(timeScale);action.play();return action}

function smack(c=selected){if(!c)return;const impact=new THREE.Vector3((Math.random()-.5)*3,5,(Math.random()-.5)*3);enterRagdoll(c,impact);c.velocity.copy(impact);c.spin.set((Math.random()-.5)*5,Math.random()*3,(Math.random()-.5)*5);c.root.rotation.z+=(Math.random()-.5)*.3;updateStatus();updateStats();showToast('Creature smacked!', 'They will recover in 10 seconds.')}
function toss(c=selected,tar=true){if(!c)return;const dir=new THREE.Vector3(pit.position.x-c.root.position.x,4,pit.position.z-c.root.position.z);if(!tar)dir.set((Math.random()-.5)*8,6,(Math.random()-.5)*8);dir.normalize().multiplyScalar(tar?12:8);enterRagdoll(c,dir);c.velocity.copy(dir);c.spin.set(5,Math.random()*6,-4);updateStatus();updateStats();showToast('Nice toss!', "They're gonna feel that.")}
function setupRagdollBones(c){c.ragdollBones=[];const bones=[];c.root.traverse(o=>{if(o.isBone)bones.push(o)});const preferred=/pelvis|spine|neck|head|tail|arm|leg|thigh|calf|foot|hand|jaw/i;const ranked=bones.filter(o=>preferred.test(o.name)).sort((a,b)=>b.name.length-a.name.length).slice(0,20);for(const bone of (ranked.length?ranked:bones.slice(0,16))){c.ragdollBones.push({bone,base:bone.quaternion.clone(),phase:Math.random()*Math.PI*2,rate:1.4+Math.random()*2.2})}}function enterRagdoll(c,impact=new THREE.Vector3()){if(!c)return;c.ragdoll=true;c.recoverAt=performance.now()+10000;c.ragdollAge=0;if(c.action)c.action.stop();c.ragdollBones.forEach((entry,i)=>{entry.phase+=i*.63;entry.impact=impact.clone()})}function recover(c){c.ragdoll=false;c.recoverAt=0;c.ragdollAge=0;c.velocity.set(0,0,0);c.root.rotation.set(0,c.root.rotation.y,0);c.root.position.y=Math.max(.01,c.root.position.y);c.ragdollBones.forEach(entry=>entry.bone.quaternion.copy(entry.base));if(c.action)c.action.reset().play();updateStatus();updateStats()}

function showToast(title,msg){const t=document.querySelector('#toast');t.querySelector('b').textContent=title;t.querySelector('small').textContent=msg;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),1800)}

canvas.style.touchAction='none';
function pointerPoint(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1)}
function hitCreature(e){pointerPoint(e);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(creatures.map(c=>c.root),true);if(!hits.length)return null;let o=hits[0].object;while(o.parent&&o!==scene)o=o.parent;return creatures.find(c=>c.root===o)||null}
canvas.addEventListener('pointerdown',e=>{if(drag)return;if(e.pointerType==='mouse'&&e.button!==0)return;pointerPoint(e);raycaster.setFromCamera(pointer,camera);const c=hitCreature(e);if(c){e.preventDefault();canvas.setPointerCapture?.(e.pointerId);selectCreature(c);if(c.ragdoll)c.recoverAt=performance.now()+10000;drag={c,plane:new THREE.Plane(),last:new THREE.Vector3(),previous:new THREE.Vector3(),vel:new THREE.Vector3(),point:new THREE.Vector3(),id:e.pointerId,lastTime:e.timeStamp};drag.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0,1,0),new THREE.Vector3(c.root.position.x,c.root.position.y+.4,c.root.position.z));if(raycaster.ray.intersectPlane(drag.plane,drag.last)){drag.previous.copy(drag.last);drag.grabOffset=c.root.position.clone().sub(drag.last)}}});
canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();pointerPoint(e);raycaster.setFromCamera(pointer,camera);if(raycaster.ray.intersectPlane(drag.plane,drag.point)){const dt=Math.max(.016,(e.timeStamp-drag.lastTime)/1000);drag.vel.copy(drag.point).sub(drag.previous).divideScalar(dt).multiplyScalar(.16);drag.previous.copy(drag.point);const target=drag.point.clone().add(drag.grabOffset);drag.c.root.position.x=THREE.MathUtils.clamp(target.x,-17,17);drag.c.root.position.z=THREE.MathUtils.clamp(target.z,-17,17);drag.c.root.position.y=Math.max(.28,target.y);drag.lastTime=e.timeStamp}},{passive:false});
function endDrag(e){if(!drag||e.pointerId!==drag.id)return;const c=drag.c;const speed=drag.vel.length();if(speed>.25||c.ragdoll){enterRagdoll(c,drag.vel);c.velocity.copy(drag.vel).setY(Math.max(3.5,Math.abs(drag.vel.y)+2.5));c.spin.set(THREE.MathUtils.clamp(drag.vel.z*.32,-5,5),THREE.MathUtils.clamp(drag.vel.x*.18,-4,4),THREE.MathUtils.clamp(-drag.vel.x*.25,-5,5));updateStatus();updateStats()}drag=null;controls.enabled=true;try{canvas.releasePointerCapture?.(e.pointerId)}catch{}}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);

window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();smack()}if(e.key.toLower&&e.key.toLowerCase()==='t')toss();if(e.key==='Enter')spawnSelected()});
document.querySelector('#spawn-button').onclick=spawnSelected;
function spawnSelected(){const c=spawnCreature(selectedSpecies,new THREE.Vector3((Math.random()-.5)*7,0,(Math.random()-.5)*7));if(c)showToast('Dinosaur spawned','Say hello to the wild.')}
document.querySelector('#smack-button').onclick=()=>smack();document.querySelector('#mobile-smack').onclick=()=>smack();
document.querySelector('#toss-button').onclick=()=>toss();document.querySelector('#mobile-toss').onclick=()=>toss();
document.querySelector('#reset-button').onclick=()=>location.reload();
document.querySelector('#focus-button').onclick=()=>{if(selected){camera.position.set(selected.root.position.x+9,8,selected.root.position.z+11);controls.target.copy(selected.root.position)}};
document.querySelector('#sound-button').onclick=e=>{audioOn=!audioOn;e.currentTarget.querySelector('small').textContent=audioOn?'SFX ON':'SFX OFF'};

const clock=new THREE.Clock();let lastRecoveryCheck=0;
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);const now=performance.now();for(const c of creatures){if(!c.ragdoll)c.mixer?.update(dt);if(c.ragdoll){c.ragdollAge+=dt;c.velocity.y-=12*dt;c.velocity.multiplyScalar(1-Math.min(.55,dt*.12));c.root.position.addScaledVector(c.velocity,dt);c.root.rotation.x+=c.spin.x*dt;c.root.rotation.y+=c.spin.y*dt;c.root.rotation.z+=c.spin.z*dt;c.spin.multiplyScalar(1-Math.min(.18,dt*.55));const groundY=.35;if(c.root.position.y<groundY){c.root.position.y=groundY;if(c.velocity.y<0){const impact=Math.abs(c.velocity.y);c.velocity.y=Math.min(1.8,impact*.34);c.velocity.x*=.72;c.velocity.z*=.72;c.spin.multiplyScalar(.68)}else c.velocity.y*=.35}const dx=c.root.position.x-pit.position.x,dz=c.root.position.z-pit.position.z;const dist=Math.hypot(dx,dz);if(dist<2.8){const pitDepth=THREE.MathUtils.clamp((2.8-dist)/2.8,0,1);c.velocity.multiplyScalar(1-dt*(.8+.7*pitDepth));c.spin.multiplyScalar(1-dt*1.2);c.root.position.y=Math.min(c.root.position.y,.22+.08*Math.sin(now*.003))}c.root.position.x=THREE.MathUtils.clamp(c.root.position.x,-17,17);c.root.position.z=THREE.MathUtils.clamp(c.root.position.z,-17,17);for(const entry of c.ragdollBones){const fall=THREE.MathUtils.smoothstep(Math.min(c.ragdollAge,1),0,1);const s=Math.sin(c.ragdollAge*entry.rate+entry.phase)*(.10+.14*fall);const t=Math.cos(c.ragdollAge*entry.rate*.63+entry.phase)*(.07+.12*fall);const q=entry.base.clone();q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(t,s*.7,-s*.45)));entry.bone.quaternion.slerp(q,.18)}if(now>c.recoverAt)recover(c)}else if(!drag||drag.c!==c){if(now>c.walkUntil&&now>c.pauseUntil){c.pauseUntil=now+2200+Math.random()*3500;c.walkUntil=0;c.heading+=Math.PI*(.35+Math.random()*.8);setCreatureWalking(c,false)}else if(now>c.pauseUntil){setCreatureWalking(c,true);const dx=Math.cos(c.heading)*c.walkSpeed*dt,dz=Math.sin(c.heading)*c.walkSpeed*dt;let nx=c.root.position.x+dx,nz=c.root.position.z+dz;if(Math.hypot(nx,nz)>13||Math.hypot(nx-pit.position.x,nz-pit.position.z)<2.5){c.heading+=Math.PI*(.7+Math.random()*1.2);nx=c.root.position.x;nz=c.root.position.z}c.root.position.x=nx;c.root.position.z=nz;c.root.rotation.y=THREE.MathUtils.lerp(c.root.rotation.y,-c.heading+Math.PI/2,Math.min(1,dt*4));if(now>c.walkUntil||c.walkUntil===0)c.walkUntil=now+3500+Math.random()*7000}else setCreatureWalking(c,false)}}controls.update();renderer.render(scene,camera)}

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2))});
preload();animate();
