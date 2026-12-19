"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  FolderOpen,
  KeyRound,
  Layers,
  Lock,
  LockOpen,
  MessageCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatPrice, type ProjectItem } from "@/lib/projects";
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  generateOrderRef,
  isWhatsAppConfigured,
  verifyDeliveryCode,
  WHATSAPP_CONFIG,
  type OrderRecord,
} from "@/lib/whatsapp";
import { triggerFileDownload, triggerZipDownload } from "@/lib/zip";
import { CodeViewer } from "./CodeViewer";

export type WorkspaceTab = "overview" | "files" | "payment";

export function ProjectWorkspaceModal({
  project,
  initialTab,
  currency,
  orderRecord,
  onClose,
  onMarkPending,
  onUnlock,
  onNotify,
}: {
  project: ProjectItem | null;
  initialTab: WorkspaceTab;
  currency: "USD" | "INR";
  orderRecord: OrderRecord | null;
  onClose: () => void;
  onMarkPending: (record: OrderRecord) => void;
  onUnlock: (record: OrderRecord) => void;
  onNotify: (message: string) => void;
}) {
  const unlocked = orderRecord?.status === "unlocked";
  const pending = orderRecord?.status === "pending";
  const waConfigured = isWhatsAppConfigured();

  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [buyerName, setBuyerName] = useState("");
  const [buyerContact, setBuyerContact] = useState("");
  const [utrRef, setUtrRef] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [unlockInput, setUnlockInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
    setSelectedPath(project?.files[0]?.path ?? "");
    setCopiedPath(null);
    setPromoInput("");
    setPromoApplied(orderRecord?.promoApplied ?? false);
    setBuyerName(orderRecord?.buyerName ?? "");
    setBuyerContact(orderRecord?.buyerContact ?? "");
    setUtrRef(orderRecord?.utrRef ?? "");
    setOrderRef(orderRecord?.orderRef ?? (project ? generateOrderRef(project.id) : ""));
    setUnlockInput("");
    setVerifying(false);
    setErrorMsg(null);
  }, [project, initialTab, orderRecord?.orderRef]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project, onClose]);

  const baseUsd = project?.priceUsd ?? 0;
  const baseInr = project?.priceInr ?? 0;
  const discountUsd = promoApplied ? Math.round(baseUsd * 0.2) : 0;
  const discountInr = promoApplied ? Math.round(baseInr * 0.2) : 0;
  const finalUsd = baseUsd - discountUsd;
  const finalInr = baseInr - discountInr;
  const amountLabel = formatPrice(finalUsd, finalInr, currency);

  const waMessage = useMemo(() => {
    if (!project) return "";
    return buildWhatsAppMessage({
      orderRef: orderRef || "SV-ORDER",
      projectTitle: project.title,
      amountLabel,
      currency,
      promoApplied,
      buyerName: buyerName.trim(),
      buyerContact: buyerContact.trim(),
      utrRef: utrRef.trim(),
    });
  }, [project, orderRef, amountLabel, currency, promoApplied, buyerName, buyerContact, utrRef]);

  if (!project) return null;

  const activeFile =
    project.files.find((f) => f.path === selectedPath) ?? project.files[0];

  async function handleCopyText(text: string, label: string, key?: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (key) {
        setCopiedPath(key);
        window.setTimeout(() => setCopiedPath(null), 1800);
      }
      onNotify(`Copied ${label}`);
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

  function handleSendWhatsApp() {
    if (!project) return;
    if (!buyerName.trim() || !buyerContact.trim()) {
      setErrorMsg("Please enter your name and email or WhatsApp number before sending.");
      return;
    }
    setErrorMsg(null);

    const record: OrderRecord = {
      projectId: project.id,
      orderRef,
      status: "pending",
      amountLabel,
      currency,
      promoApplied,
      buyerName: buyerName.trim(),
      buyerContact: buyerContact.trim(),
      utrRef: utrRef.trim(),
      createdAt: orderRecord?.createdAt ?? new Date().toISOString(),
    };
    onMarkPending(record);

    const url = buildWhatsAppUrl(waMessage);
    window.open(url, "_blank", "noopener,noreferrer");
    onNotify(`Order ${orderRef} marked Pending — code unlocks after payment is received.`);
  }

  async function handleVerifyUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!project || verifying) return;
    setErrorMsg(null);
    setVerifying(true);

    const result = await verifyDeliveryCode({
      projectId: project.id,
      orderRef,
      code: unlockInput,
    });

    setVerifying(false);
    if (!result.ok) {
      setErrorMsg(result.error || "Invalid unlock code.");
      return;
    }

    onUnlock({
      projectId: project.id,
      orderRef: orderRef || generateOrderRef(project.id),
      status: "unlocked",
      amountLabel,
      currency,
      promoApplied,
      buyerName: buyerName.trim(),
      buyerContact: buyerContact.trim(),
      utrRef: utrRef.trim(),
      createdAt: orderRecord?.createdAt ?? new Date().toISOString(),
      unlockedAt: new Date().toISOString(),
    });
    setTab("files");
    onNotify(`Payment confirmed! All ${project.files.length} files are now unlocked.`);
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
                {unlocked ? (
                  <LockOpen size={13} />
                ) : pending ? (
                  <Clock size={13} />
                ) : (
                  <Lock size={13} />
                )}
                {project.category} · {project.files.length} files ·{" "}
                {unlocked
                  ? "Unlocked & Delivered"
                  : pending
                    ? "Pending Payment Confirmation"
                    : "Locked Preview"}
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
                    ? [{ id: "payment" as const, label: pending ? "Pending / Unlock" : "Pay via WhatsApp", icon: MessageCircle }]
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
                onClick={() => setTab("payment")}
              >
                <MessageCircle size={15} aria-hidden="true" />
                {pending ? "Enter Unlock Code" : `Pay · ${amountLabel}`}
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
                      <h3>Delivery process</h3>
                      <p style={{ fontSize: "0.86rem", color: "#426299", marginBottom: 14 }}>
                        Full source code stays locked until payment is received and confirmed via WhatsApp.
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: "100%" }}
                        onClick={() => setTab(unlocked ? "files" : "payment")}
                      >
                        {unlocked ? (
                          <>
                            <FolderOpen size={16} aria-hidden="true" />
                            Open delivered files
                          </>
                        ) : (
                          <>
                            <MessageCircle size={16} aria-hidden="true" />
                            {pending ? "Enter WhatsApp unlock code" : "Pay via WhatsApp"}
                          </>
                        )}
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
                  {unlocked && orderRecord && (
                    <div className="unlocked-banner">
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <CheckCircle2 size={20} color="#2563eb" aria-hidden="true" />
                        <div>
                          <strong style={{ display: "block", color: "#0f2a5e", fontSize: "0.94rem" }}>
                            Payment confirmed — full code delivered
                          </strong>
                          <span style={{ color: "#426299", fontSize: "0.8rem" }}>
                            Order Ref: <code>{orderRecord.orderRef}</code>
                          </span>
                        </div>
                      </div>
                      <button type="button" className="btn btn-soft btn-sm" onClick={handleDownloadZip}>
                        <FolderArchive size={14} aria-hidden="true" />
                        Export .zip
                      </button>
                    </div>
                  )}

                  {pending && orderRecord && (
                    <div className="pending-banner">
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Clock size={20} color="#1d4ed8" aria-hidden="true" />
                        <div>
                          <strong style={{ display: "block", color: "#0f2a5e", fontSize: "0.92rem" }}>
                            Awaiting payment confirmation ({orderRecord.orderRef})
                          </strong>
                          <span style={{ color: "#426299", fontSize: "0.8rem" }}>
                            Files stay locked until payment is received on WhatsApp and you enter the Delivery Unlock Code.
                          </span>
                        </div>
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab("payment")}>
                        <KeyRound size={14} aria-hidden="true" />
                        Enter unlock code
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
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleCopyText(activeFile.content, activeFile.path, activeFile.path)}
                            >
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
                                {pending ? <Clock size={22} aria-hidden="true" /> : <Lock size={22} aria-hidden="true" />}
                              </div>
                              <h4>
                                {pending
                                  ? "Code unlocks after payment confirmation"
                                  : `Unlock all ${project.files.length} project files`}
                              </h4>
                              <p>
                                {pending
                                  ? "Once the owner verifies your WhatsApp payment, enter the Delivery Unlock Code to access and download all files."
                                  : "Send your payment via WhatsApp first. Only after payment is received will your unlock code / project files be delivered."}
                              </p>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ marginTop: 16 }}
                                onClick={() => setTab("payment")}
                              >
                                <MessageCircle size={15} aria-hidden="true" />
                                {pending ? "Enter unlock code" : `Pay via WhatsApp · ${amountLabel}`}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === "payment" && !unlocked && (
                <motion.div
                  key="payment"
                  className="wa-checkout-grid"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="checkout-card">
                    <div className="checkout-notice" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                      <ShieldCheck size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                      <div>
                        <strong>Step 1 — Send payment via WhatsApp (+{WHATSAPP_CONFIG.number}):</strong>{" "}
                        Code is delivered <strong>only after payment is received and verified</strong>{" "}
                        by {WHATSAPP_CONFIG.payeeName}.
                      </div>
                    </div>

                    {!waConfigured && (
                      <div className="config-hint-box">
                        Owner setup note: set <code>NEXT_PUBLIC_WHATSAPP_NUMBER</code> and{" "}
                        <code>NEXT_PUBLIC_UPI_ID</code> in <code>.env.local</code> so WhatsApp opens directly to your number.
                      </div>
                    )}

                    <div className="checkout-summary">
                      <div className="summary-line">
                        <span>Order Ref ID</span>
                        <code>{orderRef}</code>
                      </div>
                      <div className="summary-line">
                        <span>{project.title}</span>
                        <strong>{formatPrice(baseUsd, baseInr, currency)}</strong>
                      </div>
                      {WHATSAPP_CONFIG.upiId && (
                        <div className="summary-line">
                          <span>UPI ID</span>
                          <button
                            type="button"
                            className="inline-copy-btn"
                            onClick={() => handleCopyText(WHATSAPP_CONFIG.upiId, "UPI ID")}
                          >
                            <code>{WHATSAPP_CONFIG.upiId}</code>
                            <Copy size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      {promoApplied && (
                        <div className="summary-line" style={{ color: "#1d4ed8", fontWeight: 700 }}>
                          <span>Promo (STAGE20 · 20% off)</span>
                          <span>−{formatPrice(discountUsd, discountInr, currency)}</span>
                        </div>
                      )}
                      <div className="summary-line total">
                        <span>Amount to pay ({currency})</span>
                        <span>{amountLabel}</span>
                      </div>
                    </div>

                    <div className="buyer-fields">
                      <input
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Your full name *"
                        aria-label="Full name"
                      />
                      <input
                        type="text"
                        value={buyerContact}
                        onChange={(e) => setBuyerContact(e.target.value)}
                        placeholder="Email or WhatsApp number *"
                        aria-label="Email or WhatsApp number"
                      />
                    </div>

                    <input
                      type="text"
                      className="full-pill-input"
                      value={utrRef}
                      onChange={(e) => setUtrRef(e.target.value)}
                      placeholder="UPI Transaction ID / UTR (optional — or attach screenshot on WhatsApp)"
                      aria-label="UPI Transaction ID or UTR"
                    />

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

                    <div className="wa-action-stack">
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: "100%", paddingBlock: 13 }}
                        onClick={handleSendWhatsApp}
                      >
                        <MessageCircle size={17} aria-hidden="true" />
                        Send payment proof on WhatsApp ({amountLabel})
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ width: "100%" }}
                        onClick={() => handleCopyText(waMessage, "WhatsApp order message")}
                      >
                        <Copy size={14} aria-hidden="true" />
                        Copy message text
                      </button>
                    </div>
                  </div>

                  <form className="unlock-box" onSubmit={handleVerifyUnlock}>
                    <div className="unlock-box-head">
                      <span className="unlock-step-icon">
                        <KeyRound size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <h3>Step 2 — Deliver code after payment</h3>
                        <p>
                          After confirming your payment receipt on WhatsApp, paste the Delivery Unlock Code sent to you.
                        </p>
                      </div>
                    </div>

                    {pending && (
                      <div className="pending-chip-inline">
                        <Clock size={14} aria-hidden="true" />
                        Order <strong>{orderRef}</strong> is awaiting verification
                      </div>
                    )}

                    <label className="unlock-field-label">
                      Delivery Unlock Token
                      <input
                        type="text"
                        value={unlockInput}
                        onChange={(e) => setUnlockInput(e.target.value)}
                        placeholder="Example: SV-XXXX-XXXX-XXXX"
                        autoCapitalize="characters"
                      />
                    </label>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={verifying}
                      style={{ width: "100%" }}
                    >
                      {verifying ? (
                        <>
                          <span className="spinner" aria-hidden="true" />
                          Verifying code...
                        </>
                      ) : (
                        <>
                          <LockOpen size={16} aria-hidden="true" />
                          Verify code &amp; unlock files
                        </>
                      )}
                    </button>

                    <p className="rzp-caption" style={{ textAlign: "left" }}>
                      No payment bypass: files remain strictly locked until the owner verifies receipt on WhatsApp and issues your delivery code or private ZIP.
                    </p>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
