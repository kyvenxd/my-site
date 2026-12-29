// Vercel Serverless Backend: GET /api/search?q=doors
// Searches Roblox experiences by name via Roblox Omni-Search API and enriches with live creator names, icons & player counts.

import crypto from "node:crypto";

async function safeJson(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mozilla/5.0 BloxGuide/2.0" },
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
      creatorName: item.creatorName || item.creator?.name || null,
      creatorVerified: item.creatorHasVerifiedBadge === true || item.creator?.hasVerifiedBadge === true,
      playing: Number(item.playerCount || 0),
      likeRatio,
    });
  };

  for (const group of data?.searchResults || []) {
    if (group?.contentGroupType === "Game" || Array.isArray(group?.contents)) {
      for (const item of group.contents || []) {
        if (item?.universeId && item?.rootPlaceId) push(item);
      }
    }
  }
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

    // Fetch live icons + exact game details (including creator.name & hasVerifiedBadge!)
    const uids = results.map((g) => g.universeId).join(",");
    const [iconsJson, gamesJson, votesJson] = await Promise.all([
      safeJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uids}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`),
      safeJson(`https://games.roblox.com/v1/games?universeIds=${uids}`),
      safeJson(`https://games.roblox.com/v1/games/votes?universeIds=${uids}`),
    ]);

    const iconMap = new Map((iconsJson?.data || []).map((i) => [Number(i.targetId), i.imageUrl]));
    const liveMap = new Map((gamesJson?.data || []).map((g) => [Number(g.id), g]));
    const voteMap = new Map((votesJson?.data || []).map((v) => [Number(v.id), v]));

    results = results.map((g) => {
      const live = liveMap.get(g.universeId);
      const v = voteMap.get(g.universeId);
      const up = v?.upVotes || 0;
      const down = v?.downVotes || 0;
      const likeRatio = up + down > 0 ? Math.round((up / (up + down)) * 100) : g.likeRatio;

      return {
        ...g,
        name: live?.name || g.name,
        creatorName: live?.creator?.name || g.creatorName || "Roblox Creator",
        creatorVerified: live?.creator?.hasVerifiedBadge === true || g.creatorVerified,
        playing: live ? (live.playing || g.playing) : g.playing,
        visits: live ? (live.visits || 0) : 0,
        genre: live?.genre && live.genre !== "All" ? live.genre : "Experience",
        likeRatio,
        iconUrl: iconMap.get(g.universeId) || null,
      };
    });

    return res.status(200).json({ query: q, results });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Search failed." });
  }
}
