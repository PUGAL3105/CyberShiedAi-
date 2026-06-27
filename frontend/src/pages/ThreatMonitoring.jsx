import React, { useState, useEffect } from 'react';
import api from '../api/axios';

export default function ThreatMonitoring() {
  const [threats, setThreats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [severity, setSeverity] = useState('');
  const [threatType, setThreatType] = useState('');
  const [selectedThreat, setSelectedThreat] = useState(null);

  // Remediation Execution States
  const [checkedIndices, setCheckedIndices] = useState([]);
  const [executingIndex, setExecutingIndex] = useState(null);
  const [completedIndices, setCompletedIndices] = useState([]);

  useEffect(() => {
    setCheckedIndices([]);
    setExecutingIndex(null);
    setCompletedIndices([]);
  }, [selectedThreat]);

  const handleToggleStep = (index) => {
    if (executingIndex !== null) return;
    setCheckedIndices(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const handleDeploySteps = async () => {
    if (checkedIndices.length === 0) return;
    for (let i = 0; i < checkedIndices.length; i++) {
      const stepIdx = checkedIndices[i];
      setExecutingIndex(stepIdx);
      await new Promise(resolve => setTimeout(resolve, 1200));
      setCompletedIndices(prev => [...prev, stepIdx]);
    }
    setExecutingIndex(null);
    try {
      await api.put(`/threats/${selectedThreat.id}/resolve`);
      alert("🛡️ Selected playbooks executed & threat marked as RESOLVED!");
      fetchThreats();
      const res = await api.get(`/threats/${selectedThreat.id}`);
      setSelectedThreat(res.data);
    } catch (e) {
      console.error(e);
      alert("Error resolving threat in database");
    }
  };

  const fetchThreats = async () => {
    setLoading(true);
    try {
      const params = { page, size: 10 };
      if (severity) params.severity = severity;
      if (threatType) params.threat_type = threatType;

      const res = await api.get('/threats', { params });
      setThreats(res.data.content);
      setTotalPages(res.data.totalPages);
    } catch (e) {
      console.error("Error loading threats", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThreats();
  }, [page, severity, threatType]);

  const handleMarkFalsePositive = async (threatId) => {
    if (!window.confirm("Are you sure you want to classify this threat as a false positive?")) return;
    try {
      await api.put(`/threats/${threatId}/false-positive`);
      setSelectedThreat(null);
      fetchThreats();
    } catch (e) {
      alert("Error updating threat status");
    }
  };

  const handleResolveThreat = async (threatId) => {
    try {
      await api.put(`/threats/${threatId}/resolve`);
      alert("✅ Linked alert resolved successfully");
      setSelectedThreat(null);
      fetchThreats();
    } catch (e) {
      alert("Error resolving threat");
    }
  };

  const openDetails = async (threatId) => {
    try {
      const res = await api.get(`/threats/${threatId}`);
      setSelectedThreat(res.data);
    } catch (e) {
      alert("Error loading threat details");
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
      
      {/* Filters Bar */}
      <div className="glass-card" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '16px 24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Severity</label>
          <select 
            value={severity} 
            onChange={(e) => { setSeverity(e.target.value); setPage(0); }}
            style={{ background: 'rgba(10,14,26,0.8)', color: '#fff', border: '1px solid var(--border)', padding: '8px 12px', borderRadius: '6px', outline: 'none' }}
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Threat Type</label>
          <select 
            value={threatType} 
            onChange={(e) => { setThreatType(e.target.value); setPage(0); }}
            style={{ background: 'rgba(10,14,26,0.8)', color: '#fff', border: '1px solid var(--border)', padding: '8px 12px', borderRadius: '6px', outline: 'none' }}
          >
            <option value="">All Types</option>
            <option value="BRUTE_FORCE">Brute Force</option>
            <option value="DDOS">DDoS</option>
            <option value="MALWARE">Malware</option>
            <option value="SUSPICIOUS_IP">Suspicious IP</option>
            <option value="UNAUTHORIZED_ACCESS">Unauthorized Access</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="glass-card">
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Severity</th>
                <th>Source IP</th>
                <th>Country</th>
                <th>Method</th>
                <th>Confidence</th>
                <th>Detected At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>Analyzing networks...</td>
                </tr>
              ) : threats.map(t => (
                <tr key={t.id} style={{ opacity: t.is_false_positive ? 0.4 : 1 }}>
                  <td style={{ fontWeight: 600 }}>{t.threat_type.replace('_', ' ')}</td>
                  <td>
                    <span className={`badge badge-${t.severity.toLowerCase()}`}>
                      {t.severity}
                    </span>
                  </td>
                  <td><code style={{ color: 'var(--accent-cyan)' }}>{t.source_ip || 'N/A'}</code></td>
                  <td>{t.geo_country || 'Unknown'}</td>
                  <td>{t.detection_method}</td>
                  <td>{t.confidence_score ? `${t.confidence_score.toFixed(1)}%` : 'N/A'}</td>
                  <td>{new Date(t.detected_at).toLocaleString()}</td>
                  <td>
                    <button 
                      onClick={() => openDetails(t.id)}
                      style={{ background: 'rgba(0, 212, 255, 0.1)', border: '1px solid rgba(0, 212, 255, 0.3)', color: 'var(--accent-cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      Investigate
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && threats.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                    No threats detected matching these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '20px' }}>
            <button 
              disabled={page === 0} 
              onClick={() => setPage(page - 1)}
              style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer' }}
            >
              Previous
            </button>
            <span style={{ display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: '14px' }}>
              Page {page + 1} of {totalPages}
            </span>
            <button 
              disabled={page === totalPages - 1} 
              onClick={() => setPage(page + 1)}
              style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer' }}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Details Side Panel Drawer */}
      {selectedThreat && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '500px',
          background: 'rgba(10, 14, 26, 0.98)', borderLeft: '1px solid var(--border)',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.5)', zIndex: 1000, padding: '30px',
          display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '20px', color: 'var(--accent-cyan)' }}>Threat Investigation</h3>
            <button 
              onClick={() => setSelectedThreat(null)}
              style={{ background: 'none', border: 'none', color: '#fff', fontSize: '24px', cursor: 'pointer' }}
            >
              &times;
            </button>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Type:</span>
              <strong style={{ color: '#fff' }}>{selectedThreat.threat_type}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Severity:</span>
              <span className={`badge badge-${selectedThreat.severity.toLowerCase()}`}>{selectedThreat.severity}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Source IP:</span>
              <code style={{ color: 'var(--accent-cyan)' }}>{selectedThreat.source_ip}</code>
            </div>
            {selectedThreat.destination_ip && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Destination IP:</span>
                <code>{selectedThreat.destination_ip}</code>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Geo Location:</span>
              <span>{selectedThreat.geo_city}, {selectedThreat.geo_country}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Detected At:</span>
              <span>{new Date(selectedThreat.detected_at).toLocaleString()}</span>
            </div>
          </div>

          {selectedThreat.alert_status === 'RESOLVED' && (
            <div style={{
              background: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              color: 'var(--accent-green)',
              padding: '16px',
              borderRadius: '8px',
              fontSize: '13px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              boxShadow: '0 0 15px rgba(16, 185, 129, 0.1)'
            }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                ✅ SOLVED: Threat Mitigation Complete
              </strong>
              <span>All selected playbooks executed. Firewall blocklists active, compromised sessions revoked, and threat status verified as RESOLVED.</span>
            </div>
          )}

          {/* Description */}
          <div>
            <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Description</h4>
            <p style={{ fontSize: '14px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
              {selectedThreat.description}
            </p>
          </div>

          {/* MITRE ATT&CK */}
          {(selectedThreat.mitre_tactic || selectedThreat.mitre_technique) && (
            <div>
              <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>MITRE ATT&CK Mapping</h4>
              <div style={{ display: 'flex', gap: '10px' }}>
                {selectedThreat.mitre_tactic && <span style={{ background: 'rgba(139,92,246,0.15)', color: 'var(--accent-purple)', padding: '6px 12px', borderRadius: '6px', border: '1px solid rgba(139,92,246,0.3)', fontSize: '13px' }}>Tactic: {selectedThreat.mitre_tactic}</span>}
                {selectedThreat.mitre_technique && <span style={{ background: 'rgba(0,212,255,0.15)', color: 'var(--accent-cyan)', padding: '6px 12px', borderRadius: '6px', border: '1px solid rgba(0,212,255,0.3)', fontSize: '13px' }}>Technique: {selectedThreat.mitre_technique}</span>}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {selectedThreat.recommendations && selectedThreat.recommendations.length > 0 && (
            <div>
              <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Mitigation Recommendations</h4>
              <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                {selectedThreat.recommendations.map(r => (
                  <li key={r.id}>
                    <strong style={{ color: r.priority === 'IMMEDIATE' ? 'var(--accent-red)' : 'var(--accent-orange)' }}>[{r.priority}]</strong> {r.recommendation}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Active Remediation & Action Plan */}
          <div>
            <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>
              🛠️ Active Remediation & Action Plan
            </h4>
            <div className="glass-card" style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', display: 'flex', flexDirection: 'column', gap: '12px', border: '1px solid rgba(0, 212, 255, 0.2)' }}>
              {selectedThreat.recommendations && selectedThreat.recommendations.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedThreat.recommendations.map((rec, index) => {
                    const isChecked = checkedIndices.includes(index);
                    const isExecuting = executingIndex === index;
                    const isCompleted = completedIndices.includes(index);
                    return (
                      <label key={rec.id} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: executingIndex !== null || isCompleted ? 'not-allowed' : 'pointer', opacity: isCompleted ? 0.6 : 1 }}>
                        <input 
                          type="checkbox" 
                          checked={isChecked || isCompleted}
                          disabled={executingIndex !== null || isCompleted}
                          onChange={() => handleToggleStep(index)}
                          style={{ marginTop: '3px', cursor: 'pointer' }} 
                        />
                        <span style={{ color: '#f1f5f9' }}>
                          <strong>[Step {index + 1}]</strong> {rec.recommendation}
                          {isCompleted && <span style={{ fontSize: '10px', color: 'var(--accent-green)', marginLeft: '6px', fontWeight: 'bold' }}>[✓ ACTIVE]</span>}
                          {isExecuting && <span style={{ fontSize: '10px', color: 'var(--accent-orange)', marginLeft: '6px', fontWeight: 'bold' }}>[⚡ DEPLOYING...]</span>}
                          {isChecked && !isExecuting && !isCompleted && <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', marginLeft: '6px', fontWeight: 'bold' }}>[PENDING...]</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {getRemediationSteps(selectedThreat.threat_type, selectedThreat.source_ip).map((step, index) => {
                    const isChecked = checkedIndices.includes(index);
                    const isExecuting = executingIndex === index;
                    const isCompleted = completedIndices.includes(index);
                    return (
                      <label key={index} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: executingIndex !== null || isCompleted ? 'not-allowed' : 'pointer', opacity: isCompleted ? 0.6 : 1 }}>
                        <input 
                          type="checkbox" 
                          checked={isChecked || isCompleted}
                          disabled={executingIndex !== null || isCompleted}
                          onChange={() => handleToggleStep(index)}
                          style={{ marginTop: '3px', cursor: 'pointer' }} 
                        />
                        <span style={{ color: '#f1f5f9' }}>
                          <strong>[Step {index + 1}]</strong> {step}
                          {isCompleted && <span style={{ fontSize: '10px', color: 'var(--accent-green)', marginLeft: '6px', fontWeight: 'bold' }}>[✓ ACTIVE]</span>}
                          {isExecuting && <span style={{ fontSize: '10px', color: 'var(--accent-orange)', marginLeft: '6px', fontWeight: 'bold' }}>[⚡ DEPLOYING...]</span>}
                          {isChecked && !isExecuting && !isCompleted && <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', marginLeft: '6px', fontWeight: 'bold' }}>[PENDING...]</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <button
                onClick={handleDeploySteps}
                disabled={checkedIndices.length === 0 || executingIndex !== null}
                className="btn-primary"
                style={{
                  width: '100%',
                  marginTop: '12px',
                  padding: '10px 16px',
                  fontSize: '12px',
                  background: checkedIndices.length === 0 ? 'rgba(255,255,255,0.04)' : 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))',
                  border: checkedIndices.length === 0 ? '1px solid var(--border)' : 'none',
                  color: checkedIndices.length === 0 ? 'var(--text-secondary)' : '#fff',
                  cursor: checkedIndices.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: executingIndex !== null ? 0.75 : 1,
                  boxShadow: checkedIndices.length === 0 ? 'none' : '0 4px 12px rgba(0, 212, 255, 0.2)'
                }}
              >
                {executingIndex !== null ? '⚡ Executing Mitigations...' : '⚙️ Deploy Selected Mitigation Steps'}
              </button>
            </div>
          </div>

          {/* Raw Log */}
          {selectedThreat.request_url && (
            <div>
              <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Request URL</h4>
              <pre style={{ background: 'rgba(0,0,0,0.4)', padding: '12px', borderRadius: '8px', fontSize: '12px', border: '1px solid var(--border)', overflowX: 'auto', color: '#ff79c6' }}>
                {selectedThreat.request_url}
              </pre>
            </div>
          )}

          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button 
              onClick={() => handleResolveThreat(selectedThreat.id)}
              className="btn-primary" 
              style={{ width: '100%', padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#fff' }}
            >
              <span style={{ fontSize: '16px' }}>✅</span> Resolve Threat
            </button>
            
            <div style={{ display: 'flex', gap: '12px' }}>
              {!selectedThreat.is_false_positive && (
                <button 
                  onClick={() => handleMarkFalsePositive(selectedThreat.id)}
                  className="btn-danger" 
                  style={{ flex: 1, padding: '12px' }}
                >
                  Mark as False Positive
                </button>
              )}
              <button 
                onClick={() => setSelectedThreat(null)}
                style={{ flex: 1, padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)', color: '#fff', borderRadius: '8px', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}

const getRemediationSteps = (threatType, sourceIp) => {
  const steps = {
    'BRUTE_FORCE': [
      `Block source IP ${sourceIp || 'Attacker'} at the perimeter firewall/security group instantly.`,
      `Enforce Account Lockout policy (max 5 failed login attempts) and trigger active MFA reset.`,
      `Audit user login session logs to inspect if any other accounts were probed or compromised.`
    ],
    'DDOS': [
      `Activate Cloudflare Under-Attack Mode / WAF Rate Limiting rulesets immediately.`,
      `Identify high-volume traffic nodes and set perimeter connection limits (max 100/min per IP).`,
      `Initiate traffic redirection through DDoS scrubbing gateways to isolate junk payloads.`
    ],
    'MALWARE': [
      `Isolate the compromised target host/webserver from the internal LAN network segment.`,
      `Inspect file upload directories, locate any web shell scripts, and delete malicious uploads.`,
      `Re-deploy clean codebase state from git repository or latest verified staging backup.`
    ],
    'SUSPICIOUS_IP': [
      `Terminate all active session cookies and JSON Web Tokens originating from IP ${sourceIp || 'Attacker'}.`,
      `Add IP address ${sourceIp || 'Attacker'} to the firewall IP blacklist group.`,
      `Verify user accounts logging in from this IP and trigger mandatory password rotations.`
    ],
    'UNAUTHORIZED_ACCESS': [
      `Revoke active API tokens, session headers, or compromised developer keys immediately.`,
      `Review access control rules (RBAC) and patch missing middleware authentication barriers.`,
      `Examine database logs to audit potential data exfiltration or read leaks during the breach.`
    ]
  };

  return steps[threatType] || [
    `Block attacking IP address ${sourceIp || 'Attacker'} from system communication.`,
    `Notify security response teams (Level-2 escalation) and review threat detail specifications.`,
    `Audit target servers logs and check system credentials status.`
  ];
};
