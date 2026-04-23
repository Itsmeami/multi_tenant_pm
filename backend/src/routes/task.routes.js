const express = require('express');
const router = express.Router();
const { getTasks, getTaskById, createTask, updateTask, deleteTask, getTaskLogs } = require('../controllers/task.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

router.use(authMiddleware);

router.get('/', getTasks);
router.post('/', requireRole('admin', 'manager'), createTask);
router.get('/:id', getTaskById);
router.put('/:id', updateTask);
router.delete('/:id', requireRole('admin', 'manager'), deleteTask);
router.get('/:task_id/logs', getTaskLogs);

module.exports = router;
