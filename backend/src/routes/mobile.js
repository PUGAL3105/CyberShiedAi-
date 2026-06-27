const express = require('express');
const { getDB } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// GET /api/v1/mobile/devices
// Fetches registered mobile devices
router.get('/devices', authenticateToken, (req, res) => {
  try {
    const db = getDB();
    let devices;
    if (req.user.role === 'ADMIN') {
      devices = db.prepare(`
        SELECT md.*, u.full_name as owner_name, u.username as owner_username, u.email as owner_email
        FROM mobile_devices md
        JOIN users u ON md.user_id = u.id
        ORDER BY md.created_at DESC
      `).all();
    } else {
      devices = db.prepare('SELECT * FROM mobile_devices WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    }
    res.json(devices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/mobile/devices
// Registers a new mobile device
router.post('/devices', authenticateToken, (req, res) => {
  try {
    const { deviceName, osVersion, phoneNumber, imei } = req.body;
    if (!deviceName || !osVersion || !phoneNumber || !imei) {
      return res.status(400).json({ error: 'All fields (deviceName, osVersion, phoneNumber, imei) are required' });
    }
    const db = getDB();
    
    // Check if IMEI is already registered
    const existing = db.prepare('SELECT id FROM mobile_devices WHERE imei = ?').get(imei);
    if (existing) {
      return res.status(400).json({ error: 'A device with this IMEI is already registered' });
    }

    const r = db.prepare(`
      INSERT INTO mobile_devices (user_id, device_name, os_version, phone_number, imei, status, last_sync)
      VALUES (?, ?, ?, ?, ?, 'SECURE', datetime('now'))
    `).run(req.user.id, deviceName, osVersion, phoneNumber, imei);

    // Create an audit log entry
    db.prepare("INSERT INTO audit_logs (user_id, action, ip_address, status, details) VALUES (?, 'MOBILE_DEVICE_REGISTERED', ?, 'SUCCESS', ?)")
      .run(req.user.id, req.ip, `Registered mobile device ${deviceName} with IMEI ${imei}`);

    const newDevice = db.prepare('SELECT * FROM mobile_devices WHERE id = ?').get(r.lastInsertRowid);
    res.json(newDevice);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/v1/mobile/threats
// Lists all active threats impacting mobile devices
router.get('/threats', authenticateToken, (req, res) => {
  try {
    const db = getDB();
    let threats;
    if (req.user.role === 'ADMIN') {
      threats = db.prepare(`
        SELECT mt.*, md.device_name, md.phone_number, md.imei, u.full_name as owner_name, u.email as owner_email
        FROM mobile_threats mt
        JOIN mobile_devices md ON mt.device_id = md.id
        JOIN users u ON md.user_id = u.id
        ORDER BY mt.detected_at DESC
      `).all();
    } else {
      threats = db.prepare(`
        SELECT mt.*, md.device_name, md.phone_number, md.imei
        FROM mobile_threats mt
        JOIN mobile_devices md ON mt.device_id = md.id
        WHERE md.user_id = ?
        ORDER BY mt.detected_at DESC
      `).all(req.user.id);
    }
    res.json(threats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
