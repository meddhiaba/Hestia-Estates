const { spawn } = require('child_process');
const path = require('path');

const prisma = require('../config/prisma');

const ACTIVE_PROPERTY_STATUSES = ['AVAILABLE', 'UNDER_OFFER'];
const DEFAULT_MAX_CANDIDATES = 220;
const DEFAULT_TIMEOUT_MS = 12000;
const DEFAULT_SERVER_TIMEOUT_MS = 8000;

// Builds an internal service url from host:port when a platform injects
// service discovery separately from the final HTTP path.
function buildInternalServiceUrl(hostPortValue, pathSuffix) {
    const hostPort = String(hostPortValue || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!hostPort) return '';
    const suffix = String(pathSuffix || '').trim();
    return `http://${hostPort}${suffix.startsWith('/') ? suffix : `/${suffix}`}`;
}

// Handles to positive int.
function toPositiveInt(value, fallback) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
    return parsed;
}

// Handles to boolean.
function toBoolean(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
    return fallback;
}

// Normalizes role.
function normalizeRole(value) {
    return value === 'assistant' ? 'assistant' : 'user';
}

// Handles sanitize history.
function sanitizeHistory(history) {
    if (!Array.isArray(history)) return [];
    return history
        .filter((entry) => entry && typeof entry === 'object')
        .slice(-20)
        .map((entry) => ({
            role: normalizeRole(entry.role),
            content: String(entry.content || '').slice(0, 2000),
        }));
}

// Normalizes locale.
function normalizeLocale(value) {
    const raw = String(value || '').trim().toLowerCase();
    if (raw.startsWith('fr')) return 'fr';
    if (raw.startsWith('ar')) return 'ar';
    return 'en';
}

// Normalizes nullable number.
function normalizeNullableNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

// Normalizes property.
function normalizeProperty(row) {
    return {
        id: row.id,
        title: row.title || '',
        description: row.description || '',
        transaction_type: row.transaction_type || null,
        type: row.type || null,
        price: normalizeNullableNumber(row.price),
        address: row.address || '',
        gouvernorats: row.gouvernorats || null,
        bathrooms: normalizeNullableNumber(row.bathrooms),
        number_floors: normalizeNullableNumber(row.number_floors),
        surface: normalizeNullableNumber(row.surface),
        features: row.features || null,
        created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    };
}

// Maps count.
function mapCount(items, key) {
    const output = {};
    for (const item of items) {
        const value = String(item?.[key] || '').trim();
        if (!value) continue;
        output[value] = (output[value] || 0) + 1;
    }
    return output;
}

