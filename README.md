# StageVerge — Interactive Project Marketplace & Code Explorer

Animated white-and-blue **Next.js** frontend for **stageverge.com** (static export deployed to GitHub Pages).

## Features

- **Animated white-and-blue UI** powered by `framer-motion` and `lucide-react` (respects `prefers-reduced-motion`).
- **Interactive Hero Workbench**: Click any file right inside the hero card to inspect syntax-highlighted code immediately.
- **Filterable Project Catalog**: Animated category pills (`layoutId`), live search across titles/tech stacks/filenames, sorting, and `USD` / `INR` currency toggle.
- **Demo Payment → Unlock Code Workflow**:
  - Locked projects show their full structure, milestones, architecture flow, and top preview lines.
  - Completing the simulated demo checkout (supports demo promo code `STAGE20` for 20% off) unlocks the project immediately in `localStorage`.
- **Full Project File Explorer & ZIP Export**:
  - Browse every file in the unlocked project with line counts and summaries.
  - Copy code to clipboard, download individual files, or export a real `.zip` archive generated client-side (`lib/zip.ts`).
- **My Library Drawer**: Quick access to all unlocked projects, `.zip` exports, and a **Reset demo locks** option.
- **Production Payments Note**: Because GitHub Pages serves a static export (`output: "export"`), checkout is intentionally simulated (no card inputs, no real charges). To accept real payments and securely gate private source code, connect a payment provider (e.g., Stripe or Razorpay) with a server-side webhook and signed download URLs.

## Local development

```bash
npm install
npm run dev
```

Build the static export (`out/`):

```bash
npm run build
```

## Deployment

Pushes to `master` trigger `.github/workflows/static.yml`, which builds `./out` and deploys directly to GitHub Pages at **`stageverge.com`** (`CNAME` and `public/CNAME`).
