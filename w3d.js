// First-person 3D weapon layer (Three.js). Models: "Weapons Pack Lowpoly Pro" by 00amza, CC BY 4.0.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const POSE={ // pivot position, aim position, yaw toward centre
  rifle:{p:[.2,-.2,-.5],a:[.0,-.13,-.42],yaw:.05},
  smg:{p:[.17,-.17,-.42],a:[.0,-.11,-.36],yaw:.06},
  pistol:{p:[.12,-.125,-.42],a:[.0,-.085,-.33],yaw:.07}};
const cache={};let R,scene,cam,pivot,holder,cur=null,flash,flashLight,muzzleObj,ejectObj,magObj,canvas,ready=false;
const st={recoil:0,rel:-1,relDur:1,relT0:0,sw:0,swT:0,swFrom:0,swTo:0,aim:0,aimTo:0};
const loader=new GLTFLoader();

function flashTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,240,1)');g.addColorStop(.2,'rgba(255,230,140,.95)');g.addColorStop(.5,'rgba(255,140,40,.55)');g.addColorStop(1,'rgba(255,80,0,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);
  x.globalCompositeOperation='lighter';x.fillStyle='rgba(255,240,200,.9)';
  for(let i=0;i<5;i++){x.save();x.translate(64,64);x.rotate(i*Math.PI*2/5+.3);x.beginPath();x.moveTo(0,-5);x.lineTo(62,0);x.lineTo(0,5);x.fill();x.restore()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function init(cv){
  canvas=cv;R=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true});
  R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  scene.add(new THREE.HemisphereLight(0xe8eef5,0x5a4a3a,.9));
  const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(-1,2,1.5);scene.add(key);
  const rim=new THREE.DirectionalLight(0xbfd6ff,1.2);rim.position.set(2,.5,-2);scene.add(rim);
  cam=new THREE.PerspectiveCamera(50,1,.01,20);
  pivot=new THREE.Group();scene.add(pivot);holder=new THREE.Group();holder.rotation.y=-Math.PI/2;pivot.add(holder);
  flash=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTexture(),blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));flash.visible=false;
  flashLight=new THREE.PointLight(0xffa040,0,1.2,2);
  muzzleObj=new THREE.Object3D();ejectObj=new THREE.Object3D();magObj=new THREE.Object3D();
  resize();addEventListener('resize',resize);ready=true;
}
function resize(){if(!R)return;const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w>h?50:62;cam.updateProjectionMatrix();if(wcam){wcam.aspect=w/h;wcam.fov=(w>h?44:60)/wzoom;wcam.updateProjectionMatrix()}}
export async function load(file){
  if(cache[file])return cache[file];
  const g=await loader.loadAsync(file);const o=g.scene;
  o.traverse(n=>{if(n.isMesh){n.frustumCulled=false;const m=n.material;if(m){m.envMapIntensity=.9;if(m.metalness!==undefined&&m.metalness<.3)m.metalness=.35;if(m.roughness!==undefined)m.roughness=Math.min(m.roughness,.7)}}});
  const b=new THREE.Box3().setFromObject(o),c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());
  o.position.sub(c);const wrap=new THREE.Group();wrap.add(o);wrap.updateMatrixWorld(true);
  // find the front sight (highest point near the muzzle) and the rear sight (highest point on the back half)
  const v=new THREE.Vector3(),hx=s.x/2;let f={x:-hx,y:-1e9,z:0},r={x:0,y:-1e9,z:0};
  wrap.traverse(n=>{if(!n.isMesh)return;const p=n.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);
    if(v.x<-hx*.45&&v.y>f.y)f={x:v.x,y:v.y,z:v.z};if(v.x>-hx*.15&&v.x<hx*.4&&v.y>r.y)r={x:v.x,y:v.y,z:v.z}}});
  return cache[file]={obj:wrap,size:s,sf:f,sr:r};
}
export async function equip(file,kind){
  const m=await load(file);if(cur)holder.remove(cur.obj);cur={...m,kind,pose:POSE[kind]||POSE.rifle};holder.add(m.obj);
  // aim pose: tilt so rear and front sights line up, then put that line through the screen centre
  {const yf=m.sf.y,zf=m.sf.x,yr=m.sr.y,zr=m.sr.x;const rho=Math.atan((yf-yr)/(zf-zr||-1e-3)),c=Math.cos(rho),sn=Math.sin(rho);
   const yf2=yf*c-zf*sn,zr2=yr*sn+zr*c;cur.rho=rho;cur.aim=[(m.sf.z+m.sr.z)/2,-yf2-.004,(kind==='pistol'?-.46:-.3)-zr2]}
  const s=m.size,hx=s.x/2;
  // muzzle sits at the -X end, a little above centre; ejection on the right side
  const my=kind==='pistol'?s.y*.33:kind==='smg'?s.y*.3:s.y*.22;
  muzzleObj.position.set(-hx-.01,my,0);flash.position.copy(muzzleObj.position).add(new THREE.Vector3(-.03,0,0));flashLight.position.copy(muzzleObj.position);
  ejectObj.position.set(kind==='pistol'?-s.x*.1:s.x*.02,kind==='pistol'?s.y*.42:s.y*.2,s.z*.6);
  magObj.position.set(kind==='pistol'?s.x*.25:-s.x*.05,-s.y*.45,0);
  for(const x of[flash,flashLight,muzzleObj,ejectObj,magObj])m.obj.add(x);
  flash.scale.setScalar(kind==='pistol'?.1:.14);
}
export function show(v){if(canvas)canvas.style.display='';if(holder)holder.visible=!!v}
export function kick(power=1){st.recoil=Math.min(1.4,st.recoil+power);flash.visible=true;flash.material.rotation=Math.random()*6.28;const k=.8+Math.random()*.5;flash.scale.multiplyScalar(k);flashLight.intensity=6;setTimeout(()=>{flash.visible=false;flash.scale.divideScalar(k);flashLight.intensity=0},45)}
export function reload(ms){st.rel=0;st.relDur=ms;st.relT0=performance.now()}
export function swap(to,ms){st.swFrom=st.sw;st.swTo=to;st.swT=performance.now();st.swDur=ms}
export function setAim(on){st.aimTo=on?1:0}
function proj(o){if(!cur)return[innerWidth*.7,innerHeight*.8];const v=new THREE.Vector3();o.getWorldPosition(v);v.project(cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}
export const muzzle=()=>proj(muzzleObj),eject=()=>proj(ejectObj),magPos=()=>proj(magObj);
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
let last=performance.now();
export function frame(){
  if(!ready)return;R.autoClear=false;R.clear();renderWorld();if(!cur||!holder.visible){return}
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000,P=cur.pose;
  st.recoil*=Math.exp(-dt*12);st.aim+=(st.aimTo-st.aim)*Math.min(1,dt*10);
  let e=0;if(st.rel>=0){st.rel=(now-st.relT0)/st.relDur;if(st.rel>=1)st.rel=-1;else{const p=st.rel;e=p<.18?ease(p/.18):p>.8?ease((1-p)/.2):1}}
  let sw=st.swTo;if(st.swDur){const q=Math.min(1,(now-st.swT)/st.swDur);sw=st.swFrom+(st.swTo-st.swFrom)*ease(q);st.sw=sw}
  const a=st.aim,bob=1-a*.8;
  const A=cur.aim||P.a;
  pivot.position.set(P.p[0]+(A[0]-P.p[0])*a+Math.sin(t*1.3)*.004*bob-.05*e,P.p[1]+(A[1]-P.p[1])*a+Math.sin(t*2.6)*.003*bob-.07*e-.45*sw,P.p[2]+(A[2]-P.p[2])*a+.045*st.recoil);
  pivot.rotation.set((cur.rho||0)*a+.11*st.recoil+.25*e-.7*sw+Math.sin(now*.05)*.004*st.recoil,P.yaw*(1-a)+.15*e,-.55*e+Math.sin(t*1.1)*.006*bob);
  R.clearDepth();R.render(scene,cam);
}
export function thumbs(files,w=240,h=96){
  const r=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(w,h,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.outputColorSpace=THREE.SRGBColorSpace;
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xffffff,0x555555,1.6));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(1,2,3);sc.add(d);
  const pm=new THREE.PMREMGenerator(r);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  return Promise.all(files.map(async f=>{const m=await load(f);const o=m.obj.clone(true);const k=1.8/Math.max(m.size.x,m.size.y*2.5);o.scale.setScalar(k);o.rotation.y=Math.PI;sc.add(o);
    const c=new THREE.OrthographicCamera(-1,1,h/w,-h/w,-10,10);c.position.z=5;r.render(sc,c);const url=r.domElement.toDataURL();sc.remove(o);return url}));
}

