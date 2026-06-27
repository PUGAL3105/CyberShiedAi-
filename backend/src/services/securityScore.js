function computeSecurityScore(db) {
  const critical = db.prepare("SELECT COUNT(*) as cnt FROM threats WHERE severity='CRITICAL' AND is_false_positive=0 AND datetime(detected_at) >= datetime('now','-24 hours')").get().cnt;
  const high = db.prepare("SELECT COUNT(*) as cnt FROM threats WHERE severity='HIGH' AND is_false_positive=0 AND datetime(detected_at) >= datetime('now','-24 hours')").get().cnt;
  const openInc = db.prepare("SELECT COUNT(*) as cnt FROM incidents WHERE status NOT IN ('RESOLVED','CLOSED')").get().cnt;
  const unackAlerts = db.prepare("SELECT COUNT(*) as cnt FROM alerts WHERE status='NEW'").get().cnt;
  const resolved = db.prepare("SELECT COUNT(*) as cnt FROM incidents WHERE status IN ('RESOLVED','CLOSED') AND datetime(resolved_at) >= datetime('now','-24 hours')").get().cnt;
  let score = 100 - (critical * 12) - (high * 6) - (openInc * 4) - (unackAlerts * 2) + (resolved * 2);
  return Math.max(0, Math.min(100, Math.round(score)));
}

module.exports = { computeSecurityScore };
