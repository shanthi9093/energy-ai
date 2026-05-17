import React, { useState, useEffect } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell, ReferenceLine
} from 'recharts'
import { getAnomalies, getDevices } from '../utils/api'
import { AlertTriangle, Shield } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Detecting anomalies…</span></div>
)

const TYPE_COLORS = {
  consumption_spike: '#ff4560',
  night_spike:       '#ff6b35',
  sensor_drop:       '#ffb800',
  contextual_anomaly:'#00b8ff',
}

export default function AnomalyPage({ dataLoaded }) {
  const navigate = useNavigate()
  const [devices, setDevices] = useState([])
  const [device,  setDevice]  = useState('')
  const [result,  setResult]  = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  useEffect(() => {
    if (!dataLoaded) return
    getDevices().then(r => { setDevices(r.data.devices); if (r.data.devices.length) setDevice(r.data.devices[0]) })
  }, [dataLoaded])

  const detect = () => {
    if (!device) return
    setLoading(true); setError(null); setResult(null)
    getAnomalies(device)
      .then(r => setResult(r.data))
      .catch(e => setError(e.response?.data?.detail || 'Detection failed'))
      .finally(() => setLoading(false))
  }

  if (!dataLoaded) return (
    <div className="empty-state">
      <AlertTriangle size={48} />
      <h3>No Dataset Loaded</h3>
      <button className="btn btn-primary" onClick={() => navigate('/upload')}>Upload Data</button>
    </div>
  )

  // Prepare scatter data
  const scatterNormal   = result?.anomalies.filter(a => !a.is_anomaly).map((a, i) => ({ x: i, y: a.energy_kwh, ...a })) || []
  const scatterAnomalies= result?.anomalies.filter(a => a.is_anomaly).map((a, i) => ({ x: result.anomalies.indexOf(a), y: a.energy_kwh, ...a })) || []

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">Anomaly Detection</div>
          <div className="section-sub">Identify unusual consumption patterns using ensemble ML</div>
        </div>
      </div>

      {/* Controls */}
      <div className="card" style={{marginBottom:24}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr auto',gap:16,alignItems:'end'}}>
          <div>
            <label>Device</label>
            <select value={device} onChange={e => setDevice(e.target.value)} style={{width:'100%'}}>
              {devices.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={detect} disabled={loading || !device}>
            <Shield size={14} /> {loading ? 'Detecting…' : 'Run Detection'}
          </button>
        </div>
        <div className="alert alert-info" style={{marginTop:16,marginBottom:0}}>
          <AlertTriangle size={14} style={{flexShrink:0}} />
          Uses Z-score + IQR fence + Isolation Forest ensemble (flags reading if ≥2/3 methods agree)
        </div>
      </div>

      {error && <div className="alert alert-danger"><AlertTriangle size={16}/>{error}</div>}
      {loading && <Loader />}

      {result && (
        <>
          {/* KPIs */}
          <div className="kpi-grid" style={{marginBottom:20}}>
            <div className="kpi-card red">
              <div className="kpi-label">Anomalies Found</div>
              <div className="kpi-value" style={{color:'var(--danger)'}}>{result.total_anomalies}</div>
              <div className="kpi-sub">flagged readings</div>
            </div>
            <div className="kpi-card yellow">
              <div className="kpi-label">Anomaly Rate</div>
              <div className="kpi-value" style={{color:'var(--warn)',fontSize:'1.6rem'}}>{result.anomaly_rate_pct}%</div>
              <div className="kpi-sub">of total readings</div>
            </div>
            <div className="kpi-card green">
              <div className="kpi-label">Normal Readings</div>
              <div className="kpi-value" style={{color:'var(--accent)',fontSize:'1.6rem'}}>
                {result.anomalies.length - result.total_anomalies}
              </div>
              <div className="kpi-sub">readings within range</div>
            </div>
          </div>

          {/* Alerts */}
          {result.alerts.length > 0 && (
            <div style={{marginBottom:20}}>
              {result.alerts.map((a, i) => (
                <div key={i} className="alert alert-danger"><AlertTriangle size={14} style={{flexShrink:0}}/>{a}</div>
              ))}
            </div>
          )}

          {/* Scatter chart */}
          <div className="card" style={{marginBottom:20}}>
            <div className="card-title"><AlertTriangle size={14} style={{color:'var(--danger)'}} />Consumption Timeline with Anomalies</div>
            <div style={{height:300}}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{top:4,right:8,left:-10,bottom:0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#252d42" />
                  <XAxis type="number" dataKey="x" name="Reading #" tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} />
                  <YAxis type="number" dataKey="y" name="kWh" tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{strokeDasharray:'3 3'}}
                    contentStyle={{background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,fontSize:'0.78rem'}}
                    formatter={(val, name, props) => {
                      if (name === 'kWh') return [`${val.toFixed(3)} kWh`, props.payload.anomaly_type || 'Normal']
                      return [val, name]
                    }}
                  />
                  <Scatter name="Normal" data={scatterNormal} fill="#00e5a0" opacity={0.4} r={2} />
                  <Scatter name="Anomaly" data={scatterAnomalies} fill="#ff4560" r={5} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Anomaly type legend */}
          <div className="card" style={{marginBottom:20}}>
            <div className="card-title">Anomaly Types</div>
            <div style={{display:'flex',gap:16,flexWrap:'wrap'}}>
              {Object.entries(TYPE_COLORS).map(([type, color]) => {
                const count = result.anomalies.filter(a => a.anomaly_type === type).length
                return (
                  <div key={type} style={{display:'flex',alignItems:'center',gap:8,fontSize:'0.8rem'}}>
                    <span style={{width:10,height:10,borderRadius:'50%',background:color,display:'inline-block'}} />
                    <span style={{color:'var(--text2)'}}>{type.replace(/_/g,' ')}</span>
                    <span style={{color,fontWeight:700}}>{count}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Table of top anomalies */}
          <div className="card">
            <div className="card-title"><AlertTriangle size={14} />Top Anomalies</div>
            <div style={{overflowX:'auto'}}>
              <table style={{width:'100%',borderCollapse:'collapse',fontSize:'0.78rem'}}>
                <thead>
                  <tr style={{borderBottom:'1px solid var(--border)'}}>
                    {['Timestamp','kWh','Type','Score','Description'].map(h => (
                      <th key={h} style={{textAlign:'left',padding:'8px 12px',color:'var(--text3)',fontWeight:600,fontFamily:'var(--font-head)'}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.anomalies.filter(a => a.is_anomaly).slice(0,20).map((a, i) => (
                    <tr key={i} style={{borderBottom:'1px solid var(--border)'}}>
                      <td style={{padding:'8px 12px',color:'var(--text2)'}}>{new Date(a.timestamp).toLocaleString()}</td>
                      <td style={{padding:'8px 12px',color:TYPE_COLORS[a.anomaly_type]||'var(--danger)',fontWeight:700}}>{a.energy_kwh.toFixed(3)}</td>
                      <td style={{padding:'8px 12px'}}>
                        <span className="badge badge-high">{a.anomaly_type?.replace(/_/g,' ') || '—'}</span>
                      </td>
                      <td style={{padding:'8px 12px',color:'var(--text3)'}}>{a.anomaly_score.toFixed(4)}</td>
                      <td style={{padding:'8px 12px',color:'var(--text2)',maxWidth:260}}>{a.description || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