// ---------- world layer: a 3D ammo crate standing on the floor (dead reckoning with compass + steps) ----------
let world=null,wcam=null,crate=null,hasOri=false,wzoom=1,stepCount=0;
export const steps=()=>stepCount;const player=new THREE.Vector3();
const EYE=1.4,STEP=.7;
const _z=new THREE.Vector3(0,0,1),_e=new THREE.Euler(),_q0=new THREE.Quaternion(),_q1=new THREE.Quaternion(-Math.sqrt(.5),0,0,Math.sqrt(.5));
function crateTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#5d6b3a');g.addColorStop(1,'#3e4826');x.fillStyle=g;x.fillRect(0,0,512,256);
  for(let i=0;i<500;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.08})`;x.fillRect(Math.random()*512,Math.random()*256,2+Math.random()*6,1+Math.random()*3)}
  x.strokeStyle='#2a3118';x.lineWidth=14;x.strokeRect(7,7,498,242);
  x.fillStyle='#e8d25a';x.font='900 92px Impact,Arial Black,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('AMMO',256,118);
  x.font='700 34px Arial,sans-serif';x.fillText('2 × MAG',256,196);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function makeCrate(){
  const grp=new THREE.Group();const side=new THREE.MeshStandardMaterial({map:crateTexture(),roughness:.85,metalness:.15});
  const top=new THREE.MeshStandardMaterial({color:0x4b5730,roughness:.8,metalness:.15});
  const box=new THREE.Mesh(new THREE.BoxGeometry(.6,.34,.36),[side,side,top,top,side,side]);grp.add(box);
  const lid=new THREE.Mesh(new THREE.BoxGeometry(.62,.05,.38),new THREE.MeshStandardMaterial({color:0x3a4422,roughness:.7,metalness:.2}));lid.position.y=.19;grp.add(lid);
  const metal=new THREE.MeshStandardMaterial({color:0x9aa0a6,roughness:.35,metalness:.9});
  for(const s of[-1,1]){const h=new THREE.Mesh(new THREE.TorusGeometry(.05,.012,8,16,Math.PI),metal);h.position.set(s*.31,.06,0);h.rotation.y=Math.PI/2;grp.add(h)}
  const halo=new THREE.Mesh(new THREE.RingGeometry(.42,.52,48),new THREE.MeshBasicMaterial({color:0x2ef2c4,transparent:true,opacity:.6,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=-.168;grp.add(halo);
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(.09,.18,4),new THREE.MeshBasicMaterial({color:0x2ef2c4}));arrow.rotation.x=Math.PI;arrow.position.y=.55;grp.add(arrow);grp.userData={halo,arrow};
  return grp;
}
function ensureWorld(){
  if(world||!scene)return;world=new THREE.Scene();world.environment=scene.environment;
  world.add(new THREE.HemisphereLight(0xe8eef5,0x5a4a3a,1.1));const d=new THREE.DirectionalLight(0xffffff,1.8);d.position.set(-1,3,1);world.add(d);
  wcam=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,.05,200);resize();
}
export function setOrientation(a,b,g,o){ensureWorld();if(!wcam)return;hasOri=true;const D=Math.PI/180;_e.set(b*D,a*D,-g*D,'YXZ');wcam.quaternion.setFromEuler(_e);wcam.quaternion.multiply(_q1);wcam.quaternion.multiply(_q0.setFromAxisAngle(_z,-o*D))}
export const hasOrientation=()=>hasOri;
function fwd(){const v=new THREE.Vector3(0,0,-1).applyQuaternion(wcam.quaternion);v.y=0;if(v.lengthSq()<1e-4)v.set(0,0,-1);return v.normalize()}
export function step(){if(!wcam||!hasOri)return;stepCount++;player.addScaledVector(fwd(),STEP)}
export function heading(){if(!wcam)return 0;const f=fwd();return (Math.atan2(f.x,-f.z)*180/Math.PI+360)%360}
export function spawnCrateAt(deg,minSteps=4,maxSteps=8){
  ensureWorld();if(crate)world.remove(crate);crate=makeCrate();const r=deg*Math.PI/180,dir=new THREE.Vector3(Math.sin(r),0,-Math.cos(r));
  const d=hasOri?(minSteps+Math.random()*(maxSteps-minSteps))*STEP:4.6;if(!hasOri)dir.set(0,0,-1);
  crate.position.copy(player).addScaledVector(dir,d);crate.position.y=-EYE+.17;crate.rotation.y=Math.random()*Math.PI;world.add(crate);
}
export function spawnCrate(minSteps=5,maxSteps=10){
  ensureWorld();if(crate)world.remove(crate);crate=makeCrate();
  let dir=fwd(),d=(minSteps+Math.random()*(maxSteps-minSteps))*STEP;
  if(hasOri){dir.applyAxisAngle(new THREE.Vector3(0,1,0),(Math.random()<.5?-1:1)*(Math.PI*.35+Math.random()*Math.PI*.55))}else{d=4.6}
  crate.position.copy(player).addScaledVector(dir,d);crate.position.y=-EYE+.17;crate.rotation.y=Math.random()*Math.PI;world.add(crate);
}
export function removeCrate(){if(crate&&world)world.remove(crate);crate=null}
export function setWorldZoom(z){wzoom=z;resize()}
export function crateInfo(){
  if(!crate||!wcam)return null;const to=crate.position.clone().sub(player);to.y=0;const dist=to.length();
  const v=crate.position.clone();v.project(wcam);const behind=v.z>1;const sx=(v.x+1)/2*innerWidth,sy=(1-v.y)/2*innerHeight;
  const on=!behind&&Math.abs(v.x)<1&&Math.abs(v.y)<1;const f=fwd();const side=Math.sign(f.x*to.z-f.z*to.x)||1;
  const below=!behind&&Math.abs(v.x)<1&&v.y<-1;return{dist,steps:Math.max(0,Math.round(dist/STEP)),on,x:sx,y:sy,side,behind,below};
}
function renderWorld(){
  if(!world||(!crate&&!Z.on&&!Z.list.length))return;wcam.position.copy(player);const t=performance.now()/1000;updateZombies();
  if(crate){crate.userData.arrow.position.y=.55+Math.sin(t*3)*.05;crate.userData.arrow.rotation.y=t*2;crate.userData.halo.material.opacity=.35+.3*Math.sin(t*4)**2}
  R.render(world,wcam);
}

// ---------- zombie mode ----------
const Z={on:false,list:[],wave:0,toSpawn:0,nextSpawn:0,kills:0,breakUntil:0,last:0,nid:1};
const emit=(type,detail={})=>window.dispatchEvent(new CustomEvent('zombie',{detail:{type,...detail}}));
const ray=new THREE.Raycaster();
function zMat(c,r=.9,e=0){return new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,emissive:e?c:0,emissiveIntensity:e})}
function makeZombie(){
  const g=new THREE.Group(),skinC=new THREE.Color().setHSL(.25+Math.random()*.08,.25+Math.random()*.15,.38+Math.random()*.08);
  const skin=zMat(skinC),shirt=zMat(new THREE.Color().setHSL(Math.random(),.15,.22+Math.random()*.15)),pants=zMat(new THREE.Color().setHSL(.6,.15,.15+Math.random()*.1)),blood=zMat(0x5a0a0a,.6);
  const box=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
  const legs=[],arms=[];
  for(const s of[-1,1]){const L=new THREE.Group();L.position.set(s*.11,.86,0);const m=box(.15,.82,.17,pants);m.position.y=-.41;L.add(m);const f=box(.16,.08,.26,zMat(0x2a2622));f.position.set(0,-.82,.05);L.add(f);g.add(L);legs.push(L)}
  const body=new THREE.Group();body.position.y=.86;g.add(body);
  const torso=box(.44,.62,.25,shirt);torso.position.y=.33;body.add(torso);
  const stain=box(.2,.22,.02,blood);stain.position.set(.08,.3,.13);body.add(stain);
  const headG=new THREE.Group();headG.position.y=.76;body.add(headG);
  const head=box(.24,.27,.25,skin);head.position.y=.06;head.userData.head=true;headG.add(head);
  const jaw=box(.2,.07,.2,skin);jaw.position.set(0,-.1,.02);jaw.rotation.x=.25;headG.add(jaw);
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.026,8,8),zMat(0xff2a1a,.3,2.2));e.position.set(s*.06,.09,.126);e.userData.head=true;headG.add(e)}
  for(const s of[-1,1]){const A=new THREE.Group();A.position.set(s*.29,.58,0);const m=box(.11,.62,.12,skin);m.position.y=-.31;A.add(m);const sl=box(.13,.22,.14,shirt);sl.position.y=-.08;A.add(sl);A.rotation.x=-1.35+Math.random()*.2;body.add(A);arms.push(A)}
  const sh=new THREE.Mesh(new THREE.CircleGeometry(.38,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.01;g.add(sh);
  const sc=.9+Math.random()*.22;g.scale.setScalar(sc);
  g.userData={legs,arms,body,headG,shadow:sh};return g;
}
function spawnZombie(){
  ensureWorld();const z=makeZombie();let dir;
  if(hasOri){const r=Math.random()*Math.PI*2;dir=new THREE.Vector3(Math.sin(r),0,-Math.cos(r))}else{dir=fwd().applyAxisAngle(new THREE.Vector3(0,1,0),(Math.random()-.5)*1.1)}
  const d=8+Math.random()*6;z.position.copy(player).addScaledVector(dir,d);z.position.y=-EYE;
  const sp=(.45+Math.random()*.35)*(1+Z.wave*.08);
  const o={id:Z.nid++,g:z,hp:100,speed:Math.min(sp,1.6),phase:Math.random()*6,state:'walk',t0:0,flinch:0,atk:0,groan:performance.now()+1000+Math.random()*4000};
  z.traverse(n=>{n.userData.zid=o.id});world.add(z);Z.list.push(o);
}
function startWave(){Z.wave++;Z.toSpawn=3+Z.wave*2;Z.nextSpawn=performance.now()+800;emit('wave',{wave:Z.wave})}
export function startZombies(){ensureWorld();Z.on=true;Z.wave=0;Z.kills=0;for(const o of Z.list)world.remove(o.g);Z.list=[];startWave()}
export function stopZombies(){Z.on=false;if(world)for(const o of Z.list)world.remove(o.g);Z.list=[]}
export function zombieStats(){return{wave:Z.wave,kills:Z.kills,alive:Z.list.filter(o=>o.state!=='dead').length+Z.toSpawn}}
function updateZombies(){
  const now=performance.now(),dt=Math.min(.05,(now-(Z.last||now))/1000);Z.last=now;if(!Z.on&&!Z.list.length)return;
  if(Z.on){
    if(Z.toSpawn>0&&now>Z.nextSpawn){spawnZombie();Z.toSpawn--;Z.nextSpawn=now+Math.max(700,2200-Z.wave*150)}
    if(!Z.toSpawn&&!Z.list.some(o=>o.state!=='dead')&&!Z.breakUntil){Z.breakUntil=now+4000;emit('cleared',{wave:Z.wave})}
    if(Z.breakUntil&&now>Z.breakUntil){Z.breakUntil=0;startWave()}
  }
  for(let i=Z.list.length-1;i>=0;i--){
    const o=Z.list[i],g=o.g,u=g.userData,t=now/1000;
    if(o.state==='dead'){const k=Math.min(1,(now-o.t0)/550);u.body.rotation.x=-k*1.45;u.body.position.z=-k*.25;g.position.y=-EYE-Math.max(0,(now-o.t0-2200)/1000)*.6;
      if(now-o.t0>3500){world.remove(g);Z.list.splice(i,1)}continue}
    const to=player.clone().sub(g.position);to.y=0;const dist=to.length();
    g.rotation.y=Math.atan2(to.x,to.z);
    o.flinch=Math.max(0,o.flinch-dt*4);
    if(dist>1.05){o.state='walk';g.position.addScaledVector(to.normalize(),o.speed*dt*(1-o.flinch*.8));o.phase+=dt*o.speed*5.5;
      const s=Math.sin(o.phase);u.legs[0].rotation.x=s*.55;u.legs[1].rotation.x=-s*.55;u.arms[0].rotation.x=-1.35+s*.18;u.arms[1].rotation.x=-1.35-s*.18;
      u.body.position.y=.86+Math.abs(Math.cos(o.phase))*.04;u.body.rotation.z=Math.sin(o.phase*.5)*.07}
    else{o.state='attack';u.legs[0].rotation.x=u.legs[1].rotation.x=0;const a=Math.max(0,Math.sin((now-o.atk)/1100*Math.PI*2));u.arms[0].rotation.x=u.arms[1].rotation.x=-1.6+a*.9;
      if(now-o.atk>1100){o.atk=now;emit('attack',{dmg:10+Z.wave*2})}}
    u.body.rotation.x=.18-o.flinch*.6;u.headG.rotation.z=Math.sin(t*1.7+o.id)*.25;u.headG.rotation.x=Math.sin(t*1.1+o.id)*.15;
    if(now>o.groan&&dist<9){o.groan=now+3500+Math.random()*5000;emit('groan',{dist})}
  }
}
// shoot along the centre of the screen
export function zombieShoot(dmg){
  if(!Z.list.length||!wcam)return null;wcam.position.copy(player);wcam.updateMatrixWorld();ray.setFromCamera(new THREE.Vector2(0,0),wcam);
  const alive=Z.list.filter(o=>o.state!=='dead');const hits=ray.intersectObjects(alive.map(o=>o.g),true).filter(h=>!(h.object.geometry&&h.object.geometry.type==='CircleGeometry'));if(!hits.length)return null;
  const h=hits[0],o=alive.find(z=>z.id===h.object.userData.zid);if(!o)return null;
  const head=!!h.object.userData.head,d=dmg*(head?2:1);o.hp-=d;o.flinch=1;
  const blood=new THREE.Sprite(new THREE.SpriteMaterial({color:0x8a0000,transparent:true,opacity:.9,depthWrite:false}));blood.position.copy(h.point);blood.scale.setScalar(.12);world.add(blood);
  const t0=performance.now();(function fade(){const k=(performance.now()-t0)/400;if(k>=1){world.remove(blood);return}blood.scale.setScalar(.12+k*.25);blood.material.opacity=.9*(1-k);requestAnimationFrame(fade)})();
  let kill=false;if(o.hp<=0){o.state='dead';o.t0=performance.now();Z.kills++;kill=true}
  return{hit:true,head,kill,dmg:d};
}
// where are the zombies that are close but off-screen
export function zombieMarkers(){
  if(!wcam)return[];const f=fwd(),out=[];
  for(const o of Z.list){if(o.state==='dead')continue;const to=o.g.position.clone().sub(player);to.y=0;const dist=to.length();
    const v=o.g.position.clone();v.y+=1.2;v.project(wcam);const on=v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1;
    out.push({dist,on,side:Math.sign(f.x*to.z-f.z*to.x)||1})}
  return out;
}
