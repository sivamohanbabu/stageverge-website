"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Brain,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  FileText,
  FolderArchive,
  FolderOpen,
  KeyRound,
  LockOpen,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Paperclip,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { PROJECTS, type ProjectItem } from "@/lib/projects";
import {
  buildBaseKnowledgeBase,
  chunkCustomDocument,
  runHybridRagAgent,
  type KnowledgeChunk,
} from "@/lib/ragEngine";
import {
  extractMemoryFromMessage,
  loadGeminiSessionKey,
  loadQwenSessionKey,
  loadRagConfig,
  loadSavedMessages,
  loadUserMemory,
  saveGeminiSessionKey,
  saveMessages,
  saveQwenSessionKey,
  saveRagConfig,
  saveUserMemory,
  type ChatDealCard,
  type ChatMessage,
  type RagConfig,
  type UserMemoryProfile,
} from "@/lib/ragMemory";
import {
  buildAgentDealQuote,
  findProjectInQuery,
  isSalesIntentQuery,
  recommendProjects,
} from "@/lib/salesAgent";
import { discountedInr } from "@/lib/salesPlaybook";
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  verifyDeliveryCode,
  type OrderRecord,
} from "@/lib/whatsapp";
import { triggerZipDownload } from "@/lib/zip";
import type { WorkspaceTab } from "./ProjectWorkspaceModal";

type SubPanel = "chat" | "settings" | "metrics" | "memory";

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: "welcome-msg",
    role: "assistant",
    timestamp: nowTime(),
    content:
      "Hey! Welcome to **StageVerge**. Tell me what kind of project you need (AI, Web, Data, Design, or your budget) and I'll recommend the best match, build your **STAGE20 (20% off)** quote, start your WhatsApp order, and deliver your files right here once payment is confirmed.",
    suggestions: [
      "Help me choose a project",
      "Buy Local AI Research Assistant",
      "Show me all prices with STAGE20",
    ],
  };
}

