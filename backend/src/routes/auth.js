const express = require('express');
const bcrypt = require('bcryptjs');
const { getDB } = require('../database/db');
const { generateToken, authenticateToken } = require('../middleware/auth');
const router = express.Router();

router.post('/register', (req, res) => {
  try {
    const { username, email, password, fullName } = req.body;
    if (!username || !email || !password || !fullName) {
      return res.status(400).json({ error: 'All fields (username, email, password, fullName) are required' });
    }
    const db = getDB();
    const hash = bcrypt.hashSync(password, 10);
    const r = db.prepare('INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?,?,?,?,?)')
      .run(username, email, hash, fullName, 'ANALYST');
    
    db.prepare("INSERT INTO audit_logs (user_id, action, ip_address, status, details) VALUES (?, 'REGISTER', ?, 'SUCCESS', ?)")
      .run(r.lastInsertRowid, req.ip, `Registered user ${username}`);
      
    res.json({ id: r.lastInsertRowid, username, email, fullName, role: 'ANALYST' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(user.id);
    db.prepare("INSERT INTO audit_logs (user_id, action, ip_address, status) VALUES (?, 'LOGIN', ?, 'SUCCESS')").run(user.id, req.ip);
    const token = generateToken(user);
    res.json({ token, tokenType: 'Bearer', expiresIn: 86400, user: { id: user.id, username: user.username, fullName: user.full_name, role: user.role, email: user.email } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  const db = getDB();
  const user = db.prepare('SELECT id, username, email, full_name, role, created_at, last_login FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

router.get('/users', authenticateToken, (req, res) => {
  const db = getDB();
  const users = db.prepare('SELECT id, username, email, full_name, role, is_active, created_at, last_login FROM users').all();
  res.json(users);
});

router.post('/users', authenticateToken, (req, res) => {
  if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Admin only' });
  const { username, email, password, fullName, role } = req.body;
  const db = getDB();
  const hash = bcrypt.hashSync(password, 10);
  try {
    const r = db.prepare('INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?,?,?,?,?)').run(username, email, hash, fullName, role || 'ANALYST');
    res.json({ id: r.lastInsertRowid, username, email, fullName, role: role || 'ANALYST' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
