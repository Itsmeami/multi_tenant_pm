const express = require('express');
const router = express.Router();
const { getUsers, createUser, updateUser, deleteUser, getRoles } = require('../controllers/user.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

router.use(authMiddleware);

router.get('/roles', getRoles);
router.get('/', requireRole('admin', 'manager'), getUsers);
router.post('/', requireRole('admin'), createUser);
router.put('/:id', requireRole('admin'), updateUser);
router.delete('/:id', requireRole('admin'), deleteUser);

module.exports = router;
