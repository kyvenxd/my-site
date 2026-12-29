// BloxTier Frontend — fetches live Roblox data from /api/games (Vercel serverless backend)
// Gracefully falls back to curated sample data if opened directly as a local file.

const FALLBACK_GAMES = [
  { name: "Brookhaven RP", rootPlaceId: 4924922222, universeId: 1686885941, genre: "Social", playing: 420000, visits: 58400000000, likeRatio: 86, iconUrl: null, color: "#38bdf8" },
  { name: "Blox Fruits", rootPlaceId: 2753915549, universeId: 994732206, genre: "RPG", playing: 380000, visits: 44600000000, likeRatio: 93, iconUrl: null, color: "#f97316" },
  { name: "Grow a Garden", rootPlaceId: 126884695634066, universeId: 7436755782, genre: "Simulator", playing: 310000, visits: 9800000000, likeRatio: 92, iconUrl: null, color: "#4ade80" },
  { name: "Dress To Impress", rootPlaceId: 15101393044, universeId: 5203828273, genre: "Social", playing: 195000, visits: 6400000000, likeRatio: 91, iconUrl: null, color: "#f472b6" },
  { name: "RIVALS", rootPlaceId: 17625359962, universeId: 6035872082, genre: "Action", playing: 162000, visits: 4200000000, likeRatio: 94, iconUrl: null, color: "#ef4444" },
  { name: "Murder Mystery 2", rootPlaceId: 142823291, universeId: 66654135, genre: "Survival", playing: 118000, visits: 18500000000, likeRatio: 90, iconUrl: null, color: "#a855f7" },
  { name: "Adopt Me!", rootPlaceId: 920587237, universeId: 383310974, genre: "Social", playing: 96000, visits: 38200000000, likeRatio: 84, iconUrl: null, color: "#facc15" },
  { name: "Pet Simulator 99", rootPlaceId: 8737899170, universeId: 3317771874, genre: "Simulator", playing: 74000, visits: 2400000000, likeRatio: 91, iconUrl: null, color: "#fb7185" },
  { name: "DOORS", rootPlaceId: 6516141723, universeId: 2440500124, genre: "Horror", playing: 42000, visits: 5900000000, likeRatio: 95, iconUrl: null, color: "#8b5cf6" },
  { name: "BedWars", rootPlaceId: 6872265039, universeId: 2619619496, genre: "Action", playing: 36000, visits: 9300000000, likeRatio: 86, iconUrl: null, color: "#06b6d4" },
  { name: "Tower of Hell", rootPlaceId: 1962086868, universeId: 703124385, genre: "Obby", playing: 28000, visits: 23700000000, likeRatio: 74, iconUrl: null, color: "#14b8a6" },
  { name: "Welcome to Bloxburg", rootPlaceId: 185655149, universeId: 88070565, genre: "Social", playing: 24000, visits: 9100000000, likeRatio: 88, iconUrl: null, color: "#60a5fa" },
  { name: "Jailbreak", rootPlaceId: 606849621, universeId: 245662005, genre: "Action", playing: 19000, visits: 7100000000, likeRatio: 88, iconUrl: null, color: "#eab308" },
  { name: "Natural Disaster Survival", rootPlaceId: 189707, universeId: 65241, genre: "Survival", playing: 17000, visits: 3500000000, likeRatio: 90, iconUrl: null, color: "#22c55e" },
  { name: "Arsenal", rootPlaceId: 286090429, universeId: 111958650, genre: "Action", playing: 15000, visits: 5800000000, likeRatio: 89, iconUrl: null, color: "#f43f5e" },
];

const TIERS = [
  { key: "S", desc: "Super Hit" },
  { key: "A", desc: "Top Tier" },
  { key: "B", desc: "Popular" },
  { key: "C", desc: "Solid" },
  { key: "D", desc: "Rising" },
];

const CUSTOM_KEY = "bloxtier_custom_games_v1";
let allGames = [];
let customPlaceIds = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
let activeView = "tier";
let activeGenre = "All";
let sortBy = "playing";
let searchQuery = "";
let barChart, donutChart, genreChart;

