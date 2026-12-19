/**
 * StageVerge Razorpay Backend — Zero-dependency Cloudflare Worker
 *
 * Routes:
 *   POST /orders   — Create a Razorpay order using trusted server-side pricing
 *   POST /verify   — Verify Razorpay Checkout HMAC-SHA256 signature
 *   POST /webhook  — Verify X-Razorpay-Signature for payment.captured webhooks
 *
 * Secrets (set with `wrangler secret put`):
 *   RAZORPAY_KEY_ID
 *   RAZORPAY_KEY_SECRET
 *   RAZORPAY_WEBHOOK_SECRET
 */

const PROJECT_PRICES = {
  "research-assistant": { title: "Build a local AI research assistant", USD: 29, INR: 2399 },
  "maker-marketplace": { title: "Launch a marketplace for makers", USD: 19, INR: 1599 },
  "support-insights": { title: "Turn support tickets into insights", USD: 24, INR: 1999 },
  "onboarding-flow": { title: "Design an onboarding flow that converts", USD: 15, INR: 1299 },
  "campus-connect": { title: "Create a campus community hub", USD: 25, INR: 2099 },
  "finance-dashboard": { title: "Build a personal finance dashboard", USD: 21, INR: 1749 },
};

const ALLOWED_ORIGINS = new Set([
  "https://stageverge.com",
  "https://www.stageverge.com",
  "http://localhost:3000",
]);

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://stageverge.com";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Razorpay-Signature",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(request),
    },
  });
}

function hexFromBytes(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha256Hex(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return hexFromBytes(new Uint8Array(sig));
}

async function handleCreateOrder(request, env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return jsonResponse({ error: "Razorpay keys are not configured on the server." }, 500, request);
  }

  const body = await request.json().catch(() => null);
  const projectId = body?.projectId;
  const currency = body?.currency === "USD" ? "USD" : "INR";
  const promoCode = typeof body?.promoCode === "string" ? body.promoCode.trim().toUpperCase() : "";

  const item = PROJECT_PRICES[projectId];
  if (!item) {
    return jsonResponse({ error: "Unknown projectId." }, 400, request);
  }

  const baseMajor = item[currency];
  const discountMajor = promoCode === "STAGE20" ? Math.round(baseMajor * 0.2) : 0;
  const finalMajor = Math.max(1, baseMajor - discountMajor);
  const amount = finalMajor * 100; // paise for INR, cents for USD
  const receipt = `sv_${projectId}_${Date.now()}`.slice(0, 40);

  const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      notes: {
        projectId,
        projectTitle: item.title,
        promoCode: promoCode === "STAGE20" ? "STAGE20" : "",
      },
    }),
  });

  const data = await rzpRes.json().catch(() => ({}));
  if (!rzpRes.ok) {
    return jsonResponse(
      { error: data?.error?.description || "Failed to create Razorpay order." },
      502,
      request,
    );
  }

  return jsonResponse(
    {
      orderId: data.id,
      amount: data.amount,
      currency: data.currency,
      keyId: env.RAZORPAY_KEY_ID,
    },
    200,
    request,
  );
}

async function handleVerify(request, env) {
  if (!env.RAZORPAY_KEY_SECRET) {
    return jsonResponse({ error: "RAZORPAY_KEY_SECRET is not configured." }, 500, request);
  }

  const body = await request.json().catch(() => null);
  const orderId = body?.orderId;
  const paymentId = body?.paymentId;
  const signature = body?.signature;
  const projectId = body?.projectId;

  if (!orderId || !paymentId || !signature || !PROJECT_PRICES[projectId]) {
    return jsonResponse({ error: "Missing required verification fields." }, 400, request);
  }

  const expected = await hmacSha256Hex(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`);
  if (!timingSafeEqual(expected, String(signature))) {
    return jsonResponse({ verified: false, error: "Invalid payment signature." }, 400, request);
  }

  return jsonResponse(
    {
      verified: true,
      orderId,
      paymentId,
      projectId,
      receipt: `rcpt_${paymentId}`,
    },
    200,
    request,
  );
}

async function handleWebhook(request, env) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    return jsonResponse({ error: "RAZORPAY_WEBHOOK_SECRET is not configured." }, 500, request);
  }

  const signature = request.headers.get("X-Razorpay-Signature") || "";
  const rawBody = await request.text();
  const expected = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody);

  if (!timingSafeEqual(expected, signature)) {
    return jsonResponse({ error: "Invalid webhook signature." }, 400, request);
  }

  const event = JSON.parse(rawBody);
  // Hook up durable database fulfillment (D1 / Supabase / KV) here for production
  return jsonResponse({ received: true, event: event.event }, 200, request);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({ ok: true, service: "stageverge-razorpay" }, 200, request);
    }

    if (request.method === "POST" && url.pathname === "/orders") {
      return handleCreateOrder(request, env);
    }

    if (request.method === "POST" && url.pathname === "/verify") {
      return handleVerify(request, env);
    }

    if (request.method === "POST" && url.pathname === "/webhook") {
      return handleWebhook(request, env);
    }

    return jsonResponse({ error: "Not found" }, 404, request);
  },
};
