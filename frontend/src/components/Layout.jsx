import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import ThreeDLogo from './ThreeDLogo';
import api from '../api/axios';

const navItems = [
  { path: '/', label: 'Dashboard', icon: '📊', exact: true },
  { path: '/threats', label: 'Threat Monitor', icon: '🔍' },
  { path: '/alerts', label: 'Alert Center', icon: '🚨' },
  { path: '/incidents', label: 'Incidents', icon: '🗂️' },
  { path: '/mobile', label: 'Mobile Protection', icon: '📱' },
  { path: '/analytics', label: 'Analytics', icon: '📈' },
  { path: '/settings', label: 'Settings', icon: '⚙️' },
];

const playWarningChime = () => {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    
    // Cyber warning alarm sound effect using dual oscillators
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(110, now);
    
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(220, now + 0.1);
    
    gainNode.gain.setValueAtTime(0.12, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc1.start(now);
    osc1.stop(now + 0.65);
    
    osc2.start(now + 0.1);
    osc2.stop(now + 0.65);
  } catch (err) {
    console.warn("[Layout] Audio warning chime blocked by browser auto-play policy:", err.message);
  }
};

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [toasts, setToasts] = useState([]);
  const lastAlertIdRef = useRef(null);

  useEffect(() => {
    // Fetch latest alert on load to establish baseline so we only notify of NEW alerts during current session
    const initBaseline = async () => {
      try {
        const res = await api.get('/alerts?size=1');
        if (res.data && res.data.content && res.data.content[0]) {
          lastAlertIdRef.current = res.data.content[0].id;
        } else {
          lastAlertIdRef.current = 0;
        }
      } catch (err) {
        lastAlertIdRef.current = 0;
      }
    };

    initBaseline();

    const interval = setInterval(async () => {
      if (lastAlertIdRef.current === null) return;
      try {
        const res = await api.get('/alerts?size=1');
        if (res.data && res.data.content && res.data.content[0]) {
          const latest = res.data.content[0];
          if (latest.id > lastAlertIdRef.current) {
            // Fetch detailed alert info to get attacker location & MITRE specs
            const detailRes = await api.get(`/alerts/${latest.id}`);
            const fullAlert = detailRes.data;
            
            lastAlertIdRef.current = latest.id;
            playWarningChime();
            
            setToasts(prev => [
              ...prev,
              {
                id: fullAlert.id,
                title: fullAlert.title || 'Threat Detected',
                summary: fullAlert.summary || 'Suspicious request payload matched rulesets',
                ip: fullAlert.source_ip || 'Unknown',
                country: fullAlert.geo_country || 'Unknown',
                city: fullAlert.geo_city || 'Unknown',
                priority: fullAlert.priority || 'HIGH',
                technique: fullAlert.mitre_technique || 'N/A',
                created: fullAlert.created_at || new Date().toISOString()
              }
            ]);
          }
        }
      } catch (e) {
        console.error("[Layout] Error polling for live alerts:", e);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handleDismissToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleInvestigateToast = (id) => {
    handleDismissToast(id);
    navigate('/alerts');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const getPageTitle = () => {
    const item = navItems.find(n => n.path === location.pathname);
    return item?.label || 'Dashboard';
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Sidebar */}
      <aside style={{ width: '240px', minHeight: '100vh', background: 'rgba(10,14,26,0.95)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 100 }}>
        {/* Logo */}
        <div style={{ padding: '24px 20px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ThreeDLogo width={36} height={36} />
            <div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.5px' }}>CyberShield</div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', letterSpacing: '2px', textTransform: 'uppercase' }}>AI Platform</div>
            </div>
          </div>
        </div>
        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px' }}>
          {navItems.map(item => (
            <NavLink key={item.path} to={item.path} end={item.exact} style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '12px', padding: '11px 16px', borderRadius: '10px', marginBottom: '4px', textDecoration: 'none', color: isActive ? 'var(--accent-cyan)' : 'var(--text-secondary)', background: isActive ? 'rgba(0,212,255,0.1)' : 'transparent', border: isActive ? '1px solid rgba(0,212,255,0.2)' : '1px solid transparent', transition: 'all 0.2s', fontSize: '14px', fontWeight: isActive ? 600 : 400,
            })}>
              <span style={{ fontSize: '16px' }}>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        {/* User info at bottom */}
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 700, color: '#fff' }}>{(user.fullName || user.username || 'U')[0].toUpperCase()}</div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{user.fullName || user.username}</div>
              <div style={{ fontSize: '11px', color: user.role === 'ADMIN' ? 'var(--accent-orange)' : 'var(--accent-cyan)' }}>{user.role}</div>
            </div>
          </div>
        </div>
      </aside>
      {/* Main content */}
      <div style={{ flex: 1, marginLeft: '240px', display: 'flex', flexDirection: 'column' }}>
        {/* Top navbar */}
        <header style={{ height: '64px', background: 'rgba(10,14,26,0.9)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px', position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(10px)' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{getPageTitle()}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>🕐 {new Date().toLocaleTimeString()}</span>
            <button onClick={handleLogout} style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 500 }}>Logout</button>
          </div>
        </header>
        {/* Page content */}
        <main style={{ flex: 1, padding: '28px', overflowY: 'auto' }}>
          <Outlet />
        </main>
      </div>

      {/* Toast Notification Container */}
      <div style={{
        position: 'fixed',
        top: '80px',
        right: '20px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        maxWidth: '420px',
        pointerEvents: 'none'
      }}>
        <style>{`
          @keyframes slideIn {
            from {
              transform: translateX(120%);
              opacity: 0;
            }
            to {
              transform: translateX(0);
              opacity: 1;
            }
          }
        `}</style>
        {toasts.map(toast => {
          const priorityColor = toast.priority === 'CRITICAL' ? '#ff3366' : toast.priority === 'HIGH' ? '#ff8800' : '#a855f7';
          return (
            <div
              key={toast.id}
              className="glass-card"
              style={{
                pointerEvents: 'auto',
                borderLeft: `5px solid ${priorityColor}`,
                boxShadow: `0 0 20px ${priorityColor}40`,
                background: 'rgba(10, 14, 26, 0.95)',
                padding: '16px',
                borderRadius: '8px',
                animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: priorityColor, fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  🚨 {toast.priority} THREAT DETECTED
                </span>
                <button
                  onClick={() => handleDismissToast(toast.id)}
                  style={{
                    background: 'transparent', border: 'none', color: 'var(--text-secondary)',
                    cursor: 'pointer', fontSize: '18px', padding: '0 4px', outline: 'none'
                  }}
                >
                  ×
                </button>
              </div>

              <div style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>{toast.title}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{toast.summary}</div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                background: 'rgba(255,255,255,0.02)',
                padding: '8px',
                borderRadius: '6px',
                fontSize: '11px',
                border: '1px solid var(--border)'
              }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Attacker IP:</span>
                  <div style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{toast.ip}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Location:</span>
                  <div style={{ fontWeight: 600 }}>📍 {toast.city}, {toast.country}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>MITRE Tech:</span>
                  <div style={{ fontWeight: 600, color: 'var(--accent-purple)' }}>{toast.technique}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Detected:</span>
                  <div style={{ fontWeight: 600 }}>{new Date(toast.created).toLocaleTimeString()}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                <button
                  onClick={() => handleInvestigateToast(toast.id)}
                  className="btn-primary"
                  style={{
                    flex: 1, padding: '6px 12px', fontSize: '11px', borderRadius: '6px',
                    boxShadow: 'none', background: `linear-gradient(135deg, ${priorityColor}, var(--accent-purple))`,
                    border: 'none', cursor: 'pointer', color: '#fff', fontWeight: 'bold'
                  }}
                >
                  Investigate Threat
                </button>
                <button
                  onClick={() => handleDismissToast(toast.id)}
                  style={{
                    padding: '6px 12px', fontSize: '11px', borderRadius: '6px',
                    background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', cursor: 'pointer'
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
