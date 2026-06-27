const express = require('express');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  const db = getDB();
  const { status, priority, page = 0, size = 20 } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (status) { where += ' AND a.status = ?'; params.push(status); }
  if (priority) { where += ' AND a.priority = ?'; params.push(priority); }
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM alerts a ${where}`).get(...params).cnt;
  const offset = parseInt(page) * parseInt(size);
  const alerts = db.prepare(`SELECT a.*, t.threat_type, t.severity as threat_severity, l.source_ip, l.geo_country FROM alerts a LEFT JOIN threats t ON a.threat_id=t.id LEFT JOIN log_entries l ON t.log_entry_id=l.id ${where} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`).all(...params, parseInt(size), offset);
  res.json({ content: alerts, totalElements: total, totalPages: Math.ceil(total / parseInt(size)), pageNumber: parseInt(page), pageSize: parseInt(size) });
});

router.get('/:id', authenticateToken, (req, res) => {
  const db = getDB();
  const alert = db.prepare('SELECT a.*, t.threat_type, t.severity as threat_severity, t.description as threat_desc, t.mitre_tactic, t.mitre_technique, l.source_ip, l.geo_country, l.geo_city, l.request_url FROM alerts a LEFT JOIN threats t ON a.threat_id=t.id LEFT JOIN log_entries l ON t.log_entry_id=l.id WHERE a.id=?').get(req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  
  const recs = db.prepare('SELECT * FROM recommendations WHERE threat_id = ?').all(alert.threat_id);
  res.json({ ...alert, recommendations: recs });
});

router.put('/:id/acknowledge', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare("UPDATE alerts SET status='ACKNOWLEDGED', acknowledged_at=datetime('now'), assigned_to=?, updated_at=datetime('now') WHERE id=?").run(req.user.id, req.params.id);
  res.json({ message: 'Alert acknowledged' });
});

router.put('/:id/resolve', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare("UPDATE alerts SET status='RESOLVED', resolved_at=datetime('now'), updated_at=datetime('now') WHERE id=?").run(req.params.id);
  res.json({ message: 'Alert resolved' });
});

router.put('/:id/assign', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare("UPDATE alerts SET assigned_to=?, status='ACKNOWLEDGED', updated_at=datetime('now') WHERE id=?").run(req.body.userId, req.params.id);
  res.json({ message: 'Alert assigned' });
});

router.put('/:id/dismiss', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare("UPDATE alerts SET status='DISMISSED', updated_at=datetime('now') WHERE id=?").run(req.params.id);
  res.json({ message: 'Alert dismissed' });
});

module.exports = router;
