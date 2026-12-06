const config = window.KG_SUPABASE_CONFIG || {};
const url = String(config.url || "").trim();
const publishableKey = String(config.publishableKey || "").trim();
const $ = (id) => document.getElementById(id);
const signInPanel = $("signInPanel"), memberPanel = $("memberPanel"), draftsPanel = $("draftsPanel"), authStatus = $("authStatus");

function setStatus(node, message, type = "") {
  if (!node) return;
  node.textContent = message;
  node.className = "auth-status" + (type ? " " + type : "");
}
function showMemberMode(signedIn) {
  signInPanel.classList.toggle("account-hidden", signedIn);
  memberPanel.classList.toggle("account-hidden", !signedIn);
  draftsPanel.classList.toggle("account-hidden", !signedIn);
}

if (!url || !publishableKey || /YOUR_PROJECT|YOUR_SUPABASE/i.test(url + publishableKey)) {
  showMemberMode(false);
  for (const id of ["githubSignIn", "googleSignIn"]) $(id).disabled = true;
  setStatus(authStatus, "Setup required: add your Supabase project URL and publishable key to supabase-config.js.");
} else {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  });
  async function startOAuth(provider) {
    setStatus(authStatus, "Redirecting to " + (provider === "github" ? "GitHub" : "Google") + "…");
    for (const id of ["githubSignIn", "googleSignIn"]) $(id).disabled = true;
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: new URL("account.html", window.location.href).toString() }
    });
    if (error) {
      setStatus(authStatus, error.message, "error");
      for (const id of ["githubSignIn", "googleSignIn"]) $(id).disabled = false;
    }
  }
  $("githubSignIn").addEventListener("click", () => startOAuth("github"));
  $("googleSignIn").addEventListener("click", () => startOAuth("google"));
  function safeAvatar(value) {
    try { const parsed = new URL(value); return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "profile.webp"; }
    catch { return "profile.webp"; }
  }
  async function loadDrafts(user) {
    const list = $("draftList"); list.replaceChildren();
    const { data, error } = await supabase.from("member_drafts")
      .select("id,title,body,created_at,updated_at").order("updated_at", { ascending: false });
    if (error) { list.textContent = "Could not load private notes: " + error.message; return; }
    if (!data || data.length === 0) {
      const empty = document.createElement("div"); empty.className = "empty-drafts";
      empty.textContent = "No private notes yet. Save a thought above; it belongs only to your account."; list.append(empty); return;
    }
    for (const draft of data) {
      const item = document.createElement("article"); item.className = "draft-item";
      const row = document.createElement("div"); row.className = "draft-item-head";
      const title = document.createElement("strong"); title.textContent = draft.title;
      const del = document.createElement("button"); del.className = "small-btn danger"; del.type = "button"; del.textContent = "DELETE";
      del.addEventListener("click", async () => {
        if (!window.confirm("Delete this private note?")) return;
        const { error: e } = await supabase.from("member_drafts").delete().eq("id", draft.id);
        if (e) setStatus($("draftStatus"), e.message, "error");
        else { setStatus($("draftStatus"), "Private note deleted.", "success"); await loadDrafts(user); }
      });
      row.append(title, del);
      const date = document.createElement("time"); date.textContent = new Date(draft.updated_at || draft.created_at).toLocaleString();
      const body = document.createElement("p"); body.textContent = draft.body;
      item.append(row, date, body); list.append(item);
    }
  }
  async function renderSession(session) {
    const user = session?.user; showMemberMode(Boolean(user));
    if (!user) { setStatus(authStatus, "Not signed in. Choose GitHub or Google to continue."); for (const id of ["githubSignIn", "googleSignIn"]) $(id).disabled = false; return; }
    const meta = user.user_metadata || {};
    const name = meta.full_name || meta.name || meta.user_name || (user.email ? user.email.split("@")[0] : "Member");
    const avatar = safeAvatar(meta.avatar_url || meta.picture || "");
    $("profileAvatar").src = avatar; $("profileName").textContent = name; $("profileEmail").textContent = user.email || "Email not shared by provider";
    $("profileProvider").textContent = "Signed in with " + (user.app_metadata?.provider || "OAuth"); $("displayName").value = name;
    const { data: profile, error } = await supabase.from("profiles").select("display_name,avatar_url,provider").eq("id", user.id).maybeSingle();
    if (error) setStatus($("profileStatus"), "Profile database is not ready: " + error.message, "error");
    else if (profile) {
      $("displayName").value = profile.display_name || name; $("profileName").textContent = profile.display_name || name;
      $("profileAvatar").src = safeAvatar(profile.avatar_url || avatar);
      $("profileProvider").textContent = "Signed in with " + (profile.provider || user.app_metadata?.provider || "OAuth");
    } else setStatus($("profileStatus"), "No profile row found. Run the SQL migration documented in supabase/SETUP.md.", "error");
    setStatus(authStatus, "Signed in. Your private data is protected by database row policies.", "success");
    await loadDrafts(user);
  }
  $("profileForm").addEventListener("submit", async (event) => {
    event.preventDefault(); const name = $("displayName").value.trim();
    if (name.length < 2) return setStatus($("profileStatus"), "Use at least 2 characters for your display name.", "error");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setStatus($("profileStatus"), "Your session expired. Sign in again.", "error");
    const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
    if (error) setStatus($("profileStatus"), "Could not save profile: " + error.message, "error");
    else { $("profileName").textContent = name; setStatus($("profileStatus"), "Display name saved.", "success"); }
  });
  $("draftForm").addEventListener("submit", async (event) => {
    event.preventDefault(); const title = $("draftTitle").value.trim(), body = $("draftBody").value.trim();
    if (title.length < 2 || !body) return setStatus($("draftStatus"), "Enter a title and some note content.", "error");
    const { error } = await supabase.from("member_drafts").insert({ title, body });
    if (error) setStatus($("draftStatus"), "Could not save note: " + error.message, "error");
    else {
      $("draftTitle").value = ""; $("draftBody").value = "";
      setStatus($("draftStatus"), "Saved to your private workspace.", "success");
      const { data: { user } } = await supabase.auth.getUser(); if (user) await loadDrafts(user);
    }
  });
  $("signOut").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus(authStatus, error.message, "error");
    else { showMemberMode(false); setStatus(authStatus, "Signed out."); }
  });
  supabase.auth.onAuthStateChange((_event, session) => { Promise.resolve().then(() => renderSession(session)); });
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) setStatus(authStatus, error.message, "error"); else await renderSession(session);
}
