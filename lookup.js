// Vercel Serverless Backend: GET /api/lookup?placeId=123456
// Looks up any Roblox experience live from its Place ID.

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const placeId = String(req.query?.placeId || "").trim().replace(/\D/g, "");
  if (!placeId) {
    return res.status(400).json({ error: "Missing valid placeId" });
  }

  try {
    const uRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    if (!uRes.ok) return res.status(404).json({ error: "Place ID not found on Roblox" });
    const uJson = await uRes.json();
    const uid = uJson?.universeId;
    if (!uid) return res.status(404).json({ error: "Universe ID not found" });

    const [gRes, vRes, iRes] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${uid}`),
      fetch(`https://games.roblox.com/v1/games/votes?universeIds=${uid}`),
      fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uid}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`),
    ]);

    const gData = (await gRes.json())?.data?.[0];
    if (!gData) return res.status(404).json({ error: "Game details unavailable" });
    const vData = (await vRes.json())?.data?.[0] || {};
    const iData = (await iRes.json())?.data?.[0] || {};

    const up = vData.upVotes || 0;
    const down = vData.downVotes || 0;
    const likeRatio = up + down > 0 ? Math.round((up / (up + down)) * 100) : 0;

    return res.status(200).json({
      game: {
        universeId: Number(uid),
        rootPlaceId: Number(gData.rootPlaceId || placeId),
        name: gData.name,
        genre: gData.genre && gData.genre !== "All" ? gData.genre : "Custom",
        playing: gData.playing || 0,
        visits: gData.visits || 0,
        likeRatio,
        iconUrl: iData.imageUrl || null,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

