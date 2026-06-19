const reviewService = require('../services/review.service');
const ApiError = require('../utils/ApiError');

// Returns client id.
function getClientId(req) {
    return req.auth?.clientId || null;
}

class ReviewController {
    assertCanReadAgentFeedback(req, agentId) {
        const staff = req.staff;
        if (!staff?.role) throw ApiError.unauthorized('Missing token');
        if (staff.role === 'ADMIN') return;
        if (staff.role === 'AGENT' && staff.agent?.id === agentId) return;
        throw ApiError.forbidden('Forbidden');
    }

    async agentSummary(req, res, next) {
        try {
            const data = await reviewService.getAgentSummary(req.params.id);
            res.json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async agentRecent(req, res, next) {
        try {
            this.assertCanReadAgentFeedback(req, req.params.id);

            const result = await reviewService.getAgentRecentReviews(req.params.id, {
                limit: req.query.limit,
            });

            const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

            res.json({
                success: true,
                data: result.reviews,
                pagination: {
                    total: result.total,
                    page: 1,
                    limit: result.limit,
                    totalPages,
                    hasNextPage: totalPages > 1,
                    hasPrevPage: false,
                },
            });
        } catch (err) {
            next(err);
        }
    }

    async propertySummary(req, res, next) {
        try {
            const data = await reviewService.getPropertySummary(req.params.id);
            res.json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async myAgentReview(req, res, next) {
        try {
            const clientId = getClientId(req);
            if (!clientId) throw ApiError.unauthorized();

            const review = await reviewService.getMyAgentReview({ clientId, agentId: req.params.id });
            res.json({ success: true, data: review });
        } catch (err) {
            next(err);
        }
    }

    async myPropertyReview(req, res, next) {
        try {
            const clientId = getClientId(req);
            if (!clientId) throw ApiError.unauthorized();

            const review = await reviewService.getMyPropertyReview({ clientId, propertyId: req.params.id });
            res.json({ success: true, data: review });
        } catch (err) {
            next(err);
        }
    }

    async upsertAgentReview(req, res, next) {
        try {
            const clientId = getClientId(req);
            if (!clientId) throw ApiError.unauthorized();

            const review = await reviewService.upsertAgentReview({
                clientId,
                agentId: req.params.id,
                score: req.body.score,
                comment: req.body.comment,
                appointmentId: req.body.appointment_id || req.body.appointmentId || undefined,
            });

            res.status(201).json({ success: true, message: 'Review saved', data: review });
        } catch (err) {
            next(err);
        }
    }

    async upsertPropertyReview(req, res, next) {
        try {
            const clientId = getClientId(req);
            if (!clientId) throw ApiError.unauthorized();

            const review = await reviewService.upsertPropertyReview({
                clientId,
                propertyId: req.params.id,
                score: req.body.score,
                comment: req.body.comment,
                appointmentId: req.body.appointment_id || req.body.appointmentId || undefined,
            });

            res.status(201).json({ success: true, message: 'Review saved', data: review });
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new ReviewController();

