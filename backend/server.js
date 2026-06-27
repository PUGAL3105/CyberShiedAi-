const express = require('express');
const cors = require('cors');
const path = require('path');

const { initDB } = require('./src/database/db');
const authRoutes = require('./src/routes/auth');
const logRoutes = require('./src/routes/logs');
const threatRoutes = require('./src/routes/threats');
const alertRoutes = require('./src/routes/alerts');
const incidentRoutes = require('./src/routes/incidents');
const dashboardRoutes = require('./src/routes/dashboard');
const reportRoutes = require('./src/routes/reports');
const mobileRoutes = require('./src/routes/mobile');

const app = express();
const PORT = process.env.PORT || 3001;

initDB();

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/reports', express.static(path.join(__dirname, 'reports')));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/logs', logRoutes);
app.use('/api/v1/threats', threatRoutes);
app.use('/api/v1/alerts', alertRoutes);
app.use('/api/v1/incidents', incidentRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/mobile', mobileRoutes);

app.get('/health', (req, res) => res.json({ status: 'healthy', version: '1.0.0', timestamp: new Date().toISOString() }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n🛡️  CyberShield AI Backend running on http://localhost:${PORT}`);
  console.log(`📊 API Base: http://localhost:${PORT}/api/v1`);
  console.log(`❤️  Health: http://localhost:${PORT}/health\n`);
});
