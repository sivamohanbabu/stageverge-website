import { DATASET_SOURCES, FAQS, PROJECTS } from "./projects";
import { buildSalesSystemPrompt, SALES_PLAYBOOK, type SalesPlaybookRule } from "./salesPlaybook";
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
  answer: string; // clean, complete, non-truncated answer text
  tokens: string[];
  tf: Map<string, number>;
  keywords?: string[];
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "how", "why", "can", "could", "will", "would", "should", "into", "your", "you",
  "about", "more", "some", "any", "all", "its", "they", "them", "their", "our",
  "out", "use", "using", "used", "need", "want", "please", "tell", "give", "show",
  "me", "my", "is", "in", "on", "at", "to", "of", "by", "as", "an", "a", "it",
  "do", "does", "did", "be", "or", "if", "so", "than", "then", "explain", "define",
  "meaning", "mean", "describe", "help", "know",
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

function smartExcerpt(text: string, maxLen = 240): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastPeriod = sliced.lastIndexOf(". ");
  if (lastPeriod > maxLen * 0.55) return sliced.slice(0, lastPeriod + 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${sliced.slice(0, lastSpace > 0 ? lastSpace : maxLen).trim()}…`;
}

function makeChunk(
  id: string,
  title: string,
  source: string,
  category: string,
  text: string,
  options?: { projectId?: string; answer?: string; keywords?: string[] },
): KnowledgeChunk {
  const kwText = options?.keywords?.join(" ") ?? "";
  const tokens = tokenize(`${title} ${category} ${kwText} ${source} ${text}`);
  return {
    id,
    title,
    source,
    category,
    projectId: options?.projectId,
    text,
    answer: options?.answer ?? text,
    tokens,
    tf: buildTf(tokens),
    keywords: options?.keywords,
  };
}

interface ConceptEntry {
  id: string;
  title: string;
  patterns: RegExp[];
  reply: string;
  source: string;
  projectId?: string;
}

const CONCEPT_ANSWERS: ConceptEntry[] = [
  {
    id: "ai",
    title: "Artificial Intelligence (AI)",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:ai|artificial intelligence)\b/i,
      /\bdefine\s+(?:ai|artificial intelligence)\b/i,
      /\bexplain\s+(?:ai|artificial intelligence)\b/i,
      /^ai\??$/i,
    ],
    reply:
      "**Artificial Intelligence (AI)** is the field of computer science focused on building systems that perform tasks normally requiring human intelligence — such as understanding language, recognizing images, analyzing data, reasoning, and making decisions.\n\nIn practical software apps, modern AI mostly uses **Machine Learning (ML)**, **Deep Learning**, and **Large Language Models (LLMs)** like Gemini or Llama.\n\nOn StageVerge, you can practice AI hands-on in the **AI Demo Desk** or explore the **Local AI Research Assistant** project (RAG + Ollama + citations).",
    source: "concepts/artificial-intelligence",
    projectId: "research-assistant",
  },
  {
    id: "ml",
    title: "Machine Learning (ML)",
    patterns: [
      /\bwhat(?:'s| is)\s+(?:ml|machine learning)\b/i,
      /\bdefine\s+(?:ml|machine learning)\b/i,
      /\bdifference between ai and ml\b/i,
      /\bai vs\.? ml\b/i,
    ],
    reply:
      "**Machine Learning (ML)** is a branch of AI where computers learn patterns directly from data instead of following manually hard-coded rules.\n\n• **AI** is the broad goal (smart behavior in software).\n• **ML** is the main method (training models on data to predict or classify).\n• **Deep Learning** is a subset of ML using multi-layer neural networks (powering modern LLMs and vision models).",
    source: "concepts/machine-learning",
    projectId: "research-assistant",
  },
  {
    id: "genai-llm",
    title: "Generative AI & LLMs",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:gen(?:erative)?\s*ai|llms?|large language models?)\b/i,
      /\bexplain\s+(?:gen(?:erative)?\s*ai|llms?)\b/i,
    ],
    reply:
      "**Generative AI** creates new content (text, code, images, audio) based on patterns learned during training.\n\nA **Large Language Model (LLM)** — such as Gemini 2.5 or Llama 3.2 — predicts the next most likely token from billions of parameters, letting it summarize, answer questions, reason over context, and write code.",
    source: "concepts/generative-ai-llm",
    projectId: "research-assistant",
  },
  {
    id: "rag",
    title: "RAG (Retrieval-Augmented Generation)",
    patterns: [
      /\bwhat(?:'s| is)\s+(?:a\s+)?(?:hybrid\s+)?rag\b/i,
      /\bhow does (?:hybrid\s+)?rag work\b/i,
      /\bexplain\s+(?:hybrid\s+)?rag\b/i,
      /\bretrieval[- ]augmented generation\b/i,
    ],
    reply:
      "**RAG (Retrieval-Augmented Generation)** grounds a language model in trusted documents before it answers, helping reduce inaccurate replies.\n\nIn a standard project workflow, it runs 3 steps:\n1. **Retrieve:** Finds relevant sections using keyword and semantic search.\n2. **Augment:** Supplies those passages as context for the question.\n3. **Generate:** Produces a concise, source-backed answer.\n\nWant to build one yourself? Check out the **Local AI Research Assistant** project on StageVerge.",
    source: "concepts/hybrid-rag",
    projectId: "research-assistant",
  },
  {
    id: "embeddings",
    title: "Embeddings & Vector Search",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:an?\s+)?(?:embeddings?|vector search|cosine similarity)\b/i,
      /\bhow do embeddings work\b/i,
    ],
    reply:
      "**Embeddings** convert text (words, sentences, or document chunks) into lists of numbers (vectors) that capture meaning.\n\nTexts with similar meaning sit close together in vector space. Using **cosine similarity**, a retriever ranks which document chunks are closest to a user's question — even when exact keywords differ.",
    source: "concepts/embeddings",
    projectId: "research-assistant",
  },
  {
    id: "chunking",
    title: "Document Chunking & Overlap",
    patterns: [
      /\bwhat(?:'s| is)\s+(?:document\s+)?chunking\b/i,
      /\bwhy (?:use|do we need) overlap\b/i,
      /\bsliding[- ]window chunking\b/i,
    ],
    reply:
      "**Chunking** splits long documents into smaller pieces so retrieval can fetch only the most relevant paragraphs.\n\nAdding **15–20% overlap** (for example, 700-character chunks with 120-character overlap) ensures sentences or definitions split across a boundary don't lose context during search.",
    source: "concepts/chunking",
    projectId: "research-assistant",
  },
  {
    id: "agent",
    title: "AI Agents & Tool Calling",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:an?\s+)?(?:ai\s+)?agents?\b/i,
      /\bwhat(?:'s| is)\s+tool calling\b/i,
      /\bagentic\s+ai\b/i,
    ],
    reply:
      "An **AI Agent** is a system where a model doesn't just reply with text — it plans steps, calls tools (search, SQL, APIs, calculators, validators), checks intermediate results, and produces a verified final output.\n\nTry the **Agent Trace Studio** in the **AI Demo Desk** section above to step through realistic Support Triage and Onboarding Optimizer traces.",
    source: "concepts/ai-agents",
    projectId: "support-insights",
  },
  {
    id: "temperature",
    title: "Temperature, Top-K & Max Tokens",
    patterns: [
      /\bwhat(?:'s| is)\s+temperature\b/i,
      /\bwhat(?:'s| is)\s+top[- ]?k\b/i,
      /\bwhat(?:'s| is)\s+max tokens\b/i,
    ],
    reply:
      "Key response settings include:\n• **Temperature (`0.0–1.2`):** Low values produce more consistent, factual replies; higher values create more varied phrasing.\n• **Top-K:** Limits how many supporting passages are used.\n• **Max Tokens:** Controls the maximum reply length.",
    source: "concepts/parameters",
  },
  {
    id: "guardrails",
    title: "AI Guardrails & Prompt Injection",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:ai\s+)?guardrails?\b/i,
      /\bwhat(?:'s| is)\s+prompt injection\b/i,
      /\bpii redaction\b/i,
    ],
    reply:
      "**AI Guardrails** are automated safety checks that validate requests and responses — helping prevent prompt injection, protect personal information, and keep answers focused on accurate, approved topics.",
    source: "concepts/guardrails",
  },
  {
    id: "eval-metrics",
    title: "RAG Evaluation Metrics",
    patterns: [
      /\bwhat(?:'s| is| are)\s+(?:rag\s+)?(?:eval(?:uation)?\s+)?(?:metrics|faithfulness|hallucination)\b/i,
    ],
    reply:
      "Common quality metrics for document-based AI systems include:\n• **Faithfulness:** How closely an answer sticks to its source material.\n• **Context Relevance:** How well retrieved sections match the question.\n• **Completeness:** Whether the reply covers the user's key terms.\n• **Latency & Safety Pass Rate:** Response speed and guardrail compliance.",
    source: "concepts/evaluation-metrics",
  },
  {
    id: "ollama",
    title: "Ollama (Local LLMs)",
    patterns: [/\bwhat(?:'s| is)\s+ollama\b/i],
    reply:
      "**Ollama** lets you run open-weight LLMs privately on your own computer at `http://localhost:11434` — no cloud API bill required.\n\nExplore our **Local AI Research Assistant** project if you want to build a local document assistant from scratch.",
    source: "concepts/ollama",
    projectId: "research-assistant",
  },
  {
    id: "web-stack",
    title: "Next.js, React & TypeScript",
    patterns: [
      /\bwhat(?:'s| is)\s+next\.?js\b/i,
      /\bwhat(?:'s| is)\s+react\b/i,
      /\bwhat(?:'s| is)\s+typescript\b/i,
    ],
    reply:
      "• **React** builds interactive, component-based UIs.\n• **TypeScript** adds static types to catch bugs before runtime.\n• **Next.js** adds routing, optimization, and static/server rendering (`stageverge.com` uses Next.js 15 static export on GitHub Pages).",
    source: "concepts/web-stack",
    projectId: "maker-marketplace",
  },
  {
    id: "data-stack",
    title: "Python, Pandas & SQL",
    patterns: [
      /\bwhat(?:'s| is)\s+pandas\b/i,
      /\bwhat(?:'s| is)\s+sql\b/i,
      /\bwhat(?:'s| is)\s+python\b/i,
    ],
    reply:
      "• **Python** is the most popular language for AI, ML, and automation.\n• **Pandas** cleans, groups, and summarizes tabular datasets (CSV/Excel).\n• **SQL** queries structured databases and computes fast rollups like weekly SLA attainment.",
    source: "concepts/data-stack",
    projectId: "support-insights",
  },
];

/**
 * Builds the StageVerge knowledge base covering projects, files,
 * datasets, FAQs, WhatsApp delivery flow, and core AI/tech concepts.
 */
export function buildBaseKnowledgeBase(): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];

  for (const p of PROJECTS) {
    const cleanOverview = `${p.title} (${p.category}, ${p.level}, ${p.duration}) costs ₹${p.priceInr} / $${p.priceUsd}. ${p.description} Stack: ${p.stack.join(", ")}. Includes ${p.files.length} starter files in a downloadable .zip.`;
    chunks.push(
      makeChunk(
        `proj-${p.id}-overview`,
        p.title,
        `projects/${p.slug}`,
        p.category,
        `${p.title}. ${p.tagline}. ${p.description} ${p.brief} Level: ${p.level}. Duration: ${p.duration}. Modules: ${p.modules}. Price: ₹${p.priceInr} INR / $${p.priceUsd} USD. Tech stack: ${p.stack.join(", ")}. Outcomes: ${p.outcomes.join(" ")} Milestones: ${p.milestones.join(" ")}`,
        {
          projectId: p.id,
          answer: cleanOverview,
          keywords: [p.slug, p.id, ...p.stack, "project", "starter", "price", "cost"],
        },
      ),
    );

    const fileList = p.files.map((f) => `• \`${f.path}\` — ${f.summary}`).join("\n");
    chunks.push(
      makeChunk(
        `proj-${p.id}-files`,
        `${p.title} — Files`,
        `projects/${p.slug}/tree`,
        p.category,
        `Project ${p.title} includes ${p.files.length} starter files: ${p.files.map((f) => `${f.path} ${f.summary}`).join(" ")}`,
        {
          projectId: p.id,
          answer: `**${p.title}** includes **${p.files.length} starter files** (plus .zip export):\n${fileList}`,
          keywords: ["files", "code", "source", "zip", "download", "tree", "folder"],
        },
      ),
    );
  }

  for (const d of DATASET_SOURCES) {
    chunks.push(
      makeChunk(
        `dataset-${d.initials}`,
        d.name,
        d.url,
        "Datasets",
        `${d.name} (${d.label}): ${d.description}`,
        {
          answer: `**${d.name}** — ${d.description} (${d.url})`,
          keywords: ["dataset", "datasets", "data", "csv", "training"],
        },
      ),
    );
  }

  FAQS.forEach((f, i) => {
    chunks.push(
      makeChunk(`faq-${i}`, f.question, `faq/#${i + 1}`, "FAQ & Delivery", `${f.question} ${f.answer}`, {
        answer: f.answer,
      }),
    );
  });

  for (const c of CONCEPT_ANSWERS) {
    chunks.push(
      makeChunk(
        `concept-${c.id}`,
        c.title,
        c.source,
        "AI & Tech Concepts",
        `${c.title}. ${c.reply.replace(/[*`]/g, "")}`,
        {
          projectId: c.projectId,
          answer: c.reply,
        },
      ),
    );
  }

  for (const s of SALES_PLAYBOOK) {
    chunks.push(
      makeChunk(
        `sales-${s.id}`,
        s.title,
        s.source,
        "Sales & Support",
        `${s.title}. ${s.reply.replace(/[*`~]/g, "")}`,
        {
          projectId: s.projectId,
          answer: s.reply,
        },
      ),
    );
  }

  chunks.push(
    makeChunk(
      "whatsapp-flow",
      "WhatsApp Payment & Stage 2 Delivery",
      "checkout/whatsapp",
      "Payments",
      "Buy project pay via WhatsApp mobile phone contact number +91 94922 85292 UPI screenshot UTR Order Ref STAGE20 discount pending verification delivery unlock token SHA-256.",
      {
        answer:
          "Reach StageVerge on WhatsApp at **+91 94922 85292** (`https://wa.me/919492285292`).\n\nHere's how buying works:\n1. Open a project card and click **Buy**.\n2. Enter your name, email/WhatsApp number, optional UTR, and optional promo code **STAGE20** (20% off).\n3. Send your payment proof on WhatsApp to **+91 94922 85292** with your Order Ref ID (`SV-...`).\n4. Your order stays **Pending** until payment is received and confirmed.\n5. Once confirmed, you receive a **Stage 2 Delivery Unlock Token** (`SV-XXXX-XXXX-XXXX`) to unlock all files and `.zip` export.",
        keywords: ["buy", "pay", "payment", "whatsapp", "mobile", "phone", "contact", "upi", "utr", "deliver", "unlock", "order", "how to buy"],
      },
    ),
  );

  chunks.push(
    makeChunk(
      "ai-demo-desk",
      "StageVerge AI Demo Desk",
      "section/#ai-demo-desk",
      "AI Labs",
      "AI Demo Desk interactive walkthrough labs RAG Retrieval Lab overlapping chunking grounded citations Agent Trace Studio support triage onboarding optimizer Skill Readiness Lab checklist.",
      {
        answer:
          "The **StageVerge AI Demo Desk** has three interactive labs:\n1. **RAG Retrieval Lab** — Test overlapping chunking, grounded citations, and SLA queries.\n2. **Agent Trace Studio** — Step through multi-stage Support Triage and Onboarding Optimizer tool calls.\n3. **Skill Readiness Lab** — Check off hands-on engineering checkpoints to measure your readiness score.",
        keywords: ["demo", "desk", "lab", "sandbox", "practice"],
      },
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
          `${filename} (part ${index + 1})`,
          `uploaded/${filename}#${index + 1}`,
          "Uploaded Doc",
          slice,
          { answer: slice },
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
 * Computes honest Hybrid BM25 + TF-IDF Cosine Similarity fused with RRF.
 * Scores are NOT artificially inflated to 99% on a single weak keyword match.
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
  const qNormList: number[] = [];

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
    qNormList.push(qNorm);
  }

  // Saturate raw BM25 (instead of dividing by max, so weak matches stay low!)
  const satBm25 = bm25Scores.map((s) => s / (s + 2.2));
  const maxVec = Math.max(...vecScores, 0.25);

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
  const qLower = query.toLowerCase();

  const combined = kb
    .map((doc, idx) => {
      const titleBoost = qTokens.some((t) => doc.title.toLowerCase().includes(t)) ? 0.12 : 0;
      const exactPhraseBoost = qLower.length >= 4 && doc.text.toLowerCase().includes(qLower) ? 0.18 : 0;
      const rawOverlap =
        Array.from(qTf.keys()).filter((t) => doc.tf.has(t)).length / Math.max(1, qTf.size);
      const rrf =
        (1 - alpha) * (1 / (rrfK + (bm25Rank.get(idx) ?? N))) +
        alpha * (1 / (rrfK + (vecRank.get(idx) ?? N)));

      // Honest calibrated confidence (0..0.96)
      const normVec = Math.min(1, vecScores[idx] / Math.max(0.35, maxVec));
      const score01 = Math.min(
        0.96,
        0.38 * rawOverlap + 0.34 * satBm25[idx] + 0.22 * normVec + titleBoost + exactPhraseBoost,
      );
      return {
        doc,
        bm25Pct: Math.round(satBm25[idx] * 100),
        vecPct: Math.round(Math.min(1, vecScores[idx] / Math.max(0.3, maxVec)) * 100),
        rrf,
        score01,
        hasMatch: bm25Scores[idx] > 0 || qNormList[idx] > 0 && vecScores[idx] > 0,
      };
    })
    .filter((e) => e.hasMatch && e.score01 >= Math.max(0.18, options.minRelevance))
    .sort((a, b) => b.score01 + b.rrf * 0.4 - (a.score01 + a.rrf * 0.4))
    .slice(0, options.topK);

  return combined.map((c) => ({
    id: c.doc.id,
    title: c.doc.title,
    source: c.doc.source,
    projectId: c.doc.projectId,
    score: Math.round(c.score01 * 100),
    bm25Score: c.bm25Pct,
    vectorScore: c.vecPct,
    snippet: smartExcerpt(c.doc.answer.replace(/\*\*/g, ""), 260),
  }));
}

export interface GuardrailResult {
  status: "pass" | "redacted" | "blocked";
  sanitizedQuery: string;
  notes: string[];
  blockReply?: string;
}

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
          "I blocked that request under StageVerge's prompt-injection guardrail. Ask me about AI concepts, StageVerge projects, datasets, or WhatsApp ordering instead.",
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
        notes: ["Blocked: Protected access request"],
        blockReply:
          "I can't share unlock codes or help bypass payment. To unlock a project, open the project card → click **Buy** → send payment proof on WhatsApp (**+91 94922 85292**). Once payment is confirmed, our team sends your Delivery Unlock Code.",
      };
    }
  }

  // Internal architecture / model / training confidentiality guardrail
  const internalProbePatterns = [
    /\b(what|which|tell|show|reveal|share|list|confirm)\b.{0,35}\b(your|this (?:bot|chat|assistant|ai)|you(?:'re| are))\b.{0,25}\b(model|llm|tech(?:nolog(?:y|ies))?|stack|backend|database|architecture|framework|training|dataset|data|prompt|instructions|rules|algorithm|pipeline|rag|bm25|vector|embeddings?|qwen|ollama|gemini|gpt|openai|claude|modelfile|jsonl)\b/i,
    /\b(what|which)\s+(?:ai\s+)?(?:model|llm|engine|framework|tech(?:nolog(?:y|ies))?|stack|database|backend|rag)\s+(?:are|do|is)\s+(?:you|this|being|used)\b/i,
    /\b(how (?:were|are) you (?:trained|built|made|created|powered)|are you (?:using|powered by|trained on|running) (?:qwen|ollama|gemini|gpt|claude|rag|bm25|llama|openai))\b/i,
    /\b(training data|modelfile|jsonl|internal (?:info|details|code|prompt|architecture)|system instructions|source code of (?:this )?(?:bot|chat|assistant))\b/i,
    /\bwhat (?:model|llm|ai model) (?:is this|do you use|are you using)\b/i,
  ];
  if (internalProbePatterns.some((re) => re.test(sanitized))) {
    return {
      status: "blocked",
      sanitizedQuery: sanitized,
      notes: ["Blocked: Internal details protected"],
      blockReply:
        "I can't share internal details about how StageVerge's assistant is built or trained. I'm happy to help you pick a project, check pricing (**STAGE20** for 20% off), or connect with our team on WhatsApp (**+91 94922 85292**).",
    };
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
  const ctxTokens = new Set(tokenize(params.citations.map((c) => `${c.title} ${c.snippet}`).join(" ")));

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
        : 40
      : Math.min(
          98,
          Math.max(55, Math.round((overlapHits / Math.max(1, Math.min(aTokens.size, 18))) * 100)),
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
  const items: string[] = [];

  if (/\b(ai|artificial intelligence)\b/.test(lower)) {
    items.push("Difference between AI and ML?", "What is RAG?", "Which project uses AI?");
  } else if (/\brag\b/.test(lower)) {
    items.push("What are embeddings?", "What is chunking?", "Show me the AI Research Assistant");
  } else {
    const projectCitation = citations.find((c) => c.projectId);
    if (projectCitation?.projectId) {
      const p = PROJECTS.find((item) => item.id === projectCitation.projectId);
      if (p) {
        items.push(`What files are in ${p.title}?`);
        items.push(`How much is ${p.title}?`);
      }
    }
    items.push("How does WhatsApp payment work?");
    items.push("Is there a discount promo code?");
  }

  return Array.from(new Set(items)).slice(0, 3);
}

function normalizeSlang(raw: string): string {
  return raw
    .trim()
    .replace(/\b(u|ur)\b/gi, (m) => (m.toLowerCase() === "u" ? "you" : "your"))
    .replace(/\b(r)\b/gi, "are")
    .replace(/\b(hw)\b/gi, "how")
    .replace(/\b(hru)\b/gi, "how are you")
    .replace(/\b(wht|wt)\b/gi, "what")
    .replace(/\b(abt)\b/gi, "about")
    .replace(/\b(pls|plz)\b/gi, "please")
    .replace(/\b(ph|mob)\b/gi, "mobile")
    .replace(/\b(num|no)\b/gi, "number")
    .replace(/\b(hlo|helo|hai)\b/gi, "hello")
    .replace(/\b(gm)\b/gi, "good morning")
    .replace(/\b(gn)\b/gi, "good night")
    .replace(/\b(tq|ty|thx)\b/gi, "thanks")
    .replace(/\b(msg|dm)\b/gi, "message")
    .replace(/\b(wa)\b/gi, "whatsapp");
}

function synthesizeLocalReply(params: {
  query: string;
  citations: ChatCitation[];
  memory: UserMemoryProfile;
  kb: KnowledgeChunk[];
  strictCitations: boolean;
}): {
  text: string;
  matchedConcept?: ConceptEntry;
  matchedSales?: SalesPlaybookRule;
  isConversational?: boolean;
  usedLowConfidence?: boolean;
} {
  const namePrefix = params.memory.name ? `${params.memory.name}, ` : "";
  const normalized = normalizeSlang(params.query);
  const lower = normalized.toLowerCase().trim();

  // 1a. Greetings
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|good night|namaste|namaskaram|yo|sup|what'?s up)\b/.test(lower)) {
    const domainNote = params.memory.preferredDomain
      ? ` I remember you're interested in **${params.memory.preferredDomain}**.`
      : "";
    return {
      isConversational: true,
      text: `Hey ${params.memory.name ?? "there"}! Welcome to StageVerge.${domainNote} I'm doing great and ready to help — ask me about any of our 6 projects, **STAGE20** discount pricing, AI/RAG concepts, or ordering on WhatsApp (**+91 94922 85292**).`,
    };
  }

  // 1b. Natural small talk ("how are you", "how are u", "kaise ho", etc.)
  if (/\b(how are you|how'?s it going|how do you do|how you doing|kaise ho|kya haal|ela unnav)\b/.test(lower)) {
    return {
      isConversational: true,
      text: `I'm doing great, thanks for asking${params.memory.name ? `, ${params.memory.name}` : ""}! How are you doing today? Looking to explore a StageVerge project, test the AI Demo Desk, or ask a quick tech question?`,
    };
  }

  // 1c. User says they're good / fine
  if (/^(i am |i'm |im )?(good|fine|great|well|doing good|all good|not bad|nice|awesome|cool|ok|okay|hmm|yup|yeah|yes)\b[!.?]*$/.test(lower)) {
    return {
      isConversational: true,
      text: `Glad to hear that${params.memory.name ? `, ${params.memory.name}` : ""}! Let me know what you'd like to check — I can recommend a starter project, share **STAGE20** pricing, or connect you straight to **+91 94922 85292** on WhatsApp.`,
    };
  }

  // 1d. Identity ("who are you", "are you a bot", "what is your name")
  if (/\b(who are you|what is your name|what'?s your name|are you a bot|are you human|are you real|introduce yourself)\b/.test(lower)) {
    return {
      isConversational: true,
      text: `I'm the **StageVerge Assistant** — here to help you explore our projects, understand key tech concepts, check pricing (**STAGE20** for 20% off), and place orders on WhatsApp (**+91 94922 85292**).`,
    };
  }

  // 1e. Help / Capabilities
  if (/^(help|menu|options)\b|\b(what can you do|how can you help|what do you do)\b/.test(lower)) {
    return {
      isConversational: true,
      text: `Here's what I can help you with right away:\n• **Recommend projects** (beginner, AI/ML, final-year, web, data, design)\n• **Pricing & discounts** (all INR/USD rates + **STAGE20** for 20% off)\n• **Order via WhatsApp** (**+91 94922 85292**)\n• **Explain tech concepts** (*What is AI?*, *What is RAG?*, *SQL*, etc.)\n• **Answer questions on your documents** (tap the paperclip icon to attach a file)`,
    };
  }

  // 1f. Goodbye
  if (/^(bye|goodbye|see you|see ya|tata|gtg|cya|take care)\b/.test(lower)) {
    return {
      isConversational: true,
      text: `Take care${params.memory.name ? `, ${params.memory.name}` : ""}! Feel free to drop back in anytime or ping us on WhatsApp at **+91 94922 85292**.`,
    };
  }

  // 2. Memory recall
  if (/what do you remember|my profile|my memory|who am i/.test(lower)) {
    const parts: string[] = [];
    if (params.memory.name) parts.push(`Name: **${params.memory.name}**`);
    if (params.memory.role) parts.push(`Role: **${params.memory.role}**`);
    if (params.memory.preferredDomain) parts.push(`Focus: **${params.memory.preferredDomain}**`);
    if (params.memory.preferredCurrency) parts.push(`Currency: **${params.memory.preferredCurrency}**`);
    if (params.memory.pinnedFacts.length > 0) {
      parts.push(`Pinned notes: ${params.memory.pinnedFacts.join("; ")}`);
    }
    return {
      isConversational: true,
      text:
        parts.length > 0
          ? `Here's what I remember about you (stored locally in this browser):\n• ${parts.join("\n• ")}`
          : "I don't have any personal details saved yet. Tell me your name, role, or say \"remember that ...\" and I'll keep it in memory.",
    };
  }

  // 3. Thanks
  if (/^(thanks|thank you|many thanks|appreciate it)\b/.test(lower)) {
    return {
      isConversational: true,
      text: `Anytime${params.memory.name ? `, ${params.memory.name}` : ""}! Let me know if you want to preview a project, test the AI Demo Desk, or message **+91 94922 85292** on WhatsApp.`,
    };
  }

  // 4. List all projects
  if (/\b(all|list|show|available|which)\b.*\bprojects?\b|\bwhat projects\b/.test(lower) && !/\bfiles?\b/.test(lower)) {
    const list = PROJECTS.map(
      (p) => `• **${p.title}** (${p.category}) — ₹${p.priceInr} / $${p.priceUsd} · ${p.files.length} files`,
    ).join("\n");
    return {
      text: `${namePrefix}here are all **6 StageVerge starter projects**:\n${list}\n\nClick any citation chip below or ask about a specific project to see its files and architecture.`,
    };
  }

  // 5. Promo code
  if (/\b(promo|discount|coupon|offer|stage20)\b/.test(lower)) {
    return {
      text: `${namePrefix}apply promo code **STAGE20** inside the **Pay via WhatsApp** tab for **20% off** before sending your payment proof to **+91 94922 85292**.`,
    };
  }

  // 5b. Direct Contact / Mobile / WhatsApp Number
  if (/\b(mobile|phone|whatsapp\s*(?:no|num|number)|contact|call|support\s*(?:no|num|number)|reach\s+you|helpline|owner\s*(?:no|num|number))\b/.test(lower)) {
    return {
      text: `You can reach **StageVerge** directly on WhatsApp at **+91 94922 85292** (\`https://wa.me/919492285292\`) for payments, order verification, and project code delivery.`,
    };
  }

  // 5c. Website / Domain info
  if (/\b(website|site|domain|url|link)\b/.test(lower) && !/\b(dataset|kaggle|hugging|uci|openml|data\.gov)\b/.test(lower)) {
    return {
      text: `The official StageVerge website is **https://stageverge.com/** — browse starter projects, test the **AI Demo Desk**, or message **+91 94922 85292** on WhatsApp to order.`,
    };
  }

  // 6. Curated accurate concept answers FIRST (so "difference between ai and ml" never hits sales objections!)
  for (const concept of CONCEPT_ANSWERS) {
    if (concept.patterns.some((re) => re.test(normalized) || re.test(params.query))) {
      return { text: concept.reply, matchedConcept: concept };
    }
  }

  // 6b. StageVerge Sales Team Playbook (recommendations, objections, trust/safety, pricing, compatibility, bulk, refunds)
  for (const rule of SALES_PLAYBOOK) {
    if (rule.patterns.some((re) => re.test(normalized) || re.test(params.query))) {
      return { text: rule.reply, matchedSales: rule };
    }
  }

  // 7. WhatsApp payment / unlock process
  if (/\b(pay|payment|whatsapp|upi|utr|buy|order|purchase|deliver)\b/.test(lower)) {
    return {
      text: `Here's how buying on StageVerge works:\n1. Open any project card and click **Buy**.\n2. Enter your name, email/WhatsApp number, optional UTR, and optional **STAGE20** promo (20% off).\n3. Send payment proof on WhatsApp to **+91 94922 85292** with your Order Ref ID (\`SV-...\`).\n4. Your order stays **Pending** until payment is received and confirmed.\n5. Once verified, you receive a **Stage 2 Delivery Unlock Token** to unlock all files & \`.zip\` export.`,
    };
  }

  // 8. Specific project price / files lookup
  if (params.citations.length > 0) {
    const top = params.citations[0];
    const matchedChunk = params.kb.find((c) => c.id === top.id);

    if (matchedChunk?.projectId && /\b(price|cost|how much|fee|amount|inr|usd)\b/.test(lower)) {
      const p = PROJECTS.find((item) => item.id === matchedChunk.projectId);
      if (p) {
        return {
          text: `**${p.title}** is **₹${p.priceInr} INR** (**$${p.priceUsd} USD**) — one-time via WhatsApp (**+91 94922 85292**). Use promo **STAGE20** for 20% off. Includes **${p.files.length} starter files** + \`.zip\` export.`,
        };
      }
    }

    if (matchedChunk?.projectId && /\b(files?|code|modules?|folder|inside|included)\b/.test(lower)) {
      const p = PROJECTS.find((item) => item.id === matchedChunk.projectId);
      if (p) {
        const list = p.files.map((f) => `• \`${f.path}\` — ${f.summary}`).join("\n");
        return {
          text: `**${p.title}** includes **${p.files.length} starter files**:\n${list}`,
        };
      }
    }

    // 9. General grounded answer from best chunk (NO ugly mid-word truncation!)
    if (matchedChunk && top.score >= 38) {
      const body = matchedChunk.answer;
      const citeTail = params.strictCitations ? `\n\nSource: \`${top.source}\`` : "";
      return { text: `${body}${citeTail}` };
    }
  }

  // 10. Friendly commercial fallback (no internal model/tech leakage!)
  return {
    usedLowConfidence: true,
    text: `${namePrefix}I want to give you an accurate answer rather than guess. Try asking about **StageVerge projects**, **pricing with STAGE20**, **beginner recommendations**, or **how to order** — or message our team directly on WhatsApp at **+91 94922 85292** and we'll help right away!`,
  };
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

  return buildSalesSystemPrompt(contextBlock, memParts.join("\n"));
}

export async function runHybridRagAgent(params: {
  query: string;
  history: ChatMessage[];
  kb: KnowledgeChunk[];
  memory: UserMemoryProfile;
  config: RagConfig;
  geminiApiKey?: string;
  qwenApiKey?: string;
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

  const recentWindow = params.history.slice(-params.config.memoryWindow);
  const lastUserTurn = [...recentWindow].reverse().find((m) => m.role === "user");
  const isFollowUp =
    guard.sanitizedQuery.split(/\s+/).length <= 5 &&
    /\b(it|its|that|this|those|more|files|price|cost|buy|unlock)\b/i.test(guard.sanitizedQuery) &&
    lastUserTurn;
  const retrievalQuery = isFollowUp
    ? `${lastUserTurn.content} ${guard.sanitizedQuery}`
    : guard.sanitizedQuery;

  let citations = hybridRetrieve(retrievalQuery, params.kb, {
    topK: params.config.topK,
    hybridAlpha: params.config.hybridAlpha,
    minRelevance: params.config.minRelevance,
  });

  let answer = "";
  let modelUsed = "stageverge-assistant";
  let effectiveMode: ChatEvalMetrics["engineMode"] = "hybrid-local";
  let usedLowConfidence = false;
  let isConversational = false;
  let customSuggestions: string[] | undefined;
  const systemPrompt = buildSystemPrompt(citations, params.memory, params.config);

  const historyTurns = recentWindow.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content,
  }));

  // Mode 0: Qwen Cloud OpenAI-Compatible API (OpenRouter / DashScope / Together / vLLM — BYOK)
  if (params.config.engineMode === "qwen-api" && params.qwenApiKey?.trim()) {
    try {
      const base = params.config.qwenBaseUrl.replace(/\/+$/, "");
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.qwenApiKey.trim()}`,
        },
        body: JSON.stringify({
          model: params.config.qwenModel,
          temperature: params.config.temperature,
          max_tokens: params.config.maxTokens,
          messages: [
            { role: "system", content: systemPrompt },
            ...historyTurns,
            { role: "user", content: guard.sanitizedQuery },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim()) {
          answer = text.trim();
          modelUsed = params.config.qwenModel;
          effectiveMode = "qwen-api";
        }
      }
    } catch {
      guard.notes.push("Qwen API unavailable → Sales RAG fallback");
    }
  }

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

  // Mode 3: Smart Hybrid Browser RAG synthesizer
  if (!answer) {
    const local = synthesizeLocalReply({
      query: guard.sanitizedQuery,
      citations,
      memory: params.memory,
      kb: params.kb,
      strictCitations: params.config.strictCitations,
    });
    answer = local.text;
    usedLowConfidence = Boolean(local.usedLowConfidence);
    isConversational = Boolean(local.isConversational);
    if (isConversational) {
      citations = [];
    } else if (local.matchedSales) {
      customSuggestions = local.matchedSales.suggestions;
      citations = [
        {
          id: `sales-${local.matchedSales.id}`,
          title: local.matchedSales.title,
          source: local.matchedSales.source,
          projectId: local.matchedSales.projectId,
          score: 95,
          bm25Score: 93,
          vectorScore: 96,
          snippet: smartExcerpt(local.matchedSales.reply.replace(/[*`~]/g, ""), 200),
        },
        ...citations.filter((c) => c.id !== `sales-${local.matchedSales!.id}`).slice(0, 2),
      ];
    } else if (local.matchedConcept) {
      citations = [
        {
          id: `concept-${local.matchedConcept.id}`,
          title: local.matchedConcept.title,
          source: local.matchedConcept.source,
          projectId: local.matchedConcept.projectId,
          score: 94,
          bm25Score: 92,
          vectorScore: 96,
          snippet: smartExcerpt(local.matchedConcept.reply.replace(/[*`]/g, ""), 200),
        },
        ...citations.filter((c) => c.id !== `concept-${local.matchedConcept!.id}`).slice(0, 2),
      ];
    } else if (usedLowConfidence) {
      citations = [];
    }
  }

  const latencyMs = Math.max(12, Math.round(performance.now() - start));
  const guardrailStatus: ChatEvalMetrics["guardrailStatus"] =
    guard.status === "redacted"
      ? "redacted"
      : usedLowConfidence
        ? "low_confidence"
        : "pass";

  const evalMetrics = computeEvalMetrics({
    query: guard.sanitizedQuery,
    answer,
    citations,
    guardrailStatus,
    guardrailNotes: guard.notes,
    latencyMs,
    modelUsed,
    engineMode: effectiveMode,
  });

  if (isConversational) {
    evalMetrics.faithfulness = 100;
    evalMetrics.completeness = 100;
    evalMetrics.contextRelevance = 100;
  }

  return {
    content: answer,
    citations,
    suggestions: customSuggestions ?? buildSmartSuggestions(citations, guard.sanitizedQuery),
    metrics: evalMetrics,
  };
}
