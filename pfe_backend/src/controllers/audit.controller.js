const auditService = require('../services/audit.service');

class AuditController {
    async list(req, res, next) {
        try {
            const result = await auditService.list(req.query);
            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AuditController();
