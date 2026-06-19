const express = require("express");
const bcrypt = require("bcryptjs");

const prisma = require("../config/prisma");
const { getPagination, paginatedResponse } = require("../utils/pagination");
const propertyService = require("../services/property.service");
const { defaultPropertyMedia, needsMediaAutofill } = require("../utils/propertyMedia");
const {
  DEFAULT_WORKING_HOURS_START,
  DEFAULT_WORKING_HOURS_END,
  resolveWorkingHoursRange,
  toUtcDateFromTime,
  workingHoursValidationErrorMessage,
} = require("../utils/workingHours");
// const { uploadPropertyImages } = require("../middlewares/upload");
const staffAuthService = require("../services/staffAuth.service");
const passwordResetService = require("../services/passwordReset.service");
const { authenticateStaff } = require("../middlewares/staffAuth");
const { extractRecaptchaToken } = require("../middlewares/recaptcha");
const { getRecaptchaConfig, verifyRecaptchaToken } = require("../utils/recaptcha");

const router = express.Router();

router.use((req, res, next) => {
  res.locals.currentPath = `${req.baseUrl || ""}${req.path || ""}`;
  next();
});

// Handles async handler.
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Handles as string.
function asString(v) {
  if (Array.isArray(v)) return v[0] ?? "";
  if (v === undefined || v === null) return "";
  return String(v);
}

// Parses json field.
function parseJsonField(value) {
  // Handles s.
  const s = (value ?? "").trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

// Parses working hours from request.
function parseWorkingHoursFromRequest(req) {
  const resolved = resolveWorkingHoursRange(
    req.body.working_hours_start,
    req.body.working_hours_end,
    { defaultWhenMissing: true }
  );

  if (!resolved.ok) {
    return {
      ok: false,
      error: workingHoursValidationErrorMessage(resolved.error),
    };
  }

  return {
    ok: true,
    start: toUtcDateFromTime(resolved.start),
    end: toUtcDateFromTime(resolved.end),
  };
}

// Formats time input.
function formatTimeInput(date) {
  if (!date) return "";
  const d = new Date(date);
  return d.toISOString().slice(11, 16);
}

// Formats date input.
function formatDateInput(date) {
  if (!date) return "";
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
}

// Formats date time local.
function formatDateTimeLocal(date) {
  if (!date) return "";
  const d = new Date(date);
  return d.toISOString().slice(0, 16);
}

// Formats date time csv.
function formatDateTimeCsv(date) {
  if (!date) return "";
  return new Date(date).toISOString();
}

// Handles csv cell.
function csvCell(value) {
  const text = value === undefined || value === null ? "" : String(value);
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

// Builds appointments where.
function buildAppointmentsWhere(req, filters, statuses) {
  const where = { deleted_at: null };

  if (statuses.includes(filters.status)) where.status = filters.status;

  if (filters.from_date || filters.to_date) {
    where.start_time = {};
    if (filters.from_date) where.start_time.gte = new Date(`${filters.from_date}T00:00:00.000Z`);
    if (filters.to_date) where.start_time.lte = new Date(`${filters.to_date}T23:59:59.999Z`);
  }

  if (isAgent(req)) {
    where.agent_id = req.staff.agent.id;
  } else if (filters.agent_id) {
    where.agent_id = filters.agent_id;
  }

  if (filters.search) {
    where.OR = [
      { property: { title: { contains: filters.search, mode: "insensitive" } } },
      { property: { address: { contains: filters.search, mode: "insensitive" } } },
      { client: { first_name: { contains: filters.search, mode: "insensitive" } } },
      { client: { last_name: { contains: filters.search, mode: "insensitive" } } },
      { client: { email: { contains: filters.search, mode: "insensitive" } } },
    ];
  }

  return where;
}

// Builds page href.
function buildPageHref(basePath, query, page) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue;
    const s = asString(v).trim();
    if (!s) continue;
    qs.set(k, s);
  }
  qs.set("page", String(page));
  return `${basePath}?${qs.toString()}`;
}

// Handles render.
function render(res, view, locals) {
  res.render(view, {
    now: new Date(),
    currentPath: res.locals.currentPath,
    ...locals,
  });
}

// Returns cookie name.
function getCookieName() {
  return process.env.STAFF_COOKIE_NAME || "staff_token";
}

// Returns client cookie name.
function getClientCookieName() {
  return process.env.AUTH_COOKIE_NAME || "access_token";
}

// Returns cookie same site.
function getCookieSameSite() {
  // Handles value.
  const value = (process.env.AUTH_COOKIE_SAMESITE || "lax").toLowerCase();
  if (value === "strict" || value === "lax" || value === "none") return value;
  return "lax";
}

// Handles is cookie secure.
function isCookieSecure() {
  if (process.env.AUTH_COOKIE_SECURE) return process.env.AUTH_COOKIE_SECURE === "true";
  return process.env.NODE_ENV === "production";
}

// Parses expires in ms.
function parseExpiresInMs(expiresIn) {
  if (!expiresIn || typeof expiresIn !== "string") return null;
  const m = expiresIn.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return n * (multipliers[unit] || 0);
}

// Handles set auth cookie.
function setAuthCookie(res, token, expiresIn) {
  const maxAge = parseExpiresInMs(expiresIn);

  res.cookie(getCookieName(), token, {
    httpOnly: true,
    secure: isCookieSecure(),
    sameSite: getCookieSameSite(),
    path: "/",
    ...(maxAge ? { maxAge } : {}),
  });
}

