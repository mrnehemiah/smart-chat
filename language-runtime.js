(function(){
  const KEY="smartchat-language";
  const supported=new Set(["sw","en","ar","fr","es","pt","hi","zh","ur"]);
  function normalize(value){const code=String(value||"").toLowerCase().split("-")[0];return supported.has(code)?code:"en";}
  function preference(){try{return localStorage.getItem(KEY)||"auto";}catch{return "auto";}}
  function apply(){
    const pref=preference(),language=pref==="auto"?normalize(navigator.language):normalize(pref);
    const rtl=["ar","ur","fa","he"].includes(language);
    document.documentElement.lang=language;
    document.documentElement.dir=rtl?"rtl":"ltr";
    document.documentElement.dataset.smartchatLanguage=language;
    document.documentElement.dataset.smartchatLanguageMode=pref;
    window.SmartChatLanguage={preference:pref,language,direction:rtl?"rtl":"ltr",supported:[...supported],apply};window.dispatchEvent(new Event("smartchatlanguagechange"));
  }
  apply();
  window.addEventListener("storage",event=>{if(event.key===KEY)apply();});\n  window.addEventListener("languagechange",apply);
})();