const prisma = require('../config/prisma');

const SENSITIVE_KEYS = new Set([
    'password',
    'password_hash',
    'access_token',
    'token',
    'refresh_token',
    'secret',
    'jwt',
    'otp',
    'verification_code',
    'recaptcha',
    'api_key',
    'authorization',
    'cookie',
]);

const FILE_SUMMARY_FIELDS = ['originalname', 'mimetype', 'size', 'fieldname'];
const MAX_REDACTION_DEPTH = 8;

// Handles is plain object.
function isPlainObject(value) {
    return Object.prototype.toString.call(value) === '[object Object]';
}

// Handles should redact key.
function shouldRedactKey(key) {
    return SENSITIVE_KEYS.has(String(key || '').toLowerCase());
}

// Handles summarize file object.
function summarizeFileObject(value) {
    const summary = {};
    for (const field of FILE_SUMMARY_FIELDS) {
        if (value[field] !== undefined && value[field] !== null) {
            summary[field] = value[field];
        }
    }
    return Object.keys(summary).length > 0 ? summary : null;
}

// Handles is file like object.
function isFileLikeObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

    return (
        'originalname' in value ||
        'mimetype' in value ||
        'fieldname' in value ||
        'size' in value ||
        'buffer' in value
    );
}

// Handles sanitize value.
function sanitizeValue(value, seen = new WeakSet(), depth = 0) {
    if (value === null || value === undefined) return value;

    if (depth > MAX_REDACTION_DEPTH) {
        return '[TRUNCATED]';
    }

    if (Buffer.isBuffer(value)) {
        return `[BUFFER_OMITTED:${value.length}]`;
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    if (typeof value === 'bigint') {
        return value.toString();
    }

    if (Array.isArray(value)) {
        return value.map((item) => sanitizeValue(item, seen, depth + 1));
    }

    if (typeof value !== 'object') {
        return value;
    }

    if (seen.has(value)) {
        return '[CIRCULAR]';
    }

    seen.add(value);

    if (isFileLikeObject(value)) {
        const summary = summarizeFileObject(value);
        seen.delete(value);
        return summary || '[FILE_OMITTED]';
    }

    if (!isPlainObject(value)) {
        seen.delete(value);
        return String(value);
    }

    const output = {};

    for (const [key, item] of Object.entries(value)) {
        if (shouldRedactKey(key)) {
            output[key] = '[REDACTED]';
            continue;
        }

        if (key.toLowerCase() === 'buffer' && Buffer.isBuffer(item)) {
            output[key] = `[BUFFER_OMITTED:${item.length}]`;
            continue;
        }

        output[key] = sanitizeValue(item, seen, depth + 1);
    }

    seen.delete(value);
    return output;
}

// Normalizes ip.
function normalizeIp(req) {
    if (!req) return null;

    const forwarded = req.get?.('x-forwarded-for') || req.headers?.['x-forwarded-for'];
    if (Array.isArray(forwarded) && forwarded.length > 0) {
        return String(forwarded[0]).split(',')[0].trim() || null;
    }
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim() || null;
    }

    return req.ip || req.socket?.remoteAddress || null;
}

// Normalizes user agent.
function normalizeUserAgent(req) {
    if (!req) return null;
    const userAgent = req.get?.('user-agent') || req.headers?.['user-agent'];
    if (!userAgent) return null;
    return String(userAgent);
}

// Normalizes actor from metadata.
function normalizeActorFromMetadata(metadata) {
    const actor = isPlainObject(metadata) && isPlainObject(metadata.actor)
        ? metadata.actor
        : null;

    if (!actor) return null;

    const role = String(actor.role || actor.actor_type || '').toUpperCase();
    if (!role) return null;

    return {
        role,
        adminId: actor.admin_id || actor.adminId || null,
        email: actor.email || null,
        agentId: actor.agent_id || actor.agentId || null,
        clientId: actor.client_id || actor.clientId || null,
        name: actor.name || null,
    };
}

