import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const REPORT_PATH = path.join(ROOT, "TECHNICAL_SOUTENANCE_TEST_REPORT.md");

const config = {
  frontendBase: process.env.FRONTEND_BASE || "http://localhost:3000",
  backendBase: process.env.BACKEND_BASE || "http://localhost:3001",
  apiBase: process.env.API_BASE || "http://localhost:3001/api",
  aiServerBase: process.env.AI_SERVER_BASE || "http://localhost:8010",
  aiIntentBase: process.env.AI_INTENT_BASE || "http://localhost:8001",
  mailhogBase: process.env.MAILHOG_BASE || "http://localhost:8025",
  backofficeBase: process.env.BACKOFFICE_BASE || "http://localhost:3001/backoffice",
  env: await readDotEnv(path.join(ROOT, ".env")),
};

const seededAccounts = {
  admin: {
    email: config.env.SEED_ADMIN_EMAIL || "admin@hestia-estate.local",
    password: config.env.SEED_ADMIN_PASSWORD || config.env.admin_password || "Admin1234!",
  },
  agent: { email: "mohamedharbaoui.hestiaestates@gmail.com", password: "Agent1234!" },
  client: { email: "contact.hestiaestates@gmail.com", password: "Client1234!" },
};

const sessions = {};

const results = [];
const cleanup = {
  propertyId: null,
  clientId: null,
  agentId: null,
  appointmentId: null,
  tempClientEmail: null,
  tempClientPassword: null,
  tempClientNewPassword: null,
};

const DEV_CAPTCHA_TOKEN = "dev-bypass";

let context = {
  property: null,
  propertyIds: [],
  agent: null,
  agentIds: [],
  clientIds: [],
  appointment: null,
};

