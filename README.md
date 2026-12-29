# BloxGuide — Roblox Game Inspector + AI How-to-Play

Paste any **Roblox Place ID** or game URL → instantly see live player counts, visits, likes, HD screenshots, badges, official description, and a clean **AI How-to-Play guide** powered by Google Gemini (free tier).

## Files
- `index.html`, `styles.css`, `app.js` — Frontend UI
- `api/inspect.js` — Vercel backend API (calls Roblox public APIs + Google Gemini API)
- `package.json`, `vercel.json` — Vercel config

## Deploy & Enable Free AI Guides
1. Upload **`index.html`**, **`styles.css`**, **`app.js`**, **`package.json`**, **`vercel.json`**, and **`api/inspect.js`** to `https://github.com/kyvenxd/my-site`.
   - Tip: In GitHub, click **Add file → Create new file**, type **`api/inspect.js`**, paste the code, and commit (this guarantees the `api` folder exists!).
2. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and create a **free Gemini API key**.
3. Open your project on **Vercel → Settings → Environment Variables**.
   - Key: `GEMINI_API_KEY`
   - Value: *(paste your Gemini key)*
   - Click **Save**.
4. Go to **Deployments → Redeploy** on Vercel.
5. Open your live link and paste any Place ID (e.g. `2753915549`)!
