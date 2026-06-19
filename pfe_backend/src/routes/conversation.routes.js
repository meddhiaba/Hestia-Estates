const express = require('express');
const { body, param, query } = require('express-validator');

const conversationController = require('../controllers/conversation.controller');
const { authenticateClient } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');

const router = express.Router();

router.use(authenticateClient);

const conversationIdValidation = [
    param('id').isUUID().withMessage("L'ID de la conversation doit être un UUID valide"),
];

const createConversationValidation = [
    body('client_id').optional().isUUID().withMessage("L'ID du client doit être un UUID valide"),
    body('workflow_state').optional().isObject(),
    body('context').optional().isObject(),
];

const addMessageValidation = [
    param('id').isUUID().withMessage("L'ID de la conversation doit être un UUID valide"),
    body('sender_type')
        .notEmpty()
        .withMessage("Le type d'expéditeur est requis")
        .isIn(['CLIENT', 'BOT'])
        .withMessage('Le type doit être CLIENT ou BOT'),
    body('content')
        .notEmpty()
        .withMessage('Le contenu du message est requis')
        .isLength({ max: 5000 })
        .withMessage('Le message ne doit pas dépasser 5000 caractères'),
];

const listConversationsValidation = [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('client_id').optional().isUUID(),
];

/**
 * GET /api/conversations
 */
router.get('/', listConversationsValidation, validate, conversationController.list);

/**
 * GET /api/conversations/:id
 */
router.get('/:id', conversationIdValidation, validate, conversationController.getById);

/**
 * POST /api/conversations
 */
router.post('/', createConversationValidation, validate, conversationController.create);

/**
 * PUT /api/conversations/:id
 */
router.put('/:id', conversationIdValidation, validate, conversationController.update);

/**
 * DELETE /api/conversations/:id
 */
router.delete('/:id', conversationIdValidation, validate, conversationController.delete);

/**
 * POST /api/conversations/:id/messages
 */
router.post('/:id/messages', addMessageValidation, validate, conversationController.addMessage);

/**
 * GET /api/conversations/:id/messages
 */
router.get('/:id/messages', conversationIdValidation, validate, conversationController.getMessages);

module.exports = router;
