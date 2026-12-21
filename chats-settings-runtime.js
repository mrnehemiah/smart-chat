import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
const KEY="smartchat.chat-settings.v1",params=new URLSearchParams(location.search),conversationId=params.get("id");
const authStorage={getItem:k=>localStorage.getItem(k)??sessionStorage.getItem(k),setItem:(k,v)=>{const t=sessionStorage.getItem(k)&&!localStorage.getItem(k)?sessionStorage:localStorage;t.setItem(k,v)},removeItem:k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)}};
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:authStorage}});
const palettes={
 emerald:{bg:"#102630",surface:"#17343a",text:"#effaf5",incoming:"#23434a",outgoing:"linear-gradient(145deg,#a3f0d4,#65dcb8)",composer:"#102a31",input:"#1c3a42",accent:"#65dfbd"},
 ocean:{bg:"#0b1c31",surface:"#132b46",text:"#edf5ff",incoming:"#1b3552",outgoing:"linear-gradient(145deg,#77c7ff,#368ed5)",composer:"#10243b",input:"#1a3552",accent:"#69baff"},
 violet:{bg:"#21172e",surface:"#30213e",text:"#f8efff",incoming:"#3b294a",outgoing:"linear-gradient(145deg,#d4a8ff,#9860d9)",composer:"#281d36",input:"#3b294a",accent:"#c49aff"},
 sunset:{bg:"#2b1d20",surface:"#3b282b",text:"#fff3ed",incoming:"#4a3032",outgoing:"linear-gradient(145deg,#ffc28d,#e88761)",composer:"#332225",input:"#4a3032",accent:"#ffb184"},
 graphite:{bg:"#171b20",surface:"#252b32",text:"#f1f4f7",incoming:"#303943",outgoing:"linear-gradient(145deg,#b8c6d6,#7c91a8)",composer:"#20262d",input:"#303943",accent:"#a9bacd"},
 rose:{bg:"#2b1b29",surface:"#3b2738",text:"#fff0f7",incoming:"#4b3047",outgoing:"linear-gradient(145deg,#ffb6d3,#d66d9d)",composer:"#342333",input:"#4b3047",accent:"#f3a3c5"}
};
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return{}}}
function setVar(k,v){document.documentElement.style.setProperty(k,v)}
async function apply(){
 let s=load();
 try{const{data:{session}}=await sb.auth.getSession();if(session){const q=await sb.from("user_chat_settings").select("settings").eq("user_id",session.user.id).maybeSingle();if(!q.error&&q.data?.settings){s={...s,...q.data.settings,theme:{...(s.theme||{}),...(q.data.settings.theme||{})},wallpaper:{...(s.wallpaper||{}),...(q.data.settings.wallpaper||{})},font:{...(s.font||{}),...(q.data.settings.font||{})},enter:{...(s.enter||{}),...(q.data.settings.enter||{})}};localStorage.setItem(KEY,JSON.stringify(s));}}}catch(e){console.info("Chat settings cloud read deferred",e.message)}
 const t=s.theme||{},mode=t.mode||"system",dark=mode==="dark"||(mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
 let p=palettes[t.preset]||palettes.emerald;if(mode==="light")p={...palettes.emerald,bg:"#f1f8f4",surface:"#ffffff",text:"#193b30",incoming:"#ffffff",outgoing:"linear-gradient(145deg,#b8f2d8,#63c99e)",composer:"#f8fffa",input:"#edf6f0",accent:"#078b68"};if(dark&&mode==="system")p=palettes[t.preset]||palettes.emerald;
 Object.entries({"--chat-bg":p.bg,"--chat-surface":p.surface,"--chat-text":p.text,"--chat-incoming":p.incoming,"--chat-outgoing":p.outgoing,"--chat-composer":p.composer,"--chat-input":p.input,"--chat-accent":p.accent,"--chat-font-scale":String((s.font?.perChat?.[conversationId]?.scale||s.font?.scale||100)/100)}).forEach(([k,v])=>setVar(k,v));
 const wall=s.wallpaper||{},wallValue=wall.perChat?.[conversationId]||wall.value;
 if(wall.type==="color"&&wallValue)setVar("--chat-wallpaper",wallValue);
 else if(wall.type==="gradient"&&wallValue)setVar("--chat-wallpaper",wallValue);
 else if(wall.type==="gallery"&&wallValue){try{const{data,error}=await sb.storage.from("chat-media").createSignedUrl(wallValue,3600);if(!error&&data?.signedUrl)setVar("--chat-wallpaper",'url("'+data.signedUrl.replace(/"/g,"%22")+'") center/cover fixed');}catch(e){console.warn("Wallpaper preview unavailable",e.message)}}
 else setVar("--chat-wallpaper","radial-gradient(circle at 20% 15%,rgba(101,223,189,.10),transparent 38%),var(--chat-bg)");
 document.documentElement.dataset.chatTheme=t.preset||"emerald";
}
apply();
window.addEventListener("storage",e=>{if(e.key===KEY)apply()});
window.addEventListener("pageshow",apply);
