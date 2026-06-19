const { body, param, query } = require('express-validator');

const GOUVERNORATES = ['ARIANA', 'BEJA', 'BEN_AROUS', 'BIZERTE', 'GABES', 'GAFSA','JENDOUBA', 'KAIROUAN', 'KASSERINE', 'KEBILI', 'KEF', 'MAHDIA','MANOUBA', 'MEDENINE', 'MONASTIR', 'NABEUL', 'SFAX', 'SIDI_BOUZID','SILIANA', 'SOUSSE', 'TATAOUINE', 'TOZEUR', 'TUNIS', 'ZAGHOUAN',];

const PROPERTY_STATUSES = ['AVAILABLE', 'UNDER_OFFER', 'SOLD', 'RENTED'];
const ARCHIVE_STATUSES = ['all', 'unarchived', 'archived'];
const OFFER_TYPES = ['ACTIVE', 'SUSPENDED'];
const TRANSACTION_TYPES = ['SALE', 'RENT'];
const PROPERTY_TYPES = ['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL'];

const MEDIA_KINDS = ['IMAGE_2D', 'IMAGE_3D', 'IMAGE_360', 'VIDEO', 'FLOOR_PLAN'];
const MEDIA_AREAS = ['EXTERIOR', 'LIVING_ROOM', 'DINING_ROOM', 'KITCHEN', 'MASTER_BEDROOM','BEDROOM', 'BATHROOM', 'GARAGE', 'GARDEN', 'BALCONY', 'TERRACE','HALLWAY', 'STAIRCASE', 'BASEMENT', 'ROOF', 'OFFICE', 'OTHER',];

const QUESTION_TYPES = ['TEXT', 'TEXTAREA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE'];
const MAX_QUESTIONS_LIMIT = 20;

// Parses boolean field.
function parseBooleanField(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    if (lower === 'false' || lower === '0' || lower === 'no') return false;
  }
  return null;
}

// Parses json field.
function parseJsonField(value) {
  if (value === undefined || value === null || value === '') return value;
  if (typeof value === 'object') return value; // already parsed (e.g. JSON body)
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  return value;
}

// Validates media items array.
function validateMediaItemsArray(value) {
  if (value === undefined || value === null || value === '') return true;

  const parsed = parseJsonField(value);
  if (parsed === undefined) throw new Error('media_items contient du JSON invalide');

  if (!Array.isArray(parsed)) throw new Error('Les médias doivent être un tableau');

  parsed.forEach((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`Chaque média doit être un objet (index ${index})`);
    }
    if (item.kind && !MEDIA_KINDS.includes(item.kind)) {
      throw new Error(`kind invalide à l'index ${index}`);
    }
    if (item.area && !MEDIA_AREAS.includes(item.area)) {
      throw new Error(`area invalide à l'index ${index}`);
    }
    if (item.id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.id)) {
      throw new Error(`id média invalide à l'index ${index}`);
    }
    if (item.upload_index !== undefined && item.upload_index !== null && item.upload_index !== '') {
      const uploadIndex = Number(item.upload_index);
      if (!Number.isInteger(uploadIndex) || uploadIndex < 0) {
        throw new Error(`upload_index invalide à l'index ${index}`);
      }
    }
    if (item.floor_number !== undefined && item.floor_number !== null && item.floor_number !== '') {
      const floorNumber = Number(item.floor_number);
      if (!Number.isInteger(floorNumber)) throw new Error(`floor_number invalide à l'index ${index}`);
    }
    if (item.sort_order !== undefined && item.sort_order !== null && item.sort_order !== '') {
      const sortOrder = Number(item.sort_order);
      if (!Number.isInteger(sortOrder)) throw new Error(`sort_order invalide à l'index ${index}`);
    }
  });

  return true;
}

