// Vercel Serverless Backend: GET /api/fruit-images
// Resolves real Blox Fruits Wiki PNG URLs (static.wikia.nocookie.net) server-side (no browser CORS block).

const BF_WIKI_FILES = {
  "dragon-west": "Dragon (West) Fruit.png",
  "dragon-east": "Dragon (East) Fruit.png",
  "kitsune": "Kitsune Fruit.png",
  "yeti": "Yeti Fruit.png",
  "gas": "Gas Fruit.png",
  "dough": "Dough Fruit.png",
  "leopard": "Leopard Fruit.png",
  "t-rex": "T-Rex Fruit.png",
  "mammoth": "Mammoth Fruit.png",
  "spirit": "Spirit Fruit.png",
  "venom": "Venom Fruit.png",
  "control": "Control Fruit.png",
  "shadow": "Shadow Fruit.png",
  "gravity": "Gravity Fruit.png",
  "rumble": "Rumble Fruit.png",
  "buddha": "Buddha Fruit.png",
  "portal": "Portal Fruit.png",
  "blizzard": "Blizzard Fruit.png",
  "sound": "Sound Fruit.png",
  "phoenix": "Phoenix Fruit.png",
  "spider": "Spider Fruit.png",
  "love": "Love Fruit.png",
  "quake": "Quake Fruit.png",
  "magma": "Magma Fruit.png",
  "light": "Light Fruit.png",
  "ghost": "Ghost Fruit.png",
  "ice": "Ice Fruit.png",
  "dark": "Dark Fruit.png",
  "flame": "Flame Fruit.png",
  "sand": "Sand Fruit.png",
  "diamond": "Diamond Fruit.png",
  "rocket": "Rocket Fruit.png",
  "spin": "Spin Fruit.png",
  "bomb": "Bomb Fruit.png",
  "gp-notifier": "Fruit Notifier.png",
  "gp-dark-blade": "Dark Blade.png",
  "gp-2x-mastery": "2x Mastery.png",
  "gp-2x-money": "2x Money.png",
  "gp-storage": "+1 Fruit Storage.png",
  "gp-2x-drops": "2x Boss Drops.png",
  "gp-fast-boats": "Fast Boats.png",
  "gp-myth-scroll": "Mythical Scroll.png",
  "gp-leg-scroll": "Legendary Scroll.png",
};

const SEEDED = {
  "dragon-west": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/29/Dragon_Fruit.png",
  "dragon-east": "https://static.wikia.nocookie.net/roblox-blox-piece/images/4/4b/Dragon_%28East%29_Fruit.png",
  "kitsune": "https://static.wikia.nocookie.net/roblox-blox-piece/images/6/65/Kitsune_Fruit.png",
  "yeti": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/2f/Yeti_Fruit.png",
  "gas": "https://static.wikia.nocookie.net/roblox-blox-piece/images/e/ed/Gas_Fruit.png",
  "t-rex": "https://static.wikia.nocookie.net/roblox-blox-piece/images/d/d9/T-Rex_Fruit.png",
  "buddha": "https://static.wikia.nocookie.net/roblox-blox-piece/images/d/df/Buddha_Fruit.png",
  "magma": "https://static.wikia.nocookie.net/roblox-blox-piece/images/2/27/Magma_Fruit.png",
  "light": "https://static.wikia.nocookie.net/roblox-blox-piece/images/8/83/Light_Fruit.png",
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");

  const images = { ...SEEDED };
  const titleToId = new Map();
  const titles = [];

  for (const [id, file] of Object.entries(BF_WIKI_FILES)) {
    const t = `File:${file}`;
    titleToId.set(t.toLowerCase(), id);
    titles.push(t);
  }

  try {
    const batches = [];
    for (let i = 0; i < titles.length; i += 25) {
      batches.push(titles.slice(i, i + 25));
    }

    await Promise.all(
      batches.map(async (batch) => {
        const url = `https://roblox-blox-piece.fandom.com/api.php?action=query&titles=${encodeURIComponent(batch.join("|"))}&prop=imageinfo&iiprop=url&iiurlwidth=128&format=json`;
        const r = await fetch(url, {
          headers: {
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (compatible; BloxGuide/1.0)",
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!r.ok) return;
        const json = await r.json();
        const pages = json?.query?.pages || {};
        const normMap = new Map();
        for (const n of json?.query?.normalized || []) {
          normMap.set(n.to.toLowerCase(), n.from.toLowerCase());
        }
        for (const page of Object.values(pages)) {
          const rawUrl = page?.imageinfo?.[0]?.url || page?.imageinfo?.[0]?.thumburl;
          if (!rawUrl || !page?.title) continue;
          const key = page.title.toLowerCase();
          const origKey = normMap.get(key) || key;
          const id = titleToId.get(origKey) || titleToId.get(key);
          if (id) {
            // Strip revision query string for clean fast CDN URL
            images[id] = rawUrl.split("/revision/")[0];
          }
        }
      })
    );

    const missing = Object.keys(BF_WIKI_FILES).filter((id) => !images[id]);
    return res.status(200).json({ count: Object.keys(images).length, images, missing });
  } catch (err) {
    return res.status(200).json({ count: Object.keys(images).length, images, error: String(err?.message || "fetch_failed") });
  }
}

