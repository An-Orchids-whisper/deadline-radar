import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarPlus, Download, Plus, Search } from 'lucide-react'
import Rail from './components/Rail.jsx'
import PastePanel from './components/PastePanel.jsx'
import Board from './components/Board.jsx'
import { extractPdf } from './lib/api.js'
import { extractItems } from './lib/extract.js'
import { downloadIcs } from './lib/ics.js'
import { seedItems } from './lib/seed.js'

// Extraction runs in the browser, so the deployed static build needs no server.
// The PDF endpoint does need one, and the button only shows when one is configured.
const API_ENABLED = Boolean(import.meta.env.VITE_API_BASE)

const STORAGE_KEY = 'deadline-radar.items.v1'
const THEME_KEY = 'deadline-radar.theme'

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

export default function App() {
  const [items, setItems] = useState(() => {
    const stored = load()
    return stored.length ? stored : seedItems()
  })
  const [view, setView] = useState('open')
  const [query, setQuery] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark')
  const [flash, setFlash] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(''), 3200)
    return () => clearTimeout(t)
  }, [flash])

  const addItems = useCallback((incoming) => {
    const now = Date.now()
    const added = incoming.map((item, index) => ({
      id: `${now}-${index}`,
      title: item.title,
      due: item.due,
      dueTime: item.due_time || '',
      action: item.action,
      snippet: item.snippet,
      done: false,
    }))
    setItems((prev) => [...prev, ...added])
    setPanelOpen(false)
    setView('open')
    setFlash(`${added.length} deadline${added.length > 1 ? 's' : ''} added`)
  }, [])

  const onPdf = useCallback(async (file) => {
    setBusy(true)
    setError('')
    try {
      const data = await extractPdf(file)
      if (!data.items?.length) {
        setError('That PDF has no date the parser could read.')
        return
      }
      addItems(data.items)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }, [addItems])

  const onExtract = useCallback(async (text) => {
    setBusy(true)
    setError('')
    try {
      const found = extractItems(text)
      const data = { items: found }
      if (!data.items?.length) {
        setError('No date found in that text.')
        return
      }
      addItems(data.items)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }, [addItems])

  const onDone = useCallback((id) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)))
  }, [])

  const onDelete = useCallback((id) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const openCount = useMemo(() => items.filter((i) => !i.done).length, [items])
  const sampleCount = useMemo(() => items.filter((i) => i.sample).length, [items])
  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items])
  const openItems = useMemo(() => items.filter((i) => !i.done), [items])

  return (
    <div className="flex h-full">
      <Rail
        view={view}
        onView={setView}
        openCount={openCount}
        doneCount={doneCount}
        theme={theme}
        onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b hairline px-3">
          <div className="relative">
            <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="h-8 w-56 rounded-md border bg-transparent pl-7 pr-2 text-[13px] outline-none hairline focus:border-accent"
            />
          </div>
          <span className="text-2xs muted">
            {openCount} open · {doneCount} done
          </span>

          <div className="ml-auto flex items-center gap-1.5">
            <button className="btn" onClick={() => downloadIcs(openItems)} disabled={!openItems.length}>
              <Download size={13} strokeWidth={1.8} /> .ics
            </button>
            <button className="btn-primary" onClick={() => setPanelOpen((v) => !v)}>
              {panelOpen ? <CalendarPlus size={13} strokeWidth={1.8} /> : <Plus size={13} strokeWidth={2} />}
              Add from text
            </button>
          </div>
        </header>

        {sampleCount ? (
          <div className="flex items-center gap-2 border-b hairline px-3 py-1.5 text-xs muted">
            <span>
              {sampleCount} example row{sampleCount > 1 ? 's' : ''} so the board is not empty. Paste a mail of your own to add
              real ones.
            </span>
            <button
              className="ml-auto rounded border hairline px-1.5 py-0.5 text-2xs hover:border-accent"
              onClick={() => setItems((prev) => prev.filter((i) => !i.sample))}
            >
              Clear examples
            </button>
          </div>
        ) : null}

        {flash ? (
          <div className="border-b hairline bg-accent-soft px-3 py-1.5 text-xs" role="status">
            {flash}
          </div>
        ) : null}

        <PastePanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          onExtract={onExtract}
          onPdf={API_ENABLED ? onPdf : null}
          busy={busy}
          error={error}
        />

        <Board items={items} query={query} view={view} onDone={onDone} onDelete={onDelete} />
      </main>
    </div>
  )
}
