// RailSafe: Supabase-backed application
const SUPABASE_URL = "https://dxtowxlzfbkdtbpvazqg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_as0-X1rrXZfXaNM3QZljpQ_noJmr56K";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const initialSpots = [
  {
    id: "sample-1", name: "鉄道博物館（館内展示）", area: "埼玉県さいたま市", type: "施設内",
    status: "確認済み", rating: 4.8, ratingCount: 24, reactions: 18,
    description: "館内展示の撮影可否やフラッシュの扱いは、来館前に施設の最新案内をご確認ください。展示や通路をゆずり合って楽しみましょう。",
    notes: ["施設内", "案内を事前確認", "通路をゆずり合う"], source: "https://www.railway-museum.jp/",
    sourceLabel: "施設公式サイト", updated: "情報確認先を掲載"
  },
  {
    id: "sample-2", name: "京都鉄道博物館（屋外展示エリア）", area: "京都府京都市", type: "屋外",
    status: "要確認", rating: 4.6, ratingCount: 16, reactions: 12,
    description: "屋外展示エリアの撮影条件やイベント時のルールは変わる場合があります。現地掲示とスタッフの案内を優先してください。",
    notes: ["屋外", "現地掲示を確認", "スタッフの案内優先"], source: "https://www.kyotorailwaymuseum.jp/",
    sourceLabel: "施設公式サイト", updated: "訪問前に最新情報を確認"
  },
  {
    id: "sample-3", name: "駅構内で撮影するときの基本", area: "各地の駅", type: "駅周辺",
    status: "要確認", rating: 4.9, ratingCount: 37, reactions: 29,
    description: "駅ごとに撮影ルールは異なります。駅係員の案内に従い、ホーム端・線路際に近づかず、通行の妨げにならない場所を選びましょう。",
    notes: ["駅係員の案内優先", "線路際に近づかない", "通行を妨げない"], updated: "一般的な注意事項"
  }
];

let spots = [...initialSpots];
const reacted = new Set(); // ありがとうの共有化は次の段階で実装
let activeFilter = "all";
let profile = null;
let authMode = "signup";

const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

