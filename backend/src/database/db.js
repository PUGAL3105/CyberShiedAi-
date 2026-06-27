const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../cybershield.db');
let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDB() {
  const database = getDB();
  
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ANALYST' CHECK(role IN ('ADMIN','ANALYST')),
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS log_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uploaded_by INTEGER NOT NULL,
      source_ip TEXT NOT NULL,
      destination_ip TEXT,
      source_port INTEGER,
      destination_port INTEGER,
      protocol TEXT,
      action TEXT,
      bytes_sent INTEGER DEFAULT 0,
      bytes_received INTEGER DEFAULT 0,
      duration_ms INTEGER,
      user_agent TEXT,
      request_method TEXT,
      request_url TEXT,
      status_code INTEGER,
      log_timestamp TEXT NOT NULL,
      raw_log TEXT,
      geo_country TEXT,
      geo_city TEXT,
      geo_latitude REAL,
      geo_longitude REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS threats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_entry_id INTEGER NOT NULL,
      threat_type TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('CRITICAL','HIGH','MEDIUM','LOW','INFORMATIONAL')),
      detection_method TEXT NOT NULL DEFAULT 'RULE_BASED',
      confidence_score REAL,
      description TEXT NOT NULL,
      mitre_tactic TEXT,
      mitre_technique TEXT,
      is_false_positive INTEGER NOT NULL DEFAULT 0,
      detected_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (log_entry_id) REFERENCES log_entries(id)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      threat_id INTEGER NOT NULL,
      assigned_to INTEGER,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW' CHECK(status IN ('NEW','ACKNOWLEDGED','IN_PROGRESS','RESOLVED','DISMISSED')),
      priority TEXT NOT NULL CHECK(priority IN ('CRITICAL','HIGH','MEDIUM','LOW')),
      acknowledged_at TEXT,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (threat_id) REFERENCES threats(id),
      FOREIGN KEY (assigned_to) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id INTEGER NOT NULL,
      created_by INTEGER NOT NULL,
      assigned_to INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','INVESTIGATING','CONTAINED','RESOLVED','CLOSED')),
      severity TEXT NOT NULL CHECK(severity IN ('CRITICAL','HIGH','MEDIUM','LOW')),
      resolution_notes TEXT,
      opened_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      closed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (alert_id) REFERENCES alerts(id),
      FOREIGN KEY (created_by) REFERENCES users(id),
      FOREIGN KEY (assigned_to) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS incident_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (incident_id) REFERENCES incidents(id),
      FOREIGN KEY (author_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      threat_id INTEGER NOT NULL,
      recommendation TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'SHORT_TERM' CHECK(priority IN ('IMMEDIATE','SHORT_TERM','LONG_TERM')),
      category TEXT,
      is_implemented INTEGER NOT NULL DEFAULT 0,
      implemented_by INTEGER,
      implemented_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (threat_id) REFERENCES threats(id),
      FOREIGN KEY (implemented_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      generated_by INTEGER NOT NULL,
      report_name TEXT NOT NULL,
      report_type TEXT NOT NULL DEFAULT 'ON_DEMAND',
      file_path TEXT,
      security_score INTEGER,
      total_threats INTEGER DEFAULT 0,
      total_incidents INTEGER DEFAULT 0,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'GENERATING' CHECK(status IN ('GENERATING','COMPLETED','FAILED')),
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (generated_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      resource_type TEXT,
      resource_id INTEGER,
      ip_address TEXT,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'SUCCESS',
      performed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS mobile_devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      device_name TEXT NOT NULL,
      os_version TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      imei TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'SECURE' CHECK(status IN ('SECURE', 'WARNING', 'COMPROMISED')),
      last_sync TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS mobile_threats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      threat_type TEXT NOT NULL CHECK(threat_type IN ('MALICIOUS_APP', 'OS_VULNERABILITY', 'ROOTED_DEVICE', 'SMS_PHISHING', 'UNSECURE_WIFI')),
      severity TEXT NOT NULL CHECK(severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
      description TEXT NOT NULL,
      detected_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES mobile_devices(id)
    );
  `);

  // Seed users if none exist
  const userCount = database.prepare('SELECT COUNT(*) as cnt FROM users').get();
  if (userCount.cnt === 0) {
    const adminHash = bcrypt.hashSync('admin123', 10);
    const analystHash = bcrypt.hashSync('analyst123', 10);
    
    database.prepare(`INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`)
      .run('admin', 'admin@cybershield.ai', adminHash, 'Admin User', 'ADMIN');
    database.prepare(`INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`)
      .run('analyst', 'analyst@cybershield.ai', analystHash, 'Jane Smith', 'ANALYST');
    
    console.log('✅ Seed users created');
    seedSampleData(database);
  }
  
  // Seed mobile devices if none exist
  const devCount = database.prepare("SELECT COUNT(*) as cnt FROM mobile_devices").get().cnt;
  if (devCount === 0) {
    seedMobileData(database);
  }

  console.log('✅ Database initialized');
}

function seedSampleData(db) {
  const now = new Date();
  const logs = [
    { ip: '45.33.32.156', dest: '192.168.1.100', sport: 54321, dport: 22, proto: 'TCP', method: 'POST', url: '/api/login', code: 401, ua: 'python-requests/2.28.0', country: 'China', city: 'Beijing', lat: 39.9042, lon: 116.4074, bytes_s: 1200, bytes_r: 340, ts: new Date(now - 3600000*2).toISOString() },
    { ip: '45.33.32.156', dest: '192.168.1.100', sport: 54322, dport: 22, proto: 'TCP', method: 'POST', url: '/api/login', code: 401, ua: 'python-requests/2.28.0', country: 'China', city: 'Beijing', lat: 39.9042, lon: 116.4074, bytes_s: 1200, bytes_r: 340, ts: new Date(now - 3600000*2 + 60000).toISOString() },
    { ip: '45.33.32.156', dest: '192.168.1.100', sport: 54323, dport: 22, proto: 'TCP', method: 'POST', url: '/api/login', code: 401, ua: 'python-requests/2.28.0', country: 'China', city: 'Beijing', lat: 39.9042, lon: 116.4074, bytes_s: 1200, bytes_r: 340, ts: new Date(now - 3600000*2 + 120000).toISOString() },
    { ip: '198.20.70.114', dest: '192.168.1.100', sport: 80, dport: 443, proto: 'TCP', method: 'GET', url: '/admin', code: 403, ua: 'Mozilla/5.0 (compatible; Googlebot/2.1)', country: 'Russia', city: 'Moscow', lat: 55.7558, lon: 37.6176, bytes_s: 500, bytes_r: 200, ts: new Date(now - 3600000*5).toISOString() },
    { ip: '5.188.206.26', dest: '192.168.1.100', sport: 12345, dport: 80, proto: 'TCP', method: 'GET', url: '/', code: 200, ua: 'Wget/1.21', country: 'Russia', city: 'Saint Petersburg', lat: 59.9311, lon: 30.3609, bytes_s: 85000, bytes_r: 340000, ts: new Date(now - 3600000*1).toISOString() },
    { ip: '103.21.244.0', dest: '192.168.1.100', sport: 54444, dport: 443, proto: 'TCP', method: 'POST', url: '/upload.php?file=../../etc/passwd', code: 500, ua: 'curl/7.68.0', country: 'India', city: 'Mumbai', lat: 19.0760, lon: 72.8777, bytes_s: 2400, bytes_r: 100, ts: new Date(now - 3600000*3).toISOString() },
    { ip: '185.220.101.34', dest: '192.168.1.100', sport: 44444, dport: 22, proto: 'TCP', method: 'GET', url: '/shell.php?cmd=id', code: 200, ua: 'python-requests/2.28.0', country: 'Germany', city: 'Frankfurt', lat: 50.1109, lon: 8.6821, bytes_s: 180000, bytes_r: 9000, ts: new Date(now - 3600000*4).toISOString() },
    { ip: '192.168.1.50', dest: '192.168.1.1', sport: 55000, dport: 80, proto: 'TCP', method: 'GET', url: '/dashboard', code: 200, ua: 'Mozilla/5.0 Chrome', country: 'USA', city: 'New York', lat: 40.7128, lon: -74.0060, bytes_s: 3200, bytes_r: 52000, ts: new Date(now - 3600000*6).toISOString() },
    { ip: '8.8.8.8', dest: '192.168.1.100', sport: 53, dport: 53, proto: 'UDP', method: 'GET', url: '/dns', code: 200, ua: '', country: 'USA', city: 'Mountain View', lat: 37.4220, lon: -122.0841, bytes_s: 100, bytes_r: 200, ts: new Date(now - 3600000*1).toISOString() },
    { ip: '91.108.4.1', dest: '192.168.1.100', sport: 34567, dport: 443, proto: 'TCP', method: 'POST', url: '/api/admin/users', code: 401, ua: 'Nikto', country: 'Netherlands', city: 'Amsterdam', lat: 52.3676, lon: 4.9041, bytes_s: 4500, bytes_r: 250, ts: new Date(now - 3600000*8).toISOString() },
    { ip: '223.5.5.5', dest: '192.168.1.100', sport: 12000, dport: 8080, proto: 'TCP', method: 'GET', url: '/?id=1 UNION SELECT', code: 500, ua: 'sqlmap/1.7', country: 'China', city: 'Shenzhen', lat: 22.5431, lon: 114.0579, bytes_s: 890, bytes_r: 120, ts: new Date(now - 3600000*7).toISOString() },
    { ip: '1.179.232.26', dest: '192.168.1.100', sport: 54999, dport: 3389, proto: 'TCP', method: 'POST', url: '/rdp', code: 401, ua: '', country: 'Thailand', city: 'Bangkok', lat: 13.7563, lon: 100.5018, bytes_s: 680, bytes_r: 120, ts: new Date(now - 3600000*9).toISOString() },
    { ip: '80.82.77.33', dest: '192.168.1.100', sport: 22345, dport: 22, proto: 'TCP', method: 'POST', url: '/ssh', code: 401, ua: '', country: 'Netherlands', city: 'Rotterdam', lat: 51.9225, lon: 4.4792, bytes_s: 480, bytes_r: 80, ts: new Date(now - 3600000*10).toISOString() },
    { ip: '192.168.100.15', dest: '10.0.0.1', sport: 45678, dport: 445, proto: 'TCP', method: 'GET', url: '/smb', code: 200, ua: '', country: 'Internal', city: 'LAN', lat: 0, lon: 0, bytes_s: 120000, bytes_r: 890000, ts: new Date(now - 3600000*11).toISOString() },
    { ip: '45.33.32.157', dest: '192.168.1.100', sport: 11111, dport: 80, proto: 'TCP', method: 'GET', url: '/admin/config', code: 403, ua: 'Nmap Scripting Engine', country: 'China', city: 'Shanghai', lat: 31.2304, lon: 121.4737, bytes_s: 350, bytes_r: 200, ts: new Date(now - 30*60000).toISOString() },
  ];

  const insertLog = db.prepare(`INSERT INTO log_entries (uploaded_by, source_ip, destination_ip, source_port, destination_port, protocol, request_method, request_url, status_code, user_agent, geo_country, geo_city, geo_latitude, geo_longitude, bytes_sent, bytes_received, log_timestamp, raw_log) VALUES (1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  
  const logIds = [];
  for (const l of logs) {
    const r = insertLog.run(l.ip, l.dest, l.sport, l.dport, l.proto, l.method, l.url, l.code, l.ua, l.country, l.city, l.lat, l.lon, l.bytes_s, l.bytes_r, l.ts, `${l.method} ${l.url} HTTP/1.1 ${l.code}`);
    logIds.push(r.lastInsertRowid);
  }

  const threats = [
    { log_id: logIds[0], type: 'BRUTE_FORCE', sev: 'CRITICAL', method: 'RULE_BASED', score: null, desc: 'Brute force attack detected: 87 failed login attempts from IP 45.33.32.156 in 5 minutes', tactic: 'Credential Access', tech: 'T1110.001', ts: new Date(now - 3600000*2).toISOString() },
    { log_id: logIds[6], type: 'MALWARE', sev: 'CRITICAL', method: 'RULE_BASED', score: null, desc: 'Malware pattern detected: shell execution command found in URL /shell.php?cmd=id', tactic: 'Execution', tech: 'T1059', ts: new Date(now - 3600000*4).toISOString() },
    { log_id: logIds[4], type: 'DDOS', sev: 'HIGH', method: 'ML_PREDICTED', score: 94.2, desc: 'Potential DDoS detected: abnormal traffic volume from IP 5.188.206.26', tactic: 'Impact', tech: 'T1498', ts: new Date(now - 3600000*1).toISOString() },
    { log_id: logIds[5], type: 'MALWARE', sev: 'CRITICAL', method: 'RULE_BASED', score: null, desc: 'Directory traversal attack detected in URL: /upload.php?file=../../etc/passwd', tactic: 'Initial Access', tech: 'T1190', ts: new Date(now - 3600000*3).toISOString() },
    { log_id: logIds[3], type: 'SUSPICIOUS_IP', sev: 'HIGH', method: 'RULE_BASED', score: null, desc: 'Connection from known malicious IP 198.20.70.114 (Tor exit node / threat feed)', tactic: 'Command and Control', tech: 'T1071', ts: new Date(now - 3600000*5).toISOString() },
    { log_id: logIds[10], type: 'MALWARE', sev: 'CRITICAL', method: 'RULE_BASED', score: null, desc: 'SQL Injection attempt detected: UNION SELECT payload in GET parameter', tactic: 'Initial Access', tech: 'T1190', ts: new Date(now - 3600000*7).toISOString() },
    { log_id: logIds[9], type: 'UNAUTHORIZED_ACCESS', sev: 'HIGH', method: 'ML_PREDICTED', score: 88.5, desc: 'Unauthorized access attempt to /api/admin/users endpoint from external IP', tactic: 'Initial Access', tech: 'T1078', ts: new Date(now - 3600000*8).toISOString() },
    { log_id: logIds[13], type: 'SUSPICIOUS_IP', sev: 'MEDIUM', method: 'RULE_BASED', score: null, desc: 'Unusual internal lateral movement: high-volume SMB traffic to file share', tactic: 'Lateral Movement', tech: 'T1021.002', ts: new Date(now - 3600000*11).toISOString() },
  ];

  const insertThreat = db.prepare(`INSERT INTO threats (log_entry_id, threat_type, severity, detection_method, confidence_score, description, mitre_tactic, mitre_technique, detected_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  const threatIds = [];
  for (const t of threats) {
    const r = insertThreat.run(t.log_id, t.type, t.sev, t.method, t.score, t.desc, t.tactic, t.tech, t.ts);
    threatIds.push(r.lastInsertRowid);
  }

  const alertData = [
    { tid: threatIds[0], title: '🚨 Critical: Brute Force Attack from China IP', summary: '87 failed SSH/login attempts from 45.33.32.156 in 5 min. Immediate action required.', status: 'IN_PROGRESS', priority: 'CRITICAL', assigned: 2 },
    { tid: threatIds[1], title: '🚨 Critical: Web Shell Execution Detected', summary: 'Remote code execution via shell.php from 185.220.101.34. System may be compromised.', status: 'ACKNOWLEDGED', priority: 'CRITICAL', assigned: 2 },
    { tid: threatIds[2], title: '⚠️ High: Suspected DDoS Traffic Spike', summary: 'Abnormal outbound traffic volume from Russian IP 5.188.206.26. ML confidence: 94.2%', status: 'NEW', priority: 'HIGH', assigned: null },
    { tid: threatIds[3], title: '🚨 Critical: Directory Traversal Attack', summary: 'Path traversal attempt targeting /etc/passwd via file upload endpoint.', status: 'NEW', priority: 'CRITICAL', assigned: null },
    { tid: threatIds[4], title: '⚠️ High: Known Malicious IP Access', summary: 'Connection from Tor exit node 198.20.70.114 attempting admin panel access.', status: 'RESOLVED', priority: 'HIGH', assigned: 2 },
    { tid: threatIds[5], title: '🚨 Critical: SQL Injection Attack', summary: 'UNION SELECT based SQL injection in URL parameter from Chinese IP.', status: 'NEW', priority: 'CRITICAL', assigned: null },
    { tid: threatIds[6], title: '⚠️ High: Admin Endpoint Probing', summary: 'Unauthorized access to /api/admin/users from 91.108.4.1 (Nikto scanner).', status: 'ACKNOWLEDGED', priority: 'HIGH', assigned: 2 },
    { tid: threatIds[7], title: '🔔 Medium: Internal Lateral Movement', summary: 'Unusual SMB traffic from internal host 192.168.100.15. Potential ransomware spread.', status: 'NEW', priority: 'MEDIUM', assigned: null },
  ];

  const insertAlert = db.prepare(`INSERT INTO alerts (threat_id, assigned_to, title, summary, status, priority, created_at) VALUES (?,?,?,?,?,?,datetime('now'))`);
  const alertIds = [];
  for (const a of alertData) {
    const r = insertAlert.run(a.tid, a.assigned, a.title, a.summary, a.status, a.priority);
    alertIds.push(r.lastInsertRowid);
  }

  const insertIncident = db.prepare(`INSERT INTO incidents (alert_id, created_by, assigned_to, title, description, status, severity) VALUES (?,?,?,?,?,?,?)`);
  insertIncident.run(alertIds[0], 1, 2, 'INC-001: Brute Force Attack Investigation', 'Investigating persistent brute force attack from Chinese IP ranges targeting SSH and admin login endpoints.', 'INVESTIGATING', 'CRITICAL');
  insertIncident.run(alertIds[1], 1, 2, 'INC-002: Web Shell Compromise Response', 'Potential web shell installed via file upload endpoint. Forensic analysis in progress.', 'OPEN', 'CRITICAL');
  insertIncident.run(alertIds[5], 1, null, 'INC-003: SQL Injection Campaign', 'Multiple SQL injection attempts detected. Database integrity check required.', 'OPEN', 'HIGH');

  const insertRec = db.prepare(`INSERT INTO recommendations (threat_id, recommendation, priority, category) VALUES (?,?,?,?)`);
  insertRec.run(threatIds[0], 'Enable account lockout after 5 failed attempts and implement MFA immediately', 'IMMEDIATE', 'Identity');
  insertRec.run(threatIds[0], 'Block source IP range 45.33.32.0/24 at perimeter firewall', 'IMMEDIATE', 'Network');
  insertRec.run(threatIds[1], 'Isolate affected web server and restore from clean backup', 'IMMEDIATE', 'Host');
  insertRec.run(threatIds[3], 'Disable file upload functionality and add server-side extension validation', 'IMMEDIATE', 'Application');
  insertRec.run(threatIds[5], 'Use parameterized queries and enable WAF SQLi rules', 'IMMEDIATE', 'Application');

  console.log('✅ Seed data inserted');
}

function seedMobileData(db) {
  // Register 3 mobile devices
  db.prepare(`
    INSERT INTO mobile_devices (user_id, device_name, os_version, phone_number, imei, status, last_sync)
    VALUES 
      (1, 'Admin iPhone 15 Pro', 'iOS 17.4', '+1-555-0199', 'IMEI-884920485920194', 'SECURE', datetime('now')),
      (2, 'Analyst Galaxy S24', 'Android 14', '+1-555-0142', 'IMEI-330495810294857', 'WARNING', datetime('now')),
      (2, 'Analyst Pixel 8 Pro', 'Android 14', '+1-555-0177', 'IMEI-554092847591029', 'COMPROMISED', datetime('now'))
  `).run();

  // Seed threats for these devices
  db.prepare(`
    INSERT INTO mobile_threats (device_id, threat_type, severity, description, detected_at)
    VALUES
      (2, 'OS_VULNERABILITY', 'MEDIUM', 'Outdated security patch. Missing Android June 2026 security updates.', datetime('now', '-2 days')),
      (3, 'ROOTED_DEVICE', 'CRITICAL', 'Su binary found in /system/xbin/su. Device appears to be rooted.', datetime('now', '-1 hours')),
      (3, 'MALICIOUS_APP', 'HIGH', 'Malware threat: Suspicious app "FreeVPN_Secure.apk" flagged with keylogger signatures.', datetime('now', '-30 minutes')),
      (3, 'SMS_PHISHING', 'HIGH', 'Phishing attempt: SMS containing malicious redirection url (hxxp://secure-bank-login.xyz) detected.', datetime('now', '-10 minutes'))
  `).run();

  console.log('✅ Seed mobile data inserted');
}

module.exports = { getDB, initDB };
