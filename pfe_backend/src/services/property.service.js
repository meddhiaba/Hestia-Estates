const crypto = require('crypto');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const propertyMediaStorage = require('./storage/propertyMediaStorage');
const {
  buildCreateMediaRows,
  buildUpdateMediaRows,
} = require('../utils/propertyMedia');
const { toFloat, toInt } = require('../utils/conversion');
const emailSenderService = require('./emailSender.service');

// Handles pick defined.
const pickDefined = (source, keys) =>
  keys.reduce((acc, key) => {
    if (source[key] !== undefined) acc[key] = source[key];
    return acc;
  }, {});

const PROPERTY_SORT_FIELDS = new Set(['price', 'surface', 'created_at', 'title']);
const PUBLIC_PROPERTY_STATUSES = ['AVAILABLE', 'UNDER_OFFER'];
const ARCHIVED_PROPERTY_STATUSES = new Set(['SOLD', 'RENTED']);
const PROPERTY_UNAVAILABLE_STATUSES = new Set(['SOLD', 'RENTED']);
const ACTIVE_APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED'];
const GOUVERNORATES = [
  'ARIANA',
  'BEJA',
  'BEN_AROUS',
  'BIZERTE',
  'GABES',
  'GAFSA',
  'JENDOUBA',
  'KAIROUAN',
  'KASSERINE',
  'KEBILI',
  'KEF',
  'MAHDIA',
  'MANOUBA',
  'MEDENINE',
  'MONASTIR',
  'NABEUL',
  'SFAX',
  'SIDI_BOUZID',
  'SILIANA',
  'SOUSSE',
  'TATAOUINE',
  'TOZEUR',
  'TUNIS',
  'ZAGHOUAN',
];

const PROPERTY_INCLUDE = {
  agent: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      email: true,
      phone: true,
      google_calendar_id: true,
    },
  },
  media_items: {
    orderBy: { sort_order: 'asc' },
  },
  questionnaire: {
    include: {
      questions: {
        orderBy: { order_index: 'asc' },
        include: {
          options: {
            orderBy: { order_index: 'asc' },
          },
        },
      },
    },
  },
};

// Normalizes gouvernorate token.
function normalizeGouvernorateToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Handles label from gouvernorate enum.
function labelFromGouvernorateEnum(code) {
  if (code === 'BEN_AROUS') return 'ben arous';
  if (code === 'SIDI_BOUZID') return 'sidi bouzid';
  if (code === 'KAIROUAN') return 'kairouan';
  if (code === 'JENDOUBA') return 'jendouba';
  if (code === 'KEF') return 'kef';
  return code.toLowerCase().replace(/_/g, ' ');
}

// Builds gouvernorate aliases.
function buildGouvernorateAliases() {
  const aliasMap = new Map();

  for (const code of GOUVERNORATES) {
    const enumToken = normalizeGouvernorateToken(code);
    const labelToken = normalizeGouvernorateToken(labelFromGouvernorateEnum(code));
    aliasMap.set(enumToken, code);
    aliasMap.set(labelToken, code);
  }

  aliasMap.set('le kef', 'KEF');
  aliasMap.set('elkef', 'KEF');
  aliasMap.set('sidi bou zid', 'SIDI_BOUZID');

  return aliasMap;
}

const GOUVERNORATE_ALIASES = buildGouvernorateAliases();

// Resolves gouvernorate token.
function resolveGouvernorateToken(input) {
  const token = normalizeGouvernorateToken(input);
  if (!token) return null;

  const direct = GOUVERNORATE_ALIASES.get(token);
  if (direct) return direct;

  const matches = [];
  for (const [alias, code] of GOUVERNORATE_ALIASES.entries()) {
    if (alias.startsWith(token) || token.startsWith(alias)) {
      matches.push(code);
    }
  }

  const unique = Array.from(new Set(matches));
  if (unique.length === 1) return unique[0];
  return null;
}

