const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');

const signup = async (req, res, next) => {
  try {
    const { name, email, password, organizationName, organizationDomain } = req.body;

    // Check if org domain already exists
    const orgCheck = await pool.query('SELECT id FROM organizations WHERE domain = $1', [organizationDomain]);
    if (orgCheck.rows[0]) {
      return res.status(409).json({ success: false, message: 'Organization domain already registered' });
    }

    // Create slug from org name
    const slug = organizationName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-') + '-' + Date.now();

    // Get admin role
    const roleResult = await pool.query("SELECT id FROM roles WHERE name = 'admin'");
    const adminRoleId = roleResult.rows[0]?.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create organization
      const orgResult = await client.query(
        'INSERT INTO organizations (name, domain, slug) VALUES ($1, $2, $3) RETURNING *',
        [organizationName, organizationDomain, slug]
      );
      const org = orgResult.rows[0];

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create admin user
      const userResult = await client.query(
        'INSERT INTO users (name, email, password, role_id, organization_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role_id, organization_id',
        [name, email, hashedPassword, adminRoleId, org.id]
      );
      const user = userResult.rows[0];

      await client.query('COMMIT');

      const tokenPayload = { userId: user.id, organizationId: org.id };
      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Store refresh token
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await pool.query('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)', [user.id, refreshToken, expiresAt]);

      res.status(201).json({
        success: true,
        message: 'Organization and admin account created successfully',
        data: { user: { ...user, role_name: 'admin' }, organization: org, accessToken, refreshToken },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password, organizationSlug } = req.body;

    let query = `
      SELECT u.*, r.name as role_name, r.permissions, o.name as org_name, o.slug as org_slug
      FROM users u
      JOIN roles r ON u.role_id = r.id
      JOIN organizations o ON u.organization_id = o.id
      WHERE u.email = $1 AND u.is_active = true AND o.is_active = true
    `;
    const params = [email];

    if (organizationSlug) {
      query += ' AND o.slug = $2';
      params.push(organizationSlug);
    }

    const result = await pool.query(query, params);
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Update last login
    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const tokenPayload = { userId: user.id, organizationId: user.organization_id };
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, refreshToken, expiresAt]
    );

    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful',
      data: { user: userWithoutPassword, accessToken, refreshToken },
    });
  } catch (err) {
    next(err);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return res.status(401).json({ success: false, message: 'Refresh token required' });

    const decoded = verifyRefreshToken(token);
    const stored = await pool.query(
      'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
      [token]
    );

    if (!stored.rows[0]) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    // Delete old, issue new
    await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token]);

    const tokenPayload = { userId: decoded.userId, organizationId: decoded.organizationId };
    const newAccessToken = generateAccessToken(tokenPayload);
    const newRefreshToken = generateRefreshToken(tokenPayload);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)', [decoded.userId, newRefreshToken, expiresAt]);

    res.json({ success: true, data: { accessToken: newAccessToken, refreshToken: newRefreshToken } });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res) => {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.role_id, u.organization_id, u.is_active, u.avatar_url, u.last_login, u.created_at,
            r.name as role_name, r.permissions,
            o.name as org_name, o.slug as org_slug, o.domain as org_domain
     FROM users u
     JOIN roles r ON u.role_id = r.id
     JOIN organizations o ON u.organization_id = o.id
     WHERE u.id = $1`,
    [req.user.id]
  );
  res.json({ success: true, data: result.rows[0] });
};

const logout = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;
    if (token) {
      await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

module.exports = { signup, login, refreshToken, getMe, logout };
