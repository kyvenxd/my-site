// Vercel Serverless Backend: POST /api/ask
// AI Q&A ("Ask About This Game") powered by Google Gemini (gemini-2.5-flash), with smart local fallback if GEMINI_API_KEY is missing.

function buildSmartFallbackAnswer(question, game, badges, codes, hasKey = false) {
  const q = String(question || "").toLowerCase();
  const tail = hasKey
    ? " (Gemini AI is temporarily busy — try again in a few seconds.)"
    : " (Tip: add a free GEMINI_API_KEY in Vercel to unlock deep AI answers!)";
  if (q.includes("code") || q.includes("promo") || q.includes("redeem")) {
    const descCodes = (codes && codes.length)
      ? codes.map((c) => typeof c === "string" ? c : c.code).join(", ")
      : "none listed directly in the Roblox description";
    return `Codes found in ${game.name}'s description: ${descCodes}. For both **working/active codes** and **previous/expired codes**, retry when Gemini AI is available — it can list community codes and expired ones clearly.${tail}`;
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
    return `Click "Play on Roblox" to jump into ${game.name}. Follow the spawn tutorial, check the Overview & Guide tab for steps, and unlock early badges like "${badges?.[0]?.name || "the starter badge"}".${tail}`;
  }
  return `${game.name} is a ${game.genre || "Roblox"} game by ${game.creatorName} with ${Number(game.playing || 0).toLocaleString()} players online and a ${game.likeRatio || 0}% rating.${hasKey ? " Gemini AI is temporarily busy — click Ask AI again in a few seconds!" : " Add a free GEMINI_API_KEY in Vercel → Settings → Environment Variables to unlock full custom AI answers!"}`;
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

async function callGemini(apiKey, prompt) {
  const attempts = [];
  for (const model of GEMINI_MODELS) {
    try {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: AbortSignal.timeout(7000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 1024,
            },
          }),
        }
      );

      if (!gRes.ok) {
        const errBody = await gRes.json().catch(() => ({}));
        const msg = String(errBody?.error?.message || gRes.statusText || "").slice(0, 80);
        attempts.push(`${model}:${gRes.status}${msg ? " (" + msg + ")" : ""}`);
        if (gRes.status === 404 || gRes.status === 429 || gRes.status === 503) continue;
        break;
      }

      const json = await gRes.json();
      const answer = extractGeminiText(json);
      if (answer) return { ok: true, model, answer };
      const finish = json?.candidates?.[0]?.finishReason || "empty";
      attempts.push(`${model}:empty(${finish})`);
    } catch (err) {
      attempts.push(`${model}:${String(err?.message || "timeout").slice(0, 60)}`);
    }
  }
  return { ok: false, error: attempts.join(" | ") };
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

    const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(200).json({
        source: "fallback",
        debug: "GEMINI_API_KEY missing in this Vercel deployment",
        answer: `${buildSmartFallbackAnswer(question, game, badges, codes)}\n\n[Debug: GEMINI_API_KEY missing in this Vercel deployment]`,
      });
    }

    const badgeText = badges.map((b) => b.name).join(", ") || "None";
    const codeText = codes.map((c) => typeof c === "string" ? c : c.code).join(", ") || "None listed";
    const chatContext = history
      .map((m) => `${m.role === "user" ? "Player" : "BloxGuide"}: ${String(m.text || "").slice(0, 250)}`)
      .join("\n");

    const prompt = `You are BloxGuide AI, a friendly, sharp Roblox game expert assistant.
Answer the player's question concisely using the live Roblox data below and accurate knowledge of this game.
When the player asks about promo codes / redeem codes:
- Never just reply "no codes listed".
- Always organize your answer into two clear sections using bold headings and bullet points:
  1. **Active / Working Codes** (include any codes from the official description plus well-known active community codes for this game and their rewards; note that codes can expire anytime).
  2. **Previous / Expired Codes** (list known older or expired codes for this game so players know what used to work).
- Only include real codes you actually know for this game — never invent random fake codes.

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

    const result = await callGemini(apiKey, prompt);
    if (!result.ok) {
      return res.status(200).json({
        source: "fallback",
        debug: result.error,
        answer: `${buildSmartFallbackAnswer(question, game, badges, codes, true)}\n\n[Debug: ${result.error}]`,
      });
    }

    return res.status(200).json({ source: "gemini", model: result.model, answer: result.answer });
  } catch (err) {
    return res.status(500).json({ error: err.message || "AI request failed." });
  }
}

