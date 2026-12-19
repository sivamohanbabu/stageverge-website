"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  CheckCircle2,
  CreditCard,
  Download,
  FolderOpen,
  Library,
  LockOpen,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from "@/lib/projects";
import { BrandLogo } from "@/components/BrandLogo";
import { HeroSection } from "@/components/HeroSection";
import { ProjectCard } from "@/components/ProjectCard";
import {
  ProjectWorkspaceModal,
  type UnlockRecord,
  type WorkspaceTab,
} from "@/components/ProjectWorkspaceModal";
import { LibraryDrawer } from "@/components/LibraryDrawer";
import { DatasetSection } from "@/components/DatasetSection";
import { FaqSection } from "@/components/FaqSection";

const UNLOCK_STORAGE_KEY = "stageverge_unlocked_projects_v2";

interface ToastItem {
  id: number;
  message: string;
}

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  "All projects": "All",
  "AI & ML": "AI & ML",
  "Web development": "Web dev",
  "Data & analytics": "Data",
  "Product design": "Design",
};

export default function HomePage() {
  const [category, setCategory] = useState<ProjectCategory>("All projects");
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "files">("featured");
  const [currency, setCurrency] = useState<"USD" | "INR">("INR");
  const [unlockMap, setUnlockMap] = useState<Record<string, UnlockRecord>>({});
  const [modalProject, setModalProject] = useState<ProjectItem | null>(null);
  const [modalTab, setModalTab] = useState<WorkspaceTab>("overview");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(UNLOCK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setUnlockMap(parsed as Record<string, UnlockRecord>);
        }
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  function notify(message: string) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }

  function unlockProject(record: UnlockRecord) {
    setUnlockMap((prev) => {
      const next = { ...prev, [record.projectId]: record };
      try {
        window.localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }

  function resetDemoLocks() {
    setUnlockMap({});
    try {
      window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      // ignore
    }
    notify("Unlocks reset. You can test the Razorpay flow again.");
  }

  const unlockedIds = useMemo(() => Object.keys(unlockMap), [unlockMap]);

  const totalFiles = useMemo(
    () => PROJECTS.reduce((acc, p) => acc + p.files.length, 0),
    [],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ProjectCategory, number> = {
      "All projects": PROJECTS.length,
      "AI & ML": 0,
      "Web development": 0,
      "Data & analytics": 0,
      "Product design": 0,
    };
    for (const p of PROJECTS) {
      counts[p.category] += 1;
    }
    return counts;
  }, []);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PROJECTS.filter((p) =>
      category === "All projects" ? true : p.category === category,
    )
      .filter((p) => (onlyUnlocked ? unlockedIds.includes(p.id) : true))
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.stack.some((t) => t.toLowerCase().includes(q)) ||
          p.files.some((f) => f.path.toLowerCase().includes(q))
        );
      });

    if (sortBy === "price-asc") return [...list].sort((a, b) => a.priceUsd - b.priceUsd);
    if (sortBy === "price-desc") return [...list].sort((a, b) => b.priceUsd - a.priceUsd);
    if (sortBy === "files") return [...list].sort((a, b) => b.files.length - a.files.length);
    return list;
  }, [category, onlyUnlocked, unlockedIds, query, sortBy]);

  const unlockedProjects = useMemo(
    () => PROJECTS.filter((p) => unlockedIds.includes(p.id)),
    [unlockedIds],
  );

  function openWorkspace(project: ProjectItem, tab: WorkspaceTab) {
    setModalProject(project);
    setModalTab(tab);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="page-shell">
        <header className="site-header">
          <div className="container header-inner">
            <a className="brand" href="#overview" aria-label="StageVerge home">
              <BrandLogo />
              <span className="brand-text">
                <strong>StageVerge</strong>
                <span>stageverge.com</span>
              </span>
            </a>

            <nav className="site-nav" aria-label="Primary">
              <a href="#how-it-works">How it works</a>
              <a href="#projects">Projects</a>
              <a href="#datasets">Datasets</a>
              <a href="#faq">FAQ</a>
            </nav>

            <div className="header-actions">
              <div className="currency-switch" role="group" aria-label="Currency selector">
                <button
                  type="button"
                  className={`currency-btn ${currency === "USD" ? "is-active" : ""}`}
                  onClick={() => setCurrency("USD")}
                >
                  USD
                </button>
                <button
                  type="button"
                  className={`currency-btn ${currency === "INR" ? "is-active" : ""}`}
                  onClick={() => setCurrency("INR")}
                >
                  INR
                </button>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setLibraryOpen(true)}
              >
                <Library size={15} aria-hidden="true" />
                My library
                <span className="count-pill">{unlockedIds.length}</span>
              </button>
            </div>
          </div>
        </header>

        <main>
          <HeroSection
            featuredProject={PROJECTS[0]}
            unlockedCount={unlockedIds.length}
            totalProjects={PROJECTS.length}
            totalFiles={totalFiles}
            onBrowseProjects={() => {
              document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
            }}
            onSelectCategory={(cat) => {
              setCategory(cat);
              setOnlyUnlocked(false);
              document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
            }}
            onInspectFeatured={() => openWorkspace(PROJECTS[0], "files")}
          />

          <section id="how-it-works" className="section section-tinted">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="section-kicker">Seamless workflow</span>
                  <h2>From preview to full project files</h2>
                  <p className="section-sub">
                    Every starter kit shows its real architecture up front, then unlocks instant file inspection and ZIP download after payment.
                  </p>
                </div>
              </div>

              <div className="steps-grid">
                {[
                  {
                    icon: FolderOpen,
                    title: "1. Preview the project structure",
                    copy: "Browse milestones, tech stack, architecture flow, full file tree, and preview lines before unlocking.",
                  },
                  {
                    icon: CreditCard,
                    title: "2. Pay securely with Razorpay",
                    copy: "Supports UPI, Cards, Netbanking, and Wallets in INR or USD with HMAC-SHA256 server verification (promo: STAGE20).",
                  },
                  {
                    icon: Download,
                    title: "3. Inspect code & export .zip",
                    copy: "Read syntax-highlighted files in the explorer, copy modules, download single files, or export the whole repository.",
                  },
                ].map(({ icon: Icon, title, copy }, idx) => (
                  <motion.article
                    key={title}
                    className="step-card"
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.35, delay: idx * 0.08 }}
                    whileHover={{ y: -3 }}
                  >
                    <div className="step-icon">
                      <Icon size={20} aria-hidden="true" />
                    </div>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          <section id="projects" className="section">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="section-kicker">Interactive catalog</span>
                  <h2>Projects &amp; starter source code</h2>
                  <p className="section-sub">
                    Filter by domain, search technologies or filenames, and click any card to inspect files or unlock the codebase.
                  </p>
                </div>
              </div>

              <div className="catalog-toolbar">
                <div className="toolbar-top-row">
                  <div className="search-controls">
                    <label className="search-box">
                      <Search size={16} aria-hidden="true" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by project name, React, Python, SQL, or filename..."
                      />
                      {query && (
                        <button
                          type="button"
                          className="search-clear-btn"
                          onClick={() => setQuery("")}
                          aria-label="Clear search"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </label>

                    <select
                      className="sort-select"
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(e.target.value as "featured" | "price-asc" | "price-desc" | "files")
                      }
                      aria-label="Sort projects"
                    >
                      <option value="featured">Sort: Featured</option>
                      <option value="price-asc">Price: Low → High</option>
                      <option value="price-desc">Price: High → Low</option>
                      <option value="files">Most files</option>
                    </select>
                  </div>
                </div>

                <div className="toolbar-bottom-row">
                  <div className="filter-pills" role="tablist" aria-label="Filter projects by category">
                    {CATEGORIES.map((cat) => {
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`filter-pill ${active ? "is-active" : ""}`}
                          onClick={() => setCategory(cat)}
                        >
                          <span>{CATEGORY_LABELS[cat]}</span>
                          <span className="pill-count">{categoryCounts[cat]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="toolbar-meta-right">
                    <button
                      type="button"
                      className={`unlocked-toggle ${onlyUnlocked ? "is-active" : ""}`}
                      aria-pressed={onlyUnlocked}
                      onClick={() => setOnlyUnlocked((prev) => !prev)}
                    >
                      <LockOpen size={14} aria-hidden="true" />
                      Unlocked ({unlockedIds.length})
                    </button>
                    <span>
                      Showing {filteredProjects.length} of {PROJECTS.length}
                    </span>
                  </div>
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="empty-state">
                  <strong style={{ color: "#0f2a5e", display: "block" }}>
                    No matching projects found
                  </strong>
                  <p style={{ marginTop: 8, fontSize: "0.9rem" }}>
                    Try clearing your search, turning off &ldquo;Unlocked&rdquo;, or choosing &ldquo;All&rdquo;.
                  </p>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    style={{ marginTop: 14 }}
                    onClick={() => {
                      setCategory("All projects");
                      setOnlyUnlocked(false);
                      setQuery("");
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <motion.div layout className="grid-3">
                  <AnimatePresence mode="popLayout">
                    {filteredProjects.map((project, idx) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        currency={currency}
                        unlocked={unlockedIds.includes(project.id)}
                        index={idx}
                        onOpenOverview={() => openWorkspace(project, "overview")}
                        onOpenFiles={() =>
                          openWorkspace(
                            project,
                            unlockedIds.includes(project.id) ? "files" : "checkout",
                          )
                        }
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>
          </section>

          <DatasetSection />

          <FaqSection />

          <section className="section" style={{ paddingTop: 12 }}>
            <div className="container">
              <div className="cta-panel">
                <div className="cta-ring" aria-hidden="true" />
                <div style={{ position: "relative" }}>
                  <h2>Ready to inspect your first unlocked repo?</h2>
                  <p>
                    Open any project workspace, run the demo payment flow, verify every file
                    in the built-in code viewer, and export a real `.zip` archive straight from your browser.
                  </p>
                </div>
                <div className="cta-actions">
                  <button
                    type="button"
                    className="btn btn-white"
                    onClick={() => openWorkspace(PROJECTS[0], unlockedIds.includes(PROJECTS[0].id) ? "files" : "checkout")}
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    {unlockedIds.includes(PROJECTS[0].id) ? "Open unlocked code" : "Pay with Razorpay"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost-white"
                    onClick={() => setLibraryOpen(true)}
                  >
                    <Library size={16} aria-hidden="true" />
                    Open my library
                  </button>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <div className="footer-brand">
              <BrandLogo compact />
              <div>
                <strong>StageVerge</strong>
                <p>stageverge.com · Animated Next.js White &amp; Blue Edition</p>
              </div>
            </div>
            <nav className="footer-nav" aria-label="Footer">
              <a href="#overview">Overview</a>
              <a href="#how-it-works">How it works</a>
              <a href="#projects">Projects</a>
              <a href="#datasets">Datasets</a>
              <a href="#faq">FAQ</a>
            </nav>
          </div>
        </footer>

        <ProjectWorkspaceModal
          project={modalProject}
          initialTab={modalTab}
          currency={currency}
          unlockRecord={modalProject ? unlockMap[modalProject.id] ?? null : null}
          onClose={() => setModalProject(null)}
          onUnlock={unlockProject}
          onNotify={notify}
        />

        <LibraryDrawer
          open={libraryOpen}
          unlockedProjects={unlockedProjects}
          unlockMap={unlockMap}
          onClose={() => setLibraryOpen(false)}
          onOpenProject={(project) => openWorkspace(project, "files")}
          onResetAll={resetDemoLocks}
          onNotify={notify}
        />

        <div className="toast-container" aria-live="polite" aria-atomic="true">
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                className="toast-pill"
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                transition={{ duration: 0.2 }}
              >
                <CheckCircle2 size={16} color="#93c0ff" aria-hidden="true" />
                <span>{toast.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
