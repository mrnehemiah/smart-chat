const LANGUAGE_KEY="smartchat-language";
const LANGUAGE_OPTIONS=[
  ["auto","Device language","Lugha ya kifaa","Auto"],
  ["sw","Kiswahili","Kiswahili","Kiswahili"],
  ["en","English","English","English"],
  ["ar","Arabic","العربية","العربية"],
  ["fr","French","Français","Français"],
  ["es","Spanish","Español","Español"],
  ["pt","Portuguese","Português","Português"],
  ["hi","Hindi","हिन्दी","हिन्दी"],
  ["zh","Chinese","中文","中文"],
  ["ur","Urdu","اردو","اردو"]
];
document.addEventListener("click",event=>{
  const trigger=event.target.closest('[data-settings="language"]');
  if(!trigger)return;
  event.preventDefault();event.stopImmediatePropagation();
  const current=localStorage.getItem(LANGUAGE_KEY)||"auto";
  const content=document.querySelector("#settings-content");
  const detail=document.querySelector("#settings-detail");
  document.querySelector("#settings-title").textContent="Language";
  document.querySelector("#settings-subtitle").textContent="Lugha ya programu";
  content.innerHTML='<p class="settings-help-copy">Chagua Device language ili Smart Chat ifuate lugha ya simu. Unaweza pia kuchagua lugha mwenyewe. Kiarabu na Urdu hutumia mpangilio wa RTL.</p><div class="language-choice-list">'+LANGUAGE_OPTIONS.map(([value,en,local,native])=>'<label class="language-choice"><input type="radio" name="smartchat-language" value="'+value+'" '+(current===value?"checked":"")+'><span><b>'+en+'</b><small>'+local+'</small></span><strong class="language-native">'+native+'</strong></label>').join("")+'</div><p class="settings-help-copy" id="language-preview"></p><button class="settings-primary" id="language-save">Hifadhi lugha</button><p class="settings-error" id="settings-error" aria-live="polite"></p>';
  detail.classList.remove("hidden");
  document.querySelectorAll(".settings-group,.settings-account-banner").forEach(node=>node.classList.add("hidden"));
  const updatePreview=()=>{const selected=content.querySelector('input[name="smartchat-language"]:checked')?.value||"auto";const lang=selected==="auto"?(navigator.language||"en"):selected;const rtl=["ar","ur","fa","he"].includes(lang.split("-")[0]);document.querySelector("#language-preview").textContent="Preview: "+(selected==="auto"?"Device language ("+navigator.language+")":lang.toUpperCase())+" · "+(rtl?"Right-to-left (RTL)":"Left-to-right (LTR)");};
  content.querySelectorAll('input[name="smartchat-language"]').forEach(input=>input.addEventListener("change",updatePreview));
  updatePreview();
  document.querySelector("#language-save").addEventListener("click",()=>{
    const value=content.querySelector('input[name="smartchat-language"]:checked')?.value||"auto";
    localStorage.setItem(LANGUAGE_KEY,value);
    window.SmartChatLanguage?.apply?.();
    document.querySelector("#settings-error").textContent="Language preference saved on this device.";
    document.querySelector("#settings-message").textContent="Lugha imehifadhiwa.";
  });
},{capture:true});