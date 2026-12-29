// Vercel Serverless Backend: GET /api/search?q=doors
// Searches Roblox experiences by game name via Roblox Omni-Search API and returns live icons + stats.

import crypto from "node:crypto";

async function safeJson(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mozilla/5.0 BloxGuide/1.0" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function extractGamesFromOmni(data) {
  const out = [];
  const seen = new Set();
  const push = (item) => {
    const uid = Number(item?.universeId);
    const pid = Number(item?.rootPlaceId);
    if (!uid || !pid || seen.has(uid)) return;
    seen.add(uid);
    const up = Number(item.totalUpVotes || 0);
    const down = Number(item.totalDownVotes || 0);
    const likeRatio = up + down > 0 ? Math.round((up / (up + down)) * 100) : 0;
    out.push({
      universeId: uid,
      rootPlaceId: pid,
      name: item.name || "Untitled Game",
      creatorName: item.creatorName || "Unknown",
      playing: Number(item.playerCount || 0),
      likeRatio,
    });
  };

  // Newer Roblox shape: searchResults[].contents[]
  for (const group of data?.searchResults || []) {
    if (group?.contentGroupType === "Game" || Array.isArray(group?.contents)) {
      for (const item of group.contents || []) {
        if (item?.universeId && item?.rootPlaceId) push(item);
      }
    }
  }
  // Alternate Roblox shape: combinedRows[].recommendationList[]
  for (const row of data?.combinedRows || []) {
    for (const item of row?.recommendationList || []) {
      if (item?.universeId && item?.rootPlaceId) push(item);
    }
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");

  const q = String(req.query?.q || "").trim();
  if (q.length < 2) {
    return res.status(400).json({ error: "Type at least 2 characters to search." });
  }

  try {
    const sessionId = crypto.randomUUID();
    const omniUrl = `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&sessionId=${sessionId}&pageType=all`;
    const omniData = await safeJson(omniUrl);
    let results = extractGamesFromOmni(omniData).slice(0, 12);

    if (!results.length) {
      return res.status(200).json({ query: q, results: [] });
    }

    // Fetch live icons + exact active counts in parallel
    const uids = results.map((g) => g.universeId).join(",");
    const [iconsJson, gamesJson] = await Promise.all([
      safeJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uids}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`),
      safeJson(`https://games.roblox.com/v1/games?universeIds=${uids}`),
    ]);

    const iconMap = new Map((iconsJson?.data || []).map((i) => [Number(i.targetId), i.imageUrl]));
    const liveMap = new Map((gamesJson?.data || []).map((g) => [Number(g.id), g]));

    results = results.map((g) => {
      const live = liveMap.get(g.universeId);
      return {
        ...g,
        playing: live ? (live.playing || g.playing) : g.playing,
        visits: live ? (live.visits || 0) : 0,
        genre: live?.genre || "All",
        iconUrl: iconMap.get(g.universeId) || null,
      };
    });

    return res.status(200).json({ query: q, results });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Search failed." });
  }
}

