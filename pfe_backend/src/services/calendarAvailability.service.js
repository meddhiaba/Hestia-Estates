const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    formatTimeFromUtcDate,
    resolveWorkingHoursRange,
} = require('../utils/workingHours');

const ACTIVE_APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED'];
const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];
const GOOGLE_BUSY_WEBHOOK_PATH = 'google-calendar-busy';

function parseBooleanEnv(value, fallback = false) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return fallback;
    if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
    return fallback;
}

function normalizeHttpUrlCandidate(rawValue) {
    const value = String(rawValue || '').trim().replace(/^["']|["']$/g, '');

    if (!value) return null;
    if (/^(undefined|null)$/i.test(value)) return null;
    if (!/^https?:\/\//i.test(value)) return null;

    try {
        const parsed = new URL(value);
        return parsed.href.replace(/\/+$/, '');
    } catch {
        return null;
    }
}

function buildWebhookUrlFromBase(baseUrl, path, testMode) {
    const normalizedBase = normalizeHttpUrlCandidate(baseUrl);
    if (!normalizedBase) return null;

    if (normalizedBase.endsWith(`/${path}`)) return normalizedBase;
    if (/\/webhook(?:-test)?$/i.test(normalizedBase)) return `${normalizedBase}/${path}`;

    const webhookType = testMode ? 'webhook-test' : 'webhook';
    return `${normalizedBase}/${webhookType}/${path}`;
}

function resolveGoogleBusyWebhookUrl(env = process.env) {
    const explicitUrl = normalizeHttpUrlCandidate(env.N8N_GOOGLE_BUSY_WEBHOOK_URL);
    if (explicitUrl) return explicitUrl;

    const testMode = parseBooleanEnv(env.n8ntest, false);
    const baseCandidates = [
        env.N8N_WEBHOOK_BASE_URL,
        env.N8N_BASE_URL,
        env.NGROK_URL,
        env.WEBHOOK_URL,
    ];

    for (const candidate of baseCandidates) {
        const resolved = buildWebhookUrlFromBase(candidate, GOOGLE_BUSY_WEBHOOK_PATH, testMode);
        if (resolved) return resolved;
    }

    return null;
}

function resolveStrictMode(strict) {
    if (typeof strict === 'boolean') return strict;
    return parseBooleanEnv(process.env.GOOGLE_AVAILABILITY_STRICT, false);
}

function toDateOrNull(value) {
    const parsed = value instanceof Date ? new Date(value) : new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
}

function intervalOverlaps(startA, endA, startB, endB) {
    return startA < endB && endA > startB;
}

function normalizeInterval(interval, source) {
    const start = toDateOrNull(interval?.start || interval?.start_time);
    const end = toDateOrNull(interval?.end || interval?.end_time);
    if (!start || !end || end <= start) return null;
    return { start, end, source };
}

function mergeBusyIntervals(intervals = []) {
    const sorted = intervals
        .map((interval) => normalizeInterval(interval, interval?.source || 'unknown'))
        .filter(Boolean)
        .sort((a, b) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime());

    if (sorted.length === 0) return [];

    const merged = [sorted[0]];
    for (let index = 1; index < sorted.length; index += 1) {
        const current = sorted[index];
        const last = merged[merged.length - 1];

        if (current.start.getTime() <= last.end.getTime()) {
            if (current.end.getTime() > last.end.getTime()) {
                last.end = current.end;
            }
            if (last.source !== current.source) {
                last.source = 'mixed';
            }
            continue;
        }

        merged.push(current);
    }

    return merged;
}

function serializeInterval(interval) {
    return {
        start: interval.start.toISOString(),
        end: interval.end.toISOString(),
        source: interval.source,
    };
}

class CalendarAvailabilityService {
    async getAgentAvailabilityProfile(agentId) {
        return prisma.agent.findUnique({
            where: { id: agentId },
            select: {
                id: true,
                email: true,
                google_calendar_id: true,
                working_days: true,
                working_hours_start: true,
                working_hours_end: true,
                timezone: true,
            },
        });
    }

    async getInternalBusyIntervals({ agentId, from, to, excludeAppointmentId = null }) {
        const rows = await prisma.appointment.findMany({
            where: {
                agent_id: agentId,
                status: { in: ACTIVE_APPOINTMENT_STATUSES },
                deleted_at: null,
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
                start_time: { lt: to },
                end_time: { gt: from },
                ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
            },
            select: { start_time: true, end_time: true },
            orderBy: { start_time: 'asc' },
        });

        return rows
            .map((row) => normalizeInterval({ start: row.start_time, end: row.end_time }, 'db'))
            .filter(Boolean);
    }

    async getGoogleBusyIntervals({
        agent,
        agentId,
        from,
        to,
        timezone = 'Africa/Tunis',
        strict = false,
    }) {
        const webhookUrl = resolveGoogleBusyWebhookUrl(process.env);
        const calendarId = String(agent?.google_calendar_id || agent?.email || '').trim();

        if (!calendarId) {
            return {
                ok: false,
                skipped: true,
                reason: 'missing_calendar_id',
                intervals: [],
            };
        }

        if (!webhookUrl) {
            return {
                ok: false,
                skipped: true,
                reason: 'missing_webhook_url',
                intervals: [],
            };
        }

        try {
            const integrationKey = String(process.env.N8N_INTEGRATION_KEY || '').trim();
            const response = await fetch(webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(integrationKey ? { 'x-integration-key': integrationKey } : {}),
                },
                body: JSON.stringify({
                    agentId,
                    calendarId,
                    from: from.toISOString(),
                    to: to.toISOString(),
                    timezone,
                }),
            });

            const rawText = await response.text().catch(() => '');
            const payload = rawText ? JSON.parse(rawText) : {};

            if (!response.ok) {
                return {
                    ok: false,
                    skipped: false,
                    reason: 'webhook_error',
                    status: response.status,
                    error: payload?.message || rawText || `Webhook responded with ${response.status}`,
                    intervals: [],
                };
            }

            const rawBusy = Array.isArray(payload?.busy)
                ? payload.busy
                : Array.isArray(payload?.data?.busy)
                    ? payload.data.busy
                    : Array.isArray(payload?.busy_intervals)
                        ? payload.busy_intervals
                        : [];

            const intervals = rawBusy
                .map((item) => normalizeInterval(item, 'google'))
                .filter(Boolean);

            return {
                ok: true,
                skipped: false,
                reason: null,
                intervals,
            };
        } catch (error) {
            return {
                ok: false,
                skipped: false,
                reason: 'fetch_failed',
                error: error instanceof Error ? error.message : 'Unknown Google availability error',
                intervals: [],
            };
        }
    }

    async getAvailabilityContext({
        agentId,
        from,
        to,
        timezone = 'Africa/Tunis',
        excludeAppointmentId = null,
        strict,
    }) {
        const strictMode = resolveStrictMode(strict);
        const agent = await this.getAgentAvailabilityProfile(agentId);
        if (!agent) return null;

        const workingDays = Array.isArray(agent.working_days) && agent.working_days.length > 0
            ? agent.working_days
            : DEFAULT_WORKING_DAYS;

        const normalizedHours = resolveWorkingHoursRange(
            formatTimeFromUtcDate(agent.working_hours_start) || DEFAULT_WORKING_HOURS_START,
            formatTimeFromUtcDate(agent.working_hours_end) || DEFAULT_WORKING_HOURS_END,
            { defaultWhenMissing: true }
        );

        const internalBusyIntervals = await this.getInternalBusyIntervals({
            agentId,
            from,
            to,
            excludeAppointmentId,
        });

        const googleAvailability = await this.getGoogleBusyIntervals({
            agent,
            agentId,
            from,
            to,
            timezone: agent.timezone || timezone,
            strict: strictMode,
        });

        if (strictMode && !googleAvailability.ok) {
            throw ApiError.serviceUnavailable(
                'Google Calendar availability could not be verified right now. Please try again later.'
            );
        }

        if (!googleAvailability.ok) {
            const details = googleAvailability.error ? ` (${googleAvailability.error})` : '';
            console.warn(
                `[google-availability] agent=${agentId} degraded reason=${googleAvailability.reason || 'unknown'}${details}`
            );
        }

        const busyIntervals = mergeBusyIntervals([
            ...internalBusyIntervals,
            ...googleAvailability.intervals,
        ]);

        return {
            agent,
            timezone: agent.timezone || timezone,
            workingDays,
            workingHours: normalizedHours.ok
                ? {
                    start: normalizedHours.start,
                    end: normalizedHours.end,
                    startMinutes: normalizedHours.startMinutes,
                    endMinutes: normalizedHours.endMinutes,
                }
                : {
                    start: DEFAULT_WORKING_HOURS_START,
                    end: DEFAULT_WORKING_HOURS_END,
                    startMinutes: 8 * 60,
                    endMinutes: 18 * 60,
                },
            busyIntervals,
            existing: busyIntervals.map((interval) => ({
                start_time: interval.start,
                end_time: interval.end,
                source: interval.source,
            })),
            googleAvailability: {
                checked: googleAvailability.ok,
                degraded: !googleAvailability.ok,
                reason: googleAvailability.reason || null,
            },
        };
    }

    async findConflict({
        agentId,
        start,
        end,
        excludeAppointmentId = null,
        timezone = 'Africa/Tunis',
        strict,
    }) {
        const startDate = toDateOrNull(start);
        const endDate = toDateOrNull(end);
        if (!startDate || !endDate || endDate <= startDate) {
            return null;
        }

        const context = await this.getAvailabilityContext({
            agentId,
            from: startDate,
            to: endDate,
            timezone,
            excludeAppointmentId,
            strict,
        });

        if (!context) return null;

        return context.busyIntervals.find((interval) => intervalOverlaps(interval.start, interval.end, startDate, endDate)) || null;
    }
}

module.exports = new CalendarAvailabilityService();
module.exports._private = {
    mergeBusyIntervals,
    normalizeHttpUrlCandidate,
    buildWebhookUrlFromBase,
    resolveGoogleBusyWebhookUrl,
    parseBooleanEnv,
    serializeInterval,
};
