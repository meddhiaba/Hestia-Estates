const express = require('express');
const router = express.Router();
const clientController = require('../controllers/client.controller');
const { validate } = require('../middlewares/validate');
const {
    createClientValidation,
    updateClientValidation,
    clientIdValidation,
    listClientsValidation,
} = require('../validators/client.validator');
const { authenticateStaff, requireStaffRole } = require('../middlewares/staffAuth');

router.use(authenticateStaff, requireStaffRole('ADMIN'));

/**
 * GET /api/clients
 * List all clients
 */
router.get('/', listClientsValidation, validate, clientController.list);

/**
 * GET /api/clients/:id
 * Get a single client
 */
router.get('/:id', clientIdValidation, validate, clientController.getById);

/**
 * POST /api/clients
 * Create a new client
 */
router.post('/', createClientValidation, validate, clientController.create);

/**
 * PUT /api/clients/:id
 * Update a client
 */
router.put('/:id', updateClientValidation, validate, clientController.update);

/**
 * DELETE /api/clients/:id
 * Delete a client
 */
router.delete('/:id', clientIdValidation, validate, clientController.delete);

module.exports = router;
