// Vercel Serverless Backend: GET /api/games
// Pulls real live player counts (playing), total visits, likes & icons from Roblox public APIs.

const DEFAULT_GAMES = [
  { name: "Brookhaven RP", rootPlaceId: 4924922222, universeId: 1686885941, genre: "Social" },
  { name: "Blox Fruits", rootPlaceId: 2753915549, universeId: 994732206, genre: "RPG" },
  { name: "Grow a Garden", rootPlaceId: 126884695634066, universeId: null, genre: "Simulator" },
  { name: "Dress To Impress", rootPlaceId: 15101393044, universeId: null, genre: "Social" },
  { name: "RIVALS", rootPlaceId: 17625359962, universeId: null, genre: "Action" },
  { name: "Murder Mystery 2", rootPlaceId: 142823291, universeId: 66654135, genre: "Survival" },
  { name: "Adopt Me!", rootPlaceId: 920587237, universeId: 383310974, genre: "Social" },
  { name: "Pet Simulator 99", rootPlaceId: 8737899170, universeId: null, genre: "Simulator" },
  { name: "DOORS", rootPlaceId: 6516141723, universeId: null, genre: "Horror" },
  { name: "BedWars", rootPlaceId: 6872265039, universeId: null, genre: "Action" },
  { name: "Tower of Hell", rootPlaceId: 1962086868, universeId: null, genre: "Obby" },
  { name: "Welcome to Bloxburg", rootPlaceId: 185655149, universeId: null, genre: "Social" },
  { name: "Jailbreak", rootPlaceId: 606849621, universeId: null, genre: "Action" },
  { name: "Natural Disaster Survival", rootPlaceId: 189707, universeId: null, genre: "Survival" },
  { name: "Arsenal", rootPlaceId: 286090429, universeId: null, genre: "Action" },
];

const universeCache = new Map();

async function resolveUniverseId(placeId) {
  if (universeCache.has(placeId)) return universeCache.get(placeId);
  try {
    const res = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.universeId) {
      universeCache.set(placeId, data.universeId);
      return data.universeId;
    }
  } catch {}
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");

  try {
    // Allow optional extra user-added Place IDs (?extra=123,456)
    const extraRaw = String(req.query?.extra || "");
    const extraIds = extraRaw
      .split(",")
      .map((s) => s.trim().replace(/\D/g, ""))
      .filter(Boolean)
      .slice(0, 10)
      .map((id) => Number(id));

    const tracked = DEFAULT_GAMES.map((g) => ({ ...g }));
    for (const pid of extraIds) {
      if (!tracked.some((g) => Number(g.rootPlaceId) === pid)) {
        tracked.push({ name: `Place ${pid}`, rootPlaceId: pid, universeId: null, genre: "Custom" });
      }
    }

    // Resolve any missing Universe IDs in parallel
    await Promise.all(
      tracked.map(async (g) => {
        if (!g.universeId) {
          g.universeId = await resolveUniverseId(g.rootPlaceId);
        }
      })
    );

    const universeIds = [...new Set(tracked.map((g) => g.universeId).filter(Boolean))];
    if (!universeIds.length) throw new Error("No universe IDs resolved");

    const idsParam = universeIds.join(",");
    const [gamesRes, votesRes, iconsRes] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${idsParam}`),
      fetch(`https://games.roblox.com/v1/games/votes?universeIds=${idsParam}`),
      fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${idsParam}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`),
    ]);

    const gamesJson = gamesRes.ok ? await gamesRes.json() : { data: [] };
    const votesJson = votesRes.ok ? await votesRes.json() : { data: [] };
    const iconsJson = iconsRes.ok ? await iconsRes.json() : { data: [] };

    const metaMap = new Map(tracked.map((g) => [Number(g.universeId), g]));
    const votesMap = new Map((votesJson.data || []).map((v) => [Number(v.id), v]));
    const iconsMap = new Map((iconsJson.data || []).map((i) => [Number(i.targetId), i.imageUrl]));

    const games = (gamesJson.data || []).map((g) => {
      const uid = Number(g.id);
      const meta = metaMap.get(uid) || {};
      const v = votesMap.get(uid) || {};
      const up = v.upVotes || 0;
      const down = v.downVotes || 0;
      const totalVotes = up + down;
      const likeRatio = totalVotes > 0 ? Math.round((up / totalVotes) * 100) : 0;

      return {
        universeId: uid,
        rootPlaceId: g.rootPlaceId || meta.rootPlaceId,
        name: g.name || meta.name,
        genre: meta.genre && meta.genre !== "Custom" ? meta.genre : (g.genre || "Other"),
        playing: g.playing || 0,
        visits: g.visits || 0,
        favorites: g.favoritedCount || 0,
        likeRatio,
        iconUrl: iconsMap.get(uid) || null,
      };
    });

    games.sort((a, b) => b.playing - a.playing);
    return res.status(200).json({ source: "live", updatedAt: Date.now(), games });
  } catch (err) {
    return res.status(500).json({ source: "error", error: err.message, games: [] });
  }
}

