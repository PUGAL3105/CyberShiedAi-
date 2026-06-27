import React, { useState, useEffect } from 'react';
import api from '../api/axios';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('profile');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  // Theme Presets
  const PRESETS = [
    {
      id: 'default',
      name: 'Cyberpunk Neon (Default)',
      bgCore: '#0c1128',
      bgVoid: '#03050a',
      bgSecondary: '#070b14',
      bgCard: 'rgba(7, 11, 20, 0.75)',
      gridCol: '0, 212, 255',
      gridRow: '139, 92, 246',
      gridDot: '0, 212, 255',
      primaryColor: '#00d4ff'
    },
    {
      id: 'emerald',
      name: 'Obsidian Emerald (Green)',
      bgCore: '#052211',
      bgVoid: '#020603',
      bgSecondary: '#050c07',
      bgCard: 'rgba(5, 12, 7, 0.75)',
      gridCol: '0, 230, 118',
      gridRow: '16, 185, 129',
      gridDot: '0, 230, 118',
      primaryColor: '#00e676'
    },
    {
      id: 'crimson',
      name: 'Crimson Threat (Red)',
      bgCore: '#30050c',
      bgVoid: '#060203',
      bgSecondary: '#120507',
      bgCard: 'rgba(18, 5, 7, 0.75)',
      gridCol: '255, 51, 102',
      gridRow: '239, 68, 68',
      gridDot: '255, 51, 102',
      primaryColor: '#ff3366'
    },
    {
      id: 'vaporwave',
      name: 'Vaporwave Sunset (Orange/Pink)',
      bgCore: '#22082b',
      bgVoid: '#08040d',
      bgSecondary: '#120a1c',
      bgCard: 'rgba(18, 10, 28, 0.75)',
      gridCol: '255, 136, 0',
      gridRow: '236, 72, 153',
      gridDot: '255, 136, 0',
      primaryColor: '#ff8800'
    }
  ];

  const [selectedTheme, setSelectedTheme] = useState(localStorage.getItem('theme_id') || 'default');

  const applyTheme = (preset) => {
    localStorage.setItem('theme_id', preset.id);
    localStorage.setItem('theme_bg_core', preset.bgCore);
    localStorage.setItem('theme_bg_void', preset.bgVoid);
    localStorage.setItem('theme_bg_secondary', preset.bgSecondary);
    localStorage.setItem('theme_bg_card', preset.bgCard);
    localStorage.setItem('theme_grid_col', preset.gridCol);
    localStorage.setItem('theme_grid_row', preset.gridRow);
    localStorage.setItem('theme_grid_dot', preset.gridDot);
    
    // Update global document style variables
    document.documentElement.style.setProperty('--bg-core', preset.bgCore);
    document.documentElement.style.setProperty('--bg-primary', preset.bgVoid);
    document.documentElement.style.setProperty('--bg-secondary', preset.bgSecondary);
    document.documentElement.style.setProperty('--bg-card', preset.bgCard);
    
    // Notify the background 3D canvas
    window.dispatchEvent(new Event('theme-changed'));
    setSelectedTheme(preset.id);
  };

  // Health states
  const [backendHealth, setBackendHealth] = useState(null);
  const [mlHealth, setMlHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);

  // Profile forms
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changeStatus, setChangeStatus] = useState('');

  // Rules states
  const [rules, setRules] = useState({
    bruteForce: { enabled: true, threshold: 5 },
    ddos: { enabled: true, threshold: 100 },
    malware: { enabled: true, threshold: 1 },
    suspiciousIp: { enabled: true, threshold: 1 },
    unauthorizedAccess: { enabled: true, threshold: 3 }
  });

  const checkHealth = async () => {
    setLoadingHealth(true);
    try {
      const bRes = await api.get('/health');
      setBackendHealth(bRes.data);
    } catch (e) {
      setBackendHealth({ status: 'offline', error: 'Service unreachable' });
    }

    try {
      const mlRes = await fetch('http://localhost:8000/health');
      const mlData = await mlRes.json();
      setMlHealth(mlData);
    } catch (e) {
      setMlHealth({ status: 'offline', error: 'FastAPI microservice unreachable' });
    }
    setLoadingHealth(false);
  };

  useEffect(() => {
    if (activeTab === 'system') {
      checkHealth();
    }
  }, [activeTab]);

  const handlePasswordChange = (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setChangeStatus('Passwords do not match');
      return;
    }
    setChangeStatus('Password updated successfully (Local simulation)');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Tabs selectors */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
        {['profile', 'rules', 'visual', 'system'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: activeTab === tab ? 'rgba(0, 212, 255, 0.1)' : 'transparent',
              color: activeTab === tab ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              border: activeTab === tab ? '1px solid rgba(0, 212, 255, 0.3)' : '1px solid transparent',
              padding: '8px 20px', borderRadius: '8px', cursor: 'pointer',
              fontWeight: 600, fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px'
            }}
          >
            {tab === 'profile' ? '👤 User Profile' : tab === 'rules' ? '⚙️ Detection Rules' : tab === 'visual' ? '🎨 Theme Customizer' : '💻 System Health'}
          </button>
        ))}
      </div>

      {/* Profile tab content */}
      {activeTab === 'profile' && (
        <div className="glass-card animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '600px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Account Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '14px' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Full Name:</span>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{user.fullName || 'Admin User'}</div>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Username:</span>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{user.username || 'admin'}</div>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Email Address:</span>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{user.email || 'admin@cybershield.ai'}</div>
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary)' }}>Assigned Role:</span>
                <div style={{ fontWeight: 600, marginTop: '4px', color: 'var(--accent-orange)' }}>{user.role || 'ADMIN'}</div>
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderBottom: '1px solid var(--border)' }} />

          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Security credentials</h3>
            <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {changeStatus && (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '6px', fontSize: '13px', color: 'var(--accent-cyan)' }}>
                  {changeStatus}
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>New Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Confirm Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start' }}>Update Password</button>
            </form>
          </div>
        </div>
      )}

      {/* Rules tab content */}
      {activeTab === 'rules' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '800px' }} className="animate-fade">
          <h3 style={{ fontSize: '16px', fontWeight: 600 }}>Rule-Based Signature Settings</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Fine-tune security thresholds for automated rule triggers.</p>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {Object.keys(rules).map(key => {
              const rule = rules[key];
              return (
                <div key={key} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ textTransform: 'capitalize' }}>{key.replace(/([A-Z])/g, ' $1')} Detection</strong>
                    <input 
                      type="checkbox" 
                      checked={rule.enabled} 
                      onChange={(e) => setRules({ ...rules, [key]: { ...rule, enabled: e.target.checked } })}
                      style={{ transform: 'scale(1.2)', cursor: 'pointer' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Trigger Threshold: <strong>{rule.threshold} {key === 'ddos' ? 'KB/sec' : 'attempts'}</strong>
                    </label>
                    <input 
                      type="range" 
                      min="1" 
                      max={key === 'ddos' ? '500' : '20'}
                      value={rule.threshold}
                      disabled={!rule.enabled}
                      onChange={(e) => setRules({ ...rules, [key]: { ...rule, threshold: parseInt(e.target.value) } })}
                      style={{ width: '100%', marginTop: '6px', cursor: 'pointer' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Theme Customizer tab content */}
      {activeTab === 'visual' && (
        <div className="glass-card animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>🎨 Visual Theme & 3D Background Customizer</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Choose a custom background color scheme and adjust the 3D wireframe grid colors to customize your dashboard experience.
            </p>
          </div>

          <hr style={{ border: 'none', borderBottom: '1px solid var(--border)' }} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginTop: '10px' }}>
            {PRESETS.map(preset => (
              <div
                key={preset.id}
                onClick={() => applyTheme(preset)}
                style={{
                  background: 'rgba(255,255,255,0.01)',
                  border: `2px solid ${selectedTheme === preset.id ? 'var(--accent-cyan)' : 'var(--border)'}`,
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: selectedTheme === preset.id ? '0 0 15px rgba(0, 212, 255, 0.25)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: '#fff', fontSize: '14px' }}>{preset.name}</strong>
                  {selectedTheme === preset.id && <span style={{ color: 'var(--accent-cyan)', fontSize: '14px' }}>●</span>}
                </div>

                {/* Theme color previews */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{
                    width: '32px', height: '32px', borderRadius: '50%',
                    background: `radial-gradient(circle, ${preset.bgCore} 0%, ${preset.bgVoid} 100%)`,
                    border: '1px solid rgba(255,255,255,0.1)'
                  }} title="Background Gradient" />
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <span style={{
                      width: '16px', height: '16px', borderRadius: '4px',
                      background: `rgb(${preset.gridCol})`,
                      display: 'inline-block'
                    }} title="3D Columns Color" />
                    <span style={{
                      width: '16px', height: '16px', borderRadius: '4px',
                      background: `rgb(${preset.gridRow})`,
                      display: 'inline-block'
                    }} title="3D Rows Color" />
                  </div>
                </div>

                {/* Simulated 3D background grid wave preview box */}
                <div style={{
                  height: '60px',
                  borderRadius: '8px',
                  background: `radial-gradient(circle at 50% 50%, ${preset.bgCore} 0%, ${preset.bgVoid} 100%)`,
                  position: 'relative',
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.05)'
                }}>
                  {/* Faint lines representing grid */}
                  <div style={{
                    position: 'absolute', top: '15px', left: 0, right: 0, height: '1px',
                    background: `linear-gradient(90deg, transparent, rgba(${preset.gridCol}, 0.25), transparent)`
                  }} />
                  <div style={{
                    position: 'absolute', top: '30px', left: 0, right: 0, height: '1px',
                    background: `linear-gradient(90deg, transparent, rgba(${preset.gridCol}, 0.35), transparent)`
                  }} />
                  <div style={{
                    position: 'absolute', top: '45px', left: 0, right: 0, height: '1px',
                    background: `linear-gradient(90deg, transparent, rgba(${preset.gridCol}, 0.25), transparent)`
                  }} />
                  <div style={{
                    position: 'absolute', left: '25%', top: 0, bottom: 0, width: '1px',
                    background: `linear-gradient(180deg, transparent, rgba(${preset.gridRow}, 0.25), transparent)`
                  }} />
                  <div style={{
                    position: 'absolute', left: '50%', top: 0, bottom: 0, width: '1px',
                    background: `linear-gradient(180deg, transparent, rgba(${preset.gridRow}, 0.35), transparent)`
                  }} />
                  <div style={{
                    position: 'absolute', left: '75%', top: 0, bottom: 0, width: '1px',
                    background: `linear-gradient(180deg, transparent, rgba(${preset.gridRow}, 0.25), transparent)`
                  }} />
                  {/* Faint glowing node dots */}
                  <div style={{ position: 'absolute', left: '50%', top: '30px', transform: 'translate(-50%, -50%)', width: '4px', height: '4px', borderRadius: '50%', background: `rgb(${preset.gridDot})`, boxShadow: `0 0 6px rgb(${preset.gridDot})` }} />
                  <div style={{ position: 'absolute', left: '25%', top: '15px', transform: 'translate(-50%, -50%)', width: '3px', height: '3px', borderRadius: '50%', background: `rgb(${preset.gridDot})` }} />
                  <div style={{ position: 'absolute', left: '75%', top: '45px', transform: 'translate(-50%, -50%)', width: '3px', height: '3px', borderRadius: '50%', background: `rgb(${preset.gridDot})` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* System tab content */}
      {activeTab === 'system' && (
        <div className="glass-card animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600 }}>Microservices Status</h3>
            <button onClick={checkHealth} className="btn-primary" style={{ padding: '6px 14px', fontSize: '12px' }}>Refresh</button>
          </div>

          {loadingHealth ? (
            <p style={{ color: 'var(--text-secondary)' }}>Querying telemetry systems...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Backend API */}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div>
                  <strong>🛡️ Node.js API Service (Express.js)</strong>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>Base: http://localhost:3001/health</div>
                </div>
                <span className={`badge badge-${backendHealth?.status === 'healthy' ? 'low' : 'critical'}`}>
                  {backendHealth?.status === 'healthy' ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>

              {/* ML Service */}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div>
                  <strong>🤖 FastAPI ML Model Service (Python)</strong>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>Base: http://localhost:8000/health</div>
                  {mlHealth?.model_loaded && <div style={{ fontSize: '11px', color: 'var(--accent-cyan)', marginTop: '2px' }}>Model: Random Forest Classifier (Synthetic CICIDS2017)</div>}
                </div>
                <span className={`badge badge-${mlHealth?.status === 'healthy' ? 'low' : 'critical'}`}>
                  {mlHealth?.status === 'healthy' ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