function formatRichText(content: string) {
  return content.split("\n").map((line, idx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*]+\*)/g);
    return (
      <p key={idx} className={line.trim() === "" ? "rag-spacer" : "rag-line"}>
        {parts.map((part, pIdx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
          }
          if (part.startsWith("~~") && part.endsWith("~~")) {
            return <del key={pIdx} style={{ opacity: 0.6 }}>{part.slice(2, -2)}</del>;
          }
          if (part.startsWith("`") && part.endsWith("`")) {
            return (
              <code key={pIdx} className="rag-inline-code">
                {part.slice(1, -1)}
              </code>
            );
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return <em key={pIdx}>{part.slice(1, -1)}</em>;
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

function AgentDealWidget({
  deal,
  project,
  orderRecord,
  defaultName,
  onMarkPending,
  onUnlock,
  onOpenProject,
  onNotify,
}: {
  deal: ChatDealCard;
  project: ProjectItem;
  orderRecord: OrderRecord | null;
  defaultName?: string;
  onMarkPending: (record: OrderRecord) => void;
  onUnlock: (record: OrderRecord) => void;
  onOpenProject: (projectId: string, tab?: WorkspaceTab) => void;
  onNotify: (msg: string) => void;
}) {
  const quote = buildAgentDealQuote(project);
  const effectiveRef = orderRecord?.orderRef ?? deal.orderRef;
  const finalInr = discountedInr(project.priceInr);
  const amountLabel = `₹${finalInr.toLocaleString("en-IN")}`;
  const isUnlocked = orderRecord?.status === "unlocked";
  const isPending = orderRecord?.status === "pending";

  const [name, setName] = useState(orderRecord?.buyerName || defaultName || "");
  const [contact, setContact] = useState(orderRecord?.buyerContact || "");
  const [utr, setUtr] = useState(orderRecord?.utrRef || "");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSendOrder() {
    if (!name.trim() || !contact.trim()) {
      setError("Enter your name and email or WhatsApp number to send the order.");
      return;
    }
    setError(null);
    const msg = buildWhatsAppMessage({
      orderRef: effectiveRef,
      projectTitle: project.title,
      amountLabel,
      currency: "INR",
      promoApplied: true,
      buyerName: name.trim(),
      buyerContact: contact.trim(),
      utrRef: utr.trim(),
    });
    onMarkPending({
      projectId: project.id,
      orderRef: effectiveRef,
      status: "pending",
      amountLabel,
      currency: "INR",
      promoApplied: true,
      buyerName: name.trim(),
      buyerContact: contact.trim(),
      utrRef: utr.trim(),
      createdAt: orderRecord?.createdAt ?? new Date().toISOString(),
    });
    window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
    onNotify(`Order ${effectiveRef} sent to WhatsApp (+91 94922 85292)`);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (verifying) return;
    setError(null);
    setVerifying(true);
    const res = await verifyDeliveryCode({
      projectId: project.id,
      orderRef: effectiveRef,
      code,
    });
    setVerifying(false);
    if (!res.ok) {
      setError(res.error || "Invalid unlock code.");
      return;
    }
    onUnlock({
      projectId: project.id,
      orderRef: effectiveRef,
      status: "unlocked",
      amountLabel,
      currency: "INR",
      promoApplied: true,
      buyerName: name.trim(),
      buyerContact: contact.trim(),
      utrRef: utr.trim(),
      createdAt: orderRecord?.createdAt ?? new Date().toISOString(),
      unlockedAt: new Date().toISOString(),
    });
    onNotify(`${project.title} unlocked & ready to download!`);
  }

  return (
    <div className="agent-deal-card">
      <div className="agent-deal-head">
        <span className="agent-deal-ref">{effectiveRef}</span>
        <span className={`status-badge ${isUnlocked ? "is-unlocked" : isPending ? "is-pending" : ""}`}>
          {isUnlocked ? (
            <>
              <LockOpen size={11} aria-hidden="true" />
              Delivered
            </>
          ) : isPending ? (
            <>
              <Clock size={11} aria-hidden="true" />
              Pending
            </>
          ) : (
            "Quote Ready"
          )}
        </span>
      </div>

      <div className="agent-deal-summary">
        <strong>{project.title}</strong>
        <div className="rag-inline-between">
          <span>Regular price</span>
          <del>₹{quote.regularInr.toLocaleString("en-IN")}</del>
        </div>
        <div className="rag-inline-between" style={{ color: "#1d4ed8", fontWeight: 700 }}>
          <span>Promo ({quote.promoCode} · 20% off)</span>
          <span>−₹{quote.savingsInr.toLocaleString("en-IN")}</span>
        </div>
        <div className="rag-inline-between" style={{ fontWeight: 800, color: "#0f2a5e", paddingTop: 4, borderTop: "1px solid #dce9ff" }}>
          <span>Payable via WhatsApp</span>
          <span>{amountLabel}</span>
        </div>
      </div>

      {isUnlocked ? (
        <div className="agent-pitch-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
            onClick={() => onOpenProject(project.id, "files")}
          >
            <FolderOpen size={14} aria-hidden="true" />
            Open Files
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              triggerZipDownload(
                `${project.slug}.zip`,
                project.files.map((f) => ({
                  path: `${project.slug}/${f.path}`,
                  content: f.content,
                })),
              );
              onNotify(`Downloaded ${project.slug}.zip`);
            }}
          >
            <FolderArchive size={14} aria-hidden="true" />
            .zip
          </button>
        </div>
      ) : (
        <>
          <div className="agent-deal-inputs">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name *"
              aria-label="Full name"
            />
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or WhatsApp number *"
              aria-label="Email or WhatsApp number"
            />
            <input
              type="text"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="UPI UTR (optional — or attach screenshot)"
              aria-label="UPI UTR"
            />
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: "100%" }}
            onClick={handleSendOrder}
          >
            <MessageCircle size={14} aria-hidden="true" />
            {isPending ? "Re-send on WhatsApp" : `Send Order on WhatsApp (${amountLabel})`}
          </button>

          <form onSubmit={handleVerify} className="rag-pin-form">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Unlock code after payment..."
              aria-label="Delivery unlock code"
              autoCapitalize="characters"
            />
            <button
              type="submit"
              className="rag-send-btn"
              disabled={verifying || !code.trim()}
              aria-label="Verify and unlock project"
              title="Verify & Deliver"
            >
              <KeyRound size={15} />
            </button>
          </form>

          {error && <div className="agent-deal-error">{error}</div>}
        </>
      )}
    </div>
  );
}

