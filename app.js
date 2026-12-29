// BloxGuide Frontend — calls /api/inspect?placeId=... (Vercel serverless backend)

const RECENT_KEY = "bloxguide_recent_v1";
let currentPlaceId = null;

function extractPlaceId(raw) {
  const txt = String(raw || "").trim();
  const urlMatch = txt.match(/roblox\.com\/games\/(\d+)/i);
  if (urlMatch) return urlMatch[1];
  const digits = txt.replace(/\D/g, "");
  return digits.length >= 4 ? digits : null;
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

function getRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); }
  catch { return []; }
}

function saveRecent(item) {
  const list = getRecent().filter((x) => x.placeId !== item.placeId);
  list.unshift(item);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
  renderRecent();
}

function renderRecent() {
  const list = getRecent();
  const wrap = document.getElementById("recentWrap");
  const box = document.getElementById("recentList");
  if (!list.length) {
    wrap.classList.add("hidden");
    return;
  }
  wrap.classList.remove("hidden");
  box.innerHTML = "";
  list.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = item.name;
    btn.onclick = () => inspectGame(item.placeId);
    box.appendChild(btn);
  });
}

function setBanner(url, activeIdx) {
  const img = document.getElementById("bannerImg");
  if (url) img.src = url;
  document.querySelectorAll(".thumb-btn").forEach((b, i) => {
    b.classList.toggle("active", i === activeIdx);
  });
}

function renderResult(data) {
  const g = data.game;
  currentPlaceId = g.rootPlaceId;

  // Banner & screenshot strip
  const banners = (data.thumbnails && data.thumbnails.length) ? data.thumbnails : (g.iconUrl ? [g.iconUrl] : []);
  const bannerImg = document.getElementById("bannerImg");
  bannerImg.src = banners[0] || "";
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

  // Stats
  document.getElementById("stPlaying").textContent = fmtCompact(g.playing);
  document.getElementById("stVisits").textContent = fmtCompact(g.visits);
  document.getElementById("stLikes").textContent = `${g.likeRatio || 0}%`;
  document.getElementById("stVotes").textContent = `${fmtCompact(g.upVotes)} up / ${fmtCompact(g.downVotes)} down`;
  document.getElementById("stFavs").textContent = fmtCompact(g.favorites);
  document.getElementById("stMax").textContent = g.maxPlayers || "—";
  document.getElementById("stUpdated").textContent = fmtDate(g.updated);
  document.getElementById("stCreated").textContent = `Created ${fmtDate(g.created)}`;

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
    const li = document.createElement("li");
    li.textContent = s;
    stepsEl.appendChild(li);
  });

  const tipsEl = document.getElementById("guideTips");
  tipsEl.innerHTML = "";
  (guide.tips || []).forEach((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    tipsEl.appendChild(li);
  });

  const bestForEl = document.getElementById("bestForBox");
  if (guide.bestFor) {
    bestForEl.textContent = `Best for: ${guide.bestFor}`;
    bestForEl.classList.remove("hidden");
  } else {
    bestForEl.classList.add("hidden");
  }

  // Official description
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

async function inspectGame(rawInput) {
  const statusEl = document.getElementById("statusMsg");
  statusEl.textContent = "";
  const placeId = extractPlaceId(rawInput);
  if (!placeId) {
    statusEl.textContent = "Please paste a valid Roblox Place ID or game URL.";
    return;
  }

  document.getElementById("placeInput").value = placeId;
  document.getElementById("resultView").classList.add("hidden");
  document.getElementById("loadingView").classList.remove("hidden");

  try {
    const res = await fetch(`/api/inspect?placeId=${encodeURIComponent(placeId)}`);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/inspect not found — make sure api/inspect.js is uploaded to GitHub & deployed on Vercel."); }
    if (!res.ok || !data.game) throw new Error(data.error || "Could not inspect this game.");
    renderResult(data);
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    document.getElementById("loadingView").classList.add("hidden");
  }
}

document.getElementById("searchForm").onsubmit = (e) => {
  e.preventDefault();
  inspectGame(document.getElementById("placeInput").value);
};

document.querySelectorAll(".chip[data-id]").forEach((btn) => {
  btn.onclick = () => inspectGame(btn.dataset.id);
});

document.getElementById("shareBtn").onclick = () => {
  if (!currentPlaceId) return;
  navigator.clipboard?.writeText(String(currentPlaceId));
  const btn = document.getElementById("shareBtn");
  btn.textContent = "Copied!";
  setTimeout(() => { btn.textContent = "Copy ID"; }, 1200);
};

renderRecent();
