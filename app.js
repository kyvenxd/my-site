// BloxGuide v2 — Official Roblox Game Inspector, Live Search, Codes, Gamepasses, AI Chat Q&A & Trade Calculator

const RECENT_KEY = "bloxguide_recent_v1";

const FEATURED = [
  { placeId: "2753915549", name: "Blox Fruits", tag: "RPG", desc: "Sailing, Devil Fruits, bosses & PvP seas.", badge: "BF", grad: "linear-gradient(135deg,#f97316,#ef4444)" },
  { placeId: "4924922222", name: "Brookhaven RP", tag: "Social", desc: "Open roleplay town with houses & vehicles.", badge: "BH", grad: "linear-gradient(135deg,#0ea5e9,#3b82f6)" },
  { placeId: "6516141723", name: "DOORS", tag: "Horror", desc: "Survive 100 haunted rooms & unique entities.", badge: "DR", grad: "linear-gradient(135deg,#7c3aed,#ec4899)" },
  { placeId: "17625359962", name: "RIVALS", tag: "Action", desc: "Fast 1v1 to 5v5 arena FPS duels.", badge: "RV", grad: "linear-gradient(135deg,#ef4444,#f59e0b)" },
  { placeId: "920587237", name: "Adopt Me!", tag: "Social", desc: "Collect rare pets, hatch eggs & trade.", badge: "AM", grad: "linear-gradient(135deg,#facc15,#f97316)" },
  { placeId: "15101393044", name: "Dress To Impress", tag: "Fashion", desc: "Style outfits against the clock & win runways.", badge: "DT", grad: "linear-gradient(135deg,#f472b6,#a855f7)" },
];

let currentPayload = null;
let chatHistory = [];

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(safeLine) {
  return safeLine
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
}

function formatChatMarkdown(rawText) {
  const lines = String(rawText ?? "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    const ulMatch = trimmed.match(/^(?:[\*\-•])\s+(.+)$/);
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (ulMatch) {
      if (listType !== "ul") {
        closeList();
        out.push("<ul>");
        listType = "ul";
      }
      out.push(`<li>${formatInlineMarkdown(esc(ulMatch[1]))}</li>`);
      continue;
    }
    if (olMatch) {
      if (listType !== "ol") {
        closeList();
        out.push("<ol>");
        listType = "ol";
      }
      out.push(`<li>${formatInlineMarkdown(esc(olMatch[1]))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${formatInlineMarkdown(esc(trimmed))}</p>`);
  }
  closeList();
  return `<div class="msg-body">${out.join("")}</div>`;
}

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
  const list = readList(RECENT_KEY).filter((x) => String(x.placeId) !== String(item.placeId));
  list.unshift(item);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
  renderSavedBars();
}

function drawFeaturedCards(items) {
  const grid = document.getElementById("featuredGrid");
  grid.innerHTML = "";
  items.forEach((f) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "feat-card";
    const liveHtml = f.playing
      ? `<span class="feat-live-pill"><i></i>${fmtCompact(f.playing)} online</span>`
      : "";
    const thumbHtml = f.thumbUrl
      ? `<img class="feat-thumb" src="${esc(f.thumbUrl)}" alt="${esc(f.name)} thumbnail" loading="lazy" />`
      : `<div class="feat-thumb" style="background:${f.grad || "linear-gradient(135deg,#1e293b,#312e81)"}"></div>`;
    const iconHtml = f.iconUrl
      ? `<img class="feat-icon" src="${esc(f.iconUrl)}" alt="${esc(f.name)} icon" loading="lazy" />`
      : `<div class="feat-icon" style="display:grid;place-items:center;font-weight:800;font-size:13px;background:${f.grad || "#334155"}">${esc(f.badge || "BG")}</div>`;

    btn.innerHTML = `
      <div class="feat-thumb-wrap">
        ${thumbHtml}
        <div class="feat-thumb-shade"></div>
        <span class="feat-tag">${esc(f.tag)}</span>
        ${liveHtml}
      </div>
      <div class="feat-body">
        ${iconHtml}
        <div class="feat-text">
          <h3>${esc(f.name)}</h3>
          <p>${esc(f.desc)}</p>
        </div>
      </div>
      <span class="feat-go">Inspect Live →</span>
    `;
    btn.onclick = () => inspectGame(f.placeId);
    grid.appendChild(btn);
  });
}

async function renderFeatured() {
  // Show cards immediately, then swap in live Roblox HD thumbnails, icons & online counts!
  drawFeaturedCards(FEATURED);
  try {
    const res = await fetch("/api/featured");
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.items) && data.items.length) {
      const merged = data.items.map((item, i) => ({
        ...FEATURED[i],
        ...item,
      }));
      drawFeaturedCards(merged);
    }
  } catch {}
}

// Smooth Interactive Constellation Background Canvas
function initBgCanvas() {
  const canvas = document.getElementById("bgCanvas");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0;
  const mouse = { x: -9999, y: -9999 };
  const pts = [];
  const COUNT = 52;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener("mouseleave", () => { mouse.x = -9999; mouse.y = -9999; });

  for (let i = 0; i < COUNT; i++) {
    pts.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: 1.2 + Math.random() * 1.8,
      hue: i % 2 === 0 ? "56, 189, 248" : "167, 139, 250",
    });
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.hue}, 0.72)`;
      ctx.fill();

      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const d = Math.hypot(dx, dy);
        if (d < 130) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(99, 102, 241, ${(1 - d / 130) * 0.22})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const md = Math.hypot(p.x - mouse.x, p.y - mouse.y);
      if (md < 165) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - md / 165) * 0.35})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    requestAnimationFrame(frame);
  }
  frame();
}

function renderSavedBars() {
  const rec = readList(RECENT_KEY);
  const recWrap = document.getElementById("recentWrap");
  const recList = document.getElementById("recentList");
  if (rec.length) {
    recWrap.classList.remove("hidden");
    recList.innerHTML = "";
    rec.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = item.name;
      btn.onclick = () => inspectGame(item.placeId);
      recList.appendChild(btn);
    });
  } else {
    recWrap.classList.add("hidden");
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });
}

function setBanner(url, activeIdx) {
  if (url) document.getElementById("bannerImg").src = url;
  document.querySelectorAll(".thumb-btn").forEach((b, i) => b.classList.toggle("active", i === activeIdx));
}

function appendChatMessage(role, text, sourceLabel) {
  const box = document.getElementById("chatMessages");
  const div = document.createElement("div");
  div.className = "msg " + (role === "user" ? "msg-user" : "msg-ai");
  if (role !== "user") {
    div.innerHTML = `<span class="msg-meta">${esc(sourceLabel || "BloxGuide AI")}</span>${formatChatMarkdown(text)}`;
  } else {
    div.textContent = text;
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

function resetChat(game) {
  chatHistory = [];
  const box = document.getElementById("chatMessages");
  box.innerHTML = "";
  document.getElementById("chatContextSub").textContent = `Answers grounded in live data for ${game.name}.`;
  appendChatMessage(
    "ai",
    `Ask me anything about ${game.name} — how to start, tips, active codes, badges, or whether it's worth playing!`,
    "BloxGuide Assistant"
  );
}

async function askQuestion(question) {
  const q = String(question || "").trim();
  if (!q || !currentPayload?.game) return;
  switchTab("chat");

  const input = document.getElementById("chatInput");
  const sendBtn = document.getElementById("chatSendBtn");
  input.value = "";
  sendBtn.disabled = true;

  appendChatMessage("user", q);
  const thinking = appendChatMessage("ai", "Thinking…", "BloxGuide AI");

  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: q,
        game: currentPayload.game,
        badges: currentPayload.badges || [],
        codes: currentPayload.codes || [],
        history: chatHistory,
      }),
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/ask missing — add api/ask.js to GitHub."); }
    if (!res.ok || !data.answer) throw new Error(data.error || "Could not get answer.");

    const label = data.source === "gemini" ? "Gemini AI" : "Smart Assistant (Add GEMINI_API_KEY)";
    thinking.innerHTML = `<span class="msg-meta">${esc(label)}</span>${formatChatMarkdown(data.answer)}`;
    chatHistory.push({ role: "user", text: q }, { role: "ai", text: data.answer });
  } catch (err) {
    thinking.innerHTML = `<span class="msg-meta">Error</span>${esc(err.message)}`;
  } finally {
    sendBtn.disabled = false;
  }
}

