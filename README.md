# DevTrack

A career tracker for developers: job applications and follow-ups, coding habits, GitHub activity, focus sessions and project boards in one place.

![The dashboard](client/public/dashboard.webp)

## What it does

| | Free | Pro |
|---|---|---|
| Applications, from Applied to Offer, with next steps and dates | 25 | Unlimited |
| Habits with daily or weekly streaks, on the user's own time zone | 3 | Unlimited |
| Projects with a drag-and-drop board, issue list and cycles | 2 | Unlimited |
| GitHub commits counted as habit days | On request | Every morning |
| Email when a follow-up is due | | Yes |
| Reply and interview rates for each source | | Yes |
| Focus timer, public profile, CSV and full data export | Yes | Yes |

The limits are in `server/config/plans.ts`. With no billing keys set, every account gets everything.

## Run it

**With Docker:** `JWT_SECRET=$(openssl rand -hex 32) docker compose up --build`, then open http://localhost:3000.

**For development**, with Node 20.19 or later and MongoDB running locally:

```bash
cd server && cp .env.example .env   # set JWT_SECRET
npm install && npm run seed && npm run dev

cd client && npm install && npm run dev   # http://localhost:5173
```

`npm run seed` makes a demo account and prints how to sign in to it.

## Tests

```bash
cd server && npm test          # needs MongoDB, or set TEST_MONGO_URI
cd client && npm run lint && npm run build
```

The server tests start the real app and call it over HTTP. They cover sign-in, whether one user can reach another's records, plan limits, payment webhooks and the daily job. CI runs them against MongoDB 8, and also builds and starts the Docker image.

## Put it online

`render.yaml` describes one Render service that runs both the API and the client. You also need a MongoDB database, for example on Atlas. Both have a free plan, so you can start at no cost:

- **Render free** sleeps after 15 minutes without visitors, and the next visit then waits about a minute. Render advises against it for production. To stop the sleeping, change `plan` in `render.yaml` to `0.5c-512mb`.
- **Atlas free** holds 512 MB and has no backups. Move to a plan with backups before you take payments.
- **Follow-up emails** need the server awake in the morning. In the GitHub repository, add an Actions variable `APP_URL` with the public address, and `.github/workflows/wake.yml` visits it every hour.

A database from the old version is brought up to date when the server starts, and nothing in it is deleted, but take a backup first.

Every setting is explained in [`server/.env.example`](server/.env.example). The server refuses to start in production without `MONGO_URI`, `CLIENT_URL` and a `JWT_SECRET` of at least 32 characters.

To host the client elsewhere, set `VITE_API_URL` to `https://your-api/api` when building it, and `CLIENT_URL` on the server to the client's address.

### Payments

DevTrack sells Pro through [Dodo Payments](https://dodopayments.com), which is the seller on the receipt and handles sales tax.

1. In Dodo's test mode, make a subscription product. Put its id, an API key and the price you want shown in `DODO_PRODUCT_ID`, `DODO_API_KEY` and `PRO_PRICE_LABEL`.
2. Add a webhook for `https://your-site/api/billing/webhook` with the `subscription.*` events, and put its secret in `DODO_WEBHOOK_SECRET`.
3. Buy Pro with a test card, then cancel it. Settings should follow both times.
4. For real payments, repeat with live keys and set `DODO_MODE=live`.

### Before you launch

- [ ] Replace every `[bracket]` in `client/src/pages/LegalPage.tsx`.
- [ ] Verify your sending domain with Resend and set `MAIL_FROM`.
- [ ] Check that the request log shows visitors' own IP addresses. If not, change `TRUST_PROXY_HOPS`.

## How it's built

React 19 and Vite in `client`, Express, Mongoose and TypeScript in `server`, shared types in `shared`. A request goes route → controller (checks the input) → service (rules) → repository (database).

- `utils/Validator.ts` keeps only the fields a route names, so a request can't set anything else.
- `repositories/BaseRepository.ts` has `findOwned`, `updateOwned` and `deleteOwned`. Use them for any id that comes from a request.
- `jobs/daily.ts` runs inside the server every half hour and handles each user once a day.

The diagrams and `idea.md` in this folder are early design notes and don't match the code in every detail.
