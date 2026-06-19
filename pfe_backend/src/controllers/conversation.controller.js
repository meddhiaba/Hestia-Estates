const conversationService = require('../services/conversation.service');
const ApiError = require('../utils/ApiError');

/**
 * Conversation Controller
 * Handles HTTP request/response for conversation and message endpoints.
 */
class ConversationController {
    /**
     * POST /api/conversations
     */
    async create(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            if (req.body.client_id && req.body.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            const conversation = await conversationService.create({
                ...req.body,
                client_id: clientId,
            });
            res.status(201).json({
                success: true,
                message: 'Conversation created successfully',
                data: conversation,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/conversations/:id
     */
    async getById(req, res, next) {
        try {
            const conversation = await conversationService.getById(req.params.id);

            const clientId = req.auth?.clientId;
            if (conversation.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}
            res.json({
                success: true,
                data: conversation,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/conversations
     */
    async list(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            const query = { ...req.query };

            if (query.client_id && query.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            query.client_id = clientId;

            const result = await conversationService.list(query);
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/conversations/:id
     */
    async update(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            const existing = await conversationService.getById(req.params.id);
            if (existing.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            if ('client_id' in req.body) delete req.body.client_id;

            const conversation = await conversationService.update(req.params.id, req.body);
            res.json({
                success: true,
                message: 'Conversation updated successfully',
                data: conversation,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * DELETE /api/conversations/:id
     */
    async delete(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            const existing = await conversationService.getById(req.params.id);
            if (existing.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            await conversationService.delete(req.params.id);
            res.json({
                success: true,
                message: 'Conversation deleted successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * POST /api/conversations/:id/messages
     */
    async addMessage(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            const existing = await conversationService.getById(req.params.id);
            if (existing.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            const message = await conversationService.addMessage(req.params.id, req.body);
            res.status(201).json({
                success: true,
                message: 'Message added successfully',
                data: message,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/conversations/:id/messages
     */
    async getMessages(req, res, next) {
        try {
            const clientId = req.auth?.clientId;
            const existing = await conversationService.getById(req.params.id);
            if (existing.client_id !== clientId) {throw ApiError.forbidden('Forbidden');}

            const result = await conversationService.getMessages(req.params.id, req.query);
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ConversationController();
