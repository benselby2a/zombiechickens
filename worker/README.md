# Shared leaderboard (Cloudflare Worker + D1, free tier)

The game works without this; it only shows the GLOBAL tab and asks for a name once the API address is set.

## Option A: in the Cloudflare dashboard (no installs)
1. Free account at https://dash.cloudflare.com/sign-up (no card needed).
2. **Storage & databases > D1 SQL database > Create database**, name it `zombie-chickens`. Open it, go to **Console**, paste the contents of `schema.sql` and run it.
3. **Workers & Pages > Create application > Start with Hello World**, name it `zombie-chickens-scores`, Deploy, then **Edit code**. Replace everything with the contents of `dist/worker.js` and Deploy.
4. Worker **Settings > Bindings > Add > D1 database**: variable name `DB`, database `zombie-chickens`. Then **Variables and secrets > Add**: `ALLOWED_ORIGINS` = `https://benselby2a.github.io,http://localhost:8123` (type: Text), and Deploy.
5. Open `https://<worker address>/scores` in a browser: it should show `[]`.
6. Put the worker address in `API_URL` at the top of `js/online.js`, run `npm run check`, commit and push.

`dist/worker.js` is generated: after changing `handler.js` or `js/leaderboard.js` run `npm run build:worker` and paste the new file into the dashboard (or deploy with Option B).

## Option C: deploy from GitHub automatically (after Option A or B)
Cloudflare can redeploy the Worker on every push to `main`, so the code in Cloudflare never drifts from this repo.
1. Put the real `database_id` (D1 database page) in `wrangler.toml` and push. Once linked, `wrangler.toml` is the source of truth: bindings or variables set only in the dashboard are replaced by it.
2. Worker > **Settings > Builds > Connect**: GitHub, this repo, branch `main`, **Root directory** `worker`, **Deploy command** `npx wrangler deploy`, no build command.
3. Build watch paths: `worker/**`, `js/leaderboard.js`, `js/entities.js`, `js/config.js`, `js/view.js` (so normal game commits do not redeploy).

## Option B: command line (needs Node 18+)
1. Free account as above.
2. From this folder:
   ```bash
   cd worker
   npx wrangler login
   npx wrangler d1 create zombie-chickens
   ```
   Copy the `database_id` it prints into `wrangler.toml`.
3. Create the table and deploy:
   ```bash
   npx wrangler d1 execute zombie-chickens --remote --file=schema.sql
   npx wrangler deploy
   ```
4. Put the printed address in `API_URL` at the top of `js/online.js`, run `npm run check`, commit and push.

Notes
- Only `ALLOWED_ORIGINS` in `wrangler.toml` may call the API from a browser. Change it if the game moves.
- Names are the only identity: anyone can submit under any name. Scores are checked against the game's own rules
  (`js/leaderboard.js`), but a determined cheater who sends made-up plausible numbers can still get on the board.
  To remove a row: `npx wrangler d1 execute zombie-chickens --remote --command "DELETE FROM scores WHERE name_key='someone'"`.
- Each IP (stored only as a salted hash) can post once every 10 s and 60 times an hour.
- Free limits: 100,000 requests a day. Rows are never deleted automatically (a few bytes each).