// Builds client signals.
async function buildClientSignals(clientId) {
    if (!clientId) {
        return buildEmptyClientSignals();
    }

    const [favorites, appointments, searchEvents] = await Promise.all([
        prisma.clientFavoriteProperty.findMany({
            where: { client_id: clientId },
            select: {
                property_id: true,
                property: {
                    select: {
                        transaction_type: true,
                        type: true,
                        gouvernorats: true,
                    },
                },
            },
            take: 80,
            orderBy: { created_at: 'desc' },
        }),
        prisma.appointment.findMany({
            where: { client_id: clientId },
            select: {
                property_id: true,
                property: {
                    select: {
                        transaction_type: true,
                        type: true,
                        gouvernorats: true,
                    },
                },
            },
            take: 80,
            orderBy: { start_time: 'desc' },
        }),
        prisma.clientSearchEvent.findMany({
            where: { client_id: clientId },
            select: {
                property_id: true,
                search_text: true,
                transaction_type: true,
                type: true,
                gouvernorats: true,
            },
            take: 120,
            orderBy: { created_at: 'desc' },
        }),
    ]);

    const favoriteIds = favorites.map((entry) => entry.property_id).filter(Boolean);
    const bookedIds = appointments.map((entry) => entry.property_id).filter(Boolean);
    const recentViewedIds = [];
    for (const event of searchEvents) {
        if (!event.property_id) continue;
        if (!recentViewedIds.includes(event.property_id)) recentViewedIds.push(event.property_id);
    }
    const seenIds = [...favoriteIds, ...bookedIds, ...recentViewedIds];

    const interactionWeights = {};
    for (const [index, entry] of favorites.entries()) {
        if (!entry.property_id) continue;
        const score = Math.max(5, 18 - index * 1.2);
        interactionWeights[entry.property_id] = (interactionWeights[entry.property_id] || 0) + score;
    }
    for (const [index, entry] of appointments.entries()) {
        if (!entry.property_id) continue;
        const score = Math.max(3, 11 - index * 0.8);
        interactionWeights[entry.property_id] = (interactionWeights[entry.property_id] || 0) + score;
    }
    for (const [index, entry] of searchEvents.entries()) {
        if (!entry.property_id) continue;
        const score = Math.max(1.2, 7 - index * 0.45);
        interactionWeights[entry.property_id] = (interactionWeights[entry.property_id] || 0) + score;
    }

    const weightedSource = [
        // Favorites are strongest intent signals; recency scales each interaction.
        ...favorites.map((entry, index) => ({
            transaction_type: entry.property?.transaction_type || null,
            type: entry.property?.type || null,
            gouvernorats: entry.property?.gouvernorats || null,
            weight: 4,
            recency: Math.max(0.55, 1 - index * 0.05),
        })),
        ...appointments.map((entry, index) => ({
            transaction_type: entry.property?.transaction_type || null,
            type: entry.property?.type || null,
            gouvernorats: entry.property?.gouvernorats || null,
            weight: 3,
            recency: Math.max(0.45, 1 - index * 0.04),
        })),
        ...searchEvents.map((entry, index) => ({
            transaction_type: entry.transaction_type || null,
            type: entry.type || null,
            gouvernorats: entry.gouvernorats || null,
            weight: 1.8,
            recency: Math.max(0.25, 1 - index * 0.025),
        })),
    ];

    const tx = {};
    const ty = {};
    const gov = {};

    for (const row of weightedSource) {
        const contribution = row.weight * row.recency;
        if (row.transaction_type) tx[row.transaction_type] = (tx[row.transaction_type] || 0) + contribution;
        if (row.type) ty[row.type] = (ty[row.type] || 0) + contribution;
        if (row.gouvernorats) gov[row.gouvernorats] = (gov[row.gouvernorats] || 0) + contribution;
    }

    const tokenScores = {};
    for (const [index, entry] of searchEvents.entries()) {
        const recency = Math.max(0.3, 1 - index * 0.03);
        const text = String(entry.search_text || '').toLowerCase();
        if (!text) continue;
        const tokens = text
            .split(/[^a-z0-9\u0600-\u06FF]+/i)
            .map((token) => token.trim())
            .filter((token) => token.length >= 3)
            .slice(0, 10);
        for (const token of tokens) {
            tokenScores[token] = (tokenScores[token] || 0) + recency;
        }
    }
    const queryTokens = Object.entries(tokenScores)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(([token]) => token);

    return {
        favorite_property_ids: Array.from(new Set(favoriteIds)),
        booked_property_ids: Array.from(new Set(bookedIds)),
        seen_property_ids: Array.from(new Set(seenIds)),
        recent_viewed_property_ids: recentViewedIds.slice(0, 40),
        recent_interaction_weights: interactionWeights,
        preference_weights: {
            transaction_type: tx,
            property_type: ty,
            gouvernorate: gov,
        },
        query_tokens: queryTokens,
    };
}

// Builds empty client signals.
function buildEmptyClientSignals() {
    return {
        favorite_property_ids: [],
        booked_property_ids: [],
        seen_property_ids: [],
        recent_viewed_property_ids: [],
        recent_interaction_weights: {},
        preference_weights: {},
        query_tokens: [],
    };
}

