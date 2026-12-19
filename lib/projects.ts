export type ProjectCategory =
  | "All projects"
  | "AI & ML"
  | "Web development"
  | "Data & analytics"
  | "Product design";

export interface ProjectFile {
  path: string;
  language: "tsx" | "ts" | "py" | "sql" | "json" | "md" | "css" | "env";
  summary: string;
  content: string;
}

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: Exclude<ProjectCategory, "All projects">;
  level: "Beginner" | "Intermediate";
  duration: string;
  modules: number;
  priceUsd: number;
  priceInr: number;
  rating: number;
  learners: number;
  badge: string;
  description: string;
  brief: string;
  stack: string[];
  outcomes: string[];
  milestones: string[];
  architecture: string[];
  files: ProjectFile[];
}

export interface DatasetSource {
  name: string;
  label: string;
  initials: string;
  description: string;
  url: string;
}

export const CATEGORIES: ProjectCategory[] = [
  "All projects",
  "AI & ML",
  "Web development",
  "Data & analytics",
  "Product design",
];

export const PROJECTS: ProjectItem[] = [
  {
    id: "research-assistant",
    slug: "local-ai-research-assistant",
    title: "Build a local AI research assistant",
    tagline: "Private RAG pipeline with grounded citations",
    category: "AI & ML",
    level: "Intermediate",
    duration: "4.5 hours",
    modules: 6,
    priceUsd: 29,
    priceInr: 2399,
    rating: 4.9,
    learners: 412,
    badge: "LOCAL AI",
    description:
      "Create a private, source-aware assistant that indexes your document library and answers with verifiable inline citations.",
    brief:
      "Students and engineering teams lose hours digging through PDFs and research reports. Build a local-first RAG assistant that chunks documents, ranks passages with embeddings, and streams cited answers directly from Ollama.",
    stack: ["Next.js", "TypeScript", "Ollama", "Embeddings", "RAG"],
    outcomes: [
      "Chunk and index local markdown and PDF sources deterministically.",
      "Score passage relevance with cosine similarity in TypeScript.",
      "Connect a local LLM endpoint with strict citation grounding.",
      "Handle missing models and offline states gracefully in the UI.",
    ],
    milestones: [
      "Map the ingestion workflow and chunk size strategy.",
      "Implement vector storage and cosine retrieval helper.",
      "Build the Ollama streaming chat interface with citations.",
      "Evaluate grounding accuracy across 10 benchmark questions.",
    ],
    architecture: [
      "Documents → Text Chunker → Embedding Generator → Local Index",
      "User Query → Query Vector → Top-K Retrieval → Context Window",
      "Grounded Prompt → Ollama API → Streamed Answer + Source Cards",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Quickstart guide, Ollama setup, and project architecture.",
        content: `# Local AI Research Assistant

A private, citation-first Retrieval-Augmented Generation (RAG) workspace built with Next.js, TypeScript, and local Ollama models.

## Setup

\`\`\`bash
npm install
ollama pull llama3.2
ollama pull nomic-embed-text
npm run dev
\`\`\`

## Folder structure

- \`src/lib/chunker.ts\` — Sliding-window document chunker
- \`src/lib/retriever.ts\` — Cosine similarity Top-K search
- \`src/components/ChatPanel.tsx\` — Citation-aware chat UI
- \`.env.example\` — Local Ollama endpoint config
`,
      },
      {
        path: "package.json",
        language: "json",
        summary: "Dependencies and npm scripts for running the RAG starter.",
        content: `{
  "name": "local-ai-research-assistant",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "15.2.4",
    "react": "19.0.0",
    "react-dom": "19.0.0",
    "lucide-react": "^0.475.0"
  },
  "devDependencies": {
    "typescript": "5.8.2",
    "@types/react": "19.0.10",
    "@types/node": "22.13.10"
  }
}`,
      },
      {
        path: "src/lib/chunker.ts",
        language: "ts",
        summary: "Deterministic overlapping text chunker with metadata.",
        content: `export interface DocChunk {
  id: string;
  source: string;
  index: number;
  text: string;
}

export function chunkDocument(
  source: string,
  content: string,
  chunkSize = 700,
  overlap = 120,
): DocChunk[] {
  const normalized = content.replace(/\\s+/g, " ").trim();
  const chunks: DocChunk[] = [];
  let cursor = 0;
  let index = 0;

  while (cursor < normalized.length) {
    const end = Math.min(cursor + chunkSize, normalized.length);
    const slice = normalized.slice(cursor, end).trim();
    if (slice.length > 0) {
      chunks.push({
        id: \`\${source}#\${index}\`,
        source,
        index,
        text: slice,
      });
    }
    if (end === normalized.length) break;
    cursor = Math.max(0, end - overlap);
    index += 1;
  }

  return chunks;
}`,
      },
      {
        path: "src/lib/retriever.ts",
        language: "ts",
        summary: "In-memory cosine similarity ranking for Top-K retrieval.",
        content: `import type { DocChunk } from "./chunker";

export interface EmbeddedChunk extends DocChunk {
  vector: number[];
}

export interface ScoredChunk {
  chunk: DocChunk;
  score: number;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);

  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function retrieveTopK(
  queryVector: number[],
  index: EmbeddedChunk[],
  topK = 4,
): ScoredChunk[] {
  return index
    .map((entry) => ({
      chunk: {
        id: entry.id,
        source: entry.source,
        index: entry.index,
        text: entry.text,
      },
      score: cosineSimilarity(queryVector, entry.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}`,
      },
      {
        path: "src/components/ChatPanel.tsx",
        language: "tsx",
        summary: "Interactive chat panel with grounded source citation pills.",
        content: `"use client";

import { useState } from "react";
import type { ScoredChunk } from "../lib/retriever";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: ScoredChunk[];
}

export function ChatPanel({ onAsk }: { onAsk: (q: string) => Promise<Message> }) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuery("");
    setLoading(true);

    try {
      const reply = await onAsk(trimmed);
      setMessages((prev) => [...prev, reply]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="chat-shell">
      <div className="message-list">
        {messages.map((msg, i) => (
          <article key={i} className={\`msg msg-\${msg.role}\`}>
            <p>{msg.content}</p>
            {msg.sources && msg.sources.length > 0 && (
              <div className="citations">
                {msg.sources.map((s) => (
                  <span key={s.chunk.id} className="citation-pill">
                    {s.chunk.source} · {Math.round(s.score * 100)}%
                  </span>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="chat-form">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask your local library..."
        />
        <button type="submit" disabled={loading}>
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>
    </section>
  );
}`,
      },
      {
        path: ".env.example",
        language: "env",
        summary: "Local Ollama host and default embedding model settings.",
        content: `OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=llama3.2
OLLAMA_EMBED_MODEL=nomic-embed-text
TOP_K_RESULTS=4`,
      },
    ],
  },
  {
    id: "maker-marketplace",
    slug: "maker-marketplace-starter",
    title: "Launch a marketplace for makers",
    tagline: "Storefront, catalog filters, and cart drawer",
    category: "Web development",
    level: "Beginner",
    duration: "3 hours",
    modules: 5,
    priceUsd: 19,
    priceInr: 1599,
    rating: 4.8,
    learners: 538,
    badge: "MAKER MARKET",
    description:
      "Design a welcoming storefront that helps independent creators showcase products, tell stories, and convert mobile shoppers.",
    brief:
      "Independent makers need a fast, clean catalog to present handcrafted work. Build a responsive storefront with instant filtering, creator profiles, product detail modals, and a stateful shopping bag.",
    stack: ["React", "TypeScript", "Next.js", "CSS", "Figma"],
    outcomes: [
      "Structure reusable product cards and accessible filter controls.",
      "Manage persistent cart quantities and subtotals cleanly.",
      "Design responsive mobile-first layouts with smooth transitions.",
      "Prepare clean TypeScript product schemas ready for a CMS.",
    ],
    milestones: [
      "Define creator profiles and catalog item types.",
      "Build instant category filtering and search.",
      "Create the slide-over cart drawer with live totals.",
      "Audit keyboard focus and mobile spacing.",
    ],
    architecture: [
      "Catalog Schema → Category Filter + Search Bar → Product Grid",
      "Product Card → Quick View Modal → Add to Bag Action",
      "Cart Context → Quantity Controls → Order Summary State",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Storefront starter instructions and customization notes.",
        content: `# Maker Marketplace Starter

Responsive storefront UI built with React, TypeScript, and clean modular CSS.

## Quickstart

\`\`\`bash
npm install
npm run dev
\`\`\`

Includes sample catalog data, creator attribution badges, and a client-side shopping bag hook.
`,
      },
      {
        path: "src/data/catalog.ts",
        language: "ts",
        summary: "Typed catalog records for independent creator products.",
        content: `export interface MakerProduct {
  id: string;
  name: string;
  creator: string;
  category: "Ceramics" | "Prints" | "Stationery" | "Lighting";
  priceUsd: number;
  stock: number;
}

export const CATALOG: MakerProduct[] = [
  { id: "mk-1", name: "Cobalt Pour-Over Dripper", creator: "Nila Studio", category: "Ceramics", priceUsd: 48, stock: 12 },
  { id: "mk-2", name: "Blueprint Grid Notebook", creator: "Paperline", category: "Stationery", priceUsd: 18, stock: 45 },
  { id: "mk-3", name: "Arch Desk Lamp", creator: "Forma Works", category: "Lighting", priceUsd: 86, stock: 7 },
  { id: "mk-4", name: "Horizon Risograph Print", creator: "Ink & Tide", category: "Prints", priceUsd: 32, stock: 24 },
];`,
      },
      {
        path: "src/hooks/useCart.ts",
        language: "ts",
        summary: "Immutable shopping bag state hook with live subtotals.",
        content: `"use client";

import { useMemo, useState } from "react";
import type { MakerProduct } from "../data/catalog";

export interface CartItem {
  product: MakerProduct;
  quantity: number;
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  function addItem(product: MakerProduct) {
    setItems((prev) => {
      const existing = prev.find((entry) => entry.product.id === product.id);
      if (existing) {
        return prev.map((entry) =>
          entry.product.id === product.id
            ? { ...entry, quantity: Math.min(entry.quantity + 1, product.stock) }
            : entry,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((entry) => entry.product.id !== id));
  }

  const subtotal = useMemo(
    () => items.reduce((sum, entry) => sum + entry.product.priceUsd * entry.quantity, 0),
    [items],
  );

  const count = useMemo(
    () => items.reduce((sum, entry) => sum + entry.quantity, 0),
    [items],
  );

  return { items, addItem, removeItem, subtotal, count };
}`,
      },
      {
        path: "src/components/ProductCard.tsx",
        language: "tsx",
        summary: "Reusable product card component with stock indicator.",
        content: `import type { MakerProduct } from "../data/catalog";

export function ProductCard({
  product,
  onAdd,
}: {
  product: MakerProduct;
  onAdd: (p: MakerProduct) => void;
}) {
  return (
    <article className="product-card">
      <div className="product-meta">
        <span>{product.category}</span>
        <span>{product.stock} left</span>
      </div>
      <h3>{product.name}</h3>
      <p>By {product.creator}</p>
      <div className="product-foot">
        <strong>\${product.priceUsd}</strong>
        <button type="button" onClick={() => onAdd(product)}>
          Add to bag
        </button>
      </div>
    </article>
  );
}`,
      },
      {
        path: "src/styles/theme.css",
        language: "css",
        summary: "White-and-blue CSS custom properties for the storefront.",
        content: `:root {
  --surface: #ffffff;
  --surface-alt: #f4f8ff;
  --border: #dbeafe;
  --brand: #2563eb;
  --brand-hover: #1d4ed8;
  --ink: #0f2a5e;
  --muted: #45659b;
}

.product-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 20px;
}`,
      },
    ],
  },
  {
    id: "support-insights",
    slug: "support-ticket-insights",
    title: "Turn support tickets into insights",
    tagline: "Python pipeline & SQL metrics for service health",
    category: "Data & analytics",
    level: "Intermediate",
    duration: "3.5 hours",
    modules: 5,
    priceUsd: 24,
    priceInr: 1999,
    rating: 4.9,
    learners: 294,
    badge: "SIGNAL / NOISE",
    description:
      "Analyze support volume, SLA resolution times, and recurring issue clusters to build an executive-ready service dashboard.",
    brief:
      "Growing support teams need early signals before backlog spikes turn into churn. Clean raw ticket logs, aggregate SLA metrics with SQL and Pandas, and surface clear operational recommendations.",
    stack: ["Python", "Pandas", "SQL", "Analytics", "CSV"],
    outcomes: [
      "Normalize timestamps, categories, and SLA breaches in Pandas.",
      "Write reusable SQL window queries for weekly resolution trends.",
      "Surface top recurring complaint themes with transparent KPIs.",
      "Export clean summary JSON ready for frontend charts.",
    ],
    milestones: [
      "Inspect missing values and schema drift in raw ticket CSVs.",
      "Compute median response time and SLA attainment rate.",
      "Aggregate weekly topic trends by priority tier.",
      "Package structured JSON output for dashboard rendering.",
    ],
    architecture: [
      "Raw Tickets CSV → Pandas Cleaning → SLA Feature Columns",
      "SQL Warehouse Views → Weekly Rollups → Priority Breakdown",
      "Insights Exporter → JSON Report → Interactive Dashboard",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Analytics pipeline setup and sample command reference.",
        content: `# Support Ticket Insights Pipeline

Turn raw support CSV exports into structured SLA and trend metrics.

## Run locally

\`\`\`bash
pip install -r requirements.txt
python src/analyze_tickets.py data/sample_tickets.csv
\`\`\`
`,
      },
      {
        path: "requirements.txt",
        language: "md",
        summary: "Pinned Python dependencies for data processing.",
        content: `pandas==2.2.3
numpy==2.1.3
python-dateutil==2.9.0`,
      },
      {
        path: "src/analyze_tickets.py",
        language: "py",
        summary: "Core SLA computation and topic rollup script.",
        content: `import json
import sys
from pathlib import Path
import pandas as pd


def compute_summary(csv_path: str) -> dict:
    df = pd.read_csv(csv_path, parse_dates=["created_at", "resolved_at"])
    df["resolution_hours"] = (
        (df["resolved_at"] - df["created_at"]).dt.total_seconds() / 3600.0
    )
    df["sla_met"] = df["resolution_hours"] <= df["sla_target_hours"]

    by_topic = (
        df.groupby("topic")
        .agg(
            tickets=("ticket_id", "count"),
            median_hours=("resolution_hours", "median"),
            sla_rate=("sla_met", "mean"),
        )
        .sort_values("tickets", ascending=False)
        .reset_index()
    )

    return {
        "total_tickets": int(len(df)),
        "overall_sla_rate": round(float(df["sla_met"].mean()) * 100, 1),
        "median_resolution_hours": round(float(df["resolution_hours"].median()), 2),
        "topics": by_topic.to_dict(orient="records"),
    }


if __name__ == "__main__":
    source = sys.argv[1] if len(sys.argv) > 1 else "data/sample_tickets.csv"
    report = compute_summary(source)
    Path("out").mkdir(exist_ok=True)
    Path("out/summary.json").write_text(json.dumps(report, indent=2))
    print(f"Wrote summary for {report['total_tickets']} tickets.")`,
      },
      {
        path: "sql/sla_weekly.sql",
        language: "sql",
        summary: "Weekly SLA attainment query using SQL window functions.",
        content: `WITH ticket_metrics AS (
  SELECT
    DATE_TRUNC('week', created_at) AS week_start,
    priority,
    EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0 AS hours_to_resolve,
    sla_target_hours
  FROM support_tickets
  WHERE resolved_at IS NOT NULL
)
SELECT
  week_start,
  priority,
  COUNT(*) AS total_tickets,
  ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hours_to_resolve)::numeric, 2) AS median_hours,
  ROUND(AVG(CASE WHEN hours_to_resolve <= sla_target_hours THEN 1.0 ELSE 0.0 END) * 100, 1) AS sla_pct
FROM ticket_metrics
GROUP BY week_start, priority
ORDER BY week_start DESC, priority;`,
      },
      {
        path: "data/schema.json",
        language: "json",
        summary: "Expected input dataset column definitions.",
        content: `{
  "required_columns": [
    "ticket_id",
    "created_at",
    "resolved_at",
    "priority",
    "topic",
    "sla_target_hours"
  ],
  "timestamp_format": "ISO-8601 UTC"
}`,
      },
    ],
  },
  {
    id: "onboarding-flow",
    slug: "onboarding-flow-kit",
    title: "Design an onboarding flow that converts",
    tagline: "Multi-step activation UI & funnel telemetry",
    category: "Product design",
    level: "Beginner",
    duration: "2.5 hours",
    modules: 4,
    priceUsd: 15,
    priceInr: 1299,
    rating: 4.8,
    learners: 465,
    badge: "FIRST VALUE",
    description:
      "Guide new sign-ups to their first meaningful win with animated progress steps, smart defaults, and activation tracking.",
    brief:
      "Products often win sign-ups but lose momentum during setup. Build a crisp multi-step onboarding stepper with clear progress feedback, skip-safe steps, and lightweight event tracking hooks.",
    stack: ["Figma", "React", "TypeScript", "Analytics", "UX"],
    outcomes: [
      "Break complex setup into 3–4 low-friction milestone steps.",
      "Capture activation events without blocking the UI thread.",
      "Design accessible form validation and empty-state guidance.",
      "Measure drop-off rates across each funnel stage.",
    ],
    milestones: [
      "Audit the current setup friction points.",
      "Map step state transitions and back/skip logic.",
      "Implement the animated progress stepper component.",
      "Verify funnel events fire accurately on completion.",
    ],
    architecture: [
      "Welcome Step → Role Selection → Workspace Preset → Launch",
      "Step State Machine → Validation Gate → Progress Bar Fill",
      "Event Dispatcher → Funnel Analytics Adapter → Summary",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Onboarding kit structure and activation metrics guide.",
        content: `# Onboarding Flow Conversion Kit

A reusable multi-step onboarding starter focused on fast time-to-first-value.

## Included modules

- \`src/flowConfig.ts\` — Step definitions and defaults
- \`src/components/Stepper.tsx\` — Accessible progress stepper
- \`src/lib/events.ts\` — Typed funnel analytics adapter
`,
      },
      {
        path: "src/flowConfig.ts",
        language: "ts",
        summary: "Structured step copy, goals, and optional skip flags.",
        content: `export interface OnboardingStep {
  id: string;
  title: string;
  subtitle: string;
  optional: boolean;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "role",
    title: "Tell us what you are building",
    subtitle: "We will tailor starter templates to your focus.",
    optional: false,
  },
  {
    id: "goal",
    title: "Pick your first milestone",
    subtitle: "Choose a quick win to complete in under 10 minutes.",
    optional: false,
  },
  {
    id: "invite",
    title: "Collaborate with your team",
    subtitle: "Invite peers now or skip and share a link later.",
    optional: true,
  },
];`,
      },
      {
        path: "src/lib/events.ts",
        language: "ts",
        summary: "Typed activation funnel event dispatcher.",
        content: `export type FunnelEvent =
  | { name: "onboarding_started"; source: string }
  | { name: "step_completed"; stepId: string; elapsedMs: number }
  | { name: "step_skipped"; stepId: string }
  | { name: "onboarding_finished"; totalMs: number };

export function trackFunnelEvent(event: FunnelEvent) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("stageverge:funnel", { detail: event }));
}`,
      },
      {
        path: "src/components/Stepper.tsx",
        language: "tsx",
        summary: "Accessible horizontal stepper with completion state.",
        content: `import type { OnboardingStep } from "../flowConfig";

export function Stepper({
  steps,
  currentIndex,
}: {
  steps: OnboardingStep[];
  currentIndex: number;
}) {
  return (
    <ol className="stepper" aria-label="Setup progress">
      {steps.map((step, index) => {
        const status =
          index < currentIndex ? "done" : index === currentIndex ? "active" : "upcoming";
        return (
          <li key={step.id} className={\`step step-\${status}\`}>
            <span className="step-index">{index + 1}</span>
            <span className="step-title">{step.title}</span>
          </li>
        );
      })}
    </ol>
  );
}`,
      },
    ],
  },
  {
    id: "campus-connect",
    slug: "campus-community-hub",
    title: "Create a campus community hub",
    tagline: "Event discovery, clubs directory, and RSVP state",
    category: "Web development",
    level: "Intermediate",
    duration: "4 hours",
    modules: 6,
    priceUsd: 25,
    priceInr: 2099,
    rating: 4.8,
    learners: 329,
    badge: "COMMUNITY HUB",
    description:
      "Build an event and interest-group hub with instant search, calendar tags, and smooth one-click RSVP state management.",
    brief:
      "Students miss great workshops because announcements are scattered across chat groups. Centralize events, club tags, seat counts, and instant RSVP persistence into one fast Next.js interface.",
    stack: ["Next.js", "TypeScript", "React", "UX", "LocalStorage"],
    outcomes: [
      "Model typed events, host clubs, and capacity counters.",
      "Build keyboard-friendly live search and topic tag filters.",
      "Persist attendee RSVP state across browser reloads.",
      "Design clear sold-out, registered, and empty states.",
    ],
    milestones: [
      "Define event and club directory schemas.",
      "Implement tag filtering and fuzzy keyword search.",
      "Build RSVP toggle with capacity guardrails.",
      "Polish responsive cards for mobile event check-in.",
    ],
    architecture: [
      "Event Feed → Search + Club Tag Filters → Sorted Cards",
      "RSVP Action → Capacity Check → LocalStorage Persistence",
      "My Schedule Drawer → Upcoming Registered Events",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Community hub quickstart and data model guide.",
        content: `# Campus Community Hub

Event discovery, club filtering, and persistent RSVP management for student communities.

## Commands

\`\`\`bash
npm install
npm run dev
\`\`\`
`,
      },
      {
        path: "src/types/event.ts",
        language: "ts",
        summary: "Event and RSVP state TypeScript definitions.",
        content: `export interface CampusEvent {
  id: string;
  title: string;
  club: string;
  category: "AI Lab" | "Design" | "Systems" | "Career";
  dateIso: string;
  location: string;
  capacity: number;
  registeredCount: number;
}

export type RsvpMap = Record<string, boolean>;`,
      },
      {
        path: "src/lib/filterEvents.ts",
        language: "ts",
        summary: "Case-insensitive search and category filtering helper.",
        content: `import type { CampusEvent } from "../types/event";

export function filterEvents(
  events: CampusEvent[],
  query: string,
  category: string,
): CampusEvent[] {
  const q = query.trim().toLowerCase();

  return events
    .filter((evt) => category === "All" || evt.category === category)
    .filter((evt) => {
      if (!q) return true;
      return (
        evt.title.toLowerCase().includes(q) ||
        evt.club.toLowerCase().includes(q) ||
        evt.location.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}`,
      },
      {
        path: "src/hooks/useRsvp.ts",
        language: "ts",
        summary: "Persistent RSVP toggle hook backed by localStorage.",
        content: `"use client";

import { useEffect, useState } from "react";
import type { RsvpMap } from "../types/event";

const STORAGE_KEY = "campus_hub_rsvps_v1";

export function useRsvp() {
  const [rsvps, setRsvps] = useState<RsvpMap>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setRsvps(JSON.parse(saved));
    } catch {
      // Ignore invalid local storage state
    }
  }, []);

  function toggle(eventId: string) {
    setRsvps((prev) => {
      const next = { ...prev, [eventId]: !prev[eventId] };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }

  return { rsvps, toggle };
}`,
      },
    ],
  },
  {
    id: "finance-dashboard",
    slug: "personal-finance-dashboard",
    title: "Build a personal finance dashboard",
    tagline: "Cashflow grouping, savings goals, and clean charts",
    category: "Data & analytics",
    level: "Beginner",
    duration: "3 hours",
    modules: 5,
    priceUsd: 21,
    priceInr: 1749,
    rating: 4.9,
    learners: 604,
    badge: "FINANCE CLARITY",
    description:
      "Transform raw monthly transactions into a calm, readable view of income, spending categories, and savings targets.",
    brief:
      "Most budget tools overwhelm users with noisy tables. Build a clear personal cashflow tracker that categorizes spending automatically, projects monthly savings pace, and renders clean accessible visuals.",
    stack: ["React", "TypeScript", "Charts", "Product", "CSS"],
    outcomes: [
      "Group transaction rows into clean monthly budget categories.",
      "Compute savings rate and remaining budget dynamically.",
      "Format currencies accurately with Intl.NumberFormat.",
      "Present financial metrics with calm, accessible contrast.",
    ],
    milestones: [
      "Design the transaction record schema and categories.",
      "Write pure aggregation helpers for totals and pace.",
      "Build savings goal progress bars and monthly cards.",
      "Verify formatting across USD and INR locales.",
    ],
    architecture: [
      "Transactions List → Category Reducer → Budget Rollups",
      "Income vs. Expense → Savings Rate KPI → Goal Progress Bar",
      "Locale Formatter → Currency Display Toggle (USD / INR)",
    ],
    files: [
      {
        path: "README.md",
        language: "md",
        summary: "Personal finance dashboard starter documentation.",
        content: `# Personal Finance Dashboard

Clean budgeting, category aggregation, and savings goal progress components built in TypeScript.

## Run locally

\`\`\`bash
npm install
npm run dev
\`\`\`
`,
      },
      {
        path: "src/lib/summarize.ts",
        language: "ts",
        summary: "Pure reducer computing cashflow, categories, and savings rate.",
        content: `export interface Transaction {
  id: string;
  date: string;
  label: string;
  category: "Housing" | "Food" | "Transport" | "Learning" | "Income";
  amount: number; // positive for income, negative for expense
}

export interface MonthlySummary {
  income: number;
  expenses: number;
  net: number;
  savingsRatePct: number;
  byCategory: Record<string, number>;
}

export function summarizeTransactions(rows: Transaction[]): MonthlySummary {
  let income = 0;
  let expenses = 0;
  const byCategory: Record<string, number> = {};

  for (const row of rows) {
    if (row.amount >= 0) {
      income += row.amount;
    } else {
      const abs = Math.abs(row.amount);
      expenses += abs;
      byCategory[row.category] = (byCategory[row.category] ?? 0) + abs;
    }
  }

  const net = income - expenses;
  const savingsRatePct = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;

  return { income, expenses, net, savingsRatePct, byCategory };
}`,
      },
      {
        path: "src/lib/formatMoney.ts",
        language: "ts",
        summary: "Locale-safe currency formatter supporting USD and INR.",
        content: `export type CurrencyCode = "USD" | "INR";

export function formatMoney(amount: number, currency: CurrencyCode = "USD"): string {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}`,
      },
      {
        path: "src/data/sampleTransactions.ts",
        language: "ts",
        summary: "Clean sample dataset for instant local preview.",
        content: `import type { Transaction } from "../lib/summarize";

export const SAMPLE_TRANSACTIONS: Transaction[] = [
  { id: "t1", date: "2026-12-01", label: "Monthly Salary", category: "Income", amount: 4800 },
  { id: "t2", date: "2026-12-03", label: "Apartment Rent", category: "Housing", amount: -1450 },
  { id: "t3", date: "2026-12-06", label: "Groceries & Coffee", category: "Food", amount: -320 },
  { id: "t4", date: "2026-12-09", label: "Transit Pass", category: "Transport", amount: -95 },
  { id: "t5", date: "2026-12-12", label: "StageVerge Course Kit", category: "Learning", amount: -29 },
];`,
      },
    ],
  },
];

