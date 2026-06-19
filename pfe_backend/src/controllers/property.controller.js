const propertyService = require('../services/property.service');
const auditLogger = require('../services/auditLogger.service');
const { generateTelegramDeepLink } = require('../utils/telegram');

// Returns media count.
function getMediaCount(property) {
    if (!property || !Array.isArray(property.media_items)) return 0;
    return property.media_items.length;
}

/**
 * Property Controller
 * Handles HTTP request/response for property endpoints.
 */
class PropertyController {
    /**
     * POST /api/properties
     * Create a new property.
     */
    async create(req, res, next) {
        try {
            const property = await propertyService.create({
                body: req.body,
                files: req.files || [],
                staff: req.staff,
            });

            await auditLogger.log({
                req,
                action: 'PROPERTY_CREATE',
                targetResource: 'PROPERTY',
                targetId: property.id,
                summary: `Property "${property.title}" was created.`,
                severity: 'INFO',
                changes: {
                    before: null,
                    after: property,
                },
                metadata: {
                    property_title: property.title,
                    status: property.status,
                    type: property.type,
                    transaction_type: property.transaction_type,
                    agent_id: property.agent_id,
                },
            });

            res.status(201).json({
                success: true,
                message: 'Property created successfully',
                data: property,
            });
        } catch (error) {
            next(error);
        }
    }



    /**
     * GET /api/properties/:id
     * Get a single property by ID with Telegram deep link.
     */
    async getById(req, res, next) {
        try {
            const isAdmin = req.staff?.role === 'ADMIN';
            const property = await propertyService.getById(req.params.id, { includeArchived: isAdmin });

            res.json({
                success: true,
                data: {
                    ...property,
                    ...(process.env.ENABLE_TELEGRAM_BOT === 'true'
                        ? { telegram_visit_link: generateTelegramDeepLink(property.id) }
                        : {}),
                },
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/properties/:id/similar
     * Get similar properties
     */
    async getSimilar(req, res, next) {
        try {
            const limit = req.query.limit ? Number(req.query.limit) : 4;
            const isAdmin = req.staff?.role === 'ADMIN';
            const data = await propertyService.getSimilar(req.params.id, limit, { includeArchived: isAdmin });
            res.json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/properties
     * List properties with filters, search, sorting and pagination.
     */
    async list(req, res, next) {
        try {
            const result = await propertyService.list(req.query, { staff: req.staff });
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/properties/price-range
     * Returns dynamic min/max price for current filter scope.
     */
    async getPriceRange(req, res, next) {
        try {
            const result = await propertyService.getPriceRange(req.query, { staff: req.staff });
            res.json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/properties/:id
     * Update a property.
     */
    async update(req, res, next) {
        try {
            const before = await propertyService.getById(req.params.id, { includeArchived: true });

            const property = await propertyService.update(req.params.id, {
                body: req.body,
                files: req.files || [],
                staff: req.staff,
            });

            const statusChanged = before.status !== property.status;
            const becameSoldOrRented = statusChanged && ['SOLD', 'RENTED'].includes(String(property.status));
            const becameSuspended =
                before.offer_type !== property.offer_type && String(property.offer_type) === 'SUSPENDED';

            const summary = statusChanged
                ? `Property "${property.title}" status changed from ${before.status} to ${property.status}.`
                : `Property "${property.title}" was updated.`;

            await auditLogger.log({
                req,
                action: 'PROPERTY_UPDATE',
                targetResource: 'PROPERTY',
                targetId: property.id,
                summary,
                severity: becameSoldOrRented || becameSuspended ? 'WARNING' : 'INFO',
                changes: {
                    before,
                    after: property,
                },
                metadata: {
                    property_title: property.title,
                    before_status: before.status,
                    after_status: property.status,
                    media_count_before: getMediaCount(before),
                    media_count_after: getMediaCount(property),
                },
            });

            res.json({
                success: true,
                message: 'Property updated successfully',
                data: property,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * DELETE /api/properties/:id
     * Delete a property.
     */
    async delete(req, res, next) {
        try {
            const existing = await propertyService.getById(req.params.id, { includeArchived: true });

            await propertyService.delete(req.params.id);

            await auditLogger.log({
                req,
                action: 'PROPERTY_DELETE',
                targetResource: 'PROPERTY',
                targetId: req.params.id,
                summary: `Property "${existing.title}" was deleted or suspended.`,
                severity: 'WARNING',
                changes: {
                    before: existing,
                    after: { deleted: true },
                },
            });

            res.json({
                success: true,
                message: 'Property deleted successfully',
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/properties/:id/restore
     * Restore a soft-deleted property.
     */
    async restore(req, res, next) {
        try {
            const before = await propertyService.getById(req.params.id, { includeArchived: true });
            const property = await propertyService.restore(req.params.id);

            await auditLogger.log({
                req,
                action: 'PROPERTY_UPDATE',
                targetResource: 'PROPERTY',
                targetId: property.id,
                summary: `Property "${property.title}" was restored.`,
                severity: 'INFO',
                changes: {
                    before,
                    after: property,
                },
                metadata: {
                    property_title: property.title,
                    restored: true,
                },
            });

            res.json({
                success: true,
                message: 'Property restored successfully',
                data: property,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/properties/me/assigned
     * Get properties assigned to the authenticated agent.
     */
    async getAssignedToMe(req, res, next) {
        try {
            const agentId = req.staff?.agent?.id;
            const result = await propertyService.getAssignedToAgent(agentId, req.query);

            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new PropertyController();