function renderSearchResults(query, results) {
  const sec = document.getElementById("searchResultsSection");
  const grid = document.getElementById("searchResultsGrid");
  document.getElementById("searchResultsTitle").textContent = `Search Results for "${query}" (${results.length})`;
  grid.innerHTML = "";

  if (!results.length) {
    grid.innerHTML = `<p class="empty-note">No Roblox games found for "${esc(query)}". Try another name or paste a Place ID.</p>`;
    sec.classList.remove("hidden");
    return;
  }

  results.forEach((g) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "search-card";
    const verified = g.creatorVerified ? ` <span class="verified-inline">✓</span>` : "";
    card.innerHTML = `
      <img src="${esc(g.iconUrl || "")}" alt="${esc(g.name)}" loading="lazy" />
      <div class="sc-info">
        <div class="sc-name" title="${esc(g.name)}">${esc(g.name)}</div>
        <div class="sc-meta">by ${esc(g.creatorName || "Roblox Creator")}${verified} • ${g.likeRatio || 0}% 👍</div>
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
  sec.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderGamePasses(passes, fallbackIcon, sortMode = "price-asc", debugNote = "") {
  const list = Array.isArray(passes) ? passes.slice() : [];
  const onSale = list.filter((p) => p.isForSale);
  const totalRobux = onSale.reduce((sum, p) => sum + Number(p.price || 0), 0);

  document.getElementById("tabPassCount").textContent = list.length;
  document.getElementById("passCount").textContent = `${list.length} found`;
  document.getElementById("passSummary").textContent = list.length
    ? `${onSale.length} on sale • ${totalRobux.toLocaleString()} R$ total for all on-sale Store passes.`
    : "No public Store gamepasses returned by Roblox for this experience.";

  list.sort((a, b) => {
    if (sortMode === "name") return a.name.localeCompare(b.name);
    if (a.isForSale !== b.isForSale) return a.isForSale ? -1 : 1;
    if (a.isForSale && b.isForSale) {
      return sortMode === "price-desc" ? b.price - a.price : a.price - b.price;
    }
    return a.name.localeCompare(b.name);
  });

  const grid = document.getElementById("passesGrid");
  grid.innerHTML = "";
  if (!list.length) {
    const dbgHtml = debugNote ? `<br /><small style="opacity:0.75">API status: ${esc(debugNote)}</small>` : "";
    grid.innerHTML = `<p class="empty-note">No public Store gamepasses found.${dbgHtml}</p>`;
    return;
  }

  list.forEach((p) => {
    const a = document.createElement("a");
    a.className = "pass-card";
    a.href = p.url || `https://www.roblox.com/game-pass/${p.id}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";

    let priceCls = "pass-price";
    let priceLabel = "Off Sale";
    if (!p.isForSale) {
      priceCls += " pass-price-offsale";
    } else if (p.price === 0) {
      priceCls += " pass-price-free";
      priceLabel = "Free";
  } else {
      priceLabel = `${Number(p.price).toLocaleString()} R$`;
    }

    a.innerHTML = `
      <img src="${esc(p.iconUrl || fallbackIcon || "")}" alt="${esc(p.name)}" loading="lazy" />
      <div class="pass-info">
        <div class="pass-name" title="${esc(p.name)}">${esc(p.name)}</div>
        <div class="pass-desc" title="${esc(p.description || "")}">${esc(p.description || "Official Roblox gamepass")}</div>
        <div class="pass-price-row">
          <span class="${priceCls}">${esc(priceLabel)}</span>
          <span class="pass-open">View →</span>
        </div>
      </div>
    `;
    grid.appendChild(a);
  });
}

function renderResult(data, shouldScroll = true) {
  currentPayload = data;
  const g = data.game;

  // Update shareable URL quietly without reload
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("placeId", String(g.rootPlaceId));
    window.history.replaceState({}, "", url.toString());
  } catch {}

  const banners = (data.thumbnails && data.thumbnails.length) ? data.thumbnails : (g.iconUrl ? [g.iconUrl] : []);
  document.getElementById("bannerImg").src = banners[0] || "";
  const strip = document.getElementById("thumbStrip");
  strip.innerHTML = "";
  if (banners.length > 1) {
    banners.slice(0, 5).forEach((url, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-btn" + (idx === 0 ? " active" : "");
      btn.innerHTML = `<img src="${esc(url)}" alt="Screenshot ${idx + 1}" />`;
      btn.onclick = () => setBanner(url, idx);
      strip.appendChild(btn);
    });
  }

  document.getElementById("gameIcon").src = g.iconUrl || "";
  document.getElementById("gameTitle").textContent = g.name;
  document.getElementById("genreTag").textContent = g.genre || "Experience";
  document.getElementById("idTag").textContent = `Place ID ${g.rootPlaceId}`;
  document.getElementById("serverTag").textContent = `Max ${g.maxPlayers || "—"} players`;
  document.getElementById("gameCreator").innerHTML =
    `by <strong>${esc(g.creatorName || "Roblox Creator")}</strong>` +
    (g.creatorVerified ? ` <span class="verified-inline" title="Verified Creator">✓</span>` : "");
  document.getElementById("playLink").href = `https://www.roblox.com/games/${g.rootPlaceId}`;

  // KPI strip
  document.getElementById("stPlaying").textContent = fmtCompact(g.playing);
  document.getElementById("stVisits").textContent = fmtCompact(g.visits);
  document.getElementById("stLikes").textContent = `${g.likeRatio || 0}%`;
  document.getElementById("stVotes").textContent = `${fmtCompact(g.upVotes)} up / ${fmtCompact(g.downVotes)} down`;
  document.getElementById("stFavs").textContent = fmtCompact(g.favorites);
  document.getElementById("stUpdated").textContent = fmtDate(g.updated);
  document.getElementById("stCreated").textContent = `Created ${fmtDate(g.created)}`;

  // Metadata table
  document.getElementById("metaCreator").textContent = g.creatorName || "Roblox Creator";
  document.getElementById("metaPlaceId").textContent = String(g.rootPlaceId);
  document.getElementById("metaUniverseId").textContent = String(g.universeId);
  document.getElementById("metaServer").textContent = g.maxPlayers ? `${g.maxPlayers} players` : "—";
  document.getElementById("metaGenre").textContent = g.genre || "Experience";

  // Guide
  const guide = data.guide || {};
  const badge = document.getElementById("aiBadge");
  const badgeText = document.getElementById("aiBadgeText");
  const srcPill = document.getElementById("guideSource");
  if (guide.source === "gemini") {
    badge.className = "status-pill status-live";
    badgeText.textContent = "Gemini AI Live";
    srcPill.textContent = "Gemini AI Guide";
  } else {
    badge.className = "status-pill status-warn";
    badgeText.textContent = "Live Data (No AI Key)";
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

  // Activate Trade Calc tab for supported trading games (or any game mentioning trading)
  const tradeProfile = detectTradeProfile(g);
  const tradeTabBtn = document.getElementById("tradeTabBtn");
  if (tradeProfile) {
    setActiveTradeProfile(tradeProfile);
    tradeTabBtn?.classList.remove("hidden");
  } else {
    activeTradeProfile = null;
    tradeTabBtn?.classList.add("hidden");
  }

  // Description
  document.getElementById("gameDesc").textContent = g.description?.trim() || "(No description provided by the developer.)";

  // Gamepasses
  const passSort = document.getElementById("passSortSelect")?.value || "price-asc";
  renderGamePasses(data.gamePasses || [], g.iconUrl, passSort, data.gamePassDebug || "");

  // Badges
  const badges = data.badges || [];
  document.getElementById("badgeCount").textContent = badges.length;
  document.getElementById("tabBadgeCount").textContent = badges.length;
  const badgesGrid = document.getElementById("badgesGrid");
  badgesGrid.innerHTML = "";
  if (badges.length) {
    badges.forEach((b) => {
      const card = document.createElement("div");
      card.className = "badge-card";
      const pct = b.winRate != null ? `${(b.winRate * 100).toFixed(1)}% earn rate` : "Badge";
      card.innerHTML = `
        <img src="${esc(b.iconUrl || g.iconUrl || "")}" alt="${esc(b.name)}" loading="lazy" />
        <div class="badge-info">
          <div class="badge-name" title="${esc(b.name)}">${esc(b.name)}</div>
          <div class="badge-rate">${esc(pct)}</div>
        </div>
      `;
      badgesGrid.appendChild(card);
    });
  } else {
    const dbg = data.badgeDebug ? `<br /><small style="opacity:0.75">API status: ${esc(data.badgeDebug)}</small>` : "";
    badgesGrid.innerHTML = `<p class="empty-note">No public badges listed for this game.${dbg}</p>`;
  }

  resetChat(g);
  switchTab("overview");
  document.getElementById("resultView").classList.remove("hidden");
  if (shouldScroll) {
    document.getElementById("resultView").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  saveRecent({ placeId: String(g.rootPlaceId), name: g.name });
}

async function inspectGame(placeId, shouldScroll = true) {
  const statusEl = document.getElementById("statusMsg");
  statusEl.textContent = "";
  document.getElementById("placeInput").value = String(placeId);
  document.getElementById("searchResultsSection").classList.add("hidden");
  document.getElementById("resultView").classList.add("hidden");
  document.getElementById("loadingTitle").textContent = "Loading game details…";
  document.getElementById("loadingSub").textContent = "Checking live players, screenshots, gamepasses, badges & AI guide.";
  document.getElementById("loadingView").classList.remove("hidden");

  try {
    const res = await fetch(`/api/inspect?placeId=${encodeURIComponent(placeId)}`);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/inspect missing — verify api/inspect.js on GitHub."); }
    if (!res.ok || !data.game) throw new Error(data.error || "Could not inspect this game.");
    renderResult(data, shouldScroll);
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
  document.getElementById("loadingTitle").textContent = `Searching Roblox for "${query}"…`;
  document.getElementById("loadingSub").textContent = "Fetching matching experiences, creators & active counts.";
  document.getElementById("loadingView").classList.remove("hidden");

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/search missing — verify api/search.js on GitHub."); }
    if (!res.ok) throw new Error(data.error || "Search failed.");
    renderSearchResults(query, data.results || []);
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    document.getElementById("loadingView").classList.add("hidden");
  }
}

// Event Wiring
document.getElementById("searchForm").onsubmit = (e) => {
  e.preventDefault();
  const raw = document.getElementById("placeInput").value.trim();
  if (!raw) return;
  const pid = extractPlaceId(raw);
  if (pid) inspectGame(pid);
  else searchByName(raw);
};

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});

document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
  btn.onclick = () => switchTab(btn.dataset.jumpTab);
});

document.querySelectorAll(".prompt-chip").forEach((btn) => {
  btn.onclick = () => askQuestion(btn.dataset.ask);
});

document.getElementById("chatForm").onsubmit = (e) => {
  e.preventDefault();
  askQuestion(document.getElementById("chatInput").value);
};

document.getElementById("clearChatBtn").onclick = () => {
  if (currentPayload?.game) resetChat(currentPayload.game);
};

document.getElementById("passSortSelect").onchange = (e) => {
  if (currentPayload?.game) {
    renderGamePasses(currentPayload.gamePasses || [], currentPayload.game.iconUrl, e.target.value, currentPayload.gamePassDebug || "");
  }
};

document.getElementById("clearSearchBtn").onclick = () => {
  document.getElementById("searchResultsSection").classList.add("hidden");
};

