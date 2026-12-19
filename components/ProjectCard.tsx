"use client";

import { motion } from "framer-motion";
import { ArrowRight, Clock, FileCode2, FolderCheck, Lock, LockOpen, Star } from "lucide-react";
import { formatPrice, type ProjectItem } from "@/lib/projects";
import type { PaymentStatus } from "@/lib/whatsapp";

export function ProjectCard({
  project,
  currency,
  status,
  index,
  onOpenOverview,
  onOpenAction,
}: {
  project: ProjectItem;
  currency: "USD" | "INR";
  status: PaymentStatus | "locked";
  index: number;
  onOpenOverview: () => void;
  onOpenAction: () => void;
}) {
  const unlocked = status === "unlocked";
  const pending = status === "pending";
  const toneClass =
    index % 3 === 1 ? "tone-alt" : index % 3 === 2 ? "tone-deep" : "";
  const extraCount = Math.max(0, project.stack.length - 3);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.035, 0.16) }}
      className={`project-card ${unlocked ? "is-unlocked" : ""}`}
    >
      <div className={`card-accent-bar ${toneClass}`} aria-hidden="true" />

      <div className="project-card-body">
        <div className="card-top-badges">
          <span className="cat-badge">{project.category}</span>
          <span className={`status-badge ${unlocked ? "is-unlocked" : pending ? "is-pending" : ""}`}>
            {unlocked ? (
              <>
                <LockOpen size={12} aria-hidden="true" />
                Unlocked
              </>
            ) : pending ? (
              <>
                <Clock size={12} aria-hidden="true" />
                Pending
              </>
            ) : (
              <>
                <Lock size={12} aria-hidden="true" />
                Locked
              </>
            )}
          </span>
        </div>

        <button type="button" className="card-title-btn" onClick={onOpenOverview}>
          <h3>{project.title}</h3>
          <p className="project-tagline">{project.tagline}</p>
        </button>

        <p className="project-desc">{project.description}</p>

        <div className="tag-row">
          {project.stack.slice(0, 3).map((tech) => (
            <span key={tech} className="tag-chip">
              {tech}
            </span>
          ))}
          {extraCount > 0 && <span className="tag-chip">+{extraCount}</span>}
        </div>

        <div className="card-stats-row">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <FileCode2 size={14} color="#2563eb" aria-hidden="true" />
            {project.files.length} files · .zip ready
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Star size={13} fill="#3b82f6" color="#3b82f6" aria-hidden="true" />
            {project.rating.toFixed(1)} · {project.level}
          </span>
        </div>

        <div className="card-footer-actions">
          <div className="price-block">
            {unlocked ? (
              <>
                <strong>Delivered</strong>
                <span>Full code ready</span>
              </>
            ) : pending ? (
              <>
                <strong>{formatPrice(project.priceUsd, project.priceInr, currency)}</strong>
                <span>Awaiting verification</span>
              </>
            ) : (
              <>
                <strong>{formatPrice(project.priceUsd, project.priceInr, currency)}</strong>
                <span>Pay via WhatsApp</span>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenOverview}>
              Preview
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAction}>
              {unlocked ? (
                <>
                  <FolderCheck size={14} aria-hidden="true" />
                  Open code
                </>
              ) : pending ? (
                "Enter code"
              ) : (
                <>
                  Buy
                  <ArrowRight size={14} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
