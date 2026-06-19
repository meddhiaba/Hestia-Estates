const recommendationsPaths = {
    '/recommendations/chat': {
        post: {
            tags: ['Recommendations'],
            summary: 'AI property advisor chat',
            operationId: 'chatRecommendations',
            description: 'Public endpoint. Uses optional client auth to personalize ranking.',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/RecommendationChatRequest' },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Clarification prompt or recommendation results',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean', example: true },
                                    data: { $ref: '#/components/schemas/RecommendationChatResponse' },
                                },
                                required: ['success', 'data'],
                            },
                        },
                    },
                },
                400: { $ref: '#/components/responses/BadRequest' },
                401: { $ref: '#/components/responses/Unauthorized' },
            },
        },
    },
};

module.exports = recommendationsPaths;
