const exportService = require('../services/export.service');
const auditLogger = require('../services/auditLogger.service');

class ExportController {
  async exportAppointments(req, res, next) {
    try {
      const query = { ...req.query };
      const format = query.format;

      delete query.format;
      delete query.view;
      delete query.date;
      delete query.layout;
      delete query.page;
      delete query.limit;

      const result = await exportService.exportAppointments({
        format,
        query,
      });

      await auditLogger.log({
        req,
        action: 'APPOINTMENTS_EXPORT',
        targetResource: 'EXPORT',
        targetId: null,
        summary: `Appointments were exported as ${format}.`,
        severity: 'INFO',
        metadata: {
          format,
          total: result.total,
          fileName: result.fileName,
          filters: query,
        },
      });

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
      res.setHeader('X-Export-Count', String(result.total));

      return res.status(200).send(result.buffer);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ExportController();
