const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');

/**
 * Conversation Service
 * Handles CRUD operations for Telegram bot conversations.
 */
class ConversationService {
    /**
     * Create a new conversation.
     */
    async create(data) {
        // Verify client exists
        const client = await prisma.client.findUnique({
            where: { id: data.client_id },
        });
        if (!client || client.deleted_at) throw ApiError.notFound('Client not found');

        return prisma.conversation.create({
            data,
            include: {
                client: { select: { id: true, first_name: true, last_name: true, telegram_id: true } },
            },
        });
    }

    /**
     * Get a conversation by ID with messages.
     */
    async getById(id) {
        const conversation = await prisma.conversation.findUnique({
            where: { id },
            include: {
                client: { select: { id: true, first_name: true, last_name: true, telegram_id: true } },
                messages: {
                    orderBy: { created_at: 'asc' },
                },
            },
        });

        if (!conversation || conversation.deleted_at) {
            throw ApiError.notFound('Conversation not found');
        }

        return conversation;
    }

    /**
     * List conversations with pagination.
     */
    async list(queryParams) {
        const { skip, take, page, limit } = getPagination(queryParams);

        const where = {
            deleted_at: null,
        };
        if (queryParams.client_id) where.client_id = queryParams.client_id;

        const [data, total] = await Promise.all([
            prisma.conversation.findMany({
                where,
                skip,
                take,
                orderBy: { last_interaction_at: 'desc' },
                include: {
                    client: { select: { id: true, first_name: true, last_name: true } },
                    _count: { select: { messages: true } },
                },
            }),
            prisma.conversation.count({ where }),
        ]);

        return paginatedResponse(data, total, page, limit);
    }

    /**
     * Update conversation state/context.
     */
    async update(id, data) {
        await this.getById(id);

        return prisma.conversation.update({
            where: { id },
            data: {
                ...data,
                last_interaction_at: new Date(),
            },
        });
    }

    /**
     * Delete a conversation.
     */
    async delete(id) {
        await this.getById(id);
        return prisma.conversation.update({
            where: { id },
            data: {
                deleted_at: new Date(),
                last_interaction_at: new Date(),
            },
        });
    }

    /**
     * Add a message to a conversation.
     */
    async addMessage(conversationId, messageData) {
        await this.getById(conversationId);

        // Update last interaction time
        await prisma.conversation.update({
            where: { id: conversationId },
            data: { last_interaction_at: new Date() },
        });

        return prisma.message.create({
            data: {
                conversation_id: conversationId,
                sender_type: messageData.sender_type,
                content: messageData.content,
            },
        });
    }

    /**
     * Get messages for a conversation with pagination.
     */
    async getMessages(conversationId, queryParams) {
        const { skip, take, page, limit } = getPagination(queryParams);

        await this.getById(conversationId);

        const [data, total] = await Promise.all([
            prisma.message.findMany({
                where: { conversation_id: conversationId },
                skip,
                take,
                orderBy: { created_at: 'asc' },
            }),
            prisma.message.count({ where: { conversation_id: conversationId } }),
        ]);

        return paginatedResponse(data, total, page, limit);
    }
}

module.exports = new ConversationService();