// Resolves gouvernorates filter.
function resolveGouvernoratesFilter(value) {
  if (!value) return [];
  const raw = String(value)
    .split(/[;,|]/g)
    .map((part) => part.trim())
    .filter(Boolean);

  const resolved = raw
    .map(resolveGouvernorateToken)
    .filter(Boolean);

  return Array.from(new Set(resolved));
}

// Handles can view archived properties.
function canViewArchivedProperties(options = {}) {
  return options?.includeArchived === true || options?.staff?.role === 'ADMIN';
}

// Handles is archived status.
function isArchivedStatus(status) {
  return ARCHIVED_PROPERTY_STATUSES.has(status);
}

// Normalizes archive status.
function normalizeArchiveStatus(value) {
  if (value === 'all' || value === 'archived' || value === 'unarchived') {
    return value;
  }
  return null;
}

// Handles assert can archive.
function assertCanArchive(status, staff) {
  if (!status || !isArchivedStatus(status)) return;
  if (staff?.role === 'ADMIN') return;
  throw ApiError.forbidden('Only admins can archive properties');
}

// Handles has become unavailable.
function hasBecomeUnavailable(previousStatus, nextStatus) {
  if (!PROPERTY_UNAVAILABLE_STATUSES.has(nextStatus)) return false;
  if (previousStatus === nextStatus) return false;
  if (PROPERTY_UNAVAILABLE_STATUSES.has(previousStatus)) return false;
  return true;
}

// Returns frontend base url.
function getFrontendBaseUrl() {
  const fromEnv = String(process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  const base = fromEnv || 'http://localhost:3000';
  return base.replace(/\/+$/, '');
}

// Builds property url.
function buildPropertyUrl(baseUrl, propertyId) {
  return `${baseUrl}/properties/${propertyId}`;
}

// Handles to email value.
function toEmailValue(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return null;
  return normalized;
}

// Normalizes service input.
function normalizeServiceInput(payloadOrArgs) {
  if (
    payloadOrArgs &&
    typeof payloadOrArgs === 'object' &&
    ('body' in payloadOrArgs || 'files' in payloadOrArgs || 'staff' in payloadOrArgs)
  ) {
    return {
      body: payloadOrArgs.body || {},
      files: Array.isArray(payloadOrArgs.files) ? payloadOrArgs.files : [],
      staff: payloadOrArgs.staff || null,
    };
  }

  return {
    body: payloadOrArgs || {},
    files: [],
    staff: null,
  };
}

// Parses boolean field.
function parseBooleanField(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  }
  return Boolean(value);
}

// Handles sanitize property data.
function sanitizePropertyData(body) {
  const data = pickDefined(body, [
    'title',
    'description',
    'offer_type',
    'transaction_type',
    'type',
    'price',
    'address',
    'location_coords',
    'features',
    'status',
    'gouvernorats',
    'bathrooms',
    'number_floors',
    'surface',
    'agent_id',
  ]);

  if (data.price !== undefined) data.price = toFloat(data.price);
  if (data.surface !== undefined) data.surface = toFloat(data.surface);

  let features = {};

  if (data.features !== undefined && data.features !== null && data.features !== '') {
    if (typeof data.features === 'string') {
      try {
        const parsed = JSON.parse(data.features);
        features = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        features = {};
      }
    } else if (typeof data.features === 'object' && !Array.isArray(data.features)) {
      features = { ...data.features };
    }
  }

  const hasTopLevelBathrooms = data.bathrooms !== undefined && data.bathrooms !== null && data.bathrooms !== '';
  const hasTopLevelNumberFloors =
    data.number_floors !== undefined && data.number_floors !== null && data.number_floors !== '';

  if (hasTopLevelBathrooms) {
    data.bathrooms = toInt(data.bathrooms);
  }

  if (hasTopLevelNumberFloors) {
    data.number_floors = toInt(data.number_floors);
  }
  if (hasTopLevelBathrooms) {
    features.bathrooms = data.bathrooms;
  } else if (features.bathrooms !== undefined && features.bathrooms !== null && features.bathrooms !== '') {
    data.bathrooms = toInt(features.bathrooms);
    features.bathrooms = data.bathrooms;
  }

  if (hasTopLevelNumberFloors) {
    features.number_floors = data.number_floors;
  } else if (
    features.number_floors !== undefined &&
    features.number_floors !== null &&
    features.number_floors !== ''
  ) {
    data.number_floors = toInt(features.number_floors);
    features.number_floors = data.number_floors;
  }

  if (Object.keys(features).length > 0) {
    data.features = features;
  }

  return data;
}