document.getElementById("shareLinkBtn").onclick = () => {
  if (!currentPayload?.game) return;
  const url = `${window.location.origin}${window.location.pathname}?placeId=${currentPayload.game.rootPlaceId}`;
  navigator.clipboard?.writeText(url);
  const btn = document.getElementById("shareLinkBtn");
  btn.textContent = "Link Copied!";
  setTimeout(() => { btn.textContent = "Share Link"; }, 1400);
};

// ============================================================
// BLOX FRUITS TRADE VALUE CALCULATOR
// ============================================================
const TRADE_ITEMS = [
  // Mythical Fruits
  { id: "dragon-west", name: "Dragon (West)", code: "DW", type: "fruit", rarity: "mythical", value: 3250000000, beli: 15000000, demand: 10 },
  { id: "dragon-east", name: "Dragon (East)", code: "DE", type: "fruit", rarity: "mythical", value: 2750000000, beli: 15000000, demand: 9 },
  { id: "kitsune", name: "Kitsune", code: "KT", type: "fruit", rarity: "mythical", value: 520000000, beli: 8000000, demand: 10 },
  { id: "yeti", name: "Yeti", code: "YT", type: "fruit", rarity: "mythical", value: 70000000, beli: 5000000, demand: 7 },
  { id: "gas", name: "Gas", code: "GS", type: "fruit", rarity: "mythical", value: 60000000, beli: 3200000, demand: 10 },
  { id: "leopard", name: "Leopard", code: "LP", type: "fruit", rarity: "mythical", value: 55000000, beli: 5000000, demand: 9 },
  { id: "dough", name: "Dough", code: "DG", type: "fruit", rarity: "mythical", value: 30000000, beli: 2800000, demand: 10 },
  { id: "t-rex", name: "T-Rex", code: "TX", type: "fruit", rarity: "mythical", value: 20000000, beli: 2700000, demand: 8 },
  { id: "mammoth", name: "Mammoth", code: "MM", type: "fruit", rarity: "mythical", value: 10000000, beli: 2700000, demand: 6 },
  { id: "spirit", name: "Spirit", code: "SP", type: "fruit", rarity: "mythical", value: 10000000, beli: 3400000, demand: 7 },
  { id: "venom", name: "Venom", code: "VN", type: "fruit", rarity: "mythical", value: 10000000, beli: 3000000, demand: 7 },
  { id: "control", name: "Control", code: "CT", type: "fruit", rarity: "mythical", value: 10000000, beli: 3200000, demand: 7 },
  { id: "shadow", name: "Shadow", code: "SH", type: "fruit", rarity: "mythical", value: 6500000, beli: 2900000, demand: 6 },
  { id: "gravity", name: "Gravity", code: "GR", type: "fruit", rarity: "mythical", value: 5000000, beli: 2500000, demand: 4 },

  // Legendary Fruits
  { id: "rumble", name: "Rumble", code: "RB", type: "fruit", rarity: "legendary", value: 12000000, beli: 2100000, demand: 8 },
  { id: "buddha", name: "Buddha", code: "BD", type: "fruit", rarity: "legendary", value: 10000000, beli: 1200000, demand: 10 },
  { id: "portal", name: "Portal", code: "PT", type: "fruit", rarity: "legendary", value: 10000000, beli: 1900000, demand: 10 },
  { id: "blizzard", name: "Blizzard", code: "BZ", type: "fruit", rarity: "legendary", value: 5000000, beli: 2400000, demand: 6 },
  { id: "sound", name: "Sound", code: "SN", type: "fruit", rarity: "legendary", value: 2500000, beli: 1700000, demand: 5 },
  { id: "phoenix", name: "Phoenix", code: "PX", type: "fruit", rarity: "legendary", value: 2000000, beli: 1800000, demand: 5 },
  { id: "spider", name: "Spider", code: "SD", type: "fruit", rarity: "legendary", value: 1500000, beli: 1500000, demand: 4 },
  { id: "love", name: "Love", code: "LV", type: "fruit", rarity: "legendary", value: 1500000, beli: 1300000, demand: 4 },
  { id: "quake", name: "Quake", code: "QK", type: "fruit", rarity: "legendary", value: 1000000, beli: 1000000, demand: 4 },

  // Rare / Uncommon / Common Fruits
  { id: "magma", name: "Magma", code: "MG", type: "fruit", rarity: "rare", value: 1150000, beli: 960000, demand: 8 },
  { id: "light", name: "Light", code: "LT", type: "fruit", rarity: "rare", value: 800000, beli: 650000, demand: 7 },
  { id: "ghost", name: "Ghost", code: "GH", type: "fruit", rarity: "rare", value: 800000, beli: 940000, demand: 4 },
  { id: "ice", name: "Ice", code: "IC", type: "fruit", rarity: "uncommon", value: 550000, beli: 350000, demand: 6 },
  { id: "dark", name: "Dark", code: "DK", type: "fruit", rarity: "uncommon", value: 450000, beli: 500000, demand: 4 },
  { id: "flame", name: "Flame", code: "FL", type: "fruit", rarity: "uncommon", value: 250000, beli: 250000, demand: 3 },
  { id: "sand", name: "Sand", code: "SA", type: "fruit", rarity: "uncommon", value: 420000, beli: 420000, demand: 3 },
  { id: "diamond", name: "Diamond", code: "DM", type: "fruit", rarity: "uncommon", value: 600000, beli: 600000, demand: 4 },
  { id: "rocket", name: "Rocket", code: "RK", type: "fruit", rarity: "common", value: 5000, beli: 5000, demand: 1 },
  { id: "spin", name: "Spin", code: "SI", type: "fruit", rarity: "common", value: 7500, beli: 7500, demand: 1 },
  { id: "bomb", name: "Bomb", code: "BM", type: "fruit", rarity: "common", value: 80000, beli: 80000, demand: 1 },

  // Gamepasses
  { id: "gp-notifier", name: "Fruit Notifier", code: "FN", type: "gamepass", rarity: "gamepass", value: 2880000000, robux: 2700, beli: 0, demand: 9 },
  { id: "gp-myth-scroll", name: "Mythical Scrolls", code: "MS", type: "gamepass", rarity: "gamepass", value: 1200000000, robux: 1500, beli: 0, demand: 4 },
  { id: "gp-dark-blade", name: "Dark Blade", code: "DB", type: "gamepass", rarity: "gamepass", value: 885000000, robux: 1200, beli: 0, demand: 9 },
  { id: "gp-leg-scroll", name: "Legendary Scrolls", code: "LS", type: "gamepass", rarity: "gamepass", value: 480000000, robux: 800, beli: 0, demand: 3 },
  { id: "gp-2x-mastery", name: "2x Mastery", code: "2M", type: "gamepass", rarity: "gamepass", value: 330000000, robux: 450, beli: 0, demand: 10 },
  { id: "gp-2x-money", name: "2x Money", code: "2$", type: "gamepass", rarity: "gamepass", value: 330000000, robux: 450, beli: 0, demand: 10 },
  { id: "gp-storage", name: "+1 Fruit Storage", code: "+1", type: "gamepass", rarity: "gamepass", value: 280000000, robux: 400, beli: 0, demand: 10 },
  { id: "gp-2x-drops", name: "2x Boss Drops", code: "2D", type: "gamepass", rarity: "gamepass", value: 180000000, robux: 350, beli: 0, demand: 8 },
  { id: "gp-fast-boats", name: "Fast Boats", code: "FB", type: "gamepass", rarity: "gamepass", value: 180000000, robux: 350, beli: 0, demand: 9 },

  // Permanent Fruits
  { id: "perm-dragon", name: "Perm Dragon", code: "P★", type: "perm", rarity: "perm", value: 6500000000, robux: 5000, beli: 0, demand: 10 },
  { id: "perm-kitsune", name: "Perm Kitsune", code: "PK", type: "perm", rarity: "perm", value: 5160000000, robux: 4000, beli: 0, demand: 10 },
  { id: "perm-dough", name: "Perm Dough", code: "PD", type: "perm", rarity: "perm", value: 2670000000, robux: 2400, beli: 0, demand: 10 },
  { id: "perm-trex", name: "Perm T-Rex", code: "PT", type: "perm", rarity: "perm", value: 2550000000, robux: 2350, beli: 0, demand: 8 },
  { id: "perm-portal", name: "Perm Portal", code: "PP", type: "perm", rarity: "perm", value: 2200000000, robux: 2000, beli: 0, demand: 10 },
  { id: "perm-buddha", name: "Perm Buddha", code: "PB", type: "perm", rarity: "perm", value: 1800000000, robux: 1650, beli: 0, demand: 10 },
  { id: "perm-magma", name: "Perm Magma", code: "PM", type: "perm", rarity: "perm", value: 1350000000, robux: 1300, beli: 0, demand: 9 },
  { id: "perm-light", name: "Perm Light", code: "PL", type: "perm", rarity: "perm", value: 1050000000, robux: 1100, beli: 0, demand: 8 },
  { id: "perm-ice", name: "Perm Ice", code: "PI", type: "perm", rarity: "perm", value: 750000000, robux: 750, beli: 0, demand: 7 },
];

