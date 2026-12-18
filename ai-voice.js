import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const SUPABASE_URL="https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY="sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const sb=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
const $=s=>document.querySelector(s);
const startButton=$("#ai-start"),stopButton=$("#ai-stop"),status=$("#ai-status"),transcript=$("#ai-transcript");
let conversation=null;
const {data:{session},error}=await sb.auth.getSession();
if(error||!session){location.replace("./index.html");throw new Error("Authentication required");}
function setStatus(message){status.textContent=message;}
function addMessage(role,text){if(transcript.querySelector(".ai-empty"))transcript.innerHTML="";const item=document.createElement("div");item.className="ai-message "+role;const label=document.createElement("strong");label.textContent=role==="user"?"WEWE":"SMARTCHAT AI";item.append(label,document.createTextNode(String(text||"")));transcript.append(item);transcript.scrollTop=transcript.scrollHeight;}
startButton.addEventListener("click",async()=>{
  if(conversation)return;
  startButton.disabled=true;setStatus("Inaunganisha…");
  try{
    const {data:{session:current}}=await sb.auth.getSession();
    if(!current)throw new Error("Tafadhali ingia tena kwenye akaunti yako.");
    const {data,error}=await sb.functions.invoke("elevenlabs-signed-url",{headers:{Authorization:"Bearer "+current.access_token},body:{}});
    if(error)throw new Error("Huduma ya AI bado haijawekwa tayari. Hakikisha Agent ID na API key zimehifadhiwa Supabase.");
    if(!data?.signedUrl)throw new Error(data?.error||"Imeshindikana kuanzisha AI.");
    const {Conversation}=await import("https://esm.sh/@elevenlabs/client");
    conversation=await Conversation.startSession({
      signedUrl:data.signedUrl,
      connectionType:"websocket",
      onConnect:()=>{setStatus("Umeunganishwa — zungumza sasa");startButton.classList.add("hidden");stopButton.disabled=false;},
      onDisconnect:()=>{conversation=null;setStatus("Mazungumzo yameisha");startButton.classList.remove("hidden");startButton.disabled=false;stopButton.disabled=true;},
      onMessage:message=>{
        if(message?.message) addMessage(message.source==="user"?"user":"assistant",message.message);
        else if(message?.user_transcription_event?.user_transcript) addMessage("user",message.user_transcription_event.user_transcript);
        else if(message?.agent_response_event?.agent_response) addMessage("assistant",message.agent_response_event.agent_response);
      },
      onError:error=>{console.error("ElevenLabs conversation error",error);setStatus("Hitilafu ya mazungumzo. Jaribu tena.");}
    });
  }catch(error){console.error(error);setStatus(error.message||"Imeshindikana kuunganisha.");startButton.disabled=false;conversation=null;}
});
stopButton.addEventListener("click",async()=>{if(!conversation)return;stopButton.disabled=true;setStatus("Inamaliza…");try{await conversation.endSession();}catch(error){console.error(error);setStatus("Imeshindikana kumaliza vizuri.");}});