// Validates questionnaire.
function validateQuestionnaire(value, { req }) {
  const hasQuestionnaire = parseBooleanField(req.body.has_questionnaire);

  if (!hasQuestionnaire) return true;

  const parsed = parseJsonField(value);

  if (parsed === undefined) throw new Error('Le questionnaire contient du JSON invalide');

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Le questionnaire est requis lorsque has_questionnaire est activé');
  }

  const { questions, max_questions } = parsed;

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('Le questionnaire doit contenir au moins une question');
  }
  if (questions.length > MAX_QUESTIONS_LIMIT) {
    throw new Error(`Le nombre maximum de questions est ${MAX_QUESTIONS_LIMIT}`);
  }

  if (max_questions !== undefined) {
    const maxQ = Number(max_questions);
    if (!Number.isInteger(maxQ) || maxQ <= 0 || maxQ > MAX_QUESTIONS_LIMIT) {
      throw new Error(`max_questions doit être un entier entre 1 et ${MAX_QUESTIONS_LIMIT}`);
    }
  }

  questions.forEach((q, index) => {
    if (!q.text || typeof q.text !== 'string') {
      throw new Error(`Le texte de la question est requis (index ${index})`);
    }
    if (!QUESTION_TYPES.includes(q.type)) {
      throw new Error(`Type de question invalide (index ${index})`);
    }
    if (!Number.isInteger(q.order_index)) {
      throw new Error(`order_index invalide (index ${index})`);
    }

    if (['SINGLE_CHOICE', 'MULTIPLE_CHOICE'].includes(q.type)) {
      // FIX 3: frontend sends options: [] for choice questions that have no options yet.
      //         Validate that at least one option exists for choice types.
      if (!Array.isArray(q.options) || q.options.length === 0) {
        throw new Error(`Les options sont requises pour cette question (index ${index})`);
      }
      q.options.forEach((opt, optIndex) => {
        if (!opt.text || typeof opt.text !== 'string') {
          throw new Error(`Texte d'option invalide (question ${index}, option ${optIndex})`);
        }
        if (!Number.isInteger(opt.order_index)) {
          throw new Error(`order_index option invalide (question ${index}, option ${optIndex})`);
        }
      });
    } else {
      // TEXT / TEXTAREA: frontend sends options: [] — an empty array is fine.
      // Only reject if options were somehow sent with actual content.
      if (Array.isArray(q.options) && q.options.length > 0) {
        throw new Error(`Les options ne sont pas autorisées pour ce type de question (index ${index})`);
      }
    }
  });

  return true;
}

// Validates boolean string.
function validateBooleanString(value) {
  if (value === undefined || value === null || value === '') return true;
  const parsed = parseBooleanField(value);
  if (parsed === null) throw new Error('La valeur doit être un booléen (true/false)');
  return true;
}


const createPropertyValidation = [
  body('title').notEmpty().withMessage('Le titre est requis').isLength({ min: 3, max: 255 }).withMessage('Le titre doit contenir entre 3 et 255 caractères'),
  body('description').optional({ checkFalsy: true }).isLength({ max: 5000 }).withMessage('La description ne doit pas dépasser 5000 caractères'),
  body('offer_type').notEmpty().withMessage('Le type d\'offre est requis').isIn(OFFER_TYPES).withMessage(`Le type d'offre doit être: ${OFFER_TYPES.join(', ')}`),
  body('transaction_type').notEmpty().withMessage('Le type de transaction est requis').isIn(TRANSACTION_TYPES).withMessage(`Le type de transaction doit être: ${TRANSACTION_TYPES.join(', ')}`),
  body('type').notEmpty().withMessage('Le type de bien est requis').isIn(PROPERTY_TYPES).withMessage(`Le type de bien doit être: ${PROPERTY_TYPES.join(', ')}`),
  body('price').notEmpty().withMessage('Le prix est requis').isDecimal({ decimal_digits: '0,2' }).withMessage('Le prix doit être un nombre décimal valide').custom((value) => parseFloat(value) > 0).withMessage('Le prix doit être supérieur à 0'),
  body('address').optional({ checkFalsy: true }).isLength({ max: 500 }).withMessage('L\'adresse ne doit pas dépasser 500 caractères'),
  body('location_coords').optional({ nullable: true }).custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    const parsed = parseJsonField(value);
    if (parsed === undefined) throw new Error('location_coords contient du JSON invalide');
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Les coordonnées doivent être un objet { lat, lng }');
    return true;
  }),
  body('location_coords.lat').optional({ nullable: true }).customSanitizer((value, { req }) => {
    if (typeof req.body.location_coords === 'string') {
      try { return JSON.parse(req.body.location_coords)?.lat; } 
      catch { return value; }
    }
    return value;
  }).isFloat({ min: -90, max: 90 }).withMessage('La latitude doit être entre -90 et 90'),
  body('location_coords.lng').optional({ nullable: true }).customSanitizer((value, { req }) => {
    if (typeof req.body.location_coords === 'string') {
      try { return JSON.parse(req.body.location_coords)?.lng; } 
      catch { return value; }
    }
    return value;
  }).isFloat({ min: -180, max: 180 }).withMessage('La longitude doit être entre -180 et 180'),
  body('media_items').optional({ nullable: true }).custom(validateMediaItemsArray),
  body('features').optional({ nullable: true }).custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    const parsed = parseJsonField(value);
    if (parsed === undefined) throw new Error('features contient du JSON invalide');
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Les caractéristiques doivent être un objet');
    return true;
  }),
  body('status').optional({ checkFalsy: true }).isIn(PROPERTY_STATUSES).withMessage(`Le statut doit être: ${PROPERTY_STATUSES.join(', ')}`),
  body('gouvernorats').optional({ checkFalsy: true }).isIn(GOUVERNORATES).withMessage(`Le gouvernorat doit être: ${GOUVERNORATES.join(', ')}`),
  body('bathrooms').optional({ checkFalsy: true }).isInt({ min: 0, max: 50 }).withMessage('Le nombre de salles de bain doit être entre 0 et 50'),
  body('number_floors').optional({ checkFalsy: true }).isInt({ min: 0, max: 200 }).withMessage('Le nombre d\'étages doit être entre 0 et 200'),
  body('surface').optional({ checkFalsy: true }).isDecimal({ decimal_digits: '0,2' }).withMessage('La surface doit être un nombre décimal valide').custom((value) => parseFloat(value) > 0).withMessage('La surface doit être supérieure à 0'),
  body('agent_id').notEmpty().withMessage('L\'ID de l\'agent est requis').isUUID().withMessage('L\'ID de l\'agent doit être un UUID valide'),
  body('has_questionnaire').optional().custom(validateBooleanString),
  body('questionnaire').optional().custom(validateQuestionnaire),
];

