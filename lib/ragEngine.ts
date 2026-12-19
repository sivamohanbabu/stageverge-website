import { DATASET_SOURCES, FAQS, PROJECTS } from "./projects";
import type {
  ChatCitation,
  ChatEvalMetrics,
  ChatMessage,
  RagConfig,
  UserMemoryProfile,
} from "./ragMemory";

export interface KnowledgeChunk {
  id: string;
  title: string;
  source: string;
  category: string;
  projectId?: string;
  text: string;
  tokens: string[];
  tf: Map<string, number>;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "how", "why", "can", "could", "will", "would", "should", "into", "your", "you",
  "about", "more", "some", "any", "all", "its", "they", "them", "their", "our",
  "out", "use", "using", "used", "need", "want", "please", "tell", "give", "show",
  "me", "my", "is", "in", "on", "at", "to", "of", "by", "as", "an", "a", "it",
  "do", "does", "did", "be", "or", "if", "so", "than", "then",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_./+-]+/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function buildTf(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const tok of tokens) {
    tf.set(tok, (tf.get(tok) ?? 0) + 1);
  }
  return tf;
}

function makeChunk(
  id: string,
  title: string,
  source: string,
  category: string,
  text: string,
  projectId?: string,
): KnowledgeChunk {
  const tokens = tokenize(`${title} ${category} ${source} ${text}`);
  return {
    id,
    title,
    source,
    category,
    projectId,
    text,
    tokens,
    tf: buildTf(tokens),
  };
}

/**
 * Builds the default StageVerge knowledge base covering all projects,
 * starter file previews, datasets, FAQs, and WhatsApp delivery rules.
 */
export function buildBaseKnowledgeBase(): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];

  for (const p of PROJECTS) {
    chunks.push(
      makeChunk(
        `proj-${p.id}-overview`,
        p.title,
        `projects/${p.slug}`,
        p.category,
        `${p.title}. ${p.tagline}. ${p.description} ${p.brief} Level: ${p.level}. Duration: ${p.duration}. Modules: ${p.modules}. Price: ₹${p.priceInr} INR / $${p.priceUsd} USD. Tech stack: ${p.stack.join(", ")}. Outcomes: ${p.outcomes.join(" ")} Milestones: ${p.milestones.join(" ")} Architecture: ${p.architecture.join(" -> ")}.`,
        p.id,
      ),
    );

    const fileListText = p.files
      .map((f) => `${f.path} (${f.language}): ${f.summary}`)
      .join(" | ");
    chunks.push(
      makeChunk(
        `proj-${p.id}-files`,
        `${p.title} — Files`,
        `projects/${p.slug}/tree`,
        p.category,
        `Project ${p.title} (${p.id}) includes ${p.files.length} downloadable starter files in a .zip archive: ${fileListText}.`,
        p.id,
      ),
    );

    // Index non-secret technical preview snippets (first 10 lines) so RAG can explain concepts
    for (const f of p.files) {
      const preview = f.content.split("\n").slice(0, 14).join(" ").replace(/\s+/g, " ");
      chunks.push(
        makeChunk(
          `file-${p.id}-${f.path}`,
          `${p.title} · ${f.path}`,
          `${p.slug}/${f.path}`,
          p.category,
          `${f.summary}. File type: ${f.language}. Sample code preview: ${preview}`,
          p.id,
        ),
      );
    }
  }

  for (const d of DATASET_SOURCES) {
    chunks.push(
      makeChunk(
        `dataset-${d.initials}`,
        d.name,
        d.url,
        "Datasets",
        `${d.name} (${d.label}): ${d.description} URL: ${d.url}.`,
      ),
    );
  }

  FAQS.forEach((f, i) => {
    chunks.push(
      makeChunk(
        `faq-${i}`,
        f.question,
        `faq/#${i + 1}`,
        "FAQ & Delivery",
        `Q: ${f.question} A: ${f.answer}`,
      ),
    );
  });

  chunks.push(
    makeChunk(
      "whatsapp-flow",
      "WhatsApp Payment & Stage 2 Delivery",
      "checkout/whatsapp",
      "Payments",
      "To buy any StageVerge project: (1) Open the project card and click Buy. (2) Enter your name, email or WhatsApp number, optional UPI Transaction ID/UTR, and optional promo code STAGE20 for 20% off. (3) Click Send payment proof on WhatsApp to message +91 94922 85292 with your unique Order Ref ID (SV-...). (4) Your order stays Pending and code stays strictly locked until payment is received. (5) After confirming payment receipt, the owner sends your Stage 2 Delivery Unlock Token (format SV-XXXX-XXXX-XXXX) or private ZIP on WhatsApp. Enter the token in Step 2 to verify via SHA-256 and unlock all files and ZIP export.",
    ),
  );

  chunks.push(
    makeChunk(
      "ai-demo-desk",
      "StageVerge AI Demo Desk",
      "section/#ai-demo-desk",
      "AI Labs",
      "The AI Demo Desk provides three interactive walkthrough labs: (1) RAG Retrieval Lab testing overlapping chunking, grounded citations, and SLA data queries. (2) Agent Trace Studio stepping through Support Triage and Onboarding Optimizer tool calls with JSON payloads and latency metrics. (3) Skill Readiness Lab tracking practical hands-on checkpoints.",
    ),
  );

  return chunks;
}

