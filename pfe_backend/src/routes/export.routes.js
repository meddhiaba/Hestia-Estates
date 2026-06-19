const express = require('express');
const router = express.Router();
const exportController = require('../controllers/export.controller');
const { authenticateStaff, requireStaffRole } = require('../middlewares/staffAuth');

/**
 * GET /api/exports/appointments
 * Export appointments list using active filters.
 * Supported formats: pdf, csv, xlsx
 */
router.get('/appointments', authenticateStaff, requireStaffRole('ADMIN'), exportController.exportAppointments);

module.exports = router;