// Handles clear auth cookie.
function clearAuthCookie(res) {
  res.clearCookie(getCookieName(), { path: "/" });
}

// Handles clear client cookie.
function clearClientCookie(res) {
  res.clearCookie(getClientCookieName(), { path: "/" });
}

// Handles is admin.
function isAdmin(req) {
  return req.staff?.role === "ADMIN";
}

// Handles is agent.
function isAgent(req) {
  return req.staff?.role === "AGENT";
}

// Handles render forbidden.
function renderForbidden(res) {
  return render(res, "backoffice/pages/forbidden", { title: "Forbidden" });
}

// Handles require backoffice auth.
function requireBackofficeAuth(req, res, next) {
  const token = req.cookies?.[getCookieName()];
  if (!token) return res.redirect("/backoffice/login");

  return authenticateStaff(req, res, (err) => {
    if (err) {
      clearAuthCookie(res);
      clearClientCookie(res);
      return res.redirect("/backoffice/login?error=Session%20expired");
    }

    res.locals.backofficeUser = req.staff;
    next();
  });
}

// ==================== AUTH ====================

router.get(
  "/login",
  asyncHandler(async (req, res) => {
    const recaptcha = getRecaptchaConfig();
    render(res, "backoffice/pages/login", {
      title: "Back office login",
      error: asString(req.query.error),
      recaptchaEnabled: recaptcha.enabled && Boolean(recaptcha.siteKey),
      recaptchaSiteKey: recaptcha.siteKey,
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const type = asString(req.body.type).trim();
    const email = asString(req.body.email).trim();
    const password = asString(req.body.password);

    const recaptcha = getRecaptchaConfig();
    if (recaptcha.enabled) {
      const token = extractRecaptchaToken(req);
      const verify = await verifyRecaptchaToken({ token, remoteip: req.ip });
      if (!verify.ok) {
        return res.redirect("/backoffice/login?error=Captcha%20verification%20failed");
      }
    }

    try {
      const result = await staffAuthService.login({ type, email, password });
      clearClientCookie(res);
      setAuthCookie(res, result.access_token, result.expires_in);
      res.redirect("/backoffice");
    } catch {
      res.redirect("/backoffice/login?error=Invalid%20credentials");
    }
  })
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    clearAuthCookie(res);
    clearClientCookie(res);
    res.redirect("/backoffice/login");
  })
);

router.get(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const recaptcha = getRecaptchaConfig();
    render(res, "backoffice/pages/forgot-password", {
      title: "Back office password reset",
      error: asString(req.query.error),
      success: asString(req.query.success),
      reset_url: asString(req.query.reset_url),
      email: asString(req.query.email),
      type: asString(req.query.type) || "ADMIN",
      recaptchaEnabled: recaptcha.enabled && Boolean(recaptcha.siteKey),
      recaptchaSiteKey: recaptcha.siteKey,
    });
  })
);

router.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const type = asString(req.body.type).trim().toUpperCase();
    const email = asString(req.body.email).trim();

    if (!email || !type) {
      return res.redirect("/backoffice/forgot-password?error=Missing%20required%20fields");
    }

    const recaptcha = getRecaptchaConfig();
    if (recaptcha.enabled) {
      const token = extractRecaptchaToken(req);
      const verify = await verifyRecaptchaToken({ token, remoteip: req.ip });
      if (!verify.ok) {
        return res.redirect(
          `/backoffice/forgot-password?error=Captcha%20verification%20failed&type=${encodeURIComponent(type)}&email=${encodeURIComponent(email)}`
        );
      }
    }

    const result = await passwordResetService.requestStaffReset({
      type,
      email,
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });

    if (!result?.success) {
      const qs = new URLSearchParams({
        error: result?.message || "No account found for this email",
        type,
        email,
      });
      return res.redirect(`/backoffice/forgot-password?${qs.toString()}`);
    }

    const qs = new URLSearchParams({
      success: result.message || "Request accepted",
      type,
      email,
    });

    if (result?.data?.reset_url) qs.set("reset_url", result.data.reset_url);

    res.redirect(`/backoffice/forgot-password?${qs.toString()}`);
  })
);

router.get(
  "/reset-password",
  asyncHandler(async (req, res) => {
    render(res, "backoffice/pages/reset-password", {
      title: "Back office set new password",
      error: asString(req.query.error),
      success: asString(req.query.success),
      token: asString(req.query.token),
      type: asString(req.query.type) || "ADMIN",
    });
  })
);

router.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const token = asString(req.body.token).trim();
    const type = asString(req.body.type).trim().toUpperCase();
    const password = asString(req.body.password);
    const passwordConfirm = asString(req.body.password_confirm);

    if (!token || !type || !password) {
      const qs = new URLSearchParams({ error: "Missing required fields", type, token });
      return res.redirect(`/backoffice/reset-password?${qs.toString()}`);
    }

    if (password !== passwordConfirm) {
      const qs = new URLSearchParams({ error: "Passwords do not match", type, token });
      return res.redirect(`/backoffice/reset-password?${qs.toString()}`);
    }

    try {
      await passwordResetService.confirmStaffReset({
        type,
        token,
        new_password: password,
      });
      return res.redirect("/backoffice/login?error=Password%20reset%20successful.%20Please%20sign%20in.");
    } catch (error) {
      const message = error?.message || "Could not reset password";
      const qs = new URLSearchParams({ error: message, type, token });
      return res.redirect(`/backoffice/reset-password?${qs.toString()}`);
    }
  })
);

