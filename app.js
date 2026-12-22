const supabaseClient = supabase.createClient(
  "https://dxtowxlzfbkdtbpvazqg.supabase.co",
  "sb_publishable_as0-X1rrXZfXaNM3QZljpQ_noJmr56K"
);

// Supabase接続テスト
async function testSupabaseConnection() {
  try {
    const response = await fetch(
      "https://dxtowxlzfbkdtbpvazqg.supabase.co/rest/v1/",
      {
        headers: {
          apikey: "sb_publishable_as0-X1rrXZfXaNM3QZljpQ_noJmr56K",
          Accept: "application/openapi+json"
        }
      }
    );

    if (response.ok) {
      console.log("Supabaseへの接続成功！");
    } else {
      console.error("接続エラー:", response.status);
    }
  } catch (error) {
    console.error("通信エラー:", error);
  }
}

testSupabaseConnection();

const initialSpots = [
  {
    id: "sample-1",
    name: "鉄道博物館（館内展示）",
    area: "埼玉県さいたま市",
    type: "施設内",
    status: "確認済み",
    rating: 4.8,
    ratingCount: 24,
    reactions: 18,
    description: "館内展示の撮影可否やフラッシュの扱いは、来館前に施設の最新案内をご確認ください。展示や通路をゆずり合って楽しみましょう。",
    notes: ["施設内", "案内を事前確認", "通路をゆずり合う"],
    source: "https://www.railway-museum.jp/",
    sourceLabel: "施設公式サイト",
    updated: "情報確認先を掲載"
  },
  {
    id: "sample-2",
    name: "京都鉄道博物館（屋外展示エリア）",
    area: "京都府京都市",
    type: "屋外",
    status: "要確認",
    rating: 4.6,
    ratingCount: 16,
    reactions: 12,
    description: "屋外展示エリアの撮影条件やイベント時のルールは変わる場合があります。現地掲示とスタッフの案内を優先してください。",
    notes: ["屋外", "現地掲示を確認", "スタッフの案内優先"],
    source: "https://www.kyotorailwaymuseum.jp/",
    sourceLabel: "施設公式サイト",
    updated: "訪問前に最新情報を確認"
  },
  {
    id: "sample-3",
    name: "駅構内で撮影するときの基本",
    area: "各地の駅",
    type: "駅周辺",
    status: "要確認",
    rating: 4.9,
    ratingCount: 37,
    reactions: 29,
    description: "駅ごとに撮影ルールは異なります。駅係員の案内に従い、ホーム端・線路際に近づかず、通行の妨げにならない場所を選びましょう。",
    notes: ["駅係員の案内優先", "線路際に近づかない", "通行を妨げない"],
    updated: "一般的な注意事項"
  }
];

let spots = [...initialSpots];
const reacted = new Set();
let activeFilter = "all";
const accountStorageKey = "railsafe-demo-profile";
let profile = null;

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

