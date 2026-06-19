const bcrypt = require('bcryptjs');

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const emailVerificationService = require('./emailVerification.service');
const {
    buildProfilePhotoUrl,
    deleteManagedProfilePhotoByUrl,
} = require('../utils/profilePhoto');

const CLIENT_EMAIL_CHANGE_ACTION = 'CLIENT_PROFILE_EMAIL_CHANGE';

const CLIENT_SAFE_SELECT = {
    id: true,
    telegram_id: true,
    first_name: true,
    last_name: true,
    phone: true,
    email: true,
    profile_photo_url: true,
    created_at: true,
};

const PROPERTY_PREVIEW_INCLUDE = {
    agent: {
        select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
            google_calendar_id: true,
        },
    },
    media_items: {
        orderBy: [{ is_cover: 'desc' }, { sort_order: 'asc' }],
        take: 4,
    },
};

// Handles clamp.
function clamp(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.trunc(n)));
}

// Handles top key.
function topKey(map) {
    let bestKey = null;
    let bestValue = -1;
    for (const [key, value] of map.entries()) {
        if (value > bestValue) {
            bestKey = key;
            bestValue = value;
        }
    }
    return bestKey;
}

// Handles as positive number.
function asPositiveNumber(value) {
    if (value === undefined || value === null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : null;
}

// Parses boolean.
function parseBoolean(value) {
    if (value === undefined || value === null) return null;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false;
    return null;
}

// Handles tokenize search text.
function tokenizeSearchText(value) {
    if (!value || typeof value !== 'string') return [];
    return value
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .map((token) => token.trim())
        .filter((token) => token.length >= 3)
        .slice(0, 8);
}

class ClientPortalService {
    async getDashboard(clientId, limit = 6) {
        const safeLimit = clamp(limit, 1, 12, 6);

        const [profile, favoriteRows, appointmentRows, recommendedProperties] = await Promise.all([
            prisma.client.findUnique({
                where: { id: clientId },
                select: CLIENT_SAFE_SELECT,
            }),
            prisma.clientFavoriteProperty.findMany({
                where: { client_id: clientId },
                orderBy: { created_at: 'desc' },
                take: 24,
                include: {
                    property: {
                        include: PROPERTY_PREVIEW_INCLUDE,
                    },
                },
            }),
            prisma.appointment.findMany({
                where: { client_id: clientId },
                orderBy: { start_time: 'desc' },
                take: 24,
                include: {
                    agent: {
                        select: {
                            id: true,
                            first_name: true,
                            last_name: true,
                        },
                    },
                    property: {
                        include: PROPERTY_PREVIEW_INCLUDE,
                    },
                },
            }),
            this.getRecommendedProperties(clientId, safeLimit),
        ]);

        if (!profile) {
            throw ApiError.unauthorized('Client not found');
        }

        const favorites = favoriteRows
            .map((row) => row.property)
            .filter(Boolean);

        const appointmentPropertiesMap = new Map();
        for (const appointment of appointmentRows) {
            if (!appointment.property) continue;
            if (!appointmentPropertiesMap.has(appointment.property.id)) {
                appointmentPropertiesMap.set(appointment.property.id, appointment.property);
            }
        }

        const appointmentProperties = Array.from(appointmentPropertiesMap.values());

        return {
            profile,
            stats: {
                favorites_count: favorites.length,
                appointments_count: appointmentRows.length,
                appointment_properties_count: appointmentProperties.length,
                recommendations_count: recommendedProperties.length,
            },
            favorites,
            appointments: appointmentRows,
            appointment_properties: appointmentProperties,
            recommended_properties: recommendedProperties,
        };
    }

    async listFavorites(clientId) {
        const rows = await prisma.clientFavoriteProperty.findMany({
            where: { client_id: clientId },
            orderBy: { created_at: 'desc' },
            include: {
                property: {
                    include: PROPERTY_PREVIEW_INCLUDE,
                },
            },
        });

        return rows
            .map((row) => row.property)
            .filter(Boolean);
    }

    async addFavorite(clientId, propertyId) {
        const property = await prisma.property.findUnique({
            where: { id: propertyId },
            select: { id: true },
        });

        if (!property) {
            throw ApiError.notFound('Property not found');
        }

        const favorite = await prisma.clientFavoriteProperty.upsert({
            where: {
                client_id_property_id: {
                    client_id: clientId,
                    property_id: propertyId,
                },
            },
            update: {},
            create: {
                client_id: clientId,
                property_id: propertyId,
            },
            include: {
                property: {
                    include: PROPERTY_PREVIEW_INCLUDE,
                },
            },
        });

        return favorite.property;
    }

    async removeFavorite(clientId, propertyId) {
        const result = await prisma.clientFavoriteProperty.deleteMany({
            where: {
                client_id: clientId,
                property_id: propertyId,
            },
        });

        return { removed: result.count > 0 };
    }

    async getFavoriteStatus(clientId, propertyId) {
        const favorite = await prisma.clientFavoriteProperty.findUnique({
            where: {
                client_id_property_id: {
                    client_id: clientId,
                    property_id: propertyId,
                },
            },
            select: {
                id: true,
            },
        });

        return { is_favorite: Boolean(favorite) };
    }

    async trackSearchEvent(clientId, payload) {
        const eventType = String(payload.event_type || '').toUpperCase();

        if (!eventType) {
            throw ApiError.badRequest('event_type is required');
        }

        const propertyId = payload.property_id || null;
        if (propertyId) {
            const property = await prisma.property.findUnique({
                where: { id: propertyId },
                select: { id: true },
            });

            if (!property) {
                throw ApiError.notFound('Property not found');
            }
        }

        const minPrice = asPositiveNumber(payload.min_price);
        const maxPrice = asPositiveNumber(payload.max_price);

        if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
            throw ApiError.badRequest('min_price cannot be greater than max_price');
        }

        return prisma.clientSearchEvent.create({
            data: {
                client_id: clientId,
                event_type: eventType,
                property_id: propertyId,
                search_text: payload.search_text || null,
                transaction_type: payload.transaction_type || null,
                type: payload.type || null,
                gouvernorats: payload.gouvernorats || null,
                min_price: minPrice,
                max_price: maxPrice,
            },
        });
    }

    async updateProfile(clientId, payload, profilePhotoFile) {
        const existing = await prisma.client.findUnique({
            where: { id: clientId },
            select: {
                id: true,
                email: true,
                profile_photo_url: true,
            },
        });

        if (!existing) {
            throw ApiError.unauthorized('Client not found');
        }

        const data = {};
        const existingEmail = String(existing.email || '').trim().toLowerCase();
        const nextEmail = payload.email !== undefined
            ? String(payload.email || '').trim().toLowerCase()
            : undefined;
        const verificationCode = String(payload.verification_code || '').trim();
        const emailChangeRequested = nextEmail !== undefined && nextEmail !== existingEmail;

        if (payload.first_name !== undefined) {
            const firstName = String(payload.first_name).trim();
            if (!firstName) throw ApiError.badRequest('first_name cannot be empty');
            data.first_name = firstName;
        }

        if (payload.last_name !== undefined) {
            const lastName = String(payload.last_name).trim();
            if (!lastName) throw ApiError.badRequest('last_name cannot be empty');
            data.last_name = lastName;
        }

        if (payload.phone !== undefined) {
            const phone = String(payload.phone).trim();
            if (!phone) throw ApiError.badRequest('phone cannot be empty');
            data.phone = phone;
        }

        const removePhoto = parseBoolean(payload.remove_photo) === true;
        if (profilePhotoFile) {
            data.profile_photo_url = buildProfilePhotoUrl(profilePhotoFile.filename);
        } else if (removePhoto) {
            data.profile_photo_url = null;
        }

        if (emailChangeRequested) {
            if (!nextEmail) throw ApiError.badRequest('email cannot be empty');

            const duplicate = await prisma.client.findUnique({
                where: { email: nextEmail },
                select: { id: true },
            });

            if (duplicate && duplicate.id !== clientId) {
                throw ApiError.conflict('A client with this email already exists');
            }
        }

        // Step 1 for email change: send verification code to the new email.
        if (emailChangeRequested && !verificationCode) {
            await emailVerificationService.issueCode({
                purpose: emailVerificationService.getPurposes().LOGIN,
                email: nextEmail,
                metadata: {
                    action: CLIENT_EMAIL_CHANGE_ACTION,
                    client_id: clientId,
                },
                ip: payload.ip || null,
                userAgent: payload.userAgent || null,
            });

            let updatedProfile = null;
            if (Object.keys(data).length > 0) {
                updatedProfile = await prisma.client.update({
                    where: { id: clientId },
                    data,
                    select: CLIENT_SAFE_SELECT,
                });

                const oldPhotoUrl = String(existing.profile_photo_url || '').trim();
                const nextPhotoUrl = String(updatedProfile.profile_photo_url || '').trim();
                if (oldPhotoUrl && oldPhotoUrl !== nextPhotoUrl) {
                    await deleteManagedProfilePhotoByUrl(oldPhotoUrl);
                }
            }

            return {
                verification_required: true,
                pending_email: nextEmail,
                profile: updatedProfile,
            };
        }

        // Step 2 for email change: code was provided, validate before applying email update.
        if (emailChangeRequested && verificationCode) {
            const verify = await emailVerificationService.verifyCode({
                purpose: emailVerificationService.getPurposes().LOGIN,
                email: nextEmail,
                code: verificationCode,
            });

            const metadata = verify?.metadata || {};
            if (metadata?.action !== CLIENT_EMAIL_CHANGE_ACTION) {
                throw ApiError.badRequest('Verification code is not valid for email change.');
            }

            if (String(metadata?.client_id || '') !== String(clientId)) {
                throw ApiError.badRequest('Verification code does not match this account.');
            }

            data.email = nextEmail;
        } else if (nextEmail !== undefined && nextEmail === existingEmail) {
            data.email = nextEmail;
        }

        if (Object.keys(data).length === 0) {
            throw ApiError.badRequest('No profile changes provided');
        }

        const updated = await prisma.client.update({
            where: { id: clientId },
            data,
            select: CLIENT_SAFE_SELECT,
        });

        const oldPhotoUrl = String(existing.profile_photo_url || '').trim();
        const nextPhotoUrl = String(updated.profile_photo_url || '').trim();
        if (oldPhotoUrl && oldPhotoUrl !== nextPhotoUrl) {
            await deleteManagedProfilePhotoByUrl(oldPhotoUrl);
        }

        return updated;
    }

    async changePassword(clientId, { current_password, new_password }) {
        const client = await prisma.client.findUnique({
            where: { id: clientId },
            select: {
                id: true,
                password_hash: true,
            },
        });

        if (!client) {
            throw ApiError.unauthorized('Client not found');
        }

        if (client.password_hash) {
            if (!current_password) {
                throw ApiError.badRequest('current_password is required');
            }

            const isMatch = await bcrypt.compare(current_password, client.password_hash);
            if (!isMatch) {
                throw ApiError.unauthorized('Current password is incorrect');
            }
        }

        const passwordHash = await bcrypt.hash(new_password, 12);

        await prisma.client.update({
            where: { id: clientId },
            data: { password_hash: passwordHash },
        });

        return { updated: true };
    }

    async getRecommendedProperties(clientId, limit = 6) {
        const safeLimit = clamp(limit, 1, 12, 6);

        const [events, favorites, appointments] = await Promise.all([
            prisma.clientSearchEvent.findMany({
                where: { client_id: clientId },
                orderBy: { created_at: 'desc' },
                take: 50,
                select: {
                    event_type: true,
                    property_id: true,
                    search_text: true,
                    transaction_type: true,
                    type: true,
                    gouvernorats: true,
                    min_price: true,
                    max_price: true,
                },
            }),
            prisma.clientFavoriteProperty.findMany({
                where: { client_id: clientId },
                select: {
                    property_id: true,
                    property: {
                        select: {
                            id: true,
                            transaction_type: true,
                            type: true,
                            gouvernorats: true,
                            price: true,
                        },
                    },
                },
            }),
            prisma.appointment.findMany({
                where: { client_id: clientId },
                select: {
                    property_id: true,
                    property: {
                        select: {
                            id: true,
                            transaction_type: true,
                            type: true,
                            gouvernorats: true,
                            price: true,
                        },
                    },
                },
            }),
        ]);

        const excludedPropertyIds = new Set();
        const transactionScore = new Map();
        const typeScore = new Map();
        const gouvernorateScore = new Map();
        const searchTokens = new Set();
        const minCandidates = [];
        const maxCandidates = [];

        // Handles add preference.
        const addPreference = (property, weight) => {
            if (!property) return;

            if (property.id) {
                excludedPropertyIds.add(property.id);
            }

            if (property.transaction_type) {
                transactionScore.set(
                    property.transaction_type,
                    (transactionScore.get(property.transaction_type) || 0) + weight
                );
            }

            if (property.type) {
                typeScore.set(property.type, (typeScore.get(property.type) || 0) + weight);
            }

            if (property.gouvernorats) {
                gouvernorateScore.set(
                    property.gouvernorats,
                    (gouvernorateScore.get(property.gouvernorats) || 0) + weight
                );
            }

            const price = Number(property.price);
            if (Number.isFinite(price) && price > 0) {
                minCandidates.push(price * 0.85);
                maxCandidates.push(price * 1.15);
            }
        };

        for (const favorite of favorites) {
            if (favorite.property_id) excludedPropertyIds.add(favorite.property_id);
            addPreference(favorite.property, 3);
        }

        for (const appointment of appointments) {
            if (appointment.property_id) excludedPropertyIds.add(appointment.property_id);
            addPreference(appointment.property, 2);
        }

        for (const event of events) {
            if (event.property_id) excludedPropertyIds.add(event.property_id);

            if (event.transaction_type) {
                transactionScore.set(
                    event.transaction_type,
                    (transactionScore.get(event.transaction_type) || 0) + 1
                );
            }

            if (event.type) {
                typeScore.set(event.type, (typeScore.get(event.type) || 0) + 1);
            }

            if (event.gouvernorats) {
                gouvernorateScore.set(
                    event.gouvernorats,
                    (gouvernorateScore.get(event.gouvernorats) || 0) + 1
                );
            }

            const minPrice = Number(event.min_price);
            if (Number.isFinite(minPrice) && minPrice >= 0) {
                minCandidates.push(minPrice);
            }

            const maxPrice = Number(event.max_price);
            if (Number.isFinite(maxPrice) && maxPrice >= 0) {
                maxCandidates.push(maxPrice);
            }

            for (const token of tokenizeSearchText(event.search_text)) {
                searchTokens.add(token);
            }
        }

        const preferredTransaction = topKey(transactionScore);
        const preferredType = topKey(typeScore);
        const preferredGouvernorate = topKey(gouvernorateScore);

        const preferredMinPrice = minCandidates.length > 0 ? Math.min(...minCandidates) : null;
        const preferredMaxPrice = maxCandidates.length > 0 ? Math.max(...maxCandidates) : null;

        const candidates = await prisma.property.findMany({
            where: {
                status: {
                    in: ['AVAILABLE', 'UNDER_OFFER'],
                },
                ...(excludedPropertyIds.size > 0
                    ? { id: { notIn: Array.from(excludedPropertyIds) } }
                    : {}),
            },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            take: 80,
            include: PROPERTY_PREVIEW_INCLUDE,
        });

        const scored = candidates.map((property) => {
            let score = 0;

            if (preferredTransaction && property.transaction_type === preferredTransaction) score += 4;
            if (preferredType && property.type === preferredType) score += 3;
            if (preferredGouvernorate && property.gouvernorats === preferredGouvernorate) score += 2;

            const price = Number(property.price);
            if (Number.isFinite(price) && preferredMinPrice !== null && preferredMaxPrice !== null) {
                if (price >= preferredMinPrice && price <= preferredMaxPrice) {
                    score += 3;
                } else {
                    const range = Math.max(1, preferredMaxPrice - preferredMinPrice);
                    const distance = price < preferredMinPrice
                        ? preferredMinPrice - price
                        : price - preferredMaxPrice;
                    const closeness = Math.max(0, 1 - distance / range);
                    score += closeness * 1.5;
                }
            }

            if (searchTokens.size > 0) {
                const text = `${property.title || ''} ${property.address || ''} ${property.description || ''}`.toLowerCase();
                for (const token of searchTokens) {
                    if (text.includes(token)) {
                        score += 0.25;
                    }
                }
            }

            return { property, score };
        });

        scored.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return new Date(b.property.created_at).getTime() - new Date(a.property.created_at).getTime();
        });

        return scored.slice(0, safeLimit).map((entry) => entry.property);
    }
}

module.exports = new ClientPortalService();
