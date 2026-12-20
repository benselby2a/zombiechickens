# Shared leaderboard (Cloudflare Worker + D1, free tier)

The game works without this; it only shows the GLOBAL tab and asks for a name once the API address is set.

1. Free account at https://dash.cloudflare.com/sign-up (no card needed).
2. From this folder (needs Node 18+):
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
   It prints the Worker address, like `https://zombie-chickens-scores.YOURNAME.workers.dev`.
4. Put that address in `API_URL` at the top of `js/online.js`, run `npm run check`, commit and push.

Notes
- Only `ALLOWED_ORIGINS` in `wrangler.toml` may call the API from a browser. Change it if the game moves.
- Names are the only identity: anyone can submit under any name. Scores are checked against the game's own rules
  (`js/leaderboard.js`), but a determined cheater who sends made-up plausible numbers can still get on the board.
  To remove a row: `npx wrangler d1 execute zombie-chickens --remote --command "DELETE FROM scores WHERE name_key='someone'"`.
- Each IP (stored only as a salted hash) can post once every 10 s and 60 times an hour.
- Free limits: 100,000 requests a day. Rows are never deleted automatically (a few bytes each).
