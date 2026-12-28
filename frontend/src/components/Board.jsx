import { Inbox } from 'lucide-react'
import { GROUPS, groupItems } from '../lib/group.js'
import Row from './Row.jsx'

export default function Board({ items, query, onDone, onDelete, view }) {
  const filtered = items.filter((i) => {
    if (view === 'open' && i.done) return false
    if (view === 'done' && !i.done) return false
    if (!query) return true
    const hay = `${i.title} ${i.snippet} ${i.action}`.toLowerCase()
    return hay.includes(query.toLowerCase())
  })

  if (filtered.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-24 text-center">
        <Inbox size={18} className="muted" strokeWidth={1.6} />
        <p className="text-sm font-medium">{view === 'done' ? 'Nothing finished yet' : 'No deadlines here'}</p>
        <p className="max-w-xs text-xs muted">
          {query
            ? 'Nothing matches that search.'
            : view === 'done'
              ? 'Ticked items land here, so you can see what you actually cleared.'
              : 'Paste a mail above. Dates and actions come out as rows you can tick off.'}
        </p>
      </div>
    )
  }

  const buckets = groupItems(filtered)
  return (
    <div className="flex-1 overflow-auto">
      <div className="mx-auto w-full max-w-[1120px]">
      <div className="grid grid-cols-[26px_112px_1fr_84px_56px] gap-3 border-b hairline px-3 py-1.5 text-2xs uppercase tracking-wide muted">
        <span />
        <span>Due</span>
        <span>What</span>
        <span>Action</span>
        <span />
      </div>
      {GROUPS.map(({ key, label }) =>
        buckets[key].length ? (
          <section key={key}>
            <div className="flex items-center gap-2 border-b hairline bg-[rgba(127,127,127,0.03)] px-3 py-1">
              <span className="text-2xs font-medium uppercase tracking-wide muted">{label}</span>
              <span className="font-mono text-2xs muted">{buckets[key].length}</span>
            </div>
            {buckets[key].map((item) => (
              <Row key={item.id} item={item} onDone={onDone} onDelete={onDelete} />
            ))}
          </section>
        ) : null,
      )}
      </div>
    </div>
  )
}