// Protect everything below
router.use((req, res, next) => {
  if (req.path === "/login") return next();
  if (req.path === "/logout") return next();
  if (req.path === "/forgot-password") return next();
  if (req.path === "/reset-password") return next();
  return requireBackofficeAuth(req, res, next);
});

// ==================== DASHBOARD ====================

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const whereProps = isAgent(req)
      ? { agent_id: req.staff.agent.id, deleted_at: null }
      : { deleted_at: null };
    const whereAppointments = isAgent(req)
      ? { agent_id: req.staff.agent.id, deleted_at: null }
      : { deleted_at: null };
    const [properties, agents, clients, appointments] = await Promise.all([
      prisma.property.count({ where: whereProps }),
      isAdmin(req) ? prisma.agent.count({ where: { deleted_at: null, status: { not: "DELETED" } } }) : Promise.resolve(null),
      isAdmin(req) ? prisma.client.count({ where: { deleted_at: null } }) : Promise.resolve(null),
      prisma.appointment.count({ where: whereAppointments }),
    ]);

    render(res, "backoffice/pages/index", {
      title: "Back office",
      stats: { properties, agents, clients, appointments },
    });
  })
);

// ==================== PROPERTIES ====================

const PROPERTY_TYPES = ["APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL"];
const PROPERTY_STATUSES = ["AVAILABLE", "UNDER_OFFER", "SOLD", "RENTED"];
const PROPERTY_OFFER_TYPES = ["ACTIVE", "SUSPENDED"];
const PROPERTY_TX = ["SALE", "RENT"];
const GOUVERNORATES = [
  "ARIANA",
  "BEJA",
  "BEN_AROUS",
  "BIZERTE",
  "GABES",
  "GAFSA",
  "JENDOUBA",
  "KAIROUAN",
  "KASSERINE",
  "KEBILI",
  "KEF",
  "MAHDIA",
  "MANOUBA",
  "MEDENINE",
  "MONASTIR",
  "NABEUL",
  "SFAX",
  "SIDI_BOUZID",
  "SILIANA",
  "SOUSSE",
  "TATAOUINE",
  "TOZEUR",
  "TUNIS",
  "ZAGHOUAN",
];

router.get(
  "/properties",
  asyncHandler(async (req, res) => {
    const { skip, take, page, limit } = getPagination(req.query);
    const search = asString(req.query.search).trim();
    const status = asString(req.query.status).trim();
    const offer_type = asString(req.query.offer_type).trim();
    const transaction_type = asString(req.query.transaction_type).trim();
    const type = asString(req.query.type).trim();
    const gouvernorats = asString(req.query.gouvernorats).trim();
    const min_price = asString(req.query.min_price).trim();
    const max_price = asString(req.query.max_price).trim();
    const sort_by = asString(req.query.sort_by).trim();
    const sort_order = asString(req.query.sort_order).trim();

    const where = { deleted_at: null };
    if (PROPERTY_STATUSES.includes(status)) where.status = status;
    if (PROPERTY_OFFER_TYPES.includes(offer_type)) where.offer_type = offer_type;
    if (PROPERTY_TX.includes(transaction_type)) where.transaction_type = transaction_type;
    if (PROPERTY_TYPES.includes(type)) where.type = type;
    if (GOUVERNORATES.includes(gouvernorats)) where.gouvernorats = gouvernorats;

    const minPrice = Number(min_price);
    const maxPrice = Number(max_price);
    const priceFilter = {};
    if (min_price && !Number.isNaN(minPrice)) priceFilter.gte = minPrice;
    if (max_price && !Number.isNaN(maxPrice)) priceFilter.lte = maxPrice;
    if (Object.keys(priceFilter).length > 0) {
      where.price = priceFilter;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { address: { contains: search, mode: "insensitive" } },
      ];
    }

    if (isAgent(req)) {
      where.agent_id = req.staff.agent.id;
    }

    const sortBy = ["price", "surface", "created_at", "title"].includes(sort_by) ? sort_by : "created_at";
    const sortOrder = sort_order === "asc" ? "asc" : "desc";
    const orderBy = [{ [sortBy]: sortOrder }, { id: "desc" }];

    const [data, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take,
        orderBy,
        include: { agent: { select: { id: true, first_name: true, last_name: true } } },
      }),
      prisma.property.count({ where }),
    ]);

    const missingMedia = data.filter((p) => needsMediaAutofill(p.media));
    if (missingMedia.length > 0) {
      await Promise.all(
        missingMedia.map(async (p) => {
          const media = defaultPropertyMedia({ id: p.id, title: p.title });
          await prisma.property.update({ where: { id: p.id }, data: { media } });
          p.media = media;
        })
      );
    }

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    const queryState = {
      search,
      limit,
      status,
      offer_type,
      transaction_type,
      type,
      gouvernorats,
      min_price,
      max_price,
      sort_by: sortBy,
      sort_order: sortOrder,
    };

    render(res, "backoffice/pages/properties/index", {
      title: "Properties",
      properties: data,
      search,
      status,
      offer_type,
      transaction_type,
      type,
      gouvernorats,
      min_price,
      max_price,
      sort_by: sortBy,
      sort_order: sortOrder,
      pagination,
      pageHref: (p) => buildPageHref("/backoffice/properties", queryState, p),
      enums: {
        PROPERTY_TYPES,
        PROPERTY_STATUSES,
        PROPERTY_OFFER_TYPES,
        PROPERTY_TX,
        GOUVERNORATES,
      },
      success: asString(req.query.success),
    });
  })
);

