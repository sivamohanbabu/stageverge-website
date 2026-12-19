"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Clock, FolderArchive, FolderOpen, KeyRound, RotateCcw, X } from "lucide-react";
import type { ProjectItem } from "@/lib/projects";
import type { OrderRecord } from "@/lib/whatsapp";
import { triggerZipDownload } from "@/lib/zip";

export function LibraryDrawer({
  open,
  projects,
  orderMap,
  onClose,
  onOpenProject,
  onOpenUnlock,
  onResetAll,
  onNotify,
}: {
  open: boolean;
  projects: ProjectItem[];
  orderMap: Record<string, OrderRecord>;
  onClose: () => void;
  onOpenProject: (project: ProjectItem) => void;
  onOpenUnlock: (project: ProjectItem) => void;
  onResetAll: () => void;
  onNotify: (message: string) => void;
}) {
  const activeOrders = projects.filter((p) => Boolean(orderMap[p.id]));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.aside
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="My orders and unlocked projects"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <div>
                <h2>My Orders &amp; Library</h2>
                <p style={{ fontSize: "0.82rem", color: "#426299" }}>
                  {activeOrders.length} project order{activeOrders.length === 1 ? "" : "s"} tracked locally
                </p>
              </div>
              <button
                type="button"
                className="icon-btn icon-btn-blue"
                onClick={onClose}
                aria-label="Close orders drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-body">
              {activeOrders.length === 0 ? (
                <div className="empty-state">
                  <strong style={{ color: "#0f2a5e", display: "block" }}>
                    No orders yet
                  </strong>
                  <p style={{ marginTop: 8, fontSize: "0.86rem" }}>
                    Select a project, send payment via WhatsApp, and once your payment is verified
                    your unlocked source code appears here.
                  </p>
                </div>
              ) : (
                activeOrders.map((project) => {
                  const rec = orderMap[project.id];
                  const isUnlocked = rec.status === "unlocked";
                  return (
                    <div key={project.id} className="library-item">
                      <div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <span
                            style={{
                              fontSize: "0.7rem",
                              fontWeight: 750,
                              letterSpacing: "0.08em",
                              color: "#2563eb",
                            }}
                          >
                            {rec.orderRef}
                          </span>
                          <span className={`status-badge ${isUnlocked ? "is-unlocked" : "is-pending"}`}>
                            {isUnlocked ? "Unlocked" : (
                              <>
                                <Clock size={11} aria-hidden="true" />
                                Pending
                              </>
                            )}
                          </span>
                        </div>
                        <h3 style={{ fontSize: "1rem", color: "#0f2a5e", marginTop: 6 }}>
                          {project.title}
                        </h3>
                        <p style={{ fontSize: "0.78rem", color: "#426299", marginTop: 4 }}>
                          {rec.amountLabel} · {isUnlocked ? "Code delivered" : "Awaiting payment verification"}
                        </p>
                      </div>

                      <div style={{ display: "flex", gap: 8 }}>
                        {isUnlocked ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                onClose();
                                onOpenProject(project);
                              }}
                            >
                              <FolderOpen size={14} aria-hidden="true" />
                              Inspect files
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
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              onClose();
                              onOpenUnlock(project);
                            }}
                          >
                            <KeyRound size={14} aria-hidden="true" />
                            Enter unlock code
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {activeOrders.length > 0 && (
              <div className="drawer-foot">
                <span style={{ fontSize: "0.78rem", color: "#426299" }}>
                  Saved in this browser
                </span>
                <button type="button" className="btn btn-soft btn-sm" onClick={onResetAll}>
                  <RotateCcw size={13} aria-hidden="true" />
                  Clear local orders
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
