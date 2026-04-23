const express = require('express');
const router = express.Router();
const { getOrganization, updateOrganization, getDashboardStats } = require('../controllers/organization.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

router.use(authMiddleware);

router.get('/', getOrganization);
router.put('/', requireRole('admin'), updateOrganization);
router.get('/dashboard', getDashboardStats);

module.exports = router;
