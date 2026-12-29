// BloxGuide Frontend — Search by Game Name (/api/search) OR Place ID/URL (/api/inspect)
// Includes Saved Favorites (localStorage), Codes (with 1-click copy) & Update Notes.

const RECENT_KEY = "bloxguide_recent_v1";
const FAV_KEY = "bloxguide_favorites_v1";
let currentGame = null;

function extractPlaceId(raw) {
  const txt = String(raw || "").trim();
  const urlMatch = txt.match(/roblox\.com\/games\/(\d+)/i);
  if (urlMatch) return urlMatch[1];
  if (/^\d{4,}$/.test(txt)) return txt;
  return null;
}

function fmtCompact(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace(/\.00$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(Math.round(n || 0));
}

function fmtDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

function readList(key) {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); }
  catch { return []; }
}

function saveRecent(item) {
  const list = readList(RECENT_KEY).filter((x) => x.placeId !== item.placeId);
  list.unshift(item);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
  renderSavedBars();
}

function isFavorite(placeId) {
  return readList(FAV_KEY).some((x) => String(x.placeId) === String(placeId));
}

function toggleFavorite(game) {
  const pid = String(game.rootPlaceId);
  let list = readList(FAV_KEY);
  if (list.some((x) => String(x.placeId) === pid)) {
    list = list.filter((x) => String(x.placeId) !== pid);
  } else {
    list.unshift({ placeId: pid, name: game.name });
  }
  localStorage.setItem(FAV_KEY, JSON.stringify(list.slice(0, 12)));
  updateFavButton();
  renderSavedBars();
}

function updateFavButton() {
  const btn = document.getElementById("favBtn");
  if (!currentGame) return;
  const saved = isFavorite(currentGame.rootPlaceId);
  btn.textContent = saved ? "★ Saved" : "☆ Save";
  btn.classList.toggle("saved", saved);
}

function renderSavedBars() {
  const favs = readList(FAV_KEY);
  const favWrap = document.getElementById("favWrap");
  const favList = document.getElementById("favList");
  if (favs.length) {
    favWrap.classList.remove("hidden");
    favList.innerHTML = "";
    favs.forEach((item) => {
      const btn = document.createElement("button");
      btn.className = "chip chip-fav";
      btn.textContent = "★ " + item.name;
      btn.onclick = () => inspectGame(item.placeId);
      favList.appendChild(btn);
    });
  } else {
    favWrap.classList.add("hidden");
  }

  const rec = readList(RECENT_KEY);
  const recWrap = document.getElementById("recentWrap");
  const recList = document.getElementById("recentList");
  if (rec.length) {
    recWrap.classList.remove("hidden");
    recList.innerHTML = "";
    rec.forEach((item) => {
      const btn = document.createElement("button");
      btn.className = "chip";
      btn.textContent = item.name;
      btn.onclick = () => inspectGame(item.placeId);
      recList.appendChild(btn);
    });
  } else {
    recWrap.classList.add("hidden");
  }
}

function setBanner(url, activeIdx) {
  if (url) document.getElementById("bannerImg").src = url;
  document.querySelectorAll(".thumb-btn").forEach((b, i) => b.classList.toggle("active", i === activeIdx));
}

function renderSearchResults(query, results) {
  const sec = document.getElementById("searchResultsSection");
  const grid = document.getElementById("searchResultsGrid");
  document.getElementById("searchResultsTitle").textContent = `Results for "${query}" (${results.length})`;
  grid.innerHTML = "";

  if (!results.length) {
    grid.innerHTML = `<p class="empty-note">No Roblox games found for "${query}". Try a different keyword or paste the Place ID directly.</p>`;
    sec.classList.remove("hidden");
    return;
  }

  results.forEach((g) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "search-card";
    card.innerHTML = `
      <img src="${g.iconUrl || ""}" alt="${g.name}" loading="lazy" />
      <div class="sc-info">
        <div class="sc-name" title="${g.name}">${g.name}</div>
        <div class="sc-meta">by ${g.creatorName} • ${g.likeRatio || 0}% 👍</div>
        <div class="sc-stat">${fmtCompact(g.playing)} online</div>
      </div>
    `;
    card.onclick = () => {
      sec.classList.add("hidden");
      inspectGame(g.rootPlaceId);
    };
    grid.appendChild(card);
  });
  sec.classList.remove("hidden");
}

