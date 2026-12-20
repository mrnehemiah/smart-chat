(function(){
  const KEY="smartchat-language";
  const supported=new Set(["sw","en","ar","fr","es","pt","hi","zh","ur"]);
  const rtlLanguages=new Set(["ar","ur","fa","he","ps","sd","ug","yi"]);
  function localeInfo(value){
    const raw=String(value||"").trim();
    try{
      const locale=Intl.getCanonicalLocales(raw)[0]||"en";
      const parts=new Intl.Locale(locale);
      const language=parts.language.toLowerCase();
      const script=(parts.script||"").toLowerCase();
      const rtl=rtlLanguages.has(language)||["arab","hebr","syrc","thaa","nkoo","adlm","rohg"].includes(script);
      return {locale,language,rtl};
    }catch{return {locale:"en",language:"en",rtl:false};}
  }
  function preference(){try{return localStorage.getItem(KEY)||"auto";}catch{return "auto";}}
  function deviceLocale(){
    const candidates=[...(Array.isArray(navigator.languages)?navigator.languages:[]),navigator.language];
    for(const candidate of candidates){if(candidate){const info=localeInfo(candidate);if(info.language)return info;}}
    return localeInfo("en");
  }
  function apply(){
    const pref=preference();
    const selected=pref==="auto"?deviceLocale():localeInfo(pref);
    const language=selected.language;
    const translationLanguage=supported.has(language)?language:"en";
    document.documentElement.lang=selected.locale;
    document.documentElement.dir=selected.rtl?"rtl":"ltr";
    document.documentElement.dataset.smartchatLanguage=language;
    document.documentElement.dataset.smartchatTranslationLanguage=translationLanguage;
    document.documentElement.dataset.smartchatLanguageMode=pref;
    window.SmartChatLanguage={preference:pref,language,locale:selected.locale,translationLanguage,direction:selected.rtl?"rtl":"ltr",supported:[...supported],apply};
    window.dispatchEvent(new Event("smartchatlanguagechange"));
  }
  apply();
  window.addEventListener("storage",event=>{if(event.key===KEY)apply();});
  window.addEventListener("languagechange",apply);
})();