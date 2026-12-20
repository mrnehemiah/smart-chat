import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:{getItem:k=>localStorage.getItem(k)??sessionStorage.getItem(k),setItem:(k,v)=>(sessionStorage.getItem(k)&&!localStorage.getItem(k)?sessionStorage:localStorage).setItem(k,v),removeItem:k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)}}}});
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const params=new URLSearchParams(location.search),inviteToken=params.get("invite");let id=params.get("id"),activeChannel=null,liveChannel=null,communityRole="member",communityData=null,allMembers=[],showAllMembers=false;
const {data:{session}}=await sb.auth.getSession();if(!session){location.replace("./index.html");throw Error("No session")}
const notice=$("#community-notice"),inviteButton=$("#community-invite"),addChannelButton=$("#community-add-channel"),requestsPanel=$("#community-requests-panel"),requestsList=$("#community-requests");
function showNotice(message){notice.textContent=message||""}
function openDialog(name){$("#"+name).showModal()}
function closeDialog(name){$("#"+name).close()}
document.querySelectorAll("[data-close-dialog]").forEach(b=>b.addEventListener("click",()=>closeDialog(b.dataset.closeDialog)));
document.querySelectorAll(".nav-item").forEach(a=>a.classList.toggle("active",a.dataset.tab==="communities"));
if(inviteToken){try{const{data,error}=await sb.rpc("join_smartchat_community_by_invite",{p_token:inviteToken});if(error)throw error;id=data;history.replaceState(null,"","./community-room.html?id="+encodeURIComponent(id))}catch(e){showNotice(e.message||"This invite link is invalid or has expired.");$("#community-channels").innerHTML='<p class="community-notice">This invite cannot be used.</p>';$("#community-composer").hidden=true;throw e}}
if(!id){location.replace("./communities.html");throw Error("Missing community ID")}

