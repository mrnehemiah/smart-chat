const LANGUAGE_KEY="smartchat-language";
const $=selector=>document.querySelector(selector);
const targetLanguage=()=>{const preference=localStorage.getItem(LANGUAGE_KEY)||"auto";const raw=preference==="auto"?(navigator.language||"en"):preference;return String(raw).toLowerCase().split("-")[0];};
const languageNames={sw:"Kiswahili",en:"English",ar:"Arabic",fr:"French",es:"Spanish",pt:"Portuguese",hi:"Hindi",zh:"Chinese",ur:"Urdu"};
const cacheKey=(id,lang)=>"smartchat-translation:"+id+":"+lang;
function addTranslationControls(){
  document.querySelectorAll("#messages .message-line").forEach(line=>{
    const tools=line.querySelector(".message-tools");
    if(!tools||tools.querySelector("[data-smartchat-translate]"))return;
    const source=tools.querySelector('[data-action="reply"]');
    const id=source?.dataset.id;
    const textNode=[...line.querySelector(".message-bubble")?.children||[]].find(node=>node.tagName==="DIV"&&!node.classList.contains("message-meta")&&!node.classList.contains("reply-quote"));
    if(!id||!textNode||!textNode.textContent.trim())return;
    const button=document.createElement("button");
    button.type="button";button.className="message-translate-button";button.dataset.smartchatTranslate=id;
    button.textContent="Translate";
    tools.append(button);
    const cached=localStorage.getItem(cacheKey(id,targetLanguage()));
    if(cached)showTranslation(line,cached,targetLanguage());
  });
}
function showTranslation(line,text,lang){
  let panel=line.querySelector(".message-translation");
  if(!panel){panel=document.createElement("div");panel.className="message-translation";line.querySelector(".message-bubble")?.append(panel);}
  panel.replaceChildren();
  const label=document.createElement("small");label.className="message-translation-label";label.textContent="TRANSLATED · "+(languageNames[lang]||lang.toUpperCase());
  const value=document.createElement("div");value.dir=["ar","ur","fa","he"].includes(lang)?"rtl":"auto";value.textContent=text;
  panel.append(label,value);
}
async function detectSource(text){
  if(!("LanguageDetector" in self))return null;
  const detector=await LanguageDetector.create({monitor:()=>{}});
  try{const results=await detector.detect(text);return results?.[0]?.detectedLanguage||null;}
  finally{detector.destroy?.();}
}
async function translateText(text,target){
  if(!("Translator" in self))throw new Error("Tafsiri ya ndani haipatikani kwenye browser hii. Tumia Chrome ya toleo linalounga mkono browser translation APIs.");
  let source=await detectSource(text);
  if(!source)throw new Error("Browser haijaweza kutambua lugha ya ujumbe huu.");
  source=source.toLowerCase().split("-")[0];
  if(source===target)return text;
  const availability=await Translator.availability({sourceLanguage:source,targetLanguage:target});
  if(availability==="unavailable")throw new Error("Tafsiri kutoka "+source+" kwenda "+target+" haipatikani kwenye kifaa hiki.");
  const translator=await Translator.create({sourceLanguage:source,targetLanguage:target});
  try{return await translator.translate(text);}
  finally{translator.destroy?.();}
}
document.addEventListener("click",async event=>{
  const button=event.target.closest("[data-smartchat-translate]");
  if(!button)return;
  const id=button.dataset.smartchatTranslate,line=button.closest(".message-line"),target=targetLanguage();
  const bubble=line?.querySelector(".message-bubble");
  const source=[...bubble?.children||[]].find(node=>node.tagName==="DIV"&&!node.classList.contains("message-meta")&&!node.classList.contains("reply-quote"));
  const text=source?.textContent?.trim();
  if(!text)return;
  if(button.dataset.showOriginal==="true"){line.querySelector(".message-translation")?.remove();button.textContent="Translate";button.dataset.showOriginal="";return;}
  const cached=localStorage.getItem(cacheKey(id,target));
  if(cached){showTranslation(line,cached,target);button.textContent="See Original";button.dataset.showOriginal="true";return;}
  button.disabled=true;button.textContent="Translating…";
  let status=line.querySelector(".message-translate-status");
  if(!status){status=document.createElement("small");status.className="message-translate-status";bubble.append(status);}
  try{
    const translated=await translateText(text,target);
    localStorage.setItem(cacheKey(id,target),translated);
    showTranslation(line,translated,target);
    button.textContent="See Original";button.dataset.showOriginal="true";status.remove();
  }catch(error){status.textContent=error.message||"Translation failed.";button.textContent="Translate";}
  finally{button.disabled=false;}
});
const observer=new MutationObserver(addTranslationControls);
const messages=$("#messages");
if(messages){observer.observe(messages,{childList:true,subtree:true});addTranslationControls();}
