const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { parseLogFile } = require('../services/logParser');
const { detectThreats } = require('../services/threatDetector');
const router = express.Router();

const upload = multer({ dest: path.join(__dirname, '../../uploads/') });

router.post('/upload', authenticateToken, upload.single('logFile'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const db = getDB();
    const parsed = await parseLogFile(req.file.path, req.file.originalname);
    let inserted = 0, threatsDetected = 0;
    for (const entry of parsed) {
      try {
        const r = db.prepare(`INSERT INTO log_entries (uploaded_by, source_ip, destination_ip, source_port, destination_port, protocol, request_method, request_url, status_code, user_agent, bytes_sent, bytes_received, log_timestamp, raw_log, geo_country, geo_city, geo_latitude, geo_longitude) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .run(req.user.id, entry.sourceIp, entry.destIp, entry.sourcePort, entry.destPort, entry.protocol, entry.method, entry.url, entry.statusCode, entry.userAgent, entry.bytesSent, entry.bytesReceived, entry.timestamp, entry.raw, entry.country, entry.city, entry.lat, entry.lon);
        inserted++;
        const threats = detectThreats({ id: r.lastInsertRowid, ...entry }, db);
        threatsDetected += threats.length;
      } catch (e) { /* skip bad rows */ }
    }
    fs.unlinkSync(req.file.path);
    res.json({ message: `Processed ${inserted} log entries, detected ${threatsDetected} threats`, inserted, threatsDetected });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/', authenticateToken, (req, res) => {
  const db = getDB();
  const page = parseInt(req.query.page) || 0;
  const size = parseInt(req.query.size) || 20;
  const offset = page * size;
  const total = db.prepare('SELECT COUNT(*) as cnt FROM log_entries').get().cnt;
  const logs = db.prepare('SELECT * FROM log_entries ORDER BY created_at DESC LIMIT ? OFFSET ?').all(size, offset);
  res.json({ content: logs, totalElements: total, totalPages: Math.ceil(total / size), pageNumber: page, pageSize: size });
});

module.exports = router;