const updatePropertyValidation = [
  param('id').isUUID().withMessage('L\'ID du bien doit être un UUID valide'),

  body('title').optional({ checkFalsy: true }).isLength({ min: 3, max: 255 }).withMessage('Le titre doit contenir entre 3 et 255 caractères'),
  body('description').optional({ checkFalsy: true }).isLength({ max: 5000 }).withMessage('La description ne doit pas dépasser 5000 caractères'),
  body('offer_type').optional({ checkFalsy: true }).isIn(OFFER_TYPES).withMessage(`Le type d'offre doit être: ${OFFER_TYPES.join(', ')}`),
  body('transaction_type').optional({ checkFalsy: true }).isIn(TRANSACTION_TYPES).withMessage(`Le type de transaction doit être: ${TRANSACTION_TYPES.join(', ')}`),
  body('type').optional({ checkFalsy: true }).isIn(PROPERTY_TYPES).withMessage(`Le type de bien doit être: ${PROPERTY_TYPES.join(', ')}`),
  body('price').optional({ checkFalsy: true }).isDecimal({ decimal_digits: '0,2' }).withMessage('Le prix doit être un nombre décimal valide').custom((value) => parseFloat(value) > 0).withMessage('Le prix doit être supérieur à 0'),
  body('address').optional({ checkFalsy: true }).isLength({ max: 500 }).withMessage('L\'adresse ne doit pas dépasser 500 caractères'),
  body('location_coords').optional({ nullable: true }).custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    const parsed = parseJsonField(value);
    if (parsed === undefined) throw new Error('location_coords contient du JSON invalide');
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Les coordonnées doivent être un objet { lat, lng }');
    return true;
  }),
  body('location_coords.lat').optional({ nullable: true }).customSanitizer((value, { req }) => {
    if (typeof req.body.location_coords === 'string') {
      try { return JSON.parse(req.body.location_coords)?.lat; } 
      catch { return value; }
    }
    return value;
  }).isFloat({ min: -90, max: 90 }).withMessage('La latitude doit être entre -90 et 90'),
  body('location_coords.lng').optional({ nullable: true }).customSanitizer((value, { req }) => {
    if (typeof req.body.location_coords === 'string') {
      try { return JSON.parse(req.body.location_coords)?.lng; } 
      catch { return value; }
    }
    return value;
  }).isFloat({ min: -180, max: 180 }).withMessage('La longitude doit être entre -180 et 180'),
  body('media_items').optional({ nullable: true }).custom(validateMediaItemsArray),
  body('features').optional({ nullable: true }).custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    const parsed = parseJsonField(value);
    if (parsed === undefined) throw new Error('features contient du JSON invalide');
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Les caractéristiques doivent être un objet');
    return true;
  }),
  body('status').optional({ checkFalsy: true }).isIn(PROPERTY_STATUSES).withMessage(`Le statut doit être: ${PROPERTY_STATUSES.join(', ')}`),
  body('gouvernorats').optional({ checkFalsy: true }).isIn(GOUVERNORATES).withMessage(`Le gouvernorat doit être: ${GOUVERNORATES.join(', ')}`),
  body('bathrooms').optional({ checkFalsy: true }).isInt({ min: 0, max: 50 }).withMessage('Le nombre de salles de bain doit être entre 0 et 50'),
  body('number_floors').optional({ checkFalsy: true }).isInt({ min: 0, max: 200 }).withMessage('Le nombre d\'étages doit être entre 0 et 200'),
  body('surface').optional({ checkFalsy: true }).isDecimal({ decimal_digits: '0,2' }).withMessage('La surface doit être un nombre décimal valide').custom((value) => parseFloat(value) > 0).withMessage('La surface doit être supérieure à 0'),
  body('agent_id').optional({ checkFalsy: true }).isUUID().withMessage('L\'ID de l\'agent doit être un UUID valide'),
  body('has_questionnaire').optional().custom(validateBooleanString),
  body('questionnaire').optional().custom(validateQuestionnaire),
];

