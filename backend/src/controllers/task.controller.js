const pool = require('../config/db');

const getTasks = async (req, res, next) => {
  try {
    const { project_id, status, assigned_to, priority, search } = req.query;
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    const role = req.user.role_name;

    let query = `
      SELECT t.*,
             u.name as assigned_to_name, u.email as assigned_to_email, u.avatar_url as assigned_to_avatar,
             cb.name as created_by_name,
             p.name as project_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN users cb ON t.created_by = cb.id
      LEFT JOIN projects p ON t.project_id = p.id
      WHERE t.organization_id = $1
    `;
    const params = [orgId];
    let idx = 2;

    // Employees only see their tasks
    if (role === 'employee') {
      query += ` AND t.assigned_to = $${idx++}`;
      params.push(userId);
    }

    if (project_id) { query += ` AND t.project_id = $${idx++}`; params.push(project_id); }
    if (status) { query += ` AND t.status = $${idx++}`; params.push(status); }
    if (assigned_to) { query += ` AND t.assigned_to = $${idx++}`; params.push(assigned_to); }
    if (priority) { query += ` AND t.priority = $${idx++}`; params.push(priority); }
    if (search) { query += ` AND t.title ILIKE $${idx++}`; params.push(`%${search}%`); }

    query += ' ORDER BY t.created_at DESC';

    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

const getTaskById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const task = await pool.query(
      `SELECT t.*, u.name as assigned_to_name, u.email as assigned_to_email, p.name as project_name
       FROM tasks t
       LEFT JOIN users u ON t.assigned_to = u.id
       LEFT JOIN projects p ON t.project_id = p.id
       WHERE t.id = $1 AND t.organization_id = $2`,
      [id, req.user.organization_id]
    );

    if (!task.rows[0]) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const logs = await pool.query(
      `SELECT tl.*, u.name as updated_by_name
       FROM task_logs tl
       LEFT JOIN users u ON tl.updated_by = u.id
       WHERE tl.task_id = $1
       ORDER BY tl.created_at DESC`,
      [id]
    );

    res.json({ success: true, data: { ...task.rows[0], logs: logs.rows } });
  } catch (err) { next(err); }
};

const createTask = async (req, res, next) => {
  try {
    const { title, description, project_id, assigned_to, status, priority, due_date, estimated_hours } = req.body;
    const orgId = req.user.organization_id;

    // Check project belongs to org
    const projectCheck = await pool.query(
      'SELECT id FROM projects WHERE id = $1 AND organization_id = $2',
      [project_id, orgId]
    );
    if (!projectCheck.rows[0]) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const result = await pool.query(
      `INSERT INTO tasks (title, description, project_id, assigned_to, created_by, organization_id, status, priority, due_date, estimated_hours)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [title, description, project_id, assigned_to, req.user.id, orgId, status || 'todo', priority || 'medium', due_date, estimated_hours]
    );

    // Log creation
    await pool.query(
      'INSERT INTO task_logs (task_id, old_status, new_status, comment, updated_by) VALUES ($1, $2, $3, $4, $5)',
      [result.rows[0].id, null, result.rows[0].status, 'Task created', req.user.id]
    );

    // Auto-add assigned user to project_members
    if (assigned_to) {
      await pool.query(
        'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [project_id, assigned_to, 'member']
      );
    }

    res.status(201).json({ success: true, message: 'Task created successfully', data: result.rows[0] });
  } catch (err) { next(err); }
};

const updateTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, assigned_to, status, priority, due_date, estimated_hours, actual_hours, comment } = req.body;
    const orgId = req.user.organization_id;
    const role = req.user.role_name;

    // Get current task
    const current = await pool.query('SELECT * FROM tasks WHERE id = $1 AND organization_id = $2', [id, orgId]);
    if (!current.rows[0]) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Employees can only update their assigned tasks (status and hours)
    if (role === 'employee' && current.rows[0].assigned_to !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You can only update tasks assigned to you' });
    }

    const oldStatus = current.rows[0].status;
    const newStatus = status || oldStatus;

    let result;
    if (role === 'employee') {
      // Limited update for employees
      result = await pool.query(
        `UPDATE tasks SET status=$1, actual_hours=$2, updated_at=NOW()
         WHERE id=$3 AND organization_id=$4 RETURNING *`,
        [newStatus, actual_hours || current.rows[0].actual_hours, id, orgId]
      );
    } else {
      result = await pool.query(
        `UPDATE tasks SET title=$1, description=$2, assigned_to=$3, status=$4, priority=$5, due_date=$6, estimated_hours=$7, actual_hours=$8, updated_at=NOW()
         WHERE id=$9 AND organization_id=$10 RETURNING *`,
        [title || current.rows[0].title, description, assigned_to || current.rows[0].assigned_to, newStatus, priority || current.rows[0].priority, due_date, estimated_hours, actual_hours, id, orgId]
      );
    }

    // Log status change
    if (oldStatus !== newStatus || comment || actual_hours) {
      await pool.query(
        'INSERT INTO task_logs (task_id, old_status, new_status, comment, updated_by, hours_logged) VALUES ($1, $2, $3, $4, $5, $6)',
        [id, oldStatus, newStatus, comment || null, req.user.id, actual_hours || 0]
      );
    }

    res.json({ success: true, message: 'Task updated successfully', data: result.rows[0] });
  } catch (err) { next(err); }
};

const deleteTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM tasks WHERE id = $1 AND organization_id = $2 RETURNING id',
      [id, req.user.organization_id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (err) { next(err); }
};

const getTaskLogs = async (req, res, next) => {
  try {
    const { task_id } = req.params;
    const logs = await pool.query(
      `SELECT tl.*, u.name as updated_by_name
       FROM task_logs tl
       LEFT JOIN users u ON tl.updated_by = u.id
       WHERE tl.task_id = $1
       ORDER BY tl.created_at DESC`,
      [task_id]
    );
    res.json({ success: true, data: logs.rows });
  } catch (err) { next(err); }
};

module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask, getTaskLogs };
