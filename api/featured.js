// Vercel Serverless Backend: GET /api/featured
// Returns live HD thumbnails, game icons & active player counts for the 6 Featured Experiences cards.

const FEATURED = [
  { placeId: 2753915549, universeId: 994732206, name: "Blox Fruits", tag: "RPG", desc: "Sailing, Devil Fruits, bosses & PvP seas." },
  { placeId: 4924922222, universeId: 1686885941, name: "Brookhaven RP", tag: "Social", desc: "Open roleplay town with houses & vehicles." },
  { placeId: 6516141723, universeId: null, name: "DOORS", tag: "Horror", desc: "Survive 100 haunted rooms & unique entities." },
  { placeId: 17625359962, universeId: null, name: "RIVALS", tag: "Action", desc: "Fast 1v1 to 5v5 arena FPS duels." },
  { placeId: 920587237, universeId: 383310974, name: "Adopt Me!", tag: "Social", desc: "Collect rare pets, hatch eggs & trade." },
  { placeId: 15101393044, universeId: null, name: "Dress To Impress", tag: "Fashion", desc: "Style outfits against the clock & win runways." },
];

const uCache = new Map();

async function safeJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  try {
    const list = FEATURED.map((f) => ({ ...f }));
    await Promise.all(
      list.map(async (f) => {
        if (!f.universeId) {
          if (uCache.has(f.placeId)) {
            f.universeId = uCache.get(f.placeId);
          } else {
            const j = await safeJson(`https://apis.roblox.com/universes/v1/places/${f.placeId}/universe`);
            if (j?.universeId) {
              f.universeId = Number(j.universeId);
              uCache.set(f.placeId, f.universeId);
            }
          }
        }
      })
    );

    const uids = list.map((f) => f.universeId).filter(Boolean).join(",");
    const [iconsJson, thumbsJson, gamesJson] = await Promise.all([
      safeJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uids}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`),
      safeJson(`https://thumbnails.roblox.com/v1/games/multiget/universes?universeIds=${uids}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`),
      safeJson(`https://games.roblox.com/v1/games?universeIds=${uids}`),
    ]);

    const iconMap = new Map((iconsJson?.data || []).map((i) => [Number(i.targetId), i.imageUrl]));
    const thumbMap = new Map(
      (thumbsJson?.data || []).map((t) => [Number(t.universeId), t.thumbnails?.[0]?.imageUrl || null])
    );
    const liveMap = new Map((gamesJson?.data || []).map((g) => [Number(g.id), g]));

    const items = list.map((f) => {
      const live = liveMap.get(f.universeId);
      return {
        placeId: String(f.placeId),
        name: live?.name || f.name,
        tag: f.tag,
        desc: f.desc,
        playing: live?.playing || 0,
        iconUrl: iconMap.get(f.universeId) || null,
        thumbUrl: thumbMap.get(f.universeId) || iconMap.get(f.universeId) || null,
      };
    });

    return res.status(200).json({ items });
  } catch (err) {
    return res.status(500).json({ error: err.message, items: [] });
  }
}