function renderResult(data) {
  const g = data.game;
  currentGame = g;

  const banners = (data.thumbnails && data.thumbnails.length) ? data.thumbnails : (g.iconUrl ? [g.iconUrl] : []);
  document.getElementById("bannerImg").src = banners[0] || "";
  const strip = document.getElementById("thumbStrip");
  strip.innerHTML = "";
  if (banners.length > 1) {
    banners.slice(0, 5).forEach((url, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-btn" + (idx === 0 ? " active" : "");
      btn.innerHTML = `<img src="${url}" alt="Screenshot ${idx + 1}" />`;
      btn.onclick = () => setBanner(url, idx);
      strip.appendChild(btn);
    });
  }

  document.getElementById("gameIcon").src = g.iconUrl || "";
  document.getElementById("gameTitle").textContent = g.name;
  document.getElementById("genreTag").textContent = g.genre || "All";
  document.getElementById("idTag").textContent = `Place ID: ${g.rootPlaceId}`;
  document.getElementById("gameCreator").innerHTML =
    `by <strong>${g.creatorName || "Unknown"}</strong>` +
    (g.creatorVerified ? ` <span class="verified" title="Verified Creator">✓</span>` : "");
  document.getElementById("playLink").href = `https://www.roblox.com/games/${g.rootPlaceId}`;
  updateFavButton();

  // Stats
  document.getElementById("stPlaying").textContent = fmtCompact(g.playing);
  document.getElementById("stVisits").textContent = fmtCompact(g.visits);
  document.getElementById("stLikes").textContent = `${g.likeRatio || 0}%`;
  document.getElementById("stVotes").textContent = `${fmtCompact(g.upVotes)} up / ${fmtCompact(g.downVotes)} down`;
  document.getElementById("stFavs").textContent = fmtCompact(g.favorites);
  document.getElementById("stMax").textContent = g.maxPlayers || "—";
  document.getElementById("stUpdated").textContent = fmtDate(g.updated);
  document.getElementById("stCreated").textContent = `Created ${fmtDate(g.created)}`;

  // Codes
  const codes = data.codes || [];
  document.getElementById("codeCount").textContent = `${codes.length} found`;
  const codesList = document.getElementById("codesList");
  codesList.innerHTML = "";
  if (codes.length) {
    codes.forEach((c) => {
      const codeStr = typeof c === "string" ? c : c.code;
      const note = typeof c === "string" ? "From official description" : (c.note || "Listed in description");
      const row = document.createElement("div");
      row.className = "code-row";
      row.innerHTML = `
        <div class="code-main"><strong>${codeStr}</strong><span>${note}</span></div>
        <button class="copy-code-btn" type="button">Copy</button>
      `;
      const btn = row.querySelector(".copy-code-btn");
      btn.onclick = () => {
        navigator.clipboard?.writeText(codeStr);
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = "Copy"; }, 1200);
      };
      codesList.appendChild(row);
    });
  } else {
    codesList.innerHTML = `<p class="empty-note">No promo codes listed in the official description.</p>`;
  }

  // Latest Updates
  document.getElementById("updateDateTag").textContent = fmtDate(g.updated);
  const updates = data.updates || [];
  const updatesList = document.getElementById("updatesList");
  updatesList.innerHTML = "";
  if (updates.length) {
    updates.forEach((u) => {
      const li = document.createElement("li");
      li.textContent = u;
      updatesList.appendChild(li);
    });
  } else {
    updatesList.innerHTML = `<li class="empty-note">Last updated on ${fmtDate(g.updated)}. Check the Official Description for patch notes.</li>`;
  }

  // AI Guide
  const guide = data.guide || {};
  const badge = document.getElementById("aiBadge");
  const srcPill = document.getElementById("guideSource");
  if (guide.source === "gemini") {
    badge.className = "badge badge-live";
    badge.textContent = "AI Guide: Gemini Live";
    srcPill.textContent = "Gemini AI Guide";
  } else {
    badge.className = "badge badge-fallback";
    badge.textContent = "Smart Summary (Add GEMINI_API_KEY)";
    srcPill.textContent = "Auto Summary";
  }

  document.getElementById("guideSummary").textContent = guide.summary || "No summary available.";
  const stepsEl = document.getElementById("guideSteps");
  stepsEl.innerHTML = "";
  (guide.howToPlay || []).forEach((s) => {
    const li = document.createElement("li"); li.textContent = s; stepsEl.appendChild(li);
  });
  const tipsEl = document.getElementById("guideTips");
  tipsEl.innerHTML = "";
  (guide.tips || []).forEach((t) => {
    const li = document.createElement("li"); li.textContent = t; tipsEl.appendChild(li);
  });
  const bestForEl = document.getElementById("bestForBox");
  if (guide.bestFor) {
    bestForEl.textContent = `Best for: ${guide.bestFor}`;
    bestForEl.classList.remove("hidden");
  } else {
    bestForEl.classList.add("hidden");
  }

  document.getElementById("gameDesc").textContent = g.description?.trim() || "(No description provided by the developer.)";

  // Badges
  const badges = data.badges || [];
  const badgesSec = document.getElementById("badgesSection");
  const badgesGrid = document.getElementById("badgesGrid");
  if (badges.length) {
    badgesSec.classList.remove("hidden");
    document.getElementById("badgeCount").textContent = badges.length;
    badgesGrid.innerHTML = "";
    badges.forEach((b) => {
      const card = document.createElement("div");
      card.className = "badge-card";
      const pct = b.winRate != null ? `${(b.winRate * 100).toFixed(1)}% earn rate` : "Badge";
      card.innerHTML = `
        <img src="${b.iconUrl || g.iconUrl || ""}" alt="${b.name}" loading="lazy" />
        <div class="badge-info">
          <div class="badge-name" title="${b.name}">${b.name}</div>
          <div class="badge-rate">${pct}</div>
        </div>
      `;
      badgesGrid.appendChild(card);
    });
  } else {
    badgesSec.classList.add("hidden");
  }

  document.getElementById("resultView").classList.remove("hidden");
  saveRecent({ placeId: String(g.rootPlaceId), name: g.name });
}