// Ensures agent exists.
async function ensureAgentExists(agentId) {
  if (!agentId) throw ApiError.badRequest('agent_id is required');
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent || agent.deleted_at || agent.status === 'DELETED') {
    throw ApiError.notFound('Agent not found');
  }
}

// Handles upsert questionnaire.
async function upsertQuestionnaire(tx, propertyId, body) {
  const hasQuestionnaire = parseBooleanField(body.has_questionnaire);
  if (hasQuestionnaire === undefined) return;

  if (!hasQuestionnaire) {
    await tx.propertyQuestionnaire.deleteMany({ where: { property_id: propertyId } });
    return;
  }

  let questionnaire = body.questionnaire;
  if (typeof questionnaire === 'string') {
    try {
      questionnaire = JSON.parse(questionnaire);
    } catch {
      throw ApiError.badRequest('Invalid questionnaire JSON payload');
    }
  }

  if (!questionnaire || !Array.isArray(questionnaire.questions) || questionnaire.questions.length === 0) {
    throw ApiError.badRequest('Questionnaire must include at least one question');
  }

  const { questions, max_questions } = questionnaire;

  await tx.propertyQuestionnaire.deleteMany({ where: { property_id: propertyId } });

  const createdQuestionnaire = await tx.propertyQuestionnaire.create({
    data: {
      property_id: propertyId,
      max_questions: max_questions || questions.length,
    },
  });

  for (const [index, question] of questions.entries()) {
    const createdQuestion = await tx.question.create({
      data: {
        questionnaire_id: createdQuestionnaire.id,
        text: question.text,
        type: question.type,
        is_required: question.is_required ?? false,
        order_index: question.order_index ?? index,
      },
    });

    if (Array.isArray(question.options) && question.options.length > 0) {
      await tx.questionOption.createMany({
        data: question.options.map((option, optionIndex) => ({
          question_id: createdQuestion.id,
          text: option.text,
          order_index: option.order_index ?? optionIndex,
        })),
      });
    }
  }
}

// Builds property where.
function buildPropertyWhere(queryParams = {}, options = {}) {
  const where = {};
  const includeArchived = canViewArchivedProperties(options);
  const archiveStatus = normalizeArchiveStatus(queryParams.archive_status);

  where.agent = {
    is: {
      deleted_at: null,
      status: { not: 'DELETED' },
    },
  };

  if (!includeArchived) {
    where.deleted_at = null;
  } else if (archiveStatus === 'all') {
    // Include both archived and unarchived properties.
  } else if (archiveStatus === 'archived') {
    where.deleted_at = { not: null };
  } else {
    // Default admin behavior remains unarchived when no archive filter is provided.
    where.deleted_at = null;
  }

  if (queryParams.ids) {
    const ids = String(queryParams.ids)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (ids.length > 0) {
      where.id = { in: ids };
    }
  }

  if (queryParams.status) {
    if (includeArchived) {
      where.status = queryParams.status;
    } else if (PUBLIC_PROPERTY_STATUSES.includes(queryParams.status)) {
      where.status = queryParams.status;
    } else {
      where.status = { in: [] };
    }
  } else if (!includeArchived) {
    where.status = { in: PUBLIC_PROPERTY_STATUSES };
  }

  if (queryParams.offer_type) where.offer_type = queryParams.offer_type;
  if (queryParams.transaction_type) where.transaction_type = queryParams.transaction_type;
  if (queryParams.type) where.type = queryParams.type;
  if (queryParams.gouvernorats) {
    const gouvernorats = resolveGouvernoratesFilter(queryParams.gouvernorats);
    if (gouvernorats.length === 1) {
      where.gouvernorats = gouvernorats[0];
    } else if (gouvernorats.length > 1) {
      where.gouvernorats = { in: gouvernorats };
    }
  }
  if (queryParams.agent_id) where.agent_id = queryParams.agent_id;

  if (queryParams.min_price || queryParams.max_price) {
    where.price = {};
    if (queryParams.min_price) where.price.gte = parseFloat(queryParams.min_price);
    if (queryParams.max_price) where.price.lte = parseFloat(queryParams.max_price);
  }

  if (queryParams.min_surface || queryParams.max_surface) {
    where.surface = {};
    if (queryParams.min_surface) where.surface.gte = parseFloat(queryParams.min_surface);
    if (queryParams.max_surface) where.surface.lte = parseFloat(queryParams.max_surface);
  }

  if (queryParams.search) {
    where.OR = [
      { title: { contains: queryParams.search, mode: 'insensitive' } },
      { description: { contains: queryParams.search, mode: 'insensitive' } },
      { address: { contains: queryParams.search, mode: 'insensitive' } },
    ];
  }

  return where;
}

