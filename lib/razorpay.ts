export interface RazorpayOrderResponse {
  orderId: string;
  amount: number; // smallest currency unit (paise for INR, cents for USD)
  currency: "INR" | "USD";
  keyId: string;
}

export interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayVerifyResponse {
  verified: boolean;
  paymentId: string;
  orderId: string;
  projectId: string;
  receipt?: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

export const RAZORPAY_API_BASE = (process.env.NEXT_PUBLIC_RAZORPAY_API_BASE ?? "").replace(/\/+$/, "");
export const RAZORPAY_PUBLIC_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";

export function isRazorpayLiveConfigured(): boolean {
  return Boolean(RAZORPAY_API_BASE);
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function createRazorpayOrder(params: {
  projectId: string;
  currency: "INR" | "USD";
  promoCode?: string;
}): Promise<RazorpayOrderResponse> {
  const res = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Unable to create Razorpay order.");
  }

  return res.json();
}

export async function verifyRazorpayPayment(params: {
  projectId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<RazorpayVerifyResponse> {
  const res = await fetch(`${RAZORPAY_API_BASE}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Payment signature verification failed.");
  }

  return res.json();
}

export async function openRazorpayCheckout(options: {
  order: RazorpayOrderResponse;
  projectTitle: string;
  customerEmail?: string;
  customerName?: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onDismiss: () => void;
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Could not load Razorpay Checkout script. Check your network connection.");
  }

  const keyId = options.order.keyId || RAZORPAY_PUBLIC_KEY_ID;
  if (!keyId) {
    throw new Error("Missing Razorpay Key ID.");
  }

  const rzp = new window.Razorpay({
    key: keyId,
    amount: options.order.amount,
    currency: options.order.currency,
    name: "StageVerge",
    description: `Unlock: ${options.projectTitle}`,
    order_id: options.order.orderId,
    prefill: {
      name: options.customerName || "",
      email: options.customerEmail || "",
    },
    notes: {
      site: "stageverge.com",
      project: options.projectTitle,
    },
    theme: {
      color: "#2563eb",
    },
    modal: {
      ondismiss: options.onDismiss,
    },
    handler: options.onSuccess,
  });

  rzp.on("payment.failed", (resp) => {
    options.onFailure(resp?.error?.description || "Payment was declined or canceled.");
  });

  rzp.open();
}
