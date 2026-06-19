
const express = require('express');
const router = express.Router();
const propertyController = require('../controllers/property.controller');
const { validate } = require('../middlewares/validate');
const { authenticateStaff, authenticateStaffOptional, requireStaffRole } = require('../middlewares/staffAuth');
const { parsePropertyMultipart } = require('../middlewares/parsePropertyMultipart');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
  createPropertyValidation,
  updatePropertyValidation,
  propertyIdValidation,
  listPropertiesValidation,
} = require('../validators/property.validator');
const { uploadPropertyMedia } = require('../middlewares/upload');

// Normalizes agent write.
function normalizeAgentWrite(req, res, next) {
  if (req.staff?.role === 'AGENT') {
    req.body.agent_id = req.staff.agent.id;
  }
  next();
}

// Ensures agent owns property.
async function ensureAgentOwnsProperty(req, res, next) {
  try {
    if (req.staff?.role !== 'AGENT') return next();

    const id = req.params.id;
    const property = await prisma.property.findUnique({
      where: { id },
      select: { id: true, agent_id: true },
    });

    if (!property) throw ApiError.notFound('Property not found');
    if (property.agent_id !== req.staff.agent.id) throw ApiError.forbidden('Forbidden');

    next();
  } catch (error) {
    next(error);
  }
}

// Ensures agent.
function ensureAgent(req, res, next) {
  if (req.staff?.role !== 'AGENT') {
    return next(ApiError.forbidden('Agents only'));
  }
  next();
}

// ==================== PUBLIC ROUTES ====================

router.get('/', authenticateStaffOptional, listPropertiesValidation, validate, propertyController.list);
router.get('/price-range', authenticateStaffOptional, listPropertiesValidation, validate, propertyController.getPriceRange);

// Put static routes before "/:id"
router.get(
  '/me/assigned',
  authenticateStaff,
  ensureAgent,
  listPropertiesValidation,
  validate,
  propertyController.getAssignedToMe
);

router.patch(
  '/:id/restore',
  authenticateStaff,
  requireStaffRole('ADMIN'),
  propertyIdValidation,
  validate,
  propertyController.restore
);

router.get('/:id/similar', authenticateStaffOptional, propertyIdValidation, validate, propertyController.getSimilar);
router.get('/:id', authenticateStaffOptional, propertyIdValidation, validate, propertyController.getById);

// ==================== WRITE ROUTES ====================

router.post(
  '/',
  authenticateStaff,
  uploadPropertyMedia,
  parsePropertyMultipart,
  normalizeAgentWrite,
  createPropertyValidation,
  validate,
  propertyController.create
);

router.put(
  '/:id',
  authenticateStaff,
  ensureAgentOwnsProperty,
  uploadPropertyMedia,
  parsePropertyMultipart,
  normalizeAgentWrite,
  updatePropertyValidation,
  validate,
  propertyController.update
);

router.delete(
  '/:id',
  authenticateStaff,
  ensureAgentOwnsProperty,
  propertyIdValidation,
  validate,
  propertyController.delete
);

module.exports = router;











// const express = require('express');
// const router = express.Router();
// const propertyController = require('../controllers/property.controller');
// const { validate } = require('../middlewares/validate');
// const { authenticateStaff, authenticateStaffOptional } = require('../middlewares/staffAuth');
// const prisma = require('../config/prisma');
// const ApiError = require('../utils/ApiError');
// const {
//     createPropertyValidation,
//     updatePropertyValidation,
//     propertyIdValidation,
//     listPropertiesValidation,
// } = require('../validators/property.validator');
// const { uploadPropertyMedia } = require('../middlewares/upload');


// function normalizeAgentWrite(req, res, next) {
//     if (req.staff?.role === 'AGENT') {
//         req.body.agent_id = req.staff.agent.id;
//     }
//     next();
// }

// async function ensureAgentOwnsProperty(req, res, next) {
//     try {
//         if (req.staff?.role !== 'AGENT') return next();
//         const id = req.params.id;
//         const property = await prisma.property.findUnique({ where: { id }, select: { id: true, agent_id: true } });
//         if (!property) throw ApiError.notFound('Property not found');
//         if (property.agent_id !== req.staff.agent.id) throw ApiError.forbidden('Forbidden');
//         next();
//     } catch (e) {
//         next(e);
//     }
// }

// function ensureAgent(req, res, next) {
//     if (req.staff?.role !== 'AGENT') {
//         return next(ApiError.forbidden('Agents only'));
//     }
//     next();
// }

// // ==================== PUBLIC ROUTES ====================

// /**
//  * GET /api/properties
//  * Public - List properties with filters (catalogue des biens)
//  */
// router.get('/', authenticateStaffOptional, listPropertiesValidation, validate, propertyController.list);

// /**
//  * GET /api/properties/:id/similar
//  * Public - Get similar properties
//  */
// router.get('/:id/similar', authenticateStaffOptional, propertyIdValidation, validate, propertyController.getSimilar);

// /**
//  * GET /api/properties/:id
//  * Public - Get property detail with Telegram deep link
//  */
// router.get('/:id', authenticateStaffOptional, propertyIdValidation, validate, propertyController.getById);

// // ==================== WRITE ROUTES ====================

// /**
//  * POST /api/properties
//  * Create a new property
//  */
// router.post(
//   '/',
//   authenticateStaff,
//   uploadPropertyMedia,
//   normalizeAgentWrite,
//   createPropertyValidation,
//   validate,
//   propertyController.create
// );
// /**
//  * PUT /api/properties/:id
//  * Update a property
//  */
// router.put(
//   '/:id',
//   authenticateStaff,
//   ensureAgentOwnsProperty,
//   uploadPropertyMedia,
//   normalizeAgentWrite,
//   updatePropertyValidation,
//   validate,
//   propertyController.update
// );

// /**
//  * DELETE /api/properties/:id
//  * Delete a property
//  */
// router.delete(
//     '/:id',
//     authenticateStaff,
//     ensureAgentOwnsProperty,
//     propertyIdValidation,
//     validate,
//     propertyController.delete
// );

// /**
//  * GET /api/properties/me/assigned
//  * Authenticated agent - Get only properties assigned to the current agent
//  */
// router.get(
//     '/me/assigned',
//     authenticateStaff,
//     ensureAgent,
//     listPropertiesValidation,
//     validate,
//     propertyController.getAssignedToMe
// );



// module.exports = router;
