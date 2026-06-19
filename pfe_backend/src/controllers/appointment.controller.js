const appointmentService = require('../services/appointment.service');
const auditLogger = require('../services/auditLogger.service');
const ApiError = require('../utils/ApiError');
const { parseAppointmentNotes, normalizeNoteValue } = require('../utils/appointmentNotes');

// Returns auth role.
function getAuthRole(req) {
    if (req.actor?.role) return req.actor.role;
    if (req.auth?.role) return req.auth.role;
    return null;
}

// Returns client id.
function getClientId(req) {
    return req.auth?.clientId || req.actor?.clientId || null;
}

// Returns agent id.
function getAgentId(req) {
    if (req.staff?.role === 'AGENT') return req.staff.agent?.id || null;
    if (req.actor?.role === 'AGENT') {
        return req.actor.staff?.agent?.id || req.actor.staffId || null;
    }
    return null;
}

// Handles assert can access appointment.
function assertCanAccessAppointment(req, appointment) {
    const role = getAuthRole(req);

    if (role === 'ADMIN') return;

    if (role === 'CLIENT') {
        const clientId = getClientId(req);
        if (!clientId || appointment.client_id !== clientId) {
            throw ApiError.forbidden('Forbidden');
        }
        return;
    }

    if (role === 'AGENT') {
        const agentId = getAgentId(req);
        if (!agentId || appointment.agent_id !== agentId) {
            throw ApiError.forbidden('Forbidden');
        }
        return;
    }

    throw ApiError.unauthorized('Missing token');
}

// Handles sanitize side effects.
function sanitizeSideEffects(sideEffects) {
    if (!sideEffects || typeof sideEffects !== 'object') return null;

    return {
        ok: Boolean(sideEffects.ok),
        skipped: sideEffects.skipped === undefined ? undefined : Boolean(sideEffects.skipped),
        status: typeof sideEffects.status === 'number' ? sideEffects.status : null,
        reason: sideEffects.reason ? String(sideEffects.reason) : null,
        error: sideEffects.error ? String(sideEffects.error) : null,
    };
}

// Returns role-aware appointment notes for API responses.
function presentAppointmentForRole(role, appointment) {
    if (!appointment || typeof appointment !== 'object') return appointment;

    const { clientNote, agentNote } = parseAppointmentNotes(appointment.notes);
    const canSeeAgentNote = role === 'ADMIN' || role === 'AGENT';

    return {
        ...appointment,
        notes: clientNote,
        client_note: clientNote,
        agent_note: canSeeAgentNote ? agentNote : null,
    };
}

// Returns audit log friendly note details.
function presentNoteChanges(appointment) {
    const { clientNote, agentNote } = parseAppointmentNotes(appointment?.notes);
    return {
        client_note: clientNote,
        agent_note: agentNote,
    };
}

/**
 * Appointment Controller
 * Handles HTTP request/response for appointment endpoints.
 */
class AppointmentController {
    /**
     * POST /api/appointments
     */
    async create(req, res, next) {
        try {
            const role = getAuthRole(req);
            const payload = { ...req.body };

            if (role === 'CLIENT') {
                const clientId = getClientId(req);
                if (payload.client_id && payload.client_id !== clientId) {
                    throw ApiError.forbidden('Forbidden');
                }
                payload.client_id = clientId;
            } else if (role === 'AGENT') {
                const agentId = getAgentId(req);
                if (payload.agent_id && payload.agent_id !== agentId) {
                    throw ApiError.forbidden('Forbidden');
                }
                payload.agent_id = agentId;
            } else if (role !== 'ADMIN') {
                throw ApiError.unauthorized('Missing token');
            }

            const appointment = await appointmentService.create(payload);

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_CREATE',
                targetResource: 'APPOINTMENT',
                targetId: appointment.id,
                summary: `Appointment was created for property "${appointment.property?.title || appointment.property_id}".`,
                severity: 'INFO',
                changes: {
                    before: null,
                    after: appointment,
                },
            });