const propertyIdValidation = [
  param('id').isUUID().withMessage('L\'ID du bien doit être un UUID valide'),
];

const listPropertiesValidation = [
  query('page').optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage('La page doit être un entier positif'),
  query('limit').optional({ checkFalsy: true }).isInt({ min: 1, max: 100 }).withMessage('La limite doit être entre 1 et 100'),
  query('ids')
    .optional({ checkFalsy: true })
    .custom((value) => {
      const ids = String(value).split(',').map((s) => s.trim()).filter(Boolean);
      if (ids.length === 0) return true;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!ids.every((id) => uuidRegex.test(id))) throw new Error('Les IDs doivent être des UUID valides');
      return true;
    }),
  query('status').optional({ checkFalsy: true }).isIn(PROPERTY_STATUSES).withMessage(`Le statut doit être: ${PROPERTY_STATUSES.join(', ')}`),
  query('archive_status')
    .optional({ checkFalsy: true })
    .isIn(ARCHIVE_STATUSES)
    .withMessage(`Le filtre d'archive doit être: ${ARCHIVE_STATUSES.join(', ')}`),
  query('offer_type').optional({ checkFalsy: true }).isIn(OFFER_TYPES).withMessage(`Le type d'offre doit être: ${OFFER_TYPES.join(', ')}`),
  query('transaction_type').optional({ checkFalsy: true }).isIn(TRANSACTION_TYPES).withMessage(`Le type de transaction doit être: ${TRANSACTION_TYPES.join(', ')}`),
  query('type').optional({ checkFalsy: true }).isIn(PROPERTY_TYPES).withMessage(`Le type de bien doit être: ${PROPERTY_TYPES.join(', ')}`),
  query('gouvernorats')
    .optional({ checkFalsy: true })
    .isString()
    .isLength({ max: 200 })
    .withMessage('Gouvernorat invalide'),
  query('agent_id').optional({ checkFalsy: true }).isUUID().withMessage('L\'ID de l\'agent doit être un UUID valide'),
  query('min_price').optional({ checkFalsy: true }).isDecimal().withMessage('Le prix minimum doit être un nombre'),
  query('max_price').optional({ checkFalsy: true }).isDecimal().withMessage('Le prix maximum doit être un nombre'),
  query('min_surface').optional({ checkFalsy: true }).isDecimal().withMessage('La surface minimum doit être un nombre'),
  query('max_surface').optional({ checkFalsy: true }).isDecimal().withMessage('La surface maximum doit être un nombre'),
  query('search').optional({ checkFalsy: true }).isString().withMessage('Le terme de recherche doit être une chaîne'),
  query('sort_by').optional({ checkFalsy: true }).isIn(['price', 'surface', 'created_at', 'title']).withMessage('Tri invalide'),
  query('sort_order').optional({ checkFalsy: true }).isIn(['asc', 'desc']).withMessage('L\'ordre doit être asc ou desc'),
];

module.exports = {
  createPropertyValidation,
  updatePropertyValidation,
  propertyIdValidation,
  listPropertiesValidation,
};