// Fetches candidate properties.
async function fetchCandidateProperties() {
    const maxCandidates = toPositiveInt(process.env.AI_RECOMMENDER_MAX_CANDIDATES, DEFAULT_MAX_CANDIDATES);
    const rows = await prisma.property.findMany({
        where: {
            status: { in: ACTIVE_PROPERTY_STATUSES },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: maxCandidates,
        select: {
            id: true,
            title: true,
            description: true,
            transaction_type: true,
            type: true,
            price: true,
            address: true,
            gouvernorats: true,
            bathrooms: true,
            number_floors: true,
            surface: true,
            features: true,
            created_at: true,
        },
    });

    return rows.map(normalizeProperty);
}

// Normalizes engine result.
function normalizeEngineResult(raw) {
    if (!raw || typeof raw !== 'object') {
        throw new Error('Python recommender returned an invalid payload');
    }

    const mode = raw.mode === 'clarification' ? 'clarification' : 'recommendations';
    if (mode === 'clarification') {
        return {
            mode,
            question: String(raw.question || 'Could you share a bit more detail so I can refine recommendations?'),
            missing_fields: Array.isArray(raw.missing_fields)
                ? raw.missing_fields.map((field) => String(field))
                : [],
            detected_profile: raw.detected_profile && typeof raw.detected_profile === 'object'
                ? raw.detected_profile
                : {},
        };
    }

    const items = Array.isArray(raw.items)
        ? raw.items
            .filter((item) => item && typeof item === 'object')
            .slice(0, 5)
            .map((item) => ({
                property_id: String(item.property_id || ''),
                title: String(item.title || 'Property'),
                price: item.price,
                url: String(item.url || `/properties/${item.property_id || ''}`),
                match_score: Number.isFinite(Number(item.match_score)) ? Number(item.match_score) : 0,
                why: String(item.why || 'Good match'),
                address: item.address ?? null,
                transaction_type: item.transaction_type || undefined,
                type: item.type || undefined,
                gouvernorats: item.gouvernorats ?? null,
            }))
            .filter((item) => item.property_id)
        : [];

    return {
        mode,
        reply: String(raw.reply || 'I have selected the best matching properties for you.'),
        filters_used: raw.filters_used && typeof raw.filters_used === 'object' ? raw.filters_used : {},
        items,
    };
}

// Handles spawn python once.
function spawnPythonOnce({ executable, args, payload, timeoutMs }) {
    return new Promise((resolve, reject) => {
        const child = spawn(executable, args, {
            cwd: path.join(__dirname, '..', '..'),
            env: {
                ...process.env,
                PYTHONUTF8: process.env.PYTHONUTF8 || '1',
                PYTHONIOENCODING: process.env.PYTHONIOENCODING || 'utf-8',
            },
            stdio: ['pipe', 'pipe', 'pipe'],
        });

        let stdout = '';
        let stderr = '';
        let finished = false;

        const timer = setTimeout(() => {
            if (finished) return;
            finished = true;
            child.kill('SIGKILL');
            reject(new Error(`Python recommender timed out after ${timeoutMs}ms`));
        }, timeoutMs);

        child.stdout.on('data', (chunk) => {
            stdout += chunk.toString();
        });

        child.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
        });

        child.on('error', (error) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            reject(error);
        });

        child.on('close', (code) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);

            if (code !== 0) {
                reject(new Error(`Python recommender failed with exit code ${code}: ${stderr || stdout}`));
                return;
            }

            try {
                const parsed = JSON.parse(stdout);
                resolve(parsed);
            } catch (error) {
                reject(new Error(`Python recommender returned invalid JSON: ${error.message}`));
            }
        });

        child.stdin.write(JSON.stringify(payload));
        child.stdin.end();
    });
}

