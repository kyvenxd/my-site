// Vercel Serverless Backend: GET /api/inspect?placeId=2753915549
// Fetches live Roblox game info, screenshots, votes, badges + generates a How-to-Play guide using Google Gemini (if GEMINI_API_KEY is set).

async function safeJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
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
    `Play with friends or check the description for official codes, updates, and controls.`,
  ];

  const tips = [
    game.likeRatio >= 90
      ? `Community favorite (${game.likeRatio}% liked) — worth bookmarking!`
      : `Check likes (${game.likeRatio}%) and recent update date (${game.updated?.slice(0, 10) || "recent"}) to see active updates.`,
    `Use Favoriting on Roblox so you get notified when ${game.creatorName} pushes new updates.`,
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

async function generateGeminiGuide(game, badges) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const badgeNames = badges.slice(0, 10).map((b) => b.name).join(", ");
  const prompt = `You are a helpful Roblox game guide writer. Write a clear, concise, beginner-friendly guide for the following Roblox game. Return ONLY valid JSON with these exact keys:
{
  "summary": "2-3 crisp sentences explaining what the game is about.",
  "howToPlay": ["4-5 clear step-by-step instructions on how to play and progress"],
  "tips": ["3-4 useful beginner tips based on the game"],
  "bestFor": "1 short sentence describing who will enjoy this game"
}

Game Data:
- Name: ${game.name}
- Genre: ${game.genre}
- Creator: ${game.creatorName}
- Players Online: ${game.playing}
- Total Visits: ${game.visits}
- Like Ratio: ${game.likeRatio}%
- Description: ${(game.description || "").slice(0, 1400)}
- Sample Badges: ${badgeNames || "None listed"}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    if (!parsed?.summary || !Array.isArray(parsed?.howToPlay)) return null;
    return {
      source: "gemini",
      summary: String(parsed.summary),
      howToPlay: parsed.howToPlay.slice(0, 6).map(String),
      tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 5).map(String) : [],
      bestFor: parsed.bestFor ? String(parsed.bestFor) : "",
    };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");

  const placeId = String(req.query?.placeId || "").trim().replace(/\D/g, "");
  if (!placeId) {
    return res.status(400).json({ error: "Missing valid numeric placeId." });
  }

  try {
    // 1. Place ID -> Universe ID
    const uJson = await safeJson(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    const uid = uJson?.universeId;
    if (!uid) {
      return res.status(404).json({ error: `Could not find a Roblox game for Place ID ${placeId}.` });
    }

    // 2. Fetch live Roblox details, votes, icons, HD banners & badges in parallel
    const [gamesJson, votesJson, iconsJson, thumbsJson, badgesJson] = await Promise.all([
      safeJson(`https://games.roblox.com/v1/games?universeIds=${uid}`),
      safeJson(`https://games.roblox.com/v1/games/votes?universeIds=${uid}`),
      safeJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uid}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`),
      safeJson(`https://thumbnails.roblox.com/v1/games/multiget/universes?universeIds=${uid}&countPerUniverse=5&defaults=true&size=768x432&format=Png&isCircular=false`),
      safeJson(`https://badges.roblox.com/v1/universes/${uid}/badges?limit=12&sortOrder=Asc`),
    ]);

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

    // Fetch badge icon thumbnails in one batch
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

    // 3. Generate AI "How to Play" guide using Gemini (or clean fallback if no key)
    const guide = (await generateGeminiGuide(game, badges)) || buildFallbackGuide(game, badges);

    return res.status(200).json({ game, thumbnails, badges, guide });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected server error." });
  }
}
