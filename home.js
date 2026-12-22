import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
const AUTH_STORAGE_KEY="sb-sbgppsuvajxvphuuzgbh-auth-token";
const authStorage={
  getItem(key){return localStorage.getItem(key)??sessionStorage.getItem(key);},
  setItem(key,value){const target=sessionStorage.getItem(key)&&!localStorage.getItem(key)?sessionStorage:localStorage;target.setItem(key,value);},
  removeItem(key){localStorage.removeItem(key);sessionStorage.removeItem(key);}
};
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:authStorage}});
const $=s=>document.querySelector(s);let conversations=[],broadcastLists=[],filter="all",searchTerm="",searchTimer=null,hasInboxCache=false,inboxHasLoaded=false,customFilters=[],activeCustomFilter=null,selectedFilterChats=new Set(),chatFolders=[],folderMap={},activeFolderId=null;
function loadCustomFilters(){try{return JSON.parse(localStorage.getItem("smartchat-custom-filters-"+me)||"[]");}catch{return[];}}
function saveCustomFilters(){localStorage.setItem("smartchat-custom-filters-"+me,JSON.stringify(customFilters));}

// Keep cached conversations visible if a background refresh encounters an error.
function showHomeStartupError(error){
  console.error("Smart Chat inbox error:",error);
  if(hasInboxCache) return;
  const host=$("#home-content");
  if(!host) return;
  const wrap=document.createElement("div");
  wrap.className="empty-chat";
  const heading=document.createElement("h2");
  heading.textContent="Imeshindikana kufungua mazungumzo";
  const detail=document.createElement("p");
  detail.textContent=String(error?.message||error||"Hitilafu isiyojulikana");
  const retry=document.createElement("button");
  retry.className="primary-button";
  retry.type="button";
  retry.textContent="Jaribu tena";
  retry.addEventListener("click",()=>location.reload());
  wrap.append(heading,detail,retry);
  host.replaceChildren(wrap);
}
window.addEventListener("unhandledrejection",event=>showHomeStartupError(event.reason));
window.addEventListener("error",event=>showHomeStartupError(event.error||event.message));
const {data:{session}}=await sb.auth.getSession();if(!session){location.replace("./index.html");throw new Error("No session");}const me=session.user.id;customFilters=loadCustomFilters();
document.querySelectorAll(".nav-item").forEach(a=>a.classList.toggle("active",a.dataset.tab===document.body.dataset.tab));