// Builds sort order.
function buildSortOrder(queryParams = {}) {
  const sortBy = PROPERTY_SORT_FIELDS.has(queryParams.sort_by) ? queryParams.sort_by : 'created_at';
  const sortOrder = queryParams.sort_order === 'asc' ? 'asc' : 'desc';
  return [{ [sortBy]: sortOrder }, { id: 'desc' }];
}

// Builds price range query.
function buildPriceRangeQuery(queryParams = {}) {
  const next = { ...queryParams };
  delete next.page;
  delete next.limit;
  delete next.sort_by;
  delete next.sort_order;
  delete next.min_price;
  delete next.max_price;
  return next;
}

class PropertyService {
  async notifyClientsAboutUnavailableProperty({ before, after }) {
    const now = new Date();

    const upcomingAppointments = await prisma.appointment.findMany({
      where: {
        property_id: after.id,
        status: { in: ACTIVE_APPOINTMENT_STATUSES },
        start_time: { gt: now },
        deleted_at: null,
        client: {
          deleted_at: null,
        },
      },
      select: {
        id: true,
        client_id: true,
        client: {
          select: {
            first_name: true,
            last_name: true,
            email: true,
          },
        },
      },
      orderBy: [{ start_time: 'asc' }, { id: 'asc' }],
    });

    if (upcomingAppointments.length === 0) return;

    const baseUrl = getFrontendBaseUrl();
    const fallbackQuery = new URLSearchParams({
      transaction_type: String(after.transaction_type || ''),
      type: String(after.type || ''),
      ...(after.gouvernorats ? { gouvernorats: String(after.gouvernorats) } : {}),
    });
    const listingUrl = `${baseUrl}/properties?${fallbackQuery.toString()}`;

    let similar = await this.getSimilar(after.id, 6, { includeArchived: true });
    if (!Array.isArray(similar) || similar.length === 0) {
      similar = await prisma.property.findMany({
        where: {
          id: { not: after.id },
          deleted_at: null,
          agent: {
            is: {
              deleted_at: null,
              status: { not: 'DELETED' },
            },
          },
          status: { in: PUBLIC_PROPERTY_STATUSES },
          transaction_type: after.transaction_type,
          type: after.type,
          ...(after.gouvernorats ? { gouvernorats: after.gouvernorats } : {}),
        },
        take: 6,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          title: true,
          price: true,
          address: true,
          status: true,
        },
      });
    }

    // Handles similar for email.
    const similarForEmail = (similar || []).slice(0, 5).map((property) => ({
      id: property.id,
      title: property.title,
      price: property.price,
      address: property.address || '',
      url: buildPropertyUrl(baseUrl, property.id),
    }));

    const notifiedClients = new Set();
    const jobs = [];