async function inspectGame(placeId) {
  const statusEl = document.getElementById("statusMsg");
  statusEl.textContent = "";
  document.getElementById("placeInput").value = String(placeId);
  document.getElementById("resultView").classList.add("hidden");
  document.getElementById("loadingText").textContent = "Fetching live Roblox data & generating guide…";
  document.getElementById("loadingView").classList.remove("hidden");

  try {
    const res = await fetch(`/api/inspect?placeId=${encodeURIComponent(placeId)}`);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/inspect missing — verify api/inspect.js on GitHub."); }
    if (!res.ok || !data.game) throw new Error(data.error || "Could not inspect this game.");
    renderResult(data);
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    document.getElementById("loadingView").classList.add("hidden");
  }
}

async function searchByName(query) {
  const statusEl = document.getElementById("statusMsg");
  statusEl.textContent = "";
  document.getElementById("searchResultsSection").classList.add("hidden");
  document.getElementById("loadingText").textContent = `Searching Roblox for "${query}"…`;
  document.getElementById("loadingView").classList.remove("hidden");

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/search missing — add api/search.js to GitHub."); }
    if (!res.ok) throw new Error(data.error || "Search failed.");
    renderSearchResults(query, data.results || []);
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    document.getElementById("loadingView").classList.add("hidden");
  }
}

document.getElementById("searchForm").onsubmit = (e) => {
  e.preventDefault();
  const raw = document.getElementById("placeInput").value.trim();
  if (!raw) return;
  const pid = extractPlaceId(raw);
  if (pid) {
    document.getElementById("searchResultsSection").classList.add("hidden");
    inspectGame(pid);
  } else {
    searchByName(raw);
  }
};

document.querySelectorAll(".chip[data-id]").forEach((btn) => {
  btn.onclick = () => {
    document.getElementById("searchResultsSection").classList.add("hidden");
    inspectGame(btn.dataset.id);
  };
});

document.getElementById("clearSearchBtn").onclick = () => {
  document.getElementById("searchResultsSection").classList.add("hidden");
};

document.getElementById("favBtn").onclick = () => {
  if (currentGame) toggleFavorite(currentGame);
};

document.getElementById("shareBtn").onclick = () => {
  if (!currentGame) return;
  navigator.clipboard?.writeText(String(currentGame.rootPlaceId));
  const btn = document.getElementById("shareBtn");
  btn.textContent = "Copied!";
  setTimeout(() => { btn.textContent = "Copy ID"; }, 1200);
};

renderSavedBars();
