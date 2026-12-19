"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Cpu, FileCode2, LockOpen, ShieldCheck } from "lucide-react";
import type { ProjectCategory, ProjectItem } from "@/lib/projects";
import { CodeViewer } from "./CodeViewer";

export function HeroSection({
  featuredProject,
  unlockedCount,
  totalProjects,
  totalFiles,
  onBrowseProjects,
  onOpenDemoDesk,
  onSelectCategory,
  onInspectFeatured,
}: {
  featuredProject: ProjectItem;
  unlockedCount: number;
  totalProjects: number;
  totalFiles: number;
  onBrowseProjects: () => void;
  onOpenDemoDesk: () => void;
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
            StageVerge Studio · Practical Project Platform
          </span>
          <h1>
            Master AI &amp; software by building{" "}
            <span className="text-gradient">real projects.</span>
          </h1>
          <p className="hero-lead">
            Explore our latest interactive AI Demo Desk, inspect real production
            architectures, and unlock clean starter repositories delivered via
            WhatsApp only after payment confirmation.
          </p>

          <div className="hero-actions">
            <button type="button" className="btn btn-primary" onClick={onBrowseProjects}>
              Explore project catalog
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-secondary" onClick={onOpenDemoDesk}>
              <Cpu size={16} aria-hidden="true" />
              Open AI Demo Desk
            </button>
          </div>

          <div className="hero-trust-row" aria-label="Platform highlights">
            <span>
              <ShieldCheck size={14} aria-hidden="true" />
              Verified WhatsApp delivery
            </span>
            <span>
              <CheckCircle2 size={14} aria-hidden="true" />
              Live RAG &amp; Agent Labs
            </span>
            <span>
              <CheckCircle2 size={14} aria-hidden="true" />
              ZIP &amp; file-by-file view
            </span>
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
              Full workspace
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      </div>

      <div className="container">
        <div className="capability-strip" aria-label="Core technologies covered">
          <span className="capability-label">Practical stack</span>
          <div className="capability-list">
            {[
              "Next.js 15",
              "RAG & Embeddings",
              "Ollama Local LLMs",
              "Python & Pandas",
              "SQL Analytics",
              "TypeScript",
              "Figma Systems",
            ].map((tech) => (
              <span key={tech} className="capability-pill">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
