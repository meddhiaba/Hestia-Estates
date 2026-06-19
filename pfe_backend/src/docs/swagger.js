const { version } = require('../../package.json');

const schemas = require('./swagger/schemas');
const responses = require('./swagger/responses');
const paths = require('./swagger/paths');

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'Immo PFE Backend API',
        version,
        description:
            'API du backend (Node.js + Express + Prisma). Cette documentation couvre tous les endpoints exposés sous /api.',
    },
    servers: [{ url: '/api' }],
    tags: [
        { name: 'Auth', description: 'Authentification (JWT Clients)' },
        { name: 'Health', description: 'Healthcheck' },
        { name: 'Properties', description: 'Gestion et catalogue des biens immobiliers' },
        { name: 'Agents', description: 'Gestion des agents commerciaux' },
        { name: 'Clients', description: 'Gestion des clients' },
        { name: 'Appointments', description: 'Gestion des rendez-vous' },
        { name: 'Conversations', description: 'Conversations & messages (Telegram bot)' },
        { name: 'Reviews', description: 'Ratings / reviews submitted by clients' },
        { name: 'Recommendations', description: 'AI property advisor and recommendation endpoints' },
    ],
    components: {
        schemas,
        responses,
        securitySchemes: {
            cookieAuth: {
                type: 'apiKey',
                in: 'cookie',
                name: 'access_token',
            },
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
            },
        },
    },
    paths,
};
