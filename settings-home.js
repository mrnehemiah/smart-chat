const groups=[
["PERSONAL","Your account and privacy",[
["account","Account","Personal information and account security","user-round","green"],
["privacy","Privacy","Control who can see your information","shield-check","blue"],
["avatar","Avatar","Create and customize your avatar","smile","violet"],
["security","Security","Encryption and account protection","lock-keyhole","teal"],
["linkedDevices","Linked Devices","Manage connected devices","monitor-smartphone","blue"]]],
["APP PREFERENCES","Make Smart Chat work your way",[
["chats","Chats","Themes, wallpaper, backup and chat history","message-circle","green"],
["notifications","Notifications","Messages, groups and calls","bell","orange"],
["storage","Storage and Data","Storage, network and media quality","database","gray"],
["language","App Language","Choose your preferred language","languages","teal"]]],
["SUPPORT","Help and discover Smart Chat",[
["help","Help and Support","Help center and contact support","circle-help","teal"],
["invite","Invite a Friend","Share Smart Chat with your friends","user-plus","pink"],
["about","About","Version, terms and policies","info","gray"]]]
];
const icons={
"user-round":'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
"shield-check":'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
"smile":'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
"lock-keyhole":'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
"monitor-smartphone":'<rect x="2" y="4" width="14" height="12" rx="2"/><path d="M6 20h7m-3.5-4v4M19 8h2.5v12H13v-2"/>',
"message-circle":'<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8 8 0 0 1-4-.9L3 20l1.5-4A7 7 0 0 1 4 12a8 8 0 1 1 16-.5Z"/>',
"bell":'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
"database":'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
"languages":'<path d="M4 5h12M10 3v2m-4 0c0 5 3 8 7 10m-9-2c3-1 6-4 7-8m3 14 4-10 4 10m-6-3h5"/>',
"circle-help":'<circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.6 2.6 0 1 1 4.5 1.8c-1.2 1.1-2 1.3-2 3.2M12 17.5h.01"/>',
"user-plus":'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-3v6m-3-3h6"/>',
"info":'<circle cx="12" cy="12" r="10"/><path d="M12 11v5m0-8h.01"/>'
};
const root=document.querySelector(".settings-detail");if(!root)return;
document.querySelectorAll(".settings-group").forEach(n=>{n.dataset.settingsLegacy="true";n.hidden=true;});
const banner=document.querySelector(".settings-account-banner");
const search=document.createElement("div");search.className="settings-search-wrap";search.innerHTML='<label class="settings-search"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input id="settings-search" type="search" placeholder="Search settings" aria-label="Search settings"></label>';
banner.insertAdjacentElement("afterend",search);
const area=document.createElement("div");area.id="settings-home-groups";root.insertAdjacentElement("beforebegin",area);
function render(q=""){area.innerHTML="";const query=q.trim().toLowerCase();groups.forEach(([heading,desc,items])=>{const visible=items.filter(x=>(x[1]+" "+x[2]).toLowerCase().includes(query));if(!visible.length)return;const section=document.createElement("section");section.className="settings-group";section.innerHTML='<div class="settings-group-title"><span>'+heading+'</span><small>'+desc+'</small></div>'+visible.map(([key,title,subtitle,icon,color])=>'<button class="settings-row" data-open-settings="'+key+'"><i class="settings-row-icon '+color+'"><svg viewBox="0 0 24 24">'+icons[icon]+'</svg></i><span><strong>'+title+'</strong><small>'+subtitle+'</small></span><b>›</b></button>').join("");area.append(section)})}
render();search.querySelector("input").addEventListener("input",e=>render(e.target.value));
area.addEventListener("click",e=>{const b=e.target.closest("[data-open-settings]");if(!b)return;const key=b.dataset.openSettings;if(key==="avatar"||key==="linkedDevices"){if(key==="avatar")location.href="./profile.html";else location.href="./devices.html";return}const proxy=document.querySelector('[data-settings="'+key+'"]');if(proxy)proxy.click();else if(key==="invite"){const url=location.origin+location.pathname.replace(/settings\.html$/,"signup.html");if(navigator.share)navigator.share({title:"Join me on Smart Chat",url}).catch(()=>{});else navigator.clipboard?.writeText(url)}});
banner.addEventListener("click",()=>location.href="./profile.html");
const style=document.createElement("style");style.textContent='.settings-group[data-settings-legacy="true"][hidden]{display:none!important}.settings-search-wrap{padding:0 15px 15px}.settings-search{height:48px;display:flex;align-items:center;gap:10px;padding:0 14px;border:1px solid #e4eee7;border-radius:15px;background:#fff;box-shadow:0 5px 15px rgba(22,75,50,.035);color:#7d9587}.settings-search svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;flex:none}.settings-search input{width:100%;border:0;outline:0;background:transparent;color:#244637;font:inherit;font-size:12px}.settings-search input::placeholder{color:#9aa99f}.settings-group{overflow:hidden}.settings-row{min-height:70px}.settings-row-icon{box-shadow:inset 0 1px 0 #ffffffcc,0 4px 8px #184d340f;border:1px solid #ffffffcc}.settings-row>b{width:25px;height:25px;display:grid;place-items:center;border-radius:9px;background:#f5f9f6;font-size:19px}.settings-account-banner{cursor:pointer}@media(min-width:600px){.settings-search-wrap{padding-left:22px;padding-right:22px}}';document.head.append(style);
