import React, { useState, useEffect } from 'react';
import api from '../api/axios';

export default function MobileProtection() {
  const [devices, setDevices] = useState([]);
  const [threats, setThreats] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Form fields
  const [deviceName, setDeviceName] = useState('');
  const [osVersion, setOsVersion] = useState('Android 14');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [imei, setImei] = useState('');
  
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Selected threat for detail modal
  const [selectedThreat, setSelectedThreat] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [devicesRes, threatsRes] = await Promise.all([
        api.get('/mobile/devices'),
        api.get('/mobile/threats')
      ]);
      setDevices(devicesRes.data);
      setThreats(threatsRes.data);
    } catch (e) {
      console.error('Error fetching mobile protection data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRegisterDevice = async (e) => {
    e.preventDefault();
    if (!deviceName || !osVersion || !phoneNumber || !imei) {
      setFormError('Please fill in all fields');
      return;
    }
    setFormError('');
    setFormSuccess('');
    setSubmitting(true);

    try {
      await api.post('/mobile/devices', {
        deviceName,
        osVersion,
        phoneNumber,
        imei
      });
      setFormSuccess('Mobile device enrolled successfully!');
      setDeviceName('');
      setPhoneNumber('');
      setImei('');
      fetchData();
    } catch (err) {
      console.error(err);
      setFormError(err.response?.data?.error || 'Failed to register device. Check if IMEI is unique.');
    } finally {
      setSubmitting(false);
    }
  };

  // Status counters
  const totalDevices = devices.length;
  const secureDevices = devices.filter(d => d.status === 'SECURE').length;
  const warningDevices = devices.filter(d => d.status === 'WARNING').length;
  const compromisedDevices = devices.filter(d => d.status === 'COMPROMISED').length;

  return (
    <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Title & Introduction */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '26px', fontWeight: 800, background: 'linear-gradient(to right, #fff, var(--text-secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }}>
            📱 Mobile Endpoint Protection
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '6px' }}>
            Monitor enrolled mobile assets, audit mobile vulnerabilities, and respond to device-level compromises.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ fontSize: '32px', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '12px' }}>📱</div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Total Enrolled</div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: '#fff', marginTop: '4px' }}>{loading ? '...' : totalDevices}</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ fontSize: '32px', background: 'rgba(16, 185, 129, 0.1)', padding: '12px', borderRadius: '12px', color: 'var(--accent-green)' }}>🛡️</div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Secure</div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--accent-green)', marginTop: '4px' }}>{loading ? '...' : secureDevices}</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ fontSize: '32px', background: 'rgba(245, 158, 11, 0.1)', padding: '12px', borderRadius: '12px', color: 'var(--accent-orange)' }}>⚠️</div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Warnings</div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--accent-orange)', marginTop: '4px' }}>{loading ? '...' : warningDevices}</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ fontSize: '32px', background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '12px', color: 'var(--accent-red)' }}>🚨</div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Compromised</div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--accent-red)', marginTop: '4px' }}>{loading ? '...' : compromisedDevices}</div>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '24px', alignItems: 'start' }}>
        
        {/* Left Side: Devices List & Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Enrolled Devices Section */}
          <div className="glass-card">
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>📲</span> Enrolled Mobile Devices
            </h3>

            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>Loading enrolled endpoints...</div>
            ) : devices.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.01)', borderRadius: '12px', border: '1px dashed var(--border)' }}>
                No mobile devices registered under this account yet. Use the form below to enroll a device.
              </div>
            ) : (
              <div className="table-container">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Device Name</th>
                      <th>OS</th>
                      <th>Phone Number</th>
                      <th>IMEI</th>
                      <th>Status</th>
                      <th>Last Sync</th>
                    </tr>
                  </thead>
                  <tbody>
                    {devices.map(d => (
                      <tr key={d.id}>
                        <td style={{ fontWeight: 600, color: '#fff' }}>
                          {d.device_name}
                          {d.owner_name && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400 }}>
                              Owner: {d.owner_name} ({d.owner_username})
                            </div>
                          )}
                        </td>
                        <td>{d.os_version}</td>
                        <td><code style={{ color: 'var(--accent-cyan)' }}>{d.phone_number}</code></td>
                        <td><span style={{ fontSize: '12px', opacity: 0.8 }}>{d.imei}</span></td>
                        <td>
                          <span className={`badge badge-${d.status === 'SECURE' ? 'low' : d.status === 'WARNING' ? 'high' : 'critical'}`}>
                            {d.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {new Date(d.last_sync).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Enroll Form */}
          <div className="glass-card">
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>📥</span> Enroll Mobile Endpoint
            </h3>

            <form onSubmit={handleRegisterDevice} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              {formError && (
                <div style={{ gridColumn: 'span 2', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--accent-red)', padding: '10px 16px', borderRadius: '8px', fontSize: '13px' }}>
                  ⚠️ {formError}
                </div>
              )}
              {formSuccess && (
                <div style={{ gridColumn: 'span 2', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)', color: 'var(--accent-green)', padding: '10px 16px', borderRadius: '8px', fontSize: '13px' }}>
                  ✅ {formSuccess}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Device Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Pugalarasan's iPhone 15"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>OS Version</label>
                <select
                  className="form-input"
                  value={osVersion}
                  onChange={(e) => setOsVersion(e.target.value)}
                  disabled={submitting}
                >
                  <option value="iOS 17.5">iOS 17.5</option>
                  <option value="iOS 17.4">iOS 17.4</option>
                  <option value="Android 14">Android 14</option>
                  <option value="Android 13">Android 13</option>
                  <option value="Android 12">Android 12</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Phone Number</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="e.g. +91-98765-43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>IMEI (Device Identifier)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. IMEI-482049581029485"
                  value={imei}
                  onChange={(e) => setImei(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={submitting}
                style={{ gridColumn: 'span 2', padding: '12px', fontSize: '14px', marginTop: '8px' }}
              >
                {submitting ? 'Registering...' : 'Enroll Secure Endpoint'}
              </button>
            </form>
          </div>

        </div>

        {/* Right Side: Mobile Threat Intelligence Logs */}
        <div className="glass-card" style={{ minHeight: '400px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>⚠️</span> Threat Intelligence Logs
          </h3>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>Loading threat logs...</div>
          ) : threats.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.01)', borderRadius: '12px', border: '1px dashed var(--border)' }}>
              No threats detected on active mobile devices.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {threats.map(t => (
                <div
                  key={t.id}
                  style={{
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, color: '#fff', fontSize: '14px' }}>
                      {t.threat_type.replace('_', ' ')}
                    </span>
                    <span className={`badge badge-${t.severity.toLowerCase()}`}>
                      {t.severity}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    {t.description}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-secondary)', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '8px' }}>
                    <div>
                      Device: <strong style={{ color: '#fff' }}>{t.device_name}</strong>
                    </div>
                    <div>
                      {new Date(t.detected_at).toLocaleDateString()}
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedThreat(t)}
                    style={{
                      background: 'rgba(0, 212, 255, 0.1)',
                      border: '1px solid rgba(0, 212, 255, 0.3)',
                      color: 'var(--accent-cyan)',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 600,
                      alignSelf: 'flex-start',
                      marginTop: '4px'
                    }}
                  >
                    Remediate & Contact
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Remediation Details Modal Overlay */}
      {selectedThreat && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(5, 7, 13, 0.85)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '20px'
        }}>
          <div className="glass-card animate-slide" style={{
            width: '100%', maxWidth: '500px', padding: '30px',
            background: 'rgba(17, 24, 39, 0.98)', border: '1px solid rgba(0, 212, 255, 0.3)',
            boxShadow: '0 0 40px rgba(0, 212, 255, 0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--accent-cyan)' }}>🛡️ Remediation Strategy</h3>
              <button
                onClick={() => setSelectedThreat(null)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: '24px', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: '8px', padding: '14px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Threat Log</div>
                <div style={{ fontSize: '15px', color: '#fff', fontWeight: 700, marginTop: '4px' }}>
                  {selectedThreat.threat_type.replace('_', ' ')}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                  {selectedThreat.description}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <strong style={{ fontSize: '13px', color: '#fff' }}>Impacted Endpoint Details:</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <div>Device: <span style={{ color: '#fff' }}>{selectedThreat.device_name}</span></div>
                  <div>Phone: <span style={{ color: '#fff' }}>{selectedThreat.phone_number}</span></div>
                  <div>IMEI: <span style={{ color: '#fff' }}>{selectedThreat.imei}</span></div>
                  {selectedThreat.owner_name && <div>User: <span style={{ color: '#fff' }}>{selectedThreat.owner_name}</span></div>}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <strong style={{ fontSize: '13px', color: '#fff' }}>Recommended Actions:</strong>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {selectedThreat.threat_type === 'MALICIOUS_APP' && (
                    <>
                      <div>1. Immediately isolate the device from corporate network/WiFi.</div>
                      <div>2. Locate and uninstall the flagged APK/app immediately.</div>
                      <div>3. Run a deep mobile endpoint malware scan.</div>
                    </>
                  )}
                  {selectedThreat.threat_type === 'OS_VULNERABILITY' && (
                    <>
                      <div>1. Open Settings &rarr; System Updates &rarr; Check for updates.</div>
                      <div>2. Install the latest Android/iOS security patches.</div>
                      <div>3. Enable auto-update for system software.</div>
                    </>
                  )}
                  {selectedThreat.threat_type === 'ROOTED_DEVICE' && (
                    <>
                      <div>1. Root access compromises the kernel sandbox. Isolate this device.</div>
                      <div>2. Wipe the device storage and flash a clean OEM firmware block.</div>
                      <div>3. Do not store corporate credentials or sync accounts.</div>
                    </>
                  )}
                  {selectedThreat.threat_type === 'SMS_PHISHING' && (
                    <>
                      <div>1. Delete the phishing SMS message containing the suspicious link.</div>
                      <div>2. Check browser history for any active sessions on target site.</div>
                      <div>3. Change passwords immediately if account credentials were input.</div>
                    </>
                  )}
                  {selectedThreat.threat_type === 'UNSECURE_WIFI' && (
                    <>
                      <div>1. Disconnect immediately from the public/unencrypted WiFi.</div>
                      <div>2. Enable the CyberShield Secure tunnel/VPN.</div>
                      <div>3. Clear DNS cache and disable auto-connect for open hotspots.</div>
                    </>
                  )}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <strong style={{ fontSize: '13px', color: '#fff' }}>Corporate Incident Response Contact:</strong>
                <div style={{ fontSize: '13px', color: 'var(--accent-cyan)' }}>📞 +1-800-CYBER-SHIELD (Ext. 911)</div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>✉️ incident-response@cybershield.ai</div>
              </div>
            </div>

            <button
              onClick={() => setSelectedThreat(null)}
              className="btn-primary"
              style={{ width: '100%' }}
            >
              Acknowledge & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
