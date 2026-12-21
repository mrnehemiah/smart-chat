import * as THREE from "https://esm.sh/three@0.160.0";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.49.1";
const db=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy");
const $=id=>document.getElementById(id),say=m=>{$("avatar-message").textContent=m};
const defaults={face:"oval",hair:"fade",eyes:"natural",mouth:"smile",glasses:"none",beard:"none",body:"average",outfit:"tee",shoes:"sneakers",skin:"#70412f",haircolor:"#211a18",clothes:"#087f68",bg:"mint"};
const s={...defaults};let user=null,savedPath=null,scene,camera,renderer,avatar,dragging=false,lastX=0,rotation=0,raf=0;
const mat=(color,roughness=.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function mesh(geometry,material,parent,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function sphere(parent,material,x,y,z,sx,sy,sz){return mesh(new THREE.SphereGeometry(1,32,24),material,parent,x,y,z,sx,sy,sz)}
function capsule(parent,material,x,y,z,r,len,sx=1){return mesh(new THREE.CapsuleGeometry(r,len,6,12),material,parent,x,y,z,sx,1,1)}
function tube(parent,points,material,r=.018){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));return mesh(new THREE.TubeGeometry(curve,24,r,8,false),material,parent,0,0,0)}
const palettes={mint:0xdff8ec,sky:0xe2f1ff,sunset:0xffe4cf,lavender:0xeee7ff,dark:0x31445b};
function init3D(){
 const host=$("avatar-preview");scene=new THREE.Scene();scene.background=new THREE.Color(palettes[s.bg]);
 camera=new THREE.PerspectiveCamera(32,1,.1,100);camera.position.set(0,2.55,9.4);camera.lookAt(0,2.35,0);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(palettes[s.bg],1);host.innerHTML="";host.appendChild(renderer.domElement);renderer.domElement.style.width="100%";renderer.domElement.style.height="100%";renderer.domElement.style.display="block";
 scene.add(new THREE.HemisphereLight(0xffffff,0x758397,2.1));const key=new THREE.DirectionalLight(0xffffff,3.0);key.position.set(-3,7,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);const rim=new THREE.DirectionalLight(0x8bd9d0,1.5);rim.position.set(4,4,-4);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(2.4,64),new THREE.MeshStandardMaterial({color:palettes[s.bg],roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=.03;floor.position.z=-.1;floor.receiveShadow=true;scene.add(floor);
 avatar=new THREE.Group();scene.add(avatar);buildAvatar();resize();window.addEventListener("resize",resize);
 const el=renderer.domElement;el.style.touchAction="pan-y";el.addEventListener("pointerdown",e=>{dragging=true;lastX=e.clientX;el.setPointerCapture(e.pointerId)});el.addEventListener("pointermove",e=>{if(!dragging)return;rotation+=(e.clientX-lastX)*.012;lastX=e.clientX;avatar.rotation.y=rotation});el.addEventListener("pointerup",()=>dragging=false);el.addEventListener("pointercancel",()=>dragging=false);
 const tick=()=>{raf=requestAnimationFrame(tick);if(avatar&&!dragging)avatar.position.y=Math.sin(performance.now()*.0015)*.025;renderer.render(scene,camera)};tick();
}
function resize(){if(!renderer)return;const w=Math.max(1,$("avatar-preview").clientWidth),h=Math.max(1,$("avatar-preview").clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
function buildAvatar(){
 if(!avatar)return;while(avatar.children.length){const o=avatar.children.pop();o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}
 const skin=mat(s.skin),hair=mat(s.hair==="hijab"?"#354b61":s.haircolor),cloth=mat(s.clothes),dark=mat("#252b32"),white=mat("#fffdf8"),iris=mat("#49352b"),shoe=mat(s.shoes==="formal"?"#292d34":s.shoes==="boots"?"#514236":"#f4f6f7"),sole=mat("#c6cbd0");
 const broad=s.body==="broad"?1.2:s.body==="slim"?.82:1;
 const torso=capsule(avatar,cloth,0,1.68,0,.43,.72,broad);torso.scale.set(broad,1,.72);
 sphere(avatar,cloth,0,2.15,0,.49*broad,.34,.38);
 capsule(avatar,skin,0,2.45,0,.17,.25);
 const headScale=s.face==="round"?[.63,.67,.57]:s.face==="square"?[.64,.61,.57]:[.59,.68,.55];
 sphere(avatar,skin,0,3.22,0,...headScale);
 sphere(avatar,skin,-.59,3.18,0,.12,.18,.12);sphere(avatar,skin,.59,3.18,0,.12,.18,.12);
 // Hair cap and selectable styles
 if(s.hair!=="bald"){
   if(s.hair==="afro"){sphere(avatar,hair,0,3.72,-.015,.72,.62,.65);for(let i=0;i<17;i++){const a=i*Math.PI*2/17;sphere(avatar,hair,Math.cos(a)*.57,3.66+Math.sin(i*2)*.035,Math.sin(a)*.48,.18,.18,.18)}}
   else if(s.hair==="curly"){sphere(avatar,hair,0,3.69,-.04,.64,.48,.59);for(let i=0;i<13;i++){const a=i*Math.PI*2/13;sphere(avatar,hair,Math.cos(a)*.49,3.68+Math.sin(i*3)*.05,Math.sin(a)*.48,.16,.16,.16)}}
   else if(s.hair==="long"){sphere(avatar,hair,0,3.68,-.05,.63,.46,.59);sphere(avatar,hair,0,3.05,-.38,.59,.82,.22)}
   else if(s.hair==="hijab"){sphere(avatar,hair,0,3.34,-.08,.72,.88,.61);sphere(avatar,mat("#526b80"),0,3.48,.25,.61,.57,.36)}
   else {const cap=mesh(new THREE.SphereGeometry(1,32,20,0,Math.PI*2,0,Math.PI*.56),hair,avatar,0,3.42,-.015,.64,.55,.59);cap.rotation.z=-.05;sphere(avatar,hair,-.48,3.25,.02,.13,.22,.22)}
 }
 // Neckline and shirt detail
 if(s.outfit==="formal"){const lapel=mat("#f7f5ed");mesh(new THREE.ConeGeometry(.16,.42,3),lapel,avatar,-.12,2.05,.34,.65,1,.2).rotation.z=.3;mesh(new THREE.ConeGeometry(.16,.42,3),lapel,avatar,.12,2.05,.34,.65,1,.2).rotation.z=-.3}
 if(s.outfit==="hoodie"){sphere(avatar,cloth,0,2.26,-.08,.32,.24,.3)}
 // arms, hands, legs and shoes
 for(const side of [-1,1]){
  const arm=capsule(avatar, s.outfit==="jacket"?cloth:cloth,side*.55,1.77,0,.14,.55);arm.rotation.z=side*-.16;
  sphere(avatar,skin,side*.57,1.32,.02,.14,.16,.14);
  capsule(avatar,dark,side*.23,.72,0,.16,.63,.92);
  sphere(avatar,shoe,side*.23,.22,.13,.2,.13,.34);
  sphere(avatar,sole,side*.23,.13,.13,.21,.055,.35);
 }
 // Eyes, brows, nose, smile
 const eyeY=3.28;
 for(const x of [-.22,.22]){
  sphere(avatar,white,x,eyeY,.505,s.eyes==="wide"?.105:.083,s.eyes==="wide"?.12:.085,.045);
  sphere(avatar,iris,x,eyeY,.548,.045,.052,.025);
  sphere(avatar,dark,x,eyeY,.568,.022,.03,.014);
  const brow=tube(avatar,[[x-.095,eyeY+.15,.52],[x,eyeY+.19,.55],[x+.095,eyeY+.15,.52]],hair,s.beard==="none"?.018:.023);
  if(s.eyes==="smile"){sphere(avatar,skin,x,eyeY-.025,.55,.085,.025,.018)}
 }
 sphere(avatar,skin,0,3.12,.55,.09,.14,.09);
 const mouthMat=mat("#713c3a");if(s.mouth==="neutral")tube(avatar,[[-.12,2.99,.535],[0,2.985,.57],[.12,2.99,.535]],mouthMat,.018);else if(s.mouth==="grin"){sphere(avatar,white,0,2.98,.53,.14,.07,.025);tube(avatar,[[-.15,3.02,.53],[0,2.88,.56],[.15,3.02,.53]],mouthMat,.018)}else tube(avatar,[[-.13,3.0,.54],[0,2.94,.57],[.13,3.0,.54]],mouthMat,.022);
 // Glass frames
 if(s.glasses!=="none"){const frame=mat("#263744",.35,.25);for(const x of [-.22,.22]){const ring=mesh(new THREE.TorusGeometry(s.glasses==="round"?.115:.12,.018,8,32),frame,avatar,x,eyeY,.57,1,s.glasses==="round"?1:.78,1)}tube(avatar,[[-.1,eyeY,.57],[0,eyeY+.015,.59],[.1,eyeY,.57]],frame,.014)}
 // facial hair
 if(s.beard==="moustache"||s.beard==="short"||s.beard==="full"){sphere(avatar,hair,0,3.0,.49,.2,.055,.07)}
 if(s.beard==="short"||s.beard==="full"){sphere(avatar,hair,0,2.83,.43,.39,s.beard==="full"?.22:.13,.15)}
}
function update(){if(scene)scene.background=new THREE.Color(palettes[s.bg]);if(renderer)renderer.setClearColor(palettes[s.bg],1);buildAvatar();if(renderer)renderer.render(scene,camera)}
["face","hair","eyes","mouth","glasses","beard","body","outfit","shoes","bg"].forEach(k=>$("avatar-"+k).addEventListener("change",e=>{s[k]=e.target.value;update()}));
[["skin-colors","skin","skin"],["hair-colors","haircolor","haircolor"],["outfit-colors","outfit","clothes"]].forEach(([id,attr,key])=>$(id).addEventListener("click",e=>{const b=e.target.closest("[data-"+attr+"]");if(!b)return;s[key]=b.dataset[attr];$(id).querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));update()}));
$("avatar-reset").addEventListener("click",()=>{Object.assign(s,defaults);["face","hair","eyes","mouth","glasses","beard","body","outfit","shoes","bg"].forEach(k=>$("avatar-"+k).value=s[k]);[["skin-colors","skin","skin"],["hair-colors","haircolor","haircolor"],["outfit-colors","outfit","clothes"]].forEach(([id,a,k])=>$(id).querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[a]===s[k]))));rotation=0;if(avatar)avatar.rotation.y=0;update();say("Muonekano umerejeshwa.")});
async function init(){try{const{data:{session},error}=await db.auth.getSession();if(error)throw error;if(!session){say("Ingia kwenye akaunti ili kuhifadhi Avatar.");return}user=session.user;const{data,error:e}=await db.from("profiles").select("id,display_name,avatar_path").eq("id",user.id).maybeSingle();if(e)throw e;if(!data)throw Error("Wasifu haupatikani.");savedPath=data.avatar_path||null;$("avatar-display-name").textContent=(data.display_name||"My Avatar")+"'s Avatar";if(savedPath)say("Avatar ya akaunti imepatikana. Unaweza kuibadilisha.")}catch(e){say("Avatar ya 3D iko tayari. "+e.message)}}
function canvasBlob(){return new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b?resolve(b):reject(Error("Imeshindikana kutengeneza picha ya Avatar.")),"image/png"))}
$("avatar-save").addEventListener("click",async()=>{if(!user){say("Ingia kwanza ili kuhifadhi.");return}const b=$("avatar-save");b.disabled=true;b.textContent="Inahifadhi…";try{renderer.render(scene,camera);const path=user.id+"/profile/avatar-"+Date.now()+".png";const{error}=await db.storage.from("chat-media").upload(path,await canvasBlob(),{contentType:"image/png",upsert:true});if(error)throw error;const{error:e}=await db.from("profiles").update({avatar_path:path,avatar_url:null}).eq("id",user.id);if(e)throw e;savedPath=path;say("Avatar ya 3D imehifadhiwa kwenye akaunti yako.")}catch(e){say("Imeshindikana kuhifadhi: "+e.message)}finally{b.disabled=false;b.textContent="Hifadhi Avatar"}});
$("avatar-use-profile").addEventListener("click",async()=>{if(!user){say("Ingia kwenye akaunti kwanza.");return}if(!savedPath){say("Hifadhi Avatar kwanza.");return}try{const{error}=await db.from("profiles").update({avatar_path:savedPath,avatar_url:null}).eq("id",user.id);if(error)throw error;say("Avatar imewekwa kama Profile Picture.")}catch(e){say("Imeshindikana: "+e.message)}});
$("avatar-open-profile").addEventListener("click",()=>location.href="./profile.html");
try{init3D();}catch(e){say("Kifaa au kivinjari hakijaweza kuanzisha 3D: "+e.message)}
drawPlaceholder();
function drawPlaceholder(){if(!$("avatar-preview").querySelector("canvas"))$("avatar-preview").textContent="Inapakia Avatar ya 3D…"}
init();