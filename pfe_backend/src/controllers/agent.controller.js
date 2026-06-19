const agentService = require('../services/agent.service');
const auditLogger = require('../services/auditLogger.service');

// Handles full name.
function fullName(firstName, lastName) {
    return `${firstName || ''} ${lastName || ''}`.trim() || 'Unknown';
}

/**
 * Agent Controller
 * Handles HTTP request/response for agent endpoints.
 */
class AgentController {
    /**
     * POST /api/agents
     */
    async create(req, res, next) {
        try {
            const agent = await agentService.create(req.body);

            await auditLogger.log({
                req,
                action: 'AGENT_CREATE',
                targetResource: 'AGENT',
                targetId: agent.id,
                summary: `Agent ${fullName(agent.first_name, agent.last_name)} was created.`,
                severity: 'INFO',
                changes: {
                    before: null,
                    after: agent,
                },
            });

            res.status(201).json({
                success: true,
                message: 'Agent créé avec succès',
                data: agent,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/agents/:id
     */
    async getById(req, res, next) {
        try {
            const includeDeleted = req.staff?.role === 'ADMIN';
            const agent = await agentService.getById(req.params.id, { includeDeleted });
            res.json({
                success: true,
                data: agent,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/agents
     */
    async list(req, res, next) {
        try {
            const result = await agentService.list(req.query);
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/agents/:id
     */
    async update(req, res, next) {
        try {
            const existing = await agentService.getById(req.params.id, { includeDeleted: true });
            const agent = await agentService.update(req.params.id, req.body);

            await auditLogger.log({
                req,
                action: 'AGENT_UPDATE',
                targetResource: 'AGENT',
                targetId: agent.id,
                summary: `Agent ${fullName(agent.first_name, agent.last_name)} was updated.`,
                severity: 'INFO',
                changes: {
                    before: existing,
                    after: agent,
                },
            });

            res.json({
                success: true,
                message: 'Agent mis à jour avec succès',
                data: agent,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/agents/:id/restore
     */
    async restore(req, res, next) {
        try {
            const existing = await agentService.getById(req.params.id, { includeDeleted: true });
            const agent = await agentService.restore(req.params.id);

            await auditLogger.log({
                req,
                action: 'AGENT_UPDATE',
                targetResource: 'AGENT',
                targetId: agent.id,
                summary: `Agent ${fullName(agent.first_name, agent.last_name)} was restored as suspended.`,
                severity: 'INFO',
                changes: {
                    before: existing,
                    after: agent,
                },
                metadata: {
                    restored: true,
                    restored_status: agent.status,
                },
            });

            res.json({
                success: true,
                message: 'Agent restored successfully',
                data: agent,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * DELETE /api/agents/:id
     */
    async delete(req, res, next) {
        try {
            const existing = await agentService.getById(req.params.id);
            await agentService.delete(req.params.id);

            await auditLogger.log({
                req,
                action: 'AGENT_DELETE',
                targetResource: 'AGENT',
                targetId: req.params.id,
                summary: `Agent ${fullName(existing.first_name, existing.last_name)} was deleted.`,
                severity: 'WARNING',
                changes: {
                    before: existing,
                    after: { status: 'DELETED' },
                },
            });

            res.json({
                success: true,
                message: 'Agent supprimé avec succès',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AgentController();
