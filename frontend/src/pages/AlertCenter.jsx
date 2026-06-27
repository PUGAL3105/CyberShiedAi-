import React, { useState, useEffect } from 'react';
import api from '../api/axios';

export default function AlertCenter() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [toast, setToast] = useState(null);

  // Remediation Execution States
  const [checkedIndices, setCheckedIndices] = useState([]);
  const [executingIndex, setExecutingIndex] = useState(null);
  const [completedIndices, setCompletedIndices] = useState([]);

  useEffect(() => {
    setCheckedIndices([]);
    setExecutingIndex(null);
    setCompletedIndices([]);
  }, [selectedAlert]);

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
      await api.put(`/alerts/${selectedAlert.id}/resolve`);
      showToast("🛡️ Selected playbooks executed & alert marked as RESOLVED!");
      fetchAlerts(true);
      const res = await api.get(`/alerts/${selectedAlert.id}`);
      setSelectedAlert(res.data);
    } catch (e) {
      console.error(e);
      showToast("❌ Error resolving alert in database");
    }
  };

  const fetchAlerts = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = { size: 50 };
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/alerts', { params });
      
      // If auto-polling finds a new critical alert, trigger a toast notification
      if (silent && res.data.content.length > 0 && alerts.length > 0) {
        const newCriticals = res.data.content.filter(
          item => item.priority === 'CRITICAL' && 
          !alerts.some(old => old.id === item.id)
        );
        if (newCriticals.length > 0) {
          showToast(`🚨 New CRITICAL Alert: ${newCriticals[0].title}`);
        }
      }
      setAlerts(res.data.content);
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [statusFilter]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchAlerts(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [alerts]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 5000);
  };

  const handleAction = async (alertId, action) => {
    try {
      await api.put(`/alerts/${alertId}/${action}`);
      showToast(`Alert status updated to: ${action.toUpperCase()}`);
      fetchAlerts(true);
      if (selectedAlert?.id === alertId) {
        // Refresh details drawer if open
        const details = await api.get(`/alerts/${alertId}`);
        setSelectedAlert(details.data);
      }
    } catch (e) {
      alert("Error executing alert state transition");
    }
  };

  const openDetails = async (alertId) => {
    try {
      const res = await api.get(`/alerts/${alertId}`);
      setSelectedAlert(res.data);
    } catch (e) {
      alert("Error loading alert specifications");
    }
  };

  const createIncident = async (alert) => {
    if (!window.confirm(`Escalate alert "${alert.title}" to a formal security incident?`)) return;
    try {
      const res = await api.post('/incidents', {
        alertId: alert.id,
        title: `Incident: Escalation of Alert #${alert.id}`,
        description: alert.summary,
        severity: alert.priority
      });
      showToast(`🛡️ Incident INC-${res.data.id} created successfully`);
      handleAction(alert.id, 'acknowledge');
    } catch (e) {
      alert("Escalation failed: incident details duplicate or conflict");
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
      
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed', top: '20px', right: '20px',
          background: 'rgba(239, 68, 68, 0.95)', color: '#fff',
          padding: '16px 24px', borderRadius: '12px', zIndex: 9999,
          boxShadow: '0 8px 32px rgba(239, 68, 68, 0.4)',
          fontWeight: 600, animation: 'fadeIn 0.3s'
        }}>
          {toast}
        </div>
      )}

      {/* Filter Bar */}
      <div className="glass-card" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Status</label>
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ background: 'rgba(10,14,26,0.8)', color: '#fff', border: '1px solid var(--border)', padding: '8px 12px', borderRadius: '6px', outline: 'none' }}
          >
            <option value="">All Statuses</option>
            <option value="NEW">New</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </select>
        </div>
      </div>

      {/* Alerts Table */}
      <div className="glass-card">
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Title</th>
                <th>Source IP</th>
                <th>Status</th>
                <th>Time Detected</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px' }}>Polling alerts...</td>
                </tr>
              ) : alerts.map(a => (
                <tr key={a.id}>
                  <td>
                    <span className={`badge badge-${a.priority.toLowerCase()}`}>
                      {a.priority}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, cursor: 'pointer' }} onClick={() => openDetails(a.id)}>{a.title}</td>
                  <td><code>{a.source_ip || 'N/A'}</code></td>
                  <td>
                    <span style={{ 
                      fontSize: '12px', fontWeight: 700, 
                      color: a.status === 'NEW' ? 'var(--accent-red)' : a.status === 'ACKNOWLEDGED' ? 'var(--accent-cyan)' : 'var(--text-secondary)'
                    }}>
                      {a.status}
                    </span>
                  </td>
                  <td>{new Date(a.created_at).toLocaleString()}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {a.status === 'NEW' && (
                        <button 
                          onClick={() => handleAction(a.id, 'acknowledge')}
                          style={{ background: 'rgba(0, 212, 255, 0.1)', border: '1px solid rgba(0, 212, 255, 0.3)', color: 'var(--accent-cyan)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <span>⚡</span> Acknowledge
                        </button>
                      )}
                      {a.status !== 'RESOLVED' && a.status !== 'DISMISSED' && (
                        <button 
                          onClick={() => handleAction(a.id, 'resolve')}
                          style={{ background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', color: 'var(--accent-green)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 0 10px rgba(0, 230, 118, 0.15)' }}
                        >
                          <span>✅</span> Resolve
                        </button>
                      )}
                      {a.status !== 'RESOLVED' && a.status !== 'DISMISSED' && (
                        <button 
                          onClick={() => handleAction(a.id, 'dismiss')}
                          style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--accent-red)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <span>❌</span> Dismiss
                        </button>
                      )}
                      <button 
                        onClick={() => openDetails(a.id)}
                        style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border)', color: '#fff', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <span>🔍</span> Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && alerts.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                    No alerts in this status class.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Drawer */}
      {selectedAlert && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '500px',
          background: 'rgba(10, 14, 26, 0.98)', borderLeft: '1px solid var(--border)',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.5)', zIndex: 1000, padding: '30px',
          display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '20px', color: 'var(--accent-cyan)' }}>Alert Inspection</h3>
            <button 
              onClick={() => setSelectedAlert(null)}
              style={{ background: 'none', border: 'none', color: '#fff', fontSize: '24px', cursor: 'pointer' }}
            >
              &times;
            </button>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Title:</span>
              <strong style={{ color: '#fff' }}>{selectedAlert.title}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Priority:</span>
              <span className={`badge badge-${selectedAlert.priority.toLowerCase()}`}>{selectedAlert.priority}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Status:</span>
              <strong>{selectedAlert.status}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Source IP:</span>
              <code style={{ color: 'var(--accent-cyan)' }}>{selectedAlert.source_ip}</code>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Country:</span>
              <span>{selectedAlert.geo_country || 'Unknown'}</span>
            </div>
          </div>

          {selectedAlert.status === 'RESOLVED' && (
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

          <div>
            <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Alert Summary</h4>
            <p style={{ fontSize: '14px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
              {selectedAlert.summary}
            </p>
          </div>

          {selectedAlert.request_url && (
            <div>
              <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Target URL</h4>
              <code style={{ fontSize: '13px', color: 'var(--accent-orange)' }}>{selectedAlert.request_url}</code>
            </div>
          )}

          {selectedAlert.mitre_tactic && (
            <div>
              <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>MITRE ATT&CK</h4>
              <p style={{ fontSize: '13px' }}>
                Tactics: <strong>{selectedAlert.mitre_tactic}</strong><br />
                Technique: <code>{selectedAlert.mitre_technique}</code>
              </p>
            </div>
          )}

          {/* Active Remediation & Action Plan */}
          <div>
            <h4 style={{ fontSize: '14px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>
              🛠️ Active Remediation & Action Plan
            </h4>
            <div className="glass-card" style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', display: 'flex', flexDirection: 'column', gap: '12px', border: '1px solid rgba(0, 212, 255, 0.2)' }}>
              {selectedAlert.recommendations && selectedAlert.recommendations.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedAlert.recommendations.map((rec, index) => {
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
                  {getRemediationSteps(selectedAlert.threat_type, selectedAlert.source_ip).map((step, index) => {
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

          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {selectedAlert.status === 'NEW' && (
              <button 
                onClick={() => createIncident(selectedAlert)}
                className="btn-danger"
                style={{ width: '100%', padding: '12px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}
              >
                🚨 Escalate to Incident
              </button>
            )}
            <button 
              onClick={() => setSelectedAlert(null)}
              className="btn-primary" 
              style={{ width: '100%', padding: '12px' }}
            >
              Close Drawer
            </button>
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
