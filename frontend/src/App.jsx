import React, { useState, useEffect } from 'react'
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom'
import {
  Zap, LayoutDashboard, TrendingUp, AlertTriangle,
  Lightbulb, FlaskConical, Upload, Activity
} from 'lucide-react'

import DashboardPage    from './pages/DashboardPage'
import ForecastPage     from './pages/ForecastPage'
import AnomalyPage      from './pages/AnomalyPage'
import OptimizationPage from './pages/OptimizationPage'
import SimulationPage   from './pages/SimulationPage'
import UploadPage       from './pages/UploadPage'

import { getSummary } from './utils/api'

export default function App() {
  const [summary, setSummary] = useState(null)
  const [dataLoaded, setDataLoaded] = useState(false)

  useEffect(() => {
    getSummary()
      .then(r => {
        setSummary(r.data)
        setDataLoaded(r.data.total_readings > 0)
      })
      .catch(() => {})
  }, [])

  const navItems = [
    { to: '/',            icon: LayoutDashboard, label: 'Overview' },
    { to: '/forecast',    icon: TrendingUp,      label: 'Forecast' },
    { to: '/anomaly',     icon: AlertTriangle,   label: 'Anomalies' },
    { to: '/optimization',icon: Lightbulb,       label: 'Optimize' },
    { to: '/simulation',  icon: FlaskConical,    label: 'Simulate' },
    { to: '/upload',      icon: Upload,          label: 'Data Upload' },
  ]

  return (
    <div className="app-shell">
      {/* ── Top Bar ── */}
      <header className="topbar">
        <div className="topbar-logo">
          <Zap size={20} />
          Energy<span>AI</span>
        </div>
        <div className="topbar-spacer" />
        {dataLoaded ? (
          <span className="topbar-badge">
            <Activity size={10} style={{display:'inline',marginRight:4}} />
            {summary?.total_devices} Devices · {summary?.total_readings?.toLocaleString()} Readings
          </span>
        ) : (
          <span className="topbar-badge" style={{background:'var(--warn)',color:'#000'}}>
            No Data — Upload First
          </span>
        )}
      </header>

      {/* ── Sidebar ── */}
      <nav className="sidebar">
        <div className="sidebar-label">Navigation</div>
        {navItems.map(({ to, icon: Icon, label }) => (
          <div key={to} className="sidebar-section">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <Icon size={16} />
              {label}
            </NavLink>
          </div>
        ))}

        {dataLoaded && summary && (
          <>
            <div className="divider" />
            <div className="sidebar-label" style={{marginTop:8}}>Live Stats</div>
            <div style={{padding:'0 16px'}}>
              <div style={{background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:12}}>
                <div className="kpi-label">Today's Usage</div>
                <div style={{fontSize:'1.2rem',fontWeight:800,fontFamily:'var(--font-head)',color:'var(--accent)'}}>
                  {summary.total_kwh_today.toFixed(1)} <span style={{fontSize:'0.7rem',color:'var(--text3)'}}>kWh</span>
                </div>
                {summary.peak_hour_today && (
                  <div className="kpi-sub" style={{marginTop:6}}>
                    Peak: {summary.peak_hour_today}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </nav>

      {/* ── Main ── */}
      <main className="main-content">
        <Routes>
          <Route path="/"             element={<DashboardPage    summary={summary} dataLoaded={dataLoaded} onRefresh={() => getSummary().then(r => { setSummary(r.data); setDataLoaded(r.data.total_readings > 0) })} />} />
          <Route path="/forecast"     element={<ForecastPage     dataLoaded={dataLoaded} />} />
          <Route path="/anomaly"      element={<AnomalyPage      dataLoaded={dataLoaded} />} />
          <Route path="/optimization" element={<OptimizationPage dataLoaded={dataLoaded} />} />
          <Route path="/simulation"   element={<SimulationPage   dataLoaded={dataLoaded} />} />
          <Route path="/upload"       element={<UploadPage       onUploaded={() => getSummary().then(r => { setSummary(r.data); setDataLoaded(r.data.total_readings > 0) })} />} />
        </Routes>
      </main>
    </div>
  )
}
