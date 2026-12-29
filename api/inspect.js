// Vercel Serverless Backend: GET /api/inspect?placeId=2753915549
// Fetches live Roblox game info, screenshots, votes, badges + extracts promo codes & updates + generates AI How-to-Play guide (if GEMINI_API_KEY is set).

const ROBLOX_HEADERS = {
  "Accept": "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; BloxGuide/1.0)",
};

async function safeFetchJson(url, timeoutMs = 5500) {
  try {
    const res = await fetch(url, {
      headers: ROBLOX_HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch (err) {
    return { ok: false, status: err?.name === "TimeoutError" ? "timeout" : "err", data: null };
  }
}

async function safeJson(url, timeoutMs = 5500) {
  const r = await safeFetchJson(url, timeoutMs);
  return r.ok ? r.data : null;
}

async function fetchGamePasses(uid) {
  const debug = [];
  const rawPasses = [];

  // Primary: modern apis.roblox.com endpoint
  let pageToken = "";
  let primaryOk = false;
  for (let page = 0; page < 2; page++) {
    const tokenPart = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
    const r = await safeFetchJson(
      `https://apis.roblox.com/game-passes/v1/universes/${uid}/game-passes?passView=Full&pageSize=100${tokenPart}`,
      4500
    );
    if (!r.ok) {
      debug.push(`v1:${r.status}`);
      break;
    }
    primaryOk = true;
    const batch = Array.isArray(r.data?.gamePasses) ? r.data.gamePasses : [];
    rawPasses.push(...batch);
    debug.push(`v1:200(${batch.length})`);
    if (!r.data?.nextPageToken) break;
    pageToken = r.data.nextPageToken;
  }

  // Fallback: legacy games.roblox.com endpoint (if primary failed or returned empty)
  if (!primaryOk || !rawPasses.length) {
    const r2 = await safeFetchJson(
      `https://games.roblox.com/v1/games/${uid}/game-passes?limit=100&sortOrder=Asc`,
      4500
    );
    if (r2.ok && Array.isArray(r2.data?.data)) {
      rawPasses.push(...r2.data.data);
      debug.push(`legacy:200(${r2.data.data.length})`);
    } else {
      debug.push(`legacy:${r2.status}`);
    }
  }

  if (!rawPasses.length) return { gamePasses: [], debug: debug.join(", ") };

  // Deduplicate by id
  const byId = new Map();
  for (const p of rawPasses) {
    const id = Number(p?.id);
    if (!id || byId.has(id)) continue;
    byId.set(id, p);
  }
  const unique = Array.from(byId.values());

  // Fetch game pass icons in chunks of 50
  const iconMap = new Map();
  const chunks = [];
  for (let i = 0; i < unique.length; i += 50) {
    chunks.push(unique.slice(i, i + 50));
  }
  await Promise.all(
    chunks.map(async (chunk) => {
      const ids = chunk.map((p) => p.id).join(",");
      const iconJson = await safeJson(
        `https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${ids}&size=150x150&format=Png&isCircular=false`,
        4000
      );
      for (const item of iconJson?.data || []) {
        if (item?.imageUrl) iconMap.set(Number(item.targetId), item.imageUrl);
      }
    })
  );

  const gamePasses = unique
    .map((p) => {
      const hasPrice = typeof p.price === "number" && Number.isFinite(p.price) && p.price >= 0;
      return {
        id: Number(p.id),
        name: String(p.displayName || p.name || "Game Pass"),
        description: String(p.description || "").trim(),
        price: hasPrice ? p.price : null,
        isForSale: hasPrice,
        iconUrl: iconMap.get(Number(p.id)) || null,
        url: `https://www.roblox.com/game-pass/${Number(p.id)}`,
      };
    })
    .sort((a, b) => {
      if (a.isForSale !== b.isForSale) return a.isForSale ? -1 : 1;
      if (a.isForSale && b.isForSale && a.price !== b.price) return a.price - b.price;
      return a.name.localeCompare(b.name);
    });

  return { gamePasses, debug: debug.join(", ") };
}

// Smart regex parser for promo codes & latest update notes in developer descriptions
function extractCodesAndUpdates(description) {
  const desc = String(description || "");
  const lines = desc.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const codes = [];
  const seenCodes = new Set();
  const codeWordRegex = /\b(?:code|use code|promo code|redeem)\s*[:\-–]?\s*["'`]?([A-Za-z0-9_!]{3,24})["'`]?/gi;

  for (const line of lines) {
    let m;
    while ((m = codeWordRegex.exec(line)) !== null) {
      const raw = m[1];
      const upper = raw.toUpperCase();
      // Skip common non-code English words
      const ignore = new Set(["FOR", "THE", "AND", "NEW", "FREE", "HERE", "BELOW", "GAME", "LIKE", "LIKES", "MORE", "IS", "IN", "AT", "ON", "TO", "OF", "WITH", "SOON", "NEXT", "UPDATE", "CODES", "REWARDS", "REWARD", "THIS", "YOUR"]);
      if (!ignore.has(upper) && !seenCodes.has(upper)) {
        seenCodes.add(upper);
        codes.push({ code: raw, note: "From official description" });
      }
    }
  }

  // Extract update lines (e.g. "UPDATE 12", "[UPD]", "NEW!", "v1.4", patch bullets)
  const updates = [];
  const updateTrigger = /(update|upd\b|patch|changelog|new\s*[:!-]|added\b|v\d+\.\d+)/i;
  for (let i = 0; i < lines.length && updates.length < 6; i++) {
    const ln = lines[i];
    if (updateTrigger.test(ln) && ln.length <= 160 && !/^https?:/i.test(ln)) {
      updates.push(ln.replace(/^[•\-*–\s]+/, ""));
    }
  }

  return { codes: codes.slice(0, 8), updates };
}

function buildFallbackGuide(game, badges) {
  const rawDesc = (game.description || "").replace(/\s+/g, " ").trim();
  const shortSummary = rawDesc
    ? rawDesc.slice(0, 260) + (rawDesc.length > 260 ? "…" : "")
    : `${game.name} is a ${game.genre || "Roblox"} experience created by ${game.creatorName}. Currently ${game.playing.toLocaleString()} players are online with ${game.visits.toLocaleString()} total visits.`;

  const steps = [
    `Click "Play on Roblox" above to join ${game.name} (up to ${game.maxPlayers || "standard"} players per server).`,
    `Read the in-game tutorial or objective UI on spawn to learn controls and core goals.`,
    badges.length
      ? `Start unlocking early badges like "${badges[0].name}" to track your progress.`
      : `Explore the main area and interact with NPCs, shops, or buttons to progress.`,
    `Play with friends or check the Codes & Updates box for official rewards and patch notes.`,
  ];

  const tips = [
    game.likeRatio >= 90
      ? `Community favorite (${game.likeRatio}% liked) — worth saving to Favorites!`
      : `Check likes (${game.likeRatio}%) and recent update date (${game.updated?.slice(0, 10) || "recent"}) to see active updates.`,
    `Click "☆ Save" at the top right to bookmark ${game.name} in your Favorites bar.`,
    `Add a free GEMINI_API_KEY in Vercel → Settings → Environment Variables to unlock full AI-written How-to-Play guides!`,
  ];

  return {
    source: "fallback",
    summary: shortSummary,
    howToPlay: steps,
    tips,
    bestFor: `${game.genre || "Roblox"} fans looking for an active experience (${game.playing.toLocaleString()} online right now).`,
  };
}

const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-flash-latest",
];

function extractGeminiText(json) {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((p) => !p?.thought && typeof p?.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
}

async function generateGeminiGuide(game, badges) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;

  const badgeNames = badges.slice(0, 10).map((b) => b.name).join(", ");
  const prompt = `You are a helpful Roblox game guide writer. Write a clear, concise, beginner-friendly guide for the following Roblox game. Return ONLY valid JSON with these exact keys:
{
  "summary": "2-3 crisp sentences explaining what the game is about.",
  "howToPlay": ["4-5 clear step-by-step instructions on how to play and progress"],
  "tips": ["3-4 useful beginner tips based on the game"],
  "bestFor": "1 short sentence describing who will enjoy this game",
  "codes": [{"code": "EXACTCODE", "note": "short reward note if stated"}],
  "updates": ["up to 4 short latest update highlights found in description"]
}
Only include promo codes that appear verbatim in the description. Never invent codes.

Game Data:
- Name: ${game.name}
- Genre: ${game.genre}
- Creator: ${game.creatorName}
- Players Online: ${game.playing}
- Total Visits: ${game.visits}
- Like Ratio: ${game.likeRatio}%
- Description: ${(game.description || "").slice(0, 1800)}
- Sample Badges: ${badgeNames || "None listed"}`;

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: AbortSignal.timeout(5500),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.35,
              maxOutputTokens: 1500,
            },
          }),
        }
      );
      if (!res.ok) {
        if (res.status === 404 || res.status === 429 || res.status === 503) continue;
        return null;
      }
      const json = await res.json();
      const text = extractGeminiText(json);
      if (!text) continue;
      const parsed = JSON.parse(text);
      if (!parsed?.summary || !Array.isArray(parsed?.howToPlay)) continue;
      return {
        source: "gemini",
        model,
        summary: String(parsed.summary),
        howToPlay: parsed.howToPlay.slice(0, 6).map(String),
        tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 5).map(String) : [],
        bestFor: parsed.bestFor ? String(parsed.bestFor) : "",
        codes: Array.isArray(parsed.codes) ? parsed.codes.slice(0, 8) : null,
        updates: Array.isArray(parsed.updates) ? parsed.updates.slice(0, 6).map(String) : null,
      };
    } catch {
      continue;
    }
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");

  const placeId = String(req.query?.placeId || "").trim().replace(/\D/g, "");
  if (!placeId) {
    return res.status(400).json({ error: "Missing valid numeric placeId." });
  }

  try {
    const uJson = await safeJson(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    const uid = uJson?.universeId;
    if (!uid) {
      return res.status(404).json({ error: `Could not find a Roblox game for Place ID ${placeId}.` });
    }

    const [gamesJson, votesJson, iconsJson, thumbsJson, badgeRes, passResult] = await Promise.all([
      safeJson(`https://games.roblox.com/v1/games?universeIds=${uid}`),
      safeJson(`https://games.roblox.com/v1/games/votes?universeIds=${uid}`),
      safeJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uid}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`),
      safeJson(`https://thumbnails.roblox.com/v1/games/multiget/universes?universeIds=${uid}&countPerUniverse=5&defaults=true&size=768x432&format=Png&isCircular=false`),
      safeFetchJson(`https://badges.roblox.com/v1/universes/${uid}/badges?limit=25&sortOrder=Asc`, 5000),
      fetchGamePasses(uid),
    ]);
    const gamePasses = passResult?.gamePasses || [];
    const gamePassDebug = passResult?.debug || "";

    let badgesJson = badgeRes.ok ? badgeRes.data : null;
    let badgeDebug = badgeRes.ok ? `asc:200(${badgesJson?.data?.length || 0})` : `asc:${badgeRes.status}`;
    if (!badgesJson?.data?.length) {
      const badgeRes2 = await safeFetchJson(`https://badges.roblox.com/v1/universes/${uid}/badges?limit=25&sortOrder=Desc`, 4500);
      if (badgeRes2.ok && badgeRes2.data?.data?.length) {
        badgesJson = badgeRes2.data;
        badgeDebug += `, desc:200(${badgesJson.data.length})`;
      } else {
        badgeDebug += `, desc:${badgeRes2.status}`;
      }
    }

    const gData = gamesJson?.data?.[0];
    if (!gData) {
      return res.status(404).json({ error: "Roblox returned no game data for this ID." });
    }

    const vData = votesJson?.data?.[0] || {};
    const up = vData.upVotes || 0;
    const down = vData.downVotes || 0;
    const totalVotes = up + down;
    const likeRatio = totalVotes > 0 ? Math.round((up / totalVotes) * 100) : 0;

    const iconUrl = iconsJson?.data?.[0]?.imageUrl || null;
    const rawThumbs = thumbsJson?.data?.[0]?.thumbnails || [];
    const thumbnails = rawThumbs.map((t) => t.imageUrl).filter(Boolean);

    const rawBadges = badgesJson?.data || [];
    let badgeIconMap = new Map();
    if (rawBadges.length) {
      const bIds = rawBadges.map((b) => b.id).join(",");
      const bIconJson = await safeJson(`https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${bIds}&size=150x150&format=Png&isCircular=false`);
      for (const item of bIconJson?.data || []) {
        badgeIconMap.set(Number(item.targetId), item.imageUrl);
      }
    }

    const badges = rawBadges.map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description || "",
      winRate: b.statistics?.winRatePercentage ?? null,
      iconUrl: badgeIconMap.get(Number(b.id)) || null,
    }));

    const game = {
      universeId: Number(uid),
      rootPlaceId: Number(gData.rootPlaceId || placeId),
      name: gData.name,
      description: gData.description || "",
      genre: gData.genre || "All",
      creatorName: gData.creator?.name || "Unknown",
      creatorVerified: gData.creator?.hasVerifiedBadge === true,
      playing: gData.playing || 0,
      visits: gData.visits || 0,
      favorites: gData.favoritedCount || 0,
      maxPlayers: gData.maxPlayers || 0,
      upVotes: up,
      downVotes: down,
      likeRatio,
      created: gData.created || null,
      updated: gData.updated || null,
      iconUrl,
    };

    const parsed = extractCodesAndUpdates(game.description);
    const geminiGuide = await generateGeminiGuide(game, badges);
    const guide = geminiGuide || buildFallbackGuide(game, badges);

    const codes = (geminiGuide?.codes && geminiGuide.codes.length) ? geminiGuide.codes : parsed.codes;
    const updates = (geminiGuide?.updates && geminiGuide.updates.length) ? geminiGuide.updates : parsed.updates;

    return res.status(200).json({ game, thumbnails, badges, badgeDebug, gamePasses, gamePassDebug, guide, codes, updates });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected server error." });
  }
}