const TRADE_PROFILES = [
  {
    key: "blox-fruits",
    badge: "BF",
    kicker: "BLOX FRUITS • FRUITS • PERMS • GAMEPASSES",
    title: "Blox Fruits Trade Calculator",
    sub: "Compare fruits, permanent fruits, and gamepasses with live Win / Fair / Loss recommendations.",
    unitLabel: "Beli",
    hasBeliRule: true,
    filters: [
      { id: "all", label: "All" },
      { id: "fruit", label: "Fruits" },
      { id: "gamepass", label: "Gamepasses" },
      { id: "perm", label: "Permanent" },
    ],
    match: (g) => Number(g.rootPlaceId) === 2753915549 || Number(g.universeId) === 994732206 || /blox\s*fruits/i.test(g.name || ""),
    items: TRADE_ITEMS,
  },
  {
    key: "adopt-me",
    badge: "AM",
    kicker: "ADOPT ME! • PETS • POTIONS • PASSES",
    title: "Adopt Me! Trade Calculator",
    sub: "Compare high-tier pets, potions, and gamepasses using community Frost/Elve point values.",
    unitLabel: "Type",
    hasBeliRule: false,
    filters: [
      { id: "all", label: "All" },
      { id: "pet", label: "Pets" },
      { id: "item", label: "Potions" },
      { id: "gamepass", label: "Passes" },
    ],
    match: (g) => Number(g.rootPlaceId) === 920587237 || /adopt\s*me/i.test(g.name || ""),
    items: [
      { id: "am-bat-dragon", name: "Bat Dragon", type: "pet", rarity: "mythical", value: 305, demand: 10 },
      { id: "am-shadow-dragon", name: "Shadow Dragon", type: "pet", rarity: "mythical", value: 215, demand: 10 },
      { id: "am-frost-dragon", name: "Frost Dragon", type: "pet", rarity: "legendary", value: 100, demand: 10 },
      { id: "am-giraffe", name: "Giraffe", type: "pet", rarity: "legendary", value: 135, demand: 9 },
      { id: "am-owl", name: "Owl", type: "pet", rarity: "legendary", value: 78, demand: 10 },
      { id: "am-parrot", name: "Parrot", type: "pet", rarity: "legendary", value: 62, demand: 9 },
      { id: "am-crow", name: "Crow", type: "pet", rarity: "legendary", value: 52, demand: 9 },
      { id: "am-evil-uni", name: "Evil Unicorn", type: "pet", rarity: "legendary", value: 50, demand: 9 },
      { id: "am-arctic", name: "Arctic Reindeer", type: "pet", rarity: "legendary", value: 22, demand: 8 },
      { id: "am-ssbd", name: "Strawberry Bat Dragon", type: "pet", rarity: "legendary", value: 12, demand: 10 },
      { id: "am-turtle", name: "Turtle", type: "pet", rarity: "rare", value: 14, demand: 10 },
      { id: "am-cow", name: "Cow", type: "pet", rarity: "rare", value: 13, demand: 10 },
      { id: "am-kangaroo", name: "Kangaroo", type: "pet", rarity: "rare", value: 11, demand: 9 },
      { id: "am-unicorn", name: "Unicorn", type: "pet", rarity: "uncommon", value: 2, demand: 8 },
      { id: "am-fly-pot", name: "Fly Potion", type: "item", rarity: "rare", value: 1.8, robux: 295, demand: 9 },
      { id: "am-ride-pot", name: "Ride Potion", type: "item", rarity: "uncommon", value: 1.1, robux: 130, demand: 10 },
      { id: "am-vip", name: "VIP Pass", type: "gamepass", rarity: "gamepass", value: 5, robux: 640, demand: 6 },
    ],
  },
  {
    key: "king-legacy",
    badge: "KL",
    kicker: "KING LEGACY • FRUITS • PASSES",
    title: "King Legacy Trade Calculator",
    sub: "Compare fruits, legacy passes, and utility items with Win / Fair / Loss recommendations.",
    unitLabel: "Rarity",
    hasBeliRule: false,
    filters: [
      { id: "all", label: "All" },
      { id: "fruit", label: "Fruits" },
      { id: "gamepass", label: "Gamepasses" },
    ],
    match: (g) => Number(g.rootPlaceId) === 4520749081 || /king\s*legacy/i.test(g.name || ""),
    items: [
      // Mythical
      { id: "kl-erebus", name: "Erebus", type: "fruit", rarity: "mythical", value: 260, demand: 10 },
      { id: "kl-pter", name: "Pteranodon", type: "fruit", rarity: "mythical", value: 220, demand: 9 },
      { id: "kl-dragon", name: "Dragon", type: "fruit", rarity: "mythical", value: 185, demand: 10 },
      // Legendary
      { id: "kl-dough", name: "Dough", type: "fruit", rarity: "legendary", value: 145, demand: 10 },
      { id: "kl-phoenix", name: "Phoenix", type: "fruit", rarity: "legendary", value: 105, demand: 9 },
      { id: "kl-gate", name: "Gate", type: "fruit", rarity: "legendary", value: 95, demand: 9 },
      { id: "kl-toy", name: "Toy", type: "fruit", rarity: "legendary", value: 90, demand: 8 },
      { id: "kl-demon", name: "Demon", type: "fruit", rarity: "legendary", value: 85, demand: 8 },
      { id: "kl-melody", name: "Melody", type: "fruit", rarity: "legendary", value: 78, demand: 7 },
      { id: "kl-tree", name: "Tree", type: "fruit", rarity: "legendary", value: 72, demand: 7 },
      // Epic
      { id: "kl-venom", name: "Venom", type: "fruit", rarity: "mythical", value: 64, demand: 8 },
      { id: "kl-soul", name: "Soul", type: "fruit", rarity: "legendary", value: 60, demand: 8 },
      { id: "kl-gas", name: "Gas", type: "fruit", rarity: "legendary", value: 58, demand: 8 },
      { id: "kl-snow", name: "Snow", type: "fruit", rarity: "legendary", value: 52, demand: 7 },
      { id: "kl-ope", name: "Ope", type: "fruit", rarity: "legendary", value: 50, demand: 8 },
      { id: "kl-magnet", name: "Magnet", type: "fruit", rarity: "legendary", value: 46, demand: 7 },
      { id: "kl-gold", name: "Gold", type: "fruit", rarity: "legendary", value: 42, demand: 6 },
      { id: "kl-rumble", name: "Rumble", type: "fruit", rarity: "legendary", value: 40, demand: 8 },
      { id: "kl-mammoth", name: "Mammoth", type: "fruit", rarity: "legendary", value: 38, demand: 6 },
      // Rare
      { id: "kl-gravity", name: "Gravity", type: "fruit", rarity: "rare", value: 32, demand: 7 },
      { id: "kl-leopard", name: "Leopard", type: "fruit", rarity: "rare", value: 30, demand: 7 },
      { id: "kl-quake", name: "Quake", type: "fruit", rarity: "rare", value: 26, demand: 6 },
      { id: "kl-string", name: "String", type: "fruit", rarity: "rare", value: 24, demand: 6 },
      { id: "kl-love", name: "Love", type: "fruit", rarity: "rare", value: 22, demand: 6 },
      { id: "kl-magma", name: "Magma", type: "fruit", rarity: "rare", value: 20, demand: 8 },
      { id: "kl-light", name: "Light", type: "fruit", rarity: "rare", value: 18, demand: 8 },
      { id: "kl-ice", name: "Ice", type: "fruit", rarity: "rare", value: 16, demand: 7 },
      { id: "kl-flame", name: "Flame", type: "fruit", rarity: "rare", value: 14, demand: 6 },
      { id: "kl-sand", name: "Sand", type: "fruit", rarity: "rare", value: 12, demand: 5 },
      { id: "kl-dark", name: "Dark", type: "fruit", rarity: "rare", value: 12, demand: 6 },
      { id: "kl-rubber", name: "Rubber", type: "fruit", rarity: "rare", value: 10, demand: 5 },
      { id: "kl-buddha", name: "Buddha", type: "fruit", rarity: "rare", value: 15, demand: 7 },
      // Uncommon
      { id: "kl-barrier", name: "Barrier", type: "fruit", rarity: "uncommon", value: 7, demand: 4 },
      { id: "kl-paw", name: "Paw", type: "fruit", rarity: "uncommon", value: 6, demand: 4 },
      { id: "kl-tele", name: "Telekinesis", type: "fruit", rarity: "uncommon", value: 6, demand: 4 },
      { id: "kl-shadow", name: "Shadow", type: "fruit", rarity: "uncommon", value: 5, demand: 4 },
      // Common
      { id: "kl-spin", name: "Spin", type: "fruit", rarity: "common", value: 2, demand: 2 },
      { id: "kl-bomb", name: "Bomb", type: "fruit", rarity: "common", value: 2, demand: 2 },
      { id: "kl-spike", name: "Spike", type: "fruit", rarity: "common", value: 1.5, demand: 1 },
      { id: "kl-smoke", name: "Smoke", type: "fruit", rarity: "common", value: 1.5, demand: 1 },
      { id: "kl-giraffe", name: "Giraffe", type: "fruit", rarity: "common", value: 1, demand: 1 },
      { id: "kl-human", name: "Human", type: "fruit", rarity: "common", value: 1, demand: 1 },
      // Gamepasses
      { id: "kl-notifier", name: "Fruit Notifier", type: "gamepass", rarity: "gamepass", value: 320, robux: 1999, demand: 9 },
      { id: "kl-2x-money", name: "2x Beli", type: "gamepass", rarity: "gamepass", value: 130, robux: 450, demand: 9 },
      { id: "kl-coffin", name: "Coffin Boat", type: "gamepass", rarity: "gamepass", value: 120, robux: 500, demand: 8 },
      { id: "kl-pose", name: "Legacy Pose", type: "gamepass", rarity: "gamepass", value: 110, robux: 400, demand: 9 },
      { id: "kl-storage", name: "Fruit Storage", type: "gamepass", rarity: "gamepass", value: 140, robux: 500, demand: 10 },
      { id: "kl-bag", name: "Fruit Bag", type: "gamepass", rarity: "gamepass", value: 100, robux: 399, demand: 8 },
    ],
  },
  {
    key: "mm2",
    badge: "MM2",
    kicker: "MURDER MYSTERY 2 • ANCIENTS • GODLIES",
    title: "MM2 Trade Calculator",
    sub: "Compare Ancients, Godlies, and passes using Supreme-style community values.",
    unitLabel: "Class",
    hasBeliRule: false,
    filters: [
      { id: "all", label: "All" },
      { id: "ancient", label: "Ancients" },
      { id: "godly", label: "Godlies" },
      { id: "gamepass", label: "Passes" },
    ],
    match: (g) => Number(g.rootPlaceId) === 142823291 || /murder\s*mystery|\bmm2\b/i.test(g.name || ""),
    items: [
      { id: "mm2-gingerscope", name: "Gingerscope", type: "ancient", rarity: "mythical", value: 16500, demand: 10 },
      { id: "mm2-darkshot", name: "Darkshot", type: "godly", rarity: "mythical", value: 1460, demand: 9 },
      { id: "mm2-darksword", name: "Darksword", type: "godly", rarity: "mythical", value: 1450, demand: 9 },
      { id: "mm2-corrupt", name: "Corrupt", type: "ancient", rarity: "mythical", value: 850, demand: 9 },
      { id: "mm2-harvester", name: "Harvester", type: "ancient", rarity: "legendary", value: 300, demand: 9 },
      { id: "mm2-icep", name: "Icepiercer", type: "ancient", rarity: "rare", value: 210, demand: 8 },
      { id: "mm2-candy", name: "Candy", type: "godly", rarity: "legendary", value: 160, demand: 8 },
      { id: "mm2-bat", name: "Bat", type: "godly", rarity: "legendary", value: 140, demand: 8 },
      { id: "mm2-sugar", name: "Sugar", type: "godly", rarity: "rare", value: 50, demand: 7 },
      { id: "mm2-elite", name: "Elite Pass", type: "gamepass", rarity: "gamepass", value: 120, robux: 499, demand: 8 },
      { id: "mm2-radio", name: "Radio Pass", type: "gamepass", rarity: "gamepass", value: 90, robux: 475, demand: 6 },
    ],
  },
  {
    key: "ps99",
    badge: "PS99",
    kicker: "PET SIMULATOR 99 • TITANICS • HUGES",
    title: "Pet Sim 99 Trade Calculator",
    sub: "Compare Titanics, Huges, Eggs, and Gamepasses using gem value estimates.",
    unitLabel: "Class",
    hasBeliRule: false,
    filters: [
      { id: "all", label: "All" },
      { id: "titanic", label: "Titanics" },
      { id: "huge", label: "Huges" },
      { id: "gamepass", label: "Passes" },
    ],
    match: (g) => Number(g.rootPlaceId) === 8737899170 || /pet\s*simulator|\bps99\b/i.test(g.name || ""),
    items: [
      { id: "ps-titanic-cat", name: "Titanic Cat", type: "titanic", rarity: "mythical", value: 12000000000, demand: 10 },
      { id: "ps-titanic-jelly", name: "Titanic Jelly", type: "titanic", rarity: "mythical", value: 9500000000, demand: 9 },
      { id: "ps-huge-comp", name: "Huge Happy Computer", type: "huge", rarity: "legendary", value: 38000000, demand: 9 },
      { id: "ps-huge-rock", name: "Huge Hell Rock", type: "huge", rarity: "legendary", value: 34000000, demand: 9 },
      { id: "ps-huge-peacock", name: "Huge Peacock", type: "huge", rarity: "rare", value: 42000000, demand: 8 },
      { id: "ps-huge-chef", name: "Huge Chef Cat", type: "huge", rarity: "rare", value: 55000000, demand: 8 },
      { id: "ps-egg", name: "Exclusive Egg", type: "huge", rarity: "uncommon", value: 25000000, demand: 9 },
      { id: "ps-super-drops", name: "Super Drops", type: "gamepass", rarity: "gamepass", value: 240000000, robux: 2400, demand: 10 },
      { id: "ps-auto-farm", name: "Auto Farm", type: "gamepass", rarity: "gamepass", value: 45000000, robux: 175, demand: 9 },
      { id: "ps-vip", name: "VIP Pass", type: "gamepass", rarity: "gamepass", value: 65000000, robux: 400, demand: 8 },
    ],
  },
];

