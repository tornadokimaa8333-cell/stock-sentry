# Stock Sentry 📦

Never run out of stock again. Stock Sentry watches your Google Sheet
inventory and emails you the moment an item runs low or sells out.

**No database.** Alert state lives in a hidden `_alerts` tab inside the
same sheet. Deploys free on Vercel Hobby + cron-job.org.

## How it works

1. Keep updating stock in Google Sheets like you always do.
2. Sheet columns: `A: Product | B: Quantity | C: Threshold` (C optional,
   falls back to `DEFAULT_THRESHOLD`).
3. Every 10 minutes the app reads the sheet. If an item just crossed its
   threshold → 🟡 low-stock email. Hit zero → 🔴 out-of-stock email.
4. Emails fire only on state *transitions* (OK→LOW→OUT), so no spam.
   Restocking resets the state, so the next dip alerts again.
5. `/` shows a live dashboard sorted worst-first.

## Setup

### 1. Google service account
- [Google Cloud Console](https://console.cloud.google.com) → new project
- Enable **Google Sheets API**
- Create a **service account** → Keys → add JSON key → download
- From the JSON: `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`,
  `private_key` → `GOOGLE_PRIVATE_KEY`
- **Share the sheet** with the service account email as **Editor**
  (write access is needed for the hidden `_alerts` tab)

### 2. Resend
- [resend.com](https://resend.com) → API key → `RESEND_API_KEY`
- Verify a sending domain, set `ALERT_FROM` and `ALERT_TO`

### 3. Deploy
- Copy `.env.example` → `.env.local`, fill in values
- Push to GitHub → import in Vercel → add the same env vars
- Generate `CRON_SECRET`: `openssl rand -hex 32`

### 4. Schedule (free)
- [cron-job.org](https://cron-job.org) → new job
- URL: `https://your-app.vercel.app/api/cron/check-stock`
- Schedule: every 10 minutes
- Header: `Authorization: Bearer <CRON_SECRET>`

### Test
```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://your-app.vercel.app/api/cron/check-stock
```

Expected: `{"checked": N, "alerted": {"out": [...], "low": [...]}}`

## Stack

Next.js 15 (App Router) · Google Sheets API · Resend · Vercel

## License

MIT
