# RRC
Leaderboards for the RRC Long Game: weekly, TSW25K (short) and Tata Mumbai Marathon (main).

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and set `ADMIN_SETUP_CODE` to any long random value.
3. `npm run dev`, open http://localhost:3000/admin, and sign up with that code.
4. Add athletes, then log activities. Invite more admins from the Admins page.

Data is stored in `data/rrc.db`.

## Put it online (Vercel + Turso)
Vercel has no persistent disk, so use a free Turso database.
Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (added for you by Vercel's Turso integration) and `ADMIN_SETUP_CODE` in the Vercel project and deploy.
Tables are created on first use. Sign up as the first admin straight after deploying.

## Scoring
Dates, fees and sports are in `lib/challenges.ts`. Days are IST, start and end dates both count.
Weeks run Monday to Sunday within 14 Nov – 16 Jan. Equal times share a rank.

## Google sign-in (free, optional)
Create an OAuth client (type: Web application) at https://console.cloud.google.com/auth/clients with the
redirect URIs `https://<your site>/auth/google/callback` and `http://localhost:3000/auth/google/callback`,
then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Admins still need an invite. Athletes ask to join
at `/me` and an admin approves them, so strangers can't put themselves on the board.
