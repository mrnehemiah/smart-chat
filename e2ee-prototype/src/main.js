import {
  createHostedSignalProtocolClient,
  hostedSignalProtocolRelaySandboxIdentity,
} from "@open-e2ee/signal-protocol-sdk";
import { indexedDbStore } from "@open-e2ee/signal-protocol-sdk/local/store/web";
import { inMemoryStore } from "@open-e2ee/signal-protocol-sdk/local/store/memory";
import "./style.css";

const $ = (selector) => document.querySelector(selector);
const initializeButton = $("#initialize");
const sendButton = $("#send");
const statusNode = $("#status");
let alice;
let bob;
let receivedMessage = null;
let initialized = false;

function status(message, isError = false) {
  statusNode.textContent = message;
  statusNode.dataset.state = isError ? "error" : "normal";
}

function safeText(value) {
  return String(value ?? "");
}

function displayId(selector, value) {
  $(selector).textContent = safeText(value || "Unavailable");
}

initializeButton.addEventListener("click", async () => {
  if (initialized) return;
  const relayUrl = import.meta.env.VITE_OPEN_E2EE_SIGNAL_RELAY_URL;
  if (!relayUrl || relayUrl.includes("replace-with-your")) {
    status("Configure VITE_OPEN_E2EE_SIGNAL_RELAY_URL in e2ee-prototype/.env.local using a Sandbox relay URL first.", true);
    return;
  }

  initializeButton.disabled = true;
  status("Opening local stores and registering two temporary Sandbox identities…");
  try {
    const aliceStorage = await indexedDbStore();
    alice = await createHostedSignalProtocolClient({
      adapters: { storage: aliceStorage },
      hosted: {
        relayUrl,
        getIdentityAssertion: hostedSignalProtocolRelaySandboxIdentity(aliceStorage),
      },
    });

    const bobStorage = inMemoryStore();
    bob = await createHostedSignalProtocolClient({
      adapters: { storage: bobStorage },
      hosted: {
        relayUrl,
        getIdentityAssertion: hostedSignalProtocolRelaySandboxIdentity(bobStorage),
      },
    });

    bob.registerHook("onMessageDecrypted", async (message) => {
      receivedMessage = message;
      $("#decrypted-output").textContent = [
        "Decryption: successful",
        "Sender: " + safeText(message.senderId),
        "Message ID: " + safeText(message.messageId),
        "",
        safeText(message.content),
      ].join("\n");
    });
    bob.startRelaySubscription();

    displayId("#alice-id", alice.userId);
    displayId("#bob-id", bob.userId);
    $("#alice-state").textContent = "Ready";
    $("#bob-state").textContent = "Ready";
    $("#message").disabled = false;
    sendButton.disabled = false;
    initialized = true;
    status("Both Sandbox clients are ready. Send a non-sensitive test message.");
  } catch (error) {
    console.error("E2EE prototype initialization failed", error);
    status("Initialization failed: " + safeText(error?.message || error), true);
    initializeButton.disabled = false;
  }
});

sendButton.addEventListener("click", async () => {
  const content = $("#message").value;
  if (!alice || !bob || !content.trim()) {
    status("Enter a test message before sending.", true);
    return;
  }
  sendButton.disabled = true;
  receivedMessage = null;
  $("#decrypted-output").textContent = "Waiting for Bob to decrypt…";
  status("Encrypting and sending through the Sandbox relay…");
  try {
    const result = await alice.send(bob.userId, content);
    $("#relay-output").textContent = JSON.stringify({
      messageId: result.messageId,
      clientMessageId: result.clientMessageId,
      timestamp: result.timestamp,
      recipientDeviceCount: result.recipientDeviceCount,
      note: "SendResult metadata only; plaintext is intentionally not displayed here.",
    }, null, 2);
    status("Relay accepted the message. Waiting for the recipient-side decryption event…");
    $("#message").value = "";
  } catch (error) {
    console.error("E2EE prototype send failed", error);
    status("Send failed: " + safeText(error?.message || error), true);
  } finally {
    sendButton.disabled = false;
  }
});