async function loadRequests(){
 if(!["owner","admin","moderator"].includes(communityRole)){requestsPanel.hidden=true;return}
 requestsPanel.hidden=false;
 const{data,error}=await sb.from("community_join_requests").select("id,user_id,created_at").eq("community_id",id).eq("status","pending").order("created_at",{ascending:true});
 if(error)throw error;
 $("#community-request-count").textContent=String(data?.length||0);
 if(!data?.length){requestsList.innerHTML='<p class="community-notice">There are no pending requests.</p>';return}
 const ids=data.map(r=>r.user_id);
 const{data:profiles}=await sb.from("profiles").select("id,display_name,username,avatar_url").in("id",ids);
 const byId=new Map((profiles||[]).map(p=>[p.id,p]));
 requestsList.innerHTML=data.map(r=>{const p=byId.get(r.user_id)||{};return '<div class="community-request-row"><span class="community-avatar community-member-avatar">'+esc((p.display_name||"U").slice(0,1).toUpperCase())+'</span><div class="community-card-main"><strong>'+esc(p.display_name||p.username||"Community member")+'</strong><small>Requested '+new Date(r.created_at).toLocaleDateString()+'</small></div><button class="community-small-button" data-request-id="'+r.id+'" data-decision="approve">Approve</button><button class="community-small-button community-reject" data-request-id="'+r.id+'" data-decision="reject">Decline</button></div>'}).join("");
}
requestsList.addEventListener("click",async e=>{const b=e.target.closest("[data-request-id]");if(!b)return;b.disabled=true;try{const{error}=await sb.rpc("review_smartchat_community_join_request",{p_request_id:b.dataset.requestId,p_decision:b.dataset.decision});if(error)throw error;await loadRequests()}catch(err){showNotice(err.message||"Could not update this request.");b.disabled=false}});
async function loadMembers(){
 const{data,error}=await sb.from("community_members").select("user_id,role,joined_at").eq("community_id",id).eq("status","active").order("joined_at",{ascending:true});
 if(error)throw error;
 const ids=(data||[]).map(m=>m.user_id);
 const{data:profiles,error:pe}=ids.length?await sb.from("profiles").select("id,display_name,username,avatar_url,about").in("id",ids):{data:[],error:null};
 if(pe)throw pe;
 const byId=new Map((profiles||[]).map(p=>[p.id,p]));
 allMembers=(data||[]).map(m=>({...m,profile:byId.get(m.user_id)||{}}));
 $("#community-member-count").textContent=allMembers.length+" members";
 $("#community-members-caption").textContent=allMembers.length+" people in this community";
 renderMembers();
}
function renderMembers(){
 const q=$("#community-member-search").value.trim().toLowerCase();
 const rows=allMembers.filter(m=>{const p=m.profile;return !q||(p.display_name||"").toLowerCase().includes(q)||(p.username||"").toLowerCase().includes(q)});
 const shown=showAllMembers?rows:rows.slice(0,5);
 $("#community-members").innerHTML=shown.length?shown.map(m=>{const p=m.profile,canManage=["owner","admin"].includes(communityRole)&&m.user_id!==session.user.id&&m.role!=="owner",canModerate=["owner","admin","moderator"].includes(communityRole)&&m.user_id!==session.user.id&&m.role!=="owner";return '<div class="community-member-row"><span class="community-avatar community-member-avatar">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':esc((p.display_name||p.username||"U").slice(0,1).toUpperCase()))+'</span><span class="community-card-main"><strong>'+esc(p.display_name||p.username||"Community member")+'</strong><small>@'+esc(p.username||"member")+' · '+esc(m.role)+'</small></span>'+(canManage||canModerate?'<div class="community-member-actions">'+(canManage?'<select aria-label="Change member role" data-role-user="'+m.user_id+'"><option value="">Role</option><option value="member">Member</option><option value="moderator">Moderator</option><option value="admin">Admin</option></select>':'')+(canModerate?'<button class="community-small-button community-reject" data-remove-user="'+m.user_id+'">Remove</button>':'')+'</div>':'')+'</div>'}).join(""):'<p class="community-notice">No members match your search.</p>';
 $("#community-members-toggle").hidden=rows.length<=5;
 $("#community-members-toggle").textContent=showAllMembers?"Show less":"View all";
}
$("#community-member-search").addEventListener("input",renderMembers);
$("#community-members-toggle").addEventListener("click",()=>{showAllMembers=!showAllMembers;renderMembers()});
$("#community-members").addEventListener("change",async e=>{const s=e.target.closest("[data-role-user]");if(!s||!s.value)return;const userId=s.dataset.roleUser,newRole=s.value;s.disabled=true;try{const{error}=await sb.rpc("set_smartchat_community_member_role",{p_community_id:id,p_user_id:userId,p_new_role:newRole});if(error)throw error;showNotice("Member role updated.");await loadMembers()}catch(err){showNotice(err.message||"Could not update member role.");s.disabled=false;s.value=""}});
$("#community-members").addEventListener("click",async e=>{const b=e.target.closest("[data-remove-user]");if(!b)return;if(!confirm("Remove this member from the community?"))return;b.disabled=true;try{const{error}=await sb.rpc("moderate_smartchat_community_member",{p_community_id:id,p_user_id:b.dataset.removeUser,p_action:"remove",p_reason:"Removed by community moderator",p_expires_at:null});if(error)throw error;showNotice("Member removed.");await loadMembers()}catch(err){showNotice(err.message||"Could not remove this member.");b.disabled=false}});
async function loadCommunity(){
 const{data,error}=await sb.from("community_groups").select("id,name,description,visibility,join_policy,created_at,created_by").eq("id",id).single();if(error)throw error;communityData=data;
 $("#community-name").textContent=data.name;$("#community-title").textContent=data.name;$("#community-description").textContent=data.description||"Welcome to this community.";
 $("#community-avatar").textContent=(data.name||"C").trim().slice(0,1).toUpperCase();$("#community-cover-initial").textContent=(data.name||"C").trim().slice(0,1).toUpperCase();
 $("#community-visibility").textContent=data.visibility==="private"?"Private community":"Public community";
 const{data:membership,error:me}=await sb.from("community_members").select("role,status").eq("community_id",id).eq("user_id",session.user.id).maybeSingle();if(me)throw me;
 if(!membership||membership.status!=="active")throw new Error("Join this community first to view its channels.");
 communityRole=membership.role;$("#community-role").textContent=communityRole.charAt(0).toUpperCase()+communityRole.slice(1);
 inviteButton.hidden=!["owner","admin"].includes(communityRole);addChannelButton.hidden=!["owner","admin"].includes(communityRole);
 await Promise.all([loadRequests(),loadMembers()]);
 const{data:channels,error:ce}=await sb.from("community_channels").select("id,name,description,channel_type,sort_order").eq("community_id",id).order("sort_order");if(ce)throw ce;
 if(!channels?.length){$("#community-channels").innerHTML='<p class="community-notice">No channels have been created yet.</p>';return}
 $("#community-channels").innerHTML=channels.map((c,i)=>'<button class="community-channel '+(!i?"active":"")+'" data-id="'+c.id+'" data-name="'+esc(c.name)+'" data-type="'+c.channel_type+'"><span class="community-channel-symbol">'+(c.channel_type==="announcement"?"📢":c.channel_type==="qa"?"❔":c.channel_type==="news"?"▤":"#")+'</span><span><strong>'+esc(c.name)+'</strong><small>'+esc(c.description||({announcement:"Community announcements",qa:"Questions and answers",news:"News and updates",chat:"Group conversation"}[c.channel_type]||"Channel"))+'</small></span><span class="community-channel-chevron">›</span></button>').join("");
 document.querySelectorAll(".community-channel").forEach(b=>b.addEventListener("click",()=>selectChannel(b.dataset.id,b.dataset.name,b,b.dataset.type)));
 const first=document.querySelector(".community-channel");await selectChannel(channels[0].id,channels[0].name,first,channels[0].channel_type);
}
async function selectChannel(channelId,name,button,type){
 activeChannel=channelId;document.querySelectorAll(".community-channel").forEach(x=>x.classList.toggle("active",x===button));
 $("#channel-title").textContent=name;$("#channel-subtitle").textContent=type==="announcement"?"Official updates from community admins":"Community conversation";
 $("#community-composer").hidden=type==="announcement"&&!["owner","admin","moderator"].includes(communityRole);
 if(liveChannel){await sb.removeChannel(liveChannel);liveChannel=null}
 await loadMessages();liveChannel=sb.channel("community-channel-"+channelId).on("postgres_changes",{event:"*",schema:"public",table:"channel_messages",filter:"channel_id=eq."+channelId},()=>loadMessages()).subscribe();
}
async function loadMessages(){
 if(!activeChannel)return;
 const{data,error}=await sb.from("channel_messages").select("id,sender_id,body,created_at,pinned_at").eq("channel_id",activeChannel).is("deleted_at",null).order("created_at",{ascending:true}).limit(100);if(error)throw error;
 const ids=[...new Set((data||[]).map(m=>m.sender_id))];
 const{data:profiles}=ids.length?await sb.from("profiles").select("id,display_name,avatar_url").in("id",ids):{data:[]};
 const byId=new Map((profiles||[]).map(p=>[p.id,p]));
 $("#community-messages").innerHTML=(data||[]).map(m=>{const p=byId.get(m.sender_id)||{},mine=m.sender_id===session.user.id;return '<article class="community-message '+(mine?"mine":"")+'">'+(!mine?'<strong>'+esc(p.display_name||"Community member")+'</strong>':"")+(m.pinned_at?'<span class="community-pinned-label">Pinned</span>':"")+esc(m.body)+'<small>'+new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+'</small></article>'}).join("")||'<p class="community-notice">No messages in this channel yet.</p>';
 $("#community-messages").scrollTop=$("#community-messages").scrollHeight;
}
addChannelButton.addEventListener("click",()=>{$("#community-add-channel-form").hidden=!$("#community-add-channel-form").hidden});
$("#community-add-channel-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter,name=$("#community-new-channel-name").value.trim();if(!name)return;b.disabled=true;try{const{error}=await sb.rpc("create_smartchat_community_channel",{p_community_id:id,p_name:name,p_description:"",p_channel_type:$("#community-new-channel-type").value});if(error)throw error;$("#community-new-channel-name").value="";$("#community-add-channel-form").hidden=true;await loadCommunity()}catch(err){showNotice(err.message||"Could not create channel.")}finally{b.disabled=false}});
$("#community-menu-toggle").addEventListener("click",()=>{$("#community-menu").hidden=!$("#community-menu").hidden});
document.addEventListener("click",e=>{if(!e.target.closest("#community-menu")&&!e.target.closest("#community-menu-toggle"))$("#community-menu").hidden=true});
$("#community-menu").addEventListener("click",async e=>{const b=e.target.closest("[data-action]");if(!b)return;$("#community-menu").hidden=true;const action=b.dataset.action;if(action==="info"){const d=communityData;$("#community-info-content").innerHTML='<h3>'+esc(d.name)+'</h3><p>'+esc(d.description||"No description")+'</p><dl><dt>Privacy</dt><dd>'+esc(d.visibility)+'</dd><dt>Joining</dt><dd>'+esc(d.join_policy==="approval"?"Admin approval":"Open")+'</dd><dt>Your role</dt><dd>'+esc(communityRole)+'</dd><dt>Created</dt><dd>'+new Date(d.created_at).toLocaleDateString()+'</dd><dt>Members</dt><dd>'+allMembers.length+'</dd></dl>';openDialog("community-info-dialog")}else if(action==="invite"){openDialog("community-invite-dialog")}else if(action==="report"){openDialog("community-report-dialog")}else if(action==="leave"){if(!confirm("Exit this community? You will lose access to its channels."))return;try{const{error}=await sb.rpc("leave_smartchat_community",{p_community_id:id});if(error)throw error;location.href="./communities.html"}catch(err){showNotice(err.message||"Could not leave this community.")}}});
inviteButton.addEventListener("click",()=>openDialog("community-invite-dialog"));
$("#community-invite-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;b.textContent="Creating link…";const days=$("#community-invite-expiry").value,uses=$("#community-invite-uses").value;const expires=days?new Date(Date.now()+Number(days)*86400000).toISOString():null;try{const{data:token,error}=await sb.rpc("create_smartchat_community_invite",{p_community_id:id,p_expires_at:expires,p_max_uses:uses?Number(uses):null});if(error)throw error;const link=new URL("./community-room.html",location.href);link.searchParams.set("invite",token);try{await navigator.clipboard.writeText(link.href);$("#community-invite-notice").textContent="Invite link copied. Share it with people you want to invite."}catch{window.prompt("Copy this invite link:",link.href);$("#community-invite-notice").textContent="Your invite link is ready."}}catch(err){$("#community-invite-notice").textContent=err.message||"Could not create invite link."}finally{b.disabled=false;b.textContent="Create invite link"}});
$("#community-report-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const{error}=await sb.from("community_reports").insert({community_id:id,reporter_id:session.user.id,target_type:"community",target_id:id,reason:$("#community-report-reason").value.trim()});if(error)throw error;$("#community-report-notice").textContent="Report submitted. Thank you for helping keep Smart Chat safe.";$("#community-report-reason").value=""}catch(err){$("#community-report-notice").textContent=err.message||"Could not submit report."}finally{b.disabled=false}});
$("#community-composer").addEventListener("submit",async e=>{e.preventDefault();if(!activeChannel)return;const input=$("#community-message"),body=input.value.trim();if(!body)return;const b=e.submitter;b.disabled=true;try{const{error}=await sb.from("channel_messages").insert({channel_id:activeChannel,sender_id:session.user.id,body});if(error)throw error;input.value="";await loadMessages()}catch(err){showNotice(err.message||"Message was not sent.")}finally{b.disabled=false}});
try{await loadCommunity()}catch(e){showNotice(e.message||"Could not open this community.");$("#community-channels").innerHTML='<p class="community-notice">'+esc(e.message)+'</p>';$("#community-composer").hidden=true}