function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function initials(s){return esc((s||"?").trim().slice(0,1).toUpperCase());}
function time(v){if(!v)return "";const d=new Date(v),now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString([],{day:"numeric",month:"short"});}
function avatar(p){return p?.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':initials(p?.display_name||p?.username);}
const inboxCacheKey="smartchat-inbox-v2-"+me;
function persistInboxCache(){
  try{
    const snapshot=conversations.map(c=>{
      const copy={...c,person:c.person?{...c.person}:null,last:c.last?{...c.last}:null};
      if(copy.person?.avatar_path) delete copy.person.avatar_url;
      return copy;
    });
    localStorage.setItem(inboxCacheKey,JSON.stringify({savedAt:Date.now(),conversations:snapshot}));
  }catch(error){console.warn("Could not save inbox cache:",error);}
}
try{
  const cached=JSON.parse(localStorage.getItem(inboxCacheKey)||"null");
  if(Array.isArray(cached?.conversations)){
    conversations=cached.conversations;
    hasInboxCache=true;
    render();
  }
}catch(error){console.warn("Could not restore inbox cache:",error);}

async function loadBroadcastLists(){try{const{data:lists,error}=await sb.from("broadcast_lists").select("id,name,created_at,updated_at,pinned_at,archived_at").eq("owner_id",me).order("updated_at",{ascending:false}).limit(100);if(error)throw error;const ids=(lists||[]).map(x=>x.id);let counts={};if(ids.length){const{data:members,error:memberError}=await sb.from("broadcast_list_members").select("list_id").in("list_id",ids);if(memberError)throw memberError;(members||[]).forEach(x=>counts[x.list_id]=(counts[x.list_id]||0)+1);}broadcastLists=(lists||[]).map(x=>({...x,recipientCount:counts[x.id]||0})).sort((a,b)=>(Number(!!b.pinned_at)-Number(!!a.pinned_at))||new Date(b.updated_at)-new Date(a.updated_at));}catch(error){console.warn("Broadcast lists unavailable:",error.message);broadcastLists=[];}}
async function loadChats(){const {data:members,error}=await sb.from("conversation_members").select("conversation_id,archived_at").eq("user_id",me);if(error)throw error;await loadBroadcastLists();const archivedAtById=new Map((members||[]).filter(x=>x.archived_at).map(x=>[x.conversation_id,x.archived_at]));let deletedIds=new Set();try{const{data:deletedRows,error:deletedError}=await sb.from("user_deleted_conversations").select("conversation_id").eq("user_id",me);if(!deletedError)deletedIds=new Set((deletedRows||[]).map(x=>x.conversation_id));}catch(error){console.info("Deleted-chat filter not migrated yet:",error.message);}const ids=[...new Set((members||[]).map(x=>x.conversation_id))].filter(x=>!deletedIds.has(x));if(!ids.length){conversations=[];inboxHasLoaded=true;hasInboxCache=true;persistInboxCache();render();return;}const {data:rows,error:e}=await sb.from("conversations").select("id,type,title,photo_url,last_message_at").in("id",ids).order("last_message_at",{ascending:false,nullsFirst:false});if(e)throw e;const {data:roster,error:re}=await sb.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids);if(re)throw re;const otherIds=[...new Set((roster||[]).filter(x=>x.user_id!==me).map(x=>x.user_id))];let people={};if(otherIds.length){const {data:p,error:pe}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,is_online,last_seen_at").in("id",otherIds);if(pe)throw pe;for(const x of (p||[])){if(x.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(x.avatar_path,3600);if(avatar)x.avatar_url=avatar.signedUrl;}people[x.id]=x;}}const {data:msgs,error:meErr}=await sb.from("messages").select("id,conversation_id,sender_id,body,message_type,created_at").in("conversation_id",ids).is("deleted_at",null).order("created_at",{ascending:false}).limit(200);if(meErr)throw meErr;const last={},incoming=[];(msgs||[]).forEach(m=>{if(!last[m.conversation_id])last[m.conversation_id]=m;if(m.sender_id!==me)incoming.push(m.id);});if(archivedAtById.size){const missingArchivedIds=[...archivedAtById.keys()].filter(conversationId=>!last[conversationId]);for(let offset=0;offset<missingArchivedIds.length;offset+=10){const batch=missingArchivedIds.slice(offset,offset+10);const latestRows=await Promise.all(batch.map(async conversationId=>{const{data,error}=await sb.from("messages").select("id,conversation_id,sender_id,body,message_type,created_at").eq("conversation_id",conversationId).is("deleted_at",null).order("created_at",{ascending:false}).limit(1).maybeSingle();if(error){console.warn("Could not check latest archived-chat message:",error.message);return null;}return data;}));for(const message of latestRows){if(message)last[message.conversation_id]=message;}}}let receipts=[];if(incoming.length){const{data:r,error:receiptError}=await sb.from("message_receipts").select("message_id,read_at").eq("user_id",me).in("message_id",incoming);if(receiptError)console.warn("Unread receipt data unavailable:",receiptError.message);else receipts=r||[];}const readMap=new Map(receipts.map(r=>[r.message_id,!!r.read_at]));const unread={};(msgs||[]).forEach(m=>{if(m.sender_id!==me&&!readMap.get(m.id))unread[m.conversation_id]=(unread[m.conversation_id]||0)+1;});let chatSettings={};try{const{data:settingRow,error:settingError}=await sb.from("user_chat_settings").select("settings").eq("user_id",me).maybeSingle();if(!settingError&&settingRow?.settings)chatSettings=settingRow.settings;else chatSettings=JSON.parse(localStorage.getItem("smartchat.chat-settings.v1")||"{}");}catch{try{chatSettings=JSON.parse(localStorage.getItem("smartchat.chat-settings.v1")||"{}")}catch{chatSettings={}}}if(chatSettings.archive?.keep===false){const toUnarchive=[...archivedAtById].filter(([conversationId,archivedAt])=>{const message=last[conversationId];return message&&message.sender_id!==me&&new Date(message.created_at).getTime()>new Date(archivedAt).getTime();}).map(([conversationId])=>conversationId);if(toUnarchive.length){const{error:unarchiveError}=await sb.from("conversation_members").update({archived_at:null}).eq("user_id",me).in("conversation_id",toUnarchive).not("archived_at","is",null);if(!unarchiveError)toUnarchive.forEach(id=>archivedAtById.delete(id));else console.warn("Could not apply Keep Chats Archived preference:",unarchiveError.message);}}conversations=(rows||[]).map(c=>{const other=(roster||[]).filter(x=>x.conversation_id===c.id&&x.user_id!==me).map(x=>people[x.user_id]).find(Boolean);return{...c,person:other,last:last[c.id]||null,unreadCount:unread[c.id]||0,isArchived:archivedAtById.has(c.id)};});inboxHasLoaded=true;hasInboxCache=true;persistInboxCache();await loadChatFolders();renderCustomFilterChips();render();}
function render(){const pinned=new Set(JSON.parse(localStorage.getItem("smartchat-pinned-"+me)||"[]"));let items=conversations.filter(c=>{const name=(c.type==="group"?c.title:c.person?.display_name)||c.person?.username||"Conversation";const match=(name+" "+(c.last?.body||"")).toLowerCase().includes(searchTerm);if(!match)return false;if(filter==="unread"&&!c.unreadCount)return false;if(filter==="favorites"&&!pinned.has(c.id))return false;if(filter==="groups"&&c.type!=="group")return false;if(filter==="personal"&&c.type!=="direct")return false;if(filter==="archived"&&!c.isArchived)return false;if(filter==="communities"&&c.type!=="community")return false;if(filter==="muted"&&!c.is_muted&&!c.muted)return false;if(activeCustomFilter&&!activeCustomFilter.conversationIds.includes(c.id))return false;if(activeFolderId&&folderMap[c.id]!==activeFolderId)return false;if(filter!=="archived"&&c.isArchived&&!activeCustomFilter&&!activeFolderId)return false;return true;});const broadcasts=(filter==="archived"?broadcastLists.filter(x=>!!x.archived_at):(filter==="favorites"?broadcastLists.filter(x=>!!x.pinned_at&&!x.archived_at):(filter==="all"||!!searchTerm)?broadcastLists.filter(x=>!x.archived_at):[])).filter(x=>(x.name||"").toLowerCase().includes(searchTerm));if(!items.length&&!broadcasts.length){$("#home-content").innerHTML='<div class="empty-chat"><div class="empty-chat-icon">✉</div><h2>'+(searchTerm?"No results":(!inboxHasLoaded?"Your chats will appear here":"Welcome to Smart Chat"))+'</h2><p>'+(searchTerm?"Try another name or message.":(!inboxHasLoaded?"Open a new chat to start connecting.":"You have no conversations yet. Find someone and send your first message."))+'</p><button class="primary-button" id="empty-new">Start chat <b>→</b></button></div>';$("#empty-new").addEventListener("click",openPeople);return;}const broadcastRows=broadcasts.map(x=>'<button class="chat-row broadcast-chat-row" data-broadcast-id="'+x.id+'"><span class="chat-avatar broadcast-chat-avatar">↗</span><span class="chat-info"><strong>'+esc(x.name||"Broadcast list")+'</strong><small>'+(x.pinned_at?"Pinned · ":"")+'Broadcast list · '+x.recipientCount+' recipients</small></span><span class="chat-time"><span class="broadcast-chat-mark">Broadcast</span></span></button>').join("");const chatRows=items.map(c=>{const p=c.person,name=c.type==="group"?(c.title||"Group"):(p?.display_name||p?.username||"Smart Chat user");const preview=c.last?(c.last.message_type==="text"?c.last.body||"Message":({image:"📷 Photo",video:"🎥 Video",audio:"🎤 Audio",file:"📎 File"}[c.last.message_type]||"Message")):"Start a conversation";return'<button class="chat-row" data-id="'+c.id+'"><span class="chat-avatar">'+(c.type==="group"?"♧":avatar(p))+'</span><span class="chat-info"><strong>'+esc(name)+'</strong><small>'+esc(preview)+'</small></span><span class="chat-time">'+(c.unreadCount?'<i class="chat-unread-badge">'+c.unreadCount+'</i>':'')+time(c.last?.created_at||c.last_message_at)+'</span></button>';}).join("");$("#home-content").innerHTML=broadcastRows+chatRows;document.querySelectorAll("[data-broadcast-id]").forEach(b=>b.addEventListener("click",()=>location.href="./broadcast.html?id="+encodeURIComponent(b.dataset.broadcastId)));document.querySelectorAll(".chat-row[data-id]").forEach(b=>b.addEventListener("click",()=>location.href="./chat.html?id="+encodeURIComponent(b.dataset.id)));}

function openPeople(){$("#people-modal").classList.remove("hidden");$("#people-search").value="";$("#people-results").innerHTML='<p class="search-prompt">Tafuta kwa jina, username au chagua contacts za simu.</p>';setTimeout(()=>$("#people-search").focus(),80);}
function normalizeContactPhone(value){
  const raw=String(value||"").trim();let digits=raw.replace(/\D/g,"");if(!digits)return null;
  let normalized="";
  if(raw.startsWith("+"))normalized="+"+digits;
  else if(digits.startsWith("00"))normalized="+"+digits.slice(2);
  else if(digits.startsWith("255"))normalized="+"+digits;
  else if(digits.startsWith("0")&&digits.length===10)normalized="+255"+digits.slice(1);
  else if(digits.length===9&&/^[67]/.test(digits))normalized="+255"+digits;
  else return null;
  return /^\+[1-9]\d{7,14}$/.test(normalized)?normalized:null;
}
function inviteContact(name){
  const url=new URL("./index.html",location.href).href;
  const text="Jiunge nami kwenye Smart Chat ili tuwasiliane kwa urahisi.";
  if(navigator.share){navigator.share({title:"Smart Chat",text,url}).catch(()=>{});}
  else if(navigator.clipboard?.writeText){navigator.clipboard.writeText(url).then(()=>alert("Kiungo cha Smart Chat kimenakiliwa. Unaweza kumtumia rafiki yako."),()=>alert(url));}
  else alert("Shiriki kiungo hiki na "+(name||"rafiki yako")+": "+url);
}
async function pickPhoneContacts(){
  const button=$("#phone-contacts"),results=$("#people-results");
  if(!("contacts" in navigator)||typeof navigator.contacts?.select!=="function"){
    results.innerHTML='<p class="search-prompt">Contact Picker haipatikani kwenye browser hii. Fungua Smart Chat kupitia Chrome ya Android, au tafuta mtu kwa jina/@username.</p>';return;
  }
  button.disabled=true;button.classList.add("loading");
  results.innerHTML='<p class="search-prompt">Chagua contacts kwenye simu yako…</p>';
  try{
    const picked=await navigator.contacts.select(["name","tel"],{multiple:true});
    if(!picked?.length){results.innerHTML='<p class="search-prompt">Hujachagua contact yoyote.</p>';return;}
    const contacts=[],seen=new Set();
    for(const item of picked){
      const name=(Array.isArray(item.name)?item.name[0]:item.name)||"Contact";
      for(const raw of (item.tel||[])){
        const phone=normalizeContactPhone(raw);if(!phone||seen.has(phone))continue;
        seen.add(phone);contacts.push({name,phone});
      }
    }
    if(!contacts.length){results.innerHTML='<p class="search-prompt">Hakuna namba zinazotambulika. Tumia namba za kimataifa au namba za Tanzania.</p>';return;}
    results.innerHTML='<p class="search-prompt">Inalinganisha contacts kwa usalama…</p>';
    const {data,error}=await sb.functions.invoke("match-contacts",{body:{phoneNumbers:contacts.map(x=>x.phone)}});
    if(error)throw error;
    const matches=new Map((data?.matches||[]).map(x=>[x.matched_phone,x]));
    const rows=contacts.map((contact,index)=>({contact,index,person:matches.get(contact.phone)||null}));
    for(const row of rows){if(row.person?.avatar_path){const{data:avatarData}=await sb.storage.from("chat-media").createSignedUrl(row.person.avatar_path,3600);if(avatarData)row.person.avatar_url=avatarData.signedUrl;}}
    results.innerHTML=rows.map(({contact,index,person})=>person
      ? '<button class="person-result" data-user="'+esc(person.id)+'"><span class="chat-avatar">'+avatar(person)+'</span><span class="chat-info"><strong>'+esc(person.display_name||contact.name)+'</strong><small>@'+esc(person.username||"Smart Chat")+'</small></span><span class="online-dot '+(person.is_online?"online":"")+'"></span></button>'
      : '<div class="phone-contact-row"><span class="chat-avatar">'+initials(contact.name)+'</span><span class="chat-info"><strong>'+esc(contact.name)+'</strong><small>Bado hajajiunga Smart Chat</small></span><button class="contact-invite" data-invite="'+index+'">Alika</button></div>'
    ).join("");
    results.querySelectorAll("[data-user]").forEach(el=>el.addEventListener("click",()=>createDirect(el.dataset.user)));
    results.querySelectorAll("[data-invite]").forEach(el=>el.addEventListener("click",()=>inviteContact(rows[Number(el.dataset.invite)]?.contact.name)));
  }catch(error){
    const message=String(error?.message||error);
    results.innerHTML='<p class="inline-error">Imeshindikana kusoma contacts: '+esc(message)+'</p>';
  }finally{button.disabled=false;button.classList.remove("loading");}
}
$("#phone-contacts").addEventListener("click",pickPhoneContacts);
$("#close-people").addEventListener("click",()=>$("#people-modal").classList.add("hidden"));$("#people-modal").addEventListener("click",e=>{if(e.target.id==="people-modal")$("#people-modal").classList.add("hidden");});
async function findPeople(q){if(q.length<2){$("#people-results").innerHTML='<p class="search-prompt">Andika angalau herufi 2.</p>';return;}$("#people-results").innerHTML='<p class="search-prompt">Inatafuta…</p>';const term=q.replace(/[,%]/g," ").trim();const {data,error}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,about,is_online").neq("id",me).or("display_name.ilike.%"+term+"%,username.ilike.%"+term+"%").limit(25);if(error){$("#people-results").innerHTML='<p class="search-prompt">Imeshindikana kutafuta: '+esc(error.message)+'</p>';return;}if(!data?.length){$("#people-results").innerHTML='<p class="search-prompt">Hakuna mtu aliyepatikana.</p>';return;}for(const person of data){if(person.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(person.avatar_path,3600);if(avatar)person.avatar_url=avatar.signedUrl;}}$("#people-results").innerHTML=data.map(p=>'<button class="person-result" data-user="'+p.id+'"><span class="chat-avatar">'+avatar(p)+'</span><span class="chat-info"><strong>'+esc(p.display_name||"SmartChat user")+'</strong><small>@'+esc(p.username||"username haijawekwa")+'</small></span><span class="online-dot '+(p.is_online?"online":"")+'"></span></button>').join("");document.querySelectorAll(".person-result").forEach(b=>b.addEventListener("click",()=>createDirect(b.dataset.user)));}
$("#people-search").addEventListener("input",e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>findPeople(e.target.value.trim()),300);});
async function applyGlobalDisappearingDefault(conversationId){try{let settings={};const{data:row,error}=await sb.from("user_chat_settings").select("settings").eq("user_id",me).maybeSingle();if(!error&&row?.settings)settings=row.settings;else{try{settings=JSON.parse(localStorage.getItem("smartchat.chat-settings.v1")||"{}");}catch{settings={};}}const seconds=Number(settings.disappearing?.globalSeconds||0);if(seconds>0){const{error:saveError}=await sb.from("conversation_disappearing_settings").upsert({conversation_id:conversationId,duration_seconds:seconds,updated_by:me},{onConflict:"conversation_id"});if(saveError)console.warn("Could not apply global disappearing-message default:",saveError.message);}}catch(error){console.warn("Could not read global disappearing-message default:",error.message);}}
async function createDirect(other){const results=document.querySelectorAll(".person-result");results.forEach(b=>b.disabled=true);try{const {data:mine,error}=await sb.from("conversation_members").select("conversation_id").eq("user_id",me);if(error)throw error;const ids=(mine||[]).map(x=>x.conversation_id);if(ids.length){const {data:theirs,error:e}=await sb.from("conversation_members").select("conversation_id").eq("user_id",other).in("conversation_id",ids);if(e)throw e;const common=(theirs||[]).map(x=>x.conversation_id);if(common.length){const {data:existing,error:ce}=await sb.from("conversations").select("id,type").in("id",common).eq("type","direct").limit(1).maybeSingle();if(ce)throw ce;if(existing){location.href="./chat.html?id="+existing.id;return;}}}const {data:cId,error:rpcError}=await sb.rpc("create_direct_conversation",{p_other_user:other});
if(rpcError)throw new Error("Imeshindikana kuunda mazungumzo: "+rpcError.message);
if(!cId)throw new Error("Database haikurudisha kitambulisho cha mazungumzo.");
await applyGlobalDisappearingDefault(cId);
location.href="./chat.html?id="+cId;}catch(e){$("#people-results").insertAdjacentHTML("afterbegin",'<p class="inline-error">'+esc(e.message)+'</p>');results.forEach(b=>b.disabled=false);}}
$("#search").addEventListener("input",e=>{searchTerm=e.target.value.toLowerCase().trim();render();});
async function loadChatFolders(){chatFolders=[];folderMap={};try{const{data:f,error}=await sb.from("chat_folders").select("id,name,sort_order").eq("user_id",me).order("sort_order");if(error)return;chatFolders=f||[];const{data:links,error:linkError}=await sb.from("chat_folder_conversations").select("conversation_id,folder_id").eq("user_id",me);if(!linkError)(links||[]).forEach(x=>folderMap[x.conversation_id]=x.folder_id);}catch(error){console.info("Chat folders not migrated yet:",error.message);}}
function renderCustomFilterChips(){document.querySelectorAll(".custom-filter-chip,.folder-filter-chip").forEach(x=>x.remove());const host=document.querySelector(".home-filter");customFilters.forEach(item=>{const b=document.createElement("button");b.type="button";b.className="filter-chip custom-filter-chip";b.dataset.customFilter=item.id;b.textContent=item.name;b.addEventListener("click",()=>selectFilterChip(b));host?.appendChild(b);});chatFolders.forEach(item=>{const b=document.createElement("button");b.type="button";b.className="filter-chip folder-filter-chip";b.dataset.folderId=item.id;b.textContent="▦ "+item.name;b.addEventListener("click",()=>selectFilterChip(b));host?.appendChild(b);});}
function selectFilterChip(button){document.querySelectorAll(".filter-chip").forEach(x=>x.classList.toggle("active",x===button));activeCustomFilter=button.dataset.customFilter?customFilters.find(x=>x.id===button.dataset.customFilter)||null:null;activeFolderId=button.dataset.folderId||null;filter=button.dataset.filter||"custom";render();}
document.querySelectorAll(".filter-chip").forEach(b=>b.addEventListener("click",()=>selectFilterChip(b)));
$("#add-filter")?.addEventListener("click",openFilterModal);
function openFilterModal(){selectedFilterChats=new Set();$("#custom-filter-name").value="";$("#filter-chat-search").value="";renderFilterChatList();$("#filter-modal").classList.remove("hidden");setTimeout(()=>$("#custom-filter-name").focus(),80);}
function renderFilterChatList(){const q=$("#filter-chat-search").value.trim().toLowerCase();const rows=conversations.filter(c=>{const n=c.type==="group"?(c.title||"Group"):(c.person?.display_name||c.person?.username||"Chat");return(n+" "+(c.person?.username||"")).toLowerCase().includes(q);});$("#filter-chat-list").innerHTML=rows.map(c=>{const n=c.type==="group"?(c.title||"Group"):(c.person?.display_name||c.person?.username||"Chat");return '<label class="filter-chat-option"><input type="checkbox" data-filter-chat="'+esc(c.id)+'" '+(selectedFilterChats.has(c.id)?"checked":"")+'><span class="chat-avatar">'+(c.type==="group"?"♧":avatar(c.person))+'</span><span>'+esc(n)+'<small>'+(c.type==="group"?"Group":"Chat ya binafsi")+'</small></span></label>';}).join("")||'<p class="search-prompt">Hakuna chat iliyopatikana.</p>';$("#filter-selection-count").textContent=selectedFilterChats.size+" chats zimechaguliwa";$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;$("#filter-chat-list").querySelectorAll("[data-filter-chat]").forEach(input=>input.addEventListener("change",()=>{if(input.checked)selectedFilterChats.add(input.dataset.filterChat);else selectedFilterChats.delete(input.dataset.filterChat);$("#filter-selection-count").textContent=selectedFilterChats.size+" chats zimechaguliwa";$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;}));}
$("#new-chat").addEventListener("click",()=>$("#home-action-menu").classList.toggle("hidden"));
$("#home-action-menu").addEventListener("click",e=>{const action=e.target.closest("[data-home-action]")?.dataset.homeAction;if(!action)return;$("#home-action-menu").classList.add("hidden");if(action==="chat")openPeople();if(action==="filter")openFilterModal();});
document.addEventListener("click",e=>{if(!e.target.closest("#new-chat")&&!e.target.closest("#home-action-menu"))$("#home-action-menu").classList.add("hidden");});
$("#close-filter-modal").addEventListener("click",()=>$("#filter-modal").classList.add("hidden"));$("#filter-modal").addEventListener("click",e=>{if(e.target.id==="filter-modal")$("#filter-modal").classList.add("hidden");});
$("#filter-chat-search").addEventListener("input",renderFilterChatList);$("#custom-filter-name").addEventListener("input",()=>{$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;});
$("#save-custom-filter").addEventListener("click",()=>{const name=$("#custom-filter-name").value.trim();if(!name||!selectedFilterChats.size)return;const item={id:"custom-"+Date.now(),name,conversationIds:[...selectedFilterChats]};customFilters.push(item);saveCustomFilters();$("#filter-modal").classList.add("hidden");renderCustomFilterChips();const chip=[...document.querySelectorAll(".custom-filter-chip")].find(x=>x.dataset.customFilter===item.id);if(chip)selectFilterChip(chip);});

let inboxRefreshRunning=false;
async function refreshInbox(){
  if(inboxRefreshRunning) return;
  inboxRefreshRunning=true;
  try{await loadChats();}
  catch(error){showHomeStartupError(error);}
  finally{inboxRefreshRunning=false;}
}
const channel=sb.channel("smartchat-home-"+me).on("postgres_changes",{event:"*",schema:"public",table:"messages"},refreshInbox).on("postgres_changes",{event:"*",schema:"public",table:"conversations"},refreshInbox).subscribe();
// Paint the last saved inbox first; fetch the authoritative Supabase state in the background.
refreshInbox();
renderCustomFilterChips();




function openMoreDialog(title,body){
 let host=$("#home-feature-dialog");if(!host){host=document.createElement("div");host.id="home-feature-dialog";host.className="modal-backdrop home-feature-dialog";host.innerHTML='<section class="filter-modal" role="dialog" aria-modal="true"><header><button type="button" class="modal-back-icon" data-close>×</button><div><h2 data-title></h2><p data-subtitle></p></div></header><div data-body></div></section>';document.body.appendChild(host);host.addEventListener("click",e=>{if(e.target===host||e.target.closest("[data-close]"))host.classList.add("hidden");});}
 host.querySelector("[data-title]").textContent=title;host.querySelector("[data-subtitle]").textContent="Smart Chat";host.querySelector("[data-body]").innerHTML=body;host.classList.remove("hidden");return host;
}

async function showChatEvents(){
 const T={
  create:"Create event",empty:"No events yet. Create an event in one of your conversations.",
  noChats:"You need a conversation before you can create an event.",upcoming:"Upcoming",past:"Past",
  all:"All events",title:"Event title",start:"Start date and time",end:"End date and time (optional)",
  location:"Location (optional)",description:"Description (optional)",conversation:"Share in conversation",
  save:"Save event",update:"Save changes",cancel:"Cancel",going:"Going",maybe:"Maybe",
  notGoing:"Can't go",attendees:"Attendees",openChat:"Open chat",details:"Event details",
  edit:"Edit event",delete:"Delete event",share:"Share event",calendar:"Add to calendar",
  close:"Close",rsvpSaved:"Your response has been saved.",created:"Event created.",
  updated:"Event updated.",deleted:"Event deleted.",confirmDelete:"Delete this event? This cannot be undone.",
  invalidDate:"Choose a valid future start date and an end time after the start.",
  selectConversation:"Choose a conversation",noAttendees:"No responses yet",
  creator:"Created by you",eventIn:"In",loading:"Loading events…",failed:"Could not load events: ",
  goingCount:"going",maybeCount:"maybe",notGoingCount:"can't go",shareFallback:"Event details copied.",
  event:"Event",date:"Date",time:"Time",place:"Location",descriptionLabel:"Description",
  invite:"Invite people through the conversation"
 };
 const dateText=value=>value?new Date(value).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}):"";
 const localInput=value=>{if(!value)return "";const d=new Date(value);const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());};
 const ids=[...new Set(conversations.map(c=>c.id))];
 const names=new Map(conversations.map(c=>[c.id,c.type==="group"?(c.title||"Group"):(c.person?.display_name||c.person?.username||"Direct chat")]));
 const root=openMoreDialog("Events",'<div class="events-shell"><div class="events-toolbar"><div><p class="events-eyebrow">SMART CHAT</p><h3>Events</h3><p class="events-subtitle">Plan together. Stay in sync.</p></div><button type="button" class="events-create-button" id="event-new"><span>＋</span> Create</button></div><div class="events-tabs" role="tablist"><button type="button" class="active" data-event-filter="upcoming">Upcoming</button><button type="button" data-event-filter="past">Past</button><button type="button" data-event-filter="all">All</button></div><div id="event-list" class="events-list" aria-live="polite"><p class="events-loading">Loading events…</p></div></div>');
 const list=root.querySelector("#event-list");
 let eventRows=[],responseRows=[],filter="upcoming";
 const eventById=id=>eventRows.find(x=>x.id===id);
 const counts=id=>{const rows=responseRows.filter(x=>x.event_id===id);return {going:rows.filter(x=>x.response==="going").length,interested:rows.filter(x=>x.response==="interested").length,not_going:rows.filter(x=>x.response==="not_going").length,mine:rows.find(x=>x.user_id===me)?.response||""};};
 function render(){
  const now=Date.now();
  const visible=eventRows.filter(x=>filter==="all"||(filter==="past"?new Date(x.starts_at).getTime()<now:new Date(x.starts_at).getTime()>=now));
  if(!visible.length){list.innerHTML='<div class="events-empty"><span class="events-empty-icon">✦</span><strong>'+ (filter==="past"?"No past events":T.empty) +'</strong><p>Events you create in chats and groups will appear here.</p></div>';return;}
  list.innerHTML=visible.map(x=>{
   const c=counts(x.id),past=new Date(x.starts_at).getTime()<now;
   const month=new Date(x.starts_at).toLocaleDateString([],{month:"short"}),day=new Date(x.starts_at).toLocaleDateString([],{day:"2-digit"});
   const response=c.mine==="going"?T.going:c.mine==="interested"?T.maybe:c.mine==="not_going"?T.notGoing:"RSVP";
   return '<button type="button" class="event-card" data-event-detail="'+esc(x.id)+'"><span class="event-date-tile"><small>'+esc(month)+'</small><strong>'+esc(day)+'</strong></span><span class="event-card-main"><strong>'+esc(x.title)+'</strong><small>'+esc(dateText(x.starts_at))+'</small><small>'+esc(names.get(x.conversation_id)||"Conversation")+'</small><span class="event-card-meta"><span>'+c.going+' going</span><span>'+c.interested+' maybe</span></span></span><span class="event-card-side"><span class="event-rsvp-pill '+(c.mine||"")+'">'+esc(response)+'</span><span class="event-card-chevron">›</span></span></button>';
  }).join("");
  list.querySelectorAll("[data-event-detail]").forEach(b=>b.onclick=()=>showDetails(b.dataset.eventDetail));
 }
 async function reload(){
  if(!ids.length){eventRows=[];responseRows=[];list.innerHTML='<div class="events-empty"><span class="events-empty-icon">✦</span><strong>'+T.noChats+'</strong></div>';return;}
  list.innerHTML='<p class="events-loading">'+T.loading+'</p>';
  const {data,error}=await sb.from("chat_events").select("id,title,description,location,starts_at,ends_at,conversation_id,created_by,created_at").in("conversation_id",ids).order("starts_at",{ascending:true}).limit(200);
  if(error){list.textContent=T.failed+error.message;return;}
  eventRows=data||[];
  const eventIds=eventRows.map(x=>x.id);
  if(eventIds.length){const {data:responses,error:re}=await sb.from("chat_event_responses").select("event_id,user_id,response").in("event_id",eventIds);if(re){list.textContent=T.failed+re.message;return;}responseRows=responses||[];}else responseRows=[];
  render();
 }
 async function setResponse(eventId,response,button){
  if(button)button.disabled=true;
  const {error}=await sb.from("chat_event_responses").upsert({event_id:eventId,user_id:me,response},{onConflict:"event_id,user_id"});
  if(error){showMoreNotice(error.message);if(button)button.disabled=false;return;}
  await reload();showMoreNotice(T.rsvpSaved);
  if(root.classList.contains("hidden"))return;
  await showDetails(eventId);
 }
 function eventForm(existing){
  const isEdit=!!existing;
  const options=conversations.map(c=>'<option value="'+esc(c.id)+'" '+(existing?.conversation_id===c.id?"selected":"")+'>'+esc(names.get(c.id)||"Conversation")+'</option>').join("");
  const form=openMoreDialog(isEdit?T.edit:T.create,'<form id="event-form" class="event-create-form events-form"><label>'+T.title+'<input id="event-title" maxlength="100" required value="'+esc(existing?.title||"")+'"></label><label>'+T.start+'<input id="event-date" type="datetime-local" required value="'+esc(localInput(existing?.starts_at))+'"></label><label>'+T.end+'<input id="event-end" type="datetime-local" value="'+esc(localInput(existing?.ends_at))+'"></label><label>'+T.location+'<input id="event-location" maxlength="200" value="'+esc(existing?.location||"")+'"></label><label>'+T.description+'<textarea id="event-description" maxlength="1000">'+esc(existing?.description||"")+'</textarea></label><label>'+T.conversation+'<select id="event-conversation" required '+(isEdit?"disabled":"")+'>'+options+'</select></label><button class="primary-button" type="submit">'+(isEdit?T.update:T.save)+'</button><button class="events-secondary-button" type="button" id="event-form-cancel">'+T.cancel+'</button></form>');
  const formEl=form.querySelector("#event-form");
  form.querySelector("#event-form-cancel").onclick=()=>showChatEvents();
  formEl.onsubmit=async e=>{
   e.preventDefault();const startDate=new Date(form.querySelector("#event-date").value),endRaw=form.querySelector("#event-end").value,endDate=endRaw?new Date(endRaw):null;
   if(Number.isNaN(startDate.getTime())||startDate<=new Date()||(endDate&&(Number.isNaN(endDate.getTime())||endDate<=startDate))){showMoreNotice(T.invalidDate);return;}
   const payload={title:form.querySelector("#event-title").value.trim(),starts_at:startDate.toISOString(),ends_at:endDate?endDate.toISOString():null,location:form.querySelector("#event-location").value.trim(),description:form.querySelector("#event-description").value.trim()};
   const button=form.querySelector('[type="submit"]');button.disabled=true;
   const result=isEdit?await sb.from("chat_events").update(payload).eq("id",existing.id):await sb.from("chat_events").insert({...payload,conversation_id:form.querySelector("#event-conversation").value,created_by:me});
   button.disabled=false;
   if(result.error){showMoreNotice(result.error.message);return;}
   showMoreNotice(isEdit?T.updated:T.created);await reload();
   if(isEdit)await showDetails(existing.id);else await showChatEvents();
  };
 }
 async function showDetails(id){
  const x=eventById(id);if(!x)return;
  const c=counts(id),canManage=x.created_by===me;
  const attendees=responseRows.filter(r=>r.event_id===id);
  let attendeeNames=[];
  if(attendees.length){const userIds=[...new Set(attendees.map(a=>a.user_id))];const {data:profiles}=await sb.from("public_profiles").select("id,display_name,username,avatar_url").in("id",userIds);const byId=new Map((profiles||[]).map(p=>[p.id,p]));attendeeNames=attendees.map(a=>({response:a.response,profile:byId.get(a.user_id)}));}
  const body='<div class="event-detail"><button type="button" class="events-back-button" data-event-back>‹ Events</button><div class="event-detail-hero"><span class="event-detail-symbol">✦</span><div><p class="events-eyebrow">SMART CHAT EVENT</p><h3>'+esc(x.title)+'</h3><span>'+esc(names.get(x.conversation_id)||"Conversation")+'</span></div></div><div class="event-detail-facts"><div><span>◷</span><p><small>Starts</small><strong>'+esc(dateText(x.starts_at))+'</strong></p></div>'+(x.ends_at?'<div><span>⌁</span><p><small>Ends</small><strong>'+esc(dateText(x.ends_at))+'</strong></p></div>':"")+(x.location?'<div><span>⌖</span><p><small>Location</small><strong>'+esc(x.location)+'</strong></p></div>':"")+(x.description?'<div><span>≡</span><p><small>Description</small><strong>'+esc(x.description)+'</strong></p></div>':"")+'</div><div class="event-rsvp-section"><strong>Your response</strong><div class="event-rsvp-actions"><button type="button" data-response="going" class="'+(c.mine==="going"?"selected":"")+'">✓ Going</button><button type="button" data-response="interested" class="'+(c.mine==="interested"?"selected":"")+'">Maybe</button><button type="button" data-response="not_going" class="'+(c.mine==="not_going"?"selected":"")+'">Can’t go</button></div></div><div class="event-attendee-summary"><strong>Responses</strong><span>'+c.going+' going · '+c.interested+' maybe · '+c.not_going+' can’t go</span></div><div class="event-attendee-list">'+(attendeeNames.map(a=>'<div><span class="event-attendee-avatar">'+esc((a.profile?.display_name||a.profile?.username||"?").slice(0,1).toUpperCase())+'</span><span><strong>'+esc(a.profile?.display_name||a.profile?.username||"Smart Chat member")+'</strong><small>'+esc(a.response==="going"?"Going":a.response==="interested"?"Maybe":"Can’t go")+'</small></span></div>').join("")||'<p>'+T.noAttendees+'</p>')+'</div><div class="event-detail-actions"><button type="button" data-event-share>↗ '+T.share+'</button><button type="button" data-event-calendar>▣ '+T.calendar+'</button><button type="button" data-event-open>▤ '+T.openChat+'</button>'+(canManage?'<button type="button" data-event-edit>✎ '+T.edit+'</button><button type="button" class="danger" data-event-delete>⌫ '+T.delete+'</button>':"")+'</div></div>';
  const detail=openMoreDialog(T.details,body);
  detail.querySelector("[data-event-back]").onclick=()=>showChatEvents();
  detail.querySelectorAll("[data-response]").forEach(b=>b.onclick=()=>setResponse(id,b.dataset.response,b));
  detail.querySelector("[data-event-open]").onclick=()=>location.href="./chat.html?id="+encodeURIComponent(x.conversation_id);
  detail.querySelector("[data-event-edit]")?.addEventListener("click",()=>eventForm(x));
  detail.querySelector("[data-event-delete]")?.addEventListener("click",async()=>{if(!confirm(T.confirmDelete))return;const {error}=await sb.from("chat_events").delete().eq("id",id);if(error){showMoreNotice(error.message);return;}showMoreNotice(T.deleted);await showChatEvents();});
  detail.querySelector("[data-event-share]").onclick=async()=>{
   const shareText=x.title+"\n"+dateText(x.starts_at)+(x.location?"\n"+x.location:"")+"\n"+(x.description||"");
   try{if(navigator.share)await navigator.share({title:x.title,text:shareText,url:location.origin+"/chat.html?id="+encodeURIComponent(x.conversation_id)});else{await navigator.clipboard.writeText(shareText);showMoreNotice(T.shareFallback);}}catch(err){if(err?.name!=="AbortError")showMoreNotice(err.message||T.shareFallback);}
  };
  detail.querySelector("[data-event-calendar]").onclick=()=>{
   const stamp=v=>new Date(v).toISOString().replace(/[-:]/g,"").replace(/\\.\\d{3}/,"");
   const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Smart Chat//Events//EN","BEGIN:VEVENT","UID:"+x.id+"@smart-chat","DTSTAMP:"+stamp(new Date()),"DTSTART:"+stamp(x.starts_at),...(x.ends_at?["DTEND:"+stamp(x.ends_at)]:[]),"SUMMARY:"+x.title.replace(/[\\,;\\\\]/g,"\\\\// Home overflow menu actions connected to Supabase-backed pages and RPCs."),...(x.location?["LOCATION:"+x.location.replace(/[\\,;\\\\]/g,"\\\\// Home overflow menu actions connected to Supabase-backed pages and RPCs.")]:[]),...(x.description?["DESCRIPTION:"+x.description.replace(/[\\,;\\\\]/g,"\\\\// Home overflow menu actions connected to Supabase-backed pages and RPCs.")]:[]),"END:VEVENT","END:VCALENDAR"].join("\r\n");
   const url=URL.createObjectURL(new Blob([ics],{type:"text/calendar;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="smart-chat-event.ics";a.click();URL.revokeObjectURL(url);
  };
 }
 root.querySelectorAll("[data-event-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.eventFilter;root.querySelectorAll("[data-event-filter]").forEach(x=>x.classList.toggle("active",x===b));render();});
 root.querySelector("#event-new").onclick=()=>{if(!ids.length){showMoreNotice(T.noChats);return;}eventForm(null);};
 await reload();
}

// Home overflow menu actions connected to Supabase-backed pages and RPCs.
const homeMoreButton=document.querySelector("#home-more-button");
const homeMoreMenu=document.querySelector("#home-more-menu");
function showMoreNotice(message,isError=false){
 let toast=document.querySelector("#home-more-notice");
 if(!toast){toast=document.createElement("div");toast.id="home-more-notice";toast.setAttribute("role","status");toast.style.cssText="position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:120;background:#17251e;color:#fff;padding:12px 16px;border-radius:12px;max-width:88vw;font-size:13px;box-shadow:0 8px 24px #0003;text-align:center";document.body.appendChild(toast);}
 toast.textContent=message;toast.style.background=isError?"#8b2c25":"#17251e";toast.hidden=false;
 clearTimeout(window.__homeMoreNoticeTimer);window.__homeMoreNoticeTimer=setTimeout(()=>{toast.hidden=true;},3500);
}
if(homeMoreButton&&homeMoreMenu){
 homeMoreButton.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();const open=homeMoreMenu.classList.contains("hidden");homeMoreMenu.classList.toggle("hidden",!open);homeMoreButton.setAttribute("aria-expanded",String(open));});
 document.addEventListener("click",event=>{if(!event.target.closest("#home-more-button")&&!event.target.closest("#home-more-menu")){homeMoreMenu.classList.add("hidden");homeMoreButton.setAttribute("aria-expanded","false");}});
 document.addEventListener("keydown",event=>{if(event.key==="Escape"){homeMoreMenu.classList.add("hidden");homeMoreButton.setAttribute("aria-expanded","false");homeMoreButton.focus();}});
 homeMoreMenu.addEventListener("click",async event=>{
  const item=event.target.closest("[data-home-more]");if(!item)return;
  const action=item.dataset.homeMore;homeMoreMenu.classList.add("hidden");homeMoreButton.setAttribute("aria-expanded","false");
  if(action==="broadcast"){location.href="./broadcast.html";return;}
  if(action==="devices"){location.href="./devices.html";return;}
  if(action==="starred"){location.href="./starred.html";return;}
  if(action==="events"){showChatEvents().catch(error=>showMoreNotice(error?.message||"Could not open Events.",true));return;}
  if(action==="read-all"){
   item.disabled=true;
   try{const{data,error}=await sb.rpc("mark_all_messages_read");if(error)throw error;await refreshInbox();showMoreNotice("All messages marked as read ("+Number(data||0)+" receipts updated).");}
   catch(error){showMoreNotice(error?.message||"Could not mark messages as read.",true);}
   finally{item.disabled=false;}
   return;
  }
  if(action==="switch-account"){
   location.href="./switch-account.html";
   return;
  }
 });
}
