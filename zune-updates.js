import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const URL="https://sbgppsuvajxvphuuzgbh.supabase.co";
const KEY="sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const STORAGE="sb-sbgppsuvajxvphuuzgbh-auth-token";
const storage={getItem:k=>localStorage.getItem(k)??sessionStorage.getItem(k),setItem:(k,v)=>(sessionStorage.getItem(k)&&!localStorage.getItem(k)?sessionStorage:localStorage).setItem(k,v),removeItem:k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)}};
const sb=createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,storage}});
const $=s=>document.querySelector(s);
const categories=["orders","payments","delivery","account","security","seller","admin","music","promotions","support","system"];
const labels={orders:"Oda",payments:"Malipo",delivery:"Usafirishaji",account:"Akaunti",security:"Usalama",seller:"Seller Portal",admin:"Taarifa za ZUNE",music:"ZUNE Music",promotions:"Ofa na matangazo",support:"Msaada",system:"Mfumo"};
let me=null,items=[],filter="all",prefs={categories:{},in_app:true},channel=null;
const security=n=>n.category==="security"||n.priority==="security";
function enabled(n){return security(n)||prefs.in_app!==false&&prefs.categories?.[n.category]!==false}
function safePath(path){return typeof path==="string"&&path.startsWith("/")&&!path.startsWith("//")&&!path.includes("\\")?path:"/smart-chat/home.html"}
function time(v){const d=new Date(v);return Number.isNaN(+d)?"":d.toLocaleString(document.documentElement.lang==="en"?"en":"sw",{dateStyle:"medium",timeStyle:"short"})}
function render(){
 const visible=items.filter(n=>enabled(n)&&(filter==="all"||filter==="unread"&&!n.read_at||filter==="important"&&n.priority!=="normal"));
 $("#zu-count").textContent=items.filter(n=>enabled(n)&&!n.read_at).length+" hazijasomwa";
 const host=$("#zu-list");host.replaceChildren();
 if(!visible.length){const e=document.createElement("div");e.className="zu-empty";e.textContent="Hakuna taarifa katika kundi hili kwa sasa.";host.append(e);return}
 for(const n of visible){
  const card=document.createElement("article");card.className="zu-item"+(!n.read_at?" unread":"");
  const icon=document.createElement("div");icon.className="zu-icon";icon.textContent=({orders:"🛍️",payments:"💳",delivery:"🚚",account:"👤",security:"🛡️",seller:"🏪",admin:"⚙️",music:"♫",promotions:"％",support:"💬"})[n.category]||"✦";
  const main=document.createElement("div");main.className="zu-main";
  const line=document.createElement("div");line.className="zu-line";
  const title=document.createElement("div");title.className="zu-title";title.textContent=document.documentElement.lang==="en"?n.title_en:n.title_sw;
  const date=document.createElement("time");date.className="zu-time";date.textContent=time(n.created_at);
  line.append(title,date);
  const body=document.createElement("p");body.className="zu-body";body.textContent=document.documentElement.lang==="en"?n.body_en:n.body_sw;
  const foot=document.createElement("div");foot.className="zu-foot";
  if(n.action_path){const a=document.createElement("a");a.href=safePath(n.action_path);a.textContent="Fungua";a.addEventListener("click",()=>markRead(n));foot.append(a)}
  if(!n.read_at){const b=document.createElement("button");b.textContent="Weka imesomwa";b.addEventListener("click",()=>markRead(n));foot.append(b)}
  main.append(line,body,foot);card.append(icon,main);host.append(card);
 }
}
async function markRead(n){const {error}=await sb.from("zune_system_notifications").update({read_at:new Date().toISOString()}).eq("id",n.id).eq("recipient_id",me);if(error){showError("Imeshindikana kusasisha taarifa.");return}n.read_at=new Date().toISOString();render()}
function showError(v){$("#zu-error").textContent=v;$("#zu-error").classList.remove("zu-hidden")}
async function loadPrefs(){const {data,error}=await sb.from("notification_preferences").select("preferences").eq("user_id",me).maybeSingle();if(error)throw error;prefs={categories:{},in_app:true,...(data?.preferences||{})};$("#zu-in-app").checked=prefs.in_app!==false;$("#zu-category-prefs").replaceChildren();for(const c of categories){const row=document.createElement("label");row.className="zu-pref";const name=document.createElement("span");name.textContent=labels[c];const input=document.createElement("input");input.type="checkbox";input.checked=prefs.categories?.[c]!==false;input.dataset.category=c;row.append(name,input);$("#zu-category-prefs").append(row)}}
async function load(){const {data,error}=await sb.from("zune_system_notifications").select("id,source_app,event_type,category,priority,title_sw,body_sw,title_en,body_en,action_path,created_at,read_at").eq("recipient_id",me).order("created_at",{ascending:false}).limit(200);if(error)throw error;items=data||[];render()}
const {data:{session}}=await sb.auth.getSession();if(!session){location.replace("./index.html");throw new Error("Sign in required")}me=session.user.id;
try{await loadPrefs();await load()}catch(e){showError("ZUNE Updates bado hazijawezeshwa kwenye server hii. Tafadhali jaribu tena baada ya integration deployment.");console.error(e)}
$("#zu-settings-toggle").addEventListener("click",()=>{const panel=$("#zu-settings");panel.classList.toggle("zu-hidden");$("#zu-settings-toggle").setAttribute("aria-expanded",String(!panel.classList.contains("zu-hidden")))});
$("#zu-save-prefs").addEventListener("click",async()=>{const next={...prefs,in_app:$("#zu-in-app").checked,categories:Object.fromEntries([...document.querySelectorAll("[data-category]")].map(x=>[x.dataset.category,x.checked]))};$("#zu-pref-status").textContent="Inahifadhi…";const {error}=await sb.from("notification_preferences").upsert({user_id:me,preferences:next,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error){$("#zu-pref-status").textContent="Imeshindikana kuhifadhi.";return}prefs=next;$("#zu-pref-status").textContent="Mapendeleo yamehifadhiwa.";render()});
document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));render()}));
try{channel=sb.channel("zune-system-updates:"+me).on("postgres_changes",{event:"*",schema:"public",table:"zune_system_notifications",filter:"recipient_id=eq."+me},payload=>{if(payload.eventType==="INSERT"){items.unshift(payload.new)}else if(payload.eventType==="UPDATE"){const index=items.findIndex(item=>item.id===payload.new.id);if(index>=0)items[index]=payload.new}render()}).subscribe()}catch(e){console.warn("ZUNE updates realtime unavailable",e)}
window.addEventListener("beforeunload",()=>{if(channel)sb.removeChannel(channel)});
