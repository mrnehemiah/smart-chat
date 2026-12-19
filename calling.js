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
    if (!response.ok) throw new Error(result.error || "Imeshindikana kupata ruhusa ya kuingia kwenye simu.");
    return result;
  }
  async function connectToSession(session, type) {
    const tokenData = await getToken(session.id);
    room = new Room({ adaptiveStream: true, dynacast: true });
    room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => attachTrack(track, participant));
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
    title.textContent = type === "video" ? "Simu ya video" : "Simu ya sauti";
    setStatus("Umeunganishwa. Subiri mshiriki mwingine…");
    setMode("active");
    show();
    cameraButton?.classList.toggle("hidden", type !== "video");
    screenShareButton?.classList.toggle("hidden", type !== "video");
    syncScreenShareButton();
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
      const { error } = await supabase.rpc("respond_to_call", {
        p_session_id: session.id, p_response: "accepted"
      });
      if (error) throw error;
      incomingSession = null;
      hideCallNotification();
      await connectToSession(session, session.call_type);
    } catch (error) {
      alert(error?.message || "Imeshindikana kupokea simu.");
      await cleanup(true);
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
      p_session_id: session.id, p_response: "declined"
    });
    if (error) alert("Imeshindikana kukataa simu: " + error.message);
    hide();
  }
  async function cleanup(updateServer = true) {
    const session = activeSession || incomingSession;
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
    activeType = null;
    micEnabled = true;
    cameraEnabled = false;
    screenShareEnabled = false;
    syncScreenShareButton();
    screenShareButton?.classList.add("hidden");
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
