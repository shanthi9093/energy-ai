import React, { useState, useRef } from 'react'
import { Upload, Sparkles, CheckCircle, AlertTriangle, FileText } from 'lucide-react'
import { uploadSample, uploadCSV } from '../utils/api'

const Loader = () => (
  <div className="loader"><div className="spinner" /><span>Processing dataset…</span></div>
)

export default function UploadPage({ onUploaded }) {
  const [loading, setLoading]   = useState(false)
  const [result,  setResult]    = useState(null)
  const [error,   setError]     = useState(null)
  const [dragOver,setDragOver]  = useState(false)
  const fileRef = useRef()

  const handleSample = () => {
    setLoading(true); setError(null); setResult(null)
    uploadSample()
      .then(r => { setResult(r.data); onUploaded?.() })
      .catch(e => setError(e.response?.data?.detail || 'Failed to generate sample'))
      .finally(() => setLoading(false))
  }

  const handleFile = (file) => {
    if (!file) return
    setLoading(true); setError(null); setResult(null)
    uploadCSV(file)
      .then(r => { setResult(r.data); onUploaded?.() })
      .catch(e => setError(e.response?.data?.detail || 'Upload failed'))
      .finally(() => setLoading(false))
  }

  const onDrop = (e) => {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file?.name.endsWith('.csv')) handleFile(file)
    else setError('Please drop a .csv file')
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">Data Upload</div>
          <div className="section-sub">Load your energy dataset to begin analysis</div>
        </div>
      </div>

      <div className="grid-2">
        {/* Drop zone */}
        <div className="card">
          <div className="card-title"><Upload size={14}/>Upload CSV</div>
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current.click()}
            style={{
              border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
              borderRadius: 'var(--radius-lg)',
              padding: '48px 24px',
              textAlign: 'center',
              cursor: 'pointer',
              background: dragOver ? 'rgba(0,229,160,0.04)' : 'var(--bg2)',
              transition: 'all 0.15s',
              marginBottom: 16,
            }}
          >
            <Upload size={32} style={{color:'var(--text3)',marginBottom:12}} />
            <div style={{fontSize:'0.9rem',color:'var(--text)',marginBottom:8}}>
              Drop CSV here or <span style={{color:'var(--accent)'}}>browse</span>
            </div>
            <div style={{fontSize:'0.75rem',color:'var(--text3)'}}>
              Required columns: timestamp, device_id, energy_kwh
            </div>
            <input ref={fileRef} type="file" accept=".csv" style={{display:'none'}}
              onChange={e => handleFile(e.target.files[0])} />
          </div>

          <div className="alert alert-info" style={{marginBottom:12}}>
            <FileText size={14} style={{flexShrink:0}}/>
            <div>
              <strong>CSV Format:</strong>
              <pre style={{fontSize:'0.72rem',marginTop:4,color:'var(--text2)'}}>
{`timestamp,device_id,building_id,energy_kwh,temperature,humidity
2026-01-01 00:00:00,DEV_001,BLDG_1,3.45,18.2,55.1
2026-01-01 01:00:00,DEV_001,BLDG_1,3.10,17.9,54.8`}
              </pre>
            </div>
          </div>

          <button className="btn btn-secondary" onClick={() => fileRef.current.click()} disabled={loading} style={{width:'100%'}}>
            <Upload size={14}/> Select CSV File
          </button>
        </div>

        {/* Sample generator */}
        <div className="card">
          <div className="card-title"><Sparkles size={14}/>Generate Sample Data</div>
          <p style={{marginBottom:20,lineHeight:1.8}}>
            Don't have a dataset? Generate a synthetic 90-day energy dataset with:
          </p>
          <ul style={{listStyle:'none',padding:0,marginBottom:24}}>
            {[
              '4 devices with realistic diurnal patterns',
              'Weekly seasonality (weekday vs weekend)',
              'Temperature correlation',
              'Pre-injected anomalies (2% rate)',
              '8,640 hourly readings total',
            ].map(item => (
              <li key={item} style={{display:'flex',gap:8,marginBottom:8,fontSize:'0.82rem',color:'var(--text2)'}}>
                <CheckCircle size={14} style={{color:'var(--accent)',flexShrink:0,marginTop:2}} />
                {item}
              </li>
            ))}
          </ul>
          <button className="btn btn-primary" onClick={handleSample} disabled={loading} style={{width:'100%'}}>
            <Sparkles size={14}/> {loading ? 'Generating…' : 'Generate Sample Dataset'}
          </button>
        </div>
      </div>

      {loading && <div style={{marginTop:24}}><Loader /></div>}
      {error   && <div className="alert alert-danger" style={{marginTop:16}}><AlertTriangle size={16}/>{error}</div>}

      {result && (
        <div className="card" style={{marginTop:24}}>
          <div className="card-title" style={{color:'var(--accent)'}}><CheckCircle size={14}/>Dataset Loaded Successfully</div>
          <div className="result-grid">
            <div className="result-box">
              <div className="val">{result.rows_inserted.toLocaleString()}</div>
              <div className="lbl">Rows Imported</div>
            </div>
            <div className="result-box">
              <div className="val">{result.devices_found.length}</div>
              <div className="lbl">Devices Found</div>
            </div>
          </div>
          <div style={{marginTop:16}}>
            <div className="kpi-label">Devices</div>
            <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
              {result.devices_found.map(d => (
                <span key={d} style={{background:'rgba(0,229,160,0.1)',border:'1px solid rgba(0,229,160,0.3)',color:'var(--accent)',borderRadius:6,padding:'4px 10px',fontSize:'0.78rem'}}>
                  {d}
                </span>
              ))}
            </div>
          </div>
          <div style={{marginTop:12,fontSize:'0.8rem',color:'var(--text3)'}}>
            Date range: {result.date_range.start} → {result.date_range.end}
          </div>
          <div className="alert alert-ok" style={{marginTop:16,marginBottom:0}}>
            <CheckCircle size={14} style={{flexShrink:0}}/>
            Dataset ready. You can now run forecasts, anomaly detection, and optimizations.
          </div>
        </div>
      )}
    </div>
  )
}
