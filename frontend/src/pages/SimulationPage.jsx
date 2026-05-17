import React, { useState, useEffect } from 'react'
import {
  ComposedChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, Area
} from 'recharts'
import { runSimulation, getDevices } from '../utils/api'
import { FlaskConical, AlertTriangle, Leaf, DollarSign } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Running scenario simulation…</span></div>
)

const Slider = ({ label, value, onChange, min, max, step = 1, unit = '' }) => (
  <div className="slider-wrap">
    <div className="slider-header">
      <label style={{marginBottom:0}}>{label}</label>
      <span className="slider-val">{value > 0 ? '+' : ''}{value}{unit}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(Number(e.target.value))} />
    <div style={{display:'flex',justifyContent:'space-between',fontSize:'0.68rem',color:'var(--text3)',marginTop:2}}>
      <span>{min}{unit}</span><span>{max}{unit}</span>
    </div>
  </div>
)

export default function SimulationPage({ dataLoaded }) {
  const navigate = useNavigate()
  const [devices,    setDevices]    = useState([])
  const [device,     setDevice]     = useState('')
  const [horizon,    setHorizon]    = useState('7d')
  const [occupancy,  setOccupancy]  = useState(0)
  const [tempDelta,  setTempDelta]  = useState(0)
  const [peakReduce, setPeakReduce] = useState(0)
  const [result,     setResult]     = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState(null)

  useEffect(() => {
    if (!dataLoaded) return
    getDevices().then(r => { setDevices(r.data.devices); if (r.data.devices.length) setDevice(r.data.devices[0]) })
  }, [dataLoaded])

  const run = () => {
    if (!device) return
    setLoading(true); setError(null); setResult(null)
    runSimulation({
      device_id: device,
      horizon,
      occupancy_change_pct: occupancy,
      temperature_delta: tempDelta,
      devices_shutdown: [],
      peak_hour_reduction_pct: peakReduce,
    })
      .then(r => setResult(r.data))
      .catch(e => setError(e.response?.data?.detail || 'Simulation failed'))
      .finally(() => setLoading(false))
  }

  if (!dataLoaded) return (
    <div className="empty-state">
      <FlaskConical size={48} /><h3>No Dataset Loaded</h3>
      <button className="btn btn-primary" onClick={() => navigate('/upload')}>Upload Data</button>
    </div>
  )

  const chartData = result?.forecast_comparison
    .filter((_, i) => i % Math.max(1, Math.floor(result.forecast_comparison.length / 80)) === 0)
    .map(f => ({
      ts: new Date(f.timestamp).toLocaleString('en-US', {month:'short',day:'numeric',hour:'2-digit'}),
      Baseline:  +f.baseline.toFixed(3),
      Simulated: +f.simulated.toFixed(3),
    })) || []

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">Scenario Simulation</div>
          <div className="section-sub">Model hypothetical changes and see energy impact</div>
        </div>
      </div>

      <div className="grid-2" style={{marginBottom:24}}>
        {/* Sliders */}
        <div className="card">
          <div className="card-title"><FlaskConical size={14}/>Configure Scenario</div>
          <div style={{marginBottom:16}}>
            <label>Device</label>
            <select value={device} onChange={e => setDevice(e.target.value)} style={{width:'100%'}}>
              {devices.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div style={{marginBottom:16}}>
            <label>Simulation Period</label>
            <select value={horizon} onChange={e => setHorizon(e.target.value)} style={{width:'100%'}}>
              <option value="24h">24 Hours</option>
              <option value="7d">7 Days</option>
              <option value="30d">30 Days</option>
            </select>
          </div>
          <div className="divider" />
          <Slider label="Occupancy Change"  value={occupancy}  onChange={setOccupancy}  min={-50} max={200} unit="%" />
          <Slider label="Temperature Delta" value={tempDelta}  onChange={setTempDelta}  min={-15} max={15}  unit="°C" />
          <Slider label="Peak Hour Load Reduction" value={peakReduce} onChange={setPeakReduce} min={0} max={80} unit="%" />
          <button className="btn btn-primary" style={{width:'100%',marginTop:8}} onClick={run} disabled={loading || !device}>
            <FlaskConical size={14} /> {loading ? 'Simulating…' : 'Run Simulation'}
          </button>
        </div>

        {/* Scenario summary or placeholder */}
        <div className="card">
          <div className="card-title">Scenario Parameters</div>
          {[
            { label: 'Occupancy Change',    val: `${occupancy > 0 ? '+' : ''}${occupancy}%`,    desc: 'More people = more load' },
            { label: 'Temperature Delta',   val: `${tempDelta > 0 ? '+' : ''}${tempDelta}°C`,   desc: 'HVAC adjusts ~3%/°C' },
            { label: 'Peak Load Reduction', val: `${peakReduce}%`,                              desc: 'Hours 6–9 AM, 5–10 PM' },
          ].map(item => (
            <div key={item.label} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 0',borderBottom:'1px solid var(--border)'}}>
              <div>
                <div style={{fontSize:'0.82rem',color:'var(--text)'}}>{item.label}</div>
                <div style={{fontSize:'0.72rem',color:'var(--text3)'}}>{item.desc}</div>
              </div>
              <div style={{fontSize:'1rem',fontWeight:800,fontFamily:'var(--font-head)',color:'var(--accent)'}}>{item.val}</div>
            </div>
          ))}
          <div className="alert alert-info" style={{marginTop:16,marginBottom:0}}>
            <AlertTriangle size={14} style={{flexShrink:0}}/>
            Simulation uses recent historical data as baseline proxy
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger"><AlertTriangle size={16}/>{error}</div>}
      {loading && <Loader />}

      {result && (
        <>
          {/* Results */}
          <div className="result-grid" style={{marginBottom:24}}>
            <div className="result-box">
              <div className="val">{result.baseline_kwh.toFixed(1)}</div>
              <div className="lbl">Baseline kWh</div>
            </div>
            <div className="result-box">
              <div className="val" style={{color: result.simulated_kwh < result.baseline_kwh ? 'var(--accent)' : 'var(--danger)'}}>
                {result.simulated_kwh.toFixed(1)}
              </div>
              <div className="lbl">Simulated kWh</div>
            </div>
            <div className="result-box">
              <div className="val" style={{color:'var(--accent)'}}>{result.energy_savings_kwh.toFixed(1)}</div>
              <div className="lbl">kWh Saved</div>
            </div>
            <div className="result-box">
              <div className="val" style={{color:'var(--warn)'}}>{result.energy_savings_pct.toFixed(1)}%</div>
              <div className="lbl">% Reduction</div>
            </div>
            <div className="result-box">
              <div className="val" style={{color:'var(--accent2)'}}>${result.cost_savings_usd.toFixed(2)}</div>
              <div className="lbl">Cost Savings</div>
            </div>
            <div className="result-box">
              <div className="val" style={{color:'var(--success)'}}>{result.co2_reduction_kg.toFixed(1)}</div>
              <div className="lbl">kg CO₂ Reduced</div>
            </div>
          </div>

          {/* Comparison chart */}
          <div className="card">
            <div className="card-title"><FlaskConical size={14}/>Baseline vs Simulated Consumption</div>
            <div style={{height:300}}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{top:4,right:8,left:-10,bottom:0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#252d42" />
                  <XAxis dataKey="ts" tick={{fontSize:9,fill:'#4a5570'}} tickLine={false} interval={Math.floor(chartData.length/6)} />
                  <YAxis tick={{fontSize:10,fill:'#4a5570'}} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,fontSize:'0.8rem'}} />
                  <Legend wrapperStyle={{fontSize:'0.78rem',paddingTop:8}} />
                  <Line type="monotone" dataKey="Baseline"  stroke="#4a5570" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="Simulated" stroke="#00e5a0" strokeWidth={2}   dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