router.get(
  "/properties/archived",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const { skip, take, page, limit } = getPagination(req.query);
    const search = asString(req.query.search).trim();

    const where = search
      ? {
          deleted_at: { not: null },
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
            { address: { contains: search, mode: "insensitive" } },
          ],
        }
      : { deleted_at: { not: null } };

    const [data, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take,
        orderBy: [{ deleted_at: "desc" }, { id: "desc" }],
        include: { agent: { select: { id: true, first_name: true, last_name: true } } },
      }),
      prisma.property.count({ where }),
    ]);

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    render(res, "backoffice/pages/properties/archived", {
      title: "Archived properties",
      properties: data,
      search,
      pagination,
      pageHref: (p) => buildPageHref("/backoffice/properties/archived", { search, limit }, p),
      success: asString(req.query.success),
      error: asString(req.query.error),
    });
  })
);

router.get(
  "/properties/new",
  asyncHandler(async (req, res) => {
    const agents = isAgent(req)
      ? [req.staff.agent]
      : await prisma.agent.findMany({
          where: { deleted_at: null, status: { not: "DELETED" } },
          orderBy: [{ last_name: "asc" }, { first_name: "asc" }, { id: "desc" }],
          select: { id: true, first_name: true, last_name: true, email: true },
        });

    render(res, "backoffice/pages/properties/form", {
      title: "New property",
      mode: "create",
      property: null,
      agents,
      enums: {
        PROPERTY_TYPES,
        PROPERTY_STATUSES,
        PROPERTY_OFFER_TYPES,
        PROPERTY_TX,
        GOUVERNORATES,
      },
      error: asString(req.query.error),
    });
  })
);

/*
router.post(
  "/properties/new",
  uploadPropertyImages,
  asyncHandler(async (req, res) => {
    const title = asString(req.body.title).trim();
    const agent_id = isAgent(req) ? req.staff.agent.id : asString(req.body.agent_id).trim();
    const price = Number(asString(req.body.price));

    if (!title || !agent_id || Number.isNaN(price)) {
      return res.redirect("/backoffice/properties/new?error=Missing%20required%20fields");
    }

    const data = {
      title,
      description: asString(req.body.description).trim() || null,
      offer_type: asString(req.body.offer_type).trim() || "ACTIVE",
      transaction_type: asString(req.body.transaction_type).trim() || "SALE",
      type: asString(req.body.type).trim() || "APARTMENT",
      price,
      address: asString(req.body.address).trim() || null,
      gouvernorats: asString(req.body.gouvernorats).trim() || null,
      status: asString(req.body.status).trim() || "AVAILABLE",
      bathrooms: req.body.bathrooms ? Number(asString(req.body.bathrooms)) : null,
      number_floors: req.body.number_floors ? Number(asString(req.body.number_floors)) : null,
      surface: req.body.surface ? Number(asString(req.body.surface)) : null,
      location_coords: parseJsonField(req.body.location_coords),
      media: null,
      features: parseJsonField(req.body.features),
      agent_id,
    };

    // Handles uploaded media.
    const uploadedMedia = (req.files || []).map((f) => ({
      url: `/assets/uploads/properties/${f.filename}`,
      type: "image",
      alt: f.originalname || "Property photo",
    }));

    const parsedMedia = parseJsonField(req.body.media);
    const parsedMediaArray = Array.isArray(parsedMedia) ? parsedMedia : [];
    const combinedMedia = [...uploadedMedia, ...parsedMediaArray].filter(Boolean);
    data.media = combinedMedia.length > 0 ? combinedMedia : null;

    await propertyService.create(data);
    res.redirect("/backoffice/properties?success=created");
  })
);
*/
router.get(
  "/properties/:id/edit",
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const [property, agents] = await Promise.all([
      prisma.property.findFirst({ where: { id, deleted_at: null } }),
      isAgent(req)
        ? Promise.resolve([req.staff.agent])
        : prisma.agent.findMany({
            where: { deleted_at: null, status: { not: "DELETED" } },
            orderBy: [{ last_name: "asc" }, { first_name: "asc" }, { id: "desc" }],
            select: { id: true, first_name: true, last_name: true, email: true },
          }),
    ]);

    if (!property) return res.redirect("/backoffice/properties?error=not_found");
    if (isAgent(req) && property.agent_id !== req.staff.agent.id) return renderForbidden(res);

    render(res, "backoffice/pages/properties/form", {
      title: "Edit property",
      mode: "edit",
      property,
      agents,
      enums: {
        PROPERTY_TYPES,
        PROPERTY_STATUSES,
        PROPERTY_OFFER_TYPES,
        PROPERTY_TX,
        GOUVERNORATES,
      },
      error: asString(req.query.error),
    });
  })
);

