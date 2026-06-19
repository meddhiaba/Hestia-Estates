const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agent.controller');
const { validate } = require('../middlewares/validate');
const {
    createAgentValidation,
    updateAgentValidation,
    agentIdValidation,
    listAgentsValidation,
} = require('../validators/agent.validator');
const { authenticateStaff, authenticateStaffOptional, requireStaffRole } = require('../middlewares/staffAuth');

/**
 * GET /api/agents
 * List all agents
 */
router.get('/', listAgentsValidation, validate, agentController.list);

/**
 * GET /api/agents/:id
 * Get a single agent
 */
router.get('/:id', authenticateStaffOptional, agentIdValidation, validate, agentController.getById);

/**
 * POST /api/agents
 * Create a new agent
 */
router.post('/', authenticateStaff, requireStaffRole('ADMIN'), createAgentValidation, validate, agentController.create);

/**
 * PUT /api/agents/:id
 * Update an agent
 */
router.put('/:id', authenticateStaff, requireStaffRole('ADMIN'), updateAgentValidation, validate, agentController.update);

/**
 * PATCH /api/agents/:id/restore
 * Restore an archived agent
 */
router.patch(
    '/:id/restore',
    authenticateStaff,
    requireStaffRole('ADMIN'),
    agentIdValidation,
    validate,
    agentController.restore
);

/**
 * DELETE /api/agents/:id
 * Delete an agent
 */
router.delete('/:id', authenticateStaff, requireStaffRole('ADMIN'), agentIdValidation, validate, agentController.delete);

module.exports = router;
