"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { DATASET_SOURCES } from "@/lib/projects";

export function DatasetSection() {
  return (
    <section id="datasets" className="section section-tinted">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="section-kicker">Open resources</span>
            <h2>Dataset sources</h2>
            <p className="section-sub">
              Trusted public repositories to pair with your unlocked StageVerge starter projects.
            </p>
          </div>
        </div>

        <div className="grid-3">
          {DATASET_SOURCES.map((source, idx) => (
            <motion.a
              key={source.name}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="dataset-card"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
            >
              <span className="dataset-icon">{source.initials}</span>
              <span className="dataset-kicker">{source.label}</span>
              <h3>{source.name}</h3>
              <p>{source.description}</p>
              <span className="dataset-link">
                Open source
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
}
