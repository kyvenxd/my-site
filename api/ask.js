// Vercel Serverless Backend: POST /api/ask
// AI Q&A ("Ask About This Game") powered by Google Gemini (gemini-2.5-flash), with smart local fallback if GEMINI_API_KEY is missing.

function buildSmartFallbackAnswer(question, game, badges, codes) {
  const q = String(question || "").toLowerCase();
  if (q.includes("code") || q.includes("promo") || q.includes("redeem")) {
    if (codes && codes.length) {
      return `Here are the codes found in ${game.name}'s official description: ${codes.map((c) => typeof c === "string" ? c : c.code).join(", ")}. Check the Codes & Updates tab to copy them in one click.`;
    }
    return `No promo codes are listed in ${game.name}'s official Roblox description right now. Developers usually post fresh codes on their Discord or X/Twitter linked on the game page.`;
  }
  if (q.includes("player") || q.includes("online") || q.includes("popular") || q.includes("alive") || q.includes("dead")) {
    return `${game.name} currently has ${Number(game.playing || 0).toLocaleString()} players online, ${Number(game.visits || 0).toLocaleString()} total visits, and a ${game.likeRatio || 0}% like ratio — ${game.playing > 10000 ? "very active!" : "a smaller, active community."}`;
  }
  if (q.includes("creator") || q.includes("who made") || q.includes("dev") || q.includes("owner")) {
    return `${game.name} was created by ${game.creatorName || "Unknown"}${game.creatorVerified ? " (Verified)" : ""}. It supports up to ${game.maxPlayers || "standard"} players per server.`;
  }
  if (q.includes("badge") || q.includes("achieve")) {
    if (badges && badges.length) {
      return `${game.name} lists badges including: ${badges.slice(0, 6).map((b) => b.name).join(", ")}. Open the Badges tab to see earn rates and icons.`;
    }
    return `No public badges were returned for ${game.name}.`;
  }
  if (q.includes("update") || q.includes("new") || q.includes("last")) {
    const dt = game.updated ? new Date(game.updated).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "recently";
    return `${game.name} was last updated on ${dt}. Open the Codes & Updates tab or Official Description to read the latest notes.`;
  }
  if (q.includes("play") || q.includes("start") || q.includes("begin") || q.includes("tip") || q.includes("how")) {
    return `Click "Play on Roblox" to jump into ${game.name}. Follow the spawn tutorial, check the Overview & Guide tab for steps, and unlock early badges like "${badges?.[0]?.name || "the starter badge"}". (Tip: add a free GEMINI_API_KEY in Vercel to unlock deep AI answers!)`;
  }
  return `${game.name} is a ${game.genre || "Roblox"} game by ${game.creatorName} with ${Number(game.playing || 0).toLocaleString()} players online and a ${game.likeRatio || 0}% rating. Add a free GEMINI_API_KEY in Vercel → Settings → Environment Variables to unlock full custom AI answers!`;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST for /api/ask." });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const question = String(body.question || "").trim().slice(0, 400);
    const game = body.game || null;
    const badges = Array.isArray(body.badges) ? body.badges.slice(0, 12) : [];
    const codes = Array.isArray(body.codes) ? body.codes.slice(0, 8) : [];
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    if (!question || !game?.name) {
      return res.status(400).json({ error: "Missing question or game context." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({
        source: "fallback",
        answer: buildSmartFallbackAnswer(question, game, badges, codes),
      });
    }

    const badgeText = badges.map((b) => b.name).join(", ") || "None";
    const codeText = codes.map((c) => typeof c === "string" ? c : c.code).join(", ") || "None listed";
    const chatContext = history
      .map((m) => `${m.role === "user" ? "Player" : "BloxGuide"}: ${String(m.text || "").slice(0, 250)}`)
      .join("\n");

    const prompt = `You are BloxGuide AI, a friendly, sharp Roblox game expert assistant.
Answer the player's question concisely (2-5 clear sentences or short bullets) using the live Roblox data below and general accurate knowledge of this game. Never invent fake promo codes.

Game Context:
- Title: ${game.name}
- Creator: ${game.creatorName} ${game.creatorVerified ? "(Verified)" : ""}
- Genre: ${game.genre}
- Players Online: ${game.playing}
- Total Visits: ${game.visits}
- Like Ratio: ${game.likeRatio}%
- Max Server Size: ${game.maxPlayers}
- Last Updated: ${game.updated || "Unknown"}
- Badges: ${badgeText}
- Description Codes: ${codeText}
- Description: ${(game.description || "").slice(0, 1500)}

Recent Chat:
${chatContext || "(First message)"}

Player Question: ${question}`;

    const gRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.45, maxOutputTokens: 320 },
        }),
      }
    );

    if (!gRes.ok) {
      return res.status(200).json({
        source: "fallback",
        answer: buildSmartFallbackAnswer(question, game, badges, codes),
      });
    }

    const json = await gRes.json();
    const answer = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!answer) {
      return res.status(200).json({
        source: "fallback",
        answer: buildSmartFallbackAnswer(question, game, badges, codes),
      });
    }

    return res.status(200).json({ source: "gemini", answer });
  } catch (err) {
    return res.status(500).json({ error: err.message || "AI request failed." });
  }
}

