const express = require('express');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { computeSecurityScore } = require('../services/securityScore');
const router = express.Router();

router.get('/stats', authenticateToken, (req, res) => {
  const db = getDB();
  const totalThreatsToday = db.prepare("SELECT COUNT(*) as cnt FROM threats WHERE date(detected_at)=date('now') AND is_false_positive=0").get().cnt;
  const criticalAlerts = db.prepare("SELECT COUNT(*) as cnt FROM alerts WHERE priority='CRITICAL' AND status NOT IN ('RESOLVED','DISMISSED')").get().cnt;
  const openIncidents = db.prepare("SELECT COUNT(*) as cnt FROM incidents WHERE status NOT IN ('RESOLVED','CLOSED')").get().cnt;
  const resolvedToday = db.prepare("SELECT COUNT(*) as cnt FROM incidents WHERE status='RESOLVED' AND date(resolved_at)=date('now')").get().cnt;
  const topThreatRow = db.prepare("SELECT threat_type FROM threats GROUP BY threat_type ORDER BY COUNT(*) DESC LIMIT 1").get();
  const topAttackIp = db.prepare("SELECT l.source_ip FROM threats t JOIN log_entries l ON t.log_entry_id=l.id GROUP BY l.source_ip ORDER BY COUNT(*) DESC LIMIT 1").get();
  const bySeverity = db.prepare("SELECT severity, COUNT(*) as count FROM threats WHERE is_false_positive=0 GROUP BY severity").all();
  const sevMap = {};
  for (const s of bySeverity) sevMap[s.severity] = s.count;
  const logsToday = db.prepare("SELECT COUNT(*) as cnt FROM log_entries WHERE date(created_at)=date('now')").get().cnt;
  const totalThreats = db.prepare('SELECT COUNT(*) as cnt FROM threats WHERE is_false_positive=0').get().cnt;
  const score = computeSecurityScore(db);
  res.json({ securityScore: score, totalThreatsToday, totalThreats, criticalAlerts, openIncidents, resolvedToday, topThreatType: topThreatRow?.threat_type || 'NONE', topAttackingIp: topAttackIp?.source_ip || 'N/A', threatsBySeverity: { CRITICAL: sevMap.CRITICAL||0, HIGH: sevMap.HIGH||0, MEDIUM: sevMap.MEDIUM||0, LOW: sevMap.LOW||0 }, logsProcessedToday: logsToday, lastUpdated: new Date().toISOString() });
});

router.get('/security-score', authenticateToken, (req, res) => {
  const db = getDB();
  const score = computeSecurityScore(db);
  let status = 'Critical';
  if (score >= 80) status = 'Secure';
  else if (score >= 60) status = 'Moderate Risk';
  else if (score >= 40) status = 'High Risk';
  res.json({ score, status });
});

router.get('/threat-trend', authenticateToken, (req, res) => {
  const db = getDB();
  const hours = [];
  for (let i = 23; i >= 0; i--) {
    const row = db.prepare(`SELECT COUNT(*) as count FROM threats WHERE datetime(detected_at) >= datetime('now', '-${i+1} hours') AND datetime(detected_at) < datetime('now', '-${i} hours') AND is_false_positive=0`).get();
    hours.push({ hour: `${23-i}h ago`, count: row.count });
  }
  const weekly = [];
  for (let i = 6; i >= 0; i--) {
    const row = db.prepare(`SELECT COUNT(*) as count FROM threats WHERE date(detected_at) = date('now', '-${i} days') AND is_false_positive=0`).get();
    const d = new Date(); d.setDate(d.getDate() - i);
    weekly.push({ day: d.toLocaleDateString('en', {weekday:'short'}), count: row.count });
  }
  res.json({ hourly: hours, weekly });
});

router.get('/geo-attacks', authenticateToken, (req, res) => {
  const db = getDB();
  const attacks = db.prepare("SELECT l.geo_country as country, l.geo_city as city, l.geo_latitude as lat, l.geo_longitude as lon, COUNT(*) as count FROM threats t JOIN log_entries l ON t.log_entry_id=l.id WHERE l.geo_latitude IS NOT NULL AND l.geo_latitude != 0 AND t.is_false_positive=0 GROUP BY l.source_ip").all();
  res.json(attacks);
});

router.get('/top-ips', authenticateToken, (req, res) => {
  const db = getDB();
  const ips = db.prepare("SELECT l.source_ip, l.geo_country, COUNT(*) as count FROM threats t JOIN log_entries l ON t.log_entry_id=l.id WHERE t.is_false_positive=0 GROUP BY l.source_ip ORDER BY count DESC LIMIT 10").all();
  res.json(ips);
});

module.exports = router;
