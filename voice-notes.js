let chatContext=window.__smartChatContext||null;const chatContextReady=new Promise(resolve=>{if(chatContext){resolve(chatContext);return;}window.addEventListener("smartchat:ready",()=>{chatContext=window.__smartChatContext||null;resolve(chatContext);},{once:true});});async function getChatContext(){const ctx=await chatContextReady;if(!ctx?.supabase||!ctx.userId||!ctx.conversationId)throw new Error("Chat bado haijathibitisha akaunti. Fungua tena mazungumzo kisha ujaribu.");return ctx;}
const $=s=>document.querySelector(s),params=new URLSearchParams(location.search),conversationId=params.get("id");
const mic=$("#record-audio"),panel=$("#voice-recorder"),label=$("#voice-recorder-label"),clock=$("#voice-recorder-time"),hint=$("#voice-recorder-hint"),wave=$("#voice-wave");
let user=null,recorder=null,stream=null,audioContext=null,analyser=null,waveFrame=0,chunks=[],startedAt=0,elapsedBeforePause=0,timer=null,locked=false,pointerDown=false,startPromise=null,previewBlob=null,previewUrl=null,sendBusy=false,cancelled=false,sendAfterStop=false,gestureStartX=0,gestureStartY=0;
const fmt=n=>{const s=Math.max(0,Math.floor(n/1000));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");};
function showPanel(){panel.classList.remove("hidden");}
function resetPanel(){previewAudio?.pause();if(previewAudio)previewAudio.currentTime=0;clearInterval(timer);timer=null;if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}previewBlob=null;$("#voice-preview-audio").removeAttribute("src");$("#voice-preview-controls").classList.add("hidden");$("#voice-recording-controls").classList.remove("hidden");$("#voice-pause span").textContent="Pause";panel.classList.remove("is-paused");sendAfterStop=false;$("#voice-send").textContent="Tuma sauti";panel.classList.add("hidden");panel.classList.remove("is-recording","is-paused","is-preview","is-uploading","is-locked");label.textContent="Inarekodi sauti";clock.textContent="00:00";hint.textContent="Gusa kipaza sauti kuanza kurekodi mara moja.";mic?.classList.remove("is-recording","is-cancelling");mic?.setAttribute("aria-pressed","false");clock?.style.setProperty("--voice-progress","0deg");}
function stopTracks(){if(waveFrame)cancelAnimationFrame(waveFrame);waveFrame=0;try{analyser?.disconnect();}catch{}analyser=null;try{audioContext?.close();}catch{}audioContext=null;stream?.getTracks().forEach(t=>t.stop());stream=null;}
function elapsed(){return elapsedBeforePause+(recorder?.state==="recording"?Date.now()-startedAt:0);}
function startClock(){clearInterval(timer);timer=setInterval(()=>{const ms=elapsed();clock.textContent=fmt(ms);clock.style.setProperty("--voice-progress",((ms%60000)/60000*360)+"deg");},120);}
function startLiveWave(){const bars=[...wave.querySelectorAll("i")];if(!bars.length||!analyser)return;const samples=new Uint8Array(analyser.fftSize);const draw=()=>{if(!analyser||recorder?.state!=="recording")return;analyser.getByteTimeDomainData(samples);const step=Math.max(1,Math.floor(samples.length/bars.length));bars.forEach((bar,i)=>{let energy=0;for(let j=0;j<step;j++)energy+=Math.abs(samples[i*step+j]-128);const level=Math.min(1,energy/step/42);bar.style.height=(5+level*27)+"px";bar.style.opacity=String(.55+level*.45);});waveFrame=requestAnimationFrame(draw);};draw();}
function supportedMime(){return["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4","audio/webm"].find(t=>window.MediaRecorder?.isTypeSupported?.(t))||"";}
async function startRecording(){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){alert("Kifaa hiki hakitumii kurekodi sauti kupitia kivinjari hiki.");return;}
 try{
  const ctx=await getChatContext();const{data:{user:u},error}=await ctx.supabase.auth.getUser();if(error||!u||u.id!==ctx.userId)throw new Error("Akaunti ya chat haijathibitishwa. Ingia tena.");user=u;
  const supported=navigator.mediaDevices.getSupportedConstraints?.()||{};const audio={};if(supported.echoCancellation)audio.echoCancellation=true;if(supported.noiseSuppression)audio.noiseSuppression=true;if(supported.autoGainControl)audio.autoGainControl=true;stream=await navigator.mediaDevices.getUserMedia({audio:Object.keys(audio).length?audio:true});
  try{audioContext=new (window.AudioContext||window.webkitAudioContext)();analyser=audioContext.createAnalyser();analyser.fftSize=256;audioContext.createMediaStreamSource(stream).connect(analyser);}catch{audioContext=null;analyser=null;}
  chunks=[];cancelled=false;locked=false;elapsedBeforePause=0;const mime=supportedMime();recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
  recorder.onstop=async()=>{if(startedAt){elapsedBeforePause+=Date.now()-startedAt;startedAt=0;}stopTracks();clearInterval(timer);timer=null;if(cancelled){resetPanel();return;}const type=recorder?.mimeType||mime||"audio/webm";previewBlob=new Blob(chunks,{type});chunks=[];clock.textContent=fmt(elapsedBeforePause);if(sendAfterStop){sendAfterStop=false;uploadAndSend(previewBlob);return;}showPreview();};
  recorder.onerror=()=>{stopTracks();resetPanel();alert("Kurekodi sauti kumeshindikana. Jaribu tena.");};
  recorder.start(250);startedAt=Date.now();showPanel();panel.classList.add("is-recording");mic.classList.add("is-recording");label.textContent="Inarekodi sauti";hint.textContent="Gusa Pause kusitisha, au Tuma kumaliza na kutuma moja kwa moja.";startClock();startLiveWave();
 }catch(e){stopTracks();resetPanel();alert(e?.message||"Ruhusu matumizi ya kipaza sauti kisha ujaribu tena.");}
}
function showPreview(){
 showPanel();panel.classList.remove("is-recording","is-paused");panel.classList.add("is-preview");label.textContent="Sikiliza kabla ya kutuma";hint.textContent="Sikiliza rekodi yako, kisha bonyeza Tuma sauti.";$("#voice-recording-controls").classList.add("hidden");$("#voice-preview-controls").classList.remove("hidden");if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(previewBlob);const audio=$("#voice-preview-audio");audio.src=previewUrl;audio.currentTime=0;$("#voice-play-toggle").innerHTML='<svg viewBox="0 0 24 24"><path d="m8 5 12 7-12 7z"/></svg>';$("#voice-current-time").textContent="00:00";$("#voice-total-time").textContent="00:00";$("#voice-seek").value=0;
}
function sendRecordingNow(){if(!recorder||recorder.state==="inactive")return;sendAfterStop=true;label.textContent="Inatuma sauti…";hint.textContent="Tafadhali subiri.";recorder.stop();}
async function uploadAndSend(blob){
 if(!blob||!blob.size||sendBusy)return;sendBusy=true;showPanel();panel.classList.add("is-uploading");label.textContent="Inatuma ujumbe wa sauti…";hint.textContent="Tafadhali subiri wakati sauti inapakiwa.";$("#voice-recording-controls").classList.add("hidden");$("#voice-preview-controls").classList.add("hidden");
 let uploadedPath=null,ctx=null;
 try{
  ctx=await getChatContext();const{data:{session},error:sessionError}=await ctx.supabase.auth.getSession();if(sessionError||!session?.user?.id)throw new Error("Session ya akaunti imeisha. Ingia tena kisha ujaribu.");const{data:{user:u},error:authError}=await ctx.supabase.auth.getUser();if(authError||!u||u.id!==session.user.id)throw new Error("Session imebadilika wakati wa kutuma. Fungua tena chat kisha ujaribu.");
  const mime=blob.type||"audio/webm",ext=mime.includes("ogg")?"ogg":mime.includes("mp4")?"m4a":"webm",key=crypto.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2),path=session.user.id+"/"+ctx.conversationId+"/"+key+"."+ext;
  const{error:uploadError}=await ctx.supabase.storage.from("chat-media").upload(path,blob,{contentType:mime,upsert:false,cacheControl:"3600"});if(uploadError)throw uploadError;uploadedPath=path;
  const{error:insertError}=await ctx.supabase.from("messages").insert({conversation_id:ctx.conversationId,sender_id:u.id,message_type:"audio",media_path:path,media_name:"Voice message",media_mime_type:mime});if(insertError)throw insertError;
  resetPanel();document.dispatchEvent(new CustomEvent("smartchat:message-sent",{detail:{conversationId:ctx.conversationId}}));
 }catch(e){if(uploadedPath){await ctx.supabase.storage.from("chat-media").remove([uploadedPath]).catch(()=>{});}panel.classList.remove("is-uploading");showPreview();hint.textContent="Haikutumwa: "+(e?.message||"Hitilafu. Bonyeza Tuma sauti kujaribu tena.");$("#voice-send").textContent="Jaribu tena";}
 finally{sendBusy=false;}
}

