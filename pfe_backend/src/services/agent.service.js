const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    formatTimeFromUtcDate,
    resolveWorkingHoursRange,
    toUtcDateFromTime,
    workingHoursValidationErrorMessage,
} = require('../utils/workingHours');

/**
 * Agent Service
 * Handles all business logic for agent CRUD operations.
 */
class AgentService {
    normalizeArchiveStatus(value) {
        if (value === 'all' || value === 'archived' || value === 'unarchived') {
            return value;
        }
        return null;
    }

    sanitizeAgent(agent) {
        if (!agent) return agent;
        const { password_hash, ...safeAgent } = agent;
        return safeAgent;
    }

    resolveAgentWorkingHours(startInput, endInput) {
        const resolved = resolveWorkingHoursRange(startInput, endInput, { defaultWhenMissing: true });
        if (!resolved.ok) {
            throw ApiError.badRequest(workingHoursValidationErrorMessage(resolved.error));
        }
        return resolved;
    }

    /**
     * Create a new agent.
     */
    async create(data) {
        const hours = this.resolveAgentWorkingHours(
            data.working_hours_start || DEFAULT_WORKING_HOURS_START,
            data.working_hours_end || DEFAULT_WORKING_HOURS_END
        );

        const allowed = {
            first_name: data.first_name,
            last_name: data.last_name,
            email: data.email,
            phone: data.phone || null,
            google_calendar_id: data.google_calendar_id || null,
            working_days: data.working_days,
            working_hours_start: toUtcDateFromTime(hours.start),
            working_hours_end: toUtcDateFromTime(hours.end),
            timezone: data.timezone || null,
            status: data.status || undefined,
        };

        const created = await prisma.agent.create({ data: allowed });
        return this.sanitizeAgent(created);
    }

    /**
     * Get a single agent by ID.
     */
    async getById(id, options = {}) {
        const includeDeleted = Boolean(options.includeDeleted);

        const agent = await prisma.agent.findUnique({
            where: { id },
            include: {
                properties: {
                    select: { id: true, title: true, status: true, price: true },
                },
                _count: {
                    select: { properties: true, appointments: true },
                },
            },
        });

        if (!agent) {
            throw ApiError.notFound('Agent not found');
        }

        if (!includeDeleted && (agent.deleted_at || agent.status === 'DELETED')) {
            throw ApiError.notFound('Agent not found');
        }

        return this.sanitizeAgent(agent);
    }

    /**
     * List agents with optional filters and pagination.
     */
    async list(queryParams) {
        const { skip, take, page, limit } = getPagination(queryParams);
        const archiveStatus = this.normalizeArchiveStatus(queryParams.archive_status);

        const where = {};

        if (archiveStatus === 'all') {
            // include all
        } else if (archiveStatus === 'archived') {
            where.OR = [{ deleted_at: { not: null } }, { status: 'DELETED' }];
        } else {
            where.deleted_at = null;
            where.status = { not: 'DELETED' };
        }

        if (queryParams.status) {
            where.status = queryParams.status;
        }

        if (queryParams.search) {
            where.OR = [
                { first_name: { contains: queryParams.search, mode: 'insensitive' } },
                { last_name: { contains: queryParams.search, mode: 'insensitive' } },
                { email: { contains: queryParams.search, mode: 'insensitive' } },
            ];
        }

        const [data, total] = await Promise.all([
            prisma.agent.findMany({
                where,
                skip,
                take,
                orderBy: { first_name: 'asc' },
                include: {
                    _count: {
                        select: { properties: true, appointments: true },
                    },
                },
            }),
            prisma.agent.count({ where }),
        ]);

        return paginatedResponse(data.map((agent) => this.sanitizeAgent(agent)), total, page, limit);
    }

    /**
     * Update an agent by ID.
     */
    async update(id, data) {
        const existing = await this.getById(id, { includeDeleted: true });

        const allowed = {};
        if (data.first_name !== undefined) allowed.first_name = data.first_name;
        if (data.last_name !== undefined) allowed.last_name = data.last_name;
        if (data.email !== undefined) allowed.email = data.email;
        if (data.phone !== undefined) allowed.phone = data.phone || null;
        if (data.google_calendar_id !== undefined) allowed.google_calendar_id = data.google_calendar_id || null;
        if (data.working_days !== undefined) allowed.working_days = data.working_days;
        if (data.working_hours_start !== undefined || data.working_hours_end !== undefined) {
            const existingStart = formatTimeFromUtcDate(existing.working_hours_start) || DEFAULT_WORKING_HOURS_START;
            const existingEnd = formatTimeFromUtcDate(existing.working_hours_end) || DEFAULT_WORKING_HOURS_END;
            const nextStart = data.working_hours_start !== undefined
                ? data.working_hours_start
                : existingStart;
            const nextEnd = data.working_hours_end !== undefined
                ? data.working_hours_end
                : existingEnd;

            const resolved = this.resolveAgentWorkingHours(nextStart, nextEnd);
            allowed.working_hours_start = toUtcDateFromTime(resolved.start);
            allowed.working_hours_end = toUtcDateFromTime(resolved.end);
        }
        if (data.timezone !== undefined) allowed.timezone = data.timezone || null;
        if (data.status !== undefined) allowed.status = data.status;
        if (data.deleted_at !== undefined) allowed.deleted_at = data.deleted_at || null;

        const updated = await prisma.agent.update({
            where: { id },
            data: allowed,
        });
        return this.sanitizeAgent(updated);
    }

    /**
     * Delete an agent by ID.
     */
    async delete(id) {
        const existing = await this.getById(id, { includeDeleted: true });
        const deletedAt = existing.deleted_at || new Date();

        const updated = await prisma.$transaction(async (tx) => {
            const relatedProperties = await tx.property.findMany({
                where: { agent_id: id },
                select: { id: true },
            });

            const propertyIds = relatedProperties.map((property) => property.id);
            const appointmentDeleteWhere = {
                deleted_at: null,
                OR: [
                    { agent_id: id },
                    ...(propertyIds.length > 0 ? [{ property_id: { in: propertyIds } }] : []),
                ],
            };

            await tx.appointment.updateMany({
                where: appointmentDeleteWhere,
                data: {
                    status: 'CANCELLED',
                    deleted_at: deletedAt,
                    reminder_sent_24h: false,
                    reminder_sent_12h: false,
                },
            });

            await tx.property.updateMany({
                where: {
                    agent_id: id,
                    deleted_at: null,
                },
                data: {
                    deleted_at: deletedAt,
                    offer_type: 'SUSPENDED',
                },
            });

            return tx.agent.update({
                where: { id },
                data: {
                    status: 'DELETED',
                    deleted_at: deletedAt,
                },
            });
        });

        return this.sanitizeAgent(updated);
    }

    /**
     * Restore an archived agent as suspended so an admin can review it before reactivation.
     */
    async restore(id) {
        const existing = await this.getById(id, { includeDeleted: true });

        if (!existing.deleted_at && existing.status !== 'DELETED') {
            throw ApiError.notFound('Archived agent not found');
        }

        const restored = await prisma.agent.update({
            where: { id },
            data: {
                status: 'SUSPENDED',
                deleted_at: null,
            },
        });

        return this.sanitizeAgent(restored);
    }
}

module.exports = new AgentService();
