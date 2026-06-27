import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ThreatMonitoring from './pages/ThreatMonitoring';
import AlertCenter from './pages/AlertCenter';
import IncidentManagement from './pages/IncidentManagement';
import MobileProtection from './pages/MobileProtection';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import ThreeDBackground from './components/ThreeDBackground';

function PrivateRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  React.useEffect(() => {
    const bgCore = localStorage.getItem('theme_bg_core');
    const bgVoid = localStorage.getItem('theme_bg_void');
    const bgSecondary = localStorage.getItem('theme_bg_secondary');
    const bgCard = localStorage.getItem('theme_bg_card');
    
    if (bgCore) document.documentElement.style.setProperty('--bg-core', bgCore);
    if (bgVoid) document.documentElement.style.setProperty('--bg-primary', bgVoid);
    if (bgSecondary) document.documentElement.style.setProperty('--bg-secondary', bgSecondary);
    if (bgCard) document.documentElement.style.setProperty('--bg-card', bgCard);
  }, []);

  return (
    <BrowserRouter>
      <ThreeDBackground />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="threats" element={<ThreatMonitoring />} />
          <Route path="alerts" element={<AlertCenter />} />
          <Route path="incidents" element={<IncidentManagement />} />
          <Route path="mobile" element={<MobileProtection />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
