import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
const U="https://sbgppsuvajxvphuuzgbh.supabase.co",K="sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",sb=createClient(U,K,{auth:{persistSession:true,autoRefreshToken:true,storage:{getItem:k=>localStorage.getItem(k)??sessionStorage.getItem(k),setItem:(k,v)=>(sessionStorage.getItem(k)&&!localStorage.getItem(k)?sessionStorage:localStorage).setItem(k,v),removeItem:k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)}}}}),$=s=>document.querySelector(s),cid=new URLSearchParams(location.search).get("id");
let uid=null,rec=null,stream=null,chunks=[],blob=null,prior=null,url=null,timer=null,start=0,elapsed=0,blobDuration=0,releasedEarly=false,locked=false,down=false,origin=null,cancelled=false,sending=false,sendAfterStop=false,quality="auto",ctx=null,analyser=null,raf=0;
const fmt=n=>{n=Math.floor(n/1000);return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")},dbOpen=()=>new Promise((r,j)=>{let q=indexedDB.open("smartchat-voice-cache",1);q.onupgradeneeded=()=>q.result.createObjectStore("clips",{keyPath:"id"});q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
async function cache(v,remove=false){let d=await dbOpen();await new Promise((r,j)=>{let t=d.transaction("clips","readwrite");remove?t.objectStore("clips").delete(cid):t.objectStore("clips").put({id:cid,blob:v,savedAt:Date.now()});t.oncomplete=r;t.onerror=()=>j(t.error)});d.close()}
function tracks(){stream?.getTracks().forEach(t=>t.stop());stream=null;if(ctx){ctx.close().catch(()=>{});ctx=null}cancelAnimationFrame(raf)}
function wave(){let c=$("#voice-live-wave");if(!c||!analyser)return;let x=c.getContext("2d"),d=new Uint8Array(analyser.frequencyBinCount);const draw=()=>{if(!analyser)return;raf=requestAnimationFrame(draw);analyser.getByteFrequencyData(d);let w=c.width=c.clientWidth*devicePixelRatio,h=c.height=c.clientHeight*devicePixelRatio;x.clearRect(0,0,w,h);for(let i=0;i<40;i++){let v=d[i%d.length]/255,b=Math.max(3,v*h*.82),bw=(w-120)/40,gap=3;x.fillStyle="rgba(101,223,189,"+(.4+v*.6)+")";x.shadowColor="#65dfbd";x.shadowBlur=8;x.beginPath();x.roundRect(i*(bw+gap),(h-b)/2,bw,b,bw/2);x.fill()}x.shadowBlur=0};draw()}
function status(s){$("#record-status").innerHTML=s}
function controls(){status('<div class="vn-locked"><div class="vn-lock-head"><i class="vn-live-dot"></i><b>Ujumbe wa sauti</b><strong id="vn-clock">'+fmt(elapsed)+'</strong></div><canvas id="voice-live-wave"></canvas><div class="vn-lock-controls"><button id="vn-cancel" type="button" aria-label="Futa rekodi">Futa</button><button id="vn-pause" type="button">'+(rec?.state==="paused"?"Endelea":"Sitisha kwa muda")+'</button><button id="vn-finish" type="button">Tuma <span>➤</span></button></div></div>');wave()}
async function begin(){if(rec?.state==="recording")return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){alert("Kifaa hiki hakiungi mkono kurekodi sauti.");return}try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});let mime=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/webm","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t)),net=navigator.connection?.effectiveType||"4g",q=quality==="auto"?((net==="2g"||net==="slow-2g")?"standard":"high"):quality;rec=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:q==="high"?96000:48000});chunks=[];rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};rec.onstop=async()=>{clearInterval(timer);tracks();let part=new Blob(chunks,{type:rec.mimeType||"audio/webm"});blob=prior?new Blob([prior,part],{type:part.type}):part;blobDuration=elapsed;if(cancelled){cancelled=false;return}if(blob.size){await cache(blob).catch(()=>{});if(sendAfterStop){sendAfterStop=false;await send()}else preview()}};rec.start(250);start=Date.now();ctx=new(window.AudioContext||window.webkitAudioContext)();analyser=ctx.createAnalyser();analyser.fftSize=128;ctx.createMediaStreamSource(stream).connect(analyser);status('<div class="vn-recording"><i class="vn-live-dot"></i><b>Inarekodi…</b><canvas id="voice-live-wave"></canvas><strong id="vn-clock">00:00</strong><small>Telezesha juu kufunga · kushoto kufuta</small></div>');wave();timer=setInterval(()=>{let n=elapsed+(rec?.state==="recording"?Date.now()-start:0),e=$("#vn-clock");if(e)e.textContent=fmt(n)},250);if(releasedEarly){releasedEarly=false;setTimeout(finish,0)}}catch(e){tracks();status("");alert("Ruhusu kipaza sauti: "+e.message)}}
function pause(){if(rec?.state==="recording"){rec.pause();elapsed+=Date.now()-start;clearInterval(timer);controls()}}
function resume(){if(rec?.state==="paused"){rec.resume();start=Date.now();timer=setInterval(()=>{let e=$("#vn-clock");if(e)e.textContent=fmt(elapsed+Date.now()-start)},250);controls()}}
function finish(autoSend=true){if(rec&&rec.state!=="inactive"){sendAfterStop=autoSend;if(rec.state==="recording")elapsed+=Date.now()-start;clearInterval(timer);rec.stop()}}
function cancel(){cancelled=true;sendAfterStop=false;prior=null;chunks=[];if(rec&&rec.state!=="inactive")rec.stop();else tracks();status("");locked=false;$("#record-audio").classList.remove("is-locked","recording")}
function preview(){if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);let p=$("#voice-preview");p.classList.remove("hidden");p.innerHTML='<div class="vn-preview-head"><div><b>Ujumbe wa sauti</b><small>Hakiki kabla ya kutuma</small></div><span>'+fmt(blobDuration)+'</span></div><div class="vn-preview-player"><button id="vn-play">▶</button><canvas id="vn-preview-wave"></canvas><audio id="voice-preview-player" src="'+url+'"></audio></div><div class="vn-speed-row"><label>Playback speed</label><input id="vn-speed" type="range" min=".5" max="2.5" step=".05" value="'+(localStorage.getItem("smartchat-voice-speed")||"1")+'"><b id="vn-speed-value">1×</b></div><div class="vn-quality-row"><label>Audio quality</label><select id="vn-quality"><option value="auto">Auto (network)</option><option value="standard">Standard</option><option value="high">High quality</option></select></div><div class="vn-preview-actions"><button id="vn-continue">Continue recording</button><button id="voice-discard">Delete</button><button id="voice-send">Send voice note</button></div><p id="vn-send-status" role="status"></p>';let a=$("#voice-preview-player"),s=$("#vn-speed");a.playbackRate=+s.value;$("#vn-speed-value").textContent=a.playbackRate.toFixed(2)+"×";$("#vn-play").onclick=()=>a.paused?a.play():a.pause();a.onplay=()=>$("#vn-play").textContent="Ⅱ";a.onpause=()=>$("#vn-play").textContent="▶";s.oninput=()=>{a.playbackRate=+s.value;$("#vn-speed-value").textContent=a.playbackRate.toFixed(2)+"×";localStorage.setItem("smartchat-voice-speed",s.value)};$("#vn-quality").value=quality;$("#vn-quality").onchange=e=>quality=e.target.value;$("#vn-continue").onclick=async()=>{prior=blob;blob=null;p.classList.add("hidden");elapsed=0;await begin()};$("#voice-discard").onclick=async()=>{blob=prior=null;p.classList.add("hidden");status("");if(url)URL.revokeObjectURL(url);url=null;await cache(null,true).catch(()=>{})};$("#voice-send").onclick=send;$("#record-audio").classList.remove("recording","is-locked")}
async function send(){if(!blob||sending)return;sending=true;let b=$("#voice-send"),s=$("#vn-send-status");if(b){b.disabled=true;b.textContent="Inatuma…"}if(s)s.textContent="Inatuma ujumbe wa sauti…";status('<div class="vn-sending"><span class="vn-live-dot"></span>Inatuma ujumbe wa sauti…</div>');try{let mime=blob.type||"audio/webm",ext=mime.includes("ogg")?"ogg":mime.includes("mp4")?"m4a":"webm",path=uid+"/"+cid+"/"+crypto.randomUUID()+"."+ext,file=new File([blob],"Voice-"+Date.now()+"."+ext,{type:mime});let{error}=await sb.storage.from("chat-media").upload(path,file,{contentType:mime,cacheControl:"3600",upsert:false});if(error)throw error;let ins=await sb.from("messages").insert({conversation_id:cid,sender_id:uid,message_type:"audio",media_path:path,media_name:file.name,media_mime_type:mime,media_size_bytes:file.size});if(ins.error){await sb.storage.from("chat-media").remove([path]);throw ins.error}await cache(null,true).catch(()=>{});blob=prior=null;if(url)URL.revokeObjectURL(url);url=null;$("#voice-preview").classList.add("hidden");status("")}catch(e){console.error("Voice note send failed:",e);preview();const msg=$("#vn-send-status");if(msg)msg.textContent="Imeshindwa kutuma. Rekodi imehifadhiwa. Angalia mtandao kisha bonyeza Retry.";const retry=$("#voice-send");if(retry){retry.textContent="Jaribu tena";retry.disabled=false}}finally{sending=false}}
function menuFor(line){
  document.querySelectorAll(".vn-context-menu").forEach(x=>x.remove());
  const menu=document.createElement("div");
  menu.className="vn-context-menu";
  menu.innerHTML='<button data-vna="reply">↩ Reply</button><button data-vna="forward">➦ Forward</button><button data-vna="delete">⌫ Delete</button><button data-vna="download">↓ Download / Save</button><button data-vna="transcribe">文 Transcribe</button><button data-vna="share">↗ Share</button><button data-vna="speed">◷ Playback Speed</button>';
  const bubble=line.querySelector(".message-bubble");
  if(!bubble)return;
  bubble.append(menu);
  menu.addEventListener("click",async event=>{
    const actionButton=event.target.closest("[data-vna]");
    if(!actionButton)return;
    const action=actionButton.dataset.vna;
    const audio=line.querySelector("audio");
    const actionMap={reply:"reply",forward:"forward",delete:"delete"};
    if(actionMap[action]){
      const target=line.querySelector('[data-action="'+actionMap[action]+'"]');
      if(target)target.click();
      menu.remove();
      return;
    }
    if(action==="download"){
      if(!audio)return;
      const link=document.createElement("a");
      link.href=audio.src;
      link.download="SmartChat-voice-note";
      link.click();
      menu.remove();
    }else if(action==="share"){
      if(!audio)return;
      try{
        const response=await fetch(audio.src);
        const file=new File([await response.blob()],"SmartChat-voice-note.webm",{type:"audio/webm"});
        if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:"Voice note"});
        else{
          const link=document.createElement("a");
          link.href=audio.src;
          link.download=file.name;
          link.click();
        }
      }catch(error){alert("Imeshindikana kushiriki: "+error.message)}
      menu.remove();
    }else if(action==="transcribe"){
      alert("Speech-to-Text bado haijaunganishwa; sauti haijatumwa kwa huduma nyingine.");
      menu.remove();
    }else if(action==="speed"){
      if(!audio)return;
      const control=document.createElement("label");
      control.className="vn-menu-speed";
      control.innerHTML='<span>Speed</span><input type="range" min=".5" max="2.5" step=".05"><b></b>';
      const range=control.querySelector("input");
      const value=control.querySelector("b");
      range.value=String(audio.playbackRate);
      value.textContent=audio.playbackRate.toFixed(2)+"×";
      range.addEventListener("input",()=>{
        audio.playbackRate=Number(range.value);
        value.textContent=audio.playbackRate.toFixed(2)+"×";
        localStorage.setItem("smartchat-voice-speed",range.value);
      });
      menu.append(control);
    }
  });
}
function setup(){let b=$("#record-audio");if(!b||!cid)return;b.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;if(rec?.state==="recording"||rec?.state==="paused")return;down=true;locked=false;origin={x:e.clientX,y:e.clientY};b.setPointerCapture?.(e.pointerId);begin()});b.addEventListener("pointermove",e=>{if(!down||!origin)return;if(e.clientY-origin.y<-65){down=false;locked=true;b.classList.add("is-locked");controls()}else if(e.clientX-origin.x<-85){down=false;cancel()}});b.addEventListener("pointerup",()=>{if(down){down=false;if(!locked){if(rec)finish(true);else releasedEarly=true}}});b.addEventListener("pointercancel",()=>{if(down){down=false;if(!locked){if(rec)finish(true);else releasedEarly=true}}});b.addEventListener("click",e=>{if(e.detail===0&&!rec)begin()});$("#record-status").onclick=e=>{if(e.target.closest("#vn-pause"))rec?.state==="paused"?resume():pause();if(e.target.closest("#vn-finish"))finish(true);if(e.target.closest("#vn-cancel"))cancel()};let call=$("#call-notification");if(call)new MutationObserver(()=>{if(!call.classList.contains("hidden")&&rec?.state==="recording"){pause();status($("#record-status").innerHTML+'<small class="vn-interruption">Simu inayoingia — rekodi imesitishwa. Bonyeza Resume mwenyewe.</small>')}}).observe(call,{attributes:true,attributeFilter:["class"]});document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&rec&&rec.state!=="inactive"){if(rec.state==="recording")elapsed+=Date.now()-start;finish()}});window.addEventListener("pagehide",()=>{if(rec&&rec.state!=="inactive")finish()});let host=$("#messages"),add=()=>host.querySelectorAll(".message-line").forEach(line=>{if(!line.querySelector(".message-audio")||line.querySelector("[data-voice-menu]"))return;let tools=line.querySelector(".message-tools");if(!tools)return;let x=document.createElement("button");x.type="button";x.dataset.voiceMenu="";x.textContent="⋮";x.title="Voice note actions";tools.append(x)});new MutationObserver(add).observe(host,{childList:true,subtree:true});add();host.addEventListener("click",e=>{let x=e.target.closest("[data-voice-menu]");if(x){e.preventDefault();e.stopPropagation();menuFor(x.closest(".message-line"))}})}
sb.auth.getSession().then(({data,error})=>{if(error)throw error;uid=data.session?.user?.id;if(uid)setup()}).catch(e=>console.warn("Voice Notes init:",e));
