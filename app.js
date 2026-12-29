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

function renderResult(data) {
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

  // Show Trade Calc tab ONLY for Blox Fruits
  const isBF = Number(g.rootPlaceId) === 2753915549 || Number(g.universeId) === 994732206 || /blox\s*fruits/i.test(g.name || "");
  const tradeTabBtn = document.getElementById("tradeTabBtn");
  if (tradeTabBtn) tradeTabBtn.classList.toggle("hidden", !isBF);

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
  document.getElementById("resultView").scrollIntoView({ behavior: "smooth", block: "start" });
  saveRecent({ placeId: String(g.rootPlaceId), name: g.name });
}

async function inspectGame(placeId) {
  const statusEl = document.getElementById("statusMsg");
  statusEl.textContent = "";
  document.getElementById("placeInput").value = String(placeId);
  document.getElementById("searchResultsSection").classList.add("hidden");
  document.getElementById("resultView").classList.add("hidden");
  document.getElementById("loadingTitle").textContent = "Fetching live Roblox telemetry…";
  document.getElementById("loadingSub").textContent = "Loading stats, HD screenshots, badges, codes & AI guide.";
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

const TRADE_ITEM_MAP = new Map(TRADE_ITEMS.map((it) => [it.id, it]));
const MAX_TRADE_SLOTS = 4;
let tradeGive = [];
let tradeGet = [];
let activePickerSide = "give";
let activePickerFilter = "all";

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

function getTradeIconSvg(it) {
  const id = String(it.id || "").toLowerCase();
  const base = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  if (id.includes("dragon") || id.includes("magma") || id.includes("flame") || id.includes("phoenix")) {
    return `<svg ${base}><path d="M12 2c1.5 3.5 5 5.2 5 9.5A5 5 0 0 1 7 11.5c0-2 1-3.6 2-4.8.2 1.8 1.2 2.8 2 3.1C10.5 7 10.7 4.4 12 2z"/></svg>`;
  }
  if (id.includes("kitsune") || id.includes("leopard") || id.includes("t-rex") || id.includes("mammoth")) {
    return `<svg ${base}><path d="M12 2l2.6 5.6L20 9l-4 4 1 6-5-2.8L7 19l1-6-4-4 5.4-1.4z"/></svg>`;
  }
  if (id.includes("dark-blade")) {
    return `<svg ${base}><path d="M14.5 3L21 9.5 10 20.5H3.5V14z"/><path d="M12 5.5l6.5 6.5"/></svg>`;
  }
  if (id.includes("notifier")) {
    return `<svg ${base}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 12l5-5"/></svg>`;
  }
  if (id.includes("scroll")) {
    return `<svg ${base}><path d="M7 4h11a2 2 0 0 1 0 4H7a2 2 0 0 1 0-4z"/><path d="M6 6v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V6"/><path d="M10 11h5M10 15h4"/></svg>`;
  }
  if (id.includes("storage")) {
    return `<svg ${base}><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>`;
  }
  if (id.includes("money")) {
    return `<svg ${base}><circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.8 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v12"/></svg>`;
  }
  if (id.includes("mastery") || id.includes("drops")) {
    return `<svg ${base}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`;
  }
  if (id.includes("boat")) {
    return `<svg ${base}><path d="M3 16l2 3h14l2-3z"/><path d="M12 4v9"/><path d="M12 4l6 7h-6"/></svg>`;
  }
  if (id.includes("ice") || id.includes("blizzard") || id.includes("yeti")) {
    return `<svg ${base}><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`;
  }
  if (id.includes("portal")) {
    return `<svg ${base}><ellipse cx="12" cy="12" rx="6" ry="9"/><ellipse cx="12" cy="12" rx="2.5" ry="5"/></svg>`;
  }
  if (id.includes("buddha")) {
    return `<svg ${base}><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>`;
  }
  if (id.includes("rumble") || id.includes("light")) {
    return `<svg ${base}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`;
  }
  if (id.includes("rocket")) {
    return `<svg ${base}><path d="M12 2c3.5 3 5 6.8 5 11l-5 4-5-4c0-4.2 1.5-8 5-11z"/><circle cx="12" cy="10" r="1.8"/><path d="M9 19l3 3 3-3"/></svg>`;
  }
  if (id.includes("diamond")) {
    return `<svg ${base}><path d="M6 4h12l4 5-10 11L2 9z"/><path d="M2 9h20"/></svg>`;
  }
  if (it.type === "perm") {
    return `<svg ${base}><path d="M12 2l3 6 6.5.9-4.7 4.6 1.1 6.5-5.9-3.1-5.9 3.1 1.1-6.5-4.7-4.6L9 8z"/></svg>`;
  }
  if (it.type === "gamepass") {
    return `<svg ${base}><path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8z"/></svg>`;
  }
  return `<svg ${base}><circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 1.5-3.5 3.5-4"/><path d="M9 10c1-.8 2.2-1 3-.5"/></svg>`;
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
  document.getElementById("giveBeli").textContent = `Beli: ${giveBeli ? fmtTradeVal(giveBeli) : "0"}`;
  document.getElementById("getBeli").textContent = `Beli: ${getBeli ? fmtTradeVal(getBeli) : "0"}`;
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

  // Check if trading only physical fruits for the 40% Beli rule
  const hasPassOrPerm = [...tradeGive, ...tradeGet].some((it) => it.type !== "fruit");
  let beliWarning = "";
  if (!hasPassOrPerm && tradeGive.length && tradeGet.length) {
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

  const matches = TRADE_ITEMS.filter((it) => {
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
document.querySelectorAll(".filter-pill").forEach((btn) => {
  btn.onclick = () => {
    activePickerFilter = btn.dataset.filter;
    document.querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
    renderTradePicker();
  };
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

// Boot
initBgCanvas();
renderFeatured();
renderSavedBars();
renderTrade();

// Auto-inspect if opened with ?placeId=...
const initPlace = new URLSearchParams(window.location.search).get("placeId");
if (initPlace && extractPlaceId(initPlace)) {
  inspectGame(extractPlaceId(initPlace));
}