export function HybridRagChat({
  orderMap,
  onOpenProject,
  onMarkPending,
  onUnlock,
  onNotify,
}: {
  orderMap: Record<string, OrderRecord>;
  onOpenProject: (projectId: string, tab?: WorkspaceTab) => void;
  onMarkPending: (record: OrderRecord) => void;
  onUnlock: (record: OrderRecord) => void;
  onNotify: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<SubPanel>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [memory, setMemory] = useState<UserMemoryProfile>({
    pinnedFacts: [],
    updatedAt: new Date().toISOString(),
  });
  const [config, setConfig] = useState<RagConfig>(loadRagConfig);
  const [geminiKey, setGeminiKey] = useState("");
  const [qwenKey, setQwenKey] = useState("");

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [customDocs, setCustomDocs] = useState<{ name: string; chunks: number }[]>([]);
  const [customChunks, setCustomChunks] = useState<KnowledgeChunk[]>([]);
  const [newFact, setNewFact] = useState("");

  const baseKb = useMemo(() => buildBaseKnowledgeBase(), []);
  const activeKb = useMemo(() => [...baseKb, ...customChunks], [baseKb, customChunks]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const saved = loadSavedMessages();
    setMessages(saved.length > 0 ? saved : [createWelcomeMessage()]);
    setMemory(loadUserMemory());
    setConfig(loadRagConfig());
    setGeminiKey(loadGeminiSessionKey());
    setQwenKey(loadQwenSessionKey());
  }, []);

  useEffect(() => {
    if (messages.length > 0) saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    saveRagConfig(config);
  }, [config]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, open, panel]);

  function startAgentDeal(project: ProjectItem) {
    const existing = orderMap[project.id];
    const quote = buildAgentDealQuote(project);
    const dealMsg: ChatMessage = {
      id: `deal-${Date.now()}`,
      role: "assistant",
      timestamp: nowTime(),
      content: existing?.status === "unlocked"
        ? `**${project.title}** is already delivered to your account! Open the files or download the \`.zip\` archive below.`
        : `Awesome choice! I prepared your **${quote.promoCode} (20% off)** quote for **${project.title}**. Send the order on WhatsApp (**+91 94922 85292**), and once payment is received, paste your Delivery Unlock Code right inside this card to get your files immediately.`,
      deal: {
        orderRef: existing?.orderRef ?? quote.orderRef,
        projectId: project.id,
        promoCode: quote.promoCode,
      },
      suggestions: [
        `What files are in ${project.title}?`,
        "Is WhatsApp payment safe?",
        "Recommend another project",
      ],
    };
    setMessages((prev) => [...prev, dealMsg]);
    setPanel("chat");
  }

  async function sendQuery(rawText?: string) {
    const text = (rawText ?? input).trim();
    if (!text || isTyping) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: nowTime(),
      readStatus: "read",
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setPanel("chat");
    setIsTyping(true);

    let activeMemory = memory;
    if (config.longTermMemory) {
      const { memory: updated, changed } = extractMemoryFromMessage(text, memory);
      if (changed) {
        activeMemory = updated;
        setMemory(updated);
        saveUserMemory(updated);
      }
    }

    // Agentic Action 1: Direct buy/order intent for a named project -> spawn live Deal & Delivery Card
    const mentionedProject = findProjectInQuery(text);
    const wantsToBuyNow = /\b(buy|order|purchase|book|get|deal|quote|unlock)\b/i.test(text) && !/\b(free|bypass|without paying|hack|leak)\b/i.test(text);
    if (mentionedProject && wantsToBuyNow) {
      const quote = buildAgentDealQuote(mentionedProject);
      const existing = orderMap[mentionedProject.id];
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        timestamp: nowTime(),
        content: existing?.status === "unlocked"
          ? `Good news — **${mentionedProject.title}** is already unlocked! You can open or download the \`.zip\` right below.`
          : `I've prepared your **STAGE20 (20% off)** order card for **${mentionedProject.title}**. Enter your name and contact details, send the order on WhatsApp (**+91 94922 85292**), and unlock your files here as soon as payment is confirmed.`,
        deal: {
          orderRef: existing?.orderRef ?? quote.orderRef,
          projectId: mentionedProject.id,
          promoCode: quote.promoCode,
        },
        suggestions: [
          `What files are in ${mentionedProject.title}?`,
          "Is WhatsApp payment safe?",
        ],
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
      return;
    }

    // Standard assistant response + Agentic Action 2: Attach interactive Pitch Cards for discovery intents
    const reply = await runHybridRagAgent({
      query: text,
      history: nextHistory,
      kb: activeKb,
      memory: activeMemory,
      config,
      geminiApiKey: geminiKey,
      qwenApiKey: qwenKey,
    });

    const attachCards =
      reply.metrics.guardrailStatus === "pass" &&
      isSalesIntentQuery(text) &&
      !/\b(all prices|price list|safe|trust|refund|custom|bulk)\b/i.test(text);

    const recs = attachCards
      ? recommendProjects(text, 2).map((r) => ({
          projectId: r.project.id,
          reason: r.reason,
        }))
      : undefined;

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: reply.content,
      timestamp: nowTime(),
      citations: reply.citations,
      metrics: reply.metrics,
      suggestions: reply.suggestions,
      recommendations: recs,
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setIsTyping(false);
  }

  function handleFeedback(id: string, value: "up" | "down") {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, feedback: value } : m)),
    );
  }

  async function handleCopy(msg: ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify("Clipboard unavailable.");
    }
  }

  function handleSpeak(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onNotify("Speech synthesis not supported here.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[*`~]/g, ""));
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  }

  function handleVoiceInput() {
    type SpeechRec = {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      onNotify("Voice input isn't supported in this browser.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const chunks = chunkCustomDocument(file.name, text);
      if (chunks.length === 0) {
        onNotify("Attached file had no readable text.");
        return;
      }
      setCustomChunks((prev) => [...prev, ...chunks]);
      setCustomDocs((prev) => [...prev, { name: file.name, chunks: chunks.length }]);
      onNotify(`Attached ${file.name}.`);
    } catch {
      onNotify("Could not read that file.");
    } finally {
      e.target.value = "";
    }
  }

  function handleClearChat() {
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    saveMessages(fresh);
    onNotify("Chat cleared.");
  }

  function handleResetMemory() {
    const empty: UserMemoryProfile = { pinnedFacts: [], updatedAt: new Date().toISOString() };
    setMemory(empty);
    saveUserMemory(empty);
    onNotify("Saved preferences cleared.");
  }

  function handleAddPinnedFact(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFact.trim();
    if (!trimmed) return;
    const next: UserMemoryProfile = {
      ...memory,
      pinnedFacts: [...memory.pinnedFacts.slice(-9), trimmed],
      updatedAt: new Date().toISOString(),
    };
    setMemory(next);
    saveUserMemory(next);
    setNewFact("");
  }

  const evalSummary = useMemo(() => {
    const evaluated = messages.filter((m) => m.role === "assistant" && m.metrics);
    if (evaluated.length === 0) {
      return {
        turns: 0,
        faithfulness: 0,
        relevance: 0,
        completeness: 0,
        guardrailRate: 100,
        avgLatency: 0,
        upCount: 0,
        downCount: 0,
        recent: [] as ChatMessage[],
      };
    }
    const sum = (fn: (m: ChatMessage) => number) =>
      evaluated.reduce((acc, m) => acc + fn(m), 0);
    const passed = evaluated.filter(
      (m) => m.metrics?.guardrailStatus === "pass" || m.metrics?.guardrailStatus === "redacted",
    ).length;

    return {
      turns: evaluated.length,
      faithfulness: Math.round(sum((m) => m.metrics?.faithfulness ?? 0) / evaluated.length),
      relevance: Math.round(sum((m) => m.metrics?.contextRelevance ?? 0) / evaluated.length),
      completeness: Math.round(sum((m) => m.metrics?.completeness ?? 0) / evaluated.length),
      guardrailRate: Math.round((passed / evaluated.length) * 100),
      avgLatency: Math.round(sum((m) => m.metrics?.latencyMs ?? 0) / evaluated.length),
      upCount: evaluated.filter((m) => m.feedback === "up").length,
      downCount: evaluated.filter((m) => m.feedback === "down").length,
      recent: evaluated.slice(-8),
    };
  }, [messages]);

  function exportEvalReport() {
    const payload = {
      exportedAt: new Date().toISOString(),
      summary: {
        turns: evalSummary.turns,
        accuracy: evalSummary.faithfulness,
        relevance: evalSummary.relevance,
        completeness: evalSummary.completeness,
        safetyRate: evalSummary.guardrailRate,
        avgLatencyMs: evalSummary.avgLatency,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stageverge-assistant-report.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify("Exported report JSON.");
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.json,.ts,.tsx,.js,.py,.sql,.csv"
        hidden
        onChange={handleAttachFile}
      />

      <AnimatePresence>
        {open && (
          <motion.section
            className={`rag-widget ${expanded ? "is-expanded" : ""}`}
            role="dialog"
            aria-label="StageVerge Assistant"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            <header className="rag-head">
              <div className="rag-head-left">
                <span className="rag-avatar" aria-hidden="true">
                  <Bot size={18} />
                  <span className="rag-online-dot" />
                </span>
                <div>
                  <strong>StageVerge Assistant</strong>
                  <span>Online · Ready to help</span>
                </div>
              </div>

              <div className="rag-head-icons">
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "settings" ? "is-active" : ""}`}
                  aria-label="Assistant preferences"
                  title="Preferences"
                  onClick={() => setPanel(panel === "settings" ? "chat" : "settings")}
                >
                  <SlidersHorizontal size={16} />
                </button>
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "metrics" ? "is-active" : ""}`}
                  aria-label="Quality and speed"
                  title="Quality"
                  onClick={() => setPanel(panel === "metrics" ? "chat" : "metrics")}
                >
                  <BarChart3 size={16} />
                </button>
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "memory" ? "is-active" : ""}`}
                  aria-label="Saved notes and docs"
                  title="Saved Notes"
                  onClick={() => setPanel(panel === "memory" ? "chat" : "memory")}
                >
                  <Brain size={16} />
                </button>
                <button
                  type="button"
                  className="rag-icon-btn"
                  aria-label="Clear chat"
                  title="Clear"
                  onClick={handleClearChat}
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  className="rag-icon-btn"
                  aria-label={expanded ? "Restore size" : "Expand chat"}
                  title={expanded ? "Restore" : "Expand"}
                  onClick={() => setExpanded((prev) => !prev)}
                >
                  {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
                <button
                  type="button"
                  className="rag-icon-btn"
                  aria-label="Close chat"
                  title="Close"
                  onClick={() => setOpen(false)}
                >
                  <X size={17} />
                </button>
              </div>
            </header>

            {panel === "chat" && (
              <div className="rag-stream">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const dealProject = msg.deal
                    ? PROJECTS.find((p) => p.id === msg.deal?.projectId)
                    : undefined;

                  return (
                    <div
                      key={msg.id}
                      className={`rag-msg-wrap ${isUser ? "is-user" : "is-bot"}`}
                    >
                      <div className={`rag-bubble ${isUser ? "is-user" : "is-bot"}`}>
                        <div className="rag-bubble-body">{formatRichText(msg.content)}</div>

                        {msg.citations && msg.citations.length > 0 && (
                          <div className="rag-citations">
                            {msg.citations.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                className="rag-cite-pill"
                                title={c.title}
                                onClick={() => {
                                  if (c.projectId) {
                                    onOpenProject(c.projectId, "overview");
                                  } else {
                                    onNotify(c.title);
                                  }
                                }}
                              >
                                <FileText size={11} aria-hidden="true" />
                                <span>{c.source.split("/").slice(-1)[0]}</span>
                                <strong>{c.score}%</strong>
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="rag-bubble-meta">
                          {msg.metrics && (
                            <span
                              className={`rag-guard-badge status-${msg.metrics.guardrailStatus}`}
                              title={msg.metrics.guardrailStatus === "blocked" ? "Protected response" : "Verified"}
                            >
                              {msg.metrics.guardrailStatus === "blocked" ? (
                                <ShieldAlert size={11} aria-hidden="true" />
                              ) : (
                                <ShieldCheck size={11} aria-hidden="true" />
                              )}
                              <span>{msg.metrics.latencyMs}ms</span>
                            </span>
                          )}

                          <span className="rag-time">
                            {msg.timestamp}
                            {isUser && <CheckCheck size={13} aria-hidden="true" />}
                          </span>
                        </div>

                        {!isUser && msg.id !== "welcome-msg" && (
                          <div className="rag-msg-actions">
                            <button
                              type="button"
                              aria-label="Copy reply"
                              title="Copy"
                              onClick={() => handleCopy(msg)}
                            >
                              {copiedId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                            </button>
                            <button
                              type="button"
                              aria-label="Read aloud"
                              title="Speak"
                              onClick={() => handleSpeak(msg.content)}
                            >
                              <Volume2 size={12} />
                            </button>
                            <button
                              type="button"
                              className={msg.feedback === "up" ? "is-picked" : ""}
                              aria-label="Helpful"
                              title="Helpful"
                              onClick={() => handleFeedback(msg.id, "up")}
                            >
                              <ThumbsUp size={12} />
                            </button>
                            <button
                              type="button"
                              className={msg.feedback === "down" ? "is-picked" : ""}
                              aria-label="Needs improvement"
                              title="Needs improvement"
                              onClick={() => handleFeedback(msg.id, "down")}
                            >
                              <ThumbsDown size={12} />
                            </button>
                          </div>
                        )}
                      </div>

                      {!isUser && msg.recommendations && msg.recommendations.length > 0 && (
                        <div className="agent-cards-list">
                          {msg.recommendations.map((rec) => {
                            const proj = PROJECTS.find((p) => p.id === rec.projectId);
                            if (!proj) return null;
                            const discounted = discountedInr(proj.priceInr);
                            return (
                              <div key={proj.id} className="agent-pitch-card">
                                <div className="agent-pitch-top">
                                  <span className="agent-pitch-cat">{proj.category}</span>
                                  <span className="agent-pitch-price">
                                    <del>₹{proj.priceInr.toLocaleString("en-IN")}</del>
                                    ₹{discounted.toLocaleString("en-IN")}
                                  </span>
                                </div>
                                <h4>{proj.title}</h4>
                                <p>{rec.reason} · {proj.files.length} files</p>
                                <div className="agent-pitch-actions">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => onOpenProject(proj.id, "overview")}
                                  >
                                    Preview
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    style={{ flex: 1 }}
                                    onClick={() => startAgentDeal(proj)}
                                  >
                                    Buy &amp; Order
                                    <ArrowRight size={13} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!isUser && msg.deal && dealProject && (
                        <AgentDealWidget
                          deal={msg.deal}
                          project={dealProject}
                          orderRecord={orderMap[dealProject.id] ?? null}
                          defaultName={memory.name}
                          onMarkPending={onMarkPending}
                          onUnlock={onUnlock}
                          onOpenProject={onOpenProject}
                          onNotify={onNotify}
                        />
                      )}

                      {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                        <div className="rag-suggestions">
                          {msg.suggestions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => sendQuery(s)}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isTyping && (
                  <div className="rag-msg-wrap is-bot">
                    <div className="rag-bubble is-bot rag-typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}

            {panel === "settings" && (
              <div className="rag-subpanel">
                <div className="rag-subhead">
                  <strong>Assistant Preferences</strong>
                  <button type="button" className="rag-back-icon" aria-label="Back to chat" onClick={() => setPanel("chat")}>
                    <X size={15} />
                  </button>
                </div>

                <div className="rag-field">
                  <div className="rag-inline-between">
                    <span>Response Style</span>
                    <strong>{config.temperature.toFixed(1)}</strong>
                  </div>
                  <div className="rag-preset-row">
                    {[
                      { label: "Precise", val: 0.1 },
                      { label: "Balanced", val: 0.5 },
                      { label: "Creative", val: 0.9 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className={Math.abs(config.temperature - p.val) < 0.06 ? "is-active" : ""}
                        onClick={() => setConfig((prev) => ({ ...prev, temperature: p.val }))}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.2"
                    step="0.1"
                    value={config.temperature}
                    onChange={(e) => setConfig((prev) => ({ ...prev, temperature: Number(e.target.value) }))}
                  />
                </div>

                <label className="rag-field">
                  <div className="rag-inline-between">
                    <span>Max Response Length</span>
                    <strong>{config.maxTokens}</strong>
                  </div>
                  <input
                    type="range"
                    min="128"
                    max="2048"
                    step="64"
                    value={config.maxTokens}
                    onChange={(e) => setConfig((prev) => ({ ...prev, maxTokens: Number(e.target.value) }))}
                  />
                </label>

                <label className="rag-field">
                  <div className="rag-inline-between">
                    <span>Conversation Memory</span>
                    <strong>{config.memoryWindow} msgs</strong>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="12"
                    step="1"
                    value={config.memoryWindow}
                    onChange={(e) => setConfig((prev) => ({ ...prev, memoryWindow: Number(e.target.value) }))}
                  />
                </label>

                <div className="rag-toggles">
                  {(
                    [
                      ["piiRedaction", "Privacy Protection"],
                      ["strictCitations", "Show References"],
                      ["longTermMemory", "Remember Preferences"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="rag-toggle-row">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={config[key]}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {panel === "metrics" && (
              <div className="rag-subpanel">
                <div className="rag-subhead">
                  <strong>Quality &amp; Speed</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="rag-back-icon"
                      aria-label="Export report"
                      title="Export report"
                      onClick={exportEvalReport}
                    >
                      <Download size={14} />
                    </button>
                    <button type="button" className="rag-back-icon" aria-label="Back to chat" onClick={() => setPanel("chat")}>
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <div className="eval-kpi-grid">
                  <div className="eval-kpi">
                    <span>Accuracy</span>
                    <strong>{evalSummary.faithfulness}%</strong>
                  </div>
                  <div className="eval-kpi">
                    <span>Relevance</span>
                    <strong>{evalSummary.relevance}%</strong>
                  </div>
                  <div className="eval-kpi">
                    <span>Completeness</span>
                    <strong>{evalSummary.completeness}%</strong>
                  </div>
                  <div className="eval-kpi">
                    <span>Safety Check</span>
                    <strong>{evalSummary.guardrailRate}%</strong>
                  </div>
                </div>

                <div className="rag-subbox">
                  <div className="rag-inline-between">
                    <span>Avg response time</span>
                    <strong>{evalSummary.avgLatency} ms</strong>
                  </div>
                  <div className="rag-inline-between">
                    <span>Messages checked</span>
                    <strong>{evalSummary.turns}</strong>
                  </div>
                  <div className="rag-inline-between">
                    <span>Feedback</span>
                    <strong>{evalSummary.upCount} 👍 / {evalSummary.downCount} 👎</strong>
                  </div>
                </div>

                {evalSummary.recent.length > 0 && (
                  <div className="rag-subbox">
                    <span className="rag-mini-label">Recent Quality Trend</span>
                    <div className="eval-bars">
                      {evalSummary.recent.map((m, i) => (
                        <div key={m.id} className="eval-bar-col" title={`Turn ${i + 1}: ${m.metrics?.faithfulness ?? 0}%`}>
                          <span
                            className="eval-bar-fill"
                            style={{ height: `${Math.max(8, m.metrics?.faithfulness ?? 0)}%` }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {panel === "memory" && (
              <div className="rag-subpanel">
                <div className="rag-subhead">
                  <strong>Saved Notes &amp; Docs</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="rag-back-icon"
                      aria-label="Clear saved preferences"
                      title="Reset"
                      onClick={handleResetMemory}
                    >
                      <Trash2 size={14} />
                    </button>
                    <button type="button" className="rag-back-icon" aria-label="Back to chat" onClick={() => setPanel("chat")}>
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <div className="rag-subbox">
                  <span className="rag-mini-label">Remembered Profile</span>
                  <p className="rag-mem-line">Name: <strong>{memory.name || "Not set"}</strong></p>
                  <p className="rag-mem-line">Role: <strong>{memory.role || "Not set"}</strong></p>
                  <p className="rag-mem-line">Focus: <strong>{memory.preferredDomain || "Not set"}</strong></p>
                  <p className="rag-mem-line">Currency: <strong>{memory.preferredCurrency || "INR"}</strong></p>
                </div>

                <form className="rag-pin-form" onSubmit={handleAddPinnedFact}>
                  <input
                    type="text"
                    value={newFact}
                    onChange={(e) => setNewFact(e.target.value)}
                    placeholder="Add a note to remember..."
                  />
                  <button type="submit" className="rag-send-btn" aria-label="Save note">
                    <Check size={15} />
                  </button>
                </form>

                {memory.pinnedFacts.length > 0 && (
                  <div className="rag-mem-chips">
                    {memory.pinnedFacts.map((fact) => (
                      <span key={fact} className="rag-mem-chip">{fact}</span>
                    ))}
                  </div>
                )}

                <div className="rag-subbox">
                  <div className="rag-inline-between">
                    <span className="rag-mini-label" style={{ margin: 0 }}>
                      Your Attached Docs ({customDocs.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Paperclip size={13} />
                      Add doc
                    </button>
                  </div>
                  {customDocs.length > 0 && (
                    <div className="rag-doc-list">
                      {customDocs.map((d) => (
                        <span key={d.name} className="rag-doc-item">
                          <FileText size={12} /> {d.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <form
              className="rag-composer"
              onSubmit={(e) => {
                e.preventDefault();
                sendQuery();
              }}
            >
              <button
                type="button"
                className="rag-tool-icon"
                aria-label="Attach document"
                title="Attach document"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip size={17} />
              </button>
              <button
                type="button"
                className={`rag-tool-icon ${listening ? "is-listening" : ""}`}
                aria-label="Voice input"
                title="Voice input"
                onClick={handleVoiceInput}
              >
                {listening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                aria-label="Message StageVerge Assistant"
              />
              <button
                type="submit"
                className="rag-send-btn"
                disabled={!input.trim() || isTyping}
                aria-label="Send message"
                title="Send"
              >
                <Send size={16} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        className="rag-fab"
        aria-label={open ? "Close StageVerge Assistant" : "Open StageVerge Assistant"}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={24} /> : <MessageCircle size={25} />}
        {!open && <span className="rag-fab-dot" aria-hidden="true" />}
      </button>
    </>
  );
}
