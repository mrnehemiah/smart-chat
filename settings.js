import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:{getItem:k=>localStorage.getItem(k)??sessionStorage.getItem(k),setItem:(k,v)=>{(sessionStorage.getItem(k)&&!localStorage.getItem(k)?sessionStorage:localStorage).setItem(k,v)},removeItem:k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)}}}});
const $=s=>document.querySelector(s),notice=$("#settings-message");
const {data:{session},error}=await sb.auth.getSession();if(error)throw error;if(!session){const next=document.body.dataset.page==="privacy"?"privacy-settings.html":document.body.dataset.page==="notifications"?"notifications-settings.html":document.body.dataset.page==="account"?"account.html":"settings.html";location.replace("./index.html?next="+encodeURIComponent(next));throw Error("No session")}
const user=session.user;let profile={};const {data,error:profileError}=await sb.from("profiles").select("*").eq("id",user.id).maybeSingle();if(profileError)throw profileError;profile=data||{};
const settingsName=$("#settings-name"),settingsEmail=$("#settings-email"),settingsAvatar=$("#settings-avatar");if(settingsName)settingsName.textContent=profile.display_name||user.user_metadata?.display_name||"SmartChat Account";if(settingsEmail)settingsEmail.textContent=user.email||user.phone||"SmartChat Account";if(settingsAvatar)settingsAvatar.textContent=((settingsName?.textContent||profile.display_name||user.user_metadata?.display_name||"S").trim().charAt(0)||"S").toUpperCase();
const labels={account:"Taarifa za akaunti",privacy:"Dhibiti faragha yako",security:"Linda akaunti yako",notifications:"Simamia arifa zako",appearance:"Badili muonekano",language:"Lugha ya programu",storage:"Matumizi ya kifaa",help:"Msaada wa SmartChat",about:"Kuhusu programu"};
function msg(t){notice.textContent=t}
function open(title,sub,html){$("#settings-title").textContent=title;$("#settings-subtitle").textContent=sub||"";$("#settings-content").innerHTML=html;$("#settings-detail").classList.remove("hidden");document.querySelectorAll(".settings-group,.settings-account-banner").forEach(x=>x.classList.add("hidden"))}
function home(){$("#settings-detail").classList.add("hidden");$("#settings-detail").classList.remove("privacy-screen");document.body.classList.remove("privacy-screen-active");document.querySelector(".settings-header")?.classList.remove("hidden");$("#settings-search-wrap")?.classList.add("hidden");document.querySelectorAll(".settings-group:not([data-settings-legacy]),.settings-account-banner").forEach(x=>x.classList.remove("hidden"));document.querySelectorAll(".settings-group[data-settings-legacy]").forEach(x=>{x.hidden=true;x.classList.add("hidden")})}
async function save(patch){const{error}=await sb.from("profiles").update(patch).eq("id",user.id);if(error)throw error;profile={...profile,...patch}}
function field(label,id,value,type="text"){return '<label class="settings-field"><span>'+label+'</span><input id="'+id+'" type="'+type+'" value="'+String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'"></label>'}
function errorLine(){return '<p class="settings-error" id="settings-error" aria-live="polite"></p>'}