function fmtCompact(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace(/\.00$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(Math.round(n || 0));
}

function getInitials(name) {
  return (name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase();
}

function assignTiers(sorted) {
  const n = sorted.length;
  return sorted.map((g, i) => {
    const pct = n <= 1 ? 0 : i / n;
    let tier = "D";
    if (pct < 0.16) tier = "S";
    else if (pct < 0.36) tier = "A";
    else if (pct < 0.60) tier = "B";
    else if (pct < 0.82) tier = "C";
    return { ...g, rank: i + 1, tier };
  });
}

function getFilteredSorted() {
  let list = allGames.filter((g) => {
    const matchGenre = activeGenre === "All" || g.genre === activeGenre;
    const matchSearch = !searchQuery || g.name.toLowerCase().includes(searchQuery);
    return matchGenre && matchSearch;
  });
  list.sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));
  return assignTiers(list);
}

function setBadge(mode, text) {
  const el = document.getElementById("dataBadge");
  el.className = "status-pill " + (mode === "live" ? "status-live" : "status-demo");
  el.innerHTML = `<span class="dot"></span> ${text}`;
}

function renderKPIs(list) {
  const totalOnline = list.reduce((s, g) => s + (g.playing || 0), 0);
  const totalVisits = list.reduce((s, g) => s + (g.visits || 0), 0);
  document.getElementById("kpiGames").textContent = list.length;
  document.getElementById("kpiPlaying").textContent = fmtCompact(totalOnline);
  document.getElementById("kpiVisits").textContent = fmtCompact(totalVisits);
  document.getElementById("kpiTop").textContent = list[0] ? list[0].name : "—";
}

function renderGenreBar() {
  const genres = ["All", ...new Set(allGames.map((g) => g.genre))];
  const bar = document.getElementById("genreBar");
  bar.innerHTML = "";
  genres.forEach((genre) => {
    const btn = document.createElement("button");
    btn.className = "genre-pill" + (genre === activeGenre ? " active" : "");
    btn.textContent = genre;
    btn.onclick = () => {
      activeGenre = genre;
      renderAll();
    };
    bar.appendChild(btn);
  });
}

function metricText(g) {
  if (sortBy === "visits") return { cls: "game-stat visits", txt: `${fmtCompact(g.visits)} visits` };
  if (sortBy === "likeRatio") return { cls: "game-stat likes", txt: `${g.likeRatio || 0}% liked` };
  return { cls: "game-stat", txt: `${fmtCompact(g.playing)} online` };
}

function iconMarkup(g, cls) {
  if (g.iconUrl) {
    return `<img class="${cls}" src="${g.iconUrl}" alt="${g.name}" loading="lazy" />`;
  }
  return `<div class="${cls}" style="background:${g.color || "#334155"}">${getInitials(g.name)}</div>`;
}

function renderTierList(list) {
  const wrap = document.getElementById("tierContainer");
  wrap.innerHTML = "";
  TIERS.forEach(({ key, desc }) => {
    const group = list.filter((g) => g.tier === key);
    const row = document.createElement("div");
    row.className = "tier-row";
    row.innerHTML = `
      <div class="tier-label tier-${key}">
        <div>
          <div class="tier-letter">${key}</div>
          <div class="tier-desc">${desc}</div>
        </div>
      </div>
      <div class="tier-games"></div>
    `;
    const body = row.querySelector(".tier-games");
    if (!group.length) {
      body.innerHTML = `<div class="tier-empty">No games in this tier for current filter.</div>`;
    } else {
      group.forEach((g) => {
        const m = metricText(g);
        const card = document.createElement("a");
        card.className = "game-card";
        card.href = `https://www.roblox.com/games/${g.rootPlaceId}`;
        card.target = "_blank";
        card.rel = "noopener noreferrer";
        card.innerHTML = `
          ${iconMarkup(g, "game-icon")}
          <div class="game-info">
            <div class="game-name" title="${g.name}">#${g.rank} ${g.name}</div>
            <div class="game-meta">${g.genre} • ${g.likeRatio || 0}% 👍</div>
            <div class="${m.cls}">${m.txt}</div>
          </div>
        `;
        body.appendChild(card);
      });
    }
    wrap.appendChild(row);
  });
}

