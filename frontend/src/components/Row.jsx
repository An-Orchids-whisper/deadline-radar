import { Check, Trash2 } from 'lucide-react'
import { daysLeft, dueLabel } from '../lib/group.js'

const ACTION_LABEL = {
  pay: 'pay',
  apply: 'apply',
  submit: 'submit',
  attend: 'attend',
  respond: 'respond',
  other: 'note',
}

export default function Row({ item, onDone, onDelete }) {
  const left = daysLeft(item.due)
  const late = left < 0
  return (
    <div className="group grid grid-cols-[26px_112px_1fr_84px_56px] items-center gap-3 border-b hairline px-3 py-2 text-[13px] row-hover">
      <button
        onClick={() => onDone(item.id)}
        title={item.done ? 'Mark as open' : 'Mark as done'}
        className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
          item.done ? 'border-accent bg-accent text-white' : 'hairline hover:border-accent'
        }`}
      >
        {item.done ? <Check size={11} strokeWidth={3} /> : null}
      </button>

      <span className={`font-mono text-[11.5px] ${late ? 'text-red-500' : 'muted'}`}>{dueLabel(item)}</span>

      <div className="min-w-0">
        <p className={`truncate ${item.done ? 'muted line-through' : ''}`}>
          {item.title}
          {item.sample ? (
            <span className="ml-2 rounded border hairline px-1 py-0.5 font-mono text-2xs muted">example</span>
          ) : null}
        </p>
        {item.snippet ? <p className="truncate text-2xs muted">{item.snippet}</p> : null}
      </div>

      <span className="justify-self-start rounded border hairline px-1.5 py-0.5 font-mono text-2xs muted">
        {ACTION_LABEL[item.action] || item.action}
      </span>

      <button
        onClick={() => onDelete(item.id)}
        className="justify-self-end rounded p-1 muted opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
        title="Remove"
      >
        <Trash2 size={13} strokeWidth={1.8} />
      </button>
    </div>
  )
}
