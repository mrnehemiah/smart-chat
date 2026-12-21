import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const SUPABASE_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const e2eeSupabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: {
      getItem: key => localStorage.getItem(key) ?? sessionStorage.getItem(key),
      setItem: (key, value) => (sessionStorage.getItem(key) && !localStorage.getItem(key) ? sessionStorage : localStorage).setItem(key, value),
      removeItem: key => { localStorage.removeItem(key); sessionStorage.removeItem(key); }
    }
  }
});
const DB_NAME="smartchat-e2ee-local",STORE="identity",TRUST_STORE="trusted",KEY_ID="device-identity-v1";const $=s=>document.querySelector(s);let fingerprintValue="",pendingPeer=null;
function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);if(!db.objectStoreNames.contains(TRUST_STORE))db.createObjectStore(TRUST_STORE,{keyPath:"fingerprint"});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function readIdentity(){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly"),req=tx.objectStore(STORE).get(KEY_ID);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});}
async function saveIdentity(value){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(value,KEY_ID);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
function toBase64(bytes){let binary="";const data=new Uint8Array(bytes);for(let i=0;i<data.length;i+=0x8000)binary+=String.fromCharCode(...data.subarray(i,i+0x8000));return btoa(binary);}
function fromBase64(value){const clean=String(value).replace(/\s+/g,"");if(!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)||clean.length%4!==0)throw new Error("Public key must be valid Base64.");const binary=atob(clean);return Uint8Array.from(binary,c=>c.charCodeAt(0));}
async function formatFingerprint(spki){const hash=await crypto.subtle.digest("SHA-256",spki);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase().match(/.{1,4}/g).join(" ");}
async function fingerprint(publicKey){return formatFingerprint(await crypto.subtle.exportKey("spki",publicKey));}
async function verifyPair(identity){const challenge=crypto.getRandomValues(new Uint8Array(32));const signature=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.privateKey,challenge);return crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},identity.publicKey,signature,challenge);}

async function registerLinkedDeviceKey(identity) {
  const status = $("#server-key-status");
  const deviceId = localStorage.getItem("smartchat-linked-device-record-id");
  try {
    const { data, error } = await e2eeSupabase.auth.getSession();
    if (error) throw error;
    if (!data.session?.access_token) {
      status.textContent = "Sign in again to register this device's public key.";
      return;
    }
    const spki = await crypto.subtle.exportKey("spki", identity.publicKey);
    const publicKey = toBase64(spki);
    const isLinkedDevice = Boolean(deviceId);
    const payload = isLinkedDevice
      ? { action: "register_e2ee_key", device_id: deviceId, public_key_spki: publicKey }
      : { action: "register_primary_e2ee_key", public_key_spki: publicKey };
    const response = await fetch(SUPABASE_URL + "/functions/v1/linked-device-pair", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + data.session.access_token
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Public key registration failed.");
    status.textContent = (isLinkedDevice ? "Public key registered to this linked device. " : "Primary device public key registered to your account. ") + "Fingerprint: " + result.fingerprint;
  } catch (error) {
    status.textContent = "Public key remains local; server registration failed: " + error.message;
  }
}
function render(identity){if(!identity){$("#device-state").textContent="No device identity on this browser." ;$("#key-status").textContent="Not created";$("#key-status").classList.remove("ready");$("#fingerprint").textContent="Not created";$("#create-identity").disabled=false;$("#copy-fingerprint").disabled=true;$("#copy-public-key").disabled=true;return;}fingerprintValue=identity.fingerprint;$("#device-state").textContent="Local signing key stored. Signature self-test passed." ;$("#key-status").textContent="Local key ready";$("#key-status").classList.add("ready");$("#fingerprint").textContent=identity.fingerprint;$("#create-identity").textContent="Identity already created";$("#create-identity").disabled=true;$("#copy-fingerprint").disabled=false;$("#copy-public-key").disabled=false;}

async function loadContactDirectory() {
  const host = $("#contact-key-directory");
  const status = $("#directory-status");
  host.innerHTML = '<p class="e2ee-note">Loading contacts from your direct conversations…</p>';
  status.textContent = "";
  try {
    const { data: sessionData, error: sessionError } = await e2eeSupabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session?.access_token) throw new Error("Sign in to view your contact key directory.");
    const response = await fetch(SUPABASE_URL + "/functions/v1/linked-device-pair", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + sessionData.session.access_token
      },
      body: JSON.stringify({ action: "list_contact_keys" })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not load contact keys.");
    const contacts = Array.isArray(result.contacts) ? result.contacts : [];
    if (!contacts.length) {
      host.innerHTML = '<p class="e2ee-note">No contacts from direct conversations were found yet.</p>';
      status.textContent = "Only people in your direct conversations are eligible for this directory.";
      return;
    }
    const ids = contacts.map(item => item.user_id);
    const { data: profiles, error: profileError } = await e2eeSupabase.from("public_profiles")
      .select("id,display_name,username").in("id", ids);
    if (profileError) console.warn("Contact names could not be loaded:", profileError.message);
    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    host.innerHTML = contacts.map(contact => {
      const profile = profileMap.get(contact.user_id) || {};
      const name = profile.display_name || profile.username || "Smart Chat contact";
      const keys = Array.isArray(contact.keys) ? contact.keys : [];
      const keyHtml = keys.length ? keys.map(key => {
        const deviceId = key.device_kind === "primary" ? "primary:" + contact.user_id : key.device_id;
        return '<article class="e2ee-directory-key"><div><b>' + escapeHtml(key.device_name || (key.device_kind === "primary" ? "Primary device" : "Linked device")) + '</b><small>' + escapeHtml(key.fingerprint || "") + '</small><small>' + escapeHtml(key.key_algorithm || "Unknown algorithm") + ' · ' + escapeHtml(key.device_kind || "device") + '</small></div><div class="e2ee-directory-actions"><button type="button" data-verify-directory-key data-user-id="' + escapeHtml(contact.user_id) + '" data-device-id="' + escapeHtml(deviceId || "") + '" data-contact-name="' + escapeHtml(name) + '" data-public-key="' + escapeHtml(key.public_key_spki || "") + '">Verify key</button><button type="button" data-copy-directory-key="' + escapeHtml(key.public_key_spki || "") + '">Copy public key</button></div></article>';
      }).join("") : '<p class="e2ee-note">This contact has not registered a public device key yet.</p>';
      return '<section class="e2ee-directory-contact"><div class="e2ee-directory-heading"><b>' + escapeHtml(name) + '</b><small>Account ID: ' + escapeHtml(contact.user_id) + '</small></div>' + keyHtml + '</section>';
    }).join("");
    status.textContent = "Directory is limited to people who share a direct conversation with you. Keys are public identity material; compare fingerprints out of band before trusting them.";
  } catch (error) {
    host.innerHTML = '<p class="e2ee-note">Contact key directory is unavailable.</p>';
    status.textContent = error.message;
  }
}

