const pool = require('../config/db');

const getProjects = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    const role = req.user.role_name;

    let query = `
      SELECT p.*,
             u.name as created_by_name,
             COUNT(DISTINCT pm.user_id) as member_count,
             COUNT(DISTINCT t.id) as total_tasks,
             COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
             CASE WHEN COUNT(DISTINCT t.id) > 0
               THEN ROUND((COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END)::DECIMAL / COUNT(DISTINCT t.id)) * 100, 1)
               ELSE 0
             END as progress
      FROM projects p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN project_members pm ON p.id = pm.project_id
      LEFT JOIN tasks t ON p.id = t.project_id
      WHERE p.organization_id = $1
    `;
    const params = [orgId];
    let idx = 2;

    // Employees can only see their projects
    if (role === 'employee') {
      query += ` AND EXISTS (SELECT 1 FROM project_members WHERE project_id = p.id AND user_id = $${idx++})`;
      params.push(userId);
    }

    if (status) { query += ` AND p.status = $${idx++}`; params.push(status); }
    if (search) { query += ` AND p.name ILIKE $${idx++}`; params.push(`%${search}%`); }

    query += ' GROUP BY p.id, u.name ORDER BY p.created_at DESC';

    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

const getProjectById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.organization_id;

    const project = await pool.query(
      `SELECT p.*, u.name as created_by_name,
              COUNT(DISTINCT t.id) as total_tasks,
              COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
              CASE WHEN COUNT(DISTINCT t.id) > 0
                THEN ROUND((COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END)::DECIMAL / COUNT(DISTINCT t.id)) * 100, 1)
                ELSE 0
              END as progress
       FROM projects p
       LEFT JOIN users u ON p.created_by = u.id
       LEFT JOIN tasks t ON p.id = t.project_id
       WHERE p.id = $1 AND p.organization_id = $2
       GROUP BY p.id, u.name`,
      [id, orgId]
    );

    if (!project.rows[0]) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const members = await pool.query(
      `SELECT u.id, u.name, u.email, u.avatar_url, r.name as role_name, pm.role as project_role, pm.joined_at
       FROM project_members pm
       JOIN users u ON pm.user_id = u.id
       JOIN roles r ON u.role_id = r.id
       WHERE pm.project_id = $1`,
      [id]
    );

    res.json({ success: true, data: { ...project.rows[0], members: members.rows } });
  } catch (err) { next(err); }
};

const createProject = async (req, res, next) => {
  try {
    const { name, description, status, priority, start_date, end_date, member_ids } = req.body;
    const orgId = req.user.organization_id;
    const userId = req.user.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const result = await client.query(
        `INSERT INTO projects (name, description, organization_id, created_by, status, priority, start_date, end_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [name, description, orgId, userId, status || 'active', priority || 'medium', start_date, end_date]
      );
      const project = result.rows[0];

      // Add creator as member
      await client.query('INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)', [project.id, userId, 'owner']);

      // Add other members
      if (member_ids && member_ids.length > 0) {
        for (const memberId of member_ids) {
          if (memberId !== userId) {
            await client.query('INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [project.id, memberId, 'member']);
          }
        }
      }

      await client.query('COMMIT');
      res.status(201).json({ success: true, message: 'Project created successfully', data: project });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) { next(err); }
};

const updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, status, priority, start_date, end_date } = req.body;
    const orgId = req.user.organization_id;

    const result = await pool.query(
      `UPDATE projects SET name=$1, description=$2, status=$3, priority=$4, start_date=$5, end_date=$6, updated_at=NOW()
       WHERE id=$7 AND organization_id=$8 RETURNING *`,
      [name, description, status, priority, start_date, end_date, id, orgId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    res.json({ success: true, message: 'Project updated successfully', data: result.rows[0] });
  } catch (err) { next(err); }
};

const deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM projects WHERE id = $1 AND organization_id = $2 RETURNING id',
      [id, req.user.organization_id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (err) { next(err); }
};

const addProjectMember = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { user_id, role } = req.body;

    // Verify user is in same org
    const userCheck = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND organization_id = $2',
      [user_id, req.user.organization_id]
    );
    if (!userCheck.rows[0]) {
      return res.status(404).json({ success: false, message: 'User not found in your organization' });
    }

    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT (project_id, user_id) DO UPDATE SET role = $3',
      [id, user_id, role || 'member']
    );

    res.json({ success: true, message: 'Member added to project' });
  } catch (err) { next(err); }
};

const removeProjectMember = async (req, res, next) => {
  try {
    const { id, userId } = req.params;
    await pool.query('DELETE FROM project_members WHERE project_id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, message: 'Member removed from project' });
  } catch (err) { next(err); }
};

const getProjectProgress = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.organization_id;

    const stats = await pool.query(
      `SELECT
        COUNT(*) as total_tasks,
        COUNT(CASE WHEN status='done' THEN 1 END) as completed,
        COUNT(CASE WHEN status='in_progress' THEN 1 END) as in_progress,
        COUNT(CASE WHEN status='in_review' THEN 1 END) as in_review,
        COUNT(CASE WHEN status='todo' THEN 1 END) as todo,
        COUNT(CASE WHEN due_date < NOW() AND status != 'done' THEN 1 END) as overdue,
        CASE WHEN COUNT(*) > 0
          THEN ROUND((COUNT(CASE WHEN status='done' THEN 1 END)::DECIMAL / COUNT(*)) * 100, 1)
          ELSE 0
        END as progress
      FROM tasks WHERE project_id = $1 AND organization_id = $2`,
      [id, orgId]
    );

    const memberStats = await pool.query(
      `SELECT u.id, u.name, u.avatar_url,
              COUNT(t.id) as total_tasks,
              COUNT(CASE WHEN t.status='done' THEN 1 END) as completed_tasks
       FROM project_members pm
       JOIN users u ON pm.user_id = u.id
       LEFT JOIN tasks t ON t.assigned_to = u.id AND t.project_id = $1
       WHERE pm.project_id = $1
       GROUP BY u.id, u.name, u.avatar_url`,
      [id]
    );

    res.json({ success: true, data: { stats: stats.rows[0], member_stats: memberStats.rows } });
  } catch (err) { next(err); }
};

module.exports = { getProjects, getProjectById, createProject, updateProject, deleteProject, addProjectMember, removeProjectMember, getProjectProgress };
