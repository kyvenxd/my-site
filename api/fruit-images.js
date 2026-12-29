// Vercel Serverless Backend: GET /api/fruit-images?game=blox-fruits
// Resolves real wiki PNG URLs (static.wikia.nocookie.net) server-side for ALL supported trading games (no CORS block).

const HEADERS = {
  "Accept": "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; BloxGuide/1.0)",
};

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

const BF_SEEDED = {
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

// Page-title lookups via MediaWiki prop=pageimages (automatically picks each wiki's main icon!)
const KING_LEGACY_FILES = {
  "kl-erebus": "Erebus Fruit.png",
  "kl-pter": "Pteranodon Fruit.png",
  "kl-dragon": "Dragon Fruit.png",
  "kl-dough": "Dough Fruit.png",
  "kl-phoenix": "Phoenix Fruit.png",
  "kl-toy": "Toy Fruit.png",
  "kl-demon": "Demon Fruit.png",
  "kl-gate": "Gate Fruit.png",
  "kl-melody": "Melody Fruit.png",
  "kl-tree": "Tree Fruit.png",
  "kl-venom": "Venom Fruit.png",
  "kl-soul": "Soul Fruit.png",
  "kl-gas": "Gas Fruit.png",
  "kl-snow": "Snow Fruit.png",
  "kl-ope": "Ope Fruit.png",
  "kl-magnet": "Magnet Fruit.png",
  "kl-gold": "Gold Fruit.png",
  "kl-rumble": "Rumble Fruit.png",
  "kl-mammoth": "Mammoth Fruit.png",
  "kl-gravity": "Gravity Fruit.png",
  "kl-leopard": "Leopard Fruit.png",
  "kl-quake": "Quake Fruit.png",
  "kl-string": "String Fruit.png",
  "kl-love": "Love Fruit.png",
  "kl-magma": "Magma Fruit.png",
  "kl-light": "Light Fruit.png",
  "kl-ice": "Ice Fruit.png",
  "kl-flame": "Flame Fruit.png",
  "kl-sand": "Sand Fruit.png",
  "kl-dark": "Dark Fruit.png",
  "kl-rubber": "Rubber Fruit.png",
  "kl-buddha": "Buddha Fruit.png",
  "kl-barrier": "Barrier Fruit.png",
  "kl-paw": "Paw Fruit.png",
  "kl-tele": "Telekinesis Fruit.png",
  "kl-shadow": "Shadow Fruit.png",
  "kl-spin": "Spin Fruit.png",
  "kl-bomb": "Bomb Fruit.png",
  "kl-spike": "Spike Fruit.png",
  "kl-smoke": "Smoke Fruit.png",
  "kl-giraffe": "Giraffe Fruit.png",
  "kl-human": "Human Fruit.png",
  "kl-notifier": "Fruit Notifier.png",
  "kl-coffin": "Coffin Boat.png",
  "kl-pose": "Legacy Pose.png",
  "kl-2x-money": "2x Beli.png",
  "kl-storage": "Fruit Storage.png",
  "kl-bag": "Fruit Bag.png",
};

const PAGE_IMAGE_GAMES = {
  "king-legacy": {
    domains: ["king-piece.fandom.com", "king-legacy-official.fandom.com"],
    files: KING_LEGACY_FILES,
    pages: {
      "kl-erebus": "Erebus Fruit",
      "kl-pter": "Pteranodon Fruit",
      "kl-dragon": "Dragon Fruit",
      "kl-dough": "Dough Fruit",
      "kl-phoenix": "Phoenix Fruit",
      "kl-toy": "Toy Fruit",
      "kl-demon": "Demon Fruit",
      "kl-gate": "Gate Fruit",
      "kl-melody": "Melody Fruit",
      "kl-tree": "Tree Fruit",
      "kl-venom": "Venom Fruit",
      "kl-soul": "Soul Fruit",
      "kl-gas": "Gas Fruit",
      "kl-snow": "Snow Fruit",
      "kl-ope": "Ope Fruit",
      "kl-magnet": "Magnet Fruit",
      "kl-gold": "Gold Fruit",
      "kl-rumble": "Rumble Fruit",
      "kl-mammoth": "Mammoth Fruit",
      "kl-gravity": "Gravity Fruit",
      "kl-leopard": "Leopard Fruit",
      "kl-quake": "Quake Fruit",
      "kl-string": "String Fruit",
      "kl-love": "Love Fruit",
      "kl-magma": "Magma Fruit",
      "kl-light": "Light Fruit",
      "kl-ice": "Ice Fruit",
      "kl-flame": "Flame Fruit",
      "kl-sand": "Sand Fruit",
      "kl-dark": "Dark Fruit",
      "kl-rubber": "Rubber Fruit",
      "kl-buddha": "Buddha Fruit",
      "kl-barrier": "Barrier Fruit",
      "kl-paw": "Paw Fruit",
      "kl-tele": "Telekinesis Fruit",
      "kl-shadow": "Shadow Fruit",
      "kl-spin": "Spin Fruit",
      "kl-bomb": "Bomb Fruit",
      "kl-spike": "Spike Fruit",
      "kl-smoke": "Smoke Fruit",
      "kl-giraffe": "Giraffe Fruit",
      "kl-human": "Human Fruit",
      "kl-notifier": "Fruit Notifier",
      "kl-coffin": "Coffin Boat",
      "kl-pose": "Legacy Pose",
      "kl-2x-money": "2x Beli",
      "kl-storage": "Fruit Storage",
      "kl-bag": "Fruit Bag",
    },
  },
  "adopt-me": {
    domains: ["adoptme.fandom.com"],
    pages: {
      "am-bat-dragon": "Bat Dragon",
      "am-shadow-dragon": "Shadow Dragon",
      "am-frost-dragon": "Frost Dragon",
      "am-giraffe": "Giraffe",
      "am-owl": "Owl",
      "am-parrot": "Parrot",
      "am-crow": "Crow",
      "am-evil-uni": "Evil Unicorn",
      "am-arctic": "Arctic Reindeer",
      "am-ssbd": "Strawberry Shortcake Bat Dragon",
      "am-turtle": "Turtle",
      "am-cow": "Cow",
      "am-kangaroo": "Kangaroo",
      "am-unicorn": "Unicorn",
      "am-fly-pot": "Fly-A-Pet Potion",
      "am-ride-pot": "Ride-A-Pet Potion",
      "am-vip": "VIP",
    },
  },
  "mm2": {
    domains: ["murder-mystery-2.fandom.com"],
    pages: {
      "mm2-gingerscope": "Gingerscope",
      "mm2-darkshot": "Darkshot",
      "mm2-darksword": "Darksword",
      "mm2-corrupt": "Corrupt",
      "mm2-harvester": "Harvester",
      "mm2-icep": "Icepiercer",
      "mm2-candy": "Candy",
      "mm2-bat": "Bat",
      "mm2-sugar": "Sugar",
      "mm2-elite": "Elite",
      "mm2-radio": "Radio",
    },
  },
  "ps99": {
    domains: ["pet-simulator.fandom.com"],
    pages: {
      "ps-titanic-cat": "Titanic Cat",
      "ps-titanic-jelly": "Titanic Jelly",
      "ps-huge-comp": "Huge Happy Computer",
      "ps-huge-rock": "Huge Hell Rock",
      "ps-huge-peacock": "Huge Peacock",
      "ps-huge-chef": "Huge Chef Cat",
      "ps-egg": "Exclusive Egg",
      "ps-super-drops": "Super Drops",
      "ps-auto-farm": "Auto Farm",
      "ps-vip": "VIP",
    },
  },
};

function cleanWikiUrl(raw) {
  return String(raw || "").split("/revision/")[0];
}

async function fetchByFiles(domain, fileMap, seed = {}) {
  const images = { ...seed };
  const titleToId = new Map();
  const titles = [];

  for (const [id, file] of Object.entries(fileMap)) {
    const t = `File:${file}`;
    titleToId.set(t.toLowerCase(), id);
    titles.push(t);
  }

  const batches = [];
  for (let i = 0; i < titles.length; i += 25) batches.push(titles.slice(i, i + 25));

  await Promise.all(
    batches.map(async (batch) => {
      try {
        const url = `https://${domain}/api.php?action=query&titles=${encodeURIComponent(batch.join("|"))}&prop=imageinfo&iiprop=url&iiurlwidth=150&format=json`;
        const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(6500) });
        if (!r.ok) return;
        const json = await r.json();
        const pages = json?.query?.pages || {};
        const normMap = new Map();
        for (const n of json?.query?.normalized || []) normMap.set(n.to.toLowerCase(), n.from.toLowerCase());
        for (const page of Object.values(pages)) {
          const rawUrl = page?.imageinfo?.[0]?.url || page?.imageinfo?.[0]?.thumburl;
          if (!rawUrl || !page?.title) continue;
          const key = page.title.toLowerCase();
          const origKey = normMap.get(key) || key;
          const id = titleToId.get(origKey) || titleToId.get(key);
          if (id) images[id] = cleanWikiUrl(rawUrl);
        }
      } catch {}
    })
  );

  return images;
}

