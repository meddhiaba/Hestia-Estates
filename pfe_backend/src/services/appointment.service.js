const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const calendarAvailabilityService = require('./calendarAvailability.service');
const { triggerAppointmentSideEffects } = require('./integration.service');
const {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    formatTimeFromUtcDate,
    resolveWorkingHoursRange,
} = require('../utils/workingHours');
const {
    normalizeNoteValue,
    serializeAppointmentNotes,
    updateClientNotePreservingAgentNote,
    updateAgentNotePreservingClientNote,
    applyEarlyCompletionReason,
} = require('../utils/appointmentNotes');

const ACTIVE_APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED'];
const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];
const LUNCH_BREAK_START = '12:00';
const LUNCH_BREAK_END = '13:00';

// Handles overlaps range.
function overlapsRange(startA, endA, startB, endB) {
    return startA < endB && endA > startB;
}

// Builds day time.
function buildDayTime(date, hhmm) {
    const [hour, minute] = String(hhmm).split(':').map(Number);
    const out = new Date(date);
    out.setHours(hour, minute, 0, 0);
    return out;
}

// Handles schedule rule error message.
function scheduleRuleErrorMessage(reason) {
    if (reason === 'day_off') {
        return "L'agent n'est pas disponible ce jour-la.";
    }
    if (reason === 'outside_working_hours') {
        return "Le rendez-vous est en dehors des heures de travail de l'agent.";
    }
    if (reason === 'lunch_break') {
        return "L'agent est en pause dejeuner entre 12:00 et 13:00.";
    }
    return "Le rendez-vous ne respecte pas les regles de disponibilite de l'agent.";
}

function appointmentConflictErrorMessage(source) {
    if (source === 'google' || source === 'mixed') {
        return "L'agent est occupe sur Google Calendar pendant ce creneau horaire.";
    }
    return "L'agent a deja un rendez-vous sur ce creneau horaire.";
}

function hasDeletedAgent(agent) {
    return !agent || agent.deleted_at || agent.status === 'DELETED';
}

function hasDeletedClient(client) {
    return !client || client.deleted_at;
}

function hasDeletedProperty(property) {
    return !property || property.deleted_at;
}

// Handles check agent schedule.
function checkAgentSchedule(agent, startTime, endTime) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return { ok: false, reason: 'invalid_range' };
    }

    // Fallback to business default when agent-specific working days are not configured.
    const workingDays = Array.isArray(agent?.working_days) && agent.working_days.length
        ? agent.working_days
        : DEFAULT_WORKING_DAYS;

    if (!workingDays.includes(start.getDay())) {
        return { ok: false, reason: 'day_off' };
    }

    // Resolve invalid/missing working-hours payloads to a safe operational range.
    const resolvedHours = resolveWorkingHoursRange(
        formatTimeFromUtcDate(agent?.working_hours_start) || DEFAULT_WORKING_HOURS_START,
        formatTimeFromUtcDate(agent?.working_hours_end) || DEFAULT_WORKING_HOURS_END,
        { defaultWhenMissing: true }
    );

    const workStart = buildDayTime(start, resolvedHours.ok ? resolvedHours.start : DEFAULT_WORKING_HOURS_START);
    const workEnd = buildDayTime(start, resolvedHours.ok ? resolvedHours.end : DEFAULT_WORKING_HOURS_END);

    if (start < workStart || end > workEnd) {
        return { ok: false, reason: 'outside_working_hours' };
    }

    const lunchStart = buildDayTime(start, LUNCH_BREAK_START);
    const lunchEnd = buildDayTime(start, LUNCH_BREAK_END);
    if (overlapsRange(start, end, lunchStart, lunchEnd)) {
        return { ok: false, reason: 'lunch_break' };
    }

    return { ok: true };
}

/**
 * Appointment Service
 * Handles all business logic for appointment CRUD operations.
 */
