require("dotenv").config();
const { Pool } = require("pg");

console.log("DATABASE_URL:", process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

pool
  .query("SELECT NOW()")
  .then((res) => console.log("✅ DB Connected:", res.rows[0]))
  .catch((err) => console.error("❌ DB Error:", err));

module.exports = pool;
