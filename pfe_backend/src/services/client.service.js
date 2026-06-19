const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');

const CLIENT_SAFE_SELECT = {
    id: true,
    telegram_id: true,
    first_name: true,
    last_name: true,
    phone: true,
    email: true,
    profile_photo_url: true,
    created_at: true,
};

const CLIENT_SAFE_WITH_COUNTS_SELECT = {
    ...CLIENT_SAFE_SELECT,
    _count: {
        select: { appointments: true, conversations: true },
    },
};

const CLIENT_SORT_FIELDS = new Set(['created_at', 'first_name', 'last_name', 'email']);

// Normalizes archive status.
function normalizeArchiveStatus(value) {
    if (value === 'all' || value === 'archived' || value === 'unarchived') {
        return value;
    }
    return null;
}

// Applies presence filter.
function applyPresenceFilter(where, field, filter) {
    if (filter === 'yes') {
        where[field] = { not: null };
    } else if (filter === 'no') {
        where[field] = null;
    }
}

// Handles strip deleted at.
function stripDeletedAt(client) {
    if (!client || typeof client !== 'object') return client;
    const { deleted_at: _deletedAt, ...safeClient } = client;
    return safeClient;
}

/**
 * Client Service
 * Handles all business logic for client CRUD operations.
 */
class ClientService {
    /**
     * Create a new client.
     */
    async create(data) {
        const allowedData = {
            telegram_id: data.telegram_id || null,
            first_name: data.first_name,
            last_name: data.last_name,
            phone: data.phone || null,
            email: data.email || null,
        };

        return prisma.client.create({ data: allowedData, select: CLIENT_SAFE_SELECT });
    }

    /**
     * Get a single client by ID.
     */
    async getById(id) {
        const client = await prisma.client.findUnique({
            where: { id },
            select: {
                ...CLIENT_SAFE_WITH_COUNTS_SELECT,
                deleted_at: true,
            },
        });

        if (!client || client.deleted_at) {
            throw ApiError.notFound('Client not found');
        }

        return stripDeletedAt(client);
    }

    /**
     * Get a client by Telegram ID.
     */
    async getByTelegramId(telegramId) {
        const client = await prisma.client.findUnique({
            where: { telegram_id: telegramId },
            select: {
                ...CLIENT_SAFE_SELECT,
                deleted_at: true,
            },
        });

        if (!client || client.deleted_at) {
            throw ApiError.notFound('Client not found with this Telegram ID');
        }

        return stripDeletedAt(client);
    }

    /**
     * List clients with optional search and pagination.
     */
    async list(queryParams) {
        const { skip, take, page, limit } = getPagination(queryParams);
        const archiveStatus = normalizeArchiveStatus(queryParams.archive_status);

        const where = {};

        if (archiveStatus === 'all') {
            // include all
        } else if (archiveStatus === 'archived') {
            where.deleted_at = { not: null };
        } else {
            where.deleted_at = null;
        }

        if (queryParams.search) {
            where.OR = [
                { first_name: { contains: queryParams.search, mode: 'insensitive' } },
                { last_name: { contains: queryParams.search, mode: 'insensitive' } },
                { email: { contains: queryParams.search, mode: 'insensitive' } },
                { phone: { contains: queryParams.search, mode: 'insensitive' } },
            ];
        }

        applyPresenceFilter(where, 'email', queryParams.has_email);
        applyPresenceFilter(where, 'phone', queryParams.has_phone);
        applyPresenceFilter(where, 'telegram_id', queryParams.has_telegram);

        const sortBy = CLIENT_SORT_FIELDS.has(queryParams.sort_by) ? queryParams.sort_by : 'created_at';
        const sortOrder = queryParams.sort_order === 'asc' ? 'asc' : 'desc';
        const orderBy = [{ [sortBy]: sortOrder }, { id: 'desc' }];

        const [data, total] = await Promise.all([
            prisma.client.findMany({
                where,
                skip,
                take,
                orderBy,
                select: CLIENT_SAFE_WITH_COUNTS_SELECT,
            }),
            prisma.client.count({ where }),
        ]);

        return paginatedResponse(data, total, page, limit);
    }

    /**
     * Update a client by ID.
     */
    async update(id, data) {
        await this.getById(id);

        const allowedData = {};
        if (data.first_name !== undefined) allowedData.first_name = data.first_name;
        if (data.last_name !== undefined) allowedData.last_name = data.last_name;
        if (data.telegram_id !== undefined) allowedData.telegram_id = data.telegram_id || null;
        if (data.phone !== undefined) allowedData.phone = data.phone || null;
        if (data.email !== undefined) allowedData.email = data.email || null;

        return prisma.client.update({ where: { id }, data: allowedData, select: CLIENT_SAFE_SELECT });
    }

    /**
     * Delete a client by ID.
     */
    async delete(id) {
        await this.getById(id);
        return prisma.client.update({
            where: { id },
            data: { deleted_at: new Date() },
            select: CLIENT_SAFE_SELECT,
        });
    }
}

module.exports = new ClientService();
