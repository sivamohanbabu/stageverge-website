# StageVerge — Interactive Project Marketplace & Code Explorer

Animated white-and-blue **Next.js** frontend for **stageverge.com** with **Razorpay Standard Checkout** integration and a ready-to-deploy Cloudflare Worker backend.

## Features

- **Animated white-and-blue UI** powered by `framer-motion` and `lucide-react` (`#ffffff` to `#0f2a5e`).
- **Interactive Hero Workbench**: Click any file inside the hero preview to inspect syntax-highlighted code immediately.
- **Filterable Project Catalog**: Animated category pills, instant search across titles/stack/filenames, sorting, and `INR` / `USD` currency toggle (defaulting to `INR` for Razorpay).
- **Razorpay Checkout → Unlock Code → File Explorer**:
  - Live mode (when `NEXT_PUBLIC_RAZORPAY_API_BASE` is configured): creates a Razorpay order via the Worker backend, opens the official white-and-blue Razorpay Standard Checkout modal (`UPI`, `Cards`, `Netbanking`, `Wallets`), verifies the HMAC-SHA256 signature on the server, and unlocks the project with its saved Payment ID receipt.
  - Preview mode (before backend env vars are configured on GitHub Pages): lets visitors test the full unlock flow safely with zero real charges.
  - Promo code `STAGE20` applies a 20% discount (enforced server-side in `worker.js` too).
- **Full Project File Explorer & ZIP Export**: Browse every unlocked file, copy code, download individual files, or export a real `.zip` archive generated in the browser (`lib/zip.ts`).

## Connecting Live / Test Razorpay Payments

Never place `RAZORPAY_KEY_SECRET` in frontend code or GitHub Pages environment variables.

1. **Deploy the included Cloudflare Worker backend**:
   ```bash
   cd backend/razorpay-server
   npx wrangler secret put RAZORPAY_KEY_ID
   npx wrangler secret put RAZORPAY_KEY_SECRET
   npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
   npx wrangler deploy
   ```
2. **Copy `.env.example` to `.env.local`** (or configure GitHub Actions secrets/vars for the build):
   ```env
   NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...
   NEXT_PUBLIC_RAZORPAY_API_BASE=https://stageverge-razorpay.<your-subdomain>.workers.dev
   ```
3. **Optional webhook**: Point Razorpay Dashboard → **Webhooks** to `https://<worker-url>/webhook` for `payment.captured`.

## Local development

```bash
npm install
npm run dev
```

Build static export (`out/`):

```bash
npm run build
```

## Deployment

Pushes to `master` trigger `.github/workflows/static.yml`, which builds `./out` and deploys directly to GitHub Pages at **`stageverge.com`**.