class AppointmentService {
    /**
     * Create a new appointment.
     */
    async create(data) {
        if (Object.prototype.hasOwnProperty.call(data, 'notes')) {
            data.notes = serializeAppointmentNotes({
                clientNote: data.notes,
            });
        }

        // Verify agent exists
        const agent = await prisma.agent.findUnique({
            where: { id: data.agent_id },
        });
        if (!agent || agent.deleted_at || agent.status === 'DELETED') {
            throw ApiError.notFound('Agent not found');
        }

        // Verify client exists
        const client = await prisma.client.findUnique({
            where: { id: data.client_id },
        });
        if (!client || client.deleted_at) throw ApiError.notFound('Client not found');

        // Verify property exists
        const property = await prisma.property.findUnique({
            where: { id: data.property_id },
        });
        if (!property || property.deleted_at) throw ApiError.notFound('Property not found');

        // Convert string dates to Date objects
        data.start_time = new Date(data.start_time);
        data.end_time = new Date(data.end_time);
        if (data.end_time <= data.start_time) {
            throw ApiError.badRequest("L'heure de fin doit etre apres l'heure de debut.");
        }

        const scheduleCheck = checkAgentSchedule(agent, data.start_time, data.end_time);
        if (!scheduleCheck.ok) {
            throw ApiError.badRequest(scheduleRuleErrorMessage(scheduleCheck.reason));
        }

        // Check for scheduling conflicts with the same agent
        // Hard conflict check to prevent double-booking the same agent time window.
        const conflict = await calendarAvailabilityService.findConflict({
            agentId: data.agent_id,
            start: data.start_time,
            end: data.end_time,
            timezone: agent.timezone || 'Africa/Tunis',
            strict: undefined,
        });

        if (conflict) {
            throw ApiError.conflict('L\'agent a déjà un rendez-vous sur ce créneau horaire');
        }

        return prisma.appointment.create({
            data,
            include: {
                agent: { select: { id: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });
    }

    /**
     * Get a single appointment by ID.
     */
    async getById(id) {
        const appointment = await prisma.appointment.findUnique({
            where: { id },
            include: {
                agent: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        phone: true,
                        status: true,
                        deleted_at: true,
                    },
                },
                client: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        phone: true,
                        deleted_at: true,
                    },
                },
                property: {
                    select: {
                        id: true,
                        title: true,
                        address: true,
                        price: true,
                        status: true,
                        deleted_at: true,
                    },
                },
            },
        });

        if (
            !appointment ||
            appointment.deleted_at ||
            hasDeletedAgent(appointment.agent) ||
            hasDeletedClient(appointment.client) ||
            hasDeletedProperty(appointment.property)
        ) {
            throw ApiError.notFound('Appointment not found');
        }

