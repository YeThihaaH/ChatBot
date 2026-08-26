# Cargo Messenger Bot

A Facebook Messenger chat bot for a cargo/freight business: shipment tracking, booking/quote
requests, and an AI assistant fallback for general questions.

## How it works

- `src/app/api/webhook/route.ts` — the Messenger webhook (`GET` verifies the subscription,
  `POST` receives messages/postbacks).
- `src/lib/messenger.ts` — Send API calls + request signature verification.
- `src/lib/session.ts` — in-memory per-user conversation state (booking flow). Resets on
  redeploy/cold start — swap for a real database once the flow is validated (Neon Postgres or
  Upstash Redis via the Vercel Marketplace both work well here).
- `src/lib/tracking.ts` — mock shipment lookup. Replace `lookupTracking` with a call to your
  real TMS/ERP.
- `src/lib/ai.ts` — general-question fallback using the Vercel AI Gateway (no API key needed
  once deployed on Vercel — it authenticates via OIDC automatically).

## 1. Deploy this app

```bash
npm i -g vercel
vercel link
vercel deploy --prod
```

Note the deployed URL, e.g. `https://your-app.vercel.app`.

## 2. Create a Facebook App + connect a Page

1. Go to https://developers.facebook.com/apps and create a new app → type **Business**.
2. In the app dashboard, add the **Messenger** product.
3. Under Messenger → Settings → **Access Tokens**, connect (or create) the Facebook Page for
   your cargo business, and generate a **Page Access Token**. Copy it.
4. Under App Settings → Basic, copy the **App Secret**.
5. Pick any random string for a **Verify Token** (you choose this yourself, e.g. generate one
   with `openssl rand -hex 16`).

## 3. Set environment variables on Vercel

```bash
vercel env add PAGE_ACCESS_TOKEN
vercel env add APP_SECRET
vercel env add VERIFY_TOKEN
```

Redeploy after adding them:

```bash
vercel deploy --prod
```

## 4. Configure the webhook in Meta

In Messenger → Settings → Webhooks:

- **Callback URL**: `https://your-app.vercel.app/api/webhook`
- **Verify Token**: the same value you set for `VERIFY_TOKEN`
- **Subscription fields**: `messages`, `messaging_postbacks`

Meta will call the `GET` endpoint to verify — it should return the challenge automatically if
your env vars are set correctly.

Finally, subscribe your Page to the app's webhook (there's a "Subscribe" button next to the
Page in the Messenger settings).

## 5. Test it

Message your Facebook Page. Try:

- `menu` — shows the main options (track / book / talk to a human)
- `book` — starts the booking flow (origin, destination, cargo type, weight, contact info)
- a tracking number like `CGO10001` — returns mock shipment status
- anything else — answered by the AI assistant

## Local development

```bash
cp .env.local.example .env.local
# fill in PAGE_ACCESS_TOKEN, APP_SECRET, VERIFY_TOKEN
npm run dev
```

Use a tunnel (e.g. `vercel dev` with a public URL, or `ngrok http 3000`) so Meta can reach your
local webhook while testing.

## Next steps

- Replace the in-memory session/booking store with a real database once you're happy with the
  flow (Vercel Marketplace → Neon Postgres or Upstash Redis).
- Wire `saveBooking` in `src/lib/session.ts` to notify your team (email, Slack, or your internal
  system) when a booking request comes in.
- Replace `lookupTracking` in `src/lib/tracking.ts` with a real call to your tracking system.
