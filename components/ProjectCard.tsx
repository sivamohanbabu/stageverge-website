"use client";

import { motion } from "framer-motion";
import { FileCode2, FolderCheck, Lock, LockOpen, Star } from "lucide-react";
import { formatPrice, type ProjectItem } from "@/lib/projects";

export function ProjectCard({
  project,
  currency,
  unlocked,
  index,
  onOpenOverview,
  onOpenFiles,
}: {
  project: ProjectItem;
  currency: "USD" | "INR";
  unlocked: boolean;
  index: number;
  onOpenOverview: () => void;
  onOpenFiles: () => void;
}) {
  const toneClass =
    index % 3 === 1 ? "tone-alt" : index % 3 === 2 ? "tone-deep" : "";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.2) }}
      className={`project-card ${unlocked ? "is-unlocked" : ""}`}
    >
      <div className={`card-header-art ${toneClass}`}>
        <span className="card-art-ring" aria-hidden="true" />
        <span className="art-badge">{project.badge}</span>
        <span className="status-badge">
          {unlocked ? (
            <>
              <LockOpen size={12} aria-hidden="true" />
              Unlocked
            </>
          ) : (
            <>
              <Lock size={12} aria-hidden="true" />
              Locked
            </>
          )}
        </span>
      </div>

      <div className="project-card-body">
        <div className="card-meta-line">
          <span>{project.category}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Star size={13} fill="#3b82f6" color="#3b82f6" aria-hidden="true" />
            {project.rating.toFixed(1)} · {project.learners}
          </span>
        </div>

        <h3>{project.title}</h3>
        <p className="project-tagline">{project.tagline}</p>
        <p className="project-desc">{project.description}</p>

        <div className="tag-row">
          {project.stack.slice(0, 4).map((tech) => (
            <span key={tech} className="tag-chip">
              {tech}
            </span>
          ))}
        </div>

        <div className="card-stats-row">
          <span>{project.level} · {project.duration}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <FileCode2 size={14} aria-hidden="true" />
            {project.files.length} files
          </span>
        </div>

        <div className="card-footer-actions">
          <div className="price-block">
            {unlocked ? (
              <>
                <strong>Owned</strong>
                <span>Full access ready</span>
              </>
            ) : (
              <>
                <strong>{formatPrice(project.priceUsd, project.priceInr, currency)}</strong>
                <span>via Razorpay</span>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenOverview}>
              Details
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenFiles}>
              {unlocked ? (
                <>
                  <FolderCheck size={14} aria-hidden="true" />
                  Open code
                </>
              ) : (
                "Unlock"
              )}
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