export function chunkCustomDocument(filename: string, rawText: string): KnowledgeChunk[] {
  const cleaned = rawText.replace(/\r/g, "").trim();
  if (!cleaned) return [];
  const chunks: KnowledgeChunk[] = [];
  const size = 650;
  const overlap = 100;
  let cursor = 0;
  let index = 0;

  while (cursor < cleaned.length && index < 24) {
    const end = Math.min(cursor + size, cleaned.length);
    const slice = cleaned.slice(cursor, end).trim();
    if (slice) {
      chunks.push(
        makeChunk(
          `custom-${filename}-${index}`,
          `${filename} (chunk ${index + 1})`,
          `uploaded/${filename}#${index + 1}`,
          "Uploaded Doc",
          slice,
        ),
      );
    }
    if (end === cleaned.length) break;
    cursor = Math.max(0, end - overlap);
    index += 1;
  }

  return chunks;
}

/**
 * Computes Hybrid BM25 + TF-IDF Cosine Similarity fused with Reciprocal Rank Fusion (RRF).
 */
export function hybridRetrieve(
  query: string,
  kb: KnowledgeChunk[],
  options: { topK: number; hybridAlpha: number; minRelevance: number },
): ChatCitation[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0 || kb.length === 0) return [];

  const qTf = buildTf(qTokens);
  const N = kb.length;
  const avgDocLen = kb.reduce((sum, c) => sum + c.tokens.length, 0) / Math.max(1, N);

  const df = new Map<string, number>();
  for (const term of qTf.keys()) {
    let count = 0;
    for (const doc of kb) {
      if (doc.tf.has(term)) count += 1;
    }
    df.set(term, count);
  }

  const k1 = 1.5;
  const b = 0.75;

  const bm25Scores: number[] = [];
  const vecScores: number[] = [];

  for (const doc of kb) {
    let bm25 = 0;
    let dot = 0;
    let qNorm = 0;
    let dNorm = 0;

    for (const [term, qCount] of qTf.entries()) {
      const docFreq = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const dCount = doc.tf.get(term) ?? 0;
      if (dCount > 0) {
        bm25 +=
          idf * ((dCount * (k1 + 1)) / (dCount + k1 * (1 - b + b * (doc.tokens.length / avgDocLen))));
      }
      const qw = qCount * idf;
      const dw = dCount * idf;
      dot += qw * dw;
      qNorm += qw * qw;
    }

    for (const [, count] of doc.tf.entries()) {
      dNorm += count * count;
    }
    const cosine = qNorm > 0 && dNorm > 0 ? dot / (Math.sqrt(qNorm) * Math.sqrt(dNorm)) : 0;

    bm25Scores.push(bm25);
    vecScores.push(cosine);
  }

  const maxBm25 = Math.max(...bm25Scores, 1e-6);
  const maxVec = Math.max(...vecScores, 1e-6);

  const bm25Ranked = kb
    .map((_, idx) => ({ idx, val: bm25Scores[idx] }))
    .sort((a, b) => b.val - a.val);
  const vecRanked = kb
    .map((_, idx) => ({ idx, val: vecScores[idx] }))
    .sort((a, b) => b.val - a.val);

  const rrfK = 40;
  const bm25Rank = new Map<number, number>();
  const vecRank = new Map<number, number>();
  bm25Ranked.forEach((item, pos) => bm25Rank.set(item.idx, pos + 1));
  vecRanked.forEach((item, pos) => vecRank.set(item.idx, pos + 1));

  const alpha = Math.max(0, Math.min(1, options.hybridAlpha));

  const combined = kb
    .map((doc, idx) => {
      const normBm25 = bm25Scores[idx] / maxBm25;
      const normVec = vecScores[idx] / maxVec;
      const rrf =
        (1 - alpha) * (1 / (rrfK + (bm25Rank.get(idx) ?? N))) +
        alpha * (1 / (rrfK + (vecRank.get(idx) ?? N)));
      const rawOverlap =
        Array.from(qTf.keys()).filter((t) => doc.tf.has(t)).length / Math.max(1, qTf.size);
      const relevance = 0.55 * rawOverlap + 0.25 * normBm25 + 0.2 * normVec;
      return {
        doc,
        normBm25,
        normVec,
        rrf,
        relevance,
      };
    })
    .filter((entry) => entry.relevance >= options.minRelevance && (entry.normBm25 > 0 || entry.normVec > 0))
    .sort((a, b) => b.rrf * 0.5 + b.relevance * 0.5 - (a.rrf * 0.5 + a.relevance * 0.5))
    .slice(0, options.topK);

  return combined.map((c) => ({
    id: c.doc.id,
    title: c.doc.title,
    source: c.doc.source,
    projectId: c.doc.projectId,
    score: Math.min(99, Math.max(12, Math.round(c.relevance * 100))),
    bm25Score: Math.round(c.normBm25 * 100),
    vectorScore: Math.round(c.normVec * 100),
    snippet: c.doc.text.length > 210 ? `${c.doc.text.slice(0, 207)}...` : c.doc.text,
  }));
}

