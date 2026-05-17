import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 120000 })

export const uploadSample = () => api.post('/upload/generate-sample')
export const uploadCSV    = (file) => {
  const fd = new FormData()
  fd.append('file', file)
  return api.post('/upload/csv', fd)
}

export const getDevices   = () => api.get('/dashboard/devices')
export const getSummary   = () => api.get('/dashboard/summary')
export const getHistorical= (device_id, days=30) =>
  api.get('/dashboard/historical', { params: { device_id, days } })

export const getForecast  = (device_id, horizon='24h', model='regression') =>
  api.post('/forecast', { device_id, horizon, model })

export const getAnomalies = (device_id) => api.get(`/anomaly/${device_id}`)

export const getOptimizations = (device_id) =>
  api.get('/optimization', { params: device_id ? { device_id } : {} })

export const runSimulation = (params) => api.post('/simulation', params)
