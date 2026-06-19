const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');

// Parses date input.
function parseDateInput(rawValue, { endOfDay = false } = {}) {
    if (rawValue === undefined || rawValue === null || rawValue === '') return null;

    const value = String(rawValue).trim();
    if (!value) return null;

    let parsed;

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        parsed = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
    } else {
        parsed = new Date(value);
    }

    if (Number.isNaN(parsed.getTime())) {
        throw ApiError.badRequest(`Invalid date value: ${value}`);
    }

    return parsed;
}

// Builds action condition.
function buildActionCondition(rawAction) {
    const action = String(rawAction || '').trim();
    if (!action) return null;

    if (action === 'LOGIN_LOGOUT') {
        return {
            OR: [
                { action: { contains: 'LOGIN', mode: 'insensitive' } },
                { action: { contains: 'LOGOUT', mode: 'insensitive' } },
            ],
        };
    }

    if (action === 'CREATE') {
        return { action: { contains: 'CREATE', mode: 'insensitive' } };
    }

    if (action === 'UPDATE') {
        return { action: { contains: 'UPDATE', mode: 'insensitive' } };
    }

    if (action === 'DELETE_CANCEL') {
        return {
            OR: [
                { action: { contains: 'DELETE', mode: 'insensitive' } },
                { action: { contains: 'CANCEL', mode: 'insensitive' } },
            ],
        };
    }

    if (action === 'EXPORT') {
        return { action: { contains: 'EXPORT', mode: 'insensitive' } };
    }

    if (action === 'QUESTIONNAIRE') {
        return { action: { contains: 'QUESTIONNAIRE', mode: 'insensitive' } };
    }

    return { action };
}

// Builds search condition.
function buildSearchCondition(search) {
    const value = String(search || '').trim();
    if (!value) return null;

    return {
        OR: [
            { summary: { contains: value, mode: 'insensitive' } },
            { action: { contains: value, mode: 'insensitive' } },
            { target_resource: { contains: value, mode: 'insensitive' } },
            { target_id: { contains: value, mode: 'insensitive' } },
            { admin: { email: { contains: value, mode: 'insensitive' } } },
        ],
    };
}

class AuditService {
    async list(queryParams = {}) {
        const { skip, take, page, limit } = getPagination(queryParams);

        const filters = [];

        const actionCondition = buildActionCondition(queryParams.action);
        if (actionCondition) filters.push(actionCondition);

        if (queryParams.target_resource) {
            filters.push({ target_resource: String(queryParams.target_resource).trim() });
        }

        if (queryParams.severity) {
            filters.push({ severity: String(queryParams.severity).trim() });
        }

        if (queryParams.actor_type) {
            filters.push({ actor_type: String(queryParams.actor_type).trim() });
        }

        if (queryParams.admin_id) {
            filters.push({ admin_id: String(queryParams.admin_id).trim() });
        }

        const fromDate = parseDateInput(queryParams.from_date, { endOfDay: false });
        const toDate = parseDateInput(queryParams.to_date, { endOfDay: true });

        if (fromDate && toDate && fromDate > toDate) {
            throw ApiError.badRequest('from_date cannot be after to_date');
        }

        if (fromDate || toDate) {
            const timestamp = {};
            if (fromDate) timestamp.gte = fromDate;
            if (toDate) timestamp.lte = toDate;
            filters.push({ timestamp });
        }

        const searchCondition = buildSearchCondition(queryParams.search);
        if (searchCondition) filters.push(searchCondition);

        const where = filters.length > 0 ? { AND: filters } : {};

        const [data, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                skip,
                take,
                orderBy: { timestamp: 'desc' },
                include: {
                    admin: {
                        select: {
                            id: true,
                            email: true,
                            is_super_admin: true,
                            status: true,
                        },
                    },
                },
            }),
            prisma.auditLog.count({ where }),
        ]);

        return paginatedResponse(data, total, page, limit);
    }
}

module.exports = new AuditService();
