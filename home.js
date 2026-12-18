import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
const AUTH_STORAGE_KEY="sb-sbgppsuvajxvphuuzgbh-auth-token";
const authStorage={
  getItem(key){return localStorage.getItem(key)??sessionStorage.getItem(key);},
  setItem(key,value){const target=sessionStorage.getItem(key)&&!localStorage.getItem(key)?sessionStorage:localStorage;target.setItem(key,value);},
  removeItem(key){localStorage.removeItem(key);sessionStorage.removeItem(key);}
};
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:authStorage}});
const $=s=>document.querySelector(s);let conversations=[],filter="all",searchTerm="",searchTimer=null;
const {data:{session}}=await sb.auth.getSession();if(!session){location.replace("./index.html");throw new Error("No session");}const me=session.user.id;
document.querySelectorAll(".nav-item").forEach(a=>a.classList.toggle("active",a.dataset.tab===document.body.dataset.tab));

const {data:myProfile}=await sb.from("public_profiles").select("display_name,avatar_url,avatar_path").eq("id",me).maybeSingle();if(myProfile?.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(myProfile.avatar_path,3600);if(avatar)myProfile.avatar_url=avatar.signedUrl;}
$("#welcome-user").textContent=myProfile?.display_name?("Habari, "+myProfile.display_name):"Karibu SmartChat";
const profileButton=$("#profile-button");
const profileInitial=esc((myProfile?.display_name||"S").trim().slice(0,1).toUpperCase());
profileButton.innerHTML=myProfile?.avatar_url
  ? '<img src="'+esc(myProfile.avatar_url)+'" alt="Picha ya wasifu">'
  : '<span class="profile-button-initial">'+profileInitial+'</span>';