export const DATASET_SOURCES: DatasetSource[] = [
  {
    name: "Kaggle Datasets",
    label: "COMMUNITY DATA",
    initials: "K",
    description: "Community-shared datasets for analytics, machine learning, and project practice.",
    url: "https://www.kaggle.com/datasets",
  },
  {
    name: "Hugging Face Datasets",
    label: "AI & ML",
    initials: "HF",
    description: "Discover ML-ready text, image, audio, document, and tabular datasets.",
    url: "https://huggingface.co/datasets",
  },
  {
    name: "UCI Machine Learning Repository",
    label: "RESEARCH DATA",
    initials: "UCI",
    description: "A long-running collection of datasets for learning and academic research.",
    url: "https://archive.ics.uci.edu/datasets",
  },
  {
    name: "Google Dataset Search",
    label: "DATA DISCOVERY",
    initials: "G",
    description: "Search dataset listings from universities, publishers, and public sources.",
    url: "https://datasetsearch.research.google.com/",
  },
  {
    name: "OpenML",
    label: "OPEN SCIENCE",
    initials: "OML",
    description: "Find shareable datasets and benchmark tasks for reproducible experiments.",
    url: "https://www.openml.org/search?type=data",
  },
  {
    name: "Data.gov",
    label: "PUBLIC DATA",
    initials: "US",
    description: "Explore U.S. government open data across topics and public agencies.",
    url: "https://data.gov/",
  },
];

