# RRC
Leaderboards for the RRC Long Game: weekly, TSW25K (short) and Tata Mumbai Marathon (main).

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (all admins share them).
3. `npm run dev`, open http://localhost:3000/admin, and log in.
4. Add athletes, then log activities.

Data is stored in `data/rrc.db`.

## Put it online (Vercel + Turso)
Vercel has no persistent disk, so use a free Turso database.
Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (added for you by Vercel's Turso integration) `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the Vercel project and deploy.
Tables are created on first use. Redeploy after changing any of these values.

## Scoring
Dates, fees and sports are in `lib/challenges.ts`. Days are IST, start and end dates both count.
Weeks run Monday to Sunday within 14 Nov – 16 Jan. Equal times share a rank.
