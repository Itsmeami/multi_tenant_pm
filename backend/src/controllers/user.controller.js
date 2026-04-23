const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const getUsers = async (req, res, next) => {
  try {
    const { role, is_active, search } = req.query;
    let query = `
      SELECT u.id, u.name, u.email, u.is_active, u.avatar_url, u.last_login, u.created_at,
             r.id as role_id, r.name as role_name,
             COUNT(DISTINCT pm.project_id) as project_count,
             COUNT(DISTINCT t.id) as task_count
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN project_members pm ON u.id = pm.user_id
      LEFT JOIN tasks t ON u.id = t.assigned_to AND t.organization_id = u.organization_id
      WHERE u.organization_id = $1
    `;
    const params = [req.user.organization_id];
    let idx = 2;

    if (role) { query += ` AND r.name = $${idx++}`; params.push(role); }
    if (is_active !== undefined) { query += ` AND u.is_active = $${idx++}`; params.push(is_active); }
    if (search) { query += ` AND (u.name ILIKE $${idx} OR u.email ILIKE $${idx++})`; params.push(`%${search}%`); }

    query += ' GROUP BY u.id, r.id ORDER BY u.created_at DESC';

    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role_id } = req.body;

    // Check email within org
    const exists = await pool.query(
      'SELECT id FROM users WHERE email = $1 AND organization_id = $2',
      [email, req.user.organization_id]
    );
    if (exists.rows[0]) {
      return res.status(409).json({ success: false, message: 'User with this email already exists in your organization' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role_id, organization_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role_id, organization_id, is_active, created_at`,
      [name, email, hashedPassword, role_id, req.user.organization_id]
    );

    const user = result.rows[0];
    const roleResult = await pool.query('SELECT name FROM roles WHERE id = $1', [role_id]);
    user.role_name = roleResult.rows[0]?.name;

    res.status(201).json({ success: true, message: 'User created successfully', data: user });
  } catch (err) { next(err); }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, role_id, is_active, password } = req.body;

    // Ensure user belongs to org
    const existing = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND organization_id = $2',
      [id, req.user.organization_id]
    );
    if (!existing.rows[0]) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let passwordUpdate = '';
    const params = [name, email, role_id, is_active, id, req.user.organization_id];
    if (password) {
      const hashed = await bcrypt.hash(password, 12);
      passwordUpdate = ', password = $7';
      params.splice(4, 0, hashed);
    }

    const result = await pool.query(
      `UPDATE users SET name=$1, email=$2, role_id=$3, is_active=$4${passwordUpdate}, updated_at=NOW()
       WHERE id=$${password ? 6 : 5} AND organization_id=$${password ? 7 : 6}
       RETURNING id, name, email, role_id, is_active, updated_at`,
      params
    );

    res.json({ success: true, message: 'User updated successfully', data: result.rows[0] });
  } catch (err) { next(err); }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Prevent self-deletion
    if (id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 AND organization_id = $2 RETURNING id',
      [id, req.user.organization_id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) { next(err); }
};

const getRoles = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY id');
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

module.exports = { getUsers, createUser, updateUser, deleteUser, getRoles };
