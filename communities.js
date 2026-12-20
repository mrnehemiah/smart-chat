import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const sb = createClient("https://sbgppsuvajxvphuuzgbh.supabase.co", "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy", {
  auth: { persistSession: true, autoRefreshToken: true, storage: {
    getItem: k => localStorage.getItem(k) ?? sessionStorage.getItem(k),
    setItem: (k,v) => (sessionStorage.getItem(k) && !localStorage.getItem(k) ? sessionStorage : localStorage).setItem(k,v),
    removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }
  }}
});
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const { data: { session } } = await sb.auth.getSession();
if (!session) { location.replace("./index.html"); throw new Error("No session"); }

const list = $("#community-list");
const discover = $("#community-discover");
const notice = $("#community-notice");
const dialog = $("#community-create-dialog");
let myCommunities = [];
let publicCommunities = [];
let pendingIds = new Set();

document.querySelectorAll(".nav-item").forEach(a => a.classList.toggle("active", a.dataset.tab === "communities"));
const initials = name => esc((name || "C").trim().split(/\s+/).slice(0,2).map(x => x[0]).join("").toUpperCase());
const card = c => `<a class="community-card community-home-card" href="./community-room.html?id=${encodeURIComponent(c.id)}">
  <span class="community-avatar community-avatar-photo">${initials(c.name)}</span>
  <span class="community-card-main"><strong>${esc(c.name)}</strong><small>${esc(c.description || "Community")}</small><span class="community-card-meta">${c.join_policy === "approval" ? "Admin approval" : "Open to join"} · ${esc(c.role || "Member")}</span></span>
  <span class="community-card-chevron" aria-hidden="true">›</span>
</a>`;

function render() {
  const query = ($("#community-search")?.value || "").trim().toLowerCase();
  const mine = myCommunities.filter(c => !query || (c.name + " " + c.description).toLowerCase().includes(query));
  const discoverRows = publicCommunities.filter(c => !myCommunities.some(m => m.id === c.id) && (!query || (c.name + " " + c.description).toLowerCase().includes(query)));
  $("#community-mine-count").textContent = String(mine.length);
  list.innerHTML = mine.length ? mine.map(card).join("") : `<div class="community-empty"><span class="community-empty-icon">◎</span><strong>${query ? "No matching communities" : "Your communities will appear here"}</strong><p>${query ? "Try another search." : "Join a community or create one to get started."}</p></div>`;
  discover.innerHTML = discoverRows.length ? discoverRows.map(c => `<article class="community-card community-discover-card">
    <span class="community-avatar community-avatar-photo">${initials(c.name)}</span>
    <span class="community-card-main"><strong>${esc(c.name)}</strong><small>${esc(c.description || "Public community")}</small><span class="community-card-meta">${c.join_policy === "approval" ? "Request to join" : "Open community"}</span></span>
    ${pendingIds.has(c.id) ? '<span class="community-pending">Pending</span>' : `<button class="community-join-button" type="button" data-join-id="${c.id}">${c.join_policy === "approval" ? "Request" : "Join"}</button>`}
  </article>`).join("") : `<div class="community-empty community-empty-compact"><strong>${query ? "No matching public communities" : "No public communities to show yet"}</strong><p>Check back later or invite people to your community.</p></div>`;
}

async function load() {
  list.innerHTML = '<div class="community-loading"><span class="community-spinner"></span><span>Loading your communities…</span></div>';
  discover.innerHTML = '<div class="community-loading"><span class="community-spinner"></span><span>Finding communities…</span></div>';
  const [mineResult, publicResult, requestsResult] = await Promise.all([
    sb.from("community_members").select("community_id,role,community_groups(id,name,description,visibility,join_policy,created_at)").eq("user_id", session.user.id).eq("status","active"),
    sb.from("community_groups").select("id,name,description,visibility,join_policy,created_at").eq("visibility","public").order("created_at",{ascending:false}).limit(60),
    sb.from("community_join_requests").select("community_id,status").eq("user_id",session.user.id).eq("status","pending")
  ]);
  if (mineResult.error) throw mineResult.error;
  if (publicResult.error) throw publicResult.error;
  if (requestsResult.error) throw requestsResult.error;
  myCommunities = (mineResult.data || []).map(row => ({...row.community_groups, role:row.role})).filter(Boolean);
  publicCommunities = publicResult.data || [];
  pendingIds = new Set((requestsResult.data || []).map(row => row.community_id));
  render();
}

$("#community-search-toggle").addEventListener("click", () => {
  const wrap = $("#community-search-wrap");
  wrap.hidden = !wrap.hidden;
  if (!wrap.hidden) $("#community-search").focus();
  else { $("#community-search").value = ""; render(); }
});
$("#community-search").addEventListener("input", render);
$("#community-refresh").addEventListener("click", async e => {
  const b = e.currentTarget; b.disabled = true; b.textContent = "Refreshing…";
  try { await load(); notice.textContent = ""; } catch (err) { notice.textContent = err.message || "Could not refresh communities."; }
  finally { b.disabled = false; b.textContent = "Refresh"; }
});
$("#community-create-open").addEventListener("click", () => { $("#community-create-notice").textContent = ""; dialog.showModal(); });
$("#community-create-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

$("#community-create").addEventListener("submit", async e => {
  e.preventDefault();
  const button = $("#community-submit");
  const name = $("#community-name").value.trim();
  const description = $("#community-description").value.trim();
  if (name.length < 3) { $("#community-create-notice").textContent = "Community name must contain at least 3 characters."; return; }
  button.disabled = true; button.textContent = "Creating…"; $("#community-create-notice").textContent = "";
  try {
    const { data, error } = await sb.rpc("create_smartchat_community", {
      p_name:name, p_description:description, p_visibility:$("#community-visibility").value, p_join_policy:$("#community-join").value
    });
    if (error) throw error;
    const id = Array.isArray(data) ? data[0] : data;
    if (!id) throw new Error("The community was created but no community ID was returned.");
    location.href = "./community-room.html?id=" + encodeURIComponent(id);
  } catch (err) {
    $("#community-create-notice").textContent = err.message || "Could not create the community.";
    button.disabled = false; button.textContent = "Create community";
  }
});

discover.addEventListener("click", async e => {
  const button = e.target.closest("[data-join-id]");
  if (!button) return;
  const id = button.dataset.joinId;
  button.disabled = true; button.textContent = "Joining…";
  try {
    const { data, error } = await sb.rpc("join_smartchat_community", {p_community_id:id});
    if (error) throw error;
    if (data === "joined" || data === "already_member") location.href = "./community-room.html?id=" + encodeURIComponent(id);
    else { pendingIds.add(id); render(); notice.textContent = "Your request has been sent to the community admins."; }
  } catch (err) {
    notice.textContent = err.message || "Could not join this community.";
    button.disabled = false; button.textContent = "Join";
  }
});

try { await load(); }
catch (err) {
  list.innerHTML = '<div class="community-empty"><strong>Could not load communities</strong><p>' + esc(err.message) + '</p></div>';
  discover.innerHTML = '<div class="community-empty"><strong>Discovery is unavailable</strong><p>Please try again.</p></div>';
}