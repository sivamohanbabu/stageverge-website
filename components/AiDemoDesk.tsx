"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Circle,
  Cpu,
  Layers,
  Play,
  Terminal,
  Zap,
} from "lucide-react";

type DeskMode = "rag" | "agent" | "skills";

interface RagScenario {
  id: string;
  label: string;
  query: string;
  chunks: { source: string; score: number; snippet: string }[];
  answer: string;
  tip: string;
}

const RAG_SCENARIOS: RagScenario[] = [
  {
    id: "chunking",
    label: "Chunking strategy",
    query: "How does overlapping chunking reduce lost context?",
    chunks: [
      {
        source: "src/lib/chunker.ts:12",
        score: 96,
        snippet: "cursor = Math.max(0, end - overlap); // 700 chars with 120-char overlap preserves boundary meaning.",
      },
      {
        source: "docs/rag-playbook.md:28",
        score: 88,
        snippet: "Overlap of 15–20% keeps definitions and conditions attached to the sentence that references them.",
      },
      {
        source: "src/lib/retriever.ts:34",
        score: 81,
        snippet: "Top-K ranking prioritizes chunks whose embedding vector aligns closest with the user question.",
      },
    ],
    answer:
      "Sliding-window overlap carries the final 120 characters of each chunk into the start of the next one, so key terms split across a boundary remain searchable and intact during Top-K retrieval.",
    tip: "Practical next step: tune chunkSize (500–900) against your own PDFs in the Local AI Research Assistant starter.",
  },
  {
    id: "citations",
    label: "Grounded citations",
    query: "How do we prevent hallucinated answers in a local assistant?",
    chunks: [
      {
        source: "src/components/ChatPanel.tsx:41",
        score: 94,
        snippet: "Each rendered answer attaches citation pills directly from scoredChunks returned by the retriever.",
      },
      {
        source: "src/lib/retriever.ts:19",
        score: 87,
        snippet: "if (normA === 0 || normB === 0) return 0; // Guard empty vectors before similarity scoring.",
      },
      {
        source: ".env.example:4",
        score: 79,
        snippet: "TOP_K_RESULTS=4 limits prompt context to the highest-signal passages.",
      },
    ],
    answer:
      "Constrict generation to the Top-K retrieved passages, attach source IDs and similarity scores to every reply, and explicitly instruct the model to respond with 'Not found in sources' when scores fall below threshold.",
    tip: "Practical next step: add a minimum similarity filter (e.g. score >= 0.45) before prompting Ollama.",
  },
  {
    id: "sla",
    label: "Data insights query",
    query: "How do we flag SLA risk across support tickets?",
    chunks: [
      {
        source: "src/analyze_tickets.py:13",
        score: 95,
        snippet: "df['sla_met'] = df['resolution_hours'] <= df['sla_target_hours']",
      },
      {
        source: "sql/sla_weekly.sql:14",
        score: 90,
        snippet: "PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hours_to_resolve) AS median_hours",
      },
      {
        source: "data/schema.json:5",
        score: 82,
        snippet: "required_columns: ['ticket_id', 'created_at', 'resolved_at', 'priority', 'sla_target_hours']",
      },
    ],
    answer:
      "Calculate elapsed hours between created_at and resolved_at, compare against sla_target_hours per priority tier, and track median resolution time weekly so outliers don't skew your operational KPI.",
    tip: "Practical next step: inspect both Python and SQL implementations inside the Support Ticket Insights starter.",
  },
];

interface AgentWorkflow {
  id: string;
  label: string;
  goal: string;
  steps: { stage: string; tool: string; latency: string; output: string }[];
}

