# StageVerge — WhatsApp Payment & Gated Code Delivery

Animated white-and-blue **Next.js** marketplace for **`stageverge.com`**.

## How the Payment → Delivery Flow Works

1. **Preview:** Visitors explore project details, milestones, tech stack, full file tree, and the first 6 preview lines of each file. Full code stays **locked**.
2. **Pay via WhatsApp:** The buyer enters their name, email/WhatsApp number, optional UPI Transaction ID / UTR (and optional promo code `STAGE20`), and clicks **Send payment proof on WhatsApp**.
   - Opens `wa.me` with a pre-filled structured message containing the Order Ref ID (`SV-...`), project title, amount, and buyer details.
   - Marks the order as **Pending Verification** in the buyer's browser — **code remains locked**.
3. **Code Delivered Only After Payment Received:** Once you receive and verify the payment screenshot / UTR on WhatsApp, reply with either:
   - The **Delivery Unlock Code** (so the buyer unlocks the explorer & `.zip` export right on `stageverge.com`), **or**
   - Your private project `.zip` / GitHub repository invite directly on WhatsApp.

## Owner Setup (Configure Your WhatsApp & UPI)

1. Copy `.env.example` to `.env.local` (or set as GitHub Actions build variables):
   ```env
   NEXT_PUBLIC_WHATSAPP_NUMBER=919876543210
   NEXT_PUBLIC_UPI_ID=yourname@upi
   NEXT_PUBLIC_PAYMENT_PAYEE_NAME=StageVerge
   ```
2. **Generate Delivery Unlock Codes** (run locally, never commit plaintext codes):
   ```bash
   node scripts/generate-unlock-code.mjs research-assistant SV-AI-2026
   ```
   Put only the **SHA-256 hash** into `NEXT_PUBLIC_UNLOCK_HASHES` (JSON object mapping `projectId -> hash`), and send the plaintext code on WhatsApp **only after payment is received**.
   *(For maximum security on commercial repos, host paid source archives on a private server/repo and deliver signed links after payment rather than bundling paid source code in static frontend JS.)*

## Local Build & Deploy

```bash
npm install
npm run build
```

Pushes to `master` deploy automatically to **`https://stageverge.com/`** via `.github/workflows/static.yml`.
