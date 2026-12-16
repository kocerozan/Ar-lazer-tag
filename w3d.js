// First-person 3D weapon layer (Three.js). Models: "Weapons Pack Lowpoly Pro" by 00amza, CC BY 4.0.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const POSE={ // pivot position, aim position, yaw toward centre
  rifle:{p:[.2,-.2,-.5],a:[.0,-.13,-.42],yaw:.05},
  smg:{p:[.17,-.17,-.42],a:[.0,-.11,-.36],yaw:.06},
  pistol:{p:[.13,-.13,-.36],a:[.0,-.085,-.33],yaw:.07}};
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
function resize(){if(!R)return;const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w>h?50:62;cam.updateProjectionMatrix()}
export async function load(file){
  if(cache[file])return cache[file];
  const g=await loader.loadAsync(file);const o=g.scene;
  o.traverse(n=>{if(n.isMesh){n.frustumCulled=false;const m=n.material;if(m){m.envMapIntensity=.9;if(m.metalness!==undefined&&m.metalness<.3)m.metalness=.35;if(m.roughness!==undefined)m.roughness=Math.min(m.roughness,.7)}}});
  const b=new THREE.Box3().setFromObject(o),c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());
  o.position.sub(c);const wrap=new THREE.Group();wrap.add(o);
  return cache[file]={obj:wrap,size:s};
}
export async function equip(file,kind){
  const m=await load(file);if(cur)holder.remove(cur.obj);cur={...m,kind,pose:POSE[kind]||POSE.rifle};holder.add(m.obj);
  const s=m.size,hx=s.x/2;
  // muzzle sits at the -X end, a little above centre; ejection on the right side
  const my=kind==='pistol'?s.y*.33:kind==='smg'?s.y*.3:s.y*.22;
  muzzleObj.position.set(-hx-.01,my,0);flash.position.copy(muzzleObj.position).add(new THREE.Vector3(-.03,0,0));flashLight.position.copy(muzzleObj.position);
  ejectObj.position.set(kind==='pistol'?-s.x*.1:s.x*.02,kind==='pistol'?s.y*.42:s.y*.2,s.z*.6);
  magObj.position.set(kind==='pistol'?s.x*.25:-s.x*.05,-s.y*.45,0);
  for(const x of[flash,flashLight,muzzleObj,ejectObj,magObj])m.obj.add(x);
  flash.scale.setScalar(kind==='pistol'?.12:.18);
}
export function show(v){if(canvas)canvas.style.display=v?'':'none'}
export function kick(power=1){st.recoil=Math.min(1.4,st.recoil+power);flash.visible=true;flash.material.rotation=Math.random()*6.28;const k=.8+Math.random()*.5;flash.scale.multiplyScalar(k);flashLight.intensity=6;setTimeout(()=>{flash.visible=false;flash.scale.divideScalar(k);flashLight.intensity=0},45)}
export function reload(ms){st.rel=0;st.relDur=ms;st.relT0=performance.now()}
export function swap(to,ms){st.swFrom=st.sw;st.swTo=to;st.swT=performance.now();st.swDur=ms}
export function setAim(on){st.aimTo=on?1:0}
function proj(o){if(!cur)return[innerWidth*.7,innerHeight*.8];const v=new THREE.Vector3();o.getWorldPosition(v);v.project(cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}
export const muzzle=()=>proj(muzzleObj),eject=()=>proj(ejectObj),magPos=()=>proj(magObj);
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
let last=performance.now();
export function frame(){
  if(!ready||!cur||canvas.style.display==='none')return;
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000,P=cur.pose;
  st.recoil*=Math.exp(-dt*12);st.aim+=(st.aimTo-st.aim)*Math.min(1,dt*10);
  let e=0;if(st.rel>=0){st.rel=(now-st.relT0)/st.relDur;if(st.rel>=1)st.rel=-1;else{const p=st.rel;e=p<.18?ease(p/.18):p>.8?ease((1-p)/.2):1}}
  let sw=st.swTo;if(st.swDur){const q=Math.min(1,(now-st.swT)/st.swDur);sw=st.swFrom+(st.swTo-st.swFrom)*ease(q);st.sw=sw}
  const a=st.aim,bob=1-a*.8;
  pivot.position.set(P.p[0]+(P.a[0]-P.p[0])*a+Math.sin(t*1.3)*.004*bob-.05*e,P.p[1]+(P.a[1]-P.p[1])*a+Math.sin(t*2.6)*.003*bob-.07*e-.45*sw,P.p[2]+(P.a[2]-P.p[2])*a+.045*st.recoil);
  pivot.rotation.set(.11*st.recoil+.25*e-.7*sw+Math.sin(now*.05)*.004*st.recoil,P.yaw*(1-a)+.15*e,-.55*e+Math.sin(t*1.1)*.006*bob);
  R.render(scene,cam);
}
export function thumbs(files,w=240,h=96){
  const r=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(w,h,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.outputColorSpace=THREE.SRGBColorSpace;
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xffffff,0x555555,1.6));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(1,2,3);sc.add(d);
  const pm=new THREE.PMREMGenerator(r);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  return Promise.all(files.map(async f=>{const m=await load(f);const o=m.obj.clone(true);const k=1.8/Math.max(m.size.x,m.size.y*2.5);o.scale.setScalar(k);o.rotation.y=Math.PI;sc.add(o);
    const c=new THREE.OrthographicCamera(-1,1,h/w,-h/w,-10,10);c.position.z=5;r.render(sc,c);const url=r.domElement.toDataURL();sc.remove(o);return url}));
}