const AGENT_WORKFLOWS: AgentWorkflow[] = [
  {
    id: "triage",
    label: "Support triage agent",
    goal: "Classify incoming ticket backlog and draft prioritized action plan",
    steps: [
      {
        stage: "01 · Plan",
        tool: "router.classify_intent",
        latency: "140 ms",
        output: "{ buckets: ['Billing', 'Auth', 'Performance'], priority_mode: 'SLA_FIRST' }",
      },
      {
        stage: "02 · Query",
        tool: "sql.sla_weekly_rollup",
        latency: "210 ms",
        output: "{ breached_tickets: 14, top_topic: 'Password Reset', median_hrs: 4.8 }",
      },
      {
        stage: "03 · Verify",
        tool: "validator.check_schema",
        latency: "85 ms",
        output: "{ grounded: true, citations: 3, missing_fields: [] }",
      },
      {
        stage: "04 · Deliver",
        tool: "export.json_brief",
        latency: "60 ms",
        output: "Ready: Executive SLA Digest + 2 high-impact automation actions.",
      },
    ],
  },
  {
    id: "onboarding",
    label: "Onboarding optimizer",
    goal: "Identify setup drop-off step and generate improved activation flow",
    steps: [
      {
        stage: "01 · Audit",
        tool: "funnel.read_events",
        latency: "120 ms",
        output: "{ signup: 100%, step_role: 78%, step_goal: 49%, launched: 31% }",
      },
      {
        stage: "02 · Diagnose",
        tool: "ux.detect_friction",
        latency: "190 ms",
        output: "{ bottleneck: 'step_goal', cause: 'Too many mandatory fields' }",
      },
      {
        stage: "03 · Design",
        tool: "stepper.preset_builder",
        latency: "155 ms",
        output: "{ optional_steps: ['invite'], default_template: 'starter_rag' }",
      },
      {
        stage: "04 · Measure",
        tool: "events.attach_tracker",
        latency: "70 ms",
        output: "Ready: Typed FunnelEvent hooks tracking time-to-first-value.",
      },
    ],
  },
];

const SKILL_CHECKPOINTS = [
  { id: "chunk", label: "Design overlapping document chunking", domain: "AI & ML", weight: 20 },
  { id: "rag", label: "Implement cosine Top-K retrieval with source IDs", domain: "AI & ML", weight: 20 },
  { id: "sql", label: "Compute median & SLA rollups with SQL window queries", domain: "Data", weight: 20 },
  { id: "ui", label: "Build responsive, accessible state-driven React UI", domain: "Web dev", weight: 20 },
  { id: "ship", label: "Package clean architecture & gated delivery flow", domain: "Production", weight: 20 },
];