async function main() {
  sessions.anonymous = new HttpSession(config.apiBase);
  sessions.admin = new HttpSession(config.apiBase);
  sessions.agent = new HttpSession(config.apiBase);
  sessions.seededClient = new HttpSession(config.apiBase);
  sessions.tempClient = new HttpSession(config.apiBase);

  await clearMailhogIfPossible();

  await runScenario("Critical", "Backend health and docs", async () => {
    await expectJson(`${config.backendBase}/`, { status: 200 });
    await expectJson(`${config.apiBase}`, { status: 200 });
    await expectJson(`${config.apiBase}/health`, { status: 200 });
    await expectText(`${config.backendBase}/api-docs`, { status: 200, includes: "Swagger UI" });
    await expectJson(`${config.backendBase}/api-docs.json`, { status: 200 });
    return "Backend root, API root, health, Swagger HTML, and OpenAPI JSON all responded successfully.";
  });

  await runScenario("Critical", "Public frontend routes", async () => {
    const publicPages = [
      "/",
      "/properties",
      "/agents",
      "/about",
      "/services",
      "/contact",
      "/ai-advisor",
      "/help-desk",
      "/compare",
      "/privacy-policy",
      "/terms",
      "/telegram-consent-details",
      "/auth/login",
      "/auth/register",
      "/auth/forgot-password",
      "/auth/reset-password",
      "/auth/staff-login",
    ];

    for (const page of publicPages) {
      await expectText(`${config.frontendBase}${page}`, { status: 200 });
    }

    return `Validated ${publicPages.length} public-facing pages on the active frontend stack.`;
  });

  await runScenario("Critical", "Public catalog, agent, and media content", async () => {
    const properties = await sessions.anonymous.json("GET", "/properties?limit=5");
    const propertyRows = Array.isArray(properties?.data) ? properties.data : [];
    if (propertyRows.length < 2) {
      throw new Error("Expected at least two public properties from /api/properties.");
    }

    const agents = await sessions.anonymous.json("GET", "/agents?limit=5");
    const agentRows = Array.isArray(agents?.data) ? agents.data : [];
    if (agentRows.length < 1) {
      throw new Error("Expected at least one public agent from /api/agents.");
    }

    context.property = propertyRows[0];
    context.propertyIds = propertyRows.map((row) => row.id).filter(Boolean);
    context.agent = agentRows[0];
    context.agentIds = agentRows.map((row) => row.id).filter(Boolean);

    await sessions.anonymous.json("GET", `/properties/price-range`);
    await sessions.anonymous.json("GET", `/properties/${context.property.id}`);
    await sessions.anonymous.json("GET", `/properties/${context.property.id}/similar`);
    await sessions.anonymous.json("GET", `/agents/${context.agent.id}`);

    await expectText(`${config.frontendBase}/properties/${context.property.id}`, { status: 200 });
    await expectText(`${config.frontendBase}/agents/${context.agent.id}`, { status: 200 });
    await expectText(
      `${config.frontendBase}/compare?ids=${encodeURIComponent(context.propertyIds.slice(0, 2).join(","))}`,
      { status: 200 }
    );

    await expectBinary(`${config.backendBase}/uploads/properties/seed-assets/360/living_room_360.png`, 200);
    await expectBinary(`${config.backendBase}/uploads/properties/seed-assets/models/base.glb`, 200);

    return `Loaded seeded property ${context.property.id}, agent ${context.agent.id}, compare page, price range, similar listings, and 360/3D media assets.`;
  });

  await runScenario("Critical", "AI services and recommendation chat", async () => {
    await expectJson(`${config.aiServerBase}/health`, { status: 200 });
    await expectJson(`${config.aiIntentBase}/health`, { status: 200 });

    const prompts = [
      "i wanna rent a house in ariana around 2000dt",
      "bonjour, je cherche un appart a louer a la marsa max 1000dt",
    ];

    const summaries = [];
    for (const prompt of prompts) {
      const response = await sessions.anonymous.json("POST", "/recommendations/chat", {
        json: { message: prompt, history: [] },
      });
      const mode = response?.data?.mode || response?.data?.type || "unknown";
      const itemCount = Array.isArray(response?.data?.items) ? response.data.items.length : 0;
      summaries.push(`"${prompt}" -> mode=${mode}, items=${itemCount}`);
    }

    return summaries.join(" | ");
  });

  await runScenario("Critical", "Client registration, OTP login, profile, change-password, and reset-password", async () => {
    const stamp = Date.now();
    const tempEmail = `auto.soutenance.${stamp}@example.com`;
    const tempPassword = "TempPass123!";
    const tempNewPassword = "TempPass456!";
    const tempResetPassword = "TempPass789!";
    cleanup.tempClientEmail = tempEmail;
    cleanup.tempClientPassword = tempPassword;
    cleanup.tempClientNewPassword = tempResetPassword;

    const registerStartedAt = new Date();
    const registerStart = await sessions.tempClient.json("POST", "/auth/register", {
      json: {
        first_name: "Auto",
        last_name: "Soutenance",
        email: tempEmail,
        phone: "+21620123456",
        password: tempPassword,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    if (!registerStart?.success) {
      throw new Error("Client register first step did not return success.");
    }

    const registerCode = await resolveVerificationCode(registerStart, tempEmail, registerStartedAt);
    const registerFinish = await sessions.tempClient.json("POST", "/auth/register", {
      json: {
        first_name: "Auto",
        last_name: "Soutenance",
        email: tempEmail,
        phone: "+21620123456",
        password: tempPassword,
        verification_code: registerCode,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
      expectedStatus: 201,
    });

    cleanup.clientId = registerFinish?.data?.client?.id || registerFinish?.data?.id || null;
    await sessions.tempClient.json("GET", "/auth/me");

    await sessions.tempClient.json("POST", "/client-portal/change-password", {
      json: {
        current_password: tempPassword,
        new_password: tempNewPassword,
      },
    });

    const loginStartedAt = new Date();
    const loginStart = await sessions.tempClient.json("POST", "/auth/login", {
      json: {
        email: tempEmail,
        password: tempNewPassword,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    const loginCode = await resolveVerificationCode(loginStart, tempEmail, loginStartedAt);
    await sessions.tempClient.json("POST", "/auth/login", {
      json: {
        email: tempEmail,
        password: tempNewPassword,
        verification_code: loginCode,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });

    const resetStartedAt = new Date();
    const resetRequest = await sessions.anonymous.json("POST", "/auth/password-reset/request", {
      json: {
        email: tempEmail,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    const resetCode = await resolveVerificationCode(resetRequest, tempEmail, resetStartedAt);
    await sessions.anonymous.json("POST", "/auth/password-reset/confirm", {
      json: {
        email: tempEmail,
        verification_code: resetCode,
        new_password: tempResetPassword,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });

    const reloginStartedAt = new Date();
    const reloginStart = await sessions.tempClient.json("POST", "/auth/login", {
      json: {
        email: tempEmail,
        password: tempResetPassword,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    const reloginCode = await resolveVerificationCode(reloginStart, tempEmail, reloginStartedAt);
    await sessions.tempClient.json("POST", "/auth/login", {
      json: {
        email: tempEmail,
        password: tempResetPassword,
        verification_code: reloginCode,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });

    await sessions.tempClient.json("GET", "/auth/me");
    return `Created temp client ${tempEmail}, completed OTP registration, changed the password once, completed password reset via OTP, and re-logged in with the reset password.`;
  });

  await runScenario("Critical", "Seeded client dashboard, favorites, conversations, appointments, and reviews", async () => {
    const clientLoginStartedAt = new Date();
    const seededClientLogin = await sessions.seededClient.json("POST", "/auth/login", {
      json: {
        email: seededAccounts.client.email,
        password: seededAccounts.client.password,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    const clientCode = await resolveVerificationCode(seededClientLogin, seededAccounts.client.email, clientLoginStartedAt);
    await sessions.seededClient.json("POST", "/auth/login", {
      json: {
        email: seededAccounts.client.email,
        password: seededAccounts.client.password,
        verification_code: clientCode,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });

    await sessions.seededClient.json("GET", "/auth/me");
    await sessions.seededClient.json("GET", "/client-portal/dashboard?limit=8");
    await sessions.seededClient.json("GET", "/client-portal/favorites");

    const targetPropertyId = context.propertyIds[1] || context.property.id;
    await sessions.seededClient.json("POST", "/client-portal/favorites", {
      expectedStatus: 201,
      json: { property_id: targetPropertyId },
    });
    const favoriteAfterAdd = await sessions.seededClient.json("GET", `/client-portal/favorites/${targetPropertyId}/status`);
    if (!favoriteAfterAdd?.data?.is_favorite) {
      throw new Error("Favorite status did not become true after adding the property.");
    }

    await sessions.seededClient.json("POST", "/client-portal/search-events", {
      json: {
        event_type: "VIEW",
        property_id: targetPropertyId,
        search_text: "technical soutenance smoke",
        transaction_type: "RENT",
        type: "APARTMENT",
        gouvernorats: "TUNIS",
        min_price: 500,
        max_price: 2500,
      },
    });

    const conversations = await sessions.seededClient.json("GET", "/conversations");
    const conversationRows = Array.isArray(conversations?.data) ? conversations.data : [];
    if (conversationRows.length > 0) {
      const conversationId = conversationRows[0].id;
      await sessions.seededClient.json("GET", `/conversations/${conversationId}`);
      await sessions.seededClient.json("GET", `/conversations/${conversationId}/messages`);
    }

    const appointments = await sessions.seededClient.json("GET", "/appointments?limit=5");
    const appointmentRows = Array.isArray(appointments?.data) ? appointments.data : [];
    if (appointmentRows.length < 1) {
      throw new Error("Expected at least one seeded client appointment.");
    }

    context.appointment = appointmentRows[0];
    await sessions.seededClient.json("GET", `/appointments/${context.appointment.id}`);
    await sessions.seededClient.json("PATCH", `/appointments/${context.appointment.id}/note`, {
      json: { notes: "Auto smoke note for soutenance verification." },
    });

    await sessions.seededClient.json("POST", `/reviews/agents/${context.appointment.agent_id}`, {
      expectedStatus: 201,
      json: {
        score: 5,
        comment: "Automated technical soutenance check for agent review.",
        appointment_id: context.appointment.id,
      },
    });
    await sessions.seededClient.json("GET", `/reviews/agents/${context.appointment.agent_id}/mine`);

    await sessions.seededClient.json("POST", `/reviews/properties/${context.appointment.property_id}`, {
      expectedStatus: 201,
      json: {
        score: 4,
        comment: "Automated technical soutenance check for property review.",
        appointment_id: context.appointment.id,
      },
    });
    await sessions.seededClient.json("GET", `/reviews/properties/${context.appointment.property_id}/mine`);

    await sessions.seededClient.json("DELETE", `/client-portal/favorites/${targetPropertyId}`);
    const favoriteAfterDelete = await sessions.seededClient.json("GET", `/client-portal/favorites/${targetPropertyId}/status`);
    if (favoriteAfterDelete?.data?.is_favorite) {
      throw new Error("Favorite status remained true after deleting the property.");
    }

    return `Seeded client OTP login succeeded; dashboard, favorites, search-event tracking, conversations, appointments, notes, and both review flows were exercised.`;
  });

  await runScenario("Critical", "Admin login and CRUD for agents, clients, properties, and appointments", async () => {
    await sessions.admin.json("POST", "/staff/auth/login", {
      json: {
        email: seededAccounts.admin.email,
        password: seededAccounts.admin.password,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    await sessions.admin.json("GET", "/staff/auth/me");

    const clientsList = await sessions.admin.json("GET", "/clients?limit=5");
    const clientRows = Array.isArray(clientsList?.data) ? clientsList.data : [];
    context.clientIds = clientRows.map((row) => row.id).filter(Boolean);

    const tempClient = await sessions.admin.json("POST", "/clients", {
      expectedStatus: 201,
      json: {
        first_name: "Crud",
        last_name: "Client",
        email: `crud.client.${Date.now()}@example.com`,
        phone: "+21621111222",
      },
    });
    const tempClientId = tempClient?.data?.id;
    if (!tempClientId) {
      throw new Error("Admin client creation did not return an id.");
    }
    await sessions.admin.json("PUT", `/clients/${tempClientId}`, {
      json: { phone: "+21623333444" },
    });
    await sessions.admin.json("DELETE", `/clients/${tempClientId}`);

    const tempAgent = await sessions.admin.json("POST", "/agents", {
      expectedStatus: 201,
      json: {
        first_name: "Crud",
        last_name: "Agent",
        email: `crud.agent.${Date.now()}@example.com`,
        phone: "+21625555666",
        google_calendar_id: "primary",
        working_days: [1, 2, 3, 4, 5],
        working_hours_start: "09:00",
        working_hours_end: "17:00",
        timezone: "Africa/Tunis",
        status: "ACTIVE",
      },
    });
    cleanup.agentId = tempAgent?.data?.id || null;
    if (!cleanup.agentId) {
      throw new Error("Admin agent creation did not return an id.");
    }
    await sessions.admin.json("PUT", `/agents/${cleanup.agentId}`, {
      json: { phone: "+21627777888", timezone: "Africa/Lagos" },
    });
    await sessions.admin.json("DELETE", `/agents/${cleanup.agentId}`);

    const assignAgentId = context.agent?.id;
    if (!assignAgentId) {
      throw new Error("No seeded agent id available for property creation.");
    }

    const propertyPayload = {
      title: `[AUTO] Soutenance Property ${Date.now()}`,
      description: "Temporary property created by automated technical soutenance smoke test.",
      offer_type: "ACTIVE",
      transaction_type: "SALE",
      type: "HOUSE",
      price: "450000.00",
      address: "Automation Avenue, Tunis",
      location_coords: { lat: 36.8065, lng: 10.1815 },
      features: { garage: true, garden: true, pool: false },
      status: "AVAILABLE",
      gouvernorats: "TUNIS",
      bathrooms: 2,
      number_floors: 1,
      surface: "180.50",
      agent_id: assignAgentId,
    };

    const createdProperty = await sessions.admin.json("POST", "/properties", {
      expectedStatus: 201,
      json: propertyPayload,
    });
    cleanup.propertyId = createdProperty?.data?.id || null;
    if (!cleanup.propertyId) {
      throw new Error("Admin property creation did not return an id.");
    }

    await sessions.admin.json("PUT", `/properties/${cleanup.propertyId}`, {
      json: {
        title: `${propertyPayload.title} Updated`,
        price: "455000.00",
        agent_id: assignAgentId,
      },
    });

    const createdAppointment = await createAppointmentWithRetry({
      agentId: assignAgentId,
      clientId: cleanup.clientId,
      propertyId: cleanup.propertyId,
      notes: "Automated appointment created for technical soutenance smoke test.",
    });

    cleanup.appointmentId = createdAppointment?.data?.id || null;
    if (!cleanup.appointmentId) {
      throw new Error("Admin appointment creation did not return an id.");
    }

    await sessions.admin.json("GET", `/appointments/${cleanup.appointmentId}`);
    const movedWindow = nextWeekdayUtcSlot({ dayOffset: 35, hourUtc: 10, durationMinutes: 30 });
    await sessions.admin.json("PUT", `/appointments/${cleanup.appointmentId}`, {
      json: {
        start_time: movedWindow.start,
        end_time: movedWindow.end,
        notes: "Automated appointment updated for technical soutenance smoke test.",
      },
    });

    return `Admin session validated list/me access plus CRUD for clients, agents, properties, and appointments using temporary records.`;
  });

  await runScenario("Critical", "Agent login and scoped access", async () => {
    await sessions.agent.json("POST", "/staff/auth/login", {
      json: {
        email: seededAccounts.agent.email,
        password: seededAccounts.agent.password,
        recaptchaToken: DEV_CAPTCHA_TOKEN,
      },
    });
    await sessions.agent.json("GET", "/staff/auth/me");
    await sessions.agent.json("GET", "/staff/auth/profile");
    await sessions.agent.json("GET", "/properties/me/assigned?limit=5");
    await sessions.agent.json("GET", "/appointments?limit=5");
    return `Seeded agent login succeeded, with scoped profile, assigned-properties, and appointments access confirmed.`;
  });

  await runScenario("Critical", "Integration endpoints and side-effect helpers", async () => {
    const integrationKey = config.env.N8N_INTEGRATION_KEY || "";
    if (!integrationKey) {
      throw new Error("N8N_INTEGRATION_KEY is missing from the local .env file.");
    }
    if (!cleanup.appointmentId || !cleanup.propertyId || !cleanup.clientId) {
      throw new Error("Temporary appointment/property/client ids are missing for integration checks.");
    }

    const startLink = await sessions.anonymous.json("POST", "/integrations/telegram/start-link", {
      json: {
        clientId: cleanup.clientId,
        propertyId: cleanup.propertyId,
        propertyTitle: "Auto smoke property",
        propertyAddress: "Automation Avenue, Tunis",
        agentId: context.agent.id,
        agentEmail: context.agent.email,
        agentCalendarId: context.agent.google_calendar_id || "primary",
        telegramBotUsername: config.env.TELEGRAM_BOT_USERNAME || "Hestia_Estates_Bot",
      },
    });

    if (!startLink?.data?.startToken) {
      throw new Error("Telegram start-link endpoint did not return a startToken.");
    }

    await sessions.anonymous.json("PATCH", `/integrations/appointments/${cleanup.appointmentId}/google-event`, {
      json: {
        google_event_id: `auto-event-${Date.now()}`,
        meet_link: "https://meet.google.com/auto-soutenance",
      },
    });

    await sessions.anonymous.json("GET", `/integrations/n8n/reminders/due-24h`, {
      headers: { "x-integration-key": integrationKey },
    });
    await sessions.anonymous.json("GET", `/integrations/n8n/reminders/due-12h`, {
      headers: { "x-integration-key": integrationKey },
    });
    await sessions.anonymous.json("PATCH", `/integrations/n8n/appointments/${cleanup.appointmentId}/google-event`, {
      headers: { "x-integration-key": integrationKey },
      json: {
        google_event_id: `auto-event-keyed-${Date.now()}`,
      },
    });
    await sessions.anonymous.json("PATCH", `/integrations/n8n/appointments/${cleanup.appointmentId}/reminder-24h-sent`, {
      headers: { "x-integration-key": integrationKey },
    });
    await sessions.anonymous.json("PATCH", `/integrations/n8n/appointments/${cleanup.appointmentId}/reminder-12h-sent`, {
      headers: { "x-integration-key": integrationKey },
    });

    return `Validated Telegram start-link generation, public Google-event attachment, keyed n8n reminder lookups, keyed Google-event patch, and reminder sent markers.`;
  });

  await runScenario("Critical", "Property archive restore regression check", async () => {
    if (!cleanup.propertyId) {
      throw new Error("No temporary property id is available for the archive/restore check.");
    }

    await sessions.admin.json("DELETE", `/properties/${cleanup.propertyId}`);
    await sessions.admin.json("PATCH", `/properties/${cleanup.propertyId}/restore`);
    return `Temporary property ${cleanup.propertyId} archived and restored successfully.`;
  }, { continueOnFailure: true });

  await runScenario("Secondary", "Support pages and smaller surface checks", async () => {
    const supportPages = [
      "/account",
      "/client-portal/dashboard",
      "/client-portal/dashboard/feedback",
    ];

    for (const page of supportPages) {
      const response = await fetch(`${config.frontendBase}${page}`, { redirect: "manual" });
      if (!(response.status === 200 || response.status === 307 || response.status === 308)) {
        throw new Error(`Expected ${page} to return 200 or redirect; received ${response.status}.`);
      }
    }

    await expectText(`${config.mailhogBase}`, { status: 200 });
    return `Validated support routes (${supportPages.join(", ")}) plus MailHog UI availability.`;
  });

  await cleanupTemporaryRecords();
  await writeReport();
  printSummary();
}

async function runScenario(category, name, task, options = {}) {
  const continueOnFailure = options?.continueOnFailure === true;
  const startedAt = Date.now();
  try {
    const detail = await task();
    results.push({
      category,
      name,
      status: "PASS",
      durationMs: Date.now() - startedAt,
      detail,
    });
  } catch (error) {
    results.push({
      category,
      name,
      status: "FAIL",
      durationMs: Date.now() - startedAt,
      detail: error.message,
    });
    if (!continueOnFailure) {
      throw error;
    }
  }
}

async function expectJson(url, { status = 200 } = {}) {
  const response = await fetch(url);
  if (response.status !== status) {
    throw new Error(`Expected ${url} to return ${status}, received ${response.status}.`);
  }
  return response.json();
}

async function expectText(url, { status = 200, includes = "" } = {}) {
  const response = await fetch(url);
  const text = await response.text();
  if (response.status !== status) {
    throw new Error(`Expected ${url} to return ${status}, received ${response.status}.`);
  }
  if (includes && !text.includes(includes)) {
    throw new Error(`Expected ${url} response to include "${includes}".`);
  }
  return text;
}

async function expectBinary(url, status = 200) {
  const response = await fetch(url);
  if (response.status !== status) {
    throw new Error(`Expected binary asset ${url} to return ${status}, received ${response.status}.`);
  }
  await response.arrayBuffer();
}

async function clearMailhogIfPossible() {
  try {
    await fetch(`${config.mailhogBase}/api/v1/messages`, { method: "DELETE" });
  } catch {
    // Ignore if DELETE is unsupported in the local MailHog build.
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
        const text = JSON.stringify(message);
        if (createdAt + 1000 < startedTime) continue;
        if (!text.toLowerCase().includes(normalizedEmail)) continue;
        const body = message?.Content?.Body || message?.MIME?.Parts?.map((part) => part?.Body || "").join("\n") || text;
        const match = String(body).match(/\b(\d{4,8})\b/);
        if (match) return match[1];
      }
    }

    await sleep(1000);
  }

  throw new Error(`Timed out while waiting for an OTP email for ${email}.`);
}

async function resolveVerificationCode(payload, email, startedAt) {
  const direct = extractVerificationCode(payload);
  if (direct) return direct;

  const fromLogs = readLatestBackendVerificationCode();
  if (fromLogs) return fromLogs;

  return waitForMailhogCode(email, startedAt);
}

function extractVerificationCode(payload) {
  const direct = payload?.data?.verification_code_debug || payload?.verification_code_debug || null;
  if (direct) {
    return String(direct).trim();
  }
  return null;
}

function readLatestBackendVerificationCode() {
  try {
    const output = execFileSync("docker", ["compose", "logs", "--tail", "120", "backend"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const matches = Array.from(String(output || "").matchAll(/this is the verification code:\s*(\d{4,8})/gi));
    if (matches.length === 0) return null;
    return String(matches[matches.length - 1][1] || "").trim() || null;
  } catch {
    return null;
  }
}

async function cleanupTemporaryRecords() {
  if (!sessions.admin.cookies.size) {
    return;
  }

  if (cleanup.appointmentId) {
    await sessions.admin.json("DELETE", `/appointments/${cleanup.appointmentId}`).catch(() => {});
    cleanup.appointmentId = null;
  }

  if (cleanup.propertyId) {
    await sessions.admin.json("DELETE", `/properties/${cleanup.propertyId}`).catch(() => {});
    cleanup.propertyId = null;
  }

  if (cleanup.agentId) {
    await sessions.admin.json("DELETE", `/agents/${cleanup.agentId}`).catch(() => {});
    cleanup.agentId = null;
  }

  if (cleanup.clientId) {
    await sessions.admin.json("DELETE", `/clients/${cleanup.clientId}`).catch(() => {});
    cleanup.clientId = null;
  }
}

async function writeReport({ summaryOverride = null } = {}) {
  const now = new Date().toISOString();
  const passCount = results.filter((result) => result.status === "PASS").length;
  const failCount = results.filter((result) => result.status === "FAIL").length;
  const critical = results.filter((result) => result.category === "Critical");
  const secondary = results.filter((result) => result.category === "Secondary");

  const lines = [
    "# Technical Soutenance Test Report",
    "",
    `Generated: ${now}`,
    "",
    "## Environment",
    "",
    `- Frontend: ${config.frontendBase}`,
    `- Backend API: ${config.apiBase}`,
    `- Backoffice: ${config.backofficeBase}`,
    `- AI recommender: ${config.aiServerBase}`,
    `- AI intent: ${config.aiIntentBase}`,
    `- MailHog: ${config.mailhogBase}`,
    "",
    "## Summary",
    "",
    `- Result: ${failCount === 0 ? "PASS" : "FAIL"}`,
    `- Passed scenarios: ${passCount}`,
    `- Failed scenarios: ${failCount}`,
    `- Critical scenarios executed: ${critical.length}`,
    `- Secondary scenarios executed: ${secondary.length}`,
    `- Notes: ${summaryOverride || "This smoke suite covered the most important technical soutenance flows plus a smaller surface pass for supporting features."}`,
    "",
    "## Executed Critical Scenarios",
    "",
    ...formatScenarioLines(critical),
    "",
    "## Executed Secondary Scenarios",
    "",
    ...formatScenarioLines(secondary),
    "",
    "## Manual Follow-Up For Soutenance",
    "",
    "- Show the public navigation live: home, properties, agents, services, contact, help desk, privacy, terms.",
    "- Show one property details page with the gallery, map, similar listings, 360 media, and 3D asset.",
    "- Demonstrate the AI advisor with one instant-match prompt and one clarification-first prompt.",
    "- Demonstrate client OTP login in the UI with MailHog visible beside it if the jury asks how email verification works.",
    "- Demonstrate admin dashboard CRUD visually for one agent or property record.",
    "- Demonstrate the agent dashboard scope so the jury can see role isolation, not just API confirmation.",
    "- If asked about integrations, show the generated Telegram start link and mention the keyed n8n reminder endpoints already passed in the smoke suite.",
    "",
  ];

  await fs.writeFile(REPORT_PATH, `${lines.join("\n")}\n`, "utf8");
}

function formatScenarioLines(entries) {
  if (entries.length === 0) {
    return ["- None executed."];
  }

  return entries.map((entry) => {
    const seconds = (entry.durationMs / 1000).toFixed(1);
    return `- [${entry.status}] ${entry.name} (${seconds}s): ${entry.detail}`;
  });
}

function printSummary() {
  const passCount = results.filter((result) => result.status === "PASS").length;
  const failCount = results.filter((result) => result.status === "FAIL").length;
  console.log(
    JSON.stringify(
      {
        report: path.relative(ROOT, REPORT_PATH),
        passed: passCount,
        failed: failCount,
        results,
      },
      null,
      2
    )
  );
}

function nextWeekdayUtcSlot({ dayOffset = 1, hourUtc = 9, durationMinutes = 30 } = {}) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + dayOffset);

  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  date.setUTCHours(hourUtc, 0, 0, 0);
  const end = new Date(date.getTime() + durationMinutes * 60_000);
  return {
    start: date.toISOString(),
    end: end.toISOString(),
  };
}

async function createAppointmentWithRetry({ agentId, clientId, propertyId, notes }) {
  const slotAttempts = [
    { dayOffset: 14, hourUtc: 9 },
    { dayOffset: 21, hourUtc: 10 },
    { dayOffset: 28, hourUtc: 14 },
    { dayOffset: 35, hourUtc: 15 },
    { dayOffset: 42, hourUtc: 9 },
    { dayOffset: 49, hourUtc: 10 },
  ];

  let lastError = null;
  for (const slot of slotAttempts) {
    const window = nextWeekdayUtcSlot({ ...slot, durationMinutes: 30 });
    try {
      return await sessions.admin.json("POST", "/appointments", {
        expectedStatus: 201,
        json: {
          start_time: window.start,
          end_time: window.end,
          agent_id: agentId,
          client_id: clientId,
          property_id: propertyId,
          notes,
        },
      });
    } catch (error) {
      lastError = error;
      const message = String(error?.message || "");
      if (!message.includes("409") && !message.includes("déjà un rendez-vous")) {
        throw error;
      }
    }
  }

  throw lastError || new Error("Could not create an appointment after multiple slot attempts.");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readDotEnv(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const out = {};
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separatorIndex = trimmed.indexOf("=");
      if (separatorIndex <= 0) continue;
      const key = trimmed.slice(0, separatorIndex).trim();
      let value = trimmed.slice(separatorIndex + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

class HttpSession {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.cookies = new Map();
  }

  async json(method, route, options = {}) {
    const {
      json,
      headers = {},
      expectedStatus = null,
    } = options;

    const response = await fetch(`${this.baseUrl}${route}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(json ? { "Content-Type": "application/json" } : {}),
        ...headers,
        ...this.cookieHeader(),
      },
      body: json ? JSON.stringify(json) : undefined,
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

    const statusMatches = Array.isArray(expectedStatus)
      ? expectedStatus.includes(response.status)
      : expectedStatus === null
        ? response.status >= 200 && response.status < 300
        : response.status === expectedStatus;

    if (!statusMatches) {
      const reason = payload?.message || payload?.error || payload?.raw || response.statusText;
      throw new Error(`${method} ${route} returned ${response.status}: ${reason}`);
    }

    if (payload?.success === false) {
      throw new Error(`${method} ${route} reported success=false: ${payload?.message || "Unknown error"}`);
    }

    return payload;
  }

  cookieHeader() {
    if (this.cookies.size === 0) return {};
    const value = Array.from(this.cookies.entries())
      .map(([name, cookieValue]) => `${name}=${cookieValue}`)
      .join("; ");
    return value ? { Cookie: value } : {};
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
}

main().catch(async (error) => {
  await cleanupTemporaryRecords().catch(() => {});
  await writeReport({
    summaryOverride: `Smoke suite stopped early because of an unrecovered failure: ${error.message}`,
  }).catch(() => {});
  console.error(error);
  process.exitCode = 1;
});
