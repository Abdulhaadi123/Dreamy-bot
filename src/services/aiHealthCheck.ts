import fs from "fs";
import os from "os";
import path from "path";
import cron from "node-cron";
import axios from "axios";

import { sendHealthAlertEmail } from "../lib/email";

const AI_API_URL = process.env.AI_API_URL;
const RECIPIENTS = (process.env.HEALTH_CHECK_EMAILS || "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

const HEALTH_CHECK_TIMEOUT_MS = 120000; // 2 minutes
const CONSECUTIVE_FAILURES_BEFORE_ALERT = 2;
const THROTTLE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
const MAX_EMAILS_PER_WINDOW = 2;
const THROTTLE_FILE = path.join(os.tmpdir(), "dreamybot-health-throttle.json");

const HEALTH_CHECK_PAYLOAD = {
  user_id: "health-check-bot",
  user_type: "free",
  chat_mode: "general",
  feature: "general_chat",
  last_messages: [],
  model: "",
  temperature: 0.7,
  system_prompt: "You are a helpful assistant.",
  user_prompt: "Say OK.",
  name: "Health Check",
  gender: "",
};

let consecutiveFailures = 0;

// --- Throttle persistence ---

function readThrottleFile(): number[] {
  try {
    const raw = fs.readFileSync(THROTTLE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeThrottleFile(times: number[]): void {
  try {
    fs.writeFileSync(THROTTLE_FILE, JSON.stringify(times));
  } catch {
    // non-critical
  }
}

// --- Payload helpers ---

function parseEmbeddedError(errorField: any): any | null {
  if (!errorField) return null;
  if (typeof errorField === "object") return errorField;
  if (typeof errorField === "string") {
    try {
      const parsed = JSON.parse(errorField);
      return parsed?.error ?? parsed;
    } catch {
      return { message: errorField };
    }
  }
  return null;
}

function classifyPayload(payload: any): string {
  if (!payload) return "";
  const str = JSON.stringify(payload).toLowerCase();
  if (
    str.includes("user not found") ||
    str.includes('"code":401') ||
    str.includes('"status":401')
  ) {
    return "CRITICAL: Invalid or Expired API Key — provider returned 'User not found'.";
  }
  if (
    str.includes("insufficient_quota") ||
    str.includes("credits") ||
    str.includes('"code":402')
  ) {
    return "CRITICAL: Insufficient Credits or Plan Expired.";
  }
  if (str.includes("rate_limit") || str.includes('"code":429')) {
    return "WARNING: Rate Limit Exceeded on provider side.";
  }
  if (str.includes("model_not_found") || str.includes("no endpoints")) {
    return "WARNING: Model unavailable or not found on provider.";
  }
  return "";
}

function generateCurlCommand(): string {
  return (
    `curl --location '${AI_API_URL}/chat/generate' \\\n` +
    `--header 'accept: application/json' \\\n` +
    `--header 'Content-Type: application/json' \\\n` +
    `--data '${JSON.stringify(HEALTH_CHECK_PAYLOAD, null, 2)}'`
  );
}

// --- Custom error to carry response payload through ---

class HealthCheckError extends Error {
  constructor(
    message: string,
    public readonly responsePayload: any,
    public readonly embeddedError: any
  ) {
    super(message);
    this.name = "HealthCheckError";
  }
}

// --- Health check ---

async function performAIServerHealthCheck() {
  console.log(`[HealthCheck] Running AI health check...`);
  const startTime = Date.now();

  try {
    const response = await axios.post(
      `${AI_API_URL}/chat/generate`,
      HEALTH_CHECK_PAYLOAD,
      {
        timeout: HEALTH_CHECK_TIMEOUT_MS,
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
        },
      }
    );

    if (response.status !== 200) {
      throw new HealthCheckError(
        `HTTP Error: Server returned status ${response.status}`,
        response.data,
        null
      );
    }

    // Check internal status code in payload
    if (response.data?.statusCode !== 200) {
      const embedded = parseEmbeddedError(response.data?.data?.error);
      throw new HealthCheckError(
        `AI Logic Error: Internal statusCode is ${response.data?.statusCode ?? "missing"} (Expected 200). Message: '${response.data?.message ?? "N/A"}'`,
        response.data,
        embedded
      );
    }

    // Check for embedded error in data.error (streaming failure case)
    const embedded = parseEmbeddedError(response.data?.data?.error);
    if (embedded) {
      throw new HealthCheckError(
        `Streaming Error: Response payload contains an embedded error despite 200 status. Error: '${embedded?.message ?? JSON.stringify(embedded)}'`,
        response.data,
        embedded
      );
    }

    // Check response content exists
    const aiContent = response.data?.data?.response;
    if (typeof aiContent !== "string" || aiContent.trim() === "") {
      throw new HealthCheckError(
        "Content Error: 'data.data.response' is missing, not a string, or empty.",
        response.data,
        null
      );
    }

    consecutiveFailures = 0;
    console.log(
      `[HealthCheck] AI server responded successfully in ${Date.now() - startTime}ms`
    );
  } catch (error: any) {
    consecutiveFailures++;
    console.error(
      `[HealthCheck] AI server health check failed (${consecutiveFailures} consecutive):`,
      error.message
    );

    if (consecutiveFailures >= CONSECUTIVE_FAILURES_BEFORE_ALERT) {
      await handleAlert(error);
    }
  }
}

// --- Alert handler ---

async function handleAlert(error: any) {
  const now = Date.now();

  const lastSentTimes = readThrottleFile();

  while (
    lastSentTimes.length > 0 &&
    lastSentTimes[0] < now - THROTTLE_WINDOW_MS
  ) {
    lastSentTimes.shift();
  }

  if (lastSentTimes.length >= MAX_EMAILS_PER_WINDOW) {
    return console.warn(
      `[HealthCheck] Alert throttled. Already sent ${MAX_EMAILS_PER_WINDOW} emails in the last 30 minutes.`
    );
  }

  if (RECIPIENTS.length === 0) {
    return console.error(
      `[HealthCheck] No recipients defined in HEALTH_CHECK_EMAILS`
    );
  }

  let errorDetails = "";

  if (error instanceof HealthCheckError) {
    const rootCause =
      classifyPayload(error.responsePayload) ||
      classifyPayload(error.embeddedError);

    if (rootCause) {
      errorDetails += `[ROOT CAUSE SUGGESTION]: ${rootCause}\n\n`;
    }

    errorDetails += `--- ERROR MESSAGE ---\n${error.message}\n`;
    errorDetails += `\n--- CONSECUTIVE FAILURES ---\n${consecutiveFailures} consecutive failure(s) before this alert.\n`;

    if (error.responsePayload) {
      errorDetails += `\n--- FULL RESPONSE PAYLOAD ---\n`;
      errorDetails += JSON.stringify(error.responsePayload, null, 2);
    }

    if (error.embeddedError) {
      errorDetails += `\n\n--- EMBEDDED / STREAMING ERROR ---\n`;
      errorDetails += JSON.stringify(error.embeddedError, null, 2);
    }
  } else if (error.response) {
    // Axios HTTP error (non-2xx from AI server itself)
    const data = error.response.data;
    const status = error.response.status;
    const fullDataStr = JSON.stringify(data).toLowerCase();

    let potentialRootCause = "";
    if (
      status === 401 ||
      fullDataStr.includes("api_key") ||
      fullDataStr.includes("unauthorized") ||
      fullDataStr.includes("user not found")
    ) {
      potentialRootCause =
        "CRITICAL: Invalid or Expired API Key (OpenRouter/Provider).";
    } else if (
      status === 402 ||
      fullDataStr.includes("insufficient_quota") ||
      fullDataStr.includes("credits")
    ) {
      potentialRootCause = "CRITICAL: Insufficient Credits or Plan Expired.";
    } else if (status === 429 || fullDataStr.includes("rate_limit")) {
      potentialRootCause = "WARNING: Rate Limit Exceeded.";
    } else if (status === 504 || status === 502) {
      potentialRootCause = "INFRA: AI Gateway/Nginx Timeout or Process Down.";
    }

    if (potentialRootCause) {
      errorDetails += `[ROOT CAUSE SUGGESTION]: ${potentialRootCause}\n\n`;
    }

    errorDetails += `--- HTTP ERROR ---\nStatus Code: ${status}\n`;
    errorDetails += `\n--- CONSECUTIVE FAILURES ---\n${consecutiveFailures} consecutive failure(s) before this alert.\n`;

    if (data && typeof data === "object") {
      errorDetails += `\n--- AI SERVER JSON RESPONSE ---\n`;
      errorDetails += `Internal Message: ${data.message ?? "N/A"}\n`;
      errorDetails += `Internal StatusCode: ${data.statusCode ?? "N/A"}\n`;
      errorDetails += `\n--- FULL RESPONSE PAYLOAD ---\n`;
      errorDetails += JSON.stringify(data, null, 2);

      const embeddedErrorRaw = data?.data?.error;
      if (embeddedErrorRaw) {
        const parsed = parseEmbeddedError(embeddedErrorRaw);
        errorDetails += `\n\n--- EMBEDDED / STREAMING ERROR ---\n`;
        errorDetails += JSON.stringify(parsed, null, 2);

        const embeddedRootCause = classifyPayload(parsed);
        if (embeddedRootCause) {
          errorDetails += `\n[ROOT CAUSE FROM EMBEDDED ERROR]: ${embeddedRootCause}`;
        }
      }
    } else {
      errorDetails += `\n--- RAW RESPONSE BODY ---\n`;
      errorDetails += typeof data === "string" ? data : JSON.stringify(data);
    }
  } else if (error.request) {
    errorDetails = `--- NETWORK ERROR (No Response) ---\n`;
    errorDetails += `The request was made but no response was received within ${HEALTH_CHECK_TIMEOUT_MS / 1000}s.\n`;
    errorDetails += `Error Message: ${error.message}\n`;
    errorDetails += `\n--- CONSECUTIVE FAILURES ---\n${consecutiveFailures} consecutive failure(s) before this alert.`;
  } else {
    errorDetails = `--- CONFIG/UNKNOWN ERROR ---\n${error.message}\n`;
    errorDetails += `\n--- CONSECUTIVE FAILURES ---\n${consecutiveFailures} consecutive failure(s) before this alert.`;
  }

  const curlCommand = generateCurlCommand();
  const stackTrace = error.stack;

  try {
    await sendHealthAlertEmail(
      RECIPIENTS,
      errorDetails,
      curlCommand,
      stackTrace
    );

    lastSentTimes.push(now);
    writeThrottleFile(lastSentTimes);

    console.log(`[HealthCheck] Alert email sent to: ${RECIPIENTS.join(", ")}`);
  } catch (emailError) {
    console.error(`[HealthCheck] Failed to send alert email:`, emailError);
  }
}

// --- Cron ---

export function startAIHealthCheckCron() {
  if (!AI_API_URL) {
    return console.error(
      "[HealthCheck] AI_API_URL not defined, cron job not started."
    );
  }

  cron.schedule("*/10 * * * *", performAIServerHealthCheck);

  console.log(
    "[HealthCheck] AI health check cron job scheduled (every 10 minutes)"
  );
}
