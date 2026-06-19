/**
 * Extracts pagination parameters from the request query.
 * Provides sensible defaults and caps to prevent abuse.
 *
 * @param {object} query - Express req.query object
 * @returns {{ skip: number, take: number, page: number, limit: number }}
 */
const getPagination = (query) => {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
    // Handles skip.
    const skip = (page - 1) * limit;

    return { skip, take: limit, page, limit };
};

/**
 * Builds a standardized paginated response object.
 *
 * @param {Array} data - The result rows
 * @param {number} total - Total count of matching records
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {object}
 */
const paginatedResponse = (data, total, page, limit) => {
    const totalPages = Math.ceil(total / limit);

    return {
        data,
        pagination: {
            total,
            page,
            limit,
            totalPages,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1,
        },
    };
};

module.exports = { getPagination, paginatedResponse };
