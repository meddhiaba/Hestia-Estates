const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const propertyRoutes = require('./property.routes');
const agentRoutes = require('./agent.routes');
const clientRoutes = require('./client.routes');
const appointmentRoutes = require('./appointment.routes');
const conversationRoutes = require('./conversation.routes');
const staffAuthRoutes = require('./staffAuth.routes');
const reviewRoutes = require('./review.routes');
const integrationRoutes = require('./integration_V5.routes');
const clientPortalRoutes = require('./clientPortal.routes');
const exportRoutes = require('./export.routes');
const auditRoutes = require('./audit.routes');
const questionnaireRoutes = require('./questionnaire.routes');
const recommendationRoutes = require('./recommendation.routes');
const contactRoutes = require('./contact.routes');

// Root
router.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Immo PFE API',
        docs: '/api-docs',
        health: '/api/health',
        timestamp: new Date().toISOString(),
    });
});

router.use('/auth', authRoutes);

router.use('/staff/auth', staffAuthRoutes);

router.use('/properties', propertyRoutes);

router.use('/agents', agentRoutes);

router.use('/clients', clientRoutes);

router.use('/appointments', appointmentRoutes);

router.use('/exports', exportRoutes);

router.use('/audit-logs', auditRoutes);

router.use('/questionnaires', questionnaireRoutes);

router.use('/conversations', conversationRoutes);

router.use('/reviews', reviewRoutes);

router.use('/integrations', integrationRoutes);

router.use('/client-portal', clientPortalRoutes);

router.use('/recommendations', recommendationRoutes);
router.use('/contact', contactRoutes);

router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'API is running',
        timestamp: new Date().toISOString(),
    });
});

module.exports = router;
