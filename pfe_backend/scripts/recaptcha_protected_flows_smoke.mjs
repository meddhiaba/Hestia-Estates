import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const REPORT_PATH = path.join(ROOT, "RECAPTCHA_PROTECTED_FLOWS_SMOKE_REPORT.md");

const config = {
  frontendBase: process.env.FRONTEND_BASE || "http://localhost:3000",
  apiBase: process.env.API_BASE || "http://localhost:3001/api",
  mailhogBase: process.env.MAILHOG_BASE || "http://localhost:8025",
  adminEmail: process.env.SEED_ADMIN_EMAIL || "admin@hestia-estate.local",
  adminPassword: process.env.SEED_ADMIN_PASSWORD || "HestiaAdmin2026!",
};

const DEV_BYPASS_TOKEN = "dev-bypass";
const results = [];
const cleanup = {
  clientId: null,
  clientEmail: null,
};

class HttpSession {
  constructor() {
    this.cookies = new Map();
  }

  cookieHeader() {
    if (this.cookies.size === 0) return {};

    return {
      Cookie: Array.from(this.cookies.entries())
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    };
  }

  captureCookies(response) {
    let setCookies = [];

    if (typeof response.headers.getSetCookie === "function") {
      setCookies = response.headers.getSetCookie();
    } else {
      const rawSetCookie = response.headers.get("set-cookie");
      if (rawSetCookie) {
        setCookies = rawSetCookie.split(/,(?=\s*[^;=]+=[^;]+)/g);
      }
    }

    for (const item of setCookies) {
      const [pair] = String(item || "").split(";");
      const separatorIndex = pair.indexOf("=");
      if (separatorIndex <= 0) continue;

      const name = pair.slice(0, separatorIndex).trim();
      const value = pair.slice(separatorIndex + 1).trim();
      if (!value) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  async json(baseUrl, method, route, options = {}) {
    const response = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(options.json ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
        ...this.cookieHeader(),
      },
      body: options.json ? JSON.stringify(options.json) : undefined,
      redirect: "manual",
    });

    this.captureCookies(response);

    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { raw: text };
    }

    const expectedStatus = options.expectedStatus ?? null;
    const ok =
      expectedStatus === null
        ? response.status >= 200 && response.status < 300
        : response.status === expectedStatus;

    if (!ok) {
      throw new Error(
        `${method} ${route} returned ${response.status}: ${
          payload?.message || payload?.raw || response.statusText
        }`,
      );
    }

    if (payload?.success === false) {
      throw new Error(`${method} ${route} reported success=false: ${payload?.message || "Unknown error"}`);
    }

    return payload;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractVerificationCode(payload) {
  const direct = payload?.data?.verification_code_debug || payload?.verification_code_debug || null;
  return direct ? String(direct).trim() : null;
}

async function clearMailhogIfPossible() {
  try {
    await fetch(`${config.mailhogBase}/api/v1/messages`, { method: "DELETE" });
  } catch {
    // Best effort only.
  }
}

async function waitForMailhogCode(email, startedAt, timeoutMs = 20000) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const startedTime = startedAt instanceof Date ? startedAt.getTime() : Date.now();
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const response = await fetch(`${config.mailhogBase}/api/v2/messages`);
    if (response.ok) {
      const payload = await response.json();
      const items = Array.isArray(payload?.items) ? payload.items : [];

      for (const message of items) {
        const createdAt = new Date(message?.Created || message?.created || 0).getTime();
        if (createdAt + 1000 < startedTime) continue;

        const serialized = JSON.stringify(message).toLowerCase();
        if (!serialized.includes(normalizedEmail)) continue;

        const body =
          message?.Content?.Body ||
          message?.MIME?.Parts?.map((part) => part?.Body || "").join("\n") ||
          serialized;

        const match = String(body).match(/\b(\d{4,8})\b/);
        if (match) return match[1];
      }
    }

    await sleep(1000);
  }

  throw new Error(`Timed out while waiting for an OTP email for ${email}.`);
}