// Handles run python engine.
async function runPythonEngine(payload) {
    const timeoutMs = toPositiveInt(process.env.AI_RECOMMENDER_TIMEOUT_MS, DEFAULT_TIMEOUT_MS);
    const scriptPath = path.join(__dirname, '..', '..', 'ai', 'ai_recommender', 'engine.py');
    const configuredExecutables = String(process.env.AI_RECOMMENDER_PYTHON_EXECUTABLES || '').trim();
    const candidates = configuredExecutables
        ? configuredExecutables.split(',').map((entry) => entry.trim()).filter(Boolean)
        : ['python3', 'python', 'py', 'uv'];

    let lastError = null;

    for (const executable of candidates) {
        let args = [scriptPath];
        if (executable === 'py') {
            args = ['-3', scriptPath];
        } else if (executable === 'uv') {
            args = ['run', 'python', scriptPath];
        }
        try {
            return await spawnPythonOnce({
                executable,
                args,
                payload,
                timeoutMs,
            });
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error('Unable to run Python recommender');
}

// Handles run remote engine.
async function runRemoteEngine(payload) {
    const endpoint = String(
        process.env.AI_RECOMMENDER_SERVER_URL ||
        buildInternalServiceUrl(process.env.AI_RECOMMENDER_SERVICE_HOSTPORT, '/v1/recommend')
    ).trim();
    if (!endpoint) {
        throw new Error('AI_RECOMMENDER_SERVER_URL is not configured');
    }

    const timeoutMs = toPositiveInt(process.env.AI_RECOMMENDER_SERVER_TIMEOUT_MS, DEFAULT_SERVER_TIMEOUT_MS);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const headers = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        };

        const sharedKey = String(process.env.AI_RECOMMENDER_SHARED_KEY || '').trim();
        if (sharedKey) {
            headers['x-ai-recommender-key'] = sharedKey;
        }

        const res = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: controller.signal,
        });

        let json = null;
        try {
            json = await res.json();
        } catch {
            json = null;
        }

        if (!res.ok) {
            const message = json && typeof json === 'object' && json.error
                ? String(json.error)
                : `AI server request failed with status ${res.status}`;
            throw new Error(message);
        }

        if (!json || typeof json !== 'object') {
            throw new Error('AI server returned an invalid response');
        }

        return json;
    } catch (error) {
        if (error && typeof error === 'object' && error.name === 'AbortError') {
            throw new Error(`AI server timed out after ${timeoutMs}ms`);
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

// Handles run engine.
async function runEngine(payload) {
    const defaultUseRemote = process.env.NODE_ENV === 'test' ? false : true;
    const useRemote = toBoolean(process.env.AI_RECOMMENDER_USE_SERVER, defaultUseRemote);
    const allowLocalFallback = toBoolean(process.env.AI_RECOMMENDER_ALLOW_LOCAL_FALLBACK, true);

    let remoteError = null;
    if (useRemote) {
        try {
            return await runRemoteEngine(payload);
        } catch (error) {
            remoteError = error;
            // Production-first strategy: prefer remote AI service, but keep local Python fallback
            // so recommendation chat is still available during network/service incidents.
            if (!allowLocalFallback) {
                throw error;
            }
        }
    }

    try {
        return await runPythonEngine(payload);
    } catch (localError) {
        if (remoteError) {
            throw new Error(
                `Remote AI server failed: ${remoteError.message}. Local Python fallback failed: ${localError.message}`
            );
        }
        throw localError;
    }
}

class RecommendationPythonService {
    async chat({ message, history = [], locale, clientId }) {
        const cleanMessage = String(message || '').trim().slice(0, 2000);
        const cleanHistory = sanitizeHistory(history);
        const cleanLocale = normalizeLocale(locale);

        try {
            const [candidates, clientSignals] = await Promise.all([
                fetchCandidateProperties(),
                buildClientSignals(clientId),
            ]);

            const raw = await runEngine({
                message: cleanMessage,
                history: cleanHistory,
                locale: cleanLocale,
                client_id: clientId || null,
                candidates,
                client_signals: clientSignals,
            });

            return normalizeEngineResult(raw);
        } catch (error) {
            throw error;
        }
    }
}

module.exports = new RecommendationPythonService();