export function AiDemoDesk({
  onOpenProjectById,
}: {
  onOpenProjectById: (projectId: string) => void;
}) {
  const [mode, setMode] = useState<DeskMode>("rag");
  const [ragId, setRagId] = useState(RAG_SCENARIOS[0].id);
  const [ragRunning, setRagRunning] = useState(false);
  const [ragStep, setRagStep] = useState(3);

  const [workflowId, setWorkflowId] = useState(AGENT_WORKFLOWS[0].id);
  const [activeAgentStep, setActiveAgentStep] = useState(0);

  const [completedSkills, setCompletedSkills] = useState<string[]>(["chunk", "ui"]);

  const activeRag = RAG_SCENARIOS.find((s) => s.id === ragId) ?? RAG_SCENARIOS[0];
  const activeWorkflow =
    AGENT_WORKFLOWS.find((w) => w.id === workflowId) ?? AGENT_WORKFLOWS[0];

  const readinessScore = SKILL_CHECKPOINTS.reduce(
    (sum, item) => sum + (completedSkills.includes(item.id) ? item.weight : 0),
    0,
  );

  const readinessLabel =
    readinessScore >= 80
      ? "Production Ready"
      : readinessScore >= 40
        ? "Hands-On Builder"
        : "Explorer";

  function runRagSimulation(nextId?: string) {
    if (nextId) setRagId(nextId);
    setRagRunning(true);
    setRagStep(1);
    window.setTimeout(() => setRagStep(2), 380);
    window.setTimeout(() => {
      setRagStep(3);
      setRagRunning(false);
    }, 820);
  }

  function toggleSkill(id: string) {
    setCompletedSkills((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <section id="ai-demo-desk" className="section section-tinted">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="section-kicker">
              <Cpu size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} aria-hidden="true" />
              Latest AI Demo Desk
            </span>
            <h2>Explore &amp; practice real project workflows</h2>
            <p className="section-sub">
              Test grounded RAG retrieval, step through an agentic execution trace, and track
              your hands-on engineering readiness before unlocking full starter repositories.
            </p>
          </div>
          <span className="desk-mode-note">Interactive Walkthrough Lab · Runs Locally</span>
        </div>

        <div className="desk-shell">
          <div className="workbench-top">
            <span className="wb-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="wb-title">stageverge / ai-demo-desk v2.0</span>
            <span className="wb-status">
              <Cpu size={12} aria-hidden="true" />
              Live Sandbox
            </span>
          </div>

          <div className="desk-tabs" role="tablist" aria-label="AI Demo Desk tools">
            {(
              [
                { id: "rag", label: "RAG Retrieval Lab", icon: Terminal },
                { id: "agent", label: "Agent Trace Studio", icon: Bot },
                { id: "skills", label: "Skill Readiness Lab", icon: Layers },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`desk-tab ${active ? "is-active" : ""}`}
                  onClick={() => setMode(id)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="desk-content">
            <AnimatePresence mode="wait">
              {mode === "rag" && (
                <motion.div
                  key="rag"
                  className="desk-two-col"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="desk-panel">
                    <span className="desk-panel-label">1. Select practical query</span>
                    <div className="desk-scenario-list">
                      {RAG_SCENARIOS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`desk-scenario-btn ${item.id === activeRag.id ? "is-active" : ""}`}
                          onClick={() => runRagSimulation(item.id)}
                        >
                          <span className="desk-scenario-title">{item.label}</span>
                          <span className="desk-scenario-query">{item.query}</span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ marginTop: 14, width: "100%" }}
                      onClick={() => runRagSimulation()}
                    >
                      <Play size={14} aria-hidden="true" />
                      {ragRunning ? "Running retrieval pipeline..." : "Re-run retrieval trace"}
                    </button>
                  </div>

                  <div className="desk-panel desk-output-panel">
                    <div className="desk-pipeline-strip">
                      {["01 Tokenize", "02 Top-K Rank", "03 Grounded Output"].map((stage, i) => (
                        <span
                          key={stage}
                          className={`pipeline-step ${ragStep >= i + 1 ? "is-done" : ""}`}
                        >
                          {stage}
                        </span>
                      ))}
                    </div>

                    <div className="desk-chunks">
                      {activeRag.chunks.map((chunk, idx) => (
                        <motion.div
                          key={`${activeRag.id}-${chunk.source}`}
                          className="chunk-card"
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: ragStep >= 2 ? 1 : 0.35, x: 0 }}
                          transition={{ duration: 0.22, delay: idx * 0.06 }}
                        >
                          <div className="chunk-head">
                            <code>{chunk.source}</code>
                            <span className="chunk-score">{chunk.score}% match</span>
                          </div>
                          <p>{chunk.snippet}</p>
                        </motion.div>
                      ))}
                    </div>

                    <div className="desk-answer-box">
                      <div className="chunk-head" style={{ marginBottom: 6 }}>
                        <strong style={{ color: "#0f2a5e", fontSize: "0.86rem" }}>
                          Synthesized grounded answer
                        </strong>
                        <span className="desk-badge-soft">Verified sources</span>
                      </div>
                      <p style={{ fontSize: "0.89rem", color: "#1e3a8a" }}>
                        {ragStep >= 3 ? activeRag.answer : "Ranking matching context passages..."}
                      </p>
                      <p className="desk-tip">{activeRag.tip}</p>
                    </div>

                    <div className="desk-foot-action">
                      <span>Want the full working RAG code?</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          onOpenProjectById(
                            activeRag.id === "sla" ? "support-insights" : "research-assistant",
                          )
                        }
                      >
                        Open matching project
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {mode === "agent" && (
                <motion.div
                  key="agent"
                  className="desk-two-col"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="desk-panel">
                    <span className="desk-panel-label">Choose agent workflow</span>
                    <div className="desk-scenario-list">
                      {AGENT_WORKFLOWS.map((wf) => (
                        <button
                          key={wf.id}
                          type="button"
                          className={`desk-scenario-btn ${wf.id === activeWorkflow.id ? "is-active" : ""}`}
                          onClick={() => {
                            setWorkflowId(wf.id);
                            setActiveAgentStep(0);
                          }}
                        >
                          <span className="desk-scenario-title">{wf.label}</span>
                          <span className="desk-scenario-query">{wf.goal}</span>
                        </button>
                      ))}
                    </div>

                    <div className="desk-agent-timeline">
                      {activeWorkflow.steps.map((step, i) => (
                        <button
                          key={step.stage}
                          type="button"
                          className={`trace-step-btn ${activeAgentStep === i ? "is-active" : ""}`}
                          onClick={() => setActiveAgentStep(i)}
                        >
                          <span>{step.stage}</span>
                          <span className="trace-latency">{step.latency}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="desk-panel desk-output-panel">
                    <div className="chunk-head">
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 750, color: "#0f2a5e", fontSize: "0.9rem" }}>
                        <Terminal size={15} color="#2563eb" aria-hidden="true" />
                        {activeWorkflow.steps[activeAgentStep].tool}
                      </span>
                      <span className="chunk-score">
                        <Zap size={12} style={{ display: "inline", marginRight: 3 }} aria-hidden="true" />
                        {activeWorkflow.steps[activeAgentStep].latency}
                      </span>
                    </div>

                    <pre className="desk-json-box">
                      <code>{activeWorkflow.steps[activeAgentStep].output}</code>
                    </pre>

                    <div className="desk-answer-box">
                      <strong style={{ display: "block", fontSize: "0.86rem", color: "#0f2a5e", marginBottom: 4 }}>
                        Why this step matters in production
                      </strong>
                      <p style={{ fontSize: "0.87rem", color: "#426299" }}>
                        Breaking agent workflows into explicit plan, tool query, schema validation,
                        and delivery stages keeps debugging deterministic and lets teams inspect
                        every intermediate JSON payload before showing results to customers.
                      </p>
                    </div>

                    <div className="desk-foot-action">
                      <span>Inspect the real files powering this pattern</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          onOpenProjectById(
                            activeWorkflow.id === "triage" ? "support-insights" : "onboarding-flow",
                          )
                        }
                      >
                        Open matching project
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {mode === "skills" && (
                <motion.div
                  key="skills"
                  className="desk-two-col"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="desk-panel">
                    <span className="desk-panel-label">Practical build checklist</span>
                    <div className="skill-check-list">
                      {SKILL_CHECKPOINTS.map((item) => {
                        const checked = completedSkills.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`skill-check-row ${checked ? "is-checked" : ""}`}
                            onClick={() => toggleSkill(item.id)}
                          >
                            {checked ? (
                              <CheckCircle2 size={18} color="#2563eb" aria-hidden="true" />
                            ) : (
                              <Circle size={18} color="#93c0ff" aria-hidden="true" />
                            )}
                            <span className="skill-check-text">
                              <strong>{item.label}</strong>
                              <small>{item.domain} · +{item.weight}%</small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="desk-panel desk-output-panel" style={{ justifyContent: "space-between" }}>
                    <div>
                      <span className="desk-panel-label">Your readiness score</span>
                      <div className="readiness-row">
                        <strong>{readinessScore}%</strong>
                        <span className="desk-badge-soft">{readinessLabel}</span>
                      </div>
                      <div className="readiness-track" role="progressbar" aria-valuenow={readinessScore} aria-valuemin={0} aria-valuemax={100}>
                        <motion.span
                          className="readiness-fill"
                          animate={{ width: `${readinessScore}%` }}
                          transition={{ duration: 0.35, ease: "easeOut" }}
                        />
                      </div>
                      <p style={{ marginTop: 14, fontSize: "0.9rem", color: "#426299" }}>
                        Check off the hands-on capabilities you can already ship end-to-end.
                        Use StageVerge starter repositories to close the remaining gaps with
                        clean, practical code you can inspect line by line.
                      </p>
                    </div>

                    <div className="desk-foot-action">
                      <span>Recommended next starter build</span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onOpenProjectById("research-assistant")}
                      >
                        Explore AI Research Assistant
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
