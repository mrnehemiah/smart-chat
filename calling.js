import { Room, RoomEvent, Track } from "https://esm.sh/livekit-client@2.15.6";

const TOKEN_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co/functions/v1/livekit-token";

export function initCalling({ supabase, conversationId, userId }) {
  const $ = (selector) => document.querySelector(selector);
  const modal = $("#call-overlay");
  const title = $("#call-title");
  const status = $("#call-status");
  const remoteMedia = $("#call-remote-media");
  const localMedia = $("#call-local-media");
  const acceptButton = $("#call-accept");
  const declineButton = $("#call-decline");
  const hangupButton = $("#call-hangup");
  const micButton = $("#call-mic");
  const cameraButton = $("#call-camera");
  const screenShareButton = $("#call-screen-share");
  const whiteboardButton = $("#call-whiteboard");
  const whiteboardPanel = $("#call-whiteboard-panel");
  const whiteboardCanvas = $("#call-whiteboard-canvas");
  const whiteboardContext = whiteboardCanvas?.getContext("2d");
  const recordingFeatureEnabled = globalThis.SMARTCHAT_CONFIG?.callRecordingEnabled === true;
  const recordingButton = $("#call-record");
  const recordingConsent = $("#call-recording-consent");
  const recordingConsentText = $("#call-recording-consent-text");
  const recordingAccept = $("#call-recording-accept");
  const recordingDecline = $("#call-recording-decline");
  const incomingActions = $("#call-incoming-actions");
  const activeActions = $("#call-active-actions");
  const callNotification = $("#call-notification");
  const notificationTitle = $("#call-notification-title");
  const notificationDescription = $("#call-notification-description");
  const notificationAnswer = $("#call-notification-answer");
  const notificationDecline = $("#call-notification-decline");

  let room = null;
  let activeSession = null;
  let activeType = null;
  let incomingSession = null;
  let micEnabled = true;
  let cameraEnabled = false;
  let screenShareEnabled = false;
  let whiteboardOpen = false, boardTool = "pen", boardColor = "#16865b", boardWidth = 4;
  let boardOperations = [], boardRedo = [], activeStroke = null, boardSequence = 0;
  const boardTransfers = new Map();
  let recordingId = null, recordingStatus = null, recordingSubscription = null;
  const boardId = conversationId;
  let busy = false;
  let subscription = null;

  function syncCallAvatar() {
    const image = $("#call-avatar-image");
    const initial = $("#call-avatar-initial");
    const source = $("#chat-avatar img")?.getAttribute("src");
    const name = $("#chat-name")?.textContent?.trim() || "SmartChat";
    if (initial) initial.textContent = Array.from(name)[0]?.toUpperCase() || "S";
    if (image && source) {
      image.src = source;
      image.classList.add("visible");
      if (initial) initial.hidden = true;
    } else {
      if (image) { image.removeAttribute("src"); image.classList.remove("visible"); }
      if (initial) initial.hidden = false;
    }
  }
  function show() { syncCallAvatar(); modal?.classList.remove("hidden"); }
  function hide() { modal?.classList.add("hidden"); }
  function hideCallNotification() { callNotification?.classList.add("hidden"); }
  function showCallNotification(session) {
    const callerName = $("#chat-name")?.textContent?.trim() || "Mtu";
    if (notificationTitle) notificationTitle.textContent = callerName;
    if (notificationDescription) notificationDescription.textContent =
      session.call_type === "video" ? "Anakupigia video call" : "Anakupigia audio call";
    callNotification?.classList.remove("hidden");
  }
  function setStatus(message) { if (status) status.textContent = message; }
  function setMode(mode) {
    incomingActions?.classList.toggle("hidden", mode !== "incoming");
    activeActions?.classList.toggle("hidden", mode !== "active");
    hangupButton?.classList.toggle("hidden", mode === "incoming");
  }
  function clearMedia() {
    remoteMedia?.replaceChildren();
    localMedia?.replaceChildren();
  }
  function attachTrack(track, participant, isLocal = false) {
    const element = track.attach();
    const isScreenShare = track.source === Track.Source.ScreenShare;
    if (track.kind === Track.Kind.Video) {
      element.classList.add(isScreenShare ? "call-screen-share-video" : (isLocal ? "call-local-video" : "call-remote-video"));
      element.playsInline = true;
      if (isLocal && !isScreenShare) localMedia?.replaceChildren(element);
      else if (!isLocal) remoteMedia?.append(element);
    } else {
      element.autoplay = true;
      element.setAttribute("playsinline", "");
      element.className = "call-audio-track";
      remoteMedia?.append(element);
    }
  }
  async function getToken(sessionId) {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session?.access_token) throw new Error("Tafadhali ingia tena kwenye SmartChat.");
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + session.access_token,
        apikey: "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ sessionId })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const failure = new Error(result.error || "Imeshindikana kupata ruhusa ya kuingia kwenye simu."); if (response.status === 409 && /reko?rdi|kurekodi/i.test(failure.message)) failure.code = "RECORDING_CONSENT_REQUIRED"; throw failure; }
    return result;
  }
  function boardIdForOperation(){return globalThis.crypto?.randomUUID?.()||(userId+"-"+Date.now()+"-"+(++boardSequence));}
  function redrawBoard(){if(!whiteboardCanvas||!whiteboardContext)return;const dpr=window.devicePixelRatio||1,r=whiteboardCanvas.getBoundingClientRect(),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(whiteboardCanvas.width!==w||whiteboardCanvas.height!==h){whiteboardCanvas.width=w;whiteboardCanvas.height=h;}whiteboardContext.clearRect(0,0,w,h);whiteboardContext.fillStyle="#fff";whiteboardContext.fillRect(0,0,w,h);for(const op of boardOperations){if(op.deleted)continue;whiteboardContext.save();whiteboardContext.strokeStyle=op.color||"#16865b";whiteboardContext.fillStyle=op.color||"#16865b";whiteboardContext.lineWidth=Math.max(1,Number(op.width)||4)*dpr;whiteboardContext.lineCap="round";whiteboardContext.lineJoin="round";if(op.type==="stroke"&&op.points?.length){whiteboardContext.globalAlpha=op.tool==="highlighter"?.28:1;whiteboardContext.globalCompositeOperation=op.tool==="eraser"?"destination-out":"source-over";whiteboardContext.beginPath();op.points.forEach((p,i)=>i?whiteboardContext.lineTo(p.x*w,p.y*h):whiteboardContext.moveTo(p.x*w,p.y*h));if(op.points.length===1){const p=op.points[0];whiteboardContext.lineTo(p.x*w+.1,p.y*h+.1);}whiteboardContext.stroke();}else if(op.type==="shape"&&op.start&&op.end){const x=op.start.x*w,y=op.start.y*h,ex=op.end.x*w,ey=op.end.y*h;if(op.shape==="line"){whiteboardContext.beginPath();whiteboardContext.moveTo(x,y);whiteboardContext.lineTo(ex,ey);whiteboardContext.stroke();}else if(op.shape==="rect")whiteboardContext.strokeRect(x,y,ex-x,ey-y);else if(op.shape==="circle"){whiteboardContext.beginPath();whiteboardContext.ellipse((x+ex)/2,(y+ey)/2,Math.max(1,Math.abs(ex-x)/2),Math.max(1,Math.abs(ey-y)/2),0,0,Math.PI*2);whiteboardContext.stroke();}}else if(op.type==="text"&&op.text){whiteboardContext.font=(Math.max(14,Number(op.width)||20)*dpr)+"px system-ui,sans-serif";whiteboardContext.fillText(op.text,op.position.x*w,op.position.y*h);}whiteboardContext.restore();}}
  function setWhiteboardOpen(open){whiteboardOpen=open;whiteboardPanel?.classList.toggle("hidden",!open);whiteboardButton?.setAttribute("aria-pressed",String(open));if(open){redrawBoard();setTimeout(redrawBoard,60);}}
  async function publishBoardEvent(event,target){if(!room)return;const serialized=JSON.stringify({app:"zune-whiteboard-v1",boardId,sender:userId,...event}),chars=Array.from(serialized),parts=[];for(let i=0;i<chars.length;i+=1800)parts.push(chars.slice(i,i+1800).join(""));const transferId=boardIdForOperation(),options={reliable:true};if(target)options.destinationIdentities=[target];try{for(let i=0;i<parts.length;i++){const packet=parts.length===1?{app:"zune-whiteboard-packet",json:parts[i]}:{app:"zune-whiteboard-chunk",transferId,index:i,total:parts.length,chunk:parts[i]};await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(packet)),options);}}catch(error){setStatus("Whiteboard haijasawazishwa. Angalia muunganisho.");console.warn("Whiteboard sync failed:",error);}}
  function applyBoardEvent(e){if(!e||e.app!=="zune-whiteboard-v1"||e.boardId!==boardId||e.sender===userId)return;if(e.type==="snapshot"&&Array.isArray(e.operations)){const ids=new Set(boardOperations.map(x=>x.id));for(const op of e.operations)if(op?.id&&!ids.has(op.id))boardOperations.push(op);}else if(e.type==="stroke"&&e.operation?.id){if(!boardOperations.some(x=>x.id===e.operation.id))boardOperations.push(e.operation);}else if((e.type==="undo"||e.type==="redo")&&e.id){const op=boardOperations.find(x=>x.id===e.id);if(op)op.deleted=e.type==="undo";}else if(e.type==="clear"){boardOperations=[];boardRedo=[];}redrawBoard();}
  function boardPoint(e){const r=whiteboardCanvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};}
  function startBoardStroke(e){if(!room||!whiteboardCanvas||e.button!==0)return;e.preventDefault();const point=boardPoint(e);if(boardTool==="text"){const value=prompt("Andika maandishi ya kuweka kwenye ubao:");if(value?.trim()){const op={id:boardIdForOperation(),type:"text",text:value.trim().slice(0,300),position:point,color:boardColor,width:20,author:userId};boardOperations.push(op);redrawBoard();publishBoardEvent({type:"stroke",operation:op});}return;}whiteboardCanvas.setPointerCapture(e.pointerId);activeStroke=boardTool==="line"||boardTool==="rect"||boardTool==="circle"?{id:boardIdForOperation(),type:"shape",shape:boardTool,start:point,end:point,color:boardColor,width:boardWidth,author:userId}:{id:boardIdForOperation(),type:"stroke",tool:boardTool,color:boardColor,width:boardWidth,author:userId,points:[point]};redrawBoard();if(activeStroke.type==="stroke"){const d=window.devicePixelRatio||1;whiteboardContext.save();whiteboardContext.strokeStyle=boardColor;whiteboardContext.lineWidth=boardWidth*d;whiteboardContext.lineCap="round";whiteboardContext.beginPath();whiteboardContext.moveTo(point.x*whiteboardCanvas.width,point.y*whiteboardCanvas.height);whiteboardContext.lineTo(point.x*whiteboardCanvas.width+.1,point.y*whiteboardCanvas.height+.1);whiteboardContext.stroke();whiteboardContext.restore();}}
  function moveBoardStroke(e){if(!activeStroke)return;const p=boardPoint(e);if(activeStroke.type==="shape"){activeStroke.end=p;redrawBoard();const op=activeStroke,w=whiteboardCanvas.width,h=whiteboardCanvas.height;whiteboardContext.save();whiteboardContext.strokeStyle=op.color;whiteboardContext.lineWidth=op.width*(window.devicePixelRatio||1);const x=op.start.x*w,y=op.start.y*h,ex=p.x*w,ey=p.y*h;if(op.shape==="line"){whiteboardContext.beginPath();whiteboardContext.moveTo(x,y);whiteboardContext.lineTo(ex,ey);whiteboardContext.stroke();}else if(op.shape==="rect")whiteboardContext.strokeRect(x,y,ex-x,ey-y);else{whiteboardContext.beginPath();whiteboardContext.ellipse((x+ex)/2,(y+ey)/2,Math.max(1,Math.abs(ex-x)/2),Math.max(1,Math.abs(ey-y)/2),0,0,Math.PI*2);whiteboardContext.stroke();}whiteboardContext.restore();return;}activeStroke.points.push(p);const a=activeStroke.points.at(-2),b=activeStroke.points.at(-1),w=whiteboardCanvas.width,h=whiteboardCanvas.height,d=window.devicePixelRatio||1;whiteboardContext.save();whiteboardContext.globalAlpha=activeStroke.tool==="highlighter"?.28:1;whiteboardContext.globalCompositeOperation=activeStroke.tool==="eraser"?"destination-out":"source-over";whiteboardContext.strokeStyle=activeStroke.color;whiteboardContext.lineWidth=activeStroke.width*d;whiteboardContext.lineCap="round";whiteboardContext.lineJoin="round";whiteboardContext.beginPath();whiteboardContext.moveTo(a.x*w,a.y*h);whiteboardContext.lineTo(b.x*w,b.y*h);whiteboardContext.stroke();whiteboardContext.restore();}
  async function finishBoardStroke(){if(!activeStroke)return;const op=activeStroke;activeStroke=null;boardOperations.push(op);boardRedo=[];await publishBoardEvent({type:"stroke",operation:op});}
  async function undoBoard(){const op=[...boardOperations].reverse().find(x=>["stroke","shape","text"].includes(x.type)&&!x.deleted&&x.author===userId);if(!op)return;op.deleted=true;boardRedo.push(op.id);redrawBoard();await publishBoardEvent({type:"undo",id:op.id});}
  async function redoBoard(){const id=boardRedo.pop(),op=boardOperations.find(x=>x.id===id);if(!op)return;op.deleted=false;redrawBoard();await publishBoardEvent({type:"redo",id});}
  async function clearBoard(){if(!confirm("Una uhakika unataka kufuta ubao kwa washiriki wote?"))return;boardOperations=[];boardRedo=[];redrawBoard();await publishBoardEvent({type:"clear"});}
  function setupWhiteboard(){if(!whiteboardCanvas||whiteboardCanvas.dataset.ready)return;whiteboardCanvas.dataset.ready="true";whiteboardCanvas.addEventListener("pointerdown",startBoardStroke);whiteboardCanvas.addEventListener("pointermove",moveBoardStroke);whiteboardCanvas.addEventListener("pointerup",finishBoardStroke);whiteboardCanvas.addEventListener("pointercancel",finishBoardStroke);whiteboardPanel?.querySelectorAll("[data-board-tool]").forEach(b=>b.addEventListener("click",()=>{boardTool=b.dataset.boardTool;whiteboardPanel.querySelectorAll("[data-board-tool]").forEach(x=>x.classList.toggle("active",x===b));}));whiteboardPanel?.querySelector("#board-color")?.addEventListener("input",e=>boardColor=e.target.value);whiteboardPanel?.querySelector("#board-width")?.addEventListener("change",e=>boardWidth=Number(e.target.value)||4);whiteboardPanel?.querySelector("#board-undo")?.addEventListener("click",undoBoard);whiteboardPanel?.querySelector("#board-redo")?.addEventListener("click",redoBoard);whiteboardPanel?.querySelector("#board-clear")?.addEventListener("click",clearBoard);whiteboardPanel?.querySelector("#board-export")?.addEventListener("click",()=>{redrawBoard();const a=document.createElement("a");a.download="zune-smartchat-whiteboard.png";a.href=whiteboardCanvas.toDataURL("image/png");a.click();});whiteboardPanel?.querySelector("#board-close")?.addEventListener("click",()=>setWhiteboardOpen(false));window.addEventListener("resize",()=>{if(whiteboardOpen)redrawBoard();});}


  async function connectToSession(session, type) {
    const tokenData = await getToken(session.id);
    room = new Room({ adaptiveStream: true, dynacast: true });
    room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => attachTrack(track, participant));
    room.on(RoomEvent.DataReceived, (payload) => { try { const packet=JSON.parse(new TextDecoder().decode(payload)); if(packet.app==="zune-whiteboard-packet"){applyBoardEvent(JSON.parse(packet.json));return;} if(packet.app==="zune-whiteboard-chunk"&&packet.transferId&&Number.isInteger(packet.index)&&Number.isInteger(packet.total)){let transfer=boardTransfers.get(packet.transferId);if(!transfer){transfer={parts:new Array(packet.total),received:0};boardTransfers.set(packet.transferId,transfer);}if(!transfer.parts[packet.index]){transfer.parts[packet.index]=packet.chunk;transfer.received++;}if(transfer.received===transfer.parts.length){boardTransfers.delete(packet.transferId);applyBoardEvent(JSON.parse(transfer.parts.join("")));}} } catch (error) { console.warn("Invalid whiteboard event:", error); } });
    room.on(RoomEvent.ParticipantConnected, (participant) => { publishBoardEvent({type:"snapshot",operations:boardOperations},participant.identity); });
    room.on(RoomEvent.Reconnected, () => { publishBoardEvent({type:"snapshot",operations:boardOperations}); });
    room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((element) => element.remove()));
    room.on(RoomEvent.LocalTrackUnpublished, (publication) => {
      if (publication.source === Track.Source.ScreenShare) {
        screenShareEnabled = false;
        syncScreenShareButton();
        setStatus("Umesitisha kushiriki skrini.");
      }
    });
    room.on(RoomEvent.Disconnected, () => {
      if (activeSession) setStatus("Muunganisho wa simu umekatika.");
    });
    await room.connect(tokenData.serverUrl, tokenData.token);
    await room.localParticipant.setMicrophoneEnabled(true);
    micEnabled = true;
    if (type === "video") {
      await room.localParticipant.setCameraEnabled(true);
      cameraEnabled = true;
      for (const publication of room.localParticipant.videoTrackPublications.values()) {
        if (publication.track) attachTrack(publication.track, room.localParticipant, true);
      }
    }
    for (const participant of room.remoteParticipants.values()) {
      for (const publication of participant.trackPublications.values()) {
        if (publication.track && publication.isSubscribed) attachTrack(publication.track, participant);
      }
    }
    activeSession = session;
    activeType = type;
    setupWhiteboard(); whiteboardButton?.classList.remove("hidden");
    recordingStatus=null; recordingId=null; watchRecording(session.id); updateRecordingUi();
    title.textContent = type === "video" ? "Simu ya video" : "Simu ya sauti";
    setStatus("Umeunganishwa. Subiri mshiriki mwingine…");
    setMode("active");
    show();
    cameraButton?.classList.toggle("hidden", type !== "video");
    screenShareButton?.classList.toggle("hidden", type !== "video");
    syncScreenShareButton();
  }
  function updateRecordingUi(){
    if(!recordingButton)return;
    if(!recordingFeatureEnabled){recordingButton.classList.add("hidden");recordingConsent?.classList.add("hidden");return;}
    const active=recordingStatus==="recording";
    recordingButton.classList.toggle("hidden",!activeSession||!room);
    recordingButton.textContent=active?"■":"●";
    recordingButton.title=active?"Ondoa ridhaa na simamisha kurekodi":"Anzisha kurekodi";
    recordingButton.setAttribute("aria-label",active?"Ondoa ridhaa na simamisha kurekodi":"Omba kurekodi simu");
    recordingButton.setAttribute("aria-pressed",String(active));
    if(recordingStatus==="recording")setStatus("● Simu inarekodiwa kwa ridhaa ya washiriki wote.");
  }
  async function recordingRequest(action,payload={}){
    const {data,error}=await supabase.functions.invoke("livekit-recording",{body:{action,...payload}});
    if(error)throw new Error(error.message||"Huduma ya kurekodi haipatikani.");
    if(data?.error)throw new Error(data.error);
    return data||{};
  }
  async function refreshRecording(id=recordingId){
    if(!id)return;
    const {data,error}=await supabase.from("call_recordings").select("id,status,stop_reason").eq("id",id).maybeSingle();
    if(error||!data)return;
    recordingId=data.id;recordingStatus=data.status;
    if(data.status==="collecting_consent"){
      const {data:consent}=await supabase.from("call_recording_consents").select("decision").eq("recording_id",id).eq("user_id",userId).maybeSingle();
      if(consent?.decision==="pending"){
        recordingConsentText.textContent="Mshiriki ameomba kurekodi simu. Ukikubali, sauti na video yako vinaweza kurekodiwa na kuhifadhiwa kwa faragha. Unaweza kuondoa ridhaa wakati wowote.";
        recordingConsent?.classList.remove("hidden");
      }else{
        recordingConsent?.classList.add("hidden");
        setStatus("Inasubiri ridhaa za washiriki wengine…");
      }
    }else{
      recordingConsent?.classList.add("hidden");
      if(data.status==="declined")setStatus("Kurekodi kumeghairiwa: mshiriki hakutoa ridhaa.");
      else if(data.status==="approved"||data.status==="starting")setStatus("Ridhaa zote zimepatikana. Inaanzisha rekodi…");
      else if(data.status==="stopped")setStatus("Kurekodi kumesimamishwa.");
      else if(data.status==="failed")setStatus("Kurekodi hakukufanikiwa.");
    }
    updateRecordingUi();
  }
  async function requestRecording(){
    if(!recordingFeatureEnabled||!activeSession||!room)return;
    try{
      const result=await recordingRequest("request",{sessionId:activeSession.id});
      recordingId=result.recordingId;recordingStatus=result.status;
      await refreshRecording(recordingId);
    }catch(error){setStatus(error.message||"Imeshindikana kuomba kurekodi.");}
  }
  async function answerRecordingConsent(accepted){
    if(!recordingId)return;
    recordingAccept.disabled=true;recordingDecline.disabled=true;
    try{
      await recordingRequest("respond",{recordingId,decision:accepted?"accepted":"declined"});
      recordingConsent?.classList.add("hidden");
      await refreshRecording(recordingId);
    }catch(error){setStatus(error.message||"Imeshindikana kuhifadhi ridhaa.");}
    finally{recordingAccept.disabled=false;recordingDecline.disabled=false;}
  }
  async function withdrawRecording(){
    if(!recordingId)return;
    try{
      await recordingRequest("withdraw",{recordingId});
      recordingStatus="stopped";updateRecordingUi();
      setStatus("Umeondoa ridhaa yako; kurekodi kumesimamishwa.");
    }catch(error){setStatus(error.message||"Imeshindikana kuondoa ridhaa.");}
  }
  async function stopRecording(reason="participant_stopped"){
    if(!recordingId||!["recording","starting","stop_requested"].includes(recordingStatus))return;
    try{
      await recordingRequest("stop",{recordingId,reason});
      recordingStatus="stopped";updateRecordingUi();
      setStatus("Kurekodi kumesimamishwa.");
    }catch(error){setStatus(error.message||"Imeshindikana kusimamisha rekodi. Tafadhali jaribu tena.");}
  }
  function watchRecording(sessionId){
    if(!recordingFeatureEnabled)return;
    if(recordingSubscription)supabase.removeChannel(recordingSubscription);
    recordingSubscription=supabase.channel("smartchat-recording-"+sessionId)
      .on("postgres_changes",{event:"*",schema:"public",table:"call_recordings",filter:"session_id=eq."+sessionId},async(payload)=>{
        const id=payload.new?.id||payload.old?.id;
        if(id){recordingId=id;await refreshRecording(id);}
      })
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"call_participants",filter:"session_id=eq."+sessionId},async(payload)=>{
        if(recordingStatus==="recording"&&payload.new?.status!=="accepted")await stopRecording("participant_left");
        if(recordingStatus==="recording"&&payload.new?.status==="accepted"&&payload.old?.status!=="accepted")await stopRecording("late_join");
      }).subscribe();
    supabase.from("call_recordings").select("id,status").eq("session_id",sessionId).order("created_at",{ascending:false}).limit(1).maybeSingle().then(({data})=>{if(data){recordingId=data.id;refreshRecording(data.id);}});
  }
  async function start(type) {
    if (busy || activeSession) return;
    busy = true;
    try {
      setMode("active");
      title.textContent = type === "video" ? "Simu ya video" : "Simu ya sauti";
      setStatus("Inapiga simu…");
      show();
      const { data, error } = await supabase.rpc("start_call", {
        p_conversation_id: conversationId,
        p_call_type: type
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.session_id) throw new Error("Seva haikurudisha taarifa za simu.");
      activeSession = { id: row.session_id, created_by: userId };
      const { data: session, error: sessionError } = await supabase
        .from("call_sessions").select("id,call_type,status,room_name,created_by")
        .eq("id", row.session_id).single();
      if (sessionError) throw sessionError;
      await connectToSession(session, type);
    } catch (error) {
      await cleanup(true);
      alert(error?.message || "Imeshindikana kuanzisha simu.");
    } finally {
      busy = false;
    }
  }
  async function acceptIncoming() {
    if (!incomingSession || busy) return;
    busy = true;
    try {
      const session = incomingSession;
      activeSession = session;
      if (!session._alreadyAccepted) {
        const { error } = await supabase.rpc("respond_to_call", {
          p_session_id: session.id, p_response: "accepted"
        });
        if (error) throw error;
        session._alreadyAccepted = true;
      }
      incomingSession = null;
      hideCallNotification();
      await connectToSession(session, session.call_type);
    } catch (error) {
      if (error?.code === "RECORDING_CONSENT_REQUIRED") {
        const session = activeSession || incomingSession;
        await cleanup(false);
        if (session) {
          session._alreadyAccepted = true;
          incomingSession = session;
          setMode("incoming");
          title.textContent = "Simu inasubiri ruhusa";
          setStatus("Kurekodi kunasimamishwa. Bonyeza Pokea tena baada ya kusimamishwa.");
          show(); showCallNotification(session);
        }
      } else {
        alert(error?.message || "Imeshindikana kupokea simu.");
        await cleanup(true);
      }
    } finally {
      busy = false;
    }
  }
  async function declineIncoming() {
    if (!incomingSession) return;
    const session = incomingSession;
    incomingSession = null;
    hideCallNotification();
    const { error } = await supabase.rpc("respond_to_call", {
      p_session_id: session.id, p_response: session._alreadyAccepted ? "left" : "declined"
    });
    if (error) alert("Imeshindikana kukataa simu: " + error.message);
    hide();
  }
  async function cleanup(updateServer = true) {
    const session = activeSession || incomingSession;
    if(recordingFeatureEnabled&&(recordingStatus==="recording"||recordingStatus==="starting"||recordingStatus==="stop_requested")) await stopRecording("participant_left");
    if(recordingSubscription){await supabase.removeChannel(recordingSubscription);recordingSubscription=null;}
    const wasCaller = session?.created_by === userId;
    if (room) {
      try { if (screenShareEnabled) await room.localParticipant.setScreenShareEnabled(false); } catch {}
      try { await room.disconnect(); } catch {}
      room = null;
    }
    if (updateServer && activeSession) {
      const result = wasCaller
        ? await supabase.rpc("end_call", { p_session_id: activeSession.id })
        : await supabase.rpc("respond_to_call", { p_session_id: activeSession.id, p_response: "left" });
      if (result.error) console.warn("Could not update call status:", result.error.message);
    }
    activeSession = null;
    incomingSession = null;
    recordingId=null;recordingStatus=null;recordingConsent?.classList.add("hidden");recordingButton?.classList.add("hidden");
    activeType = null;
    micEnabled = true;
    cameraEnabled = false;
    screenShareEnabled = false;
    syncScreenShareButton();
    screenShareButton?.classList.add("hidden");
    whiteboardButton?.classList.add("hidden"); setWhiteboardOpen(false); boardOperations=[]; boardRedo=[]; activeStroke=null;
    clearMedia();
    hideCallNotification();
    hide();
  }
  async function showIncoming(session) {
    if (!session || activeSession || incomingSession || session.created_by === userId) return;
    incomingSession = session;
    title.textContent = session.call_type === "video" ? "Video call inayoingia" : "Voice call inayoingia";
    setStatus("Unapigiwa simu…");
    hide();
    hideCallNotification();
    showCallNotification(session);
  }
  async function checkIncoming() {
    const { data, error } = await supabase
      .from("call_participants").select("session_id,status,call_sessions(id,conversation_id,call_type,status,room_name,created_by)")
      .eq("user_id", userId).in("status", ["invited", "ringing"]);
    if (error) { console.warn("Incoming call lookup failed:", error.message); return; }
    const match = (data || []).find((row) =>
      row.call_sessions?.conversation_id === conversationId &&
      row.call_sessions?.status === "ringing"
    );
    if (match) await showIncoming(match.call_sessions);
  }


  function syncScreenShareButton() {
    if (!screenShareButton) return;
    screenShareButton.setAttribute("aria-pressed", String(screenShareEnabled));
    screenShareButton.textContent = screenShareEnabled ? "■" : "▣";
    screenShareButton.setAttribute("aria-label", screenShareEnabled ? "Acha kushiriki skrini" : "Shiriki skrini");
    screenShareButton.title = screenShareEnabled ? "Acha kushiriki skrini" : "Shiriki skrini";
  }
  async function toggleScreenShare() {
    if (!room || busy) return;
    if (!screenShareEnabled && !navigator.mediaDevices?.getDisplayMedia) {
      setStatus("Kifaa au kivinjari hiki hakiungi mkono screen sharing.");
      return;
    }
    try {
      screenShareButton.disabled = true;
      if (screenShareEnabled) {
        await room.localParticipant.setScreenShareEnabled(false);
        screenShareEnabled = false;
        setStatus("Umesitisha kushiriki skrini.");
      } else {
        const anotherShareIsActive = [...room.remoteParticipants.values()].some((participant) =>
          [...participant.trackPublications.values()].some((publication) =>
            publication.source === Track.Source.ScreenShare
          )
        );
        if (anotherShareIsActive) {
          setStatus("Mshiriki mwingine tayari anashiriki skrini. Subiri amalize kwanza.");
          return;
        }
        // The browser/OS displays its native capture chooser and asks the user for permission.
        const publication = await room.localParticipant.setScreenShareEnabled(true, { audio: false });
        if (!publication?.track) {
          screenShareEnabled = false;
          setStatus("Hujachagua skrini ya kushiriki.");
          return;
        }
        screenShareEnabled = true;
        setStatus("Unashiriki skrini. Bonyeza kitufe tena kusitisha.");
      }
      syncScreenShareButton();
    } catch (error) {
      screenShareEnabled = false;
      syncScreenShareButton();
      const message = error?.message || "Imeshindikana kushiriki skrini.";
      setStatus(/denied|permission|cancel/i.test(message)
        ? "Ruhusa ya screen sharing haijatolewa au imekataliwa."
        : "Screen sharing haikufanikiwa. Jaribu tena.");
      console.warn("Screen sharing failed:", error);
    } finally {
      screenShareButton.disabled = false;
    }
  }

  acceptButton?.addEventListener("click", acceptIncoming);
  notificationAnswer?.addEventListener("click", acceptIncoming);
  notificationDecline?.addEventListener("click", declineIncoming);
  declineButton?.addEventListener("click", declineIncoming);
  hangupButton?.addEventListener("click", () => cleanup(true));
  micButton?.addEventListener("click", async () => {
    if (!room) return;
    try {
      micEnabled = !micEnabled;
      await room.localParticipant.setMicrophoneEnabled(micEnabled);
      micButton.setAttribute("aria-pressed", String(!micEnabled));
      micButton.textContent = micEnabled ? "🎙" : "🔇";
    } catch (error) { micEnabled = !micEnabled; alert(error.message); }
  });
  screenShareButton?.addEventListener("click", toggleScreenShare);
  whiteboardButton?.addEventListener("click", () => { if (room) { setupWhiteboard(); setWhiteboardOpen(!whiteboardOpen); } });
  recordingButton?.addEventListener("click",()=>{if(recordingStatus==="recording")withdrawRecording();else requestRecording();});
  recordingAccept?.addEventListener("click",()=>answerRecordingConsent(true));
  recordingDecline?.addEventListener("click",()=>answerRecordingConsent(false));
  cameraButton?.addEventListener("click", async () => {
    if (!room || activeType !== "video") return;
    try {
      cameraEnabled = !cameraEnabled;
      await room.localParticipant.setCameraEnabled(cameraEnabled);
      cameraButton.setAttribute("aria-pressed", String(!cameraEnabled));
      cameraButton.textContent = cameraEnabled ? "📷" : "🚫";
      if (!cameraEnabled) localMedia?.replaceChildren();
      else for (const publication of room.localParticipant.videoTrackPublications.values()) {
        if (publication.track) attachTrack(publication.track, room.localParticipant, true);
      }
    } catch (error) { cameraEnabled = !cameraEnabled; alert(error.message); }
  });

  subscription = supabase.channel("smartchat-calls-" + conversationId)
    .on("postgres_changes", { event: "*", schema: "public", table: "call_participants", filter: "user_id=eq." + userId }, async (payload) => {
      const sessionId = payload.new?.session_id || payload.old?.session_id;
      if (!sessionId) return;
      const { data: session } = await supabase.from("call_sessions")
        .select("id,conversation_id,call_type,status,room_name,created_by")
        .eq("id", sessionId).maybeSingle();
      if (!session || session.conversation_id !== conversationId) return;
      if (session.created_by !== userId && session.status === "ringing") await showIncoming(session);
      if (activeSession?.id === sessionId && ["ended", "declined", "missed"].includes(session.status)) {
        setStatus("Simu imeisha.");
        await cleanup(false);
      }
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "call_sessions", filter: "conversation_id=eq." + conversationId }, async (payload) => {
      if (activeSession?.id === payload.new?.id && ["ended", "declined", "missed"].includes(payload.new.status)) {
        setStatus("Simu imeisha.");
        await cleanup(false);
      }
    })
    .subscribe();

  checkIncoming();
  return {
    startVoice: () => start("voice"),
    startVideo: () => start("video"),
    destroy: async () => {
      if (subscription) await supabase.removeChannel(subscription);
      await cleanup(false);
    }
  };
}
