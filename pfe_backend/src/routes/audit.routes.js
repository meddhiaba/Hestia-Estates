const express = require('express');
const router = express.Router();

const auditController = require('../controllers/audit.controller');
const { authenticateStaff, requireStaffRole } = require('../middlewares/staffAuth');

router.use(authenticateStaff, requireStaffRole('ADMIN'));
router.get('/', auditController.list);

module.exports = router;
