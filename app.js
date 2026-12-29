// BloxGuide v2 — Official Roblox Game Inspector, Live Search, Codes, Favorites & AI Chat Q&A

const RECENT_KEY = "bloxguide_recent_v1";
const FAV_KEY = "bloxguide_favorites_v1";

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

function isFavorite(placeId) {
  return readList(FAV_KEY).some((x) => String(x.placeId) === String(placeId));
}

function toggleFavorite(game) {
  const pid = String(game.rootPlaceId);
  let list = readList(FAV_KEY);
  if (list.some((x) => String(x.placeId) === pid)) {
    list = list.filter((x) => String(x.placeId) !== pid);
  } else {
    list.unshift({ placeId: pid, name: game.name, iconUrl: game.iconUrl || null, creatorName: game.creatorName || "Roblox Creator" });
  }
  localStorage.setItem(FAV_KEY, JSON.stringify(list.slice(0, 12)));
  updateFavButton();
  renderSavedBars();
}

function updateFavButton() {
  const btn = document.getElementById("favBtn");
  if (!currentPayload?.game) return;
  const saved = isFavorite(currentPayload.game.rootPlaceId);
  btn.textContent = saved ? "★ Saved" : "☆ Save";
  btn.classList.toggle("saved", saved);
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
  const favs = readList(FAV_KEY);
  const favWrap = document.getElementById("favWrap");
  const favList = document.getElementById("favList");
  const favSec = document.getElementById("favorites");
  const favGrid = document.getElementById("favoritesGrid");

  if (favs.length) {
    favWrap.classList.remove("hidden");
    favSec.classList.remove("hidden");
    favList.innerHTML = "";
    favGrid.innerHTML = "";
    favs.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip chip-fav";
      chip.textContent = "★ " + item.name;
      chip.onclick = () => inspectGame(item.placeId);
      favList.appendChild(chip);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "search-card";
      card.innerHTML = `
        <img src="${esc(item.iconUrl || "")}" alt="${esc(item.name)}" loading="lazy" />
        <div class="sc-info">
          <div class="sc-name">${esc(item.name)}</div>
          <div class="sc-meta">by ${esc(item.creatorName || "Roblox Creator")}</div>
          <div class="sc-stat">Open Profile →</div>
        </div>
      `;
      card.onclick = () => inspectGame(item.placeId);
      favGrid.appendChild(card);
    });
  } else {
    favWrap.classList.add("hidden");
    favSec.classList.add("hidden");
  }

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
  updateFavButton();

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

  // Codes
  const codes = data.codes || [];
  document.getElementById("codeCount").textContent = `${codes.length} found`;
  document.getElementById("tabCodeCount").textContent = codes.length;
  const codesList = document.getElementById("codesList");
  codesList.innerHTML = "";
  if (codes.length) {
    codes.forEach((c) => {
      const codeStr = typeof c === "string" ? c : c.code;
      const note = typeof c === "string" ? "From official description" : (c.note || "Listed in description");
      const row = document.createElement("div");
      row.className = "code-row";
      row.innerHTML = `
        <div class="code-main"><strong>${esc(codeStr)}</strong><span>${esc(note)}</span></div>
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

  // Updates
  document.getElementById("updateDateTag").textContent = fmtDate(g.updated);
  const updates = data.updates || [];
  const updatesList = document.getElementById("updatesList");
  updatesList.innerHTML = "";
  if (updates.length) {
    updates.forEach((u) => {
      const li = document.createElement("li"); li.textContent = u; updatesList.appendChild(li);
    });
  } else {
    updatesList.innerHTML = `<li class="empty-note">Last updated on ${fmtDate(g.updated)}. Check Official Description for full patch notes.</li>`;
  }

  // Description
  document.getElementById("gameDesc").textContent = g.description?.trim() || "(No description provided by the developer.)";

  // Gamepasses
  const passSort = document.getElementById("passSortSelect")?.value || "price-asc";
  renderGamePasses(data.gamePasses || [], g.iconUrl, passSort, data.gamePassDebug || "");
  const aiShopOut = document.getElementById("aiShopOutput");
  if (aiShopOut) {
    aiShopOut.innerHTML = `<p class="empty-note">Click <strong>Find In-Game Items</strong> to ask Gemini AI for ${esc(g.name)}'s known in-game Robux purchases (Developer Products, bundles, jumpscares, permanent items, etc.).</p>`;
  }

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
    badgesGrid.innerHTML = `<p class="empty-note">No public badges listed for this game.</p>`;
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

document.getElementById("aiShopBtn").onclick = async () => {
  if (!currentPayload?.game) return;
  const btn = document.getElementById("aiShopBtn");
  const out = document.getElementById("aiShopOutput");
  btn.disabled = true;
  btn.textContent = "Searching…";
  out.innerHTML = `<p class="empty-note">Asking Gemini AI for known in-game Robux purchases in ${esc(currentPayload.game.name)}…</p>`;

  try {
    const prompt = `List known in-game Robux items and Developer Products for this game (beyond Store Gamepasses): permanent items, combos/bundles, jumpscares/troll actions, skip stage, revives, VIP/boosts, with approximate Robux prices. Use bold bullet points. Say clearly if unsure; never invent fake items.`;
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: prompt,
        game: currentPayload.game,
        badges: currentPayload.badges || [],
        codes: currentPayload.codes || [],
        history: [],
      }),
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error("Backend /api/ask returned invalid response."); }
    if (!res.ok || !data.answer) throw new Error(data.error || "Could not load AI shop list.");
    out.innerHTML = formatChatMarkdown(data.answer);
  } catch (err) {
    out.innerHTML = `<p class="empty-note" style="color:var(--danger)">${esc(err.message)}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Find In-Game Items";
  }
};

document.getElementById("clearSearchBtn").onclick = () => {
  document.getElementById("searchResultsSection").classList.add("hidden");
};

document.getElementById("favBtn").onclick = () => {
  if (currentPayload?.game) toggleFavorite(currentPayload.game);
};

document.getElementById("shareLinkBtn").onclick = () => {
  if (!currentPayload?.game) return;
  const url = `${window.location.origin}${window.location.pathname}?placeId=${currentPayload.game.rootPlaceId}`;
  navigator.clipboard?.writeText(url);
  const btn = document.getElementById("shareLinkBtn");
  btn.textContent = "Link Copied!";
  setTimeout(() => { btn.textContent = "Share Link"; }, 1400);
};

// Keyboard shortcut: press '/' to focus search
document.addEventListener("keydown", (e) => {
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

// Auto-inspect if opened with ?placeId=...
const initPlace = new URLSearchParams(window.location.search).get("placeId");
if (initPlace && extractPlaceId(initPlace)) {
  inspectGame(extractPlaceId(initPlace));
}
