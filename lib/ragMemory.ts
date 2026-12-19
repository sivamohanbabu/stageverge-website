export interface UserMemoryProfile {
  name?: string;
  role?: string;
  preferredDomain?: string;
  preferredCurrency?: "INR" | "USD";
  pinnedFacts: string[];
  updatedAt: string;
}

export interface ChatEvalMetrics {
  faithfulness: number; // 0..100
  contextRelevance: number; // 0..100
  completeness: number; // 0..100
  guardrailStatus: "pass" | "redacted" | "blocked" | "low_confidence";
  guardrailNotes: string[];
  latencyMs: number;
  estTokens: number;
  modelUsed: string;
  engineMode: "hybrid-local" | "ollama" | "qwen-api" | "gemini";
  retrievedCount: number;
}

export interface ChatCitation {
  id: string;
  title: string;
  source: string;
  score: number; // 0..100
  bm25Score: number;
  vectorScore: number;
  projectId?: string;
  snippet: string;
}

export interface ChatRecommendationCard {
  projectId: string;
  reason: string;
}

export interface ChatDealCard {
  orderRef: string;
  projectId: string;
  promoCode: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  citations?: ChatCitation[];
  metrics?: ChatEvalMetrics;
  suggestions?: string[];
  recommendations?: ChatRecommendationCard[];
  deal?: ChatDealCard;
  feedback?: "up" | "down";
  readStatus?: "sent" | "read";
}

export interface RagConfig {
  engineMode: "hybrid-local" | "ollama" | "qwen-api" | "gemini";
  temperature: number; // 0.0 - 1.2
  topK: number; // 1 - 8
  hybridAlpha: number; // 0 (BM25 only) .. 1 (Vector cosine only)
  maxTokens: number; // 128 - 2048
  minRelevance: number; // 0.05 - 0.60
  memoryWindow: number; // 2 - 12 turns
  longTermMemory: boolean;
  strictCitations: boolean;
  injectionShield: boolean;
  piiRedaction: boolean;
  tokenGuard: boolean;
  ollamaUrl: string;
  ollamaModel: string;
  qwenBaseUrl: string;
  qwenModel: string;
  geminiModel: "gemini-2.5-flash" | "gemini-2.5-pro";
}

export const DEFAULT_RAG_CONFIG: RagConfig = {
  engineMode: "hybrid-local",
  temperature: 0.35,
  topK: 4,
  hybridAlpha: 0.55,
  maxTokens: 640,
  minRelevance: 0.18,
  memoryWindow: 6,
  longTermMemory: true,
  strictCitations: true,
  injectionShield: true,
  piiRedaction: true,
  tokenGuard: true,
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "qwen2.5:7b",
  qwenBaseUrl: "https://openrouter.ai/api/v1",
  qwenModel: "qwen/qwen3-32b",
  geminiModel: "gemini-2.5-flash",
};

const STORAGE_MESSAGES_KEY = "stageverge_rag_messages_v1";
const STORAGE_MEMORY_KEY = "stageverge_rag_memory_v1";
const STORAGE_CONFIG_KEY = "stageverge_rag_config_v1";
const SESSION_GEMINI_KEY = "stageverge_gemini_byok_session";
const SESSION_QWEN_KEY = "stageverge_qwen_byok_session";

export function loadSavedMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

export function saveMessages(messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messages.slice(-60)));
  } catch {
    // ignore storage quota errors
  }
}

export function loadUserMemory(): UserMemoryProfile {
  if (typeof window === "undefined") {
    return { pinnedFacts: [], updatedAt: new Date().toISOString() };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_MEMORY_KEY);
    if (!raw) return { pinnedFacts: [], updatedAt: new Date().toISOString() };
    const parsed = JSON.parse(raw) as UserMemoryProfile;
    return {
      ...parsed,
      pinnedFacts: Array.isArray(parsed.pinnedFacts) ? parsed.pinnedFacts : [],
    };
  } catch {
    return { pinnedFacts: [], updatedAt: new Date().toISOString() };
  }
}

