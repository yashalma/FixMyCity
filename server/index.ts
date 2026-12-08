import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Database from 'better-sqlite3';
import { DateTime } from 'luxon';
import fs from 'fs';
import crypto from 'crypto';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || (
  process.env.NODE_ENV === 'production'
    ? (() => { throw new Error('JWT_SECRET is required in production'); })()
    : crypto.randomBytes(48).toString('hex')
);

// --- Database Setup ---
const db = new Database(process.env.DATABASE_PATH || 'fixmycity.db');

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'user'
  );

  CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT,
    location TEXT,
    address TEXT,
    latitude REAL,
    longitude REAL,
    status TEXT DEFAULT 'pending',
    image_url TEXT,
    tags TEXT,
    upvotes INTEGER DEFAULT 0,
    user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS authorities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS upvotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    issue_id INTEGER NOT NULL,
    UNIQUE(user_id, issue_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(issue_id) REFERENCES issues(id)
  );

  -- Insert default authorities if they don't exist
  INSERT OR IGNORE INTO authorities (name) VALUES 
    ('BMC_Roads'), 
    ('BMC_Water'), 
    ('BEST_Electricity'), 
    ('Mumbai_Police'), 
    ('BMC_Sanitation');
`);

// Create an administrator only when explicit environment credentials are provided.
const adminEmail = process.env.ADMIN_EMAIL?.trim();
const adminPassword = process.env.ADMIN_PASSWORD;
if (adminEmail && adminPassword) {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail) as any;
  if (!existingAdmin) {
    db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)').run(
      adminEmail,
      bcrypt.hashSync(adminPassword, 12),
      'admin'
    );
  }
}

// --- Middleware ---
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000'
}));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static('uploads'));

// --- File Upload Setup ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'));
      return;
    }
    cb(null, true);
  }
});

// --- Auth Middleware ---
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Forbidden' });
    req.user = user;
    next();
  });
};

const isAdmin = (req: any, res: any, next: any) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
};

// --- Routes ---

// Auth
app.post('/api/auth/signup', (req, res) => {
  const { email, password } = req.body;
  try {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (email, password) VALUES (?, ?)').run(email, hashedPassword);
    const token = jwt.sign({ id: result.lastInsertRowid, email, role: 'user' }, JWT_SECRET);
    res.json({ token, user: { email, role: 'user' } });
  } catch (error) {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (user && bcrypt.compareSync(password, user.password)) {
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
    res.json({ token, user: { email: user.email, role: user.role } });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

app.post('/api/auth/login/admin', (req, res) => {
  const { email, password } = req.body;
  const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (user && user.role === 'admin' && bcrypt.compareSync(password, user.password)) {
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
    res.json({ token, user: { email: user.email, role: user.role } });
  } else {
    res.status(401).json({ error: user?.role !== 'admin' ? 'Access denied: User is not an admin' : 'Invalid credentials' });
  }
});

// Authorities list
app.get('/api/authorities', (req, res) => {
  const authorities = db.prepare('SELECT * FROM authorities').all();
  res.json(authorities);
});
app.get('/api/issues', (req, res) => {
  const issues = db.prepare('SELECT * FROM issues ORDER BY created_at DESC').all();
  res.json(issues);
});

app.get('/api/issues/my', authenticateToken, (req: any, res) => {
  const issues = db.prepare('SELECT * FROM issues WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(issues);
});

app.post('/api/issues', authenticateToken, upload.single('image'), (req: any, res) => {
  const { title, category, description, location, address, latitude, longitude, tags } = req.body;
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
  if (!title || !category) {
    return res.status(400).json({ error: 'Title and category are required' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO issues (title, category, description, location, address, latitude, longitude, image_url, tags, user_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(title, category, description, location, address, latitude, longitude, imageUrl, tags, req.user.id);
    res.json({ success: true });
  } catch (error) {
    console.error('Error saving issue:', error);
    res.status(500).json({ error: 'Failed to create issue' });
  }
});

// Admin
app.patch('/api/admin/issues/:id/status', authenticateToken, isAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!['pending', 'in-progress', 'resolved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid issue status' });
  }
  try {
    db.prepare('UPDATE issues SET status = ? WHERE id = ?').run(status, id);
    res.json({ success: true });
  } catch (err) {
    console.error('Update failed:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});


app.post('/api/issues/:id/upvote', authenticateToken, (req: any, res) => {
  const { id } = req.params;
  try {
    // Try to record the upvote
    db.prepare('INSERT INTO upvotes (user_id, issue_id) VALUES (?, ?)').run(req.user.id, id);
    // Increment the upvote count in the issues table
    db.prepare('UPDATE issues SET upvotes = upvotes + 1 WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (error) {
    // If user already upvoted, remove the upvote
    try {
      db.prepare('DELETE FROM upvotes WHERE user_id = ? AND issue_id = ?').run(req.user.id, id);
      db.prepare('UPDATE issues SET upvotes = upvotes - 1 WHERE id = ?').run(id);
      res.json({ success: true, removed: true });
    } catch (err) {
      res.status(400).json({ error: 'Failed to process upvote' });
    }
  }
});

app.delete('/api/admin/issues/:id', authenticateToken, isAdmin, (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM issues WHERE id = ?').run(id);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
