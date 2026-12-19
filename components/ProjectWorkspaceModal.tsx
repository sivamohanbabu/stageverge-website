"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileCode2,
  FolderArchive,
  FolderOpen,
  Layers,
  Lock,
  LockOpen,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { formatPrice, type ProjectItem } from "@/lib/projects";
import {
  createRazorpayOrder,
  isRazorpayLiveConfigured,
  openRazorpayCheckout,
  verifyRazorpayPayment,
} from "@/lib/razorpay";
import { triggerFileDownload, triggerZipDownload } from "@/lib/zip";
import { CodeViewer } from "./CodeViewer";

export type WorkspaceTab = "overview" | "files" | "checkout";

export interface UnlockRecord {
  projectId: string;
  paymentId: string;
  orderId: string;
  unlockedAt: string;
  mode: "razorpay" | "demo";
}

export function ProjectWorkspaceModal({
  project,
  initialTab,
  currency,
  unlockRecord,
  onClose,
  onUnlock,
  onNotify,
}: {
  project: ProjectItem | null;
  initialTab: WorkspaceTab;
  currency: "USD" | "INR";
  unlockRecord: UnlockRecord | null;
  onClose: () => void;
  onUnlock: (record: UnlockRecord) => void;
  onNotify: (message: string) => void;
}) {
  const unlocked = Boolean(unlockRecord);
  const liveRazorpay = isRazorpayLiveConfigured();

  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
    setSelectedPath(project?.files[0]?.path ?? "");
    setCopiedPath(null);
    setPromoInput("");
    setPromoApplied(false);
    setPaying(false);
    setErrorMsg(null);
  }, [project, initialTab]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project, onClose]);

  if (!project) return null;

  const activeFile =
    project.files.find((f) => f.path === selectedPath) ?? project.files[0];

  const baseUsd = project.priceUsd;
  const baseInr = project.priceInr;
  const discountUsd = promoApplied ? Math.round(baseUsd * 0.2) : 0;
  const discountInr = promoApplied ? Math.round(baseInr * 0.2) : 0;
  const finalUsd = baseUsd - discountUsd;
  const finalInr = baseInr - discountInr;

  async function handleCopy() {
    if (!unlocked) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      onNotify(`Copied ${activeFile.path}`);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      onNotify("Clipboard unavailable in this browser.");
    }
  }

  function handleDownloadFile() {
    if (!unlocked) return;
    const name = activeFile.path.split("/").pop() ?? "file.txt";
    triggerFileDownload(name, activeFile.content);
    onNotify(`Downloaded ${name}`);
  }

  function handleDownloadZip() {
    if (!unlocked || !project) return;
    triggerZipDownload(
      `${project.slug}.zip`,
      project.files.map((f) => ({
        path: `${project.slug}/${f.path}`,
        content: f.content,
      })),
    );
    onNotify(`Downloaded ${project.slug}.zip (${project.files.length} files)`);
  }

  function handleApplyPromo(e: React.FormEvent) {
    e.preventDefault();
    if (promoInput.trim().toUpperCase() === "STAGE20") {
      setPromoApplied(true);
      onNotify("Promo code STAGE20 applied (20% off).");
    } else {
      setPromoApplied(false);
      onNotify("Try code STAGE20 for 20% off.");
    }
  }

  async function handleRazorpayCheckout() {
    if (!project || paying) return;
    setErrorMsg(null);
    setPaying(true);

    try {
      if (liveRazorpay) {
        const order = await createRazorpayOrder({
          projectId: project.id,
          currency,
          promoCode: promoApplied ? "STAGE20" : undefined,
        });

        await openRazorpayCheckout({
          order,
          projectTitle: project.title,
          customerName: buyerName.trim() || undefined,
          customerEmail: buyerEmail.trim() || undefined,
          onSuccess: async (payload) => {
            try {
              const verified = await verifyRazorpayPayment({
                projectId: project.id,
                orderId: payload.razorpay_order_id,
                paymentId: payload.razorpay_payment_id,
                signature: payload.razorpay_signature,
              });

              if (!verified.verified) {
                throw new Error("Razorpay signature could not be verified.");
              }

              onUnlock({
                projectId: project.id,
                paymentId: verified.paymentId,
                orderId: verified.orderId,
                unlockedAt: new Date().toISOString(),
                mode: "razorpay",
              });
              setPaying(false);
              setTab("files");
              onNotify(`Payment verified (${verified.paymentId})! All files unlocked.`);
            } catch (err) {
              setPaying(false);
              setErrorMsg(
                err instanceof Error ? err.message : "Payment verification failed.",
              );
            }
          },
          onFailure: (message) => {
            setPaying(false);
            setErrorMsg(message);
          },
          onDismiss: () => {
            setPaying(false);
            onNotify("Razorpay checkout closed.");
          },
        });
      } else {
        // Test preview simulation when backend URL is not yet connected
        window.setTimeout(() => {
          const stamp = Date.now().toString(36).toUpperCase();
          onUnlock({
            projectId: project.id,
            paymentId: `pay_demo_${stamp}`,
            orderId: `order_demo_${stamp}`,
            unlockedAt: new Date().toISOString(),
            mode: "demo",
          });
          setPaying(false);
          setTab("files");
          onNotify(`Simulated Razorpay payment complete! All ${project.files.length} files unlocked.`);
        }, 900);
      }
    } catch (err) {
      setPaying(false);
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to start Razorpay checkout.",
      );
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        className="modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="modal-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-modal-title"
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-head">
            <div>
              <span className="modal-kicker">
                {unlocked ? <LockOpen size={13} /> : <Lock size={13} />}
                {project.category} · {project.files.length} files ·{" "}
                {unlocked ? "Unlocked Workspace" : "Preview Mode"}
              </span>
              <h2 id="workspace-modal-title">{project.title}</h2>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close workspace">
              <X size={18} />
            </button>
          </div>

          <div className="modal-tabs">
            <div className="tab-group" role="tablist" aria-label="Workspace sections">
              {(
                [
                  { id: "overview", label: "Overview", icon: Layers },
                  { id: "files", label: "Files & Code", icon: FolderOpen },
                  ...(!unlocked
                    ? [{ id: "checkout" as const, label: "Pay with Razorpay", icon: CreditCard }]
                    : []),
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`tab-btn ${active ? "is-active" : ""}`}
                    onClick={() => setTab(id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="modal-active-tab"
                        className="tab-btn-bg"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      />
                    )}
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {unlocked ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadZip}>
                <FolderArchive size={15} aria-hidden="true" />
                Download .zip ({project.files.length} files)
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setTab("checkout")}
              >
                <CreditCard size={15} aria-hidden="true" />
                Pay · {formatPrice(baseUsd, baseInr, currency)}
              </button>
            )}
          </div>

          <div className="modal-body">
            <AnimatePresence mode="wait">
              {tab === "overview" && (
                <motion.div
                  key="overview"
                  className="overview-grid"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <div style={{ display: "grid", gap: 20 }}>
                    <div className="info-box">
                      <h3>Project brief</h3>
                      <p style={{ fontSize: "0.93rem", color: "#426299" }}>{project.brief}</p>
                    </div>

                    <div className="info-box">
                      <h3>What you will learn &amp; build</h3>
                      <ul className="check-list">
                        {project.outcomes.map((outcome) => (
                          <li key={outcome}>
                            <CheckCircle2 size={16} aria-hidden="true" />
                            <span>{outcome}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="info-box">
                      <h3>Architecture flow</h3>
                      <div className="arch-list">
                        {project.architecture.map((line) => (
                          <div key={line} className="arch-pill">
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
                    <div className="info-box">
                      <h3>Build milestones</h3>
                      <ul className="check-list">
                        {project.milestones.map((step, i) => (
                          <li key={step}>
                            <span
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: "50%",
                                display: "grid",
                                placeItems: "center",
                                background: "#edf4ff",
                                color: "#1d4ed8",
                                fontSize: "0.74rem",
                                fontWeight: 800,
                                flexShrink: 0,
                              }}
                            >
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="info-box">
                      <h3>Included stack</h3>
                      <div className="tag-row" style={{ marginTop: 0 }}>
                        {project.stack.map((tech) => (
                          <span key={tech} className="tag-chip">
                            {tech}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: "100%", marginTop: 18 }}
                        onClick={() => setTab("files")}
                      >
                        <FolderOpen size={16} aria-hidden="true" />
                        {unlocked ? "Inspect all project files" : "Preview file tree"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === "files" && (
                <motion.div
                  key="files"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  {unlocked && unlockRecord && (
                    <div className="unlocked-banner">
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <CheckCircle2 size={20} color="#2563eb" aria-hidden="true" />
                        <div>
                          <strong style={{ display: "block", color: "#0f2a5e", fontSize: "0.94rem" }}>
                            {unlockRecord.mode === "razorpay"
                              ? "Razorpay payment verified — full code unlocked"
                              : "Unlocked (Razorpay test preview) — full code active"}
                          </strong>
                          <span style={{ color: "#426299", fontSize: "0.8rem" }}>
                            Payment ID: <code>{unlockRecord.paymentId}</code>
                          </span>
                        </div>
                      </div>
                      <button type="button" className="btn btn-soft btn-sm" onClick={handleDownloadZip}>
                        <FolderArchive size={14} aria-hidden="true" />
                        Export .zip
                      </button>
                    </div>
                  )}

                  <div className="explorer-grid">
                    <aside className="explorer-sidebar" aria-label="Project file explorer">
                      <div className="explorer-side-head">
                        <span>Explorer</span>
                        <span>{project.files.length}</span>
                      </div>
                      {project.files.map((file) => {
                        const isActive = file.path === activeFile.path;
                        const lineCount = file.content.split("\n").length;
                        return (
                          <button
                            key={file.path}
                            type="button"
                            className={`file-item ${isActive ? "is-active" : ""}`}
                            onClick={() => setSelectedPath(file.path)}
                          >
                            <FileCode2 size={15} aria-hidden="true" />
                            <span className="file-item-meta">
                              <span className="file-item-name">{file.path}</span>
                              <span className="file-item-lines">
                                {lineCount} lines · {file.language.toUpperCase()}
                              </span>
                            </span>
                            {!unlocked && <Lock size={12} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </aside>

                    <div className="explorer-main">
                      <div className="explorer-toolbar">
                        <strong style={{ fontSize: "0.86rem", color: "#0f2a5e" }}>
                          {activeFile.path}
                        </strong>
                        {unlocked ? (
                          <div style={{ display: "flex", gap: 8 }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
                              {copiedPath === activeFile.path ? (
                                <>
                                  <Check size={14} aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy size={14} aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={handleDownloadFile}
                            >
                              <Download size={14} aria-hidden="true" />
                              Download file
                            </button>
                          </div>
                        ) : (
                          <span className="tag-chip">Previewing first 6 lines</span>
                        )}
                      </div>

                      <div className="explorer-summary">{activeFile.summary}</div>

                      {unlocked ? (
                        <CodeViewer content={activeFile.content} />
                      ) : (
                        <div className="lock-overlay-wrap">
                          <CodeViewer content={activeFile.content} maxLines={6} />
                          <div className="code-blurred">
                            <CodeViewer content={activeFile.content.split("\n").slice(6, 18).join("\n")} />
                          </div>
                          <div className="lock-cta-overlay">
                            <div className="lock-cta-card">
                              <div className="lock-icon-circle">
                                <Lock size={22} aria-hidden="true" />
                              </div>
                              <h4>Unlock all {project.files.length} project files</h4>
                              <p>
                                Pay securely via Razorpay to inspect full source code, copy
                                individual modules, and download the complete `.zip` project.
                              </p>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ marginTop: 16 }}
                                onClick={() => setTab("checkout")}
                              >
                                <Sparkles size={15} aria-hidden="true" />
                                Pay with Razorpay · {formatPrice(baseUsd, baseInr, currency)}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === "checkout" && !unlocked && (
                <motion.div
                  key="checkout"
                  className="checkout-card"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="checkout-notice" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <ShieldCheck size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <div>
                      {liveRazorpay ? (
                        <>
                          <strong>Razorpay Live/Test Checkout connected.</strong> Orders are created
                          and HMAC-SHA256 signatures verified on your backend before unlocking files.
                        </>
                      ) : (
                        <>
                          <strong>Razorpay integration ready (Preview Mode):</strong> Add{" "}
                          <code>NEXT_PUBLIC_RAZORPAY_API_BASE</code> and deploy{" "}
                          <code>backend/razorpay-server/</code> to open the live Razorpay modal.
                          Clicking below simulates the verified Razorpay unlock right now.
                        </>
                      )}
                    </div>
                  </div>

                  <div className="checkout-summary">
                    <div className="summary-line">
                      <span>{project.title}</span>
                      <strong>{formatPrice(baseUsd, baseInr, currency)}</strong>
                    </div>
                    <div className="summary-line">
                      <span>Included source files</span>
                      <span>{project.files.length} files + .zip export</span>
                    </div>
                    <div className="summary-line">
                      <span>Accepted methods</span>
                      <span>UPI · Cards · Netbanking · Wallets</span>
                    </div>
                    {promoApplied && (
                      <div className="summary-line" style={{ color: "#1d4ed8", fontWeight: 700 }}>
                        <span>Promo (STAGE20 · 20% off)</span>
                        <span>−{formatPrice(discountUsd, discountInr, currency)}</span>
                      </div>
                    )}
                    <div className="summary-line total">
                      <span>Payable total ({currency})</span>
                      <span>{formatPrice(finalUsd, finalInr, currency)}</span>
                    </div>
                  </div>

                  <div className="buyer-fields">
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Full name (optional, Razorpay prefill)"
                      aria-label="Full name"
                    />
                    <input
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="Email address (optional, receipt prefill)"
                      aria-label="Email address"
                    />
                  </div>

                  <form className="promo-row" onSubmit={handleApplyPromo}>
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo code (try STAGE20)"
                      aria-label="Promo code"
                    />
                    <button type="submit" className="btn btn-secondary btn-sm">
                      Apply
                    </button>
                  </form>

                  {errorMsg && (
                    <div className="checkout-error" role="alert">
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={paying}
                    style={{ width: "100%", marginTop: 18, paddingBlock: 14 }}
                    onClick={handleRazorpayCheckout}
                  >
                    {paying ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        {liveRazorpay ? "Connecting to Razorpay..." : "Simulating Razorpay verification..."}
                      </>
                    ) : (
                      <>
                        <CreditCard size={16} aria-hidden="true" />
                        {liveRazorpay
                          ? `Pay ${formatPrice(finalUsd, finalInr, currency)} with Razorpay`
                          : `Simulate Razorpay payment (${formatPrice(finalUsd, finalInr, currency)})`}
                      </>
                    )}
                  </button>

                  <p className="rzp-caption">
                    Secured by Razorpay Standard Checkout · Never shares card secrets with StageVerge
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
