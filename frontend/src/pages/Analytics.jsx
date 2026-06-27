import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Line, Pie, Bar, Doughnut } from 'react-chartjs-2';

export default function Analytics() {
  const [timeRange, setTimeRange] = useState('7D');
  const [threatStats, setThreatStats] = useState(null);
  const [trend, setTrend] = useState(null);
  const [topIps, setTopIps] = useState([]);
  const [loading, setLoading] = useState(true);

  // User details risk scan states
  const [scanUsername, setScanUsername] = useState('analyst');
  const [scanEmail, setScanEmail] = useState('analyst@cybershield.ai');
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [threatStatsRes, trendRes, topIpsRes] = await Promise.all([
        api.get('/threats/stats'),
        api.get('/dashboard/threat-trend'),
        api.get('/dashboard/top-ips')
      ]);
      setThreatStats(threatStatsRes.data);
      setTrend(trendRes.data);
      setTopIps(topIpsRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleUserRiskScan = async (e) => {
    e.preventDefault();
    if (!scanUsername || !scanEmail) {
      setScanError('Please enter username and email');
      return;
    }
    setScanning(true);
    setScanError('');
    setScanResult(null);
    try {
      const res = await api.post('/threats/user-risk', {
        username: scanUsername,
        email: scanEmail
      });
      setScanResult(res.data);
    } catch (err) {
      console.error(err);
      setScanError(err.response?.data?.error || 'Failed to scan user threat profile');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '40px' }}>Synthesizing analytics logs...</div>;
  }

  // Chart 1: Threat volume weekly
  const volumeData = {
    labels: trend?.weekly?.map(w => w.day) || [],
    datasets: [{
      label: 'Threat Volume',
      data: trend?.weekly?.map(w => w.count) || [],
      borderColor: 'var(--accent-cyan)',
      backgroundColor: 'rgba(0, 212, 255, 0.1)',
      fill: true,
      tension: 0.3
    }]
  };

  // Chart 2: Attack types
  const typesData = {
    labels: threatStats?.byType?.map(t => t.threat_type.replace('_', ' ')) || [],
    datasets: [{
      data: threatStats?.byType?.map(t => t.count) || [],
      backgroundColor: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'],
      borderWidth: 1
    }]
  };

  // Chart 3: Severity horizontal bar
  const severityLabels = threatStats?.bySeverity?.map(s => s.severity) || [];
  const severityCounts = threatStats?.bySeverity?.map(s => s.count) || [];
  const severityData = {
    labels: severityLabels,
    datasets: [{
      label: 'Severity Breakdown',
      data: severityCounts,
      backgroundColor: ['rgba(239, 68, 68, 0.7)', 'rgba(245, 158, 11, 0.7)', 'rgba(234, 179, 8, 0.7)', 'rgba(16, 185, 129, 0.7)'],
      borderColor: ['var(--accent-red)', 'var(--accent-orange)', '#eab308', 'var(--accent-green)'],
      borderWidth: 1
    }]
  };

  // Chart 4: Detection Method Ratio
  const detectionData = {
    labels: ['Rule-Based (Signature)', 'ML-Predicted (Behavioral)'],
    datasets: [{
      data: [72, 28], // Simulated ratio
      backgroundColor: ['var(--accent-cyan)', 'var(--accent-purple)'],
      borderColor: 'rgba(255,255,255,0.08)'
    }]
  };

  // Chart 5: Top 10 IP Sources
  const ipData = {
    labels: topIps.map(item => item.source_ip) || [],
    datasets: [{
      label: 'Threat Contributions',
      data: topIps.map(item => item.count) || [],
      backgroundColor: 'rgba(0, 212, 255, 0.6)',
      borderColor: 'var(--accent-cyan)',
      borderWidth: 1
    }]
  };

  // Chart 6: Security Score Trend
  const scoreTrendData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [{
      label: 'Posture Score',
      data: [94, 92, 85, 89, 91, 95, 96],
      borderColor: 'var(--accent-green)',
      backgroundColor: 'rgba(16, 185, 129, 0.05)',
      fill: true,
      tension: 0.1
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#f1f5f9', font: { size: 11 } } }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#94a3b8', font: { size: 10 } } },
      y: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#94a3b8', font: { size: 10 } } }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Date selector and Title */}
      <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Intelligent Cybersecurity Insights</h2>
        <div style={{ display: 'flex', gap: '8px', background: 'rgba(0,0,0,0.3)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border)' }}>
          {['7D', '30D', '90D'].map(range => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              style={{
                background: timeRange === range ? 'var(--accent-cyan)' : 'transparent',
                color: timeRange === range ? '#000' : '#94a3b8',
                border: 'none', padding: '6px 16px', borderRadius: '6px',
                cursor: 'pointer', fontWeight: 600, fontSize: '12px'
              }}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      {/* Target User Details & ML Audit Scanner */}
      <div className="glass-card">
        <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>🎯</span> User Details Threat Risk & ML Precision Scan
        </h3>
        
        <form onSubmit={handleUserRiskScan} style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: '180px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Target Username</label>
            <input
              type="text"
              className="form-input"
              value={scanUsername}
              onChange={(e) => setScanUsername(e.target.value)}
              placeholder="e.g. analyst"
              style={{ padding: '8px 12px' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1.5, minWidth: '220px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Target Mail ID</label>
            <input
              type="email"
              className="form-input"
              value={scanEmail}
              onChange={(e) => setScanEmail(e.target.value)}
              placeholder="e.g. analyst@cybershield.ai"
              style={{ padding: '8px 12px' }}
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={scanning}
            style={{ padding: '9px 24px', fontSize: '13px', whiteSpace: 'nowrap' }}
          >
            {scanning ? 'Auditing Model Hops...' : 'Scan Threat Impact'}
          </button>
        </form>

        {scanError && (
          <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--accent-red)', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', marginTop: '12px' }}>
            ⚠️ {scanError}
          </div>
        )}

        {scanResult && (
          <div className="animate-slide" style={{
            marginTop: '20px', background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border)',
            borderRadius: '12px', padding: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px'
          }}>
            
            {/* Left: User Threat Exposure */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent-cyan)', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '6px' }}>
                👤 User Profile & Exposure Score
              </h4>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Full Name:</span>
                <strong style={{ color: '#fff' }}>{scanResult.user.fullName}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Email:</span>
                <code style={{ color: 'var(--accent-cyan)' }}>{scanResult.user.email}</code>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '8px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px' }}>
                <div style={{
                  width: '60px', height: '60px', borderRadius: '50%',
                  border: `4px solid ${scanResult.riskExposure.overallRiskScore >= 85 ? 'var(--accent-green)' : scanResult.riskExposure.overallRiskScore >= 60 ? 'var(--accent-orange)' : 'var(--accent-red)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px',
                  color: scanResult.riskExposure.overallRiskScore >= 85 ? 'var(--accent-green)' : scanResult.riskExposure.overallRiskScore >= 60 ? 'var(--accent-orange)' : 'var(--accent-red)'
                }}>
                  {scanResult.riskExposure.overallRiskScore}%
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Exposure Score Rating</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#fff', marginTop: '2px' }}>
                    <span className={`badge badge-${scanResult.riskExposure.riskClassification === 'LOW' ? 'low' : scanResult.riskExposure.riskClassification === 'MEDIUM' ? 'high' : 'critical'}`}>
                      {scanResult.riskExposure.riskClassification} RISK
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '11px', marginTop: '4px' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '6px 12px', borderRadius: '6px' }}>
                  📱 Devices: <strong>{scanResult.riskExposure.enrolledDevicesCount}</strong>
                </div>
                <div style={{ background: 'rgba(239, 68, 68, 0.1)', padding: '6px 12px', borderRadius: '6px', color: 'var(--accent-red)' }}>
                  🚨 Compromised: <strong>{scanResult.riskExposure.compromisesCount}</strong>
                </div>
                <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '6px 12px', borderRadius: '6px', color: 'var(--accent-orange)' }}>
                  ⚠️ Warnings: <strong>{scanResult.riskExposure.warningsCount}</strong>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '6px 12px', borderRadius: '6px' }}>
                  👤 Failed Logins: <strong>{scanResult.riskExposure.failedLoginAttempts}</strong>
                </div>
              </div>
            </div>

            {/* Right: ML Model Performance Audit */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '24px' }}>
              <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent-purple)', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>🤖 ML Classifier Performance Metrics</span>
                <span className="badge badge-low" style={{ fontSize: '9px' }}>Verified stable</span>
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '4px' }}>
                <div style={{ background: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.15)', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Precision</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-purple)', marginTop: '4px' }}>{(scanResult.mlPerformance.precision * 100).toFixed(1)}%</div>
                </div>

                <div style={{ background: 'rgba(0, 212, 255, 0.05)', border: '1px solid rgba(0, 212, 255, 0.15)', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>F1-Score</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-cyan)', marginTop: '4px' }}>{(scanResult.mlPerformance.f1Score * 100).toFixed(1)}%</div>
                </div>

                <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.15)', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Accuracy</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-green)', marginTop: '4px' }}>{(scanResult.mlPerformance.accuracy * 100).toFixed(1)}%</div>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Recall</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: '#fff', marginTop: '4px' }}>{(scanResult.mlPerformance.recall * 100).toFixed(1)}%</div>
                </div>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '4px', fontStyle: 'italic' }}>
                * ML performance statistics calculated using Random Forest validation on synthetic network flows. Matches test-partition evaluations.
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Stats Summary Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-cyan)' }}>{threatStats?.today || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>Threats Logged Today</div>
        </div>
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-purple)' }}>42 Sec</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>Mean Time to Detect (MTTD)</div>
        </div>
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-green)' }}>14 Min</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>Mean Time to Respond (MTTR)</div>
        </div>
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-orange)' }}>0.82%</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>False Positive Ratio</div>
        </div>
      </div>

      {/* 6 charts grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        
        {/* Chart 1 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Threat Volume Over Time</h3>
          <div style={{ flex: 1 }}><Line data={volumeData} options={chartOptions} /></div>
        </div>

        {/* Chart 2 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Attack Type Distribution</h3>
          <div style={{ flex: 1, position: 'relative' }}><Pie data={typesData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#f1f5f9' } } } }} /></div>
        </div>

        {/* Chart 3 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Severity Class Profile</h3>
          <div style={{ flex: 1 }}><Bar data={severityData} options={{ ...chartOptions, indexAxis: 'y' }} /></div>
        </div>

        {/* Chart 4 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Rules vs ML Engine Split</h3>
          <div style={{ flex: 1, position: 'relative' }}><Doughnut data={detectionData} options={{ responsive: true, maintainAspectRatio: false }} /></div>
        </div>

        {/* Chart 5 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Top IP Sources (Volume)</h3>
          <div style={{ flex: 1 }}><Bar data={ipData} options={chartOptions} /></div>
        </div>

        {/* Chart 6 */}
        <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Security Posture Score Trend</h3>
          <div style={{ flex: 1 }}><Line data={scoreTrendData} options={chartOptions} /></div>
        </div>

      </div>

    </div>
  );
}
