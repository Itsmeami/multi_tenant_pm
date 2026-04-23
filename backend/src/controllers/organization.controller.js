const pool = require('../config/db');

const getOrganization = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM organizations WHERE id = $1',
      [req.user.organization_id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

const updateOrganization = async (req, res, next) => {
  try {
    const { name, domain } = req.body;
    const result = await pool.query(
      'UPDATE organizations SET name=$1, domain=$2, updated_at=NOW() WHERE id=$3 RETURNING *',
      [name, domain, req.user.organization_id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

const getDashboardStats = async (req, res, next) => {
  try {
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    const role = req.user.role_name;

    let projectFilter = 'p.organization_id = $1';
    let taskFilter = 't.organization_id = $1';
    const params = [orgId];

    if (role === 'employee') {
      projectFilter += ` AND EXISTS (SELECT 1 FROM project_members WHERE project_id = p.id AND user_id = '${userId}')`;
      taskFilter += ` AND t.assigned_to = '${userId}'`;
    }

    const [projectStats, taskStats, recentTasks, teamActivity] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN status='active' THEN 1 END) as active,
          COUNT(CASE WHEN status='completed' THEN 1 END) as completed,
          COUNT(CASE WHEN status='on_hold' THEN 1 END) as on_hold
        FROM projects p WHERE ${projectFilter}`, params),

      pool.query(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN status='todo' THEN 1 END) as todo,
          COUNT(CASE WHEN status='in_progress' THEN 1 END) as in_progress,
          COUNT(CASE WHEN status='in_review' THEN 1 END) as in_review,
          COUNT(CASE WHEN status='done' THEN 1 END) as done,
          COUNT(CASE WHEN due_date < NOW() AND status != 'done' THEN 1 END) as overdue
        FROM tasks t WHERE ${taskFilter}`, params),

      pool.query(`
        SELECT t.id, t.title, t.status, t.priority, t.due_date,
               u.name as assigned_to_name, p.name as project_name
        FROM tasks t
        LEFT JOIN users u ON t.assigned_to = u.id
        LEFT JOIN projects p ON t.project_id = p.id
        WHERE ${taskFilter}
        ORDER BY t.updated_at DESC LIMIT 5`, params),

      role !== 'employee' ? pool.query(`
        SELECT u.id, u.name, u.avatar_url,
               COUNT(t.id) as active_tasks
        FROM users u
        LEFT JOIN tasks t ON t.assigned_to = u.id AND t.status != 'done' AND t.organization_id = $1
        WHERE u.organization_id = $1 AND u.is_active = true
        GROUP BY u.id ORDER BY active_tasks DESC LIMIT 5`, params) : Promise.resolve({ rows: [] }),
    ]);

    res.json({
      success: true,
      data: {
        projects: projectStats.rows[0],
        tasks: taskStats.rows[0],
        recent_tasks: recentTasks.rows,
        team_activity: teamActivity.rows,
      },
    });
  } catch (err) { next(err); }
};

module.exports = { getOrganization, updateOrganization, getDashboardStats };
