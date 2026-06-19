const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
  buildAppointmentsCsvBuffer,
  buildAppointmentsXlsxBuffer,
  buildAppointmentsPdfBuffer,
} = require('../utils/export');

// Handles sanitize format.
function sanitizeFormat(format) {
  const normalized = String(format || '').trim().toLowerCase();

  if (!['csv', 'xlsx', 'pdf'].includes(normalized)) {
    throw ApiError.badRequest('Unsupported export format. Use pdf, csv or xlsx.');
  }

  return normalized;
}

// Builds appointments where.
function buildAppointmentsWhere(query = {}) {
  const where = {};

  if (query.status) where.status = query.status;
  if (query.agent_id) where.agent_id = query.agent_id;
  if (query.client_id) where.client_id = query.client_id;
  if (query.property_id) where.property_id = query.property_id;

  if (query.from_date || query.to_date) {
    where.start_time = {};
    if (query.from_date) where.start_time.gte = new Date(query.from_date);
    if (query.to_date) where.start_time.lte = new Date(query.to_date);
  }

  return where;
}

// Handles sanitize file part.
function sanitizeFilePart(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

// Builds file name.
function buildFileName(base, format, query = {}) {
  const parts = [base];

  if (query.status) parts.push(sanitizeFilePart(query.status));
  if (query.agent_id) parts.push(`agent-${sanitizeFilePart(query.agent_id)}`);
  if (query.from_date) parts.push(sanitizeFilePart(query.from_date).slice(0, 10));
  if (query.to_date) parts.push(sanitizeFilePart(query.to_date).slice(0, 10));

  parts.push(new Date().toISOString().slice(0, 10));

  return `${parts.filter(Boolean).join('-')}.${format}`;
}

class ExportService {
  async getAgentLabel(agentId) {
    if (!agentId) return '';
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { first_name: true, last_name: true },
    });

    if (!agent) return agentId;
    return [agent.first_name, agent.last_name].filter(Boolean).join(' ');
  }

  async exportAppointments({ format, query }) {
    const safeFormat = sanitizeFormat(format);
    const where = buildAppointmentsWhere(query);

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: [{ start_time: 'asc' }, { id: 'asc' }],
      include: {
        agent: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
          },
        },
        client: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
          },
        },
        property: {
          select: {
            id: true,
            title: true,
            address: true,
          },
        },
      },
    });

    const agentLabel = await this.getAgentLabel(query.agent_id);

    let buffer;
    let contentType;

    if (safeFormat === 'csv') {
      buffer = buildAppointmentsCsvBuffer(appointments);
      contentType = 'text/csv; charset=utf-8';
    } 
    else if (safeFormat === 'xlsx') {
      buffer = buildAppointmentsXlsxBuffer(appointments);
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } 
    else {
      buffer = await buildAppointmentsPdfBuffer(appointments, {
        ...query,
        agent_label: agentLabel,
      });
      contentType = 'application/pdf';
    }

    return {
      buffer,
      contentType,
      fileName: buildFileName('appointments-export', safeFormat, query),
      total: appointments.length,
    };
  }
}

module.exports = new ExportService();