"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bot,
  Brain,
  Check,
  CheckCheck,
  Copy,
  Download,
  FileText,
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
  type ChatMessage,
  type RagConfig,
  type UserMemoryProfile,
} from "@/lib/ragMemory";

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
      "Hey! I'm your **StageVerge Sales & Technical Advisor** — powered by our **Sales Playbook + Hybrid RAG** (with direct **Qwen / Ollama** & **Qwen Cloud API** support in Parameters). Ask me which project fits your goal, pricing with **STAGE20 (20% off)**, AI/RAG concepts, or order directly on WhatsApp (**+91 94922 85292**).",
    suggestions: [
      "Best project for beginners?",
      "Show me all prices with STAGE20",
      "What is AI?",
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

export function HybridRagChat({
  onOpenProject,
  onNotify,
}: {
  onOpenProject: (projectId: string) => void;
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
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaStatus, setOllamaStatus] = useState<"idle" | "online" | "offline">("idle");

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

  async function detectOllamaModels() {
    try {
      const res = await fetch(`${config.ollamaUrl.replace(/\/+$/, "")}/api/tags`);
      if (!res.ok) throw new Error("offline");
      const data = await res.json();
      const names: string[] = Array.isArray(data?.models)
        ? data.models.map((m: { name: string }) => m.name)
        : [];
      setOllamaModels(names);
      setOllamaStatus("online");
      if (names.length > 0 && !names.includes(config.ollamaModel)) {
        const preferred =
          names.find((n) => n.toLowerCase().includes("stageverge-qwen")) ??
          names.find((n) => n.toLowerCase().includes("qwen")) ??
          names[0];
        setConfig((prev) => ({ ...prev, ollamaModel: preferred }));
      }
      onNotify(`Ollama connected (${names.length} model${names.length === 1 ? "" : "s"})`);
    } catch {
      setOllamaStatus("offline");
      onNotify("Ollama not reachable on localhost — hybrid browser mode stays ready.");
    }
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

    const reply = await runHybridRagAgent({
      query: text,
      history: nextHistory,
      kb: activeKb,
      memory: activeMemory,
      config,
      geminiApiKey: geminiKey,
      qwenApiKey: qwenKey,
    });

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: reply.content,
      timestamp: nowTime(),
      citations: reply.citations,
      metrics: reply.metrics,
      suggestions: reply.suggestions,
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
    const utter = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ""));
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
      onNotify(`Indexed ${file.name} (${chunks.length} chunks) into Hybrid RAG.`);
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
    onNotify("Long-term memory cleared.");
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
        totalTokens: 0,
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
      totalTokens: sum((m) => m.metrics?.estTokens ?? 0),
      upCount: evaluated.filter((m) => m.feedback === "up").length,
      downCount: evaluated.filter((m) => m.feedback === "down").length,
      recent: evaluated.slice(-8),
    };
  }, [messages]);

  function exportEvalReport() {
    const payload = {
      exportedAt: new Date().toISOString(),
      config: { ...config, geminiApiKey: undefined },
      summary: {
        turns: evalSummary.turns,
        faithfulness: evalSummary.faithfulness,
        relevance: evalSummary.relevance,
        completeness: evalSummary.completeness,
        guardrailPassRate: evalSummary.guardrailRate,
        avgLatencyMs: evalSummary.avgLatency,
        totalTokens: evalSummary.totalTokens,
        upCount: evalSummary.upCount,
        downCount: evalSummary.downCount,
      },
      turns: evalSummary.recent.map((m) => ({
        timestamp: m.timestamp,
        metrics: m.metrics,
        feedback: m.feedback ?? null,
        citations: m.citations?.map((c) => ({ source: c.source, score: c.score })) ?? [],
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stageverge-rag-eval-report.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify("Exported RAG evaluation report JSON.");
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
            aria-label="StageVerge Hybrid RAG AI Chat"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {/* Header — Sleek dark chrome with icon-only controls */}
            <header className="rag-head">
              <div className="rag-head-left">
                <span className="rag-avatar" aria-hidden="true">
                  <Bot size={18} />
                  <span className="rag-online-dot" />
                </span>
                <div>
                  <strong>StageVerge AI</strong>
                  <span>
                    {config.engineMode === "qwen-api"
                      ? config.qwenModel.split("/").slice(-1)[0]
                      : config.engineMode === "gemini"
                        ? config.geminiModel
                        : config.engineMode === "ollama"
                          ? config.ollamaModel
                          : "Sales RAG"} · {activeKb.length} chunks
                  </span>
                </div>
              </div>

              <div className="rag-head-icons">
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "settings" ? "is-active" : ""}`}
                  aria-label="Model & temperature parameters"
                  title="Parameters"
                  onClick={() => setPanel(panel === "settings" ? "chat" : "settings")}
                >
                  <SlidersHorizontal size={16} />
                </button>
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "metrics" ? "is-active" : ""}`}
                  aria-label="Evaluation metrics"
                  title="Metrics"
                  onClick={() => setPanel(panel === "metrics" ? "chat" : "metrics")}
                >
                  <BarChart3 size={16} />
                </button>
                <button
                  type="button"
                  className={`rag-icon-btn ${panel === "memory" ? "is-active" : ""}`}
                  aria-label="Memory & uploaded docs"
                  title="Memory"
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

            {/* Body */}
            {panel === "chat" && (
              <div className="rag-stream">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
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
                                title={`BM25 ${c.bm25Score}% · Vector ${c.vectorScore}%`}
                                onClick={() => {
                                  if (c.projectId) {
                                    onOpenProject(c.projectId);
                                  } else {
                                    onNotify(`${c.source} (${c.score}% match)`);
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
                              title={msg.metrics.guardrailNotes.join(" · ")}
                            >
                              {msg.metrics.guardrailStatus === "blocked" ? (
                                <ShieldAlert size={11} aria-hidden="true" />
                              ) : (
                                <ShieldCheck size={11} aria-hidden="true" />
                              )}
                              <span>
                                G:{msg.metrics.faithfulness}% · {msg.metrics.latencyMs}ms
                              </span>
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
                              aria-label="Not helpful"
                              title="Needs improvement"
                              onClick={() => handleFeedback(msg.id, "down")}
                            >
                              <ThumbsDown size={12} />
                            </button>
                          </div>
                        )}
                      </div>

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
                  <strong>Hybrid Parameters</strong>
                  <button type="button" className="rag-back-icon" aria-label="Back to chat" onClick={() => setPanel("chat")}>
                    <X size={15} />
                  </button>
                </div>

                <label className="rag-field">
                  <span>Inference Mode</span>
                  <select
                    value={config.engineMode}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        engineMode: e.target.value as RagConfig["engineMode"],
                      }))
                    }
                  >
                    <option value="hybrid-local">StageVerge Sales RAG (instant)</option>
                    <option value="ollama">Qwen Local (Ollama localhost:11434)</option>
                    <option value="qwen-api">Qwen Cloud API (OpenRouter / DashScope)</option>
                    <option value="gemini">Gemini 2.5 API (BYOK session)</option>
                  </select>
                </label>

                {config.engineMode === "qwen-api" && (
                  <div className="rag-subbox">
                    <span className="rag-mini-label">Qwen OpenAI-Compatible Endpoint</span>
                    <input
                      type="text"
                      value={config.qwenBaseUrl}
                      onChange={(e) => setConfig((prev) => ({ ...prev, qwenBaseUrl: e.target.value }))}
                      placeholder="https://openrouter.ai/api/v1"
                    />
                    <input
                      type="text"
                      value={config.qwenModel}
                      onChange={(e) => setConfig((prev) => ({ ...prev, qwenModel: e.target.value }))}
                      placeholder="qwen/qwen3-32b"
                    />
                    <input
                      type="password"
                      value={qwenKey}
                      onChange={(e) => {
                        setQwenKey(e.target.value);
                        saveQwenSessionKey(e.target.value);
                      }}
                      placeholder="Qwen / OpenRouter API key (session only)"
                    />
                  </div>
                )}

                {config.engineMode === "ollama" && (
                  <div className="rag-subbox">
                    <div className="rag-inline-between">
                      <span>Ollama ({ollamaStatus})</span>
                      <button type="button" className="btn btn-soft btn-sm" onClick={detectOllamaModels}>
                        Scan
                      </button>
                    </div>
                    <input
                      type="text"
                      value={config.ollamaModel}
                      onChange={(e) => setConfig((prev) => ({ ...prev, ollamaModel: e.target.value }))}
                      placeholder="stageverge-qwen / qwen2.5:7b"
                      list="ollama-models-list"
                    />
                    <datalist id="ollama-models-list">
                      {ollamaModels.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>
                )}

                {config.engineMode === "gemini" && (
                  <div className="rag-subbox">
                    <select
                      value={config.geminiModel}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          geminiModel: e.target.value as RagConfig["geminiModel"],
                        }))
                      }
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                    </select>
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => {
                        setGeminiKey(e.target.value);
                        saveGeminiSessionKey(e.target.value);
                      }}
                      placeholder="Gemini API key (session only)"
                    />
                  </div>
                )}

                <div className="rag-field">
                  <div className="rag-inline-between">
                    <span>Temperature</span>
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
                    <span>Top-K Chunks</span>
                    <strong>{config.topK}</strong>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="8"
                    step="1"
                    value={config.topK}
                    onChange={(e) => setConfig((prev) => ({ ...prev, topK: Number(e.target.value) }))}
                  />
                </label>

                <label className="rag-field">
                  <div className="rag-inline-between">
                    <span>Hybrid α (BM25 ↔ Vector)</span>
                    <strong>{Math.round(config.hybridAlpha * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={config.hybridAlpha}
                    onChange={(e) => setConfig((prev) => ({ ...prev, hybridAlpha: Number(e.target.value) }))}
                  />
                </label>

                <label className="rag-field">
                  <div className="rag-inline-between">
                    <span>Max Tokens</span>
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
                    <span>Memory Window (turns)</span>
                    <strong>{config.memoryWindow}</strong>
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
                      ["injectionShield", "Injection Shield"],
                      ["piiRedaction", "PII Redaction"],
                      ["tokenGuard", "Token-Leak Guard"],
                      ["strictCitations", "Strict Citations"],
                      ["longTermMemory", "Long-Term Memory"],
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
                  <strong>Live Evaluation Metrics</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="rag-back-icon"
                      aria-label="Export JSON report"
                      title="Export JSON"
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
                    <span>Faithfulness</span>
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
                    <span>Guardrail Pass</span>
                    <strong>{evalSummary.guardrailRate}%</strong>
                  </div>
                </div>

                <div className="rag-subbox">
                  <div className="rag-inline-between">
                    <span>Avg latency</span>
                    <strong>{evalSummary.avgLatency} ms</strong>
                  </div>
                  <div className="rag-inline-between">
                    <span>Est. tokens</span>
                    <strong>{evalSummary.totalTokens}</strong>
                  </div>
                  <div className="rag-inline-between">
                    <span>Feedback</span>
                    <strong>{evalSummary.upCount} 👍 / {evalSummary.downCount} 👎</strong>
                  </div>
                </div>

                {evalSummary.recent.length > 0 && (
                  <div className="rag-subbox">
                    <span className="rag-mini-label">Faithfulness Trend (last {evalSummary.recent.length} turns)</span>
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
                  <strong>Memory &amp; Indexed Docs</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="rag-back-icon"
                      aria-label="Clear memory"
                      title="Reset memory"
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
                  <p className="rag-mem-line">Domain: <strong>{memory.preferredDomain || "Not set"}</strong></p>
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
                      Knowledge Base ({activeKb.length} chunks)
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
                          <FileText size={12} /> {d.name} ({d.chunks} chunks)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Icon-only Composer */}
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
                aria-label="Attach document to RAG index"
                title="Attach .md/.txt/.json/.py/.ts"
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
                placeholder="Ask StageVerge AI..."
                aria-label="Message StageVerge AI"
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

      {/* Floating WhatsApp-style launcher */}
      <button
        type="button"
        className="rag-fab"
        aria-label={open ? "Close StageVerge AI Chat" : "Open StageVerge AI Chat"}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={24} /> : <MessageCircle size={25} />}
        {!open && <span className="rag-fab-dot" aria-hidden="true" />}
      </button>
    </>
  );
}
