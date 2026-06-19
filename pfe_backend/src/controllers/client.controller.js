const clientService = require('../services/client.service');
const auditLogger = require('../services/auditLogger.service');

// Handles full name.
function fullName(firstName, lastName) {
    return `${firstName || ''} ${lastName || ''}`.trim() || 'Unknown';
}

/**
 * Client Controller
 * Handles HTTP request/response for client endpoints.
 */
class ClientController {
    /**
     * POST /api/clients
     */
    async create(req, res, next) {
        try {
            const client = await clientService.create(req.body);

            await auditLogger.log({
                req,
                action: 'CLIENT_CREATE',
                targetResource: 'CLIENT',
                targetId: client.id,
                summary: `Client ${fullName(client.first_name, client.last_name)} was created.`,
                severity: 'INFO',
                changes: {
                    before: null,
                    after: client,
                },
            });

            res.status(201).json({
                success: true,
                message: 'Client créé avec succès',
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/clients/:id
     */
    async getById(req, res, next) {
        try {
            const client = await clientService.getById(req.params.id);
            res.json({
                success: true,
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/clients
     */
    async list(req, res, next) {
        try {
            const result = await clientService.list(req.query);
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/clients/:id
     */
    async update(req, res, next) {
        try {
            const existing = await clientService.getById(req.params.id);
            const client = await clientService.update(req.params.id, req.body);

            await auditLogger.log({
                req,
                action: 'CLIENT_UPDATE',
                targetResource: 'CLIENT',
                targetId: client.id,
                summary: `Client ${fullName(client.first_name, client.last_name)} was updated.`,
                severity: 'INFO',
                changes: {
                    before: existing,
                    after: client,
                },
            });

            res.json({
                success: true,
                message: 'Client mis à jour avec succès',
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * DELETE /api/clients/:id
     */
    async delete(req, res, next) {
        try {
            const existing = await clientService.getById(req.params.id);
            await clientService.delete(req.params.id);

            await auditLogger.log({
                req,
                action: 'CLIENT_DELETE',
                targetResource: 'CLIENT',
                targetId: req.params.id,
                summary: `Client ${fullName(existing.first_name, existing.last_name)} was deleted.`,
                severity: 'WARNING',
                changes: {
                    before: existing,
                    after: { deleted: true },
                },
            });

            res.json({
                success: true,
                message: 'Client supprimé avec succès',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ClientController();
