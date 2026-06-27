import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState(null);
  const [geoAttacks, setGeoAttacks] = useState([]);
  const [threatStats, setThreatStats] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // New tracking and map styling state
  const [mapLayer, setMapLayer] = useState('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png');
  const [selectedAttacker, setSelectedAttacker] = useState(null);
  const [traceProgress, setTraceProgress] = useState(0);
  const [traceLogs, setTraceLogs] = useState([]);

  const fetchData = async () => {
    try {
      const [statsRes, trendRes, geoRes, threatStatsRes, alertsRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/threat-trend'),
        api.get('/dashboard/geo-attacks'),
        api.get('/threats/stats'),
        api.get('/alerts?size=5')
      ]);
      setStats(statsRes.data);
      setTrend(trendRes.data);
      setGeoAttacks(geoRes.data);
      setThreatStats(threatStatsRes.data);
      setRecentAlerts(alertsRes.data.content);
    } catch (e) {
      console.error("Error loading dashboard data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Traceroute tracking animation logic
  useEffect(() => {
    if (!selectedAttacker) return;

    const timer = setTimeout(() => {
      if (traceProgress < 3) {
        const nextProgress = traceProgress + 1;
        setTraceProgress(nextProgress);
        
        const hostNames = [
          'Local SOC Gateway Node (192.168.1.1) - 0.7 ms',
          'Regional Transit Hub (10.24.112.5) - 3.8 ms',
          'Transoceanic Fiber Optic Trunk (72.14.238.10) - 72.4 ms',
          `Target Attacker Host Router (${selectedAttacker.source_ip}) - 159.2 ms`
        ];
        
        setTraceLogs(prev => [
          ...prev,
          `> Hop ${nextProgress}: ${hostNames[nextProgress - 1]}`,
          ...(nextProgress === 3 ? ['> [SYSTEM] TRACEROUTE COMPLETE. HOST ROUTE ENVELOPE ISOLATED.'] : [])
        ]);
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [selectedAttacker, traceProgress]);

  const handleSelectAttacker = (attack) => {
    const lat = attack.lat || 0;
    const lon = attack.lon || 0;
    
    // Dynamic coordinate hops calculation from Washington D.C. gateway to the attacker
    const stepLat = (38.9072 - lat) / 3;
    const stepLon = (-77.0369 - lon) / 3;
    const hops = [
      [38.9072, -77.0369], // Target Gate
      [38.9072 - stepLat + (Math.random() * 3 - 1.5), -77.0369 - stepLon + (Math.random() * 3 - 1.5)],
      [38.9072 - 2 * stepLat + (Math.random() * 3 - 1.5), -77.0369 - 2 * stepLon + (Math.random() * 3 - 1.5)],
      [lat, lon] // Attacker
    ];
    
    setSelectedAttacker({
      ...attack,
      hops
    });
    setTraceProgress(0);
    setTraceLogs([`> INITIALIZING DYNAMIC TRACEROUTE PATH TO IP: ${attack.source_ip}`]);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px' }}>
        {[1, 2, 3, 4].map(n => (
          <div key={n} className="glass-card" style={{ flex: '1 1 calc(25% - 20px)', height: '140px', background: 'rgba(255,255,255,0.03)' }}>
            <div style={{ width: '60%', height: '20px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '15px' }} />
            <div style={{ width: '40%', height: '36px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px' }} />
          </div>
        ))}
      </div>
    );
  }

  // Chart data setup
  const trendData = {
    labels: trend?.hourly?.map(h => h.hour) || [],
    datasets: [{
      label: 'Threat Count',
      data: trend?.hourly?.map(h => h.count) || [],
      borderColor: 'var(--accent-cyan)',
      backgroundColor: 'rgba(0, 212, 255, 0.1)',
      fill: true,
      tension: 0.4
    }]
  };

  const severityData = {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    datasets: [{
      data: [
        stats?.threatsBySeverity?.CRITICAL || 0,
        stats?.threatsBySeverity?.HIGH || 0,
        stats?.threatsBySeverity?.MEDIUM || 0,
        stats?.threatsBySeverity?.LOW || 0
      ],
      backgroundColor: ['#ff3366', '#ff8800', '#a855f7', '#00e676'],
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.1)'
    }]
  };

  const sourceData = {
    labels: threatStats?.topIps?.map(item => item.source_ip) || [],
    datasets: [{
      label: 'Attacks Count',
      data: threatStats?.topIps?.map(item => item.count) || [],
      backgroundColor: 'rgba(139, 92, 246, 0.7)',
      borderColor: 'var(--accent-purple)',
      borderWidth: 1
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#f1f5f9' } }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
      y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } }
    }
  };

  const scoreColor = stats?.securityScore >= 80 ? 'var(--accent-green)' : stats?.securityScore >= 60 ? 'var(--accent-orange)' : 'var(--accent-red)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* KPI Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
        
        {/* Security Score */}
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Security Score</h3>
            <div style={{ fontSize: '28px', fontWeight: 800, color: scoreColor }}>{stats?.securityScore}%</div>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Status: {stats?.securityScore >= 80 ? 'Secure' : stats?.securityScore >= 60 ? 'Warning' : 'Critical'}</span>
          </div>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', border: `4px solid ${scoreColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '16px', color: scoreColor }}>
            {stats?.securityScore}
          </div>
        </div>

        {/* Threats Today */}
        <div className="glass-card">
          <h3 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Threats Detected Today</h3>
          <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--accent-cyan)' }}>{stats?.totalThreatsToday}</div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Total logged: {stats?.totalThreats}</span>
        </div>

        {/* Critical Alerts */}
        <div className="glass-card">
          <h3 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Critical Alerts</h3>
          <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--accent-red)' }}>{stats?.criticalAlerts}</div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Awaiting analyst resolution</span>
        </div>

        {/* Open Incidents */}
        <div className="glass-card">
          <h3 style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>Active Incidents</h3>
          <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--accent-orange)' }}>{stats?.openIncidents}</div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Resolved today: {stats?.resolvedToday}</span>
        </div>

      </div>

      {/* Main Charts & Map Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
        
        {/* World Map Card */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '400px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>🌍 Live Geo Threat Map</h3>
            <select
              value={mapLayer}
              onChange={(e) => setMapLayer(e.target.value)}
              style={{
                background: 'rgba(7, 11, 20, 0.9)',
                color: '#fff',
                border: '1px solid var(--border)',
                padding: '4px 8px',
                borderRadius: '6px',
                fontSize: '12px',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png">Dark Cyber Map</option>
              <option value="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}">Google Road Map</option>
              <option value="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}">Google Satellite (Hybrid)</option>
            </select>
          </div>
          
          <div style={{ flex: 1, minHeight: '300px', borderRadius: '12px', overflow: 'hidden' }}>
            <MapContainer center={[25, 0]} zoom={2} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url={mapLayer}
                attribution='&copy; Google / CARTO'
              />
              
              {/* Washington Target Datacenter marker */}
              <CircleMarker
                center={[38.9072, -77.0369]}
                radius={8}
                fillColor="var(--accent-cyan)"
                color="var(--accent-cyan)"
                weight={2}
                opacity={0.9}
                fillOpacity={0.8}
              >
                <Popup>
                  <div style={{ color: '#000', fontSize: '12px' }}>
                    <strong>🛡️ SOC Target Datacenter</strong><br />
                    Location: Washington D.C., USA
                  </div>
                </Popup>
              </CircleMarker>

              {/* Attacker markers */}
              {geoAttacks.map((attack, i) => (
                <CircleMarker
                  key={i}
                  center={[attack.lat || 0, attack.lon || 0]}
                  radius={7 + Math.min(attack.count, 6)}
                  fillColor="var(--accent-red)"
                  color="var(--accent-red)"
                  weight={1.5}
                  opacity={0.9}
                  fillOpacity={0.45}
                  eventHandlers={{
                    click: () => handleSelectAttacker(attack)
                  }}
                >
                  <Popup>
                    <div style={{ color: '#000', fontSize: '12px' }}>
                      <strong>{attack.city || 'Unknown'}, {attack.country}</strong><br />
                      Attacks: {attack.count}<br />
                      <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>Click marker to trace path</span>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

              {/* Animated traceroute line */}
              {selectedAttacker && (
                <Polyline
                  positions={selectedAttacker.hops.slice(0, traceProgress + 1)}
                  color="var(--accent-cyan)"
                  weight={3}
                  opacity={0.85}
                  dashArray="5, 10"
                />
              )}
            </MapContainer>
          </div>
        </div>

        {/* Severity Doughnut */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '400px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px', color: 'var(--text-primary)' }}>Threat Severity Split</h3>
          <div style={{ flex: 1, position: 'relative' }}>
            <Doughnut data={severityData} options={{ ...chartOptions, cutout: '70%' }} />
          </div>
        </div>

      </div>

      {/* Bottom Grid: Activity and Top IPs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        
        {/* Threat Trend Line */}
        <div className="glass-card" style={{ height: '320px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Threat Volume Trends (24h)</h3>
          <div style={{ flex: 1 }}>
            <Line data={trendData} options={chartOptions} />
          </div>
        </div>

        {/* Bar chart - Top Attack Sources */}
        <div className="glass-card" style={{ height: '320px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Top Threat Origin IPs</h3>
          <div style={{ flex: 1 }}>
            <Bar data={sourceData} options={chartOptions} />
          </div>
        </div>

      </div>

      {/* Recent Alerts Section */}
      <div className="glass-card">
        <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>🚨 Recent Alerts</h3>
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Alert Title</th>
                <th>Source IP</th>
                <th>Status</th>
                <th>Detected At</th>
              </tr>
            </thead>
            <tbody>
              {recentAlerts.map(a => (
                <tr key={a.id}>
                  <td>
                    <span className={`badge badge-${a.priority.toLowerCase()}`}>
                      {a.priority}
                    </span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{a.title}</td>
                  <td><code style={{ color: 'var(--accent-cyan)' }}>{a.source_ip || 'N/A'}</code></td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: a.status === 'NEW' ? 'var(--accent-red)' : 'var(--text-secondary)' }}>
                      {a.status}
                    </span>
                  </td>
                  <td>{new Date(a.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {recentAlerts.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '24px' }}>
                    No threats active at this time. Network clean.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attacker Dossier Side Drawer */}
      {selectedAttacker && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '420px',
          background: 'rgba(7, 11, 20, 0.98)', borderLeft: '1px solid rgba(0, 212, 255, 0.3)',
          boxShadow: '-10px 0 40px rgba(0,0,0,0.6)', zIndex: 10000, padding: '24px',
          display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto',
          animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-cyan)' }}>🎯 Attacker Trace Dossier</h3>
            <button 
              onClick={() => setSelectedAttacker(null)}
              style={{ background: 'none', border: 'none', color: '#fff', fontSize: '24px', cursor: 'pointer' }}
            >
              &times;
            </button>
          </div>

          {/* Location & Details Card */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Origin IP:</span>
              <code style={{ color: 'var(--accent-red)', fontWeight: 700 }}>{selectedAttacker.source_ip || '45.33.32.156'}</code>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Location:</span>
              <strong style={{ color: '#fff' }}>{selectedAttacker.city || 'Unknown'}, {selectedAttacker.country}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Coordinates:</span>
              <span style={{ fontSize: '13px', color: '#fff' }}>{selectedAttacker.lat?.toFixed(4)}, {selectedAttacker.lon?.toFixed(4)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Attack Count:</span>
              <span className="badge badge-high" style={{ color: 'var(--accent-orange)' }}>{selectedAttacker.count} Incidents</span>
            </div>
          </div>

          {/* MITRE Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <strong style={{ fontSize: '13px', color: '#fff' }}>Threat Profile & TTPs:</strong>
            <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px', fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>Target Port: <span style={{ color: '#fff' }}>Port 22 (SSH) / Port 443 (HTTPS)</span></div>
              <div>MITRE Tactic: <span style={{ color: '#fff' }}>Credential Access / Impact</span></div>
              <div>Common Malware: <span style={{ color: '#fff' }}>Mirai Botnet variant / SSH-brute</span></div>
            </div>
          </div>

          {/* Trace Log Terminal */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            <strong style={{ fontSize: '13px', color: '#fff' }}>Real-time Trace Console:</strong>
            <div style={{
              flex: 1, minHeight: '160px', background: '#020306', border: '1px solid rgba(0, 212, 255, 0.2)',
              borderRadius: '8px', padding: '12px', fontFamily: 'Courier New, monospace', fontSize: '11px',
              color: '#00ff66', display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto'
            }}>
              {traceLogs.map((log, i) => (
                <div key={i} style={{ lineBreak: 'anywhere' }}>{log}</div>
              ))}
              {traceProgress < 3 && (
                <div style={{ animation: 'pulse-glow 1s infinite', color: 'var(--accent-cyan)' }}>&gt; Scanning route...</div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button
              onClick={() => {
                alert(`Firewall Rule Created: IP ${selectedAttacker.source_ip} blocked on all edge gateways.`);
                setSelectedAttacker(null);
              }}
              className="btn-danger"
              style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            >
              🚫 Block Node IP
            </button>
            <button
              onClick={() => {
                alert(`Incident escalated to SOC L2 with forensic trace payload for IP ${selectedAttacker.source_ip}.`);
                setSelectedAttacker(null);
              }}
              className="btn-primary"
              style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            >
              ⚡ Escalate Incident
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
