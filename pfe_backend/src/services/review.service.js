const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

// Normalizes comment.
function normalizeComment(value) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const s = String(value).trim();
    return s ? s : null;
}

class ReviewService {
    async getAgentSummary(agentId) {
        const exists = await prisma.agent.findUnique({ where: { id: agentId }, select: { id: true } });
        if (!exists) throw ApiError.notFound('Agent not found');

        const agg = await prisma.agentReview.aggregate({
            where: { agent_id: agentId },
            _avg: { score: true },
            _count: { _all: true },
        });

        return {
            average: agg._avg.score ? Number(agg._avg.score) : 0,
            count: agg._count._all,
        };
    }

    async getPropertySummary(propertyId) {
        const exists = await prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } });
        if (!exists) throw ApiError.notFound('Property not found');

        const agg = await prisma.propertyReview.aggregate({
            where: { property_id: propertyId },
            _avg: { score: true },
            _count: { _all: true },
        });

        return {
            average: agg._avg.score ? Number(agg._avg.score) : 0,
            count: agg._count._all,
        };
    }

    async getAgentRecentReviews(agentId, options = {}) {
        const exists = await prisma.agent.findUnique({ where: { id: agentId }, select: { id: true } });
        if (!exists) throw ApiError.notFound('Agent not found');

        const parsedLimit = Number(options.limit);
        const limit = Number.isFinite(parsedLimit)
            ? Math.max(1, Math.min(20, Math.floor(parsedLimit)))
            : 5;

        const where = { agent_id: agentId };

        const [reviews, total] = await Promise.all([
            prisma.agentReview.findMany({
                where,
                orderBy: { updated_at: 'desc' },
                take: limit,
                select: {
                    id: true,
                    score: true,
                    comment: true,
                    created_at: true,
                    updated_at: true,
                    client: {
                        select: {
                            id: true,
                            first_name: true,
                            last_name: true,
                        },
                    },
                    appointment: {
                        select: {
                            id: true,
                            property: {
                                select: {
                                    id: true,
                                    title: true,
                                },
                            },
                        },
                    },
                },
            }),
            prisma.agentReview.count({ where }),
        ]);

        return { reviews, total, limit };
    }

    async getMyAgentReview({ clientId, agentId }) {
        return prisma.agentReview.findUnique({
            where: { client_id_agent_id: { client_id: clientId, agent_id: agentId } },
        });
    }

    async getMyPropertyReview({ clientId, propertyId }) {
        return prisma.propertyReview.findUnique({
            where: { client_id_property_id: { client_id: clientId, property_id: propertyId } },
        });
    }

    async upsertAgentReview({ clientId, agentId, score, comment, appointmentId }) {
        const [agent, client] = await Promise.all([
            prisma.agent.findUnique({ where: { id: agentId }, select: { id: true } }),
            prisma.client.findUnique({ where: { id: clientId }, select: { id: true } }),
        ]);
        if (!agent) throw ApiError.notFound('Agent not found');
        if (!client) throw ApiError.notFound('Client not found');

        const data = {
            score,
            comment: normalizeComment(comment),
            ...(appointmentId ? { appointment_id: appointmentId } : {}),
        };

        return prisma.agentReview.upsert({
            where: { client_id_agent_id: { client_id: clientId, agent_id: agentId } },
            create: { ...data, client_id: clientId, agent_id: agentId },
            update: data,
        });
    }

    async upsertPropertyReview({ clientId, propertyId, score, comment, appointmentId }) {
        const [property, client] = await Promise.all([
            prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } }),
            prisma.client.findUnique({ where: { id: clientId }, select: { id: true } }),
        ]);
        if (!property) throw ApiError.notFound('Property not found');
        if (!client) throw ApiError.notFound('Client not found');

        const data = {
            score,
            comment: normalizeComment(comment),
            ...(appointmentId ? { appointment_id: appointmentId } : {}),
        };

        return prisma.propertyReview.upsert({
            where: { client_id_property_id: { client_id: clientId, property_id: propertyId } },
            create: { ...data, client_id: clientId, property_id: propertyId },
            update: data,
        });
    }
}

module.exports = new ReviewService();