function detectTradeProfile(game) {
  const found = TRADE_PROFILES.find((p) => p.match(game));
  if (found) return found;
  const hay = `${game.name || ""} ${game.description || ""}`;
  if (/\b(trad(?:e|ing|es)|value list|w\/f\/l|godly|huge pet|permanent fruit)\b/i.test(hay)) {
    return {
      key: "custom",
      badge: "TRADE",
      kicker: `${String(game.name || "ROBLOX").toUpperCase()} • CUSTOM TRADE CALCULATOR`,
      title: "Trade Value Calculator",
      sub: "Add any items and their values to check Win / Fair / Loss for this game.",
      unitLabel: "Type",
      hasBeliRule: false,
      allowCustom: true,
      filters: [{ id: "all", label: "All" }],
      items: [],
    };
  }
  return null;
}

const MAX_TRADE_SLOTS = 4;
let activeTradeProfile = TRADE_PROFILES[0];
let tradeGive = [];
let tradeGet = [];
let activePickerSide = "give";
let activePickerFilter = "all";

function setActiveTradeProfile(profile) {
  activeTradeProfile = profile;
  tradeGive = [];
  tradeGet = [];
  activePickerFilter = "all";
  document.getElementById("tradeTabBadge").textContent = profile.badge;
  document.getElementById("tradeKicker").textContent = profile.kicker;
  document.getElementById("tradeTitle").textContent = profile.title;
  document.getElementById("tradeSub").textContent = profile.sub;

  const tabBar = document.getElementById("tradeFilterTabs");
  tabBar.innerHTML = "";
  (profile.filters || []).forEach((f, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "filter-pill" + (idx === 0 ? " active" : "");
    b.dataset.filter = f.id;
    b.textContent = f.label;
    b.onclick = () => {
      activePickerFilter = f.id;
      tabBar.querySelectorAll(".filter-pill").forEach((x) => x.classList.toggle("active", x === b));
      renderTradePicker();
    };
    tabBar.appendChild(b);
  });

  const customRow = document.getElementById("customTradeRow");
  customRow.classList.toggle("hidden", !profile.allowCustom);
  if (profile.key && profile.key !== "custom") hydrateGameImages(profile.key);
  renderTrade();
}

