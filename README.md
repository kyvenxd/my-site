# BloxTier — Live Roblox Games Tier List & Charts

A free full-stack website (frontend + Vercel serverless backend) that ranks popular Roblox games into **S / A / B / C / D tiers** using live **Players Online** and **Total Visits (Players Joined)** from Roblox's official public APIs.

## Files
- `index.html`, `styles.css`, `app.js` — Frontend UI (Tier List, Chart.js live charts, Sortable Leaderboard, Genre filter, Search, Add Game by Place ID)
- `api/games.js` — Vercel backend endpoint fetching live player counts, visits, likes & icons from Roblox APIs
- `api/lookup.js` — Vercel backend endpoint letting users look up any Roblox Place ID live
- `vercel.json` — Clean routing & caching config

## How to Put It Live Free (No Command Line Needed!)
1. Open your GitHub repository: `https://github.com/kyvenxd/my-site`
2. Click **uploading an existing file**.
3. Drag ALL files from `my-site` into GitHub (keep `api/games.js` and `api/lookup.js` inside an `api` folder — you can also click **Add file → Create new file**, type `api/games.js`, paste code, and commit).
4. Click **Commit changes**.
5. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import `my-site` → click **Deploy**.
6. Live HTTPS URL is ready! Every refresh pulls **real live Roblox player counts**.