    for (const appointment of upcomingAppointments) {
      const email = toEmailValue(appointment.client?.email);
      if (!email) continue;

      const dedupeKey = `${appointment.client_id}:${email}`;
      if (notifiedClients.has(dedupeKey)) continue;
      notifiedClients.add(dedupeKey);

      const clientName = [appointment.client?.first_name, appointment.client?.last_name]
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(' ');

      jobs.push(
        emailSenderService.sendPropertyUnavailableNotice({
          to: email,
          clientName: clientName || 'Client',
          property: {
            id: after.id,
            title: after.title || before.title || 'Property',
            address: after.address || before.address || '',
          },
          unavailableStatus: after.status,
          similarProperties: similarForEmail,
          listingUrl,
        })
      );
    }

    if (jobs.length > 0) {
      await Promise.allSettled(jobs);
    }
  }

  async create(payloadOrArgs) {
    const { body, files, staff } = normalizeServiceInput(payloadOrArgs);
    const data = sanitizePropertyData(body);

    assertCanArchive(data.status, staff);
    await ensureAgentExists(data.agent_id);

    const hasQuestionnaire = parseBooleanField(body.has_questionnaire);
    data.has_questionnaire = hasQuestionnaire === undefined ? false : hasQuestionnaire;

    const propertyId = crypto.randomUUID();
    let savedUploads = [];

    try {
      savedUploads = await propertyMediaStorage.saveMany({
        propertyId,
        files,
      });

      const mediaRows = buildCreateMediaRows({
        mediaItems: body.media_items,
        uploadedMedia: savedUploads,
      });

      await prisma.$transaction(async (tx) => {
        await tx.property.create({
          data: {
            id: propertyId,
            ...data,
          },
        });

        await upsertQuestionnaire(tx, propertyId, body);

        if (mediaRows.length > 0) {
          await tx.propertyMedia.createMany({
            data: mediaRows.map((item, index) => ({
              property_id: propertyId,
              storage_key: item.storage_key,
              url: item.url,
              kind: item.kind || 'IMAGE_2D',
              area: item.area || 'OTHER',
              room_label: item.room_label || null,
              floor_number: item.floor_number ?? null,
              sort_order: item.sort_order ?? index,
              is_cover: Boolean(item.is_cover),
              mime_type: item.mime_type || null,
              file_size: item.file_size ?? null,
            })),
          });
        }
      });

      return this.getById(propertyId, { includeArchived: true });
    } catch (error) {
      if (savedUploads.length > 0) {
        try {
          await propertyMediaStorage.deleteByStorageKeys(savedUploads.map((item) => item.storage_key));
        } catch (_) {
          // best-effort cleanup
        }
      }
      throw error;
    }
  }

  async getById(id, options = {}) {
    const includeArchived = canViewArchivedProperties(options);
    const property = await prisma.property.findUnique({
      where: { id },
      include: PROPERTY_INCLUDE,
    });

    if (!property) throw ApiError.notFound('Property not found');
    if (!includeArchived && property.deleted_at) throw ApiError.notFound('Property not found');
    if (!includeArchived && isArchivedStatus(property.status)) {
      throw ApiError.notFound('Property not found');
    }
    if (!includeArchived) {
      const agent = await prisma.agent.findUnique({
        where: { id: property.agent_id },
        select: { deleted_at: true, status: true },
      });

      if (!agent || agent.deleted_at || agent.status === 'DELETED') {
        throw ApiError.notFound('Property not found');
      }
    }

    return property;
  }

  async list(queryParams, options = {}) {
    const { skip, take, page, limit } = getPagination(queryParams);
    const where = buildPropertyWhere(queryParams, options);
    const orderBy = buildSortOrder(queryParams);

    const [data, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          agent: {
            select: { id: true, first_name: true, last_name: true },
          },
          media_items: {
            orderBy: { sort_order: 'asc' },
          },
        },
      }),
      prisma.property.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  }

  async getPriceRange(queryParams = {}, options = {}) {
    const where = buildPropertyWhere(buildPriceRangeQuery(queryParams), options);
    const result = await prisma.property.aggregate({
      where,
      _min: { price: true },
      _max: { price: true },
    });

    const min = result?._min?.price ?? null;
    const max = result?._max?.price ?? null;
    return { min, max };
  }

  async getSimilar(id, limit = 4, options = {}) {
    const includeArchived = canViewArchivedProperties(options);
    const base = await prisma.property.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        transaction_type: true,
        gouvernorats: true,
        price: true,
        status: true,
        deleted_at: true,
      },
    });

    if (!base || base.deleted_at) throw ApiError.notFound('Property not found');
    if (!includeArchived && isArchivedStatus(base.status)) {
      throw ApiError.notFound('Property not found');
    }

    const requestedLimit = Math.min(Number(limit) || 4, 12);
    const perQueryTake = Math.max(6, Math.min(requestedLimit * 3, 24));
    const price = Number(base.price);
    const delta = Number.isFinite(price) ? price * 0.2 : null;
    const priceFilter = delta ? { gte: Math.max(0, price - delta), lte: price + delta } : undefined;

    const include = {
      agent: {
        select: { id: true, first_name: true, last_name: true },
      },
      media_items: {
        orderBy: { sort_order: 'asc' },
      },
    };

    const baseWhere = {
      id: { not: base.id },
      deleted_at: null,
      agent: {
        is: {
          deleted_at: null,
          status: { not: 'DELETED' },
        },
      },
      status: { in: PUBLIC_PROPERTY_STATUSES },
    };

    const queryWheres = [
      {
        ...baseWhere,
        type: base.type,
        transaction_type: base.transaction_type,
        ...(base.gouvernorats ? { gouvernorats: base.gouvernorats } : {}),
        ...(priceFilter ? { price: priceFilter } : {}),
      },
      {
        ...baseWhere,
        type: base.type,
        transaction_type: base.transaction_type,
        ...(base.gouvernorats ? { gouvernorats: base.gouvernorats } : {}),
      },
      {
        ...baseWhere,
        type: base.type,
        transaction_type: base.transaction_type,
        ...(priceFilter ? { price: priceFilter } : {}),
      },
      {
        ...baseWhere,
        type: base.type,
        transaction_type: base.transaction_type,
      },
      {
        ...baseWhere,
        transaction_type: base.transaction_type,
      },
      {
        ...baseWhere,
      },
    ];

    const collected = [];
    const seenIds = new Set();

    for (const where of queryWheres) {
      if (collected.length >= requestedLimit) break;

      const batch = await prisma.property.findMany({
        where,
        take: perQueryTake,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include,
      });

      for (const item of batch) {
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        collected.push(item);
        if (collected.length >= requestedLimit) break;
      }
    }

    return collected.slice(0, requestedLimit);
  }

  async update(id, payloadOrArgs) {
    const before = await this.getById(id, { includeArchived: true });
    const { body, files, staff } = normalizeServiceInput(payloadOrArgs);

    const data = sanitizePropertyData(body);
    assertCanArchive(data.status, staff);

    if (data.agent_id !== undefined) {
      await ensureAgentExists(data.agent_id);
    }

    const hasQuestionnaire = parseBooleanField(body.has_questionnaire);
    if (hasQuestionnaire !== undefined) {
      data.has_questionnaire = hasQuestionnaire;
    }

    const existingMedia = await prisma.propertyMedia.findMany({
      where: { property_id: id },
      orderBy: { sort_order: 'asc' },
    });

    let savedUploads = [];

    try {
      savedUploads = await propertyMediaStorage.saveMany({
        propertyId: id,
        files,
      });

      const hasMediaPayload =
        body.media_items !== undefined || (Array.isArray(files) && files.length > 0);

      let finalMediaRows = null;
      let storageKeysToDelete = [];

      if (hasMediaPayload) {
        finalMediaRows = buildUpdateMediaRows({
          existingMedia,
          mediaItems:
            body.media_items !== undefined
              ? body.media_items
              : existingMedia.map((item) => ({
                id: item.id,
                kind: item.kind,
                area: item.area,
                room_label: item.room_label,
                floor_number: item.floor_number,
                sort_order: item.sort_order,
                is_cover: item.is_cover,
              })),
          uploadedMedia: savedUploads,
        });

        const keptExistingIds = new Set(
          finalMediaRows
            .filter((item) => item.id)
            .map((item) => item.id)
        );

        storageKeysToDelete = existingMedia
          .filter((item) => !keptExistingIds.has(item.id))
          .map((item) => item.storage_key);
      }

      const shouldUpsertQuestionnaire = parseBooleanField(body.has_questionnaire) !== undefined;
      const shouldUseTransaction = shouldUpsertQuestionnaire || Boolean(finalMediaRows);

      if (!shouldUseTransaction) {
        await prisma.property.update({
          where: { id },
          data,
        });
      } else {
        await prisma.$transaction(async (tx) => {
          await tx.property.update({
            where: { id },
            data,
          });

          await upsertQuestionnaire(tx, id, body);

          if (finalMediaRows) {
            await tx.propertyMedia.deleteMany({
              where: { property_id: id },
            });

            if (finalMediaRows.length > 0) {
              await tx.propertyMedia.createMany({
                data: finalMediaRows.map((item, index) => ({
                  property_id: id,
                  storage_key: item.storage_key,
                  url: item.url,
                  kind: item.kind || 'IMAGE_2D',
                  area: item.area || 'OTHER',
                  room_label: item.room_label || null,
                  floor_number: item.floor_number ?? null,
                  sort_order: item.sort_order ?? index,
                  is_cover: Boolean(item.is_cover),
                  mime_type: item.mime_type || null,
                  file_size: item.file_size ?? null,
                })),
              });
            }
          }
        });
      }

      if (storageKeysToDelete.length > 0) {
        await propertyMediaStorage.deleteByStorageKeys(storageKeysToDelete);
      }
    } catch (error) {
      if (savedUploads.length > 0) {
        try {
          await propertyMediaStorage.deleteByStorageKeys(savedUploads.map((item) => item.storage_key));
        } catch (_) {
          // best-effort cleanup
        }
      }
      throw error;
    }

    const after = await this.getById(id, { includeArchived: true });

    if (hasBecomeUnavailable(before.status, after.status)) {
      try {
        await this.notifyClientsAboutUnavailableProperty({ before, after });
      } catch (error) {
        console.error(
          `[property-unavailable-notify] Failed for property=${after.id} status=${after.status}: ${error?.message || error}`
        );
      }
    }

    return after;
  }

  async delete(id) {
    const existing = await this.getById(id, { includeArchived: true });
    const deletedAt = existing.deleted_at || new Date();

    return prisma.$transaction(async (tx) => {
      await tx.appointment.updateMany({
        where: {
          property_id: id,
          deleted_at: null,
        },
        data: {
          status: 'CANCELLED',
          deleted_at: deletedAt,
          reminder_sent_24h: false,
          reminder_sent_12h: false,
        },
      });

      return tx.property.update({
        where: { id },
        data: {
          deleted_at: deletedAt,
          offer_type: 'SUSPENDED',
        },
        include: PROPERTY_INCLUDE,
      });
    });
  }

  async restore(id) {
    const existing = await prisma.property.findUnique({
      where: { id },
      select: {
        id: true,
        deleted_at: true,
      },
    });

    if (!existing || !existing.deleted_at) {
      throw ApiError.notFound('Archived property not found');
    }

    return prisma.property.update({
      where: { id },
      data: {
        deleted_at: null,
      },
      include: PROPERTY_INCLUDE,
    });
  }

  async getAssignedToAgent(agentId, queryParams = {}) {
    const { skip, take, page, limit } = getPagination(queryParams);
    const where = buildPropertyWhere({ ...queryParams, agent_id: agentId });
    const orderBy = buildSortOrder(queryParams);

    const [data, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          agent: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              email: true,
              phone: true,
              google_calendar_id: true,
            },
          },
          media_items: {
            orderBy: { sort_order: 'asc' },
          },
        },
      }),
      prisma.property.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  }
}

module.exports = new PropertyService();
