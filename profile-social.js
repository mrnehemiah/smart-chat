import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const supabase = createClient(
  "https://sbgppsuvajxvphuuzgbh.supabase.co",
  "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
  { auth: { persistSession: true, autoRefreshToken: true } }
);
const $ = (s) => document.querySelector(s);
const notice = $("#notice");
const say = (message) => { if (notice) notice.textContent = message; };
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const params = new URLSearchParams(location.search);
const targetId = params.get("user");

function renderSocial(summary, isOwner) {
  let panel = $("#profile-social-panel");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "profile-social-panel";
    panel.className = "profile-preview-card profile-social-card";
    const anchor = $("#public-profile-actions") || $(".premium-profile-content");
    anchor?.insertAdjacentElement("afterend", panel);
  }
  panel.innerHTML = `
    <header class="profile-preview-heading"><span class="profile-preview-icon">✦</span><h2>Social</h2></header>
    <div class="profile-social-stats">
      <button type="button" data-social-list="followers"><strong>${summary.follower_count ?? 0}</strong><span>Followers</span></button>
      <button type="button" data-social-list="following"><strong>${summary.following_count ?? 0}</strong><span>Following</span></button>
      <div><strong>${summary.mutual_groups_count ?? 0}</strong><span>Mutual groups</span></div>
    </div>
    ${isOwner ? '<p class="profile-help">Watu wanaokufuata na unaowafuata wataonekana hapa.</p>' : `
      <div class="profile-social-actions">
        <button type="button" id="profile-follow-toggle">${summary.is_following ? "Following · Unfollow" : "Follow"}</button>
        <button type="button" id="profile-block-toggle" class="is-secondary">${summary.is_blocked_by_me ? "Unblock" : "Block"}</button>
        <button type="button" id="profile-report-open" class="is-secondary">Report</button>
      </div>
      ${summary.has_blocked_me ? '<p class="profile-help">Huwezi kuwasiliana na akaunti hii.</p>' : ''}
      ${summary.is_blocked_by_me ? '<p class="profile-help">Umemzuia mtumiaji huyu. Ondoa zuio ili kuendelea.</p>' : ''}
    `}
  `;

  panel.querySelectorAll("[data-social-list]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!isOwner) return;
      const kind = button.dataset.socialList;
      const { data: auth } = await supabase.auth.getUser();
      const column = kind === "followers" ? "following_id" : "follower_id";
      const idColumn = kind === "followers" ? "follower_id" : "following_id";
      const { data: links, error } = await supabase.from("profile_follows").select(idColumn).eq(column, auth.user.id).order("created_at", { ascending: false });
      if (error) return say("Imeshindikana kupakia orodha: " + error.message);
      const ids = (links || []).map((row) => row[idColumn]);
      const sheet = $("#profile-sheet");
      $("#sheet-title").textContent = kind === "followers" ? "Followers" : "Following";
      if (!ids.length) {
        $("#sheet-content").innerHTML = '<p class="profile-help">Bado hakuna akaunti kwenye orodha hii.</p>';
      } else {
        const { data: profiles, error: profileError } = await supabase.from("public_profiles").select("id,display_name,username,avatar_url").in("id", ids);
        if (profileError) return say("Imeshindikana kupakia wasifu: " + profileError.message);
        const byId = new Map((profiles || []).map((profile) => [profile.id, profile]));
        $("#sheet-content").innerHTML = ids.map((id) => {
          const profile = byId.get(id);
          const label = profile?.display_name || profile?.username || "Smart Chat user";
          return '<a class="profile-social-person" href="./profile.html?user=' + encodeURIComponent(id) + '">' +
            '<span class="profile-social-person-avatar">' + escapeHTML(label.slice(0, 1).toUpperCase()) + '</span>' +
            '<span><strong>' + escapeHTML(label) + '</strong><small>' + escapeHTML(profile?.username ? "@" + profile.username : "") + '</small></span></a>';
        }).join("");
      }
      sheet.classList.remove("hidden");
    });
  });
  if (!isOwner) {
    $("#profile-follow-toggle")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        if (summary.is_following) {
          const { error } = await supabase.from("profile_follows").delete()
            .eq("follower_id", (await supabase.auth.getUser()).data.user.id).eq("following_id", targetId);
          if (error) throw error;
        } else {
          const { data: auth } = await supabase.auth.getUser();
          const { error } = await supabase.from("profile_follows").insert({ follower_id: auth.user.id, following_id: targetId });
          if (error) throw error;
        }
        await loadSocial();
      } catch (error) { say("Imeshindikana kubadilisha Follow: " + error.message); button.disabled = false; }
    });
    $("#profile-block-toggle")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (summary.is_blocked_by_me) {
          const { error } = await supabase.from("profile_blocks").delete()
            .eq("blocker_id", auth.user.id).eq("blocked_id", targetId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("profile_blocks").insert({ blocker_id: auth.user.id, blocked_id: targetId });
          if (error) throw error;
        }
        await loadSocial();
      } catch (error) { say("Imeshindikana kubadilisha Block: " + error.message); button.disabled = false; }
    });
    $("#profile-report-open")?.addEventListener("click", () => {
      const sheet = $("#profile-sheet");
      $("#sheet-title").textContent = "Report Profile";
      $("#sheet-content").innerHTML = `
        <form id="profile-report-form" class="profile-report-form">
          <label for="profile-report-reason">Sababu ya kuripoti</label>
          <select id="profile-report-reason" required>
            <option value="spam">Spam</option><option value="harassment">Unyanyasaji</option>
            <option value="impersonation">Kuiga mtu mwingine</option><option value="inappropriate_content">Maudhui yasiyofaa</option>
            <option value="fake_profile">Akaunti bandia</option><option value="other">Sababu nyingine</option>
          </select>
          <label for="profile-report-details">Maelezo (hiari)</label>
          <textarea id="profile-report-details" maxlength="2000" rows="4" placeholder="Eleza kilichotokea…"></textarea>
          <button class="profile-save" type="submit">Tuma ripoti</button>
        </form>`;
      sheet.classList.remove("hidden");
      $("#profile-report-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const submit = e.currentTarget.querySelector("button[type=submit]");
        submit.disabled = true; submit.textContent = "Inatuma…";
        try {
          const { error } = await supabase.rpc("submit_profile_report", {
            p_reported_user_id: targetId,
            p_reason: $("#profile-report-reason").value,
            p_details: $("#profile-report-details").value.trim()
          });
          if (error) throw error;
          sheet.classList.add("hidden");
          say("Ripoti imetumwa kwa timu ya usalama.");
        } catch (error) { say("Imeshindikana kutuma ripoti: " + error.message); submit.disabled = false; submit.textContent = "Tuma ripoti"; }
      });
    });
  }
}

async function loadSocial() {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const user = authData.user;
  if (!user) return;
  const profileId = targetId || user.id;
  const { data, error } = await supabase.rpc("get_profile_social_summary", { p_target_user_id: profileId });
  if (error) throw error;
  const summary = Array.isArray(data) ? data[0] : data;
  if (!summary) throw new Error("Taarifa za social hazipatikani.");
  renderSocial(summary, profileId === user.id);
  const blocked = summary.is_blocked_by_me || summary.has_blocked_me;
  $("#public-profile-actions")?.querySelectorAll("button").forEach((button) => {
    button.disabled = !!blocked;
    button.title = blocked ? "Mawasiliano yamezuiwa" : "";
  });
}
loadSocial().catch((error) => say("Social profile: " + error.message));
