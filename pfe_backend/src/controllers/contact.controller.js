const ApiError = require('../utils/ApiError');
const emailSenderService = require('../services/emailSender.service');

class ContactController {
    async sendConsultationRequest(req, res, next) {
        try {
            const result = await emailSenderService.sendConsultationRequest({
                firstName: req.body.first_name,
                lastName: req.body.last_name,
                email: req.body.email,
                phone: req.body.phone || null,
                message: req.body.message,
            });

            if (!result?.delivered) {
                throw ApiError.internal('Contact email delivery is not configured. Please configure SMTP and try again.');
            }

            res.status(200).json({
                success: true,
                message: 'Consultation request sent successfully.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ContactController();