function account(){
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const name=profile.display_name||user.user_metadata?.display_name||"Smart Chat Account";
 const email=user.email||"No email address";
 const phone=user.phone||user.user_metadata?.phone_number||"Not added";
 const icons={
 shield:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>',
 key:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8 2 2-2 2 2 2-3 3-2-2-3 3"/></svg>',
 lock:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>',
 mail:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
 phone:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3c0 1-1 2-2 2C10 19 5 14 5 5c0-1 1-2 2-2z"/></svg>',
 user:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
 id:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.8-2 5.2-2 6 0m3-5h3m-3 3h3"/></svg>',
 file:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5m-9 4h5m-5 4h5"/></svg>',
 trash:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16m-10 0V4h4v3m-8 0 1 14h10l1-14m-8 4v6m4-6v6"/></svg>'
 };
 const row=(key,title,desc,id,danger=false)=>'<button type="button" class="account-menu-row'+(danger?' is-danger':'')+'" id="'+id+'"><span class="account-menu-icon">'+icons[key]+'</span><span class="account-menu-copy"><b>'+title+'</b><small>'+desc+'</small></span><span class="account-menu-chevron" aria-hidden="true">›</span></button>';
 open("Account","Manage your Smart Chat account",
 '<div class="account-profile-summary"><div class="account-profile-avatar">'+esc(name.trim().charAt(0).toUpperCase())+'</div><div class="account-profile-copy"><strong>'+esc(name)+'</strong><small>'+esc(email)+'</small><a href="./profile.html">Edit profile</a></div></div>'+
 '<div class="account-settings-section"><h3>SECURITY</h3>'+
 row("shield","Security notifications","Alerts for new logins and important changes","account-security-notices")+
 row("key","Passkeys","Use your device security to sign in","account-passkeys")+
 row("lock","Change password","Update your account password","account-change-password")+
 row("lock","Two-step verification","Add extra protection to your account","account-mfa")+'</div>'+
 '<div class="account-settings-section"><h3>ACCOUNT DETAILS</h3>'+
 row("mail","Email address",esc(email),"account-change-email")+
 row("phone","Change number",esc(phone),"account-change-phone")+
 row("user","Username management",(profile.username?'@'+esc(profile.username):"Set your unique username")+" · 30-day change cooldown","account-username-info")+
 row("id","Account ID","View, copy and share your unique account ID","account-id-info")+'</div>'+
 '<div class="account-settings-section"><h3>ACCOUNT MANAGEMENT</h3>'+
 row("file","Request account information","Get a copy of your account information","account-info-request")+
 row("trash","Delete account","Permanently delete your Smart Chat account","account-delete",true)+'</div>'+
 '<p class="settings-error" id="settings-error" aria-live="polite"></p>');



 $("#account-change-email").onclick=()=>{open("Change email","A confirmation link will be sent to your new email address.",field("New email address","account-new-email",user.email||"","email")+'<button class="settings-primary" id="account-email-save">Send confirmation</button>'+errorLine());$("#account-email-save").onclick=async()=>{const email=$("#account-new-email").value.trim().toLowerCase(),b=$("#account-email-save");if(!email||!$("#account-new-email").checkValidity()){$("#settings-error").textContent="Enter a valid email address.";return}b.disabled=true;try{const{error}=await sb.auth.updateUser({email});if(error)throw error;$("#settings-error").textContent="Confirmation sent. Your email changes after you confirm the link."}catch(e){$("#settings-error").textContent=e.message}finally{b.disabled=false}}};
 $("#account-change-phone").onclick=()=>{open("Change phone number","WhatsApp-style SMS verification. SMS delivery requires a configured provider.",field("New phone number (international format)","account-new-phone",user.phone||"","tel")+'<button class="settings-primary" id="account-phone-send">Send verification code</button>'+errorLine());$("#account-phone-send").onclick=async()=>{const phone=$("#account-new-phone").value.trim(),b=$("#account-phone-send");if(!/^\\+[1-9]\\d{7,14}$/.test(phone)){$("#settings-error").textContent="Use international format, for example +2557XXXXXXXX.";return}b.disabled=true;try{const{error}=await sb.auth.updateUser({phone});if(error)throw error;$("#settings-content").insertAdjacentHTML("beforeend",field("SMS verification code","account-phone-otp","")+'<button class="settings-primary" id="account-phone-verify">Verify phone number</button>');$("#settings-error").textContent="Code requested. Enter the SMS code to finish.";$("#account-phone-verify").onclick=async()=>{const token=$("#account-phone-otp").value.trim(),{error}=await sb.auth.verifyOtp({phone,token,type:"phone_change"});$("#settings-error").textContent=error?error.message:"Phone number verified."}}catch(e){$("#settings-error").textContent=e.message}finally{b.disabled=false}}};
 $("#account-change-password").onclick=()=>{open("Change password","Enter your current password, then choose a new one.",field("Current password","account-current-password","","password")+field("New password","account-new-password","","password")+field("Confirm new password","account-confirm-password","","password")+'<button class="settings-primary" id="account-password-save">Update password</button>'+errorLine());$("#account-password-save").onclick=async()=>{const current=$("#account-current-password").value,next=$("#account-new-password").value,confirm=$("#account-confirm-password").value,b=$("#account-password-save");if(!current||next.length<12||next!==confirm){$("#settings-error").textContent="Enter your current password. New passwords must match and contain at least 12 characters.";return}b.disabled=true;try{const{error:re}=await sb.auth.signInWithPassword({email:user.email,password:current});if(re)throw new Error("Current password could not be verified.");const{error}=await sb.auth.updateUser({password:next});if(error)throw error;$("#settings-error").textContent="Password updated successfully."}catch(e){$("#settings-error").textContent=e.message}finally{b.disabled=false}}};
 $("#account-mfa").onclick=async()=>{open("Two-step verification","Authenticator-based verification is currently supported. PIN, recovery email and recovery codes are planned additions.",'<p class="settings-help-copy">Set up an authenticator app such as Google Authenticator or Microsoft Authenticator.</p><button class="settings-primary" id="account-mfa-start">Set up authenticator</button>'+errorLine());$("#account-mfa-start").onclick=async()=>{const b=$("#account-mfa-start");b.disabled=true;try{const{data,error}=await sb.auth.mfa.enroll({factorType:"totp",friendlyName:"Smart Chat authenticator"});if(error)throw error;$("#settings-content").insertAdjacentHTML("beforeend",'<div class="settings-info-tile"><strong>Scan this QR code</strong><img alt="Authenticator setup QR code" style="display:block;width:190px;max-width:100%;margin:12px auto" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data.totp.qr_code)+'"><small>Or enter this setup key manually:</small><strong>'+esc(data.totp.secret)+'</strong></div>'+field("6-digit verification code","account-mfa-code","")+'<button class="settings-primary" id="account-mfa-verify">Verify and enable</button>');$("#account-mfa-verify").onclick=async()=>{try{const{data:challenge,error:ce}=await sb.auth.mfa.challenge({factorId:data.id});if(ce)throw ce;const{error:ve}=await sb.auth.mfa.verify({factorId:data.id,challengeId:challenge.id,code:$("#account-mfa-code").value.trim()});if(ve)throw ve;$("#settings-error").textContent="Two-step verification enabled."}catch(e){$("#settings-error").textContent=e.message}}}catch(e){$("#settings-error").textContent=e.message}finally{b.disabled=false}}};
 $("#account-passkeys").onclick=()=>open("Passkeys","Fingerprint, Face Recognition and device screen-lock sign-in.",'<div class="settings-info-tile"><strong>Passkeys are not connected yet</strong><p class="settings-help-copy">Passkeys require WebAuthn challenge generation and server-side verification. They will remain unavailable until that secure service is deployed.</p></div>');
 $("#account-username-info").onclick=()=>open("Username management","Your selected policy: unique username with a 30-day cooldown.",'<div class="settings-info-tile"><strong>Username change is not enabled yet</strong><p class="settings-help-copy">Availability checks, uniqueness and the 30-day cooldown must be enforced securely on the server before username changes are enabled.</p></div>');
 $("#account-id-info").onclick=()=>open("Account ID","Unique account identifier with copy, QR code and account lookup.",'<div class="settings-info-tile"><strong>Account ID tools are not connected yet</strong><p class="settings-help-copy">A stable ID and secure lookup endpoint are required before these tools can be enabled.</p></div>');
 $("#account-security-notices").onclick=()=>open("Security notifications","Alerts for new sign-ins and sensitive account changes.",'<div class="settings-info-tile"><strong>Security alerts are not connected yet</strong><p class="settings-help-copy">In-app and email alerts require a trusted server-side event pipeline.</p></div>');
 $("#account-info-request").onclick=()=>open("Request account information","Request a portable copy of your Smart Chat account data.",'<div class="settings-info-tile"><strong>Data export is not connected yet</strong><p class="settings-help-copy">A protected export job and download flow must be implemented before account data can be requested.</p></div>');
 $("#account-delete").onclick=()=>open("Delete account","Review the secure account deletion process.",'<div class="settings-info-tile"><strong>Secure deletion is not enabled yet</strong><p class="settings-help-copy">Deletion must revoke sessions and remove or anonymize related data through a protected server-side function. It cannot safely run from this public app page.</p></div>');
}
if(document.body.dataset.page==="account")account();if(document.body.dataset.page==="privacy")privacy();if(document.body.dataset.page==="notifications")notifications();
const privacyFields=[
 ["last_seen","Last Seen","WHO CAN SEE MY PERSONAL INFORMATION","Control when people can see the last time you were active.","everyone"],
 ["online_status","Online Status","WHO CAN SEE MY PERSONAL INFORMATION","Choose who can see when you are online.","everyone"],
 ["profile_photo","Profile Photo","WHO CAN SEE MY PERSONAL INFORMATION","Control who can view your profile picture.","everyone"],
 ["cover_photo","Cover Photo","WHO CAN SEE MY PERSONAL INFORMATION","Control who can view your profile cover image.","everyone"],
 ["about","About","WHO CAN SEE MY PERSONAL INFORMATION","Choose who can read your About information.","everyone"],
 ["phone","Phone Number","WHO CAN SEE MY PERSONAL INFORMATION","Control who can see your phone number.","nobody"],
 ["joined_date","Joined Date","WHO CAN SEE MY PERSONAL INFORMATION","Choose who can see when you joined Smart Chat.","everyone"],
 ["activity_status","Activity Status","WHO CAN SEE MY PERSONAL INFORMATION","Control visibility of your activity status.","everyone"],
 ["profile_music","Profile Music","WHO CAN SEE MY PERSONAL INFORMATION","Choose who can see the music on your profile.","everyone"],
 ["profile_background","Profile Background","WHO CAN SEE MY PERSONAL INFORMATION","Control who can view your profile background.","everyone"],
 ["read_receipts","Read Receipts","MESSAGING & CONNECTIONS","Choose whether people can see when you have read their messages.","everyone"],
 ["groups_invitations","Groups & Invitations","MESSAGING & CONNECTIONS","Group invitation restrictions are not enforced yet; this control is unavailable.","everyone"]
];
const privacyChoices=[["everyone","Everyone"],["my_contacts","My Contacts"],["contacts_except","My Contacts Except… (not available yet)"],["nobody","Nobody"]];
const privacyNames=Object.fromEntries(privacyChoices);
function ensurePrivacyStyles(){
 if(document.getElementById("smartchat-privacy-styles"))return;
 const style=document.createElement("style");style.id="smartchat-privacy-styles";
 style.textContent=`
 .privacy-page-intro{display:flex;align-items:center;gap:14px;padding:17px;margin:4px 0 22px;border:1px solid rgba(112,126,255,.18);border-radius:20px;background:linear-gradient(135deg,rgba(83,105,255,.12),rgba(22,190,164,.08))}
 .privacy-shield,.privacy-detail-icon{width:46px;height:46px;flex:0 0 46px;display:grid;place-items:center;border-radius:15px;background:linear-gradient(145deg,#536dfe,#18bda4);color:#fff;font-size:22px;box-shadow:0 8px 22px rgba(75,103,240,.24)}
 .privacy-page-intro strong{display:block;font-size:15px}.privacy-page-intro p{margin:4px 0 0;font-size:12px;line-height:1.5;opacity:.72}
 .privacy-settings-section{margin:0 0 20px}.privacy-settings-section h3{font-size:10px;letter-spacing:1.25px;font-weight:800;opacity:.58;margin:0 0 9px;padding:0 3px}
 .privacy-setting-row{width:100%;display:flex;align-items:center;gap:10px;text-align:left;padding:14px 12px;border:1px solid rgba(128,140,165,.14);border-radius:15px;background:var(--settings-card,rgba(128,140,165,.055));color:inherit;margin:0 0 8px;cursor:pointer}
 .privacy-setting-row:active{transform:scale(.99)}.privacy-row-icon{width:40px;height:40px;flex:0 0 40px;display:grid;place-items:center;border:1px solid #fff;border-radius:14px;background:linear-gradient(145deg,#edfff5,#c4efd9);color:#078b68;box-shadow:inset 0 2px 3px #fff,0 5px 12px #174a3218}.privacy-row-icon svg,.privacy-shield svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.privacy-shield svg{width:24px;height:24px}.privacy-setting-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.privacy-setting-copy b{font-size:13px;font-weight:700}.privacy-setting-copy small{font-size:11px;line-height:1.4;opacity:.62}
 .privacy-setting-value{font-size:11px;font-weight:700;color:var(--accent,#6678f5);white-space:nowrap}.privacy-setting-chevron{font-size:23px;opacity:.45;line-height:1}
 .privacy-footnote{font-size:11px;line-height:1.6;margin:4px 2px 18px}.privacy-detail-icon{margin:8px auto 18px;width:54px;height:54px;border-radius:18px}
 .privacy-choice-list{display:grid;gap:9px;margin:16px 0}.privacy-choice-row{display:flex;align-items:center;gap:13px;padding:15px 13px;border:1px solid rgba(128,140,165,.17);border-radius:15px;cursor:pointer;background:var(--settings-card,rgba(128,140,165,.05))}
 .privacy-choice-row:has(input:checked){border-color:#6578f5;background:rgba(101,120,245,.09)}.privacy-choice-radio input{position:absolute;opacity:0;pointer-events:none}
 .privacy-choice-radio i{width:19px;height:19px;border:2px solid rgba(128,140,165,.55);border-radius:50%;display:block;position:relative}
 .privacy-choice-radio input:checked+i{border-color:#6678f5}.privacy-choice-radio input:checked+i:after{content:"";position:absolute;inset:4px;border-radius:50%;background:#6678f5}
 .privacy-choice-row>span:last-child{display:flex;flex-direction:column;gap:4px}.privacy-choice-row b{font-size:13px}.privacy-choice-row small{font-size:11px;opacity:.62}

 .settings-detail>header .privacy-header-search{display:none}.settings-detail.privacy-screen{margin:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}
 body.privacy-screen-active .settings-header,body.privacy-screen-active .settings-profile,body.privacy-screen-active #settings-search-wrap{display:none!important}
 body.privacy-screen-active .settings-page{padding-top:calc(14px + env(safe-area-inset-top))}
 .privacy-screen>header{display:flex;align-items:center;gap:13px;margin:0 0 20px;padding:2px 0 14px}
 .privacy-screen>header button:first-child{width:43px;height:43px;flex:none;border:1px solid #fff;border-radius:15px;background:linear-gradient(145deg,#fff,#dff6e9);color:#078b68;box-shadow:0 5px 14px #174a3218;font-size:25px}
 .privacy-screen>header h2{font-size:25px;letter-spacing:-.6px;font-weight:850;color:#193b30}
 .privacy-screen>header small{font-size:12px;color:#71867c}
 .privacy-screen>header .privacy-header-search{display:grid;position:relative;place-items:center;margin-left:auto;width:43px;height:43px;border:0;border-radius:15px;background:linear-gradient(145deg,#e9fff3,#b9ead3);color:#078b68;box-shadow:inset 0 2px 3px #fff,0 7px 17px #164b321c;font-size:0}
 .privacy-screen>header .privacy-header-search:before{content:"";display:block;width:13px;height:13px;border:2px solid currentColor;border-radius:50%;margin:auto;transform:translate(-2px,-2px)}
 .privacy-screen>header .privacy-header-search:after{content:"";position:absolute;width:8px;height:2px;background:currentColor;transform:translate(7px,5px) rotate(45deg);border-radius:2px}
 .privacy-page-intro{border:1px solid #fff;border-radius:22px;background:linear-gradient(130deg,#fff 0%,#f4fff8 100%);box-shadow:0 8px 22px #174a3210}
 .privacy-shield,.privacy-detail-icon{background:linear-gradient(145deg,#e4fff0,#b8efd2);color:#078b68;box-shadow:0 6px 16px #078b6818}
 .privacy-settings-section{padding:15px 15px 7px;margin:0 0 15px;border:1px solid #fff;border-radius:22px;background:#fff;box-shadow:0 7px 22px #174a3210}
 .privacy-settings-section h3{color:#078b68;letter-spacing:1.2px}
 .privacy-setting-row{border:0;border-bottom:1px solid #edf3ef;border-radius:0;background:transparent;padding:14px 2px;margin:0;min-height:61px}
 .privacy-setting-row:last-child{border-bottom:0}
 .privacy-setting-copy b{font-size:13px;color:#244438}
 .privacy-setting-copy small{font-size:11px;color:#87988f}
 .privacy-setting-value{color:#078b68;font-weight:750}
 .privacy-setting-chevron{color:#a0b0a8}
 .privacy-search-input{width:100%;height:44px;margin:0 0 15px;padding:0 14px;border:1px solid #dcece3;border-radius:14px;background:#fff;color:#193b30;font:inherit;outline:none}
 .privacy-search-input[hidden]{display:none}
 @media(prefers-color-scheme:dark){body.privacy-screen-active .privacy-screen>header h2{color:#e2f3e9}.privacy-screen .privacy-page-intro,.privacy-screen .privacy-settings-section{background:#172b23;border-color:#294438}.privacy-screen .privacy-setting-row{border-color:#263d33}.privacy-screen .privacy-setting-copy b{color:#e2f3e9}.privacy-screen .privacy-setting-copy small{color:#9ab0a4}.privacy-screen .privacy-search-input{background:#172b23;color:#e2f3e9;border-color:#294438}.privacy-screen>header button:first-child{background:#203b30;color:#7ee0b2;border-color:#294438}}
 @media(max-width:420px){.privacy-setting-row{padding:13px 10px;gap:7px}.privacy-setting-value{font-size:10px}}
 `;
 document.head.appendChild(style);
}
let privacyDetailOpen=false;
function activatePrivacyScreen(){$("#settings-detail").classList.add("privacy-screen");document.body.classList.add("privacy-screen-active");document.querySelector(".settings-header")?.classList.add("hidden");const search=$("#settings-privacy-search-toggle");if(search)search.hidden=$("#settings-title").textContent!=="Privacy";}
function privacy(){
 ensurePrivacyStyles();
 const p=profile.profile_privacy||{};
 const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const groups=["WHO CAN SEE MY PERSONAL INFORMATION","MESSAGING & CONNECTIONS"];
 const summary=k=>k==="groups_invitations"?"Not active yet":(privacyNames[p[k]||privacyFields.find(x=>x[0]===k)?.[4]||"everyone"]||"Everyone");
 const privacyIcons={last_seen:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',online_status:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>',profile_photo:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',cover_photo:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>',about:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>',phone:'<svg viewBox="0 0 24 24"><path d="M7 3h3l2 5-2 2a14 14 0 0 0 4 4l2-2 5 2v3c0 1-1 2-2 2C10 19 5 14 5 5c0-1 1-2 2-2z"/></svg>',joined_date:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>',activity_status:'<svg viewBox="0 0 24 24"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>',profile_music:'<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',profile_background:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/></svg>',read_receipts:'<svg viewBox="0 0 24 24"><path d="m3 12 4 4L17 6m-4 10 2 2 6-7"/></svg>',groups_invitations:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c.5-3 2.5-5 6-5s5.5 2 6 5M17 8h5m-2.5-2.5v5"/></svg>',blocked_contacts:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></svg>'};
 const row=([k,label,group,desc,def])=>'<button type="button" class="privacy-setting-row" data-privacy-open="'+k+'"><span class="privacy-row-icon">'+(privacyIcons[k]||privacyIcons.about)+'</span><span class="privacy-setting-copy"><b>'+label+'</b><small>'+desc+'</small></span><span class="privacy-setting-value">'+esc(summary(k))+'</span><span class="privacy-setting-chevron" aria-hidden="true">›</span></button>';
 open("Privacy",labels.privacy,
 '<div class="privacy-page-intro"><div class="privacy-shield"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg></div><div><strong>Your privacy, your choice</strong><p>Chagua nani anaweza kuona taarifa zako na kuwasiliana nawe.</p></div></div>'+
 groups.map(g=>'<section class="privacy-settings-section"><h3>'+g+'</h3>'+privacyFields.filter(x=>x[2]===g).map(row).join("")+'</section>').join("")+
 '<section class="privacy-settings-section">'+
 '<button type="button" class="privacy-setting-row" data-privacy-open="blocked_contacts"><span class="privacy-row-icon"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></svg></span><span class="privacy-setting-copy"><b>Blocked Contacts</b><small>Manage people you have blocked.</small></span><span class="privacy-setting-value">Unavailable</span><span class="privacy-setting-chevron">›</span></button></section>'+
 '<input class="privacy-search-input" id="privacy-search-input" type="search" placeholder="Search privacy settings" aria-label="Search privacy settings" hidden><p class="settings-help-copy privacy-footnote">Your choices are saved to your Smart Chat account. Some audience options need the Contacts feature to be fully connected.</p>'+errorLine());
 activatePrivacyScreen();
 $("#settings-privacy-search-toggle")?.addEventListener("click",()=>{const q=$("#privacy-search-input");if(!q)return;q.hidden=!q.hidden;if(!q.hidden)q.focus();else{q.value="";document.querySelectorAll("[data-privacy-open]").forEach(x=>x.hidden=false)}});
 $("#privacy-search-input")?.addEventListener("input",e=>{const q=e.target.value.trim().toLowerCase();document.querySelectorAll("[data-privacy-open]").forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(q))});
 document.querySelectorAll("[data-privacy-open]").forEach(b=>b.onclick=()=>privacyDetail(b.dataset.privacyOpen));
}
function privacyDetail(key){
 if(key==="blocked_contacts"){
  open("Blocked Contacts","People you have blocked",
   '<div class="privacy-detail-icon">⊘</div><div class="settings-info-tile"><strong>Blocked contacts management</strong><p class="settings-help-copy">Blocking and unblocking are not available yet. This screen does not currently block messages or calls.</p></div>');
  activatePrivacyScreen();
  return;
 }
 const item=privacyFields.find(x=>x[0]===key);if(!item)return;
 const [k,label,group,desc,def]=item, p=profile.profile_privacy||{};
 const current=p[k]||def;
 open(label,desc,
 '<div class="privacy-detail-icon">✦</div><p class="settings-help-copy">Who can see '+label.toLowerCase()+'?</p>'+
 '<div class="privacy-choice-list">'+privacyChoices.map(([v,l])=>'<label class="privacy-choice-row"><span class="privacy-choice-radio"><input type="radio" name="privacy-choice" value="'+v+'" '+(current===v?"checked":"")+((v==="contacts_except"||key==="groups_invitations")?" disabled":"")+'><i></i></span><span><b>'+l+'</b><small>'+({everyone:"Anyone on Smart Chat",my_contacts:"People in your contacts",contacts_except:"Contact exclusion is not configured yet",nobody:"No one"}[v])+'</small></span></label>').join("")+'</div>'+
 (key==="read_receipts"?'<p class="settings-help-copy">When read receipts are off, you will not see read receipts from other people in one-to-one chats.</p>':"")+
 (key==="groups_invitations"?'<p class="settings-help-copy">Not active yet: group invitation restrictions are not enforced by the Groups service, so this preference cannot be saved as an effective protection.</p>':"")+
 '<button class="settings-primary" id="privacy-option-save">Save choice</button>'+errorLine());
 activatePrivacyScreen();
 $("#privacy-option-save").onclick=async()=>{
  const selected=document.querySelector('input[name="privacy-choice"]:checked')?.value;
  if(!selected)return;
  if(selected==="contacts_except"){$("#settings-error").textContent="My Contacts Except haijawashwa bado kwa sababu orodha ya contacts wa kuondoa haijaunganishwa.";return;}
  if(k==="groups_invitations"){$("#settings-error").textContent="Group invitation restrictions are not enforced yet.";return;}
  const b=$("#privacy-option-save");b.disabled=true;
  try{
   const next={...(profile.profile_privacy||{}),[k]:selected};
   await save({profile_privacy:next,...(k==="joined_date"?{joined_date_visible:selected!=="nobody"}:{})});
   msg(label+" privacy setting saved.");
   privacy();
  }catch(e){$("#settings-error").textContent=e.message}
  finally{b.disabled=false}
 };
}
const themes=[["emerald","Emerald"],["ocean","Ocean"],["sunset","Sunset"],["lavender","Lavender"],["dark","Dark"]];
function appearance(){const t=profile.profile_theme||{background_type:"gradient",background_value:"emerald"};open("Appearance",labels.appearance,'<p class="settings-help-copy">Chagua mandhari ya Profile yako. Mabadiliko yanahifadhiwa kwenye akaunti yako.</p><div class="settings-theme-grid">'+themes.map(([v,l])=>'<label class="theme-choice"><input type="radio" name="theme" value="'+v+'" '+((t.background_value||"emerald")===v?"checked":"")+'><span class="theme-swatch theme-'+v+'"></span><b>'+l+'</b></label>').join("")+'</div>'+field("Profile background photo (optional)","background-photo","","file")+'<button class="settings-primary" id="theme-save">Hifadhi Muonekano</button>'+errorLine());$("#theme-save").onclick=async()=>{const b=$("#theme-save"),file=$("#background-photo").files[0];b.disabled=true;try{const value=document.querySelector('input[name="theme"]:checked')?.value||"emerald";let patch={profile_theme:{background_type:"gradient",background_value:value}};if(file){if(!file.type.startsWith("image/")||file.size>5*1024*1024)throw Error("Picha lazima iwe chini ya MB 5.");const ext=(file.name.split(".").pop()||"jpg").replace(/[^a-z0-9]/gi,"");const path=user.id+"/profile/background-"+Date.now()+"."+ext;const{error}=await sb.storage.from("chat-media").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;patch.profile_background_path=path;patch.profile_theme={background_type:"photo",background_value:"photo"}}await save(patch);msg("Muonekano umehifadhiwa.");$("#settings-error").textContent="Mabadiliko yamehifadhiwa."}catch(e){$("#settings-error").textContent=e.message}finally{b.disabled=false}}}
function notifications(){
 const defaults={
  messages:{enabled:true,tone:"smart-pop",vibration:true,preview:true,popup:true,priority:"high"},
  groups:{enabled:true,mode:"all",tone:"soft-pulse",vibration:true,preview:true,muteUntil:""},
  calls:{enabled:true,voiceTone:"classic-ring",videoTone:"video-ring",vibration:true,missed:true,fullScreen:true},
  sounds:{enabled:true,volume:75,messageTone:"smart-pop",groupTone:"soft-pulse",callTone:"classic-ring"},
  vibration:{enabled:true,intensity:70,duration:350,messagePattern:"short",groupPattern:"double",callPattern:"heartbeat"},
  preview:{messages:true,groups:true,lockScreen:"sender-and-message",hideSensitive:false},
  light:{enabled:true,messageColor:"#16a36b",groupColor:"#4b91d1",callColor:"#9a70d6",duration:1500,pattern:"pulse"},
  custom:{enabled:true,perContact:true,perGroup:true,priority:true,allowMentionsWhenMuted:true},
  inApp:{enabled:true,banners:true,preview:true,sound:false,vibration:false,position:"top",duration:4},
  push:{enabled:true,messages:true,groups:true,calls:true,mediaPreview:false,privacy:"private",priority:"high"}
 };
 let prefs;try{const saved=JSON.parse(localStorage.getItem("smartchat-notification-settings-v2")||"null")||{};prefs=Object.fromEntries(Object.entries(defaults).map(([section,base])=>[section,{...base,...(saved[section]||{})}]));}catch{prefs=structuredClone(defaults);}
 let cloudReady=false;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const sections=[
  ["messages","Message Notifications","Ujumbe binafsi, preview, sauti na mtetemo","message"],
  ["groups","Group Notifications","Mentions, replies, sauti na mute","users"],
  ["calls","Call Notifications","Voice calls, video calls na missed calls","phone"],
  ["sounds","Notification Sounds","Chagua na jaribu sauti za arifa","music"],
  ["vibration","Vibration","Intensity, duration na vibration patterns","vibrate"],
  ["preview","Notification Preview","Faragha ya ujumbe kwenye lock screen","eye"],
  ["light","Notification Light","Rangi na mwonekano wa mwanga","light"],
  ["custom","Custom Notifications","Mapendeleo tofauti kwa mtu na kundi","sliders"],
  ["inApp","In-App Notifications","Banner zinazoonekana ndani ya Smart Chat","bell"],
  ["push","Push Notifications","Arifa za kifaa hata app ikiwa nyuma","send"]
 ];
 const field=(key,label,type,value,options=[],section="")=>{
  const id="notify-"+key;
  if(type==="toggle")return '<label class="nt-setting-row"><span>'+label+'</span><input id="'+id+'" type="checkbox" data-pref="'+key+'" '+(value?"checked":"")+'><i class="nt-switch"></i></label>';
  if(type==="select")return '<label class="nt-field"><span>'+label+'</span><select id="'+id+'" data-pref="'+key+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(value)===String(v)?"selected":"")+'>'+esc(t)+'</option>').join("")+'</select></label>';
  if(type==="range")return '<label class="nt-field"><span>'+label+' <b data-range-for="'+id+'">'+esc(value)+'</b></span><input id="'+id+'" type="range" min="0" max="100" value="'+(Number(value)||0)+'" data-pref="'+key+'"></label>';
  if(type==="number"){const max=section==="inApp"?30:5000;return '<label class="nt-field"><span>'+label+'</span><input id="'+id+'" type="number" min="1" max="'+max+'" step="1" value="'+Math.min(max,Math.max(1,Number(value)||1))+'" data-pref="'+key+'"></label>'}
  if(type==="color")return '<label class="nt-color-row"><span>'+label+'</span><input id="'+id+'" type="color" value="'+esc(value)+'" data-pref="'+key+'"></label>';
  return "";
 };
 const config={
  messages:[["enabled","Message Notifications","toggle"],["tone","Notification tone","select",[["smart-pop","Smart Pop"],["soft-pulse","Soft Pulse"],["classic","Classic"],["system","System default"]]],["vibration","Vibration","toggle"],["preview","Show message preview","toggle"],["popup","Show pop-up banner","toggle"],["priority","Priority","select",[["high","High"],["normal","Normal"],["low","Low"]]]],
  groups:[["enabled","Group Notifications","toggle"],["mode","Notify me about","select",[["all","All messages"],["mentions","Mentions only"],["replies","Replies and mentions"],["off","Off"]]],["tone","Group notification tone","select",[["soft-pulse","Soft Pulse"],["smart-pop","Smart Pop"],["classic","Classic"],["system","System default"]]],["vibration","Vibration","toggle"],["preview","Show message preview","toggle"]],
  calls:[["enabled","Incoming call notifications","toggle"],["voiceTone","Voice call ringtone","select",[["classic-ring","Classic Ring"],["gentle-ring","Gentle Ring"],["system","System default"]]],["videoTone","Video call ringtone","select",[["video-ring","Video Ring"],["classic-ring","Classic Ring"],["system","System default"]]],["vibration","Vibration","toggle"],["missed","Missed call notifications","toggle"],["fullScreen","Full-screen incoming call","toggle"]],
  sounds:[["enabled","Notification sounds","toggle"],["volume","Notification volume","range"],["messageTone","Message tone","select",[["smart-pop","Smart Pop"],["soft-pulse","Soft Pulse"],["classic","Classic"],["system","System default"]]],["groupTone","Group tone","select",[["soft-pulse","Soft Pulse"],["smart-pop","Smart Pop"],["classic","Classic"],["system","System default"]]],["callTone","Call ringtone","select",[["classic-ring","Classic Ring"],["gentle-ring","Gentle Ring"],["system","System default"]]]],
  vibration:[["enabled","Vibration","toggle"],["intensity","Vibration intensity","range"],["duration","Vibration duration (ms)","number"],["messagePattern","Message pattern","select",[["short","Short"],["double","Double"],["long","Long"]]],["groupPattern","Group pattern","select",[["double","Double"],["short","Short"],["long","Long"]]],["callPattern","Call pattern","select",[["heartbeat","Heartbeat"],["long","Long"],["double","Double"]]]],
  preview:[["messages","Message preview","toggle"],["groups","Group preview","toggle"],["lockScreen","Lock screen display","select",[["sender-and-message","Name and message"],["sender-only","Name only"],["hide-all","Hide all content"]]],["hideSensitive","Hide sensitive content","toggle"]],
  light:[["enabled","Notification light","toggle"],["messageColor","Message light color","color"],["groupColor","Group light color","color"],["callColor","Call light color","color"],["duration","Light duration (ms)","number"],["pattern","Light pattern","select",[["pulse","Pulse"],["flash","Flash"],["steady","Steady"]]]],
  custom:[["enabled","Allow custom notifications","toggle"],["perContact","Customize each contact","toggle"],["perGroup","Customize each group","toggle"],["priority","Allow priority overrides","toggle"],["allowMentionsWhenMuted","Allow mentions when group is muted","toggle"]],
  inApp:[["enabled","In-app notifications","toggle"],["banners","Floating banners","toggle"],["preview","Show message preview","toggle"],["sound","Play sound in app","toggle"],["vibration","Vibrate in app","toggle"],["position","Banner position","select",[["top","Top"],["bottom","Bottom"]]],["duration","Banner duration (seconds)","number"]],
  push:[["enabled","Push notifications","toggle"],["messages","New messages","toggle"],["groups","Group activity","toggle"],["calls","Incoming calls","toggle"],["mediaPreview","Show media previews","toggle"],["privacy","Lock-screen privacy","select",[["private","Private — hide content"],["sender","Show sender only"],["full","Show message and sender"]]],["priority","Delivery priority","select",[["high","High"],["normal","Normal"]]]]
 };
 const syncNotificationPrivacy=(source)=>{
  if(source==="preview"){
   const privatePreview=prefs.preview.hideSensitive||prefs.preview.lockScreen==="hide-all"||prefs.preview.messages===false||prefs.preview.groups===false;
   prefs.push.privacy=privatePreview?"private":prefs.preview.lockScreen==="sender-only"?"sender":"full";
  }else if(source==="push"){
   prefs.preview.lockScreen=prefs.push.privacy==="full"?"sender-and-message":prefs.push.privacy==="sender"?"sender-only":"hide-all";
   prefs.preview.hideSensitive=prefs.push.privacy==="private";
  }
  const hide=prefs.push.privacy==="private";
  try{
   const message={type:"SMARTCHAT_PRIVACY_SETTINGS",hideNotificationPreview:hide};
   navigator.serviceWorker?.controller?.postMessage(message);
   navigator.serviceWorker?.getRegistration?.().then(reg=>reg?.active?.postMessage(message)).catch(()=>{});
  }catch{}
 };
 const saveCloud=async(source)=>{
  syncNotificationPrivacy(source);
  localStorage.setItem("smartchat-notification-settings-v2",JSON.stringify(prefs));
  try{
   const {error}=await sb.from("notification_preferences").upsert({user_id:user.id,preferences:prefs,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(error)throw error;
   cloudReady=true;msg("Notification settings zimehifadhiwa kwenye akaunti yako.");
  }catch(e){
   cloudReady=false;msg("Zimehifadhiwa kwenye kifaa hiki. Usawazishaji wa akaunti haukupatikana; jaribu tena baadaye.");
   console.warn("Notification preferences cloud sync failed:",e);
  }
 };
 const get=(section,key)=>prefs[section]?.[key];
 const set=(section,key,value)=>{prefs[section]??={};prefs[section][key]=value};
 async function loadCloud(){
  try{
   const {data,error}=await sb.from("notification_preferences").select("preferences").eq("user_id",user.id).maybeSingle();
   if(error)throw error;
   if(data?.preferences)prefs=Object.fromEntries(Object.entries(defaults).map(([section,base])=>[section,{...base,...(data.preferences[section]||{})}]));
   syncNotificationPrivacy("push");
   cloudReady=true;
  }catch(e){cloudReady=false;console.warn("Notification preferences table not ready:",e)}
 }
 function showOverview(){
  open("Notifications","Customize your alerts and privacy",'<div class="nt-intro">Dhibiti ujumbe, vikundi, simu na arifa za Smart Chat.</div>'+sections.map(([key,title,desc,ico])=>'<button type="button" class="nt-menu-row" data-notify-open="'+key+'"><span class="nt-menu-icon">'+({message:'<svg viewBox="0 0 24 24"><path d="M4 5h16v12H9l-5 3z"/><path d="M8 9h8M8 13h5"/></svg>',users:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 19c.5-3 2.5-5 6-5s5.5 2 6 5M16 5.5a3 3 0 0 1 0 5.8M17 14c2.4.3 3.7 2 4 5"/></svg>',phone:'<svg viewBox="0 0 24 24"><path d="M7 3h3l2 5-2 2a14 14 0 0 0 4 4l2-2 5 2v3c0 1-1 2-2 2C10 19 5 14 5 5c0-1 1-2 2-2z"/></svg>',music:'<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',vibrate:'<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8m18-8v8M4.5 5.5v13m15-13v13"/></svg>',eye:'<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',light:'<svg viewBox="0 0 24 24"><path d="M9 18h6m-5 3h4m-2-20a7 7 0 0 0-4 12.7c.6.4 1 1.1 1 1.8h6c0-.7.4-1.4 1-1.8A7 7 0 0 0 12 1Z"/></svg>',sliders:'<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/></svg>',bell:'<svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',send:'<svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>'}[ico])+'</span><span class="nt-menu-copy"><b>'+title+'</b><small>'+desc+'</small></span><span class="nt-chevron">›</span></button>').join("")+'<p class="nt-footnote" id="nt-sync-state">'+(cloudReady?"Synced with your account":"Device storage active · Account sync unavailable")+'</p>');
  document.querySelectorAll("[data-notify-open]").forEach(b=>b.onclick=()=>showSection(b.dataset.notifyOpen));
 }
 function showSection(section){
  if(section==="custom"){showCustomOverrides();return;}
  const item=sections.find(x=>x[0]===section);if(!item)return;
  const [key,title,desc]=item;
  const rows=config[key].map(([name,label,type,options])=>field(name,label,type,get(key,name),options||[],key)).join("");
  open(title,desc,'<div class="nt-section-head"><button type="button" class="nt-back" id="nt-back" aria-label="Back">‹</button><div><b>'+title+'</b><small>'+desc+'</small></div></div><div class="nt-fields">'+rows+'</div>'+(key==="vibration"?'<button type="button" class="nt-secondary" id="nt-test-vibration">Test vibration</button>':"")+(key==="sounds"?'<button type="button" class="nt-secondary" id="nt-test-sound">Preview tone</button>':"")+(key==="light"?'<div class="nt-light-preview" id="nt-light-preview">Notification light preview</div>':"")+(key==="push"?'<p class="nt-note">Enable this browser as a push device. Delivery becomes active after secure VAPID keys are configured on the Supabase server.</p><button type="button" class="nt-secondary" id="nt-enable-push">Enable push on this device</button><button type="button" class="nt-secondary" id="nt-refresh-push">Manage registered devices</button><div id="nt-push-devices"></div>':"")+'<button type="button" class="settings-primary nt-save" id="nt-save">Save changes</button><button type="button" class="nt-reset" id="nt-reset">Reset this section</button><p class="settings-error" id="nt-error" aria-live="polite"></p>');
  $("#nt-back").onclick=showOverview;
  document.querySelectorAll("[data-pref]").forEach(el=>{
   el.addEventListener("input",()=>{const v=el.type==="checkbox"?el.checked:el.type==="range"||el.type==="number"?Number(el.value):el.value;set(key,el.dataset.pref,v);const badge=document.querySelector('[data-range-for="'+el.id+'"]');if(badge)badge.textContent=el.value;if(key==="light"&&el.type==="color")$("#nt-light-preview").style.background=el.value;});
   el.addEventListener("change",()=>{const v=el.type==="checkbox"?el.checked:el.type==="range"||el.type==="number"?Number(el.value):el.value;set(key,el.dataset.pref,v);});
  });
  $("#nt-save").onclick=async()=>{const b=$("#nt-save");b.disabled=true;try{await saveCloud(key);}finally{b.disabled=false}};
  $("#nt-reset").onclick=()=>{prefs[key]=clone(defaults[key]);showSection(key);msg("Mipangilio ya sehemu hii imerudishwa kwenye default. Bonyeza Save changes kuhifadhi.")};
  if(key==="vibration")$("#nt-test-vibration").onclick=()=>{if(navigator.vibrate)navigator.vibrate([80,50,80]);else $("#nt-error").textContent="Kifaa au browser hii haiungi mkono vibration API."};
  if(key==="sounds")$("#nt-test-sound").onclick=()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error();const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=660;gain.gain.value=Math.max(.02,Number(prefs.sounds.volume||75)/500);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.18);osc.onended=()=>ctx.close()}catch(e){$("#nt-error").textContent="Tone preview haipatikani kwenye browser hii."}};
  if(key==="light")$("#nt-light-preview").style.background=prefs.light.messageColor;
  if(key==="push"){$("#nt-enable-push").onclick=enablePush;$("#nt-refresh-push").onclick=managePushDevices;managePushDevices();}
 }
  async function showCustomOverrides(){
  if(prefs.custom.enabled===false){open("Custom Notifications","Custom notifications are turned off",'<p class="nt-note">Turn on “Allow custom notifications” in the Custom Notifications preferences to manage individual conversations.</p><button type="button" class="nt-secondary" id="nt-custom-back">Back</button>');$("#nt-custom-back").onclick=showOverview;return;}
  open("Custom Notifications","Set separate notification behavior for each contact or group",
   '<div class="nt-section-head"><button type="button" class="nt-back" id="nt-back" aria-label="Back">‹</button><div><b>Contact & group alerts</b><small>Overrides are saved to your Smart Chat account.</small></div></div><p class="nt-note">Choose a conversation, then adjust its alert behavior. These settings override your general notification defaults.</p><div class="nt-field"><span>Contact or group</span><select id="nt-custom-conversation"><option value="">Loading conversations…</option></select></div><div id="nt-custom-editor"><p class="nt-note">Select a conversation to customize its notifications.</p></div><p class="settings-error" id="nt-error" aria-live="polite"></p>');
  $("#nt-back").onclick=showOverview;
  const select=$("#nt-custom-conversation"), editor=$("#nt-custom-editor"), error=$("#nt-error");
  try{
   const {data:members,error:memberError}=await sb.from("conversation_members").select("conversation_id").eq("user_id",user.id).limit(500);
   if(memberError)throw memberError;
   const ids=[...new Set((members||[]).map(x=>x.conversation_id).filter(Boolean))];
   if(!ids.length){select.innerHTML='<option value="">No conversations yet</option>';return;}
   const [{data:conversations,error:conversationError},{data:saved,error:savedError}]=await Promise.all([
    sb.from("conversations").select("id,type,title").in("id",ids).order("updated_at",{ascending:false}).limit(500),
    sb.from("chat_conversation_preferences").select("conversation_id,settings").eq("user_id",user.id).in("conversation_id",ids)
   ]);
   if(conversationError)throw conversationError;if(savedError)throw savedError;
   const directIds=(conversations||[]).filter(x=>x.type==="direct").map(x=>x.id);
   let names={};
   if(directIds.length){
    const {data:peers,error:peerError}=await sb.from("conversation_members").select("conversation_id,user_id").in("conversation_id",directIds).neq("user_id",user.id);
    if(peerError)throw peerError;
    const peerIds=[...new Set((peers||[]).map(x=>x.user_id))];
    if(peerIds.length){const {data:profiles,error:profileError}=await sb.from("public_profiles").select("id,display_name,username").in("id",peerIds);if(profileError)throw profileError;for(const p of profiles||[])names[p.id]=p.display_name||p.username||"Contact";}
    for(const p of peers||[])names[p.conversation_id]=names[p.user_id]||"Contact";
   }
   const byId=new Map((saved||[]).map(x=>[x.conversation_id,x.settings||{}]));
   const options=(conversations||[]).map(c=>({id:c.id,label:c.type==="group"?(c.title||"Group"):(names[c.id]||"Contact"),type:c.type})).sort((a,b)=>a.label.localeCompare(b.label));
   select.innerHTML='<option value="">Choose a contact or group</option>'+options.map(x=>'<option value="'+esc(x.id)+'">'+(x.type==="group"?"Group · ":"Contact · ")+esc(x.label)+'</option>').join("");
   function draw(){
    const id=select.value,record=options.find(x=>x.id===id);if(!record){editor.innerHTML='<p class="nt-note">Select a conversation to customize its notifications.</p>';return;}
    if((record.type==="group"&&prefs.custom.perGroup===false)||(record.type!=="group"&&prefs.custom.perContact===false)){editor.innerHTML='<p class="nt-note">Individual overrides for this conversation type are disabled in Custom Notifications.</p>';return;}
    const old=byId.get(id)||{},n=old.notifications||{};
    const checked=(key,fallback)=>((n[key]??fallback)?"checked":"");
    const chosen=(key,fallback)=>String(n[key]??fallback);
    editor.innerHTML='<div class="nt-fields">'+
     '<label class="nt-setting-row"><span>Enable notifications</span><input type="checkbox" id="nt-override-enabled" '+checked("enabled",true)+'><i class="nt-switch"></i></label>'+
     '<label class="nt-setting-row"><span>Mute this conversation</span><input type="checkbox" id="nt-override-muted" '+checked("muted",false)+'><i class="nt-switch"></i></label>'+
     '<label class="nt-setting-row"><span>Show message preview</span><input type="checkbox" id="nt-override-preview" '+checked("preview",true)+'><i class="nt-switch"></i></label>'+
     '<label class="nt-setting-row"><span>Vibration</span><input type="checkbox" id="nt-override-vibration" '+checked("vibration",true)+'><i class="nt-switch"></i></label>'+
     '<label class="nt-field"><span>Notification tone</span><select id="nt-override-tone">'+["smart-pop","soft-pulse","classic","system"].map(v=>'<option value="'+v+'" '+(chosen("tone","system")===v?"selected":"")+'>'+({"smart-pop":"Smart Pop","soft-pulse":"Soft Pulse","classic":"Classic","system":"System default"}[v])+'</option>').join("")+'</select></label>'+
     '<label class="nt-field"><span>Priority</span><select id="nt-override-priority">'+["high","normal","low"].map(v=>'<option value="'+v+'" '+(chosen("priority","normal")===v?"selected":"")+'>'+v.charAt(0).toUpperCase()+v.slice(1)+'</option>').join("")+'</select></label>'+
     (record.type==="group"?'<label class="nt-setting-row"><span>Allow mentions when muted</span><input type="checkbox" id="nt-override-mentions" '+checked("allowMentions",true)+'><i class="nt-switch"></i></label>':"")+
     '</div><button type="button" class="settings-primary nt-save" id="nt-custom-save">Save changes</button><button type="button" class="nt-reset" id="nt-custom-reset">Remove custom override</button>';
    $("#nt-custom-save").onclick=async()=>{const b=$("#nt-custom-save");b.disabled=true;try{
      const notifications={enabled:$("#nt-override-enabled").checked,muted:$("#nt-override-muted").checked,preview:$("#nt-override-preview").checked,vibration:$("#nt-override-vibration").checked,tone:$("#nt-override-tone").value,priority:$("#nt-override-priority").value};
      const mentions=$("#nt-override-mentions");if(mentions)notifications.allowMentions=mentions.checked;
      const settings={...old,notifications};
      const {error:saveError}=await sb.from("chat_conversation_preferences").upsert({user_id:user.id,conversation_id:id,settings,updated_at:new Date().toISOString()},{onConflict:"user_id,conversation_id"});
      if(saveError)throw saveError;byId.set(id,settings);msg("Custom notification preferences saved to your account.");
    }catch(e){error.textContent=e.message||"Could not save these settings."}finally{b.disabled=false}};
    $("#nt-custom-reset").onclick=async()=>{const b=$("#nt-custom-reset");b.disabled=true;try{const {error:deleteError}=await sb.from("chat_conversation_preferences").delete().eq("user_id",user.id).eq("conversation_id",id);if(deleteError)throw deleteError;byId.delete(id);draw();msg("Custom override removed.");}catch(e){error.textContent=e.message}finally{b.disabled=false}};
   }
   select.onchange=draw;
  }catch(e){error.textContent=e.message||"Could not load conversations."}
 }
  async function enablePush(){
   const error=$("#nt-error");
   if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){error.textContent="This browser does not support web push notifications.";return}
   try{
    const {data:keyData,error:keyError}=await sb.functions.invoke("push-notifications",{body:{action:"public_key"}});
    if(keyError)throw keyError;
    if(!keyData?.public_key){error.textContent="Push server is not configured yet. VAPID public/private keys must be added securely to Supabase before a device can subscribe.";return}
    const permission=await Notification.requestPermission();if(permission!=="granted"){error.textContent="Notification permission: "+permission;return}
    const registration=await navigator.serviceWorker.register("./sw.js");
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapidKey(keyData.public_key)});
    const {error:saveError}=await sb.functions.invoke("push-notifications",{body:{action:"subscribe",subscription:subscription.toJSON(),device_name:(navigator.userAgent||"Browser").slice(0,120)}});
    if(saveError)throw saveError;
    error.textContent="This device is subscribed for push notifications.";
   }catch(e){error.textContent=e.message||"Could not enable push notifications."}
  }
  function decodeVapidKey(value){const padding="=".repeat((4-value.length%4)%4),base=(value+padding).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(base),c=>c.charCodeAt(0))}
  async function managePushDevices(){
   const error=$("#nt-error"),list=$("#nt-push-devices");if(!list)return;
   try{const {data,error:e}=await sb.functions.invoke("push-notifications",{body:{action:"list"}});if(e)throw e;
    const items=data?.devices||[];list.innerHTML=items.length?items.map((d,i)=>'<div class="nt-setting-row"><span>'+(d.device_name?esc(d.device_name):"Browser device "+(i+1))+'<small class="nt-device-endpoint">'+esc(d.created_at||"")+'</small></span><button type="button" class="nt-secondary" data-push-remove="'+esc(d.endpoint_id)+'">Remove</button></div>').join(""):'<p class="nt-note">No push devices are registered.</p>';
    list.querySelectorAll("[data-push-remove]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{const {error:removeError}=await sb.functions.invoke("push-notifications",{body:{action:"unsubscribe",endpoint_id:b.dataset.pushRemove}});if(removeError)throw removeError;await managePushDevices()}catch(e){error.textContent=e.message}finally{b.disabled=false}});
   }catch(e){error.textContent=e.message||"Could not load push devices."}
  }

 loadCloud().finally(showOverview);
}
function security(){location.href="./security.html"}
function language(){open("Language",labels.language,'<p class="settings-help-copy">Lugha za SmartChat.</p><label class="settings-choice-row"><span>Kiswahili</span><input type="radio" name="language" value="sw" checked></label><label class="settings-choice-row"><span>English</span><input type="radio" name="language" value="en"></label><p class="settings-help-copy">Mipangilio ya lugha ya programu nzima bado haijaunganishwa.</p>')}
function storage(){open("Storage & Data",labels.storage,'<div class="settings-info-tile"><span>Profile photos & music</span><strong>SmartChat Storage</strong></div><div class="settings-info-tile"><span>Notification preferences</span><strong>Kwenye kifaa hiki</strong></div><p class="settings-help-copy">Usimamizi wa nafasi ya media na matumizi ya data bado haujaunganishwa.</p>')}
function help(){open("Help Center",labels.help,'<div class="settings-info-tile"><strong>Msaada wa SmartChat</strong><p>Help Center ya ndani bado inajengwa.</p></div>')}
function about(){open("About SmartChat",labels.about,'<div class="settings-about-mark">Smart<span>Chat</span></div><p class="settings-help-copy">SmartChat ni programu huru ya mawasiliano.</p><div class="settings-info-tile"><span>Version</span><strong>0.1.0</strong></div>')}

async function statusAndCloseFriends(){
 const [{data:prefs,error:pe},{data:friends,error:fe},{data:people,error:ue}]=await Promise.all([
 sb.from("status_preferences").select("*").eq("user_id",user.id).maybeSingle(),
 sb.from("status_close_friends").select("friend_id").eq("user_id",user.id),
 sb.from("public_profiles").select("id,display_name,username,avatar_url").neq("id",user.id).order("display_name").limit(300)
 ]);
 if(pe)throw pe;if(fe)throw fe;if(ue)throw ue;
 const pref=prefs||{},ids=new Set((friends||[]).map(x=>x.friend_id)),all=people||[];
 const options=cur=>["off","wifi","mobile","always"].map(x=>'<option value="'+x+'" '+(cur===x?"selected":"")+'>'+({off:"Off",wifi:"Wi-Fi",mobile:"Mobile data",always:"Always"}[x])+'</option>').join("");
 open("Status & Close Friends","Auto-Download, ubora wa Status na marafiki wa karibu",'<div class="status-pref-card"><h3>Auto-Download</h3><label class="settings-choice-row"><span>Picha</span><select id="auto-images">'+options(pref.auto_download_images||"wifi")+'</select></label><label class="settings-choice-row"><span>Video</span><select id="auto-videos">'+options(pref.auto_download_videos||"off")+'</select></label><p class="settings-help-copy">Chaguo hizi huhifadhi upendeleo wako wa data. Upakuaji wa moja kwa moja kwenye kifaa hutegemea ruhusa za browser.</p></div><div class="status-pref-card"><h3>Ubora wa kupakia Status</h3><select id="upload-quality" class="settings-wide-select"><option value="standard">Standard — data kidogo</option><option value="high">High — ubora wa juu</option><option value="original">Original — bila kupunguza ubora</option></select></div><div class="status-pref-card"><h3>Read Receipts</h3><label class="settings-choice-row"><span>Onyesha kuwa nimeangalia Status</span><input id="status-read-receipts" type="checkbox" '+(pref.read_receipts===false?"":"checked")+'></label></div><button class="settings-primary" id="save-status-prefs">Hifadhi Settings</button>'+errorLine()+'<div class="status-pref-card"><h3>Close Friends <span id="close-count">('+ids.size+')</span></h3><p class="settings-help-copy">Chagua watu watakaoweza kuona Status unazoweka kwa Close Friends.</p><input id="close-search" class="settings-wide-select" placeholder="Tafuta jina au username…"><div id="close-friends-list" class="close-friends-list"></div></div>');
 $("#upload-quality").value=pref.upload_quality||"high";
 const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 function draw(q=""){const n=q.trim().toLowerCase();$("#close-friends-list").innerHTML=all.filter(x=>((x.display_name||"")+" "+(x.username||"")).toLowerCase().includes(n)).map(x=>'<label class="close-friend-item"><span class="close-friend-avatar">'+(x.avatar_url?'<img src="'+esc(x.avatar_url)+'" alt="">':esc((x.display_name||x.username||"?").slice(0,1).toUpperCase()))+'</span><span><b>'+esc(x.display_name||"SmartChat user")+'</b><small>@'+esc(x.username||"")+'</small></span><input type="checkbox" data-friend="'+x.id+'" '+(ids.has(x.id)?"checked":"")+'></label>').join("")||'<p class="settings-help-copy">Hakuna watumiaji waliopatikana.</p>';$("#close-count").textContent="("+ids.size+")";}
 draw();$("#close-search").oninput=e=>draw(e.target.value);
 $("#close-friends-list").onchange=async e=>{const el=e.target.closest("[data-friend]");if(!el)return;const id=el.dataset.friend,was=el.checked;el.disabled=true;try{if(was){const{error}=await sb.from("status_close_friends").upsert({user_id:user.id,friend_id:id},{onConflict:"user_id,friend_id"});if(error)throw error;ids.add(id);}else{const{error}=await sb.from("status_close_friends").delete().eq("user_id",user.id).eq("friend_id",id);if(error)throw error;ids.delete(id);}$("#close-count").textContent="("+ids.size+")";}catch(e){el.checked=!was;$("#settings-error").textContent=e.message;}finally{el.disabled=false;}};
 $("#save-status-prefs").onclick=async()=>{const b=$("#save-status-prefs");b.disabled=true;try{const{error}=await sb.from("status_preferences").upsert({user_id:user.id,auto_download_images:$("#auto-images").value,auto_download_videos:$("#auto-videos").value,upload_quality:$("#upload-quality").value,read_receipts:$("#status-read-receipts").checked,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;msg("Mipangilio ya Status imehifadhiwa kwenye Supabase.");$("#settings-error").textContent="Imehifadhiwa.";}catch(e){$("#settings-error").textContent=e.message;}finally{b.disabled=false;}};
}

function avatar(){location.href="./avatar.html"}
function invite(){const url=location.origin+location.pathname.replace(/settings\.html$/,"signup.html");const data={title:"Join me on Smart Chat",text:"Let's connect on Smart Chat.",url};if(navigator.share)navigator.share(data).catch(()=>{});else if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>msg("Invite link copied."),()=>msg(url));else msg(url)}
const actions={connectedAccounts:()=>location.href="./account-link.html",account:()=>location.href="./account.html",privacy,security,notifications,language,storage,help,about,avatar,invite,statusAndCloseFriends,linkedDevices:()=>location.href="./devices.html"};
document.querySelectorAll("[data-settings]").forEach(b=>b.addEventListener("click",()=>actions[b.dataset.settings]?.()));$("#settings-back").onclick=()=>{if(document.body.dataset.page==="account"||document.body.dataset.page==="notifications"){location.href="./settings.html"}else if(document.body.dataset.page==="privacy"&&document.body.classList.contains("privacy-screen-active")&&$("#settings-title").textContent!=="Privacy"){privacy()}else if(document.body.dataset.page==="privacy"){location.href="./settings.html"}else if(document.body.classList.contains("privacy-screen-active")&&$("#settings-title").textContent!=="Privacy"){privacy()}else{home()}};