// Handles extract actor.
function extractActor(req, metadata) {
    const fallback = normalizeActorFromMetadata(metadata);

    if (req?.staff?.role === 'ADMIN') {
        return {
            actorType: 'ADMIN',
            adminId: req.staff.admin?.id || null,
            actorMetadata: {
                role: 'ADMIN',
                admin_id: req.staff.admin?.id || null,
                email: req.staff.admin?.email || null,
            },
        };
    }

    if (req?.staff?.role === 'AGENT') {
        const firstName = req.staff.agent?.first_name || '';
        const lastName = req.staff.agent?.last_name || '';

        return {
            actorType: 'AGENT',
            adminId: null,
            actorMetadata: {
                role: 'AGENT',
                agent_id: req.staff.agent?.id || null,
                email: req.staff.agent?.email || null,
                name: `${firstName} ${lastName}`.trim() || null,
            },
        };
    }

    if (req?.actor?.role === 'ADMIN') {
        const admin = req.actor.staff?.admin;
        return {
            actorType: 'ADMIN',
            adminId: admin?.id || null,
            actorMetadata: {
                role: 'ADMIN',
                admin_id: admin?.id || null,
                email: admin?.email || null,
            },
        };
    }

    if (req?.actor?.role === 'AGENT') {
        const agent = req.actor.staff?.agent;
        const firstName = agent?.first_name || '';
        const lastName = agent?.last_name || '';

        return {
            actorType: 'AGENT',
            adminId: null,
            actorMetadata: {
                role: 'AGENT',
                agent_id: agent?.id || req.actor.staffId || null,
                email: agent?.email || null,
                name: `${firstName} ${lastName}`.trim() || null,
            },
        };
    }

    if (req?.auth?.role === 'CLIENT' || req?.actor?.role === 'CLIENT' || req?.client) {
        const client = req.client || req.actor?.client || null;
        const firstName = client?.first_name || '';
        const lastName = client?.last_name || '';

        return {
            actorType: 'CLIENT',
            adminId: null,
            actorMetadata: {
                role: 'CLIENT',
                client_id: req.auth?.clientId || req.actor?.clientId || client?.id || null,
                email: client?.email || null,
                name: `${firstName} ${lastName}`.trim() || null,
            },
        };
    }

    if (fallback) {
        const actorType = ['ADMIN', 'AGENT', 'CLIENT', 'SYSTEM'].includes(fallback.role)
            ? fallback.role
            : 'SYSTEM';

        return {
            actorType,
            adminId: actorType === 'ADMIN' ? fallback.adminId : null,
            actorMetadata: {
                role: actorType,
                admin_id: actorType === 'ADMIN' ? fallback.adminId : null,
                agent_id: fallback.agentId,
                client_id: fallback.clientId,
                email: fallback.email,
                name: fallback.name,
            },
        };
    }

    return {
        actorType: 'SYSTEM',
        adminId: null,
        actorMetadata: { role: 'SYSTEM' },
    };
}

// Builds metadata.
function buildMetadata(metadata, actor) {
    const base = isPlainObject(metadata)
        ? { ...metadata }
        : metadata == null
            ? {}
            : { value: metadata };

    if (!isPlainObject(base.actor)) {
        base.actor = {};
    }

    base.actor = {
        ...base.actor,
        ...actor.actorMetadata,
    };

    return Object.keys(base).length > 0 ? base : null;
}

class AuditLoggerService {
    async log({
        req,
        action,
        targetResource,
        targetId,
        summary,
        severity = 'INFO',
        changes = null,
        metadata = null,
    }) {
        try {
            if (!action || !targetResource) {
                console.error('[audit] Missing action or targetResource', { action, targetResource });
                return null;
            }

            const actor = extractActor(req, metadata);

            const safeChanges = changes == null ? null : sanitizeValue(changes);
            const safeMetadata = sanitizeValue(buildMetadata(metadata, actor));

            return await prisma.auditLog.create({
                data: {
                    action: String(action),
                    target_resource: String(targetResource),
                    target_id: targetId == null ? null : String(targetId),
                    summary: summary == null ? null : String(summary),
                    severity: String(severity || 'INFO'),
                    actor_type: actor.actorType,
                    ip_address: normalizeIp(req),
                    user_agent: normalizeUserAgent(req),
                    changes: safeChanges,
                    metadata: safeMetadata,
                    admin_id: actor.actorType === 'ADMIN' ? actor.adminId : null,
                },
            });
        } catch (error) {
            console.error('[audit] Failed to write audit log:', error);
            return null;
        }
    }
}

module.exports = new AuditLoggerService();
