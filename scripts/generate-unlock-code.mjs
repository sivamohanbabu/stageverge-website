import crypto from "node:crypto";

const [, , projectId, rawCode] = process.argv;

if (!projectId) {
  console.log("Usage: node scripts/generate-unlock-code.mjs <projectId> [CUSTOM_CODE]");
  console.log("Example: node scripts/generate-unlock-code.mjs research-assistant SV-AI-2026");
  process.exit(1);
}

const code = (rawCode || `SV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`)
  .trim()
  .toUpperCase();

const hash = crypto
  .createHash("sha256")
  .update(`${projectId}:${code}`)
  .digest("hex");

console.log("\n=== StageVerge Delivery Unlock Code ===");
console.log(`Project ID : ${projectId}`);
console.log(`Send on WA : ${code}   (share ONLY after confirming payment!)`);
console.log(`Hash (env) : "${projectId}": "${hash}"`);
console.log("\nPut the hash (NOT the code) into NEXT_PUBLIC_UNLOCK_HASHES JSON.\n");
