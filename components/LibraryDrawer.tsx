"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FolderArchive, FolderOpen, RotateCcw, X } from "lucide-react";
import type { ProjectItem } from "@/lib/projects";
import { triggerZipDownload } from "@/lib/zip";

export function LibraryDrawer({
  open,
  unlockedProjects,
  onClose,
  onOpenProject,
  onResetAll,
  onNotify,
}: {
  open: boolean;
  unlockedProjects: ProjectItem[];
  onClose: () => void;
  onOpenProject: (project: ProjectItem) => void;
  onResetAll: () => void;
  onNotify: (message: string) => void;
}) {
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
            aria-label="My unlocked projects"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <div>
                <h2>My Library</h2>
                <p style={{ fontSize: "0.82rem", color: "#426299" }}>
                  {unlockedProjects.length} unlocked project
                  {unlockedProjects.length === 1 ? "" : "s"} saved in browser
                </p>
              </div>
              <button
                type="button"
                className="icon-btn icon-btn-blue"
                onClick={onClose}
                aria-label="Close library drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-body">
              {unlockedProjects.length === 0 ? (
                <div className="empty-state">
                  <strong style={{ color: "#0f2a5e", display: "block" }}>
                    No unlocked projects yet
                  </strong>
                  <p style={{ marginTop: 8, fontSize: "0.86rem" }}>
                    Pick any project card and complete the demo checkout to inspect all files
                    and download the `.zip` code archive here.
                  </p>
                </div>
              ) : (
                unlockedProjects.map((project) => (
                  <div key={project.id} className="library-item">
                    <div>
                      <span
                        style={{
                          fontSize: "0.7rem",
                          fontWeight: 750,
                          letterSpacing: "0.08em",
                          color: "#2563eb",
                        }}
                      >
                        {project.category.toUpperCase()} · {project.files.length} FILES
                      </span>
                      <h3 style={{ fontSize: "1rem", color: "#0f2a5e", marginTop: 4 }}>
                        {project.title}
                      </h3>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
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
                    </div>
                  </div>
                ))
              )}
            </div>

            {unlockedProjects.length > 0 && (
              <div className="drawer-foot">
                <span style={{ fontSize: "0.78rem", color: "#426299" }}>
                  Demo state stored locally
                </span>
                <button type="button" className="btn btn-soft btn-sm" onClick={onResetAll}>
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset demo locks
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