/*
router.post(
  "/properties/:id/edit",
  uploadPropertyImages,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const title = asString(req.body.title).trim();
    const agent_id = isAgent(req) ? req.staff.agent.id : asString(req.body.agent_id).trim();
    const price = Number(asString(req.body.price));

    if (!title || !agent_id || Number.isNaN(price)) {
      return res.redirect(`/backoffice/properties/${id}/edit?error=Missing%20required%20fields`);
    }

    const existing = await prisma.property.findUnique({ where: { id }, select: { media: true, agent_id: true } });
    if (!existing) return res.redirect("/backoffice/properties?error=not_found");
    if (isAgent(req) && existing.agent_id !== req.staff.agent.id) return renderForbidden(res);

    // Handles uploaded media.
    const uploadedMedia = (req.files || []).map((f) => ({
      url: `/assets/uploads/properties/${f.filename}`,
      type: "image",
      alt: f.originalname || "Property photo",
    }));

    const rawMedia = asString(req.body.media);
    const parsedMedia = rawMedia.trim() ? parseJsonField(rawMedia) : null;
    const baseMedia = Array.isArray(parsedMedia)
      ? parsedMedia
      : Array.isArray(existing.media)
        ? existing.media
        : [];

    const combinedMedia = uploadedMedia.length > 0 ? [...uploadedMedia, ...baseMedia].filter(Boolean) : parsedMedia;

    const data = {
      title,
      description: asString(req.body.description).trim() || null,
      offer_type: asString(req.body.offer_type).trim() || "ACTIVE",
      transaction_type: asString(req.body.transaction_type).trim() || "SALE",
      type: asString(req.body.type).trim() || "APARTMENT",
      price,
      address: asString(req.body.address).trim() || null,
      gouvernorats: asString(req.body.gouvernorats).trim() || null,
      status: asString(req.body.status).trim() || "AVAILABLE",
      bathrooms: req.body.bathrooms ? Number(asString(req.body.bathrooms)) : null,
      number_floors: req.body.number_floors ? Number(asString(req.body.number_floors)) : null,
      surface: req.body.surface ? Number(asString(req.body.surface)) : null,
      location_coords: parseJsonField(req.body.location_coords),
      ...(uploadedMedia.length > 0
        ? { media: combinedMedia && Array.isArray(combinedMedia) ? combinedMedia : null }
        : rawMedia.trim()
          ? { media: parsedMedia }
          : {}),
      features: parseJsonField(req.body.features),
      agent_id,
    };

    await propertyService.update(id, data);
    res.redirect("/backoffice/properties?success=updated");
  })
);
*/

router.post(
  "/properties/:id/delete",
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    if (isAgent(req)) {
      const property = await prisma.property.findFirst({
        where: { id, deleted_at: null },
        select: { agent_id: true },
      });
      if (!property) return res.redirect("/backoffice/properties?error=not_found");
      if (property.agent_id !== req.staff.agent.id) return renderForbidden(res);
    }
    await prisma.property.update({
      where: { id },
      data: {
        deleted_at: new Date(),
        offer_type: "SUSPENDED",
      },
    });
    res.redirect("/backoffice/properties?success=deleted");
  })
);

router.post(
  "/properties/:id/restore",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const id = req.params.id;
    const property = await prisma.property.findFirst({
      where: { id, deleted_at: { not: null } },
      select: { id: true },
    });
    if (!property) return res.redirect("/backoffice/properties/archived?error=not_found");

    await prisma.property.update({
      where: { id },
      data: { deleted_at: null },
    });
    res.redirect("/backoffice/properties/archived?success=restored");
  })
);

// ==================== AGENTS ====================

const AGENT_STATUSES = ["ACTIVE", "SUSPENDED"];

router.get(
  "/agents",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const { skip, take, page, limit } = getPagination(req.query);
    const search = asString(req.query.search).trim();

    const where = search
      ? {
          deleted_at: null,
          status: { not: "DELETED" },
          OR: [
            { first_name: { contains: search, mode: "insensitive" } },
            { last_name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : { deleted_at: null, status: { not: "DELETED" } };

    const [data, total] = await Promise.all([
      prisma.agent.findMany({
        where,
        skip,
        take,
        orderBy: [{ last_name: "asc" }, { first_name: "asc" }, { id: "desc" }],
      }),
      prisma.agent.count({ where }),
    ]);

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    render(res, "backoffice/pages/agents/index", {
      title: "Agents",
      agents: data,
      search,
      pagination,
      pageHref: (p) => buildPageHref("/backoffice/agents", { search, limit }, p),
      success: asString(req.query.success),
    });
  })
);

router.get(
  "/agents/archived",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const { skip, take, page, limit } = getPagination(req.query);
    const search = asString(req.query.search).trim();

    const archivedFilter = {
      OR: [{ deleted_at: { not: null } }, { status: "DELETED" }],
    };

    const where = search
      ? {
          ...archivedFilter,
          AND: [
            {
              OR: [
                { first_name: { contains: search, mode: "insensitive" } },
                { last_name: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            },
          ],
        }
      : archivedFilter;

    const [data, total] = await Promise.all([
      prisma.agent.findMany({
        where,
        skip,
        take,
        orderBy: [{ deleted_at: "desc" }, { id: "desc" }],
      }),
      prisma.agent.count({ where }),
    ]);

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    render(res, "backoffice/pages/agents/archived", {
      title: "Archived agents",
      agents: data,
      search,
      pagination,
      pageHref: (p) => buildPageHref("/backoffice/agents/archived", { search, limit }, p),
      success: asString(req.query.success),
      error: asString(req.query.error),
    });
  })
);

router.get(
  "/agents/new",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    render(res, "backoffice/pages/agents/form", {
      title: "New agent",
      mode: "create",
      agent: null,
      enums: { AGENT_STATUSES },
      error: asString(req.query.error),
      helpers: {
        formatTimeInput,
        defaultWorkingHoursStart: DEFAULT_WORKING_HOURS_START,
        defaultWorkingHoursEnd: DEFAULT_WORKING_HOURS_END,
      },
    });
  })
);