function showPage(name) {
  document.querySelectorAll(".page").forEach((page) => {
    const active = page.id === `page-${name}`;
    page.classList.toggle("active", active);
    page.hidden = !active;
  });
  document.querySelectorAll("[data-page]").forEach((control) => {
    if (control.classList.contains("nav-item")) control.classList.toggle("active", control.dataset.page === name);
  });
  if (location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cardTemplate(spot) {
  const isReacted = reacted.has(String(spot.id));
  const statusClass = spot.status === "確認済み" ? "" : " review";
  const source = spot.source
    ? `<a class="spot-source" href="${escapeHTML(spot.source)}" target="_blank" rel="noopener noreferrer">${escapeHTML(spot.sourceLabel || "確認先")} ↗</a>`
    : "";
  const rating = Number(spot.rating) || 0;
  const rounded = Math.max(0, Math.min(5, Math.round(rating)));
  const stars = "★".repeat(rounded) + "☆".repeat(5 - rounded);
  const notes = Array.isArray(spot.notes) ? spot.notes : [];
  return `<article class="spot-card">
    <div class="spot-card-top">
      <div><h2 class="spot-title">${escapeHTML(spot.name)}</h2><div class="spot-area">⌖ ${escapeHTML(spot.area)} · ${escapeHTML(spot.type)}</div></div>
      <span class="spot-status${statusClass}">${escapeHTML(spot.status)}</span>
    </div>
    <p class="spot-description">${escapeHTML(spot.description)}</p>
    <div class="spot-tags">${notes.map((note) => `<span class="spot-tag">${escapeHTML(note)}</span>`).join("")}</div>
    ${source}
    <div class="spot-card-bottom">
      <div><span class="rating-stars">${stars}<small>${rating.toFixed(1)} <span class="card-meta">(${Number(spot.ratingCount) || 0})</span></small></span><div class="card-meta">${escapeHTML(spot.updated || "投稿者の共有")}</div></div>
      <button class="reaction-button${isReacted ? " reacted" : ""}" data-react="${escapeHTML(spot.id)}" aria-pressed="${isReacted}"><span class="heart">${isReacted ? "♥" : "♡"}</span> ありがとう <span>${Number(spot.reactions) || 0}</span></button>
    </div>
  </article>`;
}

function renderSpots() {
  const search = document.querySelector("#spot-search");
  const query = search ? search.value.trim().toLocaleLowerCase() : "";
  const filtered = spots.filter((spot) => {
    const notes = Array.isArray(spot.notes) ? spot.notes.join(" ") : "";
    const matchesText = `${spot.name} ${spot.area} ${spot.description} ${notes}`.toLocaleLowerCase().includes(query);
    const matchesFilter = activeFilter === "all" ||
      (activeFilter === "屋外" ? spot.type === "屋外" : spot.status === activeFilter);
    return matchesText && matchesFilter;
  });
  document.querySelector("#spot-count").textContent = String(spots.length);
  document.querySelector("#spot-list").innerHTML = filtered.length
    ? filtered.map(cardTemplate).join("")
    : `<div class="empty-state">見つかりませんでした。検索条件を変えてみてください。</div>`;
}

function notify(message) {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(notify.timeout);
  notify.timeout = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function updateAccountDialog() {
  const form = document.querySelector("#account-form");
  const profilePanel = document.querySelector("#account-profile");
  const accountButton = document.querySelector("[data-account-open]");
  form.hidden = Boolean(profile);
  profilePanel.hidden = !profile;
  accountButton.textContent = profile ? `こんにちは、${profile.nickname}` : "ログイン / アカウント作成";
  if (profile) profilePanel.querySelector(".account-profile-name").textContent = `${profile.nickname} さん`;
  updateAuthModeUI();
}

function updateAuthModeUI() {
  const title = document.querySelector("#account-title");
  const intro = document.querySelector(".account-intro");
  const submit = document.querySelector("#account-submit");
  const nicknameField = document.querySelector("#nickname-field");
  const toggle = document.querySelector("[data-auth-mode-toggle]");
  if (!title || !submit || !nicknameField || !toggle) return;
  const signingUp = authMode === "signup";
  title.textContent = signingUp ? "RailSafeをはじめよう" : "RailSafeにログイン";
  if (intro) intro.textContent = signingUp ? "メールアドレスとパスワードでアカウントを作成します。" : "登録したメールアドレスとパスワードを入力してください。";
  nicknameField.hidden = !signingUp;
  const nicknameInput = document.querySelector("#account-nickname");
  if (nicknameInput) nicknameInput.required = signingUp;
  submit.textContent = signingUp ? "アカウントを作成" : "ログイン";
  toggle.textContent = signingUp ? "すでにアカウントをお持ちの方はこちら（ログイン）" : "初めて利用する方はこちら（新規登録）";
}

async function loadProfile(user) {
  if (!user) {
    profile = null;
    updateAccountDialog();
    return;
  }
  const { data, error } = await supabaseClient
    .from("railsafe_profiles")
    .select("nickname")
    .eq("id", user.id)
    .maybeSingle();
  if (error) console.error("プロフィール取得エラー:", error);
  const nickname = data?.nickname || user.user_metadata?.nickname || user.email?.split("@")[0] || "ユーザー";
  profile = { id: user.id, email: user.email, nickname };
  updateAccountDialog();
}

function mapDatabaseSpot(row) {
  return {
    id: `post-${row.id}`,
    databaseId: row.id,
    userId: row.user_id,
    name: row.name || "名称未設定",
    area: row.area || "エリア未設定",
    type: row.type || "その他",
    status: row.status || "要確認",
    rating: Number(row.rating) || 0,
    ratingCount: Number(row.rating_count) || 1,
    reactions: Number(row.reactions) || 0,
    description: row.description || row.content || "",
    notes: Array.isArray(row.notes) ? row.notes : [],
    source: row.source || "",
    sourceLabel: row.source_label || "投稿者の確認先",
    updated: row.updated || "投稿者の共有"
  };
}

async function loadSpots() {
  const { data, error } = await supabaseClient
    .from("posts")
    .select("id,user_id,content,name,area,type,status,rating,rating_count,reactions,description,notes,source,source_label,updated,created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("投稿の読み込みに失敗:", error);
    notify("投稿を読み込めませんでした");
    return;
  }
  spots = [...initialSpots, ...(data || []).map(mapDatabaseSpot)];
  renderSpots();
}

async function createAccount(email, password, nickname) {
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { data: { nickname } }
  });
  if (error) throw error;
  if (data.user && data.session) {
    // DB trigger also creates this profile; upsert keeps the nickname in sync.
    const { error: profileError } = await supabaseClient.from("railsafe_profiles").upsert({
      id: data.user.id, nickname, updated_at: new Date().toISOString()
    });
    if (profileError) console.error("プロフィール保存エラー:", profileError);
    await loadProfile(data.user);
    notify("アカウントを作成しました");
    document.querySelector("#account-dialog").close();
  } else {
    document.querySelector("#account-message").textContent = "確認メールを送信しました。メール内のリンクを開いて登録を完了してください。";
  }
}

async function signIn(email, password) {
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await loadProfile(data.user);
  document.querySelector("#account-dialog").close();
  notify(`ようこそ、${profile.nickname} さん`);
}

// Auth state is restored when the page opens, including on another device.
supabaseClient.auth.onAuthStateChange((_event, session) => {
  // Defer Supabase calls to avoid doing another auth operation inside this callback.
  setTimeout(() => loadProfile(session?.user || null), 0);
});

async function initializeApp() {
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) console.error("セッション取得エラー:", error);
  await loadProfile(data?.session?.user || null);
  await loadSpots();
}

