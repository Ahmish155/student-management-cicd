const express = require('express');
const mysql = require('mysql2/promise');
const os = require('os');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const RETRY_DELAY_MS = 3000;

// All database settings come from environment variables (see the Jenkinsfile)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,
  connectTimeout: 5000,
  // MySQL 8.4 needs the client to fetch its RSA key when TLS is not used.
  // This is acceptable here because the traffic stays inside one Docker network.
  // A production system should use TLS (the "ssl" option) instead.
  allowPublicKeyRetrieval: true,
  dateStrings: true
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// MySQL can take a while to start, so keep retrying until it answers.
async function initDatabase() {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS students (
          id INT AUTO_INCREMENT PRIMARY KEY,
          roll_no VARCHAR(30) NOT NULL UNIQUE,
          name VARCHAR(100) NOT NULL,
          email VARCHAR(150) NOT NULL,
          course VARCHAR(100) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);
      console.log(`Connected to MySQL on attempt ${attempt}`);
      return;
    } catch (err) {
      console.error(`MySQL not ready (attempt ${attempt}): ${err.code || err.message}`);
      await sleep(RETRY_DELAY_MS);
    }
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, process.env.STATIC_DIR || 'public')));

// Forwards rejected promises to the error handler
const wrap = (handler) => (req, res, next) => handler(req, res).catch(next);

// Liveness: is the Node.js process responding?
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Readiness: can this container reach the database?
app.get('/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1 FROM students LIMIT 1');
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'not ready', reason: err.code || 'DB_ERROR' });
  }
});

app.get('/api/info', (req, res) => res.json({ container: os.hostname() }));

app.get('/api/students', wrap(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, roll_no, name, email, course, created_at FROM students ORDER BY id');
  res.json(rows);
}));

const LIMITS = { roll_no: 30, name: 100, email: 150, course: 100 };

app.post('/api/students', wrap(async (req, res) => {
  const values = [];
  for (const [field, max] of Object.entries(LIMITS)) {
    const value = String(req.body?.[field] ?? '').trim();
    if (!value) return res.status(400).json({ error: `${field} is required` });
    if (value.length > max) return res.status(400).json({ error: `${field} is too long` });
    values.push(value);
  }
  if (!/^\S+@\S+\.\S+$/.test(values[2])) {
    return res.status(400).json({ error: 'email is not valid' });
  }
  try {
    const [result] = await pool.execute(
      'INSERT INTO students (roll_no, name, email, course) VALUES (?, ?, ?, ?)', values);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'This roll number already exists' });
    }
    throw err;
  }
}));

app.delete('/api/students/:id', wrap(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM students WHERE id = ?', [req.params.id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Student not found' });
  res.json({ deleted: true });
}));

app.use((err, req, res, _next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: 'Invalid request' });
  console.error(err.code || err.message);
  res.status(500).json({ error: 'Database error, please try again' });
});

const server = app.listen(PORT, () => console.log(`Web server listening on port ${PORT}`));
initDatabase();

// Close cleanly when Docker stops the container
process.on('SIGTERM', () => {
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 8000).unref();
});
