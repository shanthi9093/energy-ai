import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, CartesianGrid, Legend
} from 'recharts'
import { getHistorical, getDevices } from '../utils/api'
import { Zap, TrendingUp, AlertTriangle, Lightbulb, RefreshCw } from 'lucide-react'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Loading…</span></div>
)

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: '0.8rem' }}>
      <div style={{ color: 'var(--text3)', marginBottom: 4 }}>{label}</div>
      {payload.map(p => (
        <div key={p.dataKey} style={{ color: p.color }}>
          {p.dataKey}: {Number(p.value).toFixed(2)} kWh
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage({ summary, dataLoaded, onRefresh }) {
  const navigate = useNavigate()
  const [historical, setHistorical] = useState([])
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedDevice, setSelectedDevice] = useState('')

  useEffect(() => {
    if (!dataLoaded) return
    getDevices().then(r => {
      const devs = r.data.devices
      setDevices(devs)
      if (devs.length) setSelectedDevice(devs[0])
    })
  }, [dataLoaded])

  useEffect(() => {
    if (!selectedDevice) return
    setLoading(true)
    getHistorical(selectedDevice, 14)
      .then(r => {
        // Aggregate by day
        const byDay = {}
        r.data.data.forEach(row => {
          const day = row.ts.split(' ')[0]
          byDay[day] = (byDay[day] || 0) + row.energy_kwh
        })
        setHistorical(Object.entries(byDay).map(([ts, kwh]) => ({ ts: ts.slice(5), kwh: +kwh.toFixed(2) })))
      })
      .finally(() => setLoading(false))
  }, [selectedDevice])

  if (!dataLoaded) {
    return (
      <div>
        <div className="section-header">
          <div>
            <div className="section-title">Energy AI Dashboard</div>
            <div className="section-sub">No dataset loaded</div>
          </div>
        </div>
        <div className="empty-state">
          <Zap size={48} />
          <h3>Get Started</h3>
          <p>Upload a CSV dataset or generate a synthetic sample to begin analysis.</p>
          <button className="btn btn-primary" onClick={() => navigate('/upload')}>
            Go to Data Upload
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="section-header">
        <div>
          <div className="section-title">Energy AI Dashboard</div>
          <div className="section-sub">Real-time consumption overview</div>
        </div>
        <button className="btn btn-secondary" onClick={onRefresh}><RefreshCw size={14} /> Refresh</button>
      </div>

      {/* KPIs */}
      {summary && (
        <div className="kpi-grid">
          <div className="kpi-card green">
            <div className="kpi-label">Total Devices</div>
            <div className="kpi-value" style={{color:'var(--accent)'}}>{summary.total_devices}</div>
            <div className="kpi-sub">active sensors</div>
          </div>
          <div className="kpi-card blue">
            <div className="kpi-label">Today's Usage</div>
            <div className="kpi-value" style={{color:'var(--accent2)'}}>{summary.total_kwh_today.toFixed(1)}</div>
            <div className="kpi-sub">kWh consumed</div>
          </div>
          <div className="kpi-card orange">
            <div className="kpi-label">Week Total</div>
            <div className="kpi-value" style={{color:'var(--accent3)'}}>{summary.total_kwh_week.toFixed(0)}</div>
            <div className="kpi-sub">kWh (7 days)</div>
          </div>
          <div className="kpi-card yellow">
            <div className="kpi-label">Avg Daily</div>
            <div className="kpi-value" style={{color:'var(--warn)'}}>{summary.avg_daily_kwh.toFixed(1)}</div>
            <div className="kpi-sub">kWh/day</div>
          </div>
          <div className="kpi-card green">
            <div className="kpi-label">Total Readings</div>
            <div className="kpi-value" style={{color:'var(--accent)',fontSize:'1.4rem'}}>{summary.total_readings.toLocaleString()}</div>
            <div className="kpi-sub">data points</div>
          </div>
        </div>
      )}

      {/* Peak Alert */}
      {summary?.peak_hour_today && (
        <div className="alert alert-warn" style={{marginBottom:24}}>
          <AlertTriangle size={16} style={{flexShrink:0,marginTop:2}} />
          <div>
            <strong>Peak Period:</strong> Highest energy consumption expected around {summary.peak_hour_today}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <TrendingUp size={14} />
            Historical Usage
            <select
              value={selectedDevice}
              onChange={e => setSelectedDevice(e.target.value)}
              style={{marginLeft:'auto',padding:'4px 8px',fontSize:'0.75rem'}}
            >
              {devices.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          {loading ? <Loader /> : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historical} margin={{top:4,right:8,left:-10,bottom:0}}>
                  <defs>
                    <linearGradient id="colorKwh" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#00e5a0" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#00e5a0" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="ts" tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} />
                  <YAxis tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="kwh" stroke="#00e5a0" strokeWidth={2} fill="url(#colorKwh)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title"><Zap size={14} />All Devices · 14-Day Usage</div>
          {loading ? <Loader /> : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historical} margin={{top:4,right:8,left:-10,bottom:0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#252d42" />
                  <XAxis dataKey="ts" tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} />
                  <YAxis tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="kwh" fill="#00b8ff" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div style={{marginTop:24}} className="card">
        <div className="card-title"><Lightbulb size={14} />Quick Actions</div>
        <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
          {[
            { label:'Run Forecast',    path:'/forecast',     color:'var(--accent)' },
            { label:'Detect Anomalies',path:'/anomaly',      color:'var(--danger)' },
            { label:'Get Recommendations',path:'/optimization',color:'var(--warn)' },
            { label:'Run Simulation',  path:'/simulation',   color:'var(--accent2)' },
          ].map(a => (
            <button
              key={a.label}
              className="btn btn-secondary"
              style={{borderColor:a.color,color:a.color}}
              onClick={() => navigate(a.path)}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
