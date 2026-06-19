const recommendationService = require('../services/recommendationPython.service');

class RecommendationController {
    async chat(req, res, next) {
        try {
            const data = await recommendationService.chat({
                message: req.body.message,
                history: req.body.history || [],
                locale: req.body.locale || null,
                clientId: req.auth?.clientId || null,
            });

            res.json({
                success: true,
                data,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new RecommendationController();
