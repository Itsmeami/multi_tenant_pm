const express = require('express');
const router = express.Router();
const {
  getProjects, getProjectById, createProject, updateProject, deleteProject,
  addProjectMember, removeProjectMember, getProjectProgress
} = require('../controllers/project.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

router.use(authMiddleware);

router.get('/', getProjects);
router.post('/', requireRole('admin', 'manager'), createProject);
router.get('/:id', getProjectById);
router.put('/:id', requireRole('admin', 'manager'), updateProject);
router.delete('/:id', requireRole('admin'), deleteProject);
router.post('/:id/members', requireRole('admin', 'manager'), addProjectMember);
router.delete('/:id/members/:userId', requireRole('admin', 'manager'), removeProjectMember);
router.get('/:id/progress', getProjectProgress);

module.exports = router;