export function saveUserMemory(memory: UserMemoryProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // ignore
  }
}

export function loadRagConfig(): RagConfig {
  if (typeof window === "undefined") return DEFAULT_RAG_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_RAG_CONFIG;
    return { ...DEFAULT_RAG_CONFIG, ...(JSON.parse(raw) as Partial<RagConfig>) };
  } catch {
    return DEFAULT_RAG_CONFIG;
  }
}

export function saveRagConfig(config: RagConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function loadGeminiSessionKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(SESSION_GEMINI_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveGeminiSessionKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    if (key.trim()) {
      window.sessionStorage.setItem(SESSION_GEMINI_KEY, key.trim());
    } else {
      window.sessionStorage.removeItem(SESSION_GEMINI_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadQwenSessionKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(SESSION_QWEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveQwenSessionKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    if (key.trim()) {
      window.sessionStorage.setItem(SESSION_QWEN_KEY, key.trim());
    } else {
      window.sessionStorage.removeItem(SESSION_QWEN_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Extracts memorable user facts (name, preferred domain, role, currency)
 * from conversational messages so the RAG agent stays personalized.
 */
export function extractMemoryFromMessage(
  text: string,
  current: UserMemoryProfile,
): { memory: UserMemoryProfile; changed: boolean } {
  let changed = false;
  const next: UserMemoryProfile = {
    ...current,
    pinnedFacts: [...current.pinnedFacts],
  };

  const nameMatch = text.match(/\b(?:my name is|i am|i'm|call me)\s+([A-Z][a-z]{1,20})\b/i);
  if (nameMatch) {
    const candidate = nameMatch[1].trim();
    const blocked = new Set([
      "interested",
      "looking",
      "trying",
      "building",
      "working",
      "learning",
      "new",
      "here",
      "testing",
      "getting",
    ]);
    if (!blocked.has(candidate.toLowerCase()) && candidate !== next.name) {
      next.name = candidate.charAt(0).toUpperCase() + candidate.slice(1);
      changed = true;
    }
  }

  const lower = text.toLowerCase();
  if (/\b(usd|\$|dollar)\b/.test(lower) && next.preferredCurrency !== "USD") {
    next.preferredCurrency = "USD";
    changed = true;
  } else if (/\b(inr|₹|rupee|upi)\b/.test(lower) && next.preferredCurrency !== "INR") {
    next.preferredCurrency = "INR";
    changed = true;
  }

  const domainMap: [RegExp, string][] = [
    [/\b(rag|ollama|llm|ai|ml|embedding)/, "AI & ML"],
    [/\b(react|next\.?js|web|frontend|marketplace|campus)/, "Web development"],
    [/\b(python|pandas|sql|ticket|sla|finance|analytics|data)/, "Data & analytics"],
    [/\b(onboarding|ux|figma|design|funnel)/, "Product design"],
  ];
  for (const [re, domain] of domainMap) {
    if (re.test(lower) && next.preferredDomain !== domain) {
      next.preferredDomain = domain;
      changed = true;
      break;
    }
  }

  if (/\b(student|developer|founder|manager|analyst|designer|beginner|engineer)\b/i.test(text)) {
    const roleMatch = text.match(
      /\b(student|developer|founder|manager|analyst|designer|beginner|engineer)\b/i,
    );
    if (roleMatch) {
      const role = roleMatch[1].toLowerCase();
      if (next.role !== role) {
        next.role = role;
        changed = true;
      }
    }
  }

  const rememberMatch = text.match(/\bremember that\s+(.{4,120})/i);
  if (rememberMatch) {
    const fact = rememberMatch[1].replace(/[.!?]+$/, "").trim();
    if (fact && !next.pinnedFacts.includes(fact)) {
      next.pinnedFacts = [...next.pinnedFacts.slice(-7), fact];
      changed = true;
    }
  }

  if (changed) next.updatedAt = new Date().toISOString();
  return { memory: next, changed };
}