function readLatestBackendVerificationCode() {
  try {
    const output = execFileSync("docker", ["compose", "logs", "--tail", "120", "backend"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    const matches = Array.from(
      String(output || "").matchAll(/this is the verification code:\s*(\d{4,8})/gi),
    );

    if (matches.length === 0) return null;
    return String(matches[matches.length - 1][1] || "").trim() || null;
  } catch {
    return null;
  }
}

async function resolveVerificationCode(payload, email, startedAt) {
  const direct = extractVerificationCode(payload);
  if (direct) return direct;

  const fromLogs = readLatestBackendVerificationCode();
  if (fromLogs) return fromLogs;

  return waitForMailhogCode(email, startedAt);
}

async function retryCaptchaStart(run) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const message = String(error?.message || error);
      const match = message.match(/Please wait\s+(\d+)s/i);
      if (!match || attempt === 2) throw error;
      await sleep((Number(match[1]) + 1) * 1000);
    }
  }

  throw new Error("Exceeded retry attempts for captcha-protected flow.");
}

async function runStep(name, action) {
  const startedAt = Date.now();
  try {
    const detail = await action();
    results.push({
      name,
      status: "PASS",
      durationMs: Date.now() - startedAt,
      detail,
    });
  } catch (error) {
    results.push({
      name,
      status: "FAIL",
      durationMs: Date.now() - startedAt,
      detail: String(error?.message || error),
    });
    throw error;
  }
}

async function writeReport() {
  const passCount = results.filter((item) => item.status === "PASS").length;
  const failCount = results.filter((item) => item.status === "FAIL").length;

  const lines = [
    "# reCAPTCHA Protected Flows Smoke Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Environment",
    "",
    `- Frontend: ${config.frontendBase}`,
    `- Backend API: ${config.apiBase}`,
    `- MailHog: ${config.mailhogBase}`,
    "",
    "## Summary",
    "",
    `- Result: ${failCount === 0 ? "PASS" : "FAIL"}`,
    `- Passed steps: ${passCount}`,
    `- Failed steps: ${failCount}`,
    "",
    "## Steps",
    "",
    ...results.map((item) => {
      const seconds = (item.durationMs / 1000).toFixed(1);
      return `- [${item.status}] ${item.name} (${seconds}s): ${item.detail}`;
    }),
    "",
  ];

  await fs.writeFile(REPORT_PATH, `${lines.join("\n")}\n`, "utf8");
}

async function cleanupTemporaryRecords(adminSession) {
  if (!cleanup.clientId || !adminSession) return;

  try {
    await adminSession.json(config.apiBase, "DELETE", `/clients/${cleanup.clientId}`);
  } catch {
    // Best effort only.
  }
}