const previewAudio=$("#voice-preview-audio"),playToggle=$("#voice-play-toggle"),seek=$("#voice-seek");
function audioTime(t){if(!Number.isFinite(t))return"00:00";const n=Math.max(0,Math.floor(t));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
function syncPreview(){if(!previewAudio)return;const duration=previewAudio.duration||0,current=previewAudio.currentTime||0,ratio=duration?current/duration:0;$("#voice-current-time").textContent=audioTime(current);$("#voice-total-time").textContent=audioTime(duration);seek.value=Math.round(ratio*1000);const bars=document.querySelectorAll(".voice-preview-wave i");bars.forEach((bar,i)=>bar.classList.toggle("is-played",i<Math.round(ratio*bars.length)));}
previewAudio?.addEventListener("loadedmetadata",syncPreview);previewAudio?.addEventListener("timeupdate",syncPreview);
previewAudio?.addEventListener("ended",()=>{playToggle.innerHTML='<svg viewBox="0 0 24 24"><path d="m8 5 12 7-12 7z"/></svg>';});
playToggle?.addEventListener("click",async()=>{if(!previewAudio.src)return;if(previewAudio.paused){try{await previewAudio.play();playToggle.innerHTML='<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>';}catch{hint.textContent="Imeshindikana kucheza rekodi hii. Jaribu tena.";}}else{previewAudio.pause();playToggle.innerHTML='<svg viewBox="0 0 24 24"><path d="m8 5 12 7-12 7z"/></svg>'; }});
seek?.addEventListener("input",()=>{if(previewAudio.duration)previewAudio.currentTime=previewAudio.duration*(Number(seek.value)/1000);syncPreview();});

mic?.addEventListener("click",e=>{e.preventDefault();if($("#message-input").value.trim())return;if(panel.classList.contains("is-preview")||panel.classList.contains("is-uploading"))return;if(recorder&&recorder.state!=="inactive")return;pointerDown=false;locked=false;cancelled=false;mic.setAttribute("aria-pressed","true");startPromise=startRecording();startPromise.finally(()=>mic?.setAttribute("aria-pressed","false"));});
mic?.addEventListener("contextmenu",e=>e.preventDefault());
$("#voice-pause")?.addEventListener("click",()=>{if(!recorder)return;if(recorder.state==="recording"){recorder.pause();elapsedBeforePause+=Date.now()-startedAt;startedAt=0;clearInterval(timer);panel.classList.add("is-paused");label.textContent="Imesitishwa";$("#voice-pause span").textContent="Resume";panel.classList.add("is-paused");}else if(recorder.state==="paused"){recorder.resume();startedAt=Date.now();panel.classList.remove("is-paused");label.textContent="Inarekodi sauti";$("#voice-pause span").textContent="Pause";panel.classList.remove("is-paused");startClock();startLiveWave();}});
$("#voice-stop")?.addEventListener("click",sendRecordingNow);
$("#voice-cancel")?.addEventListener("click",()=>{cancelled=true;sendAfterStop=false;if(recorder&&recorder.state!=="inactive")recorder.stop();else{stopTracks();resetPanel();}});
$("#voice-discard")?.addEventListener("click",()=>{cancelled=true;resetPanel();});
$("#voice-send")?.addEventListener("click",()=>uploadAndSend(previewBlob));
document.addEventListener("visibilitychange",()=>{if(document.hidden&&recorder?.state==="recording"&&!locked){cancelled=true;recorder.stop();}});
