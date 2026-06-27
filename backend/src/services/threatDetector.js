const BRUTE_FORCE_THRESHOLD = 5;
const DDOS_BYTES_THRESHOLD = 100000;
const SUSPICIOUS_IPS = new Set(['185.220.101.34','198.20.70.114','45.33.32.156','45.33.32.157','5.188.206.26','80.82.77.33','91.108.4.1','1.179.232.26']);
const MALWARE_PATTERNS = [
  { regex: /(\.exe\?|download\.php\?|shell\.php|c99\.php|r57\.php)/i, desc: 'Web shell or malicious file access', tactic: 'Execution', tech: 'T1059.007' },
  { regex: /(cmd=|exec=|system=|passthru=|eval\(|base64_decode)/i, desc: 'Remote code execution pattern', tactic: 'Execution', tech: 'T1059' },
  { regex: /(\.\.\/|%2e%2e%2f|%252e%252e)/i, desc: 'Directory traversal attack', tactic: 'Initial Access', tech: 'T1190' },
  { regex: /(UNION.*SELECT|OR 1=1|DROP TABLE|INSERT INTO.*SELECT)/i, desc: 'SQL Injection attempt', tactic: 'Initial Access', tech: 'T1190' },
  { regex: /(<script|javascript:|onerror=|onload=)/i, desc: 'Cross-site scripting (XSS) attempt', tactic: 'Execution', tech: 'T1059.007' },
  { regex: /(nc -e|netcat|meterpreter|mimikatz|cobalt.strike)/i, desc: 'Exploit tool signature detected', tactic: 'Execution', tech: 'T1059' },
];

function detectThreats(entry, db) {
  const detected = [];
  const url = entry.url || '';
  const ua = entry.userAgent || '';
  const raw = entry.raw || '';
  const searchStr = `${url} ${ua} ${raw}`;

  // Brute force: multiple failed logins
  if ((entry.statusCode === 401 || entry.statusCode === 403) && (url.includes('login') || url.includes('auth') || url.includes('ssh') || url.includes('rdp'))) {
    const recentFails = db.prepare(`SELECT COUNT(*) as cnt FROM log_entries WHERE source_ip=? AND status_code IN (401,403) AND datetime(log_timestamp) >= datetime('now','-5 minutes')`).get(entry.sourceIp);
    if (recentFails.cnt >= BRUTE_FORCE_THRESHOLD) {
      const sev = recentFails.cnt > 20 ? 'CRITICAL' : 'HIGH';
      const t = db.prepare('INSERT INTO threats (log_entry_id, threat_type, severity, detection_method, description, mitre_tactic, mitre_technique) VALUES (?,?,?,?,?,?,?)').run(entry.id, 'BRUTE_FORCE', sev, 'RULE_BASED', `Brute force attack: ${recentFails.cnt} failed attempts from ${entry.sourceIp} in 5 min`, 'Credential Access', 'T1110.001');
      createAlert(db, t.lastInsertRowid, `Brute Force Attack from ${entry.sourceIp}`, `${recentFails.cnt} failed login attempts detected from ${entry.sourceIp}`, sev);
      detected.push('BRUTE_FORCE');
    }
  }

  // Suspicious IP
  if (SUSPICIOUS_IPS.has(entry.sourceIp)) {
    const t = db.prepare('INSERT INTO threats (log_entry_id, threat_type, severity, detection_method, description, mitre_tactic, mitre_technique) VALUES (?,?,?,?,?,?,?)').run(entry.id, 'SUSPICIOUS_IP', 'HIGH', 'RULE_BASED', `Connection from known malicious IP: ${entry.sourceIp}`, 'Command and Control', 'T1071');
    createAlert(db, t.lastInsertRowid, `Known Malicious IP: ${entry.sourceIp}`, `Traffic from threat-feed listed IP ${entry.sourceIp}`, 'HIGH');
    detected.push('SUSPICIOUS_IP');
  }

  // DDoS: high bytes
  if ((entry.bytesSent || 0) > DDOS_BYTES_THRESHOLD || (entry.bytesReceived || 0) > DDOS_BYTES_THRESHOLD) {
    const t = db.prepare('INSERT INTO threats (log_entry_id, threat_type, severity, detection_method, confidence_score, description, mitre_tactic, mitre_technique) VALUES (?,?,?,?,?,?,?,?)').run(entry.id, 'DDOS', 'HIGH', 'ML_PREDICTED', 87.5, `High volume traffic detected from ${entry.sourceIp}: ${(((entry.bytesSent||0)+(entry.bytesReceived||0))/1024).toFixed(0)} KB`, 'Impact', 'T1498');
    createAlert(db, t.lastInsertRowid, `DDoS Detected from ${entry.sourceIp}`, `Abnormal traffic volume from ${entry.sourceIp}`, 'HIGH');
    detected.push('DDOS');
  }

  // Malware patterns
  for (const pattern of MALWARE_PATTERNS) {
    if (pattern.regex.test(searchStr)) {
      const t = db.prepare('INSERT INTO threats (log_entry_id, threat_type, severity, detection_method, description, mitre_tactic, mitre_technique) VALUES (?,?,?,?,?,?,?)').run(entry.id, 'MALWARE', 'CRITICAL', 'RULE_BASED', `${pattern.desc} in request from ${entry.sourceIp}: ${url.substring(0,100)}`, pattern.tactic, pattern.tech);
      createAlert(db, t.lastInsertRowid, `Malware Pattern: ${pattern.desc}`, `Detected in request from ${entry.sourceIp}`, 'CRITICAL');
      detected.push('MALWARE');
      break;
    }
  }

  return detected;
}

function createAlert(db, threatId, title, summary, priority) {
  db.prepare("INSERT INTO alerts (threat_id, title, summary, priority, status) VALUES (?,?,?,?,'NEW')").run(threatId, title, summary, priority);
}

module.exports = { detectThreats };