async function fetchByPageImages(domains, pageMap) {
  const images = {};
  const entries = Object.entries(pageMap);

  for (const domain of domains) {
    const remaining = entries.filter(([id]) => !images[id]);
    if (!remaining.length) break;

    const titleToId = new Map();
    const titles = [];
    for (const [id, title] of remaining) {
      titleToId.set(title.toLowerCase(), id);
      titles.push(title);
    }

    const batches = [];
    for (let i = 0; i < titles.length; i += 20) batches.push(titles.slice(i, i + 20));

    await Promise.all(
      batches.map(async (batch) => {
        try {
          const url = `https://${domain}/api.php?action=query&titles=${encodeURIComponent(batch.join("|"))}&prop=pageimages&pithumbsize=150&piprop=thumbnail|original&redirects=1&format=json`;
          const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(6500) });
          if (!r.ok) return;
          const json = await r.json();
          const pages = json?.query?.pages || {};
          const normMap = new Map();
          for (const n of json?.query?.normalized || []) normMap.set(n.to.toLowerCase(), n.from.toLowerCase());
          const redirMap = new Map();
          for (const rd of json?.query?.redirects || []) redirMap.set(rd.to.toLowerCase(), rd.from.toLowerCase());

          for (const page of Object.values(pages)) {
            const rawUrl = page?.thumbnail?.source || page?.original?.source;
            if (!rawUrl || !page?.title) continue;
            const k1 = page.title.toLowerCase();
            const k2 = redirMap.get(k1) || normMap.get(k1) || k1;
            const k3 = normMap.get(k2) || k2;
            const id = titleToId.get(k1) || titleToId.get(k2) || titleToId.get(k3);
            if (id && !images[id]) images[id] = cleanWikiUrl(rawUrl);
          }
        } catch {}
      })
    );
  }

  return images;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");

  const game = String(req.query?.game || "blox-fruits").trim().toLowerCase();

  try {
    if (game === "blox-fruits") {
      const images = await fetchByFiles("roblox-blox-piece.fandom.com", BF_WIKI_FILES, BF_SEEDED);
      const missing = Object.keys(BF_WIKI_FILES).filter((id) => !images[id]);
      return res.status(200).json({ game, count: Object.keys(images).length, images, missing });
    }

    const cfg = PAGE_IMAGE_GAMES[game];
    if (!cfg) {
      return res.status(400).json({ error: `Unknown game key: ${game}`, images: {} });
    }

    let images = {};
    if (cfg.files) {
      for (const domain of cfg.domains) {
        const missingFiles = {};
        for (const [id, file] of Object.entries(cfg.files)) {
          if (!images[id]) missingFiles[id] = file;
        }
        if (!Object.keys(missingFiles).length) break;
        const found = await fetchByFiles(domain, missingFiles, {});
        Object.assign(images, found);
      }
    }
    const remainingPages = {};
    for (const [id, title] of Object.entries(cfg.pages)) {
      if (!images[id]) remainingPages[id] = title;
    }
    if (Object.keys(remainingPages).length) {
      const found = await fetchByPageImages(cfg.domains, remainingPages);
      Object.assign(images, found);
    }
    const missing = Object.keys(cfg.pages).filter((id) => !images[id]);
    return res.status(200).json({ game, count: Object.keys(images).length, images, missing });
  } catch (err) {
    return res.status(200).json({ game, count: 0, images: {}, error: String(err?.message || "fetch_failed") });
  }
}
