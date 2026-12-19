"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, FileCode2, FolderOpen, LockOpen, Sparkles } from "lucide-react";
import type { ProjectCategory, ProjectItem } from "@/lib/projects";
import { CodeViewer } from "./CodeViewer";

export function HeroSection({
  featuredProject,
  unlockedCount,
  totalProjects,
  totalFiles,
  onBrowseProjects,
  onSelectCategory,
  onInspectFeatured,
}: {
  featuredProject: ProjectItem;
  unlockedCount: number;
  totalProjects: number;
  totalFiles: number;
  onBrowseProjects: () => void;
  onSelectCategory: (cat: ProjectCategory) => void;
  onInspectFeatured: () => void;
}) {
  const previewFiles = featuredProject.files.slice(0, 4);
  const [activePath, setActivePath] = useState(previewFiles[2]?.path ?? previewFiles[0].path);
  const activeFile = previewFiles.find((f) => f.path === activePath) ?? previewFiles[0];

  return (
    <section id="overview" className="hero">
      <div className="hero-bg-grid" aria-hidden="true" />
      <div className="hero-orb hero-orb-1" aria-hidden="true" />
      <div className="hero-orb hero-orb-2" aria-hidden="true" />

      <div className="container hero-grid">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <span className="eyebrow">
            <span className="live-dot" aria-hidden="true" />
            StageVerge · Interactive Code Library
          </span>
          <h1>
            Build faster with{" "}
            <span className="text-gradient">unlockable project code.</span>
          </h1>
          <p className="hero-lead">
            Preview architectures, unlock complete starter repositories after payment,
            inspect every source file in the live explorer, and download clean
            project archives in one click.
          </p>

          <div className="hero-actions">
            <button type="button" className="btn btn-primary" onClick={onBrowseProjects}>
              Explore project catalog
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-secondary" onClick={onInspectFeatured}>
              <FolderOpen size={16} aria-hidden="true" />
              Try live file explorer
            </button>
          </div>

          <div className="quick-chips" aria-label="Quick category shortcuts">
            <span>Popular:</span>
            {(
              [
                { label: "AI & ML", value: "AI & ML" },
                { label: "Web Apps", value: "Web development" },
                { label: "Data", value: "Data & analytics" },
                { label: "Design", value: "Product design" },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                className="quick-chip-btn"
                onClick={() => onSelectCategory(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <dl className="hero-stats">
            <div className="stat-card">
              <dt>Starter projects</dt>
              <dd>{String(totalProjects).padStart(2, "0")}</dd>
            </div>
            <div className="stat-card">
              <dt>Inspectable files</dt>
              <dd>{totalFiles}</dd>
            </div>
            <div className="stat-card">
              <dt>Unlocked by you</dt>
              <dd>{String(unlockedCount).padStart(2, "0")}</dd>
            </div>
          </dl>
        </motion.div>

        <motion.div
          className="workbench-card"
          initial={{ opacity: 0, y: 26, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
          whileHover={{ y: -3 }}
        >
          <div className="workbench-top">
            <span className="wb-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="wb-title">{featuredProject.slug} / preview</span>
            <span className="wb-status">
              <LockOpen size={12} aria-hidden="true" />
              Interactive
            </span>
          </div>

          <div className="wb-body">
            <div className="wb-tree" role="tablist" aria-label="Preview project files">
              <span className="wb-tree-label">Files</span>
              {previewFiles.map((file) => {
                const isActive = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`wb-file-btn ${isActive ? "is-active" : ""}`}
                    onClick={() => setActivePath(file.path)}
                  >
                    <FileCode2 size={14} aria-hidden="true" />
                    <span>{file.path.split("/").pop()}</span>
                  </button>
                );
              })}
            </div>

            <div className="wb-code-pane">
              <div className="wb-code-head">
                <span>{activeFile.path}</span>
                <span>{activeFile.language.toUpperCase()}</span>
              </div>
              <CodeViewer content={activeFile.content} maxLines={11} />
            </div>
          </div>

          <div className="wb-foot">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={15} color="#2563eb" aria-hidden="true" />
              Click any file above to inspect code instantly
            </span>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={onInspectFeatured}
            >
              <Sparkles size={13} aria-hidden="true" />
              Full workspace
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
