import { PROJECTS, type ProjectItem } from "./projects";
import { discountedInr, discountedUsd } from "./salesPlaybook";
import { generateOrderRef } from "./whatsapp";

export interface AgentRecommendation {
  project: ProjectItem;
  reason: string;
  regularInr: number;
  discountInr: number;
  regularUsd: number;
  discountUsd: number;
}

export interface AgentDealQuote {
  orderRef: string;
  project: ProjectItem;
  promoCode: string;
  regularInr: number;
  savingsInr: number;
  finalInr: number;
  regularUsd: number;
  savingsUsd: number;
  finalUsd: number;
}

export function isSalesIntentQuery(query: string): boolean {
  return /\b(buy|purchase|order|get a project|want a project|need a project|project for sale|help me choose|find a project|pick a project|recommend|suggest|best project|deal|offer|quote|book|select a project)\b/i.test(
    query,
  );
}

/**
 * Matches a specific project mentioned by title, slug, id, or distinctive keyword.
 */
export function findProjectInQuery(query: string): ProjectItem | null {
  const q = query.toLowerCase();
  const matchers: [string, RegExp][] = [
    ["research-assistant", /\b(research assistant|local ai|rag project|ollama project|ai assistant)\b/],
    ["maker-marketplace", /\b(maker marketplace|marketplace|storefront|ecommerce|e-commerce|shop)\b/],
    ["support-insights", /\b(support ticket|ticket|sla|analytics pipeline|pandas|sql project)\b/],
    ["onboarding-flow", /\b(onboarding|conversion|stepper|ux kit|funnel)\b/],
    ["campus-connect", /\b(campus|community hub|event hub|rsvp|college event)\b/],
    ["finance-dashboard", /\b(finance|budget|expense|cashflow|money dashboard)\b/],
  ];

  for (const [id, re] of matchers) {
    if (re.test(q)) {
      return PROJECTS.find((p) => p.id === id) ?? null;
    }
  }

  return PROJECTS.find((p) => q.includes(p.title.toLowerCase()) || q.includes(p.id)) ?? null;
}

/**
 * Agentic ranking engine that scores all StageVerge projects against buyer goal,
 * experience level, and optional INR/USD budget.
 */
export function recommendProjects(query: string, limit = 2): AgentRecommendation[] {
  const q = query.toLowerCase();
  const wantsAi = /\b(ai|ml|llm|rag|chatbot|agent|ollama|machine learning)\b/.test(q);
  const wantsWeb = /\b(web|react|next|frontend|full ?stack|marketplace|campus|website|app)\b/.test(q);
  const wantsData = /\b(data|analytics|python|pandas|sql|dashboard|finance|ticket|sla)\b/.test(q);
  const wantsDesign = /\b(design|ux|ui|figma|onboarding|product)\b/.test(q);
  const wantsBeginner = /\b(beginner|easy|simple|fresher|starter|first)\b/.test(q);
  const wantsCareer = /\b(final year|resume|interview|placement|portfolio|capstone)\b/.test(q);

  const budgetMatch = q.match(/(?:under|below|max|within|budget)\s*(?:₹|rs\.?|inr|\$)?\s*(\d{3,5})/);
  const maxInr = budgetMatch ? Number(budgetMatch[1]) : null;

  const scored = PROJECTS.map((p) => {
    let score = 10;
    const reasons: string[] = [];
    const finalInr = discountedInr(p.priceInr);

    if (wantsAi && p.category === "AI & ML") {
      score += 50;
      reasons.push("Matches your AI & ML goal");
    }
    if (wantsWeb && p.category === "Web development") {
      score += 45;
      reasons.push("Strong web development build");
    }
    if (wantsData && p.category === "Data & analytics") {
      score += 45;
      reasons.push("Practical data & analytics stack");
    }
    if (wantsDesign && p.category === "Product design") {
      score += 45;
      reasons.push("Focused on UI/UX conversion");
    }
    if (wantsBeginner && p.level === "Beginner") {
      score += 28;
      reasons.push("Beginner-friendly scope");
    }
    if (wantsCareer && (p.id === "research-assistant" || p.id === "support-insights" || p.id === "campus-connect")) {
      score += 24;
      reasons.push("High interview & resume impact");
    }
    if (maxInr !== null && finalInr <= maxInr) {
      score += 20;
      reasons.push(`Fits under ₹${maxInr} with STAGE20`);
    } else if (maxInr !== null && finalInr > maxInr) {
      score -= 30;
    }

    // Small tie-breaker favoring flagship & highest rating
    score += p.rating * 2 + (p.id === "research-assistant" ? 4 : 0);

    return {
      project: p,
      score,
      reason: reasons[0] ?? `${p.level} · ${p.files.length} files · ${p.duration}`,
      regularInr: p.priceInr,
      discountInr: finalInr,
      regularUsd: p.priceUsd,
      discountUsd: discountedUsd(p.priceUsd),
    };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ score: _score, ...rec }) => rec);
}

/**
 * Generates a structured quote with Order Ref ID and STAGE20 savings.
 */
export function buildAgentDealQuote(project: ProjectItem): AgentDealQuote {
  const finalInr = discountedInr(project.priceInr);
  const finalUsd = discountedUsd(project.priceUsd);
  return {
    orderRef: generateOrderRef(project.id),
    project,
    promoCode: "STAGE20",
    regularInr: project.priceInr,
    savingsInr: project.priceInr - finalInr,
    finalInr,
    regularUsd: project.priceUsd,
    savingsUsd: project.priceUsd - finalUsd,
    finalUsd,
  };
}
