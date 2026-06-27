import React, { useState, useEffect } from 'react';
import api from '../api/axios';

const STATUSES = ['OPEN', 'INVESTIGATING', 'CONTAINED', 'RESOLVED', 'CLOSED'];

export default function IncidentManagement() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [newNote, setNewNote] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Incident Creation Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createSeverity, setCreateSeverity] = useState('HIGH');
  const [createAlertId, setCreateAlertId] = useState('');

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      const params = { size: 50 };
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/incidents', { params });
      setIncidents(res.data.content);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, [statusFilter]);

  const openDetails = async (incidentId) => {
    try {
      const res = await api.get(`/incidents/${incidentId}`);
      setSelectedIncident(res.data);
    } catch (e) {
      alert("Error loading incident detail structure");
    }
  };

  const handleUpdateStatus = async (status) => {
    try {
      await api.put(`/incidents/${selectedIncident.id}/status`, { status });
      // Refresh current view
      const details = await api.get(`/incidents/${selectedIncident.id}`);
      setSelectedIncident(details.data);
      fetchIncidents();
    } catch (e) {
      alert("Status modification failed");
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      await api.post(`/incidents/${selectedIncident.id}/notes`, { note: newNote });
      setNewNote('');
      const details = await api.get(`/incidents/${selectedIncident.id}`);
      setSelectedIncident(details.data);
    } catch (e) {
      alert("Error posting note");
    }
  };

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    if (!createTitle || !createAlertId) {
      alert("Title and Alert ID are required");
      return;
    }
    try {
      await api.post('/incidents', {
        alertId: parseInt(createAlertId),
        title: createTitle,
        description: createDesc,
        severity: createSeverity
      });
      setShowCreateModal(false);
      setCreateTitle('');
      setCreateDesc('');
      setCreateAlertId('');
      fetchIncidents();
    } catch (e) {
      alert(e.response?.data?.error || "Error creating incident. Check Alert ID exists.");
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
      
      {/* Top Controls */}
      <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Status filter</label>
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ background: 'rgba(10,14,26,0.8)', color: '#fff', border: '1px solid var(--border)', padding: '8px 12px', borderRadius: '6px', outline: 'none' }}
          >
            <option value="">All Incidents</option>
            {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
          </select>
        </div>
        
        <button 
          onClick={() => setShowCreateModal(true)} 
          className="btn-primary"
        >
          ➕ Register Incident
        </button>
      </div>

      {/* Incident Status Pipeline */}
      {selectedIncident && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)' }}>INCIDENT LIFECYCLE PROGRESS: {selectedIncident.title}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', marginTop: '10px' }}>
            {/* Progress line */}
            <div style={{ position: 'absolute', top: '15px', left: 0, right: 0, height: '4px', background: 'rgba(255,255,255,0.05)', zIndex: 1 }} />
            
            {STATUSES.map((st, idx) => {
              const currentIdx = STATUSES.indexOf(selectedIncident.status);
              const isActive = idx <= currentIdx;
              const isCurrent = st === selectedIncident.status;
              
              return (
                <div 
                  key={st} 
                  onClick={() => handleUpdateStatus(st)}
                  style={{ 
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: 2, cursor: 'pointer', flex: 1 
                  }}
                >
                  <div style={{ 
                    width: '32px', height: '32px', borderRadius: '50%', 
                    background: isCurrent ? 'var(--accent-cyan)' : isActive ? 'var(--accent-purple)' : '#1f2937',
                    border: '3px solid #0a0e1a', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, fontSize: '12px', color: '#fff', boxShadow: isCurrent ? '0 0 12px var(--accent-cyan)' : 'none',
                    transition: 'all 0.3s'
                  }}>
                    {idx + 1}
                  </div>
                  <span style={{ fontSize: '11px', fontWeight: isActive ? 600 : 400, color: isCurrent ? 'var(--accent-cyan)' : isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{st}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Incident List */}
      <div className="glass-card">
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Incident Title</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Assigned Analyst</th>
                <th>Opened Time</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px' }}>Loading incident files...</td>
                </tr>
              ) : incidents.map(i => (
                <tr key={i.id}>
                  <td><code>INC-{i.id.toString().padStart(3, '0')}</code></td>
                  <td style={{ fontWeight: 600, cursor: 'pointer' }} onClick={() => openDetails(i.id)}>{i.title}</td>
                  <td>
                    <span className={`badge badge-${i.severity.toLowerCase()}`}>
                      {i.severity}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: i.status === 'CLOSED' ? 'var(--accent-green)' : 'var(--accent-orange)' }}>
                      {i.status}
                    </span>
                  </td>
                  <td>{i.assigned_to_name || 'Unassigned'}</td>
                  <td>{new Date(i.opened_at).toLocaleString()}</td>
                  <td>
                    <button 
                      onClick={() => openDetails(i.id)}
                      style={{ background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.3)', color: 'var(--accent-purple)', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      Audit
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && incidents.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                    No security incidents logged.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Drawer (Right side) */}
      {selectedIncident && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '500px',
          background: 'rgba(10, 14, 26, 0.98)', borderLeft: '1px solid var(--border)',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.5)', zIndex: 1000, padding: '30px',
          display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '20px', color: 'var(--accent-cyan)' }}>INC-{selectedIncident.id.toString().padStart(3, '0')} Detail</h3>
            <button onClick={() => setSelectedIncident(null)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '24px', cursor: 'pointer' }}>&times;</button>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px' }}>
            <div><span style={{ color: 'var(--text-secondary)' }}>Status:</span> <strong style={{ color: 'var(--accent-cyan)' }}>{selectedIncident.status}</strong></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>Severity:</span> <span className={`badge badge-${selectedIncident.severity.toLowerCase()}`}>{selectedIncident.severity}</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>Reporter:</span> <span>{selectedIncident.created_by_name}</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>Assigned to:</span> <span>{selectedIncident.assigned_to_name || 'Unassigned'}</span></div>
          </div>

          <div>
            <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '6px' }}>Description</h4>
            <p style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border)' }}>{selectedIncident.description || 'No description provided.'}</p>
          </div>

          {/* Incident Notes */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Analyst Audit Trail</h4>
            
            {/* Notes history */}
            <div style={{ flex: 1, background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '180px' }}>
              {selectedIncident.notes?.map(n => (
                <div key={n.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <span>✍️ {n.author_name}</span>
                    <span>{new Date(n.created_at).toLocaleTimeString()}</span>
                  </div>
                  <div style={{ fontSize: '13px', marginTop: '4px' }}>{n.note}</div>
                </div>
              ))}
              {selectedIncident.notes?.length === 0 && <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>No notes logged yet.</span>}
            </div>

            {/* Note form */}
            <form onSubmit={handleAddNote} style={{ display: 'flex', gap: '8px' }}>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Log notes / forensic updates..." 
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                style={{ padding: '8px' }}
              />
              <button type="submit" className="btn-primary" style={{ padding: '8px 16px' }}>Add</button>
            </form>
          </div>

          <button onClick={() => setSelectedIncident(null)} className="btn-primary" style={{ width: '100%', padding: '12px' }}>Close</button>
        </div>
      )}

      {/* Incident Creation Modal */}
      {showCreateModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000
        }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: '500px', padding: '30px' }}>
            <h3 style={{ marginBottom: '20px', color: 'var(--accent-cyan)' }}>Register Security Case</h3>
            <form onSubmit={handleCreateIncident} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Alert ID (escalation pivot)</label>
                <input 
                  type="number" 
                  className="form-input"
                  placeholder="e.g. 1" 
                  value={createAlertId}
                  onChange={(e) => setCreateAlertId(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Incident Title</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="Summary of incident scope" 
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Description / Payload</label>
                <textarea 
                  className="form-input"
                  placeholder="Incident scope details" 
                  value={createDesc}
                  onChange={(e) => setCreateDesc(e.target.value)}
                  style={{ minHeight: '80px', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Severity Class</label>
                <select 
                  className="form-input"
                  value={createSeverity}
                  onChange={(e) => setCreateSeverity(e.target.value)}
                >
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-danger" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ flex: 1 }}>Register</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