function renderTable(list) {
  const tb = document.getElementById("tableBody");
  tb.innerHTML = "";
  list.forEach((g) => {
    const tr = document.createElement("tr");
    const isCustom = customPlaceIds.includes(Number(g.rootPlaceId));
    tr.innerHTML = `
      <td><strong>${g.rank}</strong></td>
      <td><span class="tier-chip tier-${g.tier}">${g.tier}</span></td>
      <td><div class="table-game">${iconMarkup(g, "table-icon")}<span>${g.name}</span></div></td>
      <td>${g.genre}</td>
      <td class="num" style="color:var(--cyan);font-weight:700">${fmtCompact(g.playing)}</td>
      <td class="num" style="color:var(--gold);font-weight:600">${fmtCompact(g.visits)}</td>
      <td class="num" style="color:var(--green);font-weight:700">${g.likeRatio || 0}%</td>
      <td class="num">
        <a class="btn-play" href="https://www.roblox.com/games/${g.rootPlaceId}" target="_blank" rel="noopener noreferrer">Play</a>
        ${isCustom ? `<button class="remove-btn" data-id="${g.rootPlaceId}">Remove</button>` : ""}
      </td>
    `;
    const rm = tr.querySelector(".remove-btn");
    if (rm) {
      rm.onclick = () => removeCustomGame(Number(rm.dataset.id));
    }
    tb.appendChild(tr);
  });
}

function renderCharts(list) {
  if (typeof Chart === "undefined") return;
  const top = list.slice(0, 10);
  const labels = top.map((g) => g.name);
  const values = top.map((g) => g[sortBy] || 0);
  const palette = ["#ff4d6d", "#ff9e00", "#facc15", "#4ade80", "#38bdf8", "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#64748b"];

  const metricLabel =
    sortBy === "visits" ? "Total Visits (Players Joined)" :
    sortBy === "likeRatio" ? "Like Ratio (%)" : "Players Online (Live)";
  document.getElementById("barChartTitle").textContent = `Top Games by ${metricLabel}`;

  if (barChart) barChart.destroy();
  barChart = new Chart(document.getElementById("barChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: metricLabel,
        data: values,
        backgroundColor: palette,
        borderRadius: 8,
      }],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          ticks: { color: "#98a4c8", callback: (v) => sortBy === "likeRatio" ? v + "%" : fmtCompact(v) },
          grid: { color: "rgba(148,173,255,0.1)" },
        },
        y: { ticks: { color: "#eef2ff", font: { weight: "600" } }, grid: { display: false } },
      },
    },
  });

  // Donut: Share of Active Players
  const onlineSorted = [...list].sort((a, b) => (b.playing || 0) - (a.playing || 0));
  const top6 = onlineSorted.slice(0, 6);
  const otherSum = onlineSorted.slice(6).reduce((s, g) => s + (g.playing || 0), 0);
  const donutLabels = top6.map((g) => g.name).concat(otherSum > 0 ? ["Others"] : []);
  const donutData = top6.map((g) => g.playing || 0).concat(otherSum > 0 ? [otherSum] : []);

  if (donutChart) donutChart.destroy();
  donutChart = new Chart(document.getElementById("donutChart"), {
    type: "doughnut",
    data: {
      labels: donutLabels,
      datasets: [{ data: donutData, backgroundColor: palette, borderColor: "#0b0e18", borderWidth: 2 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { color: "#cbd5e1", boxWidth: 12 } } },
    },
  });

  // Genre Visits Bar
  const genreTotals = {};
  list.forEach((g) => {
    genreTotals[g.genre] = (genreTotals[g.genre] || 0) + (g.visits || 0);
  });
  if (genreChart) genreChart.destroy();
  genreChart = new Chart(document.getElementById("genreChart"), {
    type: "bar",
    data: {
      labels: Object.keys(genreTotals),
      datasets: [{
        label: "Total Visits",
        data: Object.values(genreTotals),
        backgroundColor: "rgba(56, 189, 248, 0.78)",
        borderRadius: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#eef2ff" }, grid: { display: false } },
        y: { ticks: { color: "#98a4c8", callback: (v) => fmtCompact(v) }, grid: { color: "rgba(148,173,255,0.1)" } },
      },
    },
  });
}