router.post(
  "/agents/new",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const first_name = asString(req.body.first_name).trim();
    const last_name = asString(req.body.last_name).trim();
    const email = asString(req.body.email).trim();
    const phone = asString(req.body.phone).trim() || null;
    const password = asString(req.body.password);

    const working_days = []
      .concat(req.body.working_days ?? [])
      .map((d) => Number(asString(d)))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

    if (!first_name || !last_name || !email || working_days.length === 0 || !password) {
      return res.redirect("/backoffice/agents/new?error=Missing%20required%20fields");
    }

    const workingHours = parseWorkingHoursFromRequest(req);
    if (!workingHours.ok) {
      return res.redirect(`/backoffice/agents/new?error=${encodeURIComponent(workingHours.error)}`);
    }

    await prisma.agent.create({
      data: {
        first_name,
        last_name,
        email,
        phone,
        password_hash: await bcrypt.hash(password, 12),
        timezone: asString(req.body.timezone).trim() || "Africa/Tunis",
        status: asString(req.body.status).trim() || "ACTIVE",
        working_days,
        working_hours_start: workingHours.start,
        working_hours_end: workingHours.end,
      },
    });

    res.redirect("/backoffice/agents?success=created");
  })
);

router.get(
  "/agents/:id/edit",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const id = req.params.id;
    const agent = await prisma.agent.findFirst({ where: { id, deleted_at: null, status: { not: "DELETED" } } });
    if (!agent) return res.redirect("/backoffice/agents?error=not_found");

    render(res, "backoffice/pages/agents/form", {
      title: "Edit agent",
      mode: "edit",
      agent,
      enums: { AGENT_STATUSES },
      error: asString(req.query.error),
      helpers: {
        formatTimeInput,
        defaultWorkingHoursStart: DEFAULT_WORKING_HOURS_START,
        defaultWorkingHoursEnd: DEFAULT_WORKING_HOURS_END,
      },
    });
  })
);

router.post(
  "/agents/:id/edit",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const id = req.params.id;
    const first_name = asString(req.body.first_name).trim();
    const last_name = asString(req.body.last_name).trim();
    const email = asString(req.body.email).trim();
    const phone = asString(req.body.phone).trim() || null;
    const password = asString(req.body.password);

    const working_days = []
      .concat(req.body.working_days ?? [])
      .map((d) => Number(asString(d)))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

    if (!first_name || !last_name || !email || working_days.length === 0) {
      return res.redirect(`/backoffice/agents/${id}/edit?error=Missing%20required%20fields`);
    }

    const workingHours = parseWorkingHoursFromRequest(req);
    if (!workingHours.ok) {
      return res.redirect(`/backoffice/agents/${id}/edit?error=${encodeURIComponent(workingHours.error)}`);
    }

    await prisma.agent.update({
      where: { id },
      data: {
        first_name,
        last_name,
        email,
        phone,
        ...(password ? { password_hash: await bcrypt.hash(password, 12) } : {}),
        timezone: asString(req.body.timezone).trim() || "Africa/Tunis",
        status: asString(req.body.status).trim() || "ACTIVE",
        working_days,
        working_hours_start: workingHours.start,
        working_hours_end: workingHours.end,
      },
    });

    res.redirect("/backoffice/agents?success=updated");
  })
);

router.post(
  "/agents/:id/delete",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const id = req.params.id;
    await prisma.agent.update({
      where: { id },
      data: {
        status: "DELETED",
        deleted_at: new Date(),
      },
    });
    res.redirect("/backoffice/agents?success=deleted");
  })
);

router.post(
  "/agents/:id/restore",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const id = req.params.id;
    const agent = await prisma.agent.findFirst({
      where: {
        id,
        OR: [{ deleted_at: { not: null } }, { status: "DELETED" }],
      },
      select: { id: true },
    });
    if (!agent) return res.redirect("/backoffice/agents/archived?error=not_found");

    await prisma.agent.update({
      where: { id },
      data: {
        deleted_at: null,
        status: "SUSPENDED",
      },
    });
    res.redirect("/backoffice/agents/archived?success=restored");
  })
);

// ==================== CLIENTS ====================

router.get(
  "/clients",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);
    const { skip, take, page, limit } = getPagination(req.query);
    const search = asString(req.query.search).trim();

    const where = search
      ? {
          deleted_at: null,
          OR: [
            { first_name: { contains: search, mode: "insensitive" } },
            { last_name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { telegram_id: { contains: search, mode: "insensitive" } },
          ],
        }
      : { deleted_at: null };

    const [data, total] = await Promise.all([
      prisma.client.findMany({
        where,
        skip,
        take,
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
      }),
      prisma.client.count({ where }),
    ]);

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    render(res, "backoffice/pages/clients/index", {
      title: "Clients",
      clients: data,
      search,
      pagination,
      pageHref: (p) => buildPageHref("/backoffice/clients", { search, limit }, p),
    });
  })
);