// Account dialog controls
document.addEventListener("click", async (event) => {
  if (event.target.closest("[data-account-open]")) {
    document.querySelector("#account-dialog").showModal();
    return;
  }
  if (event.target.closest("[data-account-close]")) {
    document.querySelector("#account-dialog").close();
    return;
  }
  if (event.target.closest("[data-auth-mode-toggle]")) {
    authMode = authMode === "signup" ? "login" : "signup";
    document.querySelector("#account-message").textContent = "";
    updateAuthModeUI();
    return;
  }
  if (event.target.closest("[data-account-delete]")) {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      document.querySelector("#account-message").textContent = `ログアウトできませんでした: ${error.message}`;
      return;
    }
    profile = null;
    updateAccountDialog();
    document.querySelector("#account-message").textContent = "";
    notify("ログアウトしました");
    return;
  }

  const pageControl = event.target.closest("[data-page]");
  if (pageControl) {
    event.preventDefault();
    showPage(pageControl.dataset.page);
    return;
  }
  const filterControl = event.target.closest("[data-filter]");
  if (filterControl) {
    activeFilter = filterControl.dataset.filter;
    document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("selected", chip === filterControl));
    renderSpots();
    return;
  }
  const reaction = event.target.closest("[data-react]");
  if (reaction) {
    const spot = spots.find((item) => String(item.id) === reaction.dataset.react);
    if (!spot) return;
    if (reacted.has(String(spot.id))) {
      reacted.delete(String(spot.id));
      spot.reactions = Math.max(0, spot.reactions - 1);
    } else {
      reacted.add(String(spot.id));
      spot.reactions += 1;
    }
    renderSpots();
  }
});

document.querySelector("#account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const email = String(values.get("email") || "").trim();
  const password = String(values.get("password") || "");
  const nickname = String(values.get("nickname") || "").trim();
  const message = document.querySelector("#account-message");
  message.textContent = "処理しています…";
  const submit = document.querySelector("#account-submit");
  submit.disabled = true;
  try {
    if (authMode === "signup") {
      if (!nickname) throw new Error("ニックネームを入力してください。");
      await createAccount(email, password, nickname);
    } else {
      await signIn(email, password);
    }
    message.textContent = "";
  } catch (error) {
    console.error("認証エラー:", error);
    message.textContent = error.message || "認証に失敗しました。入力内容をご確認ください。";
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#spot-search").addEventListener("input", renderSpots);

document.querySelector("#spot-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  if (!profile) {
    notify("投稿するにはログインしてください");
    document.querySelector("#account-dialog").showModal();
    return;
  }

  const values = new FormData(form);
  const description = String(values.get("notes") || "").trim();
  const sourceInput = String(values.get("source") || "").trim();
  const source = sourceInput && /^https?:\/\//i.test(sourceInput) ? sourceInput : null;
  const newPost = {
    user_id: profile.id,
    // content is retained for compatibility with the original table schema.
    content: description,
    name: String(values.get("name") || "").trim(),
    area: String(values.get("area") || "").trim(),
    type: String(values.get("type") || "その他"),
    status: "要確認",
    rating: Number(values.get("rating")) || 0,
    rating_count: 1,
    reactions: 0,
    description,
    notes: ["投稿者の共有", "最新ルールを要確認"],
    source,
    source_label: source ? "投稿者の確認先" : null,
    updated: "たった今 · 投稿者の共有"
  };

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const { error } = await supabaseClient.from("posts").insert(newPost);
    if (error) throw error;
    form.reset();
    document.querySelector("#form-message").textContent = "投稿を保存しました。ほかの端末からも閲覧できます。";
    await loadSpots();
    showPage("browse");
    notify("撮影地をシェアしました");
  } catch (error) {
    console.error("投稿エラー:", error);
    document.querySelector("#form-message").textContent = `投稿できませんでした: ${error.message}`;
  } finally {
    submitButton.disabled = false;
  }
});

const initialPage = location.hash.slice(1);
showPage(["home", "browse", "post"].includes(initialPage) ? initialPage : "home");
updateAccountDialog();
initializeApp();