export const FAQS = [
  {
    question: "How do I get the project code and check the files after payment?",
    answer:
      "Once your payment completes, the project unlocks instantly in your workspace. You can browse every folder and file in the built-in File Explorer, inspect syntax-highlighted code, copy individual snippets, download single files, or export the entire project as a .zip bundle.",
  },
  {
    question: "How does Razorpay payment verification work?",
    answer:
      "The frontend loads Razorpay Standard Checkout (UPI, Cards, Netbanking, Wallets in INR or USD) and talks to the included Cloudflare Worker backend (backend/razorpay-server/worker.js) to create orders with server-side pricing and verify HMAC-SHA256 signatures before unlocking files. Until NEXT_PUBLIC_RAZORPAY_API_BASE is configured on the build, the checkout runs in a safe simulated preview mode with no real charges.",
  },
  {
    question: "Where are my unlocked demo projects saved?",
    answer:
      "Unlocked projects persist locally in your browser's localStorage so refreshing keeps your library open. You can also reset the demo lock anytime from inside the My Library drawer to preview the locked experience again.",
  },
  {
    question: "Can I preview the project structure before unlocking?",
    answer:
      "Yes. Every project lets you open the Files & Code tab to see its full file tree, line counts, architecture flow, and the top preview lines of each file before completing checkout.",
  },
];

export function formatPrice(amountUsd: number, amountInr: number, currency: "USD" | "INR") {
  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amountInr);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amountUsd);
}