// ==================== APPOINTMENTS ====================

const APPOINTMENT_STATUSES = ["SCHEDULED", "CONFIRMED", "CANCELLED", "COMPLETED"];

router.get(
  "/appointments",
  asyncHandler(async (req, res) => {
    const { skip, take, page, limit } = getPagination(req.query);
    const filters = {
      status: asString(req.query.status).trim(),
      agent_id: asString(req.query.agent_id).trim(),
      from_date: asString(req.query.from_date).trim(),
      to_date: asString(req.query.to_date).trim(),
      search: asString(req.query.search).trim(),
    };
    const where = buildAppointmentsWhere(req, filters, APPOINTMENT_STATUSES);

    const [data, total, agents] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take,
        orderBy: [{ start_time: "desc" }, { id: "desc" }],
        include: {
          agent: { select: { id: true, first_name: true, last_name: true, email: true } },
          client: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
          property: { select: { id: true, title: true, address: true, transaction_type: true } },
        },
      }),
      prisma.appointment.count({ where }),
      isAdmin(req)
        ? prisma.agent.findMany({
            where: { deleted_at: null, status: { not: "DELETED" } },
            orderBy: [{ last_name: "asc" }, { first_name: "asc" }],
            select: { id: true, first_name: true, last_name: true },
          })
        : Promise.resolve([]),
    ]);

    const pagination = paginatedResponse(data, total, page, limit).pagination;

    render(res, "backoffice/pages/appointments/index", {
      title: "Appointments",
      appointments: data,
      agents,
      status: filters.status,
      agent_id: filters.agent_id,
      from_date: filters.from_date,
      to_date: filters.to_date,
      search: filters.search,
      pagination,
      enums: { APPOINTMENT_STATUSES },
      helpers: { formatDateInput },
      pageHref: (p) =>
        buildPageHref(
          "/backoffice/appointments",
          { ...filters, limit },
          p
        ),
      exportHref: `/backoffice/appointments/export.csv?${new URLSearchParams({
        ...filters,
      }).toString()}`,
    });
  })
);

