const questionnaireService = require('../services/Questionnaire.service');
const auditLogger = require('../services/auditLogger.service');

class QuestionnaireController {
  /**
   * POST /api/questionnaires/:questionnaireId/submissions
   * Body: { property_id, appointment_id?, answers: [...] }
   */
  async submitAnswers(req, res, next) {
    try {
      const { questionnaireId } = req.params;
      const clientId = req.client.id;
      const { property_id, appointment_id, answers } = req.body;

      const submission = await questionnaireService.submitAnswers({
        questionnaireId,
        clientId,
        propertyId: property_id,
        appointmentId: appointment_id ?? null,
        answers,
      });

      await auditLogger.log({
        req,
        action: 'QUESTIONNAIRE_SUBMISSION_CREATE',
        targetResource: 'QUESTIONNAIRE_SUBMISSION',
        targetId: submission.id,
        summary: 'Client submitted a property questionnaire.',
        severity: 'INFO',
        metadata: {
          questionnaireId,
          clientId,
          propertyId: property_id,
          appointmentId: appointment_id ?? null,
        },
      });

      return res.status(201).json({
        success: true,
        data: submission,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/questionnaires/:questionnaireId/submissions
   * Query: page, limit
   */
  async listSubmissions(req, res, next) {
    try {
      const { questionnaireId } = req.params;
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));

      const result = await questionnaireService.listSubmissions({
        questionnaireId,
        page,
        limit,
      });

      if (req.staff) {
        await auditLogger.log({
          req,
          action: 'QUESTIONNAIRE_SUBMISSION_LIST',
          targetResource: 'QUESTIONNAIRE',
          targetId: questionnaireId,
          summary: 'Questionnaire submissions were viewed.',
          severity: 'INFO',
          metadata: {
            questionnaireId,
            page,
            limit,
          },
        });
      }

      return res.status(200).json({
        success: true,
        data: result.submissions,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/questionnaires/:questionnaireId/submissions/:submissionId
   */
  async getSubmission(req, res, next) {
    try {
      const { questionnaireId, submissionId } = req.params;

      const submission = await questionnaireService.getSubmission({
        questionnaireId,
        submissionId,
      });

      if (req.staff) {
        await auditLogger.log({
          req,
          action: 'QUESTIONNAIRE_SUBMISSION_VIEW',
          targetResource: 'QUESTIONNAIRE_SUBMISSION',
          targetId: submissionId,
          summary: 'Questionnaire submission details were viewed.',
          severity: 'INFO',
          metadata: {
            questionnaireId,
            submissionId,
          },
        });
      }

      return res.status(200).json({
        success: true,
        data: submission,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/questionnaires/properties/:propertyId/booking-status
   * Client checks whether they should skip the questionnaire for this property.
   */
  async getPropertyBookingStatus(req, res, next) {
    try {
      const clientId = req.client.id;
      const { propertyId } = req.params;

      const status = await questionnaireService.getPropertyBookingStatus({
        clientId,
        propertyId,
      });

      return res.status(200).json({
        success: true,
        data: status,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new QuestionnaireController();
