import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Room, RoomEvent, Track } from "https://esm.sh/livekit-client@2";

const SUPABASE_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const AI_API_URL = document.querySelector('meta[name="smartchat-ai-api"]')?.content
  || "https://smartchat-ai-service.onrender.com";
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});

const $ = (selector) => document.querySelector(selector);
const startButton = $("#ai-start");
const stopButton = $("#ai-stop");
const status = $("#ai-status");
const transcript = $("#ai-transcript");

let room = null;
let attachedAudio = [];

const setStatus = (message) => { status.textContent = message; };

function addMessage(role, message) {
  if (!message) return;
  if (transcript.querySelector(".ai-empty")) transcript.innerHTML = "";
  const item = document.createElement("div");
  item.className = "ai-message " + role;
  const label = document.createElement("strong");
  label.textContent = role === "user" ? "WEWE" : "SMARTCHAT AI";
  item.append(label, document.createTextNode(String(message)));
  transcript.append(item);
  transcript.scrollTop = transcript.scrollHeight;
}

function resetControls(message = "Mazungumzo yameisha") {
  room = null;
  attachedAudio.forEach((element) => element.remove());
  attachedAudio = [];
  setStatus(message);
  startButton.classList.remove("hidden");
  startButton.disabled = false;
  stopButton.disabled = true;
}

async function getAccessToken() {
  const { data: { session }, error } = await sb.auth.getSession();
  if (error || !session?.access_token) {
    location.replace("./index.html");
    throw new Error("Tafadhali ingia kwenye akaunti yako kwanza.");
  }

  const response = await fetch(AI_API_URL.replace(/\/$/, "") + "/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + session.access_token
    },
    body: JSON.stringify({ displayName: "SmartChat User" })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.detail || "Huduma ya SmartChatAI haijaweza kutoa token.");
  }
  if (!payload.serverUrl || !payload.participantToken) {
    throw new Error("Majibu ya seva hayajakamilika.");
  }
  return payload;
}

startButton.addEventListener("click", async () => {
  if (room) return;
  startButton.disabled = true;
  setStatus("Inaandaa SmartChatAI…");

  try {
    const credentials = await getAccessToken();
    const liveRoom = new Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    room = liveRoom;

    liveRoom.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind !== Track.Kind.Audio) return;
      const audioElement = track.attach();
      audioElement.autoplay = true;
      audioElement.setAttribute("playsinline", "");
      audioElement.className = "smartchat-ai-audio";
      document.body.append(audioElement);
      attachedAudio.push(audioElement);
    });

    liveRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((element) => {
        element.remove();
        attachedAudio = attachedAudio.filter((item) => item !== element);
      });
    });

    if (RoomEvent.TranscriptionReceived) {
      liveRoom.on(RoomEvent.TranscriptionReceived, (segments, participant) => {
        const role = participant?.identity?.startsWith("agent-") ? "assistant" : "user";
        for (const segment of segments || []) {
          if (segment?.text && segment.final !== false) addMessage(role, segment.text);
        }
      });
    }

    liveRoom.on(RoomEvent.Disconnected, () => {
      if (room === liveRoom) resetControls();
    });

    setStatus("Inaunganisha sauti…");
    await liveRoom.connect(credentials.serverUrl, credentials.participantToken);
    await liveRoom.localParticipant.setMicrophoneEnabled(true);
    startButton.classList.add("hidden");
    stopButton.disabled = false;
    setStatus("Umeunganishwa — zungumza na SmartChatAI");
  } catch (error) {
    console.error("SmartChatAI connection error", error);
    if (room) {
      try { await room.disconnect(); } catch (_) {}
    }
    resetControls(error.message || "Imeshindikana kuunganisha. Jaribu tena.");
  }
});

stopButton.addEventListener("click", async () => {
  if (!room) return;
  stopButton.disabled = true;
  setStatus("Inamaliza mazungumzo…");
  const activeRoom = room;
  try {
    await activeRoom.disconnect();
  } catch (error) {
    console.error("SmartChatAI disconnect error", error);
  } finally {
    if (room === activeRoom) resetControls();
  }
});

window.addEventListener("pagehide", () => {
  if (room) room.disconnect();
});
