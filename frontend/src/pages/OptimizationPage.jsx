import React, { useState, useEffect } from 'react'
import { getOptimizations, getDevices } from '../utils/api'
import { Lightbulb, AlertTriangle, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Generating recommendations…</span></div>
)

const CATEGORY_ICONS = {
  load_balance: '⚖️',
  schedule:     '📅',
  shutdown:     '🔌',
}

const PRIORITY_CLASS = {
  high:   'badge-high',
  medium: 'badge-medium',
  low:    'badge-low',
}

export default function OptimizationPage({ dataLoaded }) {
  const navigate = useNavigate()
  const [devices, setDevices] = useState([])
  const [device,  setDevice]  = useState('')
  const [result,  setResult]  = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  useEffect(() => {
    if (!dataLoaded) return
    getDevices().then(r => { setDevices(r.data.devices); setDevice('') })
  }, [dataLoaded])

  const run = () => {
    setLoading(true); setError(null); setResult(null)
    getOptimizations(device || undefined)
      .then(r => setResult(r.data))
      .catch(e => setError(e.response?.data?.detail || 'Failed to generate'))
      .finally(() => setLoading(false))
  }

  if (!dataLoaded) return (
    <div className="empty-state">
      <Lightbulb size={48} /><h3>No Dataset Loaded</h3>
      <button className="btn btn-primary" onClick={() => navigate('/upload')}>Upload Data</button>
    </div>
  )

  const chartData = result?.recommendations
    .filter(r => r.savings_kwh)
    .map(r => ({ name: r.title.slice(0,30)+'…', savings: +r.savings_kwh.toFixed(1) }))
    .sort((a, b) => b.savings - a.savings)
    .slice(0, 6) || []

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">Optimization Recommendations</div>
          <div className="section-sub">AI-generated energy saving strategies</div>
        </div>
      </div>

      {/* Controls */}
      <div className="card" style={{marginBottom:24}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr auto',gap:16,alignItems:'end'}}>
          <div>
            <label>Device (leave empty for all)</label>
            <select value={device} onChange={e => setDevice(e.target.value)} style={{width:'100%'}}>
              <option value="">All Devices</option>
              {devices.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={run} disabled={loading}>
            <Lightbulb size={14} /> {loading ? 'Analyzing…' : 'Generate'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger"><AlertTriangle size={16}/>{error}</div>}
      {loading && <Loader />}

      {result && (
        <>
          {/* KPIs */}
          <div className="kpi-grid" style={{marginBottom:20}}>
            <div className="kpi-card green">
              <div className="kpi-label">Recommendations</div>
              <div className="kpi-value" style={{color:'var(--accent)'}}>{result.total_recommendations}</div>
              <div className="kpi-sub">actionable insights</div>
            </div>
            <div className="kpi-card yellow">
              <div className="kpi-label">Potential Savings</div>
              <div className="kpi-value" style={{color:'var(--warn)',fontSize:'1.5rem'}}>{result.potential_savings_kwh.toFixed(1)}</div>
              <div className="kpi-sub">kWh saveable</div>
            </div>
            <div className="kpi-card blue">
              <div className="kpi-label">Avg Savings</div>
              <div className="kpi-value" style={{color:'var(--accent2)',fontSize:'1.5rem'}}>{result.potential_savings_pct.toFixed(1)}%</div>
              <div className="kpi-sub">efficiency gain</div>
            </div>
            <div className="kpi-card orange">
              <div className="kpi-label">Est. Cost Savings</div>
              <div className="kpi-value" style={{color:'var(--accent3)',fontSize:'1.4rem'}}>
                ${(result.potential_savings_kwh * 0.12).toFixed(2)}
              </div>
              <div className="kpi-sub">at $0.12/kWh</div>
            </div>
          </div>

          {/* Bar chart */}
          {chartData.length > 0 && (
            <div className="card" style={{marginBottom:20}}>
              <div className="card-title"><Zap size={14}/>Savings by Recommendation (kWh)</div>
              <div style={{height:240}}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{top:4,right:20,left:8,bottom:0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#252d42" horizontal={false} />
                    <XAxis type="number" tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={180} tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} />
                    <Tooltip contentStyle={{background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,fontSize:'0.8rem'}} />
                    <Bar dataKey="savings" fill="#00e5a0" radius={[0,4,4,0]} name="Savings kWh" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Rec list */}
          <div className="card">
            <div className="card-title"><Lightbulb size={14}/>All Recommendations</div>
            {result.recommendations.map(rec => (
              <div key={rec.id} className="rec-card">
                <div className="rec-title">
                  <span>{CATEGORY_ICONS[rec.category] || '💡'} {rec.title}</span>
                  <span className={`badge ${PRIORITY_CLASS[rec.priority]}`}>{rec.priority}</span>
                </div>
                <div className="rec-desc">{rec.description}</div>
                {(rec.savings_kwh || rec.savings_pct) && (
                  <div className="rec-meta">
                    {rec.savings_kwh && `↓ ${rec.savings_kwh.toFixed(1)} kWh  `}
                    {rec.savings_pct && `·  ${rec.savings_pct.toFixed(1)}% savings`}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
