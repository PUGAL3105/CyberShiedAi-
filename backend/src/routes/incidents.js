const express = require('express');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  const db = getDB();
  const { status, page = 0, size = 20 } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (status) { where += ' AND i.status = ?'; params.push(status); }
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM incidents i ${where}`).get(...params).cnt;
  const offset = parseInt(page) * parseInt(size);
  const incidents = db.prepare(`SELECT i.*, u1.full_name as created_by_name, u2.full_name as assigned_to_name FROM incidents i LEFT JOIN users u1 ON i.created_by=u1.id LEFT JOIN users u2 ON i.assigned_to=u2.id ${where} ORDER BY i.opened_at DESC LIMIT ? OFFSET ?`).all(...params, parseInt(size), offset);
  res.json({ content: incidents, totalElements: total, totalPages: Math.ceil(total / parseInt(size)), pageNumber: parseInt(page), pageSize: parseInt(size) });
});

router.post('/', authenticateToken, (req, res) => {
  const db = getDB();
  const { alertId, title, description, severity } = req.body;
  const alert = db.prepare('SELECT * FROM alerts WHERE id=?').get(alertId);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  const r = db.prepare('INSERT INTO incidents (alert_id, created_by, title, description, severity) VALUES (?,?,?,?,?)').run(alertId, req.user.id, title, description, severity || alert.priority);
  res.json({ id: r.lastInsertRowid, message: 'Incident created' });
});

router.get('/:id', authenticateToken, (req, res) => {
  const db = getDB();
  const incident = db.prepare('SELECT i.*, u1.full_name as created_by_name, u2.full_name as assigned_to_name FROM incidents i LEFT JOIN users u1 ON i.created_by=u1.id LEFT JOIN users u2 ON i.assigned_to=u2.id WHERE i.id=?').get(req.params.id);
  if (!incident) return res.status(404).json({ error: 'Incident not found' });
  const notes = db.prepare('SELECT n.*, u.full_name as author_name FROM incident_notes n LEFT JOIN users u ON n.author_id=u.id WHERE n.incident_id=? ORDER BY n.created_at ASC').all(req.params.id);
  res.json({ ...incident, notes });
});

router.put('/:id/status', authenticateToken, (req, res) => {
  const db = getDB();
  const { status, assignedTo, resolutionNotes } = req.body;
  let sql = "UPDATE incidents SET status=?, updated_at=datetime('now')";
  const params = [status];
  if (assignedTo) { sql += ', assigned_to=?'; params.push(assignedTo); }
  if (resolutionNotes) { sql += ', resolution_notes=?'; params.push(resolutionNotes); }
  if (status === 'RESOLVED') { sql += ", resolved_at=datetime('now')"; }
  if (status === 'CLOSED') { sql += ", closed_at=datetime('now')"; }
  sql += ' WHERE id=?';
  params.push(req.params.id);
  db.prepare(sql).run(...params);
  res.json({ message: 'Incident updated' });
});

router.post('/:id/notes', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare('INSERT INTO incident_notes (incident_id, author_id, note) VALUES (?,?,?)').run(req.params.id, req.user.id, req.body.note);
  res.json({ message: 'Note added' });
});

module.exports = router;