router.get(
  "/appointments/export.csv",
  asyncHandler(async (req, res) => {
    if (!isAdmin(req)) return renderForbidden(res);

    const filters = {
      status: asString(req.query.status).trim(),
      agent_id: asString(req.query.agent_id).trim(),
      from_date: asString(req.query.from_date).trim(),
      to_date: asString(req.query.to_date).trim(),
      search: asString(req.query.search).trim(),
    };
    const where = buildAppointmentsWhere(req, filters, APPOINTMENT_STATUSES);

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: [{ start_time: "desc" }, { id: "desc" }],
      include: {
        agent: { select: { first_name: true, last_name: true, email: true } },
        client: { select: { first_name: true, last_name: true, email: true, phone: true } },
        property: { select: { title: true, address: true } },
      },
    });

    const headers = [
      "appointment_id",
      "status",
      "start_time_utc",
      "end_time_utc",
      "agent_name",
      "agent_email",
      "client_name",
      "client_email",
      "client_phone",
      "property_title",
      "property_address",
      "notes",
      "created_at_utc",
      "updated_at_utc",
    ];

    const rows = appointments.map((a) => [
      a.id,
      a.status,
      formatDateTimeCsv(a.start_time),
      formatDateTimeCsv(a.end_time),
      a.agent ? `${a.agent.first_name} ${a.agent.last_name}` : "",
      a.agent?.email || "",
      a.client ? `${a.client.first_name} ${a.client.last_name}` : "",
      a.client?.email || "",
      a.client?.phone || "",
      a.property?.title || "",
      a.property?.address || "",
      a.notes || "",
      formatDateTimeCsv(a.created_at),
      formatDateTimeCsv(a.updated_at),
    ]);

    const csv = [headers, ...rows]
      .map((line) => line.map(csvCell).join(","))
      .join("\n");

    const filename = `appointments-export-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  })
);

router.get(
  "/appointments/:id",
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const appointment = await prisma.appointment.findFirst({
      where: { id, deleted_at: null },
      include: {
        agent: { select: { id: true, first_name: true, last_name: true, email: true } },
        client: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
        property: { select: { id: true, title: true, address: true } },
      },
    });

    if (!appointment) return res.redirect("/backoffice/appointments?error=not_found");
    if (isAgent(req) && appointment.agent_id !== req.staff.agent.id) return renderForbidden(res);

    render(res, "backoffice/pages/appointments/show", {
      title: "Appointment details",
      appointment,
      enums: { APPOINTMENT_STATUSES },
      helpers: { formatDateTimeLocal },
      success: asString(req.query.success),
      error: asString(req.query.error),
    });
  })
);

router.post(
  "/appointments/:id/update",
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const appointment = await prisma.appointment.findFirst({
      where: { id, deleted_at: null },
      select: { agent_id: true },
    });
    if (!appointment) return res.redirect("/backoffice/appointments?error=not_found");
    if (isAgent(req) && appointment.agent_id !== req.staff.agent.id) return renderForbidden(res);

    const start_time = asString(req.body.start_time).trim();
    const end_time = asString(req.body.end_time).trim();
    const status = asString(req.body.status).trim();
    const notes = asString(req.body.notes).trim();

    // Agents may only update notes — status and scheduling changes
    // must go through the dedicated API endpoints with proper business rules.
    if (isAgent(req)) {
      await prisma.appointment.update({
        where: { id },
        data: { notes: notes || null },
      });
      return res.redirect(`/backoffice/appointments/${id}?success=updated`);
    }

    if (start_time && end_time) {
      const start = new Date(start_time);
      const end = new Date(end_time);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return res.redirect(`/backoffice/appointments/${id}?error=Invalid%20dates`);
      }
    }

    await prisma.appointment.update({
      where: { id },
      data: {
        ...(start_time ? { start_time: new Date(start_time) } : {}),
        ...(end_time ? { end_time: new Date(end_time) } : {}),
        ...(APPOINTMENT_STATUSES.includes(status) ? { status } : {}),
        notes: notes || null,
      },
    });

    res.redirect(`/backoffice/appointments/${id}?success=updated`);
  })
);

// ==================== CALENDAR ====================

router.get(
  "/calendar",
  asyncHandler(async (req, res) => {
    const days = Math.min(Math.max(Number(asString(req.query.days)) || 14, 3), 60);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + days);

    const where = {
      deleted_at: null,
      start_time: { gte: start, lte: end },
    };

    if (isAgent(req)) {
      where.agent_id = req.staff.agent.id;
    }

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: [{ start_time: "asc" }, { id: "asc" }],
      include: {
        agent: { select: { id: true, first_name: true, last_name: true } },
        client: { select: { id: true, first_name: true, last_name: true } },
        property: { select: { id: true, title: true } },
      },
    });

    const grouped = appointments.reduce((acc, appt) => {
      const key = appt.start_time.toISOString().slice(0, 10);
      acc[key] = acc[key] || [];
      acc[key].push(appt);
      return acc;
    }, {});

    render(res, "backoffice/pages/calendar", {
      title: "Calendar",
      days,
      grouped,
    });
  })
);

// ==================== STATS ====================

router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const baseWhere = isAgent(req)
      ? { agent_id: req.staff.agent.id, deleted_at: null }
      : { deleted_at: null };

    const [totalAppointments, byStatus, topProperties, topAgents, agentRatings, propertyRatings] =
      await Promise.all([
        prisma.appointment.count({ where: baseWhere }),
        prisma.appointment.groupBy({
          by: ["status"],
          _count: { _all: true },
          where: baseWhere,
        }),
        prisma.appointment.groupBy({
          by: ["property_id"],
          _count: { _all: true },
          where: baseWhere,
          orderBy: { _count: { _all: "desc" } },
          take: 5,
        }),
        isAdmin(req)
          ? prisma.appointment.groupBy({
              by: ["agent_id"],
              _count: { _all: true },
              where: baseWhere,
              orderBy: { _count: { _all: "desc" } },
              take: 5,
            })
          : Promise.resolve([]),
        prisma.agentReview.groupBy({
          by: ["agent_id"],
          _avg: { score: true },
          _count: { _all: true },
        }),
        prisma.propertyReview.groupBy({
          by: ["property_id"],
          _avg: { score: true },
          _count: { _all: true },
        }),
      ]);

    const statusMap = byStatus.reduce((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {});

    const completed = statusMap.COMPLETED || 0;
    const conversionRate = totalAppointments > 0 ? Math.round((completed / totalAppointments) * 100) : 0;

    const propertyIds = topProperties.map((p) => p.property_id);
    const properties = propertyIds.length
      ? await prisma.property.findMany({
          where: { id: { in: propertyIds }, deleted_at: null },
          select: { id: true, title: true, transaction_type: true },
        })
      : [];

    const propertyRatingMap = propertyRatings.reduce((acc, r) => {
      acc[r.property_id] = {
        avg: r._avg.score ? Number(r._avg.score) : 0,
        count: r._count._all,
      };
      return acc;
    }, {});

    const propertyStats = topProperties.map((item) => {
      const property = properties.find((p) => p.id === item.property_id);
      return {
        id: item.property_id,
        title: property?.title || "Unknown",
        transaction_type: property?.transaction_type || null,
        count: item._count._all,
        rating: propertyRatingMap[item.property_id] || { avg: 0, count: 0 },
      };
    });

    let agentStats = [];
    if (isAdmin(req)) {
      const agentIds = topAgents.map((a) => a.agent_id);
      const agents = agentIds.length
        ? await prisma.agent.findMany({
            where: { id: { in: agentIds }, deleted_at: null, status: { not: "DELETED" } },
            select: { id: true, first_name: true, last_name: true, email: true },
          })
        : [];

      const agentRatingMap = agentRatings.reduce((acc, r) => {
        acc[r.agent_id] = {
          avg: r._avg.score ? Number(r._avg.score) : 0,
          count: r._count._all,
        };
        return acc;
      }, {});

      agentStats = topAgents.map((item) => {
        const agent = agents.find((a) => a.id === item.agent_id);
        return {
          id: item.agent_id,
          name: agent ? `${agent.first_name} ${agent.last_name}` : "Unknown",
          email: agent?.email || "",
          count: item._count._all,
          rating: agentRatingMap[item.agent_id] || { avg: 0, count: 0 },
        };
      });
    }

    render(res, "backoffice/pages/stats", {
      title: "Statistics",
      totalAppointments,
      statusMap,
      conversionRate,
      propertyStats,
      agentStats,
    });
  })
);

module.exports = router;
