const DAY = 86_400_000

export function daysLeft(due) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [y, m, d] = due.split('-').map(Number)
  return Math.round((new Date(y, m - 1, d) - today) / DAY)
}

export const GROUPS = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Next 7 days' },
  { key: 'later', label: 'Later' },
]

export function groupOf(item) {
  const left = daysLeft(item.due)
  if (left < 0) return 'overdue'
  if (left === 0) return 'today'
  if (left <= 7) return 'week'
  return 'later'
}

export function groupItems(items) {
  const buckets = Object.fromEntries(GROUPS.map((g) => [g.key, []]))
  for (const item of items) buckets[groupOf(item)].push(item)
  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => (a.due + a.dueTime).localeCompare(b.due + b.dueTime))
  }
  return buckets
}

export function dueLabel(item) {
  const left = daysLeft(item.due)
  const date = new Date(item.due + 'T00:00:00')
  const short = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const time = item.dueTime ? `, ${new Date(`${item.due}T${item.dueTime}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''
  if (left < 0) return `${short}${time} · ${Math.abs(left)}d late`
  if (left === 0) return `${short}${time} · today`
  if (left === 1) return `${short}${time} · tomorrow`
  return `${short}${time} · in ${left}d`
}