function fmtTradeVal(n) {
  const abs = Math.abs(Number(n || 0));
  if (abs >= 1e9) return (abs / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
  if (abs >= 1e6) return (abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (abs >= 1e3) return (abs / 1e3).toFixed(0) + "K";
  return String(Math.round(abs));
}

function getItemTag(it) {
  if (it.type === "gamepass") return `${it.robux.toLocaleString()} R$ • Pass`;
  if (it.type === "perm") return `${it.robux.toLocaleString()} R$ • Perm`;
  return `${it.rarity} • ${it.demand}/10`;
}

const GAME_IMG_CACHE_PREFIX = "bg_trade_imgs_v4_";
const BF_IMG_DIRECT = {
  "dragon-west": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/29/Dragon_Fruit.png",
  "dragon-east": "https://static.wikia.nocookie.net/roblox-blox-piece/images/4/4b/Dragon_%28East%29_Fruit.png",
  "kitsune": "https://static.wikia.nocookie.net/roblox-blox-piece/images/6/65/Kitsune_Fruit.png",
  "yeti": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/2f/Yeti_Fruit.png",
  "gas": "https://static.wikia.nocookie.net/roblox-blox-piece/images/e/ed/Gas_Fruit.png",
  "t-rex": "https://static.wikia.nocookie.net/roblox-blox-piece/images/d/d9/T-Rex_Fruit.png",
  "buddha": "https://static.wikia.nocookie.net/roblox-blox-piece/images/d/df/Buddha_Fruit.png",
  "magma": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/27/Magma_Fruit.png",
  "light": "https://static.wikia.nocookie.net/roblox-blox-piece/images/8/83/Light_Fruit.png",
};

const hydratedGames = new Set();
const hydratingGames = new Set();

// Load cached images for all supported trading games immediately
["blox-fruits", "king-legacy", "adopt-me", "mm2", "ps99"].forEach((gKey) => {
  try {
    const cached = JSON.parse(localStorage.getItem(GAME_IMG_CACHE_PREFIX + gKey) || "{}");
    if (Object.keys(cached).length) {
      Object.assign(BF_IMG_DIRECT, cached);
      if (Object.keys(cached).length >= 6) hydratedGames.add(gKey);
    }
  } catch {}
});

async function hydrateGameImages(gameKey) {
  if (!gameKey || gameKey === "custom" || hydratedGames.has(gameKey) || hydratingGames.has(gameKey)) return;
  hydratingGames.add(gameKey);
  try {
    const res = await fetch(`/api/fruit-images?game=${encodeURIComponent(gameKey)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.images && typeof data.images === "object") {
      Object.assign(BF_IMG_DIRECT, data.images);
      if (Object.keys(data.images).length > 0) {
        hydratedGames.add(gameKey);
        try { localStorage.setItem(GAME_IMG_CACHE_PREFIX + gameKey, JSON.stringify(data.images)); } catch {}
      }
      if (activeTradeProfile?.key === gameKey) {
        renderTrade();
        if (!document.getElementById("tradeModal").classList.contains("hidden")) {
          renderTradePicker();
        }
      }
    }
  } catch {
  } finally {
    hydratingGames.delete(gameKey);
  }
}

function getItemRealImage(it) {
  const id = String(it.id || "").toLowerCase();
  if (BF_IMG_DIRECT[id]) return BF_IMG_DIRECT[id];
  if (id.startsWith("perm-")) {
    const base = id.slice(5);
    if (base === "dragon") return BF_IMG_DIRECT["dragon-west"];
    if (base === "trex") return BF_IMG_DIRECT["t-rex"];
    if (BF_IMG_DIRECT[base]) return BF_IMG_DIRECT[base];
  }
  return null;
}

function getTradeIconSvg(it) {
  const id = String(it.id || "").toLowerCase();
  const s = (body) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const permBadge = it.type === "perm" ? `<span class="item-orb-perm-tag">P</span>` : "";

  let art = "";
  if (id.includes("dragon")) {
    const west = id.includes("west");
    const c1 = west ? "#f97316" : "#dc2626";
    const c2 = west ? "#7c2d12" : "#7f1d1d";
    const horn = west ? "#fde047" : "#fbbf24";
    art = s(`
      <path d="M18 22L10 8l12 8zM46 22l8-14-12 8z" fill="${horn}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M32 10c-2-5 4-7 6-4" fill="none" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="32" cy="36" rx="19" ry="18" fill="${c1}" stroke="#0f172a" stroke-width="3"/>
      <path d="M18 43c6 7 22 7 28 0-3 9-25 9-28 0z" fill="${c2}" opacity=".55"/>
      <path d="M22 30c3-4 8-3 8 1M42 30c-3-4-8-3-8 1" fill="none" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M20 42l4-3 4 3 4-3 4 3 4-3 4 3" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="24" cy="26" rx="4" ry="2.2" fill="#fff" opacity=".32" transform="rotate(-25 24 26)"/>
    `);
  } else if (id.includes("kitsune")) {
    art = s(`
      <path d="M14 26L10 8l16 11zM50 26l4-18-16 11z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M15 22l-1-9 8 6zM49 22l1-9-8 6z" fill="#38bdf8"/>
      <path d="M12 40c-6-2-7-11-2-14M52 40c6-2 7-11 2-14" fill="none" stroke="#60a5fa" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="32" cy="37" rx="18" ry="17" fill="#f8fafc" stroke="#0f172a" stroke-width="3"/>
      <path d="M20 34l6-3M44 34l-6-3" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/>
      <circle cx="25" cy="37" r="2.8" fill="#0ea5e9"/><circle cx="39" cy="37" r="2.8" fill="#0ea5e9"/>
      <path d="M27 45c2 2 8 2 10 0" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
    `);
  } else if (id.includes("dough")) {
    art = s(`
      <path d="M32 10c14 0 22 9 22 24s-8 20-22 20S10 49 10 34 18 10 32 10z" fill="#f5e6c8" stroke="#0f172a" stroke-width="3"/>
      <path d="M14 28c4-11 32-11 36 0-3 4-7 0-10 4s-5 6-8 1-6 4-9-1-6 2-9-4z" fill="#fffaf0" stroke="#0f172a" stroke-width="2"/>
      <circle cx="32" cy="37" r="7" fill="#2d1e14" stroke="#0f172a" stroke-width="2"/>
      <circle cx="24" cy="24" r="2.5" fill="#fb7185"/><circle cx="39" cy="22" r="2.5" fill="#38bdf8"/><circle cx="33" cy="27" r="2" fill="#facc15"/>
    `);
  } else if (id.includes("t-rex") || id.includes("trex")) {
    art = s(`
      <path d="M20 14l4-6 6 5 6-5 4 6" fill="#22c55e" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="13" y="16" width="38" height="36" rx="16" fill="#16a34a" stroke="#0f172a" stroke-width="3"/>
      <path d="M16 40h32v5c-3 5-29 5-32 0z" fill="#fef3c7" stroke="#0f172a" stroke-width="2"/>
      <path d="M20 40l4-4 4 4 4-4 4 4 4-4 4 4" fill="#fff" stroke="#0f172a" stroke-width="1.6"/>
      <circle cx="24" cy="29" r="3.5" fill="#facc15" stroke="#0f172a" stroke-width="2"/><circle cx="40" cy="29" r="3.5" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    `);
  } else if (id.includes("yeti")) {
    art = s(`
      <path d="M15 24L9 11l14 7zM49 24l6-13-14 7z" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="32" cy="36" r="19" fill="#e0f2fe" stroke="#0f172a" stroke-width="3"/>
      <path d="M15 36c3 11 31 11 34 0-3 15-31 15-34 0z" fill="#bae6fd"/>
      <circle cx="25" cy="33" r="3.2" fill="#0284c7"/><circle cx="39" cy="33" r="3.2" fill="#0284c7"/>
      <path d="M23 44l4-3 5 3 5-3 4 3" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
    `);
  } else if (id.includes("gas")) {
    art = s(`
      <circle cx="20" cy="17" r="6" fill="#4ade80" stroke="#0f172a" stroke-width="2"/>
      <circle cx="44" cy="15" r="5" fill="#a3e635" stroke="#0f172a" stroke-width="2"/>
      <circle cx="32" cy="37" r="18" fill="#22c55e" stroke="#0f172a" stroke-width="3"/>
      <path d="M21 37c0-7 22-7 22 0 0 8-22 8-22 0z" fill="#14532d" opacity=".6"/>
      <circle cx="25" cy="35" r="3" fill="#bef264"/><circle cx="39" cy="35" r="3" fill="#bef264"/>
      <path d="M26 26c4-3 9-2 11 2" fill="none" stroke="#dcfce7" stroke-width="2.5" stroke-linecap="round"/>
    `);
  } else if (id.includes("leopard")) {
    art = s(`
      <circle cx="17" cy="20" r="7" fill="#f59e0b" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="47" cy="20" r="7" fill="#f59e0b" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="32" cy="37" r="18" fill="#fbbf24" stroke="#0f172a" stroke-width="3"/>
      <circle cx="22" cy="28" r="2.6" fill="#78350f"/><circle cx="42" cy="29" r="2.6" fill="#78350f"/><circle cx="32" cy="25" r="2.4" fill="#78350f"/>
      <circle cx="25" cy="38" r="3" fill="#0f172a"/><circle cx="39" cy="38" r="3" fill="#0f172a"/>
      <path d="M28 45l4 3 4-3" fill="none" stroke="#78350f" stroke-width="2.5" stroke-linecap="round"/>
    `);
  } else if (id.includes("portal")) {
    art = s(`
      <circle cx="32" cy="32" r="21" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
      <ellipse cx="32" cy="32" rx="15" ry="15" fill="#1d4ed8"/>
      <path d="M32 16a16 16 0 0 1 13 25M32 48a16 16 0 0 1-13-25" fill="none" stroke="#67e8f9" stroke-width="4" stroke-linecap="round"/>
      <circle cx="32" cy="32" r="7" fill="#e0f2fe"/>
    `);
  } else if (id.includes("buddha")) {
    art = s(`
      <circle cx="32" cy="32" r="22" fill="#f59e0b" opacity=".28"/>
      <circle cx="32" cy="32" r="17" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <path d="M24 31c2-2 4-2 6 0M34 31c2-2 4-2 6 0M26 40c3 3 9 3 12 0" fill="none" stroke="#713f12" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="32" cy="14" r="3" fill="#fef08a"/><circle cx="14" cy="32" r="3" fill="#fef08a"/><circle cx="50" cy="32" r="3" fill="#fef08a"/>
    `);
  } else if (id.includes("magma")) {
    art = s(`
      <rect x="13" y="16" width="38" height="36" rx="16" fill="#9a3412" stroke="#0f172a" stroke-width="3"/>
      <path d="M18 30l9 4 5-8 6 9 8-4" fill="none" stroke="#facc15" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M19 42l8-3 6 4 12-4" fill="none" stroke="#fb923c" stroke-width="3" stroke-linecap="round"/>
      <path d="M32 16c-1-6 6-7 7-3" fill="none" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round"/>
    `);
  } else if (id.includes("light")) {
    art = s(`
      <path d="M32 6l7 17 18 2-14 12 4 19-15-10-15 10 4-19L7 25l18-2z" fill="#fde047" stroke="#0f172a" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M32 14l4 10 10 1-8 7 2 10-8-6-8 6 2-10-8-7 10-1z" fill="#fef9c3"/>
    `);
  } else if (id.includes("ice") || id.includes("blizzard")) {
    art = s(`
      <polygon points="32,8 52,20 52,44 32,56 12,44 12,20" fill="#38bdf8" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="32,8 52,20 32,32 12,20" fill="#bae6fd"/>
      <polygon points="32,32 52,20 52,44 32,56" fill="#0284c7" opacity=".75"/>
      <path d="M32 14v36M17 23l30 18" stroke="#fff" stroke-width="2" opacity=".45"/>
    `);
  } else if (id.includes("rumble")) {
    art = s(`
      <path d="M16 32c-4 0-6-4-4-8 2-5 9-6 12-3 2-6 12-8 16-2 4-2 10 2 9 8 5 1 4 9-3 9H18c-3 0-5-2-2-4z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M34 30l-7 14h6l-3 12 11-16h-6l4-10z" fill="#38bdf8" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
    `);
  } else if (id.includes("dark-blade")) {
    art = s(`
      <path d="M46 8L20 34l10 10L56 18z" fill="#1e293b" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M46 8L20 34l4 4L50 12z" fill="#4ade80"/>
      <path d="M14 28l22 22" stroke="#facc15" stroke-width="5" stroke-linecap="round"/>
      <path d="M19 45L9 55" stroke="#334155" stroke-width="6" stroke-linecap="round"/>
    `);
  } else if (id.includes("notifier")) {
    art = s(`
      <circle cx="32" cy="32" r="22" fill="#0f172a" stroke="#facc15" stroke-width="3"/>
      <circle cx="32" cy="32" r="14" fill="none" stroke="#4ade80" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="6" fill="none" stroke="#4ade80" stroke-width="2"/>
      <path d="M32 32l14-14" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="41" cy="24" r="3.5" fill="#facc15"/>
    `);
  } else if (id.includes("scroll")) {
    art = s(`
      <rect x="16" y="14" width="32" height="36" rx="5" fill="#fef3c7" stroke="#0f172a" stroke-width="2.8"/>
      <rect x="12" y="12" width="40" height="8" rx="4" fill="#d97706" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="12" y="44" width="40" height="8" rx="4" fill="#d97706" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M23 28h18M23 35h13" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>
    `);
  } else if (id.includes("storage")) {
    art = s(`
      <rect x="10" y="22" width="44" height="28" rx="5" fill="#b45309" stroke="#0f172a" stroke-width="3"/>
      <path d="M10 26c0-9 44-9 44 0z" fill="#f59e0b" stroke="#0f172a" stroke-width="3"/>
      <rect x="27" y="24" width="10" height="12" rx="2" fill="#facc15" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M10 30h17M37 30h17" stroke="#facc15" stroke-width="3"/>
    `);
  } else if (id.includes("money")) {
    art = s(`
      <circle cx="32" cy="32" r="21" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <circle cx="32" cy="32" r="15" fill="#eab308" stroke="#a16207" stroke-width="2"/>
      <text x="32" y="40" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="900" font-size="24" fill="#fff" stroke="#713f12" stroke-width="1.2">$</text>
    `);
  } else if (id.includes("mastery") || id.includes("drops")) {
    art = s(`
      <path d="M14 48L44 12l6 6L20 54z" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M50 48L20 12l-6 6L44 54z" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="32" cy="32" r="8" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
    `);
  } else if (id.includes("boat")) {
    art = s(`
      <path d="M8 38h48l-8 14H16z" fill="#ef4444" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M32 10v28M32 12l18 22H32z" fill="#fff" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M12 56c6-3 14-3 20 0s14 3 20 0" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
    `);
  } else if (id.startsWith("mm2-")) {
    // Sleek Godly / Ancient Knife or Gun silhouette
    const isGun = id.includes("scope") || id.includes("shot") || id.includes("harvester") || id.includes("icep") || id.includes("sugar");
    const col = id.includes("icep") ? "#38bdf8" : id.includes("ginger") ? "#f97316" : id.includes("dark") ? "#a855f7" : id.includes("candy") ? "#fb7185" : id.includes("corrupt") ? "#facc15" : "#22d3ee";
    art = isGun
      ? s(`<rect x="10" y="22" width="42" height="14" rx="4" fill="${col}" stroke="#0f172a" stroke-width="3"/><rect x="16" y="34" width="12" height="16" rx="3" fill="#475569" stroke="#0f172a" stroke-width="3"/><path d="M48 25l8-3v10l-8-3z" fill="#fde047" stroke="#0f172a" stroke-width="2"/>`)
      : s(`<path d="M48 8L18 38l8 8L56 16z" fill="${col}" stroke="#0f172a" stroke-width="2.8" stroke-linejoin="round"/><path d="M12 32l20 20" stroke="#facc15" stroke-width="5" stroke-linecap="round"/><path d="M18 46L9 55" stroke="#334155" stroke-width="6" stroke-linecap="round"/>`);
  } else if (id.includes("pot")) {
    const col = id.includes("fly") ? "#38bdf8" : "#ec4899";
    art = s(`<rect x="26" y="10" width="12" height="10" rx="3" fill="#fef3c7" stroke="#0f172a" stroke-width="2.5"/><path d="M24 20h16l10 22a10 10 0 0 1-9 14H23a10 10 0 0 1-9-14z" fill="${col}" stroke="#0f172a" stroke-width="3"/><ellipse cx="26" cy="36" rx="4" ry="7" fill="#fff" opacity=".3"/>`);
  } else if (id.startsWith("am-") || id.startsWith("ps-")) {
    const col = id.includes("shadow") ? "#475569" : id.includes("frost") ? "#38bdf8" : id.includes("bat") ? "#fb923c" : id.includes("owl") ? "#b45309" : id.includes("turtle") ? "#22c55e" : id.includes("parrot") ? "#ef4444" : id.includes("titanic") ? "#facc15" : "#a855f7";
    art = s(`<circle cx="19" cy="19" r="7" fill="${col}" stroke="#0f172a" stroke-width="2.6"/><circle cx="45" cy="19" r="7" fill="${col}" stroke="#0f172a" stroke-width="2.6"/><rect x="13" y="20" width="38" height="33" rx="16" fill="${col}" stroke="#0f172a" stroke-width="3"/><circle cx="25" cy="34" r="3.4" fill="#fff"/><circle cx="25" cy="34" r="1.8" fill="#0f172a"/><circle cx="39" cy="34" r="3.4" fill="#fff"/><circle cx="39" cy="34" r="1.8" fill="#0f172a"/><path d="M27 43c2.5 2.5 7.5 2.5 10 0" fill="none" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>`);
  } else {
    // Stylized Devil Fruit artwork tinted by rarity!
    const palette = {
      mythical: ["#ef4444", "#b91c1c", "#fde047"],
      legendary: ["#d946ef", "#7e22ce", "#f5d0fe"],
      rare: ["#38bdf8", "#1d4ed8", "#e0f2fe"],
      uncommon: ["#4ade80", "#15803d", "#dcfce7"],
      common: ["#94a3b8", "#475569", "#f1f5f9"],
      gamepass: ["#facc15", "#ea580c", "#fef9c3"],
      perm: ["#22d3ee", "#9333ea", "#cffafe"],
    }[it.rarity] || ["#38bdf8", "#1d4ed8", "#e0f2fe"];
    art = s(`
      <path d="M32 18c-1-7 6-9 8-4" fill="none" stroke="#4ade80" stroke-width="4" stroke-linecap="round"/>
      <path d="M32 17c-4-4-11-3-12 2 5 2 9 1 12-2z" fill="#22c55e" stroke="#0f172a" stroke-width="2"/>
      <circle cx="32" cy="37" r="18" fill="${palette[0]}" stroke="#0f172a" stroke-width="3"/>
      <path d="M18 44c5 8 23 8 28 0-4 10-24 10-28 0z" fill="${palette[1]}" opacity=".55"/>
      <path d="M24 35c0-4 5-6 8-3 2 2 1 6-2 6s-4-2-3-4" fill="none" stroke="${palette[2]}" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="25" cy="27" rx="4" ry="2.2" fill="#fff" opacity=".32" transform="rotate(-25 25 27)"/>
    `);
  }

  const realImg = getItemRealImage(it);
  if (realImg) {
    const fallbackSvg = encodeURIComponent(art).replace(/'/g, "%27");
    return `<img class="item-real-img" src="${esc(realImg)}" alt="${esc(it.name)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.onerror=null;this.src='data:image/svg+xml;charset=utf-8,${fallbackSvg}';" />${permBadge}`;
  }
  return `${art}${permBadge}`;
}

function renderTradeSide(side, items) {
  const box = document.getElementById(side === "give" ? "giveSlots" : "getSlots");
  box.innerHTML = "";

  for (let i = 0; i < MAX_TRADE_SLOTS; i++) {
    const it = items[i];
    if (it) {
      const slot = document.createElement("div");
      slot.className = `trade-slot trade-slot-filled r-${it.rarity}`;
      slot.innerHTML = `
        <button class="slot-remove" type="button" aria-label="Remove ${esc(it.name)}">×</button>
        <div class="item-orb">${getTradeIconSvg(it)}</div>
        <div class="slot-name" title="${esc(it.name)}">${esc(it.name)}</div>
        <div class="slot-val">${fmtTradeVal(it.value)}</div>
        <div class="slot-tag">${esc(getItemTag(it))}</div>
      `;
      slot.querySelector(".slot-remove").onclick = () => {
        if (side === "give") tradeGive.splice(i, 1);
        else tradeGet.splice(i, 1);
        renderTrade();
      };
      box.appendChild(slot);
  } else {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "trade-slot trade-slot-empty";
      btn.innerHTML = `<span class="slot-plus">+</span><span>Add Item</span>`;
      btn.onclick = () => openTradePicker(side);
      box.appendChild(btn);
    }
  }
}

function renderTrade() {
  renderTradeSide("give", tradeGive);
  renderTradeSide("get", tradeGet);

  const giveVal = tradeGive.reduce((s, it) => s + it.value, 0);
  const getVal = tradeGet.reduce((s, it) => s + it.value, 0);
  const giveBeli = tradeGive.reduce((s, it) => s + (it.beli || 0), 0);
  const getBeli = tradeGet.reduce((s, it) => s + (it.beli || 0), 0);
  const giveDem = tradeGive.length ? (tradeGive.reduce((s, it) => s + it.demand, 0) / tradeGive.length).toFixed(1) : "—";
  const getDem = tradeGet.length ? (tradeGet.reduce((s, it) => s + it.demand, 0) / tradeGet.length).toFixed(1) : "—";

  document.getElementById("giveTotalVal").textContent = fmtTradeVal(giveVal);
  document.getElementById("getTotalVal").textContent = fmtTradeVal(getVal);
  const giveMeta = activeTradeProfile?.hasBeliRule
    ? `Beli: ${giveBeli ? fmtTradeVal(giveBeli) : "0"}`
    : `${tradeGive.length} / ${MAX_TRADE_SLOTS} items`;
  const getMeta = activeTradeProfile?.hasBeliRule
    ? `Beli: ${getBeli ? fmtTradeVal(getBeli) : "0"}`
    : `${tradeGet.length} / ${MAX_TRADE_SLOTS} items`;
  document.getElementById("giveBeli").textContent = giveMeta;
  document.getElementById("getBeli").textContent = getMeta;
  document.getElementById("giveDemand").textContent = `Demand: ${giveDem === "—" ? "—" : giveDem + "/10"}`;
  document.getElementById("getDemand").textContent = `Demand: ${getDem === "—" ? "—" : getDem + "/10"}`;

  const verdictBox = document.getElementById("tradeVerdictBox");
  const vLabel = document.getElementById("verdictLabel");
  const vDiff = document.getElementById("verdictDiff");
  const vPct = document.getElementById("verdictPct");
  const recBox = document.getElementById("tradeRecBox");
  const recIcon = document.getElementById("tradeRecIcon");
  const recTitle = document.getElementById("tradeRecTitle");
  const recText = document.getElementById("tradeRecText");

  const totalCombined = giveVal + getVal;
  const giveShare = totalCombined > 0 ? Math.round((giveVal / totalCombined) * 100) : 50;
  const getShare = 100 - giveShare;
  document.getElementById("meterGivePct").textContent = `${giveShare}%`;
  document.getElementById("meterGetPct").textContent = `${getShare}%`;
  document.getElementById("meterGiveFill").style.width = `${giveShare}%`;
  document.getElementById("meterGetFill").style.width = `${getShare}%`;
  document.getElementById("meterPin").style.left = `${giveShare}%`;

  if (!tradeGive.length && !tradeGet.length) {
    verdictBox.className = "verdict-box verdict-neutral";
    vLabel.textContent = "ADD ITEMS";
    vDiff.textContent = "0";
    vPct.textContent = "Pick fruits or passes";
    document.getElementById("meterStatusText").textContent = "Balanced — add items to calculate";
    recBox.className = "trade-rec";
    recIcon.textContent = "⚖";
    recTitle.textContent = "Ready to calculate";
    recText.textContent = "Click any empty slot above to add fruits, permanent fruits, or gamepasses and check if the trade is a Win, Fair, or Loss.";
    return;
  }

  const diff = getVal - giveVal;
  const base = Math.max(giveVal, getVal, 1);
  const pct = (diff / base) * 100;
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  vDiff.textContent = diff === 0 ? "0" : `${sign}${fmtTradeVal(diff)}`;
  vPct.textContent = `${diff >= 0 ? "+" : ""}${pct.toFixed(1)}% vs higher side`;

  // Check if trading only physical fruits for the 40% Beli rule (Blox Fruits)
  const hasPassOrPerm = [...tradeGive, ...tradeGet].some((it) => it.type !== "fruit");
  let beliWarning = "";
  if (activeTradeProfile?.hasBeliRule && !hasPassOrPerm && tradeGive.length && tradeGet.length) {
    const hi = Math.max(giveBeli, getBeli);
    const lo = Math.min(giveBeli, getBeli);
    if (hi > 0 && (hi - lo) / hi > 0.4) {
      beliWarning = " Note: Beli gap exceeds 40% — add filler fruits in-game to unlock the trade button.";
    }
  }

  const gettingPass = tradeGet.some((it) => it.type === "gamepass" || it.type === "perm");
  const givingPass = tradeGive.some((it) => it.type === "gamepass" || it.type === "perm");
  const passNote = gettingPass && !givingPass
    ? " You are turning fruits into a Robux item, which usually holds value better."
    : givingPass && !gettingPass
      ? " You are giving real Robux items for physical fruits — make sure you get a strong overpay."
      : "";

  const demEdge = tradeGive.length && tradeGet.length ? Number(getDem) - Number(giveDem) : 0;
  const demNote = demEdge >= 1.5
    ? " You also get higher demand (easier to re-trade)."
    : demEdge <= -1.5
      ? " Watch out: you are getting lower-demand items (harder to re-trade)."
      : "";

  if (pct >= 20) {
    verdictBox.className = "verdict-box verdict-win";
    vLabel.textContent = "HUGE WIN";
    document.getElementById("meterStatusText").textContent = "Strongly in your favor";
    recBox.className = "trade-rec rec-win";
    recIcon.textContent = "🚀";
    recTitle.textContent = "Recommendation: Take this trade immediately!";
    recText.textContent = `You gain ${fmtTradeVal(diff)} more value (${pct.toFixed(1)}% ahead).${passNote}${demNote}${beliWarning}`;
  } else if (pct >= 5) {
    verdictBox.className = "verdict-box verdict-win";
    vLabel.textContent = "WIN";
    document.getElementById("meterStatusText").textContent = "In your favor";
    recBox.className = "trade-rec rec-win";
    recIcon.textContent = "✅";
    recTitle.textContent = "Recommendation: Good trade (Win)";
    recText.textContent = `You come out ${fmtTradeVal(diff)} ahead.${passNote}${demNote}${beliWarning}`;
  } else if (pct <= -20) {
    verdictBox.className = "verdict-box verdict-loss";
    vLabel.textContent = "BIG LOSS";
    document.getElementById("meterStatusText").textContent = "Strongly against you";
    recBox.className = "trade-rec rec-loss";
    recIcon.textContent = "⛔";
    recTitle.textContent = "Recommendation: Decline — you are overpaying heavily";
    recText.textContent = `You lose ${fmtTradeVal(diff)} in value. Ask them to add higher-tier fruits or a gamepass.${passNote}${demNote}${beliWarning}`;
  } else if (pct <= -5) {
    verdictBox.className = "verdict-box verdict-loss";
    vLabel.textContent = "LOSS";
    document.getElementById("meterStatusText").textContent = "Slightly against you";
    recBox.className = "trade-rec rec-loss";
    recIcon.textContent = "⚠️";
    recTitle.textContent = "Recommendation: Overpay — ask for small adds";
    recText.textContent = `You are down ${fmtTradeVal(diff)}. Ask them to add a Buddha/Portal or swap one item before accepting.${passNote}${demNote}${beliWarning}`;
  } else {
    verdictBox.className = "verdict-box verdict-fair";
    vLabel.textContent = "FAIR";
    document.getElementById("meterStatusText").textContent = "Even trade";
    recBox.className = "trade-rec rec-fair";
    recIcon.textContent = "🤝";
    recTitle.textContent = "Recommendation: Fair trade — pick what you use";
    recText.textContent = `Both sides are nearly equal (${sign}${fmtTradeVal(diff)} diff).${passNote}${demNote}${beliWarning}`;
  }
}

function renderTradePicker() {
  const q = document.getElementById("tradeSearchInput").value.trim().toLowerCase();
  const grid = document.getElementById("tradePickerGrid");
  grid.innerHTML = "";

  const sourceItems = activeTradeProfile?.items || [];
  if (!sourceItems.length) {
    grid.innerHTML = `<p class="empty-note">Use the custom item box above to enter any item name and value for ${esc(activeTradeProfile?.title || "this game")}.</p>`;
    return;
  }

  const matches = sourceItems.filter((it) => {
    if (activePickerFilter !== "all" && it.type !== activePickerFilter) return false;
    if (q && !it.name.toLowerCase().includes(q) && !it.rarity.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => b.value - a.value);

  if (!matches.length) {
    grid.innerHTML = `<p class="empty-note">No items match "${esc(q)}".</p>`;
    return;
  }

  matches.forEach((it) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `picker-item r-${it.rarity}`;
    const sub = it.robux ? `${it.robux.toLocaleString()} R$ • ${it.type === "perm" ? "Perm" : "Pass"}` : it.rarity;
    btn.innerHTML = `
      <div class="picker-top">
        <div class="item-orb">${getTradeIconSvg(it)}</div>
        <div style="min-width:0">
          <div class="picker-name">${esc(it.name)}</div>
          <div class="picker-rarity">${esc(sub)}</div>
        </div>
      </div>
      <div class="picker-stats">
        <span class="picker-value">${fmtTradeVal(it.value)}</span>
        <span class="picker-demand">${it.demand}/10</span>
      </div>
    `;
    btn.onclick = () => {
      const target = activePickerSide === "give" ? tradeGive : tradeGet;
      if (target.length < MAX_TRADE_SLOTS) {
        target.push(it);
        renderTrade();
      }
      closeTradePicker();
    };
    grid.appendChild(btn);
  });
}

function openTradePicker(side) {
  activePickerSide = side;
  document.getElementById("tradeModalTitle").textContent = side === "give" ? "Add to YOU GIVE" : "Add to YOU GET";
  document.getElementById("tradeSearchInput").value = "";
  document.getElementById("tradeModal").classList.remove("hidden");
  renderTradePicker();
  setTimeout(() => document.getElementById("tradeSearchInput").focus(), 40);
}

function closeTradePicker() {
  document.getElementById("tradeModal").classList.add("hidden");
}

document.getElementById("tradeSwapBtn").onclick = () => {
  const tmp = tradeGive;
  tradeGive = tradeGet;
  tradeGet = tmp;
  renderTrade();
};
document.getElementById("tradeClearBtn").onclick = () => {
  tradeGive = [];
  tradeGet = [];
  renderTrade();
};
document.getElementById("tradeModalClose").onclick = closeTradePicker;
document.getElementById("tradeModalBackdrop").onclick = closeTradePicker;
document.getElementById("tradeSearchInput").oninput = renderTradePicker;
document.getElementById("customItemAddBtn").onclick = () => {
  const name = document.getElementById("customItemName").value.trim();
  const val = Number(document.getElementById("customItemVal").value);
  if (!name || !Number.isFinite(val) || val < 0) return;
  const target = activePickerSide === "give" ? tradeGive : tradeGet;
  if (target.length < MAX_TRADE_SLOTS) {
    target.push({
      id: `custom-${Date.now()}`,
      name,
      type: "item",
      rarity: "rare",
      value: val,
      beli: 0,
      demand: 7,
    });
    renderTrade();
  }
  document.getElementById("customItemName").value = "";
  document.getElementById("customItemVal").value = "";
  closeTradePicker();
};

document.querySelectorAll("[data-quick-game]").forEach((btn) => {
  btn.onclick = () => inspectGame(btn.dataset.quickGame);
});

// Keyboard shortcuts: '/' focuses search, 'Escape' closes trade picker
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeTradePicker();
  const tag = (document.activeElement?.tagName || "").toLowerCase();
  if (e.key === "/" && tag !== "input" && tag !== "textarea") {
    e.preventDefault();
    document.getElementById("placeInput").focus();
  }
});

// Prevent browser from jumping/auto-scrolling on reload
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

// Clicking logo clears ?placeId= so future reloads stay at top
document.getElementById("homeLogoBtn").onclick = (e) => {
  e.preventDefault();
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("placeId");
    window.history.replaceState({}, "", url.pathname);
  } catch {}
  document.getElementById("resultView").classList.add("hidden");
  document.getElementById("searchResultsSection").classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// Boot
initBgCanvas();
renderFeatured();
renderSavedBars();
renderTrade();
hydrateGameImages("blox-fruits");

// Auto-inspect if opened with ?placeId=..., WITHOUT auto-scrolling down
const initPlace = new URLSearchParams(window.location.search).get("placeId");
if (initPlace && extractPlaceId(initPlace)) {
  window.scrollTo(0, 0);
  inspectGame(extractPlaceId(initPlace), false);
} else {
  window.scrollTo(0, 0);
}