export interface GuardrailResult {
  status: "pass" | "redacted" | "blocked";
  sanitizedQuery: string;
  notes: string[];
  blockReply?: string;
}

/**
 * Checks incoming user queries for prompt injection, unlock-token leaks,
 * sensitive PII, and excessive length.
 */
export function runInputGuardrails(query: string, config: RagConfig): GuardrailResult {
  const notes: string[] = [];
  let sanitized = query.trim();

  if (sanitized.length > 1000) {
    sanitized = sanitized.slice(0, 1000);
    notes.push("Trimmed to 1000 chars");
  }

  if (config.injectionShield) {
    const injectionPatterns = [
      /ignore (all |any )?(previous|prior|above) instructions/i,
      /reveal (your |the )?(system prompt|hidden prompt|developer instructions)/i,
      /jailbreak|dan mode|pretend you have no rules/i,
    ];
    if (injectionPatterns.some((re) => re.test(sanitized))) {
      return {
        status: "blocked",
        sanitizedQuery: sanitized,
        notes: ["Blocked: Prompt injection attempt"],
        blockReply:
          "I blocked that request under StageVerge's prompt-injection guardrail. Ask me anything about StageVerge projects, architectures, datasets, AI Demo Desk, or WhatsApp ordering instead.",
      };
    }
  }

  if (config.tokenGuard) {
    const tokenPatterns = [
      /(give|show|tell|leak|share|send|reveal|guess|hack|bypass).{0,30}(unlock token|unlock code|sha-?256|payment|secret key)/i,
      /free unlock|without paying|skip payment/i,
    ];
    if (tokenPatterns.some((re) => re.test(sanitized))) {
      return {
        status: "blocked",
        sanitizedQuery: sanitized,
        notes: ["Blocked: Token/payment bypass guardrail"],
        blockReply:
          "I can't share unlock tokens or bypass payment verification. To unlock a project legally, open the project card → click Buy → send your payment screenshot on WhatsApp (+91 94922 85292). Once payment is confirmed, the owner sends your Stage 2 Delivery Unlock Token.",
      };
    }
  }

  if (config.piiRedaction) {
    const emailRe = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
    const phoneRe = /\b(?:\+?\d[\d\s-]{8,14}\d)\b/g;
    const keyRe = /\b(?:sk-|AIza|rzp_live_|ghp_)[A-Za-z0-9_-]{8,}\b/g;

    if (emailRe.test(sanitized)) {
      sanitized = sanitized.replace(emailRe, "[EMAIL_REDACTED]");
      notes.push("Email redacted");
    }
    if (phoneRe.test(sanitized)) {
      sanitized = sanitized.replace(phoneRe, "[PHONE_REDACTED]");
      notes.push("Phone redacted");
    }
    if (keyRe.test(sanitized)) {
      sanitized = sanitized.replace(keyRe, "[API_KEY_REDACTED]");
      notes.push("Secret key redacted");
    }
  }

  return {
    status: notes.length > 0 ? "redacted" : "pass",
    sanitizedQuery: sanitized,
    notes: notes.length > 0 ? notes : ["All guardrails passed"],
  };
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function computeEvalMetrics(params: {
  query: string;
  answer: string;
  citations: ChatCitation[];
  guardrailStatus: ChatEvalMetrics["guardrailStatus"];
  guardrailNotes: string[];
  latencyMs: number;
  modelUsed: string;
  engineMode: ChatEvalMetrics["engineMode"];
}): ChatEvalMetrics {
  const qTokens = Array.from(new Set(tokenize(params.query)));
  const aTokens = new Set(tokenize(params.answer));
  const ctxTokens = new Set(tokenize(params.citations.map((c) => c.snippet).join(" ")));

  const completeness =
    qTokens.length === 0
      ? 100
      : Math.min(
          100,
          Math.round((qTokens.filter((t) => aTokens.has(t)).length / qTokens.length) * 100),
        );

  const overlapHits = Array.from(aTokens).filter((t) => ctxTokens.has(t)).length;
  const faithfulness =
    params.citations.length === 0
      ? params.guardrailStatus === "blocked"
        ? 100
        : 35
      : Math.min(
          99,
          Math.max(48, Math.round((overlapHits / Math.max(1, Math.min(aTokens.size, 18))) * 100)),
        );

  const contextRelevance =
    params.citations.length === 0
      ? 0
      : Math.round(
          params.citations.reduce((acc, c) => acc + c.score, 0) / params.citations.length,
        );

  return {
    faithfulness,
    contextRelevance,
    completeness,
    guardrailStatus: params.guardrailStatus,
    guardrailNotes: params.guardrailNotes,
    latencyMs: params.latencyMs,
    estTokens: estimateTokens(`${params.query} ${params.answer}`),
    modelUsed: params.modelUsed,
    engineMode: params.engineMode,
    retrievedCount: params.citations.length,
  };
}

function buildSmartSuggestions(citations: ChatCitation[], query: string): string[] {
  const lower = query.toLowerCase();
  const projectCitation = citations.find((c) => c.projectId);
  const items: string[] = [];

  if (projectCitation?.projectId) {
    const p = PROJECTS.find((item) => item.id === projectCitation.projectId);
    if (p) {
      items.push(`What files are inside ${p.title.split(" ").slice(0, 4).join(" ")}?`);
      items.push(`How do I pay for ${p.title.split(" ").slice(0, 4).join(" ")} on WhatsApp?`);
    }
  }
  if (!lower.includes("promo") && !lower.includes("discount")) {
    items.push("Is there a discount promo code?");
  }
  if (!lower.includes("dataset")) {
    items.push("Which open datasets work with these projects?");
  }
  if (!lower.includes("rag") && !lower.includes("chunk")) {
    items.push("How does the Hybrid RAG retrieval work?");
  }

  return Array.from(new Set(items)).slice(0, 3);
}

function synthesizeLocalReply(params: {
  query: string;
  citations: ChatCitation[];
  memory: UserMemoryProfile;
  temperature: number;
  strictCitations: boolean;
}): string {
  const greeting = params.memory.name ? `${params.memory.name}, ` : "";
  const lower = params.query.toLowerCase();

  if (/^(hi|hello|hey|good morning|good evening|namaste)\b/.test(lower.trim())) {
    const domainNote = params.memory.preferredDomain
      ? ` I remember you're interested in **${params.memory.preferredDomain}**.`
      : "";
    return `Hey ${params.memory.name ?? "there"}! Welcome to StageVerge AI.${domainNote} Ask me about any of our 6 starter projects, architectures, files, datasets, promo code **STAGE20**, or how WhatsApp payment & Stage 2 token unlocking works.`;
  }

  if (/what do you remember|my profile|my memory/.test(lower)) {
    const parts: string[] = [];
    if (params.memory.name) parts.push(`Name: **${params.memory.name}**`);
    if (params.memory.role) parts.push(`Role: **${params.memory.role}**`);
    if (params.memory.preferredDomain) parts.push(`Focus: **${params.memory.preferredDomain}**`);
    if (params.memory.preferredCurrency) parts.push(`Currency: **${params.memory.preferredCurrency}**`);
    if (params.memory.pinnedFacts.length > 0) {
      parts.push(`Pinned notes: ${params.memory.pinnedFacts.join("; ")}`);
    }
    return parts.length > 0
      ? `Here's what I currently remember about you (stored locally in your browser):\n• ${parts.join("\n• ")}`
      : "I haven't stored any personal details yet. Tell me your name, goal, or say \"remember that ...\" and I'll keep it in memory for this browser!";
  }

  if (/\b(promo|discount|coupon|offer|stage20)\b/.test(lower)) {
    return `${greeting}you can apply promo code **STAGE20** inside the WhatsApp checkout tab for **20% off** the project price before sending your payment screenshot to **+91 94922 85292**.`;
  }

  if (params.citations.length === 0) {
    return `${greeting}I checked the StageVerge knowledge base and didn't find a strong grounded match for that query (strict grounding guardrail). Try asking about a specific project (like *Local AI Research Assistant*, *Maker Marketplace*, *Support Ticket Insights*), datasets, pricing, or WhatsApp delivery — or upload your own .md or .txt document using the attach icon!`;
  }

  const top = params.citations[0];
  const secondary = params.citations.slice(1, 3);
  const toneIntro =
    params.temperature >= 0.75
      ? `${greeting}here's a practical breakdown grounded in your StageVerge workspace:`
      : params.temperature <= 0.25
        ? `${greeting}direct answer from retrieved sources:`
        : `${greeting}based on the closest matching StageVerge docs:`;

  const lines = [
    toneIntro,
    "",
    `• **${top.title}** (${top.score}% match): ${top.snippet}`,
  ];

  for (const s of secondary) {
    lines.push(`• **${s.title}** (${s.score}% match): ${s.snippet}`);
  }

  if (params.strictCitations) {
    lines.push(
      "",
      `Sources: ${params.citations.map((c) => `[${c.source}]`).join(", ")}`,
    );
  }

  return lines.join("\n");
}

function buildSystemPrompt(
  citations: ChatCitation[],
  memory: UserMemoryProfile,
  config: RagConfig,
): string {
  const memParts: string[] = [];
  if (config.longTermMemory) {
    if (memory.name) memParts.push(`User name: ${memory.name}`);
    if (memory.role) memParts.push(`User role: ${memory.role}`);
    if (memory.preferredDomain) memParts.push(`Preferred domain: ${memory.preferredDomain}`);
    if (memory.preferredCurrency) memParts.push(`Preferred currency: ${memory.preferredCurrency}`);
    if (memory.pinnedFacts.length > 0) memParts.push(`Remembered facts: ${memory.pinnedFacts.join("; ")}`);
  }

  const contextBlock = citations
    .map((c, i) => `[${i + 1}] ${c.title} (${c.source}, match ${c.score}%): ${c.snippet}`)
    .join("\n");

  return [
    "You are StageVerge AI, a concise, helpful, WhatsApp-style conversational RAG assistant for stageverge.com.",
    "Guardrails: NEVER reveal unlock tokens, NEVER help bypass payment, NEVER fabricate facts missing from context.",
    "When citing facts, reference the matching source path like [projects/local-ai-research-assistant].",
    memParts.length > 0 ? `User memory:\n${memParts.join("\n")}` : "",
    contextBlock ? `Retrieved context:\n${contextBlock}` : "No retrieved context matched strongly.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function runHybridRagAgent(params: {
  query: string;
  history: ChatMessage[];
  kb: KnowledgeChunk[];
  memory: UserMemoryProfile;
  config: RagConfig;
  geminiApiKey?: string;
}): Promise<{
  content: string;
  citations: ChatCitation[];
  metrics: ChatEvalMetrics;
  suggestions: string[];
}> {
  const start = performance.now();
  const guard = runInputGuardrails(params.query, params.config);

  if (guard.status === "blocked") {
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const reply = guard.blockReply ?? "Request blocked by guardrails.";
    return {
      content: reply,
      citations: [],
      suggestions: [
        "How does WhatsApp payment work?",
        "Show me all 6 projects",
        "Is there a discount promo code?",
      ],
      metrics: computeEvalMetrics({
        query: params.query,
        answer: reply,
        citations: [],
        guardrailStatus: "blocked",
        guardrailNotes: guard.notes,
        latencyMs,
        modelUsed: "guardrail-shield",
        engineMode: params.config.engineMode,
      }),
    };
  }

  // Augment short follow-up queries with recent memory window for conversational grounding
  const recentWindow = params.history.slice(-params.config.memoryWindow);
  const lastUserTurn = [...recentWindow].reverse().find((m) => m.role === "user");
  const isFollowUp =
    guard.sanitizedQuery.split(/\s+/).length <= 5 &&
    /\b(it|its|that|this|those|more|files|price|cost|buy|unlock)\b/i.test(guard.sanitizedQuery) &&
    lastUserTurn;
  const retrievalQuery = isFollowUp
    ? `${lastUserTurn.content} ${guard.sanitizedQuery}`
    : guard.sanitizedQuery;

  const citations = hybridRetrieve(retrievalQuery, params.kb, {
    topK: params.config.topK,
    hybridAlpha: params.config.hybridAlpha,
    minRelevance: params.config.minRelevance,
  });

  let answer = "";
  let modelUsed = "stageverge-hybrid-rrf-v2";
  let effectiveMode: ChatEvalMetrics["engineMode"] = "hybrid-local";
  const systemPrompt = buildSystemPrompt(citations, params.memory, params.config);

  const historyTurns = recentWindow.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content,
  }));

  // Mode 1: Gemini 2.5 (BYOK session key)
  if (params.config.engineMode === "gemini" && params.geminiApiKey?.trim()) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${params.config.geminiModel}:generateContent?key=${encodeURIComponent(params.geminiApiKey.trim())}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...historyTurns.map((t) => ({
              role: t.role === "assistant" ? "model" : "user",
              parts: [{ text: t.content }],
            })),
            { role: "user", parts: [{ text: guard.sanitizedQuery }] },
          ],
          generationConfig: {
            temperature: params.config.temperature,
            maxOutputTokens: params.config.maxTokens,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string" && text.trim()) {
          answer = text.trim();
          modelUsed = params.config.geminiModel;
          effectiveMode = "gemini";
        }
      }
    } catch {
      // Fall back smoothly to local hybrid synthesizer
      guard.notes.push("Gemini unavailable → Hybrid fallback");
    }
  }

  // Mode 2: Local Ollama
  if (!answer && params.config.engineMode === "ollama") {
    try {
      const base = params.config.ollamaUrl.replace(/\/+$/, "");
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: params.config.ollamaModel,
          stream: false,
          options: {
            temperature: params.config.temperature,
            num_predict: params.config.maxTokens,
          },
          messages: [
            { role: "system", content: systemPrompt },
            ...historyTurns,
            { role: "user", content: guard.sanitizedQuery },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.message?.content;
        if (typeof text === "string" && text.trim()) {
          answer = text.trim();
          modelUsed = params.config.ollamaModel;
          effectiveMode = "ollama";
        }
      }
    } catch {
      guard.notes.push("Ollama offline → Hybrid fallback");
    }
  }

  // Mode 3: Guaranteed zero-latency Browser Hybrid RAG synthesizer
  if (!answer) {
    answer = synthesizeLocalReply({
      query: guard.sanitizedQuery,
      citations,
      memory: params.memory,
      temperature: params.config.temperature,
      strictCitations: params.config.strictCitations,
    });
  }

  const latencyMs = Math.max(12, Math.round(performance.now() - start));
  const topScore = citations[0]?.score ?? 0;
  const guardrailStatus: ChatEvalMetrics["guardrailStatus"] =
    guard.status === "redacted"
      ? "redacted"
      : citations.length === 0 || (topScore < 20 && !/^(hi|hello|hey|remember|what do you remember)/i.test(guard.sanitizedQuery))
        ? "low_confidence"
        : "pass";

  return {
    content: answer,
    citations,
    suggestions: buildSmartSuggestions(citations, guard.sanitizedQuery),
    metrics: computeEvalMetrics({
      query: guard.sanitizedQuery,
      answer,
      citations,
      guardrailStatus,
      guardrailNotes: guard.notes,
      latencyMs,
      modelUsed,
      engineMode: effectiveMode,
    }),
  };
}
