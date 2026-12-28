const BASE = import.meta.env.VITE_API_BASE ?? ''

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`)
  return data
}

export function extract(text) {
  return post('/api/extract', { text })
}

export async function extractPdf(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE}/api/extract-pdf`, { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || `Could not read that PDF (${res.status})`)
  return data
}
