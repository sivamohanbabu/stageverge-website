export type PaymentStatus = "pending" | "unlocked";

export interface OrderRecord {
  projectId: string;
  orderRef: string;
  status: PaymentStatus;
  amountLabel: string;
  currency: "INR" | "USD";
  promoApplied: boolean;
  buyerName: string;
  buyerContact: string;
  utrRef: string;
  createdAt: string;
  unlockedAt?: string;
}

/**
 * Public seller payment configuration (configured via environment variables).
 * Never hardcode private secrets here.
 */
export const WHATSAPP_CONFIG = {
  // Digits only with country code, e.g. "919492285292"
  number: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "919492285292").replace(/\D/g, ""),
  // Example: "stageverge@upi"
  upiId: (process.env.NEXT_PUBLIC_UPI_ID ?? "").trim(),
  payeeName: (process.env.NEXT_PUBLIC_PAYMENT_PAYEE_NAME ?? "StageVerge").trim(),
  // Optional backend verification API base (Cloudflare Worker / server)
  verifyApiBase: (process.env.NEXT_PUBLIC_DELIVERY_API_BASE ?? "").replace(/\/+$/, ""),
};

export function isWhatsAppConfigured(): boolean {
  return WHATSAPP_CONFIG.number.length >= 10;
}

export function generateOrderRef(projectId: string): string {
  const prefix = projectId
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 3)
    .toUpperCase();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SV-${prefix}-${suffix}`;
}

export function buildWhatsAppMessage(params: {
  orderRef: string;
  projectTitle: string;
  amountLabel: string;
  currency: "INR" | "USD";
  promoApplied: boolean;
  buyerName: string;
  buyerContact: string;
  utrRef: string;
}): string {
  const lines = [
    `Hello ${WHATSAPP_CONFIG.payeeName}, I have sent the payment for a StageVerge project.`,
    "",
    `Order Ref: ${params.orderRef}`,
    `Project: ${params.projectTitle}`,
    `Amount: ${params.amountLabel} (${params.currency})${params.promoApplied ? " [Promo STAGE20 applied]" : ""}`,
    params.buyerName ? `Name: ${params.buyerName}` : "",
    params.buyerContact ? `Email / Phone: ${params.buyerContact}` : "",
    params.utrRef ? `UPI / Payment Ref (UTR): ${params.utrRef}` : "UPI / Payment Ref (UTR): (Will share screenshot)",
    "",
    "Please verify payment receipt and send my Delivery Unlock Code (or private project ZIP/link) for stageverge.com. Thank you!",
  ];

  return lines.filter(Boolean).join("\n");
}

export function buildWhatsAppUrl(message: string): string {
  const encoded = encodeURIComponent(message);
  if (isWhatsAppConfigured()) {
    return `https://wa.me/${WHATSAPP_CONFIG.number}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Default one-way SHA-256 hashes of `projectId:TOKEN` for Stage 2 verification.
 * Only hashes are stored here — plaintext tokens are NEVER committed to Git.
 * Override anytime via NEXT_PUBLIC_UNLOCK_HASHES (JSON object).
 */
const DEFAULT_UNLOCK_HASHES: Record<string, string> = {
  "research-assistant": "f49b8829e43092ffa99a23aa0f34e4ced3673093fec138252783be4b4dbc4e1f",
  "maker-marketplace": "1fc20d1dc117fa6c81f395dacd2f45e7f57c7b4f7edb9b695a7238f282cda730",
  "support-insights": "f5875e35144479cc0f35a5ef5f6292448c0f4286a5ba76bf20525cdf395edbd1",
  "onboarding-flow": "717d087dc85566dae5b88c4264df273e6c1b942e98a48e2644f85816fb45d070",
  "campus-connect": "ece446b67304c75234ea0cd62005f4161c02744439ea66f1099ae94087c739a7",
  "finance-dashboard": "228979d11ffe23567a5210f30e24aefba836150202c4a535f687fa48ab81f80b",
};

/**
 * Verifies a seller-issued Delivery Unlock Token.
 *
 * - If NEXT_PUBLIC_DELIVERY_API_BASE is configured, verification happens strictly
 *   on the backend server (`POST /verify-code`).
 * - Otherwise, in static GitHub Pages mode, verifies against the SHA-256 hash map
 *   (`NEXT_PUBLIC_UNLOCK_HASHES` override or `DEFAULT_UNLOCK_HASHES`).
 *
 * Note: For maximum protection of paid commercial source code, send private ZIP
 * archives or repo invites directly on WhatsApp after confirming payment receipt.
 */
export async function verifyDeliveryCode(params: {
  projectId: string;
  orderRef: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  const normalizedCode = params.code.trim().toUpperCase();
  if (!normalizedCode) {
    return { ok: false, error: "Please enter the Delivery Unlock Code sent on WhatsApp." };
  }

  if (WHATSAPP_CONFIG.verifyApiBase) {
    try {
      const res = await fetch(`${WHATSAPP_CONFIG.verifyApiBase}/verify-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: params.projectId,
          orderRef: params.orderRef,
          code: normalizedCode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.verified) {
        return {
          ok: false,
          error: data.error || "Invalid or expired code. Please double-check the WhatsApp message.",
        };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Unable to reach verification server. Please try again." };
    }
  }

  // Static mode: compare SHA-256 hash against NEXT_PUBLIC_UNLOCK_HASHES override or built-in defaults
  const rawHashes = process.env.NEXT_PUBLIC_UNLOCK_HASHES ?? "";

  try {
    const hashMap = rawHashes
      ? (JSON.parse(rawHashes) as Record<string, string>)
      : DEFAULT_UNLOCK_HASHES;
    const expectedHash = (hashMap[params.projectId] ?? "").toLowerCase();
    if (!expectedHash) {
      return {
        ok: false,
        error: "No unlock token is configured for this project yet. Receive the files directly via WhatsApp.",
      };
    }

    const actualHash = await sha256Hex(`${params.projectId}:${normalizedCode}`);
    if (actualHash === expectedHash) {
      return { ok: true };
    }
    return {
      ok: false,
      error: "Incorrect unlock token. Please check the exact token sent after payment confirmation.",
    };
  } catch {
    return { ok: false, error: "Unlock hash configuration is invalid." };
  }
}