        return {
            ...appointment,
            agent: {
                id: appointment.agent.id,
                first_name: appointment.agent.first_name,
                last_name: appointment.agent.last_name,
                email: appointment.agent.email,
                phone: appointment.agent.phone,
            },
            client: {
                id: appointment.client.id,
                first_name: appointment.client.first_name,
                last_name: appointment.client.last_name,
                email: appointment.client.email,
                phone: appointment.client.phone,
            },
            property: {
                id: appointment.property.id,
                title: appointment.property.title,
                address: appointment.property.address,
                price: appointment.property.price,
                status: appointment.property.status,
            },
        };
    }

    /**
     * List appointments with filters and pagination.
     */
    async list(queryParams) {
        const { skip, take, page, limit } = getPagination(queryParams);

        const where = {
            deleted_at: null,
            agent: {
                is: {
                    deleted_at: null,
                    status: { not: 'DELETED' },
                },
            },
            client: {
                is: {
                    deleted_at: null,
                },
            },
            property: {
                is: {
                    deleted_at: null,
                    agent: {
                        is: {
                            deleted_at: null,
                            status: { not: 'DELETED' },
                        },
                    },
                },
            },
        };

        if (queryParams.status) where.status = queryParams.status;
        if (queryParams.agent_id) where.agent_id = queryParams.agent_id;
        if (queryParams.client_id) where.client_id = queryParams.client_id;
        if (queryParams.property_id) where.property_id = queryParams.property_id;

        // Date range filter
        if (queryParams.from_date || queryParams.to_date) {
            where.start_time = {};
            if (queryParams.from_date) {
                where.start_time.gte = new Date(queryParams.from_date);
            }
            if (queryParams.to_date) {
                where.start_time.lte = new Date(queryParams.to_date);
            }
        }

        const [data, total] = await Promise.all([
            prisma.appointment.findMany({
                where,
                skip,
                take,
                orderBy: { start_time: 'desc' },
                include: {
                    agent: { select: { id: true, first_name: true, last_name: true } },
                    client: { select: { id: true, first_name: true, last_name: true } },
                    property: {
                        select: {
                            id: true,
                            title: true,
                            questionnaire: {
                                select: { id: true },
                            },
                        },
                    },
                    questionnaire_submissions: {
                        select: { id: true },
                        take: 1,
                    },
                },
            }),
            prisma.appointment.count({ where }),
        ]);

        const mapped = data.map((appointment) => ({
            ...appointment,
            questionnaire_id: appointment.property?.questionnaire?.id ?? null,
            questionnaire_submission_id: appointment.questionnaire_submissions?.[0]?.id ?? null,
            questionnaire_submissions: undefined,
        }));

        return paginatedResponse(mapped, total, page, limit);
    }

    /**
     * Update an appointment by ID.
     */
    async update(id, data) {
        const existing = await this.getById(id);

        if (data.start_time) data.start_time = new Date(data.start_time);
        if (data.end_time) data.end_time = new Date(data.end_time);
        if (Object.prototype.hasOwnProperty.call(data, 'notes')) {
            data.notes = updateClientNotePreservingAgentNote(existing.notes, data.notes);
        }

        const nextAgentId = data.agent_id || existing.agent_id;
        const nextStart = data.start_time || existing.start_time;
        const nextEnd = data.end_time || existing.end_time;

        if (nextEnd <= nextStart) {
            throw ApiError.badRequest("L'heure de fin doit etre apres l'heure de debut.");
        }

        const agent = await prisma.agent.findUnique({
            where: { id: nextAgentId },
        });
        if (!agent || agent.deleted_at || agent.status === 'DELETED') {
            throw ApiError.notFound('Agent not found');
        }

        const scheduleCheck = checkAgentSchedule(agent, nextStart, nextEnd);
        if (!scheduleCheck.ok) {
            throw ApiError.badRequest(scheduleRuleErrorMessage(scheduleCheck.reason));
        }

        const conflict = await calendarAvailabilityService.findConflict({
            agentId: nextAgentId,
            start: nextStart,
            end: nextEnd,
            excludeAppointmentId: id,
            timezone: agent.timezone || 'Africa/Tunis',
            strict: undefined,
        });

        if (conflict) {
            throw ApiError.conflict(appointmentConflictErrorMessage(conflict.source));
        }

        return prisma.appointment.update({
            where: { id },
            data,
            include: {
                agent: { select: { id: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true } },
                property: { select: { id: true, title: true } },
            },
        });
    }

    /**
     * Update appointment note only (no scheduling/availability checks).
     */
    async updateNote(id, notes) {
        const existing = await this.getById(id);

        return prisma.appointment.update({
            where: { id },
            data: {
                notes: updateClientNotePreservingAgentNote(existing.notes, notes),
            },
            include: {
                agent: { select: { id: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true } },
                property: { select: { id: true, title: true } },
            },
        });
    }

    /**
     * Update the assigned agent's note without changing the client note.
     */
    async updateAgentNote(id, notes, actor = {}) {
        const existing = await this.getById(id);

        if (actor.role !== 'AGENT') {
            throw ApiError.forbidden('Only agents can edit their appointment notes');
        }

        if (!actor.agentId || actor.agentId !== existing.agent_id) {
            throw ApiError.forbidden('Forbidden');
        }

        return prisma.appointment.update({
            where: { id },
            data: {
                notes: updateAgentNotePreservingClientNote(existing.notes, notes),
            },
            include: {
                agent: { select: { id: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true } },
                property: { select: { id: true, title: true } },
            },
        });
    }

    /**
     * Cancel an appointment by the assigned agent without soft-deleting it.
     */
    async cancelByAgent(id, actor = {}) {
        const existing = await prisma.appointment.findUnique({
            where: { id },
            include: {
                agent: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        google_calendar_id: true,
                        working_days: true,
                        working_hours_start: true,
                        working_hours_end: true,
                        timezone: true,
                    },
                },
                client: {
                    select: {
                        id: true,
                        email: true,
                        phone: true,
                        first_name: true,
                        last_name: true,
                    },
                },
                property: {
                    select: {
                        id: true,
                        title: true,
                        address: true,
                        agent: {
                            select: {
                                id: true,
                                email: true,
                                google_calendar_id: true,
                                working_days: true,
                                working_hours_start: true,
                                working_hours_end: true,
                                timezone: true,
                            },
                        },
                    },
                },
            },
        });

        if (!existing || existing.deleted_at) {
            throw ApiError.notFound('Appointment not found');
        }

        if (actor.role !== 'AGENT') {
            throw ApiError.forbidden('Only agents can cancel appointments from this endpoint');
        }

        if (!actor.agentId || actor.agentId !== existing.agent_id) {
            throw ApiError.forbidden('Forbidden');
        }

        if (existing.status === 'CANCELLED') {
            throw ApiError.badRequest('Appointment is already cancelled');
        }

        if (existing.status === 'COMPLETED') {
            throw ApiError.badRequest('Completed appointments cannot be cancelled');
        }

        if (new Date(existing.end_time).getTime() <= Date.now()) {
            throw ApiError.badRequest('Past appointments cannot be cancelled');
        }

        const cancelledAppointment = await prisma.appointment.update({
            where: { id },
            data: {
                status: 'CANCELLED',
                reminder_sent_24h: false,
                reminder_sent_12h: false,
            },
            include: {
                agent: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
                client: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
                property: { select: { id: true, title: true, address: true, status: true } },
            },
        });

        let sideEffects = null;

        try {
            sideEffects = await triggerAppointmentSideEffects({
                appointment: {
                    ...existing,
                    status: 'CANCELLED',
                },
                property: existing.property,
                clientId: existing.client_id,
                client: existing.client,
                event: 'appointment_cancelled',
                sideEffectsOptions: { createGoogleMeet: false },
            });
        } catch (error) {
            sideEffects = {
                ok: false,
                error: error instanceof Error ? error.message : 'Unknown side effects error',
            };
        }

        return {
            appointment: cancelledAppointment,
            sideEffects,
        };
    }

    /**
     * Mark an appointment as completed by the assigned agent.
     */
    async completeByAgent(id, actor = {}) {
        const existing = await this.getById(id);

        if (actor.role !== 'AGENT') {
            throw ApiError.forbidden('Only agents can complete appointments from this endpoint');
        }

        if (!actor.agentId || actor.agentId !== existing.agent_id) {
            throw ApiError.forbidden('Forbidden');
        }

        if (existing.status === 'CANCELLED') {
            throw ApiError.badRequest('Cancelled appointments cannot be completed');
        }

        if (existing.status === 'COMPLETED') {
            throw ApiError.badRequest('Appointment is already completed');
        }

        const now = Date.now();
        const startTime = new Date(existing.start_time).getTime();
        const endTime = new Date(existing.end_time).getTime();

        if (now < startTime) {
            throw ApiError.badRequest('Appointments can only be completed after they start');
        }

        const completedDuringAppointment = now < endTime;
        const completionReason = normalizeNoteValue(actor.completionNote);

        if (completedDuringAppointment && !completionReason) {
            throw ApiError.badRequest('A completion note is required before the appointment end time');
        }

        const nextNotes = completedDuringAppointment
            ? applyEarlyCompletionReason(existing.notes, completionReason)
            : existing.notes;

        const appointment = await prisma.appointment.update({
            where: { id },
            data: {
                status: 'COMPLETED',
                notes: nextNotes,
                reminder_sent_24h: false,
                reminder_sent_12h: false,
            },
            include: {
                agent: { select: { id: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true } },
                property: { select: { id: true, title: true } },
            },
        });

        return {
            appointment,
            completedDuringAppointment,
        };
    }

    /**
     * Delete an appointment by ID.
     */
    async delete(id) {
        await this.getById(id);
        return prisma.appointment.update({
            where: { id },
            data: {
                status: 'CANCELLED',
                deleted_at: new Date(),
            },
        });
    }
}

module.exports = new AppointmentService();
