import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const SUPABASE_URL="https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY="sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const FUNCTION_URL=SUPABASE_URL+"/functions/v1/linked-device-pair";
const sb=createClient(SUPABASE_URL,SUPABASE_KEY);
const $=s=>document.querySelector(s);
let timer=null,deadline=0,activeId=null,secretHash=null,starting=false;
const setStatus=(message,type="")=>{$("#pair-status").textContent=message;$("#pair-status").className="status "+type;};
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
async function digest(value){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));}
async function request(payload){const response=await fetch(FUNCTION_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY},body:JSON.stringify(payload)});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||data.message||"Pairing service request failed.");return data;}
function deviceInfo(){const ua=navigator.userAgent||"",platform=navigator.userAgentData?.platform||navigator.platform||"Unknown";const tablet=/iPad|Tablet|PlayBook|Silk/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);let browser="Web browser";if(/Edg\//.test(ua))browser="Edge";else if(/Firefox\//.test(ua))browser="Firefox";else if(/Chrome\//.test(ua))browser="Chrome";else if(/Safari\//.test(ua))browser="Safari";const os=/Windows/i.test(platform)?"Windows":/Mac/i.test(platform)?"macOS":/Android/i.test(ua)?"Android":/iPhone|iPad/i.test(ua)?"iOS":/Linux/i.test(platform)?"Linux":platform;return{device_name:(tablet?"Tablet":"Desktop")+" · "+browser,device_type:tablet?"Tablet":"Desktop",browser,platform:os};}
function stop(){if(timer){clearInterval(timer);timer=null;}}
function showExpired(){stop();$("#pair-expiry").textContent="Code expired";$("#pair-qr").hidden=true;$("#qr-loading").hidden=false;$("#qr-loading").textContent="This code has expired. Create a new code.";$("#pair-code").textContent="••• •••";setStatus("Your previous request expired. Select New code to try again.","error");}
async function begin(){if(starting)return;starting=true;stop();activeId=null;$("#refresh").disabled=true;$("#qr-qr");$("#pair-qr").hidden=true;$("#qr-loading").hidden=false;$("#qr-loading").innerHTML='<div><div class="spinner"></div>Creating a secure QR code…</div>';$("#pair-code").textContent="••• •••";$("#pair-expiry").textContent="Preparing secure session…";setStatus("Keep this page open while you approve the request on your phone.");try{
 const {data}=await sb.auth.getSession();if(data.session){setStatus("This browser is already signed in. Sign out on this browser before linking it as a new device.","error");$("#qr-loading").textContent="This device already has an active session.";return;}
 const info=deviceInfo(),fingerprint=await digest(localStorage.getItem("smartchat-linked-device-id")||crypto.randomUUID());
 if(!localStorage.getItem("smartchat-linked-device-id"))localStorage.setItem("smartchat-linked-device-id",fingerprint);
 secretHash=hex(crypto.getRandomValues(new Uint8Array(32)));
 const started=await request({action:"start",...info,device_fingerprint_hash:fingerprint,pairing_secret_hash:secretHash});activeId=started.pair_id;
 $("#pair-code").textContent=started.code.slice(0,3)+" "+started.code.slice(3);
 const QRCode=await import("https://esm.sh/qrcode@1.5.4");
 await QRCode.toCanvas($("#pair-qr"),JSON.stringify({pair_id:started.pair_id,code:started.code}),{width:260,margin:2,color:{dark:"#17382e",light:"#ffffff"}});
 $("#qr-loading").hidden=true;$("#pair-qr").hidden=false;
 deadline=Date.now()+Math.min(60000,Number(started.expires_in||60)*1000);
 setStatus("Waiting for your primary phone to scan the QR code or enter the six-digit code.");
 timer=setInterval(async()=>{const remain=Math.max(0,Math.ceil((deadline-Date.now())/1000));$("#pair-expiry").textContent=remain?"Expires in "+remain+" seconds":"Code expired";if(!remain){showExpired();return;}try{const state=await request({action:"poll",pair_id:started.pair_id,code:started.code,pairing_secret_hash:secretHash});if(state.status==="approved"){stop();setStatus("Approved. Securing this device…");const done=await request({action:"complete",pair_id:started.pair_id,code:started.code,pairing_secret_hash:secretHash});const {error}=await sb.auth.setSession({access_token:done.access_token,refresh_token:done.refresh_token});if(error)throw error;localStorage.setItem("smartchat-linked-device-id",fingerprint);if(done.device_id)localStorage.setItem("smartchat-linked-device-record-id",done.device_id);setStatus("Device connected. Opening Smart Chat…","success");location.replace("./home.html");}else if(state.status==="expired"||state.status==="cancelled"){showExpired();}}catch(error){stop();setStatus(error.message,"error");}},1500);
 }catch(error){$("#qr-loading").hidden=false;$("#qr-loading").textContent="QR code could not be created.";$("#pair-expiry").textContent="Pairing unavailable";setStatus(error.message+" Check your connection and try New code.","error");}
 finally{starting=false;$("#refresh").disabled=false;}}
$("#refresh").addEventListener("click",begin);$("#cancel").addEventListener("click",()=>{stop();location.href="./index.html";});window.addEventListener("pagehide",stop);begin();
