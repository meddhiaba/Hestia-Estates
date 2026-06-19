const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const prisma = require('./src/config/prisma');
const routes = require('./src/routes');
//const backofficeRoutes = require('./src/routes/backoffice.routes');
const swaggerSpec = require('./src/docs/swagger');
const { errorHandler } = require('./src/middlewares/errorHandler');
const { sanitizeInput } = require('./src/middlewares/sanitize');
const { startAppointmentStatusJob } = require('./src/jobs/appointmentStatus.job');
const { seedAdmin } = require('./prisma/seeds/seedAdmin');
const { seedAgents } = require('./prisma/seeds/seedAgents');

const app = express();
const PORT = process.env.PORT || 3000;

// Server-rendered back office (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src', 'views'));
app.use('/assets', express.static(path.join(__dirname, 'public')));

function collectAllowedOrigins() {
    const values = [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        process.env.FRONTEND_URL,
        process.env.CORS_ORIGIN,
    ];

    return Array.from(
        new Set(
            values
                .flatMap((value) => String(value || '').split(','))
                .map((value) => value.trim())
                .filter(Boolean)
                .filter((value) => value !== '*')
        )
    );
}

const uploadAllowedOrigins = collectAllowedOrigins();

app.use(
  '/uploads',
  (req, res, next) => {
    const origin = req.headers.origin;

    if (origin && uploadAllowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Length, Content-Range, Accept-Ranges'
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  },
  express.static(path.join(__dirname, 'public', 'uploads'), {
    fallthrough: true,
    maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0,
    setHeaders: (res, filePath) => {
      const ext = path.extname(filePath).toLowerCase();

      if (ext === '.glb') {
        res.setHeader('Content-Type', 'model/gltf-binary');
      }

      if (ext === '.gltf') {
        res.setHeader('Content-Type', 'model/gltf+json');
      }

      if (ext === '.hdr') {
        res.setHeader('Content-Type', 'application/octet-stream');
      }
    },
  })
);

function assertDatabaseUrlConfigured() {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) { throw new Error('Missing DATABASE_URL. Set it in pfe_backend/.env (PostgreSQL connection string).');}

    if (databaseUrl.includes('CHANGE_ME') || databaseUrl.includes('your_user') || databaseUrl.includes('your_password')) {
        throw new Error('DATABASE_URL still contains placeholders. Update pfe_backend/.env with your real Postgres username/password.');
    }
}

// ==================== SECURITY MIDDLEWARES ====================

// CORS configuration
function parseCorsOrigin(value) {
    if (!value) return '*';
    const v = String(value).trim();
    if (!v || v === '*') return '*';
    const parts = v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    if (parts.length <= 1) return parts[0];
    return parts;
}

const corsOrigin = parseCorsOrigin(process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000');
app.use(
    cors({
        origin: corsOrigin,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        // Browsers block credentials with wildcard origins. Configure CORS_ORIGIN to your frontend URL when using cookies.
        credentials: corsOrigin !== '*',
    })
);

// Security headers
app.use(helmet());

// Prevent HTTP Parameter Pollution
app.use(hpp());

// Rate limiting - General API
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Max 100 requests per windowMs
    message: {
        success: false,
        message: 'Too many requests, please try again later',
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// ==================== BODY PARSING ====================

app.use(express.json({ limit: '10mb' }));
// app.use((req, res, next) => {
//   const contentType = req.headers["content-type"] || "";

//   if (contentType.includes("multipart/form-data")) {
//     return next(); 
//   }

//   express.json({ limit: "10mb" })(req, res, next);
// });

app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ==================== LOGGING ====================

app.use(morgan('dev'));

// ==================== INPUT SANITIZATION (XSS) ====================

app.use(sanitizeInput);

// ==================== API DOCS (SWAGGER) ====================

// Helmet's default Content-Security-Policy blocks Swagger UI (inline scripts/styles).
app.use(['/api-docs', '/api-docs.json'], (req, res, next) => {
    res.removeHeader('Content-Security-Policy');
    next();
});

// Back office templates may load assets; disable CSP to avoid blocking them in dev.
// app.use('/backoffice', (req, res, next) => {
//     res.removeHeader('Content-Security-Policy');
//     next();
// });

app.get('/api-docs.json', (req, res) => {
    res.json(swaggerSpec);
});

app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
        explorer: true,
        swaggerOptions: { persistAuthorization: true },
    })
);

// ==================== ROUTES ====================

// Apply general rate limiter to all API routes
// app.use('/api', apiLimiter);                                                                          uncomment this

// Backend root (friendly landing for localhost:3001)
app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Hestia Estate backend is running',
        api: '/api',
        docs: '/api-docs',
        health: '/api/health',
    });
});

// API root (friendly landing)
app.get('/api', (req, res) => {
    res.json({
        success: true,
        message: 'API is running',
        docs: '/api-docs',
        health: '/api/health',
    });
});

// Server-rendered back office (protected via staff auth cookie)
//app.use('/backoffice', backofficeRoutes);

// Mount all API routes
app.use('/api', routes);

// ==================== 404 HANDLER ====================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.originalUrl} not found`,
        where: {
            method: req.method,
            path: req.originalUrl,
        },
    });
});

// ==================== GLOBAL ERROR HANDLER ====================

app.use(errorHandler);

// ==================== SERVER STARTUP ====================

const startServer = async () => {
    try {
        assertDatabaseUrlConfigured();

        // Test database connection
        await prisma.$connect();
        console.log('PostgreSQL Connected via Prisma.');
        await seedAdmin(prisma);
        await seedAgents(prisma);

        const server = app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(`API available at http://localhost:${PORT}/api`);
            console.log(`Health check at http://localhost:${PORT}/api/health`);
            startAppointmentStatusJob();
        });

        server.on('error', (err) => {
            console.error(`Failed to bind to port ${PORT}:`, err);
            process.exit(1);
        });

    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

// Graceful shutdown
process.on('SIGINT', async () => {
    await prisma.$disconnect();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    await prisma.$disconnect();
    process.exit(0);
});

if (require.main === module) {
    startServer();
}

module.exports = app;