async function main() {
  await clearMailhogIfPossible();

  const clientSession = new HttpSession();
  const adminSession = new HttpSession();
  const stamp = Date.now();
  const clientEmail = `recaptcha.smoke.${stamp}@example.com`;
  const clientPassword = "RecaptchaPass123!";
  const resetPassword = "RecaptchaPass456!";
  let registerStart = null;
  let registerStartedAt = null;
  cleanup.clientEmail = clientEmail;

  await runStep("Client registration start", async () => {
    registerStartedAt = new Date();
    registerStart = await clientSession.json(config.apiBase, "POST", "/auth/register", {
      json: {
        first_name: "Recaptcha",
        last_name: "Smoke",
        email: clientEmail,
        phone: "+21620111222",
        password: clientPassword,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    if (!registerStart?.data?.verification_required) {
      throw new Error("Registration start did not request email verification.");
    }

    return `Verification request accepted for ${clientEmail}.`;
  });

  await runStep("Client registration confirm", async () => {
    if (!registerStart || !registerStartedAt) {
      throw new Error("Registration confirmation is missing the first-step state.");
    }

    const verificationCode = await resolveVerificationCode(registerStart, clientEmail, registerStartedAt);
    const registerFinish = await clientSession.json(config.apiBase, "POST", "/auth/register", {
      expectedStatus: 201,
      json: {
        first_name: "Recaptcha",
        last_name: "Smoke",
        email: clientEmail,
        phone: "+21620111222",
        password: clientPassword,
        verification_code: verificationCode,
      },
    });

    cleanup.clientId = registerFinish?.data?.client?.id || registerFinish?.data?.id || null;
    await clientSession.json(config.apiBase, "GET", "/auth/me");

    return `Temporary client account created and authenticated as ${clientEmail}.`;
  });

  await runStep("Frontend booking bridge", async () => {
    const properties = await clientSession.json(config.apiBase, "GET", "/properties?limit=1");
    const propertyId = properties?.data?.[0]?.id;
    if (!propertyId) {
      throw new Error("No property was available for the booking bridge check.");
    }

    const response = await clientSession.json(config.frontendBase, "POST", "/api/rdv/start", {
      json: {
        propertyId,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    if (!response?.ok || !String(response?.deepLink || "").includes("t.me/")) {
      throw new Error("The booking bridge did not return a valid Telegram deep link.");
    }

    return `Booking bridge returned a Telegram deep link for property ${propertyId}.`;
  });

  await runStep("Client login flow", async () => {
    await clientSession.json(config.apiBase, "POST", "/auth/logout");

    const startedAt = new Date();
    const loginStart = await retryCaptchaStart(() =>
      clientSession.json(config.apiBase, "POST", "/auth/login", {
        json: {
          email: clientEmail,
          password: clientPassword,
          recaptchaToken: DEV_BYPASS_TOKEN,
        },
      }),
    );

    if (!loginStart?.data?.verification_required) {
      throw new Error("Client login did not enter verification mode.");
    }

    const verificationCode = await resolveVerificationCode(loginStart, clientEmail, startedAt);
    await clientSession.json(config.apiBase, "POST", "/auth/login", {
      json: {
        email: clientEmail,
        password: clientPassword,
        verification_code: verificationCode,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    await clientSession.json(config.apiBase, "GET", "/auth/me");
    return `Client login completed with email verification for ${clientEmail}.`;
  });

  await runStep("Client password reset flow", async () => {
    const startedAt = new Date();
    await retryCaptchaStart(() =>
      clientSession.json(config.apiBase, "POST", "/auth/password-reset/request", {
        json: {
          email: clientEmail,
          recaptchaToken: DEV_BYPASS_TOKEN,
        },
      }),
    );

    const resetCode = await resolveVerificationCode({}, clientEmail, startedAt);
    await clientSession.json(config.apiBase, "POST", "/auth/password-reset/confirm", {
      json: {
        email: clientEmail,
        verification_code: resetCode,
        new_password: resetPassword,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    await clientSession.json(config.apiBase, "POST", "/auth/logout");

    const reloginStartedAt = new Date();
    const reloginStart = await retryCaptchaStart(() =>
      clientSession.json(config.apiBase, "POST", "/auth/login", {
        json: {
          email: clientEmail,
          password: resetPassword,
          recaptchaToken: DEV_BYPASS_TOKEN,
        },
      }),
    );

    const verificationCode = await resolveVerificationCode(reloginStart, clientEmail, reloginStartedAt);
    await clientSession.json(config.apiBase, "POST", "/auth/login", {
      json: {
        email: clientEmail,
        password: resetPassword,
        verification_code: verificationCode,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    await clientSession.json(config.apiBase, "GET", "/auth/me");
    return `Password reset request, confirm, and relogin all succeeded for ${clientEmail}.`;
  });

  await runStep("Staff login flow", async () => {
    await adminSession.json(config.apiBase, "POST", "/staff/auth/login", {
      json: {
        email: config.adminEmail,
        password: config.adminPassword,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });

    const me = await adminSession.json(config.apiBase, "GET", "/staff/auth/me");
    if (me?.data?.role !== "ADMIN") {
      throw new Error("Staff login did not return an admin session.");
    }

    return `Admin login succeeded for ${config.adminEmail}.`;
  });

  await cleanupTemporaryRecords(adminSession);
  await writeReport();

  console.log(JSON.stringify({
    report: path.relative(ROOT, REPORT_PATH),
    passed: results.filter((item) => item.status === "PASS").length,
    failed: results.filter((item) => item.status === "FAIL").length,
    results,
  }, null, 2));
}

main().catch(async (error) => {
  try {
    const adminSession = new HttpSession();
    await adminSession.json(config.apiBase, "POST", "/staff/auth/login", {
      json: {
        email: config.adminEmail,
        password: config.adminPassword,
        recaptchaToken: DEV_BYPASS_TOKEN,
      },
    });
    await cleanupTemporaryRecords(adminSession);
  } catch {
    // Best effort only.
  }

  await writeReport().catch(() => {});
  console.error(error);
  process.exitCode = 1;
});