            res.status(201).json({
                success: true,
                message: 'Appointment created successfully',
                data: presentAppointmentForRole(role, appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/appointments/:id
     */
    async getById(req, res, next) {
        try {
            const appointment = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, appointment);
            const role = getAuthRole(req);

            res.json({
                success: true,
                data: presentAppointmentForRole(role, appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/appointments
     */
    async list(req, res, next) {
        try {
            const role = getAuthRole(req);
            const query = { ...req.query };

            if (role === 'CLIENT') {
                const clientId = getClientId(req);
                if (query.client_id && query.client_id !== clientId) {
                    throw ApiError.forbidden('Forbidden');
                }
                query.client_id = clientId;
            } else if (role === 'AGENT') {
                const agentId = getAgentId(req);
                if (query.agent_id && query.agent_id !== agentId) {
                    throw ApiError.forbidden('Forbidden');
                }
                query.agent_id = agentId;
            } else if (role !== 'ADMIN') {
                throw ApiError.unauthorized('Missing token');
            }

            const result = await appointmentService.list(query);
            res.json({
                success: true,
                ...result,
                data: Array.isArray(result.data)
                    ? result.data.map((appointment) => presentAppointmentForRole(role, appointment))
                    : [],
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/appointments/:id
     */
    async update(req, res, next) {
        try {
            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);
            const role = getAuthRole(req);

            if (role === 'AGENT') {
                throw ApiError.forbidden('Agents cannot edit or reschedule appointments from this endpoint');
            }

            if ('client_id' in req.body) delete req.body.client_id;
            if (role === 'AGENT' && 'agent_id' in req.body) delete req.body.agent_id;

            const appointment = await appointmentService.update(req.params.id, req.body);

            const statusChanged = existing.status !== appointment.status;
            const summary = statusChanged
                ? `Appointment status changed from ${existing.status} to ${appointment.status}.`
                : 'Appointment was updated.';

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_UPDATE',
                targetResource: 'APPOINTMENT',
                targetId: appointment.id,
                summary,
                severity: String(appointment.status) === 'CANCELLED' ? 'WARNING' : 'INFO',
                changes: {
                    before: existing,
                    after: appointment,
                },
            });

            res.json({
                success: true,
                message: 'Appointment updated successfully',
                data: presentAppointmentForRole(role, appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/appointments/:id/note
     * Client-only note update that bypasses scheduling validation.
     */
    async updateNote(req, res, next) {
        try {
            if (getAuthRole(req) !== 'CLIENT') {
                throw ApiError.forbidden('Only clients can edit appointment notes');
            }

            if (!Object.prototype.hasOwnProperty.call(req.body, 'notes')) {
                throw ApiError.badRequest('Les notes sont requises');
            }

            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);

            const rawNote = req.body.notes;
            const normalizedNote = normalizeNoteValue(rawNote);
            const appointment = await appointmentService.updateNote(
                req.params.id,
                normalizedNote,
            );

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_UPDATE',
                targetResource: 'APPOINTMENT',
                targetId: appointment.id,
                summary: 'Appointment note was updated by the client.',
                severity: 'INFO',
                changes: {
                    before: presentNoteChanges(existing),
                    after: presentNoteChanges(appointment),
                },
            });

            res.json({
                success: true,
                message: 'Appointment note updated successfully',
                data: presentAppointmentForRole('CLIENT', appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/appointments/:id/agent-note
     */
    async updateAgentNote(req, res, next) {
        try {
            const role = getAuthRole(req);
            if (role !== 'AGENT') {
                throw ApiError.forbidden('Only agents can edit their appointment notes');
            }

            if (!Object.prototype.hasOwnProperty.call(req.body, 'notes')) {
                throw ApiError.badRequest('Les notes sont requises');
            }

            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);

            const normalizedNote = normalizeNoteValue(req.body.notes);
            const appointment = await appointmentService.updateAgentNote(req.params.id, normalizedNote, {
                role,
                agentId: getAgentId(req),
            });

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_UPDATE',
                targetResource: 'APPOINTMENT',
                targetId: appointment.id,
                summary: 'Appointment note was updated by the assigned agent.',
                severity: 'INFO',
                changes: {
                    before: presentNoteChanges(existing),
                    after: presentNoteChanges(appointment),
                },
            });

            res.json({
                success: true,
                message: 'Agent appointment note updated successfully',
                data: presentAppointmentForRole(role, appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/appointments/:id/cancel
     */
    async cancel(req, res, next) {
        try {
            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);

            const role = getAuthRole(req);
            if (role !== 'AGENT') {
                throw ApiError.forbidden('Only agents can cancel appointments from this endpoint');
            }

            const result = await appointmentService.cancelByAgent(req.params.id, {
                role,
                agentId: getAgentId(req),
            });

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_CANCELLED',
                targetResource: 'APPOINTMENT',
                targetId: result.appointment.id,
                summary: 'Appointment was cancelled by the agent.',
                severity: 'WARNING',
                changes: {
                    before: existing,
                    after: result.appointment,
                },
            });

            const sanitizedSideEffects = sanitizeSideEffects(result.sideEffects);

            res.json({
                success: true,
                message: sanitizedSideEffects?.ok === false
                    ? 'Appointment cancelled, but notification delivery may need review'
                    : 'Appointment cancelled successfully',
                data: presentAppointmentForRole(role, result.appointment),
                sideEffects: sanitizedSideEffects,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PATCH /api/appointments/:id/complete
     */
    async complete(req, res, next) {
        try {
            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);

            const role = getAuthRole(req);
            if (role !== 'AGENT') {
                throw ApiError.forbidden('Only agents can complete appointments from this endpoint');
            }

            const result = await appointmentService.completeByAgent(req.params.id, {
                role,
                agentId: getAgentId(req),
                completionNote: req.body.notes,
            });

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_UPDATE',
                targetResource: 'APPOINTMENT',
                targetId: result.appointment.id,
                summary: result.completedDuringAppointment
                    ? 'Appointment was completed early by the assigned agent.'
                    : 'Appointment was completed by the assigned agent.',
                severity: 'INFO',
                changes: {
                    before: {
                        status: existing.status,
                        ...presentNoteChanges(existing),
                    },
                    after: {
                        status: result.appointment.status,
                        ...presentNoteChanges(result.appointment),
                    },
                },
            });

            res.json({
                success: true,
                message: result.completedDuringAppointment
                    ? 'Appointment completed with an early completion note'
                    : 'Appointment completed successfully',
                data: presentAppointmentForRole(role, result.appointment),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * DELETE /api/appointments/:id
     */
    async delete(req, res, next) {
        try {
            const existing = await appointmentService.getById(req.params.id);
            assertCanAccessAppointment(req, existing);

            await appointmentService.delete(req.params.id);

            await auditLogger.log({
                req,
                action: 'APPOINTMENT_CANCELLED',
                targetResource: 'APPOINTMENT',
                targetId: req.params.id,
                summary: 'Appointment was cancelled.',
                severity: 'WARNING',
                changes: {
                    before: existing,
                    after: {
                        status: 'CANCELLED',
                        deleted: true,
                    },
                },
            });

            res.json({
                success: true,
                message: 'Appointment deleted successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AppointmentController();