profileButton.setAttribute("aria-label",myProfile?.display_name?("Wasifu wa "+myProfile.display_name):"Wasifu");
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function initials(s){return esc((s||"?").trim().slice(0,1).toUpperCase());}
function time(v){if(!v)return "";const d=new Date(v),now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString([],{day:"numeric",month:"short"});}
function avatar(p){return p?.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':initials(p?.display_name||p?.username);}
async function loadChats(){const {data:members,error}=await sb.from("conversation_members").select("conversation_id").eq("user_id",me).is("archived_at",null);if(error)throw error;const ids=[...new Set((members||[]).map(x=>x.conversation_id))];if(!ids.length){conversations=[];render();return;}const {data:rows,error:e}=await sb.from("conversations").select("id,type,title,photo_url,last_message_at").in("id",ids).order("last_message_at",{ascending:false,nullsFirst:false});if(e)throw e;const {data:roster,error:re}=await sb.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids);if(re)throw re;const otherIds=[...new Set((roster||[]).filter(x=>x.user_id!==me).map(x=>x.user_id))];let people={};if(otherIds.length){const {data:p,error:pe}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,is_online,last_seen_at").in("id",otherIds);if(pe)throw pe;for(const x of (p||[])){if(x.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(x.avatar_path,3600);if(avatar)x.avatar_url=avatar.signedUrl;}people[x.id]=x;}}const {data:msgs,error:meErr}=await sb.from("messages").select("id,conversation_id,sender_id,body,message_type,created_at").in("conversation_id",ids).is("deleted_at",null).order("created_at",{ascending:false}).limit(100);if(meErr)throw meErr;const last={},incoming=(msgs||[]).filter(m=>m.sender_id!==me).map(m=>m.id),readIds=new Set();if(incoming.length){const{data:receipts,error:receiptError}=await sb.from("message_receipts").select("message_id,read_at").eq("user_id",me).in("message_id",incoming);if(receiptError)throw receiptError;(receipts||[]).filter(r=>r.read_at).forEach(r=>readIds.add(r.message_id));}(msgs||[]).forEach(m=>{if(!last[m.conversation_id])last[m.conversation_id]=m;});const unreadByConversation={};(msgs||[]).forEach(m=>{if(m.sender_id!==me&&!readIds.has(m.id))unreadByConversation[m.conversation_id]=(unreadByConversation[m.conversation_id]||0)+1;});conversations=(rows||[]).map(c=>{const other=(roster||[]).filter(x=>x.conversation_id===c.id&&x.user_id!==me).map(x=>people[x.user_id]).find(Boolean);return{...c,person:other,last:last[c.id]||null,unreadCount:unreadByConversation[c.id]||0};});render();}
function render(){
 let items=conversations.filter(c=>{
  const name=(c.type==="group"?c.title:c.person?.display_name)||c.person?.username||"Mazungumzo";
  const match=(name+" "+(c.last?.body||"")).toLowerCase().includes(searchTerm);
  if(!match)return false;
  if(filter==="unread")return c.unreadCount>0;
  if(filter==="groups")return c.type==="group";
  return true;
 });
 if(!items.length){
  const title=searchTerm?"Hakuna matokeo":filter==="unread"?"Hakuna ujumbe ambao haujasomwa":filter==="groups"?"Bado hakuna vikundi":"Karibu kwenye SmartChat";
  const description=searchTerm?"Jaribu jina jingine au ujumbe tofauti.":filter==="unread"?"Ujumbe mpya usiofunguliwa utaonekana hapa.":filter==="groups"?"Vikundi vyako vitaonekana hapa.":"Hujaanza mazungumzo bado. Tafuta mtu na utume ujumbe wako wa kwanza.";
  const action=filter==="groups"?'<button class="primary-button" id="empty-groups">Tengeneza kikundi <b>→</b></button>':(filter==="all"&&!searchTerm?'<button class="primary-button" id="empty-new">Anza chat <b>→</b></button>':"");
  $("#home-content").innerHTML='<div class="empty-chat"><div class="empty-chat-icon">✉</div><h2>'+title+'</h2><p>'+description+'</p>'+action+'</div>';
  $("#empty-new")?.addEventListener("click",openPeople);
  $("#empty-groups")?.addEventListener("click",()=>location.href="./communities.html");return;
 }
 $("#home-content").innerHTML=items.map(c=>{
  const p=c.person,name=c.type==="group"?(c.title||"Kikundi"):(p?.display_name||p?.username||"Mtumiaji wa SmartChat");
  const preview=c.last?(c.last.message_type==="text"?c.last.body||"Ujumbe":({image:"📷 Picha",video:"🎥 Video",audio:"🎤 Sauti",file:"📎 Faili"}[c.last.message_type]||"Ujumbe")):"Anza mazungumzo";
  const unread=c.unreadCount||0;
  return '<button class="chat-row" data-id="'+c.id+'"><span class="chat-avatar">'+(c.type==="group"?"♧":avatar(p))+'</span><span class="chat-info"><strong>'+esc(name)+'</strong><small>'+esc(preview)+'</small></span><span class="chat-meta"><span class="chat-time">'+time(c.last?.created_at||c.last_message_at)+'</span>'+(unread?'<span class="unread-badge" aria-label="Ujumbe '+unread+' haujasomwa">'+(unread>99?"99+":unread)+'</span>':"")+'</span></button>';
 }).join("");
 document.querySelectorAll(".chat-row").forEach(b=>b.addEventListener("click",()=>location.href="./chat.html?id="+encodeURIComponent(b.dataset.id)));
}
function openPeople(){$("#people-modal").classList.remove("hidden");$("#people-search").value="";$("#people-results").innerHTML='<p class="search-prompt">Andika jina au username kutafuta watu.</p>';setTimeout(()=>$("#people-search").focus(),80);}
$("#new-chat").addEventListener("click",openPeople);$("#close-people").addEventListener("click",()=>$("#people-modal").classList.add("hidden"));$("#people-modal").addEventListener("click",e=>{if(e.target.id==="people-modal")$("#people-modal").classList.add("hidden");});
async function findPeople(q){if(q.length<2){$("#people-results").innerHTML='<p class="search-prompt">Andika angalau herufi 2.</p>';return;}$("#people-results").innerHTML='<p class="search-prompt">Inatafuta…</p>';const term=q.replace(/[,%]/g," ").trim();const {data,error}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,about,is_online").neq("id",me).or("display_name.ilike.%"+term+"%,username.ilike.%"+term+"%").limit(25);if(error){$("#people-results").innerHTML='<p class="search-prompt">Imeshindikana kutafuta: '+esc(error.message)+'</p>';return;}if(!data?.length){$("#people-results").innerHTML='<p class="search-prompt">Hakuna mtu aliyepatikana.</p>';return;}for(const person of data){if(person.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(person.avatar_path,3600);if(avatar)person.avatar_url=avatar.signedUrl;}}$("#people-results").innerHTML=data.map(p=>'<button class="person-result" data-user="'+p.id+'"><span class="chat-avatar">'+avatar(p)+'</span><span class="chat-info"><strong>'+esc(p.display_name||"SmartChat user")+'</strong><small>@'+esc(p.username||"username haijawekwa")+'</small></span><span class="online-dot '+(p.is_online?"online":"")+'"></span></button>').join("");document.querySelectorAll(".person-result").forEach(b=>b.addEventListener("click",()=>createDirect(b.dataset.user)));}
$("#people-search").addEventListener("input",e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>findPeople(e.target.value.trim()),300);});
async function createDirect(other){const results=document.querySelectorAll(".person-result");results.forEach(b=>b.disabled=true);try{const {data:mine,error}=await sb.from("conversation_members").select("conversation_id").eq("user_id",me);if(error)throw error;const ids=(mine||[]).map(x=>x.conversation_id);if(ids.length){const {data:theirs,error:e}=await sb.from("conversation_members").select("conversation_id").eq("user_id",other).in("conversation_id",ids);if(e)throw e;const common=(theirs||[]).map(x=>x.conversation_id);if(common.length){const {data:existing,error:ce}=await sb.from("conversations").select("id,type").in("id",common).eq("type","direct").limit(1).maybeSingle();if(ce)throw ce;if(existing){location.href="./chat.html?id="+existing.id;return;}}}const {data:cId,error:rpcError}=await sb.rpc("create_direct_conversation",{p_other_user:other});
if(rpcError)throw new Error("Imeshindikana kuunda mazungumzo: "+rpcError.message);
if(!cId)throw new Error("Database haikurudisha kitambulisho cha mazungumzo.");
location.href="./chat.html?id="+cId;}catch(e){$("#people-results").insertAdjacentHTML("afterbegin",'<p class="inline-error">'+esc(e.message)+'</p>');results.forEach(b=>b.disabled=false);}}
$("#search").addEventListener("input",e=>{searchTerm=e.target.value.toLowerCase().trim();render();});
document.querySelectorAll(".filter-chip").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".filter-chip").forEach(x=>x.classList.toggle("active",x===b));filter=b.dataset.filter;render();}));
$("#profile-button").addEventListener("click",()=>location.href="./profile.html");
const channel=sb.channel("smartchat-home-"+me).on("postgres_changes",{event:"*",schema:"public",table:"messages"},()=>loadChats()).on("postgres_changes",{event:"*",schema:"public",table:"conversations"},()=>loadChats()).subscribe();
try{await loadChats();}catch(e){$("#home-content").innerHTML='<div class="empty-chat"><h2>Imeshindikana kupakia ujumbe</h2><p>'+esc(e.message)+'</p><button class="primary-button" onclick="location.reload()">Jaribu tena</button></div>';}
