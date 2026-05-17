import React, { useState, useEffect } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ReferenceLine, CartesianGrid
} from 'recharts'
import { getForecast, getDevices } from '../utils/api'
import { TrendingUp, Zap, AlertTriangle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Running forecast model…</span></div>
)

export default function ForecastPage({ dataLoaded }) {
  const navigate = useNavigate()
  const [devices, setDevices]   = useState([])
  const [device,  setDevice]    = useState('')
  const [horizon, setHorizon]   = useState('24h')
  const [model,   setModel]     = useState('regression')
  const [result,  setResult]    = useState(null)
  const [loading, setLoading]   = useState(false)
  const [error,   setError]     = useState(null)

  useEffect(() => {
    if (!dataLoaded) return
    getDevices().then(r => {
      setDevices(r.data.devices)
      if (r.data.devices.length) setDevice(r.data.devices[0])
    })
  }, [dataLoaded])

  const runForecast = () => {
    if (!device) return
    setLoading(true); setError(null); setResult(null)
    getForecast(device, horizon, model)
      .then(r => setResult(r.data))
      .catch(e => setError(e.response?.data?.detail || 'Forecast failed'))
      .finally(() => setLoading(false))
  }

  if (!dataLoaded) return (
    <div className="empty-state">
      <TrendingUp size={48} />
      <h3>No Dataset Loaded</h3>
      <p>Upload a dataset first to run forecasts.</p>
      <button className="btn btn-primary" onClick={() => navigate('/upload')}>Upload Data</button>
    </div>
  )

  const chartData = result?.forecast.map(f => ({
    ts: new Date(f.timestamp).toLocaleString('en-US', {month:'short',day:'numeric',hour:'2-digit'}),
    predicted: +f.predicted.toFixed(3),
    lower: f.lower_ci ? +f.lower_ci.toFixed(3) : null,
    upper: f.upper_ci ? +f.upper_ci.toFixed(3) : null,
  }))

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">Energy Forecast</div>
          <div className="section-sub">Predict future consumption with ML models</div>
        </div>
      </div>

      {/* Controls */}
      <div className="card" style={{marginBottom:24}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto',gap:16,alignItems:'end'}}>
          <div>
            <label>Device</label>
            <select value={device} onChange={e => setDevice(e.target.value)} style={{width:'100%'}}>
              {devices.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label>Forecast Horizon</label>
            <select value={horizon} onChange={e => setHorizon(e.target.value)} style={{width:'100%'}}>
              <option value="24h">Next 24 Hours</option>
              <option value="7d">Next 7 Days</option>
              <option value="30d">Next 30 Days</option>
            </select>
          </div>
          <div>
            <label>Model</label>
            <select value={model} onChange={e => setModel(e.target.value)} style={{width:'100%'}}>
              <option value="regression">Gradient Boosting</option>
              <option value="arima">ARIMA / SARIMAX</option>
              <option value="prophet">Prophet</option>
            </select>
          </div>
          <button className="btn btn-primary" onClick={runForecast} disabled={loading || !device}>
            <TrendingUp size={14} /> {loading ? 'Running…' : 'Run Forecast'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger"><AlertTriangle size={16}/>{error}</div>}
      {loading && <Loader />}

      {result && (
        <>
          {/* Metrics row */}
          <div className="kpi-grid" style={{marginBottom:20}}>
            <div className="kpi-card green">
              <div className="kpi-label">Total Predicted</div>
              <div className="kpi-value" style={{color:'var(--accent)',fontSize:'1.6rem'}}>{result.total_predicted_kwh.toFixed(1)}</div>
              <div className="kpi-sub">kWh over {horizon}</div>
            </div>
            <div className="kpi-card blue">
              <div className="kpi-label">Model</div>
              <div className="kpi-value" style={{color:'var(--accent2)',fontSize:'1rem',paddingTop:8}}>{result.model_used}</div>
              <div className="kpi-sub">algorithm used</div>
            </div>
            {result.mae != null && (
              <div className="kpi-card yellow">
                <div className="kpi-label">MAE</div>
                <div className="kpi-value" style={{color:'var(--warn)',fontSize:'1.6rem'}}>{result.mae.toFixed(3)}</div>
                <div className="kpi-sub">mean absolute error</div>
              </div>
            )}
            {result.rmse != null && (
              <div className="kpi-card orange">
                <div className="kpi-label">RMSE</div>
                <div className="kpi-value" style={{color:'var(--accent3)',fontSize:'1.6rem'}}>{result.rmse.toFixed(3)}</div>
                <div className="kpi-sub">root mean sq. error</div>
              </div>
            )}
          </div>

          {/* Chart */}
          <div className="card" style={{marginBottom:20}}>
            <div className="card-title"><TrendingUp size={14} />Forecast — {device} · {horizon}</div>
            <div style={{height:320}}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{top:4,right:8,left:-10,bottom:0}}>
                  <defs>
                    <linearGradient id="ciGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#00b8ff" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#00b8ff" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#00e5a0" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#00e5a0" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#252d42" />
                  <XAxis dataKey="ts" tick={{fontSize:9,fill:'#4a5570'}} tickLine={false} interval={Math.floor(chartData.length/8)} />
                  <YAxis tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,fontSize:'0.8rem'}} />
                  {chartData[0]?.upper && (
                    <Area type="monotone" dataKey="upper" stroke="none" fill="url(#ciGrad)" name="Upper CI" />
                  )}
                  <Area type="monotone" dataKey="predicted" stroke="#00e5a0" strokeWidth={2} fill="url(#predGrad)" name="Predicted kWh" dot={false} />
                  {chartData[0]?.lower && (
                    <Area type="monotone" dataKey="lower" stroke="none" fill="none" name="Lower CI" />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Peak alerts */}
          {result.peak_hours.length > 0 && (
            <div className="card">
              <div className="card-title"><AlertTriangle size={14} style={{color:'var(--warn)'}} />Predicted Peak Hours</div>
              {result.peak_hours.map((h, i) => (
                <div key={i} className="alert alert-warn">
                  <AlertTriangle size={14} style={{flexShrink:0}} />
                  Expected peak consumption around <strong>{h}</strong>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
