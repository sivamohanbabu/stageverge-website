# StageVerge — System Design & Progress Tracker

Live site: **https://stageverge.com/**

This README tracks the overall **system design** and **build progress** for StageVerge (no secrets, keys, or unlock tokens are stored here).

---

## System Design Diagram

```mermaid
flowchart LR
  subgraph CICD["1. Hosting & CI/CD"]
    GH["GitHub Repo (master)"]
    GA["GitHub Actions (static.yml)"]
    GP["GitHub Pages + SSL (stageverge.com)"]
    GH --> GA --> GP
  end

  subgraph UI["2. Frontend Application (Next.js 15)"]
    HERO["Hero & Stack Strip"]
    DESK["AI Demo Desk (3 Interactive Labs)"]
    CAT["Project Catalog (6 Starters + Filters)"]
    MOD["Workspace Modal (Overview / Files / .zip)"]
    CHAT["WhatsApp-Style Assistant Widget"]
    STORE["Browser localStorage (Orders & Preferences)"]
    GP --> HERO
    HERO --> DESK
    HERO --> CAT
    CAT --> MOD
    MOD <--> STORE
    CHAT <--> STORE
  end

  subgraph FLOW["3. Payment & Gated Delivery"]
    ORDER["Order Ref (SV-XXXX) + Promo STAGE20"]
    WA["WhatsApp Direct (+91 94922 85292)"]
    GATE["Stage 2 Token Verification"]
    MOD --> ORDER --> WA --> GATE
    CHAT -->|"Agentic Quote & Order Card"| ORDER
    GATE -->|"Unlocks Files & .zip"| MOD
    GATE -->|"In-Chat .zip Delivery"| CHAT
  end

  subgraph OPT["4. Optional Server Upgrade"]
    WORKER["Serverless API / Worker"]
    PRIV["Private File Storage (Signed Links)"]
    WORKER --> PRIV
  end

  GATE -.->|"Upgrade path"| WORKER
```

---

## What You Have Completed

| Module | Status | Notes |
| :--- | :--- | :--- |
| **Custom Domain & SSL (`stageverge.com`)** | ✅ Done | Configured on GitHub Pages with HTTPS enforced |
| **Automated Deployment (`static.yml`)** | ✅ Done | Push to `master` builds static export and deploys |
| **Commercial Design System** | ✅ Done | White-and-blue theme with black macOS window bars & red/yellow/green dots |
| **Hero & Practical Stack Strip** | ✅ Done | Quick category shortcuts and interactive file preview card |
| **Interactive AI Demo Desk** | ✅ Done | 3 hands-on labs (Workflow Lab, Trace Studio, Skill Readiness) |
| **Project Catalog & Search** | ✅ Done | 6 projects, single-row filter pills with counts, sort, INR/USD toggle |
| **Workspace Modal & `.zip` Exporter** | ✅ Done | Brief, outcomes, milestones, file tree preview, full code viewer, copy & `.zip` |
| **Direct WhatsApp Order Flow** | ✅ Done | Pre-filled `wa.me/919492285292` order message with Order Ref & `STAGE20` (20% off) |
| **Stage 2 Token Verification** | ✅ Done | Unlocks files only after payment confirmation (hashes only, no plaintext tokens in repo) |
| **Conversational Chat Assistant** | ✅ Done | WhatsApp-style icon-only UI, memory, preferences, quality metrics & guardrails |
| **Agentic Order-to-Delivery Chat** | ✅ Done | In-chat project recommendations, `STAGE20` quote cards, WhatsApp order sync, unlock verification & `.zip` delivery |
| **Confidentiality & Automated Testing** | ✅ Done | Blocks internal implementation probes; 33/33 automated test cases passing |
| **Datasets & FAQ Sections** | ✅ Done | 6 curated open dataset sources and interactive accordion FAQ |

---

## Optional Next Milestones

- [ ] Add your **UPI ID** (`NEXT_PUBLIC_UPI_ID`) if you want it displayed directly in Step 1 checkout.
- [ ] Move paid `.zip` archives to **private storage / serverless backend** so commercial files are never bundled in static frontend assets.
- [ ] Switch GitHub repo to **Private** (by hosting on Cloudflare Pages or Vercel free tier).
- [ ] Upgrade `next` to a patched 15.x release and update GitHub Actions steps off Node.js 20 deprecation warnings.
- [ ] Add analytics (privacy-friendly) to measure project views, Demo Desk usage, and WhatsApp order clicks.

---

## High-Level Structure

- `app/` — Layout, global theme styles, and main page composition
- `components/` — Hero, AI Demo Desk, Catalog Cards, Workspace Modal, Orders Drawer, Assistant Widget, Datasets, FAQ
- `lib/` — Project catalog, `.zip` builder, WhatsApp/token verification helpers, assistant logic & memory
- `scripts/` — Local owner utilities (token generator and dataset exporter)
- `backend/` — Optional serverless worker scaffold
- `public/` — Custom domain (`CNAME`)
