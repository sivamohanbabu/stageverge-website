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
 * Verifies a seller-issued Delivery Unlock Code.
 *
 * - If NEXT_PUBLIC_DELIVERY_API_BASE is configured, verification happens strictly
 *   on the backend server (`POST /verify-code`).
 * - Otherwise, in static GitHub Pages mode, verifies against the configured
 *   SHA-256 hash map (`NEXT_PUBLIC_UNLOCK_HASHES`, JSON object mapping
 *   projectId -> sha256(code.toUpperCase())).
 *
 * Note: For true protection of commercial source code, send private download links
 * or ZIP archives directly on WhatsApp after confirming payment receipt.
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

  // Static mode: compare SHA-256 hash against NEXT_PUBLIC_UNLOCK_HASHES JSON if set
  const rawHashes = process.env.NEXT_PUBLIC_UNLOCK_HASHES ?? "";
  if (!rawHashes) {
    return {
      ok: false,
      error:
        "Delivery verification codes are not configured yet. Once the owner receives your WhatsApp payment, they will send your project ZIP/code directly on WhatsApp.",
    };
  }

  try {
    const hashMap = JSON.parse(rawHashes) as Record<string, string>;
    const expectedHash = (hashMap[params.projectId] ?? "").toLowerCase();
    if (!expectedHash) {
      return {
        ok: false,
        error: "No unlock hash is configured for this project yet. Receive the code directly via WhatsApp.",
      };
    }

    const actualHash = await sha256Hex(`${params.projectId}:${normalizedCode}`);
    if (actualHash === expectedHash) {
      return { ok: true };
    }
    return {
      ok: false,
      error: "Incorrect unlock code. Please check the exact code sent after payment confirmation.",
    };
  } catch {
    return { ok: false, error: "Unlock hash configuration is invalid." };
  }
}
