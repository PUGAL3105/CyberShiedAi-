const express = require('express');
const path = require('path');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generatePDFReport } = require('../services/reportGenerator');
const { computeSecurityScore } = require('../services/securityScore');
const router = express.Router();

router.post('/generate', authenticateToken, async (req, res) => {
  const db = getDB();
  const { reportName, reportType = 'ON_DEMAND', periodStart, periodEnd } = req.body;
  const start = periodStart || new Date(Date.now() - 7 * 86400000).toISOString();
  const end = periodEnd || new Date().toISOString();
  const score = computeSecurityScore(db);
  const threats = db.prepare('SELECT COUNT(*) as cnt FROM threats WHERE is_false_positive=0').get().cnt;
  const incidents = db.prepare('SELECT COUNT(*) as cnt FROM incidents').get().cnt;
  const r = db.prepare('INSERT INTO reports (generated_by, report_name, report_type, security_score, total_threats, total_incidents, period_start, period_end, status) VALUES (?,?,?,?,?,?,?,?,\'GENERATING\')').run(req.user.id, reportName || `Security Report ${new Date().toLocaleDateString()}`, reportType, score, threats, incidents, start, end);
  const reportId = r.lastInsertRowid;
  const fileName = `report_${reportId}_${Date.now()}.pdf`;
  const filePath = path.join(__dirname, '../../reports/', fileName);
  try {
    await generatePDFReport(filePath, { reportId, score, threats, incidents, start, end, generatedBy: req.user.fullName || req.user.username }, db);
    db.prepare("UPDATE reports SET status='COMPLETED', file_path=? WHERE id=?").run(fileName, reportId);
    res.json({ id: reportId, fileName, message: 'Report generated successfully' });
  } catch (e) {
    db.prepare("UPDATE reports SET status='FAILED' WHERE id=?").run(reportId);
    res.status(500).json({ error: e.message });
  }
});

router.get('/', authenticateToken, (req, res) => {
  const db = getDB();
  const reports = db.prepare('SELECT r.*, u.full_name as generated_by_name FROM reports r LEFT JOIN users u ON r.generated_by=u.id ORDER BY r.generated_at DESC').all();
  res.json(reports);
});

router.get('/:id/download', authenticateToken, (req, res) => {
  const db = getDB();
  const report = db.prepare('SELECT * FROM reports WHERE id=?').get(req.params.id);
  if (!report || !report.file_path) return res.status(404).json({ error: 'Report not found' });
  const filePath = path.join(__dirname, '../../reports/', report.file_path);
  res.download(filePath, report.report_name + '.pdf');
});

module.exports = router;