function renderAll() {
  const list = getFilteredSorted();
  renderKPIs(list);
  renderGenreBar();
  renderTierList(list);
  renderTable(list);
  if (activeView === "charts") renderCharts(list);
}

async function fetchGames() {
  setBadge("loading", "Fetching live…");
  try {
    const extra = customPlaceIds.length ? `?extra=${customPlaceIds.join(",")}` : "";
    const res = await fetch(`/api/games${extra}`);
    if (!res.ok) throw new Error("API status " + res.status);
    const data = await res.json();
    if (!Array.isArray(data.games) || !data.games.length) throw new Error("Empty API response");
    allGames = data.games;
    setBadge(data.source === "live" ? "live" : "demo", data.source === "live" ? "LIVE Roblox API" : "Cached Snapshot");
    document.getElementById("lastUpdated").textContent = "Updated: " + new Date(data.updatedAt || Date.now()).toLocaleTimeString();
  } catch (err) {
    // Graceful fallback when previewing locally via file://
    allGames = FALLBACK_GAMES.slice();
    setBadge("demo", "Demo Preview (Deploy for Live)");
    document.getElementById("lastUpdated").textContent = "Using sample data (Vercel runs /api/games live)";
  }
  renderAll();
}

function removeCustomGame(placeId) {
  customPlaceIds = customPlaceIds.filter((id) => id !== placeId);
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(customPlaceIds));
  allGames = allGames.filter((g) => Number(g.rootPlaceId) !== placeId);
  renderAll();
}

// Wire controls
document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach((t) => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");
    activeView = tab.dataset.view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById("view-" + activeView).classList.add("active");
    renderAll();
  };
});

document.getElementById("sortSelect").onchange = (e) => {
  sortBy = e.target.value;
  renderAll();
};

document.getElementById("searchInput").oninput = (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderAll();
};

document.getElementById("refreshBtn").onclick = fetchGames;

document.getElementById("lookupForm").onsubmit = async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById("lookupStatus");
  const placeId = document.getElementById("placeIdInput").value.trim().replace(/\D/g, "");
  statusEl.className = "lookup-status";
  if (!placeId) {
    statusEl.className = "lookup-status error";
    statusEl.textContent = "Enter a valid numeric Roblox Place ID.";
    return;
  }
  statusEl.textContent = "Looking up live game stats…";
  try {
    const res = await fetch(`/api/lookup?placeId=${encodeURIComponent(placeId)}`);
    const data = await res.json();
    if (!res.ok || !data.game) throw new Error(data.error || "Could not find game");
    const exists = allGames.some((g) => Number(g.rootPlaceId) === Number(data.game.rootPlaceId));
    if (!exists) {
      allGames.push(data.game);
      if (!customPlaceIds.includes(Number(data.game.rootPlaceId))) {
        customPlaceIds.push(Number(data.game.rootPlaceId));
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(customPlaceIds));
      }
      statusEl.textContent = `Added "${data.game.name}" (${fmtCompact(data.game.playing)} online)!`;
    } else {
      statusEl.textContent = `"${data.game.name}" is already on the chart.`;
    }
    document.getElementById("placeIdInput").value = "";
    renderAll();
  } catch (err) {
    statusEl.className = "lookup-status error";
    statusEl.textContent = `Lookup requires deployed Vercel backend (/api/lookup). (${err.message})`;
  }
};

// Boot
fetchGames();