function showPage(name) {
  document.querySelectorAll(".page").forEach((page) => {
    const active = page.id === `page-${name}`;
    page.classList.toggle("active", active);
    page.hidden = !active;
  });
  document.querySelectorAll("[data-page]").forEach((control) => {
    if (control.classList.contains("nav-item")) {
      control.classList.toggle("active", control.dataset.page === name);
    }
  });
  if (location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cardTemplate(spot) {
  const isReacted = reacted.has(spot.id);
  const statusClass = spot.status === "確認済み" ? "" : " review";
  const source = spot.source
    ? `<a class="spot-source" href="${escapeHTML(spot.source)}" target="_blank" rel="noopener noreferrer">${escapeHTML(spot.sourceLabel || "確認先")} ↗</a>`
    : "";
  const rating = Number(spot.rating) || 0;
  const stars = "★".repeat(Math.max(0, Math.min(5, Math.round(rating)))) + "☆".repeat(5 - Math.max(0, Math.min(5, Math.round(rating))));
  return `<article class="spot-card">
    <div class="spot-card-top">
      <div><h2 class="spot-title">${escapeHTML(spot.name)}</h2><div class="spot-area">⌖ ${escapeHTML(spot.area)} · ${escapeHTML(spot.type)}</div></div>
      <span class="spot-status${statusClass}">${escapeHTML(spot.status)}</span>
    </div>
    <p class="spot-description">${escapeHTML(spot.description)}</p>
    <div class="spot-tags">${spot.notes.map((note) => `<span class="spot-tag">${escapeHTML(note)}</span>`).join("")}</div>
    ${source}
    <div class="spot-card-bottom">
      <div><span class="rating-stars">${stars}<small>${rating.toFixed(1)} <span class="card-meta">(${Number(spot.ratingCount) || 0})</span></small></span><div class="card-meta">${escapeHTML(spot.updated || "投稿者の共有")}</div></div>
      <button class="reaction-button${isReacted ? " reacted" : ""}" data-react="${escapeHTML(spot.id)}" aria-pressed="${isReacted}"><span class="heart">${isReacted ? "♥" : "♡"}</span> ありがとう <span>${spot.reactions}</span></button>
    </div>
  </article>`;
}

function renderSpots() {
  const query = document.querySelector("#spot-search").value.trim().toLocaleLowerCase();
  const filtered = spots.filter((spot) => {
    const matchesText = `${spot.name} ${spot.area} ${spot.description} ${spot.notes.join(" ")}`.toLocaleLowerCase().includes(query);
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
  accountButton.textContent = profile ? `こんにちは、${profile.nickname}` : "アカウント作成";
  if (profile) {
    profilePanel.querySelector(".account-profile-name").textContent = `${profile.nickname} さん`;
  }
}

try {
  const savedProfile = localStorage.getItem(accountStorageKey);
  if (savedProfile) {
    const parsedProfile = JSON.parse(savedProfile);
    if (typeof parsedProfile.nickname === "string" && parsedProfile.nickname.trim()) {
      profile = { nickname: parsedProfile.nickname.trim() };
    }
  }
} catch {
  document.querySelector("#account-message").textContent = "保存済みプロフィールを読み込めませんでした。ブラウザーの保存設定をご確認ください。";
}
updateAccountDialog();

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-account-open]")) {
    document.querySelector("#account-dialog").showModal();
    return;
  }
  if (event.target.closest("[data-account-close]")) {
    document.querySelector("#account-dialog").close();
    return;
  }
  if (event.target.closest("[data-account-delete]")) {
    try {
      localStorage.removeItem(accountStorageKey);
      profile = null;
      updateAccountDialog();
      document.querySelector("#account-message").textContent = "";
      notify("デモプロフィールを削除しました");
    } catch {
      document.querySelector("#account-message").textContent = "プロフィールを削除できませんでした。ブラウザーの保存設定をご確認ください。";
    }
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
    const spot = spots.find((item) => item.id === reaction.dataset.react);
    if (!spot) return;
    if (reacted.has(spot.id)) {
      reacted.delete(spot.id);
      spot.reactions = Math.max(0, spot.reactions - 1);
    } else {
      reacted.add(spot.id);
      spot.reactions += 1;
    }
    renderSpots();
  }
});

document.querySelector("#account-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const nickname = String(new FormData(form).get("nickname")).trim();
  if (!nickname) return;
  try {
    localStorage.setItem(accountStorageKey, JSON.stringify({ nickname }));
    profile = { nickname };
    updateAccountDialog();
    document.querySelector("#account-message").textContent = "";
    notify(`ようこそ、${nickname} さん`);
  } catch {
    document.querySelector("#account-message").textContent = "プロフィールを保存できませんでした。ブラウザーの保存設定をご確認ください。";
  }
});

document.querySelector("#spot-search").addEventListener("input", renderSpots);

document.querySelector("#spot-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const source = String(values.get("source") || "").trim();
  const newSpot = {
    id: `community-${Date.now()}`,
    name: String(values.get("name")).trim(),
    area: String(values.get("area")).trim(),
    type: String(values.get("type")),
    status: "要確認",
    rating: Number(values.get("rating")),
    ratingCount: 1,
    reactions: 0,
    description: String(values.get("notes")).trim(),
    notes: ["投稿者の共有", "最新ルールを要確認"],
    source: source && /^https?:\/\//i.test(source) ? source : "",
    sourceLabel: "投稿者の確認先",
    updated: "たった今 · 投稿者の共有"
  };
  spots.unshift(newSpot);
  form.reset();
  document.querySelector("#form-message").textContent = "投稿を追加しました。閲覧画面から確認できます。";
  showPage("browse");
  renderSpots();
  notify("撮影地をシェアしました");
});

const initialPage = location.hash.slice(1);
showPage(["home", "browse", "post"].includes(initialPage) ? initialPage : "home");
renderSpots();