async function listTrusted(){const db=await openDb();const items=await new Promise((resolve,reject)=>{const tx=db.transaction(TRUST_STORE,"readonly"),req=tx.objectStore(TRUST_STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});const host=$("#trusted-keys");host.innerHTML=items.length?items.map(item=>'<article class="e2ee-trusted-item"><div><b>'+escapeHtml(item.label)+'</b><small>'+escapeHtml(item.fingerprint)+'</small>'+(item.accountId?'<small>Account ID: '+escapeHtml(item.accountId)+'</small>':'<small>Legacy local label-only trust record</small>')+(item.deviceId?'<small>Device: '+escapeHtml(item.deviceId)+'</small>':'')+'<small>Verified '+new Date(item.verifiedAt).toLocaleString()+'</small></div><button type="button" data-remove-trust="'+escapeHtml(item.fingerprint)+'">Remove</button></article>').join(""):'<p class="e2ee-note">No contact keys have been verified on this device.</p>';}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function init(){if(!globalThis.crypto?.subtle||!globalThis.indexedDB){$("#device-state").textContent="This browser does not support the required secure storage APIs." ;$("#create-identity").disabled=true;$("#calculate-fingerprint").disabled=true;return;}try{const existing=await readIdentity();if(existing){if(!await verifyPair(existing))throw new Error("Private/public key pair verification failed. Do not use this identity.");render(existing);await registerLinkedDeviceKey(existing);}else render(null);await listTrusted();await loadContactDirectory();}catch(e){$("#device-state").textContent="Secure identity check failed: "+e.message;$("#key-status").textContent="Check failed";$("#key-status").classList.remove("ready");$("#create-identity").disabled=true;}}
$("#create-identity").addEventListener("click",async()=>{const button=$("#create-identity");button.disabled=true;button.textContent="Generating…";try{const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);const fp=await fingerprint(pair.publicKey);const identity={deviceId:crypto.randomUUID(),privateKey:pair.privateKey,publicKey:pair.publicKey,fingerprint:fp,createdAt:new Date().toISOString(),algorithm:"ECDSA-P256"};if(!await verifyPair(identity))throw new Error("Signature self-test failed.");await saveIdentity(identity);render(identity);await registerLinkedDeviceKey(identity);}catch(e){$("#device-state").textContent="Could not create a verified identity: "+e.message;button.disabled=false;button.textContent="Try again";}});
$("#copy-fingerprint").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(fingerprintValue);$("#copy-fingerprint").textContent="Copied";setTimeout(()=>$("#copy-fingerprint").textContent="Copy fingerprint",1800);}catch{$("#device-state").textContent="Clipboard permission denied. Select and copy the fingerprint manually.";}});
$("#copy-public-key").addEventListener("click",async()=>{try{const identity=await readIdentity();const spki=await crypto.subtle.exportKey("spki",identity.publicKey);await navigator.clipboard.writeText(toBase64(spki));$("#copy-public-key").textContent="Copied";setTimeout(()=>$("#copy-public-key").textContent="Copy public key",1800);}catch(error){$("#device-state").textContent="Could not export public key: "+error.message;}});
$("#calculate-fingerprint").addEventListener("click",async()=>{const status=$("#verify-status");status.textContent="";try{const bytes=fromBase64($("#contact-public-key").value);const key=await crypto.subtle.importKey("spki",bytes,{name:"ECDSA",namedCurve:"P-256"},true,["verify"]);const fp=await fingerprint(key);const keyBytes=toBase64(bytes);if(pendingPeer?.accountId&&pendingPeer?.expectedKeyBytes&&keyBytes!==pendingPeer.expectedKeyBytes)throw new Error("The public key was changed after selecting this directory entry. Refresh the directory and select the device key again.");const binding=pendingPeer?.accountId?{accountId:pendingPeer.accountId,deviceId:pendingPeer.deviceId}:{};pendingPeer={keyBytes,fingerprint:fp,...binding};$("#peer-fingerprint").textContent=fp;$("#peer-fingerprint-wrap").hidden=false;$("#confirm-fingerprint").checked=false;$("#save-trusted-key").disabled=true;status.textContent="Fingerprint calculated. Compare every group with your contact through a separate trusted channel before confirming.";}catch(error){pendingPeer=null;$("#peer-fingerprint-wrap").hidden=true;status.textContent="Could not read this public key: "+error.message;}});
$("#confirm-fingerprint").addEventListener("change",event=>{$("#save-trusted-key").disabled=!event.target.checked||!pendingPeer;});
$("#verify-form").addEventListener("submit",async event=>{event.preventDefault();if(!pendingPeer||!$("#confirm-fingerprint").checked)return;const label=$("#contact-label").value.trim();if(!label)return;try{const checkDb=await openDb();const existing=await new Promise((resolve,reject)=>{const tx=checkDb.transaction(TRUST_STORE,"readonly"),req=tx.objectStore(TRUST_STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);tx.oncomplete=()=>checkDb.close();});const normalizedLabel=label.trim().toLocaleLowerCase();const prior=existing.find(item=>pendingPeer.accountId&&pendingPeer.deviceId?item.accountId===pendingPeer.accountId&&item.deviceId===pendingPeer.deviceId&&item.fingerprint!==pendingPeer.fingerprint:String(item.label||"").trim().toLocaleLowerCase()===normalizedLabel&&item.fingerprint!==pendingPeer.fingerprint);if(prior){$("#verify-status").textContent=pendingPeer.accountId?"SECURITY WARNING: This exact Account ID and Device ID already have a different trusted fingerprint. The new key was NOT saved. Verify the change with the account owner through a separate trusted channel. If legitimate, remove the old key only after confirming identity, then repeat verification.":"SECURITY WARNING: This contact label already has a different trusted fingerprint. The new key was NOT saved. Confirm the contact identity through a trusted separate channel; if the change is legitimate, remove the old key from the trusted list and repeat verification.";return;}const db=await openDb();await new Promise((resolve,reject)=>{const tx=db.transaction(TRUST_STORE,"readwrite");tx.objectStore(TRUST_STORE).put({label,accountId:pendingPeer.accountId||null,deviceId:pendingPeer.deviceId||null,keySpki:pendingPeer.keyBytes,fingerprint:pendingPeer.fingerprint,verifiedAt:new Date().toISOString(),verificationMethod:"out-of-band-manual"});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();$("#verify-status").textContent="Key saved locally as verified. Smart Chat chat sessions do not enforce this record yet.";$("#contact-label").value="";$("#contact-public-key").value="";$("#peer-fingerprint-wrap").hidden=true;$("#confirm-fingerprint").checked=false;pendingPeer=null;await listTrusted();}catch(error){$("#verify-status").textContent="Could not save this key: "+error.message;}});
$("#trusted-keys").addEventListener("click",async event=>{const button=event.target.closest("[data-remove-trust]");if(!button)return;if(!confirm("Remove this locally trusted key?"))return;const db=await openDb();await new Promise((resolve,reject)=>{const tx=db.transaction(TRUST_STORE,"readwrite");tx.objectStore(TRUST_STORE).delete(button.dataset.removeTrust);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();await listTrusted();});
$("#contact-key-directory").addEventListener("click", async event => {
  const verifyButton = event.target.closest("[data-verify-directory-key]");
  if (verifyButton) {
    $("#contact-label").value = verifyButton.dataset.contactName || "Smart Chat contact";
    $("#contact-public-key").value = verifyButton.dataset.publicKey || "";
    pendingPeer = { accountId: verifyButton.dataset.userId, deviceId: verifyButton.dataset.deviceId, expectedKeyBytes: verifyButton.dataset.publicKey || "" };
    $("#peer-fingerprint-wrap").hidden = true;
    $("#confirm-fingerprint").checked = false;
    $("#save-trusted-key").disabled = true;
    $("#verify-status").textContent = "Directory key loaded for Account ID " + pendingPeer.accountId + ". Calculate its fingerprint and compare it out of band.";
    $("#verify-form").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const button = event.target.closest("[data-copy-directory-key]");
  if (!button) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copyDirectoryKey);
    button.textContent = "Copied";
    setTimeout(() => { button.textContent = "Copy public key"; }, 1600);
  } catch {
    $("#directory-status").textContent = "Clipboard permission denied. Copy the key from a trusted device instead.";
  }
});
$("#refresh-contact-directory").addEventListener("click", loadContactDirectory);

init();